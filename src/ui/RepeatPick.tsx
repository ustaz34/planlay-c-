import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addDays, dayName, DAYS, DAYS2, fromDay, MONTHS, today, weekday, type Day } from '../lib/dates';
import { anchor, dates, describe, MAX_COUNT, MAX_EVERY, nthDay, ORDINAL, WORKDAYS, type Rule, type Unit } from '../lib/repeat';
import type { Repeat } from '../lib/types';
import { useTheme } from '../theme';
import { buzz, Chip, Serif, Step, T } from './kit';
import { DayPick } from './pick';

const QUICK: [string, Repeat][] = [
  ['Tekrar yok', null], ['Her gün', { unit: 'day', every: 1 }], ['Hafta içi', { unit: 'week', every: 1, days: WORKDAYS }],
  ['Her hafta', { unit: 'week', every: 1 }], ['Her ay', { unit: 'month', every: 1 }], ['Her yıl', { unit: 'year', every: 1 }],
];
const UNITS: [Unit, string, string][] = [['day', 'Gün', 'günde bir'], ['week', 'Hafta', 'haftada bir'], ['month', 'Ay', 'ayda bir'], ['year', 'Yıl', 'yılda bir']];
/** Haftada başlangıç gününden başka gün, ayda başlangıçtan başka tarih yoksa hazır seçenektir */
const quickOf = (r: Repeat, start: Day) => {
  if (!r) return 0;
  if (r.every !== 1 || r.until || r.count || r.nth) return -1;
  if (r.unit === 'week' && r.days?.length === 5 && WORKDAYS.every((d) => r.days!.includes(d))) return 2;
  if (r.unit === 'week' && r.days && (r.days.length > 1 || r.days[0] !== weekday(start))) return -1;
  if (r.unit === 'month' && r.date && r.date !== fromDay(start).getDate()) return -1;
  return { day: 1, week: 3, month: 4, year: 5 }[r.unit];
};

