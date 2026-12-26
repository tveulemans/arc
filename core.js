/* Pure functions: parsing, merging and the trend line. Tested without a browser. */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const dayNum = (d) => Math.round(Date.parse(d + 'T00:00:00Z') / DAY);
  /* Accepts "80.4" or "80,4". Returns null when it is not a plausible weight in kg. */
  function parseKg(s) {
    const t = String(s).trim().replace(',', '.');
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
    const n = Number(t);
    return n >= 20 && n <= 400 ? n : null;
  }
  /* data: { "YYYY-MM-DD": { kg: number|null, t: ms } }; kg null marks a deleted day. */
  function readings(data) {
    return Object.keys(data).filter((d) => data[d] && typeof data[d].kg === 'number').sort()
      .map((d) => ({ d, day: dayNum(d), kg: data[d].kg }));
  }
  /* Exponential moving average. alpha is the weight of one day; gaps count as elapsed days.
   * With fair set, weights are divided by their total, so the first reading does not dominate. */
  function trend(list, alpha = 0.25, fair = true) {
    let sum = 0, weight = 0, v = null, last = 0;
    return list.map((r) => {
      const keep = Math.pow(1 - alpha, r.day - last);
      if (fair) {
        sum = sum * keep + r.kg;
        weight = weight * keep + 1;
        v = sum / weight;
      } else v = v === null ? r.kg : v + (r.kg - v) * (1 - keep);
      last = r.day;
      return Object.assign({ trend: v }, r);
    });
  }
  /* Newest change wins for each day. */
  function merge(a, b) {
    const out = {};
    for (const src of [a || {}, b || {}]) {
      for (const d in src) {
        const x = out[d], y = src[d];
        if (!x || y.t > x.t || (y.t === x.t && String(y.kg) > String(x.kg))) out[d] = { kg: y.kg, t: y.t };
      }
    }
    return out;
  }
  const same = (a, b) => {
    const s = (o) => JSON.stringify(Object.keys(o || {}).sort().map((d) => [d, o[d].kg, o[d].t]));
    return s(a) === s(b);
  };
  /* Round axis steps that enclose the values, with at most five intervals. */
  function ticks(min, max) {
    for (const step of [0.5, 1, 2, 5, 10, 20, 50, 100]) {
      const lo = Math.floor((min - 0.2) / step) * step, hi = Math.ceil((max + 0.2) / step) * step;
      const n = Math.round((hi - lo) / step);
      if (n <= 5) return Array.from({ length: n + 1 }, (_, i) => lo + i * step);
    }
    return [min, max];
  }
  /* SVG path for [x, y] points (x rising): a natural cubic spline. It passes through every point,
   * with no corners and no sudden change of bend. Uneven gaps between points are allowed. */
  function curve(p) {
    if (!p.length) return '';
    let d = 'M' + p[0][0] + ' ' + p[0][1];
    const n = p.length;
    if (n < 2) return d;
    const h = [], slope = [];
    for (let i = 0; i < n - 1; i++) {
      h.push(p[i + 1][0] - p[i][0]);
      slope.push((p[i + 1][1] - p[i][1]) / h[i]);
    }
    /* Second derivatives at the points, zero at both ends (tridiagonal system). */
    const bend = new Array(n).fill(0), diag = [], rhs = [];
    for (let i = 1; i < n - 1; i++) {
      const w = i > 1 ? h[i - 1] / diag[i - 1] : 0;
      diag[i] = 2 * (h[i - 1] + h[i]) - w * h[i - 1];
      rhs[i] = 6 * (slope[i] - slope[i - 1]) - w * (rhs[i - 1] || 0);
    }
    for (let i = n - 2; i > 0; i--) bend[i] = (rhs[i] - h[i] * bend[i + 1]) / diag[i];
    for (let i = 0; i < n - 1; i++) {
      const third = h[i] / 3;
      const out = slope[i] - h[i] * (2 * bend[i] + bend[i + 1]) / 6;
      const into = slope[i] + h[i] * (bend[i] + 2 * bend[i + 1]) / 6;
      d += 'C' + (p[i][0] + third) + ' ' + (p[i][1] + out * third) + ' ' + (p[i + 1][0] - third) + ' ' + (p[i + 1][1] - into * third) + ' ' + p[i + 1][0] + ' ' + p[i + 1][1];
    }
    return d;
  }
  const api = { curve, ticks, dayNum, parseKg, readings, trend, merge, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ArcCore = api;
})(typeof self !== 'undefined' ? self : this);
