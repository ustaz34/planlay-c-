# Planlay: fikir, kararlar ve yapılacaklar

Kişisel asistan gibi davranan günlük, haftalık, aylık ve yıllık planlayıcı. Pomodoro ve canlı bildirim içerir.
Çıkış noktası liste widget'ıydı (alışveriş, yapılacaklar, takip, düz liste); tasarım ona bağlı değil.

Durum işaretleri: `[x]` yazıldı, `[ ]` yapılacak. "Yazıldı", denendi demek değildir; bkz. Bilinen sorunlar.

## Ana fikir: zaman dokunan bir kilimdir

Her gün bir ilmek, her yıl bir kilim. Benzetme görselde kalır; düğmelerde düz sözcükler kullanılır (Odak, Mola, Bitir).

İlham: Blockit (Google Play, com.hypenet.focused). Alınan his: fiziksel kadran, blok rakamlar, kaydırarak başlatma,
günlerin birikmesi. Alınmayan: gri-turuncu renkleri, piksel rakamları ve kule. Bunların yerine kilim dili var.

- **Rakamlar:** 5x7 ızgarada kare ve yarım üçgenlerden kilim rakamları. Rakam değişince satırları mekik gibi sağdan soldan girer.
- **Renkler:** açık zemin `#E7E9F2`, çivit `#23266B` / `#1B1D4D`, kökboya `#D3214B`, safran `#F2B705`, yeşil `#0E8A6A`, mavi `#5B8DEF`. Koyu temada zemin `#11122B`, panel `#1C1E42`.
- **Yazı tipi:** Familjen Grotesk.

## Ekranlar

Alt çubuk: Bugün, Plan, Odak, Listeler ve ekleme düğmesi.

- [ ] **Bugün:** asistanın cümlesi, şimdiki iş, öneriler, günün kalanı, sepet (tarihsiz işler), takip listelerinin bugünkü satırları.
- [ ] **Plan**, dört yakınlık arasında geçişli:
  - Gün: saat çizgisi, süreyle orantılı bloklar, basılı tutup sürükleyerek taşıma.
  - Hafta: 7 dikey şerit; güne dokununca o güne yaklaşır. Haftanın hedefleri.
  - Ay: her gün bir motif; baskın türün rengi, bitirme oranı kadar dolu. Ayın hedefleri.
  - Yıl: 12 satır (ay) x 31 sütun (gün) kilim; gelecek günler çıplak iplik. Yılın hedefleri.
- [ ] **Odak:** süre, kumaşı aşağı çekerek kurulur (her sıra 5 dk, titreşimli). Mekik kaydırılarak başlatılır.
  Oturum ilerledikçe kilim sıra sıra dokunur. Hazır ayarlar: 25/5 x4, 50/10 x2, tek 15, serbest. Bitişte özet.
- [ ] **Listeler:** widget'taki dört tarz. "süt #mutfak" yazınca kategoriye girer. Takip tarzı son 7 günü gösterir.
- [ ] **Ekleme penceresi:** cümle yazılır, anlaşılan gün, saat, süre ve tür anında gösterilir ve düzeltilebilir.
- [ ] **Ayarlar ve ilk açılış:** ad, gün başı ve sonu, pomodoro süreleri, özet saatleri, tema, bildirim izni.

## Asistan

Cihazda çalışan kurallar; yapay zekâ servisi ve internet gerekmez.

- [x] Türkçe cümleden iş çıkarma: `src/lib/parse.ts`
- [ ] "Günümü planla": saatsiz işleri boşluklara yerleştirir, önce öneri gösterir, geri alınabilir.
- [ ] Dünden kalanları bugüne alma önerisi.
- [ ] Boşluğa sığan iş önerisi ("40 dk boşluğun var, Fatura sığar").
- [ ] Fazla dolu gün uyarısı ve bir kısmını yarına kaydırma önerisi.
- [ ] Hedefin gerisinde kalınca hatırlatma; en verimli saatler gibi haftalık gözlemler.
- [ ] Hedef zinciri: yıl, ay ve hafta hedefleri; bağlı işler bitince hedef ilerler.

## Bildirimler (`modules/live`, Kotlin)

- [x] Ön plan servisi, duraklat, devam, geç, +5 dk, bitir.
- [x] Android 16+ canlı bildirim: ProgressStyle, geri sayım, promoted ongoing. Eski sürümde sıradan ilerleme çubuğu.
- [x] Odak/mola geçiş uyarısı, bitiş bildirimi, uygulama kapalıyken biten oturumun kaydı.
- [x] Hatırlatma altyapısı: "Başla", "10 dk sonra", yeniden başlatmadan sonra alarmları kurma.
- [ ] JS tarafının bağlanması: izin isteme, hatırlatma listesini gönderme, `planlay://` bağlantıları.
- [ ] Sabah özeti ve akşam kapanışı metinleri.

Kararlar:
- Oturum durumu sayaçla değil saatten hesaplanır. Hesap `Session.kt` ve `src/lib/session.ts` içinde ikizdir; birlikte değişmeli.
- Kullanıcının kaydırıp attığı canlı bildirim geri getirilmez.
- Plan saati gelince canlı bildirim değil sıradan hatırlatma çıkar; canlı bildirim kullanıcı başlatınca açılır (Android kuralı).
- Önce Android. iOS Live Activities kapsam dışı.

## Teknik

Expo SDK 58, React Native 0.88, TypeScript. Kurulu: Reanimated, Gesture Handler, SVG, AsyncStorage, Zustand.
`android/` klasörü üretilir (`npx expo prebuild -p android`), repoya girmez.

## Bilinen sorunlar

- İlk Android derlemesi durdu: `org.jetbrains.kotlin.jvm:2.2.0` Gradle eklentisi bulunamadı. Neden henüz araştırılmadı.
  Kotlin kodu bu yüzden hiç derlenmedi, bildirimler denenmedi.
- `parse.ts` ve `session.ts` yalnız tip kontrolünden geçti; testleri yok.

## Sıra

1. Android derlemesini düzelt, Kotlin modülünü derle.
2. `parse`, `session` ve `dates` için testler.
3. Veri deposu ve asistan mantığı.
4. Tema, kilim rakamları, alt çubuk; sonra Bugün, Plan, Odak, Listeler, ekleme, ayarlar.
5. Bildirimleri bağla, emülatörde veya telefonda dene.
6. Simge, açılış ekranı, kurulabilir APK.
