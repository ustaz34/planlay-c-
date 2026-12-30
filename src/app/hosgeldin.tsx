import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../lib/dates';
import { askNotifications } from '../live';
import { useStore } from '../store';
import { FONT, PAD, useTheme } from '../theme';
import { Cloth } from '../ui/Kilim';
import { Btn, buzz, Page, Step, T } from '../ui/kit';

/** İlk açılış: ad, gün sınırları ve bildirim izni tek sayfada */
export default function Welcome() {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { settings: s, set } = useStore();
  const [name, setName] = useState(s.name);
  const [bands] = useState(() => [{ rows: 8, color: t.kind.beden }]);
  const go = async () => {
    buzz('done');
    await askNotifications().catch(() => false);
    set({ name: name.trim(), onboarded: true });
  };
  return (
    <Page>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          <Cloth width={width} bands={bands} done={8} />
          <View style={{ padding: PAD, paddingTop: 28, flex: 1 }}>
            <T size="xl" w="b">Gününü yaz, yerini bulsun.</T>
            <T soft style={{ marginTop: 8 }}>“yarın 14:30 diş hekimi 45 dk” yazman yeter. Bitirdiğin her gün yılın kilimine bir ilmek olur.</T>
            <TextInput value={name} onChangeText={setName} placeholder="Sana nasıl sesleneyim?" placeholderTextColor={t.soft} accessibilityLabel="Adın" autoComplete="given-name"
              style={[styles.input, { color: t.ink, backgroundColor: t.panel }]} />
            <View style={styles.line}><T style={{ flex: 1 }}>Günün başı</T>
              <Step label="Gün başı" value={clock(s.dayStart)} onMinus={() => set({ dayStart: Math.max(0, s.dayStart - 30) })} onPlus={() => set({ dayStart: Math.min(s.dayEnd - 120, s.dayStart + 30) })} /></View>
            <View style={styles.line}><T style={{ flex: 1 }}>Günün sonu</T>
              <Step label="Gün sonu" value={s.dayEnd === 1440 ? '24:00' : clock(s.dayEnd)} onMinus={() => set({ dayEnd: Math.max(s.dayStart + 120, s.dayEnd - 30) })} onPlus={() => set({ dayEnd: Math.min(1440, s.dayEnd + 30) })} /></View>
          </View>
        </ScrollView>
        <View style={{ paddingHorizontal: PAD, paddingBottom: 16 + bottom, gap: 10 }}>
          <T size="s" soft>Hatırlatmalar için telefon bildirim izni soracak.</T>
          <Btn text="Başla" onPress={go} />
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}
const styles = StyleSheet.create({
  input: { minHeight: 56, borderRadius: 4, paddingHorizontal: 14, fontFamily: FONT.m, fontSize: 18, marginTop: 24, marginBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 58 },
});
