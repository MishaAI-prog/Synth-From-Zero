// Пісня з аудіофайлу (mp3, wav, m4a, ogg): програма сама виписує з нього ноти моделлю Basic Pitch (Spotify, Apache-2.0).
// Усе рахується на цьому пристрої, файл нікуди не надсилається. Модель і бібліотека TensorFlow.js лежать у теці vendor
// і вантажаться лише тоді, коли вибрати аудіофайл (щоб програма звичайно відкривалася швидко).
// Чесно: з одного інструмента чи голосу виходить непогано, з повного треку (барабани, бас, голос разом) - приблизна чернетка.
(function () {
  const SR = 22050, HOP = 256, WIN = SR * 2 - HOP, OVER = 30 * HOP, STEP = WIN - OVER, CUT = 15;
  const MAX_SEC = 6 * 60;
  let ready = null;
  const script = src => new Promise((ok, bad) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => bad(Error('Не вдалося завантажити ' + src)); document.head.appendChild(s); });
  function load() {
    if (!ready) ready = (async () => {
      if (!(window.tf && window.tf.loadGraphModel)) await script('vendor/tf.min.js?v=18');
      if (!window.BasicPitchNotes) await script('vendor/basic-pitch/notes.js?v=18');
      try { await tf.setBackend('webgl'); } catch (e) { await tf.setBackend('cpu'); }
      await tf.ready();
      return tf.loadGraphModel('vendor/basic-pitch/model.json');
    })().catch(e => { ready = null; throw e; });
    return ready;
  }

  // Аудіо -> моно 22050 Гц.
  async function mono(file) {
    const raw = await file.arrayBuffer();
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    let buf; try { buf = await ac.decodeAudioData(raw); } catch (e) { throw Error('Не можу прочитати цей аудіофайл. Підійдуть mp3, wav, m4a або ogg.'); } finally { ac.close && ac.close(); }
    const sec = Math.min(buf.duration, MAX_SEC);
    const off = new OfflineAudioContext(1, Math.ceil(sec * SR), SR), src = off.createBufferSource();
    src.buffer = buf; src.connect(off.destination); src.start(0);
    const out = await off.startRendering();
    return { data: out.getChannelData(0), cut: buf.duration > MAX_SEC, sec };
  }

  // onProgress(0..1, текст). Повертає { notes: [{n, t, d, vel}] (t, d - у секундах), cut, sec }.
  async function transcribe(file, onProgress = () => {}) {
    onProgress(0, 'Завантажую модель розпізнавання…');
    const model = await load();
    onProgress(0.02, 'Читаю аудіофайл…');
    const { data, cut, sec } = await mono(file);
    const frames = [], onsets = [], contours = [];
    const want = Math.floor(data.length * ((SR / HOP | 0) / SR));
    const wav = tf.tidy(() => tf.concat1d([tf.zeros([OVER / 2]), tf.tensor1d(data)]));
    const windows = tf.tidy(() => tf.expandDims(tf.signal.frame(wav, WIN, STEP, true, 0), -1)); wav.dispose();
    const n = windows.shape[0];
    try {
      for (let i = 0; i < n && frames.length < want; i++) {
        const [f, o, c] = tf.tidy(() => {
          const r = model.execute(tf.slice(windows, i, 1), ['Identity_1', 'Identity_2', 'Identity']);
          return r.map(t => { const s = t.slice([0, CUT, 0], [-1, t.shape[1] - 2 * CUT, -1]); return s.reshape([s.shape[0] * s.shape[1], s.shape[2]]).arraySync(); });
        });
        const k = Math.min(f.length, want - frames.length);
        frames.push(...f.slice(0, k)); onsets.push(...o.slice(0, k)); contours.push(...c.slice(0, k));
        onProgress(0.05 + 0.9 * (i + 1) / n, `Слухаю пісню й виписую ноти… ${Math.round(100 * (i + 1) / n)}%`);
        await tf.nextFrame();
      }
    } finally { windows.dispose(); }
    onProgress(0.97, 'Складаю ноти…');
    const B = window.BasicPitchNotes;
    const ev = B.noteFramesToTime(B.addPitchBendsToNoteEvents(contours, B.outputToNotesPoly(frames, onsets, 0.5, 0.3, 11)));
    const notes = ev.filter(x => x.amplitude > 0.25 && x.durationSeconds > 0.08)
      .map(x => ({ n: Math.round(x.pitchMidi), t: x.startTimeSeconds, d: x.durationSeconds, vel: Math.round(x.amplitude * 127), tr: 0 }))
      .sort((a, b) => a.t - b.t || a.n - b.n);
    onProgress(1, 'Готово');
    return { notes: tidy(notes), cut, sec };
  }
  // Модель іноді ріже одну ноту на шматки. Склеюємо, якщо наступний шматок тієї ж висоти йде впритул і:
  // - він помітно тихіший (так чується барабан посеред довгої ноти), або
  // - перший шматок дуже короткий (так розпадається протяжна нота голосу).
  // Справжній повтор ноти звучить так само голосно й не буває таким коротким, його лишаємо.
  function tidy(notes) {
    const last = {}, out = [];
    for (const x of notes) {
      const p = last[x.n], gap = p ? x.t - (p.t + p.d) : 1;
      if (p && ((gap < 0.05 && x.vel < p.vel * 0.8) || (gap < 0.03 && p.d <= 0.16))) { p.d = Math.max(p.d, x.t + x.d - p.t); p.vel = Math.max(p.vel, x.vel); continue; }
      const y = Object.assign({}, x); out.push(y); last[x.n] = y;
    }
    return out;
  }
  // Лише мелодія: найвища нота кожного моменту, а низькі «хвости» баса (на октаву нижче звичайної мелодії) прибираємо.
  function melody(notes) {
    const tops = [];
    for (const x of notes) { const g = tops[tops.length - 1]; if (g && x.t - g.t < 0.08) { if (x.n > g.n) Object.assign(g, x); } else tops.push(Object.assign({}, x)); }
    const sorted = tops.map(x => x.n).sort((a, b) => a - b), mid = sorted[sorted.length >> 1];
    const line = tops.filter(x => x.n >= mid - 12);
    // «Під'їзд» голосу: на мить звучить сусідня нота, а за нею впритул - справжня, довша. Коротку прибираємо.
    return line.filter((x, i) => { const y = line[i + 1]; return !(y && x.d <= 0.16 && y.t - (x.t + x.d) < 0.03 && Math.abs(y.n - x.n) <= 2 && y.n !== x.n && y.d > x.d); });
  }
  window.AudioNotes = { transcribe, load, tidy, melody };
})();
