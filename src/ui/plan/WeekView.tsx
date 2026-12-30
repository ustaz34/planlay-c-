import { Pressable, StyleSheet, View } from 'react-native';
import { weekSum } from '../../lib/assistant';
import { DAYS2, dayName, dur, fromDay, weekday, weekOf, type Day } from '../../lib/dates';
import { itemsOf } from '../../lib/plan';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { T } from '../kit';

const H = 300;
/** Yedi dikey şerit: bloklar saate göre yerinde, boyları süreyle orantılı */
export function WeekView({ day, now, onDay }: { day: Day; now: { day: Day; min: number }; onDay: (d: Day) => void }) {
  const t = useTheme();
  const s = useStore();
  const { dayStart, dayEnd } = s.settings;
  const days = weekOf(day).map((d) => ({ d, items: itemsOf(s.tasks, d) }));
  const timed = days.flatMap((x) => x.items.filter((i) => i.start !== null));
  const from = Math.min(dayStart, ...timed.map((i) => i.start!));
  const to = Math.max(dayEnd, ...timed.map((i) => i.end!));
  const y = (m: number) => ((m - from) / (to - from)) * H;
  const sum = weekSum(s, day);
  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 5 }}>
        {days.map(({ d, items }) => {
          const on = d === now.day;
          const loose = items.filter((i) => i.start === null);
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${dayName(d, now.day)}, ${items.length} iş, ${items.filter((i) => i.done).length} bitti`} onPress={() => onDay(d)} style={{ flex: 1, gap: 6 }}>
              <View style={[styles.top, on && { backgroundColor: t.ink }]}>
                <T size="xs" color={on ? t.bg : t.soft}>{DAYS2[weekday(d)]}</T>
                <T w="s" color={on ? t.bg : t.ink}>{fromDay(d).getDate()}</T>
              </View>
              <View style={{ height: H, backgroundColor: t.panel, borderRadius: 3, overflow: 'hidden' }}>
                {items.filter((i) => i.start !== null).map((i) => (
                  <View key={i.task.id} style={{ position: 'absolute', left: 0, right: 0, top: y(i.start!), height: Math.max(5, y(i.end!) - y(i.start!) - 1.5), backgroundColor: t.kind[i.task.kind], opacity: i.done ? 0.4 : 1 }} />
                ))}
                {on && now.min >= from && now.min <= to && <View style={{ position: 'absolute', left: 0, right: 0, top: y(now.min), height: 2, backgroundColor: t.danger }} />}
              </View>
              <View style={styles.loose}>
                {loose.slice(0, 6).map((i) => <View key={i.task.id} style={{ width: 8, height: 8, borderRadius: 1, borderWidth: 1.5, borderColor: t.kind[i.task.kind], backgroundColor: i.done ? t.kind[i.task.kind] : 'transparent' }} />)}
              </View>
            </Pressable>
          );
        })}
      </View>
      <T size="s" soft style={{ marginTop: 8 }}>
        {sum.done || sum.min ? `${sum.done} iş bitti${sum.min ? `, ${dur(sum.min)} odaklandın` : ''}.` : 'Bu haftadan henüz kayıt yok.'} Şeritlerin altındaki kareler saatsiz işler.
      </T>
    </View>
  );
}
const styles = StyleSheet.create({
  top: { alignItems: 'center', paddingVertical: 5, borderRadius: 3 },
  loose: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, minHeight: 22, justifyContent: 'center' },
});
