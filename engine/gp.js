// Читаємо ноти з файлів Guitar Pro: 7/8 (.gp) і старих 3/4/5 (.gp3, .gp4, .gp5; нижче). Такий файл - zip-архів, а в ньому Content/score.gpif (XML).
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


  // ---------- Старі файли Guitar Pro 3, 4, 5 (.gp3, .gp4, .gp5) - двійковий формат ----------
  // Порядок полів звірено з відкритим кодом alphaTab (Gp3To5Importer, ліцензія MPL-2.0); код тут свій.
  // Нам потрібні лише ноти, тож решту полів (ефекти, акорди, оформлення) читаємо й пропускаємо.
  function parseBin(b) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = 0;
    const need = n => { if (p + n > b.length) throw Error('Файл Guitar Pro обірваний або пошкоджений.'); };
    const u8 = () => { need(1); return b[p++]; }, s8 = () => { need(1); return dv.getInt8(p++); };
    const i16 = () => { need(2); const v = dv.getInt16(p, true); p += 2; return v; };
    const i32 = () => { need(4); const v = dv.getInt32(p, true); p += 4; return v; };
    const skip = n => { need(n); p += n; };
    // Текст буває в UTF-8 або в кодуванні Windows (кирилиця - 1251): спершу пробуємо UTF-8.
    const utf = new TextDecoder('utf-8', { fatal: true }), win = new TextDecoder('windows-1251');
    const str = n => { if (n < 0 || n > 100000) throw Error('Пошкоджений файл Guitar Pro.'); need(n); const x = b.subarray(p, p + n); p += n; try { return utf.decode(x); } catch (e) { return win.decode(x); } };
    const strByteLen = len => { const n = u8(); const v = str(len); return v.slice(0, Math.min(n, len)); };
    const strIntUnused = () => { skip(4); return str(u8()); };   // int (не потрібне) + байт довжини + текст
    const strInt = () => str(i32());
    const strIntByte = () => { const n = i32() - 1; u8(); return str(n); };
    const bounded = (v, max) => { if (v < 0 || v > max) throw Error('Пошкоджений файл Guitar Pro.'); return v; };

    const head = strByteLen(30), m = /^FICHIER GUITAR PRO v(\d+)\.(\d+)/.exec(head);
    if (!m) throw Error('Це не файл Guitar Pro.');
    const V = +m[1] * 100 + +m[2];
    if (V < 300 || V >= 600) throw Error('Невідома версія Guitar Pro: ' + head);
    const title = strIntUnused(); strIntUnused(); const artist = strIntUnused();
    for (let i = 0; i < (V >= 500 ? 6 : 5); i++) strIntUnused();      // альбом, слова, (музика), авторське право, таб, інструкції
    for (let i = bounded(i32(), 1000); i > 0; i--) strIntUnused();      // примітки
    if (V < 500) u8();                                                   // тріольний свінг
    if (V >= 400) { i32(); for (let i = 0; i < 5; i++) { i32(); strInt(); } }   // слова пісні
    if (V >= 510) skip(19);
    if (V >= 500) { skip(30); for (let i = 0; i < 10; i++) strIntByte(); strIntByte(); }  // сторінка, підписи, назва темпу
    const bpm = i32();
    if (V >= 510) u8();
    i32(); if (V >= 400) u8();                                            // тональність
    skip(64 * 12);                                                       // MIDI-канали: 4 порти × 16 каналів × 12 байт
    if (V >= 500) skip(19 * 2 + 4);                                      // репризи, coda, segno
    const barCount = bounded(i32(), 2000), trackCount = bounded(i32(), 100);
    const bars = []; let num = 4, den = 4;
    for (let i = 0; i < barCount; i++) {
      const f = u8();
      if (f & 1) num = u8(); if (f & 2) den = u8();
      if (f & 8) u8();
      if ((f & 16) && V < 500) u8();
      if (f & 32) { strIntByte(); skip(4); }
      if (f & 64) { s8(); u8(); }
      if (V >= 500 && (f & 3)) skip(4);
      if (V >= 500) { u8(); u8(); u8(); }
      bars.push((num || 4) * 4 / (den || 4));
    }
    const tracks = [];
    for (let t = 0; t < trackCount; t++) {
      const f = u8(); strByteLen(40);
      const sc = i32(), tun = []; for (let i = 0; i < 7; i++) { const v = i32(); if (i < sc) tun.push(v); }
      i32(); i32(); i32(); i32();                                        // порт, канал, канал ефектів, кількість ладів
      const capo = i32(); skip(4);                                       // каподастр, колір
      if (V >= 500) { skip(5); i32(); i32(); i32(); skip(10); u8(); u8(); skip(16); if (V >= 510) { skip(4); strIntByte(); strIntByte(); } }
      tracks.push({ drums: !!(f & 1), tun, capo });
    }
    const readChord = () => {
      if (V >= 500) { skip(17); strByteLen(21); skip(4); i32(); skip(28); u8(); skip(5); skip(26); return; }
      if (u8() !== 0) {
        if (V >= 400) { skip(16); strByteLen(21); skip(4); i32(); skip(28); u8(); skip(5); skip(26); }
        else { skip(25); strByteLen(34); i32(); skip(24); skip(36); }
      } else { strIntByte(); if (i32() > 0) skip((V >= 406 ? 7 : 6) * 4); }
    };
    const readPoints = () => { u8(); i32(); for (let k = bounded(i32(), 400); k > 0; k--) { i32(); i32(); u8(); } };
    const readBeatFx = () => {
      const f = u8(), f2 = V >= 400 ? u8() : 0;
      if (f & 32) { s8(); if (V < 400) skip(4); }
      if (f2 & 4) readPoints();
      if (f & 64) { u8(); u8(); }
      if (f2 & 2) s8();
    };
    const readMix = () => {
      s8(); if (V >= 500) skip(16);
      const vals = [s8(), s8(), s8(), s8(), s8(), s8()];
      if (V >= 500) strIntByte();
      const tempo = i32();
      vals.forEach(v => { if (v >= 0) u8(); });
      if (tempo >= 0) { s8(); if (V >= 510) u8(); }
      if (V >= 400) u8();
      if (V >= 500) s8();
      if (V >= 510) { strIntByte(); strIntByte(); }
      return tempo;
    };
    const readNoteFx = () => {
      const f = u8(), f2 = V >= 400 ? u8() : 0;
      if (f & 1) readPoints();
      if (f & 16) { s8(); s8(); s8(); u8(); if (V >= 500) u8(); }       // форшлаг - пропускаємо
      if (f2 & 4) u8();
      if (f2 & 8) s8();
      if (f2 & 16) { const ty = u8(); if (V >= 500) { if (ty === 2) skip(3); else if (ty === 3) u8(); } }
      if (f2 & 32) { u8(); u8(); }
    };
    const LEN = { '-2': 4, '-1': 2, 0: 1, 1: 0.5, 2: 0.25, 3: 0.125, 4: 0.0625 };
    const TUP = { 3: 2, 5: 4, 6: 4, 7: 4, 9: 8, 10: 8, 11: 8, 12: 8, 13: 8 };
    const notes = [], last = {}; let t = 0, tempo0 = bpm;
    for (let bi = 0; bi < barCount; bi++) {
      for (let ti = 0; ti < trackCount; ti++) {
        const tk = tracks[ti];
        if (V >= 500) u8();
        for (let v = 0; v < (V >= 500 ? 2 : 1); v++) {
          let at = t;
          for (let k = bounded(i32(), 200); k > 0; k--) {
            const f = u8();
            if (f & 64) u8();
            let d = LEN[s8()] || 1;
            if (f & 1) d *= 1.5;
            if (f & 32) { const n = i32(); if (TUP[n]) d *= TUP[n] / n; }
            if (f & 2) readChord();
            if (f & 4) strIntUnused();
            if (f & 8) readBeatFx();
            if (f & 16) { const tp = readMix(); if (tp > 0 && !tempo0) tempo0 = tp; }
            const sf = u8();
            for (let i = 6; i >= 0; i--) {
              if (!(sf & (1 << i))) continue;
              const si = 6 - i, nf = u8(); let kind = 0, fret = null;
              if (nf & 32) kind = u8();
              if ((nf & 1) && V < 500) { u8(); u8(); }
              if (nf & 16) s8();
              if (nf & 32) fret = s8();
              if (nf & 128) { s8(); s8(); }
              if (V >= 500) { if (nf & 1) skip(8); u8(); }
              if (nf & 8) readNoteFx();
              if (fret === null || tk.drums || si >= tk.tun.length || kind === 3 || fret < 0) continue;
              const key = ti + ':' + v + ':' + si;
              if (kind === 2 && last[key]) { last[key].d = at + d - last[key].t; continue; }   // ліга: подовжуємо попередню ноту
              const n = tk.tun[si] + tk.capo + fret;
              if (n < 0 || n > 127) continue;
              const x = { n, t: at, d, vel: 80, tr: ti }; notes.push(x); last[key] = x;
            }
            if (V >= 500) { const f2 = i16(); if (f2 & 0x800) u8(); }
            at += d;
          }
        }
      }
      t += bars[bi];
    }
    notes.sort((a, c) => a.t - c.t || a.n - c.n);
    const name = [artist.trim(), title.trim()].filter(Boolean).join(' - ');
    return { fmt: 'gp' + Math.floor(V / 100), notes, bpm: tempo0 > 0 ? tempo0 : 100, name };
  }

  async function parse(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (!(b[0] === 0x50 && b[1] === 0x4b)) {
      const head = new TextDecoder().decode(b.subarray(0, 40));
      if (/^BCF/.test(head)) throw Error('Це файл Guitar Pro 6 (.gpx), його я поки не читаю. Пошукай ту саму пісню у форматі .gp5, .gp, MIDI або MusicXML.');
      if (/FICHIER GUITAR PRO/.test(head)) return parseBin(b);
      throw Error('Це не файл Guitar Pro.');
    }
    const src = await X.unzip(b, n => /score\.gpif$/i.test(n));
    if (!src) throw Error('У файлі .gp немає нот (score.gpif).');
    return parseGpif(src);
  }
  const api = { parse, parseGpif, parseBin };
  if (typeof module !== 'undefined') module.exports = api; else root.Gp = api;
})(typeof window !== 'undefined' ? window : globalThis);
