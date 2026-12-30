import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { hello, sentence, tips, current, type Tip } from '../../lib/assistant';
import { clock, DAYS, dur, fromDay, MONTHS, weekday } from '../../lib/dates';
import { basket, isLate, itemsOf, tracksOf } from '../../lib/plan';
import { useSession } from '../../live';
import { where } from '../../lib/session';
import { tomorrow, useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Icon } from '../../ui/Icon';
import { Loom } from '../../ui/Kilim';
import { Btn, buzz, IconBtn, Section, Serif, T } from '../../ui/kit';
import { Page, Scroll } from '../../ui/Page';
import { TaskRow } from '../../ui/TaskRow';
import { TrackToday } from '../../ui/TrackToday';
import { useNow } from '../../ui/useNow';

export default function Today() {
  const t = useTheme();
  const { day, min } = useNow();
  const { tasks, goals, logs, lists, settings, hidden, carry, place, hide } = useStore();
  const { s: session, now } = useSession();
  const [more, setMore] = useState(false);
  const state = useMemo(() => ({ tasks, goals, logs, lists, settings }), [tasks, goals, logs, lists, settings]);
  const items = useMemo(() => itemsOf(tasks, day), [tasks, day]);
  const shown = useMemo(() => tips(state, day, min).filter((x) => !hidden.includes(x.id)).slice(0, 3), [state, day, min, hidden]);
  const cur = current(items, min).now;
  const nudge = more ? shown : shown.slice(0, 1);
  const open = items.filter((i) => !i.done && i !== cur);
  const done = items.filter((i) => i.done);
  const free = basket(tasks);
  // takip kayıtları işlerle aynı bölümde durur; ayardan kapatılabilir
  const track = settings.trackToday ? tracksOf(lists) : [];
  const due = track.filter((x) => !x.item.days.includes(day)), kept = track.filter((x) => x.item.days.includes(day));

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
      <Scroll contentContainerStyle={styles.page}>
        <View style={styles.top}>
          <T size="s" w="m" soft style={{ flex: 1 }}>{d.getDate()} {MONTHS[d.getMonth()]}, {DAYS[weekday(day)]}</T>
          <IconBtn name="isler" size={20} color={t.soft} label="Bütün işler" onPress={() => router.push('/isler')} />
          <IconBtn name="ayar" size={20} color={t.soft} label="Ayarlar" onPress={() => router.push('/ayarlar')} style={{ marginRight: -14 }} />
        </View>
        <Serif size={32} accessibilityRole="header" style={{ marginTop: 8 }}>{hello(min)}{settings.name ? ` ${settings.name}` : ''}. {sentence(state, day, min)}</Serif>

        {session ? (
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/odak')} style={({ pressed }) => [styles.now, styles.live, { borderColor: t.kind[session.kind], opacity: pressed ? 0.6 : 1 }]}>
            <View style={{ flex: 1 }}>
              <T size="s" soft>{session.since > 0 ? `${dur(Math.ceil(where(session, now).left / 60000))} kaldı` : 'Duraklatıldı'}</T>
              <Serif size={26} numberOfLines={2} style={{ marginTop: 4 }}>{where(session, now).seg.k === 'f' ? session.title : 'Mola'}</Serif>
            </View>
            <Icon name="ileri" size={22} color={t.ink} weight={1.6} />
          </Pressable>
        ) : cur && (
          <View style={[styles.now, { borderColor: t.kind[cur.task.kind] }]}>
            <T size="s" soft>{cur.task.dur ? `${clock(cur.start!)} ile ${clock(cur.end!)} arası, ${dur(cur.end! - min)} kaldı` : `${clock(cur.start!)}, süresiz`}</T>
            <Serif size={26} style={{ marginTop: 4 }}>{cur.task.title}</Serif>
            <View style={styles.acts}>
              <Btn small text="Odağı aç" onPress={() => router.navigate({ pathname: '/odak', params: { task: cur.task.id } })} />
              <Btn small quiet text="Bitti" onPress={() => { buzz('done'); useStore.getState().toggleTask(cur.task.id, day); }} />
            </View>
          </View>
        )}

        {nudge.length > 0 && <View style={{ marginTop: 20, gap: 6 }}>
          {nudge.map((tip, i) => (
            <View key={tip.id}>
              <Serif italic size={17} color={t.soft}>{tip.text}</Serif>
              <View style={styles.tip}>
                {tip.type !== 'insight' && <Btn small quiet color={t.accent} text={tip.action} onPress={() => run(tip)} />}
                <Btn small quiet color={t.soft} text="Gizle" onPress={() => hide(tip.id)} />
                {i === nudge.length - 1 && shown.length > 1 && <Btn small quiet color={t.soft} text={more ? 'Daha az' : `${shown.length - 1} öneri daha`} onPress={() => setMore(!more)} />}
              </View>
            </View>
          ))}
        </View>}

        {open.length + due.length > 0 && <Section title={cur || session ? 'Günün kalanı' : 'Bugün'} />}
        {open.map((i) => <TaskRow key={i.task.id} timed task={i.task} day={day} done={false} late={isLate(i, min)} />)}
        {due.map(({ list, item }) => <TrackToday key={item.id} list={list} item={item} day={day} />)}

        {!items.length && !free.length && !track.length && (
          <View style={styles.empty}>
            <Loom />
            <T soft>“yarın 14:30 diş hekimi 45 dk” gibi yaz, gününe yerleşsin.</T>
            <Btn text="İlk işi yaz" onPress={() => router.push('/ekle')} />
          </View>
        )}

        {free.length > 0 && <Section title="Sepet" right={<T size="s" soft>Günü belli olmayanlar</T>} />}
        {free.map((x) => <TaskRow key={x.id} timed={false} task={x} day={day} done={false} />)}

        {done.length + kept.length > 0 && <Section title="Bitenler" />}
        {done.map((i) => <TaskRow key={i.task.id} timed task={i.task} day={day} done />)}
        {kept.map(({ list, item }) => <TrackToday key={item.id} list={list} item={item} day={day} />)}
      </Scroll>
    </Page>
  );
}
const styles = StyleSheet.create({
  page: { paddingHorizontal: PAD, paddingTop: 6, paddingBottom: 80 },
  top: { flexDirection: 'row', alignItems: 'center' },
  now: { marginTop: 24, borderTopWidth: 3, borderBottomWidth: 1, paddingTop: 14, paddingBottom: 10 },
  live: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 14 },
  acts: { flexDirection: 'row', gap: 22, marginTop: 8 },
  tip: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
  empty: { alignItems: 'flex-start', gap: 20, paddingTop: 32 },
});
