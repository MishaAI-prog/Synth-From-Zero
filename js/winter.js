// Новорічний настрій: з 1 грудня до 14 січня, потім сам зникає. Тихо і ненав'язливо: сніг у бічному меню й на фоні вікна
// (за картками, тож уроки не закриває), гірлянди, замети, шапочка на значку, рядок на «Сьогодні». Звуку немає.
// Вимикається кнопкою в меню. Якщо у Windows вимкнено анімації, сніг стоїть на місці. Зроблено за зразком «Гітари з нуля».
(function () {
  const St = window.Store, st = St.st, $ = id => document.getElementById(id);
  const now = new Date(), m = now.getMonth(), d = now.getDate();
  const season = m === 11 || (m === 0 && d <= 14);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cv = null, raf = 0;

  function line() {
    if (!season || st.ny === false) return '';
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const ny = new Date(t.getFullYear() + 1, 0, 1), left = Math.round((ny - t) / 864e5);
    const word = left % 10 === 1 && left % 100 !== 11 ? 'день' : left % 10 >= 2 && left % 10 <= 4 && (left % 100 < 10 || left % 100 >= 20) ? 'дні' : 'днів';
    const txt = m === 0 ? 'З Новим роком! Хай пальці будуть легкі, а клавіші слухняні.'
      : d === 31 ? 'Сьогодні Новий рік! Зіграй щось на честь свята.'
      : `До Нового року ${left} ${word}. Гарний час пограти щось святкове.`;
    return `<p class="nyline">❄ ${txt}</p>`;
  }

  // Два шари снігу: у бічному меню і на фоні всього вікна. Один спільний цикл, 30 кадрів на секунду.
  let layers = [];
  function layer(host, cls, count, fixed) {
    const el = document.createElement('canvas'); el.className = cls; el.setAttribute('aria-hidden', 'true'); host.prepend(el);
    const L = { el, c: el.getContext('2d'), fixed, host, flakes: [] };
    L.size = () => { el.width = fixed ? innerWidth : host.clientWidth; el.height = fixed ? innerHeight : host.clientHeight; };
    L.size();
    L.flakes = Array.from({ length: count }, () => ({ x: Math.random() * el.width, y: Math.random() * el.height, r: 0.8 + Math.random() * (fixed ? 2.4 : 1.8), v: 6 + Math.random() * 14, w: Math.random() * 6.28 }));
    layers.push(L); return L;
  }
  const flakeColor = L => !L.fixed || document.documentElement.dataset.theme === 'dark' ? '#ffffff' : '#7f9cc0';
  function draw(L) {
    const { c, el } = L; c.clearRect(0, 0, el.width, el.height); c.fillStyle = flakeColor(L);
    for (const f of L.flakes) { c.globalAlpha = (L.fixed ? 0.3 : 0.18) + f.r * (L.fixed ? 0.13 : 0.1); c.beginPath(); c.arc(f.x, f.y, f.r, 0, 6.28); c.fill(); }
  }
  const resize = () => layers.forEach(L => { L.size(); draw(L); });
  function snow() {
    const a = document.querySelector('aside'); if (!a) return;
    layer(a, 'snow', 26, false);
    layer(document.body, 'snowbg', Math.round(Math.max(18, Math.min(70, innerWidth * innerHeight / 30000))), true);
    addEventListener('resize', resize);
    cv = true;
    let last = performance.now(), acc = 0;
    const step = t => {
      raf = requestAnimationFrame(step);
      const dt = Math.min(0.1, (t - last) / 1000); last = t; acc += dt;
      if (acc < 1 / 30 || document.hidden) return;
      for (const L of layers) { const h = L.el.height; for (const f of L.flakes) { f.y += f.v * acc; f.w += acc * 0.8; f.x += Math.sin(f.w) * 0.25; if (f.y > h + 4) { f.y = -4; f.x = Math.random() * L.el.width; } } draw(L); }
      acc = 0;
    };
    layers.forEach(draw); if (!calm) raf = requestAnimationFrame(step);
  }
  const lights = n => Array.from({ length: n }, (_, i) => `<i style="animation-delay:${(i * 0.7) % 3}s"></i>`).join('');

  function on() {
    document.body.classList.add('ny');
    if (!cv) snow();
    if (!document.querySelector('aside .garland')) {
      const g = document.createElement('div'); g.className = 'garland'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = lights(11);
      document.querySelector('aside').prepend(g);
    }
    const hd = document.querySelector('header.ear');
    if (hd && !hd.querySelector('.garland')) { const g = document.createElement('div'); g.className = 'garland top'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = lights(Math.max(12, Math.round(innerWidth / 70))); hd.prepend(g); }
    if (!document.querySelector('.drift')) { const dr = document.createElement('div'); dr.className = 'drift'; dr.setAttribute('aria-hidden', 'true'); document.body.append(dr); }
    const br = document.querySelector('.brand');
    if (br && !br.querySelector('.nyhat')) br.insertAdjacentHTML('afterbegin', '<svg class="nyhat" viewBox="0 0 30 22" aria-hidden="true"><path d="M3 18C6 8 14 2 22 4c3 1 4 4 3 7l-2-2c-4-1-9 3-12 9Z" fill="#d64541"/><rect x="1" y="16" width="16" height="5" rx="2.5" fill="#f3f1ec"/><circle cx="25" cy="12" r="3" fill="#f3f1ec"/></svg>');
  }
  function off() {
    document.body.classList.remove('ny');
    cancelAnimationFrame(raf); raf = 0; layers.forEach(L => L.el.remove()); layers = []; cv = null; removeEventListener('resize', resize);
    document.querySelectorAll('.garland, .nyhat, .drift').forEach(x => x.remove());
  }
  function label() { const b = $('nyB'); if (b) b.lastElementChild.textContent = st.ny === false ? 'Новорічний настрій' : 'Вимкнути сніг'; }

  if (season) {
    const b = $('nyB'); if (b) { b.hidden = false; b.onclick = () => { st.ny = st.ny === false; St.save(); st.ny ? on() : off(); label(); const l = document.querySelector('.nyline'); if (l && !st.ny) l.remove(); }; }
    label(); if (st.ny !== false) on();
  }
  window.Winter = { line, on, off };
})();
