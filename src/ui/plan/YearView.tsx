import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { daysInMonth, MONTHS, type Day } from '../../lib/dates';
import { dayStat } from '../../lib/plan';
import type { Kind } from '../../lib/types';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { T } from '../kit';
import { Legend } from './MonthView';

const NAME = 34;
const ROW = 26;
const two = (n: number) => String(n).padStart(2, '0');

/** 12 satır (ay), 31 sütun (gün). Biten günler dolu ilmek, planlı günler açık, gelecek çıplak iplik. */
export function YearView({ day, now, onMonth }: { day: Day; now: Day; onMonth: (d: Day) => void }) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const [w, setW] = useState(0);
  const year = Number(day.slice(0, 4));
  const { months, woven } = useMemo(() => {
    let n = 0;
    const list = MONTHS.map((_, m) => {
      const full: Partial<Record<Kind, string>> = {};
      const faint: Partial<Record<Kind, string>> = {};
      let thread = '';
      let none = '';
      for (let d = 1; d <= daysInMonth(year, m); d++) {
        const id = `${year}-${two(m + 1)}-${two(d)}`;
        const s = dayStat(tasks, id);
        const x = d - 1;
        if (s.done && s.kind) {
          n++;
          // bitirme oranı ilmeğin boyunu verir
          const h = 0.35 + 0.6 * s.ratio;
          full[s.kind] = `${full[s.kind] ?? ''}M${x + 0.05} ${1 - h}h.9V1h-.9z`;
          if (s.ratio < 1) faint[s.kind] = `${faint[s.kind] ?? ''}M${x + 0.05} .05h.9V${1 - h}h-.9z`;
        } else if (id > now) thread += `M${x + 0.5} 0V1`;
        else if (s.kind) faint[s.kind] = `${faint[s.kind] ?? ''}M${x + 0.05} .05h.9V1h-.9z`;
        else none += `M${x + 0.05} .05h.9V1h-.9z`;
      }
      return { full, faint, thread, none };
    });
    return { months: list, woven: n };
  }, [tasks, year, now]);
  const cell = (w - NAME) / 31;
  return (
    <View style={{ paddingTop: 14 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 && months.map((m, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${MONTHS[i]} ayını aç`} onPress={() => onMonth(`${year}-${two(i + 1)}-01`)} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
          <T size="xs" w={now.slice(0, 7) === `${year}-${two(i + 1)}` ? 'b' : 'm'} soft={now.slice(0, 7) !== `${year}-${two(i + 1)}`} style={{ width: NAME }}>{MONTHS[i].slice(0, 3)}</T>
          <Svg width={cell * 31} height={ROW} viewBox="0 0 31 1" preserveAspectRatio="none">
            <Path d={m.none} fill={t.sunk} />
            <Path d={m.thread} stroke={t.warp} strokeWidth={0.12} />
            {Object.keys(m.faint).map((k) => <Path key={`f${k}`} d={m.faint[k]} fill={t.kind[k]} opacity={0.28} />)}
            {Object.keys(m.full).map((k) => <Path key={k} d={m.full[k]} fill={t.kind[k]} />)}
          </Svg>
        </Pressable>
      ))}
      <Legend used={months.flatMap((m) => [...Object.keys(m.full), ...Object.keys(m.faint)])} />
      <T size="s" soft style={{ marginTop: 10 }}>{woven ? `Bu yıl ${woven} gün dokundu.` : 'Bir iş bitirdiğin gün buraya bir ilmek düşer.'}</T>
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', height: ROW + 1.5 } });
