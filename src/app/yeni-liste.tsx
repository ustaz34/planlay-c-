import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { STYLE_NAME } from '../lib/lists';
import type { ListStyle } from '../lib/types';
import { useStore } from '../store';
import { Btn, Field } from '../ui/kit';
import { Sheet } from '../ui/Sheet';
import { StylePick } from '../ui/StylePick';

export default function NewList() {
  const [name, setName] = useState('');
  const [style, setStyle] = useState<ListStyle>('shop');
  const save = () => {
    const id = useStore.getState().addList(name.trim() || STYLE_NAME[style], style);
    router.replace({ pathname: '/liste/[id]', params: { id } });
  };
  return (
    <Sheet title="Yeni liste" footer={<Btn text="Aç" onPress={save} style={{ flex: 1 }} />}>
      <Field autoFocus value={name} onChangeText={setName} onSubmitEditing={save} placeholder="Listenin adı" accessibilityLabel="Listenin adı" />
      <View style={{ marginTop: 8 }}><StylePick value={style} onPick={setStyle} /></View>
    </Sheet>
  );
}
