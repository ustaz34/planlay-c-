import { useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock } from '../lib/dates';
import { askNotifications } from '../live';
import { useStore } from '../store';
import { PAD } from '../theme';
import { Loom } from '../ui/Kilim';
import { Btn, buzz, Field, Serif, Step, T } from '../ui/kit';
import { Page, Scroll } from '../ui/Page';

/** İlk açılış: ad, gün sınırları ve bildirim izni tek sayfada */
export default function Welcome() {
  const { bottom } = useSafeAreaInsets();
  const { settings: s, set } = useStore();
  const [name, setName] = useState(s.name);
  const go = async () => {
    buzz('done');
    await askNotifications().catch(() => false);
    set({ name: name.trim(), onboarded: true });
  };
  return (
    <Page>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <Scroll keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ padding: PAD, paddingTop: 0, flex: 1 }}>
            <View style={{ alignSelf: 'flex-end' }}><Loom done={5.4} /></View>
            <Serif size={38} accessibilityRole="header" style={{ marginTop: 20 }}>Gününü yaz, yerini bulsun.</Serif>
            <T soft style={{ marginTop: 12 }}>“yarın 14:30 diş hekimi 45 dk” yazman yeter. Bitirdiğin her gün yılın kilimine bir ilmek olur.</T>
            <Field value={name} onChangeText={setName} placeholder="Sana nasıl sesleneyim?" accessibilityLabel="Adın" autoComplete="given-name" style={{ marginTop: 20, marginBottom: 10 }} />
            <View style={styles.line}><T style={{ flex: 1 }}>Günün başı</T>
              <Step label="Gün başı" value={clock(s.dayStart)} onMinus={() => set({ dayStart: Math.max(0, s.dayStart - 30) })} onPlus={() => set({ dayStart: Math.min(s.dayEnd - 120, s.dayStart + 30) })} /></View>
            <View style={styles.line}><T style={{ flex: 1 }}>Günün sonu</T>
              <Step label="Gün sonu" value={s.dayEnd === 1440 ? '24:00' : clock(s.dayEnd)} onMinus={() => set({ dayEnd: Math.max(s.dayStart + 120, s.dayEnd - 30) })} onPlus={() => set({ dayEnd: Math.min(1440, s.dayEnd + 30) })} /></View>
          </View>
        </Scroll>
        <View style={{ paddingHorizontal: PAD, paddingBottom: 16 + bottom, gap: 10 }}>
          <T size="s" soft>Hatırlatmalar için telefon bildirim izni soracak.</T>
          <Btn text="Başla" onPress={go} />
        </View>
      </KeyboardAvoidingView>
    </Page>
  );
}
const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 58 },
});
