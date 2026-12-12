// Підказка «яким пальцем» для своїх пісень (у курсі пальці записані вручну, тут програма підбирає сама).
// 1 - великий палець, 5 - мізинець. Нижче середнього До - ліва рука, від нього й вище - права.
(function (root) {
  const WHITE = [0, 0.5, 1, 1.5, 2, 3, 3.5, 4, 4.5, 5, 5.5, 6];
  const pos = n => Math.floor(n / 12) * 7 + WHITE[n % 12]; // місце клавіші, якщо рахувати білими
  const WIDE = [1, 1, 2, 2, 3, 4, 4, 5];                   // розтягнута долоня: октава, напр. До-Соль-До = 1-3-5
  // Акорд однією рукою: відстані між крайніми нотами, ноти знизу вгору, для правої руки.
  function chord(p) {
    const k = p.length;
    if (k === 2) { const d = p[1] - p[0]; return d <= 1 ? [1, 2] : d <= 2.5 ? [1, 3] : d <= 4 ? [1, 4] : [1, 5]; }
    if (k === 3) return p[2] - p[1] >= 3 ? [1, 2, 5] : [1, 3, 5];
    return k === 4 ? [1, 2, 3, 5] : [1, 2, 3, 4, 5].slice(0, k);
  }
  // Одна рука: seq - [ноти кроку, знизу вгору]. mirror - ліва рука (те саме в дзеркалі).
  function hand(seq, mirror) {
    const p = seq.map(a => a.map(n => mirror ? -pos(n) : pos(n)).sort((x, y) => x - y));
    let lo = null, width = 0;
    return p.map((a, i) => {
      if (!a.length) return [];
      let out;
      if (a.length > 1) { out = chord(a); lo = null; }
      else {
        const x = a[0];
        if (lo === null || x < lo || x > lo + width) {
          // Нове положення руки: беремо наперед стільки нот, скільки вміщається під долонею.
          let min = x, max = x;
          for (let j = i + 1; j < p.length; j++) {
            if (!p[j].length) continue;
            if (p[j].length > 1) break;
            const a2 = Math.min(min, p[j][0]), b2 = Math.max(max, p[j][0]);
            if (b2 - a2 > 7) break; min = a2; max = b2;
          }
          width = max - min <= 4 ? 4 : 7;
          // самотню низьку ноту лівою беруть мізинцем
          lo = mirror && max === min ? x - 4 : min;
        }
        const off = Math.round(x - lo);
        out = [width === 4 ? Math.min(5, off + 1) : WIDE[Math.min(7, off)]];
      }
      return mirror ? out.reverse() : out; // для лівої знову знизу вгору
    });
  }
  // Для кожного кроку - «1-3-5» у тому ж порядку, що й ноти кроку.
  // mode - яку руку вчить людина: 'both' ділимо по середньому До; 'right' - усе правою (лише зовсім низький бас,
  // нижче C3, лівою); 'left' - усе лівою.
  function forSteps(steps, mode) {
    const split = mode === 'left' ? 128 : mode === 'right' ? 48 : 60;
    const all = steps.map(x => [].concat(x));
    const L = hand(all.map(a => a.filter(n => n < split).sort((x, y) => x - y)), true);
    const R = hand(all.map(a => a.filter(n => n >= split).sort((x, y) => x - y)), false);
    return all.map((a, i) => {
      const low = a.filter(n => n < split).sort((x, y) => x - y), high = a.filter(n => n >= split).sort((x, y) => x - y);
      return a.map(n => n < split ? L[i][low.indexOf(n)] : R[i][high.indexOf(n)]).map(f => f || '').join('-');
    });
  }
  const api = { forSteps };
  if (typeof module !== 'undefined') module.exports = api; else root.Fingers = api;
})(typeof window !== 'undefined' ? window : globalThis);
