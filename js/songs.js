// «Мої пісні»: її власні пісні. Додаються з MIDI-файлу (.mid) або з готового списку SONGS нижче.
// Чужих пісень тут немає: список для неї буде окремий. Тут лише власні вправи програми «у стилі» (мелодії вигадані нами).
// Формат запису:
//   { id: 'unique', name: 'Назва', src: ['Звідки ноти', 'https://...'], bpm: 80, steps: 'C4 D4 E4 ...' або масив, beats: [1,1,2,...], setup: { tone, sus, bpm, note } }
(function () {
  const AM = ['A3', 'C4', 'E4'], FF = ['A3', 'C4', 'F4'], CC = ['G3', 'C4', 'E4'], GG = ['G3', 'B3', 'D4'];
  const SONGS = [
    { id: 'ex-loop', name: 'Вправа: мінорне коло Am - F - C - G', own: true, bpm: 70, steps: [AM, AM, FF, FF, CC, CC, GG, GG, AM, AM, FF, FF, CC, CC, GG, AM], beats: [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
      setup: { tone: 207, sus: true, bpm: 70, note: 'Кожен акорд двічі, тримай до наступного.' } },
    { id: 'ex-mel', name: 'Вправа: повільна мелодія в ля мінорі', own: true, bpm: 72, steps: 'A4 C5 B4 A4 E4 G4 A4 F4 A4 G4 F4 E4 D4 E4 C4 E4 A4', beats: [1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2, 1, 1, 4],
      setup: { tone: 176, sus: false, bpm: 72, note: 'Права рука. Великий палець на Мі (E4), далі як зручно.' } },
    { id: 'ex-bass', name: 'Вправа: бас і акорди (дві руки)', own: true, bpm: 66, steps: ['A2', AM, 'F2', FF, 'C3', CC, 'G2', GG, 'A2', AM, 'F2', FF, 'C3', CC, 'G2', GG], beats: [1, 3, 1, 3, 1, 3, 1, 3, 1, 3, 1, 3, 1, 3, 1, 3],
      setup: { tone: 1, sus: true, bpm: 66, note: 'Ліва рука - низька нота, права - акорд.' } },
    ...((window.SongData && window.SongData.songs) || [])
  ];
  const U = window.UI, St = window.Store, st = St.st, N = window.Notes, $ = U.$, esc = U.esc;
  // Де шукати ноти пісні: пошук на сайтах (відкривається в браузері). Програма нічого не скачує сама.
  const FIND = [
    ['MuseScore (ноти й MIDI)', q => 'https://musescore.com/sheetmusic?text=' + encodeURIComponent(q)],
    ['Google: MIDI-файл', q => 'https://www.google.com/search?q=' + encodeURIComponent(q + ' midi')],
    ['YouTube: відеоурок на піаніно', q => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q + ' piano tutorial')]
  ];
  const findLinks = q => FIND.map(([t, u]) => `<a class="btn ghost" href="${esc(u(q))}" target="_blank" rel="noopener">${esc(t)}</a>`).join('');
  const FIND_NOTE = '<p class="mut small">Відкриється сайт у браузері. На MuseScore скачати MIDI можна після реєстрації, частина нот там платна. Скачуй лише файли <b>.mid</b> або <b>.midi</b>; файли .exe та інші не відкривай. Потім: «Додати пісню з MIDI-файлу» тут, у «Мої пісні». Ноти на цих сайтах записали слухачі, тож перевір кнопкою «Послухати зразок».</p>';
  // Готові ноти MiyaGi на MuseScore (знайдено пошуком 8 грудня 2026). «офіційні» - видані самим MuseScore, можуть бути платні.
  const READY = [
    ['Kosandra - Miyagi & Andy Panda', 'для початківців', 'https://musescore.com/user/34246004/scores/5992330'],
    ['Kosandra - Miyagi & Andy Panda (інший варіант)', 'для початківців', 'https://musescore.com/user/5044676/scores/7090432'],
    ['Kosandra - Miyagi & Andy Panda (ще один)', 'для початківців', 'https://musescore.com/user/5814676/scores/15033415'],
    ['Marmalade - Miyagi & Andy Panda', 'для початківців, офіційні', 'https://musescore.com/user/90375058/scores/22199272'],
    ['I Got Love - Miyagi, Эндшпиль', 'середній рівень, офіційні', 'https://musescore.com/user/90375058/scores/23889169'],
    ['Патрон - Miyagi & Andy Panda', 'середній рівень, офіційні', 'https://musescore.com/user/90375058/scores/22199335']
  ];
  const all = () => [...SONGS.map(s => Object.assign({ base: true }, s, { steps: N.seq(s.steps) })), ...st.songs];
  window.SongList = all;

  U.screens.songs = el => {
    const list = all();
    el.innerHTML = `<p class="eyebrow">Мої пісні</p><h2>Мої пісні</h2>
      <p class="mut">Додай пісню з MIDI-файлу (.mid): я візьму з нього ноти, і ти вчитимеш пісню кроками або в грі.</p>
      <div class="card"><div class="row">
        <label class="filebtn main">Додати пісню з MIDI-файлу<input type="file" id="mf" accept=".mid,.midi" hidden></label>
        <label class="small">Що вчити: <select id="hand"><option value="top">лише мелодію (права рука)</option><option value="all">усі ноти</option><option value="low">лише бас (ліва рука)</option></select></label></div>
        <p class="mut small">Файл лишається на цьому пристрої, нікуди не надсилається. Барабани з файлу не беру. До кожної пісні можна записати, який тембр і темп ставити на синтезаторі.</p>
        <div class="row"><button class="ghost" id="toSetup">Як налаштувати синтезатор</button></div></div>
      <div class="card"><h3>Де знайти ноти пісні</h3>
        <div class="row"><input id="fq" placeholder="виконавець і назва пісні" maxlength="80" style="flex:1;min-width:12em"></div>
        <div class="row" id="fl">${findLinks('')}</div>
        <p><b>Уже знайдено на MuseScore (MiyaGi):</b></p>
        <ul class="ready">${READY.map(r => `<li><a href="${esc(r[2])}" target="_blank" rel="noopener">${esc(r[0])}</a> <span class="mut small">· ${esc(r[1])}</span></li>`).join('')}</ul>${FIND_NOTE}</div>
      ${list.length ? [...new Set(list.map(s => s.group || (s.base ? 'Вправи програми' : 'Додала сама')))].map(g => `<h3 class="sgH">${esc(g)}</h3><ul class="songs">${list.filter(s => (s.group || (s.base ? 'Вправи програми' : 'Додала сама')) === g).map(s => `<li><button data-s="${esc(s.id)}" class="b2">${esc(s.name)}<small>${s.chords ? esc(s.chords.join(' – ')) : s.steps.length + ' кроків'}${s.own ? ' · вправа програми' : s.base ? '' : ' · додала сама'}</small></button>${s.base ? '' : `<button class="ghost small" data-del="${esc(s.id)}">Видалити</button>`}</li>`).join('')}</ul>`).join('') : '<p class="mut">Пісень поки немає.</p>'}`;
    $('mf').onchange = async () => {
      const f = $('mf').files[0]; if (!f) return;
      try {
        const m = window.Smf.parse(new Uint8Array(await f.arrayBuffer()));
        const notes = m.notes.filter(x => N.fits(x.n));
        if (!notes.length) throw Error('У файлі немає нот, які є на CT-S300.');
        const r = window.Smf.steps(notes, $('hand').value);
        const name = (m.name || f.name.replace(/\.midi?$/i, '')).slice(0, 60);
        st.songs.push({ id: 'u' + Date.now(), name, steps: r.steps.slice(0, 2000), beats: r.beats.slice(0, 2000), bpm: Math.min(200, Math.max(40, m.bpm)) });
        St.save(); U.toast('Додано: ' + name); U.go('songs');
      } catch (e) { U.toast('Не вдалося прочитати файл: ' + e.message, 8000); }
    };
    $('toSetup').onclick = () => U.go('setup');
    const fl = () => { const q = $('fq').value.trim(); $('fl').innerHTML = findLinks(q); $('fl').querySelectorAll('a').forEach(a => { a.onclick = e => { if (!q) { e.preventDefault(); U.toast('Спершу напиши назву пісні.'); $('fq').focus(); } }; }); };
    $('fq').oninput = fl; fl();
    el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => U.go('song', b.dataset.s); });
    el.querySelectorAll('[data-del]').forEach(b => {
      let armed = false;
      b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Точно видалити?'; return; } st.songs = st.songs.filter(s => s.id !== b.dataset.del); delete st.setups[b.dataset.del]; St.save(); U.go('songs'); };
    });
  };

  // Пісня: спершу налаштування синтезатора, потім кроки по 8 нот.
  U.screens.song = (el, id, go) => {
    const s = all().find(x => x.id === id); if (!s) return U.go('songs');
    if (go !== 'play') {
      const draw = () => {
        el.innerHTML = `<p class="eyebrow">Пісня</p><h2>${esc(s.name)}</h2>${s.own ? '<p class="mut small">Власна вправа програми: мелодію й акорди склали ми, це не чужа пісня.</p>' : ''}${s.intro ? `<div class="card"><p>${s.intro}</p>${s.find ? `<p><b>Ноти мелодії й MIDI цієї пісні:</b></p><div class="row">${findLinks(s.find)}</div>${FIND_NOTE}` : ''}${s.src ? `<p class="src small mut">Джерело акордів: <a href="${esc(s.src[1])}" target="_blank" rel="noopener">${esc(s.src[0])}</a></p>` : ''}</div>` : ''}
          ${window.Setup.card(s.id, s.setup)}
          <div class="row"><button class="main big" id="sgGo">Почати</button><button class="ghost" id="sgEdit">Змінити налаштування</button><button class="ghost" id="sgHow">Як налаштувати синтезатор</button><button class="ghost" id="sgBack">До пісень</button></div>
          <div id="sgForm"></div>`;
        $('sgGo').onclick = () => U.go('song', s.id, 'play');
        $('sgEdit').onclick = () => { window.Setup.form($('sgForm'), s.id, s.setup, draw); $('sgForm').scrollIntoView({ behavior: 'smooth' }); };
        $('sgHow').onclick = () => U.go('setup'); $('sgBack').onclick = () => U.go('songs');
      };
      return draw();
    }
    const parts = [];
    const cuts = s.split ? [0, s.split, s.steps.length] : [0, s.steps.length], starts = [];
    for (let c = 0; c < cuts.length - 1; c++) for (let i = cuts[c]; i < cuts[c + 1]; i += 8) starts.push([i, Math.min(i + 8, cuts[c + 1])]);
    for (const [i, j] of starts) parts.push({ text: s.chords ? (s.split && i >= s.split ? `Частина ${parts.length + 1}. Тепер із басом: спершу низька нота лівою рукою, потім акорд правою.` : `Частина ${parts.length + 1}. Акорди по черзі правою рукою: натисни підсвічені клавіші разом.`) : `Частина ${parts.length + 1}. Грай ноти по черзі, підсвічена клавіша - наступна.`, play: s.steps.slice(i, j), say: s.say && s.say.slice(i, j), flats: !!s.flats, beats: s.beats && s.beats.slice(i, j), bpm: Math.round((s.bpm || 80) * 0.6) });
    return window.Screens.runner(el, [{ title: s.name, kicker: 'Пісня', steps: parts }], { back: 'songs', backText: 'До пісень', endTitle: 'Пісню зіграно!', finText: 'До пісень', finGo: 'songs' });
  };
})();
