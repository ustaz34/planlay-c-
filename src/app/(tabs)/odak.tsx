import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { logDay } from '../../lib/assistant';
import { clock, dur, nowMin } from '../../lib/dates';
import { COLS } from '../../lib/kilim';
import { basket, itemsOf } from '../../lib/plan';
import { sessionFor, segsFor } from '../../lib/reminders';
import { MIN, plan, total, where, type Seg, type Session } from '../../lib/session';
import type { Kind } from '../../lib/types';
import { askNotifications, command, liveStatus, PAINT, start, useSession } from '../../live';
import { useStore, type Ended } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Shuttle } from '../../ui/focus/Shuttle';
import { Icon } from '../../ui/Icon';
import { Cloth, Digits, Eye, type Band } from '../../ui/Kilim';
import { Btn, buzz, Chip, Head, IconBtn, KindPick, Page, T } from '../../ui/kit';
import { useNow } from '../../ui/useNow';

const ROW_MIN = 5;
const MAX_ROWS = 24;
const two = (n: number) => String(n).padStart(2, '0');
const mmss = (ms: number) => { const s = Math.ceil(ms / 1000); return `${two(Math.floor(s / 60))}:${two(s % 60)}`; };

export default function Focus() {
  const { s, now } = useSession();
  const ended = useStore((x) => x.ended);
  return <Page>{s ? <Running s={s} now={now} /> : ended ? <Summary e={ended} /> : <Setup />}</Page>;
}

/** Dokumanın kapladığı alan: sıralar kare kalsın diye genişlik boya göre daralır */
function useCloth(reserve: number) {
  const { width, height } = useWindowDimensions();
  const cell = Math.max(7, Math.min((width - PAD * 2) / COLS, (height - reserve) / MAX_ROWS));
  return cell * COLS;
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
  const width = useCloth(500);
  const cell = width / COLS;
  const all = total({ segs }) / MIN;
  const rounds = segs.filter((x) => x.k === 'f').length;
  const bands: Band[] = useMemo(() => {
    // uzun planlar ekrana sığsın diye sıra başına dakika büyür
    const per = Math.max(ROW_MIN, total({ segs }) / MIN / MAX_ROWS);
    return segs.map((x) => ({ rows: Math.max(1, Math.round(x.ms / MIN / per)), color: x.k === 'f' ? t.kind[kind] : t.kind.ev }));
    // segs her çizimde yeniden kurulur; içeriği bu değerler belirler
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, rows, set.focus, set.rest, set.longRest, set.rounds, task?.dur, kind, t]);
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
    onUpdate: (e) => change(base.current + Math.round(e.translationY / cell)),
  });

  const go = async () => {
    if (liveStatus() === 'blocked') await askNotifications();
    start(sessionFor(task ?? { id: '', title: 'Odak', kind }, segs, PAINT));
  };
  const today = logs.filter((l) => l.day === day).reduce((n, l) => n + l.ms, 0) / MIN;
  const options = [...itemsOf(tasks, day).filter((i) => !i.done).map((i) => i.task), ...basket(tasks)];

  return (
    <View style={{ flex: 1 }}>
      <Head title="Odak">{today >= 1 && <T size="s" soft>Bugün {dur(Math.round(today))}</T>}</Head>
      <View style={styles.body}>
        <Pressable accessibilityRole="button" accessibilityHint="Odaklanılacak işi seç" onPress={() => setChoose(!choose)} style={[styles.what, { backgroundColor: t.panel }]}>
          <Eye size={20} ratio={1} color={t.kind[kind]} />
          <T w="m" numberOfLines={1} style={{ flex: 1 }}>{task?.title ?? 'İş seçmeden odaklan'}</T>
          <T size="s" soft>{choose ? 'Kapat' : 'Değiştir'}</T>
        </Pressable>
        {choose ? (
          <ScrollView style={{ alignSelf: 'stretch' }} contentContainerStyle={{ paddingBottom: 30 }}>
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
          </ScrollView>
        ) : (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
              <IconBtn name="eksi" size={20} color={t.soft} label="5 dakika azalt" onPress={() => change(now5 - 1)} />
              <Digits text={mmss(segs[0].ms)} cell={8} color={t.ink} label={`Odak süresi ${dur(segs[0].ms / MIN)}`} />
              <IconBtn name="arti" size={20} color={t.soft} label="5 dakika artır" onPress={() => change(now5 + 1)} />
            </View>
            <T size="s" soft style={{ marginTop: 8 }}>{rounds > 1 ? `${rounds} tur, molalarla ${dur(all)}` : 'Tek tur'}, bitiş {clock((nowMin() + all) % 1440)}</T>
            <GestureDetector gesture={pull}>
              <View style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', marginTop: 14 }}>
                <View style={{ width, height: 5, backgroundColor: t.ink, borderRadius: 1 }} />
                <Cloth width={width} bands={bands} done={have} />
                <View style={styles.pull}>
                  <View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="geri" size={14} color={t.soft} /></View>
                  <T size="xs" soft>Kumaşı çek, süre uzasın</T>
                </View>
              </View>
            </GestureDetector>
            <View style={styles.presets}>
              <Chip text={`${set.focus}/${set.rest} ×${set.rounds}`} on={mode === 'user'} onPress={() => setMode('user')} label={`${set.focus} dakika odak, ${set.rest} dakika mola, ${set.rounds} tur`} />
              <Chip text="50/10 ×2" on={mode === 'long'} onPress={() => setMode('long')} />
              <Chip text="Tek 15" on={mode === 'short'} onPress={() => setMode('short')} />
              <Chip text="Serbest" on={mode === 'free'} onPress={() => { setMode('free'); setRows(now5); }} />
            </View>
            <View style={{ alignSelf: 'stretch', marginBottom: 14 }}><Shuttle onStart={go} /></View>
          </>
        )}
      </View>
    </View>
  );
}

