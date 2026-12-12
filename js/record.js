// «Підібрати з відео»: вона дивиться відеоурок (наприклад, на YouTube), грає на синтезаторі, а програма
// записує, які клавіші й коли вона натискала, і зберігає це як нову пісню в «Мої пісні».
// Програма лише слухає синтезатор (як завжди) і нічого не завантажує з відео: відео відкривається в браузері.
(function () {
  const U = window.UI, $ = U.$, esc = U.esc, M = window.Midi, St = window.Store, st = St.st, N = window.Notes;
  const okLink = u => { try { const x = new URL(u.trim()); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };
  // Відкрити посилання в браузері (у вікні програми зовнішні https-посилання відкриваються саме так).
  const openLink = u => { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); };
  window.openLink = openLink;

  U.screens.record = el => {
    let rec = [], on = false, t0 = 0, open = {}, timer = 0;
    const draft = st.ui.recDraft || {};
    el.innerHTML = `<p class="eyebrow">Мої пісні</p><h2>🎙 Підібрати з відео й записати</h2>
      <p class="mut">Знайди відеоурок пісні (наприклад, на YouTube, де ноти падають на клавіші), грай за ним на синтезаторі, а програма запам'ятає, що ти зіграла. Потім пісня з'явиться в «Мої пісні», і її можна вчити, як будь-яку іншу.</p>
      <div class="card"><h3>1. Відео (не обов'язково)</h3>
        <div class="row"><input id="rcUrl" placeholder="встав посилання на відео (https://…)" maxlength="300" style="flex:1;min-width:14em" value="${esc(draft.url || '')}"><button id="rcOpen">▶ Відкрити відео</button></div>
        <p class="mut small">Відео відкриється в браузері. Порада: у YouTube ⚙ → «Швидкість» → 0.5, щоб устигати. Повернутися в програму - <b>Alt + Tab</b>. Програма відео не скачує й не чує: вона слухає лише твій синтезатор.</p></div>
      <div class="card"><h3>2. Запис</h3>
        <div id="rcWarn"></div>
        <div class="row"><button class="main big" id="rcGo">● Почати запис</button><button class="ghost" id="rcAgain" hidden>↺ Почати заново</button><span id="rcInfo" class="mut small"></span></div>
        <p class="mut small">Запис почнеться з першої клавіші, яку ти натиснеш. Можна грати обома руками. Довгі паузи (коли ставиш відео на паузу) програма сама скоротить.</p>
        <div id="rcKb"></div></div>
      <div class="card" id="rcSave" hidden><h3>3. Зберегти</h3>
        <div class="row"><input id="rcName" placeholder="назва пісні" maxlength="60" style="flex:1;min-width:12em" value="${esc(draft.name || '')}"><button id="rcPlay">▶ Послухати запис</button><label class="small">Темп: <select id="rcSp"></select></label><button class="main" id="rcKeep">💾 Зберегти в «Мої пісні»</button></div>
        <p class="mut small">Пісня збережеться лише на цьому комп'ютері. Посилання на відео збережеться разом із нею, щоб потім відкрити його однією кнопкою.</p></div>`;
    const kb = U.keyboard($('rcKb'), { lo: 36, hi: 96, labels: true });
    $('rcSp').innerHTML = window.SongPlay.tempoOpts(1);
    const warn = () => { $('rcWarn').innerHTML = M.status !== 'ok' && !M.test ? `<div class="card warn-card"><b>Я поки не чую синтезатор.</b> Під'єднай його USB-кабелем і натисни «Увімкнути слух» угорі. Без цього запис не почується.</div>` : ''; };
    warn();
    const keepDraft = () => { st.ui.recDraft = { url: $('rcUrl').value.trim(), name: $('rcName').value.trim() }; St.save(); };
    $('rcUrl').oninput = keepDraft; $('rcName').oninput = keepDraft;
    $('rcOpen').onclick = () => { const u = okLink($('rcUrl').value); if (!u) { U.toast('Встав посилання, яке починається з https://'); return $('rcUrl').focus(); } openLink(u); };
    const info = () => {
      const n = rec.length, sec = n ? Math.round((rec[n - 1].t + rec[n - 1].d)) : 0;
      $('rcInfo').textContent = on ? (n ? `Записую… нот: ${n}, ${sec} с` : 'Готово: грай, запис почнеться з першої ноти') : n ? `Записано нот: ${n}` : '';
    };
    const stop = () => {
      on = false; clearInterval(timer);
      const now = performance.now(); Object.keys(open).forEach(n => { const x = open[n]; x.d = Math.max(0.1, (now - t0) / 1000 - x.t); }); open = {};
      kb.clear('down'); $('rcGo').textContent = '● Почати запис'; $('rcGo').classList.add('main');
      $('rcAgain').hidden = !rec.length; $('rcSave').hidden = !rec.length; info();
      if (rec.length && !$('rcName').value.trim()) $('rcName').value = 'Моя пісня ' + (st.songs.filter(s => s.mine).length + 1);
    };
    const off = M.listen(e => {
      if (e.type === 'on' || e.type === 'off') { kb.clear('down'); M.held().forEach(n => kb.mark(n, 'down')); }
      if (!on) return;
      if (e.type === 'on') {
        if (!rec.length) t0 = e.t;
        const x = { n: e.n, t: (e.t - t0) / 1000, d: 0.25, vel: e.vel || 80 };
        rec.push(x); open[e.n] = x;
      } else if (e.type === 'off' && open[e.n]) { const x = open[e.n]; x.d = Math.max(0.05, (e.t - t0) / 1000 - x.t); delete open[e.n]; }
      if (rec.length > 6000) { stop(); U.toast('Запис дуже довгий, тому його зупинено. Збережи цю частину.', 7000); }
    });
    $('rcGo').onclick = () => {
      if (on) return stop();
      if (rec.length) { U.toast('Запис уже є. Збережи його або натисни «Почати заново».'); return; }
      on = true; open = {}; $('rcGo').textContent = '■ Зупинити запис'; $('rcGo').classList.remove('main'); info(); timer = setInterval(() => { warn(); info(); }, 500);
    };
    $('rcAgain').onclick = () => { window.Sound.stop(); rec = []; open = {}; $('rcSave').hidden = true; $('rcAgain').hidden = true; info(); };
    // Скорочуємо довгі паузи (відео на паузі) до 1,5 с, рахуємо від першої ноти.
    const tidy = () => {
      const out = rec.map(x => Object.assign({}, x)).sort((a, b) => a.t - b.t); let shift = 0, end = 0;
      out.forEach(x => { const gap = x.t - shift - end; if (gap > 3) shift += gap - 1.5; x.t -= shift; end = Math.max(end, x.t + x.d); });
      return out;
    };
    $('rcPlay').onclick = () => {
      const ev = tidy().map(x => ({ t: x.t, n: [x.n], d: x.d, v: 0.4, voice: 'piano' }));
      window.Sound.playEvents(ev, Math.max(...ev.map(e => e.t + e.d)), 60 * +$('rcSp').value, null, 0.16);
    };
    $('rcKeep').onclick = () => {
      const notes = tidy(); if (!notes.length) return;
      const fit = n => { while (n < N.LO) n += 12; while (n > N.HI) n -= 12; return n; };
      notes.forEach(x => { x.n = fit(x.n); });
      const r = window.Smf.steps(notes, 'all');
      const full = []; let gi = -1, gt = -1e9;
      for (const x of notes) { if (x.t - gt >= 0.08) { gi++; gt = x.t; } full.push(x.n, Math.round(x.t * 1000) / 1000, Math.round(Math.max(0.1, x.d) * 1000) / 1000, gi); }
      const name = $('rcName').value.trim().slice(0, 60) || 'Моя пісня', id = 'u' + Date.now();
      // Темп 60: одна «доля» - одна секунда, тож пісня звучить у тому темпі, як вона зіграла.
      st.songs.push({ id, name, steps: r.steps.slice(0, 2000), beats: r.beats.slice(0, 2000), bpm: 60, full, mine: true, yt: okLink($('rcUrl').value) || undefined });
      delete st.ui.recDraft; St.save();
      U.toast('Збережено: ' + name + '. Тепер її можна вчити в «Мої пісні».', 7000); U.go('song', id);
    };
    return () => { off(); clearInterval(timer); window.Sound.stop(); };
  };
})();
