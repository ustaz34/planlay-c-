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
              style={({ pressed }) => [styles.cell, { opacity: pressed ? 0.6 : 1 }]}>
              <Eye size={33} ratio={c.s.ratio} color={c.s.kind ? t.kind[c.s.kind] : t.yarn.warp} />
              <View style={{ borderBottomWidth: 2, borderColor: c.d === now ? t.kind.beden : 'transparent', paddingHorizontal: 3 }}><T size="xs" w={c.d === now ? 'b' : 'm'} soft={c.d !== now}>{fromDay(c.d).getDate()}</T></View>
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
          <View style={{ width: 8, height: 8, transform: [{ rotate: '45deg' }], backgroundColor: t.kind[k] }} />
          <T size="xs" soft>{KIND_NAME[k]}</T>
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginHorizontal: -6 },
  name: { flex: 1, paddingTop: 12, textAlign: 'center', paddingBottom: 4 },
  cell: { flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 12 },
});
