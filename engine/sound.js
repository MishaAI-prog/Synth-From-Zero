// Звук самої програми: зразок «як має звучати» і метроном. Грає через колонки комп'ютера чи телефона.
// Синтезатор цим не керується - програма в нього нічого не надсилає.
(function () {
  let ac = null, master = null, timers = [];
  // Ланцюжок: усі звуки -> master (гучність) -> обмежувач (щоб не хрипіло, коли багато нот разом) -> колонки.
  const ctx = () => {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5;
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 8; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.2;
      master.connect(lim); lim.connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  };
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  // Голоси зразка (лише приблизно схожі на тембри синтезатора):
  // piano - окремо нижче (обертони, удар молоточка); organ - кілька «регістрів», звук рівний, поки тримаєш;
  // box - музична скринька: високий дзвінкий тон, що швидко згасає; strings - струнні: м'який наступ, вібрато.
  const VOICES = {
    organ: [['sine', 0.5, 0.5], ['sine', 1, 1], ['sine', 2, 0.6], ['sine', 3, 0.3], ['sine', 4, 0.25], ['square', 1, 0.04]],
    box: [['sine', 2, 1], ['sine', 4, 0.2], ['sine', 6.8, 0.08]]
  };
  let noise = null;
  const noiseBuf = c => { if (!noise) { noise = c.createBuffer(1, Math.round(c.sampleRate * 0.05), c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2); } return noise; };
  // Стерео: низькі ноти трохи ліворуч, високі - праворуч, як сидиш за фортепіано.
  const panned = (c, n, out) => { if (!c.createStereoPanner) return out; const p = c.createStereoPanner(); p.pan.value = Math.max(-0.5, Math.min(0.5, (n - 64) / 48)); p.connect(out); return p; };
  // Фортепіано: 6 обертонів, вищі згасають швидше; дві «струни» трохи розстроєні (живіше); короткий стук молоточка;
  // що голосніше (vol), то яскравіше. Низькі ноти звучать довше, високі - коротше. Відпускання - глушник за ~0,2 с.
  function piano(c, n, t, dur, vol, out) {
    const f = hz(n), bright = Math.min(1, 0.45 + vol), life = Math.max(0.7, 4.2 - (n - 36) * 0.055);
    const g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(16000, f * (6 + 14 * bright)), t); lp.frequency.exponentialRampToValueAtTime(Math.min(12000, f * 3 + 200), t + life * 0.6);
    lp.connect(g); g.connect(panned(c, n, out));
    const end = t + dur, off = end + 0.25;
    g.gain.setValueAtTime(vol * 0.55, t); g.gain.setValueAtTime(vol * 0.55, end); g.gain.exponentialRampToValueAtTime(0.0001, off);
    for (let k = 1; k <= 6; k++) {
      const amp = Math.pow(k, -1.25) * (k > 2 ? bright : 1), dk = life / Math.pow(k, 0.8);
      for (const det of k === 1 ? [-0.9, 0.9] : [0]) {
        const o = c.createOscillator(), og = c.createGain(); o.type = 'sine';
        o.frequency.value = f * k * (1 + 0.0004 * k * k) * Math.pow(2, det / 1200);
        og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(amp * (k === 1 ? 0.5 : 1), t + 0.004);
        og.gain.exponentialRampToValueAtTime(amp * 0.5 * (k === 1 ? 0.5 : 1), t + 0.08); og.gain.exponentialRampToValueAtTime(0.0001, t + dk);
        o.connect(og); og.connect(lp); o.start(t); o.stop(Math.min(off, t + dk) + 0.05);
      }
    }
    const h = c.createBufferSource(), hf = c.createBiquadFilter(), hg = c.createGain(); h.buffer = noiseBuf(c);
    hf.type = 'bandpass'; hf.frequency.value = Math.min(9000, f * 4 + 800); hf.Q.value = 1.2; hg.gain.value = vol * 0.25 * bright;
    h.connect(hf); hf.connect(hg); hg.connect(g); h.start(t);
  }
  function strings(c, n, t, dur, vol, out) {
    const f = hz(n), g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 5); lp.Q.value = 0.5;
    lp.connect(g); g.connect(panned(c, n, out));
    const v = vol * 0.28, end = t + Math.max(0.12, dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.18); g.gain.setValueAtTime(v, end); g.gain.exponentialRampToValueAtTime(0.0001, end + 0.4);
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.2; vg.gain.value = f * 0.004; vib.connect(vg);
    for (const det of [-7, 0, 6]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; vg.connect(o.frequency);
      const og = c.createGain(); og.gain.value = 0.33; o.connect(og); og.connect(lp); o.start(t); o.stop(end + 0.5);
    }
    vib.start(t + 0.2); vib.stop(end + 0.5);
  }
  function note(n, when = 0, dur = 0.6, vol = 0.5, out, voice = 'piano') {
    const c = ctx(), t = c.currentTime + when;
    if (voice === 'piano' || !VOICES[voice] && voice !== 'strings') return piano(c, n, t, dur, vol, out || master);
    if (voice === 'strings') return strings(c, n, t, dur, vol, out || master);
    const P = VOICES[voice];
    const g = c.createGain(); g.connect(panned(c, n, out || master));
    g.gain.setValueAtTime(0.0001, t);
    if (voice === 'organ') { const v = vol * 0.45; g.gain.exponentialRampToValueAtTime(v, t + 0.04); g.gain.setValueAtTime(v, t + Math.max(0.05, dur)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25); }
    else { g.gain.exponentialRampToValueAtTime(vol * 0.6, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1.6, dur + 0.9)); }
    for (const [type, mul, v] of P) {
      const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = hz(n) * mul; og.gain.value = v;
      o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + 0.5);
    }
  }
  // Зіграти послідовність: steps - ноти або акорди, beats - тривалість кожного кроку в долях.
  // Ноти плануємо потроху (на ~1,5 с наперед), тож і довгу пісню можна зупинити будь-коли: stop() глушить усе одразу.
  // onStep(i) - коли починається крок i; onStep(-1) - кінець. Повертає довжину в секундах.
  let bus = null, hall = null, pos0 = null;   // pos0 - коли почалося відтворення (для падаючих нот)
  const reverb = c => {
    if (!hall) { const len = Math.round(c.sampleRate * 3.4); hall = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = hall.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); } }
    const cv = c.createConvolver(); cv.buffer = hall; return cv;
  };
  // voice - голос для всієї пісні ('piano' | 'organ' | 'box') або функція i => голос кроку i (звук міняється посеред пісні).
  function play(steps, beats, bpm = 80, onStep, voice = 'piano') {
    stop(); const c = ctx(), b = 60 / bpm, t0 = c.currentTime + 0.08, my = c.createGain(); my.connect(master); bus = my;
    const vAt = typeof voice === 'function' ? voice : () => voice; pos0 = { t0, b, bus: my };
    { const cv = reverb(c), wet = c.createGain(); wet.gain.value = voice === 'box' ? 0.3 : voice === 'piano' ? 0.14 : 0.35; my.connect(cv); cv.connect(wet); wet.connect(master); my._wet = wet; }
    const at = []; let x = 0; steps.forEach((s, i) => { at.push(x); x += ((beats && beats[i]) || 1) * b; });
    let i = 0;
    const pump = () => {
      if (bus !== my) return;
      while (i < steps.length && t0 + at[i] < c.currentTime + 1.5) {
        const s = steps[i], d = (beats && beats[i]) || 1, chord = Array.isArray(s);
        const v = vAt(i); (chord ? s : [s]).forEach(n => note(n, t0 + at[i] - c.currentTime, d * b * (v === 'organ' ? 0.97 : 0.9), chord ? 0.3 : 0.5, my, v));
        if (onStep) { const k = i; timers.push(setTimeout(() => bus === my && onStep(k), Math.max(0, (t0 + at[k] - c.currentTime) * 1000))); }
        i++;
      }
      if (i < steps.length) timers.push(setTimeout(pump, 300));
      else if (onStep) timers.push(setTimeout(() => bus === my && onStep(-1), Math.max(0, (t0 + x - c.currentTime) * 1000 + 300)));
    };
    pump();
    return x;
  }
  // Зіграти події з ритмом: events [{t, n: [ноти], d, v, mark?, voice?}] у долях (можуть накладатися: бас + акорд).
  // onMark(mark) - коли настає подія з mark; onMark(-1) - кінець. total - довжина в долях. wet - сила луни (0 - без неї).
  function playEvents(events, total, bpm = 80, onMark, wet = 0) {
    stop(); const c = ctx(), b = 60 / bpm, t0 = c.currentTime + 0.08, my = c.createGain(); my.connect(master); bus = my;
    pos0 = { t0, b, bus: my };
    if (wet) { const cv = reverb(c), w = c.createGain(); w.gain.value = wet; my.connect(cv); cv.connect(w); w.connect(master); my._wet = w; }
    let i = 0;
    const pump = () => {
      if (bus !== my) return;
      while (i < events.length && t0 + events[i].t * b < c.currentTime + 1.5) {
        const e = events[i], when = t0 + e.t * b - c.currentTime;
        e.n.forEach(n => note(n, when, e.d * b, e.v, my, e.voice));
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
    if (bus) { const g = bus; bus = null; try { g.gain.setTargetAtTime(0, ac.currentTime, 0.03); if (g._wet) g._wet.gain.setTargetAtTime(0, ac.currentTime, 0.03); setTimeout(() => { g.disconnect(); if (g._wet) g._wet.disconnect(); }, 300); } catch (e) {} }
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
  // now() - скільки долей пісні вже зіграно (null, якщо нічого не грає).
  const now = () => pos0 && bus === pos0.bus ? (ac.currentTime - pos0.t0) / pos0.b : null;
  window.Sound = { note, play, playEvents, stop, now, click, metro, ctx, setVol: v => { ctx(); master.gain.value = v; } };
})();
