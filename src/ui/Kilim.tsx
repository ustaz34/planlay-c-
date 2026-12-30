import { memo, useId, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import type { Dye, Motif } from '../lib/kinds';
import { border, eyeRows, runner, SIGN, threads, type Layer, type Role } from '../lib/motif';
import type { Kind } from '../lib/types';
import { useTheme, type Theme } from '../theme';

const COOL: Dye[] = ['civit', 'petrol', 'gok', 'erguvan', 'zumrut', 'kul'];
const paint = (t: Theme, dye: Dye): Record<Role, string> => ({
  field: t.dye[dye].yarn, cross: t.dye[COOL.includes(dye) ? 'kok' : 'civit'].yarn, accent: t.dye[dye === 'safran' || dye === 'kiremit' ? 'kok' : 'safran'].yarn, light: t.light,
});
const Layers = ({ list, c }: { list: Layer[]; c: Record<Role, string> }) => <>{list.map((l, i) => <Path key={i} d={l.d} fill={c[l.role]} />)}</>;

/** Dikey bordür: sayfa kenarında ve plan bloklarında */
export const Border = memo(function Border({ width, height, dye, done }: { width: number; height: number; dye: Dye; done?: boolean }) {
  const t = useTheme();
  const list = useMemo(() => border(height, width / 8), [height, width]);
  const c = paint(t, dye);
  return <Svg width={width} height={height}><Layers list={list} c={done ? { field: t.line, cross: t.line, accent: t.line, light: t.bg } : c} /></Svg>;
});

const FRINGE = 12;
const GAP = 4;
export type Band = { rows: number; dye: Dye };
/**
 * Saçaklı yolluk. done dokunmuş sıra sayısıdır (kesirli olabilir); mekik sırayı gidip gelerek dokur,
 * kalanı çıplak iplik olarak görünür. rowH bir sıranın boyu.
 */
export const Runner = memo(function Runner({ width, rowH, bands, done, bare }: { width: number; rowH: number; bands: Band[]; done: number; /** Saçaksız ve çözgüsüz, yalnız kumaş */ bare?: boolean }) {
  const t = useTheme();
  const id = useId();
  const rows = bands.reduce((n, b) => n + b.rows, 0);
  const h = rows * rowH;
  const full = Math.max(0, Math.min(rows, Math.floor(done)));
  const part = full < rows ? done - full : 0;
  const cloth = useMemo(() => {
    const list = runner(width, h);
    const by = new Map<Dye, number[][]>();
    let y = 0;
    for (const b of bands) {
      by.set(b.dye, [...(by.get(b.dye) ?? []), [y * rowH, b.rows * rowH]]);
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
  const fringe = <Svg width={width} height={FRINGE}><Path d={threads(width, FRINGE, GAP)} stroke={t.warp} strokeWidth={1.4} /></Svg>;
  const back = full % 2 === 1;
  const w = width * part;
  return (
    <View pointerEvents="none" style={{ width }}>
      {!bare && fringe}
      <View style={{ width, height: h }}>
        {!bare && <Svg width={width} height={h} style={StyleSheet.absoluteFill}><Path d={threads(width, h, GAP)} stroke={t.warp} strokeWidth={0.7} /></Svg>}
        <View style={[styles.cut, { width, height: full * rowH }]}>{cloth}</View>
        {part > 0 && <View style={[styles.cut, { top: full * rowH, left: back ? width - w : 0, width: w, height: rowH }]}><View style={{ marginTop: -full * rowH, marginLeft: back ? w - width : 0 }}>{cloth}</View></View>}
      </View>
      {!bare && fringe}
    </View>
  );
});
export const RUNNER_EXTRA = FRINGE * 2;

/** Basamaklı göz: onay kutusu, ay hücresi, tur ve hedef ilerlemesi */
export const Eye = memo(function Eye({ size, ratio, color, line, motif = 'goz' }: { size: number; ratio: number; color: string; line?: string; motif?: Motif }) {
  const t = useTheme();
  const m = SIGN[motif];
  const n = eyeRows(ratio);
  const all = ratio >= 1;
  const s = (1.25 * 8.8) / size;
  return (
    <Svg width={size} height={size} viewBox="-.4 -.4 8.8 8.8">
      {n > 0 && <Path d={m.rows[n]} fill={color} />}
      <Path d={m.line} strokeLinecap="square" fill="none" stroke={all ? color : line ?? color} strokeWidth={s} />
      {(all || n === 0) && <Path d={m.core} fill={all ? t.bg : line ?? color} opacity={all ? 1 : 0.4} />}
    </Svg>
  );
});

/** Türün kendi işareti ve rengiyle göz */
export function KindEye({ kind, ...p }: { kind: Kind; size: number; ratio: number; line?: string }) {
  const t = useTheme();
  return <Eye {...p} color={t.kind[kind]} motif={t.motif[kind]} />;
}

/** Boş ekranların küçük yolluğu: dokunmaya yeni başlanmış */
const START: Band[] = [{ rows: 8, dye: 'kok' }];
export const Loom = ({ done = 2.6 }: { done?: number }) => <Runner width={104} rowH={15} bands={START} done={done} />;
const styles = StyleSheet.create({ cut: { position: 'absolute', overflow: 'hidden' } });
