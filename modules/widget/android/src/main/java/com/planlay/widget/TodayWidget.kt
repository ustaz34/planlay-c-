package com.planlay.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Paint
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import androidx.core.widget.RemoteViewsCompat
import com.planlay.widget.ListWidget.Companion.op
import org.json.JSONObject

/** Bugün widget'ı: günün işleri ve takip kayıtları. Günleri uygulama hazırlar, takip kayıtları listelerden okunur. */
class TodayWidget : AppWidgetProvider() {
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
    ids.forEach { m.updateAppWidget(it, widget(c, m, it)) }
    if (ids.isNotEmpty()) arm(c)
  }
  override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) { m.updateAppWidget(id, widget(c, m, id)) }
  override fun onDisabled(c: Context) { c.getSystemService(AlarmManager::class.java).cancel(clock(c)) }

  override fun onReceive(c: Context, i: Intent) {
    when (i.action) {
      ListWidget.TAP -> {
        Lists.run(c, JSONObject(i.getStringExtra("tap") ?: return))
        Render.refresh(c)
        ListWidget.listener?.invoke()
      }
      NEXT, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_MY_PACKAGE_REPLACED -> refresh(c)
      else -> super.onReceive(c, i)
    }
  }

  companion object {
    const val NEXT = "planlay.widget.NEXT"
    fun ids(c: Context): IntArray = AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, TodayWidget::class.java))
    fun refresh(c: Context) {
      val m = AppWidgetManager.getInstance(c)
      val all = ids(c)
      all.forEach { m.updateAppWidget(it, widget(c, m, it)) }
      if (all.isNotEmpty()) arm(c)
    }
    fun widget(c: Context, m: AppWidgetManager, id: Int): RemoteViews = Render.fit(m.getAppWidgetOptions(id)) { w, h, max -> one(c, id, w, h, max = max) }
    fun one(c: Context, id: Int, w: Float, h: Float, now: Long = System.currentTimeMillis(), max: Int = 160): RemoteViews {
      val today = Today.of(c, now) ?: return RemoteViews(c.packageName, R.layout.w_wait).apply {
        setTextViewText(R.id.w_note, "Planlay’i bir kez aç, bugünün işleri buraya gelsin.")
        setOnClickPendingIntent(android.R.id.background, Render.go(c, "bugun"))
      }
      return TodayView(c, id, Shape.of(w, h), w, today, now, max).build()
    }

    private fun clock(c: Context) = PendingIntent.getBroadcast(c, 2, Intent(c, TodayWidget::class.java).setAction(NEXT), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    /** Sıradaki iş değişeceği an ya da gece yarısı yenilenir; telefonu uyandırmaz */
    fun arm(c: Context, now: Long = System.currentTimeMillis()) {
      val at = minOf(Today.of(c, now)?.turn(now) ?: Long.MAX_VALUE, Day.midnight(now))
      c.getSystemService(AlarmManager::class.java).setWindow(AlarmManager.RTC, at, 60_000L, clock(c))
    }
  }
}

/** Günün bir satırı: iş ya da takip kaydı */
class Entry(val id: String, val name: String, val start: Int?, val dur: Int, val done: Boolean, val kind: JSONObject?, val list: JSONObject?, val streak: Int = 0) {
  /** Süresiz iş yarım saat "şimdi" sayılır; src/lib/plan.ts MOMENT ile aynı */
  val until get() = (start ?: 0) + if (dur > 0) dur else 30
}

class Today(val day: String, val all: List<Entry>) {
  val open = all.filter { !it.done }
  fun late(e: Entry, min: Int) = e.start != null && e.until <= min
  /** Şimdiki iş, yoksa sıradaki */
  fun next(min: Int): Entry? {
    val timed = open.filter { it.start != null }.sortedBy { it.start }
    val on = timed.filter { it.start!! <= min && it.until > min }
    return on.find { it.dur > 0 } ?: on.firstOrNull() ?: timed.find { it.start!! > min }
  }
  /** Görünümün değişeceği ilk an */
  fun turn(now: Long): Long? {
    val min = Day.min(now)
    return open.filter { it.start != null }.flatMap { listOf(it.start!!, it.until) }.filter { it in (min + 1)..1439 }.minOrNull()?.let { Day.at(now, it) }
  }
  companion object {
    /** null: uygulama bu günü hazırlamadı (yeni sürümle hiç açılmadı ya da üç haftadır açılmadı) */
    fun of(c: Context, now: Long): Today? {
      val a = Lists.agenda(c) ?: return null
      val day = Day.of(now)
      val kinds = a.getJSONArray("kinds").objects()
      val tasks = (a.getJSONObject("days").optJSONArray(day) ?: return null).objects().map {
        Entry(it.getString("i"), it.getString("n"), if (it.isNull("s")) null else it.getInt("s"), it.getInt("d"), it.getBoolean("x"), kinds.getOrNull(it.getInt("k")), null)
      }
      val tracks = if (!a.getBoolean("track")) emptyList() else Lists.all(c).orEmpty().filter { Style.of(it) == Style.TRACK }.flatMap { l ->
        l.items().map { i ->
          val days = i.getJSONArray("days").strings().toSet()
          var n = if (day in days) 0 else 1
          val from = n
          while (Day.of(now, n) in days) n++
          Entry(i.getString("id"), i.getString("name"), null, 0, day in days, null, l, n - from)
        }
      }
      return Today(day, tasks + tracks)
    }
  }
}

