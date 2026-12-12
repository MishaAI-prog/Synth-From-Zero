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
      p += 4; const len = u32(), end = p + len; let t = 0, run = 0; const open = {}, prog = {};
      while (p < end) {
        t += vlq(); let s = b[p];
        if (s & 0x80) p++; else s = run;
        if (s === 0xff) { const ty = b[p++], l = vlq(); if (ty === 0x51) tempos.push({ t, us: (b[p] << 16) | (b[p + 1] << 8) | b[p + 2] }); if (ty === 0x03 && !name) name = new TextDecoder().decode(b.subarray(p, p + l)); p += l; continue; }
        if (s === 0xf0 || s === 0xf7) { p += vlq(); continue; }
        run = s; const cmd = s & 0xf0, ch = s & 15, d1 = b[p++], d2 = (cmd === 0xc0 || cmd === 0xd0) ? 0 : b[p++];
        if (ch === 9) continue; // 10-й канал - барабани, не ноти
        if (cmd === 0xc0) { prog[ch] = d1; continue; }
        const k = ch * 128 + d1;
        if (cmd === 0x90 && d2 > 0) { (open[k] = open[k] || []).push({ n: d1, t, vel: d2, tr, pt: tr * 16 + ch, prog: prog[ch] || 0 }); }
        else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) { const o = open[k] && open[k].shift(); if (o) notes.push({ n: o.n, t: o.t / div, d: (t - o.t) / div, vel: o.vel, tr, pt: o.pt, prog: o.prog }); }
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
  // Яка партія файлу найбільше схожа на мелодію. Партія = доріжка + канал (у MIDI формату 0 усі інструменти
  // в одній доріжці, різняться лише каналом). Бас і надто низькі партії пропускаємо. Мірило - верхній голос:
  // у мелодії він весь час змінює висоту, а в ритм-гітари чи «качання» акордів б'є в ту саму ноту.
  // Повертає { pt, move } (move - частка кроків, де верхня нота інша, ніж перед тим) або null.
  function melodyPart(notes) {
    const by = {};
    for (const x of notes) if (x.pt !== undefined) (by[x.pt] = by[x.pt] || []).push(x);
    let best = null;
    for (const pt in by) {
      const a = by[pt]; if (a.length < 16) continue;
      if (a[0].prog >= 32 && a[0].prog <= 39) continue; // бас
      const ns = a.map(x => x.n).sort((p, q) => p - q); if (ns[ns.length >> 1] < 52 || new Set(ns).size < 5) continue;
      const top = []; let gt = -1e9;
      for (const x of a) { if (x.t - gt < 0.08) top[top.length - 1] = Math.max(top[top.length - 1], x.n); else { top.push(x.n); gt = x.t; } }
      let ch = 0; for (let i = 1; i < top.length; i++) if (top[i] !== top[i - 1]) ch++;
      const move = ch / Math.max(1, top.length - 1);
      if (!best || move > best.move + 0.05 || (Math.abs(move - best.move) <= 0.05 && a.length > best.count)) best = { pt: +pt, move, count: a.length };
    }
    return best;
  }
  // Гітарні ноти -> для синтезатора. Гітара б'є той самий акорд знову й знову; на клавішах його зручніше тримати.
  // Лишаємо два голоси: верхній (права рука) і найнижчий (ліва). Повтори тієї самої ноти підряд зливаємо в одну довгу,
  // але не через межу такту (4 долі), щоб на кожному такті нота звучала знову.
  function arrange(notes, bar = 4) {
    const groups = [];
    for (const x of notes.slice().sort((a, c) => a.t - c.t || a.n - c.n)) {
      const g = groups[groups.length - 1];
      if (g && x.t - g.t < 0.08) g.n.push(x); else groups.push({ t: x.t, n: [x] });
    }
    const voice = pick => {
      const out = [];
      for (const g of groups) {
        const x = pick(g.n); if (!x) continue;
        const last = out[out.length - 1];
        if (last && last.n === x.n && x.t - (last.t + last.d) < 0.3 && Math.floor(x.t / bar + 0.01) === Math.floor(last.t / bar + 0.01)) last.d = Math.max(last.d, x.t + x.d - last.t);
        else out.push({ n: x.n, t: x.t, d: x.d, vel: x.vel });
      }
      // нота не може тривати довше, ніж до наступної в тому самому голосі
      out.forEach((o, i) => { if (out[i + 1]) o.d = Math.min(o.d, out[i + 1].t - o.t); });
      return out;
    };
    const top = voice(a => a.reduce((m, x) => x.n > m.n ? x : m));
    const low = voice(a => { const lo = a.reduce((m, x) => x.n < m.n ? x : m); return a.some(x => x.n > lo.n) ? lo : null; });
    return top.concat(low).sort((a, c) => a.t - c.t || a.n - c.n);
  }
  const api = { parse, steps, melodyPart, arrange };
  if (typeof module !== 'undefined') module.exports = api; else root.Smf = api;
})(typeof window !== 'undefined' ? window : globalThis);
