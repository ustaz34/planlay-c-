import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { clock, dur, today } from '../lib/dates';
import { itemsOf, planDay } from '../lib/plan';
import { tomorrow, useStore } from '../store';
import { useTheme } from '../theme';
import { Eye } from '../ui/Kilim';
import { Btn, buzz, T } from '../ui/kit';
import { close, Sheet } from '../ui/Sheet';
import { useNow } from '../ui/useNow';

/** "Günümü planla" önerisi: önce gösterir, onaylanınca yerleştirir */
export default function Suggest() {
  const t = useTheme();
  const p = useLocalSearchParams<{ day?: string }>();
  const now = useNow();
  const day = p.day ?? today();
  const { tasks, settings, place, carry } = useStore();
  const [off, setOff] = useState<string[]>([]);
  const items = useMemo(() => itemsOf(tasks, day), [tasks, day]);
  const from = day === now.day ? Math.max(now.min, settings.dayStart) : settings.dayStart;
  const { placed, left } = useMemo(() => planDay(items.filter((i) => !off.includes(i.task.id)), from, settings.dayEnd), [items, off, from, settings.dayEnd]);
  const rows = [...placed.map((x) => ({ ...x, mine: true })),
    ...items.filter((i) => i.start !== null && !i.done).map((i) => ({ id: i.task.id, title: i.task.title, kind: i.task.kind, start: i.start!, dur: i.task.dur, mine: false }))]
    .sort((a, b) => a.start - b.start);
  const skipped = items.filter((i) => off.includes(i.task.id));
  const movable = left.filter((i) => i.task.repeat === 'none');

  return (
    <Sheet title="Gün önerisi" footer={<>
      <Btn quiet text="Vazgeç" onPress={close} style={{ flex: 1 }} />
      <Btn text="Yerleştir" disabled={!placed.length} style={{ flex: 2 }} onPress={() => { buzz('done'); place(placed, day); close(); }} />
    </>}>
      <T soft size="s" style={{ marginBottom: 8 }}>İstemediğin işe dokun, dışarıda kalsın. Yerleştirdikten sonra geri alabilirsin.</T>
      {rows.map((r) => (
        <Pressable key={r.id} disabled={!r.mine} accessibilityRole="button" onPress={() => setOff([...off, r.id])} style={[styles.row, { opacity: r.mine ? 1 : 0.55 }]}>
          <T size="s" w="s" style={styles.time}>{clock(r.start)}</T>
          <View style={[styles.bar, { backgroundColor: t.kind[r.kind], minHeight: Math.min(96, 26 + r.dur * 0.4) }]} />
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <T w="m" numberOfLines={2}>{r.title}</T>
            <T size="xs" soft>{dur(r.dur)}{r.mine ? '' : ', zaten planda'}</T>
          </View>
        </Pressable>
      ))}
      {skipped.map((i) => (
        <Pressable key={i.task.id} accessibilityRole="button" onPress={() => setOff(off.filter((x) => x !== i.task.id))} style={styles.row}>
          <T size="s" soft style={styles.time}>Dışarıda</T>
          <View style={{ width: 24, alignItems: 'center', justifyContent: 'center' }}><Eye size={18} ratio={0} color={t.line} /></View>
          <T soft style={{ flex: 1, alignSelf: 'center' }}>{i.task.title}</T>
        </Pressable>
      ))}
      {left.length > 0 && (
        <View style={[styles.left, { backgroundColor: t.panel }]}>
          <T size="s">{left.map((i) => i.task.title).join(', ')} bugüne sığmıyor.</T>
          {movable.length > 0 && <Btn small quiet text="Yarına kaydır" style={{ alignSelf: 'flex-start' }}
            onPress={() => carry(movable.map((i) => i.task.id), tomorrow(day), movable.length === 1 ? 'İş yarına kaydı' : `${movable.length} iş yarına kaydı`)} />}
        </View>
      )}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingVertical: 5, minHeight: 48 },
  time: { width: 66, alignSelf: 'center', fontVariant: ['tabular-nums'] },
  bar: { width: 6, borderRadius: 1 },
  left: { padding: 14, borderRadius: 6, gap: 10, marginTop: 12 },
});