private class TodayView(val c: Context, val id: Int, val shape: Shape, val w: Float, val t: Today, val now: Long, val max: Int) {
  val min = Day.min(now)
  val next = t.next(min)
  val compact = shape == Shape.MINI || shape == Shape.FLAT
  val narrow = w < 230 && !compact
  val got = t.all.size - t.open.size
  val count = if (t.all.isEmpty()) "Boş gün" else if (t.open.isEmpty()) "Tamam" else "${t.open.size} iş"
  val said = if (t.open.isEmpty() && t.all.isNotEmpty()) "Bugünün hepsi bitti" else if (narrow) "$got/${t.all.size}" else "$got/${t.all.size} bitti"

  fun rv(layout: Int) = RemoteViews(c.packageName, layout)
  fun px(dp: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, c.resources.displayMetrics).toInt()
  fun RemoteViews.serif(view: Int, text: String, sp: Float, max: Float) { setImageViewBitmap(view, Render.serif(c, text, sp, max)); setContentDescription(view, text) }
  fun RemoteViews.show(view: Int, on: Boolean) = setViewVisibility(view, if (on) View.VISIBLE else View.GONE)
  /** Türün rengi iki temada ayrıdır; yeni Android temayı kendisi seçer */
  fun RemoteViews.tint(view: Int, k: JSONObject?) {
    val day = k?.let { Color.parseColor(it.getString("c")) } ?: GREEN.first
    val night = k?.let { Color.parseColor(it.getString("n")) } ?: GREEN.second
    if (Build.VERSION.SDK_INT >= 31) setColorInt(view, "setColorFilter", day, night)
    else setInt(view, "setColorFilter", if (c.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES) night else day)
  }
  fun what(e: Entry) = if (e.list != null) (if (e.streak > 1 && !narrow) "${e.list.getString("name")}, ${e.streak} gündür" else e.list.getString("name")) else Day.len(e.dur)

  fun build(): RemoteViews = rv(shape.layout).apply {
    val room = when (shape) { Shape.MINI, Shape.SMALL -> w - 80; Shape.FLAT -> w * 0.42f; Shape.WIDE -> w * 0.38f - 34; else -> w - 98 }
    val open = Render.go(c, "bugun")
    // en küçük boyda yalnız sıradaki iş durur: saati ve adı
    val lone = shape == Shape.MINI && next != null
    serif(R.id.w_hero, if (lone) Day.clock(next!!.start!!) else count, shape.hero, room)
    setTextViewText(R.id.w_title, if (lone) next!!.name else if (!narrow && (shape == Shape.LARGE || shape == Shape.TALL)) "Bugün, ${Day.date(now)}" else "Bugün")
    setInt(R.id.w_title, "setMaxWidth", px(room))
    show(R.id.w_caret, false)
    setOnClickPendingIntent(R.id.w_lists, open); setOnClickPendingIntent(R.id.w_hero, open)
    setContentDescription(R.id.w_lists, "Bugün, Planlay’i aç")
    setOnClickPendingIntent(R.id.w_plus, Render.go(c, "ekle?day=${t.day}"))
    setContentDescription(R.id.w_plus, "Bugüne iş ekle")
    if (compact) flat(this, open) else body(this)
  }

  fun flat(v: RemoteViews, open: PendingIntent) {
    val first = next ?: t.open.firstOrNull()
    v.setTextViewText(R.id.w_first, first?.let { if (it.start != null) "${Day.clock(it.start)} ${it.name}" else it.name } ?: if (t.all.isEmpty()) "Bugün boş" else "Bugünün hepsi bitti")
    v.setTextViewText(R.id.w_said, if (next != null) lead(next) else if (t.all.isEmpty()) "+ ile iş ekle" else said)
    v.setOnClickPendingIntent(R.id.w_open, open)
  }
  fun lead(e: Entry) = if (e.start!! <= min) (if (e.dur > 0) "Şimdi, bitiş ${Day.clock(e.until)}" else "Şimdi") else "Sıradaki, ${Day.len(e.dur).lowercase(java.util.Locale.forLanguageTag("tr"))}"

