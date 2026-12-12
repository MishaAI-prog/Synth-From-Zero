// «Ноти з картинки відео»: у відеоуроках із падаючими нотами натиснуті клавіші на екрані міняють колір.
// Програма (лише Synth.exe) знімає ділянку СВОГО вікна, де грає відео, дивиться на клавіші й записує, які
// загоряються. Звук не слухає, відео не скачує, знімки нікуди не надсилає й не зберігає.
(function (root) {
  const WHITE = [0, 2, 4, 5, 7, 9, 11], NAMES = ['контр', 'велика', 'мала', 'перша', 'друга', 'третя', 'четверта']; // від До = 24
  // Де на картинці клавіші: c1 і c2 - клацання на двох сусідніх До (низ білих клавіш), black - на будь-якій чорній.
  // base - нота першого До (MIDI); W - ширина картинки. Повертає [{n, x, y}].
  function keys(c1, c2, black, W, base) {
    const w = (c2.x - c1.x) / 7, y = (c1.y + c2.y) / 2, out = [];
    if (!(w > 3)) return out;
    const midi = i => base + Math.floor(i / 7) * 12 + WHITE[((i % 7) + 7) % 7];
    for (let i = Math.ceil((w / 2 - c1.x) / w); c1.x + i * w <= W - w / 2; i++) {
      const n = midi(i);
      if (n >= 21 && n <= 108) out.push({ n, x: c1.x + i * w, y });
      // чорна клавіша праворуч є, якщо наступна біла - на тон вище
      if (midi(i + 1) - n === 2 && c1.x + (i + 0.5) * w < W - 2 && n + 1 <= 108) out.push({ n: n + 1, x: c1.x + (i + 0.5) * w, y: black.y, black: true });
    }
    return out.sort((a, b) => a.n - b.n);
  }
  // Припущення, якої октави перше До: щоб середина видимої клавіатури була біля середнього До.
  function guessBase(c1, c2, W) {
    const w = (c2.x - c1.x) / 7, mid = (W / 2 - c1.x) / w * 12 / 7;
    return Math.max(24, Math.min(96, Math.round((62 - mid) / 12) * 12));
  }
  // Клавіша «загорілась»: колір помітно інший, ніж без натискання, і яскраво-кольоровий (сірі меню YouTube не рахуються).
  function lit(now, was) {
    const diff = Math.abs(now[0] - was[0]) + Math.abs(now[1] - was[1]) + Math.abs(now[2] - was[2]);
    return diff > 80 && Math.max(...now) - Math.min(...now) > 60;
  }
  // Колір клавіші без натискання - середній (медіана) серед клавіш того самого кольору: так не заважає,
  // що на кадрі, по якому клацали, якісь клавіші вже горіли.
  function rest(list, colors) {
    const med = black => [0, 1, 2].map(c => { const v = colors.filter((_, i) => !!list[i].black === black).map(x => x[c]).sort((a, b) => a - b); return v[v.length >> 1] || 0; });
    const w = med(false), b = med(true);
    return list.map(k => k.black ? b : w);
  }
  // Стежимо за станом клавіш кадр за кадром. Нота починається, коли клавіша горить 2 кадри поспіль (або кадри рідкі).
  function tracker() {
    const on = {}, seen = {}, notes = [];
    return {
      notes,
      frame(t, litSet) {
        for (const n of litSet) {
          if (on[n]) { on[n].last = t; continue; }
          if (seen[n] !== undefined) { const x = { n, t: seen[n], last: t }; on[n] = x; delete seen[n]; } else seen[n] = t;
        }
        for (const n in seen) if (!litSet.has(+n)) delete seen[n];
        for (const n in on) if (!litSet.has(+n)) { const x = on[n]; delete on[n]; notes.push({ n: x.n, t: x.t, d: Math.max(0.08, t - x.t), vel: 80 }); }
      },
      finish(t) { this.frame(t, new Set()); notes.sort((a, b) => a.t - b.t || a.n - b.n); return notes; }
    };
  }
  const api = { keys, guessBase, lit, rest, tracker };
  if (typeof module !== 'undefined') { module.exports = api; return; }
  root.Vision = api;

  const host = root.chrome && root.chrome.webview;
  let waiting = null;
  if (host) host.addEventListener('message', ev => {
    const m = typeof ev.data === 'string' ? ev.data : '';
    if (!m.startsWith('shot:') || !waiting) return;
    const done = waiting; waiting = null;
    if (m.length < 100) return done(null);
    const img = new Image();
    img.onload = () => done(img); img.onerror = () => done(null);
    img.src = 'data:image/jpeg;base64,' + m.slice(5);
  });
  // Знімок ділянки вікна, де відео (частки від ширини й висоти вікна, тож масштаб екрана не важить).
  const shot = el => new Promise(ok => {
    const r = el.getBoundingClientRect();
    const t = setTimeout(() => { if (waiting) { waiting = null; ok(null); } }, 4000);
    waiting = img => { clearTimeout(t); ok(img); };
    host.postMessage('shot:' + [r.left / innerWidth, r.top / innerHeight, r.width / innerWidth, r.height / innerHeight].map(v => v.toFixed(5)).join(','));
  });

  // Панель під відео. o.video() - iframe програвача (або null), o.done(ноти) - запис готовий.
  api.mount = (box, o) => {
    if (!host) return () => {};
    const U = root.UI, N = root.Notes;
    box.innerHTML = `<div class="card vis"><h3>🎥 Ноти прямо з відео</h3>
      <p class="mut small">Для відео, де видно клавіатуру і клавіші загоряються (падаючі ноти). Звук програма не слухає - вона дивиться на клавіші.</p>
      <div class="row"><button class="main" id="vsStart">🎥 Показати клавіатуру відео</button></div>
      <p class="msg" id="vsMsg" aria-live="polite"></p>
      <canvas id="vsCv" hidden></canvas>
      <div class="row" id="vsCtl" hidden><label class="small">Перше клацання - це До: <select id="vsBase">${NAMES.map((t, i) => `<option value="${24 + i * 12}">${t} октава</option>`).join('')}</select></label>
        <button class="main" id="vsRec">● Записати з відео</button><button class="ghost" id="vsAgain">Клацнути знову</button></div></div>`;
    const $ = id => box.querySelector('#' + id), cv = $('vsCv'), g = cv.getContext('2d', { willReadFrequently: true });
    const msg = t => { $('vsMsg').innerHTML = t; };
    const cmd = (func, args = []) => { const f = o.video(); if (f) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), 'https://www.youtube-nocookie.com'); };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    // Програвач сам повідомляє, де він зараз (секунди) і чи не стоїть.
    let info = {};
    const onInfo = e => { if (e.origin !== 'https://www.youtube-nocookie.com') return; try { const d = JSON.parse(e.data); if (d && d.info && typeof d.info === 'object') Object.assign(info, d.info); } catch (x) {} };
    root.addEventListener('message', onInfo);
    const listen = () => { const f = o.video(); if (f) f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), 'https://www.youtube-nocookie.com'); };
    // Одразу після паузи чи перемотування YouTube малює поверх клавіш свої картинки, тому перші секунди не враховуємо
    // й починаємо з трохи раніше - з місця, де стояло відео, нічого не губиться.
    const WARM = 3;
    let clicks = [], img0 = null, list = [], base = [], running = false, gone = false;
    const sample = (x, y) => { const d = g.getImageData(Math.max(0, Math.round(x) - 1), Math.max(0, Math.round(y) - 1), 3, 3).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } return [r / 9, gg / 9, b / 9]; };
    const draw = img => { if (cv.width !== img.width || cv.height !== img.height) { cv.width = img.width; cv.height = img.height; } g.drawImage(img, 0, 0); };
    const dots = active => {
      for (const k of list) { g.beginPath(); g.arc(k.x, k.y, active && active.has(k.n) ? 7 : 3, 0, 7); g.fillStyle = active && active.has(k.n) ? '#ff2fd0' : '#00c853'; g.fill(); }
      g.font = 'bold 13px Segoe UI'; g.fillStyle = '#d500f9'; g.textAlign = 'center'; for (const k of list) if (k.n % 12 === 0) g.fillText('До', k.x, k.y + 18);
    };
    const video = () => { const f = o.video(); if (!f) { msg('Спершу встав посилання YouTube й натисни «▶ Показати відео».'); return null; } return f; };
    const grab = async () => {
      const f = video(); if (!f) return null;
      f.parentElement.scrollIntoView({ block: 'center' }); await sleep(250);
      const img = await shot(f);
      if (!img) msg('Не вдалося зняти картинку відео. Онови програму (закрий і відкрий).');
      return img;
    };
    const place = () => {
      list = keys(clicks[0], clicks[1], clicks[2], cv.width, +$('vsBase').value);
      draw(img0); base = rest(list, list.map(k => sample(k.x, k.y))); dots();
    };
    const ask = () => ['1/3: клацни посередині білої клавіші <b>До</b> (ближче до низу клавіші).', '2/3: тепер клацни на <b>наступне До праворуч</b> (через 7 білих клавіш).', '3/3: клацни на будь-яку <b>чорну</b> клавішу.'][clicks.length];
    $('vsStart').onclick = async () => {
      if (running) return;
      cmd('pauseVideo'); msg('Знімаю кадр…'); await sleep(600);
      const img = await grab(); if (!img) return;
      img0 = img; clicks = []; list = []; cv.hidden = false; $('vsCtl').hidden = true; draw(img);
      msg(ask() + ' <span class="mut">Якщо клавіатури на картинці не видно, перемотай відео туди, де вона є, й натисни кнопку ще раз.</span>');
      cv.scrollIntoView({ block: 'nearest' });
    };
    cv.onclick = e => {
      if (running || !img0 || clicks.length >= 3) return;
      const r = cv.getBoundingClientRect(), p = { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height };
      if (clicks.length === 1 && p.x - clicks[0].x < 25) return msg('Друге До має бути правіше першого. Клацни ще раз.');
      clicks.push(p); g.beginPath(); g.arc(p.x, p.y, 6, 0, 7); g.fillStyle = '#d500f9'; g.fill();
      if (clicks.length < 3) return msg(ask());
      $('vsBase').value = String(guessBase(clicks[0], clicks[1], cv.width)); place(); $('vsCtl').hidden = false;
      msg('Зелені крапки мають стояти на клавішах, а «До» - під кожним До. Якщо так, натисни <b>«Записати з відео»</b>: відео відмотається на кілька секунд назад і піде на половинній швидкості; запис почнеться з поточного місця. Мишку над відео не тримай.');
    };
    $('vsBase').onchange = () => { if (clicks.length === 3) place(); };
    $('vsAgain').onclick = () => { if (running) return; clicks = []; list = []; $('vsCtl').hidden = true; draw(img0); msg(ask()); };
    $('vsRec').onclick = async () => {
      if (running) { running = false; return; }
      if (!video()) return;
      running = true; $('vsRec').textContent = '■ Зупинити'; $('vsAgain').disabled = true;
      const RATE = 0.5, tr = tracker(); let t = 0, fails = 0, frames = 0;
      o.video().parentElement.scrollIntoView({ block: 'center' }); cv.hidden = true;
      listen(); await sleep(500);
      cmd('seekTo', [Math.max(0, (info.currentTime || 0) - WARM), true]);
      cmd('setPlaybackRate', [RATE]); cmd('playVideo'); await sleep(400);
      info.playerState = undefined;
      const t0 = performance.now();
      msg('Записую з відео… Натисни «Зупинити», коли пісня скінчиться. Сторінку не гортай.');
      while (running && !gone && o.video()) {
        const img = await shot(o.video());
        t = (performance.now() - t0) / 1000 * RATE - WARM;
        if (t > 1 && (info.playerState === 0 || info.playerState === 2)) break; // відео скінчилось чи на паузі
        if (!img) { if (++fails > 3) break; continue; }
        if (t < 0) continue;
        draw(img);
        const now = new Set(); list.forEach((k, i) => { if (lit(sample(k.x, k.y), base[i])) now.add(k.n); });
        tr.frame(t, now); frames++;
        msg(`Записую з відео… нот: ${tr.notes.length + now.size}${now.size ? ' · зараз: ' + [...now].map(N.name).join(' ') : ''}`);
        if (t > 600) break;
      }
      if (gone) return;
      cmd('pauseVideo'); cmd('setPlaybackRate', [1]); running = false; $('vsRec').textContent = '● Записати з відео'; $('vsAgain').disabled = false; cv.hidden = false;
      const notes = tr.finish(t);
      if (notes.length < 2) return msg('Не побачив жодної натиснутої клавіші. Перевір, чи зелені крапки стоять на клавішах, і чи відео справді грало.');
      msg(`Готово: записано нот - ${notes.length} (кадрів: ${frames}). Нижче дай назву й збережи.`);
      o.done(notes);
      U.toast('Ноти з відео записано: ' + notes.length + '. Перевір кнопкою «Послухати запис» і збережи.', 7000);
    };
    return () => { gone = true; running = false; root.removeEventListener('message', onInfo); };
  };
})(typeof window !== 'undefined' ? window : globalThis);
