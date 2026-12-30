import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { clock, len, type Day } from '../../lib/dates';
import { DAY, daySpan, PX } from '../../lib/grid';
import { isLate, itemsOf } from '../../lib/plan';
import type { Item } from '../../lib/types';
import { useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Icon } from '../Icon';
import { Border, KindEye } from '../Kilim';
import { Btn, buzz, Serif, T } from '../kit';
import { PlanScroll } from './Zoom';

const { hour: HOUR, left: LEFT } = DAY;
const BAND = 13;
const SNAP = 15;

function Block({ item, col, cols, top0, width, min }: { item: Item; col: number; cols: number; top0: number; width: number; min: number | null }) {
  const t = useTheme();
  const { task, day, done } = item;
  const y = useSharedValue(0);
  const [at, setAt] = useState<number | null>(null);
  const snapped = useRef(task.start!);
  const kind = t.kind[task.kind];
  const h = Math.max(24, task.dur * PX - 2);
  const w = width / cols;
  const slim = cols > 2;
  // süresiz iş zaman doldurmaz: zemini boş, yalnız işareti ve adı
  const free = !task.dur;
  const length = len(task.dur).toLocaleLowerCase('tr-TR');
  const most = 1440 - Math.max(task.dur, 5);
  const past = min !== null && isLate(item, min);

  // basılı tutup sürükleyince 15 dakikalık adımlarla taşınır
  const pan = usePanGesture({
    activateAfterLongPress: 260, maxPointers: 1,
    runOnJS: true,
    onActivate: () => { buzz('grab'); snapped.current = task.start!; setAt(task.start!); },
    onUpdate: (e) => {
      const to = Math.max(0, Math.min(most, Math.round((task.start! + e.translationY / PX) / SNAP) * SNAP));
      if (to !== snapped.current) { snapped.current = to; buzz(); setAt(to); y.value = (to - task.start!) * PX; }
    },
    onDeactivate: () => {
      const to = snapped.current;
      if (to !== task.start) useStore.getState().moveTask(task.id, day, { start: to }, `${task.title} ${clock(to)} saatine taşındı`);
    },
    onFinalize: () => { setAt(null); y.value = 0; },
  });
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const nudge = (n: number) => useStore.getState().moveTask(task.id, day, { start: Math.max(0, Math.min(most, task.start! + n)) }, `${task.title} taşındı`);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[{ position: 'absolute', top: (task.start! - top0) * PX, left: LEFT + col * w, width: w - 3, height: h, zIndex: at === null ? 1 : 9 }, move]}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${clock(at ?? task.start!)}, ${task.title}, ${length}${done ? ', bitti' : ''}`}
          accessibilityHint="Düzenlemek için dokun, taşımak için basılı tutup sürükle"
          accessibilityActions={[{ name: 'increment', label: '15 dakika sonraya' }, { name: 'decrement', label: '15 dakika önceye' }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? SNAP : -SNAP)}
          onPress={() => router.push({ pathname: '/ekle', params: { id: task.id, day } })}
          style={[styles.block, { backgroundColor: t.bg }, at !== null && styles.lifted]}>
          {!done && !free && <View style={[StyleSheet.absoluteFill, { backgroundColor: kind + t.tint }]} />}
          {(done || free) && <View style={[StyleSheet.absoluteFill, free ? { borderTopWidth: 1, borderColor: done ? t.line : kind } : { borderWidth: 1, borderColor: t.line }]} />}
          <View style={{ width: slim ? 6 : BAND, overflow: 'hidden' }}>{slim ? <View style={{ flex: 1, backgroundColor: done ? t.line : t.dye[t.dyeOf[task.kind]].yarn }} /> : <Border width={BAND} height={h} dye={t.dyeOf[task.kind]} done={done} />}</View>
          <View style={[styles.words, { paddingLeft: slim ? 6 : 11 }, h < 48 && styles.one]}>
            <T size={h < 34 ? 's' : 'm'} w="s" soft={done} numberOfLines={h < 60 ? 1 : 2} style={[{ flexShrink: 1 }, h < 34 && { lineHeight: 18 }, done && { textDecorationLine: 'line-through' }]}>{task.title}</T>
            {(h >= 48 || cols === 1) && <T size={h < 48 ? 'xs' : 's'} soft color={past ? t.danger : undefined} numberOfLines={1}>{clock(at ?? task.start!)}, {length}{past ? ', saati geçti' : ''}</T>}
          </View>
        </Pressable>
      </Animated.View>
    </GestureDetector>
  );
}

export function DayView({ day, now, H, onPlan }: { day: Day; now: { day: Day; min: number }; H: number; onPlan?: () => void }) {
  const t = useTheme();
  const tasks = useStore((s) => s.tasks);
  const settings = useStore((s) => s.settings);
  const { dayStart, dayEnd } = settings;
  const [width, setWidth] = useState(0);
  const items = useMemo(() => itemsOf(tasks, day), [tasks, day]);
  const loose = items.filter((i) => i.start === null);
  const isToday = day === now.day;
  const { cols, top0, end, scroll: open } = useMemo(() => daySpan(items, settings, isToday ? now.min : null, H), [items, settings, isToday, now.min, H]);
  const hours = Array.from({ length: (end - top0) / 60 + 1 }, (_, i) => top0 / 60 + i);
  const scroll = useRef<Animated.ScrollView>(null);
  const placed = useRef(false);

  return (
    <View style={{ flex: 1 }}>
      {loose.length > 0 && (
        <View style={styles.loose}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: PAD, alignItems: 'center' }}>
            {onPlan && <Btn small text="Günümü planla" onPress={onPlan} />}
            {loose.map(({ task, done }) => (
              <Pressable key={task.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/ekle', params: { id: task.id, day } })} style={[styles.pill, { backgroundColor: t.panel, borderColor: t.line }]}>
                <KindEye size={16} ratio={done ? 1 : 0} kind={task.kind} />
                <T size="s" w="m" soft={done} numberOfLines={1} style={{ maxWidth: 190 }}>{task.title}</T>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}
      <PlanScroll ref={scroll} contentContainerStyle={{ paddingHorizontal: PAD, paddingTop: DAY.top, paddingBottom: DAY.foot }}>
        {!items.length && <Serif italic size={17} color={t.soft} style={{ marginTop: 4, marginBottom: 20 }}>Bu gün boş. İş eklemek için bir saate dokun.</Serif>}
        <View style={{ height: (end - top0) * PX }} onLayout={(e) => {
          setWidth(e.nativeEvent.layout.width - LEFT);
          // açılışta şimdiki saat görünür yere gelir
          if (!placed.current && isToday) scroll.current?.scrollTo({ y: open, animated: false });
          placed.current = true;
        }}>
          {hours.map((h, i) => (
            <View key={h} style={{ position: 'absolute', top: i * HOUR, left: 0, right: 0 }}>
              {i < hours.length - 1 && (
                <Pressable accessibilityRole="button" accessibilityLabel={`${clock(h * 60)} saatine iş ekle`} style={{ position: 'absolute', left: LEFT, right: 0, height: HOUR }}
                  onPress={(e) => router.push({ pathname: '/ekle', params: { day, start: String(h * 60 + (e.nativeEvent.locationY > HOUR / 2 ? 30 : 0)) } })} />
              )}
              <View pointerEvents="none" style={{ flexDirection: 'row', alignItems: 'center', marginTop: -9 }}>
                <T size="xs" soft style={{ width: LEFT, fontVariant: ['tabular-nums'] }}>{h === 24 ? '24:00' : clock(h * 60)}</T>
                <View style={{ flex: 1, height: 1, backgroundColor: t.line, opacity: h * 60 < dayStart || h * 60 > dayEnd ? 0.4 : 1 }} />
              </View>
            </View>
          ))}
          {width > 0 && cols.map(({ item, col, cols: n }) => <Block key={`${item.task.id}:${item.start}`} item={item} col={col} cols={n} top0={top0} width={width} min={isToday ? now.min : day < now.day ? 1440 : null} />)}
          {isToday && (
            <View pointerEvents="none" style={{ position: 'absolute', zIndex: 0, top: (now.min - top0) * PX - 7, left: LEFT - 14, right: 0, flexDirection: 'row', alignItems: 'center' }}>
              <Icon name="odak" size={14} color={t.danger} fill={t.danger} />
              <View style={{ flex: 1, height: 1.5, backgroundColor: t.danger }} />
            </View>
          )}
        </View>
      </PlanScroll>
    </View>
  );
}
const styles = StyleSheet.create({
  words: { flex: 1, paddingRight: 6, paddingTop: 5 },
  one: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 0 },
  block: { flex: 1, flexDirection: 'row', overflow: 'hidden' },
  lifted: { elevation: 8, shadowColor: '#2B1D18', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  loose: { height: DAY.pills },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: 11, borderRadius: 4, borderWidth: 1 },
});
