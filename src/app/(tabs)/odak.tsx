import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { logDay } from '../../lib/assistant';
import { clock, dur, nowMin } from '../../lib/dates';
import { basket, itemsOf } from '../../lib/plan';
import { sessionFor, segsFor } from '../../lib/reminders';
import { MIN, plan, total, where, type Seg, type Session } from '../../lib/session';
import type { Kind } from '../../lib/types';
import { askNotifications, command, liveStatus, PAINT, start, useSession } from '../../live';
import { useStore, type Ended } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Shuttle } from '../../ui/focus/Shuttle';
import { Icon } from '../../ui/Icon';
import { Eye, Runner, RUNNER_EXTRA, type Band } from '../../ui/Kilim';
import { Btn, buzz, Head, IconBtn, KindPick, Serif, T } from '../../ui/kit';
import { Page, Scroll, useInner } from '../../ui/Page';
import { useNow } from '../../ui/useNow';

const ROW_MIN = 5;
const MAX_ROWS = 24;
const two = (n: number) => String(n).padStart(2, '0');
/** Mola kuşağı oturumun renginden ayrılsın */
const rest = (k: Kind): Kind => (k === 'ev' ? 'ogren' : 'ev');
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
/** İçerik eni ve ona göre saatin boyu; yolluk enin yarısından biraz fazlasını alır */
function useSizes() {
  const w = useInner() - PAD * 2;
  return { w, rug: Math.min(200, Math.round(w * 0.52)) };
}
/** Altta kalan boşluğu ölçüp yolluğun sıra boyunu verir */
function useRows() {
  const [h, setH] = useState(0);
  return { rowH: Math.max(0, h - RUNNER_EXTRA) / MAX_ROWS, onLayout: (e: { nativeEvent: { layout: { height: number } } }) => setH(Math.floor(e.nativeEvent.layout.height)) };
}

