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
  /* Exponential smoothing that allows for gaps: each elapsed day closes 10% of the distance. */
  function trend(list) {
    let v = null, last = 0;
    return list.map((r) => {
      v = v === null ? r.kg : v + (r.kg - v) * (1 - Math.pow(0.9, r.day - last));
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
  const api = { ticks, dayNum, parseKg, readings, trend, merge, same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ArcCore = api;
})(typeof self !== 'undefined' ? self : this);
