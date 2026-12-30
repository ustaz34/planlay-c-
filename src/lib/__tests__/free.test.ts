// 1.2.0: süresiz işler, bütün işler listesi, takibin Bugün'e katılması, widget günleri
import { agenda, AHEAD } from '../agenda';
import { entries, nextOf, pick } from '../all';
import { current, sentence, spill, tips, type State } from '../assistant';
import { addDays, len } from '../dates';
import { BUILTIN, DYES } from '../kinds';
import { applyTasks, type ListOp } from '../listops';
import { parse } from '../parse';
import { clashes, columns, dayStat, gaps, isLate, itemOf, itemsOf, planDay } from '../plan';
import { reminders, segsFor } from '../reminders';
import type { List, Settings, Task } from '../types';

const NOW = '2026-12-30';
let n = 0;
const task = (p: Partial<Task>): Task => ({ id: `t${++n}`, title: 'İş', kind: 'is', day: NOW, start: null, dur: 30, repeat: null, done: [], skip: [], goal: null, remind: true, ...p });
const settings: Settings = { name: '', focus: 25, rest: 5, longRest: 15, rounds: 4, dayStart: 540, dayEnd: 1320, brief: null, review: null, lead: 0, theme: 'auto', trackToday: true, onboarded: true };
const track = (done: boolean): List => ({ id: 'l', name: 'Alışkanlıklar', style: 'track', items: [{ id: 'a', name: 'Su iç', cat: '', done: false, days: done ? [NOW] : [] }, { id: 'b', name: 'Kitap', cat: '', done: false, days: [] }] });
const state = (tasks: Task[], lists: List[] = [], s: Partial<Settings> = {}): State => ({ tasks, lists, goals: [], logs: [], settings: { ...settings, ...s } });

describe('süresiz', () => {
  const free = task({ title: 'Annemi ara', start: 600, dur: 0 }), long = task({ title: 'Rapor', start: 570, dur: 90 });
  test('cümleden okunur, söylenmezse yarım saat kalır', () => {
    const now = new Date('2026-12-30T10:00:00');
    expect(parse('yarın 14:00 annemi ara süresiz', now)).toMatchObject({ title: 'Annemi ara', dur: 0, saidDur: true, start: 840 });
    expect(parse('yarın annemi ara', now).dur).toBe(30);
    expect(parse('14:00-14:00 deneme', now).dur).toBe(30);
    expect(len(0)).toBe('Süresiz');
  });
  test('çakışmaz, boşluğu bölmez, öneriye girmez', () => {
    expect(clashes(570, 90, itemOf(free, NOW))).toBe(false);
    expect(clashes(600, 0, itemOf(long, NOW))).toBe(false);
    expect(clashes(600, 30, itemOf(long, NOW))).toBe(true);
    expect(gaps([itemOf(free, NOW)], 540, 720)).toEqual([{ from: 540, to: 720 }]);
    const p = planDay(itemsOf([task({ dur: 0 }), task({ title: 'Saatsiz' })], NOW), 540, 1320);
    expect([p.placed.map((x) => x.title), p.left.length]).toEqual([['Saatsiz'], 0]);
    expect(spill(itemsOf([task({ dur: 0 })], NOW), 1310, settings)).toEqual([]);
    expect(tips(state([task({ start: 700 }), task({ dur: 0, day: null })]), NOW, 600).some((x) => x.type === 'gap')).toBe(false);
  });
  test('yarım saat şimdi sayılır, sonra geçer; süresi belli iş öne geçer', () => {
    const i = itemOf(free, NOW);
    expect(current([i], 610).now).toBe(i);
    expect([isLate(i, 629), isLate(i, 630)]).toEqual([false, true]);
    expect(current([i, itemOf(long, NOW)], 610).now?.task.title).toBe('Rapor');
  });
  test('çizgide yan yana durur, günün rengine küçük katılır', () => {
    expect(columns([itemOf(long, NOW), itemOf(free, NOW)]).map((c) => c.cols)).toEqual([2, 2]);
    expect(columns([itemOf(free, NOW), itemOf(task({ start: 640 }), NOW)]).map((c) => c.cols)).toEqual([1, 1]);
    expect(dayStat([free], NOW)).toMatchObject({ total: 1, kind: 'is' });
  });
  test('hatırlatması yalnız saati söyler, odak alışılmış turlarla açılır', () => {
    const [r] = reminders(state([free]), { kind: () => '#000000', rest: '#000000' }, new Date('2026-12-30T08:00:00'));
    expect(r.text).toBe('10:00');
    expect(segsFor(0, settings).filter((s) => s.k === 'f')).toHaveLength(4);
  });
});

