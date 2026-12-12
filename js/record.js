// «Підібрати з відео»: вона дивиться відеоурок (наприклад, на YouTube), грає на синтезаторі, а програма
// записує, які клавіші й коли вона натискала, і зберігає це як нову пісню в «Мої пісні».
// Програма лише слухає синтезатор (як завжди). Відео YouTube показується прямо в програмі (програвач самого YouTube,
// youtube-nocookie.com); інші посилання відкриваються в браузері. Нічого з відео не скачується.
(function () {
  const U = window.UI, $ = U.$, esc = U.esc, M = window.Midi, St = window.Store, st = St.st, N = window.Notes;
  const okLink = u => { try { const x = new URL(u.trim()); return x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; } };
  // Відкрити посилання в браузері (у вікні програми зовнішні https-посилання відкриваються саме так).
  const openLink = u => { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); };
  window.openLink = openLink;

  // Номер ролика з посилання YouTube (watch?v=, youtu.be/, shorts/, live/, embed/); '' - це не YouTube.
  const videoId = u => {
    try {
      const x = new URL(String(u).trim()), h = x.hostname.replace(/^(www|m|music)\./, ''), p = x.pathname.split('/');
      const id = h === 'youtu.be' ? p[1] : h === 'youtube.com' || h === 'youtube-nocookie.com' ? x.searchParams.get('v') || (/^(shorts|live|embed)$/.test(p[1]) ? p[2] : '') : '';
      return x.protocol === 'https:' && /^[\w-]{11}$/.test(id || '') ? id : '';
    } catch (e) { return ''; }
  };
  // Програвач YouTube усередині сторінки, зі швидкістю (щоб устигати повторювати).
  const show = (box, url) => {
    const id = videoId(url); if (!id) { box.innerHTML = ''; return false; }
    const src = `https://www.youtube-nocookie.com/embed/${id}?enablejsapi=1&rel=0&playsinline=1&origin=${encodeURIComponent(location.origin)}`;
    box.innerHTML = `<div class="vid"><iframe src="${esc(src)}" title="Відео YouTube" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>
      <div class="row"><label class="small">Швидкість відео: <select><option value="0.25">дуже повільно (0.25)</option><option value="0.5">повільно (0.5)</option><option value="0.75">трохи повільніше (0.75)</option><option value="1" selected>як є</option></select></label></div>`;
    const fr = box.querySelector('iframe'), sel = box.querySelector('select');
    sel.onchange = () => fr.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'setPlaybackRate', args: [+sel.value] }), 'https://www.youtube-nocookie.com');
    return true;
  };
  window.Video = { id: videoId, show };

  U.screens.record = el => {
    let rec = [], on = false, t0 = 0, open = {}, timer = 0;
    const draft = st.ui.recDraft || {};
    el.innerHTML = `<p class="eyebrow">Мої пісні</p><h2>🎙 Підібрати з відео й записати</h2>
      <p class="mut">Знайди відеоурок пісні (наприклад, на YouTube, де ноти падають на клавіші), грай за ним на синтезаторі, а програма запам'ятає, що ти зіграла. Потім пісня з'явиться в «Мої пісні», і її можна вчити, як будь-яку іншу.</p>
      <div class="card"><h3>1. Відео (не обов'язково)</h3>
        <div class="row"><input id="rcUrl" placeholder="встав посилання на відео (https://…)" maxlength="300" style="flex:1;min-width:14em" value="${esc(draft.url || '')}"><button id="rcOpen">▶ Показати відео</button></div>
        <div id="rcVid"></div>
        <p class="mut small">Відео YouTube грає прямо тут: перемикатися в браузер не треба. Постав паузу чи повільнішу швидкість, щоб устигати. Посилання іншого сайту відкриється в браузері.</p></div>
      <div id="rcVision"></div>
      <div class="card"><h3>2. Запис із синтезатора</h3>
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
    $('rcOpen').onclick = () => { const u = okLink($('rcUrl').value); if (!u) { U.toast('Встав посилання, яке починається з https://'); return $('rcUrl').focus(); } if (!show($('rcVid'), u)) openLink(u); };
    show($('rcVid'), $('rcUrl').value);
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
    const offVision = window.Vision.mount($('rcVision'), {
      video: () => $('rcVid').querySelector('iframe'),
      done: notes => { if (on) stop(); rec = notes; $('rcSave').hidden = false; $('rcAgain').hidden = false; if (!$('rcName').value.trim()) $('rcName').value = 'Пісня з відео ' + (st.songs.filter(s => s.mine).length + 1); info(); $('rcSave').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
    });
    return () => { offVision(); off(); clearInterval(timer); window.Sound.stop(); };
  };
})();
