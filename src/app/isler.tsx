import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { entries, pick, STATUS, type Entry, type Status } from '../lib/all';
import { clock, dayName, len, type Day } from '../lib/dates';
import { capital } from '../lib/lists';
import { describe } from '../lib/repeat';
import type { Kind } from '../lib/types';
import { useStore } from '../store';
import { PAD, useTheme } from '../theme';
import { Icon } from '../ui/Icon';
import { KindEye, Loom } from '../ui/Kilim';
import { Btn, buzz, Chip, Field, Head, IconBtn, Section, T } from '../ui/kit';
import { Page } from '../ui/Page';
import { close } from '../ui/Sheet';
import { Toast } from '../ui/Toast';
import { useNow } from '../ui/useNow';

type Line = { key: string; head: string; n: number } | { key: string; e: Entry };

/** Eklenmiş bütün işler, tek listede */
export default function AllTasks() {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { day } = useNow();
  const tasks = useStore((s) => s.tasks);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status | null>(null);
  const [kinds, setKinds] = useState<Kind[]>([]);
  const all = useMemo(() => entries(tasks, day), [tasks, day]);
  const found = useMemo(() => pick(all, { text, status: null, kinds }), [all, text, kinds]);
  const lines = useMemo(() => STATUS.filter(([k]) => !status || k === status).flatMap(([k, name]): Line[] => {
    const mine = found.filter((e) => e.status === k);
    return mine.length ? [{ key: k, head: name, n: mine.length }, ...mine.map((e) => ({ key: e.task.id, e }))] : [];
  }), [found, status]);
  // yalnız kullanılan türler süzgece girer
  const used = t.kinds.filter((k) => tasks.some((x) => x.kind === k.id));
  const count = (k: Status) => found.filter((e) => e.status === k).length;
  const narrowed = !!text.trim() || !!status || kinds.length > 0;

  return (
    <Page>
      <Head title="Bütün işler" back={close}><IconBtn name="arti" label="Yeni iş" onPress={() => router.push('/ekle')} style={{ marginRight: -14 }} /></Head>
      {tasks.length > 0 && (
        <View>
          <View style={[styles.find, { borderColor: t.line }]}>
            <Icon name="ara" size={20} color={t.soft} weight={1.6} />
            <Field value={text} onChangeText={setText} placeholder="İş ara" accessibilityLabel="İşlerde ara" returnKeyType="search" style={styles.input} />
            {!!text && <IconBtn name="kapat" size={14} color={t.soft} label="Aramayı temizle" onPress={() => setText('')} style={{ marginRight: -14 }} />}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
            <Chip text="Hepsi" on={!status} onPress={() => setStatus(null)} />
            {STATUS.map(([k, name]) => <Chip key={k} text={`${name} ${count(k)}`} on={status === k} color={k === 'geciken' ? t.danger : undefined} onColor={k === 'geciken' ? t.bg : undefined} onPress={() => setStatus(status === k ? null : k)} />)}
          </ScrollView>
          {used.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.chips}>
            {used.map((k) => {
              const on = kinds.includes(k.id);
              return <Chip key={k.id} text={k.name} label={`Tür ${k.name}`} on={on} color={t.kind[k.id]} onColor={t.onKind[k.id]} onPress={() => setKinds(on ? kinds.filter((x) => x !== k.id) : [...kinds, k.id])} />;
            })}
          </ScrollView>}
        </View>
      )}
      <FlatList data={lines} keyExtractor={(x) => x.key} keyboardShouldPersistTaps="handled" initialNumToRender={14} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 + bottom }}
        renderItem={({ item }) => ('e' in item ? <Row e={item.e} now={day} /> : <Section title={item.head} right={<T size="s" soft>{item.n}</T>} />)}
        ListEmptyComponent={tasks.length ? (
          <View style={styles.none}>
            <T soft>{narrowed ? 'Buna uyan iş yok.' : 'Henüz iş yok.'}</T>
            <Btn small quiet text="Süzgeçleri kaldır" onPress={() => { setText(''); setStatus(null); setKinds([]); }} />
          </View>
        ) : (
          <View style={styles.none}><Loom /><T soft>Eklediğin her iş burada durur: yaklaşan, geciken, tarihsiz, tekrarlayan ve biten.</T><Btn text="İlk işi yaz" onPress={() => router.push('/ekle')} /></View>
        )} />
      <View style={{ height: 0, marginBottom: bottom }}><Toast /></View>
    </Page>
  );
}

const Row = memo(function Row({ e: { task, status, day }, now }: { e: Entry; now: Day }) {
  const t = useTheme();
  const toggle = useStore((s) => s.toggleTask);
  const done = status === 'biten';
  const late = status === 'geciken';
  // tekrarlayan iş sıradaki günü için işaretlenir; o gün gelmediyse kutusu kapalıdır
  const can = !task.repeat || day === now;
  const when = [
    day && (done ? `${dayName(day, now)} bitti` : dayName(day, now)), task.start !== null && !done && clock(task.start), !done && len(task.dur).toLocaleLowerCase('tr-TR'),
  ].filter(Boolean).join(', ');
  return (
    <View style={[styles.row, { borderColor: t.line }]}>
      <Pressable accessibilityRole="button" accessibilityHint="Düzenlemek için dokun" style={styles.body}
        onPress={() => router.push({ pathname: '/ekle', params: day ? { id: task.id, day } : { id: task.id } })}>
        <T w="m" soft={done} numberOfLines={2} style={done && { textDecorationLine: 'line-through' }}>{task.title}</T>
        <T size="xs" soft color={late ? t.danger : undefined} numberOfLines={2}>{capital(when)}</T>
        {task.repeat && <View style={styles.meta}><Icon name="tekrar" size={13} color={t.soft} /><T size="xs" soft numberOfLines={1} style={{ flex: 1 }}>{describe(task.repeat, task.day ?? now)}</T></View>}
      </Pressable>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done, disabled: !can }} disabled={!can || (done && !!task.repeat)} accessibilityLabel={task.title} style={styles.check}
        onPress={() => { if (!done) buzz('done'); toggle(task.id, done ? task.done[0] : task.repeat ? day! : now); }}>
        <KindEye size={25} ratio={done ? 1 : 0} kind={task.kind} />
      </Pressable>
    </View>
  );
});
const styles = StyleSheet.create({
  find: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: PAD, borderBottomWidth: 1 },
  input: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 19, borderBottomWidth: 0 },
  chips: { gap: 8, paddingHorizontal: PAD, paddingTop: 12 },
  none: { alignItems: 'flex-start', gap: 20, paddingTop: 28 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, borderBottomWidth: 1 },
  body: { flex: 1, minHeight: 63, justifyContent: 'center', paddingVertical: 10 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  check: { width: 52, height: 60, alignItems: 'flex-end', justifyContent: 'center' },
});
