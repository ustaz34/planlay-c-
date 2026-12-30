// Gün, hafta, ay ve yıl arasındaki geçişin sahneleri, çizimden bağımsız veri olarak. z sürekli bir sayıdır: 0 gün, 1 hafta, 2 ay, 3 yıl.
// Her sahne iki komşu görünümün öğelerini bir yerden öbürüne taşır. Android'de modules/scene tek bir tuvale çizer,
// web'de src/ui/plan/Zoom.tsx aynı veriyi görünümlerle gösterir.
import { clock, DAYS2, daysInMonth, fromDay, monthOf, MONTHS, toDay, weekday, weekOf, type Day } from './dates';
import { DAY, daySpan, MONTH, monthCell, PX, rowOf, SIDE, WEEK, weekCol, weekSpan, YEAR, yearCell, yearTick, type Rect } from './grid';
import type { Dye, Motif } from './kinds';
import { EYE_ROWS, eyeRows, SIGN } from './motif';
import { dayStat, itemsOf, monthGrid } from './plan';
import type { Kind, Settings, Task } from './types';

/** [p0, saydamlık0, p1, saydamlık1] */
export type Fade = readonly [number, number, number, number];
export type Spot = { x: number; y: number; s?: number };
/** r yazı ağırlığı; serif kitap harfi */
export type Face = 'r' | 'm' | 's' | 'b' | 'serif';
export type Part =
  | { t: 'r'; x: number; y: number; w: number; h: number; c: string }
  /** Tek satır yazı: w enindeki kutuda, sığmazsa üç noktayla kesilir; u alt çizgi rengi */
  | { t: 't'; x: number; y: number; w: number; s: string; f: Face; z: number; l: number; c: string; mid?: boolean; u?: string }
  /** Yol: k ölçekle büyür; w verilirse çizgi, verilmezse dolgu */
  | { t: 'p'; x: number; y: number; k: number; d: string; c: string; w?: number; o?: number };
/** Kutu: p 0 iken a, 1 iken b. Küme: parçalarıyla birlikte taşınır, s ölçek sol üst köşeden büyür. */
export type Sprite = { a: Rect; b: Rect; c: string; o: Fade } | { a: Spot; b: Spot; o: Fade; kids: Part[] };

export type Look = {
  bg: string; panel: string; sunk: string; line: string; ink: string; soft: string; accent: string; warp: string; tint: string;
  kind: Record<Kind, string>; dyeOf: Record<Kind, Dye>; motif: Record<Kind, Motif>; dye: Record<Dye, { yarn: string }>;
};
export type SceneIn = {
  t: Look; tasks: Task[]; settings: Settings; W: number; H: number; day: Day; now: { day: Day; min: number };
  /** Görünümlerin kaydırması; yakın gün görünümünde null ise açılış kaydırması */
  near: number | null; far: number;
  /** Telefonun yazı büyüklüğü */
  font: number;
};

const FULL: Fade = [0, 1, 1, 1];
const SIZE = { xs: [13, 17], s: [15, 20], m: [17, 23] } as const;

