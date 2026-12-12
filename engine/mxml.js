// Читаємо ноти у форматі MusicXML (.musicxml, .xml і стиснутий .mxl), який дає MuseScore та інші сайти нот.
// Лише читаємо байти файлу, нікуди не надсилаємо. Повертаємо те саме, що Smf.parse: { notes, bpm, name }.
// Повтори (репризи) не розгортаємо: ноти йдуть так, як написані.
(function (root) {
  // Дуже простий розбір XML: дерево з {tag, attrs, kids, text}.
  function tree(src) {
    const top = { tag: '#', kids: [] }, stack = [top];
    src = src.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;')).replace(/<!--[\s\S]*?-->/g, '').replace(/<\?[\s\S]*?\?>/g, '').replace(/<!DOCTYPE[^>[]*(\[[\s\S]*?\])?>/i, '');
    const re = /<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)/g; let m;
    while ((m = re.exec(src))) {
      const cur = stack[stack.length - 1];
      if (m[5] !== undefined) { if (m[5].trim()) cur.text = (cur.text || '') + m[5]; continue; }
      if (m[1]) { if (stack.length > 1) stack.pop(); continue; }
      const attrs = {}; m[3].replace(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, k, __, a, b) => { attrs[k] = a !== undefined ? a : b; });
      const el = { tag: m[2], attrs, kids: [] }; cur.kids.push(el);
      if (!m[4]) stack.push(el);
    }
    return top;
  }
  const kid = (e, t) => e && e.kids.find(k => k.tag === t);
  const kids = (e, t) => e ? e.kids.filter(k => k.tag === t) : [];
  const txt = e => (e && e.text || '').trim();
  const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  function parseXml(src) {
    const doc = tree(src);
    const score = kid(doc, 'score-partwise');
    if (!score) throw Error(kid(doc, 'score-timewise') ? 'Цей MusicXML записаний «за тактами» (timewise), я його не читаю. Скачай MIDI.' : 'Це не MusicXML-файл.');
    const work = kid(score, 'work'), mv = kid(score, 'movement-title');
    let name = txt(kid(work, 'work-title')) || txt(mv);
    if (!name) { const cr = kid(score, 'credit'); const w = cr && kid(cr, 'credit-words'); name = txt(w); }
    const notes = []; let bpm = 0;
    kids(score, 'part').forEach((part, pi) => {
      let div = 1, t = 0, last = 0; const tied = {};
      for (const meas of kids(part, 'measure')) {
        for (const e of meas.kids) {
          if (e.tag === 'attributes') { const d = +txt(kid(e, 'divisions')); if (d > 0) div = d; }
          else if (e.tag === 'sound' || e.tag === 'direction') {
            const s = e.tag === 'sound' ? e : kid(e, 'sound'); if (!bpm && s && +s.attrs.tempo > 0) bpm = Math.round(+s.attrs.tempo);
          }
          else if (e.tag === 'backup') t -= (+txt(kid(e, 'duration')) || 0) / div;
          else if (e.tag === 'forward') t += (+txt(kid(e, 'duration')) || 0) / div;
          else if (e.tag === 'note') {
            if (kid(e, 'grace') || kid(e, 'cue')) continue;
            const d = (+txt(kid(e, 'duration')) || 0) / div, chord = !!kid(e, 'chord');
            const at = chord ? last : t; if (!chord) { last = t; t += d; }
            const p = kid(e, 'pitch'); if (!p || kid(e, 'rest')) continue;
            const st = STEP[txt(kid(p, 'step')).toUpperCase()]; if (st === undefined) continue;
            const n = (+txt(kid(p, 'octave')) + 1) * 12 + st + Math.round(+txt(kid(p, 'alter')) || 0);
            const staff = +txt(kid(e, 'staff')) || 1, tr = pi * 10 + staff, ties = kids(e, 'tie').map(x => x.attrs.type);
            const key = tr + ':' + n;
            if (ties.includes('stop') && tied[key]) { tied[key].d += d; if (!ties.includes('start')) delete tied[key]; continue; }
            const x = { n, t: at, d, vel: 80, tr }; notes.push(x);
            if (ties.includes('start')) tied[key] = x;
          }
        }
      }
    });
    notes.sort((a, c) => a.t - c.t || a.n - c.n);
    return { fmt: 'xml', notes, bpm: bpm || 100, name };
  }

  // .mxl - це zip-архів. Шукаємо в ньому головний файл нот і розпаковуємо його вбудованими засобами браузера.
  async function unzip(b, want) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), files = {};
    let e = b.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw Error('Пошкоджений файл .mxl.');
    let p = dv.getUint32(e + 16, true); const cnt = dv.getUint16(e + 10, true);
    for (let i = 0; i < cnt; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      files[new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl))] = { meth, csz, off };
      p += 46 + nl + xl + cl;
    }
    const read = async (nm, bytes) => {
      const f = files[nm]; if (!f) return null;
      const s = f.off + 30 + dv.getUint16(f.off + 26, true) + dv.getUint16(f.off + 28, true), raw = b.subarray(s, s + f.csz);
      let out;
      if (f.meth === 0) out = raw;
      else if (f.meth !== 8) throw Error('Невідомий спосіб стискання в архіві.');
      else if (typeof DecompressionStream === 'undefined') throw Error('Цей браузер не вміє розпаковувати архіви. Розпакуй файл сам.');
      else out = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      return bytes ? out : new TextDecoder().decode(out);
    };
    if (want === '*') return { names: Object.keys(files), read: nm => read(nm, true) };   // усі файли архіву (байти)
    if (want) { const nm = Object.keys(files).find(want); return nm ? read(nm) : null; }
    const cont = await read('META-INF/container.xml');
    let main = cont && (cont.match(/full-path\s*=\s*["']([^"']+)["']/) || [])[1];
    if (!main || !files[main]) main = Object.keys(files).find(n => !n.startsWith('META-INF') && /\.(musicxml|xml)$/i.test(n));
    if (!main) throw Error('У файлі .mxl немає нот.');
    return read(main);
  }

  async function parse(buf) {
    const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    const src = b[0] === 0x50 && b[1] === 0x4b ? await unzip(b) : new TextDecoder().decode(b);
    return parseXml(src);
  }
  const api = { parse, parseXml, tree, kid, kids, txt, unzip };
  if (typeof module !== 'undefined') module.exports = api; else root.Mxml = api;
})(typeof window !== 'undefined' ? window : globalThis);
