// Asistan: cihazda çalışan kurallar. Durumdan cümle ve öneri çıkarır, hiçbir şeyi kendisi değiştirmez.
import { addDays, clock, diffDays, dur, toDay, weekStart, weekday, type Day } from './dates';
import { basket, gaps, isLate, itemsOf, keyOf, overdue, passed, planDay, progress, round5, tracksOf, until, type Placement } from './plan';
import type { Goal, Item, List, Log, Settings, Task } from './types';

export type State = { tasks: Task[]; goals: Goal[]; logs: Log[]; lists: List[]; settings: Settings };

export type Tip =
  | { id: string; type: 'carry'; text: string; action: string; ids: string[] }
  | { id: string; type: 'plan'; text: string; action: string; placed: Placement[]; left: number }
  | { id: string; type: 'overload'; text: string; action: string; ids: string[] }
  | { id: string; type: 'gap'; text: string; action: string; taskId: string; start: number; dur: number }
  | { id: string; type: 'goal'; text: string; action: string; goalId: string }
  | { id: string; type: 'insight'; text: string };

const q = (s: string) => `“${s}”`;
export const hello = (min: number) => (min < 300 ? 'İyi geceler' : min < 720 ? 'Günaydın' : min < 1080 ? 'İyi günler' : 'İyi akşamlar');

/** Şu an süren ve sıradaki saatli iş */
export function current(items: Item[], min: number) {
  const open = items.filter((i) => i.start !== null && !i.done);
  const on = open.filter((i) => i.start! <= min && until(i)! > min);
  // süresi belli iş öne geçer; süresiz iş yalnız bir andır
  return { now: on.find((i) => i.task.dur > 0) ?? on[0] ?? null, next: open.find((i) => i.start! > min) ?? null };
}

export function sentence(s: State, day: Day, min: number): string {
  const items = itemsOf(s.tasks, day);
  const open = items.filter((i) => !i.done);
  const done = items.length - open.length;
  // takip, ayarda Bugün'e katıldıysa sayılır
  const track = s.settings.trackToday ? tracksOf(s.lists).filter((x) => !x.item.days.includes(day)).length : 0;
  if (!items.length) {
    const n = basket(s.tasks).length;
    if (track) return `Bugün için plan yok, takipte ${track} kayıt var.`;
    return n ? `Bugün için plan yok. Sepette ${n} iş bekliyor.` : 'Bugün için plan yok. Aklındaki ilk işi yaz.';
  }
  if (!open.length) return `Bugünün ${items.length === 1 ? 'işi' : `${items.length} işi`} bitti. ${track ? `Takipte ${track} kayıt kaldı.` : 'Gerisi sana kalmış.'}`;
  const { now, next } = current(items, min);
  const left = `${done ? `${done} iş bitti, ` : ''}${open.length} iş${track ? ` ve ${track} takip` : ''} kaldı.`;
  if (now) return `Şimdi ${now.task.title} zamanı. ${left}`;
  if (next) {
    const wait = next.start! - min;
    return wait <= 90 ? `${dur(wait)} sonra ${next.task.title}. ${left}` : `Sıradaki iş ${clock(next.start!)}, ${next.task.title}. ${left}`;
  }
  const late = open.find((i) => isLate(i, min));
  if (late) return `${late.task.title} saati geçti. ${left}`;
  return `Bugün ${left[0].toLocaleLowerCase('tr-TR')}${left.slice(1)} Saatleri henüz belli değil.`;
}

/** Bugüne sığmayan saatsiz işler: önce keyfe bağlı ve kısa olanlar yarına kayar */
export function spill(items: Item[], min: number, s: Settings): string[] {
  const { left } = planDay(items, Math.max(min, s.dayStart), s.dayEnd);
  return left.filter((i) => !i.task.repeat).map((i) => i.task.id);
}

const HOURS = 2;
/** En verimli iki saatlik aralık: son 28 günün odak kayıtlarından, en az 5 oturum varsa */
export function bestHours(logs: Log[], now: Day): { from: number; to: number } | null {
  const recent = logs.filter((l) => diffDays(now, l.day) < 28 && diffDays(now, l.day) >= 0);
  if (recent.length < 5) return null;
  const by = new Array(24).fill(0) as number[];
  for (const l of recent) {
    // kayıt oturumun bittiği anı tutar; süre başladığı saate yazılır
    by[new Date(l.at - l.ms).getHours()] += l.ms;
  }
  let best = 0;
  let sum = -1;
  for (let h = 0; h <= 24 - HOURS; h++) {
    const n = by[h] + by[h + 1];
    if (n > sum) { sum = n; best = h; }
  }
  return { from: best * 60, to: (best + HOURS) * 60 };
}

export function weekInsight(logs: Log[], now: Day): string | null {
  const start = weekStart(now);
  const sum = (a: Day, b: Day) => logs.filter((l) => l.day >= a && l.day <= b).reduce((n, l) => n + l.ms, 0) / 60000;
  const mine = Math.round(sum(start, now));
  const before = Math.round(sum(addDays(start, -7), addDays(now, -7)));
  const best = bestHours(logs, now);
  if (best) return `Son dört haftada en çok ${clock(best.from)} ile ${clock(best.to)} arasında odaklandın. Zor işi oraya koy.`;
  if (weekday(now) >= 2 && mine >= 30 && before >= 30) {
    const d = mine - before;
    if (Math.abs(d) >= 15) return `Bu hafta ${dur(mine)} odaklandın, geçen haftanın aynı gününe göre ${dur(Math.abs(d))} ${d > 0 ? 'fazla' : 'az'}.`;
  }
  return null;
}

