import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DAYS2, dayName, weekday, type Day } from '../lib/dates';
import { lastDays, streak } from '../lib/plan';
import type { List, ListItem } from '../lib/types';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Eye } from './Kilim';
import { buzz, T } from './kit';

/** Takip satırı: son yedi günün gözleri, en sağdaki bugün */
export const TrackRow = memo(function TrackRow({ list, item, day, onLong }: { list: List; item: ListItem; day: Day; onLong?: () => void }) {
  const t = useTheme();
  const edit = useStore((s) => s.editList);
  const n = streak(item.days, day);
  const toggle = (d: Day) => {
    const on = item.days.includes(d);
    if (!on) buzz('done');
    edit(list.id, { items: list.items.map((x) => (x.id === item.id ? { ...x, days: on ? x.days.filter((k) => k !== d) : [...x.days, d] } : x)) });
  };
  return (
    <View style={[styles.row, { borderColor: t.line }]}>
      <Pressable style={styles.name} onLongPress={onLong} disabled={!onLong} accessibilityHint={onLong ? 'Silmek için basılı tut' : undefined}>
        <T w="m" numberOfLines={1} style={{ flex: 1 }}>{item.name}</T>
        <T size="xs" soft>{n > 1 ? `${n} gündür sürüyor` : list.name}</T>
      </Pressable>
      <View style={styles.week}>
        {lastDays(day, 7).map((d) => (
          <Pressable key={d} accessibilityRole="checkbox" accessibilityState={{ checked: item.days.includes(d) }} accessibilityLabel={`${item.name}, ${dayName(d, day)}`}
            onPress={() => toggle(d)} style={styles.cell}>
            <Eye size={23} ratio={item.days.includes(d) ? 1 : 0} color={t.dye.zeytin.ink} line={d === day ? t.ink : t.soft} />
            <T size="xs" soft={d !== day} w={d === day ? 's' : 'r'}>{DAYS2[weekday(d)]}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
});
const styles = StyleSheet.create({
  row: { borderBottomWidth: 1, paddingTop: 6, paddingBottom: 8 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 34 },
  week: { flexDirection: 'row', marginHorizontal: -8 },
  cell: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
