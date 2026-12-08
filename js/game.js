// Гра «Ноти летять»: ноти падають згори на свої клавіші й чекають на лінії, поки не зіграєш правильну.
// Рахується лише синтезатор (у тестовому режимі можна грати, але рекорд не записується).
(function () {
  const U = window.UI, C = window.Course, St = window.Store, st = St.st, M = window.Midi, N = window.Notes, $ = U.$, esc = U.esc;
  // Рівні: ноти з уроків (лише кроки play без «будь-яка клавіша») і її пісні.
  function levels() {
    const out = [];
    for (const l of C.L) {
      const notes = [], beats = [];
      for (const s of l.steps) if (s.play && !s.any && !s.anyOctave && !s.loose) { s.play.forEach((x, i) => { notes.push(x); beats.push((s.beats && s.beats[i]) || 1); }); }
      if (notes.length) out.push({ id: 'l-' + l.id, title: l.n + '. ' + l.title, notes, beats, open: window.Screens.done(l.id) || l.n <= 3 });
    }
    for (const sg of (window.SongList ? window.SongList() : st.songs)) out.push({ id: 's-' + sg.id, title: '🎵 ' + sg.name, notes: sg.steps, beats: sg.beats, open: true });
    return out;
  }
  U.screens.game = (el, pick) => {
    const lv = levels();
    let cur = lv.find(x => x.id === pick) || lv.find(x => x.open);
    el.innerHTML = `<p class="eyebrow">Гра</p><h2>Ноти летять</h2>
      <p class="mut">Нота падає на свою клавішу й чекає на лінії, поки ти її не зіграєш. Рахую правильні з першого разу.</p>
      <div class="row"><select id="lv">${lv.map(x => `<option value="${x.id}" ${x === cur ? 'selected' : ''} ${x.open ? '' : 'disabled'}>${esc(x.title)}${x.open ? '' : ' 🔒'}</option>`).join('')}</select>
        <label class="row small"><input type="checkbox" id="names" ${st.labels ? 'checked' : ''}> Підписи на нотах</label>
        <button class="main" id="go">Грати</button></div>
      <p class="rot small mut">↻ Поверни телефон горизонтально: клавіші будуть більші.</p><div class="game"><canvas id="cv"></canvas><div id="kb"></div></div>
      <p id="score" class="msg" aria-live="polite"></p>`;
    $('lv').onchange = () => { cur = lv.find(x => x.id === $('lv').value); };
    $('names').onchange = () => { st.labels = $('names').checked; St.save(); };
    let kb = null, raf = 0, off = null;
    const stop = () => { cancelAnimationFrame(raf); if (off) off(); off = null; if (kb) kb.destroy(); };
    function start() {
      stop();
      const flat = cur.notes.flat(); let lo = Math.max(36, Math.min(...flat) - 3), hi = Math.min(96, Math.max(...flat) + 3); if (hi - lo < 15) hi = lo + 15;
      kb = U.keyboard($('kb'), { lo, hi, labels: st.labels });
      const cv = $('cv'), g = cv.getContext('2d');
      const fit = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; };
      fit();
      const keyX = n => { const k = $('kb').querySelector(`[data-n="${n}"]`); if (!k) return null; const r = k.getBoundingClientRect(), c = cv.getBoundingClientRect(); return [(r.left - c.left) * devicePixelRatio, r.width * devicePixelRatio, N.black(n)]; };
      // кожна нота має «час» у долях; падає з постійною швидкістю, але зупиняється на лінії, поки не зіграно
      let at = 0; const items = cur.notes.map((x, i) => { const it = { notes: Array.isArray(x) ? x : [x], t: at, ok: false, first: true }; at += cur.beats[i] || 1; return it; });
      let idx = 0, shift = 0, hits = 0, miss = 0, last = performance.now(), test = false;
      const speed = 1.4; // доль за секунду
      const f = N.follower(cur.notes);
      off = M.listen(e => {
        if (e.type === 'off') { f.release(e.n); return; }
        if (e.type !== 'on' || idx >= items.length) return;
        if (e.src === 'test') test = true; else St.played();
        const r = f.press(e.n, e.t, e.vel);
        if (r.type === 'wrong') { items[idx].first = false; miss++; kb.flash(e.n, 'bad'); return; }
        if (r.type === 'part') return;
        items[idx].ok = true; if (items[idx].first) hits++; kb.flash(e.n, 'good'); idx++;
        if (idx >= items.length) end();
      });
      function end() {
        const pct = Math.round(hits / items.length * 100);
        let rec = '';
        if (!test && St.real()) { if (!st.best[cur.id] || pct > st.best[cur.id]) { st.best[cur.id] = pct; rec = ' Новий рекорд!'; } St.save(); }
        $('score').innerHTML = `<b>Готово!</b> З першого разу: ${hits} з ${items.length} (${pct}%).${rec}${test ? ' <span class="mut">Тестовий режим - рекорд не записано.</span>' : ''}`;
      }
      const draw = now => {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const H = cv.height, line = H - 6 * devicePixelRatio, pxPerBeat = H / 4;
        // рух: усе зсувається, але поточна нота не опускається нижче лінії
        if (idx < items.length) { const want = items[idx].t; shift = Math.min(shift + dt * speed, want); }
        g.clearRect(0, 0, cv.width, H);
        g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--amb'); g.fillRect(0, line, cv.width, 3 * devicePixelRatio);
        for (let i = idx; i < items.length; i++) {
          const it = items[i], y = line - (it.t - shift) * pxPerBeat; if (y < -40) break;
          for (const n of it.notes) {
            const kx = keyX(n); if (!kx) continue;
            const h = 22 * devicePixelRatio;
            g.fillStyle = i === idx ? (it.first ? '#5fd69d' : '#ff8f84') : kx[2] ? '#b9a8ff' : '#72c8ff';
            g.beginPath(); g.roundRect(kx[0] + 2, y - h, kx[1] - 4, h, 6 * devicePixelRatio); g.fill();
            if (st.labels) { g.fillStyle = '#111'; g.font = `${11 * devicePixelRatio}px Segoe UI`; g.textAlign = 'center'; g.fillText(N.name(n), kx[0] + kx[1] / 2, y - 6 * devicePixelRatio); }
          }
        }
        $('score').textContent = idx < items.length ? `З першого разу: ${hits} · помилок: ${miss} · залишилось: ${items.length - idx}` : $('score').textContent;
        if (idx < items.length) raf = requestAnimationFrame(draw);
      };
      $('score').textContent = '';
      raf = requestAnimationFrame(draw);
      addEventListener('resize', fit);
    }
    $('go').onclick = start;
    return stop;
  };
})();
