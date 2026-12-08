// Звук самої програми: зразок «як має звучати» і метроном. Грає через колонки комп'ютера чи телефона.
// Синтезатор цим не керується - програма в нього нічого не надсилає.
(function () {
  let ac = null, master = null, timers = [];
  const ctx = () => {
    if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // Простий «фортепіанний» звук: два тони, швидка атака, плавне згасання.
  function note(n, when = 0, dur = 0.6, vol = 0.5, out) {
    const c = ctx(), t = c.currentTime + when;
    const g = c.createGain(); g.connect(out || master);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    for (const [type, mul, v] of [['triangle', 1, 1], ['sine', 2, 0.25]]) {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = hz(n) * mul; og.gain.value = v;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.5);
    }
  }
  // Зіграти послідовність: steps - ноти або акорди, beats - тривалість кожного кроку в долях.
  // Ноти плануємо потроху (на ~1,5 с наперед), тож і довгу пісню можна зупинити будь-коли: stop() глушить усе одразу.
  // onStep(i) - коли починається крок i; onStep(-1) - кінець. Повертає довжину в секундах.
  let bus = null;
  function play(steps, beats, bpm = 80, onStep) {
    stop(); const c = ctx(), b = 60 / bpm, t0 = c.currentTime + 0.08, my = c.createGain(); my.connect(master); bus = my;
    const at = []; let x = 0; steps.forEach((s, i) => { at.push(x); x += ((beats && beats[i]) || 1) * b; });
    let i = 0;
    const pump = () => {
      if (bus !== my) return;
      while (i < steps.length && t0 + at[i] < c.currentTime + 1.5) {
        const s = steps[i], d = (beats && beats[i]) || 1, chord = Array.isArray(s);
        (chord ? s : [s]).forEach(n => note(n, t0 + at[i] - c.currentTime, d * b * 0.9, chord ? 0.3 : 0.5, my));
        if (onStep) { const k = i; timers.push(setTimeout(() => bus === my && onStep(k), Math.max(0, (t0 + at[k] - c.currentTime) * 1000))); }
        i++;
      }
      if (i < steps.length) timers.push(setTimeout(pump, 300));
      else if (onStep) timers.push(setTimeout(() => bus === my && onStep(-1), Math.max(0, (t0 + x - c.currentTime) * 1000 + 300)));
    };
    pump();
    return x;
  }
  // Зіграти події з ритмом: events [{t, n: [ноти], d, v, mark?}] у долях (можуть накладатися: бас + акорд).
  // onMark(mark) - коли настає подія з mark; onMark(-1) - кінець. total - довжина в долях.
  function playEvents(events, total, bpm = 80, onMark) {
    stop(); const c = ctx(), b = 60 / bpm, t0 = c.currentTime + 0.08, my = c.createGain(); my.connect(master); bus = my;
    let i = 0;
    const pump = () => {
      if (bus !== my) return;
      while (i < events.length && t0 + events[i].t * b < c.currentTime + 1.5) {
        const e = events[i], when = t0 + e.t * b - c.currentTime;
        e.n.forEach(n => note(n, when, e.d * b, e.v, my));
        if (onMark && e.mark !== undefined) { const m = e.mark; timers.push(setTimeout(() => bus === my && onMark(m), Math.max(0, when * 1000))); }
        i++;
      }
      if (i < events.length) timers.push(setTimeout(pump, 300));
      else if (onMark) timers.push(setTimeout(() => bus === my && onMark(-1), Math.max(0, (t0 + total * b - c.currentTime) * 1000 + 300)));
    };
    pump();
  }
  function stop() {
    timers.forEach(clearTimeout); timers = [];
    if (bus) { const g = bus; bus = null; try { g.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => g.disconnect(), 300); } catch (e) {} }
  }
  function click(when = 0, strong = false) {
    const c = ctx(), t = c.currentTime + when, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = strong ? 1600 : 1000; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(strong ? 0.6 : 0.35, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.08);
  }
  // Метроном: повертає функцію зупинки. onBeat(i) - на кожну долю.
  function metro(bpm, per = 4, onBeat) {
    const c = ctx(); let next = c.currentTime + 0.1, i = 0, alive = true;
    const tick = () => {
      if (!alive) return;
      while (next < c.currentTime + 0.15) {
        click(next - c.currentTime, i % per === 0);
        const k = i, ms = (next - c.currentTime) * 1000; if (onBeat) setTimeout(() => alive && onBeat(k), Math.max(0, ms));
        next += 60 / bpm; i++;
      }
      setTimeout(tick, 40);
    };
    tick();
    return () => { alive = false; };
  }
  window.Sound = { note, play, playEvents, stop, click, metro, ctx, setVol: v => { ctx(); master.gain.value = v; } };
})();
