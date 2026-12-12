// Гра «Ноти летять». Два режими:
//  • «Чекати на мене» - нота падає на свою клавішу й чекає на лінії, поки не зіграєш правильну (вчимо ноти);
//  • «У ритмі» - як у грі-піаніно на телефоні: ноти падають у темпі пісні й не чекають. Треба натиснути,
//    коли плитка торкається лінії. Довга нота = довга плитка. Рахую «Влучно» / «Добре» / «Мимо».
// Рахується лише синтезатор (у тестовому режимі можна грати, але рекорд не записується).
(function () {
  const U = window.UI, C = window.Course, St = window.Store, st = St.st, M = window.Midi, N = window.Notes, S = window.Sound, $ = U.$, esc = U.esc;
  // Межі влучання в мілісекундах (наші, підібрані для простоти, не з джерела).
  const PERFECT = 110, GOOD = 220;
  // Рівні: ноти з уроків (лише кроки play без «будь-яка клавіша») і пісні.
  function levels() {
    const out = [];
    for (const l of C.L) {
      const notes = [], beats = []; let bpm = 0;
      for (const s of l.steps) if (s.play && !s.any && !s.anyOctave && !s.loose) { s.play.forEach((x, i) => { notes.push(x); beats.push((s.beats && s.beats[i]) || 1); }); if (s.bpm && !bpm) bpm = s.bpm; }
      if (notes.length) out.push({ id: 'l-' + l.id, title: l.n + '. ' + l.title, notes, beats, bpm: bpm || 72, bar: 4, pick: 0, open: window.Screens.done(l.id) || l.n <= 3 });
    }
    for (const sg of (window.SongList ? window.SongList() : st.songs)) out.push({ id: 's-' + sg.id, song: sg, title: '🎵 ' + sg.name, notes: sg.steps, beats: sg.beats, bpm: sg.bpm || 80, bar: sg.bar || 4, pick: sg.pick || 0, open: true });
    return out;
  }
  U.screens.game = (el, pick, mode) => {
    const lv = levels();
    let cur = lv.find(x => x.id === pick) || lv.find(x => x.open);
    let rhythm = mode ? mode === 'r' : (st.ui.gameMode || 'r') === 'r';
    el.innerHTML = `<p class="eyebrow">Гра</p><h2>Ноти летять</h2>
      <div class="row"><label class="chk"><input type="radio" name="gm" value="r" ${rhythm ? 'checked' : ''}> 🥁 У ритмі (як гра-піаніно)</label><label class="chk"><input type="radio" name="gm" value="w" ${rhythm ? '' : 'checked'}> 🐢 Чекати на мене</label></div>
      <p class="mut" id="gHelp"></p>
      <div class="row"><select id="lv">${lv.map(x => `<option value="${x.id}" ${x === cur ? 'selected' : ''} ${x.open ? '' : 'disabled'}>${esc(x.title)}${x.open ? '' : ' 🔒'}</option>`).join('')}</select>
        <span id="rOpts" class="row"><label class="small">Темп: <select id="sp"></select></label>
        <label class="chk small"><input type="checkbox" id="clk" ${st.ui.gameClick === false ? '' : 'checked'}> Метроном</label>
        </span>
        <label class="small" id="hdL">Руки: <select id="hd"></select></label>
        <label class="chk small"><input type="checkbox" id="names" ${st.labels ? 'checked' : ''}> Підписи на нотах</label>
        <button class="main" id="go">Грати</button><button class="ghost" id="halt" hidden>■ Стоп</button></div>
      <p class="rot small mut">↻ Поверни телефон горизонтально: клавіші будуть більші.</p><div class="game" id="gbox"><canvas id="cv"></canvas><div id="kb"></div></div>
      <p id="score" class="msg" aria-live="polite"></p>`;
    const help = () => {
      $('gHelp').innerHTML = rhythm
        ? 'Плитки падають у темпі пісні й <b>не чекають</b>. Натисни клавішу саме тоді, коли плитка торкнеться жовтої лінії. Довга плитка - тримай довше. Спершу програма відрахує такт клацаннями.'
        : 'Нота падає на свою клавішу й чекає на лінії, поки ти її не зіграєш. Рахую правильні з першого разу.';
      $('rOpts').hidden = !rhythm;
      const P = window.SongPlay, sg = cur && cur.song; $('hdL').hidden = !sg;
      if (sg) $('hd').innerHTML = P.handsFor(sg).map(h => `<option value="${h}" ${P.handOf(sg) === h ? 'selected' : ''}>${P.HANDS[h]}</option>`).join('');
      $('sp').innerHTML = P.tempoOpts(sg ? P.tempoOf(sg.id) : 0.8);
    };
    help();
    // Ноти й тривалості для вибраної руки (в уроках рука одна).
    const part = () => { if (!cur.song) return { steps: cur.notes, beats: cur.beats }; return window.SongPlay.view(cur.song, $('hd').value); };
    $('hd').onchange = () => { st.hands = st.hands || {}; st.hands[cur.song.id] = $('hd').value; St.save(); stop(); $('score').textContent = ''; };
    $('sp').onchange = () => { if (cur.song) { st.ui.tempo = st.ui.tempo || {}; st.ui.tempo[cur.song.id] = +$('sp').value; St.save(); } };
    el.querySelectorAll('input[name=gm]').forEach(x => { x.onchange = () => { rhythm = x.value === 'r'; st.ui.gameMode = x.value; St.save(); stop(); $('score').textContent = ''; help(); }; });
    $('lv').onchange = () => { cur = lv.find(x => x.id === $('lv').value); help(); };
    $('names').onchange = () => { st.labels = $('names').checked; St.save(); };
    $('clk').onchange = () => { st.ui.gameClick = $('clk').checked; St.save(); };
    let kb = null, raf = 0, off = null, alive = false, timers = [];
    const stop = () => { alive = false; cancelAnimationFrame(raf); timers.forEach(clearTimeout); timers = []; if (off) off(); off = null; if (kb) kb.destroy(); $('halt').hidden = true; $('go').hidden = false; };
    const css = v => getComputedStyle(document.documentElement).getPropertyValue(v);

    function setup(notes) {
      const flat = notes.flat(); let lo = Math.max(36, Math.min(...flat) - 3), hi = Math.min(96, Math.max(...flat) + 3); if (hi - lo < 15) hi = lo + 15;
      kb = U.keyboard($('kb'), { lo, hi, labels: st.labels, mapBefore: $('gbox') });
      const cv = $('cv'), g = cv.getContext('2d');
      const fit = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; };
      fit(); addEventListener('resize', fit);
      const keyX = n => { const k = $('kb').querySelector(`[data-n="${n}"]`); if (!k) return null; const r = k.getBoundingClientRect(), c = cv.getBoundingClientRect(); return [(r.left - c.left) * devicePixelRatio, r.width * devicePixelRatio, N.black(n)]; };
      return { cv, g, keyX };
    }

    // ---------- Режим «Чекати на мене» ----------
    function startWait() {
      stop(); alive = true;
      const P = part(), seq = N.seq(P.steps);
      const { cv, g, keyX } = setup(seq);
      // кожна нота має «час» у долях; падає з постійною швидкістю, але зупиняється на лінії, поки не зіграно
      let at = 0; const items = seq.map((x, i) => { const it = { notes: Array.isArray(x) ? x : [x], t: at, len: P.beats[i] || 1, ok: false, first: true }; at += P.beats[i] || 1; return it; });
      let idx = 0, shift = 0, hits = 0, miss = 0, last = performance.now(), test = false;
      const speed = 1.4; // доль за секунду
      const f = N.follower(seq);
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
        if (!alive) return;
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        const H = cv.height, line = H - 6 * devicePixelRatio, pxPerBeat = H / 4;
        if (idx < items.length) { const want = items[idx].t; shift = Math.min(shift + dt * speed, want); }
        g.clearRect(0, 0, cv.width, H);
        g.fillStyle = css('--amb'); g.fillRect(0, line, cv.width, 3 * devicePixelRatio);
        for (let i = idx; i < items.length; i++) {
          const it = items[i], y = line - (it.t - shift) * pxPerBeat; if (y < -40) break;
          for (const n of it.notes) {
            const kx = keyX(n); if (!kx) continue;
            const h = Math.max(22 * devicePixelRatio, it.len >= 1.5 ? it.len * pxPerBeat - 6 * devicePixelRatio : 0);   // довга нота - довга плитка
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
    }

    // ---------- Режим «У ритмі» ----------
    function startRhythm() {
      stop(); alive = true; $('go').hidden = true; $('halt').hidden = false;
      const P = part(), notes = N.seq(P.steps), hand = cur.song ? $('hd').value : 'right';
      const { cv, g, keyX } = setup(notes);
      const bpm = Math.max(30, Math.round(cur.bpm * +$('sp').value)), sec = 60 / bpm, bar = cur.bar || 4, pk = cur.pick || 0;
      // Цілі: кожна нота акорду - окрема плитка. t і len - у долях.
      let at = 0; const T = [];
      notes.forEach((x, i) => { const len = P.beats[i] || 1; (Array.isArray(x) ? x : [x]).forEach(n => T.push({ n, t: at, len, st: 0 })); at += len; });
      const total = at;
      // Годинник: момент долі 0 у часі performance.now(). Звук із колонок приходить трохи пізніше - додаємо затримку виходу.
      const c = S.ctx(), count = bar, startCtx = c.currentTime + 0.25 + count * sec;
      const perf0 = performance.now() + (startCtx - c.currentTime) * 1000 + ((c.outputLatency || c.baseLatency || 0) * 1000);
      const beatNow = (t = performance.now()) => (t - perf0) / 1000 / sec;
      // клацання: відлік (такт) і, якщо ввімкнено, метроном до кінця пісні
      const click = $('clk').checked;
      let nb = -count;
      const sched = () => {
        if (!alive) return;
        while (nb < (click ? Math.ceil(total) : 0) && startCtx + nb * sec < c.currentTime + 0.2) {
          const when = startCtx + nb * sec - c.currentTime;
          if (when > -0.02) S.click(Math.max(0, when), ((nb - pk) % bar + bar) % bar === 0);
          nb++;
        }
        timers.push(setTimeout(sched, 50));
      };
      sched();
      let perfect = 0, good = 0, missed = 0, extra = 0, combo = 0, bestCombo = 0, test = false, early = 0, late = 0;
      let fb = { text: '', color: '', t: 0 };
      const say = (text, color) => { fb = { text, color, t: performance.now() }; };
      off = M.listen(e => {
        if (e.type !== 'on' || !alive) return;
        if (e.src === 'test') test = true; else St.played();
        const b = beatNow(e.t);
        let best = null, bd = Infinity;
        for (const x of T) { if (x.st || x.n !== e.n) continue; const d = (b - x.t) * sec * 1000; if (Math.abs(d) < Math.abs(bd)) { bd = d; best = x; } }
        if (!best || Math.abs(bd) > GOOD) { extra++; kb.flash(e.n, 'bad'); return; }
        if (Math.abs(bd) <= PERFECT) { best.st = 1; perfect++; say('Влучно!', '#5fd69d'); }
        else { best.st = 2; good++; if (bd < 0) early++; else late++; say(bd < 0 ? 'Добре · трохи рано' : 'Добре · трохи пізно', '#f0b54f'); }
        combo++; bestCombo = Math.max(bestCombo, combo);
        kb.flash(e.n, 'good');
      });
      function end() {
        alive = false; $('halt').hidden = true; $('go').hidden = false; $('go').textContent = 'Ще раз';
        const pct = Math.round((perfect + good * 0.6) / T.length * 100);
        const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0, key = cur.id + ':r' + (hand === 'both' ? '2' : hand === 'left' ? 'left' : '');
        let rec = '';
        if (!test && St.real()) { if (!st.best[key] || pct > st.best[key]) { st.best[key] = pct; rec = ' <b>Новий рекорд!</b>'; } St.save(); }
        const tip = early > late * 1.5 && early > 2 ? ' Частіше поспішаєш - чекай, поки плитка торкнеться лінії.' : late > early * 1.5 && late > 2 ? ' Частіше запізнюєшся - натискай трохи раніше.' : '';
        $('score').innerHTML = `<b>Готово! ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${pct}%</b> Влучно: ${perfect} · добре: ${good} · мимо: ${missed} · зайвих натискань: ${extra} · найдовша серія: ${bestCombo}.${rec}${tip}
          ${pct < 70 && +$('sp').value > 0.5 ? '<br>Спробуй темп «дуже повільно» - так легше зловити ритм.' : ''}${test ? ' <span class="mut">Тестовий режим - рекорд не записано.</span>' : ''}`;
      }
      $('halt').onclick = () => { stop(); $('score').innerHTML = 'Зупинено. Натисни «Грати», щоб почати знову.'; };
      const draw = () => {
        if (!alive) return;
        const now = beatNow(), D = devicePixelRatio, H = cv.height, line = H - 6 * D, pxPerBeat = (H * 0.42) * sec; // ~2.4 с від верху до лінії
        g.clearRect(0, 0, cv.width, H);
        // такти: тонкі лінії
        g.fillStyle = 'rgba(128,128,128,.18)';
        for (let k = Math.ceil(now) - 1; k < now + H / pxPerBeat + 1; k++) if (((k - pk) % bar + bar) % bar === 0) { const y = line - (k - now) * pxPerBeat; g.fillRect(0, y, cv.width, 1 * D); }
        // лінія удару
        g.fillStyle = css('--amb'); g.fillRect(0, line, cv.width, 4 * D);
        for (const x of T) {
          if (x.st === 0 && (now - x.t) * sec * 1000 > GOOD) { x.st = 3; missed++; combo = 0; say('Мимо', '#ff8f84'); }
          const yb = line - (x.t - now) * pxPerBeat, h = Math.max(18 * D, x.len * pxPerBeat - 4 * D);
          if (yb - h > H || yb < -10) continue;
          if (x.st === 1 || x.st === 2) { if (now - x.t > x.len) continue; }
          const kx = keyX(x.n); if (!kx) continue;
          g.globalAlpha = x.st === 3 ? 0.35 : 1;
          g.fillStyle = x.st === 1 ? '#5fd69d' : x.st === 2 ? '#f0b54f' : x.st === 3 ? '#ff8f84' : kx[2] ? '#9b87ff' : '#5bb8f5';
          const top = x.st === 1 || x.st === 2 ? Math.min(yb, line) - h : yb - h, hh = x.st === 1 || x.st === 2 ? Math.max(6 * D, Math.min(h, line - top)) : h;
          g.beginPath(); g.roundRect(kx[0] + 2, top, kx[1] - 4, hh, 6 * D); g.fill();
          g.globalAlpha = 1;
          if (st.labels && x.st === 0) { g.fillStyle = '#0d1b2a'; g.font = `600 ${11 * D}px Segoe UI`; g.textAlign = 'center'; g.fillText(N.name(x.n), kx[0] + kx[1] / 2, yb - 6 * D); }
        }
        // відлік і підказка
        g.textAlign = 'center';
        if (now < 0) { g.fillStyle = css('--amb'); g.font = `700 ${40 * D}px Segoe UI`; g.fillText(String(Math.ceil(-now)), cv.width / 2, H * 0.4); }
        const age = performance.now() - fb.t;
        if (fb.text && age < 700) { g.globalAlpha = 1 - age / 700; g.fillStyle = fb.color; g.font = `700 ${26 * D}px Segoe UI`; g.fillText(fb.text, cv.width / 2, H * 0.22); g.globalAlpha = 1; }
        if (combo >= 5) { g.fillStyle = css('--amb'); g.font = `600 ${14 * D}px Segoe UI`; g.textAlign = 'right'; g.fillText(`серія ×${combo}`, cv.width - 10 * D, 22 * D); }
        $('score').textContent = `Влучно: ${perfect} · добре: ${good} · мимо: ${missed} · ${Math.max(0, Math.min(100, Math.round(now / total * 100)))}%`;
        if (now > total + 1) return end();
        raf = requestAnimationFrame(draw);
      };
      $('score').textContent = '';
      raf = requestAnimationFrame(draw);
    }

    $('go').onclick = () => { $('go').textContent = 'Грати'; (rhythm ? startRhythm : startWait)(); };
    if (pick && mode) setTimeout(() => $('go').scrollIntoView({ block: 'center' }), 50);
    return stop;
  };
})();
