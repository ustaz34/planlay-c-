import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ListStyle } from '../lib/types';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Icon, type IconName } from '../ui/Icon';
import { Eye } from '../ui/Kilim';
import { Btn, Field, T } from '../ui/kit';
import { Sheet } from '../ui/Sheet';

const STYLES: [ListStyle, IconName, string, string][] = [
  ['shop', 'sepet', 'Alışveriş', 'Bölümlere ayrılır, alınanlar alta iner'],
  ['todo', 'tamam', 'Yapılacaklar', 'Bittikçe işaretlenir'],
  ['track', 'bugun', 'Takip', 'Her gün işaretlenir, son yedi günü gösterir'],
  ['plain', 'liste', 'Düz liste', 'İşaretsiz notlar'],
];

export default function NewList() {
  const t = useTheme();
  const [name, setName] = useState('');
  const [style, setStyle] = useState<ListStyle>('shop');
  const save = () => {
    const id = useStore.getState().addList(name.trim() || STYLES.find(([k]) => k === style)![2], style);
    router.replace({ pathname: '/liste/[id]', params: { id } });
  };
  return (
    <Sheet title="Yeni liste" footer={<Btn text="Aç" onPress={save} style={{ flex: 1 }} />}>
      <Field autoFocus value={name} onChangeText={setName} onSubmitEditing={save} placeholder="Listenin adı" accessibilityLabel="Listenin adı" />
      <View style={{ marginTop: 8 }} accessibilityRole="radiogroup">
        {STYLES.map(([k, icon, title, about], i) => {
          const on = k === style;
          return (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setStyle(k)} style={[styles.opt, { borderColor: t.line }, i === STYLES.length - 1 && { borderBottomWidth: 0 }]}>
              <Icon name={icon} size={22} weight={1.6} color={on ? t.ink : t.soft} />
              <View style={{ flex: 1 }}><T w={on ? 's' : 'm'}>{title}</T><T size="s" soft>{about}</T></View>
              <Eye size={20} ratio={on ? 1 : 0} color={on ? t.kind.beden : t.soft} />
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}
const styles = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, borderBottomWidth: 1 },
});