type Mode = 'user' | 'long' | 'short' | 'free' | 'task';
function Setup() {
  const t = useTheme();
  const p = useLocalSearchParams<{ task?: string }>();
  const set = useStore((s) => s.settings);
  const tasks = useStore((s) => s.tasks);
  const logs = useStore((s) => s.logs);
  const { day } = useNow();
  const [pick, setPick] = useState<{ from?: string; id: string | null; kind: Kind }>({ id: null, kind: 'is' });
  const [mode, setMode] = useState<Mode>('user');
  const [rows, setRows] = useState(5);
  const [choose, setChoose] = useState(false);
  // başka ekrandan bir işle gelindiyse o iş ve süresi seçilir
  if (p.task && pick.from !== p.task) {
    setPick({ from: p.task, id: p.task, kind: pick.kind });
    setMode('task');
  }
  const task = tasks.find((x) => x.id === pick.id) ?? null;
  const segs: Seg[] = mode === 'free' ? plan(rows * ROW_MIN, 0, 0, 1) : mode === 'long' ? plan(50, 10, 10, 2) : mode === 'short' ? plan(15, 0, 0, 1)
    : mode === 'task' && task ? segsFor(task.dur, set) : plan(set.focus, set.rest, set.longRest, set.rounds);
  const kind = task?.kind ?? pick.kind;
  const { w, rug } = useSizes();
  const { rowH, onLayout } = useRows();
  const all = total({ segs }) / MIN;
  const rounds = segs.filter((x) => x.k === 'f').length;
  const bands: Band[] = useMemo(() => {
    // uzun planlar ekrana sığsın diye sıra başına dakika büyür
    const per = Math.max(ROW_MIN, total({ segs }) / MIN / MAX_ROWS);
    return segs.map((x) => ({ rows: Math.max(1, Math.round(x.ms / MIN / per)), kind: x.k === 'f' ? kind : rest(kind) }));
    // segs her çizimde yeniden kurulur; içeriği bu değerler belirler
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, rows, set.focus, set.rest, set.longRest, set.rounds, task?.dur, kind]);
  const have = bands.reduce((n, b) => n + b.rows, 0);

  const base = useRef(5);
  const last = useRef(5);
  const change = (n: number) => {
    const k = Math.max(1, Math.min(MAX_ROWS, n));
    if (k === last.current && mode === 'free') return;
    last.current = k;
    buzz();
    setMode('free');
    setRows(k);
  };
  const now5 = Math.max(1, Math.min(MAX_ROWS, mode === 'free' ? rows : Math.round(segs[0].ms / MIN / ROW_MIN)));
  const pull = usePanGesture({
    runOnJS: true, activeOffsetY: [-6, 6], failOffsetX: [-24, 24],
    onActivate: () => { base.current = now5; last.current = now5; },
    onUpdate: (e) => change(base.current + Math.round(e.translationY / Math.max(8, rowH))),
  });

  const go = async () => {
    if (liveStatus() === 'blocked') await askNotifications();
    start(sessionFor(task ?? { id: '', title: 'Odak', kind }, segs, PAINT));
  };
  const today = logs.filter((l) => l.day === day).reduce((n, l) => n + l.ms, 0) / MIN;
  const options = [...itemsOf(tasks, day).filter((i) => !i.done).map((i) => i.task), ...basket(tasks)];
  const presets: [Mode, string, string][] = [
    ['user', `${set.focus}/${set.rest} ×${set.rounds}`, `${set.focus} dakika odak, ${set.rest} dakika mola, ${set.rounds} tur`],
    ['long', '50/10 ×2', '50 dakika odak, 10 dakika mola, 2 tur'], ['short', 'Tek 15', 'Tek 15 dakika'], ['free', 'Serbest', 'Serbest süre'],
  ];

  return (
    <View style={{ flex: 1 }}>
      <Head title="Odak">{today >= 1 && <T size="s" soft>Bugün {dur(Math.round(today))}</T>}</Head>
      <View style={styles.body}>
        <Pressable accessibilityRole="button" accessibilityHint="Odaklanılacak işi seç" onPress={() => setChoose(!choose)} style={[styles.what, { borderColor: t.line }]}>
          <Eye size={20} ratio={1} color={t.kind[kind]} />
          <T w="m" numberOfLines={1} style={{ flex: 1 }}>{task?.title ?? 'İş seçmeden odaklan'}</T>
          <T size="s" w="s" style={{ textDecorationLine: 'underline' }}>{choose ? 'Kapat' : 'Değiştir'}</T>
        </Pressable>
        {choose ? (
          <Scroll contentContainerStyle={{ paddingBottom: 30 }}>
            <Pressable accessibilityRole="button" style={[styles.opt, { borderColor: t.line }]} onPress={() => { setPick({ ...pick, id: null }); setMode('user'); setChoose(false); }}>
              <T w="m">İş seçmeden odaklan</T>
            </Pressable>
            {options.map((o) => (
              <Pressable key={o.id} accessibilityRole="button" style={[styles.opt, { borderColor: t.line }]} onPress={() => { setPick({ ...pick, id: o.id, kind: o.kind }); setMode('task'); setChoose(false); }}>
                <Eye size={18} ratio={0} color={t.kind[o.kind]} />
                <T w="m" style={{ flex: 1 }} numberOfLines={1}>{o.title}</T>
                <T size="s" soft>{dur(o.dur)}</T>
              </Pressable>
            ))}
            <T size="s" soft style={{ marginTop: 18, marginBottom: 8 }}>İş seçmezsen odak bu türe yazılır</T>
            <KindPick value={pick.kind} onPick={(k) => setPick({ ...pick, id: null, kind: k })} />
          </Scroll>
        ) : (
          <>
            <View style={styles.set}>
              <IconBtn name="eksi" size={20} color={t.soft} label="5 dakika azalt" onPress={() => change(now5 - 1)} style={{ marginLeft: -14 }} />
              <Clock text={mmss(segs[0].ms)} size={Math.min(80, (w - 74) / 2.6)} label={`Odak süresi ${dur(segs[0].ms / MIN)}`} />
              <IconBtn name="arti" size={20} color={t.soft} label="5 dakika artır" onPress={() => change(now5 + 1)} style={{ marginRight: -14 }} />
            </View>
            <View style={styles.loom}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Serif size={19}>{rounds > 1 ? `${rounds} tur, ${dur(all)}` : 'Tek tur'}</Serif>
                <T size="s" soft>bitiş {clock((nowMin() + all) % 1440)}</T>
                <View style={{ marginTop: 14 }} accessibilityRole="radiogroup">
                  {presets.map(([k, name, about]) => (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: mode === k }} accessibilityLabel={about} style={styles.preset}
                      onPress={() => { setMode(k); if (k === 'free') setRows(now5); }}>
                      <Eye size={14} ratio={mode === k ? 1 : 0} color={mode === k ? t.kind.beden : t.soft} />
                      <T w={mode === k ? 's' : 'r'} soft={mode !== k} numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T>
                    </Pressable>
                  ))}
                </View>
              </View>
              <GestureDetector gesture={pull}>
                <View style={{ width: rug, alignSelf: 'stretch' }} onLayout={(e) => onLayout({ nativeEvent: { layout: { height: e.nativeEvent.layout.height - 26 } } })}>
                  {rowH > 0 && <Runner width={rug} rowH={rowH} bands={bands} done={have} />}
                  <View style={styles.pull}>
                    <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="geri" size={13} color={t.soft} /></View>
                    <T size="xs" soft numberOfLines={1} style={{ flexShrink: 1 }}>Kumaşı çek, uzasın</T>
                  </View>
                </View>
              </GestureDetector>
            </View>
            <View style={{ marginVertical: 14 }}><Shuttle onStart={go} /></View>
          </>
        )}
      </View>
    </View>
  );
}

