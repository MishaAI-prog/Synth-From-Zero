// «Як налаштувати синтезатор»: покрокова підказка для CT-S300 і налаштування до кожної пісні.
// Усе тут лише підказка: програма в синтезатор нічого не надсилає, кнопки натискає людина.
// Кнопки, номери тембрів і сторінки взято з інструкції Casio CT-S300 (англійська, стор. EN-7…EN-15, EN-25, EN-34, EN-40).
(function () {
  const U = window.UI, C = window.Course, St = window.Store, st = St.st, $ = U.$, esc = U.esc;
  // Тембри з таблиці «Tone List» (EN-40). Лише ті, номер яких у таблиці надруковано прямо поруч із назвою.
  const TONES = [
    [1, 'STEREO GRAND PIANO', 'фортепіано (звичайний звук після ввімкнення)'],
    [4, 'MODERN PIANO', 'яскравіше фортепіано'],
    [15, 'ELEC.PIANO', 'електропіаніно, м\'яке'],
    [16, 'FM E.PIANO', 'електропіаніно, «скляне»'],
    [13, 'HARPSICHORD', 'клавесин, старовинний «бароковий» звук'],
    [38, 'MUSIC BOX 1', 'музична скринька'],
    [51, 'ROCK ORGAN 1', 'рок-орган'],
    [56, 'CHURCH ORGAN 1', 'церковний орган, похмурий і великий'],
    [59, 'THEATER ORGAN', 'театральний орган'],
    [65, 'NYLON STR.GUITAR', 'класична гітара (нейлон)'],
    [66, 'STEEL STR.GUITAR', 'акустична гітара (металеві струни)'],
    [69, 'JAZZ GUITAR', 'джаз-гітара'],
    [71, 'CLEAN GUITAR 1', 'електрогітара, чистий звук'],
    [73, 'MUTE GUITAR', 'електрогітара, приглушена долонею'],
    [74, 'OVERDRIVE GUITAR', 'рок: легкий перегруз'],
    [75, 'DISTORTION GUITAR', 'метал: сильний перегруз'],
    [76, 'POWER DIST.GUITAR', 'метал: ще важчий перегруз'],
    [77, 'FEEDBACK GUITAR', 'перегруз із «завиванням»'],
    [78, 'DIST.GUITAR & BASS', 'метал-гітара разом із басом'],
    [85, 'SQUARE SYNTH-BASS', 'синтезаторний бас (для лівої руки)'],
    [101, 'STRINGS', 'струнні (скрипки)'],
    [117, 'SYNTH-VOICE PAD', 'хор-«подушка»'],
    [166, 'SQUARE LEAD 1', 'синтезатор для мелодії, різкий'],
    [176, 'SINE LEAD', 'синтезатор для мелодії, м\'який'],
    [203, 'FANTASY 1', 'казковий синтезатор'],
    [207, 'SINE PAD', 'м\'яка «подушка» для акордів'],
    [221, 'HALO PAD', 'просторова «подушка» для акордів']
  ];
  const toneTxt = n => { const t = TONES.find(x => x[0] === n); return String(n).padStart(3, '0') + (t ? ' ' + t[1] : ''); };
  const src = () => `<p class="src small mut">Джерело: ${U.srcLinks(C.SRC, ['casioOps'])}</p>`;
  const blank = () => ({ tone: 1, sus: false, bpm: 0, note: '' });
  const get = id => Object.assign(blank(), st.setups[id] || {});

  // Коротка картка «перед грою» для пісні.
  function card(id, def) {
    const s = Object.assign(blank(), def || {}, st.setups[id] || {});
    return `<div class="card"><h3>Перед грою: налаштуй синтезатор</h3>
      <ol class="howto">
        <li><div>Натисни <b>HOME</b>, покрути <b>колесо</b> (або кнопки <b>–</b> / <b>+</b>) до тембру <b>${esc(toneTxt(s.tone))}</b>.${s.tone === 1 ? ' Швидко: <b>–</b> і <b>+</b> разом.' : ''}</div></li>
        <li><div><b>SUSTAIN</b>: ${s.sus ? 'увімкни (угорі екрана з\'явиться «SUS»)' : 'вимкнено (на екрані немає «SUS»; якщо є - натисни SUSTAIN ще раз)'}.</div></li>
        ${s.bpm ? `<li><div>Якщо граєш із метрономом синтезатора: <b>TEMPO</b>, колесом постав <b>${s.bpm}</b>.</div></li>` : ''}
        <li><div>Гучність: кнопки <b>VOLUME + / –</b>.</div></li>
      </ol>
      ${s.note ? `<p><b>Нотатка:</b> ${esc(s.note)}</p>` : ''}
      <p class="mut small">Після вимкнення синтезатор забуває тембр і темп. Щоб не налаштовувати щоразу, збережи все в <b>MY SETUP</b> (як - у «Як налаштувати синтезатор»).</p></div>`;
  }

  // Форма налаштувань пісні (зберігається лише на цьому пристрої).
  function form(box, id, def, onSave) {
    const s = Object.assign(blank(), def || {}, st.setups[id] || {});
    box.innerHTML = `<div class="card"><h3>Мої налаштування для цієї пісні</h3>
      <div class="row"><label>Тембр: <select id="suT">${TONES.map(t => `<option value="${t[0]}" ${t[0] === s.tone ? 'selected' : ''}>${toneTxt(t[0])} - ${esc(t[2])}</option>`).join('')}<option value="0" ${TONES.some(t => t[0] === s.tone) ? '' : 'selected'}>інший номер…</option></select></label>
        <label id="suNL" ${TONES.some(t => t[0] === s.tone) ? 'hidden' : ''}>номер (1-400): <input id="suN" type="number" min="1" max="400" value="${s.tone}" style="width:5em"></label></div>
      <div class="row"><label class="chk"><input type="checkbox" id="suS" ${s.sus ? 'checked' : ''}> SUSTAIN (ноти тягнуться довше)</label>
        <label>Темп для метронома синтезатора: <input id="suB" type="number" min="0" max="255" value="${s.bpm || ''}" placeholder="—" style="width:5em"></label></div>
      <div class="row"><label style="flex:1">Нотатка: <input id="suO" maxlength="120" value="${esc(s.note)}" placeholder="напр. ліва рука октавою нижче" style="width:100%"></label></div>
      <div class="row"><button class="main" id="suSave">Зберегти</button><span class="mut small">Усі 400 тембрів - у таблиці «Tone List» в інструкції (стор. EN-40).</span></div></div>`;
    $('suT').onchange = () => { $('suNL').hidden = $('suT').value !== '0'; };
    $('suSave').onclick = () => {
      let tone = +$('suT').value || Math.round(+$('suN').value);
      if (!(tone >= 1 && tone <= 400)) { U.toast('Номер тембру - від 1 до 400.'); return; }
      const bpm = Math.round(+$('suB').value) || 0;
      st.setups[id] = { tone, sus: $('suS').checked, bpm: bpm >= 20 && bpm <= 255 ? bpm : 0, note: $('suO').value.trim().slice(0, 120) };
      St.save(); U.toast('Збережено.'); if (onSave) onSave();
    };
  }

  // Повна сторінка-підказка.
  U.screens.setup = el => {
    el.innerHTML = `<p class="eyebrow">Мій синтезатор</p><h2>Як налаштувати синтезатор</h2>
      <p class="mut">Тут - які кнопки натискати на CT-S300. Програма лише підказує: сама вона в синтезаторі нічого не змінює.</p>
      <div class="card"><h3>Головне</h3><ul>
        <li>Усі кнопки працюють однаково: <b>колесо</b> (або <b>–</b> / <b>+</b>) змінює число, а <b>–</b> і <b>+</b> разом повертають звичайне значення.</li>
        <li><b>HOME</b> - головний екран, де вибирають тембр. Звідти починаються майже всі налаштування.</li>
        <li>Після <b>вимкнення</b> синтезатор повертає тембр, темп та інше як було. Тому «зламати» щось назавжди складно.</li></ul>${src()}</div>
      <div class="card"><h3>1. Вибрати тембр (звук інструмента)</h3>
        <ol class="howto"><li><div>Натисни <b>HOME</b>.</div></li><li><div>Крути <b>колесо</b> або натискай <b>–</b> / <b>+</b>. На екрані видно номер і назву тембру.</div></li><li><div>Назад до фортепіано (тембр 001): <b>–</b> і <b>+</b> разом.</div></li></ol>
        <p>Тембри, які пасують до сучасних пісень (органи й гітари - теж тут):</p>
        <table class="tones">${TONES.map(t => `<tr><td><b>${String(t[0]).padStart(3, '0')}</b></td><td>${esc(t[1])}</td><td class="mut">${esc(t[2])}</td></tr>`).join('')}</table>
        <p class="mut small">Порада: мелодію грай тембром «LEAD» або фортепіано, а повільні акорди - тембром «PAD».</p>${src()}</div>
      <div class="card"><h3>Звук гітари в навушниках: чистий, рок, метал</h3>
        <ol class="howto"><li><div>Зменш гучність (<b>VOLUME –</b>) і встав навушники в гніздо <b>PHONES/OUTPUT</b> ззаду (мініджек 3,5 мм). Динаміки синтезатора замовкнуть, звук піде тільки в навушники. Якщо штекер великий (6,3 мм) - потрібен перехідник.</div></li>
          <li><div><b>HOME</b>, колесом вибери тембр: <b>071</b> - чистий звук, <b>074</b> - рок (легкий перегруз), <b>075</b> або <b>076</b> - метал, <b>078</b> - метал разом із басом, <b>073</b> - приглушені струни для рифів, <b>065</b> / <b>066</b> - акустика.</div></li>
          <li><div>Колесом <b>PITCH BEND</b> зліва можна «підтягувати» ноту, як гітаристи тягнуть струну (інструкція, стор. EN-12).</div></li>
          <li><div>Простір звуку: <b>FUNCTION</b> → «Reverb» → <b>Hall</b> або <b>Stadium</b> - звучить як на сцені.</div></li></ol>
        <p class="mut small">Чесно: це гітара, зіграна клавішами, а не справжній комбік. На перегрузі (074-078) краще грати по одній-дві ноти: рифи й соло звучать добре, а великі акорди - «каша». Окремих ефектів (дисторшн-педалі, вау) у CT-S300 немає; перегруз уже вбудований у тембр.</p>${src()}</div>
      <div class="card"><h3>2. Гучність, SUSTAIN, луна</h3><ul>
        <li><b>Гучність:</b> кнопки <b>VOLUME + / –</b> (від 0 до 10).</li>
        <li><b>SUSTAIN:</b> кнопка <b>SUSTAIN</b>. Ноти тягнуться довше, угорі екрана - «SUS». Ще раз - вимкнути.</li>
        <li><b>Луна (Reverb):</b> <b>FUNCTION</b> → кнопками-стрілками вибери «Reverb» → колесом тип (Room, Hall, Stadium або Off) → <b>FUNCTION</b>, щоб вийти.</li></ul>${src()}</div>
      <div class="card"><h3>3. Метроном і темп на синтезаторі</h3>
        <ol class="howto"><li><div><b>HOME</b>, потім кнопка <b>Старт/Стоп</b> (в інструкції вона позначена значком) - метроном пішов.</div></li><li><div><b>TEMPO</b> → колесом швидкість (від 20 до 255). <b>–</b> і <b>+</b> разом - звичайний темп.</div></li><li><div>Ще раз <b>Старт/Стоп</b> - метроном зупиниться.</div></li></ol>
        <p class="mut small">Якщо раптом грає ритм (барабани) - зупини його тією самою кнопкою <b>Старт/Стоп</b> і натисни <b>HOME</b>. Метроном є й у програмі («Метроном»), там його чути з колонок комп'ютера чи телефона.</p>${src()}</div>
      <div class="card"><h3>4. Зберегти свої налаштування (MY SETUP)</h3>
        <ol class="howto"><li><div>Налаштуй тембр, темп, SUSTAIN як треба.</div></li><li><div><b>MY SETUP</b> → <b>SAVE</b> → <b>YES</b> → коли з'явиться «Complete», <b>OK</b>.</div></li><li><div>Повернути збережене: <b>MY SETUP</b> → <b>LOAD</b> → <b>YES</b> → <b>OK</b>.</div></li></ol>
        <p class="mut small">Щоб збережене вмикалося само разом із синтезатором: <b>FUNCTION</b> → «PowerOnMySetup» → колесом «On» → <b>FUNCTION</b>.</p>${src()}</div>
      <div class="card warn-card"><h3>5. Щоб програма чула правильні ноти</h3>
        <p>Ці налаштування синтезатор <b>пам'ятає навіть після вимкнення</b>. Якщо програма плутає октаву або не бачить «тихо / голосно», перевір їх: <b>FUNCTION</b> → кнопками-стрілками до пункту → колесом значення → <b>FUNCTION</b>.</p>
        <ul><li><b>MIDIOutOctShift</b> - має бути <b>0</b>. Інакше програма бачить ноти на октаву (чи більше) вище або нижче.</li>
        <li><b>MIDIOutVelocity</b> - має бути <b>Off</b>. Якщо там число, синтезатор передає всі ноти з однаковою силою, і урок «Тихо і голосно» не вийде.</li>
        <li><b>Transpose</b> - краще <b>0</b>, щоб звук збігався з нотами на екрані.</li>
        <li><b>Touch Response</b> - <b>Normal</b> (звичайна чутливість до натиску). Off - усі ноти однаково гучні.</li></ul>
        <p class="mut small">Чи змінює Transpose ноти, які бачить програма, в інструкції не сказано: це не перевірено.</p>${src()}</div>
      <div class="card"><h3>6. Повернути все як було</h3><ul>
        <li>Найпростіше: <b>вимкнути й увімкнути</b> синтезатор (тримай кнопку живлення, поки екран не згасне). Тембр, темп і більшість налаштувань повернуться.</li>
        <li>Усе до заводського стану, зокрема те, що пам'ятається після вимкнення: <b>FUNCTION</b> → «Initialize». Роби це лише тоді, коли інше не допомогло.</li></ul>${src()}</div>
      <div class="row"><button class="ghost" id="suBack">До «Мій синтезатор»</button><button class="ghost" id="suSongs">До пісень</button></div>`;
    $('suBack').onclick = () => U.go('synth'); $('suSongs').onclick = () => U.go('songs');
  };

  window.Setup = { TONES, card, form, get, toneTxt };
})();
