// Читаємо ноти з файлів Guitar Pro 7/8 (.gp). Такий файл - zip-архів, а в ньому Content/score.gpif (XML).
// Лише читаємо байти файлу, нікуди не надсилаємо. Повертаємо те саме, що Smf.parse: { notes, bpm, name }.
// Висоту ноти беремо з самого файлу (Midi або ConcertPitch), а якщо там лише лад і струна - рахуємо зі строю
// струн і каподастра. Це вже реальна висота звуку: «Transpose» доріжки (гітара записується на октаву вище) не чіпаємо.
// У ConcertPitch октави рахуються на одну більше, ніж зазвичай (Фа першої октави, MIDI 65, там «F5») - перевірено на файлах alphaTab. Барабани пропускаємо. Повтори (репризи) не розгортаємо: ноти йдуть так, як написані.
(function (root) {
  const X = root.Mxml || (typeof require !== 'undefined' ? require('./mxml.js') : null);
  const { tree, kid, kids, txt } = X;
  const LEN = { Whole: 4, Half: 2, Quarter: 1, Eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625, '128th': 0.03125 };
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const ACC = { '#': 1, '##': 2, b: -1, bb: -2, Sharp: 1, Flat: -1, DoubleSharp: 2, DoubleFlat: -2 };
  const ids = e => txt(e).split(/\s+/).filter(Boolean).map(Number);
  const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
  // Властивість <Property name="..."> у <Properties>.
  const prop = (e, name) => { const ps = kid(e, 'Properties'); return ps ? ps.kids.find(p => p.tag === 'Property' && p.attrs.name === name) : null; };

  function parseGpif(src) {
    const doc = tree(src), g = kid(doc, 'GPIF');
    if (!g) throw Error('Це не файл Guitar Pro 7/8.');
    const byId = (list, tag) => { const m = {}; kids(kid(g, list), tag).forEach(e => { m[e.attrs.id] = e; }); return m; };
    const BARS = byId('Bars', 'Bar'), VOICES = byId('Voices', 'Voice'), BEATS = byId('Beats', 'Beat'), NOTES = byId('Notes', 'Note'), RH = byId('Rhythms', 'Rhythm');
    const score = kid(g, 'Score'), name = dec(txt(kid(score, 'Title')));
    // Темп - перша автоматизація Tempo («120 2» - 120 ударів четвертними).
    let bpm = 0;
    const autos = kid(kid(g, 'MasterTrack'), 'Automations');
    for (const a of kids(autos, 'Automation')) if (txt(kid(a, 'Type')) === 'Tempo') { const v = parseFloat(txt(kid(a, 'Value'))); if (v > 0) { bpm = Math.round(v); break; } }
    // Доріжки: стрій струн, каподастр, транспозиція, чи це барабани.
    const tracks = kids(kid(g, 'Tracks'), 'Track').map(tr => {
      const staff = kid(kid(tr, 'Staves'), 'Staff') || tr;
      const tun = prop(staff, 'Tuning') || prop(tr, 'Tuning');
      const capo = prop(staff, 'CapoFret') || prop(tr, 'CapoFret');
      const iset = kid(tr, 'InstrumentSet'), type = txt(kid(iset, 'Type'));
      return {
        tuning: tun ? ids(kid(tun, 'Pitches')) : [], capo: capo ? +txt(kid(capo, 'Fret')) || 0 : 0,
        drums: /drum|percussion/i.test(type) || /drum|percussion/i.test(txt(kid(tr, 'Name'))) && !tun
      };
    });
    const pitch = (note, tk) => {
      const mi = prop(note, 'Midi'); if (mi && txt(kid(mi, 'Number')) !== '') return +txt(kid(mi, 'Number'));
      const cp = prop(note, 'ConcertPitch');
      if (cp) { const p = kid(cp, 'Pitch'), st = STEP[txt(kid(p, 'Step')).toUpperCase()]; if (st !== undefined) return +txt(kid(p, 'Octave')) * 12 + st + (ACC[txt(kid(p, 'Accidental'))] || 0); }
      const s = prop(note, 'String'), f = prop(note, 'Fret');
      if (s && f && tk.tuning.length) { const open = tk.tuning[+txt(kid(s, 'String'))]; if (open !== undefined) return open + (+txt(kid(f, 'Fret')) || 0) + tk.capo; }
      return null;
    };
    const len = rid => {
      const r = RH[rid]; if (!r) return 1;
      let d = LEN[txt(kid(r, 'NoteValue'))] || 1;
      const dot = kid(r, 'AugmentationDot'), c = dot ? +dot.attrs.count || 1 : 0;
      if (c === 1) d *= 1.5; else if (c >= 2) d *= 1.75;
      const tu = kid(r, 'PrimaryTuplet'); if (tu && +tu.attrs.num > 0 && +tu.attrs.den > 0) d *= +tu.attrs.den / +tu.attrs.num;
      return d;
    };
    const notes = [], tied = {};
    let t = 0;
    for (const mb of kids(kid(g, 'MasterBars'), 'MasterBar')) {
      const ts = (txt(kid(mb, 'Time')) || '4/4').split('/'), barLen = (+ts[0] || 4) * 4 / (+ts[1] || 4);
      ids(kid(mb, 'Bars')).forEach((bid, ti) => {
        const tk = tracks[ti], bar = BARS[bid]; if (!tk || tk.drums || !bar) return;
        ids(kid(bar, 'Voices')).forEach(vid => {
          const v = VOICES[vid]; if (vid < 0 || !v) return;
          let at = t;
          for (const beatId of ids(kid(v, 'Beats'))) {
            const b = BEATS[beatId]; if (!b) continue;
            if (kid(b, 'GraceNotes')) continue;            // форшлаги пропускаємо
            const d = len((kid(b, 'Rhythm') || { attrs: {} }).attrs.ref);
            for (const nid of ids(kid(b, 'Notes'))) {
              const nt = NOTES[nid]; if (!nt) continue;
              let n = pitch(nt, tk); if (n === null || !(n >= 0 && n < 128)) continue;
              const tie = kid(nt, 'Tie'), key = ti + ':' + n;
              if (tie && tie.attrs.destination === 'true' && tied[key]) { tied[key].d = at + d - tied[key].t; continue; }
              const x = { n, t: at, d, vel: 80, tr: ti }; notes.push(x); tied[key] = x;
            }
            at += d;
          }
        });
      });
      t += barLen;
    }
    notes.sort((a, c) => a.t - c.t || a.n - c.n);
    return { fmt: 'gp', notes, bpm: bpm || 100, name };
  }

  async function parse(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (!(b[0] === 0x50 && b[1] === 0x4b)) {
      const head = new TextDecoder().decode(b.subarray(0, 40));
      if (/^BCF/.test(head)) throw Error('Це файл Guitar Pro 6 (.gpx), його я поки не читаю. Пошукай ту саму пісню у форматі .gp, MIDI або MusicXML.');
      if (/FICHIER GUITAR PRO/i.test(head)) throw Error('Це старий файл Guitar Pro (.gp3/.gp4/.gp5), його я поки не читаю. Пошукай ту саму пісню у форматі .gp, MIDI або MusicXML.');
      throw Error('Це не файл Guitar Pro 7/8.');
    }
    const src = await X.unzip(b, n => /score\.gpif$/i.test(n));
    if (!src) throw Error('У файлі .gp немає нот (score.gpif).');
    return parseGpif(src);
  }
  const api = { parse, parseGpif };
  if (typeof module !== 'undefined') module.exports = api; else root.Gp = api;
})(typeof window !== 'undefined' ? window : globalThis);
