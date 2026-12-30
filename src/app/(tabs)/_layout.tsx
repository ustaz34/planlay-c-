import { router } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useStore } from '../../store';
import { useTheme } from '../../theme';
import { Icon, type IconName } from '../../ui/Icon';
import { T } from '../../ui/kit';
import { Toast } from '../../ui/Toast';

const TABS: Record<string, { name: string; icon: IconName }> = {
  index: { name: 'Bugün', icon: 'bugun' }, plan: { name: 'Plan', icon: 'plan' },
  odak: { name: 'Odak', icon: 'odak' }, listeler: { name: 'Listeler', icon: 'liste' },
};

function Bar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const t = useTheme();
  const busy = useStore((s) => !!s.session);
  const tab = (i: number) => {
    const r = state.routes[i];
    const on = state.index === i;
    const { name, icon } = TABS[r.name];
    return (
      <Pressable key={r.key} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: on }} style={styles.tab}
        onPress={() => {
          const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
          if (!on && !e.defaultPrevented) navigateToTab(r.key);
        }}>
        <Icon name={icon} size={24} color={on ? t.ink : t.soft} fill={on && icon === 'bugun' ? t.kind.beden : undefined} weight={on ? 2.3 : 1.8} />
        <T size="xs" w={on ? 's' : 'm'} soft={!on}>{name}</T>
        {r.name === 'odak' && busy && !on && <View style={[styles.dot, { backgroundColor: t.kind.beden }]} />}
      </Pressable>
    );
  };
  return (
    <View>
      <View style={{ height: 0 }}><Toast /></View>
      <View accessibilityRole="tablist" style={[styles.bar, { backgroundColor: t.panel, borderColor: t.line, paddingBottom: insets.bottom }]}>
        {tab(0)}{tab(1)}
        <Pressable accessibilityRole="button" accessibilityLabel="Yeni iş ekle" onPress={() => router.push('/ekle')} style={({ pressed }) => [styles.add, { backgroundColor: t.main, opacity: pressed ? 0.75 : 1 }]}>
          <Icon name="arti" size={24} color={t.onMain} weight={2.4} />
        </Pressable>
        {tab(2)}{tab(3)}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="plan" />
      <Tabs.Screen name="odak" />
      <Tabs.Screen name="listeler" />
    </Tabs>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 3 },
  add: { width: 52, height: 46, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  dot: { position: 'absolute', top: 12, right: '30%', width: 7, height: 7, borderRadius: 1 },
});
