import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { daysInMonth, MONTHS, type Day } from '../../lib/dates';
import { SIDE, YEAR } from '../../lib/grid';
import { dayStat } from '../../lib/plan';
import type { Kind, Task } from '../../lib/types';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { T } from '../kit';
import { useInner } from '../Page';
import { Legend } from './MonthView';

const two = (n: number) => String(n).padStart(2, '0');
type Paths = { full: Partial<Record<Kind, string>>; faint: Partial<Record<Kind, string>>; thread: string; none: string; woven: number };
/** Bir ayın ilmekleri, 31x1 birimlik kutuda */
function weave(tasks: Task[], year: number, m: number, now: Day): Paths {
  const p: Paths = { full: {}, faint: {}, thread: '', none: '', woven: 0 };
  for (let d = 1; d <= daysInMonth(year, m); d++) {
    const id = `${year}-${two(m + 1)}-${two(d)}`;
    const s = dayStat(tasks, id);
    const x = d - 1;
    if (s.done && s.kind) {
      p.woven++;
      // bitirme oranı ilmeğin boyunu verir
      const h = 0.35 + 0.6 * s.ratio;
      p.full[s.kind] = `${p.full[s.kind] ?? ''}M${x + 0.05} ${1 - h}h.9V1h-.9z`;
      if (s.ratio < 1) p.faint[s.kind] = `${p.faint[s.kind] ?? ''}M${x + 0.05} .05h.9V${1 - h}h-.9z`;
    } else if (id > now) p.thread += `M${x + 0.5} 0V1`;
    else if (s.kind) p.faint[s.kind] = `${p.faint[s.kind] ?? ''}M${x + 0.05} .05h.9V1h-.9z`;
    else p.none += `M${x + 0.05} .05h.9V1h-.9z`;
  }
  return p;
}
/** Yılın bir satırı; geçiş sahnesi de bunu çizer */
export const MonthRow = memo(function MonthRow({ year, m, now, w }: { year: number; m: number; now: Day; w: number }) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const p = useMemo(() => weave(tasks, year, m, now), [tasks, year, m, now]);
  const on = now.slice(0, 7) === `${year}-${two(m + 1)}`;
  return (
    <View style={styles.row}>
      <T size="xs" w={on ? 'b' : 'm'} soft={!on} style={{ width: YEAR.name }}>{MONTHS[m].slice(0, 3)}</T>
      <Svg width={w - YEAR.name} height={YEAR.svg} viewBox="0 0 31 1" preserveAspectRatio="none">
        <Path d={p.none} fill={t.sunk} />
        <Path d={p.thread} stroke={t.warp} strokeWidth={0.12} />
        {Object.keys(p.faint).map((k) => <Path key={`f${k}`} d={p.faint[k]} fill={t.kind[k]} opacity={0.28} />)}
        {Object.keys(p.full).map((k) => <Path key={k} d={p.full[k]} fill={t.kind[k]} />)}
      </Svg>
    </View>
  );
});

/** 12 satır (ay), 31 sütun (gün). Biten günler dolu ilmek, planlı günler açık, gelecek çıplak iplik. */
export function YearView({ day, now, onMonth }: { day: Day; now: Day; onMonth: (d: Day) => void }) {
  const tasks = useStore((s) => s.tasks);
  const w = useInner() - 2 * SIDE;
  const year = Number(day.slice(0, 4));
  const { used, woven } = useMemo(() => {
    const all = MONTHS.map((_, m) => weave(tasks, year, m, now));
    return { used: all.flatMap((p) => [...Object.keys(p.full), ...Object.keys(p.faint)]), woven: all.reduce((n, p) => n + p.woven, 0) };
  }, [tasks, year, now]);
  return (
    <View style={{ paddingTop: YEAR.top }}>
      {MONTHS.map((name, m) => (
        <Pressable key={name} accessibilityRole="button" accessibilityLabel={`${name} ayını aç`} onPress={() => onMonth(`${year}-${two(m + 1)}-01`)} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <MonthRow year={year} m={m} now={now} w={w} />
        </Pressable>
      ))}
      <Legend used={used} />
      <T size="s" soft style={{ marginTop: 10 }}>{woven ? `Bu yıl ${woven} gün dokundu.` : 'Bir iş bitirdiğin gün buraya bir ilmek düşer.'}</T>
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', height: YEAR.row } });
