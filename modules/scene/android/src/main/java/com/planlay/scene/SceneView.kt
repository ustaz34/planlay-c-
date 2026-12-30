package com.planlay.scene

import android.content.Context
import android.graphics.Canvas
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.views.ExpoView

/** Geçişin tuvali: yüzlerce görünümün yerine tek görünüm. level her karede değişir, yalnız burası yeniden çizilir. */
class SceneView(context: Context, app: AppContext) : ExpoView(context, app) {
  init { setWillNotDraw(false) }
  var shot = -1; set(v) { field = v; invalidate() }
  var level = 0f; set(v) { if (field != v) { field = v; invalidate() } }
  var lo = 0; set(v) { field = v; invalidate() }
  var hi = 2; set(v) { field = v; invalidate() }

  override fun onDraw(c: Canvas) {
    super.onDraw(c)
    paint(c, width, height, resources.displayMetrics.density, shot, level, lo, hi)
  }
  companion object {
    fun paint(c: Canvas, w: Int, h: Int, d: Float, shot: Int, level: Float, lo: Int, hi: Int) {
      val i = level.toInt().coerceIn(lo, maxOf(lo, hi))
      val s = Shots.get(shot, i) ?: return
      val back = c.save()
      c.scale(d, d)
      s.draw(c, (level - i).coerceIn(0f, 1f), w / d, h / d)
      c.restoreToCount(back)
    }
  }
}
