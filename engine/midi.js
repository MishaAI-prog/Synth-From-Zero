// «Вуха» програми: слухаємо клавіші синтезатора через USB (Web MIDI).
// Лише СЛУХАЄМО: програма нічого не надсилає в синтезатор (не відкриваємо виходи, без SysEx),
// тому не може змінити ні звук, ні налаштування інструмента.
// Тестовий режим: клавіші мишкою або з клавіатури комп'ютера. Такі натискання мають src:'test' і ніколи не зараховуються.
(function () {
  const subs = new Set();
  const held = new Map(); // нота -> { vel, t, src }
  const M = {
    on: false, access: null, inputs: [], status: 'off', // off | asking | ok | none | denied | nosupport
    test: false, lastSrc: '', ui: {},
    listen(fn) { subs.add(fn); return () => subs.delete(fn); },
    held: () => [...held.keys()].sort((a, b) => a - b),
    heldInfo: () => held,
  };
  function emit(e) {
    if (e.type === 'on') held.set(e.n, { vel: e.vel, t: e.t, src: e.src }); else held.delete(e.n);
    M.lastSrc = e.src;
    for (const f of [...subs]) try { f(e); } catch (x) { console.error(x); }
  }
  M.emit = emit;
  function onMsg(ev) {
    const d = ev.data; if (!d || d.length < 2) return;
    const cmd = d[0] & 0xf0, n = d[1], v = d[2] || 0, t = performance.now();
    if (cmd === 0x90 && v > 0) emit({ type: 'on', n, vel: v, t, src: 'midi' });
    else if (cmd === 0x80 || (cmd === 0x90 && v === 0)) emit({ type: 'off', n, t, src: 'midi' });
    else if (cmd === 0xb0 && n === 64) emit({ type: 'pedal', down: v >= 64, t, src: 'midi' });
  }
  function scan() {
    if (!M.access) return;
    M.inputs = [...M.access.inputs.values()];
    for (const i of M.inputs) i.onmidimessage = onMsg;
    M.status = M.inputs.length ? 'ok' : 'none';
    if (!M.inputs.length) held.forEach((_, n) => emit({ type: 'off', n, t: performance.now(), src: 'midi' }));
    M.ui.state && M.ui.state();
    report();
  }
  // Вікну програми (Synth.exe) кажемо коротко, як справи зі слухом, щоб у разі проблеми можна було подивитися журнал.
  let lastRep = '';
  function report(extra) {
    const h = window.chrome && window.chrome.webview; if (!h) return;
    const s = 'midi:' + M.status + ':' + M.inputs.length + (extra ? ':' + extra : '');
    if (s !== lastRep) { lastRep = s; try { h.postMessage(s); } catch (e) {} }
  }
  M.start = async function () {
    if (M.access) { scan(); return M.status; }
    if (!navigator.requestMIDIAccess) { M.status = 'nosupport'; M.ui.state && M.ui.state(); report(); return M.status; }
    M.status = 'asking'; M.ui.state && M.ui.state();
    try {
      M.access = await navigator.requestMIDIAccess({ sysex: false });
      M.on = true;
      M.access.onstatechange = scan;
      scan();
    } catch (e) { M.status = 'denied'; M.ui.state && M.ui.state(); report(String(e && e.name || 'err').slice(0, 40)); }
    return M.status;
  };
  M.names = () => M.inputs.map(i => i.name || 'MIDI');

  // ---------- Тестовий режим ----------
  // Клавіші комп'ютера: нижній ряд Z..M - білі від До малої, A-рядок - від До першої. Q-рядок - від До другої.
  const KEYS = { z: 48, x: 50, c: 52, v: 53, b: 55, n: 57, m: 59, a: 60, s: 62, d: 64, f: 65, g: 67, h: 69, j: 71, k: 72, l: 74, q: 72, w: 74, e: 76, r: 77, t: 79, y: 81, u: 83, i: 84 };
  // Чорні - з Shift: Shift+клавіша = на півтону вище.
  const down = new Map();
  function code2letter(e) { const c = e.code || ''; return c.startsWith('Key') ? c.slice(3).toLowerCase() : ''; }
  addEventListener('keydown', e => {
    if (!M.test || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    const l = code2letter(e); if (!(l in KEYS)) return;
    let n = KEYS[l] + (e.shiftKey ? 1 : 0);
    down.set(e.code, n); e.preventDefault();
    emit({ type: 'on', n, vel: 80, t: performance.now(), src: 'test' });
  });
  addEventListener('keyup', e => {
    const n = down.get(e.code); if (n === undefined) return;
    down.delete(e.code); emit({ type: 'off', n, t: performance.now(), src: 'test' });
  });
  M.testPress = (n, vel = 80) => emit({ type: 'on', n, vel, t: performance.now(), src: 'test' });
  M.testRelease = n => emit({ type: 'off', n, t: performance.now(), src: 'test' });
  M.setTest = on => { M.test = !!on; if (!on) for (const [n, h] of [...held]) if (h.src === 'test') emit({ type: 'off', n, t: performance.now(), src: 'test' }); M.ui.state && M.ui.state(); };
  window.Midi = M;
})();
