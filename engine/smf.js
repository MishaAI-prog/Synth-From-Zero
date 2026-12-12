// Ноти, зіграні на синтезаторі, перетворюємо на кроки для навчання.
(function (root) {
  // Перетворюємо ноти на кроки для навчання: ноти, що починаються майже разом, - один акорд.
  // hand: 'all' | 'top' (лише найвища нота - мелодія) | 'low' (лише найнижча).
  function steps(notes, hand = 'all', tracks) {
    const src = tracks ? notes.filter(x => tracks.includes(x.tr)) : notes;
    const groups = [];
    for (const x of src) { const g = groups[groups.length - 1]; if (g && x.t - g.t < 0.08) g.n.push(x.n); else groups.push({ t: x.t, n: [x.n] }); }
    const out = groups.map(g => { const s = [...new Set(g.n)].sort((a, c) => a - c); return hand === 'top' ? [s[s.length - 1]] : hand === 'low' ? [s[0]] : s; });
    const beats = groups.map((g, i) => i + 1 < groups.length ? Math.max(0.25, Math.round((groups[i + 1].t - g.t) * 4) / 4) : 1);
    return { steps: out.map(s => s.length === 1 ? s[0] : s), beats };
  }
  const api = { steps };
  if (typeof module !== 'undefined') module.exports = api; else root.Smf = api;
})(typeof window !== 'undefined' ? window : globalThis);
