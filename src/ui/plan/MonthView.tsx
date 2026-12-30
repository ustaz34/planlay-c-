import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DAYS2, dayName, fromDay, monthOf, type Day } from '../../lib/dates';
import { MONTH } from '../../lib/grid';
import { dayStat, monthGrid } from '../../lib/plan';
import { useStore } from '../../store';
import type { Kind } from '../../lib/types';
import { useTheme } from '../../theme';
import { Eye, KindEye } from '../Kilim';
import { T } from '../kit';

/** Her gün bir göz: en çok süre ayrılan türün rengi, bitirme oranı kadar dolu */
export function MonthView({ day, now, onDay }: { day: Day; now: Day; onDay: (d: Day) => void }) {
  const tasks = useStore((s) => s.tasks);
  const cells = useMemo(() => monthGrid(monthOf(day)).map((d) => (d ? { d, s: dayStat(tasks, d) } : null)), [tasks, day]);
  return (
    <View>
      <View style={styles.row}>{DAYS2.map((d) => <T key={d} size="xs" soft style={styles.name}>{d}</T>)}</View>
      {Array.from({ length: cells.length / 7 }, (_, w) => (
        <View key={w} style={styles.row}>
          {cells.slice(w * 7, w * 7 + 7).map((c, i) => c ? (
            <Pressable key={c.d} accessibilityRole="button" accessibilityLabel={`${dayName(c.d, now)}, ${c.s.total} iş, ${c.s.done} bitti`} onPress={() => onDay(c.d)}
              style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : 1 })}>
              <DayEye day={c.d} now={now} />
            </Pressable>
          ) : <View key={i} style={{ flex: 1 }} />)}
        </View>
      ))}
      <Legend used={cells.map((c) => c?.s.kind)} />
    </View>
  );
}

/** Ayın bir hücresi; geçiş sahnesi de bunu çizer. bare sayıyı bırakır */
export const DayEye = memo(function DayEye({ day, now, bare }: { day: Day; now: Day; bare?: boolean }) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const s = useMemo(() => dayStat(tasks, day), [tasks, day]);
  return (
    <View style={styles.cell}>
      {s.kind ? <KindEye size={MONTH.eye} ratio={s.ratio} kind={s.kind} /> : <Eye size={MONTH.eye} ratio={0} color={t.warp} />}
      <View style={{ borderBottomWidth: 2, borderColor: day === now ? t.accent : 'transparent', paddingHorizontal: 3, opacity: bare ? 0 : 1 }}><T size="xs" w={day === now ? 'b' : 'm'} soft={day !== now}>{fromDay(day).getDate()}</T></View>
    </View>
  );
});

/** Yalnız görünen türler, listedeki sırayla */
export function Legend({ used }: { used: (Kind | null | undefined)[] }) {
  const t = useTheme();
  return (
    <View style={styles.legend}>
      {t.kinds.filter((k) => used.includes(k.id)).map((k) => (
        <View key={k.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <KindEye size={14} ratio={1} kind={k.id} />
          <T size="xs" soft>{k.name}</T>
        </View>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', marginHorizontal: -MONTH.bleed },
  name: { flex: 1, height: MONTH.names, paddingTop: 12, textAlign: 'center' },
  cell: { height: MONTH.cell, alignItems: 'center', justifyContent: 'center', gap: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, marginTop: 12 },
});