describe('bütün işler', () => {
  const all = [
    task({ title: 'Fatura', day: addDays(NOW, -3), kind: 'para' }), task({ title: 'Çamaşır', day: addDays(NOW, -1), kind: 'ev' }), task({ title: 'Toplantı', day: addDays(NOW, 1), start: 600 }), task({ title: 'Rapor', start: 900 }),
    task({ title: 'Kitaplık', day: null, kind: 'ev' }), task({ title: 'Koşu', kind: 'beden', day: '2026-01-05', repeat: { unit: 'week', every: 1, days: [2] }, done: [NOW] }), task({ title: 'Kurs', day: '2026-01-05', repeat: { unit: 'day', every: 1, count: 3 }, done: ['2026-01-06'] }), task({ title: 'Sinema', day: addDays(NOW, -2), done: [addDays(NOW, -2)] }),
  ];
  test('her iş bir kümede, doğru sırada', () => {
    const e = entries(all, NOW);
    expect(e.map((x) => [x.task.title, x.status])).toEqual([['Fatura', 'geciken'], ['Çamaşır', 'geciken'], ['Rapor', 'yaklasan'], ['Toplantı', 'yaklasan'], ['Kitaplık', 'tarihsiz'], ['Koşu', 'tekrar'], ['Sinema', 'biten'], ['Kurs', 'biten']]);
    // bugünkü tekrar bitti, sıradaki haftaya
    expect(e.find((x) => x.task.title === 'Koşu')!.day).toBe('2027-01-06');
  });
  test('atlanan gün geçilir', () => expect(nextOf(task({ repeat: { unit: 'day', every: 1 }, skip: [NOW, addDays(NOW, 1)] }), NOW)).toBe(addDays(NOW, 2)));
  test('arama ve tür süzgeci birlikte çalışır', () => {
    const e = entries(all, NOW), names = (f: Partial<Parameters<typeof pick>[1]>) => pick(e, { text: '', status: null, kinds: [], ...f }).map((x) => x.task.title);
    expect(names({ text: 'CAMAS' })).toEqual(['Çamaşır']);
    expect(names({ kinds: ['ev'] })).toEqual(['Çamaşır', 'Kitaplık']);
    expect(names({ kinds: ['ev'], status: 'tarihsiz' })).toEqual(['Kitaplık']);
    expect(names({ text: 'yok' })).toEqual([]);
  });
});

describe('takip Bugün\'de', () => {
  test('cümle takip kayıtlarını sayar, ayar kapanınca saymaz', () => {
    const one = [task({ title: 'Rapor', start: 900 })];
    expect(sentence(state(one, [track(true)]), NOW, 600)).toContain('1 iş ve 1 takip kaldı.');
    expect(sentence(state(one, [track(true)], { trackToday: false }), NOW, 600)).toContain('1 iş kaldı.');
    expect(sentence(state([], [track(false)]), NOW, 600)).toBe('Bugün için plan yok, takipte 2 kayıt var.');
  });
});

describe('widget günleri', () => {
  const inks = Object.fromEntries(DYES.map((d) => [d, { ink: '#000000' }])) as Record<(typeof DYES)[number], { ink: string }>;
  test('üç hafta hazırdır, tekrarlar açılmıştır', () => {
    const a = agenda({ tasks: [task({ id: 'k', title: 'Koşu', start: 450, repeat: { unit: 'day', every: 2 } })], kinds: BUILTIN, settings }, NOW, inks, inks);
    expect(Object.keys(a.days)).toHaveLength(AHEAD);
    expect([a.days[NOW].length, a.days[addDays(NOW, 1)].length, a.days[addDays(NOW, 2)].length]).toEqual([1, 0, 1]);
  });
  test('widget işaretleri işe iki kez uygulanınca değişmez, tekrarın yalnız o günü işaretlenir', () => {
    const list = [task({ id: 'a' }), task({ id: 'b', repeat: { unit: 'day', every: 1 }, done: ['2026-12-29'] })];
    const ops = [{ seq: 1, t: 'task', list: '', item: 'a', day: NOW, on: true }, { seq: 2, t: 'task', list: '', item: 'b', day: NOW, on: true }, { seq: 3, t: 'task', list: '', item: 'a', day: NOW, on: false }, { seq: 4, t: 'task', list: '', item: 'yok', day: NOW, on: true }] as ListOp[];
    const once = applyTasks(list, ops);
    expect(once.map((t) => t.done)).toEqual([[], ['2026-12-29', NOW]]);
    expect(applyTasks(once, ops)).toEqual(once);
  });
});
