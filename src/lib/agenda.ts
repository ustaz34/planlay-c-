// Bugün widget'ının okuduğu günler. Tekrar hesabı burada yapılır, widget yalnız hazır günü okur; uygulama hiç açılmasa da
// AHEAD gün boyunca doğru kalır. Takip kayıtları listelerden okunduğu için burada yoktur, yalnız ayarı gider.
import { addDays, type Day } from './dates';
import { DYES, type KindDef } from './kinds';
import { itemsOf } from './plan';
import type { Settings, Task } from './types';

export const AHEAD = 21;
/** i iş, n ad, s başlangıç dakikası, d süre, k tür sırası, x bitti */
export type AgendaItem = { i: string; n: string; s: number | null; d: number; k: number; x: boolean };
export type Agenda = { track: boolean; kinds: { c: string; n: string; m: string }[]; days: Record<Day, AgendaItem[]> };
type Inks = Record<(typeof DYES)[number], { ink: string }>;

export function agenda(s: { tasks: Task[]; kinds: KindDef[]; settings: Pick<Settings, 'trackToday'> }, now: Day, light: Inks, dark: Inks): Agenda {
  const at = new Map(s.kinds.map((k, i) => [k.id, i]));
  const days: Agenda['days'] = {};
  for (let n = 0; n < AHEAD; n++) {
    const day = addDays(now, n);
    days[day] = itemsOf(s.tasks, day).map((x) => ({ i: x.task.id, n: x.task.title, s: x.start, d: x.task.dur, k: at.get(x.task.kind) ?? 0, x: x.done }));
  }
  return { track: s.settings.trackToday, kinds: s.kinds.map((k) => ({ c: light[k.dye].ink, n: dark[k.dye].ink, m: k.motif })), days };
}