/** Bir boydaki yazı; ölçüler src/ui/kit.tsx T ve Serif ile aynı */
const writer = (font: number) => {
  const k = Math.min(1.4, font), ks = Math.min(1.3, font);
  return {
    line: (size: keyof typeof SIZE) => SIZE[size][1] * k,
    say: (s: string, size: keyof typeof SIZE, f: Face, c: string, x: number, y: number, w: number, more?: { mid?: boolean; u?: string }): Part => ({ t: 't', x, y, w, s, f, z: SIZE[size][0] * k, l: SIZE[size][1] * k, c, ...more }),
    serif: (s: string, c: string, x: number, y: number, w: number): Part => ({ t: 't', x, y, w, s, f: 'serif', z: 20 * ks, l: 25 * ks, c, mid: true }),
  };
};
/** src/ui/Kilim.tsx Eye ile aynı göz */
function eye(x: number, y: number, size: number, ratio: number, color: string, bg: string, motif: Motif): Part[] {
  const m = SIGN[motif], n = eyeRows(ratio), all = n === EYE_ROWS, k = size / 8.8, at = { x: x + 0.4 * k, y: y + 0.4 * k, k };
  return [
    ...(n > 0 ? [{ t: 'p', ...at, d: m.rows[n], c: color } as const] : []),
    { t: 'p', ...at, d: m.line, c: color, w: (1.25 * 8.8) / size },
    ...((all || n === 0) && m.core ? [{ t: 'p', ...at, d: m.core, c: all ? bg : color, o: all ? 1 : 0.4 } as const] : []),
  ];
}
/** Ayın bir hücresi (src/ui/plan/MonthView.tsx DayEye), sol üst köşesi x, 0 */
function dayEye(p: SceneIn, day: Day, x: number, cw: number, bare = false): Part[] {
  const { t } = p, s = dayStat(p.tasks, day), w = writer(p.font), on = day === p.now.day && !bare;
  const top = (MONTH.cell - (MONTH.eye + 3 + w.line('xs') + 2)) / 2;
  return [
    ...eye(x + (cw - MONTH.eye) / 2, top, MONTH.eye, s.kind ? s.ratio : 0, s.kind ? t.kind[s.kind] : t.warp, t.bg, s.kind ? t.motif[s.kind] : 'goz'),
    ...(bare ? [] : [w.say(String(fromDay(day).getDate()), 'xs', on ? 'b' : 'm', on ? t.ink : t.soft, x, top + MONTH.eye + 3, cw, { mid: true, u: on ? t.accent : undefined })]),
  ];
}

/** Yakın: gün, uzak: hafta. Parmağın altındaki sütun güne açılır, komşular yana çekilir. */
function weekDay(p: SceneIn): Sprite[] {
  const { t, tasks, settings, W, H, day, now, near, far } = p, w = writer(p.font), out: Sprite[] = [];
  const days = weekOf(day).map((x) => ({ x, items: itemsOf(tasks, x) }));
  const at = weekday(day);
  const span = daySpan(days[at].items, settings, day === now.day ? now.min : null, H), week = weekSpan(days.flatMap((x) => x.items), settings);
  const wide = W - 2 * SIDE - DAY.left;
  const wy = (m: number) => WEEK.top + week.y(m) - far;
  const dy = (m: number) => span.pills + DAY.top + (m - span.top0) * PX - (near ?? span.scroll);
  const mine = weekCol(W, at);
  for (let h = span.top0; h <= span.end; h += 60) {
    // ekranın dışında başlayıp dışında biten çizgi hiç çizilmez
    if (dy(h) < -60 || dy(h) > H + 60) continue;
    out.push({ a: { x: SIDE + DAY.left, y: dy(h) + 0.5, w: wide, h: 1 }, b: { x: mine.x, y: wy(h), w: mine.w, h: 1 }, c: t.line, o: [0, 1, 0.8, 0] });
    out.push({ a: { x: SIDE, y: dy(h) - 8 }, b: { x: mine.x, y: wy(h) - 8, s: 0.5 }, o: [0, 1, 0.45, 0], kids: [w.say(h === 1440 ? '24:00' : clock(h), 'xs', 'r', t.soft, 0, 0, DAY.left)] });
  }
  days.forEach(({ x, items }, c) => {
    const col = weekCol(W, c), x0 = SIDE + DAY.left + (c - at) * W, on = x === now.day;
    const cols = c === at ? span.cols : daySpan(items, settings, null, H).cols;
    out.push({ a: { x: x0, y: WEEK.top - 60, w: wide, h: H + 60 }, b: { x: col.x, y: WEEK.top - far, w: col.w, h: WEEK.lane }, c: on ? t.panel : t.bg, o: [0, 0, 1, 1] });
    out.push({ a: { x: x0, y: 0, w: 1, h: H }, b: { x: col.x, y: WEEK.top - far, w: 1, h: WEEK.lane }, c: t.line, o: [0.1, 0, 0.8, 1] });
    out.push({ a: { x: x0, y: -60, w: wide, h: 2 }, b: { x: col.x, y: WEEK.top - 2 - far, w: col.w, h: 2 }, c: on ? t.accent : t.line, o: [0.1, 0, 0.7, 1] });
    out.push({ a: { x: x0 + (wide - col.w) / 2, y: -70 }, b: { x: col.x, y: -far }, o: [0.2, 0, 0.8, 1], kids: [
      w.say(DAYS2[weekday(x)], 'xs', on ? 's' : 'r', on ? t.ink : t.soft, 0, 6, col.w, { mid: true }), w.serif(String(fromDay(x).getDate()), on ? t.ink : t.soft, 0, 6 + w.line('xs'), col.w)] });
    for (const { item: i, col: n, cols: of } of cols) {
      const s = i.start!, cw = wide / of, free = !i.task.dur;
      const a = { x: x0 + n * cw, y: dy(s), w: cw - 3, h: Math.max(24, i.task.dur * PX - 2) };
      const b = { x: col.x + 3, y: wy(s), w: col.w - 5, h: free ? 5 : Math.max(5, week.y(i.end!) - week.y(s) - 1.5) };
      const ink = t.dye[t.dyeOf[i.task.kind]].yarn;
      // süresiz işin zemini yoktur, yalnız işareti
      if (!free) out.push({ a, b, c: i.done ? t.line : t.kind[i.task.kind] + t.tint, o: i.done ? [0, 0.3, 1, 0.45] : FULL });
      out.push({ a: { ...a, w: of > 2 ? 6 : 13 }, b: { ...b, w: free ? b.w : 6 }, c: i.done ? t.line : ink, o: FULL });
      if (c === at) {
        const size = a.h < 34 ? 's' : 'm';
        out.push({ a: { x: a.x + (of > 2 ? 12 : 24), y: a.y + (a.h < 48 ? a.h / 2 - 11 : 5) }, b: { x: b.x + 8, y: b.y, s: 0.4 }, o: [0, 1, 0.45, 0], kids: [w.say(i.task.title, size, 's', i.done ? t.soft : t.ink, 0, 0, Math.max(20, a.w - 30))] });
      }
    }
  });
  return out;
}

