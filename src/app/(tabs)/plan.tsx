import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { addDays, addMonths, dayName, DAYS, fromDay, MONTHS, weekday, weekNo, weekOf, type Day } from '../../lib/dates';
import { itemsOf, planDay } from '../../lib/plan';
import type { Scope } from '../../lib/types';
import { useStore } from '../../store';
import { PAD } from '../../theme';
import { DayView } from '../../ui/plan/DayView';
import { Goals } from '../../ui/plan/Goals';
import { MonthView } from '../../ui/plan/MonthView';
import { WeekView } from '../../ui/plan/WeekView';
import { YearView } from '../../ui/plan/YearView';
import { Btn, IconBtn, Seg, T, Title } from '../../ui/kit';
import { Page, Scroll } from '../../ui/Page';
import { useNow } from '../../ui/useNow';

type Zoom = 'day' | Scope;
const ZOOMS = [['day', 'Gün'], ['week', 'Hafta'], ['month', 'Ay'], ['year', 'Yıl']] as const;

const titleOf = (z: Zoom, d: Day, now: Day): [string, string] => {
  const x = fromDay(d);
  const y = x.getFullYear();
  const short = `${x.getDate()} ${MONTHS[x.getMonth()]}`;
  if (z === 'day') {
    const n = dayName(d, now);
    return n === 'Bugün' || n === 'Yarın' || n === 'Dün' ? [n, `${short}, ${DAYS[weekday(d)]}`] : [short, `${DAYS[weekday(d)]}${y !== fromDay(now).getFullYear() ? ` ${y}` : ''}`];
  }
  if (z === 'week') {
    const w = weekOf(d).map(fromDay);
    const same = w[0].getMonth() === w[6].getMonth();
    return [`${w[0].getDate()}${same ? '' : ` ${MONTHS[w[0].getMonth()].slice(0, 3)}`} – ${w[6].getDate()} ${same ? MONTHS[w[6].getMonth()] : MONTHS[w[6].getMonth()].slice(0, 3)}`, `${weekNo(d)}. hafta`];
  }
  if (z === 'month') return [MONTHS[x.getMonth()], String(y)];
  return [String(y), 'Yılın kilimi'];
};
const shift = (z: Zoom, d: Day, n: number) => (z === 'day' ? addDays(d, n) : z === 'week' ? addDays(d, 7 * n) : addMonths(d, z === 'month' ? n : 12 * n));

export default function Plan() {
  const now = useNow();
  const [zoom, setZoom] = useState<Zoom>('day');
  // null bugünü izler; gece yarısı geçince ekran da geçer
  const [picked, setPicked] = useState<Day | null>(null);
  const day = picked ?? now.day;
  const tasks = useStore((s) => s.tasks);
  const settings = useStore((s) => s.settings);
  const go = (z: Zoom, d: Day = day) => {
    setZoom(z);
    setPicked(d === now.day ? null : d);
  };
  const [title, sub] = titleOf(zoom, day, now.day);
  const canPlan = zoom === 'day' && day >= now.day && planDay(itemsOf(tasks, day), day === now.day ? Math.max(now.min, settings.dayStart) : settings.dayStart, settings.dayEnd).placed.length > 0;
  const away = titleOf(zoom, now.day, now.day)[0] !== title;

  return (
    <Page>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Title text={title} />
          <T size="s" soft>{sub}</T>
        </View>
        {away && <Btn small quiet text="Bugün" onPress={() => go(zoom, now.day)} />}
        <IconBtn name="geri" label="Önceki" onPress={() => go(zoom, shift(zoom, day, -1))} />
        <IconBtn name="ileri" label="Sonraki" onPress={() => go(zoom, shift(zoom, day, 1))} style={{ marginLeft: -6, marginRight: -16 }} />
      </View>
      <View style={{ paddingHorizontal: PAD, paddingBottom: 12 }}><Seg value={zoom} options={ZOOMS} onPick={(z) => go(z)} /></View>
      <Animated.View key={`${zoom}:${zoom === 'day' ? day : title}`} style={{ flex: 1 }}
        entering={FadeIn.duration(220).reduceMotion(ReduceMotion.System)}>
        {zoom === 'day' ? (
          <DayView day={day} now={now} onPlan={canPlan ? () => router.push({ pathname: '/oneri', params: { day } }) : undefined} />
        ) : (
          <Scroll contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 }}>
            {zoom === 'week' && <WeekView day={day} now={now} onDay={(d) => go('day', d)} />}
            {zoom === 'month' && <MonthView day={day} now={now.day} onDay={(d) => go('day', d)} />}
            {zoom === 'year' && <YearView day={day} now={now.day} onMonth={(d) => go('month', d)} />}
            <Goals scope={zoom} day={day} />
          </Scroll>
        )}
      </Animated.View>
    </Page>
  );
}
const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 78 } });
