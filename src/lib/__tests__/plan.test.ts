import { bestHours, current, evening, morning, sentence, tips, type State } from '../assistant';
import { basket, columns, dayStat, gaps, itemsOf, monthGrid, occurs, overdue, planDay, progress, streak } from '../plan';
import { reminders, segsFor } from '../reminders';
import type { Goal, Log, Settings, Task } from '../types';

const D = '2026-12-30';
let n = 0;
const task = (o: Partial<Task>): Task => ({ id: `t${++n}`, title: 'İş', kind: 'is', day: D, start: null, dur: 30, repeat: null, done: [], skip: [], goal: null, remind: true, ...o });
const goal = (o: Partial<Goal>): Goal => ({ id: `g${++n}`, title: 'Hedef', kind: 'is', scope: 'week', key: '2026-12-28', target: 3, extra: 0, parent: null, ...o });
const settings: Settings = { name: '', focus: 25, rest: 5, longRest: 15, rounds: 4, dayStart: 540, dayEnd: 1320, brief: 510, review: 1260, lead: 5, theme: 'auto', trackToday: true, onboarded: true };
const state = (o: Partial<State>): State => ({ tasks: [], goals: [], logs: [], lists: [], settings, ...o });
const paint = { kind: () => '#23266B', rest: '#0E8A6A' };

test('tekrarlar', () => {
  expect(occurs(task({ repeat: { unit: 'day', every: 1 } }), '2027-02-01')).toBe(true);
  expect(occurs(task({ repeat: { unit: 'day', every: 1 } }), '2026-12-29')).toBe(false);
  expect(occurs(task({ repeat: { unit: 'week', every: 1, days: [0, 1, 2, 3, 4] } }), '2027-01-02')).toBe(false);
  expect(occurs(task({ repeat: { unit: 'week', every: 1 } }), '2027-01-06')).toBe(true);
  expect(occurs(task({ repeat: { unit: 'day', every: 1 }, skip: ['2027-01-01'] }), '2027-01-01')).toBe(false);
});
test('sıra, sepet, geciken', () => {
  const ts = [task({ title: 'B' }), task({ title: 'C', start: 600 }), task({ title: 'A', start: 540 }), task({ title: 'S', day: null }), task({ title: 'E', day: '2026-12-29' })];
  expect(itemsOf(ts, D).map((i) => i.task.title)).toEqual(['A', 'C', 'B']);
  expect(basket(ts)).toHaveLength(1);
  expect(overdue(ts, D).map((t) => t.title)).toEqual(['E']);
});
test('boşluklar, üst üste binen işlerde de doğru', () => {
  const it = itemsOf([task({ start: 600, dur: 60 }), task({ start: 630, dur: 60 })], D);
  expect(gaps(it, 540, 1000)).toEqual([{ from: 540, to: 600 }, { from: 690, to: 1000 }]);
});
test('günü planla: çakışmaz, nefes bırakır, sığmayanı söyler', () => {
  const ts = [task({ title: 'Film', kind: 'keyif', dur: 60 }), task({ title: 'Rapor', dur: 60 }), task({ start: 660, dur: 60 }), task({ title: 'Dev', dur: 600 })];
  const r = planDay(itemsOf(ts, D), 543, 900);
  expect(r.left.map((i) => i.task.title)).toEqual(['Dev']);
  expect(r.placed.map((x) => [x.title, x.start])).toEqual([['Rapor', 545], ['Film', 720]]);
});
test('gün hücresi biten türün rengini alır', () => {
  expect(dayStat([task({ kind: 'is', dur: 120 }), task({ kind: 'beden', dur: 30, done: [D] })], D)).toMatchObject({ total: 2, done: 1, kind: 'beden' });
  expect(dayStat([], D).kind).toBeNull();
});
test('hedef zinciri: hafta aya, ay yıla eklenir; döngü takılmaz', () => {
  const y = goal({ id: 'y', scope: 'year', key: '2026', target: 24 });
  const m = goal({ id: 'm', scope: 'month', key: '2026-12', parent: 'y', extra: 1 });
  const w = goal({ id: 'w', parent: 'm' });
  const ts = [task({ goal: 'w', done: [D] }), task({ goal: 'w', done: ['2026-12-20'] })];
  expect(progress(w, [y, m, w], ts)).toBe(1);
  expect(progress(y, [y, m, w], ts)).toBe(2);
  expect(progress({ ...y, parent: 'w' }, [{ ...y, parent: 'w' }, m, w], ts)).toBe(2);
});
test('yan yana sütunlar', () => {
  const c = columns(itemsOf([task({ start: 600, dur: 60 }), task({ start: 630, dur: 60 }), task({ start: 700, dur: 30 })], D));
  expect(c.map((x) => [x.col, x.cols])).toEqual([[0, 2], [1, 2], [0, 1]]);
});
test('seri ve ay ızgarası', () => {
  expect(streak(['2026-12-29', '2026-12-28'], D)).toBe(2);
  expect(streak(['2026-12-28'], D)).toBe(0);
  expect(monthGrid('2026-12').slice(0, 2)).toEqual([null, '2026-12-01']);
  expect(monthGrid('2026-12')).toHaveLength(35);
});

