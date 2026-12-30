// Günün işleri, boşluklar, yerleştirme ve hedef hesabı. Durum değiştirmez; yalnız hesaplar.
import { addDays, daysInMonth, diffDays, fromDay, monthOf, weekStart, weekday, type Day } from './dates';
import type { Goal, Item, Kind, Scope, Task } from './types';

export const occurs = (t: Task, day: Day): boolean => {
  if (!t.day || day < t.day || t.skip.includes(day)) return false;
  if (t.repeat === 'none') return t.day === day;
  if (t.repeat === 'daily') return true;
  if (t.repeat === 'weekdays') return weekday(day) < 5;
  return weekday(day) === weekday(t.day);
};

export const itemOf = (task: Task, day: Day): Item => ({
  task, day, start: task.start, end: task.start === null ? null : task.start + task.dur, done: task.done.includes(day),
});

/** Saatliler sırayla önde, saatsizler sonda */
export const itemsOf = (tasks: Task[], day: Day): Item[] =>
  tasks.filter((t) => occurs(t, day)).map((t) => itemOf(t, day))
    .sort((a, b) => (a.start ?? 9999) - (b.start ?? 9999) || a.task.title.localeCompare(b.task.title, 'tr'));

export const basket = (tasks: Task[]) => tasks.filter((t) => t.day === null && t.done.length === 0);
export const overdue = (tasks: Task[], now: Day) =>
  tasks.filter((t) => t.repeat === 'none' && t.day !== null && t.day < now && t.done.length === 0);

export type Gap = { from: number; to: number };
/** from ile to arasında, bitmemiş saatli işlerin bıraktığı boşluklar */
export function gaps(items: Item[], from: number, to: number): Gap[] {
  const out: Gap[] = [];
  let at = from;
  for (const i of items.filter((x) => x.start !== null && !x.done).sort((a, b) => a.start! - b.start!)) {
    if (i.start! > at) out.push({ from: at, to: Math.min(i.start!, to) });
    at = Math.max(at, i.end!);
    if (at >= to) break;
  }
  if (at < to) out.push({ from: at, to });
  return out.filter((g) => g.to > g.from);
}

const ORDER: Record<Kind, number> = { is: 0, ogren: 1, beden: 2, ev: 3, keyif: 4 };
export const round5 = (m: number) => Math.ceil(m / 5) * 5;
const BREATH = 10;

export type Placement = { id: string; title: string; kind: Kind; start: number; dur: number };
/** Saatsiz işleri boşluklara yerleştirir: zihin isteyenler erkene, ev ve keyif sona. İşler arasında 10 dk nefes bırakır. */
export function planDay(items: Item[], from: number, to: number): { placed: Placement[]; left: Item[] } {
  const free = gaps(items, round5(from), to);
  const placed: Placement[] = [];
  const left: Item[] = [];
  const todo = items.filter((i) => i.start === null && !i.done)
    .sort((a, b) => ORDER[a.task.kind] - ORDER[b.task.kind] || b.task.dur - a.task.dur);
  for (const i of todo) {
    const g = free.find((x) => x.to - round5(x.from) >= i.task.dur);
    if (!g) { left.push(i); continue; }
    const start = round5(g.from);
    placed.push({ id: i.task.id, title: i.task.title, kind: i.task.kind, start, dur: i.task.dur });
    g.from = start + i.task.dur + BREATH;
  }
  return { placed: placed.sort((a, b) => a.start - b.start), left };
}

export type DayStat = { total: number; done: number; ratio: number; kind: Kind | null };
/** Ay ve yıl kiliminin hücresi: bitirme oranı ve en çok süre ayrılan tür */
export function dayStat(tasks: Task[], day: Day): DayStat {
  const items = itemsOf(tasks, day);
  const by: Partial<Record<Kind, number>> = {};
  let done = 0;
  for (const i of items) {
    if (i.done) done++;
    // bitenler rengi belirler; hiçbiri bitmediyse planlananlar
    by[i.task.kind] = (by[i.task.kind] ?? 0) + i.task.dur * (i.done ? 1000 : 1);
  }
  const kind = (Object.keys(by) as Kind[]).sort((a, b) => by[b]! - by[a]!)[0] ?? null;
  return { total: items.length, done, ratio: items.length ? done / items.length : 0, kind };
}

// hedefler
export const keyOf = (scope: Scope, day: Day) => (scope === 'week' ? weekStart(day) : scope === 'month' ? monthOf(day) : day.slice(0, 4));
export function span(scope: Scope, key: string): { from: Day; to: Day } {
  if (scope === 'week') return { from: key, to: addDays(key, 6) };
  if (scope === 'year') return { from: `${key}-01-01`, to: `${key}-12-31` };
  const [y, m] = key.split('-').map(Number);
  return { from: `${key}-01`, to: `${key}-${String(daysInMonth(y, m - 1)).padStart(2, '0')}` };
}

/** Hedefe bağlı biten işler + elle eklenen + alt hedeflerin ilerlemesi */
export function progress(goal: Goal, goals: Goal[], tasks: Task[], seen: string[] = []): number {
  if (seen.includes(goal.id)) return 0;
  const { from, to } = span(goal.scope, goal.key);
  const own = tasks.filter((t) => t.goal === goal.id).reduce((n, t) => n + t.done.filter((d) => d >= from && d <= to).length, 0);
  const path = [...seen, goal.id];
  return goal.extra + own + goals.filter((g) => g.parent === goal.id).reduce((n, g) => n + progress(g, goals, tasks, path), 0);
}

/** Dönemin ne kadarı geçti, 0 ile 1 arası */
export function passed(goal: Goal, now: Day): number {
  const { from, to } = span(goal.scope, goal.key);
  return Math.max(0, Math.min(1, (diffDays(now, from) + 1) / (diffDays(to, from) + 1)));
}

/** Aynı anda süren işleri yan yana sütunlara ayırır */
export function columns(items: Item[]): { item: Item; col: number; cols: number }[] {
  const timed = items.filter((i) => i.start !== null).sort((a, b) => a.start! - b.start! || b.end! - a.end!);
  const out: { item: Item; col: number; cols: number }[] = [];
  let group: typeof out = [];
  let ends: number[] = [];
  const flush = () => { group.forEach((g) => { g.cols = ends.length; }); out.push(...group); group = []; ends = []; };
  for (const item of timed) {
    if (group.length && item.start! >= Math.max(...ends)) flush();
    let col = ends.findIndex((e) => e <= item.start!);
    if (col < 0) { col = ends.length; ends.push(0); }
    ends[col] = item.end!;
    group.push({ item, col, cols: 1 });
  }
  flush();
  return out;
}

/** Art arda yapılan gün sayısı; bugün henüz işaretlenmediyse dünden sayılır */
export function streak(days: Day[], now: Day): number {
  let d = days.includes(now) ? now : addDays(now, -1);
  let n = 0;
  while (days.includes(d)) { n++; d = addDays(d, -1); }
  return n;
}
export const lastDays = (now: Day, n: number) => Array.from({ length: n }, (_, i) => addDays(now, i - n + 1));
export const monthGrid = (month: string): (Day | null)[] => {
  const first = `${month}-01`;
  const d = fromDay(first);
  const n = daysInMonth(d.getFullYear(), d.getMonth());
  const cells: (Day | null)[] = Array.from({ length: weekday(first) }, () => null);
  for (let i = 0; i < n; i++) cells.push(addDays(first, i));
  while (cells.length % 7) cells.push(null);
  return cells;
};
