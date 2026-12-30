import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import type { List } from '../../lib/types';
import { useStore } from '../../store';
import { PAD, useTheme } from '../../theme';
import { Icon, type IconName } from '../../ui/Icon';
import { Eye, Loom } from '../../ui/Kilim';
import { Btn, Head, IconBtn, Serif, T } from '../../ui/kit';
import { Page, Scroll } from '../../ui/Page';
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
      <Head title="Listeler">{lists.length > 0 && <IconBtn name="arti" label="Yeni liste" onPress={add} style={{ marginRight: -14 }} />}</Head>
      <Scroll contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 80 }}>
        {!lists.length && (
          <View style={styles.empty}>
            <Loom />
            <T soft>Alışveriş, yapılacaklar, alışkanlık takibi ya da düz bir not listesi. “süt #mutfak” yazınca süt mutfak bölümüne girer.</T>
            <Btn text="Liste aç" onPress={add} />
          </View>
        )}
        {lists.map((l) => (
          <Pressable key={l.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/liste/[id]', params: { id: l.id } })} style={({ pressed }) => [styles.row, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }]}>
            <Icon name={STYLE_ICON[l.style]} size={22} color={t.soft} weight={1.6} />
            <View style={{ flex: 1 }}>
              <Serif size={22} numberOfLines={1}>{l.name}</Serif>
              <T size="s" soft numberOfLines={1}>{sum(l)}</T>
            </View>
            {l.style !== 'plain' && l.items.length > 0 && <Eye size={29} color={t.dye.zeytin.ink}
              ratio={l.items.filter((i) => (l.style === 'track' ? i.days.includes(day) : i.done)).length / l.items.length} />}
          </Pressable>
        ))}
      </Scroll>
    </Page>
  );
}
const styles = StyleSheet.create({
  empty: { alignItems: 'flex-start', gap: 20, paddingTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 82, borderBottomWidth: 1 },
});
