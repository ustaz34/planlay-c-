import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, GestureStateManager, useManualGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { addDays, addMonths, dayName, DAYS, fromDay, MONTHS, weekday, weekNo, weekOf, type Day } from '../../lib/dates';
import { dayAt } from '../../lib/grid';
import { itemsOf, planDay } from '../../lib/plan';
import type { Scope } from '../../lib/types';
import { useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { DayView } from '../../ui/plan/DayView';
import { Goals } from '../../ui/plan/Goals';
import { MonthView } from '../../ui/plan/MonthView';
import { WeekView } from '../../ui/plan/WeekView';
import { YearView } from '../../ui/plan/YearView';
import { PinchCtx, PlanScroll, Scenes, Stage, type Trip } from '../../ui/plan/Zoom';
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
  const t = useTheme();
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
  // busy: geçiş sürüyor; up: perde ekranda; id: geç hazırlanan sahne eski geçişe karışmasın
  const live = useRef({ from: 0, day: '' as Day, busy: false, up: false, id: 0 });
  /** Son hazırlanan sahneler; ikinci parmak değince kurulur, kıstırma başlayınca hazır olur */
  const stage = useRef<Stage | null>(null);

  const show = useCallback((d: Day) => { scroll.set(0); setPicked(d === now.day ? null : d); }, [scroll, now.day]);
  const clear = useCallback(() => { live.current.busy = false; live.current.up = false; setTrip(null); }, []);
  /** Varılan görünüm yerleşir; yakınlaşıldıysa parmağın altındaki gün seçilir */
  const land = useCallback((to: number) => {
    const { from, day: d } = live.current;
    if (to !== from) { if (to < from) show(d); else scroll.set(0); }
    live.current.from = to;
    setLevel(to);
    if (live.current.up) return setTrip((x) => x && { ...x, end: true });
    // perde açılmadan bitti: sahneler artık gerekmez
    live.current.id++;
    live.current.busy = false;
    home.set(to);
  }, [show, scroll, home]);
  const stageFor = useCallback((d: Day) => {
    const y = scroll.get(), old = stage.current;
    if (old && old.day === d && old.from === level && old.scroll === y && old.tag === tasks) return old;
    return (stage.current = new Stage({ t, tasks, settings, W: size.W, H: size.H, day: d, now }, level, y));
  }, [scroll, level, tasks, settings, size, now, t]);
  /** Sahneler hazır olunca perde açılır */
  const raise = useCallback((d: Day, lo: number, hi: number, to?: number) => {
    const id = ++live.current.id, s = stageFor(d);
    live.current = { ...live.current, from: level, day: d, busy: true, up: false, id };
    s.loadAll(lo, hi).then(() => {
      if (live.current.id !== id) return;
      live.current.up = true;
      setTrip({ stage: s, from: level, lo, hi, to });
    }, () => { if (live.current.id === id) live.current.busy = false; });
  }, [level, stageFor]);
  const lo0 = Math.max(0, level - 1), hi0 = Math.min(2, level);
  /** İkinci parmak değdi: kıstırma belli olmadan komşu sahneler hazırlanır */
  const ready = useCallback((x: number, y: number) => {
    if (!live.current.busy && !still && size.W) stageFor(dayAt(level, x, y + scroll.get(), size.W, day)).loadAll(lo0, hi0).catch(() => {});
  }, [level, day, size.W, scroll, still, stageFor, lo0, hi0]);
  const begin = useCallback((x: number, y: number) => {
    if (live.current.busy) return setTrip((v) => v && { ...v, lo: 0, hi: 2, to: undefined, end: false });
    // parmaklar bu arada az oynadıysa hazırlanan gün geçerli kalır
    const s = stage.current, near = s && s.from === level && s.scroll === scroll.get() && s.tag === tasks;
    const d = near ? s.day : dayAt(level, x, y + scroll.get(), size.W, day);
    if (still) live.current = { ...live.current, from: level, day: d }; else raise(d, lo0, hi0);
  }, [level, day, size.W, scroll, still, tasks, raise, lo0, hi0]);
  /** Sekme ve dokunma da aynı yoldan geçer */
  const zoomTo = useCallback((to: number, d: Day = day) => {
    if (live.current.busy || (to === level && d === day)) return;
    if (still) { live.current = { ...live.current, from: level, day: d }; z.set(to); land(to); return; }
    raise(d, Math.min(2, Math.min(level, to)), Math.max(0, Math.max(level, to) - 1), to);
  }, [day, level, still, z, land, raise]);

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
      let on = true;
      const id = requestAnimationFrame(() => trip.stage.loadAll(0, 2).then(() => { if (on) setTrip((v) => v && !v.end && v.to === undefined ? { ...v, lo: 0, hi: 2 } : v); }));
      return () => { on = false; cancelAnimationFrame(id); };
    }
  }, [trip, level, home, veil, z, land, clear]);

  const tag = useSharedValue(-1);
  const two = useManualGesture({
    onTouchesDown: (e) => {
      'worklet';
      if (e.numberOfTouches < 2) return;
      GestureStateManager.activate(e.handlerTag);
      if (tag.get() >= 0) GestureStateManager.fail(tag.get());
      const [a, b] = e.allTouches;
      scheduleOnRN(ready, (a.x + b.x) / 2, (a.y + b.y) / 2);
    },
    onTouchesUp: (e) => { 'worklet'; if (e.numberOfTouches < 2) GestureStateManager.deactivate(e.handlerTag); },
  });
  const pinch = usePinchGesture({
    simultaneousWith: two,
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
  const day1 = trip && near < trip.from ? trip.stage.day : day;
  const [title, sub] = titleOf(shown, day1, now.day);
  const canPlan = useMemo(() => zoom === 'day' && day >= now.day && planDay(itemsOf(tasks, day), day === now.day ? Math.max(now.min, settings.dayStart) : settings.dayStart, settings.dayEnd).placed.length > 0, [zoom, day, now, tasks, settings]);
  const away = titleOf(shown, now.day, now.day)[0] !== title;
  const locked = !!trip && !trip.end;
  const ctx = useMemo(() => ({ pinch, two, tag, locked }), [pinch, two, tag, locked]);
  const both = useSimultaneousGestures(pinch, two);
  const plan = useCallback(() => router.push({ pathname: '/oneri', params: { day } }), [day]);
  // başlık ve sekme geçişte değişirken alttaki görünüm yeniden kurulmasın
  const view = useMemo(() => (zoom === 'day' ? (
    <DayView day={day} now={now} H={size.H} onPlan={canPlan ? plan : undefined} />
  ) : (
    <PlanScroll contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 }}>
      {zoom === 'week' && <WeekView day={day} now={now} onDay={(d) => zoomTo(0, d)} />}
      {zoom === 'month' && <MonthView day={day} now={now.day} onDay={(d) => zoomTo(0, d)} />}
      {zoom === 'year' && <YearView day={day} now={now.day} onMonth={(d) => zoomTo(2, d)} />}
      <Goals scope={zoom} day={day} />
    </PlanScroll>
  )), [zoom, day, now, size.H, canPlan, plan, zoomTo]);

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
        <GestureDetector gesture={both}>
          <View style={{ flex: 1 }} collapsable={false} onLayout={(e) => setSize({ W: e.nativeEvent.layout.width, H: e.nativeEvent.layout.height })}>
            <Animated.View style={[{ flex: 1 }, real]}>
              <Animated.View key={`${zoom}:${zoom === 'day' ? day : titleOf(zoom, day, now.day)[0]}`} style={{ flex: 1 }}
                entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}>
                {view}
              </Animated.View>
            </Animated.View>
            {trip && size.W > 0 && <Scenes z={z} veil={veil} trip={trip} />}
          </View>
        </GestureDetector>
      </PinchCtx.Provider>
    </>
  );
}
const styles = StyleSheet.create({ head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 78 } });
