import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { clock, dur, type Day } from '../lib/dates';
import type { Task } from '../lib/types';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Eye } from './Kilim';
import { buzz, Serif, T } from './kit';

/** Saat solda, iş ortada, göz sağda. Satıra dokununca iş açılır; odak oradan başlar. */
export const TaskRow = memo(function TaskRow({ task, day, done, late, timed }: { task: Task; day: Day; done: boolean; late?: boolean; timed: boolean }) {
  const t = useTheme();
  const toggle = useStore((s) => s.toggleTask);
  return (
    <View style={[styles.row, { borderColor: t.line }]}>
      <Pressable accessibilityRole="button" accessibilityHint="Düzenlemek ya da odağı açmak için dokun" style={styles.body}
        onPress={() => router.push({ pathname: '/ekle', params: { id: task.id, day } })}>
        {timed && <Serif size={18} color={done ? t.soft : t.ink} style={styles.time}>{task.start !== null ? clock(task.start) : ''}</Serif>}
        <View style={{ flex: 1 }}>
          <T w="m" soft={done} style={done && styles.done} numberOfLines={2}>{task.title}</T>
          <View style={styles.meta}>
            <T size="xs" soft color={late && !done ? t.danger : undefined}>{dur(task.dur)}{late && !done ? ', saati geçti' : ''}</T>
            {task.repeat !== 'none' && <Icon name="tekrar" size={13} color={t.soft} />}
            {task.goal && <Icon name="hedef" size={13} color={t.soft} />}
          </View>
        </View>
      </Pressable>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={task.title} style={styles.check}
        onPress={() => { if (!done) buzz('done'); toggle(task.id, day); }}>
        <Eye size={25} ratio={done ? 1 : 0} color={t.kind[task.kind]} />
      </Pressable>
    </View>
  );
});
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1 },
  body: { flex: 1, minHeight: 63, flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  time: { width: 62 },
  check: { width: 52, height: 60, alignItems: 'flex-end', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  done: { textDecorationLine: 'line-through' },
});
