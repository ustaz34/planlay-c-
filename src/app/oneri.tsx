import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { clock, len, today } from '../lib/dates';
import { itemsOf, planDay } from '../lib/plan';
import { tomorrow, useStore } from '../store';
import { useTheme } from '../theme';
import { Border, Eye } from '../ui/Kilim';
import { Btn, buzz, Serif, T } from '../ui/kit';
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
  const free = items.filter((i) => i.start === null && !i.done && !i.task.dur);
  const movable = left.filter((i) => !i.task.repeat);

  return (
    <Sheet title="Gün önerisi" footer={<>
      <Btn quiet text="Vazgeç" onPress={close} wide />
      <Btn text="Yerleştir" disabled={!placed.length} style={{ flex: 2 }} onPress={() => { buzz('done'); place(placed, day); close(); }} />
    </>}>
      <T soft size="s" style={{ marginBottom: 8 }}>İstemediğin işe dokun, dışarıda kalsın. Yerleştirdikten sonra geri alabilirsin.</T>
      {rows.map((r) => (
        <Pressable key={r.id} disabled={!r.mine} accessibilityRole="button" onPress={() => setOff([...off, r.id])} style={[styles.row, { opacity: r.mine ? 1 : 0.6 }]}>
          <Serif size={18} style={styles.time}>{clock(r.start)}</Serif>
          <View style={{ alignSelf: 'center' }}><Border width={11} height={Math.round(Math.min(96, 30 + r.dur * 0.4))} dye={t.dyeOf[r.kind]} /></View>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <T w="m" numberOfLines={2}>{r.title}</T>
            <T size="xs" soft>{len(r.dur)}{r.mine ? '' : ', zaten planda'}</T>
          </View>
        </Pressable>
      ))}
      {skipped.map((i) => (
        <Pressable key={i.task.id} accessibilityRole="button" onPress={() => setOff(off.filter((x) => x !== i.task.id))} style={styles.row}>
          <T size="s" soft style={styles.time}>Dışarıda</T>
          <View style={{ width: 11, alignItems: 'center', justifyContent: 'center' }}><Eye size={18} ratio={0} color={t.line} /></View>
          <T soft style={{ flex: 1, alignSelf: 'center' }}>{i.task.title}</T>
        </Pressable>
      ))}
      {free.length > 0 && <T size="s" soft style={{ marginTop: 14 }}>{free.map((i) => i.task.title).join(', ')} süresiz, saatini sen seçersin.</T>}
      {left.length > 0 && (
        <View style={[styles.left, { borderColor: t.danger }]}>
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
  time: { width: 62, alignSelf: 'center' },
  left: { paddingTop: 12, borderTopWidth: 3, marginTop: 14 },
});
