import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { nowMin, today } from '../lib/dates';

/** Dakika başında ve uygulama öne gelince yenilenen gün ve dakika */
export function useNow() {
  const [now, set] = useState(() => ({ day: today(), min: nowMin() }));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      set((o) => (o.day === today(d) && o.min === nowMin(d) ? o : { day: today(d), min: nowMin(d) }));
      clearTimeout(timer);
      timer = setTimeout(tick, 60_050 - (d.getTime() % 60_000));
    };
    tick();
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') tick(); });
    return () => { clearTimeout(timer); app.remove(); };
  }, []);
  return now;
}