function Running({ s, now }: { s: Session; now: number }) {
  const t = useTheme();
  const w = where(s, now);
  const { w: wide, rug } = useSizes();
  const { rowH, onLayout } = useRows();
  const focus = w.seg.k === 'f';
  const rounds = s.segs.filter((g) => g.k === 'f').length;
  const round = s.segs.slice(0, w.i + 1).filter((g) => g.k === 'f').length;
  const last = w.i === s.segs.length - 1;
  const running = s.since > 0;
  const key = JSON.stringify(s.segs);
  const bands: Band[] = useMemo(() => {
    const all = total(s);
    return s.segs.map((g) => ({ rows: Math.max(1, Math.round((g.ms / all) * MAX_ROWS)), kind: g.k === 'f' ? s.kind : rest(s.kind) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, s.kind]);
  const done = bands.slice(0, w.i).reduce((n, b) => n + b.rows, 0) + (w.into / w.seg.ms) * bands[w.i].rows;
  const until = clock(nowMin(new Date(now + w.left)));
  return (
    <View style={[styles.body, { paddingTop: 18 }]}>
      <T w="m" soft numberOfLines={1} accessibilityRole="header">{focus ? s.title : 'Mola'}</T>
      <View style={{ marginLeft: -5 }}><Clock text={mmss(w.left)} size={Math.min(92, wide / 2.55)} color={running ? undefined : t.soft} label={`${dur(Math.ceil(w.left / MIN))} kaldı`} /></View>
      <View style={[styles.loom, { marginBottom: 12 }]}>
        <View style={styles.side}>
          <View style={{ paddingRight: 10 }}>
            <Serif size={19}>{!running ? 'Duraklatıldı' : focus && rounds > 1 ? `${round}/${rounds}. tur` : focus ? 'Tek tur' : `Sırada ${Math.min(round + 1, rounds)}. tur`}</Serif>
            {running && <T size="s" soft>{focus ? (last ? 'bitiş' : 'mola') : 'başlangıç'} {until}</T>}
            {rounds > 1 && <View style={rounds > 5 ? styles.eyes : styles.turns}>
              {Array.from({ length: rounds }, (_, i) => <View key={i} style={styles.turn}><Eye size={20} color={t.kind[s.kind]} line={i < round ? undefined : t.soft} ratio={i < round - 1 || (i === round - 1 && !focus) ? 1 : i === round - 1 ? Math.max(0.01, Math.min(0.99, w.into / w.seg.ms)) : 0} />{rounds <= 5 && <T size="s" soft={i !== round - 1} w={i === round - 1 ? 's' : 'r'}>{i + 1}. tur</T>}</View>)}
            </View>}
          </View>
          <View style={{ alignItems: 'flex-start' }}>
            <Btn text={running ? 'Duraklat' : 'Devam et'} onPress={() => { buzz(); command(running ? 'pause' : 'resume'); }} style={{ marginBottom: 6 }} />
            {!last && <Btn quiet text={focus ? 'Molaya geç' : 'Molayı geç'} onPress={() => { buzz(); command('skip'); }} />}
            <Btn quiet text="+5 dk" onPress={() => { buzz(); command('extend'); }} />
            <Btn danger text="Bitir" onPress={() => { buzz('done'); command('stop'); }} />
          </View>
        </View>
        <View style={{ width: rug, alignSelf: 'stretch' }} onLayout={onLayout}>{rowH > 0 && <Runner width={rug} rowH={rowH} bands={bands} done={done} />}</View>
      </View>
    </View>
  );
}

function Summary({ e }: { e: Ended }) {
  const { logs, tasks, setEnded, toggleTask } = useStore();
  const { rug } = useSizes();
  const { rowH, onLayout } = useRows();
  const day = logDay(e.at);
  const task = tasks.find((x) => x.id === e.taskId);
  const open = !!task && !task.done.includes(day);
  const same = logs.filter((l) => l.day === day);
  const sum = Math.round(same.reduce((n, l) => n + l.ms, 0) / MIN);
  const min = Math.round(e.ms / MIN);
  // günün kumaşı: bugünkü her oturum kendi renginde bir kuşak
  const bands: Band[] = useMemo(() => {
    const all = same.reduce((n, l) => n + l.ms, 0) || 1;
    const rows = Math.min(MAX_ROWS, Math.max(6, Math.round(all / MIN / ROW_MIN)));
    return same.map((l) => ({ rows: Math.max(1, Math.round((l.ms / all) * rows)), kind: l.kind }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs, day]);
  return (
    <View style={{ flex: 1 }}>
      <Head title={e.full ? 'Oturum bitti' : 'Oturumu bitirdin'} />
      <View style={styles.body}>
        <Serif size={22}>{e.title === 'Odak' ? '' : `${e.title}: `}{dur(min)} odaklandın.</Serif>
        <T soft style={{ marginTop: 6 }}>{same.length > 1 ? `Bugün ${same.length} oturumda toplam ${dur(sum)}.` : 'Bugünün ilk kuşağı dokundu.'}</T>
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
  preset: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pull: { flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', height: 26 },
  side: { flex: 1, justifyContent: 'space-between' },
  turns: { gap: 14, marginTop: 20 },
  turn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eyes: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 14, maxWidth: 110 },
});
