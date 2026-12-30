// Eklenmiş bütün işlerin listesi: durumuna göre ayırır, sıralar, arar.
import type { Day } from './dates';
import { lower } from './parse';
import { dates } from './repeat';
import type { Kind, Task } from './types';

export type Status = 'geciken' | 'yaklasan' | 'tarihsiz' | 'tekrar' | 'biten';
export const STATUS: [Status, string][] = [['geciken', 'Geciken'], ['yaklasan', 'Yaklaşan'], ['tarihsiz', 'Tarihsiz'], ['tekrar', 'Tekrarlayan'], ['biten', 'Biten']];
/** day: işin gösterileceği gün. Tekrarda sıradaki gün, bitende bittiği gün. */
export type Entry = { task: Task; status: Status; day: Day | null };

/** Tekrarın bugün ya da sonrasındaki ilk günü; atlanan ve biten günler geçilir */
export function nextOf(t: Task, now: Day): Day | null {
  if (!t.repeat || !t.day) return null;
  // atlanan ve biten günler kadar fazladan bakmak yeter
  const gone = new Set([...t.skip, ...t.done].filter((d) => d >= now));
  return dates(t.repeat, t.day, gone.size + 1, now).find((d) => !gone.has(d)) ?? null;
}
export function entryOf(task: Task, now: Day): Entry {
  if (task.repeat) {
    const day = nextOf(task, now);
    // bitiş günü geçmiş tekrar artık biten bir iştir
    return day ? { task, status: 'tekrar', day } : { task, status: 'biten', day: [...task.done].sort().at(-1) ?? task.day };
  }
  if (task.done.length) return { task, status: 'biten', day: task.done[0] };
  if (!task.day) return { task, status: 'tarihsiz', day: null };
  return { task, status: task.day < now ? 'geciken' : 'yaklasan', day: task.day };
}
const RANK = Object.fromEntries(STATUS.map(([k], i) => [k, i])) as Record<Status, number>;
/** Gecikenler eskiden yeniye, yaklaşan ve tekrarlayan sırası gelene göre, bitenler yeniden eskiye */
export const entries = (tasks: Task[], now: Day): Entry[] => tasks.map((t) => entryOf(t, now)).sort((a, b) =>
  RANK[a.status] - RANK[b.status]
  || (a.status === 'biten' ? -1 : 1) * (a.day ?? '').localeCompare(b.day ?? '')
  || (a.task.start ?? 9999) - (b.task.start ?? 9999)
  || a.task.title.localeCompare(b.task.title, 'tr'));

const plain = (s: string) => lower(s).replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/î/g, 'i');
export type Filter = { text: string; status: Status | null; kinds: Kind[] };
/** Yazılan her sözcük adın içinde geçmeli; büyük küçük harf ve Türkçe işaret fark etmez */
export function pick(all: Entry[], f: Filter): Entry[] {
  const words = plain(f.text).split(/\s+/).filter(Boolean);
  return all.filter((e) => (!f.status || e.status === f.status) && (!f.kinds.length || f.kinds.includes(e.task.kind)) && words.every((w) => plain(e.task.title).includes(w)));
}