/** Üstte hazır seçenekler, "Özel" altında elle kurulan kural. Seçim düz cümleyle okunur. */
export function RepeatPick({ value, day, onPick, onDay }: { value: Repeat; day: Day; onPick: (r: Repeat) => void; onDay: () => void }) {
  const t = useTheme();
  const at = quickOf(value, day);
  const [open, setOpen] = useState(at < 0);
  const [ending, setEnding] = useState(false);
  const r: Rule = value ?? { unit: 'week', every: 1 };
  const put = (x: Partial<Rule>) => { buzz(); onPick({ ...r, ...x }); };
  const days = r.days?.length ? r.days : [weekday(day)];
  const flip = (d: number) => { const n = days.includes(d) ? days.filter((x) => x !== d) : [...days, d]; if (n.length) put({ days: n.sort((a, b) => a - b) }); };
  const setUnit = (unit: Unit) => { buzz(); onPick({ unit, every: r.every, until: r.until, count: r.count }); };
  const date = r.date ?? fromDay(day).getDate();
  const name = UNITS.find(([u]) => u === r.unit)!;
  const next = value ? dates(value, anchor(value, day), 3, today()) : [];
  const short = (d: Day) => (d <= addDays(today(), 1) ? dayName(d) : `${fromDay(d).getDate()} ${MONTHS[fromDay(d).getMonth()]} ${DAYS2[weekday(d)]}`);

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.wrap}>
        {QUICK.map(([name, q], i) => <Chip key={name} text={name} on={!open && at === i} onPress={() => { setOpen(false); onPick(q); }} />)}
        <Chip text="Özel" on={open} onPress={() => { setOpen(!open || at < 0); if (!value) onPick(r); }} />
      </View>

      {value && <View>
        <Serif size={19} italic accessibilityLiveRegion="polite">{describe(value, anchor(value, day))}</Serif>
        <T size="s" soft style={{ marginTop: 2 }}>{next.length ? `Sıradaki: ${next.map(short).join(', ')}` : 'Bu tekrarın günü kalmadı.'}</T>
      </View>}

      {open && value && <>
        <View style={[styles.block, { borderColor: t.line }]}>
          <T size="s" w="s">Aralık</T>
          <View style={styles.wrap}>{UNITS.map(([u, x]) => <Chip key={u} text={x} on={r.unit === u} onPress={() => setUnit(u)} />)}</View>
          <Step label="Aralık" value={r.every === 1 ? `Her ${name[1].toLocaleLowerCase('tr-TR')}` : `${r.every} ${name[2]}`} onMinus={() => put({ every: Math.max(1, r.every - 1) })} onPlus={() => put({ every: Math.min(MAX_EVERY, r.every + 1) })} />
        </View>

        {r.unit === 'week' && <View style={[styles.block, { borderColor: t.line }]}>
          <T size="s" w="s">Günler</T>
          <DayRow on={days} onPress={flip} />
        </View>}

        {r.unit === 'month' && <View style={[styles.block, { borderColor: t.line }]}>
          <View style={styles.wrap}>
            <Chip text="Ayın günü" on={!r.nth} onPress={() => put({ nth: undefined })} />
            <Chip text="Haftanın günü" on={!!r.nth} onPress={() => { const n = Math.ceil(fromDay(day).getDate() / 7); put({ date: undefined, nth: { n: n > 4 ? -1 : n, d: weekday(day) } }); }} />
          </View>
          {r.nth ? <>
            <View style={styles.wrap}>{ORDINAL.map(([n, name]) => <Chip key={n} text={name[0].toLocaleUpperCase('tr-TR') + name.slice(1)} on={r.nth!.n === n} onPress={() => put({ nth: { ...r.nth!, n } })} />)}</View>
            <DayRow on={[r.nth.d]} onPress={(d) => put({ nth: { ...r.nth!, d } })} />
          </> : <>
            <View style={styles.grid}>{Array.from({ length: 31 }, (_, i) => i + 1).map((n) => (
              <Pressable key={n} accessibilityRole="button" accessibilityLabel={`Ayın ${nthDay(n)}`} accessibilityState={{ selected: n === date }} onPress={() => put({ date: n })} style={[styles.num, n === date && { backgroundColor: t.main }]}>
                <T size="s" w={n === date ? 's' : 'r'} color={n === date ? t.onMain : t.ink}>{n}</T>
              </Pressable>
            ))}</View>
            {date > 28 && <T size="s" soft>{date === 31 ? 'Kısa aylarda ayın son gününe düşer.' : `${nthDay(date)} olmayan aylarda ayın son gününe düşer.`}</T>}
          </>}
        </View>}

        {r.unit === 'year' && <View style={[styles.block, { borderColor: t.line }]}>
          <T size="s" soft>Gün ve ay, işin gününden gelir.</T>
          <View style={styles.wrap}><Chip icon="plan" text={`${fromDay(day).getDate()} ${MONTHS[fromDay(day).getMonth()]}`} onPress={onDay} label="Günü değiştir" /></View>
        </View>}

        <View style={[styles.block, { borderColor: t.line }]}>
          <T size="s" w="s">Bitiş</T>
          <View style={styles.wrap}>
            <Chip text="Bitmesin" on={!r.until && !r.count} onPress={() => { setEnding(false); put({ until: undefined, count: undefined }); }} />
            <Chip text={r.until ? dayName(r.until) : 'Bir günde'} on={!!r.until} onPress={() => { setEnding(!r.until || !ending); if (!r.until) put({ count: undefined, until: addDays(day, 30) }); }} />
            <Chip text="Sayıyla" on={!!r.count} onPress={() => { setEnding(false); put({ until: undefined, count: r.count ?? 10 }); }} />
          </View>
          {!!r.count && <View style={styles.wrap}>
            <Step label="Kaç kez" value={`${r.count} kez`} onMinus={() => put({ count: Math.max(1, r.count! - 1) })} onPlus={() => put({ count: Math.min(MAX_COUNT, r.count! + 1) })} />
            {[5, 20, 30, 50].map((n) => <Chip key={n} text={`${n}`} label={`${n} kez`} on={r.count === n} onPress={() => put({ count: n })} />)}
          </View>}
          {ending && !!r.until && <DayPick value={r.until} basket={false} onPick={(d) => { if (d) put({ until: d < day ? day : d }); }} />}
        </View>
      </>}
    </View>
  );
}

function DayRow({ on, onPress }: { on: number[]; onPress: (d: number) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {DAYS2.map((d, i) => (
        <Pressable key={d} accessibilityRole="checkbox" accessibilityLabel={DAYS[i]} accessibilityState={{ checked: on.includes(i) }} onPress={() => onPress(i)}
          style={[styles.day, { backgroundColor: on.includes(i) ? t.main : t.panel, borderColor: on.includes(i) ? t.main : t.line }]}>
          <T size="s" w={on.includes(i) ? 's' : 'r'} color={on.includes(i) ? t.onMain : t.ink}>{d}</T>
        </Pressable>
      ))}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  block: { borderTopWidth: 1, paddingTop: 12, gap: 10 },
  day: { flex: 1, height: 48, borderRadius: 4, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  num: { width: `${100 / 7}%`, height: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
});
