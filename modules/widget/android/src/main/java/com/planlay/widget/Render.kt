package com.planlay.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Parcel
import android.util.LruCache
import android.util.SizeF
import android.util.TypedValue
import android.view.View
import android.widget.RemoteViews
import androidx.core.content.res.ResourcesCompat
import androidx.core.widget.RemoteViewsCompat
import com.planlay.widget.ListWidget.Companion.act
import com.planlay.widget.ListWidget.Companion.op
import org.json.JSONObject
import kotlin.math.ceil

/** Boya göre yerleşim. Ölçüler dp. */
enum class Shape(val layout: Int, val hero: Float) {
  MINI(R.layout.w_mini, 23f), FLAT(R.layout.w_flat, 27f), SMALL(R.layout.w_small, 26f), TALL(R.layout.w_stack, 30f), WIDE(R.layout.w_split, 30f), LARGE(R.layout.w_stack, 36f);

  companion object {
    fun of(w: Float, h: Float) = when {
      h < 130 -> if (w < 230) MINI else FLAT
      w >= 300 && h < 280 -> WIDE
      h < 230 || w < 150 -> SMALL
      w >= 300 && h >= 300 -> LARGE
      else -> TALL
    }
  }
}

object Render {
  /** Sistem tek güncellemede yaklaşık 1 MB taşır; çok uzun listenin sonu uygulamaya bırakılır */
  private const val ROOM = 500_000

  fun widget(c: Context, m: AppWidgetManager, id: Int): RemoteViews {
    var max = 160
    while (true) {
      val v = all(c, m.getAppWidgetOptions(id), id, max)
      if (max <= 10 || size(v) < ROOM) return v
      max /= 2
    }
  }
  fun size(v: RemoteViews): Int { val p = Parcel.obtain(); try { v.writeToParcel(p, 0); return p.dataSize() } finally { p.recycle() } }
  private fun all(c: Context, o: Bundle, id: Int, max: Int): RemoteViews {
    if (Build.VERSION.SDK_INT >= 31) {
      @Suppress("DEPRECATION")
      val sizes = o.getParcelableArrayList<SizeF>(AppWidgetManager.OPTION_APPWIDGET_SIZES)
      if (!sizes.isNullOrEmpty()) return RemoteViews(sizes.distinct().take(4).associateWith { one(c, id, it.width, it.height, max = max) })
    }
    val (tall, flat) = sides(o)
    return RemoteViews(one(c, id, flat.first, flat.second, max = max), one(c, id, tall.first, tall.second, max = max))
  }
  private fun sides(o: Bundle): Pair<Pair<Float, Float>, Pair<Float, Float>> {
    fun at(k: String, d: Int) = o.getInt(k, 0).let { if (it > 0) it else d }.toFloat()
    val w = at(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250); val h = at(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 230)
    return (w to at(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, h.toInt())) to (at(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, w.toInt()) to h)
  }

  fun one(c: Context, id: Int, w: Float, h: Float, now: Long = System.currentTimeMillis(), max: Int = 160): RemoteViews {
    val lists = Lists.all(c) ?: return RemoteViews(c.packageName, R.layout.w_wait).apply { setOnClickPendingIntent(android.R.id.background, go(c, "")) }
    return View1(c, id, Shape.of(w, h), w, lists, now, max).build()
  }

