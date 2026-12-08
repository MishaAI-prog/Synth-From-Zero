// «Мої пісні»: її власні пісні. Додаються з MIDI-файлу (.mid) або з готового списку SONGS нижче.
// Вбудованих пісень поки немає: список для неї буде окремий. Формат запису:
//   { id: 'unique', name: 'Назва', src: ['Звідки ноти', 'https://...'], bpm: 80, steps: 'C4 D4 E4 ...' або масив, beats: [1,1,2,...] }
(function () {
  const SONGS = [];
  const U = window.UI, St = window.Store, st = St.st, N = window.Notes, $ = U.$, esc = U.esc;
  const all = () => [...SONGS.map(s => Object.assign({ base: true }, s, { steps: N.seq(s.steps) })), ...st.songs];
  window.SongList = all;

  U.screens.songs = el => {
    const list = all();
    el.innerHTML = `<p class="eyebrow">Мої пісні</p><h2>Мої пісні</h2>
      <p class="mut">Додай пісню з MIDI-файлу (.mid): я візьму з нього ноти, і ти вчитимеш пісню кроками або в грі.</p>
      <div class="card"><div class="row">
        <label class="filebtn main">Додати пісню з MIDI-файлу<input type="file" id="mf" accept=".mid,.midi" hidden></label>
        <label class="small">Що вчити: <select id="hand"><option value="top">лише мелодію (права рука)</option><option value="all">усі ноти</option><option value="low">лише бас (ліва рука)</option></select></label></div>
        <p class="mut small">Файл лишається на цьому комп'ютері, нікуди не надсилається. Барабани з файлу не беру.</p></div>
      ${list.length ? `<ul class="songs">${list.map(s => `<li><button data-s="${esc(s.id)}" class="b2">${esc(s.name)}<small>${s.steps.length} кроків${s.base ? '' : ' · додала сама'}</small></button>${s.base ? '' : `<button class="ghost small" data-del="${esc(s.id)}">Видалити</button>`}</li>`).join('')}</ul>` : '<p class="mut">Пісень поки немає.</p>'}`;
    $('mf').onchange = async () => {
      const f = $('mf').files[0]; if (!f) return;
      try {
        const m = window.Smf.parse(new Uint8Array(await f.arrayBuffer()));
        const notes = m.notes.filter(x => N.fits(x.n));
        if (!notes.length) throw Error('У файлі немає нот, які є на CT-S300.');
        const r = window.Smf.steps(notes, $('hand').value);
        const name = (m.name || f.name.replace(/\.midi?$/i, '')).slice(0, 60);
        st.songs.push({ id: 'u' + Date.now(), name, steps: r.steps.slice(0, 2000), beats: r.beats.slice(0, 2000), bpm: Math.min(200, Math.max(40, m.bpm)) });
        St.save(); U.toast('Додано: ' + name); U.go('songs');
      } catch (e) { U.toast('Не вдалося прочитати файл: ' + e.message, 8000); }
    };
    el.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => U.go('song', b.dataset.s); });
    el.querySelectorAll('[data-del]').forEach(b => {
      let armed = false;
      b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Точно видалити?'; return; } st.songs = st.songs.filter(s => s.id !== b.dataset.del); St.st.songs = st.songs; St.save(); U.go('songs'); };
    });
  };

  // Пісня: кроки по 8 нот, зразок, гра.
  U.screens.song = (el, id) => {
    const s = all().find(x => x.id === id); if (!s) return U.go('songs');
    const parts = [];
    for (let i = 0; i < s.steps.length; i += 8) parts.push({ text: `Частина ${parts.length + 1}. Грай ноти по черзі, підсвічена клавіша - наступна.`, play: s.steps.slice(i, i + 8), beats: s.beats && s.beats.slice(i, i + 8), bpm: Math.round((s.bpm || 80) * 0.6) });
    return window.Screens.runner(el, [{ title: s.name, kicker: 'Пісня', steps: parts }], { back: 'songs', backText: 'До пісень', endTitle: 'Пісню зіграно!', finText: 'До пісень', finGo: 'songs' });
  };
})();
