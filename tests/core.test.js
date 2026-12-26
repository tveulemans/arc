const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');

test('parses comma and point, rejects nonsense', () => {
  assert.strictEqual(C.parseKg('70,5'), 70.5);
  assert.strictEqual(C.parseKg('70.5'), 70.5);
  for (const s of ['', 'abc', '7', '999', '70.555']) assert.strictEqual(C.parseKg(s), null);
});
test('plain trend moves by alpha a day and allows for gaps', () => {
  const t = C.trend(C.readings({ '2026-01-01': { kg: 100, t: 1 }, '2026-01-02': { kg: 90, t: 1 }, '2026-01-04': { kg: 99, t: 1 } }), 0.1, false);
  assert.ok(Math.abs(t[1].trend - 99) < 1e-9);
  assert.ok(Math.abs(t[2].trend - 99) < 1e-9);
});
test('merge keeps the newest change, including a deletion', () => {
  const a = { '2026-01-01': { kg: 80, t: 1 } }, b = { '2026-01-01': { kg: null, t: 2 } };
  assert.strictEqual(C.merge(a, b)['2026-01-01'].kg, null);
  assert.ok(C.same(C.merge(a, b), C.merge(b, a)));
  assert.strictEqual(C.readings(C.merge(a, b)).length, 0);
});
test('axis steps are round and enclose the values', () => {
  assert.deepStrictEqual(C.ticks(85.5, 85.5), [85, 85.5, 86]);
  const t = C.ticks(69.4, 71.3);
  assert.deepStrictEqual(t, [69, 69.5, 70, 70.5, 71, 71.5]);
  const wide = C.ticks(70, 95);
  assert.ok(wide[0] <= 70 && wide[wide.length - 1] >= 95 && wide.length <= 6);
});
test('fair weighting keeps the trend nearer the newer of two readings', () => {
  const list = C.readings({ '2026-01-01': { kg: 86, t: 1 }, '2026-01-02': { kg: 85, t: 1 } });
  assert.ok(Math.abs(C.trend(list)[1].trend - 85.4286) < 1e-3);
  assert.ok(Math.abs(C.trend(list, 0.25, false)[1].trend - 85.75) < 1e-9);
});
test('curve passes through every point and has no corners, even with gaps', () => {
  const given = [[0, 10], [1, 0], [6, 8], [7, 5], [15, 6]];
  const d = C.curve(given);
  const n = d.slice(1).split(/[C ]/).map(Number);
  const pts = n.reduce((a, v, i) => (i % 2 ? a : a.concat([[v, n[i + 1]]])), []);
  given.forEach((g, i) => assert.deepStrictEqual(pts[i * 3], g));
  const slope = (a, b) => (b[1] - a[1]) / (b[0] - a[0]);
  for (let i = 3; i < pts.length - 1; i += 3) assert.ok(Math.abs(slope(pts[i - 1], pts[i]) - slope(pts[i], pts[i + 1])) < 1e-9);
  assert.strictEqual(C.curve([[1, 2]]), 'M1 2');
  assert.ok(!C.curve([[0, 1], [2, 3]]).includes('NaN'));
});
