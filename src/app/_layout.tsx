import { FamiljenGrotesk_400Regular, FamiljenGrotesk_500Medium, FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold, useFonts } from '@expo-google-fonts/familjen-grotesk';
import { SplashScreen, Stack } from 'expo-router';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useLiveSync } from '../live';
import { useStore } from '../store';
import { ThemeCtx, useThemeValue } from '../theme';

SplashScreen.preventAutoHideAsync();

export default function Root() {
  const t = useThemeValue();
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  const [fonts, fontError] = useFonts({ FamiljenGrotesk_400Regular, FamiljenGrotesk_500Medium, FamiljenGrotesk_600SemiBold, FamiljenGrotesk_700Bold });
  const show = ready && (fonts || !!fontError);
  useLiveSync();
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
            <Stack.Screen name="liste/[id]" />
            <Stack.Screen name="ekle" options={sheet} />
            <Stack.Screen name="oneri" options={sheet} />
            <Stack.Screen name="hedef" options={sheet} />
            <Stack.Screen name="yeni-liste" options={sheet} />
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
