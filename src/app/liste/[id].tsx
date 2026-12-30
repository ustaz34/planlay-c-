import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groups, readItems } from '../../lib/lists';
import type { ListItem } from '../../lib/types';
import { uid, useStore } from '../../store';
import { FONT, PAD, useTheme } from '../../theme';
import { Eye } from '../../ui/Kilim';
import { Btn, buzz, Head, IconBtn, Page, Section, T } from '../../ui/kit';
import { Toast } from '../../ui/Toast';
import { TrackRow } from '../../ui/TrackRow';
import { useNow } from '../../ui/useNow';

const HINT = { shop: 'süt, ekmek #mutfak', todo: 'Yapılacak iş', track: 'Su iç, kitap oku', plain: 'Bir satır yaz' } as const;

export default function ListPage() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { bottom } = useSafeAreaInsets();
  const { day } = useNow();
  const list = useStore((s) => s.lists.find((l) => l.id === id));
  const { editList, removeList } = useStore();
  const [text, setText] = useState('');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/listeler'));
  if (!list) return <Page><Head title="Liste yok" back={back} /></Page>;
  const { style, items } = list;

  const add = () => {
    const fresh: ListItem[] = readItems(text, items, style === 'shop' || style === 'track').map((x) => ({ ...x, id: uid(), done: false, days: [] }));
    if (!fresh.length) return;
    editList(id, { items: [...items, ...fresh] });
    setText('');
  };
  const drop = (i: ListItem) => editList(id, { items: items.filter((x) => x.id !== i.id) }, `${i.name} silindi`);
  const toggle = (i: ListItem) => { if (!i.done) buzz('done'); editList(id, { items: items.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)) }); };
  const row = (i: ListItem) => (
    <View key={i.id} style={[styles.row, { borderColor: t.line }]}>
      <Pressable accessibilityRole={style === 'plain' ? undefined : 'checkbox'} accessibilityState={style === 'plain' ? undefined : { checked: i.done }} disabled={style === 'plain'} onPress={() => toggle(i)} style={styles.body}>
        {style === 'plain' ? <View style={{ width: 7, height: 7, backgroundColor: t.soft, marginHorizontal: 9 }} /> : <Eye size={25} ratio={i.done ? 1 : 0} color={t.kind.ev} />}
        <T w="m" soft={i.done} style={[{ flex: 1 }, i.done && { textDecorationLine: 'line-through' }]}>{i.name}</T>
      </Pressable>
      <IconBtn name="kapat" size={14} color={t.soft} label={`${i.name}: sil`} onPress={() => drop(i)} style={{ marginRight: -10 }} />
    </View>
  );
  const open = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  const parts = groups(open);

  return (
    <Page>
      <Head title={list.name} back={back}><IconBtn name="sil" size={20} label="Listeyi sil" onPress={() => { removeList(id); back(); }} style={{ marginRight: -10 }} /></Head>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 }}>
          {!items.length && <T soft style={{ marginTop: 24 }}>{style === 'shop' ? 'Aşağıya yaz. Virgülle birden çok ürün, # ile bölüm ekleyebilirsin.' : style === 'track' ? 'Her gün takip etmek istediklerini ekle. Bugün ekranında da görünür.' : 'Aşağıya yazıp ekle.'}</T>}
          {style === 'track' ? items.map((i) => <TrackRow key={i.id} list={list} item={i} day={day} onLong={() => drop(i)} />)
            : style === 'shop' ? parts.map((g) => (
              <View key={g.cat}>
                {(g.cat || parts.length > 1) && <T size="s" w="s" color={t.kind.ev} style={{ marginTop: 18 }}>{g.cat || 'Diğer'}</T>}
                {g.items.map(row)}
              </View>
            )) : open.map(row)}
          {style === 'track' && items.length > 0 && <T size="xs" soft style={{ marginTop: 12 }}>Silmek için adına basılı tut.</T>}
          {done.length > 0 && <Section title={style === 'shop' ? 'Alınanlar' : 'Bitenler'} right={<Btn small quiet text="Temizle" onPress={() => editList(id, { items: open }, `${done.length} satır silindi`)} />} />}
          {done.map(row)}
        </ScrollView>
        <View style={{ height: 0 }}><Toast /></View>
        <View style={[styles.bar, { backgroundColor: t.panel, borderColor: t.line, paddingBottom: 10 + bottom }]}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={add} submitBehavior="submit" returnKeyType="done" placeholder={HINT[style]} placeholderTextColor={t.soft} accessibilityLabel="Yeni satır"
            style={[styles.input, { color: t.ink, backgroundColor: t.sunk }]} />
          <Btn text="Ekle" onPress={add} disabled={!text.trim()} style={{ minHeight: 48 }} />
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  body: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, paddingVertical: 8 },
  bar: { flexDirection: 'row', gap: 10, paddingHorizontal: PAD, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, minHeight: 48, borderRadius: 4, paddingHorizontal: 14, fontFamily: FONT.m, fontSize: 17 },
});
