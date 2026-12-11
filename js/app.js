// Запуск: меню, смуга слуху, тема, повний екран, оновлення.
(function () {
  const M = window.Midi, St = window.Store, st = St.st, U = window.UI, $ = U.$;
  const host = window.chrome && window.chrome.webview;
  // смуга слуху
  const txt = () => M.test ? 'Тестовий режим: грай мишкою або клавіатурою комп\'ютера. Нічого не зараховується.' : {
    off: 'Слух вимкнено: я не чую синтезатор', asking: 'Питаю дозвіл слухати MIDI…',
    ok: 'Чую: ' + M.names().join(', ') + '. Грай!', none: 'Синтезатора не бачу. Під\'єднай USB-кабель і ввімкни його.',
    denied: 'Доступ до MIDI заборонено. Натисни «Увімкнути слух» ще раз.', nosupport: 'Цей браузер не вміє слухати MIDI. Відкрий програму в Chrome (не всередині Telegram чи Viber).'
  }[M.status];
  M.ui.state = () => {
    $('earT').textContent = txt();
    const on = M.status === 'ok';
    document.body.classList.toggle('hear', on); document.body.classList.toggle('testing', M.test);
    $('mic').hidden = on; $('tstB').classList.toggle('on', M.test); $('tstB').textContent = M.test ? 'Вимкнути тест' : 'Тестовий режим';
    if (M.ui.state2) M.ui.state2();
    inapp();
  };
  // Посилання відкрилося всередині Telegram, Viber тощо: їхні вбудовані браузери не дають слухати MIDI
  // (немає взагалі або «доступ заборонено»). Тоді пропонуємо відкрити в Chrome. На Android - кнопкою.
  function inapp() {
    const android = /Android/i.test(navigator.userAgent);
    const bad = !host && !M.test && (!navigator.requestMIDIAccess || M.status === 'nosupport' || (M.status === 'denied' && android));
    const el = $('inapp'); el.hidden = !bad; if (!bad) return;
    const url = location.origin + location.pathname;
    el.innerHTML = `<b>Тут я не чую синтезатор.</b> Схоже, посилання відкрилося всередині Telegram, Viber чи іншої програми, а там слухати MIDI не можна. Відкрий програму в <b>Chrome</b>.
      ${android ? `<div class="row"><a class="filebtn main" href="intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end">Відкрити в Chrome</a></div>` : ''}
      <p class="small">Або натисни «⋮» угорі → «Відкрити в браузері». Якщо ти вже в Chrome і натиснула «Блокувати», дозволь MIDI: значок ліворуч від адреси → «Дозволи».</p>
      <p class="small mut">Посилання: ${U.esc(url)}</p>`;
  }
  M.listen(e => { if (e.type === 'on') { const l = document.querySelector('.ear .led'); l.classList.add('blink'); setTimeout(() => l.classList.remove('blink'), 120); } });
  $('mic').onclick = () => M.start();
  $('tstB').onclick = () => { M.setTest(!M.test); U.toast(M.test ? 'Тестовий режим увімкнено. Нічого не зараховується.' : 'Тестовий режим вимкнено.'); U.go('today'); };
  M.ui.state();
  // Якщо раніше слух уже вмикали - вмикаємо одразу (у вікні програми дозвіл не питається).
  if (host || st.seen) M.start();

  document.querySelectorAll('nav [data-go]').forEach(b => { b.onclick = () => U.go(b.dataset.go); });
  $('menuB').onclick = () => document.body.classList.toggle('menu');
  const look = () => { document.documentElement.dataset.theme = st.theme; $('themeB').lastElementChild.textContent = st.theme === 'dark' ? 'Світла тема' : 'Темна тема'; };
  $('themeB').onclick = () => { st.theme = st.theme === 'dark' ? 'light' : 'dark'; St.save(); look(); };
  look();

  $('helpB').onclick = () => { $('help').showModal(); $('help').scrollTop = 0; };
  $('helpX').onclick = () => $('help').close();
  $('help').addEventListener('close', () => { if (!st.seen) { st.seen = true; St.save(); M.start(); } });
  // що нового
  const N = window.News || [];
  const li = a => a.map(t => `<li>${U.esc(t)}</li>`).join('');
  const drawNews = fresh => {
    let k = fresh ? N.findIndex(n => n.id === st.newsSeen) : -1; if (k < 1) k = Math.min(3, N.length);
    const one = n => `<section class="news"><h3>${U.esc(n.date)}</h3>${n.added.length ? `<p class="small mut">Нове</p><ul>${li(n.added)}</ul>` : ''}${n.fixed.length ? `<p class="small mut">Виправлено</p><ul>${li(n.fixed)}</ul>` : ''}</section>`;
    $('newsL').innerHTML = N.slice(0, k).map(one).join('');
  };
  const openNews = fresh => { drawNews(fresh === true); $('news').showModal(); $('news').scrollTop = 0; };
  $('fbB').onclick = () => U.go('feedback');
  $('newsB').onclick = () => openNews(false);
  $('newsC').onclick = () => $('news').close();
  $('newsX').onclick = () => $('news').close();
  $('news').addEventListener('close', () => { if (N[0] && st.newsSeen !== N[0].id) { st.newsSeen = N[0].id; St.save(); } });

  // оновлення (лише у вікні програми Synth.exe)
  const updText = { busy: 'Перевіряю…', updated: 'Нову версію завантажено. Натисни «Оновити зараз».', latest: 'У тебе найновіша версія.', offline: 'Не вдалося перевірити: немає інтернету або GitHub не відповідає.', dev: 'Це копія розробника: вона оновлюється не тут.' };
  let updState = '', asked = false;
  const paint = () => { const m = $('updS'); m.lastElementChild.textContent = { busy: 'Перевіряю…', updated: 'Оновити зараз', latest: 'Найновіша версія ✓', offline: 'Немає інтернету', dev: 'Копія розробника' }[updState] || 'Перевірити оновлення'; m.classList.toggle('hot', updState === 'updated'); m.disabled = updState === 'busy'; };
  const updNow = () => { St.save(); St.flush(); setTimeout(() => location.reload(), 300); };
  if (host) {
    document.body.classList.add('host');
    $('closeB').hidden = $('quitB').hidden = false;
    $('closeB').onclick = $('quitB').onclick = () => { St.save(); St.flush(); setTimeout(() => host.postMessage('quit'), 200); };
    $('updS').onclick = () => { if (updState === 'updated') return updNow(); asked = true; updState = 'busy'; paint(); host.postMessage('check'); };
    host.addEventListener('message', e => {
      if (e.data === 'updated') { updState = 'updated'; paint(); asked = false; return U.toast('Вийшло оновлення, його вже завантажено. Натисни «Оновити зараз» у меню зліва (або F5).', 15000); }
      if (e.data === 'latest' || e.data === 'offline' || e.data === 'dev') { updState = e.data; paint(); if (asked) U.toast(updText[e.data], 6000); asked = false; return; }
      if (e.data === 'full-on' || e.data === 'full-off') document.body.classList.toggle('full', e.data === 'full-on'), $('fullB').lastElementChild.textContent = e.data === 'full-on' ? 'Вийти з повного екрана (F11)' : 'На весь екран (F11)';
    });
  } else $('updS').hidden = true;
  $('fullB').onclick = () => { if (host) host.postMessage('full'); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); };
  addEventListener('keydown', e => { if (e.key === 'F11') { e.preventDefault(); $('fullB').click(); } });

  // Екран не гасне, поки програма відкрита й видима (корисно на телефоні). Коли програму сховати чи закрити, телефон знову керує екраном сам.
  let lock = null;
  const keepAwake = async () => { if (!('wakeLock' in navigator) || document.hidden || lock) return; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (e) {} };
  document.addEventListener('visibilitychange', keepAwake);
  addEventListener('pointerdown', keepAwake, { passive: true });
  keepAwake();
  // У браузері просимо не стирати дані програми самостійно (коли мало місця). Якщо людина сама очистить дані браузера - вони все одно зникнуть.
  if (!host && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  U.go('today');
  if (!st.seen) { $('help').showModal(); if (N[0]) { st.newsSeen = N[0].id; St.save(); } }
  else if (N[0] && st.newsSeen !== N[0].id) openNews(true);
})();
