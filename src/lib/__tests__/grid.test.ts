import { dayAt, monthCell, rowOf, weekCol, yearTick } from '../grid';
import { weekday } from '../dates';

const W = 358, D = '2026-12-30';
test('parmağın altındaki gün, çizilen hücrenin günüdür', () => {
  for (const d of ['2026-12-01', '2026-12-13', '2026-12-31']) {
    const c = monthCell(W, rowOf(d), weekday(d));
    expect(dayAt(2, c.x + c.w / 2, c.y + c.h / 2, W, D)).toBe(d);
  }
  for (const [d, m, n] of [['2026-02-28', 1, 28], ['2026-06-15', 5, 15]] as const) {
    const k = yearTick(W, m, n);
    expect(dayAt(3, k.x + k.w / 2, k.y + 5, W, D)).toBe(d);
  }
  const c = weekCol(W, 6);
  expect(dayAt(1, c.x + 5, 100, W, D)).toBe('2027-01-03');
});
test('boş hücre ve kenar, ayın içinde kalır', () => {
  expect(dayAt(2, 0, 0, W, D)).toBe('2026-12-01');
  expect(dayAt(2, 9999, 9999, W, D)).toBe('2026-12-31');
  expect(dayAt(3, 9999, 14 + 28 * 1.5, W, D)).toBe('2026-02-28');
  expect(dayAt(0, 10, 10, W, D)).toBe(D);
});
