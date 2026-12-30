import { addDays, addMonths, clock, dayName, diffDays, dur, weekNo, weekOf, weekday } from '../dates';
import { elapsed, extend, focusMs, isOver, MIN, pause, plan, resume, skip, total, where, type Session } from '../session';

describe('dates', () => {
  test('ay ve yıl geçişleri', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(diffDays('2027-03-01', '2027-02-01')).toBe(28);
  });
  test('hafta pazartesi başlar', () => {
    expect(weekday('2026-12-28')).toBe(0);
    expect(weekOf('2026-12-30')[0]).toBe('2026-12-28');
    expect(weekOf('2026-12-30')[6]).toBe('2027-01-03');
  });
  test('ISO hafta numarası', () => {
    expect(weekNo('2026-12-30')).toBe(53);
    expect(weekNo('2027-01-04')).toBe(1);
    expect(weekNo('2026-01-01')).toBe(1);
  });
  test('metinler', () => {
    expect(clock(870)).toBe('14:30');
    expect(dur(90)).toBe('1 sa 30 dk');
    expect(dur(60)).toBe('1 sa');
    expect(dayName('2026-12-31', '2026-12-30')).toBe('Yarın');
    expect(dayName('2027-01-02', '2026-12-30')).toBe('Cumartesi, 2 Ocak');
    expect(dayName('2027-02-02', '2026-12-30')).toBe('2 Şubat 2027');
  });
});

describe('session', () => {
  const s: Session = { id: '1', taskId: '', title: 'x', kind: 'is', color: '', restColor: '', segs: plan(25, 5, 15, 4), acc: 0, since: 1000, skipped: 0 };
  const t = (min: number) => 1000 + min * MIN;
  test('dört tur, son turdan sonra mola yok', () => {
    expect(s.segs).toHaveLength(7);
    expect(total(s)).toBe(115 * MIN);
    expect(plan(25, 5, 15, 5)[7]).toEqual({ k: 'b', ms: 15 * MIN });
  });
  test('bölüm saatten bulunur', () => {
    expect(where(s, t(10))).toMatchObject({ i: 0, left: 15 * MIN });
    expect(where(s, t(27))).toMatchObject({ i: 1, left: 3 * MIN });
    expect(isOver(s, t(115))).toBe(true);
  });
  test('duraklatınca süre durur, devam edince sürer', () => {
    const p = pause(s, t(10));
    expect(elapsed(p, t(60))).toBe(10 * MIN);
    expect(elapsed(resume(p, t(60)), t(65))).toBe(15 * MIN);
  });
  test('atlanan odak sayılmaz', () => {
    const k = skip(s, t(10));
    expect(where(k, t(10)).i).toBe(1);
    expect(focusMs(k, t(10))).toBe(10 * MIN);
    expect(focusMs(k, t(16))).toBe(11 * MIN);
  });
  test('+5 dk yalnız süren bölümü uzatır', () => {
    const e = extend(s, t(10));
    expect(where(e, t(10)).left).toBe(20 * MIN);
    expect(total(e)).toBe(120 * MIN);
  });
});
