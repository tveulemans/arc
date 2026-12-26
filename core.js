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
  /* SVG path through [x, y] points (x rising): a monotone cubic, so the curve never overshoots them. */
  function curve(p) {
    if (!p.length) return '';
    const s = [];
    for (let i = 1; i < p.length; i++) s.push((p[i][1] - p[i - 1][1]) / (p[i][0] - p[i - 1][0] || 1));
    const m = p.map((_, i) => {
      const a = i ? s[i - 1] : s[0], b = i < s.length ? s[i] : s[s.length - 1];
      return a * b > 0 ? 2 * a * b / (a + b) : 0;
    });
    let d = 'M' + p[0][0] + ' ' + p[0][1];
    for (let i = 1; i < p.length; i++) {
      const h = (p[i][0] - p[i - 1][0]) / 3;
      d += 'C' + (p[i - 1][0] + h) + ' ' + (p[i - 1][1] + m[i - 1] * h) + ' ' + (p[i][0] - h) + ' ' + (p[i][1] - m[i] * h) + ' ' + p[i][0] + ' ' + p[i][1];
    }
    return d;
  }
  const api = { curve, ticks, dayNum, parseKg, readings, trend, merge, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ArcCore = api;
})(typeof self !== 'undefined' ? self : this);
