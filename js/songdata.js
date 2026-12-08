// Пісні акордами: лише послідовність акордів (без мелодії й слів), як у гітарній програмі.
// Акорди взято зі сторінок MyChords (посилання в кожній пісні). Їх підібрали слухачі, не автори пісень.
// Права рука - акорд у зручному положенні біля середнього До, ліва - басова нота (основа акорду).
(function (root) {
  // Акорд для правої руки і бас для лівої.
  const V = {
    Cm: ['G3', 'C4', 'Eb4'], C: ['G3', 'C4', 'E4'], Gm: ['G3', 'Bb3', 'D4'], G: ['G3', 'B3', 'D4'],
    Fm: ['Ab3', 'C4', 'F4'], F: ['A3', 'C4', 'F4'], G7: ['G3', 'B3', 'F4']
  };
  const BASS = { Cm: 'C3', C: 'C3', Gm: 'G2', G: 'G2', Fm: 'F2', F: 'F2', G7: 'G2' };
  const NOTE = { Cm: 'До мінор: Соль - До - Мі♭', C: 'До мажор: Соль - До - Мі', Gm: 'Соль мінор: Соль - Сі♭ - Ре', G: 'Соль мажор: Соль - Сі - Ре',
    Fm: 'Фа мінор: Ля♭ - До - Фа', F: 'Фа мажор: Ля - До - Фа', G7: 'Соль септакорд: Соль - Сі - Фа' };
  // Що написати над клавіатурою: назва акорду і клавіші правої руки.
  const SAY = {}; for (const c in NOTE) SAY[c] = c + ': ' + NOTE[c].split(': ')[1].replace(/ - /g, ' + ');
  const BASS_NAME = { C3: 'До', G2: 'Соль', F2: 'Фа' };
  const MC ='https://mychords.net/en/miyagi/';
  // [id, назва, виконавець, сторінка, коло акордів, примітка]
  const LIST = [
    ['mg-sunshine', 'Sunshine', 'MiyaGi', MC + '96067-miyagi-sunshine.html', ['Gm', 'C'], 'На сайті вся пісня на двох акордах.'],
    ['mg-sorry', 'Sorry', 'MiyaGi', MC + '110191-miyagi-sorry.html', ['Gm', 'G', 'C'], 'Gm і G відрізняються однією нотою: Сі♭ → Сі.'],
    ['mg-trench', 'Trenchtown', 'MiyaGi', MC + '116862-miyagi-trenchtown.html', ['Cm', 'F', 'G'], 'На сайті - ритм реггі.'],
    ['mg-samurai', 'Самурай', 'MiyaGi', MC + '118141-miyagi-samuraj.html', ['Gm', 'Gm', 'C', 'G'], ''],
    ['mg-angel', 'Angel', 'MiyaGi', MC + '115877-miyagi-angel.html', ['Gm', 'Gm', 'Cm'], 'На сайті тональність змінено для зручності (позначка «-3»), тому звучить нижче, ніж в оригіналі.'],
    ['mg-texture', 'Texture', 'MiyaGi', MC + '126829-miyagi-texture-remastered.html', ['Gm', 'Cm', 'G', 'Gm'], ''],
    ['mg-durman', 'Дурман', 'MiyaGi', MC + '94319-miyagi-durman.html', ['Gm', 'Fm', 'Cm'], ''],
    ['mg-captain', 'Captain', 'MiyaGi (ft. Jul)', MC + '107318-miyagi-captain-ft-jul.html', ['Cm', 'Gm', 'Fm', 'Fm'], 'Це куплет; у приспіві ті самі акорди. На сайті тональність змінено для зручності (позначка «-3»).'],
    ['mg-kolibri', 'Колибри', 'MiyaGi', MC + '91334-miyagi-kolibri.html', ['Cm', 'Cm', 'G7', 'Cm'], 'G7 - акорд із чотирьох звуків; тут він спрощений до трьох (Соль - Сі - Фа). На сайті тональність змінено (позначка «+2»).'],
    ['mg-syn', 'Сын', 'MiyaGi', MC + '96289-miyagi-syn.html', ['Fm', 'Cm', 'Fm', 'Cm', 'G', 'Fm'], '']
  ];
  const songs = LIST.map(([id, name, by, url, loop, note]) => {
    const uniq = [...new Set(loop)];
    const steps = [], beats = [], say = [];
    for (let k = 0; k < 2; k++) for (const c of loop) { steps.push(V[c]); beats.push(4); say.push(SAY[c]); }      // коло акордів двічі, по 4 долі
    for (const c of loop) { steps.push(BASS[c], V[c]); beats.push(1, 3); say.push('бас ' + BASS_NAME[BASS[c]] + ' лівою рукою', SAY[c]); } // з басом
    return {
      id, name: `${name} - ${by}`, group: 'MiyaGi (акорди)', chords: loop, bpm: 70, steps, beats, say, flats: true, split: loop.length * 2,
      find: `MiyaGi ${name}`,
      src: ['MyChords: «' + name + '»', url],
      intro: `Акорди по колу: <b>${loop.join(' – ')}</b>. ${note}<br>${uniq.map(c => NOTE[c]).join(' · ')}.<br><span class="mut">Спершу коло двічі правою рукою (кожен акорд тримай 4 долі), потім ліва рука додає бас перед кожним акордом. Мелодії тут немає: це супровід, під який можна співати чи грати разом із записом. Акорди підібрали слухачі, а не автори, тому послухай оригінал і довіряй слуху.</span>`,
      setup: { tone: 207, sus: true, bpm: 0, note: 'Для акордів пасує м\'який тембр «PAD» (207 або 221) чи фортепіано (001).' }
    };
  });
  const api = { V, BASS, SAY, LIST, songs };
  if (typeof module !== 'undefined') module.exports = api; else root.SongData = api;
})(typeof window !== 'undefined' ? window : globalThis);
