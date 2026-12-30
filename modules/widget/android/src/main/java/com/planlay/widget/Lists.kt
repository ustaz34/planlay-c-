package com.planlay.widget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

internal fun JSONArray.objects(): List<JSONObject> = (0 until length()).map { getJSONObject(it) }
internal fun JSONArray.strings(): List<String> = (0 until length()).map { getString(it) }
internal fun JSONObject.items() = getJSONArray("items").objects()

/** Listelerin cihazdaki kopyası ve widget işlemlerinin günlüğü. Uygulama kapalıyken de buradan okunur, buraya yazılır. */
object Lists {
  private const val FILE = "planlay_lists"
  private fun prefs(c: Context) = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  /** null: uygulama yeni sürümle henüz hiç açılmadı */
  fun all(c: Context): List<JSONObject>? = prefs(c).getString("lists", null)?.let { JSONArray(it).objects() }
  private fun log(c: Context) = JSONArray(prefs(c).getString("ops", "[]")).objects()
  private fun text(l: List<JSONObject>) = JSONArray(l).toString()

  /** Uygulamadan gelen hâl. Uygulamanın görmediği widget işlemleri üstüne yeniden uygulanır, kaybolmaz. */
  @Synchronized fun sync(c: Context, lists: String, agenda: String, seen: Long) {
    val fresh = log(c).filter { it.getLong("seq") > seen }
    val next = fresh.fold(JSONArray(lists).objects()) { l, op -> apply(l, op) }
    val days = JSONObject(agenda).also { a -> fresh.forEach { tick(a, it) } }
    prefs(c).edit().putString("lists", text(next)).putString("agenda", days.toString()).commit()
  }
  /** Uygulamanın hazırladığı günler (src/lib/agenda.ts); null: yeni sürüm henüz açılmadı */
  fun agenda(c: Context): JSONObject? = prefs(c).getString("agenda", null)?.let { JSONObject(it) }
  /** Bugün widget'ında işaretlenen iş */
  private fun tick(agenda: JSONObject, op: JSONObject) {
    if (op.getString("t") != "task") return
    agenda.getJSONObject("days").optJSONArray(op.getString("day"))?.objects()?.find { it.getString("i") == op.getString("item") }?.put("x", op.getBoolean("on"))
  }
  @Synchronized fun settle(c: Context, seq: Long) { prefs(c).edit().putString("ops", text(log(c).filter { it.getLong("seq") > seq })).commit() }
  @Synchronized fun ops(c: Context, after: Long): String = text(log(c).filter { it.getLong("seq") > after })

  @Synchronized fun run(c: Context, op: JSONObject) {
    val lists = all(c) ?: return
    val seq = prefs(c).getLong("seq", 0) + 1
    op.put("seq", seq)
    val e = prefs(c).edit().putLong("seq", seq).putString("ops", text(log(c) + op)).putString("lists", text(apply(lists, op)))
    if (op.getString("t") == "task") agenda(c)?.let { tick(it, op); e.putString("agenda", it.toString()) }
    e.commit()
  }

  fun catsOf(l: JSONObject): List<String> =
    ((l.optJSONArray("cats")?.strings() ?: emptyList()) + l.items().map { it.optString("cat") }).distinct().filter { it.isNotEmpty() }

  /** src/lib/listops.ts ile ikizdir */
  fun apply(lists: List<JSONObject>, op: JSONObject): List<JSONObject> {
    val id = op.getString("list")
    if (op.getString("t") == "dropList") return lists.filter { it.getString("id") != id }
    return lists.map { if (it.getString("id") == id) one(it, op) else it }
  }

  private fun one(old: JSONObject, op: JSONObject): JSONObject {
    val l = JSONObject(old.toString())
    val items = l.items()
    fun keep(test: (JSONObject) -> Boolean) = l.put("cats", JSONArray(catsOf(l))).put("items", JSONArray(items.filter(test)))
    fun edit(f: (JSONObject) -> Unit) { items.find { it.getString("id") == op.getString("item") }?.let(f) }
    when (op.getString("t")) {
      "done" -> edit { it.put("done", op.getBoolean("on")) }
      "day" -> edit {
        val days = it.getJSONArray("days").strings()
        val day = op.getString("day")
        it.put("days", JSONArray(if (!op.getBoolean("on")) days - day else if (day in days) days else days + day))
      }
      "drop" -> keep { it.getString("id") != op.getString("item") }
      "clear" -> { val gone = op.getJSONArray("items").strings(); keep { !(it.getString("id") in gone && it.getBoolean("done")) } }
      "style" -> l.put("style", op.getString("style")).put("name", op.getString("name"))
      "dropCat" -> if (items.none { it.optString("cat") == op.getString("cat") }) l.put("cats", JSONArray((l.optJSONArray("cats")?.strings() ?: emptyList()) - op.getString("cat")))
    }
    return l
  }

