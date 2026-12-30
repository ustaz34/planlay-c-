// Plan görünümlerinin ölçüleri. Görünümler ve aralarındaki yakınlaşma geçişi aynı sayılardan çizer; ikisi ayrışırsa geçiş sıçrar.
import { addDays, daysInMonth, fromDay, monthOf, toDay, weekday, weekOf, weekStart, type Day } from './dates';
import { columns } from './plan';
import type { Item, Settings } from './types';

export type Rect = { x: number; y: number; w: number; h: number };
export const SIDE = 22;

export const YEAR = { top: 14, row: 27.5, svg: 26, name: 34 };
export const yearCell = (W: number) => (W - 2 * SIDE - YEAR.name) / 31;
export const yearTick = (W: number, m: number, d: number): Rect => ({ x: SIDE + YEAR.name + (d - 1) * yearCell(W), y: YEAR.top + m * YEAR.row + (YEAR.row - YEAR.svg) / 2, w: yearCell(W), h: YEAR.svg });

export const MONTH = { names: 33, cell: 64, eye: 33, bleed: 6 };
export const monthCell = (W: number, r: number, c: number): Rect => {
  const w = (W - 2 * SIDE + 2 * MONTH.bleed) / 7;
  return { x: SIDE - MONTH.bleed + c * w, y: MONTH.names + r * MONTH.cell, w, h: MONTH.cell };
};
/** Günün ay ızgarasındaki satırı */
export const rowOf = (d: Day) => Math.floor((fromDay(d).getDate() - 1 + weekday(`${monthOf(d)}-01`)) / 7);

export const WEEK = { top: 56, lane: 300 };
export const weekCol = (W: number, c: number) => ({ x: SIDE + (c * (W - 2 * SIDE)) / 7, w: (W - 2 * SIDE) / 7 });
export const weekSpan = (items: Item[], s: Pick<Settings, 'dayStart' | 'dayEnd'>) => {
  const timed = items.filter((i) => i.start !== null);
  const from = Math.min(s.dayStart, ...timed.map((i) => i.start!)), to = Math.max(s.dayEnd, ...timed.map((i) => i.end!));
  return { from, to, y: (m: number) => ((m - from) / (to - from)) * WEEK.lane };
};

export const DAY = { hour: 68, left: 48, pills: 60, top: 10, foot: 80 };
export const PX = DAY.hour / 60;
/** Gün çizgisinin sınırları ve açılıştaki kaydırma; gün sınırlarının dışına konmuş iş varsa çizgi ona kadar uzar */
export function daySpan(items: Item[], s: Pick<Settings, 'dayStart' | 'dayEnd'>, min: number | null, H: number) {
  const cols = columns(items);
  const top0 = Math.max(0, Math.floor(Math.min(s.dayStart - 30, ...cols.map((c) => c.item.start!), min ?? 1440) / 60) * 60);
  const end = Math.min(1440, Math.ceil(Math.max(s.dayEnd + 30, ...cols.map((c) => c.item.end!), min === null ? 0 : min + 30) / 60) * 60);
  const pills = items.some((i) => i.start === null) ? DAY.pills : 0;
  const most = DAY.top + (end - top0) * PX + DAY.foot - (H - pills);
  const scroll = min === null ? 0 : Math.max(0, Math.min(most, (min - top0 - 90) * PX));
  return { cols, top0, end, pills, scroll };
}

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Math.floor(n)));
/** Parmağın altındaki gün. zoom: 1 hafta, 2 ay, 3 yıl; y görünümün başından ölçülür */
export function dayAt(zoom: number, x: number, y: number, W: number, day: Day): Day {
  if (zoom === 1) return weekOf(day)[clamp((x - SIDE) / weekCol(W, 0).w, 0, 6)];
  const year = Number(day.slice(0, 4));
  if (zoom === 2) {
    const first = `${monthOf(day)}-01`, a = monthCell(W, 0, 0);
    const cell = addDays(weekStart(first), 7 * clamp((y - a.y) / MONTH.cell, 0, 5) + clamp((x - a.x) / a.w, 0, 6));
    const last = `${monthOf(day)}-${daysInMonth(year, Number(day.slice(5, 7)) - 1)}`;
    return cell < first ? first : cell > last ? last : cell;
  }
  if (zoom === 3) {
    const m = clamp((y - YEAR.top) / YEAR.row, 0, 11);
    return toDay(new Date(year, m, clamp((x - SIDE - YEAR.name) / yearCell(W), 0, daysInMonth(year, m) - 1) + 1, 12));
  }
  return day;
}
