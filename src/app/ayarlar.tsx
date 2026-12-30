import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clock, dur } from '../lib/dates';
import type { Settings } from '../lib/types';
import { askNotifications, liveStatus, openLiveSettings } from '../live';
import { useStore } from '../store';
import { PAD, useTheme } from '../theme';
import { Btn, Field, Head, Section, Seg, Step, T, Toggle } from '../ui/kit';
import { Icon } from '../ui/Icon';
import { KindEye } from '../ui/Kilim';
import { Page, Scroll } from '../ui/Page';
import { close } from '../ui/Sheet';

function Line({ name, about, children }: { name: string; about?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={[styles.line, { borderColor: t.line }]}>
      <View style={{ flex: 1, paddingVertical: 10 }}><T w="m">{name}</T>{about && <T size="xs" soft>{about}</T>}</View>
      {children}
    </View>
  );
}
const STATUS = {
  live: ['Canlı bildirim açık', 'Oturum kilit ekranında ve durum çubuğunda sürer.'],
  off: ['Canlı bildirim kapalı', 'Bildirim yine gelir, canlı gösterim için ayardan aç.'],
  old: ['Bildirimler açık', 'Canlı gösterim Android 16 ister; burada ilerleme çubuğu görünür.'],
  blocked: ['Bildirimler kapalı', 'Hatırlatma ve odak bildirimi gelmez.'],
  none: ['Bildirim yok', 'Bildirimler Android uygulamasında çalışır.'],
} as const;

export default function SettingsPage() {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { settings: s, set } = useStore();
  const [status, setStatus] = useState(liveStatus);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (a) => { if (a === 'active') setStatus(liveStatus()); });
    return () => sub.remove();
  }, []);
  const num = (name: string, key: 'focus' | 'rest' | 'longRest' | 'rounds', step: number, min: number, max: number, unit = ' dk') => (
    <Step label={name} value={`${s[key]}${unit}`} onMinus={() => set({ [key]: Math.max(min, s[key] - step) })} onPlus={() => set({ [key]: Math.min(max, s[key] + step) })} />
  );
  const time = (key: 'dayStart' | 'dayEnd', min: number, max: number) => (
    <Step label={key === 'dayStart' ? 'Gün başı' : 'Gün sonu'} value={s[key] === 1440 ? '24:00' : clock(s[key])} onMinus={() => set({ [key]: Math.max(min, s[key] - 30) })} onPlus={() => set({ [key]: Math.min(max, s[key] + 30) })} />
  );
  const brief = (key: 'brief' | 'review', first: number, name: string) => {
    const v = s[key];
    return v === null ? <Btn small quiet text="Aç" onPress={() => set({ [key]: first })} /> : (
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Step label={name} value={clock(v)} onMinus={() => set({ [key]: Math.max(0, v - 15) })} onPlus={() => set({ [key]: Math.min(1425, v + 15) })} />
        <Btn small quiet text="Kapat" onPress={() => set({ [key]: null })} style={{ marginLeft: 8 }} />
      </View>
    );
  };
  return (
    <Page>
      <Head title="Ayarlar" back={close} />
      <Scroll keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 40 + bottom }}>
        <Line name="Adın"><Field value={s.name} onChangeText={(name) => set({ name })} placeholder="Yaz" accessibilityLabel="Adın" style={styles.name} /></Line>
        <View style={{ marginTop: 6 }}>
          <Seg<Settings['theme']> value={s.theme} options={[['auto', 'Telefon gibi'], ['light', 'Açık'], ['dark', 'Koyu']]} onPick={(theme) => set({ theme })} />
        </View>

        <Section title="Gün" />
        <Line name="Gün başı">{time('dayStart', 0, s.dayEnd - 120)}</Line>
        <Line name="Gün sonu">{time('dayEnd', s.dayStart + 120, 1440)}</Line>
        <Line name="Takip Bugün'de görünsün" about="Takip listelerindekiler Bugün ekranında ve Bugün widget'ında"><Toggle label="Takip Bugün'de görünsün" on={s.trackToday} onPress={() => set({ trackToday: !s.trackToday })} /></Line>

        <Section title="Odak" />
        <Line name="Odak">{num('Odak', 'focus', 5, 5, 120)}</Line>
        <Line name="Kısa mola">{num('Kısa mola', 'rest', 1, 1, 30)}</Line>
        <Line name="Uzun mola" about="Her dört turda bir">{num('Uzun mola', 'longRest', 5, 5, 60)}</Line>
        <Line name="Tur">{num('Tur', 'rounds', 1, 1, 8, '')}</Line>

        <Section title="Türler" right={<Btn small quiet text="Yeni tür" onPress={() => router.push('/tur')} />} />
        {t.kinds.map((k) => (
          <Pressable key={k.id} accessibilityRole="button" accessibilityLabel={`${k.name} türünü düzenle`} onPress={() => router.push({ pathname: '/tur', params: { id: k.id } })} style={({ pressed }) => [styles.line, styles.kind, { borderColor: t.line, opacity: pressed ? 0.6 : 1 }]}>
            <KindEye kind={k.id} size={24} ratio={1} />
            <T w="m" style={{ flex: 1 }}>{k.name}</T>
            <Icon name="ileri" size={16} color={t.soft} />
          </Pressable>
        ))}

        <Section title="Bildirimler" />
        <View style={[styles.box, { borderColor: status === 'blocked' ? t.danger : t.dye.zeytin.ink }]}>
          <View style={{ flex: 1 }}><T w="s">{STATUS[status][0]}</T><T size="s" soft>{STATUS[status][1]}</T></View>
          {(status === 'off' || status === 'blocked') && <Btn small text="Aç" onPress={async () => {
            if (status === 'blocked' && await askNotifications()) return setStatus(liveStatus());
            openLiveSettings(status === 'off');
          }} />}
        </View>
        <T size="s" soft style={{ marginTop: 12, marginBottom: 6 }}>Kalan dakika bildirimin yazısındadır. Sürekli açık ekranda ne görüneceğine telefon karar verir; Samsung’da Ayarlar, Kilit ekranı ve AOD, Bildirim stili bölümünden Kartlar’ı seç.</T>
        <Line name="Hatırlatma" about="Planlı işten ne kadar önce"><Step label="Hatırlatma" value={s.lead ? dur(s.lead) : 'Tam vakti'} onMinus={() => set({ lead: Math.max(0, s.lead - 5) })} onPlus={() => set({ lead: Math.min(60, s.lead + 5) })} /></Line>
        <Line name="Sabah özeti">{brief('brief', 510, 'Sabah özeti')}</Line>
        <Line name="Akşam kapanışı">{brief('review', 1260, 'Akşam kapanışı')}</Line>
        <T size="s" soft style={{ marginTop: 24 }}>Planların yalnız bu telefonda durur. Uygulamayı silersen onlar da silinir.</T>
      </Scroll>
    </Page>
  );
}
const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, borderBottomWidth: 1 },
  kind: { minHeight: 52, gap: 14 },
  name: { flex: 1.6, minWidth: 0, minHeight: 48, fontSize: 19, textAlign: 'right', borderBottomWidth: 0 },
  box: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 3, paddingVertical: 14, marginTop: 4 },
});
