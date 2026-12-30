package com.planlay.live

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject

/** Plan hatırlatmaları. Liste cihazda durur; telefon yeniden başlayınca alarmlar yeniden kurulur. */
object Reminders {
  private const val MAX = 200
  private const val LATER = 5000

  fun exact(c: Context, m: AlarmManager, at: Long, pi: PendingIntent) {
    if (Build.VERSION.SDK_INT < 31 || m.canScheduleExactAlarms()) m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
  }

  private fun pending(c: Context, code: Int, r: JSONObject?): PendingIntent? {
    val i = Intent(c, ReminderReceiver::class.java).setAction(ReminderReceiver.FIRE)
    r?.let { i.putExtra("reminder", it.toString()) }
    val f = if (r == null) PendingIntent.FLAG_NO_CREATE else PendingIntent.FLAG_UPDATE_CURRENT
    return PendingIntent.getBroadcast(c, code, i, f or PendingIntent.FLAG_IMMUTABLE)
  }

  private fun arm(c: Context, base: Int, old: Int, list: JSONArray) {
    val m = c.getSystemService(AlarmManager::class.java)
    for (k in 0 until maxOf(old, list.length())) pending(c, base + k, null)?.let { m.cancel(it); it.cancel() }
    val now = System.currentTimeMillis()
    for (k in 0 until list.length()) {
      val r = list.getJSONObject(k)
      if (r.getLong("at") > now) exact(c, m, r.getLong("at"), pending(c, base + k, r)!!)
    }
  }

  /** Bütün listeyi değiştirir. Ertelenenler, işi hâlâ açıksa kalır. */
  @Synchronized
  fun sync(c: Context, list: JSONArray, open: Set<String>) {
    val old = Store.list(c, "reminders").length()
    val cut = JSONArray()
    for (k in 0 until minOf(MAX, list.length())) cut.put(list.getJSONObject(k))
    Store.putList(c, "reminders", cut)
    arm(c, 0, old, cut)
    later(c) { it.optString("taskId") in open }
  }

  @Synchronized
  fun snooze(c: Context, r: JSONObject) {
    r.put("at", System.currentTimeMillis() + 10 * 60_000L)
    later(c, r) { true }
  }

  private fun later(c: Context, add: JSONObject? = null, keep: (JSONObject) -> Boolean) {
    val old = Store.list(c, "later")
    val now = System.currentTimeMillis()
    val next = JSONArray()
    for (k in 0 until old.length()) old.getJSONObject(k).let { if (it.getLong("at") > now && keep(it)) next.put(it) }
    add?.let { next.put(it) }
    Store.putList(c, "later", next)
    arm(c, LATER, old.length(), next)
  }

  fun rearm(c: Context) {
    val a = Store.list(c, "reminders")
    val b = Store.list(c, "later")
    arm(c, 0, a.length(), a)
    arm(c, LATER, b.length(), b)
  }
}

class ReminderReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) {
    val r = JSONObject(i.getStringExtra("reminder") ?: return)
    Notifs.channels(c)
    when (i.action) {
      // ana ekran widget'ında işaretlenmiş iş hatırlatılmaz; uygulama kapalıyken liste henüz yenilenmemiştir
      FIRE -> if (!ticked(c, r.getString("id"))) Notifs.reminder(c, r)
      SNOOZE -> {
        Notifs.manager(c).cancel(i.getIntExtra("cancel", 0))
        Reminders.snooze(c, r)
      }
    }
  }

  private fun ticked(c: Context, id: String): Boolean {
    val ops = JSONArray(c.getSharedPreferences("planlay_lists", Context.MODE_PRIVATE).getString("ops", "[]"))
    return (0 until ops.length()).map { ops.getJSONObject(it) }.lastOrNull { it.optString("t") == "task" && "${it.optString("item")}:${it.optString("day")}" == id }?.optBoolean("on") ?: false
  }

  companion object {
    const val FIRE = "planlay.FIRE"
    const val SNOOZE = "planlay.SNOOZE"
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(c: Context, i: Intent) = Reminders.rearm(c)
}
