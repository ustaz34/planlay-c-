// Ana ekran widget'ı ile listelerin eşlenmesi. Asıl veri uygulamadadır; widget son hâli saklar ve üzerine
// yaptıklarını günlüğe yazar. Uygulama günlüğü kendi verisine işler, sonra son hâli geri gönderir.
import { useEffect } from 'react';
import { AppState } from 'react-native';
import Widget from '../modules/widget';
import { applyOps, type ListOp } from './lib/listops';
import { useStore } from './store';

function drain() {
  if (!Widget) return;
  const { widgetSeq, lists, undo } = useStore.getState();
  const ops = JSON.parse(Widget.ops(widgetSeq)) as ListOp[];
  if (!ops.length) return;
  useStore.setState({
    lists: applyOps(lists, ops),
    widgetSeq: ops[ops.length - 1].seq,
    // geri alınınca widget'ta yapılanlar da geri gitmesin
    undo: undo?.back.lists ? { ...undo, back: { ...undo.back, lists: applyOps(undo.back.lists, ops) } } : undo,
  });
}
const send = () => {
  const { lists, widgetSeq } = useStore.getState();
  Widget?.sync(JSON.stringify(lists), widgetSeq).catch((e) => console.warn('widget yenilenemedi', e));
};

/** Kökte bir kez çağrılır */
export function useWidgetSync() {
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    if (!ready || !Widget) return;
    // diskten okunan sıra kesin saklanmıştır, o noktaya kadarki günlük silinebilir
    Widget.settle(useStore.getState().widgetSeq);
    drain();
    send();
    const off = useStore.subscribe((a, b) => { if (a.lists !== b.lists) send(); });
    const sub = Widget.addListener('onOps', drain);
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') drain(); });
    return () => { off(); sub.remove(); app.remove(); };
  }, [ready]);
}
