const test = require('node:test');
const assert = require('node:assert');
const C = require('../core.js');

test('parses comma and point, rejects nonsense', () => {
  assert.strictEqual(C.parseKg('70,5'), 70.5);
  assert.strictEqual(C.parseKg('70.5'), 70.5);
  for (const s of ['', 'abc', '7', '999', '70.555']) assert.strictEqual(C.parseKg(s), null);
});
test('trend moves 10% a day and allows for gaps', () => {
  const t = C.trend(C.readings({ '2026-01-01': { kg: 100, t: 1 }, '2026-01-02': { kg: 90, t: 1 }, '2026-01-04': { kg: 99, t: 1 } }));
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
