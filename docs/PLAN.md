# Planlay: fikir, kararlar ve yapılacaklar

Kişisel asistan gibi davranan günlük, haftalık, aylık ve yıllık planlayıcı. Pomodoro ve canlı bildirim içerir.
Çıkış noktası liste widget'ıydı (alışveriş, yapılacaklar, takip, düz liste); tasarım ona bağlı değil.

Durum işaretleri: `[x]` yazıldı ve denendi, `[~]` yazıldı ama gerçek telefonda denenmedi, `[ ]` yapılacak.
Ekranlar web çıktısında, dokunma ve sürüklemeyle denendi. Bildirim modülü Robolectric ile (Android 9 ve 16) denendi.
İkisi de telefonda henüz denenmedi; titreşim, klavye, canlı bildirimin görünüşü ve pil tasarrufu ancak orada görülür.

## Ana fikir: zaman dokunan bir kilimdir

Her gün bir ilmek, her yıl bir kilim. Benzetme görselde kalır; düğmelerde düz sözcükler kullanılır (Odak, Mola, Bitir).

İlham: Blockit (Google Play, com.hypenet.focused). Alınan his: fiziksel kadran, blok rakamlar, kaydırarak başlatma,
günlerin birikmesi. Alınmayan: gri-turuncu renkleri, piksel rakamları ve kule. Bunların yerine kilim dili var.

- **Rakamlar:** 5x7 ızgarada kare ve yarım üçgenlerden kilim rakamları. Rakam değişince satırları mekik gibi sağdan soldan girer.
- **Renkler:** açık zemin `#E7E9F2`, çivit `#23266B` / `#1B1D4D`, kökboya `#D3214B`, safran `#F2B705`, yeşil `#0E8A6A`, mavi `#5B8DEF`. Koyu temada zemin `#11122B`, panel `#1C1E42`.
- **Yazı tipi:** Familjen Grotesk.

## Ekranlar

Alt çubuk: Bugün, Plan, Odak, Listeler ve ekleme düğmesi. Rotalar `src/app/` altında (Expo Router).

- [x] **Bugün:** asistanın cümlesi, şimdiki iş, öneriler, günün kalanı, sepet (tarihsiz işler), takip listelerinin bugünkü satırları.
- [x] **Plan**, dört yakınlık arasında geçişli:
  - Gün: saat çizgisi, süreyle orantılı bloklar, basılı tutup sürükleyerek taşıma (15 dk adım). Boş saate dokununca o saate iş eklenir.
  - Hafta: 7 dikey şerit; güne dokununca o güne yaklaşır. Haftanın hedefleri.
  - Ay: her gün bir göz; baskın türün rengi, bitirme oranı kadar dolu. Ayın hedefleri.
  - Yıl: 12 satır (ay) x 31 sütun (gün) kilim; gelecek günler çıplak iplik. Yılın hedefleri.
- [x] **Odak:** süre, kumaşı aşağı çekerek kurulur (her sıra 5 dk, titreşimli). Mekik kaydırılarak başlatılır.
  Oturum ilerledikçe kilim sıra sıra dokunur. Hazır ayarlar: 25/5 x4 (ayarlardan değişir), 50/10 x2, tek 15, serbest. Bitişte özet.
- [x] **Listeler:** dört tarz (alışveriş, yapılacaklar, takip, düz). "süt, ekmek #mutfak" yazınca bölüme girer; aynı ürünün bölümü hatırlanır. Takip son 7 günü gösterir.
- [x] **Ekleme penceresi:** cümle yazılır, anlaşılan gün, saat, süre ve tür anında gösterilir ve düzeltilebilir. Çakışan iş söylenir.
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
Veriler yalnız telefonda durur (AsyncStorage, `src/store.ts`).
`android/` klasörü üretilir (`npx expo prebuild -p android`), repoya girmez.
Denetim: `npm run typecheck`, `npm run lint`, `npm test`. Kotlin testleri: `android/` içinde `./gradlew :live:testDebugUnitTest` (test Java 21 ister).

## Logo

P harfi; karnında basamaklı kilim gözü, sapında mekik ucu. Rakamlarla aynı ızgara dili. `design/logo.js` bütün simgeleri üretir;
denenen öbür üç yön de aynı dosyada durur.

## Bilinen sorunlar

- `org.jetbrains.kotlin.jvm:2.2.0` "bulunamadı" hatası: eklenti yerinde duruyor. Bulut derleme ortamına Maven Central 429 (çok istek) dönüyor,
  Gradle de bunu "bulunamadı" diye gösteriyor. Google'ın resmî Central aynası kullanılınca geçiyor. Kendi bilgisayarında bu ayara gerek olmamalı.
- Derleme JDK 17 de ister (React Native eklentisi için).
- `docs.expo.dev` ve `api.foojay.io` bulut ortamından açılmıyor.
