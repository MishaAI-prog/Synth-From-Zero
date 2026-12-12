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
  const FIND_NOTE = '<p class="mut small">Відкриється сайт у браузері. На MuseScore ноти тепер здебільшого платні (перевірено 8 грудня 2026: близько 0,5 $ за пісню або підписка), безкоштовно там можна хіба що послухати. Скачуй лише файли <b>.mid</b> (MIDI), <b>.mxl</b> / <b>.musicxml</b> (MusicXML) або Guitar Pro (<b>.gp</b>, <b>.gp5</b>, <b>.gp4</b>, <b>.gp3</b>; лише .gpx з Guitar Pro 6 поки не читається), можна й у .zip-архіві; файли .exe та інші не відкривай. Потім перетягни файл у вікно програми або натисни «Додати пісню (ноти або аудіо)» у «Мої пісні». Ноти на цих сайтах записали слухачі, тож перевір кнопкою «Послухати зразок».</p>';
  const all = () => [...SONGS.map(s => Object.assign({ base: true }, s, { steps: N.seq(s.steps), both: s.both ? N.seq(s.both) : null })), ...st.songs];
  // Обидві руки (мелодія + бас) чи лише права - для готових пісень, де є бас. Пам'ятаємо вибір для кожної пісні.
  const both = s => !!(s.both && st.hands && st.hands[s.id] === 'both');
  // Зірочки: ★ - дограла до кінця, ★★ - почуто 70% частин і більше, ★★★ - усі частини почуто.
  const stars = (id, two) => (st.stars || {})[two ? id + ':both' : id] || 0;
  const starRow = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const starTxt = id => { const a = stars(id), b = stars(id, true); return a || b ? ` <span class="stars" title="Найкращий результат">${a ? starRow(a) : ''}${b ? ' · дві руки ' + starRow(b) : ''}</span>` : ''; };
  // Запис гри: події синтезатора у [натиснула?, нота, мс, сила]. Програти - звуком програми.
  const playRec = (ev, btn) => {
    if (!ev || !ev.length) return;
    const on = {}, out = []; let end = 0;
    ev.forEach(([down, n, ms, v]) => { if (down) on[n] = [ms, v]; else if (on[n]) { out.push({ t: on[n][0] / 1000, n: [n], d: Math.max(0.1, (ms - on[n][0]) / 1000), v: Math.min(0.7, 0.2 + (on[n][1] || 80) / 200) }); end = Math.max(end, ms); delete on[n]; } });
    Object.keys(on).forEach(n => out.push({ t: on[n][0] / 1000, n: [+n], d: 0.5, v: 0.5 }));
    out.sort((x, y) => x.t - y.t); end = Math.max(end / 1000, ...out.map(e => e.t + e.d));
    const label = btn.textContent; btn.textContent = '■ Зупинити';
    btn.onclick = () => { window.Sound.stop(); btn.textContent = label; btn.onclick = () => playRec(ev, btn); };
    window.Sound.playEvents(out, end + 0.3, 60, m => { if (m < 0) { btn.textContent = label; btn.onclick = () => playRec(ev, btn); } });
  };
  const stepsOf = s => both(s) ? s.both : s.steps;
  window.SongList = all;

  // Додати пісню з файлу нот: MIDI (.mid) або MusicXML (.mxl, .musicxml). Ноти поза клавіатурою CT-S300 переносимо на октаву.
  const NOTE_EXT = /\.(midi?|mxl|musicxml|xml|gp|gpx|gp[345])$/i, ZIP_EXT = /\.zip$/i, AUDIO_EXT = /\.(mp3|wav|m4a|aac|ogg|oga|opus|flac|webm)$/i;
  let busy = false;
  // Пісня з аудіо: модель сама виписує ноти. Показуємо, скільки вже зроблено.
  // Файли з «Завантажень» показує й читає Synth.exe (сторінка сама теки не бачить). Лише у вікні програми.
  const HOST = window.chrome && window.chrome.webview;
  if (HOST) HOST.addEventListener('message', ev => {
    const m = typeof ev.data === 'string' ? ev.data : '';
    if (m.startsWith('dl-list:')) {
      const ul = document.getElementById('dlList'); if (!ul) return;
      let list = []; try { list = JSON.parse(m.slice(8)); } catch (e) {}
      const kb = n => n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' КБ' : (n / 1048576).toFixed(1) + ' МБ';
      ul.innerHTML = list.length ? list.map(x => `<li><button class="b2" data-dl="${esc(x.n)}">${esc(x.n.split(/[\\/]/).pop())}<small>${esc(x.n.includes('\\') ? 'тека ' + x.n.split('\\')[0] + ' · ' : '')}${kb(x.s)} · ${new Date(x.d).toLocaleDateString('uk-UA')}</small></button></li>`).join('')
        : '<li class="mut">У «Завантаженнях» немає файлів нот. Спершу скачай ноти в браузері (.mid, .gp5, .gp, .mxl або .zip).</li>';
      ul.querySelectorAll('[data-dl]').forEach(b => { b.onclick = () => { b.disabled = true; b.querySelector('small').textContent = 'Відкриваю…'; HOST.postMessage('dl-read:' + b.dataset.dl); }; });
    } else if (m.startsWith('dl-file:')) {
      let x = {}; try { x = JSON.parse(m.slice(8)); } catch (e) {}
      if (x.err || !x.b) return U.toast('Не вдалося відкрити файл із «Завантажень».', 6000);
      const bin = atob(x.b), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
      const sel = document.getElementById('hand');
      addFile(new File([b], x.n.split(/[\\/]/).pop()), sel ? sel.value : 'top');
    }
  });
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
  // Розібрати байти одного файлу нот і додати пісню. Повертає назву або кидає помилку.
  // Ноти -> дані пісні: кроки для навчання (з learn) і всі ноти для «Послухати» (з notes).
  function pack(learn, notes, hand) {
    const r = window.Smf.steps(learn, hand || 'top');
    // Усі ноти файлу з їхньою справжньою довжиною (бас і мелодія разом) - щоб «Послухати» звучало як у файлі.
    // [нота, початок, довжина, номер кроку] у долях; номер кроку - як групує Smf.steps (ноти разом < 0,08 долі).
    const full = []; let gi = -1;
    // hold - скільки тримати кожен крок (довжина найдовшої його ноти, але не довше, ніж до наступного кроку).
    const at = [], hold = [];
    for (const x of learn) { if (!at.length || x.t - at[at.length - 1] >= 0.08) { at.push(x.t); hold.push(x.d); } else hold[hold.length - 1] = Math.max(hold[hold.length - 1], x.d); }
    for (const x of notes) { while (gi + 1 < at.length && at[gi + 1] <= x.t + 0.08) gi++; if (full.length < 24000) full.push(x.n, Math.round(x.t * 1000) / 1000, Math.round(Math.max(0.1, x.d) * 1000) / 1000, gi); }
    return { steps: r.steps.slice(0, 2000), beats: r.beats.slice(0, 2000), hold: hold.map((d, i) => Math.round(Math.min(d, r.beats[i] || d) * 4) / 4).slice(0, 2000), full };
  }
  // Переробити гітарні ноти пісні для синтезатора: нова пісня поряд, стара лишається.
  function forSynth(s) {
    const notes = [];
    for (let i = 0; i < s.full.length; i += 4) notes.push({ n: s.full[i], t: s.full[i + 1], d: s.full[i + 2], vel: 80 });
    const a = window.Smf.arrange(notes);
    const id = 'u' + Date.now() + Math.floor(Math.random() * 1000);
    st.songs.push(Object.assign({ id, name: (s.name + ' · для синтезатора').slice(0, 80), bpm: s.bpm, arranged: true }, pack(a, a, 'all')));
    St.save(); return id;
  }
  async function addNotes(b, fname, hand) {
    const midi = b[0] === 0x4d && b[1] === 0x54 && b[2] === 0x68 && b[3] === 0x64;
    const m = midi ? window.Smf.parse(b) : /\.(gp|gpx|gp[345])$/i.test(fname) ? await window.Gp.parse(b) : await window.Mxml.parse(b);
    const fit = n => { while (n < N.LO) n += 12; while (n > N.HI) n -= 12; return n; };
    const notes = m.notes.map(x => Object.assign({}, x, { n: fit(x.n) }));
    if (!notes.length) throw Error('У файлі не знайшлося нот.');
    // MIDI: учимо одну партію - ту, що найбільше схожа на мелодію (а не гітарні акорди чи бас). «Послухати» грає все.
    let warn = '', learn = notes;
    if (midi) {
      const mp = window.Smf.melodyPart(notes);
      if (mp) learn = notes.filter(x => x.pt === mp.pt);
      if (!mp || mp.move < 0.35) warn = 'Інструменти в цьому MIDI-файлі грають лише супровід (акорди, перебір, бас, барабани), а партії голосу немає. Тому і «Послухати», і кроки - це супровід, а не те, що співають. Пошукай інший файл цієї пісні, де є партія «melody», «vocal» або «lead», чи фортепіанну версію.';
    }
    const k = pack(learn, notes, hand || 'top');
    const name = (m.name || fname.split('/').pop().replace(NOTE_EXT, '')).trim().slice(0, 60) || 'Пісня';
    const id = 'u' + Date.now() + Math.floor(Math.random() * 1000);
    const sg = Object.assign({ id, name, bpm: Math.min(200, Math.max(40, m.bpm)) }, k);
    if (warn) sg.warn = warn;
    st.songs.push(sg);
    return { id, name, n: k.steps.length, warn };
  }
  async function addFile(f, hand) {
    if (AUDIO_EXT.test(f.name) || /^audio\//.test(f.type)) return addAudio(f, hand);
    try {
      if (f.size > 20e6) throw Error('Файл завеликий.');
      const b = new Uint8Array(await f.arrayBuffer());
      if (ZIP_EXT.test(f.name)) {
        // Архів (наприклад, із сайтів табів): додаємо всі файли нот, що в ньому є.
        const z = await window.Mxml.unzip(b, '*'), list = z.names.filter(n => NOTE_EXT.test(n) && !/(^|\/)(__MACOSX|META-INF|\.)/.test(n)).slice(0, 20);
        if (!list.length) throw Error('В архіві немає файлів нот (.gp, .gp5, .mid, .mxl…).');
        const ok = [], bad = [];
        for (const n of list) { try { ok.push(await addNotes(await z.read(n), n, hand)); } catch (e) { bad.push(n.split('/').pop() + ': ' + e.message); } }
        St.save();
        if (!ok.length) throw Error(bad.join(' '));
        U.toast('З архіву додано: ' + ok.map(x => x.name).join(', ') + (bad.length ? '. Не вдалося: ' + bad.join(' ') : '.'), 9000);
        return ok.length === 1 ? U.go('song', ok[0].id) : U.go('songs');
      }
      if (!NOTE_EXT.test(f.name)) throw Error('Це не файл нот і не аудіо. Потрібен .mid, .mxl, .musicxml, .gp, .gp5 (або .zip з ними) чи mp3/wav.');
      const r = await addNotes(b, f.name, hand);
      St.save(); U.toast(r.warn ? 'Додано: ' + r.name + '. Але мелодії голосу в цьому файлі, схоже, немає - подробиці на сторінці пісні.' : 'Додано: ' + r.name + ' (' + r.n + ' кроків). Можна починати!', 8000); U.go('song', r.id);
    } catch (e) { U.toast('Не вдалося прочитати файл: ' + e.message, 9000); }
  }
  // Перетягнути файл нот у будь-яке місце вікна.
  addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('drop'); } });
  addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => {
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault(); document.body.classList.remove('drop');
    const sel = document.getElementById('hand'); addFile(e.dataTransfer.files[0], sel ? sel.value : 'top');
  });

  // Улюблені - завжди найперші, «не цікаві» - в окремому згорнутому списку в самому низу. Зберігається в st.ui.
  const grp = s => s.group || (s.base ? 'Вправи програми' : 'Додала сама');
  function listHtml(list) {
    const fav = st.ui.fav || [], hid = st.ui.hide || [];
    const li = (s, mode) => `<li><button data-s="${esc(s.id)}" class="b2">${esc(s.name)}${starTxt(s.id)}<small>${s.chords ? esc(s.chords.join(' – ')) : s.steps.length + ' кроків'}${s.own ? ' · вправа програми' : s.base ? '' : s.audio ? ' · виписано з аудіо' : s.mine ? ' · записала сама' : ' · додала сама'}</small></button>` +
      (mode === 'hid' ? `<button class="ghost small" data-unhide="${esc(s.id)}" title="Повернути в загальний список">↩ Повернути</button>`
        : `<button class="ghost small favB${mode === 'fav' ? ' on' : ''}" data-fav="${esc(s.id)}" title="${mode === 'fav' ? 'Прибрати з улюблених' : 'В улюблені: буде найпершою'}">${mode === 'fav' ? '★' : '☆'}</button><button class="ghost small" data-hide="${esc(s.id)}" title="Не цікаво: пісня піде в самий низ">🙈</button>`) +
      (s.base ? '' : `<button class="ghost small" data-del="${esc(s.id)}">Видалити</button>`) + '</li>';
    const favL = fav.map(id => list.find(s => s.id === id)).filter(Boolean), hidL = list.filter(s => hid.includes(s.id) && !fav.includes(s.id));
    const rest = list.filter(s => !favL.includes(s) && !hidL.includes(s));
    return (favL.length ? `<h3 class="sgH">⭐ Улюблені</h3><ul class="songs">${favL.map(s => li(s, 'fav')).join('')}</ul>` : '<p class="mut small sgTip">Натисни ☆ біля пісні, щоб вона завжди була найпершою, або 🙈, щоб прибрати нецікаву в самий низ.</p>') +
      [...new Set(rest.map(grp))].map(g => `<h3 class="sgH">${esc(g)}</h3><ul class="songs">${rest.filter(s => grp(s) === g).map(s => li(s)).join('')}</ul>`).join('') +
      (hidL.length ? `<details class="card hidSongs"><summary><h3>🙈 Не цікаві (${hidL.length})</h3></summary><ul class="songs">${hidL.map(s => li(s, 'hid')).join('')}</ul></details>` : '');
  }

  U.screens.songs = el => {
    const list = all();
    el.innerHTML = `<p class="eyebrow">Мої пісні</p><h2>Мої пісні</h2>
      <p class="mut">Скачай ноти пісні (файл <b>.mid</b>, <b>.mxl</b>, <b>.musicxml</b> або Guitar Pro <b>.gp</b> / <b>.gp5</b> / <b>.gp4</b> / <b>.gp3</b>; можна й .zip з ними) і додай сюди кнопкою або просто перетягни файл у вікно програми. Програма сама візьме з нього ноти, одразу відкриє пісню й підсвічуватиме, які клавіші натискати.</p>
      <p class="mut">Немає нот? Додай саму пісню (<b>mp3</b>, <b>wav</b>, <b>m4a</b>): програма сама спробує виписати з неї ноти. Найкраще виходить, коли в записі одна мелодія (піаніно, голос). З повної пісні з барабанами й басом вийде лише приблизна чернетка.</p>
      <div class="card"><div class="row">
        <label class="filebtn main">Додати пісню (ноти або аудіо)<input type="file" id="mf" accept=".mid,.midi,.mxl,.musicxml,.xml,.gp,.gpx,.gp3,.gp4,.gp5,.zip,.mp3,.wav,.m4a,.aac,.ogg,.oga,.opus,.flac,.webm,audio/*" hidden></label>
        <label class="small">Що вчити: <select id="hand"><option value="top">лише мелодію (права рука)</option><option value="all">усі ноти</option><option value="low">лише бас (ліва рука)</option></select></label></div>
        <p class="mut small">Файл лишається на цьому пристрої, нікуди не надсилається. Барабани з файлу не беру. До кожної пісні можна записати, який тембр і темп ставити на синтезаторі.</p>
        <div class="row"><button class="ghost" id="toSetup">Як налаштувати синтезатор</button></div></div>
      ${HOST ? `<div class="card"><h3>📥 Файли нот із «Завантажень»</h3>
        <p class="mut small">Скачала ноти в браузері? Вони лежать у теці «Завантаження». Натисни кнопку: програма покаже лише файли нот (.mid, .gp5, .gp, .mxl, .zip), найновіші зверху. Інші файли вона не бачить і нічого в теці не змінює.</p>
        <div class="row"><button class="main" id="dlShow">📂 Показати файли нот</button></div><ul class="songs" id="dlList"></ul></div>` : ''}
      <div class="card"><h3>Де знайти ноти пісні</h3>
        <div class="row"><input id="fq" placeholder="виконавець і назва пісні" maxlength="80" style="flex:1;min-width:12em"></div>
        <div class="row" id="fl">${findLinks('')}</div>
        ${FIND_NOTE}</div>
      ${list.length ? listHtml(list) : '<p class="mut">Пісень поки немає.</p>'}`;
    // пошук угорі, а картки «додати пісню» й «де знайти ноти» - під списком
    const h2 = el.querySelector('h2'), moved = [...el.children].filter(x => x !== h2 && !x.classList.contains('eyebrow') && !x.classList.contains('sgH') && !x.classList.contains('songs') && !x.classList.contains('hidSongs') && !x.classList.contains('sgTip'));
    const addH = document.createElement('h3'); addH.className = 'sgH'; addH.textContent = 'Додати свою пісню'; el.append(addH); moved.forEach(x => el.append(x));
    h2.insertAdjacentHTML('afterend', '<div class="row"><input id="sgQ" type="search" placeholder="🔎 Знайти пісню за назвою…" maxlength="40" style="flex:1;min-width:12em"></div><p id="sgNone" class="mut" hidden>Нічого не знайшлося.</p><div class="row"><button id="sgRec">🎙 Підібрати з відео й записати свою пісню</button></div>');
    $('sgRec').onclick = () => U.go('record');
    $('sgQ').oninput = () => {
      const q = $('sgQ').value.trim().toLowerCase(); let any = false;
      el.querySelectorAll('ul.songs').forEach(ul => {
        let vis = 0; ul.querySelectorAll('li').forEach(li => { const on = !q || li.textContent.toLowerCase().includes(q); li.hidden = !on; if (on) vis++; });
        ul.hidden = !vis; const dt = ul.closest('details'); if (dt) { dt.hidden = !vis; if (q && vis) dt.open = true; } const hd = ul.previousElementSibling; if (hd && hd.classList.contains('sgH')) hd.hidden = !vis; if (vis) any = true;
      });
      $('sgNone').hidden = any;
    };
    if ($('dlShow')) $('dlShow').onclick = () => { $('dlList').innerHTML = '<li class="mut">Шукаю…</li>'; HOST.postMessage('dl-list'); };
    $('mf').onchange = () => { const f = $('mf').files[0]; if (f) addFile(f, $('hand').value); };
    $('toSetup').onclick = () => U.go('setup');
    const fl = () => { const q = $('fq').value.trim(); $('fl').innerHTML = findLinks(q); $('fl').querySelectorAll('a').forEach(a => { a.onclick = e => { if (!q) { e.preventDefault(); U.toast('Спершу напиши назву пісні.'); $('fq').focus(); } }; }); };
    $('fq').oninput = fl; fl();
    el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => U.go('song', b.dataset.s); });
    const redraw = () => { const y = scrollY, q = $('sgQ').value; U.screens.songs(el); scrollTo(0, y); if (q) { $('sgQ').value = q; $('sgQ').oninput(); } };
    const mark = (id, key, on) => { const o = key === 'fav' ? 'hide' : 'fav'; st.ui[key] = (st.ui[key] || []).filter(x => x !== id); if (on) { st.ui[key].unshift(id); st.ui[o] = (st.ui[o] || []).filter(x => x !== id); } St.save(); redraw(); };
    el.querySelectorAll('[data-fav]').forEach(b => { b.onclick = () => mark(b.dataset.fav, 'fav', !(st.ui.fav || []).includes(b.dataset.fav)); });
    el.querySelectorAll('[data-hide]').forEach(b => { b.onclick = () => { mark(b.dataset.hide, 'hide', true); U.toast('Пісню прибрано в самий низ, у «Не цікаві». Звідти її можна повернути.'); }; });
    el.querySelectorAll('[data-unhide]').forEach(b => { b.onclick = () => mark(b.dataset.unhide, 'hide', false); });
    el.querySelectorAll('[data-del]').forEach(b => {
      let armed = false;
      b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Точно видалити?'; return; } st.songs = st.songs.filter(s => s.id !== b.dataset.del); delete st.setups[b.dataset.del]; St.save(); U.go('songs'); };
    });
  };

  // Пісня: спершу налаштування синтезатора, потім кроки по 8 нот.
  U.screens.song = (el, id, go) => {
    const s = all().find(x => x.id === id); if (!s) return U.go('songs');
    if (st.ui.last !== s.id) { st.ui.last = s.id; St.save(); }
    if (go !== 'play') {
      const handsRow = () => s.both ? `<div class="card"><h3>Якими руками грати</h3><div class="row"><label class="chk"><input type="radio" name="hands" value="right" ${both(s) ? '' : 'checked'}> Лише права рука (мелодія)</label><label class="chk"><input type="radio" name="hands" value="both" ${both(s) ? 'checked' : ''}> Обидві руки: мелодія + бас</label></div><p class="mut small">${esc(s.bassNote || '')} Спершу вивчи мелодію правою, потім додай ліву.</p></div>` : '';
      // Як грати з автосупроводом синтезатора: кнопки з інструкції й акорди по тактах із s.harm. Програма лише підказує.
      const CH = { Dm: 'D F A', Gm: 'G B♭ D', A: 'A C# E', A7: 'A C# E G', Bb: 'B♭ D F', Eb: 'E♭ G B♭', 'C#dim': 'C# E G', C: 'C E G', Am: 'A C E', F: 'F A C', G: 'G B D', Em: 'E G B', E: 'E G# B', D: 'D F# A' };
      const nice = c => esc(c.replace('Bb', 'B♭').replace('Eb', 'E♭'));
      const acmpRow = () => {
        if (!s.acmp || !s.harm) return '';
        const [bar, , list] = s.harm, chords = list.split(' '), parts = s.acmp.parts || [[0, '']];
        const rows = parts.map(([from, title], k) => {
          const to = k + 1 < parts.length ? parts[k + 1][0] : chords.length, cells = [];
          for (let i = from; i < to; i += 4) cells.push(chords.slice(i, Math.min(i + 4, to)).map(nice).join(' · '));
          return `<p><b>${esc(title)}</b> (такти ${from + 1}–${to}):<br>${cells.join(' &nbsp;|&nbsp; ')}</p>`;
        }).join('');
        const used = [...new Set(chords)].filter(c => CH[c]);
        return `<details class="card"><summary><h3>🎹 Грати з автосупроводом синтезатора</h3><span class="mut small">натисни, щоб розгорнути</span></summary>
          <p>Синтезатор може сам грати бас, акорди й барабани в ритмі вальсу. Ти лівою рукою береш лише один акорд на такт, а правою граєш мелодію.</p>
          <ol>
            <li>Натисни <b>HOME</b>, потім <b>RHYTHM</b>. Коліщатком вибери ритм <b>${esc(s.acmp.rhythm)} ${esc(s.acmp.name)}</b>.</li>
            <li>Темп: на тому ж екрані натисни <b>TEMPO</b> і коліщатком постав <b>${s.bpm}</b> (повертайся кнопкою BACK).</li>
            <li>Натисни <b>ACMP</b>: на екрані з'явиться <b>AC</b>. Тепер ліва частина клавіатури (зона супроводу) - для акордів.</li>
            <li>Візьми лівою перший акорд: супровід почнеться сам. Або натисни кнопку старт/стоп (▶/■).</li>
            <li>Міняй акорд на початку кожного такту за списком нижче. Щоб зупинити - знову старт/стоп.</li>
          </ol>
          <h3>Акорди по тактах (один акорд = один такт, «раз-два-три»)</h3>
          ${rows}
          <h3>Як брати акорд лівою</h3>
          <p>Якщо в меню <b>FUNCTION → Chord Mode</b> стоїть <b>CASIO CHORD</b>: мажор (A, B♭, E♭) - одна клавіша з цією назвою; мінор (Dm, Gm) - ця клавіша плюс ще одна будь-яка праворуч у зоні супроводу; септакорд (A7) - плюс дві клавіші праворуч.</p>
          <p>Якщо стоїть <b>Fingered</b> - грай акорд повністю: ${used.map(c => `<b>${nice(c)}</b> = ${CH[c]}`).join(', ')}.</p>
          <p class="mut small">Чесно: з інструкції не зрозуміло, який режим стоїть на синтезаторі з заводу - глянь на екрані в FUNCTION → Chord Mode. Акорд C#dim (такт 27) у режимі CASIO CHORD, схоже, не взяти: там бери замість нього <b>A7</b> або <b>A</b>, звучить близько.</p>
          <h3>Якщо барабани заголосні</h3>
          <p><b>FUNCTION</b> → кнопками-стрілками вибери <b>Rhythm Volume</b> → коліщатком зменш (0…127) → знову <b>FUNCTION</b>. Повернути як було: натисни − і + разом.</p>
          <p class="mut small">Не перевірено: чи ця гучність зменшує лише барабани, чи весь супровід разом із басом і акордами. І ніхто ще не слухав, як саме звучить ритм ${esc(s.acmp.rhythm)} на синтезаторі - він може бути не такий похмурий, як «Послухати» в програмі. Програма лише підказує: у синтезаторі вона нічого не вмикає й не змінює.</p>
          <p class="src small mut">Джерело: <a href="https://www.adorama.com/col/productManuals/CSCTS300.pdf" target="_blank" rel="noopener">інструкція Casio CT-S300 (PDF)</a> - ритм і темп EN-24, Rhythm Volume EN-25, ACMP і акорди EN-27…EN-28, список ритмів EN-45.</p>
        </details>`;
      };
      const draw = () => {
        el.innerHTML = `<p class="eyebrow">Пісня</p><h2>${esc(s.name)}</h2>${s.find ? `<div class="card"><h3>🎧 Грати разом з оригіналом</h3><p>Натисни кнопку: пісня відкриється на YouTube у браузері. Увімкни її там, повернись у програму (клавіші <b>Alt + Tab</b>) і грай акорди разом із записом. Підсвічені клавіші й «Натисни: …» підкажуть, що грати.</p><div class="row"><a class="btn main" href="${esc('https://www.youtube.com/results?search_query=' + encodeURIComponent(s.find + ' official'))}" target="_blank" rel="noopener">▶ Увімкнути оригінал (YouTube)</a></div><p class="mut small">Відкриється пошук YouTube: вибери відео самого виконавця (офіційне). Програма запис не скачує і не чує: звук іде з браузера. Якщо акорди під запис звучать фальшиво, напиши, яка пісня.</p></div>` : ''}${s.audio ? '<div class="card warn-card"><p><b>Ноти виписала програма з аудіо.</b> Можуть бути помилки: зайві або пропущені ноти. Спершу натисни «Послухати всю пісню» нижче й порівняй з оригіналом.</p></div>' : ''}${s.warn ? `<div class="card warn-card"><p><b>Мелодії тут, схоже, немає.</b> ${esc(s.warn)}</p></div>` : ''}${s.own ? '<p class="mut small">Власна вправа програми: мелодію й акорди склали ми, це не чужа пісня.</p>' : ''}${s.intro ? `<div class="card"><p>${s.intro}</p>${s.find ? `<p><b>Ноти мелодії й MIDI цієї пісні:</b></p><div class="row">${findLinks(s.find)}</div>${FIND_NOTE}` : ''}${s.src ? `<p class="src small mut">Джерело акордів: <a href="${esc(s.src[1])}" target="_blank" rel="noopener">${esc(s.src[0])}</a></p>` : ''}</div>` : ''}
          <div class="row"><button class="main big" id="sgGo">Почати</button><button class="big" id="sgRh">🥁 Грати в ритмі (як гра)</button>${s.yt ? '<button class="big" id="sgYt">▶ Відео</button>' : ''}${s.full && !s.arranged && !s.mine && !s.audio ? '<button class="big" id="sgArr">🎹 Переробити для синтезатора</button>' : ''}<button class="ghost" id="sgEdit">Змінити налаштування</button><button class="ghost" id="sgHow">Як налаштувати синтезатор</button><button class="ghost" id="sgBack">До пісень</button></div>
          <div class="card"><h3>Як має звучати</h3>
            <p class="mut small">Програма зіграє всю пісню через колонки комп'ютера чи телефона й підсвітить клавіші, які звучать. Синтезатор при цьому нічого не грає.${s.seq ? ' Акорди звучать у ритмі пісні з басом (без мелодії). Темп приблизний: увімкни оригінал і підбери число, щоб збігалося.' : ''}</p>
            <div class="row"><button class="main" id="lsGo" title="Пробіл">▶ Послухати всю пісню</button>
              ${s.seq ? `<label class="small">Темп: <input id="lsBpm" type="number" min="40" max="160" step="2" value="${s.bpm}" style="width:5em"> ударів/хв</label>` : '<label class="small">Темп: <select id="lsSp"><option value="0.6">повільно</option><option value="1" selected>як у пісні</option></select></label>'}${s.harm ? ' <label class="chk small"><input type="checkbox" id="lsAcc" checked> з супроводом (бас і акорди)</label>' : ''}
              <span id="lsNow" class="mut small"></span></div>
            <canvas id="lsFall" class="fall" hidden></canvas>
            <div id="lsKb"></div></div>
          ${window.Setup.card(s.id, s.setup)}
          ${handsRow()}
          ${acmpRow()}
          ${(st.rec || {})[s.id] ? `<div class="card"><h3>🎙 Мій останній запис</h3><p class="mut small">Як ти зіграла цю пісню минулого разу (звуком програми). Порівняй зі зразком нижче.</p><div class="row"><button id="recGo">▶ Послухати, як я зіграла</button></div></div>` : ''}
          <div id="sgForm"></div>`;
        listen();
        document.onkeydown = e => { if (e.code !== 'Space' || !$('lsGo') || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return; e.preventDefault(); $('lsGo').click(); };
        if ($('recGo')) $('recGo').onclick = () => playRec(st.rec[s.id], $('recGo'));
        el.querySelectorAll('input[name=hands]').forEach(x => { x.onchange = () => { st.hands = st.hands || {}; st.hands[s.id] = x.value; St.save(); window.Sound.stop(); draw(); }; });
        $('sgGo').onclick = () => U.go('song', s.id, 'play');
        $('sgRh').onclick = () => U.go('game', 's-' + s.id, 'r');
        if ($('sgYt')) $('sgYt').onclick = () => window.openLink(s.yt);
        if ($('sgArr')) $('sgArr').onclick = () => { const nid = forSynth(s); U.toast('Готово: гітарні повтори злито в довгі ноти. Стара пісня лишилась у списку.', 8000); U.go('song', nid); };
        $('sgEdit').onclick = () => { window.Setup.form($('sgForm'), s.id, s.setup, draw); $('sgForm').scrollIntoView({ behavior: 'smooth' }); };
        $('sgHow').onclick = () => U.go('setup'); $('sgBack').onclick = () => U.go('songs');
      };
      // Прослухати всю пісню: звук програми + підсвічені клавіші.
      const listen = () => {
        const steps = N.seq(stepsOf(s)), f = steps.flat().concat(s.full ? s.full.filter((_, i) => i % 4 === 0) : []);
        const lo = Math.max(36, Math.min(...f) - 2), hi = Math.min(96, Math.max(Math.max(...f) + 2, lo + 14));
        const kb = U.keyboard($('lsKb'), { lo, hi, labels: true, mapBefore: $('lsFall') });
        // Падаючі ноти (як у відеоуроках): ноти летять згори до клавіш; ліва рука (нижче середнього До) - синя, права - зелена.
        let fallEv = null, raf = 0;
        const fallStop = () => { cancelAnimationFrame(raf); fallEv = null; if ($('lsFall')) $('lsFall').hidden = true; };
        const fallStart = ev => {
          const cv = $('lsFall'); if (!cv) return; fallEv = ev; cv.hidden = false;
          const AHEAD = 4;                                          // скільки долей наперед видно
          const frame = () => {
            if (!fallEv || !$('lsFall')) return;
            const now = window.Sound.now(), W = cv.clientWidth, H = cv.clientHeight, dpr = devicePixelRatio || 1;
            if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
            const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
            const box = $('lsKb').getBoundingClientRect(), cb = cv.getBoundingClientRect();
            g.strokeStyle = 'rgba(255,255,255,.07)';
            $('lsKb').querySelectorAll('.k.w').forEach(k => { const r = k.getBoundingClientRect(); g.beginPath(); g.moveTo(r.left - cb.left + 0.5, 0); g.lineTo(r.left - cb.left + 0.5, H); g.stroke(); });
            if (now !== null) {
              const py = H / AHEAD;
              for (const e of fallEv) {
                if (e.t > now + AHEAD || e.t + e.d < now) continue;
                const y1 = H - (e.t - now) * py, y0 = H - (e.t + e.d - now) * py;
                for (const n of e.n) {
                  const k = $('lsKb').querySelector(`.k[data-n="${n}"]`); if (!k) continue;
                  const r = k.getBoundingClientRect(), x = r.left - cb.left + 2, w = Math.max(4, r.width - 4), on = e.t <= now;
                  g.fillStyle = n < 60 ? (on ? '#9cc4ff' : '#6f9fd8') : (on ? '#b6f08a' : '#86d45a');
                  const top = Math.max(0, y0), h = Math.min(H, y1) - top - 1; if (h <= 0) continue;
                  g.beginPath(); (g.roundRect ? g.roundRect(x, top, w, h, 5) : g.rect(x, top, w, h)); g.fill();
                }
              }
            }
            raf = requestAnimationFrame(frame);
          };
          frame();
        };
        const toEv = (st2, bt) => { let t = 0; return st2.map((x, i) => { const e = { t, n: Array.isArray(x) ? x : [x], d: (bt[i] || 1) * 0.92 }; t += bt[i] || 1; return e; }); };
        const nm = s.flats ? N.nameFlat : N.name, say = i => (s.say && s.say[i]) || (Array.isArray(steps[i]) ? steps[i].map(nm).join(' + ') : nm(steps[i]));
        let on = false;
        const end = () => { on = false; fallStop(); kb.clear('next'); kb.blabelsClear(); $('lsGo').textContent = '▶ Послухати всю пісню'; $('lsNow').textContent = ''; };
        $('lsGo').onclick = () => {
          if (on) { window.Sound.stop(); return end(); }
          on = true; $('lsGo').textContent = '■ Зупинити';
          if (s.seq) {
            const bpm = Math.min(160, Math.max(40, +$('lsBpm').value || s.bpm || 80)), reps = 4, one = window.SongData.groove(s.seq, s.style);
            const events = []; for (let r = 0; r < reps; r++) one.events.forEach(e => events.push(Object.assign({}, e, { t: e.t + r * one.beats, mark: e.mark === undefined ? undefined : e.mark + r * s.seq.length })));
            setTimeout(() => fallStart(events), 0);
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
          const tone = Object.assign({}, s.setup, st.setups[s.id]).tone, byTone = tone >= 43 && tone <= 60 ? 'organ' : tone === 38 ? 'box' : tone === 101 || tone === 117 ? 'strings' : 'piano';
          // Пісня з кількома частинами різним звуком (s.voices: [[з якого кроку, голос]]) - звук міняється сам.
          const voice = s.voices ? (i => { let v = byTone; s.voices.forEach(([from, w]) => { if (i >= from) v = w; }); return v; }) : byTone;
          if (s.full && s.full.length) {
            // Додана з файлу пісня: граємо всі ноти файлу, як вони записані (бас тримається, мелодія йде поверх).
            const ev = [], marks = new Set(); let total = 0;
            for (let i = 0; i < s.full.length; i += 4) {
              const [n, t, d, k] = s.full.slice(i, i + 4), e = { t, n: [n], d, v: n < 55 ? 0.3 : 0.38, voice: byTone };
              if (k >= 0 && k < steps.length && !marks.has(k)) { marks.add(k); e.mark = k; }
              ev.push(e); total = Math.max(total, t + d);
            }
            setTimeout(() => fallStart(ev), 0);
            return window.Sound.playEvents(ev, total, bpm, i => {
              if (!$('lsKb')) return window.Sound.stop();
              if (i < 0) return end();
              kb.clear('next'); kb.blabelsClear();
              (Array.isArray(steps[i]) ? steps[i] : [steps[i]]).forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
              $('lsNow').innerHTML = `${s.mine ? 'Звучить твій запис' : 'Звучить уся пісня з файлу'} · крок ${i + 1} з ${steps.length}`;
            }, byTone === 'piano' ? 0.16 : 0.4);
          }
          if (s.harm && (!$('lsAcc') || $('lsAcc').checked)) {
            // З супроводом: глибокий бас органу на «раз», акорди - легкими дзвіночками у частинах скриньки
            // і довгим темним органом в органній частині. Усе - через «залу» з луною.
            const vAt = typeof voice === 'function' ? voice : () => voice, mel = N.seq(s.steps), ev = [], v0 = vAt(0);
            let t = 0; const at = mel.map((_, i) => { const x = t; t += s.beats[i]; return x; }), total = t;
            mel.forEach((m, i) => { const v = vAt(i); ev.push({ t: at[i], n: Array.isArray(m) ? m : [m], d: s.beats[i] * (v === 'organ' ? 0.97 : 0.9), v: v === 'organ' ? 0.55 : 0.5, voice: v, mark: i }); });
            const [bar, pick, list] = s.harm, ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
            list.split(' ').forEach((ch, k) => {
              const m = /^([A-G])([#b]?)(m|7|dim)?$/.exec(ch); if (!m) return;
              const root = ROOT[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), iv = m[3] === 'm' ? [0, 3, 7] : m[3] === '7' ? [0, 4, 7, 10] : m[3] === 'dim' ? [0, 3, 6, 9] : [0, 4, 7];
              const t0 = pick + k * bar; if (t0 >= total) return;
              const near = mel.findIndex((_, i) => at[i] + s.beats[i] > t0), v = vAt(Math.max(0, near));
              const bass = 36 + ((root + 12) % 12), low = bass < 38 ? bass + 12 : bass; // бас в октаві «до великої»
              const chord = iv.map(x => 48 + ((root + x + 12) % 12)).map(n => n < 50 ? n + 12 : n).sort((a, b) => a - b);
              // Супровід залежить від звуку: орган і струнні - довгий акорд; скринька - дзвіночки на слабкі долі;
              // фортепіано - бас на «раз», акорд на інші долі (у 4/4 на «три» - ще п'ята нота акорду в басі).
              if (v === 'piano') {
                ev.push({ t: t0, n: [low], d: bar >= 4 ? 1.9 : bar * 0.95, v: 0.32, voice: 'piano' });
                if (bar >= 4) ev.push({ t: t0 + 2, n: [low + iv[2] - (low + iv[2] > 52 ? 12 : 0)], d: 1.9, v: 0.26, voice: 'piano' });
                for (let j = 1; j < bar; j++) if (bar < 4 || j % 2) ev.push({ t: t0 + j, n: chord, d: 0.85, v: 0.13, voice: 'piano' });
              } else {
                ev.push({ t: t0, n: [low, low + 12], d: bar * 0.98, v: 0.22, voice: v === 'strings' ? 'strings' : 'organ' });
                if (v === 'organ' || v === 'strings') ev.push({ t: t0, n: chord, d: bar * 0.98, v: v === 'strings' ? 0.2 : 0.16, voice: v });
                else for (let j = 1; j < bar; j++) ev.push({ t: t0 + j, n: chord.map(n => n + 12), d: 0.9, v: 0.14, voice: 'box' });
              }
            });
            ev.sort((a, b) => a.t - b.t);
            setTimeout(() => fallStart(ev), 0);
            return window.Sound.playEvents(ev, total, bpm, i => {
              if (!$('lsKb')) return window.Sound.stop();
              kb.clear('next'); kb.blabelsClear();
              if (i < 0) return end();
              (Array.isArray(steps[i]) ? steps[i] : [steps[i]]).forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
              $('lsNow').innerHTML = `Звучить: <b>${esc(say(i))}</b> з супроводом · ${i + 1} з ${steps.length}`;
            }, v0 === 'piano' ? 0.18 : 0.45);
          }
          setTimeout(() => fallStart(toEv(steps, s.beats)), 0);
          window.Sound.play(steps, s.beats, bpm, i => {
            if (!$('lsKb')) return window.Sound.stop();
            kb.clear('next'); kb.blabelsClear();
            if (i < 0) return end();
            (Array.isArray(steps[i]) ? steps[i] : [steps[i]]).forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
            $('lsNow').innerHTML = `Звучить: <b>${esc(say(i))}</b> · ${i + 1} з ${steps.length}`;
          }, voice);
        };
      };
      draw();
      return () => { document.onkeydown = null; };
    }
    const parts = [], SS = stepsOf(s), two = both(s);
    const cuts = s.split ? [0, s.split, SS.length] : [0, SS.length], starts = [];
    for (let c = 0; c < cuts.length - 1; c++) for (let i = cuts[c]; i < cuts[c + 1]; i += 8) starts.push([i, Math.min(i + 8, cuts[c + 1])]);
    for (const [i, j] of starts) parts.push({ text: s.chords ? (s.split && i >= s.split ? `Частина ${parts.length + 1}. Тепер із басом: спершу низька нота лівою рукою, потім акорд правою.` : `Частина ${parts.length + 1}. Акорди по черзі правою рукою: натисни підсвічені клавіші разом.`) : two ? `Частина ${parts.length + 1}. Обидві руки: права - мелодія, ліва - низька нота на початку такту (натискай разом із нотою мелодії).` : `Частина ${parts.length + 1}. Грай ноти по черзі, підсвічена клавіша - наступна.`, play: SS.slice(i, j), say: s.say && s.say.slice(i, j), flats: !!s.flats, beats: s.beats && s.beats.slice(i, j), hold: (s.hold || s.beats || []).slice(i, j), bpm: Math.round((s.bpm || 80) * 0.6) });
    const rec = []; let t0 = 0;
    const offRec = window.Midi.listen(e => {
      if ((e.type !== 'on' && e.type !== 'off') || rec.length > 4000) return;
      if (!t0) t0 = e.t; rec.push([e.type === 'on' ? 1 : 0, e.n, Math.round(e.t - t0), e.vel || 0]);
    });
    const onEnd = sum => {
      const x = sum[0], real = !x.test && St.real();
      const n = x.n ? (x.heard === x.n ? 3 : x.heard / x.n >= 0.7 ? 2 : x.heard > 0 ? 1 : 0) : 0, key = two ? s.id + ':both' : s.id, was = stars(s.id, two);
      if (real) { st.stars = st.stars || {}; if (n > was) st.stars[key] = n; if (rec.length) { st.rec = st.rec || {}; st.rec[s.id] = rec.slice(); } St.save(); }
      const html = `<div class="card"><h3>${n ? '<span class="stars big">' + starRow(n) + '</span>' : 'Зірочок поки немає'}</h3>
        <p>${x.test ? 'Тестовий режим: зірочки й запис не зберігаються.' : n === 3 ? 'Усі частини почуто - чудово!' : n === 2 ? 'Майже все! Ще раз - і буде три зірочки.' : n === 1 ? 'Пісню пройдено. Пограй ще, щоб більше частин вийшло з першого разу.' : 'Спробуй ще раз, повільно.'}${real && n > was && was ? ' Новий рекорд!' : ''}</p>
        <p class="mut small">★ - дограла до кінця · ★★ - вийшло 70% частин · ★★★ - вийшли всі частини.${two ? ' Це результат для двох рук.' : ''}</p>
        ${rec.length ? '<div class="row"><button id="recMe">▶ Послухати, як я зіграла</button><button class="ghost" id="recRef">▶ Зразок</button></div>' : ''}</div>`;
      $('fin').parentNode.insertAdjacentHTML('beforebegin', html);
      if ($('recMe')) { $('recMe').onclick = () => playRec(rec, $('recMe')); $('recRef').onclick = () => window.Sound.play(SS, s.beats, s.bpm || 80); }
    };
    const stopRun = window.Screens.runner(el, [{ title: s.name, kicker: 'Пісня', steps: parts }], { back: 'songs', backText: 'До пісень', endTitle: 'Пісню зіграно!', finText: 'До пісень', finGo: 'songs', onEnd });
    return () => { offRec(); window.Sound.stop(); if (stopRun) stopRun(); };
  };
})();
