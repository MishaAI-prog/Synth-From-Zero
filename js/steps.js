// Як проходиться один крок уроку. Steps.run(box, step, {done, kbd}) малює крок і слухає синтезатор.
// Результат кроку: 'ok' (програма почула, що вийшло), 'test' (тестовий режим - не рахується),
// 'unsure' (програма не може перевірити - не рахується ні як так, ні як ні), 'skip' (пропущено), 'retry' (не вийшло).
(function () {
  const U = window.UI, M = window.Midi, N = window.Notes, S = window.Sound, St = window.Store, $ = U.$;
  const fmtStep = (x, flats) => { const nm = flats ? N.nameFlat : N.name; return Array.isArray(x) ? x.map(nm).join(' + ') : nm(x); };
  // Що показати словами для кроку i: підпис із пісні (step.say) або назви нот.
  const sayStep = (step, i) => (step.say && step.say[i]) || fmtStep(step.play[i], step.flats);
  // Які клавіші показати. На телефоні (вузький екран) - лише потрібні ноти й по кілька клавіш довкола, щоб клавіші були ширші.
  const narrow = () => innerWidth < 700;
  const range = notes => {
    const f = notes.flat(); let lo = Math.min(...f), hi = Math.max(...f);
    if (narrow()) { lo = Math.max(36, lo - 2); hi = Math.min(96, hi + 2); if (hi - lo < 12) { const pad = Math.ceil((12 - (hi - lo)) / 2); lo = Math.max(36, lo - pad); hi = Math.min(96, lo + 12 > hi ? lo + 12 : hi); } return [lo, hi]; }
    lo = Math.max(36, Math.min(lo - 5, 48)); hi = Math.min(96, Math.max(hi + 5, 72)); if (hi - lo < 24) hi = lo + 24; return [lo, hi];
  };

  function run(box, step, o = {}) {
    const offs = [];
    const done = r => { if (o.done) o.done(r); };
    if (step.read) {
      box.innerHTML = `<div class="task">${step.text}</div><div class="row"><button class="main big" id="nx">Далі</button></div><p class="mut small">Або натисни будь-яку клавішу синтезатора.</p>`;
      $('nx').onclick = () => done('read');
      offs.push(M.listen(e => { if (e.type === 'on') done('read'); }));
      return () => offs.forEach(f => f());
    }
    const target = step.play;
    const [lo, hi] = range(target);
    box.innerHTML = `
      <div class="task">${step.text}</div>
      ${step.staff ? `<div id="stf" class="stfbox"></div>` : ''}
      <div id="msg" class="msg" aria-live="polite">${step.rhythm ? 'Натисни «Почати з метрономом».' : 'Я слухаю.'}</div>
      <p class="rot small mut">↻ Поверни телефон горизонтально: клавіші будуть більші.</p>
      <div id="now" class="now"></div>
      <div id="hold" class="holdbar" hidden><i></i><span></span></div>
      <div id="kb"></div>
      <div class="row">
        ${step.rhythm ? '<button class="main" id="go">Почати з метрономом</button>' : ''}
        <button id="hear">▶ Послухати зразок</button>
        <button id="again" class="ghost">Почати крок заново</button>
        <span class="grow"></span>
        <button id="skip" class="ghost">Пропустити</button>
      </div>`;
    const kb = U.keyboard($('kb'), { lo, hi, labels: !step.staff && !step.hideNext && St.st.labels });
    offs.push(kb.destroy);
    const msg = (t, c) => { const m = $('msg'); m.innerHTML = t; m.className = 'msg ' + (c || ''); };
    let f, srcs, times, vels, finished, stopMetro = null, armed = !step.rhythm;
    // Довгі ноти (step.hold - тривалість кожного кроку в долях): клавішу треба тримати, доки не заповниться смужка.
    const LONG = 1.5, isLong = i => !step.rhythm && step.hold && step.hold[i] >= LONG;
    let holding = null;
    function holdEnd(text, c) {
      if (!holding) return; clearTimeout(holding.timer); holding = null;
      const h = $('hold'); if (!h) return;
      if (text) { h.className = 'holdbar ' + (c || ''); h.querySelector('span').textContent = text; const i = h.querySelector('i'); i.style.transition = 'none'; i.style.width = c === 'good' ? '100%' : '0'; }
      else h.hidden = true;
    }
    function holdStart(i) {
      holdEnd(); if ($('hold')) $('hold').hidden = true;
      if (!isLong(i)) return;
      const ms = step.hold[i] * 60000 / (step.bpm || 60), h = $('hold'), bar = h.querySelector('i');
      h.hidden = false; h.className = 'holdbar'; h.querySelector('span').textContent = 'Тримай…';
      bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth; bar.style.transition = `width ${Math.round(ms)}ms linear`; bar.style.width = '100%';
      holding = { notes: [].concat(target[i]), t0: performance.now(), ms, timer: setTimeout(() => holdEnd('✓ Дотримано. Можна відпускати.', 'good'), ms * 0.85) };
    }
    offs.push(() => holding && clearTimeout(holding.timer));
    const beatsAt = step.beats ? step.beats.reduce((a, b, i) => (a.push(i ? a[i - 1] + step.beats[i - 1] : 0), a), []) : null;
    function paint() {
      kb.clear('next'); kb.fingersClear(); kb.blabelsClear(); $('now').innerHTML = '';
      if (step.staff) $('stf').innerHTML = U.staff(target.map(x => Array.isArray(x) ? x[0] : x), step.staff, f.i);
      if (finished || step.hideNext || step.staff || step.any) return;
      const w = target[f.i]; if (w === undefined) return;
      const ws = Array.isArray(w) ? w : [w];
      ws.forEach(n => { kb.mark(n, 'next'); kb.blabel(n, (step.flats ? N.nameFlat : N.name)(n)); });
      $('now').innerHTML = `${isLong(f.i) ? 'Натисни й тримай' : 'Натисни'}: <b>${U.esc(sayStep(step, f.i))}</b>${target[f.i + 1] !== undefined ? `<span class="nx2">далі: ${U.esc(sayStep(step, f.i + 1))}</span>` : ''}`;
      const fg = step.fingers && step.fingers[f.i];
      if (fg != null) { const parts = String(fg).split('-'); ws.forEach((n, k) => kb.finger(n, parts.length === ws.length ? parts[k] : parts[0])); }
    }
    function reset() {
      f = N.follower(target, { anyOctave: step.anyOctave }); srcs = new Set(); times = []; vels = []; finished = false;
      if (stopMetro) { stopMetro(); stopMetro = null; }
      armed = !step.rhythm;
      holdEnd(); if ($('hold')) $('hold').hidden = true;
      paint();
      msg(step.rhythm ? 'Натисни «Почати з метрономом».' : step.staff ? 'Яка це нота? Зіграй її.' : 'Я слухаю.');
    }
    reset();
    function finish() {
      finished = true; paint(); if (stopMetro) { stopMetro(); stopMetro = null; }
      const test = srcs.has('test') || !St.real();
      let r = 'ok', why = '';
      const miss = f.st.miss;
      if (step.rhythm) {
        const tm = N.timing(times, beatsAt, step.bpm, 0.15);
        if (tm) {
          const late = tm.res.filter(x => x.mark === 'late').length, early = tm.res.filter(x => x.mark === 'early').length;
          why = `Рівно: ${Math.round(tm.okShare * 100)}% нот вчасно (у середньому ±${Math.round(tm.avg)} мс).` + (early > late && early ? ' Частіше поспішаєш.' : late > early && late ? ' Частіше запізнюєшся.' : '');
          if (tm.okShare < 0.6) r = 'retry';
        }
      }
      if (step.vel) {
        const v = vels.slice(-step.n);
        const allSame = v.length > 1 && v.every(x => x === v[0]);
        if (allSame && !test) { r = 'unsure'; why = `Усі ноти прийшли з однаковою силою (${v[0]}). Схоже, у синтезаторі вимкнена чутливість до натиску (Touch Response). Як її ввімкнути, дивись в інструкції Casio. Це не рахується як помилка.`; }
        else if (step.vel === 'soft') { const good = v.filter(x => x < 50).length; why = `Сила: ${v.join(', ')} (тихо - до 50).`; if (good < v.length - 1) r = 'retry'; }
        else if (step.vel === 'loud') { const good = v.filter(x => x >= 90).length; why = `Сила: ${v.join(', ')} (голосно - від 90).`; if (good < v.length - 1) r = 'retry'; }
        else { let up = 0; for (let i = 1; i < v.length; i++) if (v[i] > v[i - 1]) up++; why = `Сила: ${v.join(' → ')}.`; if (up < v.length - 2) r = 'retry'; }
      }
      if (r === 'ok' && miss > Math.max(2, target.length / 2)) { r = 'retry'; why = (why ? why + ' ' : '') + `Неправильних натискань: ${miss}. Спробуй ще раз повільніше.`; }
      if (test && r !== 'retry') r = 'test';
      const head = { ok: '✓ Вийшло!', test: '✓ Вийшло (тестовий режим - не зараховується)', unsure: '◐ Не можу перевірити', retry: 'Майже. Ще раз?' }[r];
      msg(`<b>${head}</b> ${why}${miss && r === 'ok' ? ` <span class="mut">Помилок по дорозі: ${miss}.</span>` : ''}`, r === 'retry' ? 'warn' : r === 'unsure' ? '' : 'good');
      if (o.done) {
        const row = document.createElement('div'); row.className = 'row';
        row.innerHTML = r === 'retry' ? '<button class="main" id="rt">Ще раз</button><button id="nx2" class="ghost">Далі все одно</button>' : '<button class="main" id="nx2">Далі</button>';
        $('msg').after(row);
        if ($('rt')) $('rt').onclick = () => { row.remove(); reset(); };
        let auto = r === 'ok' || r === 'test' ? setTimeout(() => done(r), 2500) : 0;
        $('nx2').onclick = () => { clearTimeout(auto); done(r === 'retry' ? 'retry' : r); };
        offs.push(() => clearTimeout(auto));
      }
    }
    offs.push(M.listen(e => {
      if (e.type === 'off') {
        f && f.release(e.n);
        if (holding && holding.notes.includes(e.n)) holdEnd('Відпущено зарано: довгу ноту треба тримати, доки смужка не заповниться.', 'warn');
        return;
      }
      if (e.type !== 'on' || finished) return;
      if (e.src === 'midi') St.played();
      if (!armed) { msg('Спершу натисни «Почати з метрономом», тоді я рахую.'); return; }
      srcs.add(e.src);
      if (step.any) { times.push(e.t); vels.push(e.vel); f.st.i = target.length; f.st.done = true; return finish(); }
      let r;
      if (step.loose) {
        // перевірка рівня: акорд у будь-якому розташуванні
        const want = target[f.i], name = N.chordName(want), held = M.held();
        if (N.chordName(held) === name) { f.st.hits.push({ i: f.i, t: e.t, vel: e.vel }); f.st.i++; if (f.st.i >= target.length) f.st.done = true; r = { type: f.st.done ? 'done' : 'ok' }; }
        else r = held.length >= 3 ? { type: 'wrong', got: e.n } : { type: 'part' };
      } else r = f.press(e.n, e.t, e.vel);
      if (r.type === 'wrong') {
        kb.flash(e.n, 'bad');
        const k = St.st.keys[e.n] = St.st.keys[e.n] || [0, 0]; if (St.real() && e.src === 'midi') k[1]++;
        msg(step.hideNext || step.staff ? `Це <b>${(step.flats ? N.nameFlat : N.name)(e.n)}</b>. Спробуй іншу.` : `Це <b>${(step.flats ? N.nameFlat : N.name)(e.n)}</b>, а треба <b>${r.want ? fmtStep(r.want, step.flats) : sayStep(step, f.i)}</b>.`, 'warn');
        return;
      }
      if (r.type === 'part') { msg('Тримай і додай решту нот акорду.'); return; }
      kb.flash(e.n, 'good');
      if (St.real() && e.src === 'midi') { const k = St.st.keys[e.n] = St.st.keys[e.n] || [0, 0]; k[0]++; }
      times.push(e.t); vels.push(e.vel);
      if (r.type === 'done') return finish();
      holdStart(f.i - 1);
      paint();
      msg(step.sayNames || step.staff ? `✓ ${N.name(e.n)}` : step.vel ? `✓ сила ${e.vel} (${N.loud(e.vel)})` : '✓', 'good');
    }));
    $('hear').onclick = () => S.play(target, step.beats, step.bpm || 80);
    $('again').onclick = reset;
    $('skip').onclick = () => done('skip');
    if (step.rhythm) $('go').onclick = () => {
      const per = step.per || 4; reset(); msg('Слухай: ' + (per === 3 ? '1, 2, 3…' : '1, 2, 3, 4…'));
      stopMetro = S.metro(step.bpm, per, i => { if (i === per - 1) { armed = true; msg('Грай!'); } });
    };
    return () => { offs.forEach(fn => fn()); if (stopMetro) stopMetro(); };
  }
  window.Steps = { run };
})();
