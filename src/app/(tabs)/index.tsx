import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View, Pressable } from 'react-native';
import { hello, sentence, tips, current, type Tip } from '../../lib/assistant';
import { clock, DAYS, dur, fromDay, MONTHS, weekday } from '../../lib/dates';
import { basket, itemsOf } from '../../lib/plan';
import { useSession } from '../../live';
import { where } from '../../lib/session';
import { tomorrow, useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Icon } from '../../ui/Icon';
import { Eye, Teeth } from '../../ui/Kilim';
import { Btn, buzz, Head, IconBtn, Page, Section, T } from '../../ui/kit';
import { TaskRow } from '../../ui/TaskRow';
import { TrackRow } from '../../ui/TrackRow';
import { useNow } from '../../ui/useNow';

export default function Today() {
  const t = useTheme();
  const { day, min } = useNow();
  const { tasks, goals, logs, lists, settings, hidden, carry, place, hide } = useStore();
  const { s: session, now } = useSession();
  const state = useMemo(() => ({ tasks, goals, logs, lists, settings }), [tasks, goals, logs, lists, settings]);
  const items = useMemo(() => itemsOf(tasks, day), [tasks, day]);
  const shown = useMemo(() => tips(state, day, min).filter((x) => !hidden.includes(x.id)).slice(0, 3), [state, day, min, hidden]);
  const cur = current(items, min).now;
  const open = items.filter((i) => !i.done && i !== cur);
  const done = items.filter((i) => i.done);
  const free = basket(tasks);
  const track = lists.filter((l) => l.style === 'track').flatMap((l) => l.items.map((i) => ({ list: l, item: i })));

  const run = (tip: Tip) => {
    buzz('done');
    if (tip.type === 'carry') carry(tip.ids, day, tip.ids.length === 1 ? 'İş bugüne alındı' : `${tip.ids.length} iş bugüne alındı`);
    if (tip.type === 'overload') carry(tip.ids, tomorrow(day), tip.ids.length === 1 ? 'İş yarına kaydı' : `${tip.ids.length} iş yarına kaydı`);
    if (tip.type === 'gap') place([{ id: tip.taskId, title: tasks.find((x) => x.id === tip.taskId)!.title, kind: 'is', start: tip.start, dur: tip.dur }], day);
    if (tip.type === 'plan') router.push({ pathname: '/oneri', params: { day } });
    if (tip.type === 'goal') router.push({ pathname: '/ekle', params: { goal: tip.goalId, day } });
  };
  const d = fromDay(day);

  return (
    <Page>
      <Head title={`${d.getDate()} ${MONTHS[d.getMonth()]}, ${DAYS[weekday(day)]}`}>
        <IconBtn name="ayar" label="Ayarlar" onPress={() => router.push('/ayarlar')} style={{ marginRight: -10 }} />
      </Head>
      <ScrollView contentContainerStyle={styles.page}>
        <T size="l" soft style={styles.say}>
          <T size="l" w="s">{hello(min)}{settings.name ? ` ${settings.name}` : ''}. </T>{sentence(state, day, min)}
        </T>

        {session ? (
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/odak')} style={[styles.now, { backgroundColor: t.kind[session.kind] }]}>
            <Icon name="odak" size={28} color={t.onKind[session.kind]} />
            <View style={{ flex: 1 }}>
              <T w="s" color={t.onKind[session.kind]} numberOfLines={1}>{where(session, now).seg.k === 'f' ? session.title : 'Mola'}</T>
              <T size="s" color={t.onKind[session.kind]}>{session.since > 0 ? `${dur(Math.ceil(where(session, now).left / 60000))} kaldı` : 'Duraklatıldı'}</T>
            </View>
            <Icon name="ileri" size={20} color={t.onKind[session.kind]} />
          </Pressable>
        ) : cur && (
          <View style={[styles.cur, { backgroundColor: t.panel }]}>
            <Teeth color={t.kind[cur.task.kind]} height={5} />
            <View style={{ padding: 16, gap: 4 }}>
              <T size="s" soft>{clock(cur.start!)} ile {clock(cur.end!)} arası, {dur(cur.end! - min)} kaldı</T>
              <T size="l" w="s">{cur.task.title}</T>
              <View style={styles.acts}>
                <Btn small icon="oynat" text="Odağı aç" onPress={() => router.navigate({ pathname: '/odak', params: { task: cur.task.id } })} />
                <Btn small quiet text="Bitti" onPress={() => { buzz('done'); useStore.getState().toggleTask(cur.task.id, day); }} />
              </View>
            </View>
          </View>
        )}

        {shown.length > 0 && (
          <View style={{ marginTop: 18, gap: 8 }}>
            {shown.map((tip) => (
              <View key={tip.id} style={[styles.tip, { backgroundColor: t.panel }]}>
                <T size="s" style={{ flex: 1, paddingVertical: 12 }}>{tip.text}</T>
                {tip.type !== 'insight' && <Btn small quiet text={tip.action} onPress={() => run(tip)} />}
                <IconBtn name="kapat" size={14} color={t.soft} label="Öneriyi gizle" onPress={() => hide(tip.id)} style={{ width: 36 }} />
              </View>
            ))}
          </View>
        )}

        {open.length > 0 && <Section title={cur || session ? 'Günün kalanı' : 'Bugün'} />}
        {open.map((i) => <TaskRow key={i.task.id} task={i.task} day={day} done={false} late={i.end !== null && i.end <= min} />)}

        {!items.length && !free.length && (
          <View style={styles.empty}>
            <Eye size={92} ratio={0} color={t.line} />
            <T soft style={{ textAlign: 'center' }}>“yarın 14:30 diş hekimi 45 dk” gibi yaz, gününe yerleşsin.</T>
            <Btn text="İlk işi yaz" icon="arti" onPress={() => router.push('/ekle')} />
          </View>
        )}

        {track.length > 0 && <Section title="Takip" />}
        {track.map(({ list, item }) => <TrackRow key={item.id} list={list} item={item} day={day} />)}

        {free.length > 0 && <Section title="Sepet" right={<T size="s" soft>Günü belli olmayanlar</T>} />}
        {free.map((x) => <TaskRow key={x.id} task={x} day={day} done={false} />)}

        {done.length > 0 && <Section title="Bitenler" />}
        {done.map((i) => <TaskRow key={i.task.id} task={i.task} day={day} done />)}
      </ScrollView>
    </Page>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: PAD, paddingBottom: 90 },
  say: { marginTop: 2 },
  now: { marginTop: 18, borderRadius: 6, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  cur: { marginTop: 18, borderRadius: 6, overflow: 'hidden' },
  acts: { flexDirection: 'row', gap: 8, marginTop: 10 },
  tip: { flexDirection: 'row', alignItems: 'center', borderRadius: 6, paddingLeft: 14, gap: 4, minHeight: 56 },
  empty: { alignItems: 'center', gap: 18, paddingTop: 56, paddingHorizontal: 16 },
});
