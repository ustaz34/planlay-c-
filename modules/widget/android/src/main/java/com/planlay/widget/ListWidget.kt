package com.planlay.widget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import org.json.JSONArray
import org.json.JSONObject

/** Ana ekran widget'ı: çizimi Render'a, veriyi Lists'e bırakır; dokunuşları karşılar. */
class ListWidget : AppWidgetProvider() {
  override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
    ids.forEach { m.updateAppWidget(it, Render.widget(c, m, it)) }
    if (ids.isNotEmpty()) arm(c)
  }
  override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, o: Bundle) { m.updateAppWidget(id, Render.widget(c, m, id)) }
  override fun onDeleted(c: Context, ids: IntArray) = Lists.drop(c, ids)
  override fun onDisabled(c: Context) { c.getSystemService(AlarmManager::class.java).cancel(night(c)) }

  override fun onReceive(c: Context, i: Intent) {
    when (i.action) {
      TAP -> tap(c, i)
      MIDNIGHT, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_MY_PACKAGE_REPLACED -> { refresh(c) }
      else -> super.onReceive(c, i)
    }
  }

  private fun tap(c: Context, i: Intent) {
    val id = i.getIntExtra("widget", 0)
    val s = Lists.state(c, id)
    val a = JSONObject(i.getStringExtra("tap") ?: return)
    // liste işlemi bütün widget'ları ve uygulamayı ilgilendirir, gerisi yalnız bu widget'ın görünümüdür
    if (a.has("t")) {
      Lists.run(c, a)
      if (a.getString("t") == "dropList") s.remove("ask")
      Lists.put(c, id, s)
      refresh(c)
      listener?.invoke()
      return
    }
    when (a.getString("do")) {
      "lists" -> s.put("view", if (s.optString("view") == "lists") "" else "lists").put("edit", false).remove("ask")
      "open" -> s.put("cur", a.getString("list")).put("view", "").put("edit", false).remove("ask")
      "ask" -> s.put("ask", a.optString("list"))
      "edit" -> s.put("edit", !s.optBoolean("edit"))
      "go" -> return c.startActivity(link(c, a.getString("url")))
    }
    Lists.put(c, id, s)
    val m = AppWidgetManager.getInstance(c)
    m.updateAppWidget(id, Render.widget(c, m, id))
  }

  companion object {
    const val TAP = "planlay.widget.TAP"
    const val MIDNIGHT = "planlay.widget.MIDNIGHT"
    /** Uygulama açıkken widget'ta yapılanı hemen duyurur */
    @Volatile var listener: (() -> Unit)? = null

    fun ids(c: Context): IntArray = AppWidgetManager.getInstance(c).getAppWidgetIds(ComponentName(c, ListWidget::class.java))
    fun refresh(c: Context) {
      val m = AppWidgetManager.getInstance(c)
      val all = ids(c)
      all.forEach { m.updateAppWidget(it, Render.widget(c, m, it)) }
      if (all.isNotEmpty()) arm(c)
    }

    fun link(c: Context, url: String): Intent =
      Intent(Intent.ACTION_VIEW, Uri.parse("planlay://$url")).setPackage(c.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    private fun night(c: Context) = PendingIntent.getBroadcast(c, 1, Intent(c, ListWidget::class.java).setAction(MIDNIGHT), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    /** Takip günü gece yarısı değişir; telefonu uyandırmaz, ekran açılınca yenilenir */
    fun arm(c: Context, now: Long = System.currentTimeMillis()) = c.getSystemService(AlarmManager::class.java).setWindow(AlarmManager.RTC, Day.midnight(now), 10 * 60_000L, night(c))

    fun op(t: String, list: String, vararg p: Pair<String, Any>) = JSONObject().put("t", t).put("list", list).apply { p.forEach { put(it.first, it.second) } }
    fun act(name: String, vararg p: Pair<String, Any>) = JSONObject().put("do", name).apply { p.forEach { put(it.first, it.second) } }
    fun clear(l: JSONObject) = op("clear", l.getString("id"), "items" to JSONArray(l.items().filter { it.getBoolean("done") }.map { it.getString("id") }))
  }
}
