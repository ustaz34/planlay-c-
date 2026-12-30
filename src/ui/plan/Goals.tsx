import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { type Day } from '../../lib/dates';
import { keyOf, progress } from '../../lib/plan';
import type { Scope } from '../../lib/types';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { Eye } from '../Kilim';
import { Btn, buzz, IconBtn, Section, T } from '../kit';

export const SCOPE_NAME: Record<Scope, string> = { week: 'Haftanın hedefleri', month: 'Ayın hedefleri', year: 'Yılın hedefleri' };

export function Goals({ scope, day }: { scope: Scope; day: Day }) {
  const t = useTheme();
  const { goals, tasks, bumpGoal } = useStore();
  const mine = goals.filter((g) => g.scope === scope && g.key === keyOf(scope, day));
  const add = () => router.push({ pathname: '/hedef', params: { scope, day } });
  return (
    <View>
      <Section title={SCOPE_NAME[scope]} right={mine.length > 0 && <IconBtn name="arti" size={20} label="Hedef ekle" onPress={add} style={{ marginRight: -10 }} />} />
      {!mine.length && (
        <View style={{ gap: 12, alignItems: 'flex-start' }}>
          <T size="s" soft>Sayılabilir bir hedef koy: “4 koşu” ya da “2 kitap”. İşleri hedefe bağlarsan bitirdikçe ilerler.</T>
          <Btn small quiet icon="hedef" text="Hedef ekle" onPress={add} />
        </View>
      )}
      {mine.map((g) => {
        const n = progress(g, goals, tasks);
        const up = goals.find((x) => x.id === g.parent);
        return (
          <View key={g.id} style={[styles.row, { borderColor: t.line }]}>
            <Eye size={36} ratio={n / g.target} color={t.kind[g.kind]} />
            <Pressable accessibilityRole="button" style={{ flex: 1, paddingVertical: 10 }} onPress={() => router.push({ pathname: '/hedef', params: { id: g.id } })}>
              <T w="m" numberOfLines={2}>{g.title}</T>
              <T size="xs" soft>{n}/{g.target}{n >= g.target ? ', tamam' : ''}{up ? ` · ${up.title} hedefine ekleniyor` : ''}</T>
            </Pressable>
            <IconBtn name="arti" size={20} color={t.soft} label={`${g.title}: bir ekle`} onPress={() => { buzz('done'); bumpGoal(g.id, 1); }} style={{ marginRight: -10 }} />
          </View>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth } });
