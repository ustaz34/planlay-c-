import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { List } from '../../lib/types';
import { useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Icon, type IconName } from '../../ui/Icon';
import { Eye } from '../../ui/Kilim';
import { Btn, Head, IconBtn, Page, T } from '../../ui/kit';
import { useNow } from '../../ui/useNow';

export const STYLE_ICON: Record<List['style'], IconName> = { shop: 'sepet', todo: 'tamam', track: 'bugun', plain: 'liste' };

export default function Lists() {
  const t = useTheme();
  const { day } = useNow();
  const lists = useStore((s) => s.lists);
  const add = () => router.push('/yeni-liste');
  const sum = (l: List) => {
    if (!l.items.length) return 'Boş';
    if (l.style === 'track') return `Bugün ${l.items.filter((i) => i.days.includes(day)).length}/${l.items.length}`;
    if (l.style === 'plain') return `${l.items.length} satır`;
    const left = l.items.filter((i) => !i.done).length;
    return left ? `${left} ${l.style === 'shop' ? 'ürün' : 'iş'} kaldı` : 'Hepsi tamam';
  };
  return (
    <Page>
      <Head title="Listeler">{lists.length > 0 && <IconBtn name="arti" label="Yeni liste" onPress={add} style={{ marginRight: -10 }} />}</Head>
      <ScrollView contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 90, gap: 10 }}>
        {!lists.length && (
          <View style={styles.empty}>
            <Icon name="sepet" size={64} color={t.line} weight={1.2} />
            <T soft style={{ textAlign: 'center' }}>Alışveriş, yapılacaklar, alışkanlık takibi ya da düz bir not listesi. “süt #mutfak” yazınca süt mutfak bölümüne girer.</T>
            <Btn text="Liste aç" icon="arti" onPress={add} />
          </View>
        )}
        {lists.map((l) => (
          <Pressable key={l.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/liste/[id]', params: { id: l.id } })} style={({ pressed }) => [styles.card, { backgroundColor: t.panel, opacity: pressed ? 0.7 : 1 }]}>
            <Icon name={STYLE_ICON[l.style]} size={24} color={t.ink} />
            <View style={{ flex: 1 }}>
              <T w="s" numberOfLines={1}>{l.name}</T>
              <T size="s" soft numberOfLines={1}>{sum(l)}</T>
            </View>
            {l.style !== 'plain' && l.items.length > 0 && <Eye size={28} color={t.kind.ev} line={t.line}
              ratio={l.items.filter((i) => (l.style === 'track' ? i.days.includes(day) : i.done)).length / l.items.length} />}
          </Pressable>
        ))}
      </ScrollView>
    </Page>
  );
}
const styles = StyleSheet.create({
  empty: { alignItems: 'center', gap: 18, paddingTop: 64, paddingHorizontal: 16 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 6, paddingHorizontal: 16, minHeight: 72 },
});