/** Yakın: hafta, uzak: ay. Parmağın altındaki satır haftaya açılır, gözler iş şeritlerine dağılır. */
function monthWeek(p: SceneIn): Sprite[] {
  const { t, tasks, settings, W, day, now, near, far } = p, w = writer(p.font), out: Sprite[] = [];
  const days = weekOf(day).map((x) => ({ x, items: itemsOf(tasks, x) }));
  const week = weekSpan(days.flatMap((x) => x.items), settings), grid = monthGrid(monthOf(day)), rt = rowOf(day);
  const sn = near ?? 0, cw = monthCell(W, 0, 0).w, bottom = WEEK.top + WEEK.lane;
  DAYS2.forEach((n, c) => out.push({ a: { x: weekCol(W, c).x + (weekCol(W, c).w - cw) / 2, y: 6 - sn }, b: { x: monthCell(W, 0, c).x, y: 12 - far }, o: FULL, kids: [w.say(n, 'xs', 'r', t.soft, 0, 0, cw, { mid: true })] }));
  for (let r = 0; r < grid.length / 7; r++) {
    if (r === rt) continue;
    out.push({ a: { x: SIDE - MONTH.bleed, y: r < rt ? (r - rt) * 130 : bottom + 40 + (r - rt - 1) * 130 }, b: { x: SIDE - MONTH.bleed, y: monthCell(W, r, 0).y - far }, o: [0.15, 0, 0.85, 1],
      kids: grid.slice(r * 7, r * 7 + 7).flatMap((x, c) => (x ? dayEye(p, x, c * cw, cw) : [])) });
  }
  days.forEach(({ x, items }, c) => {
    const col = weekCol(W, c), cell = monthCell(W, rt, c), inside = monthOf(x) === monthOf(day), on = x === now.day;
    const to = { x: cell.x + cw / 2 - 11, y: cell.y - far + 10, w: 22, h: 22 };
    out.push({ a: { x: col.x, y: WEEK.top - sn, w: col.w, h: WEEK.lane }, b: { x: cell.x, y: cell.y - far, w: cw, h: MONTH.cell }, c: on ? t.panel : t.bg, o: [0, 1, 0.8, 0] });
    out.push({ a: { x: col.x, y: WEEK.top - sn, w: 1, h: WEEK.lane }, b: { x: cell.x, y: cell.y - far, w: 1, h: MONTH.cell }, c: t.line, o: [0, 1, 0.8, 0] });
    out.push({ a: { x: col.x, y: WEEK.top - 2 - sn, w: col.w, h: 2 }, b: { x: cell.x + 14, y: cell.y - far + 60, w: cw - 28, h: 2 }, c: on ? t.accent : t.line, o: on ? FULL : [0, 1, 0.7, 0] });
    for (const i of items) {
      if (i.start === null) continue;
      const free = !i.task.dur, a = { x: col.x + 3, y: WEEK.top + week.y(i.start) - sn, w: col.w - 5, h: free ? 5 : Math.max(5, week.y(i.end!) - week.y(i.start) - 1.5) };
      if (!free) out.push({ a, b: to, c: i.done ? t.line : t.kind[i.task.kind] + t.tint, o: [0.2, i.done ? 0.45 : 1, 0.85, 0] });
      out.push({ a: { ...a, w: free ? a.w : 6 }, b: { ...to, w: 8 }, c: i.done ? t.line : t.dye[t.dyeOf[i.task.kind]].yarn, o: [0.2, 1, 0.85, 0] });
    }
    const date = String(fromDay(x).getDate());
    if (inside) out.push({ a: { x: col.x + col.w / 2 - cw * 0.9, y: WEEK.top + 90 - sn, s: 1.8 }, b: { x: cell.x, y: cell.y - far }, o: [0.25, 0, 0.8, 1], kids: dayEye(p, x, 0, cw, true) });
    // sayı, haftanın başlığıyla ayın hücresi arasında tek bir yazı gibi gider gelir
    out.push({ a: { x: col.x, y: 23 - sn }, b: { x: cell.x + (cw - col.w * 0.65) / 2, y: cell.y - far + 41, s: 0.65 }, o: [0.3, 1, 0.9, 0], kids: [w.serif(date, on ? t.ink : t.soft, 0, 0, col.w)] });
    if (inside) out.push({ a: { x: col.x + col.w / 2 - cw * 0.75, y: 23 - sn, s: 1.5 }, b: { x: cell.x, y: cell.y - far + 40.5 }, o: [0.5, 0, 1, 1], kids: [w.say(date, 'xs', on ? 'b' : 'm', on ? t.ink : t.soft, 0, 0, cw, { mid: true })] });
  });
  return out;
}

