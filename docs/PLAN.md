# Planlay: fikir, kararlar ve yapılacaklar

Kişisel asistan gibi davranan günlük, haftalık, aylık ve yıllık planlayıcı. Pomodoro ve canlı bildirim içerir.
Çıkış noktası liste widget'ıydı (alışveriş, yapılacaklar, takip, düz liste); tasarım ona bağlı değil.

Durum işaretleri: `[x]` yazıldı ve denendi, `[~]` yazıldı ama gerçek telefonda denenmedi, `[ ]` yapılacak.
Ekranlar web çıktısında, dokunma ve sürüklemeyle denendi. Bildirim ve widget modülleri Robolectric ile (Android 9 ve 16) denendi.
İkisi de telefonda henüz denenmedi; titreşim, klavye, canlı bildirimin görünüşü ve pil tasarrufu ancak orada görülür.

## Ana fikir: zaman dokunan bir kilimdir

Her gün bir ilmek, her yıl bir kilim. Benzetme görselde kalır; düğmelerde düz sözcükler kullanılır (Odak, Mola, Bitir).

İlham: Blockit (Google Play, com.hypenet.focused). Alınan his: fiziksel kadran, blok rakamlar, kaydırarak başlatma,
günlerin birikmesi. Alınmayan: gri-turuncu renkleri, piksel rakamları ve kule. Bunların yerine kilim dili var.

