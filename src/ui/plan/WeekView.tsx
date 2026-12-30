import { Pressable, StyleSheet, View } from 'react-native';
import { weekSum } from '../../lib/assistant';
import { DAYS2, dayName, dur, fromDay, weekday, weekOf, type Day } from '../../lib/dates';
import { itemsOf } from '../../lib/plan';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { Serif, T } from '../kit';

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
      <View style={{ flexDirection: 'row', gap: 0 }}>
        {days.map(({ d, items }) => {
          const on = d === now.day;
          const loose = items.filter((i) => i.start === null);
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${dayName(d, now.day)}, ${items.length} iş, ${items.filter((i) => i.done).length} bitti`} onPress={() => onDay(d)} style={{ flex: 1 }}>
              <View style={[styles.top, { borderColor: on ? t.accent : t.line }]}>
                <T size="xs" soft={!on} w={on ? 's' : 'r'}>{DAYS2[weekday(d)]}</T>
                <Serif size={20} color={on ? t.ink : t.soft} style={{ lineHeight: 25 }}>{fromDay(d).getDate()}</Serif>
              </View>
              <View style={[styles.lane, { borderColor: t.line, backgroundColor: on ? t.panel : 'transparent' }]}>
                {items.filter((i) => i.start !== null).map((i) => (
                  <View key={i.task.id} style={{ position: 'absolute', left: 2, right: 2, top: y(i.start!), height: Math.max(5, y(i.end!) - y(i.start!) - 1.5), flexDirection: 'row', backgroundColor: i.done ? 'transparent' : t.kind[i.task.kind] + t.tint, borderWidth: i.done ? 1 : 0, borderColor: t.line }}>
                    <View style={{ width: 6, backgroundColor: i.done ? t.line : t.dye[t.dyeOf[i.task.kind]].yarn }} />
                  </View>
                ))}
                {on && now.min >= from && now.min <= to && <View style={{ position: 'absolute', left: 0, right: 0, top: y(now.min), height: 1.5, backgroundColor: t.danger }} />}
              </View>
              <View style={styles.loose}>
                {loose.slice(0, 6).map((i) => <View key={i.task.id} style={{ width: 8, height: 8, transform: [{ rotate: '45deg' }], borderWidth: 1.5, borderColor: t.kind[i.task.kind], backgroundColor: i.done ? t.kind[i.task.kind] : 'transparent' }} />)}
              </View>
            </Pressable>
          );
        })}
      </View>
      <T size="s" soft style={{ marginTop: 8 }}>
        {sum.done || sum.min ? `${sum.done} iş bitti${sum.min ? `, ${dur(sum.min)} odaklandın` : ''}.` : 'Bu haftadan henüz kayıt yok.'} Şeritlerin altındaki gözler saatsiz işler.
      </T>
    </View>
  );
}
const styles = StyleSheet.create({
  top: { alignItems: 'center', paddingVertical: 6, borderBottomWidth: 2 },
  lane: { height: H, borderLeftWidth: 1, overflow: 'hidden' },
  loose: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, paddingTop: 8, minHeight: 26, justifyContent: 'center' },
});
