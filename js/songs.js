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
  const FIND_NOTE = '<p class="mut small">Відкриється сайт у браузері. На MuseScore ноти тепер здебільшого платні: перевірено 8 грудня 2026, дві партитури Kosandra коштують близько 0,5 $ кожна (або підписка). Безкоштовно там можна хіба що послухати. Скачуй лише файли <b>.mid</b> (MIDI) або <b>.mxl</b> / <b>.musicxml</b> (MusicXML); файли .exe та інші не відкривай. Потім перетягни файл у вікно програми або натисни «Додати пісню (ноти або аудіо)» у «Мої пісні». Ноти на цих сайтах записали слухачі, тож перевір кнопкою «Послухати зразок».</p>';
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

  // Додати пісню з файлу нот: MIDI (.mid) або MusicXML (.mxl, .musicxml). Ноти поза клавіатурою CT-S300 переносимо на октаву.
  const NOTE_EXT = /\.(midi?|mxl|musicxml|xml)$/i, AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|webm)$/i;
  let busy = false;
  // Пісня з аудіо: модель сама виписує ноти. Показуємо, скільки вже зроблено.
  async function addAudio(f, hand) {
    if (busy) return U.toast('Зачекай, попередня пісня ще розпізнається.');
    if (f.size > 60e6) return U.toast('Аудіофайл завеликий (більше 60 МБ).', 6000);
    busy = true;
    const box = document.createElement('div'); box.className = 'prog';
    box.innerHTML = '<div class="card"><h3>Виписую ноти з пісні</h3><p id="pgT" class="mut">Починаю…</p><div class="bar"><i id="pgB"></i></div><p class="mut small">Усе рахується на цьому пристрої, файл нікуди не надсилається. Пісня на 3 хвилини може займати хвилину-дві.</p></div>';
    document.body.appendChild(box);
    try {
      const r0 = await window.AudioNotes.transcribe(f, (p, t) => { const b = document.getElementById('pgB'), x = document.getElementById('pgT'); if (b) b.style.width = Math.round(p * 100) + '%'; if (x) x.textContent = t; });
      const fit = n => { while (n < N.LO) n += 12; while (n > N.HI) n -= 12; return n; };
      const notes = r0.notes.map(x => Object.assign({}, x, { n: fit(x.n) }));
      if (notes.length < 4) throw Error('У записі не вдалося почути нот.');
      const r = window.Smf.steps((hand || 'top') === 'top' ? window.AudioNotes.melody(notes) : notes, hand || 'top');
      const name = f.name.replace(AUDIO_EXT, '').trim().slice(0, 60) || 'Пісня';
      const id = 'u' + Date.now();
      st.songs.push({ id, name, steps: r.steps.slice(0, 2000), beats: r.beats.slice(0, 2000), bpm: 60, audio: true });
      St.save(); U.toast('Ноти виписано: ' + name + (r0.cut ? ' (лише перші 6 хвилин)' : '') + '. Послухай, чи схоже, і починай.', 8000); U.go('song', id);
    } catch (e) { U.toast('Не вдалося виписати ноти: ' + e.message, 9000); }
    finally { busy = false; box.remove(); }
  }
  async function addFile(f, hand) {
    if (AUDIO_EXT.test(f.name) || /^audio\//.test(f.type)) return addAudio(f, hand);
    try {
      if (!NOTE_EXT.test(f.name)) throw Error('Це не файл нот і не аудіо. Потрібен .mid, .mxl, .musicxml або mp3/wav.');
      if (f.size > 20e6) throw Error('Файл завеликий.');
      const b = new Uint8Array(await f.arrayBuffer());
      const midi = b[0] === 0x4d && b[1] === 0x54 && b[2] === 0x68 && b[3] === 0x64;
      const m = midi ? window.Smf.parse(b) : await window.Mxml.parse(b);
      const fit = n => { while (n < N.LO) n += 12; while (n > N.HI) n -= 12; return n; };
      const notes = m.notes.map(x => Object.assign({}, x, { n: fit(x.n) }));
      if (!notes.length) throw Error('У файлі не знайшлося нот.');
      const r = window.Smf.steps(notes, hand || 'top');
      const name = (m.name || f.name.replace(NOTE_EXT, '')).trim().slice(0, 60) || 'Пісня';
      const id = 'u' + Date.now();
      st.songs.push({ id, name, steps: r.steps.slice(0, 2000), beats: r.beats.slice(0, 2000), bpm: Math.min(200, Math.max(40, m.bpm)) });
      St.save(); U.toast('Додано: ' + name + ' (' + Math.min(2000, r.steps.length) + ' кроків). Можна починати!', 6000); U.go('song', id);
    } catch (e) { U.toast('Не вдалося прочитати файл: ' + e.message, 8000); }
  }
  // Перетягнути файл нот у будь-яке місце вікна.
  addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('drop'); } });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault(); document.body.classList.remove('drop');
    const sel = document.getElementById('hand'); addFile(e.dataTransfer.files[0], sel ? sel.value : 'top');
  });

  U.screens.songs = el => {
    const list = all();
    el.innerHTML = `<p class="eyebrow">Мої пісні</p><h2>Мої пісні</h2>
      <p class="mut">Скачай ноти пісні (файл <b>.mid</b>, <b>.mxl</b> або <b>.musicxml</b>) і додай сюди кнопкою або просто перетягни файл у вікно програми. Програма сама візьме з нього ноти, одразу відкриє пісню й підсвічуватиме, які клавіші натискати.</p>
      <p class="mut">Немає нот? Додай саму пісню (<b>mp3</b>, <b>wav</b>, <b>m4a</b>): програма сама спробує виписати з неї ноти. Найкраще виходить, коли в записі одна мелодія (піаніно, голос). З повної пісні з барабанами й басом вийде лише приблизна чернетка.</p>
      <div class="card"><div class="row">
        <label class="filebtn main">Додати пісню (ноти або аудіо)<input type="file" id="mf" accept=".mid,.midi,.mxl,.musicxml,.xml,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,audio/*" hidden></label>
        <label class="small">Що вчити: <select id="hand"><option value="top">лише мелодію (права рука)</option><option value="all">усі ноти</option><option value="low">лише бас (ліва рука)</option></select></label></div>
        <p class="mut small">Файл лишається на цьому пристрої, нікуди не надсилається. Барабани з файлу не беру. До кожної пісні можна записати, який тембр і темп ставити на синтезаторі.</p>
        <div class="row"><button class="ghost" id="toSetup">Як налаштувати синтезатор</button></div></div>
      <div class="card"><h3>Де знайти ноти пісні</h3>
        <div class="row"><input id="fq" placeholder="виконавець і назва пісні" maxlength="80" style="flex:1;min-width:12em"></div>
        <div class="row" id="fl">${findLinks('')}</div>
        <p><b>Уже знайдено на MuseScore (MiyaGi):</b></p>
        <ul class="ready">${READY.map(r => `<li><a href="${esc(r[2])}" target="_blank" rel="noopener">${esc(r[0])}</a> <span class="mut small">· ${esc(r[1])}</span></li>`).join('')}</ul>${FIND_NOTE}</div>
      ${list.length ? [...new Set(list.map(s => s.group || (s.base ? 'Вправи програми' : 'Додала сама')))].map(g => `<h3 class="sgH">${esc(g)}</h3><ul class="songs">${list.filter(s => (s.group || (s.base ? 'Вправи програми' : 'Додала сама')) === g).map(s => `<li><button data-s="${esc(s.id)}" class="b2">${esc(s.name)}<small>${s.chords ? esc(s.chords.join(' – ')) : s.steps.length + ' кроків'}${s.own ? ' · вправа програми' : s.base ? '' : s.audio ? ' · виписано з аудіо' : ' · додала сама'}</small></button>${s.base ? '' : `<button class="ghost small" data-del="${esc(s.id)}">Видалити</button>`}</li>`).join('')}</ul>`).join('') : '<p class="mut">Пісень поки немає.</p>'}`;
    $('mf').onchange = () => { const f = $('mf').files[0]; if (f) addFile(f, $('hand').value); };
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
        el.innerHTML = `<p class="eyebrow">Пісня</p><h2>${esc(s.name)}</h2>${s.find ? `<div class="card"><h3>🎧 Грати разом з оригіналом</h3><p>Натисни кнопку: пісня відкриється на YouTube у браузері. Увімкни її там, повернись у програму (клавіші <b>Alt + Tab</b>) і грай акорди разом із записом. Підсвічені клавіші й «Натисни: …» підкажуть, що грати.</p><div class="row"><a class="btn main" href="${esc('https://www.youtube.com/results?search_query=' + encodeURIComponent(s.find + ' official'))}" target="_blank" rel="noopener">▶ Увімкнути оригінал (YouTube)</a></div><p class="mut small">Відкриється пошук YouTube: вибери відео самого виконавця (офіційне). Програма запис не скачує і не чує: звук іде з браузера. Якщо акорди під запис звучать фальшиво, напиши, яка пісня.</p></div>` : ''}${s.audio ? '<div class="card warn-card"><p><b>Ноти виписала програма з аудіо.</b> Можуть бути помилки: зайві або пропущені ноти. Спершу натисни «Послухати всю пісню» нижче й порівняй з оригіналом.</p></div>' : ''}${s.own ? '<p class="mut small">Власна вправа програми: мелодію й акорди склали ми, це не чужа пісня.</p>' : ''}${s.intro ? `<div class="card"><p>${s.intro}</p>${s.find ? `<p><b>Ноти мелодії й MIDI цієї пісні:</b></p><div class="row">${findLinks(s.find)}</div>${FIND_NOTE}` : ''}${s.src ? `<p class="src small mut">Джерело акордів: <a href="${esc(s.src[1])}" target="_blank" rel="noopener">${esc(s.src[0])}</a></p>` : ''}</div>` : ''}
          ${window.Setup.card(s.id, s.setup)}
          <div class="row"><button class="main big" id="sgGo">Почати</button><button class="ghost" id="sgEdit">Змінити налаштування</button><button class="ghost" id="sgHow">Як налаштувати синтезатор</button><button class="ghost" id="sgBack">До пісень</button></div>
          <div class="card"><h3>Як має звучати</h3>
            <p class="mut small">Програма зіграє всю пісню через колонки комп'ютера чи телефона й підсвітить клавіші, які звучать. Синтезатор при цьому нічого не грає.${s.seq ? ' Акорди звучать у ритмі пісні з басом (без мелодії). Темп приблизний: увімкни оригінал і підбери число, щоб збігалося.' : ''}</p>
            <div class="row"><button class="main" id="lsGo">▶ Послухати всю пісню</button>
              ${s.seq ? `<label class="small">Темп: <input id="lsBpm" type="number" min="40" max="160" step="2" value="${s.bpm}" style="width:5em"> ударів/хв</label>` : '<label class="small">Темп: <select id="lsSp"><option value="0.6">повільно</option><option value="1" selected>як у пісні</option></select></label>'}
              <span id="lsNow" class="mut small"></span></div>
            <div id="lsKb"></div></div>
          <div id="sgForm"></div>`;
        listen();
        $('sgGo').onclick = () => U.go('song', s.id, 'play');
        $('sgEdit').onclick = () => { window.Setup.form($('sgForm'), s.id, s.setup, draw); $('sgForm').scrollIntoView({ behavior: 'smooth' }); };
        $('sgHow').onclick = () => U.go('setup'); $('sgBack').onclick = () => U.go('songs');
      };
      // Прослухати всю пісню: звук програми + підсвічені клавіші.
      const listen = () => {
        const steps = N.seq(s.steps), f = steps.flat();
        const lo = Math.max(36, Math.min(...f) - 2), hi = Math.min(96, Math.max(Math.max(...f) + 2, lo + 14));
        const kb = U.keyboard($('lsKb'), { lo, hi, labels: true });
        const nm = s.flats ? N.nameFlat : N.name, say = i => (s.say && s.say[i]) || (Array.isArray(steps[i]) ? steps[i].map(nm).join(' + ') : nm(steps[i]));
        let on = false;
        const end = () => { on = false; kb.clear('next'); kb.blabelsClear(); $('lsGo').textContent = '▶ Послухати всю пісню'; $('lsNow').textContent = ''; };
        $('lsGo').onclick = () => {
          if (on) { window.Sound.stop(); return end(); }
          on = true; $('lsGo').textContent = '■ Зупинити';
          if (s.seq) {
            const bpm = Math.min(160, Math.max(40, +$('lsBpm').value || s.bpm || 80)), reps = 4, one = window.SongData.groove(s.seq, s.style);
            const events = []; for (let r = 0; r < reps; r++) one.events.forEach(e => events.push(Object.assign({}, e, { t: e.t + r * one.beats, mark: e.mark === undefined ? undefined : e.mark + r * s.seq.length })));
            return window.Sound.playEvents(events, one.beats * reps, bpm, m => {
              if (!$('lsKb')) return window.Sound.stop();
              kb.clear('next'); kb.blabelsClear();
              if (m < 0) return end();
              const c = s.seq[m % s.seq.length][0];
              [...window.SongData.V[c], window.SongData.BASS[c]].forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
              $('lsNow').innerHTML = `Звучить: <b>${esc(window.SongData.SAY[c])}</b> + бас ${esc(nm(window.SongData.BASS[c]))} · коло ${Math.floor(m / s.seq.length) + 1} з ${reps}`;
            });
          }
          const bpm = Math.round((s.bpm || 80) * +$('lsSp').value);
          window.Sound.play(steps, s.beats, bpm, i => {
            if (!$('lsKb')) return window.Sound.stop();
            kb.clear('next'); kb.blabelsClear();
            if (i < 0) return end();
            (Array.isArray(steps[i]) ? steps[i] : [steps[i]]).forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
            $('lsNow').innerHTML = `Звучить: <b>${esc(say(i))}</b> · ${i + 1} з ${steps.length}`;
          });
        };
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
