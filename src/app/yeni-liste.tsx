import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import type { ListStyle } from '../lib/types';
import { useStore } from '../store';
import { FONT, useTheme } from '../theme';
import { Icon, type IconName } from '../ui/Icon';
import { Btn, T } from '../ui/kit';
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
      <TextInput autoFocus value={name} onChangeText={setName} onSubmitEditing={save} placeholder="Listenin adı" placeholderTextColor={t.soft} accessibilityLabel="Listenin adı"
        style={[styles.input, { color: t.ink, backgroundColor: t.panel }]} />
      <View style={{ gap: 8, marginTop: 14 }}>
        {STYLES.map(([k, icon, title, about]) => {
          const on = k === style;
          return (
            <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setStyle(k)} style={[styles.opt, { backgroundColor: on ? t.ink : t.panel }]}>
              <Icon name={icon} color={on ? t.bg : t.ink} />
              <View style={{ flex: 1 }}><T w="s" color={on ? t.bg : t.ink}>{title}</T><T size="s" color={on ? t.bg : t.soft}>{about}</T></View>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}
const styles = StyleSheet.create({
  input: { minHeight: 54, borderRadius: 4, paddingHorizontal: 14, fontFamily: FONT.m, fontSize: 18 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, paddingHorizontal: 14, borderRadius: 4 },
});
