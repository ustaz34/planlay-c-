// Gün, hafta, ay ve yıl arasındaki geçişin sahneleri. z sürekli bir sayıdır: 0 gün, 1 hafta, 2 ay, 3 yıl.
// Her sahne iki komşu görünümün öğelerini bir yerden öbürüne taşır; yalnız transform ve opacity değişir.
import { createContext, memo, useContext, useMemo, type ComponentProps, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useNativeGesture, type PinchGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import { clock, DAYS2, daysInMonth, fromDay, monthOf, MONTHS, toDay, weekday, weekOf, type Day } from '../../lib/dates';
import { DAY, daySpan, MONTH, monthCell, PX, rowOf, SIDE, WEEK, weekCol, weekSpan, YEAR, yearTick, type Rect } from '../../lib/grid';
import { dayStat, itemsOf, monthGrid } from '../../lib/plan';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { Serif, T } from '../kit';
import { Scroll } from '../Page';
import { DayEye } from './MonthView';
import { MonthRow } from './YearView';

export const PinchCtx = createContext<{ pinch: PinchGesture; locked: boolean } | null>(null);
/** İki parmak yakınlaştırırken kaydırma karışmaz */
export function PlanScroll(p: ComponentProps<typeof Scroll>) {
  const { pinch, locked } = useContext(PinchCtx)!;
  const native = useNativeGesture({ simultaneousWith: pinch });
  return <GestureDetector gesture={native}><Scroll scrollEnabled={!locked} {...p} /></GestureDetector>;
}

type P = SharedValue<number>;
/** [p0, saydamlık0, p1, saydamlık1] */
type Fade = readonly [number, number, number, number];
const FULL: Fade = [0, 1, 1, 1];
/** Renkli dikdörtgen: p 0 iken a, 1 iken b */
function Box({ p, a, b, color, o = FULL }: { p: P; a: Rect; b: Rect; color: string; o?: Fade }) {
  const st = useAnimatedStyle(() => {
    const q = p.value;
    return {
      opacity: interpolate(q, [o[0], o[2]], [o[1], o[3]], 'clamp'),
      transform: [{ translateX: a.x + (b.x - a.x) * q }, { translateY: a.y + (b.y - a.y) * q }, { scaleX: (a.w + (b.w - a.w) * q) / 100 }, { scaleY: (a.h + (b.h - a.h) * q) / 100 }],
    };
  });
  return <Animated.View style={[styles.box, { backgroundColor: color }, st]} />;
}
type Spot = { x: number; y: number; s?: number };
/** Sol üst köşesinden yerleşen içerik; s ölçek, köşeden büyür */
function Move({ p, a, b, o = FULL, children }: { p: P; a: Spot; b: Spot; o?: Fade; children: ReactNode }) {
  const st = useAnimatedStyle(() => {
    const q = p.value, sa = a.s ?? 1, sb = b.s ?? 1;
    return { opacity: interpolate(q, [o[0], o[2]], [o[1], o[3]], 'clamp'), transform: [{ translateX: a.x + (b.x - a.x) * q }, { translateY: a.y + (b.y - a.y) * q }, { scale: sa + (sb - sa) * q }] };
  });
  return <Animated.View style={[styles.move, st]}>{children}</Animated.View>;
}

type SceneProps = { p: P; W: number; H: number; day: Day; now: { day: Day; min: number }; /** Görünümün kaydırması, sahnedeki yakın ve uzak görünüm için */ near: number | null; far: number };

/** Yakın: gün, uzak: hafta. Parmağın altındaki sütun güne açılır, komşular yana çekilir. */
const WeekDay = memo(function WeekDay({ p, W, H, day, now, near, far }: SceneProps) {
  const t = useTheme();
  const { tasks, settings } = useStore();
  const d = useMemo(() => {
    const days = weekOf(day).map((x) => ({ x, items: itemsOf(tasks, x) }));
    const at = weekday(day);
    const span = daySpan(days[at].items, settings, day === now.day ? now.min : null, H);
    return { days, at, span, week: weekSpan(days.flatMap((x) => x.items), settings) };
  }, [day, tasks, settings, now, H]);
  const { span, week, at } = d;
  const wide = W - 2 * SIDE - DAY.left;
  const wy = (m: number) => WEEK.top + week.y(m) - far;
  const dy = (m: number) => span.pills + DAY.top + (m - span.top0) * PX - (near ?? span.scroll);
  const mine = weekCol(W, at);
  const hours = Array.from({ length: (span.end - span.top0) / 60 + 1 }, (_, i) => span.top0 + i * 60);
  return <>
    {hours.map((h) => <Box key={h} p={p} a={{ x: SIDE + DAY.left, y: dy(h) + 0.5, w: wide, h: 1 }} b={{ x: mine.x, y: wy(h), w: mine.w, h: 1 }} color={t.line} o={[0, 1, 0.8, 0]} />)}
    {hours.map((h) => <Move key={`y${h}`} p={p} a={{ x: SIDE, y: dy(h) - 8 }} b={{ x: mine.x, y: wy(h) - 8, s: 0.5 }} o={[0, 1, 0.45, 0]}><T size="xs" soft style={{ fontVariant: ['tabular-nums'] }}>{h === 1440 ? '24:00' : clock(h)}</T></Move>)}
    {d.days.map(({ x, items }, c) => {
      const col = weekCol(W, c);
      const x0 = SIDE + DAY.left + (c - at) * W;
      const cols = c === at ? span.cols : daySpan(items, settings, null, H).cols;
      return <View key={x} style={StyleSheet.absoluteFill}>
        <Box p={p} a={{ x: x0, y: WEEK.top - 60, w: wide, h: H + 60 }} b={{ x: col.x, y: WEEK.top - far, w: col.w, h: WEEK.lane }} color={x === now.day ? t.panel : t.bg} o={[0, 0, 1, 1]} />
        <Box p={p} a={{ x: x0, y: 0, w: 1, h: H }} b={{ x: col.x, y: WEEK.top - far, w: 1, h: WEEK.lane }} color={t.line} o={[0.1, 0, 0.8, 1]} />
        <Box p={p} a={{ x: x0, y: -60, w: wide, h: 2 }} b={{ x: col.x, y: WEEK.top - 2 - far, w: col.w, h: 2 }} color={x === now.day ? t.accent : t.line} o={[0.1, 0, 0.7, 1]} />
        <Move p={p} a={{ x: x0 + (wide - col.w) / 2, y: -70, s: 1 }} b={{ x: col.x, y: -far }} o={[0.2, 0, 0.8, 1]}><Head day={x} now={now.day} w={col.w} /></Move>
        {cols.map(({ item: i, col: n, cols: of }) => {
          const s = i.start!, w = wide / of, a = { x: x0 + n * w, y: dy(s), w: w - 3, h: Math.max(24, i.task.dur * PX - 2) };
          const b = { x: col.x + 3, y: wy(s), w: col.w - 5, h: Math.max(5, week.y(i.end!) - week.y(s) - 1.5) };
          const ink = t.dye[t.dyeOf[i.task.kind]].yarn;
          return <View key={i.task.id} style={StyleSheet.absoluteFill}>
            <Box p={p} a={a} b={b} color={i.done ? t.line : t.kind[i.task.kind] + t.tint} o={i.done ? [0, 0.3, 1, 0.45] : FULL} />
            <Box p={p} a={{ ...a, w: of > 2 ? 6 : 13 }} b={{ ...b, w: 6 }} color={i.done ? t.line : ink} />
            {c === at && <Move p={p} a={{ x: a.x + (of > 2 ? 12 : 24), y: a.y + (a.h < 48 ? a.h / 2 - 11 : 5) }} b={{ x: b.x + 8, y: b.y, s: 0.4 }} o={[0, 1, 0.45, 0]}><View style={{ width: a.w - 30 }}><T size={a.h < 34 ? 's' : 'm'} w="s" soft={i.done} numberOfLines={1}>{i.task.title}</T></View></Move>}
          </View>;
        })}
      </View>;
    })}
  </>;
});
const Head = ({ day, now, w }: { day: Day; now: Day; w: number }) => {
  const t = useTheme();
  return <View style={{ width: w, alignItems: 'center', paddingTop: 6 }}><T size="xs" soft={day !== now} w={day === now ? 's' : 'r'}>{DAYS2[weekday(day)]}</T><Serif size={20} color={day === now ? t.ink : t.soft} style={{ lineHeight: 25 }}>{fromDay(day).getDate()}</Serif></View>;
};

/** Yakın: hafta, uzak: ay. Parmağın altındaki satır haftaya açılır, gözler iş şeritlerine dağılır. */
const MonthWeek = memo(function MonthWeek({ p, W, day, now, near, far }: SceneProps) {
  const t = useTheme();
  const { tasks, settings } = useStore();
  const d = useMemo(() => {
    const days = weekOf(day).map((x) => ({ x, items: itemsOf(tasks, x) }));
    return { days, week: weekSpan(days.flatMap((x) => x.items), settings), grid: monthGrid(monthOf(day)), rt: rowOf(day) };
  }, [day, tasks, settings]);
  const { rt, grid, week } = d;
  const sn = near ?? 0;
  const cw = monthCell(W, 0, 0).w;
  const bottom = WEEK.top + WEEK.lane;
  return <>
    {DAYS2.map((n, c) => <Move key={n} p={p} a={{ x: weekCol(W, c).x + (weekCol(W, c).w - cw) / 2, y: 6 - sn }} b={{ x: monthCell(W, 0, c).x, y: 12 - far }}><View style={{ width: cw }}><T size="xs" soft style={{ textAlign: 'center' }}>{n}</T></View></Move>)}
    {Array.from({ length: grid.length / 7 }, (_, r) => r).filter((r) => r !== rt).map((r) => (
      <Move key={r} p={p} a={{ x: SIDE - MONTH.bleed, y: r < rt ? (r - rt) * 130 : bottom + 40 + (r - rt - 1) * 130 }} b={{ x: SIDE - MONTH.bleed, y: monthCell(W, r, 0).y - far }} o={[0.15, 0, 0.85, 1]}>
        <View style={{ flexDirection: 'row' }}>{grid.slice(r * 7, r * 7 + 7).map((x, c) => <View key={c} style={{ width: cw }}>{x && <DayEye day={x} now={now.day} />}</View>)}</View>
      </Move>
    ))}
    {d.days.map(({ x, items }, c) => {
      const col = weekCol(W, c), cell = monthCell(W, rt, c), inside = monthOf(x) === monthOf(day);
      const eye = { x: cell.x + cw / 2 - 11, y: cell.y - far + 10, w: 22, h: 22 };
      return <View key={x} style={StyleSheet.absoluteFill}>
        <Box p={p} a={{ x: col.x, y: WEEK.top - sn, w: col.w, h: WEEK.lane }} b={{ x: cell.x, y: cell.y - far, w: cw, h: MONTH.cell }} color={x === now.day ? t.panel : t.bg} o={[0, 1, 0.8, 0]} />
        <Box p={p} a={{ x: col.x, y: WEEK.top - sn, w: 1, h: WEEK.lane }} b={{ x: cell.x, y: cell.y - far, w: 1, h: MONTH.cell }} color={t.line} o={[0, 1, 0.8, 0]} />
        <Box p={p} a={{ x: col.x, y: WEEK.top - 2 - sn, w: col.w, h: 2 }} b={{ x: cell.x + 14, y: cell.y - far + 60, w: cw - 28, h: 2 }} color={x === now.day ? t.accent : t.line} o={x === now.day ? FULL : [0, 1, 0.7, 0]} />
        {items.filter((i) => i.start !== null).map((i) => {
          const a = { x: col.x + 3, y: WEEK.top + week.y(i.start!) - sn, w: col.w - 5, h: Math.max(5, week.y(i.end!) - week.y(i.start!) - 1.5) };
          return <View key={i.task.id} style={StyleSheet.absoluteFill}>
            <Box p={p} a={a} b={eye} color={i.done ? t.line : t.kind[i.task.kind] + t.tint} o={[0.2, i.done ? 0.45 : 1, 0.85, 0]} />
            <Box p={p} a={{ ...a, w: 6 }} b={{ ...eye, w: 8 }} color={i.done ? t.line : t.dye[t.dyeOf[i.task.kind]].yarn} o={[0.2, 1, 0.85, 0]} />
          </View>;
        })}
        {inside && <Move p={p} a={{ x: col.x + col.w / 2 - cw * 0.9, y: WEEK.top + 90 - sn, s: 1.8 }} b={{ x: cell.x, y: cell.y - far }} o={[0.25, 0, 0.8, 1]}><View style={{ width: cw }}><DayEye day={x} now="" bare /></View></Move>}
        {/* sayı, haftanın başlığıyla ayın hücresi arasında tek bir yazı gibi gider gelir */}
        <Move p={p} a={{ x: col.x, y: 23 - sn }} b={{ x: cell.x + (cw - col.w * 0.65) / 2, y: cell.y - far + 41, s: 0.65 }} o={[0.3, 1, 0.9, 0]}><View style={{ width: col.w, alignItems: 'center' }}><Serif size={20} color={x === now.day ? t.ink : t.soft} style={{ lineHeight: 25 }}>{fromDay(x).getDate()}</Serif></View></Move>
        {inside && <Move p={p} a={{ x: col.x + col.w / 2 - cw * 0.75, y: 23 - sn, s: 1.5 }} b={{ x: cell.x, y: cell.y - far + 40.5 }} o={[0.5, 0, 1, 1]}><View style={{ width: cw }}><T size="xs" w={x === now.day ? 'b' : 'm'} soft={x !== now.day} style={{ textAlign: 'center' }}>{fromDay(x).getDate()}</T></View></Move>}
      </View>;
    })}
  </>;
});

/** Yakın: ay, uzak: yıl. Satırdaki her ilmek kendi gününün gözüne açılır. */
const YearMonth = memo(function YearMonth({ p, W, H, day, now, near, far }: SceneProps) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const year = Number(day.slice(0, 4)), m = Number(day.slice(5, 7)) - 1;
  const days = useMemo(() => Array.from({ length: daysInMonth(year, m) }, (_, i) => { const x = toDay(new Date(year, m, i + 1, 12)); return { x, s: dayStat(tasks, x) }; }), [tasks, year, m]);
  const sn = near ?? 0;
  const cw = monthCell(W, 0, 0).w;
  const y = (i: number) => YEAR.top + i * YEAR.row - far;
  return <>
    {MONTHS.map((_, i) => i !== m && (
      <Move key={i} p={p} a={{ x: SIDE, y: i < m ? -(m - i) * 44 : H * 0.8 + (i - m) * 44 }} b={{ x: SIDE, y: y(i) }} o={[0.2, 0, 0.9, 1]}><MonthRow year={year} m={i} now={now.day} w={W - 2 * SIDE} /></Move>
    ))}
    <Move p={p} a={{ x: SIDE, y: -30 }} b={{ x: SIDE, y: y(m) + (YEAR.row - 17) / 2 }} o={[0.3, 0, 0.9, 1]}><T size="xs" w={monthOf(now.day) === monthOf(day) ? 'b' : 'm'} soft={monthOf(now.day) !== monthOf(day)}>{MONTHS[m].slice(0, 3)}</T></Move>
    {DAYS2.map((n, c) => <Move key={n} p={p} a={{ x: monthCell(W, 0, c).x, y: 12 - sn }} b={{ x: monthCell(W, 0, c).x, y: -20 }} o={[0, 1, 0.6, 0]}><View style={{ width: cw }}><T size="xs" soft style={{ textAlign: 'center' }}>{n}</T></View></Move>)}
    {days.map(({ x, s }, i) => {
      const cell = monthCell(W, rowOf(x), weekday(x)), k = yearTick(W, m, i + 1);
      const at = { x: cell.x + cw / 2 - 11, y: cell.y - sn + 10, w: 22, h: 22 };
      const h = s.done && s.kind ? 0.35 + 0.6 * s.ratio : 0.95;
      const thin = !s.kind && x > now.day;
      return <View key={x} style={StyleSheet.absoluteFill}>
        <Box p={p} a={at} b={{ x: k.x + k.w * (thin ? 0.44 : 0.05), y: k.y - far + k.h * (1 - h), w: k.w * (thin ? 0.12 : 0.9), h: k.h * h }} color={s.kind ? t.kind[s.kind] : thin ? t.warp : t.sunk} o={[0.12, 0, 0.45, s.kind && !s.done ? 0.28 : 1]} />
        <Move p={p} a={{ x: cell.x, y: cell.y - sn }} b={{ x: k.x + k.w / 2 - cw * 0.1, y: k.y - far, s: 0.2 }} o={[0.15, 1, 0.6, 0]}><View style={{ width: cw }}><DayEye day={x} now={now.day} /></View></Move>
      </View>;
    })}
  </>;
});

