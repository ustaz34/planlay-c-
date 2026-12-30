// Oturum hesabı saatten yapılır. Aynısı modules/live/.../Session.kt içinde; ikisi birlikte değişmeli.
import type { Kind } from './types';

export type Seg = { k: 'f' | 'b'; ms: number };
export type Session = {
  id: string; taskId: string; title: string; kind: Kind; color: string; restColor: string;
  segs: Seg[]; acc: number; since: number; skipped: number;
};

export const MIN = 60_000;
export const total = (s: { segs: Seg[] }) => s.segs.reduce((a, x) => a + x.ms, 0);
export const elapsed = (s: Session, now: number) => Math.min(total(s), Math.max(0, s.acc + (s.since > 0 ? Math.max(0, now - s.since) : 0)));
export const isOver = (s: Session, now: number) => elapsed(s, now) >= total(s);

export function where(s: Session, now: number) {
  const e = elapsed(s, now);
  let start = 0;
  for (let i = 0; i < s.segs.length; i++) {
    const end = start + s.segs[i].ms;
    if (e < end || i === s.segs.length - 1) return { i, seg: s.segs[i], start, end, into: e - start, left: end - e };
    start = end;
  }
  throw new Error('boş oturum');
}

export function focusMs(s: Session, now: number) {
  const e = elapsed(s, now);
  let start = 0, sum = 0;
  for (const g of s.segs) {
    if (g.k === 'f') sum += Math.min(g.ms, Math.max(0, e - start));
    start += g.ms;
  }
  return Math.max(0, sum - s.skipped);
}

export const pause = (s: Session, now: number): Session => ({ ...s, acc: elapsed(s, now), since: 0 });
export const resume = (s: Session, now: number): Session => (s.since > 0 ? s : { ...s, since: now });
export const skip = (s: Session, now: number): Session => {
  const w = where(s, now);
  return { ...s, skipped: s.skipped + (w.seg.k === 'f' ? w.left : 0), acc: w.end, since: s.since > 0 ? now : 0 };
};
export const extend = (s: Session, now: number, ms = 5 * MIN): Session => {
  const { i } = where(s, now);
  return { ...s, segs: s.segs.map((g, k) => (k === i ? { ...g, ms: g.ms + ms } : g)) };
};

/** Son turdan sonra mola yok; her dördüncü turdan sonra uzun mola */
export function plan(focus: number, rest: number, longRest: number, rounds: number): Seg[] {
  const out: Seg[] = [];
  for (let r = 1; r <= rounds; r++) {
    out.push({ k: 'f', ms: focus * MIN });
    if (r < rounds && rest > 0) out.push({ k: 'b', ms: (r % 4 === 0 ? longRest : rest) * MIN });
  }
  return out;
}
