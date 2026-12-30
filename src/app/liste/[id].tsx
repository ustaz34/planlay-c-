import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { capital, catsOf, groups, readItems, restyle, STYLE_NAME } from '../../lib/lists';
import type { ListItem } from '../../lib/types';
import { uid, useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Eye, Loom } from '../../ui/Kilim';
import { Btn, buzz, Field, Head, IconBtn, Section, Serif, T, Title } from '../../ui/kit';
import { Page, Scroll } from '../../ui/Page';
import { StylePick } from '../../ui/StylePick';
import { Toast } from '../../ui/Toast';
import { TrackRow } from '../../ui/TrackRow';
import { useNow } from '../../ui/useNow';

const HINT = { shop: 'süt, ekmek #mutfak', todo: 'Yapılacak iş', track: 'Su iç, kitap oku', plain: 'Bir satır yaz' } as const;

export default function ListPage() {
  const t = useTheme();
  // widget'tan gelen bağlantı: yeni=1 yazı alanını açar, cat bölümü seçer, bolum=1 yeni bölüm sorar
  const { id, yeni, cat: from = '', bolum } = useLocalSearchParams<{ id: string; yeni?: string; cat?: string; bolum?: string }>();
  const { bottom } = useSafeAreaInsets();
  const { day } = useNow();
  const list = useStore((s) => s.lists.find((l) => l.id === id));
  const shared = useStore((s) => s.settings.trackToday);
  const { editList, removeList } = useStore();
  const [text, setText] = useState('');
  const [cat, setCat] = useState(from);
  const [styling, setStyling] = useState(false);
  const [naming, setNaming] = useState(bolum === '1');
  /** Yazı alanı her artışta yeniden açılır ve odaklanır */
  const [focus, setFocus] = useState(yeni || bolum ? 1 : 0);
  const write = (to: string, name = false) => { setCat(to); setNaming(name); setFocus((n) => n + 1); };
  // bu sayfa açıkken aynı widget düğmesine yeniden basılırsa adres değişmez, bağlantı buradan duyulur
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      const q = new URLSearchParams(url.split('?')[1]);
      if (url.includes(`liste/${id}?`)) write(q.get('cat') ?? '', q.has('bolum'));
    });
    return () => sub.remove();
  }, [id]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/listeler'));
  if (!list) return <Page><Head title="Liste yok" back={back} /></Page>;
  const { style, items } = list;
  const cats = catsOf(list);

  const add = () => {
    if (naming) {
      const name = capital(text.trim());
      if (!name) return;
      if (!cats.includes(name)) editList(id, { cats: [...cats, name] });
      setText('');
      return write(name);
    }
    const fresh: ListItem[] = readItems(text, items, style === 'shop' || style === 'track')
      .map((x) => ({ ...x, cat: cat && !text.includes('#') ? cat : x.cat || cat, id: uid(), done: false, days: [] }));
    if (!fresh.length) return;
    editList(id, { items: [...items, ...fresh] });
    setText('');
  };
  // satırı biten bölüm boş olarak durur
  const drop = (i: ListItem) => editList(id, { cats, items: items.filter((x) => x.id !== i.id) }, `${i.name} silindi`);
  const toggle = (i: ListItem) => { if (!i.done) buzz('done'); editList(id, { items: items.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)) }); };
  const row = (i: ListItem) => (
    <View key={i.id} style={[styles.row, { borderColor: t.line }]}>
      <Pressable accessibilityRole={style === 'plain' ? undefined : 'checkbox'} accessibilityState={style === 'plain' ? undefined : { checked: i.done }} disabled={style === 'plain'} onPress={() => toggle(i)} style={styles.body}>
        {style === 'plain' ? <View style={{ width: 7, height: 7, transform: [{ rotate: '45deg' }], backgroundColor: t.accent, marginHorizontal: 9 }} /> : <Eye size={24} ratio={i.done ? 1 : 0} color={t.dye.zeytin.ink} />}
        <T w="m" soft={i.done} style={[{ flex: 1 }, i.done && { textDecorationLine: 'line-through' }]}>{i.name}</T>
      </Pressable>
      <IconBtn name="kapat" size={14} color={t.soft} label={`${i.name}: sil`} onPress={() => drop(i)} style={{ marginRight: -14 }} />
    </View>
  );
  const ticks = style === 'shop' || style === 'todo';
  const open = ticks ? items.filter((i) => !i.done) : items;
  const done = ticks ? items.filter((i) => i.done) : [];
  const head = (c: string) => {
    const empty = !items.some((i) => i.cat === c);
    return (
      <View style={styles.cat}>
        <Serif size={19} color={t.accent} accessibilityRole="header" style={{ flex: 1 }}>{c}</Serif>
        {empty && <IconBtn name="kapat" size={14} color={t.soft} label={`${c} bölümünü sil`} onPress={() => { editList(id, { cats: cats.filter((x) => x !== c) }, `${c} bölümü silindi`); if (cat === c) setCat(''); }} />}
        <IconBtn name="arti" size={18} color={t.soft} label={`${c} bölümüne ekle`} onPress={() => write(c)} style={{ marginRight: -14 }} />
      </View>
    );
  };

  return (
    <Page>
      {/* düğmeler üst satırda, ad altında: uzun ad üç düğmenin yanında kesilmesin */}
      <View style={styles.top}>
        <IconBtn name="geri" label="Geri" onPress={back} style={{ marginLeft: -16 }} />
        <View style={{ flex: 1 }} />
        <IconBtn name="bolum" size={22} label="Bölüm ekle" onPress={() => { setStyling(false); write('', true); }} />
        <IconBtn name="tarz" size={20} color={styling ? t.accent : undefined} label={`Tarz: ${STYLE_NAME[style]}. Değiştir`} onPress={() => setStyling(!styling)} />
        <IconBtn name="sil" size={20} label="Listeyi sil" onPress={() => { removeList(id); back(); }} style={{ marginRight: -14 }} />
      </View>
      <View style={styles.name}><Title text={list.name} /></View>
      {styling && <View style={[styles.pick, { borderColor: t.accent }]}><StylePick value={style} onPick={(to) => { if (to !== style) { buzz(); editList(id, restyle(list, to)); } setStyling(false); }} /></View>}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Scroll keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 }}>
          {!items.length && <View style={{ alignItems: 'flex-start', gap: 20, paddingTop: 20 }}><Loom /><T soft>{style === 'shop' ? 'Aşağıya yaz. Virgülle birden çok ürün, # ile bölüm ekleyebilirsin.' : style === 'track' ? `Her gün takip etmek istediklerini ekle.${shared ? ' Bugün ekranında da görünür.' : ''}` : 'Aşağıya yazıp ekle.'}</T></View>}
          {groups(open, cats).map((g) => (
            <View key={g.cat}>
              {!!g.cat && head(g.cat)}
              {g.items.map((i) => (style === 'track' ? <TrackRow key={i.id} list={list} item={i} day={day} onLong={() => drop(i)} /> : row(i)))}
            </View>
          ))}
          {style === 'track' && items.length > 0 && <T size="xs" soft style={{ marginTop: 12 }}>Silmek için adına basılı tut.</T>}
          {done.length > 0 && <Section title={style === 'shop' ? 'Alınanlar' : 'Bitenler'} right={<Btn small quiet text="Temizle" onPress={() => editList(id, { cats, items: open }, `${done.length} satır silindi`)} />} />}
          {done.map(row)}
        </Scroll>
        <View style={{ height: 0 }}><Toast /></View>
        <View style={{ borderTopWidth: 1, borderColor: t.line, marginHorizontal: PAD, paddingTop: 8, paddingBottom: 10 + bottom }}>
          {(naming || !!cat) && (
            <View style={styles.to}>
              <T size="s" color={t.accent} w="s" numberOfLines={1} style={{ flex: 1 }}>{naming ? 'Yeni bölüm' : `${cat} bölümüne`}</T>
              <IconBtn name="kapat" size={13} color={t.soft} label="Bölümü bırak" onPress={() => { setNaming(false); setCat(''); }} style={{ marginRight: -14 }} />
            </View>
          )}
          <View style={styles.bar}>
            <Field key={focus} autoFocus={focus > 0} value={text} onChangeText={setText} onSubmitEditing={add} submitBehavior="submit" returnKeyType="done" placeholder={naming ? 'Bölümün adı' : HINT[style]} accessibilityLabel={naming ? 'Bölümün adı' : 'Yeni satır'}
              style={styles.input} />
            <Btn text="Ekle" onPress={add} disabled={!text.trim()} small />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, paddingVertical: 8 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  to: { flexDirection: 'row', alignItems: 'center', height: 32 },
  cat: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD, minHeight: 52 },
  name: { paddingHorizontal: PAD, paddingBottom: 8 },
  pick: { marginHorizontal: PAD, borderTopWidth: 3, borderBottomWidth: 1, marginBottom: 4 },
  input: { flex: 1, minWidth: 0, minHeight: 48, fontSize: 19, borderBottomWidth: 0 },
});
