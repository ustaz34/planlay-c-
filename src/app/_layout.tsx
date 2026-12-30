// tek tek alınır; paket kökü bütün kalınlıkları APK'ya koyar
import { FamiljenGrotesk_400Regular } from '@expo-google-fonts/familjen-grotesk/400Regular';
import { FamiljenGrotesk_500Medium } from '@expo-google-fonts/familjen-grotesk/500Medium';
import { FamiljenGrotesk_600SemiBold } from '@expo-google-fonts/familjen-grotesk/600SemiBold';
import { FamiljenGrotesk_700Bold } from '@expo-google-fonts/familjen-grotesk/700Bold';
import { Fraunces_300Light } from '@expo-google-fonts/fraunces/300Light';
import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_400Regular_Italic } from '@expo-google-fonts/fraunces/400Regular_Italic';
import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useLiveSync } from '../live';
import { useStore } from '../store';
import { ThemeCtx, useThemeValue } from '../theme';
import { useWidgetSync } from '../widget';

SplashScreen.preventAutoHideAsync();
/** Widget ya da bildirimden açılan pencerenin arkasında sekmeler durur, kapanınca oraya dönülür */
export const unstable_settings = { anchor: '(tabs)' };

export default function Root() {
  const t = useThemeValue();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  const [fonts, fontError] = useFonts({ FamiljenGrotesk_400Regular, FamiljenGrotesk_500Medium, FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold, Fraunces_300Light, Fraunces_400Regular, Fraunces_400Regular_Italic });
  const show = ready && (fonts || !!fontError);
  useLiveSync();
  useWidgetSync();
  useEffect(() => { if (show) SplashScreen.hideAsync(); }, [show]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(t.bg).catch(() => {}); }, [t.bg]);
  if (!show) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <ThemeCtx.Provider value={t}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
          <Stack.Protected guard={onboarded}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="bugun" options={{ animation: 'none' }} />
            <Stack.Screen name="ayarlar" />
            <Stack.Screen name="isler" />
            <Stack.Screen name="liste/[id]" />
            <Stack.Screen name="ekle" options={sheet} />
            <Stack.Screen name="oneri" options={sheet} />
            <Stack.Screen name="hedef" options={sheet} />
            <Stack.Screen name="yeni-liste" options={sheet} />
            <Stack.Screen name="tur" options={sheet} />
          </Stack.Protected>
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="hosgeldin" options={{ animation: 'fade' }} />
          </Stack.Protected>
        </Stack>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <NavigationBar style={t.dark ? 'light' : 'dark'} />
      </ThemeCtx.Provider>
    </GestureHandlerRootView>
  );
}
const sheet = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } } as const;