  fun body(v: RemoteViews) {
    val rest = t.open.filter { it !== next }
    val rows = listOfNotNull(next?.let { front(it) }) + (rest + t.all.filter { it.done }).map { row(it) }
    val b = RemoteViewsCompat.RemoteCollectionItems.Builder().setHasStableIds(false).setViewTypeCount(6)
    val shown = if (t.all.isEmpty()) listOf(rv(R.layout.w_note).apply { serif(R.id.w_serif, "Bugün boş", 19f, w - 66); setTextViewText(R.id.w_text, "+ ile bugüne iş ekle") }) else rows.take(max)
    shown.forEachIndexed { i, r -> b.addItem(i.toLong(), r) }
    RemoteViewsCompat.setRemoteAdapter(c, v, id, R.id.w_rows, b.build())
    v.setPendingIntentTemplate(R.id.w_rows, Render.template(c, id, TodayWidget::class.java))
    v.show(R.id.w_total, t.all.isNotEmpty() && shape != Shape.SMALL)
    v.setTextViewText(R.id.w_said, said)
    v.show(R.id.w_act, false)
  }

  fun RemoteViews.eye(e: Entry) {
    val motif = e.kind?.getString("m") ?: "goz"
    setImageViewResource(R.id.w_eye, (if (e.done) ON else OFF)[motif] ?: if (e.done) R.drawable.w_m_goz_on else R.drawable.w_m_goz_off)
    tint(R.id.w_eye, e.kind)
    setContentDescription(R.id.w_eye, "${e.name}, " + if (e.done) "bitti" else "bitmedi")
    val a = if (e.list != null) op("day", e.list.getString("id"), "item" to e.id, "day" to t.day, "on" to !e.done) else op("task", "", "item" to e.id, "day" to t.day, "on" to !e.done)
    setOnClickFillInIntent(R.id.w_row, Render.fill(a))
  }
  fun front(e: Entry) = rv(R.layout.w_task_next).apply {
    serif(R.id.w_serif, Day.clock(e.start!!), 21f, 90f)
    show(R.id.w_sub, !narrow)
    setTextViewText(R.id.w_sub, lead(e))
    setTextViewText(R.id.w_text, e.name)
    tint(R.id.w_bar, e.kind)
    eye(e)
  }
  fun row(e: Entry): RemoteViews {
    val late = !e.done && t.late(e, min)
    return rv(if (e.done) R.layout.w_task_done else if (late) R.layout.w_task_late else R.layout.w_task).apply {
      val at = e.start?.let { Day.clock(it) }
      // dar boyda saat, adın altına iner
      show(R.id.w_time, !narrow)
      setTextViewText(R.id.w_time, at ?: "")
      setTextViewText(R.id.w_text, e.name)
      if (e.done) setInt(R.id.w_text, "setPaintFlags", Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG)
      setTextViewText(R.id.w_sub, if (narrow) listOfNotNull(at, if (late) "geçti" else what(e)).joinToString(", ") else if (late) "${what(e)}, saati geçti" else what(e))
      eye(e)
    }
  }

  companion object {
    /** Takip kayıtlarının zeytin yeşili, açık ve koyu */
    val GREEN = Color.parseColor("#5A6636") to Color.parseColor("#A3B476")
    val ON = mapOf("goz" to R.drawable.w_m_goz_on, "boynuz" to R.drawable.w_m_boynuz_on, "agac" to R.drawable.w_m_agac_on, "saat" to R.drawable.w_m_saat_on, "halka" to R.drawable.w_m_halka_on, "heybe" to R.drawable.w_m_heybe_on, "kelebek" to R.drawable.w_m_kelebek_on, "ucgen" to R.drawable.w_m_ucgen_on, "tarak" to R.drawable.w_m_tarak_on)
    val OFF = mapOf("goz" to R.drawable.w_m_goz_off, "boynuz" to R.drawable.w_m_boynuz_off, "agac" to R.drawable.w_m_agac_off, "saat" to R.drawable.w_m_saat_off, "halka" to R.drawable.w_m_halka_off, "heybe" to R.drawable.w_m_heybe_off, "kelebek" to R.drawable.w_m_kelebek_off, "ucgen" to R.drawable.w_m_ucgen_off, "tarak" to R.drawable.w_m_tarak_off)
  }
}
