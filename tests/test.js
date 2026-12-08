// Перевірки без браузера: node tests/test.js
const assert = require('assert');
const N = require('../engine/notes.js');
const Smf = require('../engine/smf.js');
const C = require('../js/course.js');
let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('✓', name); };

t('назви й номери нот', () => {
  assert.strictEqual(N.parse('C4'), 60); assert.strictEqual(N.parse('F#3'), 54); assert.strictEqual(N.parse('Bb4'), 70);
  assert.strictEqual(N.name(60), 'До'); assert.strictEqual(N.name(61), 'До♯'); assert.strictEqual(N.full(60), 'До першої октави');
  assert.strictEqual(N.oct(48), 'мала'); assert.strictEqual(N.oct(72), 'друга'); assert.ok(N.black(61) && !N.black(64));
  assert.ok(N.fits(36) && N.fits(96) && !N.fits(35) && !N.fits(97));
});
t('слідкування: неправильна нота не зсуває крок', () => {
  const f = N.follower(N.seq('C4 D4 E4'));
  assert.strictEqual(f.press(60).type, 'ok'); assert.strictEqual(f.press(65).type, 'wrong'); assert.strictEqual(f.i, 1);
  assert.strictEqual(f.press(62).type, 'ok'); assert.strictEqual(f.press(64).type, 'done'); assert.strictEqual(f.st.miss, 1);
});
t('акорд зараховується, лише коли всі ноти разом', () => {
  const f = N.follower([[60, 64, 67]]);
  assert.strictEqual(f.press(60).type, 'part'); assert.strictEqual(f.press(64).type, 'part'); assert.strictEqual(f.press(67).type, 'done');
  const g = N.follower([[60, 64, 67]]); g.press(60); g.release(60); g.press(64); assert.strictEqual(g.press(67).type, 'part');
});
t('будь-яка октава', () => { const f = N.follower([60, 60], { anyOctave: true }); assert.strictEqual(f.press(48).type, 'ok'); assert.strictEqual(f.press(84).type, 'done'); });
t('ритм: рівно і нерівно', () => {
  const r = N.timing([0, 1000, 2000, 3000], [0, 1, 2, 3], 60); assert.strictEqual(r.okShare, 1);
  const r2 = N.timing([0, 700, 2000, 3400], [0, 1, 2, 3], 60); assert.strictEqual(r2.res[1].mark, 'early'); assert.strictEqual(r2.res[3].mark, 'late');
});
t('назви акордів', () => {
  assert.strictEqual(N.chordName([60, 64, 67]), 'C'); assert.strictEqual(N.chordName([60, 65, 69]), 'F'); assert.strictEqual(N.chordName([59, 62, 67]), 'G');
  assert.strictEqual(N.chordName([57, 60, 64]), 'Am'); assert.strictEqual(N.chordName([60, 62]), '');
});
t('MIDI-файл: читаю ноти, барабани пропускаю', () => {
  const vlq = n => n < 128 ? [n] : [0x80 | (n >> 7), n & 127];
  const ev = [];
  const on = (d, n) => ev.push(...vlq(d), 0x90, n, 100), off = (d, n) => ev.push(...vlq(d), 0x80, n, 0);
  ev.push(0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20); // 120 bpm
  on(0, 60); off(480, 60); on(0, 64); on(0, 67); off(480, 64); off(0, 67);
  ev.push(0, 0x99, 36, 100, 10, 0x89, 36, 0); // барабан
  ev.push(0, 0xff, 0x2f, 0);
  const u32 = n => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  const buf = Uint8Array.from([...Buffer.from('MThd'), ...u32(6), 0, 0, 0, 1, 1, 0xe0, ...Buffer.from('MTrk'), ...u32(ev.length), ...ev]);
  const m = Smf.parse(buf);
  assert.strictEqual(m.bpm, 120); assert.strictEqual(m.notes.length, 3);
  const s = Smf.steps(m.notes, 'all'); assert.deepStrictEqual(s.steps, [60, [64, 67]]); assert.deepStrictEqual(s.beats, [1, 1]);
  assert.deepStrictEqual(Smf.steps(m.notes, 'top').steps, [60, 67]);
});
t('курс: джерела, ноти на клавіатурі CT-S300, пальці', () => {
  for (const l of C.L) {
    assert.ok(l.src.length, l.id + ': немає джерел');
    for (const k of l.src) assert.ok(C.SRC[k], l.id + ': немає джерела ' + k);
    for (const s of l.steps) {
      if (s.read) continue;
      assert.ok(s.play && s.play.length, l.id + ': крок без нот');
      for (const n of s.play.flat()) assert.ok(N.fits(n), l.id + ': нота поза клавіатурою ' + n);
      if (s.fingers) assert.strictEqual(s.fingers.length, s.play.length, l.id + ': пальців не стільки, скільки нот');
      if (s.beats) assert.strictEqual(s.beats.length, s.play.length, l.id + ': тривалостей не стільки, скільки нот');
      if (s.rhythm) assert.ok(s.bpm > 0 && s.beats, l.id + ': ритм без темпу');
    }
  }
  for (const p of C.PLACE) assert.ok(C.byId(p.from), 'перевірка рівня веде на неіснуючий урок ' + p.from);
  assert.ok(C.byId('bass'));
  // id унікальні
  assert.strictEqual(new Set(C.L.map(l => l.id)).size, C.L.length);
});
t('пісні акордами: акорди правильні, ноти на клавіатурі, є джерело', () => {
  const D = require('../js/songdata.js');
  for (const c in D.V) { const n = D.V[c].map(N.parse); if (c !== 'G7') assert.strictEqual(N.chordName(n), c, 'акорд ' + c); n.forEach(x => assert.ok(N.fits(x))); assert.ok(N.fits(N.parse(D.BASS[c]))); }
  assert.strictEqual(D.songs.length, 10);
  for (const s of D.songs) { assert.ok(s.src[1].startsWith('https://'), s.id); assert.strictEqual(s.steps.length, s.beats.length, s.id); for (const n of N.seq(s.steps).flat()) assert.ok(N.fits(n), s.id); }
});
console.log(`\nУсе гаразд: ${ok} перевірок.`);
