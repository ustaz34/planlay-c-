import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePinchGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { addDays, addMonths, dayName, DAYS, fromDay, MONTHS, weekday, weekNo, weekOf, type Day } from '../../lib/dates';
import { dayAt } from '../../lib/grid';
import { itemsOf, planDay } from '../../lib/plan';
import type { Scope } from '../../lib/types';
import { useStore } from '../../store';
import { PAD } from '../../theme';
import { DayView } from '../../ui/plan/DayView';
import { Goals } from '../../ui/plan/Goals';
import { MonthView } from '../../ui/plan/MonthView';
import { WeekView } from '../../ui/plan/WeekView';
import { YearView } from '../../ui/plan/YearView';
import { PinchCtx, PlanScroll, Scenes, type Trip } from '../../ui/plan/Zoom';
import { Btn, buzz, IconBtn, Seg, T, Title } from '../../ui/kit';
import { Page, usePageScroll } from '../../ui/Page';
import { useNow } from '../../ui/useNow';

type Zoom = 'day' | Scope;
const ZOOMS = [['day', 'Gün'], ['week', 'Hafta'], ['month', 'Ay'], ['year', 'Yıl']] as const;
const at = (n: number): Zoom => ZOOMS[n][0];
const indexOf = (z: Zoom) => ZOOMS.findIndex(([k]) => k === z);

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
    return [`${w[0].getDate()}${same ? '' : ` ${MONTHS[w[0].getMonth()].slice(0, 3)}`} – ${w[6].getDate()} ${MONTHS[w[6].getMonth()].slice(0, same && MONTHS[w[6].getMonth()].length < 7 ? 6 : 3)}`, `${weekNo(d)}. hafta`];
  }
  if (z === 'month') return [MONTHS[x.getMonth()], String(y)];
  return [String(y), 'Yılın kilimi'];
};
const shift = (z: Zoom, d: Day, n: number) => (z === 'day' ? addDays(d, n) : z === 'week' ? addDays(d, 7 * n) : addMonths(d, z === 'month' ? n : 12 * n));

export default function Plan() {
  return <Page><Body /></Page>;
}
/** Parmak arası bu kadar katına çıkınca bir görünüm yakınlaşır */
const STEP = Math.log(1.9);

