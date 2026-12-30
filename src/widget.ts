// Ana ekran widget'ları (Liste ve Bugün) ile eşleme. Asıl veri uygulamadadır; widget son hâli saklar ve üzerine
// yaptıklarını günlüğe yazar. Uygulama günlüğü kendi verisine işler, sonra son hâli geri gönderir.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import Widget from '../modules/widget';
import { agenda } from './lib/agenda';
import { today } from './lib/dates';
import { applyOps, applyTasks, type ListOp } from './lib/listops';
import { useStore } from './store';
import { DARK, LIGHT } from './theme';

function drain() {
  if (!Widget) return;
  const { widgetSeq, lists, tasks, undo } = useStore.getState();
  const ops = JSON.parse(Widget.ops(widgetSeq)) as ListOp[];
  if (!ops.length) return;
  // yalnız dokunulan bölüm yenilenir, öbürünü izleyenler boşuna çalışmasın
  const onLists = ops.some((o) => o.t !== 'task'), onTasks = ops.some((o) => o.t === 'task');
  // geri alınınca widget'ta yapılanlar da geri gitmesin
  const back = undo && { ...undo.back };
  if (back?.lists && onLists) back.lists = applyOps(back.lists, ops);
  if (back?.tasks && onTasks) back.tasks = applyTasks(back.tasks, ops);
  useStore.setState({
    ...(onLists && { lists: applyOps(lists, ops) }), ...(onTasks && { tasks: applyTasks(tasks, ops) }),
    widgetSeq: ops[ops.length - 1].seq, undo: undo && { ...undo, back: back! },
  });
}
let timer: ReturnType<typeof setTimeout> | undefined;
const send = () => {
  clearTimeout(timer);
  timer = undefined;
  const s = useStore.getState();
  Widget?.sync(JSON.stringify(s.lists), JSON.stringify(agenda(s, today(), LIGHT.dye, DARK.dye)), s.widgetSeq).catch((e) => console.warn('widget yenilenemedi', e));
};
/** Art arda değişiklikler tek gönderimde toplanır */
const later = () => { clearTimeout(timer); timer = setTimeout(send, 250); };

/** Kökte bir kez çağrılır */
export function useWidgetSync() {
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    if (!ready || !Widget) return;
    // diskten okunan sıra kesin saklanmıştır, o noktaya kadarki günlük silinebilir
    Widget.settle(useStore.getState().widgetSeq);
    drain();
    send();
    const off = useStore.subscribe((a, b) => {
      if (a.lists !== b.lists || a.settings.trackToday !== b.settings.trackToday) send();
      else if (a.tasks !== b.tasks || a.kinds !== b.kinds) later();
    });
    const sub = Widget.addListener('onOps', drain);
    const app = AppState.addEventListener('change', (s) => {
      // arkaya geçerken bekleyen değişiklik kalmasın; öne gelince gün değişmiş olabilir
      if (s !== 'active') { if (timer) send(); return; }
      drain();
      send();
    });
    return () => { off(); sub.remove(); app.remove(); clearTimeout(timer); };
  }, [ready]);
}
