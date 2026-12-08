// «Метроном і що я граю», «Мій синтезатор» (підключення, тестовий режим, прогрес).
(function () {
  const U = window.UI, C = window.Course, St = window.Store, st = St.st, M = window.Midi, N = window.Notes, S = window.Sound, $ = U.$, esc = U.esc;

  U.screens.tools = el => {
    el.innerHTML = `<p class="eyebrow">Інструменти</p><h2>Метроном і що я граю</h2>
      <div class="card"><h3>Що я чую зараз</h3>
        <div class="live"><div><span class="mut small">Ноти</span><b id="lvN">—</b></div><div><span class="mut small">Акорд</span><b id="lvC">—</b></div><div><span class="mut small">Сила натиску</span><b id="lvV">—</b><div class="vbar"><i id="lvB"></i></div></div></div>
        <div id="kb"></div></div>
      <div class="card"><h3>Метроном</h3>
        <div class="row"><input type="range" id="bpm" min="40" max="160" value="70"><b id="bpmT">70</b> ударів за хвилину
        <select id="per"><option value="4">на 4</option><option value="3">на 3</option><option value="2">на 2</option></select>
        <button class="main" id="mt">Старт</button></div>
        <div class="beats" id="bt"></div>
        <p class="mut small">Метроном грає через колонки комп'ютера чи динамік телефона. У Bluetooth-навушниках клацання може трохи запізнюватися: це від навушників. На оцінку ритму в уроках це не впливає, бо я міряю, чи рівно граєш ти. Можна також увімкнути метроном самого синтезатора (програма ним не керує).</p></div>`;
    const kb = U.keyboard($('kb'), { lo: 36, hi: 96, labels: st.labels });
    const upd = e => {
      const h = M.held();
      $('lvN').textContent = h.length ? h.map(N.name).join(' ') : '—';
      $('lvC').textContent = N.chordName(h) || '—';
      if (e && e.type === 'on') { $('lvV').textContent = e.vel + ' · ' + N.loud(e.vel); $('lvB').style.width = (e.vel / 127 * 100) + '%'; }
    };
    const off = M.listen(upd);
    let stopM = null;
    $('bpm').oninput = () => { $('bpmT').textContent = $('bpm').value; if (stopM) { stopM(); go(); } };
    const go = () => { const per = +$('per').value; $('bt').innerHTML = '<i></i>'.repeat(per); stopM = S.metro(+$('bpm').value, per, i => { $('bt').querySelectorAll('i').forEach((x, k) => x.classList.toggle('on', k === i % per)); }); };
    $('mt').onclick = () => { if (stopM) { stopM(); stopM = null; $('mt').textContent = 'Старт'; } else { go(); $('mt').textContent = 'Стоп'; } };
    $('per').onchange = () => { if (stopM) { stopM(); go(); } };
    return () => { off(); kb.destroy(); if (stopM) stopM(); };
  };

  // Копія прогресу: у файл або (на телефоні) через меню «Поділитися». Відмічаємо дату, щоб нагадувати раз на тиждень.
  const fname = () => 'synth-progress-' + St.day() + '.json';
  const marked = () => { if (St.real()) { st.lastBak = St.day(); St.save(); } };
  window.Backup = {
    save() { U.download(St.backup(), fname()); marked(); },
    async share() {
      const file = new File([St.backup()], fname(), { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Прогрес «Синтезатор з нуля»' }); marked(); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      this.save();
    },
    due() { if (window.chrome && window.chrome.webview) return false; if (!Object.keys(st.done).length) return false; if (!st.lastBak) return true; return (new Date(St.day()) - new Date(st.lastBak)) / 864e5 >= 7; }
  };

  U.screens.synth = el => {
    const stTxt = { off: 'Слух ще не ввімкнено.', asking: 'Питаю дозвіл…', ok: 'Чую: ' + esc(M.names().join(', ')), none: 'Слух увімкнено, але синтезатора не бачу.', denied: 'Доступ до MIDI заборонено.', nosupport: 'Цей браузер не вміє слухати MIDI.' }[M.status];
    el.innerHTML = `<p class="eyebrow">Мій синтезатор</p><h2>Casio CT-S300</h2>
      <div class="card"><h3>Підключення</h3>
        <ol class="howto">
          <li><div><b>USB-кабель</b> від роз'єму USB ззаду синтезатора до комп'ютера. Роз'єм на синтезаторі - маленький <b>micro-USB</b> (як у старих телефонах на Android). Потрібен кабель <b>USB — micro-USB</b>, який передає дані (деякі кабелі вміють лише заряджати).</div></li>
          <li><div><b>Увімкни синтезатор</b> (кнопка живлення).</div></li>
          <li><div>Угорі програми натисни <b>«Увімкнути слух»</b> і натисни будь-яку клавішу.</div></li>
        </ol>
        <p><b>Зараз:</b> <span id="stt">${stTxt}</span></p>
        <p class="mut small">Якщо синтезатора не видно: перевір, що він увімкнений, витягни й встав кабель, натисни «Увімкнути слух» ще раз. Деякі кабелі вміють лише заряджати - тоді потрібен інший кабель.</p>
        <p class="src small mut">Джерела: ${U.srcLinks(C.SRC, ['casio', 'casioMan'])}</p></div>
      <div class="card"><h3>Як налаштувати синтезатор</h3><p>Тембр (звук), темп, SUSTAIN, MY SETUP і що перевірити, якщо програма плутає ноти: які кнопки натискати на CT-S300.</p><div class="row"><button class="main" id="toSetup">Відкрити підказку</button></div></div>
      <div class="card"><h3>Підключення до телефона (Android)</h3>
        <ol class="howto">
          <li><div>Потрібен кабель <b>USB-C — micro-USB</b> (з одного боку штекер для телефона, з іншого - маленький micro-USB для синтезатора), або перехідник <b>USB-OTG</b> плюс звичайний кабель USB — micro-USB.</div></li>
          <li><div>Синтезатор має бути <b>увімкнений від свого живлення</b> (адаптер або батарейки): телефон його не живить.</div></li>
          <li><div>Відкрий програму в <b>Chrome</b>, натисни «Увімкнути слух» і дозволь MIDI, коли Chrome спитає.</div></li>
          <li><div>Щоб програма була зі значком на головному екрані: у Chrome «⋮» → <b>«Додати на головний екран»</b>.</div></li>
        </ol>
        <p class="mut small">На iPhone браузери не вміють слухати MIDI, тому там через кабель не працює. Поки програма відкрита, екран телефона не гасне.</p></div>
      <div class="card"><h3>Що програма робить і чого не робить</h3>
        <ul><li>Лише <b>слухає</b>, які клавіші натиснуто, коли і як сильно.</li>
        <li>Нічого <b>не надсилає</b> в синтезатор: не змінює звук, ритм чи налаштування.</li>
        <li>Не змінює налаштувань Windows і нічого не надсилає в інтернет (лише перевіряє оновлення програми на GitHub).</li>
        <li>Не бачить твоїх рук і посадки. Це ти перевіряєш сама в пунктах «Перевір себе».</li></ul></div>
      <div class="card"><h3>Тестовий режим</h3>
        <p>Для перевірки програми без синтезатора: грати можна мишкою по клавішах на екрані або клавіатурою комп'ютера (A S D F G H J K - До Ре Мі Фа Соль Ля Сі До першої октави, Z X C… - мала октава, Shift - чорна клавіша вище). <b>У тестовому режимі нічого не зараховується</b> й не записується в прогрес.</p>
        <label class="chk"><input type="checkbox" id="tst" ${M.test ? 'checked' : ''}> Увімкнути тестовий режим</label></div>
      <div class="card"><h3>Прогрес</h3>
        <p class="mut">Прогрес зберігається лише на цьому пристрої${window.chrome && window.chrome.webview ? ' (Synth.exe ще й щодня робить копію сам)' : ''}. Телефон і комп'ютер мають окремий прогрес: перенести можна файлом.</p>
        ${st.lastBak ? `<p class="small mut">Остання копія: ${esc(st.lastBak)}</p>` : ''}
        <div class="row"><label>Як тебе звати? <input id="nm" value="${esc(st.myName)}" maxlength="30" placeholder="ім'я"></label></div>
        <div class="row"><button id="bk">Зберегти копію у файл</button>${navigator.canShare ? '<button id="sh">Надіслати прогрес (Telegram, Viber, пошта…)</button>' : ''}<label class="filebtn">Відновити з файлу<input type="file" id="rs" accept=".json" hidden></label></div></div>`;
    const ref = () => { const s = $('stt'); if (s) s.textContent = { off: 'Слух ще не ввімкнено.', asking: 'Питаю дозвіл…', ok: 'Чую: ' + M.names().join(', '), none: 'Слух увімкнено, але синтезатора не бачу.', denied: 'Доступ до MIDI заборонено.', nosupport: 'Цей браузер не вміє слухати MIDI.' }[M.status]; };
    const prev = M.ui.state2; M.ui.state2 = ref;
    $('toSetup').onclick = () => U.go('setup');
    $('tst').onchange = () => M.setTest($('tst').checked);
    $('nm').onchange = () => { st.myName = $('nm').value.trim(); St.save(); };
    $('bk').onclick = () => Backup.save();
    if ($('sh')) $('sh').onclick = () => Backup.share();
    $('rs').onchange = async () => { const fl = $('rs').files[0]; if (!fl) return; try { St.restore(await fl.text()); U.toast('Прогрес відновлено.'); U.go('today'); } catch (e) { U.toast(e.message, 7000); } };
    return () => { M.ui.state2 = prev; };
  };
})();
