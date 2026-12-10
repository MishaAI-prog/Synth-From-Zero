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
// MusicXML: акорд, дві нотні лінійки (backup), ліга, пауза, форшлаг; .mxl (zip) так само.
const Mx = require('../engine/mxml.js');
const XML = `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "x.dtd">
<score-partwise version="4.0"><work><work-title>Тест</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>2</divisions><staves>2</staves></attributes><direction><sound tempo="90"/></direction>
<note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff></note>
<note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>2</duration><tie type="start"/><staff>1</staff></note>
<backup><duration>4</duration></backup>
<note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><staff>2</staff></note>
<note><chord/><pitch><step>G</step><octave>3</octave></pitch><duration>4</duration><staff>2</staff></note>
</measure><measure number="2"><note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>2</duration><tie type="stop"/><staff>1</staff></note>
<note><rest/><duration>2</duration><staff>1</staff></note><note><grace/><pitch><step>A</step><octave>4</octave></pitch><staff>1</staff></note>
<note><pitch><step>B</step><octave>4</octave></pitch><duration>2</duration><staff>1</staff></note></measure></part></score-partwise>`;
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
t('MusicXML: ноти, акорди, дві руки, ліги', () => {
  const m = Mx.parseXml(XML);
  assert.strictEqual(m.bpm, 90); assert.strictEqual(m.name, 'Тест');
  assert.deepStrictEqual(m.notes.map(x => [x.n, x.t, x.d]), [[48, 0, 2], [55, 0, 2], [64, 0, 1], [66, 1, 2], [71, 4, 1]]);
  const r = Smf.steps(m.notes, 'top'); assert.deepStrictEqual(r.steps, [64, 66, 71]); assert.deepStrictEqual(r.beats, [1, 3, 1]);
  assert.deepStrictEqual(Smf.steps(m.notes, 'all').steps, [[48, 55, 64], 66, 71]);
});
(async () => {
  const z = require('zlib'), files = [['META-INF/container.xml', '<container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>'], ['score.xml', XML]];
  const loc = [], cen = []; let off = 0;
  for (const [nm, txt] of files) {
    const raw = Buffer.from(txt), d = z.deflateRawSync(raw), n = Buffer.from(nm), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, n, d); cen.push(c, n); off += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  const m = await Mx.parse(new Uint8Array(Buffer.concat([...loc, cd, e])));
  assert.strictEqual(m.notes.length, 5); ok++; console.log('✓ MusicXML у стиснутому .mxl');
  console.log(`\nУсе гаразд: ${ok} перевірок.`);
})().catch(e => { console.error(e); process.exit(1); });