**Tasarım: İnce dokuma** (30 Aralık 2026'da üç yön arasından seçildi). Sayfa bir kitap sayfası, kilim onun kenarı.

- **Bordür:** her sayfanın solunda ince dokuma şerit; sayfayla birlikte kayar. Desenler `src/lib/motif.ts`, çizimler `src/ui/Kilim.tsx`.
- **Yazı:** başlık, cümle ve saat Fraunces; gerisi Familjen Grotesk. Fraunces'in rakamları eşit enli olmadığından saatte her rakam kendi kutusunda durur.
- **Renkler:** `src/theme.ts`. Zemin sıcak kırık beyaz `#F3EADA`, koyu temada kahve siyahı `#1C1512`; tam beyaz kullanılmaz. Vurgu kökboya. Koyu temada dokuma iplikleri kısıktır, kenar parlamaz.
- **Düğmeler:** dolu düğme ekranda bir tanedir, öbürleri altı çizili yazıdır; dokunma alanı en az 48.
- **Türler:** 11 hazır tür; kullanıcı ekler, düzenler, siler (`src/lib/kinds.ts`, `/tur`). Tür = ad + 12 iplik renginden biri + 9 motiften biri. Renkler birbirine yaklaşınca motif ayırır. Silinen türün işleri, hedefleri ve kayıtları seçilen türe geçer, geri alınabilir.

## Ekranlar

Alt çubuk: Bugün, Plan, Odak, Listeler ve ekleme düğmesi. Rotalar `src/app/` altında (Expo Router).

- [x] **Bugün:** asistanın cümlesi, şimdiki iş, öneriler, günün kalanı, sepet (tarihsiz işler), takip listelerinin bugünkü satırları.
- [x] **Plan**, dört yakınlık. İki parmakla kısıp açınca parmağı izleyen geçişle (sütun güne, satır haftaya, ilmek ay gözüne açılır), sekme ya da dokunuşla aynı geçişle:
  - Gün: saat çizgisi, süreyle orantılı bloklar, basılı tutup sürükleyerek taşıma (15 dk adım). Boş saate dokununca o saate iş eklenir.
  - Hafta: 7 dikey şerit; güne dokununca o güne yaklaşır. Haftanın hedefleri.
  - Ay: her gün bir göz; baskın türün rengi, bitirme oranı kadar dolu. Ayın hedefleri.
  - Yıl: 12 satır (ay) x 31 sütun (gün) kilim; gelecek günler çıplak iplik. Yılın hedefleri.
- [x] **Odak:** tek ana ayar bir turun süresidir; sayı da kumaş da onu gösterir. Kumaşın kenarı çekilir ya da − + ile ayarlanır, tur ve mola ayrı durur ve bozulmaz.
  Tezgâhın boyu sabit süredir (60 dk, uzun turda 120), kenar parmağın altında kalır. Başlamadan önce kumaş soluktur; başlayınca her dakika bir sıra dokunur, ardından mola kuşağı gelir.
  Hazır ayarlar: 25/5 x4 (ayarlardan değişir), 50/10 x2, tek 15, işin süresi kadar. Bitişte özet.
- [x] **Listeler:** dört tarz (alışveriş, yapılacaklar, takip, düz). "süt, ekmek #mutfak" yazınca bölüme girer; aynı ürünün bölümü hatırlanır. Takip son 7 günü gösterir.
- [x] **Ekleme penceresi:** cümle yazılır, anlaşılan gün, saat, süre tür ve tekrar anında gösterilir ve aynı ekranda düzeltilir. Çakışan iş söylenir.
- [x] **Tekrar** (`src/lib/repeat.ts`): N günde, haftada, ayda, yılda bir; haftanın birden çok günü; ayın günü ya da "ilk pazartesi"; bitiş yok, tarihle ya da sayıyla. Cümleden okunur ("iki günde bir", "her ayın 5'i") ya da elle kurulur, düz cümleyle geri söylenir. 31 çekmeyen ayda son güne düşer.
- [~] **Ana ekran widget'ı** (`modules/widget`, `src/widget.ts`): Listeler ile ortak veri, dört tarz, altı boy; Robolectric ile denendi.
- [x] **Ayarlar ve ilk açılış:** ad, gün başı ve sonu, pomodoro süreleri, özet saatleri, tema, bildirim izni.

## Asistan

Cihazda çalışan kurallar (`src/lib/assistant.ts`, `plan.ts`); yapay zekâ servisi ve internet gerekmez. Hepsi önerir, kendiliğinden bir şey değiştirmez; yaptıkları geri alınabilir.

- [x] Türkçe cümleden iş çıkarma: `src/lib/parse.ts`
- [x] "Günümü planla": saatsiz işleri boşluklara yerleştirir, önce öneri gösterir.
- [x] Dünden kalanları bugüne alma önerisi.
- [x] Boşluğa sığan iş önerisi ("40 dk boşluğun var, Fatura sığar").
- [x] Fazla dolu gün uyarısı ve sığmayanı yarına kaydırma önerisi.
- [x] Hedefin gerisinde kalınca hatırlatma; en verimli saatler (son 28 günde en az 5 oturum) ve haftalık karşılaştırma.
- [x] Hedef zinciri: hafta hedefi aya, ay hedefi yıla bağlanır; bağlı işler bitince hepsi ilerler.

## Bildirimler (`modules/live`, Kotlin)

- [~] Ön plan servisi, duraklat, devam, geç, +5 dk, bitir.
- [~] Android 16+ canlı bildirim: ProgressStyle, geri sayım, promoted ongoing. Eski sürümde sıradan ilerleme çubuğu.
- [~] Odak/mola geçiş uyarısı, bitiş bildirimi, uygulama kapalıyken biten oturumun kaydı.
- [~] Hatırlatmalar: "Başla", "10 dk sonra", yeniden başlatmadan sonra alarmları kurma.
- [~] JS bağlantısı (`src/live.ts`): izin isteme, her değişiklikte hatırlatma listesini gönderme (14 gün), `planlay://bugun` ve `planlay://odak`.
- [~] Sabah özeti ve akşam kapanışı metinleri (7 gün ileriye kurulur, uygulama açıldıkça yenilenir).

Kararlar:
- Oturum durumu sayaçla değil saatten hesaplanır. Hesap `Session.kt` ve `src/lib/session.ts` içinde ikizdir; birlikte değişmeli.
- Kullanıcının kaydırıp attığı canlı bildirim geri getirilmez.
- Plan saati gelince canlı bildirim değil sıradan hatırlatma çıkar; canlı bildirim kullanıcı başlatınca açılır (Android kuralı).
- Önce Android. iOS Live Activities kapsam dışı.

## Teknik

Expo SDK 58, React Native 0.88, TypeScript. Kurulu: Expo Router, Reanimated, Gesture Handler, SVG, AsyncStorage, Zustand.
Veriler yalnız telefonda durur (AsyncStorage, `src/store.ts`). Kayıt biçimi sürümlüdür; 1.0.0 kayıtlarını `src/lib/migrate.ts` taşır.
Plan görünümleri ile geçiş sahneleri aynı ölçüleri kullanır (`src/lib/grid.ts`); biri değişirse öbürü de değişir.
`android/` klasörü üretilir (`npx expo prebuild -p android`), repoya girmez.
Denetim: `npm run typecheck`, `npm run lint`, `npm test`. Kotlin testleri: `android/` içinde `./gradlew :live:testDebugUnitTest` (test Java 21 ister).

## Logo

P harfi; karnında basamaklı kilim gözü, sapında mekik ucu. Şekli 1.0.0'dan beri aynı, renkleri İnce dokuma ipliklerinden. `design/logo.js` bütün simgeleri üretir;
denenen öbür üç yön de aynı dosyada durur.

## Bilinen sorunlar

- `org.jetbrains.kotlin.jvm:2.2.0` "bulunamadı" hatası: eklenti yerinde duruyor. Bulut derleme ortamına Maven Central 429 (çok istek) dönüyor,
  Gradle de bunu "bulunamadı" diye gösteriyor. Google'ın resmî Central aynası kullanılınca geçiyor. Kendi bilgisayarında bu ayara gerek olmamalı.
- Derleme JDK 17 de ister (React Native eklentisi için).
- `docs.expo.dev` ve `api.foojay.io` bulut ortamından açılmıyor.
