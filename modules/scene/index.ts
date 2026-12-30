import { requireNativeView, requireOptionalNativeModule, type NativeModule } from 'expo';
import { Platform, type ViewProps } from 'react-native';

declare class SceneModule extends NativeModule {
  /** Sahneyi arka planda çizilecek hâle getirir; key görünümün `shot` değeridir, i sahnenin sırası */
  load(key: number, i: number, json: string, fonts: Record<string, string>): Promise<void>;
}
export type SceneProps = ViewProps & {
  shot: number;
  /** 0 gün, 1 hafta, 2 ay, 3 yıl; canlandırmada her karede değişir */
  level: number;
  /** Hazır sahnelerin ilki ve sonuncusu */
  lo: number; hi: number;
};
/** Yalnız Android'de var; web'de geçişi src/ui/plan/Zoom.tsx kendi çizer */
export const Native = requireOptionalNativeModule<SceneModule>('Scene');
export const SceneView = Native && Platform.OS === 'android' ? requireNativeView<SceneProps>('Scene') : null;
