import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { logDay } from '../../lib/assistant';
import type { Dye } from '../../lib/kinds';
import { clock, dur, len, nowMin } from '../../lib/dates';
import { basket, itemsOf } from '../../lib/plan';
import { sessionFor, segsFor } from '../../lib/reminders';
import { MIN, plan, total, where, type Seg, type Session } from '../../lib/session';
import type { Kind } from '../../lib/types';
import { askNotifications, command, liveStatus, PAINT, start, useSession } from '../../live';
import { useStore, type Ended } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Shuttle } from '../../ui/focus/Shuttle';
import { spanOf, TICK, Warp } from '../../ui/focus/Warp';
import { KindEye, Runner, RUNNER_EXTRA, type Band } from '../../ui/Kilim';
import { Btn, buzz, Head, IconBtn, KindPick, Serif, T } from '../../ui/kit';
import { Page, Scroll, useInner } from '../../ui/Page';
import { useNow } from '../../ui/useNow';

const ROW_MIN = 5;
const MAX_ROWS = 24;
const two = (n: number) => String(n).padStart(2, '0');
/** Mola kuşağı oturumun renginden ayrılsın */
const rest = (d: Dye): Dye => (d === 'zeytin' || d === 'zumrut' ? 'civit' : 'zeytin');
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${two(Math.floor(s / 60))}:${two(s % 60)}`; };

export default function Focus() {
  const { s, now } = useSession();
  const ended = useStore((x) => x.ended);
  return <Page>{s ? <Running s={s} now={now} /> : ended ? <Summary e={ended} /> : <Setup />}</Page>;
}

/** Saat: harfler eşit enli olmadığından her rakam kendi kutusunda durur, saniye değişince oynamaz */
function Clock({ text, size, color, label }: { text: string; size: number; color?: string; label: string }) {
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={label} style={{ flexDirection: 'row' }}>
      {[...text].map((c, i) => <Serif key={i} thin size={size} color={color} maxFontSizeMultiplier={1} style={{ width: size * (c === ':' ? 0.24 : 0.565), textAlign: 'center', letterSpacing: 0 }}>{c}</Serif>)}
    </View>
  );
}
/** İçerik eni ve ona göre saatin boyu; tezgâh enin yarısına yakınını alır */
function useSizes() {
  const w = useInner() - PAD * 2;
  return { w, rug: Math.min(180, Math.round(w * (w < 280 ? 0.36 : 0.44))) };
}
/** Altta kalan boşluğu ölçüp yolluğun sıra boyunu verir */
function useRows() {
  const [h, setH] = useState(0);
  return { rowH: Math.max(0, h - RUNNER_EXTRA) / MAX_ROWS, onLayout: (e: { nativeEvent: { layout: { height: number } } }) => setH(Math.floor(e.nativeEvent.layout.height)) };
}

type Shape = { focus: number; rest: number; rounds: number };
const same = (a: Shape, b: Shape) => a.focus === b.focus && a.rounds === b.rounds && (a.rest === b.rest || a.rounds === 1);
/** İşin süresinden çıkan turlar, elle ayarlanabilir biçimde */
const shapeOf = (segs: Seg[]): Shape => ({ focus: segs[0].ms / MIN, rest: (segs[1]?.ms ?? 0) / MIN, rounds: segs.filter((x) => x.k === 'f').length });
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const LONGEST = 120;

/**
 * Tek ana ayar bir turun süresidir: sayı da kumaş da onu gösterir. Kenarı çekmek ile − + aynı değeri değiştirir.
 * Tur ve mola ayrı durur, süre değişince bozulmaz.
 */
function Setup() {
  const t = useTheme();
  const p = useLocalSearchParams<{ task?: string }>();
  const set = useStore((s) => s.settings);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const { day } = useNow();
  const [pick, setPick] = useState<{ from?: string; id: string | null; kind: Kind }>({ id: null, kind: t.kinds[0].id });
  const [own, setOwn] = useState<Shape | null>(null);
  const [choose, setChoose] = useState(false);
  // başka ekrandan bir işle gelindiyse o iş ve süresi seçilir
  if (p.task && pick.from !== p.task) {
    setPick({ from: p.task, id: p.task, kind: pick.kind });
    setOwn(null);
  }
  const task = tasks.find((x) => x.id === pick.id) ?? null;
  const usual: Shape = { focus: set.focus, rest: set.rest, rounds: set.rounds };
  const fit = task ? shapeOf(segsFor(task.dur, set)) : usual;
  const f = own ?? fit;
  // tek turluk işte mola yok; tur eklenince alışılmış mola gelir
  const rest = f.rounds > 1 && !f.rest && !own ? set.rest : f.rest;
  const segs = plan(f.focus, rest, Math.max(rest, set.longRest), f.rounds);
  const kind = task?.kind ?? (t.kind[pick.kind] ? pick.kind : t.kinds[0].id);
  const { w, rug } = useSizes();
  const short = useWindowDimensions().height < 700;
  const all = total({ segs }) / MIN;
  const put = (x: Partial<Shape>) => { buzz(); setOwn({ ...f, rest, ...x }); };

  // tezgâh: boyu sürüklerken değişmez, bırakınca gerekiyorsa uzar ya da kısalır
  const [h, setH] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const span = drag ?? spanOf(f.focus);
  const px = h / span;
  const edge = useSharedValue(0);
  const from = useRef(0);
  useEffect(() => {
    if (h > 0 && drag === null) edge.set(edge.get() ? withTiming(f.focus * px, { duration: 180 }) : f.focus * px);
  }, [edge, f.focus, px, h, drag]);
  const last = useRef(0);
  const pull = usePanGesture({
    runOnJS: true, activeOffsetY: [-6, 6], failOffsetX: [-24, 24],
    onActivate: () => { from.current = f.focus * px; last.current = f.focus; setDrag(span); buzz('grab'); },
    onUpdate: (e) => {
      const y = clamp(from.current + e.translationY, 5 * px, Math.min(span, LONGEST) * px);
      edge.set(y);
      const n = Math.round(y / px / 5) * 5;
      if (n !== last.current) { last.current = n; put({ focus: n }); }
    },
    onFinalize: () => setDrag(null),
  });
  const dye = t.dyeOf[kind];
  const bands = useMemo(() => [{ min: 1, dye }], [dye]);

  const go = async () => {
    if (liveStatus() === 'blocked') await askNotifications();
    start(sessionFor(task ?? { id: '', title: 'Odak', kind }, segs, PAINT));
  };
  const today = logs.filter((l) => l.day === day).reduce((n, l) => n + l.ms, 0) / MIN;
  const options = [...itemsOf(tasks, day).filter((i) => !i.done).map((i) => i.task), ...basket(tasks)];
  const long: Shape = { focus: 50, rest: 10, rounds: 2 }, one: Shape = { focus: 15, rest: set.rest, rounds: 1 };
  const presets: [Shape, string, string][] = [
    ...(task && !same(fit, usual) ? [[fit, 'İş kadar', `İşin süresi kadar: ${dur(task.dur)}`] as [Shape, string, string]] : []),
    [usual, `${usual.focus}/${usual.rest} ×${usual.rounds}`, `${usual.focus} dakika odak, ${usual.rest} dakika mola, ${usual.rounds} tur`],
    [long, '50/10 ×2', '50 dakika odak, 10 dakika mola, 2 tur'], [one, 'Tek 15', 'Tek 15 dakika'],
  ];
  const less = () => put({ focus: Math.max(5, Math.ceil(f.focus / 5) * 5 - 5) });
  const more = () => put({ focus: Math.min(LONGEST, Math.floor(f.focus / 5) * 5 + 5) });

  return (
    <View style={{ flex: 1 }}>
      <Head title="Odak">{today >= 1 && <T size="s" soft>Bugün {dur(Math.round(today))}</T>}</Head>
      <View style={styles.body}>
        <Pressable accessibilityRole="button" accessibilityHint="Odaklanılacak işi seç" onPress={() => setChoose(!choose)} style={[styles.what, { borderColor: t.line }]}>
          <KindEye size={20} ratio={1} kind={kind} />
          <T w="m" numberOfLines={1} style={{ flex: 1 }}>{task?.title ?? 'İş seçmeden odaklan'}</T>
          <T size="s" w="s" style={{ textDecorationLine: 'underline' }}>{choose ? 'Kapat' : 'Değiştir'}</T>
        </Pressable>
        {choose ? (
          <Scroll contentContainerStyle={{ paddingBottom: 30 }}>
            <Pressable accessibilityRole="button" style={[styles.opt, { borderColor: t.line }]} onPress={() => { setPick({ ...pick, id: null }); setOwn(null); setChoose(false); }}>
              <T w="m">İş seçmeden odaklan</T>
            </Pressable>
            {options.map((o) => (
              <Pressable key={o.id} accessibilityRole="button" style={[styles.opt, { borderColor: t.line }]} onPress={() => { setPick({ ...pick, id: o.id, kind: o.kind }); setOwn(null); setChoose(false); }}>
                <KindEye size={18} ratio={0} kind={o.kind} />
                <T w="m" style={{ flex: 1 }} numberOfLines={1}>{o.title}</T>
                <T size="s" soft>{len(o.dur)}</T>
              </Pressable>
            ))}
            <T size="s" soft style={{ marginTop: 18, marginBottom: 8 }}>İş seçmezsen odak bu türe yazılır</T>
            <KindPick value={pick.kind} onPick={(k) => setPick({ ...pick, id: null, kind: k })} />
          </Scroll>
        ) : (
          <>
            <View style={[styles.set, short && { marginTop: 4 }]}>
              <IconBtn name="eksi" size={20} color={t.soft} label="Turu 5 dakika kısalt" onPress={less} style={{ marginLeft: -14 }} />
              <Clock text={mmss(f.focus * MIN)} size={Math.min(short ? 60 : 80, (w - 74) / 2.6)} label={`Bir tur ${dur(f.focus)}`} />
              <IconBtn name="arti" size={20} color={t.soft} label="Turu 5 dakika uzat" onPress={more} style={{ marginRight: -14 }} />
            </View>
            <View style={[styles.loom, short && { marginTop: 4 }]}>
              <View style={{ flex: 1, paddingRight: 10, justifyContent: 'space-between' }}>
                <View>
                  <Row value={String(f.rounds)} label="Tur" onMinus={() => put({ rounds: Math.max(1, f.rounds - 1) })} onPlus={() => put({ rounds: Math.min(8, f.rounds + 1), rest: rest || set.rest })} />
                  <Row value={f.rounds > 1 ? `${rest} dk` : 'yok'} label="Mola" off={f.rounds < 2} onMinus={() => put({ rest: Math.max(1, rest - 1) })} onPlus={() => put({ rest: Math.min(30, rest + 1) })} />
                  <T size="s" soft style={{ marginTop: 6 }}>{f.rounds > 1 ? `Hepsi ${dur(all)},\nbitiş` : 'Bitiş'} {clock((nowMin() + all) % 1440)}</T>
                </View>
                <View>
                  {presets.slice(0, short ? 2 : 4).map(([x, name, about]) => (
                    <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: same(x, f) }} accessibilityLabel={about} style={styles.preset} onPress={() => { buzz(); setOwn(x); }}>
                      <T size="s" w={same(x, f) ? 's' : 'r'} soft={!same(x, f)} numberOfLines={1} style={{ textDecorationLine: same(x, f) ? 'none' : 'underline' }}>{name}</T>
                    </Pressable>
                  ))}
                </View>
              </View>
              <GestureDetector gesture={pull}>
                <View style={{ width: rug + TICK, alignSelf: 'stretch' }} onLayout={(e) => setH(Math.floor(e.nativeEvent.layout.height))}
                  accessible accessibilityRole="adjustable" accessibilityLabel="Kumaşın boyu, bir turun süresi" accessibilityValue={{ text: dur(f.focus) }}
                  accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'increment' ? more() : less())}>
                  {h > 0 && <Warp width={rug} height={h} span={span} bands={bands} edge={edge} />}
                </View>
              </GestureDetector>
            </View>
            <View style={{ marginTop: short ? 14 : 20, marginBottom: 14 }}><Shuttle onStart={go} /></View>
          </>
        )}
      </View>
    </View>
  );
}
/** Dar sütuna sığan − değer + satırı */
function Row({ value, label, onMinus, onPlus, off }: { value: string; label: string; onMinus: () => void; onPlus: () => void; off?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: 1 }}><T size="xs" soft>{label}</T><T w="m" soft={off} numberOfLines={1}>{value}</T></View>
      <IconBtn name="eksi" size={14} color={t.soft} label={`${label}: azalt`} onPress={onMinus} disabled={off} style={{ width: 42 }} />
      <IconBtn name="arti" size={14} color={t.soft} label={`${label}: artır`} onPress={onPlus} disabled={off} style={{ width: 42, marginRight: -8 }} />
    </View>
  );
}

function Running({ s, now }: { s: Session; now: number }) {
  const t = useTheme();
  const w = where(s, now);
  const { w: wide, rug } = useSizes();
  const [h, setH] = useState(0);
  const short = useWindowDimensions().height < 700;
  const focus = w.seg.k === 'f';
  const rounds = s.segs.filter((g) => g.k === 'f').length;
  const round = s.segs.slice(0, w.i + 1).filter((g) => g.k === 'f').length;
  const last = w.i === s.segs.length - 1;
  const running = s.since > 0;
  // tezgâhta bu tur ve ardından gelen mola durur; saat de tam olarak o parçayı sayar
  const at = focus ? w.i : w.i - 1;
  const turn = s.segs[at].ms / MIN, pauseMin = (s.segs[at + 1]?.ms ?? 0) / MIN;
  const bands = useMemo(() => [{ min: turn, dye: t.dyeOf[s.kind] }, ...(pauseMin ? [{ min: pauseMin, dye: rest(t.dyeOf[s.kind]) }] : [])], [turn, pauseMin, t, s.kind]);
  const done = (focus ? 0 : turn) + w.into / MIN;
  const until = clock(nowMin(new Date(now + w.left)));
  return (
    <View style={[styles.body, { paddingTop: 18 }]}>
      <T w="m" soft numberOfLines={1} accessibilityRole="header">{focus ? s.title : 'Mola'}</T>
      <View style={{ marginLeft: -5 }}><Clock text={mmss(w.left)} size={Math.min(short ? 70 : 92, wide / 2.55)} color={running ? undefined : t.soft} label={`${dur(Math.ceil(w.left / MIN))} kaldı`} /></View>
      <View style={[styles.loom, { marginBottom: 12 }]}>
        <View style={styles.side}>
          <View style={{ paddingRight: 10 }}>
            <Serif size={19}>{!running ? 'Duraklatıldı' : focus && rounds > 1 ? `${round}/${rounds}. tur` : focus ? 'Tek tur' : `Sırada ${Math.min(round + 1, rounds)}. tur`}</Serif>
            {running && <T size="s" soft>{focus ? (last ? 'bitiş' : 'mola') : 'başlangıç'} {until}</T>}
            {rounds > 1 && <View style={rounds > 5 || short ? styles.eyes : styles.turns}>
              {Array.from({ length: rounds }, (_, i) => <View key={i} style={styles.turn}><KindEye size={20} kind={s.kind} line={i < round ? undefined : t.soft} ratio={i < round - 1 || (i === round - 1 && !focus) ? 1 : i === round - 1 ? Math.max(0.01, Math.min(0.99, w.into / w.seg.ms)) : 0} />{rounds <= 5 && !short && <T size="s" soft={i !== round - 1} w={i === round - 1 ? 's' : 'r'}>{i + 1}. tur</T>}</View>)}
            </View>}
          </View>
          <View style={{ alignItems: 'flex-start' }}>
            <Btn text={running ? 'Duraklat' : 'Devam et'} onPress={() => { buzz(); command(running ? 'pause' : 'resume'); }} style={{ marginBottom: 6 }} />
            {!last && <Btn quiet text={focus ? 'Molaya geç' : 'Molayı geç'} onPress={() => { buzz(); command('skip'); }} />}
            <Btn quiet text="+5 dk" onPress={() => { buzz(); command('extend'); }} />
            <Btn danger text="Bitir" onPress={() => { buzz('done'); command('stop'); }} />
          </View>
        </View>
        <View style={{ width: rug + TICK, alignSelf: 'stretch' }} onLayout={(e) => setH(Math.floor(e.nativeEvent.layout.height))}>{h > 0 && <Warp width={rug} height={h} span={spanOf(turn + pauseMin)} bands={bands} done={done} />}</View>
      </View>
    </View>
  );
}

function Summary({ e }: { e: Ended }) {
  const t = useTheme();
  const { logs, tasks, setEnded, toggleTask } = useStore();
  const { rug } = useSizes();
  const { rowH, onLayout } = useRows();
  const day = logDay(e.at);
  const task = tasks.find((x) => x.id === e.taskId);
  const open = !!task && !task.done.includes(day);
  const mine = logs.filter((l) => l.day === day);
  const sum = Math.round(mine.reduce((n, l) => n + l.ms, 0) / MIN);
  const min = Math.round(e.ms / MIN);
  // günün kumaşı: bugünkü her oturum kendi renginde bir kuşak
  const bands: Band[] = useMemo(() => {
    const all = mine.reduce((n, l) => n + l.ms, 0) || 1;
    const rows = Math.min(MAX_ROWS, Math.max(6, Math.round(all / MIN / ROW_MIN)));
    return mine.map((l) => ({ rows: Math.max(1, Math.round((l.ms / all) * rows)), dye: t.dyeOf[l.kind] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs, day, t]);
  return (
    <View style={{ flex: 1 }}>
      <Head title={e.full ? 'Oturum bitti' : 'Oturumu bitirdin'} />
      <View style={styles.body}>
        <Serif size={22}>{e.title === 'Odak' ? '' : `${e.title}: `}{dur(min)} odaklandın.</Serif>
        <T soft style={{ marginTop: 6 }}>{mine.length > 1 ? `Bugün ${mine.length} oturumda toplam ${dur(sum)}.` : 'Bugünün ilk kuşağı dokundu.'}</T>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'flex-end', marginVertical: 16 }} onLayout={onLayout}>{rowH > 0 && <Runner width={rug} rowH={rowH} bands={bands} done={99} />}</View>
        <View style={{ marginBottom: 14 }}>
          {open && <Btn text="İş bitti, işaretle" onPress={() => { buzz('done'); toggleTask(task.id, day); setEnded(null); router.navigate('/'); }} />}
          <Btn quiet={open} text={open ? 'İş daha sürüyor' : 'Tamam'} onPress={() => setEnded(null)} />
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: PAD },
  what: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, borderTopWidth: 1, borderBottomWidth: 1 },
  opt: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1 },
  set: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  loom: { flex: 1, flexDirection: 'row', marginTop: 10 },
  preset: { minHeight: 48, justifyContent: 'center' },
  side: { flex: 1, justifyContent: 'space-between' },
  turns: { gap: 14, marginTop: 20 },
  turn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14, maxWidth: 110 },
});
