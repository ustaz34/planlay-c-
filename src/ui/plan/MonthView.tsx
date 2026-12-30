import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DAYS2, dayName, fromDay, monthOf, type Day } from '../../lib/dates';
import { dayStat, monthGrid } from '../../lib/plan';
import { useStore } from '../../store';
import { KIND_NAME, KINDS, useTheme } from '../../theme';
import { Eye } from '../Kilim';
import { T } from '../kit';

/** Her gün bir göz: en çok süre ayrılan türün rengi, bitirme oranı kadar dolu */
export function MonthView({ day, now, onDay }: { day: Day; now: Day; onDay: (d: Day) => void }) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const cells = useMemo(() => monthGrid(monthOf(day)).map((d) => (d ? { d, s: dayStat(tasks, d) } : null)), [tasks, day]);
  return (
    <View>
      <View style={styles.row}>{DAYS2.map((d) => <T key={d} size="xs" soft style={styles.name}>{d}</T>)}</View>
      {Array.from({ length: cells.length / 7 }, (_, w) => (
        <View key={w} style={styles.row}>
          {cells.slice(w * 7, w * 7 + 7).map((c, i) => c ? (
            <Pressable key={c.d} accessibilityRole="button" accessibilityLabel={`${dayName(c.d, now)}, ${c.s.total} iş, ${c.s.done} bitti`} onPress={() => onDay(c.d)}
              style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.6 : 1 }, c.d === now && { backgroundColor: t.panel }]}>
              <Eye size={34} ratio={c.s.ratio} color={c.s.kind ? t.kind[c.s.kind] : t.line} line={c.s.kind ? undefined : t.line} />
              <T size="xs" w={c.d === now ? 'b' : 'm'} soft={c.d !== now}>{fromDay(c.d).getDate()}</T>
            </Pressable>
          ) : <View key={i} style={styles.cell} />)}
        </View>
      ))}
      <Legend />
    </View>
  );
}

export function Legend() {
  const t = useTheme();
  return (
    <View style={styles.legend}>
      {KINDS.map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: 10, height: 10, backgroundColor: t.kind[k] }} />
          <T size="xs" soft>{KIND_NAME[k]}</T>
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  name: { flex: 1, textAlign: 'center', paddingBottom: 4 },
  cell: { flex: 1, height: 62, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: 4 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 12 },
});