function Running({ s, now }: { s: Session; now: number }) {
  const t = useTheme();
  const w = where(s, now);
  const width = useCloth(440);
  const focus = w.seg.k === 'f';
  const rounds = s.segs.filter((g) => g.k === 'f').length;
  const round = s.segs.slice(0, w.i + 1).filter((g) => g.k === 'f').length;
  const last = w.i === s.segs.length - 1;
  const running = s.since > 0;
  const key = JSON.stringify(s.segs);
  const bands: Band[] = useMemo(() => {
    const all = total(s);
    return s.segs.map((g) => ({ rows: Math.max(1, Math.round((g.ms / all) * MAX_ROWS)), color: g.k === 'f' ? t.kind[s.kind] : t.kind.ev }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, s.kind, t]);
  const done = bands.slice(0, w.i).reduce((n, b) => n + b.rows, 0) + (w.into / w.seg.ms) * bands[w.i].rows;
  const until = clock(nowMin(new Date(now + w.left)));
  return (
    <View style={{ flex: 1 }}>
      <Head title={focus ? s.title : 'Mola'} />
      <View style={styles.body}>
        <Digits text={mmss(w.left)} cell={11} color={running ? t.ink : t.soft} label={`${dur(Math.ceil(w.left / MIN))} kaldı`} />
        <T soft style={{ marginTop: 10 }}>{!running ? 'Duraklatıldı' : focus ? `${rounds > 1 ? `${round}/${rounds}. tur, ` : ''}${last ? 'bitiş' : 'mola'} ${until}` : `${Math.min(round + 1, rounds)}. tur ${until}`}</T>
        <View style={{ flex: 1, justifyContent: 'center' }}><Cloth width={width} bands={bands} done={done} /></View>
        <View style={styles.controls}>
          <Btn icon={running ? 'dur' : 'oynat'} text={running ? 'Duraklat' : 'Devam et'} onPress={() => { buzz(); command(running ? 'pause' : 'resume'); }} style={{ flex: 1 }} />
          <Btn quiet text="+5 dk" onPress={() => { buzz(); command('extend'); }} />
        </View>
        <View style={[styles.controls, { marginBottom: 14 }]}>
          {!last && <Btn quiet text={focus ? 'Molaya geç' : 'Molayı geç'} onPress={() => { buzz(); command('skip'); }} style={{ flex: 1 }} />}
          <Btn danger text="Bitir" onPress={() => { buzz('done'); command('stop'); }} style={{ flex: 1 }} />
        </View>
      </View>
    </View>
  );
}

function Summary({ e }: { e: Ended }) {
  const t = useTheme();
  const { logs, tasks, setEnded, toggleTask } = useStore();
  const width = useCloth(500);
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
    return same.map((l) => ({ rows: Math.max(1, Math.round((l.ms / all) * rows)), color: t.kind[l.kind] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logs, day, t]);
  return (
    <View style={{ flex: 1 }}>
      <Head title={e.full ? 'Oturum bitti' : 'Oturumu bitirdin'} />
      <View style={[styles.body, { alignItems: 'stretch' }]}>
        <T size="l">{e.title === 'Odak' ? '' : `${e.title}: `}<T size="l" w="b">{dur(min)}</T> odaklandın.</T>
        <T soft style={{ marginTop: 4 }}>{same.length > 1 ? `Bugün ${same.length} oturumda toplam ${dur(sum)}.` : 'Bugünün ilk kuşağı dokundu.'}</T>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><Cloth width={width} bands={bands} done={99} /></View>
        <View style={{ gap: 10, marginBottom: 14 }}>
          {open && <Btn icon="tamam" text="İş bitti, işaretle" onPress={() => { buzz('done'); toggleTask(task.id, day); setEnded(null); router.navigate('/'); }} />}
          <Btn quiet={open} text={open ? 'İş daha sürüyor' : 'Tamam'} onPress={() => setEnded(null)} />
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  body: { flex: 1, paddingHorizontal: PAD, alignItems: 'center' },
  what: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 14, borderRadius: 6 },
  opt: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  pull: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingTop: 8 },
  presets: { flexDirection: 'row', gap: 8, marginBottom: 14, flexWrap: 'wrap', justifyContent: 'center' },
  controls: { flexDirection: 'row', alignSelf: 'stretch', gap: 10, marginTop: 10 },
});
