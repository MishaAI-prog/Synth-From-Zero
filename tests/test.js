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
t('готові пісні - ноти на клавіатурі, кроків стільки ж, скільки тривалостей', () => {
  const D = require('../js/songdata.js');
  assert.ok(D.songs.length >= 9); assert.strictEqual(new Set(D.songs.map(s => s.id)).size, D.songs.length);
  for (const s of D.songs) { const n = N.seq(s.steps); assert.strictEqual(n.length, s.beats.length, s.id); n.flat().forEach(x => assert.ok(N.fits(x), s.id)); }
  const sh = D.songs.find(s => s.id === 'shchedryk'), ns = N.seq(sh.steps);
  assert.deepStrictEqual(ns.slice(0, 4).map(N.name), ['До', 'Сі', 'До', 'Ля']); // мотив «щед-рик»
  assert.strictEqual(sh.beats.reduce((a, b) => a + b, 0) % 3, 0); // розмір 3/4: ціле число тактів
  for (const s of D.songs.filter(x => x.both)) { const b = N.seq(s.both); assert.strictEqual(b.length, s.beats.length, s.id + ' бас'); b.flat().forEach(x => assert.ok(N.fits(x), s.id + ' бас')); }
  const C = require('../js/course.js'); // пісні, які курс радить після уроку, справді існують
  C.L.forEach(l => (l.songs || []).forEach(id => assert.ok(D.songs.some(s => s.id === id), l.id + ': ' + id)));
  C.L.forEach(l => l.steps.filter(s => s.beats).forEach(s => assert.strictEqual(s.beats.length, s.play.length, l.id)));
});
t('усі файли програми без синтаксичних помилок', () => {
  const fs = require('fs'), path = require('path');
  for (const d of ['js', 'engine']) for (const f of fs.readdirSync(path.join(__dirname, '..', d))) if (f.endsWith('.js')) new Function(fs.readFileSync(path.join(__dirname, '..', d, f), 'utf8'));
});
t('акорди супроводу: по одному на такт і всі відомі програмі', () => {
  for (const s of require('../js/songdata.js').songs) {
    if (!s.harm) continue;
    const [bar, pick, list] = s.harm, tot = s.beats.reduce((a, b) => a + b, 0), ch = list.split(' ');
    assert.strictEqual(ch.length, Math.ceil((tot - pick) / bar), s.id + ': акордів не стільки, скільки тактів');
    ch.forEach(c => assert.ok(c === '-' || /^[A-G][#b]?(m|7|dim)?$/.test(c), s.id + ': незрозумілий акорд ' + c));
  }
});
t('записана гра -> кроки: акорд разом, мелодія по черзі', () => {
  const notes = [{ n: 48, t: 0, d: 1 }, { n: 64, t: 0.02, d: 1 }, { n: 67, t: 1, d: 3 }, { n: 72, t: 4, d: 1 }];
  const r = Smf.steps(notes, 'all'); assert.deepStrictEqual(r.steps, [[48, 64], 67, 72]); assert.deepStrictEqual(r.beats, [1, 3, 1]);
});
t('ноти з картинки відео: де клавіші, що загорілось, довгі ноти', () => {
  const V = require('../js/vision.js');
  const k = V.keys({ x: 100, y: 200 }, { x: 240, y: 200 }, { x: 110, y: 150 }, 420, 60); // біла клавіша 20 px
  assert.strictEqual(k.find(q => q.n === 60).x, 100); assert.strictEqual(k.find(q => q.n === 72).x, 240);
  assert.deepStrictEqual([k.find(q => q.n === 61).x, k.find(q => q.n === 61).y], [110, 150]);
  assert.ok(!k.some(q => q.n === 65 && q.y === 150)); assert.ok(k.some(q => q.n === 59) && k[0].x >= 10);
  assert.ok(V.lit([80, 140, 230], [240, 240, 240]) && !V.lit([120, 120, 120], [240, 240, 240]) && !V.lit([238, 240, 236], [240, 240, 240]));
  const r = V.rest([{}, {}, {}, { black: true }], [[240, 240, 240], [80, 140, 230], [238, 238, 238], [20, 20, 20]]);
  assert.ok(V.lit([80, 140, 230], r[1]) && !V.lit([240, 240, 240], r[1]) && r[3][0] === 20);
  const tr = V.tracker(); [[0, []], [0.1, [60]], [0.2, [60, 64]], [0.3, [60, 64]], [0.4, [64]], [0.5, []]].forEach(([t, s]) => tr.frame(t, new Set(s)));
  assert.deepStrictEqual(tr.finish(0.6).map(x => [x.n, x.t, +x.d.toFixed(2)]), [[60, 0.1, 0.3], [64, 0.2, 0.3]]);
});
t('номери пальців у піснях', () => {
  const F = require('../engine/fingers.js');
  assert.deepStrictEqual(F.forSteps([60, 62, 64, 65, 67]), ['1', '2', '3', '4', '5']);
  assert.deepStrictEqual(F.forSteps([67, 65, 64, 62, 60]), ['5', '4', '3', '2', '1']);
  assert.deepStrictEqual(F.forSteps([48, 50, 52, 53, 55]), ['5', '4', '3', '2', '1']);
  assert.deepStrictEqual(F.forSteps([36, 43, 48, 43]), ['5', '2', '1', '2']);
  assert.deepStrictEqual(F.forSteps([[60, 64, 67], [48, 52, 55], [36, 60, 64, 67]]), ['1-3-5', '5-3-1', '5-1-3-5']);
  assert.deepStrictEqual(F.forSteps([[57, 60, 64]], 'right'), ['1-3-5']);
  assert.deepStrictEqual(F.forSteps([45, [57, 60, 64]], 'right'), ['5', '1-3-5']);
  for (const f of F.forSteps([60, 72, 61, 80, 55, 40, [41, 43], [62, 63]])) assert.ok(/^[1-5](-[1-5])*$/.test(f), f);
});
console.log(`\nУсе гаразд: ${ok} перевірок.`);
