package com.planlay.widget

import android.app.Activity
import android.app.AlarmManager
import android.appwidget.AppWidgetHostView
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.view.View
import android.widget.FrameLayout
import android.widget.ListView
import android.widget.TextView
import androidx.test.core.app.ApplicationProvider
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File
import java.util.TimeZone

/** Widget'ın verisi, dokunuşları ve gerçek Android yerleşimiyle çizimi. Telefonun ana ekranının yerini tutmaz. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], application = android.app.Application::class, qualifiers = "w411dp-h891dp-xxhdpi")
class WidgetTest {
  private val c get() = ApplicationProvider.getApplicationContext<Context>()
  private val twin = JSONObject(File("../fixtures/ops.json").readText())
  private val now = 1798615500000L // 30 Aralık 2026 Çarşamba 10:25, İstanbul
  @Before fun zone() { TimeZone.setDefault(TimeZone.getTimeZone("Europe/Istanbul")) }

  private fun same(want: JSONArray, got: String) = assertEquals(want.objects().map { sort(it) }, JSONArray(got).objects().map { sort(it) })
  private fun sort(o: Any?): Any? = when (o) { is JSONObject -> o.keys().asSequence().sorted().associateWith { sort(o.get(it)) }; is JSONArray -> (0 until o.length()).map { sort(o.get(it)) }; else -> o }

  @Test fun `işlemler JS ikiziyle aynı`() {
    val ops = twin.getJSONArray("ops").objects()
    val once = ops.fold(twin.getJSONArray("lists").objects()) { l, op -> Lists.apply(l, op) }
    same(twin.getJSONArray("result"), JSONArray(once).toString())
    same(twin.getJSONArray("result"), JSONArray(ops.fold(once) { l, op -> Lists.apply(l, op) }).toString())
  }

  @Test fun `uygulamanın görmediği işlem eşlemede kaybolmaz`() {
    val lists = twin.getJSONArray("lists").toString()
    Lists.sync(c, lists, agenda(), 0)
    Lists.run(c, ListWidget.op("done", "a", "item" to "1", "on" to true))
    Lists.sync(c, lists, agenda(), 0) // uygulama henüz işlemedi
    assertTrue(Lists.all(c)!![0].items()[0].getBoolean("done"))
    assertEquals(1, JSONArray(Lists.ops(c, 0)).length())
    Lists.sync(c, lists, agenda(), 1) // işledi, sonra uygulamada geri açtı
    assertTrue(!Lists.all(c)!![0].items()[0].getBoolean("done"))
    Lists.settle(c, 1)
    assertEquals(0, JSONArray(Lists.ops(c, 0)).length())
    Lists.run(c, ListWidget.op("dropList", "b"))
    assertEquals(2L, JSONArray(Lists.ops(c, 1)).getJSONObject(0).getLong("seq"))
  }

  // ---- gerçek yerleşim
  private fun data(): String {
    fun it(id: String, name: String, cat: String = "", done: Boolean = false, vararg back: Int) = JSONObject().put("id", id).put("name", name).put("cat", cat).put("done", done).put("days", JSONArray(back.map { d -> Day.of(now, d) }))
    fun list(id: String, name: String, style: String, vararg i: JSONObject) = JSONObject().put("id", id).put("name", name).put("style", style).put("items", JSONArray(i.toList()))
    return JSONArray(listOf(
      list("a", "Market", "shop", it("1", "Pil"), it("2", "Süt", "Mutfak"), it("3", "Yumurta", "Mutfak", true), it("4", "Ekmek", "Mutfak"), it("5", "Şampuan", "Banyo"), it("6", "Çamaşır suyu", "Banyo", true)).put("cats", JSONArray(listOf("Mutfak", "Banyo", "İlaç"))),
      list("b", "İşler", "todo", it("7", "Kargoyu gönder"), it("8", "Taşınma için kutu bul, üst kata çıkar"), it("9", "Fatura öde", "", true), it("10", "Şule’yi ara")),
      list("c", "Alışkanlıklar", "track", it("11", "Su iç", "", false, 0, 1, 2, 4), it("12", "Kitap oku", "", false, 1, 2, 3), it("13", "Yürüyüş", "", false, 0, 3, 5)),
      list("d", "Film önerileri", "plain", it("14", "Kış Uykusu"), it("15", "Bir Zamanlar Anadolu’da"), it("16", "Uzak")),
      list("e", "Alışveriş", "shop"),
    )).toString()
  }
  /** Uygulamanın gönderdiği günler; src/lib/agenda.ts biçiminde */
  private fun agenda(track: Boolean = true, at: Long = now): String {
    fun it(id: String, name: String, start: Int?, dur: Int, kind: Int, done: Boolean = false) = JSONObject().put("i", id).put("n", name).put("s", start ?: JSONObject.NULL).put("d", dur).put("k", kind).put("x", done)
    val kinds = JSONArray(listOf(Triple("#2B3A67", "#93A3D9", "goz"), Triple("#12785A", "#57C7A0", "saat"), Triple("#B04A72", "#EA9ABB", "boynuz")).map { (a, b, m) -> JSONObject().put("c", a).put("n", b).put("m", m) })
    val today = JSONArray(listOf(it("t1", "Sabah notları", 540, 30, 0, true), it("t2", "Kira dekontunu yolla", 570, 0, 0), it("t3", "Diş hekimi, kontrol", 690, 45, 1), it("t4", "Bütçe toplantısı", 840, 90, 0), it("t5", "Annemi ara", null, 0, 2), it("t6", "Rapor taslağı", null, 60, 0)))
    return JSONObject().put("track", track).put("kinds", kinds).put("days", JSONObject().put(Day.of(at), today).put(Day.of(at, -1), JSONArray(listOf(it("t7", "Kargo", null, 15, 0))))).toString()
  }
  private val sizes = listOf("mini" to (160f to 74f), "kucuk" to (170f to 180f), "uzun" to (180f to 380f), "yatay" to (370f to 84f), "genis" to (370f to 190f), "buyuk" to (370f to 400f))

  private fun show(w: Float, h: Float, id: Int = 1) = host(w, h, Render.one(c, id, w, h, now))
  private fun today(w: Float, h: Float, at: Long = now) = host(w, h, TodayWidget.one(c, 9, w, h, at))
  private fun host(w: Float, h: Float, r: android.widget.RemoteViews): View {
    val d = c.resources.displayMetrics.density
    val host = AppWidgetHostView(c)
    val v = r.apply(c, host)
    host.addView(v)
    val wp = (w * d).toInt(); val hp = (h * d).toInt()
    v.layoutParams = FrameLayout.LayoutParams(wp, hp)
    host.setPadding(0, 0, 0, 0)
    repeat(2) { host.measure(View.MeasureSpec.makeMeasureSpec(wp, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(hp, View.MeasureSpec.EXACTLY)); host.layout(0, 0, wp, hp) }
    return host
  }
  private fun save(v: View, name: String) {
    val b = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
    val k = Canvas(b)
    // telefon köşeyi keser; yazılım çiziminde kesilmediğinden burada elle yapılır
    if (v is AppWidgetHostView) { val r = c.resources.getDimension(R.dimen.w_radius); k.clipPath(android.graphics.Path().apply { addRoundRect(0f, 0f, v.width.toFloat(), v.height.toFloat(), r, r, android.graphics.Path.Direction.CW) }) }
    v.draw(k)
    val f = File(System.getProperty("widget.out") ?: "build/widget", "$name.png")
    f.parentFile!!.mkdirs()
    f.outputStream().use { b.compress(Bitmap.CompressFormat.PNG, 100, it) }
  }
  private fun open(list: String, vararg p: Pair<String, Any>) = Lists.put(c, 1, JSONObject().put("cur", list).apply { p.forEach { put(it.first, it.second) } })

  @Test fun `bütün boylar ve tarzlar iki temada çizilir`() {
    for (night in listOf(false, true)) {
      RuntimeEnvironment.setQualifiers(if (night) "+night" else "+notnight")
      Lists.sync(c, data(), agenda(), 0)
      for ((size, wh) in sizes) {
        for (l in listOf("a", "b", "c", "d", "e")) {
          open(l)
          val v = show(wh.first, wh.second)
          save(v, "${if (night) "koyu" else "acik"}/$size-$l")
          if (size != "mini" && size != "yatay") assertTrue("$size $l satır yok", v.findViewById<ListView>(R.id.w_rows).childCount > 0)
        }
        open("a", "view" to "lists", "ask" to "b"); save(show(wh.first, wh.second), "${if (night) "koyu" else "acik"}/$size-listeler")
      }
    }
  }

  @Test fun `boyuta göre yerleşim seçilir`() {
    assertEquals(listOf(Shape.MINI, Shape.SMALL, Shape.TALL, Shape.FLAT, Shape.WIDE, Shape.LARGE), sizes.map { Shape.of(it.second.first, it.second.second) })
  }

  private fun words(v: View): List<String> = when (v) {
    is TextView -> if (v.visibility == View.VISIBLE) listOf(v.text.toString()) else emptyList()
    is android.view.ViewGroup -> (0 until v.childCount).flatMap { words(v.getChildAt(it)) }
    else -> emptyList()
  }
  private fun widget(of: Class<out android.appwidget.AppWidgetProvider> = ListWidget::class.java): Int {
    val m = AppWidgetManager.getInstance(c)
    val id = shadowOf(m).createWidget(of, R.layout.w_wait)
    shadowOf(m).addBoundWidget(id, android.appwidget.AppWidgetProviderInfo().apply { provider = ComponentName(c, of) })
    return id
  }
  /** Satıra gerçekten dokunur: listedeki görünüm, kalıp niyet ve alıcı */
  private fun press(host: View, row: Int, view: Int) {
    val list = host.findViewById<ListView>(R.id.w_rows)
    val item = list.getChildAt(row)
    val v = item.findViewById<View>(view)
    // satırın kendisini liste, içindeki düğmeleri kendileri karşılar
    if (v.parent === list || v === (item as? android.view.ViewGroup)?.getChildAt(0)) list.performItemClick(item, row, list.adapter.getItemId(row)) else v.performClick()
    shadowOf(android.os.Looper.getMainLooper()).idle()
  }

  @Test fun `satıra dokununca işaretlenir, uygulamaya haber gider`() {
    Lists.sync(c, data(), agenda(), 0)
    var told = 0
    ListWidget.listener = { told++ }
    open("a")
    press(show(180f, 380f), 0, R.id.w_row)
    assertTrue(Lists.all(c)!![0].items()[0].getBoolean("done"))
    assertEquals(1, told)
    // takipte bugünün işareti
    open("c")
    press(show(180f, 380f), 1, R.id.w_row)
    ListWidget.listener = null
    val days = Lists.all(c)!![2].items()[1].getJSONArray("days").strings()
    assertTrue(Day.of(now) in days)
    assertEquals(2, JSONArray(Lists.ops(c, 0)).length())
  }

  @Test fun `Temizle, silme sorusu, tarz ve boş bölüm`() {
    assertEquals(1, widget())
    Lists.sync(c, data(), agenda(), 0)
    open("a")
    var v = show(370f, 400f)
    assertTrue("2/6 alındı" in words(v))
    v.findViewById<View>(R.id.w_act).performClick(); shadowOf(android.os.Looper.getMainLooper()).idle()
    assertEquals(4, Lists.all(c)!![0].items().size)
    v = show(370f, 900f)
    val list = v.findViewById<ListView>(R.id.w_rows)
    val rows = (0 until list.childCount).map { list.getChildAt(it) }
    val drug = rows.indexOfFirst { it.findViewById<View>(R.id.w_serif)?.contentDescription == "İlaç" }
    press(v, drug, R.id.w_del)
    assertEquals(listOf("Mutfak", "Banyo"), Lists.catsOf(Lists.all(c)!![0]))
    press(show(370f, 900f), rows.size - 2, R.id.w_row) // boş bölüm gitti, son satır "Tarz"
    assertEquals("todo", Lists.all(c)!![0].getString("style"))
    assertEquals("Market", Lists.all(c)!![0].getString("name"))
    // liste seçimi: sor, vazgeç, sor, sil
    open("a", "view" to "lists")
    press(show(370f, 400f), 1, R.id.w_del)
    assertEquals("b", Lists.state(c, 1).getString("ask"))
    press(show(370f, 400f), 1, R.id.w_no)
    assertEquals(5, Lists.all(c)!!.size)
    press(show(370f, 400f), 1, R.id.w_del)
    press(show(370f, 400f), 1, R.id.w_yes)
    assertEquals(listOf("a", "c", "d", "e"), Lists.all(c)!!.map { it.getString("id") })
    press(show(370f, 400f), 1, R.id.w_row)
    assertEquals("c", Lists.state(c, 1).getString("cur"))
    assertEquals("", Lists.state(c, 1).getString("view"))
  }

  @Test fun `artı düğmesi uygulamadaki eklemeyi açar`() {
    assertEquals(1, widget())
    Lists.sync(c, data(), agenda(), 0)
    open("a")
    show(370f, 400f).findViewById<View>(R.id.w_plus).performClick()
    assertEquals("planlay://liste/a?yeni=1", shadowOf(c as android.app.Application).nextStartedActivity.dataString)
    press(show(370f, 900f), 1, R.id.w_row)
    assertEquals("planlay://liste/a?yeni=1&cat=Mutfak", shadowOf(c as android.app.Application).nextStartedActivity.dataString)
  }

  @Test fun `gece yarısı kurulur, takip günü değişir`() {
    val id = widget()
    Lists.sync(c, data(), agenda(), 0)
    assertTrue(id in ListWidget.ids(c))
    c.sendBroadcast(Intent(c, ListWidget::class.java).setAction(ListWidget.MIDNIGHT))
    shadowOf(android.os.Looper.getMainLooper()).idle()
    ListWidget().onReceive(c, Intent(ListWidget.MIDNIGHT))
    val alarm = shadowOf(c.getSystemService(AlarmManager::class.java)).scheduledAlarms.single()
    assertEquals(Day.midnight(System.currentTimeMillis()), alarm.triggerAtMs)
    assertEquals("2026-12-30", Day.of(now))
    assertEquals("2026-12-31", Day.of(Day.midnight(now)))
    assertEquals(listOf("Pe", "Cu", "Ct", "Pz", "Pt", "Sa", "Ça"), Day.week(now).map { Day.name(it) })
  }

  @Test fun `eklerken liste sorulur, uygulama hiç açılmadıysa bekleme yazısı çıkar`() {
    val id = widget()
    assertNotNull(show(370f, 400f).findViewById<View>(R.id.w_note))
    Lists.sync(c, data(), agenda(), 0)
    val a = Robolectric.buildActivity(PickActivity::class.java, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)).setup().get()
    assertEquals(Activity.RESULT_CANCELED, shadowOf(a).resultCode)
    val root = a.window.decorView
    save(root, "secim")
    fun find(v: View): View? = if (v.id == R.id.w_row && "İşler" in words(v)) v else (v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).firstNotNullOfOrNull { find(g.getChildAt(it)) } }
    find(root)!!.performClick()
    assertEquals(Activity.RESULT_OK, shadowOf(a).resultCode)
    assertEquals("b", Lists.state(c, id).getString("cur"))
    ListWidget().onDeleted(c, intArrayOf(id))
    assertEquals(0, Lists.state(c, id).length())
  }

  @Test fun `çok uzun liste sistemin taşıma sınırını aşmaz`() {
    val id = widget()
    val items = JSONArray((1..600).map { JSONObject().put("id", "i$it").put("name", "Uzunca bir satır adı $it").put("cat", "Bölüm ${it / 4}").put("done", it % 3 == 0).put("days", JSONArray()) })
    for (style in listOf("shop", "track")) {
      Lists.sync(c, JSONArray().put(JSONObject().put("id", "u").put("name", "Uzun").put("style", style).put("items", items)).toString(), agenda(), 0)
      val o = android.os.Bundle().apply { putParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES, ArrayList(listOf(android.util.SizeF(370f, 400f), android.util.SizeF(640f, 200f), android.util.SizeF(500f, 420f), android.util.SizeF(700f, 300f)))) }
      AppWidgetManager.getInstance(c).updateAppWidgetOptions(id, o)
      val bytes = Render.size(Render.widget(c, AppWidgetManager.getInstance(c), id))
      // Robolectric saydam resmi piksel başına 4 bayt yazar, cihaz 1; üst sınır buna göre
      assertTrue("$bytes", bytes < 4 * 500_000)
      Lists.put(c, id, JSONObject())
      assertTrue(Render.size(Render.one(c, id, 370f, 400f, max = 10)) < Render.size(Render.one(c, id, 370f, 400f, max = 40)))
    }
  }

  /** Liste kutusu görünürde olan satırları tutar; satırın bütün yazıları */
  private fun rows(v: View): List<List<String>> = v.findViewById<ListView>(R.id.w_rows).let { l -> (0 until l.childCount).map { words(l.getChildAt(it)).filter { w -> w.isNotEmpty() } } }
  private fun described(v: View): List<String> = listOfNotNull(v.contentDescription?.toString()) + ((v as? android.view.ViewGroup)?.let { g -> (0 until g.childCount).flatMap { described(g.getChildAt(it)) } } ?: emptyList())

  @Test fun `ekleme düğmesinde yalnız artı var, Düzenle yok, Temizle duruyor`() {
    Lists.sync(c, data(), agenda(), 0)
    for ((_, wh) in sizes) for (l in listOf("a", "b", "c", "d")) {
      open(l, "edit" to true) // 1.1.0'dan kalan durum da bir şey açmaz
      val v = show(wh.first, wh.second)
      assertTrue(v.findViewById<View>(R.id.w_plus) is android.widget.ImageView)
      assertTrue(words(v).none { it in listOf("Ekle", "Düzenle", "Bitti") })
      if (l == "a" && wh.second >= 380f) assertTrue("Temizle" in words(v))
    }
  }

  @Test fun `Bugün widget'ı bütün boylarda, iki temada`() {
    Lists.sync(c, data(), agenda(), 0)
    for (night in listOf(false, true)) {
      RuntimeEnvironment.setQualifiers(if (night) "+night" else "+notnight")
      for ((size, wh) in sizes) save(today(wh.first, wh.second), "${if (night) "koyu" else "acik"}/$size-bugun")
    }
  }

  @Test fun `Bugün'de sıradaki iş önde, geçen işaretli, takip kayıtları içeride`() {
    Lists.sync(c, data(), agenda(), 0)
    var v = today(370f, 900f)
    var r = rows(v)
    // 10:25: süresiz 09:30 işi geçti, sıradaki 11:30
    assertEquals(listOf("Sıradaki, 45 dk", "Diş hekimi, kontrol"), r[0])
    assertEquals(listOf("09:30", "Kira dekontunu yolla", "Süresiz, saati geçti"), r[1])
    assertEquals(listOf("14:00", "Bütçe toplantısı", "1 sa 30 dk"), r[2])
    assertTrue(r.any { it == listOf("Kitap oku", "Alışkanlıklar, 3 gündür") })
    assertTrue(r.indexOfFirst { "Sabah notları" in it } > r.indexOfFirst { "Rapor taslağı" in it }) // bitenler sonda
    assertTrue("6 iş" in described(v))
    // 11:40: iş sürüyor
    v = today(370f, 900f, Day.at(now, 700))
    assertEquals("Şimdi, bitiş 12:15", rows(v)[0][0])
    // ayar kapalıyken takip yok
    Lists.sync(c, data(), agenda(false), 0)
    r = rows(today(370f, 900f))
    assertTrue(r.none { "Kitap oku" in it })
    assertTrue("5 iş" in described(today(370f, 900f)))
    // ertesi gün kendi işlerini gösterir, hazırlanmamış gün uygulamayı ister
    assertEquals("Kargo", rows(today(370f, 400f, now + 86_400_000L))[0][0])
    assertNotNull(today(370f, 400f, now + 40 * 86_400_000L).findViewById<View>(R.id.w_note))
  }

  @Test fun `Bugün'deki işaret günlüğe yazılır, takip işareti tek veridir`() {
    val real = System.currentTimeMillis()
    Lists.sync(c, data(), agenda(at = real), 0)
    val v = host(370f, 900f, TodayWidget.one(c, widget(TodayWidget::class.java), 370f, 900f, Day.at(real, 625)))
    var told = 0
    ListWidget.listener = { told++ }
    val i = rows(v).indexOfFirst { "Annemi ara" in it }
    press(v, i, R.id.w_row)
    press(v, rows(v).indexOfFirst { "Kitap oku" in it }, R.id.w_row)
    ListWidget.listener = null
    assertEquals(2, told)
    val ops = JSONArray(Lists.ops(c, 0)).objects()
    assertEquals(listOf("task", "day"), ops.map { it.getString("t") })
    assertEquals("t5", ops[0].getString("item")); assertEquals(Day.of(real), ops[0].getString("day"))
    assertTrue(Today.of(c, real)!!.all.first { it.id == "t5" }.done)
    // liste widget'ı da aynı kaydı görür
    assertTrue(Day.of(real) in Lists.all(c)!![2].items()[1].getJSONArray("days").strings())
    // uygulama görmeden yeni hâl gelirse işaret durur, gördükten sonra uygulamanınki geçer
    Lists.sync(c, data(), agenda(at = real), 0)
    assertTrue(Today.of(c, real)!!.all.first { it.id == "t5" }.done)
    Lists.sync(c, data(), agenda(at = real), 2)
    assertTrue(!Today.of(c, real)!!.all.first { it.id == "t5" }.done)
  }

  @Test fun `Bugün'ün artısı bugüne iş açar, saati gelince yenilenir`() {
    Lists.sync(c, data(), agenda(), 0)
    today(370f, 190f).findViewById<View>(R.id.w_plus).performClick()
    assertEquals("planlay://ekle?day=2026-12-30", shadowOf(c as android.app.Application).nextStartedActivity.dataString)
    val m = shadowOf(c.getSystemService(AlarmManager::class.java))
    TodayWidget.arm(c, now)
    assertEquals(Day.at(now, 690), m.scheduledAlarms.single().triggerAtMs) // 11:30
    TodayWidget.arm(c, Day.at(now, 1000))
    assertEquals(Day.midnight(now), m.scheduledAlarms.single().triggerAtMs)
  }

  /** Eski Android'de kaydırılan liste uyum katmanının servisinden gelir */
  @Test @Config(sdk = [28]) fun `Android 9'da da kurulur`() {
    val id = widget()
    Lists.sync(c, data(), agenda(), 0)
    Lists.put(c, id, JSONObject().put("cur", "a"))
    assertNotNull(Render.widget(c, AppWidgetManager.getInstance(c), id).apply(c, FrameLayout(c)))
    assertNotNull(TodayWidget.one(c, 9, 370f, 400f, now).apply(c, FrameLayout(c)))
    assertTrue(Color.alpha(c.getColor(R.color.w_bg)) == 255)
  }
}
