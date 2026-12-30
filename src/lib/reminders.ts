// Cihaza gönderilen hatırlatma listesi. Uygulama her değişiklikte listeyi baştan yollar.
import { evening, morning, type State } from './assistant';
import { addDays, at, clock, dur, toDay } from './dates';
import { itemsOf } from './plan';
import { plan } from './session';
import type { Task } from './types';

export type Reminder = {
  id: string; type: 'plan' | 'brief'; at: number; title: string; text: string; path: string;
  taskId?: string; color?: string; session?: object;
};
export type Paint = { kind: (k: Task['kind']) => string; rest: string };

/** İşin süresini pomodoro turlarına böler; bir turdan kısa iş tek parça olur. Süresiz iş alışılmış turlarla açılır. */
export function segsFor(minutes: number, s: { focus: number; rest: number; longRest: number; rounds: number }) {
  if (!minutes) return plan(s.focus, s.rest, s.longRest, s.rounds);
  if (minutes <= s.focus * 1.5) return plan(minutes, 0, 0, 1);
  const rounds = Math.max(2, Math.round((minutes + s.rest) / (s.focus + s.rest)));
  return plan(s.focus, s.rest, s.longRest, rounds);
}

export const sessionFor = (t: Pick<Task, 'id' | 'title' | 'kind'>, segs: ReturnType<typeof plan>, paint: Paint) => ({
  id: '', taskId: t.id, title: t.title, kind: t.kind, color: paint.kind(t.kind), restColor: paint.rest, segs, acc: 0, since: 0, skipped: 0,
});

const DAYS_AHEAD = 14;
const MAX = 180;
export function reminders(s: State, paint: Paint, now = new Date()): Reminder[] {
  const t0 = now.getTime();
  const today = toDay(now);
  const out: Reminder[] = [];
  for (let n = 0; n < DAYS_AHEAD; n++) {
    const day = addDays(today, n);
    for (const i of itemsOf(s.tasks, day)) {
      if (i.start === null || i.done || !i.task.remind) continue;
      out.push({
        id: `${i.task.id}:${day}`, type: 'plan', taskId: i.task.id, at: at(day, i.start) - s.settings.lead * 60000,
        title: i.task.title, text: i.task.dur ? `${clock(i.start)}, ${dur(i.task.dur)}` : clock(i.start), path: 'bugun', color: paint.kind(i.task.kind),
        session: sessionFor(i.task, segsFor(i.task.dur, s.settings), paint),
      });
    }
    if (n < 7) {
      const { brief, review } = s.settings;
      if (brief !== null) out.push({ id: `sabah:${day}`, type: 'brief', at: at(day, brief), title: 'Bugünün planı', text: morning(s, day), path: 'bugun' });
      if (review !== null) out.push({ id: `aksam:${day}`, type: 'brief', at: at(day, review), title: 'Günü kapat', text: evening(s, day, today), path: 'bugun' });
    }
  }
  return out.filter((r) => r.at > t0).sort((a, b) => a.at - b.at).slice(0, MAX);
}