export function tips(s: State, day: Day, min: number): Tip[] {
  const out: Tip[] = [];
  const items = itemsOf(s.tasks, day);
  const from = Math.max(min, s.settings.dayStart);

  const old = overdue(s.tasks, day);
  if (old.length) {
    const yesterday = old.every((t) => t.day === addDays(day, -1));
    const name = old.length === 1 ? q(old[0].title) : `${old.length} iş`;
    out.push({ id: `carry:${day}`, type: 'carry', ids: old.map((t) => t.id), action: 'Bugüne al',
      text: `${yesterday ? 'Dünden' : 'Önceki günlerden'} ${name} kaldı.` });
  }

  const over = spill(items, min, s.settings);
  if (over.length && min < s.settings.dayEnd) {
    const names = items.filter((i) => over.includes(i.task.id)).map((i) => i.task.title);
    out.push({ id: `overload:${day}`, type: 'overload', ids: over, action: 'Yarına kaydır',
      text: `Bugün fazla dolu. ${names.length === 1 ? `${q(names[0])} sığmıyor.` : `${names.length} iş sığmıyor.`}` });
  }

  const p = planDay(items, from, s.settings.dayEnd);
  if (p.placed.length >= 2) {
    out.push({ id: `plan:${day}`, type: 'plan', placed: p.placed, left: p.left.length, action: 'Günümü planla',
      text: `${p.placed.length} işin saati yok. Boşluklarına yerleştirebilirim.` });
  }

  // şu anki boşluğa sığan iş
  const hole = gaps(items, min, s.settings.dayEnd)[0];
  const { now, next } = current(items, min);
  if (!now && next && hole && hole.from === min && hole.to - min >= 15 && min >= s.settings.dayStart) {
    const room = hole.to - round5(min);
    const fit = [...items.filter((i) => i.start === null && !i.done).map((i) => i.task), ...basket(s.tasks)]
      .filter((t) => t.dur > 0 && t.dur <= room && !t.repeat).sort((a, b) => b.dur - a.dur)[0];
    if (fit) out.push({ id: `gap:${day}:${fit.id}`, type: 'gap', taskId: fit.id, start: round5(min), dur: fit.dur, action: 'Yerleştir',
      text: `${dur(hole.to - min)} boşluğun var, ${q(fit.title)} sığar.` });
  }

  const behind = s.goals.map((g) => ({ g, p: progress(g, s.goals, s.tasks), t: passed(g, day) }))
    .filter(({ g, p: n, t }) => g.key === keyOf(g.scope, day) && t >= 0.4 && n < g.target && n / g.target < t - 0.2)
    .sort((a, b) => a.p / a.g.target - a.t - (b.p / b.g.target - b.t))[0];
  if (behind) {
    const { g } = behind;
    const when = { week: 'Bu haftanın', month: 'Bu ayın', year: 'Bu yılın' }[g.scope];
    out.push({ id: `goal:${g.id}:${day}`, type: 'goal', goalId: g.id, action: 'İş ekle',
      text: `${when} hedefi geride: ${g.title}, ${behind.p}/${g.target}.` });
  }

  const seen = weekInsight(s.logs, day);
  if (seen) out.push({ id: `insight:${weekStart(day)}`, type: 'insight', text: seen });
  return out;
}

// bildirim metinleri
export function morning(s: State, day: Day): string {
  const items = itemsOf(s.tasks, day).filter((i) => !i.done);
  if (!items.length) return 'Bugün için plan yok. Günün ilk işini yazmak ister misin?';
  const first = items.find((i) => i.start !== null);
  const list = items.slice(0, 3).map((i) => i.task.title).join(', ');
  return `${items.length} iş var: ${list}${items.length > 3 ? ' ve diğerleri' : ''}.${first ? ` İlki ${clock(first.start!)}.` : ''}`;
}
export function evening(s: State, day: Day, now: Day): string {
  const items = itemsOf(s.tasks, day);
  // ileri günler için sayı vermek yanıltır; uygulama açıldıkça metin yenilenir
  if (day !== now || !items.length) return 'Günü kapatmadan kalanlara bir göz at, yarını hazırla.';
  const done = items.filter((i) => i.done).length;
  if (done === items.length) return `${done} işin hepsi bitti. Yarına bakmak ister misin?`;
  return `${done} iş bitti, ${items.length - done} iş kaldı. Kalanları yarına alabilirsin.`;
}

/** Haftanın özeti: odak dakikası ve biten iş */
export function weekSum(s: State, day: Day) {
  const from = weekStart(day);
  const to = addDays(from, 6);
  const ms = s.logs.filter((l) => l.day >= from && l.day <= to).reduce((n, l) => n + l.ms, 0);
  const done = s.tasks.reduce((n, t) => n + t.done.filter((d) => d >= from && d <= to).length, 0);
  return { min: Math.round(ms / 60000), done };
}
export const logDay = (at: number) => toDay(new Date(at));
