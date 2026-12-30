import { memo, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import type { Kind } from '../lib/types';
import { border, eyeCore, eyeLine, eyePath, eyeRows, runner, threads, type Layer, type Role } from '../lib/motif';
import { useTheme, type Theme } from '../theme';

const paint = (t: Theme, kind: Kind): Record<Role, string> => ({
  field: t.yarn[kind], cross: kind === 'is' || kind === 'ogren' ? t.yarn.beden : t.yarn.is, accent: kind === 'keyif' ? t.yarn.beden : t.yarn.keyif, light: t.yarn.light,
});
const Layers = ({ list, c }: { list: Layer[]; c: Record<Role, string> }) => <>{list.map((l, i) => <Path key={i} d={l.d} fill={c[l.role]} />)}</>;

/** Dikey bordür: sayfa kenarında ve plan bloklarında */
export const Border = memo(function Border({ width, height, kind, done }: { width: number; height: number; kind: Kind; done?: boolean }) {
  const t = useTheme();
  const list = useMemo(() => border(height, width / 8), [height, width]);
  const c = paint(t, kind);
  return <Svg width={width} height={height}><Layers list={list} c={done ? { field: t.line, cross: t.line, accent: t.line, light: t.bg } : c} /></Svg>;
});

const FRINGE = 12;
const GAP = 4;
export type Band = { rows: number; kind: Kind };
/**
 * Saçaklı yolluk. done dokunmuş sıra sayısıdır (kesirli olabilir); mekik sırayı gidip gelerek dokur,
 * kalanı çıplak iplik olarak görünür. rowH bir sıranın boyu.
 */
export const Runner = memo(function Runner({ width, rowH, bands, done }: { width: number; rowH: number; bands: Band[]; done: number }) {
  const t = useTheme();
  const id = useId();
  const rows = bands.reduce((n, b) => n + b.rows, 0);
  const h = rows * rowH;
  const full = Math.max(0, Math.min(rows, Math.floor(done)));
  const part = full < rows ? done - full : 0;
  const cloth = useMemo(() => {
    const list = runner(width, h);
    const by = new Map<Kind, number[][]>();
    let y = 0;
    for (const b of bands) {
      by.set(b.kind, [...(by.get(b.kind) ?? []), [y * rowH, b.rows * rowH]]);
      y += b.rows;
    }
    let weft = '';
    for (let k = 1; k < h; k += 2) weft += `M0 ${k}h${width}`;
    return (
      <Svg width={width} height={h}>
        <Defs>{[...by].map(([k, r]) => <ClipPath key={k} id={`${id}${k}`}><Path d={r.map(([a, n]) => `M0 ${a}h${width}v${n + 0.4}h${-width}z`).join('')} /></ClipPath>)}</Defs>
        {[...by.keys()].map((k) => <G key={k} clipPath={`url(#${id}${k})`}><Layers list={list} c={paint(t, k)} /></G>)}
        <Path d={weft} stroke="#120805" strokeOpacity={0.11} strokeWidth={0.6} />
      </Svg>
    );
  }, [width, h, rowH, bands, t, id]);
  const fringe = <Svg width={width} height={FRINGE}><Path d={threads(width, FRINGE, GAP)} stroke={t.yarn.warp} strokeWidth={1.4} /></Svg>;
  const back = full % 2 === 1;
  const w = width * part;
  return (
    <View pointerEvents="none" style={{ width }}>
      {fringe}
      <View style={{ width, height: h }}>
        <Svg width={width} height={h} style={StyleSheet.absoluteFill}><Path d={threads(width, h, GAP)} stroke={t.yarn.warp} strokeWidth={0.7} /></Svg>
        <View style={[styles.cut, { width, height: full * rowH }]}>{cloth}</View>
        {part > 0 && <View style={[styles.cut, { top: full * rowH, left: back ? width - w : 0, width: w, height: rowH }]}><View style={{ marginTop: -full * rowH, marginLeft: back ? w - width : 0 }}>{cloth}</View></View>}
      </View>
      {fringe}
    </View>
  );
});
export const RUNNER_EXTRA = FRINGE * 2;

/** Basamaklı göz: onay kutusu, ay hücresi, tur ve hedef ilerlemesi */
export const Eye = memo(function Eye({ size, ratio, color, line }: { size: number; ratio: number; color: string; line?: string }) {
  const t = useTheme();
  const n = eyeRows(ratio);
  const all = ratio >= 1;
  const s = (1.25 * 8.8) / size;
  return (
    <Svg width={size} height={size} viewBox="-.4 -.4 8.8 8.8">
      {n > 0 && <Path d={eyePath(n)} fill={color} />}
      <Path d={eyeLine} fill="none" stroke={all ? color : line ?? color} strokeWidth={s} />
      {(all || n === 0) && <Path d={eyeCore} fill={all ? t.bg : line ?? color} opacity={all ? 1 : 0.4} />}
    </Svg>
  );
});

/** Boş ekranların küçük yolluğu: dokunmaya yeni başlanmış */
const START: Band[] = [{ rows: 8, kind: 'beden' }];
export const Loom = ({ done = 2.6 }: { done?: number }) => <Runner width={104} rowH={15} bands={START} done={done} />;
const styles = StyleSheet.create({ cut: { position: 'absolute', overflow: 'hidden' } });
