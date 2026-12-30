import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { today } from '../lib/dates';
import { keyOf, span } from '../lib/plan';
import type { Goal, Scope } from '../lib/types';
import { uid, useStore } from '../store';
import { FONT, useTheme } from '../theme';
import { Btn, buzz, Chip, KindPick, Step, T } from '../ui/kit';
import { close, Sheet } from '../ui/Sheet';

const TITLE: Record<Scope, string> = { week: 'Hafta hedefi', month: 'Ay hedefi', year: 'Yıl hedefi' };
const UP: Record<Scope, Scope | null> = { week: 'month', month: 'year', year: null };

export default function GoalEdit() {
  const t = useTheme();
  const p = useLocalSearchParams<{ id?: string; scope?: Scope; day?: string }>();
  const { goals, saveGoal, removeGoal } = useStore();
  const [old] = useState(() => goals.find((g) => g.id === p.id));
  const [g, setG] = useState<Goal>(() => {
    const scope = p.scope ?? 'week';
    return old ?? { id: uid(), title: '', kind: 'is', scope, key: keyOf(scope, p.day ?? today()), target: 4, extra: 0, parent: null };
  });
  const up = UP[g.scope];
  // hafta iki aya yayılabilir; ikisinin hedefleri de görünür
  const { from, to } = span(g.scope, g.key);
  const ups = up ? goals.filter((x) => x.scope === up && (x.key === keyOf(up, from) || x.key === keyOf(up, to))) : [];
  const save = () => {
    if (!g.title.trim()) return;
    buzz('done');
    saveGoal({ ...g, title: g.title.trim() });
    close();
  };
  const step = g.target >= 50 ? 10 : g.target >= 20 ? 5 : 1;
  return (
    <Sheet title={TITLE[g.scope]} footer={<>
      {old && <Btn danger text="Sil" onPress={() => { removeGoal(g.id); close(); }} style={{ flex: 1 }} />}
      <Btn text={old ? 'Kaydet' : 'Ekle'} onPress={save} disabled={!g.title.trim()} style={{ flex: 2 }} />
    </>}>
      <TextInput autoFocus={!old} value={g.title} onChangeText={(title) => setG({ ...g, title })} onSubmitEditing={save} placeholder="Koşu, kitap, rapor…" placeholderTextColor={t.soft} accessibilityLabel="Hedefin adı"
        style={[styles.input, { color: t.ink, backgroundColor: t.panel }]} />
      <View style={styles.line}><T style={{ flex: 1 }}>Kaç kez</T>
        <Step label="Hedef" value={String(g.target)} onMinus={() => setG({ ...g, target: Math.max(1, g.target - step) })} onPlus={() => setG({ ...g, target: g.target + step })} /></View>
      {old && <View style={styles.line}><View style={{ flex: 1 }}><T>Elle eklenen</T><T size="xs" soft>Bağlı işlerin dışında saydıkların</T></View>
        <Step label="Elle eklenen" value={String(g.extra)} onMinus={() => setG({ ...g, extra: Math.max(0, g.extra - 1) })} onPlus={() => setG({ ...g, extra: g.extra + 1 })} /></View>}
      <T size="s" soft style={styles.label}>Tür</T>
      <KindPick value={g.kind} onPick={(kind) => setG({ ...g, kind })} />
      {ups.length > 0 && <>
        <T size="s" soft style={styles.label}>Hangi büyük hedefe eklensin?</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip text="Hiçbiri" on={!g.parent} onPress={() => setG({ ...g, parent: null })} />
          {ups.map((x) => <Chip key={x.id} text={x.title} on={g.parent === x.id} onPress={() => setG({ ...g, parent: x.id })} />)}
        </View>
      </>}
    </Sheet>
  );
}
const styles = StyleSheet.create({
  input: { minHeight: 56, borderRadius: 4, paddingHorizontal: 14, fontFamily: FONT.m, fontSize: 19 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 60, marginTop: 8 },
  label: { marginTop: 14, marginBottom: 8 },
});
