package com.planlay.scene

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.Typeface
import android.text.TextPaint
import android.text.TextUtils
import androidx.core.graphics.PathParser
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.ceil

/** Hazırlanan sahneler. Yalnız son geçişinkiler durur. */
object Shots {
  private var key = -1
  private val list = arrayOfNulls<Shot>(3)
  @Synchronized fun put(k: Int, i: Int, s: Shot) {
    if (k < key) return
    if (k != key) { list.fill(null); key = k }
    list[i] = s
  }
  @Synchronized fun get(k: Int, i: Int): Shot? = if (k == key) list.getOrNull(i) else null
}

/**
 * Bir sahne: src/lib/scene.ts pack çıktısı. Bütün ölçüler dp; çağıran tuvali yoğunlukla büyütür.
 * Kurulurken her şey sayıya ve yola çevrilir, çizerken yeni nesne açılmaz.
 */
class Shot(json: String, faces: Map<String, Typeface?>) {
  private class Ink(css: String) { val rgb = css(css) and 0xFFFFFF; val alpha = Color.alpha(css(css)) }
  private sealed interface Part
  private class Bar(val x: Float, val y: Float, val w: Float, val h: Float, val c: Ink) : Part
  private class Word(val s: String, val x: Float, val y: Float, val p: TextPaint, val c: Ink, val under: Bar?) : Part
  private class Shape(val x: Float, val y: Float, val k: Float, val d: Path, val c: Ink, val stroke: Float, val o: Float) : Part
  private class Sprite(val at: FloatArray, val fade: FloatArray, val c: Ink?, val kids: List<Part>?)

  private val sprites: List<Sprite>
  private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeCap = Paint.Cap.SQUARE }

  init {
    val o = JSONObject(json)
    val paths = o.getJSONArray("paths").let { a -> List(a.length()) { PathParser.createPathFromPathData(a.getString(it))!! } }
    val pens = HashMap<String, TextPaint>()
    val inks = HashMap<String, Ink>()
    fun ink(s: String) = inks.getOrPut(s) { Ink(s) }
    fun JSONArray.f(i: Int) = getDouble(i).toFloat()
    fun part(a: JSONArray): Part = when (a.getInt(0)) {
      0 -> Bar(a.f(1), a.f(2), a.f(3), a.f(4), ink(a.getString(5)))
      1 -> {
        val face = a.getString(5); val size = a.f(6); val high = a.f(7); val w = a.f(3)
        val p = pens.getOrPut("$face|$size") { TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG or Paint.LINEAR_TEXT_FLAG).apply { typeface = faces[face]; textSize = size } }
        val s = TextUtils.ellipsize(a.getString(4), p, w, TextUtils.TruncateAt.END).toString()
        val mine = p.measureText(s)
        val x = a.f(1) + if (a.getInt(9) == 1) (w - mine) / 2 else 0f
        // React Native satır yüksekliğini harfin altına ve üstüne böler
        val m = p.fontMetrics
        val y = a.f(2) + ceil((high - (m.descent - m.ascent)) / 2) - m.ascent
        val u = a.getString(10)
        Word(s, x, y, p, ink(a.getString(8)), if (u.isEmpty()) null else Bar(x - 3, a.f(2) + high, mine + 6, 2f, ink(u)))
      }
      else -> Shape(a.f(1), a.f(2), a.f(3), paths[a.getInt(4)], ink(a.getString(5)), a.f(6), a.f(7))
    }
    sprites = o.getJSONArray("body").let { b -> List(b.length()) { n ->
      val a = b.getJSONArray(n)
      val box = a.getInt(0) == 0; val size = if (box) 8 else 6
      Sprite(FloatArray(size) { a.f(1 + it) }, FloatArray(4) { a.f(1 + size + it) }, if (box) ink(a.getString(5 + size)) else null, if (box) null else a.getJSONArray(5 + size).let { k -> List(k.length()) { part(k.getJSONArray(it)) } })
    } }
  }
  val size get() = sprites.size

  /** q: 0 yakın görünüm, 1 uzak görünüm. w, h: görünen alan, dışında kalan çizilmez */
  fun draw(c: Canvas, q: Float, w: Float, h: Float) {
    for (s in sprites) {
      val f = s.fade
      val t = if (f[2] <= f[0]) 1f else ((q - f[0]) / (f[2] - f[0])).coerceIn(0f, 1f)
      val alpha = f[1] + (f[3] - f[1]) * t
      if (alpha < 0.004f) continue
      val a = s.at
      if (s.c != null) {
        val x = a[0] + (a[4] - a[0]) * q; val y = a[1] + (a[5] - a[1]) * q
        val bw = a[2] + (a[6] - a[2]) * q; val bh = a[3] + (a[7] - a[3]) * q
        if (x > w || y > h || x + bw < 0 || y + bh < 0) continue
        tint(fill, s.c, alpha)
        c.drawRect(x, y, x + bw, y + bh, fill)
        continue
      }
      val y = a[1] + (a[4] - a[1]) * q; val k = a[2] + (a[5] - a[2]) * q
      if (y > h || y < -200 * k) continue
      val back = c.save()
      c.translate(a[0] + (a[3] - a[0]) * q, y)
      c.scale(k, k)
      for (p in s.kids!!) when (p) {
        is Bar -> bar(c, p, alpha)
        is Word -> { tint(p.p, p.c, alpha); c.drawText(p.s, p.x, p.y, p.p); p.under?.let { bar(c, it, alpha) } }
        is Shape -> {
          val pen = if (p.stroke > 0) line else fill
          tint(pen, p.c, alpha * p.o)
          if (p.stroke > 0) pen.strokeWidth = p.stroke
          val in1 = c.save()
          c.translate(p.x, p.y); c.scale(p.k, p.k)
          c.drawPath(p.d, pen)
          c.restoreToCount(in1)
        }
      }
      c.restoreToCount(back)
    }
  }
  private fun bar(c: Canvas, b: Bar, alpha: Float) { tint(fill, b.c, alpha); c.drawRect(b.x, b.y, b.x + b.w, b.y + b.h, fill) }
  private fun tint(p: Paint, c: Ink, alpha: Float) { p.color = c.rgb or ((c.alpha * alpha).toInt().coerceIn(0, 255) shl 24) }

  companion object {
    /** Renkler web sırasıyla gelir: #RRGGBB ya da #RRGGBBAA */
    fun css(s: String): Int = if (s.length == 9) Color.parseColor("#" + s.substring(7) + s.substring(1, 7)) else Color.parseColor(s)
  }
}