  /** Uygulamayı açar. Etkinlik doğrudan başlatılır; arkada başlatma kısıtına takılmaz. */
  fun go(c: Context, url: String): PendingIntent =
    PendingIntent.getActivity(c, 0, ListWidget.link(c, url), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  fun tap(c: Context, id: Int, a: JSONObject): PendingIntent =
    PendingIntent.getBroadcast(c, 0, Intent(c, ListWidget::class.java).setAction(ListWidget.TAP).setData(Uri.parse("w:$id/${Uri.encode(a.toString())}")).putExtra("widget", id).putExtra("tap", a.toString()),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  fun template(c: Context, id: Int): PendingIntent =
    PendingIntent.getBroadcast(c, id, Intent(c, ListWidget::class.java).setAction(ListWidget.TAP).setData(Uri.parse("w:$id")).putExtra("widget", id),
      PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0)
  fun fill(a: JSONObject): Intent = Intent().putExtra("tap", a.toString())


  private val drawn = LruCache<String, Bitmap>(80)
  /** Widget yazıları özel yazı tipi alamaz; kitap harfi saydam resim olarak çizilir, rengi yerleşimdeki tint verir. */
  fun serif(c: Context, text: String, sp: Float, maxDp: Float): Bitmap {
    val d = c.resources.displayMetrics
    val scale = c.resources.configuration.fontScale.coerceAtMost(1.3f)
    val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply { typeface = ResourcesCompat.getFont(c, R.font.planlay_serif); textSize = sp * scale * d.density }
    val max = maxDp * d.density
    val key = "$text|${p.textSize}|${if (p.measureText(text) > max) max else 0f}"
    drawn.get(key)?.let { return it }
    if (p.measureText(text) > max) p.textSize = (p.textSize * max / p.measureText(text)).coerceAtLeast(p.textSize * 0.72f)
    var s = text
    if (p.measureText(s) > max) { while (s.length > 1 && p.measureText("$s…") > max) s = s.dropLast(1).trimEnd(); s = "$s…" }
    val f = p.fontMetrics
    val b = Bitmap.createBitmap(ceil(p.measureText(s)).toInt().coerceAtLeast(1), ceil(f.descent - f.ascent).toInt(), Bitmap.Config.ALPHA_8)
    b.density = d.densityDpi
    Canvas(b).drawText(s, 0f, -f.ascent, p)
    drawn.put(key, b)
    return b
  }
}

/** Bir widget'ın bir boydaki görünümü */
private class View1(val c: Context, val id: Int, val shape: Shape, val w: Float, val lists: List<JSONObject>, now: Long, val max: Int) {
  val s = Lists.state(c, id)
  val cur: JSONObject? = lists.find { it.getString("id") == s.optString("cur") } ?: lists.firstOrNull()
  val day = Day.of(now)
  val week = Day.week(now)
  val compact = shape == Shape.MINI || shape == Shape.FLAT
  val picking = !compact && (s.optString("view") == "lists" || cur == null)
  val style = cur?.let { Style.of(it) } ?: Style.SHOP
  val lid = cur?.optString("id") ?: ""
  val items = cur?.items() ?: emptyList()
  val got = items.count { style.done(it, day) }
  val left = items.size - got
  val editing = style.keeps && shape != Shape.SMALL && s.optBoolean("edit")
  val grid = style == Style.TRACK && shape == Shape.LARGE && w >= 300
  val dots = style == Style.TRACK && !grid && shape != Shape.SMALL
  /** Liste kâğıdının içindeki yazı eni */
  val inner = when (shape) { Shape.WIDE -> w * 0.6f - 40; Shape.SMALL -> w - 54; else -> w - 66 }

  /** Dar boyda simgeler çekilir, yazıya yer kalır */
  val narrow = w < 230 && !compact

  fun rv(layout: Int) = RemoteViews(c.packageName, layout)
  fun RemoteViews.serif(view: Int, text: String, sp: Float, max: Float) { setImageViewBitmap(view, Render.serif(c, text, sp, max)); setContentDescription(view, text) }
  fun RemoteViews.show(view: Int, on: Boolean) = setViewVisibility(view, if (on) View.VISIBLE else View.GONE)
  fun RemoteViews.tap(view: Int, a: JSONObject) = setOnClickPendingIntent(view, Render.tap(c, id, a))
  fun RemoteViews.row(view: Int, a: JSONObject) = setOnClickFillInIntent(view, Render.fill(a))

  val said get() = when {
    narrow -> if (style == Style.PLAIN) "" else "$got/${items.size}"
    style == Style.PLAIN -> "Toplam ${items.size}"
    items.isNotEmpty() && left == 0 -> style.all
    else -> "$got/${items.size} ${style.said}"
  }
  fun add(cat: String = "") = "liste/${Uri.encode(lid)}?yeni=1" + if (cat.isEmpty()) "" else "&cat=${Uri.encode(cat)}"

  fun build(): RemoteViews = rv(shape.layout).apply {
    val room = when (shape) { Shape.MINI, Shape.SMALL -> w - 80; Shape.FLAT -> w * 0.42f; Shape.WIDE -> w * 0.38f - 34; else -> w - 98 }
    val num = if (picking) lists.size else if (style == Style.PLAIN) items.size else left
    serif(R.id.w_hero, "$num ${if (picking) "liste" else style.word}", shape.hero, room)
    if (shape != Shape.LARGE && shape != Shape.TALL && shape != Shape.WIDE) setContentDescription(R.id.w_hero, "$num ${style.word}, $said")
    val title = if (picking) "Listeler" else cur?.getString("name") ?: "Listeler"
    setTextViewText(R.id.w_title, title)
    setInt(R.id.w_title, "setMaxWidth", px(room - 22))
    setImageViewResource(R.id.w_caret, if (compact) R.drawable.w_next else if (picking) R.drawable.w_up else R.drawable.w_down)
    show(R.id.w_caret, !compact || lists.size > 1)
    if (compact) {
      val next = lists.getOrNull((lists.indexOf(cur) + 1) % lists.size.coerceAtLeast(1))
      if (next != null && lists.size > 1) tap(R.id.w_lists, act("open", "list" to next.getString("id")))
      setContentDescription(R.id.w_lists, "$title, sonraki liste")
    } else {
      tap(R.id.w_lists, act("lists"))
      setContentDescription(R.id.w_lists, title + if (picking) ", kapat" else ", tüm listeler")
    }
    setOnClickPendingIntent(R.id.w_plus, Render.go(c, if (picking) "yeni-liste" else add()))
    setContentDescription(R.id.w_plus, if (picking) "Liste ekle" else "Yeni ${style.item}")
    if (compact) flat(this) else body(this)
  }
  fun px(dp: Float) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp, c.resources.displayMetrics).toInt()

  /** Tek satırlık boylar: sıradaki iş ve toplam */
  fun flat(v: RemoteViews) {
    val first = items.find { !style.done(it, day) }?.getString("name")
    v.setTextViewText(R.id.w_first, first ?: if (items.isEmpty()) "Liste boş" else style.all)
    v.setTextViewText(R.id.w_said, if (items.isEmpty()) style.first else if (left == 0) "$got/${items.size} ${style.said}" else said)
    val open = Render.go(c, if (cur == null) "listeler" else "liste/${Uri.encode(lid)}")
    v.setOnClickPendingIntent(R.id.w_open, open)
    v.setOnClickPendingIntent(R.id.w_hero, open)
  }

  fun body(v: RemoteViews) {
    if (shape == Shape.LARGE && !picking && lists.size > 1) tabs(v)
    val rows = if (picking) pickRows() else if (items.isEmpty() && Lists.catsOf(cur!!).isEmpty()) emptyRows() else itemRows()
    val b = RemoteViewsCompat.RemoteCollectionItems.Builder().setHasStableIds(false).setViewTypeCount(12)
    rows.forEachIndexed { i, r -> b.addItem(i.toLong(), r) }
    RemoteViewsCompat.setRemoteAdapter(c, v, id, R.id.w_rows, b.build())
    v.setPendingIntentTemplate(R.id.w_rows, Render.template(c, id))

    v.show(R.id.w_total, !picking && items.isNotEmpty() && shape != Shape.SMALL)
    v.setTextViewText(R.id.w_said, said)
    val action = if (style.keeps) (if (editing) "Bitti" else "Düzenle") else "Temizle"
    v.show(R.id.w_act, style.keeps || got > 0)
    v.setTextViewText(R.id.w_act, action)
    v.setInt(R.id.w_act, "setPaintFlags", Paint.UNDERLINE_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG)
    if (style.keeps) v.tap(R.id.w_act, act("edit"))
    else { v.tap(R.id.w_act, ListWidget.clear(cur ?: return)); v.setContentDescription(R.id.w_act, "Bitenleri temizle, $got") }
  }

  /** Büyük boyda listeler sekme olarak elinin altında */
  fun tabs(v: RemoteViews) {
    v.show(R.id.w_tabs, true)
    v.removeAllViews(R.id.w_tabs)
    var room = w - 16 - 14 - 12
    val p = Paint().apply { textSize = 14f }
    for (l in listOf(cur!!) + lists.filter { it !== cur }) {
      val st = Style.of(l)
      val n = l.items().count { !st.done(it, day) }
      val need = p.measureText(l.getString("name")).coerceAtMost(104f) * 1.08f + p.measureText("$n") + 24 + 6 + 8
      if (need > room) break
      room -= need
      v.addView(R.id.w_tabs, rv(if (l === cur) R.layout.w_tab_on else R.layout.w_tab).apply {
        setTextViewText(R.id.w_text, l.getString("name")); setTextViewText(R.id.w_count, "$n")
        setContentDescription(R.id.w_row, "${l.getString("name")}, $n ${st.word}")
        tap(R.id.w_row, act("open", "list" to l.getString("id")))
      })
    }
  }

  fun link(text: String, icon: Int, a: JSONObject) = rv(R.layout.w_link).apply {
    setTextViewText(R.id.w_text, text); setImageViewResource(R.id.w_more, icon); if (icon == R.drawable.w_turn) setContentDescription(R.id.w_more, "Tarzı değiştir"); row(R.id.w_row, a)
  }
  fun go(url: String) = act("go", "url" to url)
  fun restyle(to: Style) = op("style", lid, "style" to to.key, "name" to Style.rename(cur!!, to))

  fun pickRows() = lists.take(max).map { l ->
    val name = l.getString("name"); val lst = l.getString("id"); val on = lst == lid; val st = Style.of(l)
    if (s.optString("ask") == lst && lists.size > 1) rv(if (narrow) R.layout.w_ask_narrow else R.layout.w_ask).apply {
      setTextViewText(R.id.w_text, name)
      row(R.id.w_yes, op("dropList", lst)); setContentDescription(R.id.w_yes, "Sil, $name")
      row(R.id.w_no, act("ask"))
    } else rv(if (on) R.layout.w_choice_on else R.layout.w_choice).apply {
      setImageViewResource(R.id.w_icon, st.icon); show(R.id.w_icon, !narrow); setTextViewText(R.id.w_text, name)
      val n = l.items().count { !st.done(it, day) }
      setTextViewText(R.id.w_count, "$n"); setContentDescription(R.id.w_count, "$n ${st.word}")
      setViewPadding(R.id.w_count, 0, 0, px(if (lists.size > 1) 0f else 14f), 0)
      show(R.id.w_eye, false)
      row(R.id.w_row, act("open", "list" to lst))
      show(R.id.w_del, lists.size > 1); setContentDescription(R.id.w_del, "$name listesini sil"); row(R.id.w_del, act("ask", "list" to lst))
    }
  } + link("Liste ekle", R.drawable.w_add, go("yeni-liste"))

  /** Boş liste tarzını sorar */
  fun emptyRows() = listOf(rv(R.layout.w_note).apply { serif(R.id.w_serif, "Liste boş", 19f, inner); setTextViewText(R.id.w_text, style.first) }) +
    Style.entries.map { st ->
      rv(if (st == style) R.layout.w_choice_on else R.layout.w_choice).apply {
        setImageViewResource(R.id.w_icon, st.icon); show(R.id.w_icon, !narrow); setTextViewText(R.id.w_text, st.title); show(R.id.w_count, false)
        row(R.id.w_row, restyle(st))
      }
    } + link("Bölüm ekle", R.drawable.w_add, go("liste/${Uri.encode(lid)}?bolum=1"))

  fun itemRows(): List<RemoteViews> {
    val out = mutableListOf<RemoteViews>()
    if (grid && items.isNotEmpty()) out += rv(R.layout.w_days).apply { week.forEachIndexed { i, d -> setTextViewText(GRID[i], Day.name(d)) } }
    items.filter { it.optString("cat").isEmpty() }.forEach { out += item(it) }
    for (cat in Lists.catsOf(cur!!)) {
      val mine = items.filter { it.optString("cat") == cat }
      out += rv(R.layout.w_cat).apply {
        // dar boyda boş bölümün artısı çekilir, adına dokunmak zaten ekler
        val plus = !narrow || mine.isNotEmpty()
        show(R.id.w_more, plus)
        serif(R.id.w_serif, cat, 18f, inner - (if (plus) 34 else 0) - if (mine.isEmpty()) 34 else 0)
        row(R.id.w_row, go(add(cat))); setContentDescription(R.id.w_more, "$cat bölümüne ekle, ${mine.size} ${style.item}")
        show(R.id.w_del, mine.isEmpty())
        if (mine.isEmpty()) { row(R.id.w_del, op("dropCat", lid, "cat" to cat)); setContentDescription(R.id.w_del, "$cat bölümünü sil") }
      }
      mine.forEach { out += item(it) }
    }
    if (out.size > max) {
      while (out.size > max) out.removeAt(out.lastIndex)
      out += link("Devamı uygulamada", R.drawable.w_next, go("liste/${Uri.encode(lid)}"))
    }
    val next = Style.entries[(style.ordinal + 1) % Style.entries.size]
    out += link("Bölüm ekle", R.drawable.w_add, go("liste/${Uri.encode(lid)}?bolum=1"))
    out += link(if (narrow) style.title else "Tarz: ${style.title}", R.drawable.w_turn, restyle(next))
    return out
  }

  fun item(it: JSONObject): RemoteViews {
    val done = style.done(it, day)
    val name = it.getString("name"); val item = it.getString("id")
    val strike = done && style != Style.TRACK
    return rv(if (strike) R.layout.w_item_done else R.layout.w_item).apply {
      setTextViewText(R.id.w_text, name)
      if (strike) setInt(R.id.w_text, "setPaintFlags", Paint.STRIKE_THRU_TEXT_FLAG or Paint.ANTI_ALIAS_FLAG)
      val eye = style != Style.PLAIN && !editing
      show(R.id.w_eye, eye)
      if (eye) {
        setImageViewResource(R.id.w_eye, if (done) R.drawable.w_eye_on else R.drawable.w_eye_off)
        setContentDescription(R.id.w_eye, "$name, " + if (done) "işaretli" else "işaretsiz")
        row(R.id.w_row, if (style == Style.TRACK) op("day", lid, "item" to item, "day" to day, "on" to !done) else op("done", lid, "item" to item, "on" to !done))
      }
      if (style == Style.TRACK && (dots || grid)) {
        val days = it.getJSONArray("days").strings()
        show(R.id.w_dots, dots); show(R.id.w_grid, grid)
        // bugün, satır sonundaki büyük göz
        show(DOTS[6], false)
        (if (grid) GRID else DOTS).take(6).forEachIndexed { i, v -> setImageViewResource(v, if (week[i] in days) R.drawable.w_dot_on else R.drawable.w_dot_off) }
        setContentDescription(if (grid) R.id.w_grid else R.id.w_dots, "7 günde ${week.count { d -> d in days }} kez")
      }
      show(R.id.w_del, editing)
      if (editing) { row(R.id.w_del, op("drop", lid, "item" to item)); setContentDescription(R.id.w_del, "$name kaydını sil") }
    }
  }
  companion object {
    val GRID = intArrayOf(R.id.w_g0, R.id.w_g1, R.id.w_g2, R.id.w_g3, R.id.w_g4, R.id.w_g5, R.id.w_g6)
    val DOTS = intArrayOf(R.id.w_d0, R.id.w_d1, R.id.w_d2, R.id.w_d3, R.id.w_d4, R.id.w_d5, R.id.w_d6)
  }
}