function Body() {
  const now = useNow();
  const [level, setLevel] = useState(0);
  // null bugünü izler; gece yarısı geçince ekran da geçer
  const [picked, setPicked] = useState<Day | null>(null);
  const day = picked ?? now.day;
  const tasks = useStore((s) => s.tasks);
  const settings = useStore((s) => s.settings);
  const scroll = usePageScroll();
  const still = useReducedMotion();
  const [size, setSize] = useState({ W: 0, H: 0 });
  /** Süren geçiş; end verilince gerçek görünüm yerini almıştır */
  const [trip, setTrip] = useState<(Trip & { to?: number; end?: boolean }) | null>(null);
  const [near, setNear] = useState(0);

  const z = useSharedValue(0);
  const home = useSharedValue(0);
  const veil = useSharedValue(0);
  const start = useSharedValue(0);
  const live = useRef<{ from: number; day: Day; busy: boolean }>({ from: 0, day: '', busy: false });

  const show = useCallback((d: Day) => { scroll.set(0); setPicked(d === now.day ? null : d); }, [scroll, now.day]);
  /** Varılan görünüm yerleşir; yakınlaşıldıysa parmağın altındaki gün seçilir */
  const land = useCallback((to: number) => {
    const { from, day: d } = live.current;
    if (to !== from) { if (to < from) show(d); else scroll.set(0); }
    live.current.from = to;
    setLevel(to);
    setTrip((x) => x && { ...x, end: true });
  }, [show, scroll]);
  const clear = useCallback(() => { live.current.busy = false; setTrip(null); }, []);
  const begin = useCallback((x: number, y: number) => {
    if (live.current.busy) return setTrip((v) => v && { ...v, lo: 0, hi: 2, to: undefined, end: false });
    const d = dayAt(level, x, y + scroll.get(), size.W, day);
    live.current = { from: level, day: d, busy: !still };
    if (!still) setTrip({ from: level, lo: Math.max(0, level - 1), hi: Math.min(2, level), day: d, scroll: scroll.get() });
  }, [level, day, size.W, scroll, still]);
  /** Sekme ve dokunma da aynı yoldan geçer */
  const zoomTo = (to: number, d: Day = day) => {
    if (live.current.busy || (to === level && d === day)) return;
    live.current = { from: level, day: d, busy: !still };
    if (still) { z.set(to); land(to); return; }
    setTrip({ from: level, lo: Math.min(2, Math.min(level, to)), hi: Math.max(0, Math.max(level, to) - 1), day: d, scroll: scroll.get(), to });
  };

  useEffect(() => {
    if (!trip) return;
    if (trip.end) {
      home.set(level);
      veil.set(withDelay(170, withTiming(0, { duration: 150 }, (ok) => { 'worklet'; if (ok) scheduleOnRN(clear); })));
      return;
    }
    veil.set(1);
    if (trip.to !== undefined) {
      const to = trip.to;
      z.set(withTiming(to, { duration: 260 + 150 * Math.abs(to - trip.from), easing: Easing.inOut(Easing.cubic) }, (ok) => { 'worklet'; if (ok) scheduleOnRN(land, to); }));
    } else if (trip.lo > 0 || trip.hi < 2) {
      // parmak daha uzağa giderse öbür sahneler de hazır olsun
      const id = requestAnimationFrame(() => setTrip((v) => v && !v.end && v.to === undefined ? { ...v, lo: 0, hi: 2 } : v));
      return () => cancelAnimationFrame(id);
    }
  }, [trip, level, home, veil, z, land, clear]);

  const pinch = usePinchGesture({
    onActivate: (e) => {
      'worklet';
      const z0 = z.get();
      start.set(z0);
      z.set(z0); // süren canlandırma varsa parmak onu olduğu yerde tutar
      scheduleOnRN(begin, e.focalX, e.focalY);
    },
    onUpdate: (e) => {
      'worklet';
      if (!still) z.set(Math.max(0, Math.min(3, start.get() - Math.log(Math.max(0.05, e.scale)) / STEP)));
    },
    onDeactivate: (e) => {
      'worklet';
      const v = Math.max(0, Math.min(3, start.get() - Math.log(Math.max(0.05, e.scale)) / STEP));
      // yarı yola yaklaşan hareket niyet sayılır; geri kısılan parmak başladığı yere döner
      const by = v - start.get();
      const to = Math.max(0, Math.min(3, Math.round(v + (Math.abs(by) > 0.2 ? Math.sign(by) * 0.12 : 0))));
      if (still) { z.set(to); scheduleOnRN(land, to); return; }
      z.set(withTiming(to, { duration: 110 + 260 * Math.abs(to - v), easing: Easing.out(Easing.cubic) }, (ok) => { 'worklet'; if (ok) scheduleOnRN(land, to); }));
    },
  });
  const pass = useCallback((n: number) => { setNear(n); buzz(); }, []);
  useAnimatedReaction(() => Math.round(z.value), (n, was) => { if (was !== null && n !== was) scheduleOnRN(pass, n); });
  // gerçek görünüm geçiş başlayınca hızla çekilir, bitince altta hazır bekler
  const real = useAnimatedStyle(() => ({ opacity: veil.value ? Math.max(0, 1 - Math.abs(z.value - home.value) / 0.06) : 1 }));

  const zoom = at(level);
  const shown = at(near);
  const day1 = trip && near < trip.from ? trip.day : day;
  const [title, sub] = titleOf(shown, day1, now.day);
  const canPlan = zoom === 'day' && day >= now.day && planDay(itemsOf(tasks, day), day === now.day ? Math.max(now.min, settings.dayStart) : settings.dayStart, settings.dayEnd).placed.length > 0;
  const away = titleOf(shown, now.day, now.day)[0] !== title;
  const ctx = useMemo(() => ({ pinch, locked: !!trip && !trip.end }), [pinch, trip]);

  return (
    <>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Title text={title} />
          <T size="s" soft>{sub}</T>
        </View>
        {away && <Btn small quiet text="Bugün" onPress={() => show(now.day)} />}
        <IconBtn name="geri" label="Önceki" onPress={() => show(shift(zoom, day, -1))} />
        <IconBtn name="ileri" label="Sonraki" onPress={() => show(shift(zoom, day, 1))} style={{ marginLeft: -6, marginRight: -16 }} />
      </View>
      <View style={{ paddingHorizontal: PAD, paddingBottom: 12 }}><Seg value={shown} options={ZOOMS} onPick={(v) => zoomTo(indexOf(v))} /></View>
      <PinchCtx.Provider value={ctx}>
        <GestureDetector gesture={pinch}>
          <View style={{ flex: 1 }} collapsable={false} onLayout={(e) => setSize({ W: e.nativeEvent.layout.width, H: e.nativeEvent.layout.height })}>
            <Animated.View style={[{ flex: 1 }, real]}>
              <Animated.View key={`${zoom}:${zoom === 'day' ? day : titleOf(zoom, day, now.day)[0]}`} style={{ flex: 1 }}
                entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}>
                {zoom === 'day' ? (
                  <DayView day={day} now={now} H={size.H} onPlan={canPlan ? () => router.push({ pathname: '/oneri', params: { day } }) : undefined} />
                ) : (
                  <PlanScroll contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 }}>
                    {zoom === 'week' && <WeekView day={day} now={now} onDay={(d) => zoomTo(0, d)} />}
                    {zoom === 'month' && <MonthView day={day} now={now.day} onDay={(d) => zoomTo(0, d)} />}
                    {zoom === 'year' && <YearView day={day} now={now.day} onMonth={(d) => zoomTo(2, d)} />}
                    <Goals scope={zoom} day={day} />
                  </PlanScroll>
                )}
              </Animated.View>
            </Animated.View>
            {trip && size.W > 0 && <Scenes z={z} veil={veil} trip={trip} W={size.W} H={size.H} now={now} />}
          </View>
        </GestureDetector>
      </PinchCtx.Provider>
    </>
  );
}
const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 78 } });
