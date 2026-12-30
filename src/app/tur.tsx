import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DYE_NAME, DYES, freeDye, MOTIF_NAME, MOTIFS, type KindDef } from '../lib/kinds';
import { useStore } from '../store';
import { useTheme } from '../theme';
import { Border, Eye } from '../ui/Kilim';
import { Btn, buzz, Chip, Field, T } from '../ui/kit';
import { close, Sheet } from '../ui/Sheet';

/** Tür ekle ya da düzenle: ad, iplik rengi, motif */
export default function KindEdit() {
  const t = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { kinds, tasks, goals, logs, saveKind, removeKind } = useStore();
  const [old] = useState(() => kinds.find((k) => k.id === id));
  const [k, setK] = useState<KindDef>(() => old ?? { id: `t${Date.now().toString(36)}`, name: '', dye: freeDye(kinds), motif: MOTIFS[kinds.length % MOTIFS.length] });
  const rest = kinds.filter((x) => x.id !== k.id);
  const [asking, setAsking] = useState(false);
  const [to, setTo] = useState(() => (rest.find((x) => x.id === 'is') ?? rest[0])?.id);
  const name = k.name.trim();
  const twin = rest.find((x) => x.name.toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR'));
  const shared = rest.filter((x) => x.dye === k.dye).map((x) => x.name);
  const ink = t.dye[k.dye].ink;
  const put = (x: Partial<KindDef>) => { buzz(); setK({ ...k, ...x }); };
  const save = () => { if (!name || twin) return; buzz('done'); saveKind({ ...k, name }); close(); };
  const held = [[tasks.filter((x) => x.kind === k.id).length, 'iş'], [goals.filter((x) => x.kind === k.id).length, 'hedef'], [logs.filter((x) => x.kind === k.id).length, 'odak kaydı']].filter(([n]) => n).map((x) => x.join(' ')).join(', ');

  return (
    <Sheet title={old ? 'Türü düzenle' : 'Yeni tür'} footer={old ? <>
      <Btn danger wide text="Sil" onPress={() => setAsking(!asking)} disabled={!rest.length} />
      <Btn text="Kaydet" onPress={save} disabled={!name || !!twin} style={{ flex: 2 }} />
    </> : <Btn text="Ekle" onPress={save} disabled={!name || !!twin} style={{ flex: 1 }} />}>
      {asking && to && <View style={[styles.ask, { borderColor: t.danger }]}>
        <T>{held ? `Bu türde ${held} var. Hangi türe geçsin?` : 'Bu türde bir şey yok.'}</T>
        {!!held && <View style={styles.wrap}>{rest.map((x) => <Chip key={x.id} text={x.name} on={x.id === to} color={t.kind[x.id]} onColor={t.onKind[x.id]} onPress={() => setTo(x.id)} />)}</View>}
        <Btn danger text={held ? `Sil, ${rest.find((x) => x.id === to)!.name} türüne geçir` : 'Türü sil'} onPress={() => { removeKind(k.id, to); close(); }} />
      </View>}
      <View style={styles.top}>
        <Eye size={52} ratio={1} color={ink} motif={k.motif} />
        <Field autoFocus={!old} value={k.name} onChangeText={(x) => setK({ ...k, name: x })} onSubmitEditing={save} returnKeyType="done" maxLength={24} placeholder="Türün adı" accessibilityLabel="Türün adı" style={{ flex: 1, minWidth: 0 }} />
        <View style={{ height: 60, overflow: 'hidden' }}><Border width={12} height={60} dye={k.dye} /></View>
      </View>
      {twin && <T size="s" color={t.danger} style={{ marginTop: 8 }}>{twin.name} adında bir tür zaten var.</T>}

      <T w="s" size="s" style={styles.name}>Renk</T>
      <View style={styles.grid}>{DYES.map((d) => (
        <Pressable key={d} accessibilityRole="button" accessibilityLabel={DYE_NAME[d]} accessibilityState={{ selected: d === k.dye }} onPress={() => put({ dye: d })} style={[styles.cell, { borderColor: d === k.dye ? t.ink : 'transparent' }]}>
          <View style={{ width: 30, height: 30, borderRadius: 3, backgroundColor: t.dye[d].ink }} />
          <T size="xs" numberOfLines={1} soft={d !== k.dye}>{DYE_NAME[d]}</T>
        </Pressable>
      ))}</View>
      <T size="s" soft style={{ minHeight: 20 }}>{shared.length ? `${shared.join(' ve ')} de bu renkte; motifi farklı seçersen karışmaz.` : ''}</T>

      <T w="s" size="s" style={styles.name}>Motif</T>
      <View style={styles.grid}>{MOTIFS.map((m) => (
        <Pressable key={m} accessibilityRole="button" accessibilityLabel={MOTIF_NAME[m]} accessibilityState={{ selected: m === k.motif }} onPress={() => put({ motif: m })} style={[styles.cell, { borderColor: m === k.motif ? t.ink : 'transparent' }]}>
          <Eye size={32} ratio={1} color={ink} motif={m} />
          <T size="xs" numberOfLines={1} soft={m !== k.motif}>{MOTIF_NAME[m]}</T>
        </Pressable>
      ))}</View>
    </Sheet>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingTop: 4 },
  name: { marginTop: 20, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '25%', height: 68, alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1.5, borderRadius: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ask: { borderTopWidth: 3, borderBottomWidth: 1, paddingTop: 14, paddingBottom: 6, gap: 10, marginBottom: 18 },
});
