// Сторінки: Сьогодні, Курс, Урок, Перевірка рівня, Заняття.
(function () {
  const U = window.UI, C = window.Course, St = window.Store, st = St.st, M = window.Midi, $ = U.$, esc = U.esc;
  const done = id => st.done[id] === 'ok' || st.done[id] === 'place';
  const nextLesson = () => C.L.find(l => !done(l.id));
  const dueList = () => C.L.filter(l => st.rep[l.id] && st.rep[l.id].due <= St.day());
  const mark = { ok: '✓', place: '✓', part: '◐' };

  function addDays(n) { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  // урок пройдено (усі кроки почуті) - записати й призначити повторення
  function lessonOk(id) {
    if (!St.real()) return;
    const r = st.rep[id];
    st.done[id] = 'ok';
    st.rep[id] = r ? { b: Math.min(r.b * 2, 16), due: addDays(Math.min(r.b * 2, 16)) } : { b: 1, due: addDays(1) };
    St.save();
  }

  // ---------- Сьогодні ----------
  // Серія днів: останні 7 днів кружечками (заповнений - того дня грала на синтезаторі).
  const weekRow = streak => {
    const DN = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    const dots = [6, 5, 4, 3, 2, 1, 0].map(i => { const d = new Date(); d.setDate(d.getDate() - i); const on = (st.days[St.day(i)] || 0) > 0; return `<i class="${on ? 'on' : ''}" title="${St.day(i)}">${DN[d.getDay()]}</i>`; }).join('');
    const stars = Object.values(st.stars || {}).reduce((a, b) => a + b, 0);
    return `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><div><b>${streak > 1 ? '🔥 ' + streak + ' дн. поспіль' : streak === 1 ? '🔥 Сьогодні граєш' : 'Пограй сьогодні, щоб почати серію'}</b><div class="week">${dots}</div></div>${stars ? `<div class="mut">Зірочок за пісні: <span class="stars">★</span> <b>${stars}</b></div>` : ''}</div></div>`;
  };
  U.screens.today = el => {
    const nx = nextLesson(), due = dueList(), mins = Math.round((st.days[St.day()] || 0) / 60), streak = St.streak();
    const fresh = !Object.keys(st.done).length && !st.placed;
    el.innerHTML = `
      <p class="eyebrow">Сьогодні</p>
      <h2>${st.myName ? 'Привіт, ' + esc(st.myName) + '!' : 'Привіт!'}</h2>${window.Winter ? Winter.line() : ''}
      <p class="mut">${mins ? `Сьогодні вже ${mins} хв гри.` : 'Сьогодні ще не грала.'} ${streak > 1 ? `Днів поспіль: <b>${streak}</b>.` : ''}</p>
      ${weekRow(streak)}
      ${M.status !== 'ok' && !M.test && $('inapp').hidden ? `<div class="card warn-card"><b>Я поки не чую синтезатор.</b> Під'єднай його USB-кабелем, увімкни й натисни «Увімкнути слух» угорі. <button class="ghost" id="howC">Як підключити</button></div>` : ''}
      ${window.Backup && Backup.due() ? `<div class="card"><b>Збережи копію прогресу.</b> Минув тиждень або більше. Якщо дані браузера очистяться, копія все поверне. <div class="row"><button class="main" id="bkNow">${navigator.canShare ? 'Надіслати собі копію' : 'Зберегти копію у файл'}</button></div></div>` : ''}
      ${fresh ? `
      <div class="card hero">
        <h3>Почнемо з короткої перевірки</h3>
        <p>Ти вже трохи граєш, тож не треба проходити те, що вмієш. Зіграй кілька простих завдань (≈3 хвилини), і я підкажу, з якого уроку почати.</p>
        <div class="row"><button class="main big" id="place">Перевірити, що я вже вмію</button><button class="ghost" id="zero">Почати з першого уроку</button></div>
      </div>` : `
      <div class="card hero">
        <h3>Заняття на 15 хвилин</h3>
        <p>Розминка, ${due.length ? 'повторення, ' : ''}${nx ? 'новий урок: <b>' + esc(nx.title) + '</b>' : 'гра'}.</p>
        <div class="row"><button class="main big" id="start">Почати заняття</button></div>
      </div>`}
      ${(() => { const L = st.ui && st.ui.last && window.SongList && window.SongList().find(x => x.id === st.ui.last); return L ? `<div class="card"><div class="row"><span class="grow">🎵 Остання пісня: <b>${esc(L.name)}</b></span><button class="main" id="gLast">Продовжити</button><button id="gLastR">🥁 У ритмі</button></div></div>` : ''; })()}
      <div class="grid2">
        <button class="b2" id="gGame">🎹 Гра «Ноти летять»<small>ноти падають на клавіші</small></button>
        <button class="b2" id="gCourse">📖 Курс<small>${C.L.filter(l => done(l.id)).length} з ${C.L.length} уроків</small></button>
        <button class="b2" id="gSongs">🎵 Мої пісні<small>${st.songs.length ? st.songs.length + ' пісень' : 'додати свою пісню'}</small></button>
        <button class="b2" id="gPlace">🔎 Перевірка рівня<small>${st.placed ? 'пройти ще раз' : '3 хвилини'}</small></button>
      </div>`;
    const h = $('howC'); if (h) h.onclick = () => U.go('synth');
    if ($('bkNow')) $('bkNow').onclick = async () => { await (navigator.canShare ? Backup.share() : Backup.save()); U.go('today'); };
    if ($('gLast')) { $('gLast').onclick = () => U.go('song', st.ui.last); $('gLastR').onclick = () => U.go('game', 's-' + st.ui.last, 'r'); }
    if ($('place')) $('place').onclick = () => U.go('place');
    if ($('zero')) $('zero').onclick = () => U.go('lesson', C.L[0].id);
    if ($('start')) $('start').onclick = () => U.go('session');
    $('gGame').onclick = () => U.go('game'); $('gCourse').onclick = () => U.go('course'); $('gSongs').onclick = () => U.go('songs'); $('gPlace').onclick = () => U.go('place');
  };

  // ---------- Курс ----------
  U.screens.course = el => {
    el.innerHTML = `<p class="eyebrow">Курс</p><h2>Усі уроки</h2>
      <p class="mut">✓ - пройдено (програма почула). ✓ сірим - пропущено за перевіркою рівня, можна пройти будь-коли. ◐ - почато, але не все почуто.</p>
      <ol class="lessons">${C.L.map(l => `<li><button data-l="${l.id}" class="${st.done[l.id] || ''}"><span class="num">${mark[st.done[l.id]] || l.n}</span><span>${esc(l.title)}<small>${esc(l.goal)}</small></span></button></li>`).join('')}</ol>`;
    el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => U.go('lesson', b.dataset.l); });
  };

  // Після уроку - готові пісні, які вже можна спробувати з тим, що вивчила.
  const songCard = L => {
    const all = (window.SongData && window.SongData.songs) || [], list = ((L && L.songs) || []).map(id => all.find(s => s.id === id)).filter(Boolean);
    return list.length ? `<div class="card"><h3>🎵 Тепер можна зіграти</h3><p class="mut small">З тим, що ти вже вмієш, ці пісні вийдуть. Вони є в «Мої пісні».</p><div class="row">${list.map(s => `<button data-song="${esc(s.id)}">${esc(s.name)}</button>`).join('')}</div></div>` : '';
  };

  // ---------- Урок (і заняття з кількох частин) ----------
  // parts: [{ title, steps, lesson? }]. Після кожного кроку - наступний; наприкінці - підсумок.
  function runner(el, parts, opt = {}) {
    let p = 0, i = 0, stop = null; const res = parts.map(x => x.steps.map(() => null));
    const draw = () => {
      if (stop) { stop(); stop = null; }
      if (p >= parts.length) return finish();
      const part = parts[p], step = part.steps[i], L = part.lesson;
      const dots = part.steps.map((_, k) => `<i class="${k < i ? (res[p][k] === 'ok' || res[p][k] === 'read' ? 'ok' : res[p][k] === 'test' ? 'tst' : 'no') : k === i ? 'cur' : ''}"></i>`).join('');
      el.innerHTML = `
        <div class="lhead"><button class="ghost" id="back">← ${opt.backText || 'До курсу'}</button>
          <span class="mut small">${parts.length > 1 ? `Частина ${p + 1} з ${parts.length}` : ''}</span></div>
        <p class="eyebrow">${esc(part.kicker || (L ? 'Урок ' + L.n : ''))}</p>
        <h2>${esc(part.title)}</h2>
        ${M.test ? '<p class="testnote">Тестовий режим: граєш мишкою чи клавіатурою комп\'ютера. Нічого не зараховується.</p>' : ''}
        <div class="dots">${dots}</div>
        <div class="card stepcard" id="box"></div>
        ${L && L.src.length ? `<p class="src small mut">Джерела: ${U.srcLinks(C.SRC, L.src)}</p>` : ''}`;
      $('back').onclick = () => U.go(opt.back || 'course');
      stop = window.Steps.run($('box'), step, { done: r => { res[p][i] = r; i++; if (i >= part.steps.length) { i = 0; p++; } draw(); } });
    };
    const finish = () => {
      const sum = parts.map((part, k) => {
        const play = part.steps.map((s, j) => [s, res[k][j]]).filter(([s]) => !s.read);
        const heard = play.filter(([, r]) => r === 'ok').length, test = play.some(([, r]) => r === 'test');
        const all = play.length > 0 && heard === play.length;
        if (part.lesson) {
          if (all) lessonOk(part.lesson.id);
          else if (St.real() && heard && !st.done[part.lesson.id]) { st.done[part.lesson.id] = 'part'; St.save(); }
        }
        return { part, heard, n: play.length, all, test };
      });
      const L = parts.length === 1 && parts[0].lesson;
      el.innerHTML = `
        <p class="eyebrow">Готово</p><h2>${opt.endTitle || 'Урок закінчено'}</h2>
        <div class="card">${sum.map(x => `<p>${x.all ? '✓' : x.test ? '🧪' : '◐'} <b>${esc(x.part.title)}</b>: почуто ${x.heard} з ${x.n} завдань${x.test ? ' (тестовий режим - не зараховано)' : ''}${!x.all && !x.test && x.n ? '. Пропущене повернеться в повторення.' : ''}</p>`).join('')}</div>
        ${L && L.check.length ? `<div class="card"><h3>Перевір себе</h3><p class="mut small">Цього програма не бачить. Постав галочку чесно, найкраще перед дзеркалом.</p>${L.check.map((c, k) => `<label class="chk"><input type="checkbox" data-c="${k}" ${st.self[L.id + ':' + k] ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div>` : ''}
        ${L && L.goal ? `<p class="mut">Мета уроку: ${esc(L.goal)}</p>` : ''}
        ${songCard(L)}
        <div class="row"><button class="main big" id="fin">${opt.finText || 'До курсу'}</button>${L ? '<button id="rep">Пройти ще раз</button>' : ''}</div>`;
      el.querySelectorAll('[data-c]').forEach(c => { c.onchange = () => { if (!St.real()) return; st.self[L.id + ':' + c.dataset.c] = c.checked; St.save(); }; });
      el.querySelectorAll('[data-song]').forEach(b => { b.onclick = () => U.go('song', b.dataset.song); });
      $('fin').onclick = () => U.go(opt.finGo || 'course');
      if ($('rep')) $('rep').onclick = () => U.go('lesson', L.id);
      if (opt.onEnd) opt.onEnd(sum);
    };
    draw();
    return () => { if (stop) stop(); };
  }

  U.screens.lesson = (el, id) => {
    const L = C.byId(id) || C.L[0];
    return runner(el, [{ title: L.title, steps: L.steps, lesson: L }]);
  };

  // ---------- Заняття: розминка + повторення + новий урок ----------
  U.screens.session = el => {
    const parts = [];
    const warm = [C.byId('hand').steps[2], C.byId('left').steps[1]];
    parts.push({ title: 'Розминка', kicker: 'Розминка', steps: warm });
    const due = dueList()[0];
    if (due) parts.push({ title: 'Повторення: ' + due.title, kicker: 'Повторення', steps: due.steps.filter(s => !s.read), lesson: due });
    const nx = nextLesson();
    if (nx && nx !== due) parts.push({ title: nx.title, kicker: 'Новий урок ' + nx.n, steps: nx.steps, lesson: nx });
    if (!nx && !due) parts.push({ title: 'Гама з метрономом', kicker: 'Вправа', steps: C.byId('steady').steps });
    return runner(el, parts, { back: 'today', backText: 'На головну', endTitle: 'Заняття закінчено. Молодець!', finText: 'На головну', finGo: 'today' });
  };

  // ---------- Перевірка рівня ----------
  U.screens.place = el => {
    let i = 0, stop = null;
    const draw = () => {
      if (stop) { stop(); stop = null; }
      if (i >= C.PLACE.length) return result(null);
      const t = C.PLACE[i];
      el.innerHTML = `
        <div class="lhead"><button class="ghost" id="back">← На головну</button><span class="mut small">Завдання ${i + 1} з ${C.PLACE.length}</span></div>
        <p class="eyebrow">Перевірка рівня</p><h2>Що ти вже вмієш</h2>
        <p class="mut">Не вмієш - нічого страшного, натисни «Не вмію». Тоді ми почнемо саме звідти.</p>
        ${M.test ? '<p class="testnote">Тестовий режим: результат не збережеться.</p>' : ''}
        <div class="card stepcard" id="box"></div>
        <div class="row"><button id="cant">Не вмію</button></div>`;
      $('back').onclick = () => U.go('today');
      $('cant').onclick = () => result(t.from);
      stop = window.Steps.run($('box'), Object.assign({ hideNext: true }, t), { done: r => { if (r === 'ok' || r === 'test') { i++; draw(); } else result(t.from); } });
    };
    const result = from => {
      if (stop) { stop(); stop = null; }
      const k = from ? C.L.findIndex(l => l.id === from) : C.L.findIndex(l => l.id === 'bass');
      const start = C.L[k];
      if (St.real()) { C.L.slice(0, k).forEach(l => { if (!st.done[l.id]) st.done[l.id] = 'place'; }); st.placed = start.id; St.save(); }
      el.innerHTML = `<p class="eyebrow">Перевірка рівня</p><h2>Почнемо з уроку ${start.n}: «${esc(start.title)}»</h2>
        <div class="card"><p>Попередні уроки позначено сірою галочкою: їх можна пройти будь-коли в «Курсі», якщо захочеш повторити.</p>
        ${M.test ? '<p class="testnote">Це був тестовий режим, тому нічого не збережено.</p>' : ''}</div>
        <div class="row"><button class="main big" id="go">Почати урок ${start.n}</button><button id="home" class="ghost">На головну</button></div>`;
      $('go').onclick = () => U.go('lesson', start.id); $('home').onclick = () => U.go('today');
    };
    draw();
    return () => { if (stop) stop(); };
  };
  window.Screens = { runner, done };
})();
