import { NativeModule, requireOptionalNativeModule } from 'expo';

type Events = { onOps: () => void };

export declare class WidgetModule extends NativeModule<Events> {
  /** Listelerin ve önümüzdeki günlerin son hâli; seen: uygulamanın işlediği son widget işlemi */
  sync(lists: string, agenda: string, seen: number): Promise<void>;
  /** Diske yazıldığı kesin olan işlemler günlükten düşer */
  settle(seq: number): void;
  /** after'dan sonraki widget işlemleri */
  ops(after: number): string;
}

/** Yalnız Android'de var; web'de ve iOS'ta null döner */
export default requireOptionalNativeModule<WidgetModule>('ListWidget');
