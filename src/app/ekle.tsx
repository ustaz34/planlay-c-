import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { addDays, clock, dayName, dur, nowMin, today, type Day } from '../lib/dates';
import { parse } from '../lib/parse';
import { gaps, itemsOf, keyOf, round5 } from '../lib/plan';
import type { Repeat, Task } from '../lib/types';
import { useStore } from '../store';
import { FONT, KIND_NAME, REPEAT_NAME, useTheme } from '../theme';
import { Btn, buzz, Chip, KindPick, Step, T } from '../ui/kit';
import { DayPick, TimePick } from '../ui/pick';
import { close, Sheet } from '../ui/Sheet';

type Fields = Pick<Task, 'kind' | 'day' | 'start' | 'dur' | 'repeat' | 'goal' | 'remind'>;
type Panel = 'day' | 'start' | 'dur' | 'kind' | 'repeat' | 'goal' | null;
const DURS = [15, 25, 30, 45, 60, 90, 120];

export default function Edit() {
  const t = useTheme();
  const p = useLocalSearchParams<{ id?: string; day?: string; start?: string; goal?: string }>();
  const { tasks, goals, settings, addTask, editTask, removeTask } = useStore();
  // düzenlenen iş açılışta bir kez okunur; silinince pencere boşalmasın
  const [old] = useState(() => tasks.find((x) => x.id === p.id));
  const [text, setText] = useState(old?.title ?? '');
  const [own, setOwn] = useState<Partial<Fields>>({});
  const [panel, setPanel] = useState<Panel>(null);
  const [asking, setAsking] = useState(false);
  const d = useMemo(() => parse(text), [text]);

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
  const title = old ? text.trim() : d.title;
  const put = (x: Partial<Fields>) => setOwn({ ...own, ...x });
  const setStart = (start: number | null) => {
    if (start === null || f.day) return put({ start });
    put({ start, day: start > nowMin() ? today() : addDays(today(), 1) });
  };
  const toggle = (x: Panel) => setPanel(panel === x ? null : x);

  const others = useMemo(() => (f.day ? itemsOf(tasks, f.day).filter((i) => i.task.id !== old?.id) : []), [tasks, f.day, old]);
  const clash = f.start === null ? undefined : others.find((i) => i.start !== null && !i.done && i.start < f.start! + f.dur && i.end! > f.start!);
  const from = f.day === today() ? Math.max(nowMin(), settings.dayStart) : settings.dayStart;
  const hole = f.day ? gaps(others, round5(from), settings.dayEnd).find((g) => g.to - round5(g.from) >= f.dur) : undefined;
  const live = goals.filter((g) => g.key >= keyOf(g.scope, today()) || g.id === f.goal);

  const save = () => {
    if (!title) return;
    buzz('done');
    const next = { ...f, title, start: f.day ? f.start : null, repeat: f.day ? f.repeat : ('none' as Repeat) };
    if (old) {
      // günü değişen tek seferlik işin bitti kaydı yeni güne taşınır
      const done = old.repeat === 'none' && next.repeat === 'none' && old.done.length && next.day ? [next.day] : old.done;
      editTask(old.id, { ...next, done });
    } else addTask(next);
    close();
  };
  const remove = (day?: Day) => { if (old) removeTask(old.id, day); close(); };

  return (
    <Sheet title={old ? 'İşi düzenle' : 'Yeni iş'} footer={old ? <>
      <Btn danger text="Sil" onPress={() => (old.repeat !== 'none' && p.day ? setAsking(!asking) : remove())} style={{ flex: 1 }} />
      <Btn text="Kaydet" onPress={save} disabled={!title} style={{ flex: 2 }} />
    </> : <Btn text="Ekle" onPress={save} disabled={!title} style={{ flex: 1 }} />}>
      <TextInput autoFocus={!old} value={text} onChangeText={setText} onSubmitEditing={save} returnKeyType="done"
        placeholder={old ? 'İşin adı' : 'yarın 14:30 diş hekimi 45 dk'} placeholderTextColor={t.soft} accessibilityLabel={old ? 'İşin adı' : 'İşi yaz'}
        style={[styles.input, { color: t.ink, backgroundColor: t.panel }]} />
      {!old && <T size="s" soft style={styles.read} numberOfLines={2}>{title ? `Anladığım: ${title}` : 'Gün, saat ve süreyi cümlenin içine yazabilirsin.'}</T>}

      <View style={styles.chips}>
        <Chip icon="plan" text={f.day ? dayName(f.day) : 'Sepet'} on={panel === 'day'} onPress={() => toggle('day')} />
        <Chip icon="saat" text={f.start === null || !f.day ? 'Saat yok' : clock(f.start)} on={panel === 'start'} onPress={() => toggle('start')} />
        <Chip text={dur(f.dur)} on={panel === 'dur'} onPress={() => toggle('dur')} label={`Süre ${dur(f.dur)}`} />
        <Chip text={KIND_NAME[f.kind]} on color={t.kind[f.kind]} onColor={t.onKind[f.kind]} onPress={() => toggle('kind')} label={`Tür ${KIND_NAME[f.kind]}`} />
        <Chip icon="tekrar" text={REPEAT_NAME[f.repeat]} on={panel === 'repeat'} onPress={() => toggle('repeat')} />
        {f.start !== null && f.day && <Chip icon="zil" text={f.remind ? 'Hatırlat' : 'Sessiz'} on={false} onPress={() => put({ remind: !f.remind })} label={f.remind ? 'Hatırlatma açık' : 'Hatırlatma kapalı'} />}
        {live.length > 0 && <Chip icon="hedef" text={goals.find((g) => g.id === f.goal)?.title ?? 'Hedefe bağla'} on={panel === 'goal'} onPress={() => toggle('goal')} />}
      </View>
      {clash && <T size="s" color={t.danger} style={{ marginTop: 10 }}>{clock(clash.start!)} {clash.task.title} ile çakışıyor.</T>}

      {panel && <View style={styles.panel}>
        {panel === 'day' && <DayPick value={f.day} onPick={(day) => put(day ? { day } : { day, start: null, repeat: 'none' })} />}
        {panel === 'start' && <>
          <TimePick key={f.start === null ? 'yok' : 'var'} value={f.start} onPick={setStart} />
          <View style={styles.chips}>
            {hole && <Chip text={`İlk boşluk ${clock(round5(hole.from))}`} onPress={() => setStart(round5(hole.from))} />}
            {f.start !== null && <Step label="Saat" value={clock(f.start)} onMinus={() => setStart(Math.max(0, f.start! - 5))} onPlus={() => setStart(Math.min(1435, f.start! + 5))} />}
            {f.start !== null && <Chip text="Saatsiz" onPress={() => setStart(null)} />}
          </View>
        </>}
        {panel === 'dur' && <View style={styles.chips}>
          {DURS.map((m) => <Chip key={m} text={dur(m)} on={f.dur === m} onPress={() => put({ dur: m })} />)}
          <Step label="Süre" value={dur(f.dur)} onMinus={() => put({ dur: Math.max(5, f.dur - 5) })} onPlus={() => put({ dur: Math.min(720, f.dur + 5) })} />
        </View>}
        {panel === 'kind' && <KindPick value={f.kind} onPick={(kind) => { put({ kind }); setPanel(null); }} />}
        {panel === 'repeat' && <View style={styles.chips}>
          {(Object.keys(REPEAT_NAME) as Repeat[]).map((r) => <Chip key={r} text={REPEAT_NAME[r]} on={f.repeat === r} onPress={() => put({ repeat: r, day: f.day ?? today() })} />)}
        </View>}
        {panel === 'goal' && <View style={styles.chips}>
          <Chip text="Bağlama" on={!f.goal} onPress={() => put({ goal: null })} />
          {live.map((g) => <Chip key={g.id} text={g.title} on={f.goal === g.id} onPress={() => put({ goal: g.id })} />)}
        </View>}
      </View>}

      {asking && <View style={[styles.ask, { backgroundColor: t.panel }]}>
        <T size="s">Bu iş tekrarlıyor. Hangisi silinsin?</T>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn small quiet text={`Yalnız ${dayName(p.day!).toLocaleLowerCase('tr-TR')}`} onPress={() => remove(p.day)} />
          <Btn small danger text="Bütün tekrarlar" onPress={() => remove()} />
        </View>
      </View>}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  input: { minHeight: 56, borderRadius: 4, paddingHorizontal: 14, fontFamily: FONT.m, fontSize: 19 },
  read: { marginTop: 8, minHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, alignItems: 'center' },
  panel: { marginTop: 14 },
  ask: { marginTop: 16, padding: 14, borderRadius: 6, gap: 10 },
});
