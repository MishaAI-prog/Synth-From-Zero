// Читаємо MIDI-файл (.mid) пісні, щоб її можна було вчити. Лише читаємо байти файлу, нікуди не надсилаємо.
(function (root) {
  function parse(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    let p = 0;
    const u32 = () => (b[p++] << 24 | b[p++] << 16 | b[p++] << 8 | b[p++]) >>> 0, u16 = () => (b[p++] << 8) | b[p++];
    const vlq = () => { let v = 0, c; do { c = b[p++]; v = (v << 7) | (c & 127); } while (c & 128 && p < b.length); return v; };
    const str = n => String.fromCharCode(...b.subarray(p, p + n));
    if (str(4) !== 'MThd') throw Error('Це не MIDI-файл.');
    p += 4; const hl = u32(), fmt = u16(), ntr = u16(), div = u16(); p += hl - 6;
    if (div & 0x8000) throw Error('Цей MIDI-файл записаний у форматі SMPTE, я його не читаю.');
    const notes = [], tempos = []; let name = '';
    for (let tr = 0; tr < ntr && p < b.length; tr++) {
      if (str(4) !== 'MTrk') throw Error('Пошкоджений MIDI-файл.');
      p += 4; const len = u32(), end = p + len; let t = 0, run = 0; const open = {};
      while (p < end) {
        t += vlq(); let s = b[p];
        if (s & 0x80) p++; else s = run;
        if (s === 0xff) { const ty = b[p++], l = vlq(); if (ty === 0x51) tempos.push({ t, us: (b[p] << 16) | (b[p + 1] << 8) | b[p + 2] }); if (ty === 0x03 && !name) name = new TextDecoder().decode(b.subarray(p, p + l)); p += l; continue; }
        if (s === 0xf0 || s === 0xf7) { p += vlq(); continue; }
        run = s; const cmd = s & 0xf0, ch = s & 15, d1 = b[p++], d2 = (cmd === 0xc0 || cmd === 0xd0) ? 0 : b[p++];
        if (ch === 9) continue; // 10-й канал - барабани, не ноти
        const k = ch * 128 + d1;
        if (cmd === 0x90 && d2 > 0) { (open[k] = open[k] || []).push({ n: d1, t, vel: d2, tr }); }
        else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) { const o = open[k] && open[k].shift(); if (o) notes.push({ n: o.n, t: o.t / div, d: (t - o.t) / div, vel: o.vel, tr }); }
      }
      p = end;
    }
    notes.sort((a, c) => a.t - c.t || a.n - c.n);
    const bpm = tempos.length ? Math.round(60000000 / tempos[0].us) : 120;
    return { fmt, notes, bpm, name };
  }
  // Перетворюємо ноти на кроки для навчання: ноти, що починаються майже разом, - один акорд.
  // hand: 'all' | 'top' (лише найвища нота - мелодія) | 'low' (лише найнижча).
  function steps(notes, hand = 'all', tracks) {
    const src = tracks ? notes.filter(x => tracks.includes(x.tr)) : notes;
    const groups = [];
    for (const x of src) { const g = groups[groups.length - 1]; if (g && x.t - g.t < 0.08) g.n.push(x.n); else groups.push({ t: x.t, n: [x.n] }); }
    const out = groups.map(g => { const s = [...new Set(g.n)].sort((a, c) => a - c); return hand === 'top' ? [s[s.length - 1]] : hand === 'low' ? [s[0]] : s; });
    const beats = groups.map((g, i) => i + 1 < groups.length ? Math.max(0.25, Math.round((groups[i + 1].t - g.t) * 4) / 4) : 1);
    return { steps: out.map(s => s.length === 1 ? s[0] : s), beats };
  }
  const api = { parse, steps };
  if (typeof module !== 'undefined') module.exports = api; else root.Smf = api;
})(typeof window !== 'undefined' ? window : globalThis);
