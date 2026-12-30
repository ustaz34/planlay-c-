import { anchor, dates, describe as say, falls, nthDay, type Rule } from '../repeat';

const D = '2026-12-30'; // çarşamba
const list = (r: Rule, n: number, start = D) => dates(r, start, n);

test('aralıklı gün, hafta, ay ve yıl', () => {
  expect(list({ unit: 'day', every: 3 }, 3)).toEqual(['2026-12-30', '2027-01-02', '2027-01-05']);
  expect(list({ unit: 'week', every: 2, days: [1, 3] }, 4)).toEqual(['2026-12-31', '2027-01-12', '2027-01-14', '2027-01-26']);
  expect(list({ unit: 'week', every: 1 }, 2)).toEqual([D, '2027-01-06']);
  expect(list({ unit: 'month', every: 2, date: 5 }, 2)).toEqual(['2027-02-05', '2027-04-05']);
  expect(list({ unit: 'year', every: 1 }, 2)).toEqual([D, '2027-12-30']);
});
test('31 çekmeyen ayda son gün, artık olmayan yılda 28 Şubat', () => {
  expect(list({ unit: 'month', every: 1, date: 31 }, 4, '2027-01-01')).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  expect(list({ unit: 'year', every: 1 }, 5, '2028-02-29')).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29']);
});
test('ayın şu haftasının şu günü', () => {
  expect(list({ unit: 'month', every: 1, nth: { n: 1, d: 0 } }, 3)).toEqual(['2027-01-04', '2027-02-01', '2027-03-01']);
  expect(list({ unit: 'month', every: 1, nth: { n: -1, d: 4 } }, 3)).toEqual(['2027-01-29', '2027-02-26', '2027-03-26']);
});
test('bitiş: tarih dahil, sayı tam', () => {
  expect(list({ unit: 'day', every: 1, until: '2027-01-01' }, 9)).toHaveLength(3);
  const r: Rule = { unit: 'week', every: 1, days: [1, 3], count: 3 };
  expect(list(r, 9)).toEqual(['2026-12-31', '2027-01-05', '2027-01-07']);
  expect(falls(r, D, '2027-01-07')).toBe(true);
  expect(falls(r, D, '2027-01-12')).toBe(false);
});
test('falls ile dates aynı günleri söyler', () => {
  const rules: Rule[] = [{ unit: 'day', every: 4 }, { unit: 'week', every: 3, days: [0, 5, 6] }, { unit: 'month', every: 1, date: 30 }, { unit: 'month', every: 2, nth: { n: 4, d: 2 } }, { unit: 'year', every: 1 }, { unit: 'day', every: 7, count: 5 }, { unit: 'week', every: 1, until: '2027-06-01' }];
  for (const r of rules) {
    const want = new Set(dates(r, D, 900).filter((d) => d <= '2028-12-31'));
    const got = [];
    for (let d = new Date(2026, 11, 1, 12); d.getFullYear() < 2029; d.setDate(d.getDate() + 1)) {
      const s = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (falls(r, D, s)) got.push(s);
    }
    expect(got).toEqual([...want]);
  }
});
test('başlangıç kurala uyan ilk güne kayar', () => {
  expect(anchor({ unit: 'week', every: 2, days: [0] }, D)).toBe('2027-01-11');
  expect(anchor({ unit: 'month', every: 1, date: 5 }, D)).toBe('2027-01-05');
});
test('düz cümle', () => {
  expect(say(null, D)).toBe('Tekrar yok');
  expect(say({ unit: 'week', every: 2, days: [3, 1] }, D)).toBe('2 haftada bir salı ve perşembe');
  expect(say({ unit: 'week', every: 1, days: [0, 1, 2, 3, 4] }, D)).toBe('Hafta içi her gün');
  expect(say({ unit: 'week', every: 1, days: [0, 2, 4] }, D)).toBe('Her pazartesi, çarşamba ve cuma');
  expect(say({ unit: 'month', every: 1, date: 5 }, D)).toBe("Her ayın 5'i");
  expect(say({ unit: 'month', every: 3, nth: { n: 2, d: 1 } }, D)).toBe('3 ayda bir, ayın ikinci salısı');
  expect(say({ unit: 'year', every: 1, until: '2030-01-01' }, D)).toBe('Her yıl 30 Aralık, son gün 1 Ocak 2030');
  expect([1, 2, 3, 6, 9, 10, 20, 23, 30, 31].map(nthDay)).toEqual(["1'i", "2'si", "3'ü", "6'sı", "9'u", "10'u", "20'si", "23'ü", "30'u", "31'i"]);
});
