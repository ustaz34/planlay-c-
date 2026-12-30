import { BUILTIN, dropKind, safeKind } from '../kinds';
import { migrate, oldRepeat } from '../migrate';
import { occurs } from '../plan';
import type { Goal, Log, Task } from '../types';

type Saved = { kinds: typeof BUILTIN; tasks: Task[]; goals: Goal[]; logs: Log[]; lists: unknown[]; settings: unknown };
// 1.0.0'ın telefona yazdığı biçim
const old = {
  tasks: [
    { id: 'a', title: 'Koşu', kind: 'beden', day: '2026-12-29', start: 480, dur: 30, repeat: 'weekly', done: ['2026-12-29'], skip: ['2027-01-05'], goal: 'g', remind: true },
    { id: 'b', title: 'İlaç', kind: 'beden', day: '2026-12-30', start: null, dur: 5, repeat: 'daily', done: [], skip: [], goal: null, remind: true },
    { id: 'c', title: 'Mail', kind: 'is', day: '2026-12-30', start: 540, dur: 15, repeat: 'weekdays', done: [], skip: [], goal: null, remind: false },
    { id: 'd', title: 'Film', kind: 'keyif', day: null, start: null, dur: 120, repeat: 'none', done: [], skip: [], goal: null, remind: true },
  ],
  goals: [{ id: 'g', title: 'Koşu', kind: 'beden', scope: 'month', key: '2026-12', target: 12, extra: 1, parent: null }],
  logs: [{ id: 'l', day: '2026-12-29', at: 1, ms: 1500000, kind: 'ogren', taskId: '', title: 'Ders' }],
  lists: [{ id: 'x', name: 'Market', style: 'shop', items: [] }], settings: { name: 'Ustaz' }, session: null, hidden: ['h'],
};

test('1.0.0 kaydı eksiksiz taşınır', () => {
  const s = migrate(old, 1) as Saved;
  expect(s.kinds).toEqual(BUILTIN);
  expect(s.tasks.map((t) => t.repeat)).toEqual([{ unit: 'week', every: 1, days: [1] }, { unit: 'day', every: 1 }, { unit: 'week', every: 1, days: [0, 1, 2, 3, 4] }, null]);
  // tekrar dışında hiçbir alan değişmez
  expect(s.tasks.map((t) => ({ ...t, repeat: 0 }))).toEqual(old.tasks.map((t) => ({ ...t, repeat: 0 })));
  expect(s).toMatchObject({ goals: old.goals, logs: old.logs, lists: old.lists, settings: old.settings, hidden: old.hidden });
});
test('taşınan iş eskiden düştüğü günlere düşer', () => {
  const [a, b, c, d] = (migrate(old, 1) as Saved).tasks;
  const on = (t: Task) => ['2026-12-29', '2026-12-30', '2027-01-02', '2027-01-05', '2027-01-12'].map((x) => occurs(t, x));
  expect(on(a)).toEqual([true, false, false, false, true]);
  expect(on(b)).toEqual([false, true, true, true, true]);
  expect(on(c)).toEqual([false, true, false, true, true]);
  expect(on(d)).toEqual([false, false, false, false, false]);
});
test('yeni biçim yeniden taşınınca bozulmaz, boş kayıt da geçer', () => {
  const s = migrate(old, 1);
  expect(migrate(s, 2)).toEqual(s);
  expect(migrate(undefined, 1)).toBeUndefined();
  expect((migrate({}, 1) as Saved).tasks).toEqual([]);
  expect(oldRepeat('bozuk', null)).toBeNull();
});
test('silinen türün işleri, hedefleri, kayıtları ve oturumu başka türe geçer', () => {
  const s = migrate(old, 1) as Saved;
  const session = { id: '1', taskId: 'a', title: 'Koşu', kind: 'beden', color: '', restColor: '', segs: [], acc: 0, since: 0, skipped: 0 };
  const n = dropKind({ ...s, session }, 'beden', 'saglik');
  expect(n.kinds.some((k) => k.id === 'beden')).toBe(false);
  expect(n.tasks).toHaveLength(4);
  expect(n.tasks.map((t) => t.kind)).toEqual(['saglik', 'saglik', 'is', 'keyif']);
  expect([n.goals[0].kind, n.logs[0].kind, n.session?.kind]).toEqual(['saglik', 'ogren', 'saglik']);
  expect(safeKind(n.kinds, 'beden')).toBe('is');
  expect(safeKind(n.kinds.filter((k) => k.id !== 'is'), 'yok')).toBe('ogren');
});
