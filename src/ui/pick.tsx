import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { addDays, addMonths, clock, dayName, DAYS2, fromDay, monthOf, MONTHS, today, weekday, type Day } from '../lib/dates';
import { monthGrid } from '../lib/plan';
import { useTheme } from '../theme';
import { Chip, IconBtn, Serif, T } from './kit';

/** Yakın günler tek dokunuşta, uzaklar takvimde */
export function DayPick({ value, onPick, basket = true }: { value: Day | null; onPick: (d: Day | null) => void; basket?: boolean }) {
  const t = useTheme();
  const now = today();
  const near = [now, addDays(now, 1), addDays(now, 2)];
  const [month, setMonth] = useState(monthOf(value ?? now));
  const cells = monthGrid(month);
  const x = fromDay(`${month}-01`);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {basket && <Chip text="Sepet" on={value === null} onPress={() => onPick(null)} label="Günü belli değil, sepete koy" />}
        {near.map((d, i) => <Chip key={d} text={i < 2 ? dayName(d) : dayName(d).split(',')[0]} on={value === d} onPress={() => { onPick(d); setMonth(monthOf(d)); }} />)}
      </View>
      <View style={[styles.cal, { borderColor: t.line }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Serif size={19} style={{ flex: 1 }}>{MONTHS[x.getMonth()]} {x.getFullYear()}</Serif>
          <IconBtn name="geri" size={18} label="Önceki ay" onPress={() => setMonth(monthOf(addMonths(`${month}-01`, -1)))} />
          <IconBtn name="ileri" size={18} style={{ marginRight: -14 }} label="Sonraki ay" onPress={() => setMonth(monthOf(addMonths(`${month}-01`, 1)))} />
        </View>
        <View style={styles.row}>{DAYS2.map((d) => <T key={d} size="xs" soft style={{ flex: 1, textAlign: 'center' }}>{d}</T>)}</View>
        {Array.from({ length: cells.length / 7 }, (_, w) => (
          <View key={w} style={styles.row}>
            {cells.slice(w * 7, w * 7 + 7).map((d, i) => d ? (
              <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${fromDay(d).getDate()} ${MONTHS[x.getMonth()]}`} accessibilityState={{ selected: d === value }} onPress={() => onPick(d)} style={[styles.cell, d === value && { backgroundColor: t.main }]}>
                <T size="s" w={d === now ? 'b' : 'r'} color={d === value ? t.onMain : d < now ? t.soft : t.ink} style={weekday(d) > 4 && d !== value ? { opacity: 0.75 } : undefined}>{fromDay(d).getDate()}</T>
              </Pressable>
            ) : <View key={i} style={styles.cell} />)}
          </View>
        ))}
      </View>
    </View>
  );
}

const W = 70;
/** Çeyrek saatlik yatay şerit; araları ±5 ile ayarlanır */
export function TimePick({ value, onPick, from = 300 }: { value: number | null; onPick: (m: number) => void; from?: number }) {
  const t = useTheme();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const placed = useRef(false);
  const list = Array.from({ length: (1440 - from) / 15 }, (_, i) => from + i * 15);
  const [x] = useState(() => Math.max(0, ((Math.round((value ?? 540) / 15) * 15 - from) / 15) * (W + 6) - 110));
  return (
    <ScrollView ref={ref} onContentSizeChange={() => { if (!placed.current) ref.current?.scrollTo({ x, animated: false }); placed.current = true; }} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }} style={{ marginHorizontal: -22 }}>
      <View style={{ width: 16 }} />
      {list.map((m) => {
        const on = value !== null && value >= m && value < m + 15;
        return (
          <Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onPick(m)} style={[styles.time, { backgroundColor: on ? t.main : t.panel, borderColor: on ? t.main : t.line }]}>
            <T size="s" w={m % 60 ? 'r' : 's'} color={on ? t.onMain : m % 60 ? t.soft : t.ink} style={{ fontVariant: ['tabular-nums'] }}>{clock(on ? value : m)}</T>
          </Pressable>
        );
      })}
      <View style={{ width: 16 }} />
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  cal: { borderTopWidth: 1, paddingBottom: 4 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 4 },
  time: { width: W, height: 48, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
