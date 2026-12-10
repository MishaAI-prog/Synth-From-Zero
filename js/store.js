// Збережений стан: лише на цьому пристрої (пам'ять вікна + файл progress.json, який веде Synth.exe). Нічого не надсилається.
// Тестовий режим нічого не записує в прогрес.
(function () {
  const KEY = 'sfz1';
  const blank = () => ({
    v: 1,
    done: {},     // урок -> 'ok' (почуто) | 'place' (показала на перевірці рівня)
    pass: {},     // 'урок:крок' -> 'ok'
    self: {},     // 'урок:пункт' -> true (перевірила сама)
    rep: {},      // повторення: урок -> { b, due }
    days: {},     // день -> секунд гри
    keys: {},     // нота -> [вийшло, помилки]
    best: {},     // рекорди гри: рівень -> очки
    placed: '',   // з якого уроку почала після перевірки рівня
    songs: [],    // її пісні: { id, name, steps, beats, bpm }
    setups: {},   // налаштування синтезатора до пісні: id -> { tone, sus, bpm, note }
    hands: {},    // пісня -> 'both' (обидві руки) | 'right'
    stars: {},    // пісня (або 'пісня:both') -> найкраще: 1-3 зірочки
    ui: {},       // дрібні вибори в інтерфейсі (режим гри, метроном)
    rec: {},      // пісня -> останній запис її гри: [[1 натиснула | 0 відпустила, нота, мс від початку, сила], ...]
    theme: 'dark', seen: false, newsSeen: '', labels: true, ny: true, lastBak: '', vol: 0.5, t: 0, myName: ''
  });
  const st = blank();
  const host = window.chrome && window.chrome.webview;
  const fill = old => { for (const k in st) if (old[k] !== undefined && typeof old[k] === typeof st[k] && Array.isArray(old[k]) === Array.isArray(st[k])) st[k] = old[k]; };
  let mem = null; try { mem = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
  const file = window.__sfzFile;
  const ok = o => o && typeof o === 'object' && o.v === 1;
  const pickOld = ok(mem) && ok(file) ? ((mem.t || 0) >= (file.t || 0) ? mem : file) : ok(mem) ? mem : ok(file) ? file : null;
  if (pickOld) fill(pickOld);
  if (!(st.vol >= 0 && st.vol <= 1)) st.vol = 0.5;

  let fileT = 0;
  const toFile = () => { fileT = 0; try { host.postMessage('save:' + JSON.stringify(st)); } catch (e) {} };
  const save = () => {
    st.t = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
    if (host && !fileT) fileT = setTimeout(toFile, 1500);
  };
  const flush = () => { if (host && fileT) { clearTimeout(fileT); toFile(); } };
  addEventListener('pagehide', flush);
  if (host && (!ok(file) || pickOld === file)) save();
  const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const streak = () => { let n = 0, i = st.days[day()] ? 0 : 1; while ((st.days[day(i)] || 0) > 0) { n++; i++; } return n; };
  // Хвилини гри рахуємо лише за справжніми натисканнями синтезатора (не тест): +секунди між натисканнями, якщо пауза < 20 с.
  let lastKey = 0;
  const played = () => { if (window.Midi && window.Midi.test) return; const now = Date.now(); if (lastKey && now - lastKey < 20000) { st.days[day()] = (st.days[day()] || 0) + (now - lastKey) / 1000; } lastKey = now; };
  // Записати результат лише якщо це не тест.
  const real = () => !(window.Midi && window.Midi.test);
  function backup() { return new Blob([JSON.stringify({ app: 'synth-z-nulya', ...st }, null, 1)], { type: 'application/json' }); }
  function restore(text) {
    const o = JSON.parse(text);
    if (!o || o.app !== 'synth-z-nulya' || o.v !== 1) throw Error('Це не файл прогресу цієї програми. Нічого не змінено.');
    const fresh = blank(); for (const k in fresh) st[k] = o[k] !== undefined && typeof o[k] === typeof fresh[k] ? o[k] : fresh[k];
    save();
  }
  window.Store = { st, save, flush, day, streak, played, real, backup, restore };
})();
