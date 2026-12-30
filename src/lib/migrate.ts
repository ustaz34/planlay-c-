// Eski kayıtları bugünkü biçime taşır. Sürümler üst üste uygulanır; hiçbir iş ya da kayıt düşürülmez.
import { weekday, type Day } from './dates';
import { BUILTIN, safeKind, type KindDef } from './kinds';
import { WORKDAYS, type Rule } from './repeat';

/** 1.0.0'daki dört tekrar sözcüğü */
export function oldRepeat(r: unknown, day: Day | null): Rule | null {
  if (r && typeof r === 'object') return r as Rule;
  if (r === 'daily') return { unit: 'day', every: 1 };
  if (r === 'weekdays') return { unit: 'week', every: 1, days: WORKDAYS };
  if (r === 'weekly') return { unit: 'week', every: 1, ...(day ? { days: [weekday(day)] } : null) };
  return null;
}
type Any = Record<string, unknown>;
const list = (x: unknown): Any[] => (Array.isArray(x) ? (x as Any[]) : []);

export const VERSION = 2;
export function migrate(saved: unknown, from: number): unknown {
  if (!saved || typeof saved !== 'object') return saved;
  let s = saved as Any;
  if (from < 2) s = { ...s, kinds: BUILTIN, tasks: list(s.tasks).map((t) => ({ ...t, repeat: oldRepeat(t.repeat, t.day as Day | null) })) };
  // tür listesi her sürümde bütün kayıtları karşılamalı
  const kinds = (Array.isArray(s.kinds) && s.kinds.length ? s.kinds : BUILTIN) as KindDef[];
  const fix = (x: Any) => ({ ...x, kind: safeKind(kinds, String(x.kind)) });
  return { ...s, kinds, tasks: list(s.tasks).map(fix), goals: list(s.goals).map(fix), logs: list(s.logs).map(fix) };
}
