// Пісні акордами: лише послідовність акордів (без мелодії й слів), як у гітарній програмі.
// Акорди взято зі сторінок MyChords (посилання в кожній пісні), перевірено 8 грудня 2026. Їх підібрали слухачі, не автори пісень.
// Якщо на сторінці написано «для удобства: тональность -3» (акорди опустили для зручності), тут повертаємо їх
// в оригінальну тональність (+3), щоб можна було грати разом із записом.
// Права рука - акорд у зручному положенні біля середнього До, ліва - басова нота (основа акорду).
(function (root) {
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const UA = ['До', 'До♯', 'Ре', 'Ре♯', 'Мі', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Сі'];
  const KIND = { '': 'мажор', m: 'мінор', '7': 'септакорд' };
  // 'C#m' -> { root: 1, q: 'm' }
  const chord = s => { const m = /^([A-G])(#?)(m|7)?$/.exec(s); if (!m) throw Error('акорд ' + s); return { root: (PC[m[1]] + (m[2] ? 1 : 0)) % 12, q: m[3] || '' }; };
  const shift = (s, k) => { const c = chord(s); return SH[(c.root + k + 120) % 12] + c.q; };
  // Звуки акорду (без октави): мажор 0-4-7, мінор 0-3-7, септакорд спрощено до 0-4-10 (без квінти, щоб лишилось три клавіші).
  const pcs = s => { const c = chord(s); return (c.q === 'm' ? [0, 3, 7] : c.q === '7' ? [0, 4, 10] : [0, 4, 7]).map(x => (c.root + x) % 12); };
  // Обернення акорду, найближче до середнього До: щільно, приблизно від Соль малої до Соль першої октави.
  function voice(s) {
    const p = pcs(s); let best = null;
    for (let lo = 53; lo <= 64; lo++) {
      if (!p.includes(lo % 12)) continue;
      const v = [lo];
      while (v.length < 3) { let n = v[v.length - 1] + 1; while (!p.includes(n % 12) || v.some(x => x % 12 === n % 12)) n++; v.push(n); }
      const cost = Math.abs((v[0] + v[2]) / 2 - 61) + (v[2] - v[0]) * 0.3;
      if (!best || cost < best.cost) best = { v, cost };
    }
    return best.v;
  }
  const bass = s => { let n = 36 + chord(s).root; if (n < 40) n += 12; return n; }; // від Мі великої (40) до Ре♯ малої (51)
  const say = s => s + ': ' + voice(s).map(n => UA[n % 12]).join(' + ');
  const about = s => { const c = chord(s); return `${s} - ${UA[c.root]} ${KIND[c.q]}: ${voice(s).map(n => UA[n % 12]).join(' - ')}`; };

  // Ритм для «Послухати всю пісню»: події {t, n: [ноти], d, v} у долях. mark - номер акорду, щоб підсвітити клавіші.
  function groove(seq, style) {
    const ev = []; let t = 0;
    seq.forEach(([c, L], i) => {
      const v = voice(c), b = bass(c), at = (dt, n, d, vol) => { if (dt < L) ev.push({ t: t + dt, n, d, v: vol }); };
      ev.push({ t, n: [], d: 0, v: 0, mark: i });
      if (style === 'reggae') { // реггі: бас на 1 і 3, короткі удари акорду на 2 і 4
        at(0, [b], 1.6, 0.5); at(2, [b], 1.6, 0.42);
        at(1, v, 0.3, 0.24); at(3, v, 0.3, 0.24); if (L <= 2) at(1.5, v, 0.25, 0.16);
      } else if (style === 'ballad') { // балада: бас тримається, акорд перебором по восьмих
        at(0, [b], L * 0.95, 0.45);
        for (let k = 0; k < L * 2; k++) at(k / 2, [v[[0, 1, 2, 1][k % 4]]], 0.6, 0.26);
      } else { // хіп-хоп: бас із синкопою, акорд тягнеться весь такт
        at(0, [b], 1, 0.5); at(1.5, [b], 0.5, 0.4); at(2.75, [b], 0.75, 0.42);
        at(0, v, L * 0.9, 0.2);
      }
      t += L;
    });
    return { events: ev, beats: t };
  }

  const MC = 'https://mychords.net/en/miyagi/';
  const STYLE = { reggae: 'реггі', hiphop: 'хіп-хоп', ballad: 'повільна, перебором' };
  // [id, назва, виконавець, сторінка, акорди як на сайті [акорд, долі], зсув до оригіналу, ритм, приблизний темп, примітка]
  const LIST = [
    ['mg-sunshine', 'Sunshine', 'MiyaGi', MC + '96067-miyagi-sunshine.html', [['Em', 4], ['D', 4]], 0, 'reggae', 80, 'На сайті вся пісня на двох акордах.'],
    ['mg-sorry', 'Sorry', 'MiyaGi', MC + '110191-miyagi-sorry.html', [['Em', 4], ['C', 2], ['D', 2]], 0, 'ballad', 76, 'На сайті вся пісня на цих трьох акордах.'],
    ['mg-trench', 'Trenchtown', 'MiyaGi', MC + '116862-miyagi-trenchtown.html', [['Dm', 4], ['F', 2], ['C', 2]], 0, 'reggae', 80, 'На сайті вся пісня на цих трьох акордах.'],
    ['mg-samurai', 'Самурай', 'MiyaGi', MC + '118141-miyagi-samuraj.html', [['Am', 4], ['Em', 4], ['D', 4], ['C', 4]], 0, 'hiphop', 86, 'На сайті вся пісня на цих чотирьох акордах.'],
    ['mg-angel', 'Angel', 'MiyaGi', MC + '115877-miyagi-angel.html', [['A#', 2], ['Cm', 2], ['Gm', 4]], 3, 'reggae', 80, 'На сайті позначено «для зручності тональність -3», тому тут акорди повернуті на 3 півтони вгору, до запису.'],
    ['mg-texture', 'Texture', 'MiyaGi', MC + '126829-miyagi-texture-remastered.html', [['Am', 4], ['Dm', 4], ['E', 4], ['Am', 4]], 0, 'ballad', 76, 'На сайті вся пісня на цих акордах.'],
    ['mg-durman', 'Дурман', 'MiyaGi', MC + '94319-miyagi-durman.html', [['Cm', 4], ['Fm', 2], ['Gm', 2]], 0, 'reggae', 80, 'Так і вступ, і куплет.'],
    ['mg-captain', 'Captain', 'MiyaGi (ft. Эндшпиль)', MC + '107318-miyagi-captain-ft-jul.html', [['Fm', 4], ['D#', 4], ['Cm', 4], ['C#', 4], ['D#', 2], ['Cm', 2], ['Fm', 4]], 3, 'hiphop', 84, 'Це приспів. На сайті позначено «для зручності тональність -3», тому тут акорди повернуті на 3 півтони вгору, до запису. Багато чорних клавіш: це складніше.'],
    ['mg-kolibri', 'Колибри', 'MiyaGi', MC + '91334-miyagi-kolibri.html', [['Gm', 4], ['Dm', 4], ['A7', 4], ['Dm', 4]], -2, 'hiphop', 84, 'На сайті позначено «тональність +2», тому тут акорди повернуті на 2 півтони вниз, до запису. Септакорд спрощено до трьох звуків.'],
    ['mg-syn', 'Сын', 'MiyaGi', MC + '96289-miyagi-syn.html', [['Dm', 2], ['A#', 2], ['Dm', 2], ['A#', 2], ['Dm', 2], ['A#', 2], ['F', 2], ['Gm', 2]], 0, 'hiphop', 84, 'Так звучить вступ і куплет.']
  ];
  const V = {}, BASS = {}, SAY = {};
  const songs = LIST.map(([id, name, by, url, site, k, style, bpm, note]) => {
    const seq = site.map(([c, L]) => [shift(c, k), L]);
    const loop = seq.map(x => x[0]), uniq = [...new Set(loop)];
    uniq.forEach(c => { V[c] = voice(c); BASS[c] = bass(c); SAY[c] = say(c); });
    const steps = [], beats = [], sy = [];
    for (let r = 0; r < 2; r++) for (const [c, L] of seq) { steps.push(V[c]); beats.push(L); sy.push(SAY[c]); }          // коло акордів двічі
    for (const [c, L] of seq) { steps.push(BASS[c], V[c]); beats.push(1, Math.max(1, L - 1)); sy.push('бас ' + UA[BASS[c] % 12] + ' лівою рукою', SAY[c]); } // з басом
    const siteTxt = k ? ` (на сайті: ${site.map(x => x[0]).join(' – ')})` : '';
    return {
      id, name: `${name} - ${by}`, group: 'MiyaGi (акорди)', chords: loop, bpm, style, seq, steps, beats, say: sy, flats: false, split: seq.length * 2,
      find: `MiyaGi ${name}`,
      src: ['MyChords: «' + name + '»', url],
      intro: `Акорди по колу: <b>${loop.join(' – ')}</b>${siteTxt}. ${note}<br>${uniq.map(about).join(' · ')}.<br>Ритм: ${STYLE[style]}, темп приблизно ${bpm} ударів на хвилину.<br><span class="mut">Спершу коло двічі правою рукою, потім ліва рука додає бас перед кожним акордом. Мелодії тут немає: це супровід. Щоб звучало як пісня, увімкни оригінал і грай разом із ним. Акорди підібрали слухачі, а не автори, тож довіряй слуху: якщо під запис звучить фальшиво, напиши.</span>`,
      setup: { tone: 1, sus: false, bpm, note: 'Для гри разом із записом пасує фортепіано (001) або м\'який «PAD» (207).' }
    };
  });
  const api = { V, BASS, SAY, LIST, songs, groove, voice, shift };
  if (typeof module !== 'undefined') module.exports = api; else root.SongData = api;
})(typeof window !== 'undefined' ? window : globalThis);
