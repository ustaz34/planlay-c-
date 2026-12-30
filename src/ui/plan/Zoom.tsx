// Gün, hafta, ay ve yıl arasındaki geçişin perdesi. Sahne verisini src/lib/scene.ts hazırlar; Android'de tek bir yerel tuval
// çizer (modules/scene), web'de aynı veri görünümlerle gösterilir.
import { createContext, memo, useContext, useEffect, useMemo, type ComponentProps } from 'react';
import { PixelRatio, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useNativeGesture, type ManualGesture, type PinchGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedProps, useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Native, SceneView } from '../../../modules/scene';
import type { Rect } from '../../lib/grid';
import { pack, scene, type Face, type Fade, type Part, type SceneIn, type Spot, type Sprite } from '../../lib/scene';
import { FONT } from '../../theme';
import { Scroll } from '../Page';

type P = SharedValue<number>;
/** two: iki parmak ekrandayken sürer; tag: açık kaydırma alanının hareketi, ikinci parmak değince durdurulur */
export const PinchCtx = createContext<{ pinch: PinchGesture; two: ManualGesture; tag: P; locked: boolean } | null>(null);
/** Tek parmakla kayar; ikinci parmak değdiği anda durur */
export function PlanScroll(p: ComponentProps<typeof Scroll>) {
  const { pinch, two, tag, locked } = useContext(PinchCtx)!;
  // aralarında yarış yok: kaydırmayı two açıkça bitirir, tek parmakla başlamış kaydırma da kıstırmayı düşürmez
  const native = useNativeGesture({ simultaneousWith: [pinch, two] });
  const id = native.handlerTag;
  useEffect(() => { tag.set(id); }, [tag, id]);
  return <GestureDetector gesture={native}><Scroll scrollEnabled={!locked} {...p} /></GestureDetector>;
}

const FACES: Record<Face, string> = { r: FONT.r, m: FONT.m, s: FONT.s, b: FONT.b, serif: FONT.serif };
let last = Math.floor(Date.now() / 1000);
/** Bir geçişin sahneleri; her biri bir kez hazırlanır. Android'de çözümleme arka planda yapılır, load bitince çizilebilir. */
export class Stage {
  readonly key = ++last;
  private made = new Map<number, Sprite[]>();
  private ready = new Map<number, Promise<void>>();
  constructor(private p: Omit<SceneIn, 'near' | 'far' | 'font'>, readonly from: number, readonly scroll: number) {}
  get day() { return this.p.day; }
  get tag() { return this.p.tasks; }
  sprites(i: number): Sprite[] {
    let s = this.made.get(i);
    if (!s) this.made.set(i, (s = scene(i, { ...this.p, font: PixelRatio.getFontScale(), near: this.from === i ? this.scroll : i === 0 ? null : 0, far: this.from === i + 1 ? this.scroll : 0 })));
    return s;
  }
  load(i: number): Promise<void> {
    let r = this.ready.get(i);
    if (!r) this.ready.set(i, (r = Native ? Native.load(this.key, i, pack(this.sprites(i)), FACES) : Promise.resolve()));
    return r;
  }
  loadAll(lo: number, hi: number) { return Promise.all(Array.from({ length: hi - lo + 1 }, (_, n) => this.load(lo + n))); }
}

export type Trip = { stage: Stage; from: number; lo: number; hi: number };
const Canvas = SceneView && Animated.createAnimatedComponent(SceneView);
export const Scenes = memo(function Scenes({ z, veil, trip }: { z: P; veil: P; trip: Trip }) {
  const { stage, lo, hi } = trip;
  const st = useAnimatedStyle(() => ({ opacity: veil.value }));
  const props = useAnimatedProps(() => ({ level: z.value }));
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, st]}>
      {Canvas ? <Canvas style={StyleSheet.absoluteFill} shot={stage.key} lo={lo} hi={hi} level={trip.from} animatedProps={props} />
        : [0, 1, 2].filter((i) => i >= lo && i <= hi).map((i) => <Layer key={i} i={i} z={z} trip={trip} />)}
    </Animated.View>
  );
});

// ---- web: aynı veri görünümlerle
function Layer({ i, z, trip: { stage, lo, hi } }: { i: number; z: P; trip: Trip }) {
  const p = useDerivedValue(() => Math.max(0, Math.min(1, z.value - i)));
  const show = useAnimatedStyle(() => ({ opacity: Math.max(lo, Math.min(hi, Math.floor(z.value))) === i ? 1 : 0 }));
  return <Animated.View style={[StyleSheet.absoluteFill, show]}>{stage.sprites(i).map((s, n) => ('kids' in s ? <Group key={n} p={p} {...s} /> : <Box key={n} p={p} {...s} />))}</Animated.View>;
}
function Box({ p, a, b, c, o }: { p: P; a: Rect; b: Rect; c: string; o: Fade }) {
  const st = useAnimatedStyle(() => {
    const q = p.value;
    return {
      opacity: interpolate(q, [o[0], o[2]], [o[1], o[3]], 'clamp'),
      transform: [{ translateX: a.x + (b.x - a.x) * q }, { translateY: a.y + (b.y - a.y) * q }, { scaleX: (a.w + (b.w - a.w) * q) / 100 }, { scaleY: (a.h + (b.h - a.h) * q) / 100 }],
    };
  });
  return <Animated.View style={[styles.box, { backgroundColor: c }, st]} />;
}
function Group({ p, a, b, o, kids }: { p: P; a: Spot; b: Spot; o: Fade; kids: Part[] }) {
  const st = useAnimatedStyle(() => {
    const q = p.value, sa = a.s ?? 1, sb = b.s ?? 1;
    return { opacity: interpolate(q, [o[0], o[2]], [o[1], o[3]], 'clamp'), transform: [{ translateX: a.x + (b.x - a.x) * q }, { translateY: a.y + (b.y - a.y) * q }, { scale: sa + (sb - sa) * q }] };
  });
  return <Animated.View style={[styles.move, st]}>{useMemo(() => kids.map((k, i) => <One key={i} k={k} />), [kids])}</Animated.View>;
}
function One({ k }: { k: Part }) {
  if (k.t === 'r') return <View style={{ position: 'absolute', left: k.x, top: k.y, width: k.w, height: k.h, backgroundColor: k.c }} />;
  if (k.t === 't') return (
    <View style={{ position: 'absolute', left: k.x, top: k.y, width: k.w, alignItems: k.mid ? 'center' : 'flex-start' }}>
      <View style={{ borderBottomWidth: k.u ? 2 : 0, borderColor: k.u, paddingHorizontal: k.u ? 3 : 0 }}><Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: FACES[k.f], fontSize: k.z, lineHeight: k.l, color: k.c }}>{k.s}</Text></View>
    </View>
  );
  const size = 8.8 * k.k;
  return (
    <Svg width={size} height={size} viewBox="-.4 -.4 8.8 8.8" style={{ position: 'absolute', left: k.x - 0.4 * k.k, top: k.y - 0.4 * k.k }}>
      <Path d={k.d} opacity={k.o ?? 1} {...(k.w ? { fill: 'none', stroke: k.c, strokeWidth: k.w, strokeLinecap: 'square' } : { fill: k.c })} />
    </Svg>
  );
}
const styles = StyleSheet.create({
  box: { position: 'absolute', left: 0, top: 0, width: 100, height: 100, transformOrigin: '0% 0%' },
  move: { position: 'absolute', left: 0, top: 0, transformOrigin: '0% 0%' },
});
