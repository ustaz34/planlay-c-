// Tekrar kuralı: hangi günlere düşer, düz cümleyle nasıl söylenir. t.day başlangıçtır; ilk tekrar o gün ya da sonrasıdır.
import { addDays, DAYS, daysInMonth, diffDays, fromDay, MONTHS, toDay, weekday, weekStart, type Day } from './dates';

export type Unit = 'day' | 'week' | 'month' | 'year';
export type Rule = {
  unit: Unit;
  /** Kaç günde, haftada, ayda ya da yılda bir */
  every: number;
  /** Hafta: günler, pazartesi 0 */
  days?: number[];
  /** Ay: ayın günü. 29, 30, 31 kısa aylarda ayın son gününe iner. */
  date?: number;
  /** Ay: ayın n'inci d günü; n -1 ise sonuncusu. Verilirse date'e bakılmaz. */
  nth?: { n: number; d: number };
  /** Bitiş: bu gün dahil */
  until?: Day;
  /** Bitiş: toplam kaç kez */
  count?: number;
};
export const MAX_EVERY = 99;
export const MAX_COUNT = 365;

const month0 = (d: Day) => { const x = fromDay(d); return x.getFullYear() * 12 + x.getMonth(); };
/** Ayın kurala uyan günü; ay yıl*12+ay olarak verilir */
function inMonth(r: Rule, m: number, start: Day): Day {
  const y = Math.floor(m / 12), mo = m % 12, len = daysInMonth(y, mo);
  let day: number;
  if (r.nth) {
    const first = weekday(toDay(new Date(y, mo, 1, 12)));
    day = 1 + ((r.nth.d - first + 7) % 7) + 7 * (r.nth.n > 0 ? r.nth.n - 1 : 0);
    if (r.nth.n < 0) while (day + 7 <= len) day += 7;
  } else day = Math.min(r.date ?? fromDay(start).getDate(), len);
  return toDay(new Date(y, mo, day, 12));
}
/** k'inci dönemin günleri, sıralı; başlangıçtan önceki günler de gelebilir */
function period(r: Rule, start: Day, k: number): Day[] {
  const n = k * r.every;
  if (r.unit === 'day') return [addDays(start, n)];
  if (r.unit === 'week') {
    const w = addDays(weekStart(start), 7 * n);
    return (r.days?.length ? [...r.days].sort((a, b) => a - b) : [weekday(start)]).map((d) => addDays(w, d));
  }
  if (r.unit === 'month') return [inMonth(r, month0(start) + n, start)];
  // 29 Şubat, artık olmayan yılda 28'ine iner
  return [inMonth({ unit: 'month', every: 1 }, month0(start) + 12 * n, start)];
}

/** Başlangıçtan sonraki ilk n tekrar, bitişe uyar */
export function dates(r: Rule, start: Day, n: number, from: Day = start): Day[] {
  const out: Day[] = [];
  let seen = 0;
  for (let k = 0; k < 40000 && out.length < n; k++) for (const d of period(r, start, k)) {
    if (d < start) continue;
    if ((r.until && d > r.until) || (r.count && seen >= r.count)) return out;
    seen++;
    if (d >= from && out.length < n) out.push(d);
  }
  return out;
}
const ends = new WeakMap<Rule, Map<Day, Day | null>>();
/** Sayıyla biten kuralın son günü; kural nesnesi başına bir kez hesaplanır */
function lastDay(r: Rule, start: Day): Day | null {
  if (!r.count) return null;
  let by = ends.get(r);
  if (!by) ends.set(r, (by = new Map()));
  if (!by.has(start)) by.set(start, dates(r, start, r.count).at(-1) ?? null);
  return by.get(start)!;
}

export function falls(r: Rule, start: Day, day: Day): boolean {
  if (day < start || (r.until && day > r.until)) return false;
  const k = r.unit === 'day' ? diffDays(day, start) : r.unit === 'week' ? diffDays(weekStart(day), weekStart(start)) / 7
    : r.unit === 'month' ? month0(day) - month0(start) : Number(day.slice(0, 4)) - Number(start.slice(0, 4));
  if (k % r.every || !period(r, start, k / r.every).includes(day)) return false;
  const last = lastDay(r, start);
  return !last || day <= last;
}
/** Başlangıcı kurala uyan ilk güne taşır; hiç uymuyorsa olduğu gibi bırakır */
export const anchor = (r: Rule, start: Day): Day => dates({ ...r, until: undefined, count: undefined }, start, 1)[0] ?? start;

// söyleyiş
const I = ['', "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"];
/** 5'i, 20'si, 30'u */
export const nthDay = (n: number) => `${n}${n % 10 ? I[n % 10] : n === 20 ? "'si" : "'u"}`;
const DAY_OF = ['pazartesisi', 'salısı', 'çarşambası', 'perşembesi', 'cuması', 'cumartesisi', 'pazarı'];
export const ORDINAL: [number, string][] = [[1, 'ilk'], [2, 'ikinci'], [3, 'üçüncü'], [4, 'dördüncü'], [-1, 'son']];
const join = (s: string[]) => (s.length < 2 ? s.join('') : `${s.slice(0, -1).join(', ')} ve ${s[s.length - 1]}`);
const low = (s: string) => s.toLocaleLowerCase('tr-TR');
const same = (a: number[], b: number[]) => a.length === b.length && b.every((x) => a.includes(x));
export const WORKDAYS = [0, 1, 2, 3, 4];

export function describe(r: Rule | null, start: Day): string {
  if (!r) return 'Tekrar yok';
  const n = r.every;
  const s = fromDay(start);
  let t: string;
  if (r.unit === 'day') t = n === 1 ? 'Her gün' : `${n} günde bir`;
  else if (r.unit === 'week') {
    const d = r.days?.length ? r.days : [weekday(start)];
    const names = same(d, WORKDAYS) ? 'hafta içi' : same(d, [5, 6]) ? 'hafta sonu' : d.length === 7 ? 'her gün' : join([...d].sort((a, b) => a - b).map((x) => low(DAYS[x])));
    t = n > 1 ? `${n} haftada bir ${names}` : same(d, WORKDAYS) ? 'Hafta içi her gün' : d.length === 7 ? 'Her gün' : `Her ${names}`;
  } else if (r.unit === 'month') {
    const day = r.date ?? s.getDate();
    const what = r.nth ? `${ORDINAL.find(([k]) => k === r.nth!.n)![1]} ${DAY_OF[r.nth.d]}` : day === 31 ? 'son günü' : nthDay(day);
    t = n === 1 ? `Her ayın ${what}` : `${n} ayda bir, ayın ${what}`;
  } else t = `${n === 1 ? 'Her yıl' : `${n} yılda bir`} ${s.getDate()} ${MONTHS[s.getMonth()]}`;
  if (r.count) t += `, ${r.count} kez`;
  else if (r.until) { const u = fromDay(r.until); t += `, son gün ${u.getDate()} ${MONTHS[u.getMonth()]} ${u.getFullYear()}`; }
  return t;
}
