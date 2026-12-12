// Окреме вікно для «Синтезатор з нуля». Лише показує файли програми з сусідньої теки.
// Збірка: build.cmd. Зроблено за зразком Guitar.exe («Гітара з нуля»).
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class Synth : Form {
    const string Host = "synth.example", Home = "https://synth.example/index.html", Title = "Синтезатор з нуля";
    WebView2 web = new WebView2();
    string data;

    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int n);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);

    Synth() {
        Text = Title; BackColor = Color.FromArgb(18, 18, 18); StartPosition = FormStartPosition.CenterScreen;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Rectangle a = Screen.PrimaryScreen.WorkingArea; Size = new Size(Math.Min(1400, a.Width), Math.Min(900, a.Height)); MinimumSize = new Size(420, 500); KeyPreview = true;
        // Одразу на весь екран; вийти: F11 або кнопка зліва. Закрити: «✕ Закрити» вгорі або Alt+F4.
        full = true; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized;
        web.Dock = DockStyle.Fill; web.DefaultBackgroundColor = BackColor; Controls.Add(web);
    }

    // Повний екран: F11 або кнопка в програмі.
    bool full;
    void Full(bool on) {
        full = on; WindowState = FormWindowState.Normal;
        FormBorderStyle = on ? FormBorderStyle.None : FormBorderStyle.Sizable;
        WindowState = FormWindowState.Maximized;
        if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsString(on ? "full-on" : "full-off");
    }
    protected override bool ProcessCmdKey(ref Message m, Keys k) { if (k == Keys.F11) { Full(!full); return true; } return base.ProcessCmdKey(ref m, k); }

    static bool Blob(string u) { return u != null && u.StartsWith("blob:https://" + Host + "/", StringComparison.Ordinal); }
    static bool Ours(string u) { Uri x; return Uri.TryCreate(u, UriKind.Absolute, out x) && x.Scheme == "https" && x.Host == Host; }

    // Короткий журнал (лише слова програми про слух: midi:ok:1 тощо), щоб у разі проблеми було видно, що сталося. Не більше 50 КБ.
    void Log(string s) {
        try {
            string f = Path.Combine(data, "log.txt");
            if (File.Exists(f) && new FileInfo(f).Length > 50000) File.Delete(f);
            File.AppendAllText(f, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + s + Environment.NewLine);
        } catch (Exception) { }
    }

    protected override async void OnLoad(EventArgs e) {
        base.OnLoad(e);
        try {
            data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SynthFromZero");
            Directory.CreateDirectory(data);
            string root = Path.GetFullPath(Path.Combine(Application.StartupPath, ".."));
            if (!File.Exists(Path.Combine(root, "index.html"))) throw new Exception("Поруч немає файлу index.html. Не забирай теку program з теки програми.");
            var opt = new CoreWebView2EnvironmentOptions("--disable-features=ElasticOverscroll,OverscrollHistoryNavigation");
            await web.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null, data, opt));
            CoreWebView2 c = web.CoreWebView2;
            c.SetVirtualHostNameToFolderMapping(Host, root, CoreWebView2HostResourceAccessKind.Deny);
            c.Settings.IsSwipeNavigationEnabled = false; c.Settings.IsPinchZoomEnabled = false; c.Settings.AreDevToolsEnabled = false; c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false;
            c.Settings.IsPasswordAutosaveEnabled = false; c.Settings.IsGeneralAutofillEnabled = false; c.Settings.AreHostObjectsAllowed = false;
            // Слух. WebView2 називає будь-який запит до MIDI «MidiSystemExclusiveMessages», навіть коли сторінка просить
            // звичайний MIDI без SysEx (перевірено: так і є). Наша сторінка просить лише requestMIDIAccess({sysex:false}) і не відкриває
            // жодного виходу, тож у синтезатор нічого не потрапляє. Дозволяємо лише своїй сторінці.
            // Усе інше (мікрофон, камера, місце тощо) забороняємо: програмі воно не потрібне.
            c.PermissionRequested += (s, v) => {
                bool midi = v.PermissionKind == CoreWebView2PermissionKind.MidiSystemExclusiveMessages && Ours(v.Uri);
                v.State = midi ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
                v.SavesInProfile = false; Log((midi ? "allowed " : "denied ") + v.PermissionKind);
            };
            c.NavigationStarting += (s, v) => { if (!Ours(v.Uri) && !Blob(v.Uri)) { v.Cancel = true; Out(v.Uri, v.IsUserInitiated); } };
            // Зберігати можна лише копію прогресу (.json), яку створила сама програма, і лише в «Завантаження».
            c.DownloadStarting += (s, v) => {
                if (!Blob(v.DownloadOperation.Uri)) { v.Cancel = true; return; }
                string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
                string name = Path.GetFileName(v.ResultFilePath); if (Path.GetExtension(name).ToLowerInvariant() != ".json") { v.Cancel = true; return; }
                v.ResultFilePath = Path.Combine(dir, name);
            };
            c.NewWindowRequested += (s, v) => { v.Handled = true; Out(v.Uri, v.IsUserInitiated); };
            c.WebMessageReceived += (s, v) => {
                if (!Ours(v.Source)) return; string m = v.TryGetWebMessageAsString();
                if (m == "full") Full(!full); else if (m == "quit") Close(); else if (m == "check") Check(c, root, true);
                else if (m.StartsWith("save:", StringComparison.Ordinal)) Save(data, m.Substring(5));
                else if (m.StartsWith("midi:", StringComparison.Ordinal) && m.Length < 80) Log(m);
                else if (m == "dl-list") DlList(c);
                else if (m.StartsWith("dl-read:", StringComparison.Ordinal) && m.Length < 600) DlRead(c, m.Substring(8));
            };
            string prog = Path.Combine(data, "progress.json");
            if (File.Exists(prog)) try {
                string b64 = Convert.ToBase64String(File.ReadAllBytes(prog));
                await c.AddScriptToExecuteOnDocumentCreatedAsync("try{window.__sfzFile=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob('" + b64 + "'),function(x){return x.charCodeAt(0)})))}catch(e){}");
            } catch (Exception) { }
            c.NavigationCompleted += (s, v) => c.PostWebMessageAsString(full ? "full-on" : "full-off");
            c.Navigate(Home);
            Check(c, root, false);
            var t = new System.Windows.Forms.Timer { Interval = 3 * 60 * 60 * 1000 }; t.Tick += (s2, v2) => Check(c, root, false); t.Start();
        } catch (Exception x) { MessageBox.Show(this, x.Message, "Не вдалося запустити", MessageBoxButtons.OK, MessageBoxIcon.Error); Close(); }
    }

    // ---------- Прогрес у файлі ----------
    // progress.json + копія за кожен день у backups (останні 30). Пишемо через тимчасовий файл. Приймаємо лише JSON нашої програми.
    static void Save(string data, string json) {
        try {
            if (!json.StartsWith("{\"v\":1,", StringComparison.Ordinal) || json.Length > 5000000) return;
            string f = Path.Combine(data, "progress.json"), tmp = f + ".tmp";
            File.WriteAllText(tmp, json, new System.Text.UTF8Encoding(false));
            if (File.Exists(f)) File.Replace(tmp, f, null); else File.Move(tmp, f);
            string bk = Path.Combine(data, "backups"); Directory.CreateDirectory(bk);
            File.Copy(f, Path.Combine(bk, "progress-" + DateTime.Now.ToString("yyyy-MM-dd") + ".json"), true);
            var old = new DirectoryInfo(bk).GetFiles("progress-*.json"); Array.Sort(old, (a, b) => string.CompareOrdinal(b.Name, a.Name));
            for (int i = 30; i < old.Length; i++) try { old[i].Delete(); } catch (Exception) { }
        } catch (Exception) { }
    }

    // ---------- Файли нот із «Завантажень» ----------
    // Програма бачить лише файли нот (.mid, .gp5, .mxl, .zip тощо) у теці «Завантаження» і в її підтеках на один рівень.
    // Лише читає вибраний файл і передає його сторінці; нічого не змінює, не видаляє й нікуди не надсилає.
    static readonly string[] NoteExt = { ".mid", ".midi", ".mxl", ".musicxml", ".xml", ".gp", ".gp3", ".gp4", ".gp5", ".gpx", ".zip" };
    static string Downloads() { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"); }
    static bool NoteFile(string f) { string e = Path.GetExtension(f).ToLowerInvariant(); return Array.IndexOf(NoteExt, e) >= 0 && e != ".zip" && (e != ".xml" || f.IndexOf("musicxml", StringComparison.OrdinalIgnoreCase) >= 0); }
    // Архів показуємо лише тоді, коли в ньому є файли нот.
    static bool NoteZip(string f) {
        if (Path.GetExtension(f).ToLowerInvariant() != ".zip" || new FileInfo(f).Length > 20000000) return false;
        try { using (var z = ZipFile.OpenRead(f)) foreach (var en in z.Entries) if (NoteFile(en.FullName)) return true; } catch (Exception) { }
        return false;
    }
    static bool Listed(string f) { return NoteFile(f) || NoteZip(f); }
    static string Js(string s) {
        var b = new System.Text.StringBuilder("\"");
        foreach (char ch in s) { if (ch == '"' || ch == '\\') b.Append('\\').Append(ch); else if (ch < ' ') b.Append("\\u").Append(((int)ch).ToString("x4")); else b.Append(ch); }
        return b.Append('"').ToString();
    }
    async void DlList(CoreWebView2 c) {
        string json = await Task.Run(() => {
            try {
                string dir = Downloads(); if (!Directory.Exists(dir)) return "[]";
                var list = new System.Collections.Generic.List<FileInfo>();
                foreach (string f in Directory.GetFiles(dir)) if (Listed(f)) list.Add(new FileInfo(f));
                foreach (string d in Directory.GetDirectories(dir)) try { foreach (string f in Directory.GetFiles(d)) if (Listed(f)) list.Add(new FileInfo(f)); } catch (Exception) { }
                list.Sort((a, b) => b.LastWriteTimeUtc.CompareTo(a.LastWriteTimeUtc));
                var sb = new System.Text.StringBuilder("["); int n = 0;
                foreach (var fi in list) {
                    if (fi.Length > 20000000) continue; if (n++ >= 200) break;
                    if (n > 1) sb.Append(',');
                    sb.Append("{\"n\":").Append(Js(fi.FullName.Substring(dir.Length + 1))).Append(",\"s\":").Append(fi.Length).Append(",\"d\":").Append((long)(fi.LastWriteTimeUtc - new DateTime(1970, 1, 1)).TotalMilliseconds).Append('}');
                }
                return sb.Append(']').ToString();
            } catch (Exception) { return "[]"; }
        });
        try { c.PostWebMessageAsString("dl-list:" + json); } catch (Exception) { }
    }
    async void DlRead(CoreWebView2 c, string rel) {
        string msg = await Task.Run(() => {
            try {
                string dir = Path.GetFullPath(Downloads()), f = Path.GetFullPath(Path.Combine(dir, rel));
                if (!f.StartsWith(dir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) || !File.Exists(f) || !Listed(f) || new FileInfo(f).Length > 20000000) return "dl-file:{\"err\":1}";
                return "dl-file:{\"n\":" + Js(rel) + ",\"b\":\"" + Convert.ToBase64String(File.ReadAllBytes(f)) + "\"}";
            } catch (Exception) { return "dl-file:{\"err\":1}"; }
        });
        try { c.PostWebMessageAsString(msg); } catch (Exception) { }
    }

    // ---------- Автооновлення ----------
    // Під час запуску питаємо GitHub, чи є новіша версія. Якщо є: завантажуємо архів, перевіряємо, що це справді ця програма,
    // і замінюємо лише файли програми в її теці. Прогрес (у %LOCALAPPDATA%\SynthFromZero) не чіпаємо. Windows не змінюємо.
    const string Repo = "MishaAI-prog/Synth-From-Zero";
    static string Get(string url, string accept) {
        var r = (HttpWebRequest)WebRequest.Create(url); r.UserAgent = "SynthFromZero-Updater"; r.Accept = accept; r.Timeout = 8000; r.ReadWriteTimeout = 15000;
        using (var w = r.GetResponse()) using (var sr = new StreamReader(w.GetResponseStream())) return sr.ReadToEnd().Trim();
    }
    static bool Same(string a, string b) { byte[] x = File.ReadAllBytes(a), y = File.ReadAllBytes(b); if (x.Length != y.Length) return false; for (int i = 0; i < x.Length; i++) if (x[i] != y[i]) return false; return true; }
    int busy = 0; bool ready;
    async void Check(CoreWebView2 c, string root, bool byUser) {
        if (ready) { c.PostWebMessageAsString("updated"); return; }
        if (Interlocked.Exchange(ref busy, 1) == 1) return;
        string r;
        try { r = await Task.Run(() => { if (Directory.Exists(Path.Combine(root, ".git"))) return "dev"; try { return Update(root) ? "updated" : "latest"; } catch (Exception) { return "offline"; } }); }
        finally { busy = 0; }
        if (r == "updated") ready = true;
        if (r == "updated" || byUser) try { c.PostWebMessageAsString(r); } catch (Exception) { }
    }

    static bool Update(string root) {
        if (Directory.Exists(Path.Combine(root, ".git"))) return false;
        foreach (string old in Directory.GetFiles(root, "*.old", SearchOption.AllDirectories)) try { File.Delete(old); } catch (Exception) { }
        ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072; // TLS 1.2
        string sha = Get("https://api.github.com/repos/" + Repo + "/commits/main", "application/vnd.github.sha");
        if (sha.Length != 40) throw new Exception("bad answer");
        string verFile = Path.Combine(root, "version.txt");
        if (File.Exists(verFile) && File.ReadAllText(verFile).Trim() == sha) return false;
        string tmp = Path.Combine(Path.GetTempPath(), "SynthFromZero-update"), zip = tmp + ".zip";
        if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
        var r = (HttpWebRequest)WebRequest.Create("https://codeload.github.com/" + Repo + "/zip/" + sha); r.UserAgent = "SynthFromZero-Updater"; r.Timeout = 15000; r.ReadWriteTimeout = 60000;
        using (var w = r.GetResponse()) using (var f = File.Create(zip)) w.GetResponseStream().CopyTo(f);
        ZipFile.ExtractToDirectory(zip, tmp); File.Delete(zip);
        string[] dirs = Directory.GetDirectories(tmp); if (dirs.Length != 1) throw new Exception("bad zip");
        string src = dirs[0];
        if (!File.Exists(Path.Combine(src, "index.html")) || !File.Exists(Path.Combine(src, "program", "Synth.exe"))) throw new Exception("not ours");
        foreach (string f in Directory.GetFiles(src, "*", SearchOption.AllDirectories)) {
            string rel = f.Substring(src.Length + 1), dst = Path.Combine(root, rel);
            Directory.CreateDirectory(Path.GetDirectoryName(dst));
            if (File.Exists(dst)) {
                if (new FileInfo(dst).Length == new FileInfo(f).Length && Same(dst, f)) continue;
                try { File.Copy(f, dst, true); }
                catch (IOException) { string old = dst + ".old"; if (File.Exists(old)) File.Delete(old); File.Move(dst, old); File.Copy(f, dst); }
            } else File.Copy(f, dst);
        }
        Directory.Delete(tmp, true);
        File.WriteAllText(verFile, sha);
        return true;
    }

    static void Out(string u, bool byUser) {
        Uri x; if (byUser && Uri.TryCreate(u, UriKind.Absolute, out x) && x.Scheme == "https" && x.Host != Host) try { Process.Start(x.AbsoluteUri); } catch (Exception) { }
    }

    [STAThread] static void Main() {
        bool first; using (Mutex m = new Mutex(true, "SynthFromZeroApp", out first)) {
            if (!first) {
                int me = Process.GetCurrentProcess().Id;
                foreach (Process p in Process.GetProcessesByName(Process.GetCurrentProcess().ProcessName))
                    if (p.Id != me && p.MainWindowHandle != IntPtr.Zero) { if (IsIconic(p.MainWindowHandle)) ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); }
                return;
            }
            Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Application.Run(new Synth());
        }
    }
}