const SCENES = [WeekDay, MonthWeek, YearMonth];
export type Trip = { from: number; lo: number; hi: number; day: Day; scroll: number };
function Layer({ i, z, trip, W, H, now }: { i: number; z: P; trip: Trip; W: number; H: number; now: { day: Day; min: number } }) {
  const p = useDerivedValue(() => Math.max(0, Math.min(1, z.value - i)));
  const { lo, hi } = trip;
  const show = useAnimatedStyle(() => ({ opacity: Math.max(lo, Math.min(hi, Math.floor(z.value))) === i ? 1 : 0 }));
  const Scene = SCENES[i];
  return <Animated.View style={[StyleSheet.absoluteFill, show]}><Scene p={p} W={W} H={H} day={trip.day} now={now} near={trip.from === i ? trip.scroll : i === 0 ? null : 0} far={trip.from === i + 1 ? trip.scroll : 0} /></Animated.View>;
}
export function Scenes({ z, veil, trip, W, H, now }: { z: P; veil: P; trip: Trip; W: number; H: number; now: { day: Day; min: number } }) {
  const st = useAnimatedStyle(() => ({ opacity: veil.value }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, st]}>
      {[0, 1, 2].filter((i) => i >= trip.lo && i <= trip.hi).map((i) => <Layer key={i} i={i} z={z} trip={trip} W={W} H={H} now={now} />)}
    </Animated.View>
  );
}
const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0, width: 100, height: 100, transformOrigin: '0% 0%' },
  move: { position: 'absolute', left: 0, top: 0, transformOrigin: '0% 0%' },
});
