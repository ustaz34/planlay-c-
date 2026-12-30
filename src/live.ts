// Odak oturumunun tek kapısı. Android'de yerel servis yönetir; web ve iOS'ta aynı hesap burada yürür.
import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import Live, { type LiveStatus } from '../modules/live';
import { reminders, type Paint } from './lib/reminders';
import { elapsed, extend, focusMs, isOver, pause, resume, skip, type Session } from './lib/session';
import { useStore, type Ended } from './store';
import { LIGHT } from './theme';

/** Bildirim renkleri temadan bağımsızdır; sistem zemini bilinmez */
export const PAINT: Paint = { kind: (k) => LIGHT.dye[useStore.getState().kinds.find((x) => x.id === k)?.dye ?? 'civit'].ink, rest: LIGHT.dye.zeytin.ink };

const parse = (json: string | null): Session | null => (json ? (JSON.parse(json) as Session) : null);

function finish(s: Session, now: number) {
  const ms = focusMs(s, now);
  const st = useStore.getState();
  st.setSession(null);
  if (ms >= 60_000) st.addLogs([{ id: s.id, taskId: s.taskId, title: s.title, kind: s.kind, ms, at: now, full: isOver(s, now) }]);
}

function pull() {
  if (!Live) return;
  useStore.getState().setSession(parse(Live.getSession()));
  const log = JSON.parse(Live.drainLog()) as Ended[];
  if (log.length) useStore.getState().addLogs(log);
}

export function start(s: Session) {
  if (Live) { Live.start(JSON.stringify(s)); return; }
  const now = Date.now();
  const old = useStore.getState().session;
  if (old) finish(old, now);
  useStore.getState().setSession({ ...s, id: String(now), acc: 0, since: now, skipped: 0 });
}

export function command(name: 'pause' | 'resume' | 'skip' | 'extend' | 'stop') {
  if (Live) { Live.command(name); return; }
  const s = useStore.getState().session;
  if (!s) return;
  const now = Date.now();
  if (name === 'stop') return finish(s, now);
  const next = { pause, resume, skip, extend: (x: Session, n: number) => extend(x, n) }[name](s, now);
  useStore.getState().setSession(next);
}

const send = () => {
  const s = useStore.getState();
  if (!Live || !s.ready) return;
  const open = s.tasks.filter((t) => t.repeat || !t.done.length).map((t) => t.id);
  Live.syncReminders(JSON.stringify(reminders(s, PAINT)), open).catch((e) => console.warn('hatırlatmalar gönderilemedi', e));
};

/** Kökte bir kez çağrılır: oturumu ve hatırlatmaları cihazla eşler */
export function useLiveSync() {
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    if (!ready || !Live) return;
    pull();
    send();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = useStore.subscribe((a, b) => {
      if (a.tasks === b.tasks && a.kinds === b.kinds && a.settings === b.settings) return;
      clearTimeout(timer);
      timer = setTimeout(send, 400);
    });
    const sub = Live.addListener('onSession', (e) => {
      useStore.getState().setSession(parse(e.json));
      if (!e.json) pull();
    });
    const app = AppState.addEventListener('change', (s) => { if (s === 'active') { pull(); send(); } });
    return () => { off(); sub.remove(); app.remove(); clearTimeout(timer); };
  }, [ready]);
}

/** Saniyede bir yenilenen oturum. Yerel servis yoksa bitişi de burada yakalar. */
export function useSession() {
  const s = useStore((x) => x.session);
  const [now, setNow] = useState(() => Date.now());
  const running = !!s && s.since > 0;
  useEffect(() => {
    if (!s) return;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const n = Date.now();
      setNow(n);
      if (isOver(s, n)) {
        if (!Live) finish(s, n);
        // servis bitişi bildirmediyse (sistem kapatmış olabilir) kayıt buradan alınır
        else timer = setTimeout(pull, 1500);
        return;
      }
      // tam saniye sınırında uyanır, geri sayım atlamaz
      if (running) timer = setTimeout(tick, 1000 - (elapsed(s, n) % 1000) + 15);
    };
    timer = setTimeout(tick, 0);
    return () => clearTimeout(timer);
  }, [s, running]);
  return { s, now: s ? Math.max(now, s.since) : now };
}

export const liveStatus = (): LiveStatus | 'none' => (Live ? Live.status() : 'none');
export const openLiveSettings = (promotion: boolean) => Live?.openSettings(promotion);
/** Android 13+ bildirim izni; daha eskide izin kurulumla gelir */
export async function askNotifications(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  if (Number(Platform.Version) < 33) return true;
  const r = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}
