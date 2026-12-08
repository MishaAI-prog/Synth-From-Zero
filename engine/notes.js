// Ноти й перевірка гри. Без браузера: це можна перевірити тестами (node tests/test.js).
// Номер ноти - як у MIDI: 60 = До першої октави (середнє До, C4). CT-S300 має 61 клавішу: 36 (C2) ... 96 (C7).
(function (root) {
  const NAMES = ['До', 'До♯', 'Ре', 'Ре♯', 'Мі', 'Фа', 'Фа♯', 'Соль', 'Соль♯', 'Ля', 'Ля♯', 'Сі'];
  const LAT = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const LO = 36, HI = 96, MID = 60;
  const black = n => [1, 3, 6, 8, 10].includes(((n % 12) + 12) % 12);
  const name = n => NAMES[((n % 12) + 12) % 12];
  // Чорна клавіша через бемоль (Мі♭ замість Ре♯) - для пісень у бемольних тональностях.
  const FLATS = { 1: 'Ре♭', 3: 'Мі♭', 6: 'Соль♭', 8: 'Ля♭', 10: 'Сі♭' };
  const nameFlat = n => FLATS[((n % 12) + 12) % 12] || name(n);
  const lat = n => LAT[((n % 12) + 12) % 12] + (Math.floor(n / 12) - 1);
  // Октава так, як кажуть у школі: 60..71 - перша, 48..59 - мала, 72..83 - друга.
  const OCT = { 2: 'контроктава', 3: 'велика', 4: 'мала', 5: 'перша', 6: 'друга', 7: 'третя', 8: 'четверта' };
  const oct = n => OCT[Math.floor(n / 12)] || '';
  const GEN = { контроктава: 'контроктави', велика: 'великої октави', мала: 'малої октави', перша: 'першої октави', друга: 'другої октави', третя: 'третьої октави', четверта: 'четвертої октави' };
  const full = n => (name(n) + ' ' + (GEN[oct(n)] || '')).trim();
  // Ноту можна записати як 'C4', 'F#3', 'Bb4' або числом.
  function parse(s) {
    if (typeof s === 'number') return s;
    const m = /^([A-Ga-g])([#b♯♭]?)(-?\d)$/.exec(String(s).trim()); if (!m) throw Error('Погана нота: ' + s);
    const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()];
    const acc = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0;
    return (Number(m[3]) + 1) * 12 + base + acc;
  }
  const seq = s => (Array.isArray(s) ? s : String(s).trim().split(/\s+/)).map(x => Array.isArray(x) ? x.map(parse) : parse(x));
  const fits = n => n >= LO && n <= HI;

  // ---------- Слідкуємо за грою ----------
  // Ціль - послідовність кроків. Крок: одна нота або акорд (масив нот, які треба тримати разом).
  // Програма чекає: неправильна клавіша - це помилка, але крок не пропадає, треба зіграти правильно.
  // Повертає об'єкт: press(n, t) і release(n) повідомляють, що відбулося.
  function follower(steps, opt = {}) {
    const st = { i: 0, held: new Set(), miss: 0, hits: [], wrong: [], done: false };
    const want = () => { const s = steps[st.i]; return s === undefined ? null : Array.isArray(s) ? s : [s]; };
    const octaveFree = !!opt.anyOctave; // «зіграй будь-яке До»: октава не важлива
    const same = (a, b) => octaveFree ? ((a - b) % 12 + 12) % 12 === 0 : a === b;
    function press(n, t = 0, vel = 64) {
      st.held.add(n);
      if (st.done) return { type: 'extra' };
      const w = want();
      if (!w.some(x => same(n, x))) { st.miss++; st.wrong.push({ i: st.i, n, t }); return { type: 'wrong', want: w, got: n }; }
      // акорд: зараховуємо, коли всі ноти натиснуті одночасно
      const all = w.every(x => [...st.held].some(h => same(h, x)));
      if (!all) return { type: 'part', want: w };
      st.hits.push({ i: st.i, t, vel }); st.i++;
      if (st.i >= steps.length) st.done = true;
      return { type: st.done ? 'done' : 'ok', i: st.i - 1 };
    }
    function release(n) { st.held.delete(n); }
    return { st, press, release, want, get i() { return st.i; }, get done() { return st.done; } };
  }

  // Ритм: наскільки рівно грала. times - мітки часу (мс) натискань, beats - очікувані долі (у долях від першої).
  // Повертає середнє відхилення в мс і для кожної ноти «рано/вчасно/пізно». Темп береться з bpm.
  function timing(times, beats, bpm, tol = 0.12) {
    if (times.length < 2 || times.length !== beats.length) return null;
    const beat = 60000 / bpm, t0 = times[0];
    const res = times.map((t, i) => { const d = (t - t0) - (beats[i] - beats[0]) * beat; return { d, mark: Math.abs(d) <= tol * beat ? 'ok' : d < 0 ? 'early' : 'late' }; });
    const avg = res.slice(1).reduce((s, r) => s + Math.abs(r.d), 0) / (res.length - 1);
    return { avg, res, okShare: res.filter(r => r.mark === 'ok').length / res.length };
  }

  // Сила натиску (velocity 1..127): тихо/середньо/голосно. Межі - наші (не з джерела), підібрані для простоти.
  const loud = v => v < 50 ? 'тихо' : v < 90 ? 'середньо' : 'голосно';

  // Акорд з нот: тризвук за основним тоном. Повертає назву або ''.
  const TRI = { '0,4,7': '', '0,3,7': 'm', '0,3,6': 'dim', '0,4,8': 'aug' };
  function chordName(notes) {
    const pcs = [...new Set(notes.map(n => ((n % 12) + 12) % 12))].sort((a, b) => a - b);
    if (pcs.length !== 3) return '';
    for (const r of pcs) {
      const k = pcs.map(p => (p - r + 12) % 12).sort((a, b) => a - b).join(',');
      if (TRI[k] !== undefined) return LAT[r].replace('♯', '#') + TRI[k];
    }
    return '';
  }

  const api = { NAMES, LAT, LO, HI, MID, black, name, nameFlat, lat, oct, full, parse, seq, fits, follower, timing, loud, chordName };
  if (typeof module !== 'undefined') module.exports = api; else root.Notes = api;
})(typeof window !== 'undefined' ? window : globalThis);
