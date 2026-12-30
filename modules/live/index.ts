import { NativeModule, requireOptionalNativeModule } from 'expo';

type Events = { onSession: (e: { json: string | null }) => void };

export type LiveStatus = 'live' | 'off' | 'old' | 'blocked';

export declare class LiveModule extends NativeModule<Events> {
  start(session: string): void;
  command(name: 'pause' | 'resume' | 'skip' | 'extend' | 'stop'): void;
  getSession(): string | null;
  drainLog(): string;
  syncReminders(list: string, openTaskIds: string[]): Promise<void>;
  status(): LiveStatus;
  openSettings(promotion: boolean): void;
}

/** Yalnız Android'de var; web'de ve iOS'ta null döner */
export default requireOptionalNativeModule<LiveModule>('Live');
