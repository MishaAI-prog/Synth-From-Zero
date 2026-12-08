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
  function note(n, when = 0, dur = 0.6, vol = 0.5) {
    const c = ctx(), t = c.currentTime + when;
    const g = c.createGain(); g.connect(master);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    for (const [type, mul, v] of [['triangle', 1, 1], ['sine', 2, 0.25]]) {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = hz(n) * mul; og.gain.value = v;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.5);
    }
  }
  // Зіграти послідовність: steps - ноти або акорди, beats - тривалість кожного кроку в долях.
  function play(steps, beats, bpm = 80, onStep) {
    stop(); const b = 60 / bpm; let at = 0.05;
    steps.forEach((s, i) => {
      const d = (beats && beats[i]) || 1;
      (Array.isArray(s) ? s : [s]).forEach(n => note(n, at, d * b * 0.9, Array.isArray(s) ? 0.3 : 0.5));
      if (onStep) timers.push(setTimeout(() => onStep(i), at * 1000));
      at += d * b;
    });
    if (onStep) timers.push(setTimeout(() => onStep(-1), at * 1000));
    return at;
  }
  function stop() { timers.forEach(clearTimeout); timers = []; }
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
  window.Sound = { note, play, stop, click, metro, ctx, setVol: v => { ctx(); master.gain.value = v; } };
})();
