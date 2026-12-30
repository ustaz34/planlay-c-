import { Pressable, StyleSheet, View } from 'react-native';
import { STYLE_NAME, STYLES } from '../lib/lists';
import type { ListStyle } from '../lib/types';
import { useTheme } from '../theme';
import { Icon, type IconName } from './Icon';
import { Eye } from './Kilim';
import { T } from './kit';

export const STYLE_ICON: Record<ListStyle, IconName> = { shop: 'sepet', todo: 'tamam', track: 'bugun', plain: 'liste' };

/** Dört liste tarzı; yeni liste açarken ve açık listenin tarzını değiştirirken */
export function StylePick({ value, onPick }: { value: ListStyle; onPick: (s: ListStyle) => void }) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup">
      {STYLES.map(([k, about], i) => {
        const on = k === value;
        return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onPick(k)} style={[styles.opt, { borderColor: t.line }, i === STYLES.length - 1 && { borderBottomWidth: 0 }]}>
            <Icon name={STYLE_ICON[k]} size={22} weight={1.6} color={on ? t.ink : t.soft} />
            <View style={{ flex: 1 }}><T w={on ? 's' : 'm'}>{STYLE_NAME[k]}</T><T size="s" soft>{about}</T></View>
            <Eye size={20} ratio={on ? 1 : 0} color={on ? t.accent : t.soft} />
          </Pressable>
        );
      })}
    </View>
  );
}
const styles = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 9, borderBottomWidth: 1 },
});
