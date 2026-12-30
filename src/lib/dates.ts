// Günler 'YYYY-AA-GG' metni olarak tutulur; saat dilimi kayması olmasın diye hesap yerel öğlen üzerinden yapılır.
export type Day = string;

const two = (n: number) => String(n).padStart(2, '0');
export const toDay = (d: Date): Day => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const fromDay = (s: Day): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
};
export const today = (now = new Date()): Day => toDay(now);
export const addDays = (s: Day, n: number): Day => {
  const d = fromDay(s);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const diffDays = (a: Day, b: Day) => Math.round((fromDay(a).getTime() - fromDay(b).getTime()) / 86400000);
/** Pazartesi 0, pazar 6 */
export const weekday = (s: Day) => (fromDay(s).getDay() + 6) % 7;
export const weekStart = (s: Day) => addDays(s, -weekday(s));
export const weekOf = (s: Day) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(s), i));
export const monthOf = (s: Day) => s.slice(0, 7);
export const daysInMonth = (year: number, month0: number) => new Date(year, month0 + 1, 0).getDate();
export const addMonths = (s: Day, n: number): Day => {
  const d = fromDay(s);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  d.setDate(Math.min(day, daysInMonth(d.getFullYear(), d.getMonth())));
  return toDay(d);
};
/** ISO hafta numarası */
export const weekNo = (s: Day) => {
  const thu = addDays(weekStart(s), 3);
  const first = `${thu.slice(0, 4)}-01-01`;
  return Math.floor(diffDays(thu, first) / 7) + 1;
};

export const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export const DAYS2 = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
export const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

export const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes();
export const clock = (min: number) => `${two(Math.floor(min / 60) % 24)}:${two(Math.round(min) % 60)}`;
export const dur = (min: number) => {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h && m ? `${h} sa ${m} dk` : h ? `${h} sa` : `${m} dk`;
};
/** İşin süresi; 0 süresizdir */
export const len = (min: number) => (min ? dur(min) : 'Süresiz');
export const dayName = (s: Day, ref: Day = today()) => {
  const n = diffDays(s, ref);
  if (n === 0) return 'Bugün';
  if (n === 1) return 'Yarın';
  if (n === -1) return 'Dün';
  const d = fromDay(s);
  const base = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return n > 1 && n < 7 ? `${DAYS[weekday(s)]}, ${base}` : d.getFullYear() === fromDay(ref).getFullYear() ? base : `${base} ${d.getFullYear()}`;
};
/** Yerel gün ve dakikadan an */
export const at = (s: Day, min: number) => {
  const d = fromDay(s);
  d.setHours(0, min, 0, 0);
  return d.getTime();
};
