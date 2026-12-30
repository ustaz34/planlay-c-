import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { clock, dur, type Day } from '../lib/dates';
import type { Task } from '../lib/types';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Icon } from './Icon';
import { Eye } from './Kilim';
import { buzz, IconBtn, T } from './kit';

export const TaskRow = memo(function TaskRow({ task, day, done, late, play = true }: { task: Task; day: Day; done: boolean; late?: boolean; play?: boolean }) {
  const t = useTheme();
  const toggle = useStore((s) => s.toggleTask);
  const meta = [task.start !== null ? clock(task.start) : null, dur(task.dur), late ? 'saati geçti' : null].filter(Boolean).join(' · ');
  return (
    <View style={[styles.row, { borderColor: t.line }]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={task.title} style={styles.check}
        onPress={() => { if (!done) buzz('done'); toggle(task.id, day); }}>
        <Eye size={26} ratio={done ? 1 : 0} color={t.kind[task.kind]} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityHint="Düzenlemek için dokun" style={styles.body}
        onPress={() => router.push({ pathname: '/ekle', params: { id: task.id, day } })}>
        <T w="m" soft={done} style={done && styles.done} numberOfLines={2}>{task.title}</T>
        <View style={styles.meta}>
          <T size="xs" soft color={late && !done ? t.danger : undefined}>{meta}</T>
          {task.repeat !== 'none' && <Icon name="tekrar" size={13} color={t.soft} />}
          {task.goal && <Icon name="hedef" size={13} color={t.soft} />}
        </View>
      </Pressable>
      {play && !done && <IconBtn name="oynat" size={20} color={t.soft} label={`${task.title} için odağı aç`} onPress={() => router.navigate({ pathname: '/odak', params: { task: task.id } })} />}
    </View>
  );
});
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth },
  check: { width: 46, height: 52, justifyContent: 'center' },
  body: { flex: 1, paddingVertical: 9 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  done: { textDecorationLine: 'line-through' },
});