  // ---- widget başına durum: açık liste, liste seçimi görünümü, silme sorusu
  fun state(c: Context, id: Int): JSONObject = JSONObject(prefs(c).getString("w$id", "{}")!!)
  fun put(c: Context, id: Int, s: JSONObject) { prefs(c).edit().putString("w$id", s.toString()).commit() }
  fun drop(c: Context, ids: IntArray) { prefs(c).edit().apply { ids.forEach { remove("w$it") } }.commit() }
}

/** Günler "2026-12-30" biçimindedir */
object Day {
  private fun fmt() = SimpleDateFormat("yyyy-MM-dd", Locale.ROOT)
  fun of(now: Long, back: Int = 0): String = fmt().format(Calendar.getInstance().apply { timeInMillis = now; add(Calendar.DAY_OF_MONTH, -back) }.time)
  /** Eskiden bugüne son yedi gün */
  fun week(now: Long) = (6 downTo 0).map { of(now, it) }
  private val NAMES = arrayOf("Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct")
  fun name(day: String): String = NAMES[Calendar.getInstance().apply { time = fmt().parse(day) ?: Date() }.get(Calendar.DAY_OF_WEEK) - 1]
  private val MONTHS = arrayOf("Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık")
  private fun cal(now: Long) = Calendar.getInstance().apply { timeInMillis = now }
  /** 30 Aralık */
  fun date(now: Long) = cal(now).let { "${it.get(Calendar.DAY_OF_MONTH)} ${MONTHS[it.get(Calendar.MONTH)]}" }
  /** Gece yarısından dakika */
  fun min(now: Long) = cal(now).let { it.get(Calendar.HOUR_OF_DAY) * 60 + it.get(Calendar.MINUTE) }
  /** Aynı günün verilen dakikası */
  fun at(now: Long, min: Int): Long = cal(now).apply { set(Calendar.HOUR_OF_DAY, min / 60); set(Calendar.MINUTE, min % 60); set(Calendar.SECOND, 1); set(Calendar.MILLISECOND, 0) }.timeInMillis
  fun clock(min: Int) = "%02d:%02d".format(Locale.ROOT, min / 60 % 24, min % 60)
  fun len(min: Int) = if (min == 0) "Süresiz" else listOfNotNull(if (min >= 60) "${min / 60} sa" else null, if (min % 60 > 0) "${min % 60} dk" else null).joinToString(" ")
  fun midnight(now: Long): Long = Calendar.getInstance().apply {
    timeInMillis = now; add(Calendar.DAY_OF_MONTH, 1)
    set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 1); set(Calendar.MILLISECOND, 0)
  }.timeInMillis
}

/** Tarzların sözcükleri; ilk widget'taki gibi */
enum class Style(val key: String, val title: String, val word: String, val said: String, val all: String, val item: String, val first: String, val icon: Int) {
  SHOP("shop", "Alışveriş", "eksik", "alındı", "Hepsi alındı", "ürün", "+ ile ilk ürünü ekle", R.drawable.w_shop),
  TODO("todo", "Yapılacaklar", "görev", "bitti", "Hepsi bitti", "görev", "+ ile ilk görevi ekle", R.drawable.w_todo),
  TRACK("track", "Takip", "kaldı", "bugün", "Bugün tamam", "kayıt", "+ ile ilk kaydı ekle", R.drawable.w_track),
  PLAIN("plain", "Düz liste", "satır", "", "", "satır", "+ ile ilk satırı ekle", R.drawable.w_plain);

  /** Bitenler temizlenmez; satırlar uygulamada silinir */
  val keeps get() = this == TRACK || this == PLAIN
  fun done(item: JSONObject, day: String) = when (this) {
    PLAIN -> false
    TRACK -> day in item.getJSONArray("days").strings()
    else -> item.getBoolean("done")
  }
  companion object {
    fun of(l: JSONObject) = entries.find { it.key == l.getString("style") } ?: SHOP
    /** Adı elle verilmemiş liste yeni tarzın adını alır */
    fun rename(l: JSONObject, to: Style): String = l.getString("name").let { n -> if (entries.any { it.title == n }) to.title else n }
  }
}
