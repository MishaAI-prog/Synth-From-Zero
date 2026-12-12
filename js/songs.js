// «Мої пісні»: записані нею самою пісні («Підібрати з відео й записати») і готовий список SONGS нижче.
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
  const all = () => [...SONGS.map(s => Object.assign({ base: true }, s, { steps: N.seq(s.steps), both: s.both ? N.seq(s.both) : null })), ...st.songs];
  // Руки й темп - однакові для «Послухати», навчання та гри; пам'ятаємо для кожної пісні.
  const TEMPOS = [[0.4, 'дуже повільно'], [0.6, 'повільно'], [0.8, 'трохи повільніше'], [1, 'як у пісні'], [1.2, 'швидше']];
  const HANDS = { right: 'права', left: 'ліва', both: 'обидві' };
  const tempoOf = id => (st.ui.tempo || {})[id] || 0.8;
  const setTempo = (id, v) => { st.ui.tempo = st.ui.tempo || {}; st.ui.tempo[id] = v; St.save(); };
  const tempoOpts = v => TEMPOS.map(([x, t]) => `<option value="${x}" ${x === v ? 'selected' : ''}>${t}</option>`).join('');
  const arr = x => Array.isArray(x) ? x : [x], one = a => a.length === 1 ? a[0] : a;
  // Зірочки: ★ - дограла до кінця, ★★ - почуто 70% частин і більше, ★★★ - усі частини почуто.
  const starKey = (id, h) => !h || h === 'right' ? id : id + ':' + h;
  const stars = (id, h) => (st.stars || {})[starKey(id, h)] || 0;
  const starRow = n => '★'.repeat(n) + '☆'.repeat(3 - n);
  const starTxt = id => { const a = stars(id), b = stars(id, 'left'), c = stars(id, 'both'); return a || b || c ? ` <span class="stars" title="Найкращий результат">${a ? starRow(a) : ''}${b ? ' · ліва ' + starRow(b) : ''}${c ? ' · дві руки ' + starRow(c) : ''}</span>` : ''; };
  // Кроки, тривалості й ноти пісні для вибраної руки. Записані пісні ділимо по середньому До (C4): нижче - ліва.
  // Вбудовані: права - мелодія, ліва - бас (з s.both або з акордів s.harm: нижня нота на початку такту).
  function view(s, hand) {
    if (s.full && s.full.length) {
      const all2 = []; for (let i = 0; i < s.full.length; i += 4) all2.push({ n: s.full[i], t: s.full[i + 1], d: s.full[i + 2] });
      const notes = hand === 'left' ? all2.filter(x => x.n < 60) : hand === 'right' ? all2.filter(x => x.n >= 60) : all2;
      if (!notes.length) return hand === 'left' ? { steps: [], beats: [], hold: [], full: [] } : view(s, 'both');
      const r = window.Smf.steps(notes, 'all'), at = [], hold = [], full = [];
      for (const x of notes) { if (!at.length || x.t - at[at.length - 1] >= 0.08) { at.push(x.t); hold.push(x.d); } else hold[hold.length - 1] = Math.max(hold[hold.length - 1], x.d); full.push(x.n, x.t, x.d, at.length - 1); }
      return { steps: r.steps, beats: r.beats, hold: hold.map((d, i) => Math.min(d, r.beats[i])), full };
    }
    const right = { steps: s.steps, beats: s.beats || s.steps.map(() => 1), hold: s.hold || s.beats };
    if (hand === 'right') return right;
    let two = s.both;
    if (!two && s.harm) {
      const [bar, pick, list] = s.harm, ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, bass = {};
      list.split(' ').forEach((ch, k) => { const m = /^([A-G])([#b]?)/.exec(ch); if (m) bass[pick + k * bar] = 48 + ((ROOT[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12); });
      let t = 0;
      two = right.steps.map((x, i) => { const b = bass[Math.round(t * 4) / 4]; t += right.beats[i]; return b === undefined || arr(x).includes(b) ? x : [b, ...arr(x)]; });
    }
    if (!two) return hand === 'left' ? { steps: [], beats: [], hold: [] } : right;
    if (hand === 'both') return { steps: two, beats: right.beats, hold: right.hold };
    const steps = [], beats = [];
    two.forEach((x, i) => {
      const mel = arr(right.steps[i]).slice(), low = arr(x).filter(n => { const k = mel.indexOf(n); if (k < 0) return true; mel.splice(k, 1); return false; });
      if (low.length) { steps.push(one(low)); beats.push(right.beats[i]); } else if (beats.length) beats[beats.length - 1] += right.beats[i];
    });
    return { steps, beats, hold: beats };
  }
  const handsFor = s => view(s, 'left').steps.length ? ['right', 'left', 'both'] : ['right'];
  const handOf = s => { const h = (st.hands || {})[s.id] || 'both'; return handsFor(s).includes(h) ? h : 'right'; };
  window.SongPlay = { view, handsFor, handOf, HANDS, tempoOf, tempoOpts };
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
  window.SongList = all;

  // Улюблені - завжди найперші, «не цікаві» - в окремому згорнутому списку в самому низу. Зберігається в st.ui.
  const grp = s => s.group || (s.base ? 'Вправи програми' : 'Мої');
  function listHtml(list) {
    const fav = st.ui.fav || [], hid = st.ui.hide || [];
    const li = (s, mode) => `<li><button data-s="${esc(s.id)}" class="b2">${esc(s.name)}${starTxt(s.id)}<small>${s.chords ? esc(s.chords.join(' – ')) : s.steps.length + ' кроків'}${s.own ? ' · вправа програми' : s.base ? '' : s.mine ? ' · записала сама' : ' · додана раніше'}</small></button>` +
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
      <div class="row"><input id="sgQ" type="search" placeholder="🔎 Знайти пісню за назвою…" maxlength="40" style="flex:1;min-width:12em"></div><p id="sgNone" class="mut" hidden>Нічого не знайшлося.</p>
      <p class="mut">Щоб додати свою пісню, увімкни відеоурок і повтори його на синтезаторі: програма запам'ятає ноти.</p>
      <div class="row"><button class="main" id="sgRec">🎙 Підібрати з відео й записати свою пісню</button><button class="ghost" id="toSetup">Як налаштувати синтезатор</button></div>
      ${list.length ? listHtml(list) : '<p class="mut">Пісень поки немає.</p>'}`;
    $('sgRec').onclick = () => U.go('record');
    $('sgQ').oninput = () => {
      const q = $('sgQ').value.trim().toLowerCase(); let any = false;
      el.querySelectorAll('ul.songs').forEach(ul => {
        let vis = 0; ul.querySelectorAll('li').forEach(li => { const on = !q || li.textContent.toLowerCase().includes(q); li.hidden = !on; if (on) vis++; });
        ul.hidden = !vis; const dt = ul.closest('details'); if (dt) { dt.hidden = !vis; if (q && vis) dt.open = true; } const hd = ul.previousElementSibling; if (hd && hd.classList.contains('sgH')) hd.hidden = !vis; if (vis) any = true;
      });
      $('sgNone').hidden = any;
    };
    $('toSetup').onclick = () => U.go('setup');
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
      const handsRow = () => `<div class="card"><h3>Руки й темп</h3><div class="row">${handsFor(s).map(h => `<label class="chk"><input type="radio" name="hands" value="${h}" ${handOf(s) === h ? 'checked' : ''}> ${h === 'both' ? 'Обидві руки' : h === 'left' ? 'Ліва рука' : 'Права рука'}</label>`).join('')}
        ${s.seq ? '' : `<label class="small">Темп: <select id="sgSp">${tempoOpts(tempoOf(s.id))}</select></label>`}</div>
        <p class="mut small">${handsFor(s).length > 1 ? (s.full ? 'Ліва - ноти нижче середнього До, права - від нього й вище. ' : 'Права - мелодія, ліва - бас. ') + 'Спершу вивчи кожну окремо, потім обидві.' : 'У цієї пісні є лише права рука.'} Темп і руки діють у «Послухати», під час навчання й у грі.</p></div>`;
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
      // Повтор шматка: щоб вивчити початок, середину чи будь-яке важке місце, граючи його по колу.
      let loopStop = () => {};
      const loopRow = () => {
        if (s.seq) return '';
        const n = view(s, handOf(s)).steps.length; if (n < 2) return '';
        const [a, b] = loopRange(n);
        return `<div class="card" id="lpCard"><h3>🔁 Повторювати шматок</h3>
          <div class="row"><label class="small">з кроку <input id="lpA" type="number" min="1" max="${n}" value="${a}" style="width:5em"></label>
            <label class="small">до кроку <input id="lpB" type="number" min="1" max="${n}" value="${b}" style="width:5em"></label><span class="mut small">усього кроків: ${n}</span></div>
          <div class="row"><button class="ghost small" data-part="0">Початок</button><button class="ghost small" data-part="1">Середина</button><button class="ghost small" data-part="2">Кінець</button>
            <button class="ghost small" data-part="prev">← Попередній шматок</button><button class="ghost small" data-part="next">Наступний шматок →</button></div>
          <div class="row"><button id="lpHear">▶ Слухати по колу</button><button class="main" id="lpLearn">🔁 Вчити по колу</button></div>
          <div id="lpBox"></div></div>`;
      };
      const loopRange = n => {
        const saved = (st.ui.loop || {})[s.id] || [1, 8];
        const a = Math.max(1, Math.min(n, Math.round(saved[0]) || 1));
        return [a, Math.max(a, Math.min(n, Math.round(saved[1]) || n))];
      };
      const draw = () => {
        loopStop(); loopStop = () => {};
        el.innerHTML = `<p class="eyebrow">Пісня</p><h2>${esc(s.name)}</h2>${s.find ? `<div class="card"><h3>🎧 Грати разом з оригіналом</h3><p>Натисни кнопку: пісня відкриється на YouTube у браузері. Увімкни її там, повернись у програму (клавіші <b>Alt + Tab</b>) і грай акорди разом із записом. Підсвічені клавіші й «Натисни: …» підкажуть, що грати.</p><div class="row"><a class="btn main" href="${esc('https://www.youtube.com/results?search_query=' + encodeURIComponent(s.find + ' official'))}" target="_blank" rel="noopener">▶ Увімкнути оригінал (YouTube)</a></div><p class="mut small">Відкриється пошук YouTube: вибери відео самого виконавця (офіційне). Програма запис не скачує і не чує: звук іде з браузера. Якщо акорди під запис звучать фальшиво, напиши, яка пісня.</p></div>` : ''}${s.own ? '<p class="mut small">Власна вправа програми: мелодію й акорди склали ми, це не чужа пісня.</p>' : ''}${s.intro ? `<div class="card"><p>${s.intro}</p>${s.src ? `<p class="src small mut">Джерело акордів: <a href="${esc(s.src[1])}" target="_blank" rel="noopener">${esc(s.src[0])}</a></p>` : ''}</div>` : ''}
          <div class="row"><button class="main big" id="sgGo">Почати</button><button class="big" id="sgRh">🥁 Грати в ритмі (як гра)</button>${s.yt ? '<button class="big" id="sgYt">▶ Відео</button>' : ''}<button class="ghost" id="sgEdit">Змінити налаштування</button><button class="ghost" id="sgHow">Як налаштувати синтезатор</button><button class="ghost" id="sgBack">До пісень</button></div>
          <div id="sgVid"></div>
          ${handsRow()}
          ${loopRow()}
          <div class="card"><h3>Як має звучати</h3>
            <p class="mut small">Програма зіграє всю пісню через колонки комп'ютера чи телефона й підсвітить клавіші, які звучать. Синтезатор при цьому нічого не грає.${s.seq ? ' Акорди звучать у ритмі пісні з басом (без мелодії). Темп приблизний: увімкни оригінал і підбери число, щоб збігалося.' : ''}</p>
            <div class="row"><button class="main" id="lsGo" title="Пробіл">▶ Послухати всю пісню</button>
              ${s.seq ? `<label class="small">Темп: <input id="lsBpm" type="number" min="40" max="160" step="2" value="${s.bpm}" style="width:5em"> ударів/хв</label>` : ''}${s.harm && handOf(s) === 'right' ? ' <label class="chk small"><input type="checkbox" id="lsAcc" checked> з супроводом (бас і акорди)</label>' : ''}
              <span id="lsNow" class="mut small"></span></div>
            <canvas id="lsFall" class="fall" hidden></canvas>
            <div id="lsKb"></div></div>
          ${window.Setup.card(s.id, s.setup)}
          ${acmpRow()}
          ${(st.rec || {})[s.id] ? `<div class="card"><h3>🎙 Мій останній запис</h3><p class="mut small">Як ти зіграла цю пісню минулого разу (звуком програми). Порівняй зі зразком нижче.</p><div class="row"><button id="recGo">▶ Послухати, як я зіграла</button></div></div>` : ''}
          <div id="sgForm"></div>`;
        listen();
        document.onkeydown = e => { if (e.code !== 'Space' || !$('lsGo') || /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return; e.preventDefault(); $('lsGo').click(); };
        if ($('recGo')) $('recGo').onclick = () => playRec(st.rec[s.id], $('recGo'));
        el.querySelectorAll('input[name=hands]').forEach(x => { x.onchange = () => { st.hands = st.hands || {}; st.hands[s.id] = x.value; St.save(); window.Sound.stop(); draw(); }; });
        if ($('sgSp')) $('sgSp').onchange = () => { setTempo(s.id, +$('sgSp').value); window.Sound.stop(); draw(); };
        $('sgGo').onclick = () => U.go('song', s.id, 'play');
        $('sgRh').onclick = () => U.go('game', 's-' + s.id, 'r');
        if ($('sgYt')) $('sgYt').onclick = () => { if (window.Video.id(s.yt)) { const b = $('sgVid'); if (b.innerHTML) b.innerHTML = ''; else { window.Video.show(b, s.yt); b.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } } else window.openLink(s.yt); };
        $('sgEdit').onclick = () => { window.Setup.form($('sgForm'), s.id, s.setup, draw); $('sgForm').scrollIntoView({ behavior: 'smooth' }); };
        $('sgHow').onclick = () => U.go('setup'); $('sgBack').onclick = () => U.go('songs');
      };
      // Прослухати всю пісню: звук програми + підсвічені клавіші.
      const listen = () => {
        const hand = handOf(s), v0h = view(s, hand), steps = N.seq(v0h.steps), f = steps.flat().concat(v0h.full ? v0h.full.filter((_, i) => i % 4 === 0) : []);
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
        const nm = s.flats ? N.nameFlat : N.name, say = i => (hand === 'right' && s.say && s.say[i]) || (Array.isArray(steps[i]) ? steps[i].map(nm).join(' + ') : nm(steps[i]));
        let on = false;
        let turn = 0, again = 0, stopLearn = null;
        const end = () => { on = false; turn++; clearTimeout(again); fallStop(); kb.clear('next'); kb.blabelsClear(); $('lsGo').textContent = '▶ Послухати всю пісню'; $('lsNow').textContent = ''; if ($('lpHear')) $('lpHear').textContent = '▶ Слухати по колу'; };
        if ($('lpCard')) {
          const n = steps.length, V0 = v0h;
          const read = () => {
            st.ui.loop = st.ui.loop || {}; st.ui.loop[s.id] = [+$('lpA').value, +$('lpB').value];
            const [a, b] = loopRange(n); $('lpA').value = a; $('lpB').value = b; st.ui.loop[s.id] = [a, b]; St.save();
            return [a - 1, b];
          };
          const quiet = () => { if (on) { window.Sound.stop(); end(); } };
          const noLearn = () => { if (stopLearn) { stopLearn(); stopLearn = null; } $('lpBox').innerHTML = ''; $('lpLearn').textContent = '🔁 Вчити по колу'; };
          // Ноти шматка: для записаної пісні - усі, як записані; інакше - по кроках.
          const piece = (a, b) => {
            if (V0.full && V0.full.length) {
              const ev = [], seen = new Set();
              for (let i = 0; i < V0.full.length; i += 4) {
                const [note, t, d, k] = V0.full.slice(i, i + 4); if (k < a || k >= b) continue;
                const e = { t, n: [note], d, v: note < 55 ? 0.3 : 0.38, voice: 'piano' }; if (!seen.has(k)) { seen.add(k); e.mark = k; } ev.push(e);
              }
              const t0 = Math.min(...ev.map(e => e.t)); ev.forEach(e => { e.t -= t0; });
              return ev;
            }
            const ev = toEv(steps.slice(a, b), V0.beats.slice(a, b)); ev.forEach((e, i) => { e.mark = a + i; e.v = 0.4; e.voice = 'piano'; });
            return ev;
          };
          const hear = () => {
            const [a, b] = read(), ev = piece(a, b); if (!ev.length) return;
            const total = Math.max(...ev.map(e => e.t + e.d)), mine = turn;
            fallStop(); fallStart(ev);
            window.Sound.playEvents(ev, total, Math.round((s.bpm || 80) * tempoOf(s.id)), i => {
              if (!$('lsKb') || mine !== turn) return;
              kb.clear('next'); kb.blabelsClear();
              if (i < 0) { fallStop(); again = setTimeout(hear, 800); return; }
              [].concat(steps[i]).forEach(x => { kb.mark(x, 'next'); kb.blabel(x, nm(x)); });
              $('lsNow').innerHTML = `По колу кроки ${a + 1}–${b} · зараз ${i + 1}`;
            }, 0.16);
          };
          const learn = () => {
            const [a, b] = read(); let round = 1;
            const one = () => {
              if (!$('lpBox')) return;
              if (stopLearn) stopLearn();
              stopLearn = window.Steps.run($('lpBox'), {
                text: `<b>Коло ${round}</b> · кроки ${a + 1}–${b}. Грай по порядку, потім почнеться знову.`,
                play: steps.slice(a, b), fingers: window.Fingers.forSteps(steps, handOf(s)).slice(a, b), beats: V0.beats.slice(a, b), hold: V0.hold && V0.hold.slice(a, b), bpm: Math.round((s.bpm || 80) * tempoOf(s.id)), flats: s.flats
              }, { done: () => { round++; one(); } });
            };
            one(); $('lpLearn').textContent = '✕ Закінчити повтор'; $('lpBox').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          };
          $('lpHear').onclick = () => { if (on) return quiet(); noLearn(); on = true; $('lpHear').textContent = '■ Зупинити'; $('lsGo').textContent = '■ Зупинити'; hear(); $('lsKb').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };
          $('lpLearn').onclick = () => { if (stopLearn) return noLearn(); quiet(); learn(); };
          const restart = () => { quiet(); noLearn(); };
          $('lpA').onchange = () => { if (+$('lpB').value < +$('lpA').value) $('lpB').value = +$('lpA').value + 7; read(); restart(); };
          $('lpB').onchange = () => { read(); restart(); };
          el.querySelectorAll('#lpCard [data-part]').forEach(btn => { btn.onclick = () => {
            const [a, b] = read(), len = b - a, p = btn.dataset.part;
            const from = p === 'next' ? (b >= n ? 0 : b) : p === 'prev' ? Math.max(0, a - len) : p === '0' ? 0 : p === '1' ? Math.max(0, Math.floor((n - len) / 2)) : Math.max(0, n - len);
            $('lpA').value = from + 1; $('lpB').value = Math.min(n, from + len); read(); restart();
          }; });
          loopStop = () => { turn++; clearTimeout(again); if (stopLearn) { stopLearn(); stopLearn = null; } };
        } else loopStop = () => { turn++; clearTimeout(again); };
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
          const bpm = Math.round((s.bpm || 80) * tempoOf(s.id));
          const tone = Object.assign({}, s.setup, st.setups[s.id]).tone, byTone = tone >= 43 && tone <= 60 ? 'organ' : tone === 38 ? 'box' : tone === 101 || tone === 117 ? 'strings' : 'piano';
          // Пісня з кількома частинами різним звуком (s.voices: [[з якого кроку, голос]]) - звук міняється сам.
          const voice = s.voices ? (i => { let v = byTone; s.voices.forEach(([from, w]) => { if (i >= from) v = w; }); return v; }) : byTone;
          if (v0h.full && v0h.full.length) {
            // Записана пісня: граємо всі ноти, як вони записані (бас тримається, мелодія йде поверх).
            const ev = [], marks = new Set(); let total = 0;
            for (let i = 0; i < v0h.full.length; i += 4) {
              const [n, t, d, k] = v0h.full.slice(i, i + 4), e = { t, n: [n], d, v: n < 55 ? 0.3 : 0.38, voice: byTone };
              if (k >= 0 && k < steps.length && !marks.has(k)) { marks.add(k); e.mark = k; }
              ev.push(e); total = Math.max(total, t + d);
            }
            setTimeout(() => fallStart(ev), 0);
            return window.Sound.playEvents(ev, total, bpm, i => {
              if (!$('lsKb')) return window.Sound.stop();
              if (i < 0) return end();
              kb.clear('next'); kb.blabelsClear();
              (Array.isArray(steps[i]) ? steps[i] : [steps[i]]).forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
              $('lsNow').innerHTML = `${s.mine ? 'Звучить твій запис' : 'Звучить уся пісня'} · крок ${i + 1} з ${steps.length}`;
            }, byTone === 'piano' ? 0.16 : 0.4);
          }
          if (s.harm && hand === 'right' && (!$('lsAcc') || $('lsAcc').checked)) {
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
          setTimeout(() => fallStart(toEv(steps, v0h.beats)), 0);
          window.Sound.play(steps, v0h.beats, bpm, i => {
            if (!$('lsKb')) return window.Sound.stop();
            kb.clear('next'); kb.blabelsClear();
            if (i < 0) return end();
            (Array.isArray(steps[i]) ? steps[i] : [steps[i]]).forEach(n => { kb.mark(n, 'next'); kb.blabel(n, nm(n)); });
            $('lsNow').innerHTML = `Звучить: <b>${esc(say(i))}</b> · ${i + 1} з ${steps.length}`;
          }, voice);
        };
      };
      draw();
      return () => { loopStop(); window.Sound.stop(); document.onkeydown = null; };
    }
    const parts = [], hand = handOf(s), V = view(s, hand), SS = N.seq(V.steps), two = hand === 'both', speed = Math.round((s.bpm || 80) * tempoOf(s.id));
    const cuts = s.split && hand === 'right' ? [0, s.split, SS.length] : [0, SS.length], starts = [];
    for (let c = 0; c < cuts.length - 1; c++) for (let i = cuts[c]; i < cuts[c + 1]; i += 8) starts.push([i, Math.min(i + 8, cuts[c + 1])]);
    for (const [i, j] of starts) parts.push({ text: s.chords ? (s.split && i >= s.split ? `Частина ${parts.length + 1}. Тепер із басом: спершу низька нота лівою рукою, потім акорд правою.` : `Частина ${parts.length + 1}. Акорди по черзі правою рукою: натисни підсвічені клавіші разом.`) : hand === 'left' ? `Частина ${parts.length + 1}. Ліва рука: грай підсвічені ноти по черзі.` : two && s.full ? `Частина ${parts.length + 1}. Обидві руки: ліва - ноти нижче середнього До, права - вище. Підсвічені разом натискай разом.` : two ? `Частина ${parts.length + 1}. Обидві руки: права - мелодія, ліва - низька нота на початку такту (натискай разом із нотою мелодії).` : `Частина ${parts.length + 1}. Грай ноти по черзі, підсвічена клавіша - наступна.`, play: SS.slice(i, j), say: hand === 'right' && s.say ? s.say.slice(i, j) : undefined, flats: !!s.flats, beats: V.beats.slice(i, j), hold: (V.hold || V.beats).slice(i, j), bpm: speed });
    // Номери пальців на клавішах, як у курсі (підбирає програма).
    const fingers = window.Fingers.forSteps(SS, hand);
    parts.forEach((p, k) => { const [i, j] = starts[k]; p.fingers = fingers.slice(i, j); p.text += ' <span class="mut small">Цифри на клавішах - пальці: 1 - великий, 5 - мізинець. Це підказка програми, якщо зручніше інакше - грай як зручно.</span>'; });
    const rec = []; let t0 = 0;
    const offRec = window.Midi.listen(e => {
      if ((e.type !== 'on' && e.type !== 'off') || rec.length > 4000) return;
      if (!t0) t0 = e.t; rec.push([e.type === 'on' ? 1 : 0, e.n, Math.round(e.t - t0), e.vel || 0]);
    });
    const onEnd = sum => {
      const x = sum[0], real = !x.test && St.real();
      const n = x.n ? (x.heard === x.n ? 3 : x.heard / x.n >= 0.7 ? 2 : x.heard > 0 ? 1 : 0) : 0, key = starKey(s.id, hand), was = stars(s.id, hand);
      if (real) { st.stars = st.stars || {}; if (n > was) st.stars[key] = n; if (rec.length) { st.rec = st.rec || {}; st.rec[s.id] = rec.slice(); } St.save(); }
      const html = `<div class="card"><h3>${n ? '<span class="stars big">' + starRow(n) + '</span>' : 'Зірочок поки немає'}</h3>
        <p>${x.test ? 'Тестовий режим: зірочки й запис не зберігаються.' : n === 3 ? 'Усі частини почуто - чудово!' : n === 2 ? 'Майже все! Ще раз - і буде три зірочки.' : n === 1 ? 'Пісню пройдено. Пограй ще, щоб більше частин вийшло з першого разу.' : 'Спробуй ще раз, повільно.'}${real && n > was && was ? ' Новий рекорд!' : ''}</p>
        <p class="mut small">★ - дограла до кінця · ★★ - вийшло 70% частин · ★★★ - вийшли всі частини.${hand === 'both' ? ' Це результат для двох рук.' : hand === 'left' ? ' Це результат для лівої руки.' : ''}</p>
        ${rec.length ? '<div class="row"><button id="recMe">▶ Послухати, як я зіграла</button><button class="ghost" id="recRef">▶ Зразок</button></div>' : ''}</div>`;
      $('fin').parentNode.insertAdjacentHTML('beforebegin', html);
      if ($('recMe')) { $('recMe').onclick = () => playRec(rec, $('recMe')); $('recRef').onclick = () => window.Sound.play(SS, V.beats, speed); }
    };
    const stopRun = window.Screens.runner(el, [{ title: s.name, kicker: 'Пісня', steps: parts }], { back: 'songs', backText: 'До пісень', endTitle: 'Пісню зіграно!', finText: 'До пісень', finGo: 'songs', onEnd });
    return () => { offRec(); window.Sound.stop(); if (stopRun) stopRun(); };
  };
})();
