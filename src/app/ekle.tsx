import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { addDays, clock, dayName, dur, len, nowMin, today, type Day } from '../lib/dates';
import { parse } from '../lib/parse';
import { clashes, gaps, itemsOf, keyOf, round5 } from '../lib/plan';
import { anchor, describe } from '../lib/repeat';
import type { Task } from '../lib/types';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Btn, buzz, Chip, Field, KindPick, Step, T } from '../ui/kit';
import { DayPick, TimePick } from '../ui/pick';
import { RepeatPick } from '../ui/RepeatPick';
import { close, Sheet } from '../ui/Sheet';

type Fields = Pick<Task, 'kind' | 'day' | 'start' | 'dur' | 'repeat' | 'goal' | 'remind'>;
type Panel = 'day' | 'start' | 'dur' | 'kind' | 'repeat' | 'goal' | null;
const DURS = [15, 25, 30, 45, 60, 90, 120];

export default function Edit() {
  const t = useTheme();
  const p = useLocalSearchParams<{ id?: string; day?: string; start?: string; goal?: string }>();
  const { kinds, tasks, goals, settings, addTask, editTask, removeTask } = useStore();
  // düzenlenen iş açılışta bir kez okunur; silinince pencere boşalmasın
  const [old] = useState(() => tasks.find((x) => x.id === p.id));
  const [text, setText] = useState(old?.title ?? '');
  const [own, setOwn] = useState<Partial<Fields>>({});
  const [panel, setPanel] = useState<Panel>(null);
  const [asking, setAsking] = useState(false);
  const d = useMemo(() => parse(text, undefined, kinds), [text, kinds]);

  const goal0 = goals.find((g) => g.id === p.goal);
  const start0 = p.start ? Number(p.start) : null;
  const read: Fields = old ?? {
    kind: goal0 && d.kind === 'is' ? goal0.kind : d.kind,
    // gün söylenmediyse pencerenin açıldığı gün geçerlidir
    day: d.saidDay || !p.day ? d.day : p.day,
    start: d.start ?? (d.saidDay ? null : start0),
    dur: d.dur, repeat: d.repeat, goal: goal0?.id ?? null, remind: true,
  };
  const f: Fields = { ...read, ...own };
  // tekrarlı iş, kurala uyan ilk günden başlar
  if (f.repeat && f.day) f.day = anchor(f.repeat, f.day);
  const kind = kinds.find((k) => k.id === f.kind)?.name ?? '';
  const title = old ? text.trim() : d.title;
  const put = (x: Partial<Fields>) => setOwn({ ...own, ...x });
  /** Yeni gün seçilince tek günlü tekrar o güne kayar */
  const setDay = (day: Day | null) => {
    if (!day) return put({ day, start: null, repeat: null });
    const r = f.repeat;
    const loose = r && (r.unit === 'week' ? (r.days?.length ?? 0) < 2 : r.unit === 'month' && !r.nth);
    put(loose ? { day, repeat: { ...r, days: undefined, date: undefined } } : { day });
  };
  const setStart = (start: number | null) => {
    if (start === null || f.day) return put({ start });
    put({ start, day: start > nowMin() ? today() : addDays(today(), 1) });
  };
  const toggle = (x: Panel) => setPanel(panel === x ? null : x);

  const others = useMemo(() => (f.day ? itemsOf(tasks, f.day).filter((i) => i.task.id !== old?.id) : []), [tasks, f.day, old]);
  const clash = f.start === null ? undefined : others.find((i) => clashes(f.start!, f.dur, i));
  const from = f.day === today() ? Math.max(nowMin(), settings.dayStart) : settings.dayStart;
  const hole = f.day ? gaps(others, round5(from), settings.dayEnd).find((g) => g.to - round5(g.from) >= f.dur) : undefined;
  const live = goals.filter((g) => g.key >= keyOf(g.scope, today()) || g.id === f.goal);

  const save = () => {
    if (!title) return;
    buzz('done');
    const next = { ...f, title, start: f.day ? f.start : null, repeat: f.day ? f.repeat : null };
    if (old) {
      // günü değişen tek seferlik işin bitti kaydı yeni güne taşınır
      const done = !old.repeat && !next.repeat && old.done.length && next.day ? [next.day] : old.done;
      editTask(old.id, { ...next, done });
    } else addTask(next);
    close();
  };
  const focus = () => { if (old) router.dismissTo({ pathname: '/odak', params: { task: old.id } }); };
  const remove = (day?: Day) => { if (old) removeTask(old.id, day); close(); };

  return (
    <Sheet title={old ? 'İşi düzenle' : 'Yeni iş'} right={old && <Btn small quiet text="Odağı aç" onPress={focus} />} footer={old ? <>
      <Btn danger text="Sil" onPress={() => (old.repeat && p.day ? setAsking(!asking) : remove())} wide />
      <Btn text="Kaydet" onPress={save} disabled={!title} style={{ flex: 2 }} />
    </> : <Btn text="Ekle" onPress={save} disabled={!title} style={{ flex: 1 }} />}>
      <Field autoFocus={!old} value={text} onChangeText={setText} onSubmitEditing={save} returnKeyType="done"
        placeholder={old ? 'İşin adı' : 'yarın 14:30 diş hekimi 45 dk'} accessibilityLabel={old ? 'İşin adı' : 'İşi yaz'} />
      {!old && <T size="s" soft style={styles.read} numberOfLines={2}>{title ? `Anladığım: ${title}` : 'Gün, saat ve süreyi cümlenin içine yazabilirsin.'}</T>}

      <View style={styles.chips}>
        <Chip icon="plan" text={f.day ? dayName(f.day) : 'Sepet'} on={panel === 'day'} onPress={() => toggle('day')} />
        <Chip icon="saat" text={f.start === null || !f.day ? 'Saat yok' : clock(f.start)} on={panel === 'start'} onPress={() => toggle('start')} />
        <Chip text={len(f.dur)} on={panel === 'dur'} onPress={() => toggle('dur')} label={f.dur ? `Süre ${dur(f.dur)}` : 'Süresiz'} />
        <Chip text={kind} on color={t.kind[f.kind]} onColor={t.onKind[f.kind]} onPress={() => toggle('kind')} label={`Tür ${kind}`} />
        <Chip icon="tekrar" text={describe(f.repeat, f.day ?? today())} on={panel === 'repeat'} onPress={() => toggle('repeat')} />
        {f.start !== null && f.day && <Chip icon="zil" text={f.remind ? 'Hatırlat' : 'Sessiz'} on={false} onPress={() => put({ remind: !f.remind })} label={f.remind ? 'Hatırlatma açık' : 'Hatırlatma kapalı'} />}
        {live.length > 0 && <Chip icon="hedef" text={goals.find((g) => g.id === f.goal)?.title ?? 'Hedefe bağla'} on={panel === 'goal'} onPress={() => toggle('goal')} />}
      </View>
      {clash && <T size="s" color={t.danger} style={{ marginTop: 10 }}>{clock(clash.start!)} {clash.task.title} ile çakışıyor.</T>}

      {panel && <View style={styles.panel}>
        {panel === 'day' && <DayPick value={f.day} onPick={setDay} />}
        {panel === 'start' && <>
          <TimePick key={f.start === null ? 'yok' : 'var'} value={f.start} onPick={setStart} />
          <View style={styles.chips}>
            {hole && <Chip text={`İlk boşluk ${clock(round5(hole.from))}`} onPress={() => setStart(round5(hole.from))} />}
            {f.start !== null && <Step label="Saat" value={clock(f.start)} onMinus={() => setStart(Math.max(0, f.start! - 5))} onPlus={() => setStart(Math.min(1435, f.start! + 5))} />}
            {f.start !== null && <Chip text="Saatsiz" onPress={() => setStart(null)} />}
          </View>
        </>}
        {panel === 'dur' && <View style={styles.chips}>
          <Chip text="Süresiz" on={!f.dur} onPress={() => put({ dur: 0 })} />
          {DURS.map((m) => <Chip key={m} text={dur(m)} on={f.dur === m} onPress={() => put({ dur: m })} />)}
          {f.dur > 0 && <Step label="Süre" value={dur(f.dur)} onMinus={() => put({ dur: Math.max(5, f.dur - 5) })} onPlus={() => put({ dur: Math.min(720, f.dur + 5) })} />}
        </View>}
        {panel === 'dur' && !f.dur && <T size="s" soft style={{ marginTop: 10 }}>Ne kadar süreceği belli olmayan iş. Gününde ve saatinde görünür, zamanını doldurmaz, başka işle çakışmaz.</T>}
        {panel === 'kind' && <KindPick value={f.kind} onPick={(kind) => { put({ kind }); setPanel(null); }} />}
        {panel === 'repeat' && <RepeatPick value={f.repeat} day={f.day ?? today()} onPick={(repeat) => put({ repeat, day: f.day ?? today() })} onDay={() => setPanel('day')} />}
        {panel === 'goal' && <View style={styles.chips}>
          <Chip text="Bağlama" on={!f.goal} onPress={() => put({ goal: null })} />
          {live.map((g) => <Chip key={g.id} text={g.title} on={f.goal === g.id} onPress={() => put({ goal: g.id })} />)}
        </View>}
      </View>}

      {asking && <View style={[styles.ask, { borderColor: t.danger }]}>
        <T size="s">Bu iş tekrarlıyor. Hangisi silinsin?</T>
        <View style={{ flexDirection: 'row', columnGap: 22, flexWrap: 'wrap' }}>
          <Btn small quiet text={`Yalnız ${dayName(p.day!).toLocaleLowerCase('tr-TR')}`} onPress={() => remove(p.day)} />
          <Btn small danger text="Bütün tekrarlar" onPress={() => remove()} />
        </View>
      </View>}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  read: { marginTop: 10, minHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' },
  panel: { marginTop: 14 },
  ask: { marginTop: 18, paddingTop: 14, borderTopWidth: 3, gap: 4 },
});
