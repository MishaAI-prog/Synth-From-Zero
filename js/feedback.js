// Відгук: що не працює, що змінити, ідея. Програма складає КОРОТКИЙ текст, а подруга сама надсилає його
// (копіює або ділиться в Telegram). Нічого не відправляється автоматично і нікуди без неї.
(function () {
  const U = window.UI, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const KINDS = [['bug', '🐞 Щось не працює'], ['change', '✏️ Треба змінити'], ['idea', '💡 Ідея'], ['like', '👍 Подобається']];
  const HINT = { bug: 'Що саме не так? Напр.: «не чує ноти в уроці»', change: 'Що змінити? Напр.: «клавіші замалі»', idea: 'Що додати? Напр.: «пісню з мультика»', like: 'Що сподобалось?' };
  const PLACES = { today: 'Сьогодні', session: 'Заняття', place: 'Перевірка рівня', course: 'Курс', lesson: 'Урок', game: 'Гра', songs: 'Мої пісні', song: 'Пісня', tools: 'Метроном', synth: 'Мій синтезатор', setup: 'Налаштування синтезатора' };
  // Де вона була перед відгуком: екран і назва уроку чи пісні.
  function placeName(f) {
    if (!f || !PLACES[f.name]) return 'Загалом';
    let p = PLACES[f.name];
    try {
      if (f.name === 'lesson' && window.Course) { const l = Course.byId(f.arg); if (l) p += ' «' + l.title + '»'; }
      if (f.name === 'song' && window.SongList) { const s = SongList().find(x => String(x.id) === String(f.arg)); if (s) p += ' «' + s.name + '»'; }
      if (f.name === 'game' && f.arg && window.SongList && String(f.arg).startsWith('s-')) { const s = SongList().find(x => 's-' + x.id === f.arg); if (s) p += ' «' + s.name + '»'; }
    } catch (e) {}
    return p;
  }
  function copy(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).then(() => true, () => old(t));
    return Promise.resolve(old(t));
    function old(x) { const a = document.createElement('textarea'); a.value = x; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok; }
  }
  U.screens.feedback = el => {
    const here = placeName(U.from);
    let kind = '';
    el.innerHTML = `<p class="eyebrow">Відгук</p><h2>💬 Написати відгук</h2>
      <p class="mut">Коротко: вибери, що сталося, і напиши одне речення. Програма сама додасть, на якому екрані ти була.</p>
      <div class="card"><h3>1. Що сталося?</h3><div class="row fbk">${KINDS.map(([k, t]) => `<button data-k="${k}">${t}</button>`).join('')}</div>
      <h3>2. Де?</h3><div class="row"><select id="fbW">${[here, ...Object.values(PLACES).filter(p => p !== here), 'Загалом'].filter((v, i, a) => a.indexOf(v) === i).map(p => `<option>${esc(p)}</option>`).join('')}</select></div>
      <h3>3. Одним реченням</h3><div class="row"><input id="fbT" maxlength="160" style="flex:1;min-width:220px" placeholder="Спершу вибери, що сталося"></div><p class="mut small" id="fbN">До 160 знаків.</p></div>
      <div class="card" id="fbOut" hidden><h3>Ось що отримає твій друг</h3><p id="fbP" class="fbp"></p>
      <div class="row"><button class="main" id="fbC">📋 Скопіювати</button><button id="fbG">✈ Надіслати в Telegram</button></div>
      <p class="mut small">«Скопіювати» - потім встав (Ctrl + V) у чат з ним у будь-якому месенджері. «Telegram» відкриє Telegram, там вибери його чат. Сама програма нічого нікуди не надсилає.</p></div>`;
    const text = () => `Відгук про Synth · ${KINDS.find(k => k[0] === kind)[1]} · ${$('fbW').value} · «${$('fbT').value.trim()}» · ${new Date().toLocaleDateString('uk-UA')}`;
    const upd = () => {
      const t = $('fbT').value.trim(); $('fbN').textContent = `${t.length} / 160`;
      $('fbOut').hidden = !(kind && (t || kind === 'like'));
      if (!$('fbOut').hidden) $('fbP').textContent = text();
    };
    el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => { kind = b.dataset.k; el.querySelectorAll('[data-k]').forEach(x => x.classList.toggle('main', x === b)); $('fbT').placeholder = HINT[kind]; $('fbT').focus(); upd(); }; });
    $('fbT').oninput = upd; $('fbW').onchange = upd;
    $('fbC').onclick = () => copy(text()).then(ok => U.toast(ok ? 'Скопійовано. Встав у чат з другом (Ctrl + V).' : 'Не вдалося скопіювати. Виділи текст вище й скопіюй вручну.'));
    $('fbG').onclick = () => { const a = document.createElement('a'); a.href = 'https://t.me/share/url?url=' + encodeURIComponent(text()); a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); };
  };
})();