describe('asistan', () => {
  test('cümle', () => {
    expect(sentence(state({}), D, 600)).toBe('Bugün için plan yok. Aklındaki ilk işi yaz.');
    expect(sentence(state({ tasks: [task({ title: 'Koşu', start: 640 })] }), D, 600)).toBe('40 dk sonra Koşu. 1 iş kaldı.');
    expect(sentence(state({ tasks: [task({ done: [D] })] }), D, 600)).toContain('bitti');
    expect(sentence(state({ tasks: [task({})] }), D, 600)).toBe('Bugün 1 iş kaldı. Saatleri henüz belli değil.');
  });
  test('şimdi ve sıradaki', () => {
    const c = current(itemsOf([task({ title: 'A', start: 590 }), task({ title: 'B', start: 700 })], D), 600);
    expect([c.now?.task.title, c.next?.task.title]).toEqual(['A', 'B']);
  });
  test('dünden kalan, planlama, boşluk önerisi', () => {
    const s = state({ tasks: [task({ title: 'Eski', day: '2026-12-29' }), task({ title: 'Fatura', dur: 30 }), task({ dur: 20 }), task({ start: 640 })] });
    const t = tips(s, D, 600);
    expect(t.map((x) => x.type)).toEqual(['carry', 'plan', 'gap']);
    expect(t[0].text).toBe('Dünden “Eski” kaldı.');
    expect(t[2].text).toBe('40 dk boşluğun var, “Fatura” sığar.');
  });
  test('fazla dolu gün', () => {
    const t = tips(state({ tasks: [task({ title: 'Uzun', dur: 300 }), task({ title: 'Kısa', dur: 30 })] }), D, 1200);
    expect(t.find((x) => x.type === 'overload')?.text).toBe('Bugün fazla dolu. “Uzun” sığmıyor.');
  });
  test('geride kalan hedef', () => {
    const g = goal({ title: 'Kitap', scope: 'month', key: '2026-12', target: 4, extra: 1 });
    expect(tips(state({ goals: [g] }), D, 600)[0].text).toBe('Bu ayın hedefi geride: Kitap, 1/4.');
    expect(tips(state({ goals: [{ ...g, extra: 4 }] }), D, 600)).toEqual([]);
  });
  test('verimli saatler en az 5 oturum ister', () => {
    const log = (h: number): Log => ({ id: `l${++n}`, day: D, at: new Date(2026, 11, 30, h, 25).getTime(), ms: 25 * 60000, kind: 'is', taskId: '', title: '' });
    expect(bestHours([log(9)], D)).toBeNull();
    expect(bestHours([log(9), log(9), log(10), log(10), log(20)], D)).toEqual({ from: 540, to: 660 });
  });
  test('özet metinleri', () => {
    const s = state({ tasks: [task({ title: 'Rapor', start: 600 }), task({ title: 'Koşu', done: [D] })] });
    expect(morning(s, D)).toBe('1 iş var: Rapor. İlki 10:00.');
    expect(evening(s, D, D)).toBe('1 iş bitti, 1 iş kaldı. Kalanları yarına alabilirsin.');
  });
});

describe('hatırlatmalar', () => {
  const now = new Date(2026, 11, 30, 10, 0);
  test('geçmiş, biten ve kapalı olanlar gitmez; süre kadar önce çalar', () => {
    const s = state({ settings: { ...settings, brief: null, review: null }, tasks: [
      task({ start: 500 }), task({ start: 700, done: [D] }), task({ start: 700, remind: false }), task({ title: 'Kalan', start: 720 }),
    ] });
    const r = reminders(s, paint, now);
    expect(r.map((x) => x.title)).toEqual(['Kalan']);
    expect(r[0].at).toBe(new Date(2026, 11, 30, 11, 55).getTime());
    expect(r[0].text).toBe('12:00, 30 dk');
  });
  test('özetler yedi gün kurulur, liste sınırı aşmaz', () => {
    expect(reminders(state({}), paint, now).filter((r) => r.type === 'brief')).toHaveLength(13);
    const many = Array.from({ length: 30 }, () => task({ start: 720, repeat: { unit: 'day', every: 1 } }));
    expect(reminders(state({ tasks: many }), paint, now)).toHaveLength(180);
  });
  test('iş süresi turlara bölünür', () => {
    expect(segsFor(30, settings)).toHaveLength(1);
    expect(segsFor(60, settings).filter((x) => x.k === 'f')).toHaveLength(2);
    expect(segsFor(115, settings).filter((x) => x.k === 'f')).toHaveLength(4);
  });
});