/** Yılın bir satırı (src/ui/plan/YearView.tsx MonthRow), sol üst köşesi 0, 0 */
function monthRow(p: SceneIn, year: number, m: number): Part[] {
  const { t, W } = p, w = writer(p.font), on = p.now.day.slice(0, 7) === toDay(new Date(year, m, 1, 12)).slice(0, 7), u = yearCell(W), top = (YEAR.row - YEAR.svg) / 2;
  const out: Part[] = [w.say(MONTHS[m].slice(0, 3), 'xs', on ? 'b' : 'm', on ? t.ink : t.soft, 0, (YEAR.row - w.line('xs')) / 2, YEAR.name)];
  for (let d = 1; d <= daysInMonth(year, m); d++) {
    const id = toDay(new Date(year, m, d, 12)), s = dayStat(p.tasks, id), x = YEAR.name + (d - 1) * u;
    const bar = (from: number, to: number, c: string) => out.push({ t: 'r', x: x + u * 0.05, y: top + YEAR.svg * from, w: u * 0.9, h: YEAR.svg * (to - from), c });
    if (s.done && s.kind) {
      const h = 0.35 + 0.6 * s.ratio;
      if (s.ratio < 1) bar(0.05, 1 - h, `${t.kind[s.kind]}47`);
      bar(1 - h, 1, t.kind[s.kind]);
    } else if (id > p.now.day) out.push({ t: 'r', x: x + u * 0.44, y: top, w: u * 0.12, h: YEAR.svg, c: t.warp });
    else bar(0.05, 1, s.kind ? `${t.kind[s.kind]}47` : t.sunk);
  }
  return out;
}
/** Yakın: ay, uzak: yıl. Satırdaki her ilmek kendi gününün gözüne açılır. */
function yearMonth(p: SceneIn): Sprite[] {
  const { t, W, H, day, now, near, far } = p, w = writer(p.font), out: Sprite[] = [];
  const year = Number(day.slice(0, 4)), m = Number(day.slice(5, 7)) - 1, sn = near ?? 0, cw = monthCell(W, 0, 0).w;
  const y = (i: number) => YEAR.top + i * YEAR.row - far;
  MONTHS.forEach((_, i) => { if (i !== m) out.push({ a: { x: SIDE, y: i < m ? -(m - i) * 44 : H * 0.8 + (i - m) * 44 }, b: { x: SIDE, y: y(i) }, o: [0.2, 0, 0.9, 1], kids: monthRow(p, year, i) }); });
  const here = monthOf(now.day) === monthOf(day);
  out.push({ a: { x: SIDE, y: -30 }, b: { x: SIDE, y: y(m) + (YEAR.row - 17) / 2 }, o: [0.3, 0, 0.9, 1], kids: [w.say(MONTHS[m].slice(0, 3), 'xs', here ? 'b' : 'm', here ? t.ink : t.soft, 0, 0, YEAR.name)] });
  DAYS2.forEach((n, c) => out.push({ a: { x: monthCell(W, 0, c).x, y: 12 - sn }, b: { x: monthCell(W, 0, c).x, y: -20 }, o: [0, 1, 0.6, 0], kids: [w.say(n, 'xs', 'r', t.soft, 0, 0, cw, { mid: true })] }));
  for (let d = 1; d <= daysInMonth(year, m); d++) {
    const x = toDay(new Date(year, m, d, 12)), s = dayStat(p.tasks, x), cell = monthCell(W, rowOf(x), weekday(x)), k = yearTick(W, m, d);
    const h = s.done && s.kind ? 0.35 + 0.6 * s.ratio : 0.95, thin = !s.kind && x > now.day;
    out.push({ a: { x: cell.x + cw / 2 - 11, y: cell.y - sn + 10, w: 22, h: 22 }, b: { x: k.x + k.w * (thin ? 0.44 : 0.05), y: k.y - far + k.h * (1 - h), w: k.w * (thin ? 0.12 : 0.9), h: k.h * h }, c: s.kind ? t.kind[s.kind] : thin ? t.warp : t.sunk, o: [0.12, 0, 0.45, s.kind && !s.done ? 0.28 : 1] });
    out.push({ a: { x: cell.x, y: cell.y - sn }, b: { x: k.x + k.w / 2 - cw * 0.1, y: k.y - far, s: 0.2 }, o: [0.15, 1, 0.6, 0], kids: dayEye(p, x, 0, cw) });
  }
  return out;
}

