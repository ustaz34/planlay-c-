import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Day } from '../lib/dates';
import { streak } from '../lib/plan';
import type { List, ListItem } from '../lib/types';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Eye } from './Kilim';
import { buzz, T } from './kit';

/** Takip kaydının Bugün'deki satırı: iş satırıyla aynı düzende, işareti listedeki kayıttır */
export const TrackToday = memo(function TrackToday({ list, item, day }: { list: List; item: ListItem; day: Day }) {
  const t = useTheme();
  const edit = useStore((s) => s.editList);
  const on = item.days.includes(day);
  const n = streak(item.days, day);
  const toggle = () => {
    if (!on) buzz('done');
    edit(list.id, { items: list.items.map((x) => (x.id === item.id ? { ...x, days: on ? x.days.filter((k) => k !== day) : [...x.days, day] } : x)) });
  };
  return (
    <View style={[styles.row, { borderColor: t.line }]}>
      <Pressable accessibilityRole="button" accessibilityHint="Takip listesini açar" onPress={() => router.push({ pathname: '/liste/[id]', params: { id: list.id } })} style={styles.body}>
        <T w="m" soft={on} numberOfLines={2} style={on && styles.done}>{item.name}</T>
        <T size="xs" soft numberOfLines={1}>{list.name}{n > 1 ? `, ${n} gündür sürüyor` : ''}</T>
      </Pressable>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${item.name}, bugün`} onPress={toggle} style={styles.check}>
        <Eye size={25} ratio={on ? 1 : 0} color={t.dye.zeytin.ink} />
      </Pressable>
    </View>
  );
});
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1 },
  body: { flex: 1, minHeight: 63, justifyContent: 'center', paddingVertical: 10, paddingLeft: 62 },
  check: { width: 52, height: 60, alignItems: 'flex-end', justifyContent: 'center' },
  done: { textDecorationLine: 'line-through' },
});
