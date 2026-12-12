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
            var opt = new CoreWebView2EnvironmentOptions("--disable-features=ElasticOverscroll,OverscrollHistoryNavigation --disable-direct-composition-video-overlays"); // без другого прапорця знімок відео виходить чорним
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
            // Кнопка «на весь екран» у відео: вікно теж розгортаємо на весь екран, а потім повертаємо, як було.
            bool wasFull = true;
            c.ContainsFullScreenElementChanged += (s, v) => {
                if (c.ContainsFullScreenElement) { wasFull = full; if (!full) Full(true); }
                else if (!wasFull) Full(false);
            };
            c.NewWindowRequested += (s, v) => { v.Handled = true; Out(v.Uri, v.IsUserInitiated); };
            c.WebMessageReceived += (s, v) => {
                if (!Ours(v.Source)) return; string m = v.TryGetWebMessageAsString();
                if (m == "full") Full(!full); else if (m == "quit") Close(); else if (m == "check") Check(c, root, true);
                else if (m.StartsWith("save:", StringComparison.Ordinal)) Save(data, m.Substring(5));
                else if (m.StartsWith("midi:", StringComparison.Ordinal) && m.Length < 80) Log(m);
                else if (m.StartsWith("shot:", StringComparison.Ordinal) && m.Length < 80) Shot(c, m.Substring(5));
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

    // ---------- Знімок відео для «Ноти прямо з відео» ----------
    // Знімаємо лише вміст ВЛАСНОГО вікна програми (не екран), вирізаємо ділянку з відео й віддаємо сторінці.
    // На диск нічого не пишемо й нікуди не надсилаємо.
    async void Shot(CoreWebView2 c, string rect) {
        string msg = "shot:";
        try {
            string[] p = rect.Split(',');
            double[] v = new double[4];
            for (int i = 0; i < 4; i++) v[i] = double.Parse(p[i], System.Globalization.CultureInfo.InvariantCulture);
            using (var all = new MemoryStream()) {
                await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, all);
                all.Position = 0;
                using (var img = new Bitmap(all)) {
                    var src = Rectangle.Intersect(new Rectangle((int)(v[0] * img.Width), (int)(v[1] * img.Height), (int)(v[2] * img.Width), (int)(v[3] * img.Height)), new Rectangle(0, 0, img.Width, img.Height));
                    if (src.Width > 20 && src.Height > 20) {
                        int w = Math.Min(960, src.Width), h = Math.Max(1, src.Height * w / src.Width);
                        using (var cut = new Bitmap(w, h))
                        using (var g = Graphics.FromImage(cut))
                        using (var o = new MemoryStream()) {
                            g.DrawImage(img, new Rectangle(0, 0, w, h), src, GraphicsUnit.Pixel);
                            cut.Save(o, System.Drawing.Imaging.ImageFormat.Jpeg);
                            msg += Convert.ToBase64String(o.ToArray());
                        }
                    }
                }
            }
        } catch (Exception) { }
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