/** i: 0 gün ile hafta, 1 hafta ile ay, 2 ay ile yıl arası */
export const scene = (i: number, p: SceneIn): Sprite[] => [weekDay, monthWeek, yearMonth][i](p);

/** Yerel tuval için sıkı biçim: yollar bir kez yazılır, sayılar kısalır */
export function pack(list: Sprite[]): string {
  const paths: string[] = [], at = new Map<string, number>();
  const ref = (d: string) => { let n = at.get(d); if (n === undefined) { n = paths.length; at.set(d, n); paths.push(d); } return n; };
  const n = (v: number) => Math.round(v * 100) / 100;
  const part = (k: Part) => (k.t === 'r' ? [0, n(k.x), n(k.y), n(k.w), n(k.h), k.c]
    : k.t === 't' ? [1, n(k.x), n(k.y), n(k.w), k.s, k.f, n(k.z), n(k.l), k.c, k.mid ? 1 : 0, k.u ?? '']
      : [2, n(k.x), n(k.y), n(k.k), ref(k.d), k.c, n(k.w ?? 0), k.o ?? 1]);
  const body = list.map((s) => ('kids' in s
    ? [1, n(s.a.x), n(s.a.y), s.a.s ?? 1, n(s.b.x), n(s.b.y), s.b.s ?? 1, ...s.o, s.kids.map(part)]
    : [0, n(s.a.x), n(s.a.y), n(s.a.w), n(s.a.h), n(s.b.x), n(s.b.y), n(s.b.w), n(s.b.h), ...s.o, s.c]));
  return JSON.stringify({ paths, body });
}
