// Дрібні помічники інтерфейсу, перехід між сторінками, малюнок клавіатури і нотного стану.
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const N = window.Notes;
  let cleanup = null, toastT = 0;
  const screens = {};
  function toast(t, ms = 5000) { const b = $('toast'); b.textContent = t; b.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { b.hidden = true; }, ms); }
  function go(name, arg, arg2) {
    if (name !== 'feedback') UI.from = { name, arg };
    const c = cleanup; cleanup = null; if (c) try { c(); } catch (e) { console.error(e); }
    window.Sound.stop();
    const nav = { today: 'today', session: 'today', place: 'today', course: 'course', lesson: 'course', game: 'game', tools: 'tools', songs: 'songs', song: 'songs', record: 'songs', synth: 'synth', setup: 'synth' }[name];
    document.querySelectorAll('nav [data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === nav));
    document.body.classList.remove('menu');
    $('toast').hidden = true; scrollTo(0, 0);
    const r = screens[name]($('main'), arg, arg2); cleanup = typeof r === 'function' ? r : null;
  }
  const srcLinks = (SRC, ids) => ids.map(k => SRC[k] ? `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>` : '').filter(Boolean).join(' · ');
  function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }

  // ---------- Клавіатура ----------
  // keyboard(el, {lo, hi, labels, onPress}) малює клавіші й повертає { mark(n, cls), clear(cls), set(n, cls, text) }.
  // Клавіші можна натискати мишкою/пальцем лише в тестовому режимі (тоді це src:'test' і не зараховується).
  function keyboard(el, o = {}) {
    let lo = o.lo || 48, hi = o.hi || 84;
    while (N.black(lo)) lo--; while (N.black(hi)) hi++;
    const whites = []; for (let n = lo; n <= hi; n++) if (!N.black(n)) whites.push(n);
    const W = 100 / whites.length;
    const pos = {}; whites.forEach((n, i) => { pos[n] = i * W; });
    let h = '';
    for (const n of whites) h += `<div class="k w" data-n="${n}" style="left:${pos[n]}%;width:${W}%"><span class="fn"></span><span class="lb">${o.labels === false ? '' : N.name(n)}${n === 60 ? '<i>середнє</i>' : ''}</span></div>`;
    for (let n = lo; n <= hi; n++) if (N.black(n)) h += `<div class="k b" data-n="${n}" style="left:${pos[n - 1] + W * 0.66}%;width:${W * 0.68}%"><span class="fn"></span><span class="lb"></span></div>`;
    el.classList.add('kbd'); el.innerHTML = h;
    // Карта всієї клавіатури CT-S300 (61 клавіша, від До великої C2 до До п'ятої C7). Рамка - ділянка, намальована нижче,
    // жовті - що натискати. Так видно, де на синтезаторі ці клавіші: ліворуч, посередині чи праворуч.
    const anchor = o.mapBefore || el; let map = anchor.previousElementSibling; if (map && !map.classList.contains('kmap')) map = null;
    if (o.map === false || (lo <= 36 && hi >= 96)) { if (map) map.remove(); map = null; }
    else {
      if (!map) { map = document.createElement('div'); map.className = 'kmap'; anchor.before(map); }
      const MW = []; for (let n = 36; n <= 96; n++) if (!N.black(n)) MW.push(n);
      const mw = 100 / MW.length, mp = {}; MW.forEach((n, i) => { mp[n] = i * mw; });
      let m = '';
      for (const n of MW) m += `<i class="mk mw${n === 60 ? ' mid' : ''}" data-n="${n}" style="left:${mp[n]}%;width:${mw}%"></i>`;
      for (let n = 37; n < 96; n++) if (N.black(n)) m += `<i class="mk mb" data-n="${n}" style="left:${mp[n - 1] + mw * 0.62}%;width:${mw * 0.72}%"></i>`;
      const fl = mp[lo], fr = mp[hi] + mw, side = (fl + fr) / 2 < 38 ? 'ліва частина' : (fl + fr) / 2 > 62 ? 'права частина' : 'середина';
      m += `<b class="mframe" style="left:${fl}%;width:${fr - fl}%"></b>`;
      map.innerHTML = `<div class="mkeys">${m}</div><div class="mcap"><span>← ліва</span><span>Уся клавіатура синтезатора (61 клавіша). Рамка - клавіші внизу: <b>${side}</b>. Червона риска - середнє До (C4).</span><span>права →</span></div>`;
    }
    const mkey = n => map && map.querySelector(`.mk[data-n="${n}"]`);
    const key = n => el.querySelector(`[data-n="${n}"]`);
    // натискання мишкою/пальцем - лише тест
    let pdown = null;
    el.onpointerdown = e => { const k = e.target.closest('.k'); if (!k) return; if (!window.Midi.test) { toast('Грай на синтезаторі. Клікати по клавішах можна лише в тестовому режимі (угорі).', 4000); return; } pdown = +k.dataset.n; window.Midi.testPress(pdown); e.preventDefault(); };
    const up = () => { if (pdown !== null) { window.Midi.testRelease(pdown); pdown = null; } };
    el.onpointerup = up; el.onpointerleave = up;
    // живе підсвічування того, що натиснуто
    const off = window.Midi.listen(e => { if (e.type !== 'on' && e.type !== 'off') return; const k = key(e.n); if (k) k.classList.toggle('down', e.type === 'on'); const q = mkey(e.n); if (q) q.classList.toggle('down', e.type === 'on'); });
    return {
      el,
      mark(n, cls) { const k = key(n); if (k) k.classList.add(cls); const q = mkey(n); if (q) q.classList.add(cls); },
      clear(cls) { el.querySelectorAll('.' + cls).forEach(k => k.classList.remove(cls)); if (map) map.querySelectorAll('.' + cls).forEach(k => k.classList.remove(cls)); },
      finger(n, f) { const k = key(n); if (k) k.querySelector('.fn').textContent = f == null ? '' : f; },
      fingersClear() { el.querySelectorAll('.fn').forEach(x => { x.textContent = ''; }); },
      // назва на чорній клавіші (показуємо лише на тій, яку треба натиснути)
      blabel(n, t) { const k = key(n); if (k && k.classList.contains('b')) k.querySelector('.lb').textContent = t; },
      blabelsClear() { el.querySelectorAll('.k.b .lb').forEach(x => { x.textContent = ''; }); },
      flash(n, cls, ms = 400) { const k = key(n); if (!k) return; k.classList.add(cls); setTimeout(() => k.classList.remove(cls), ms); },
      destroy: off
    };
  }

  // ---------- Нотний стан ----------
  // Позиція ноти на стані: крок = лінія або проміжок. Для скрипкового ключа Мі першої (E4) - нижня лінія.
  const DIA = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // До..Сі -> ступінь (дієз - на тому ж місці)
  const dia = n => Math.floor(n / 12) * 7 + DIA[((n % 12) + 12) % 12];
  function staff(notes, clef = 'treble', cur = 0) {
    const base = clef === 'treble' ? dia(64) : dia(43); // E4 / G2 на нижній лінії
    const W = 90 + notes.length * 70, top = 40, gap = 12;
    const y = st => top + 4 * gap - (st - base) * gap / 2;
    let s = `<svg class="staff" viewBox="0 0 ${W} ${top * 2 + 4 * gap + 20}" role="img" aria-label="ноти">`;
    for (let i = 0; i < 5; i++) s += `<line x1="10" x2="${W - 10}" y1="${top + i * gap}" y2="${top + i * gap}" />`;
    s += clef === 'treble'
      ? `<text x="16" y="${top + 4 * gap + 6}" class="clef">𝄞</text>`
      : `<text x="16" y="${top + 2 * gap + 2}" class="clef bassc">𝄢</text>`;
    notes.forEach((n, i) => {
      const x = 90 + i * 70, d = dia(n), yy = y(d);
      for (let l = base - 2; l >= d; l -= 2) s += `<line class="ledger" x1="${x - 16}" x2="${x + 16}" y1="${y(l)}" y2="${y(l)}" />`;
      for (let l = base + 10; l <= d; l += 2) s += `<line class="ledger" x1="${x - 16}" x2="${x + 16}" y1="${y(l)}" y2="${y(l)}" />`;
      const acc = N.black(n) ? `<text x="${x - 26}" y="${yy + 6}" class="acc">♯</text>` : '';
      s += `${acc}<ellipse class="nh ${i < cur ? 'did' : i === cur ? 'now' : ''}" cx="${x}" cy="${yy}" rx="9" ry="6.5" transform="rotate(-20 ${x} ${yy})" />`;
    });
    return s + '</svg>';
  }

  window.UI = { $, esc, toast, go, screens, srcLinks, download, keyboard, staff };
})();
