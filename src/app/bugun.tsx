import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

/** Bildirim ve widget'taki planlay://bugun bağlantısı: açık ne varsa kapanır, ilk sekmeye dönülür. İkinci bir sekme takımı açılmaz. */
export default function Bugun() {
  useFocusEffect(useCallback(() => { router.dismissTo('/'); }, []));
  return null;
}
