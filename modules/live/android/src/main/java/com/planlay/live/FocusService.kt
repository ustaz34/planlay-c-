package com.planlay.live

import android.app.AlarmManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.util.Log
import androidx.core.app.ServiceCompat
import org.json.JSONObject

/** Oturum sürerken yaşar: canlı bildirimi yeniler, odak ve mola arasında geçer, bitince kaydeder. */
class FocusService : Service() {
  private val handler = Handler(Looper.getMainLooper())
  private val tick = Runnable { step() }
  private var wake: PowerManager.WakeLock? = null
  private var segment = -1

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    Notifs.channels(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val now = System.currentTimeMillis()
    intent?.getIntExtra("cancel", 0)?.takeIf { it != 0 }?.let { Notifs.manager(this).cancel(it) }
    if (intent?.action == START) {
      val next = runCatching { Session(JSONObject(intent.getStringExtra("session")!!)).also { it.segs } }.getOrNull()
      if (next != null) {
        // süren bir oturum varsa emeği yanmaz, kaydı düşülür
        Store.load(this)?.let { Store.finish(this, it, now) }
        next.json.put("id", now.toString()).put("acc", 0L).put("since", now).put("skipped", 0L).put("hidden", false)
        Store.save(this, next)
        segment = 0
      }
    }
    val s = Store.load(this)
    if (s == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    if (segment < 0) segment = s.at(now).first
    try {
      ServiceCompat.startForeground(this, Notifs.SESSION_ID, Notifs.session(this, s, now),
        if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE else 0)
    } catch (e: Exception) {
      Log.w("Planlay", "ön plan servisi başlatılamadı", e)
    }
    when (intent?.action) {
      PAUSE -> s.pause(now)
      RESUME -> { s.hidden = false; s.resume(now) }
      SKIP -> { s.skip(now); segment = s.at(now).first }
      EXTEND -> s.extend(now, 5 * 60_000L)
      HIDE -> s.hidden = true
      STOP -> { end(s, now, false); return START_NOT_STICKY }
    }
    Store.save(this, s)
    step()
    return START_STICKY
  }

  private fun step() {
    handler.removeCallbacks(tick)
    val s = Store.load(this) ?: return stopSelf()
    val now = System.currentTimeMillis()
    if (s.isOver(now)) return end(s, now, true)
    val (i, end) = s.at(now)
    if (i != segment) {
      segment = i
      Notifs.signal(this, s, now)
    }
    // kullanıcı bildirimi kaydırıp attıysa geri getirilmez
    if (!s.hidden) Notifs.manager(this).notify(Notifs.SESSION_ID, Notifs.session(this, s, now))
    emit(s)
    val left = end - s.elapsed(now)
    hold(s.running, s.total - s.elapsed(now))
    alarm(if (s.running) now + left else null)
    // yazıdaki dakika değişince uyanır; saniyeleri bildirimin kendi sayacı gösterir, arada iş yapılmaz
    if (s.running) handler.postDelayed(tick, untilTurn(left))
  }

  private fun end(s: Session, now: Long, natural: Boolean) {
    val ms = Store.finish(this, s, now)
    if (natural) Notifs.done(this, s, ms)
    alarm(null)
    emit(null)
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    Notifs.manager(this).cancel(Notifs.SESSION_ID)
    stopSelf()
  }

  private fun hold(on: Boolean, ms: Long) {
    if (on && wake?.isHeld != true) {
      wake = getSystemService(PowerManager::class.java)
        .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "planlay:odak").apply { setReferenceCounted(false); acquire(ms + 60_000) }
    } else if (!on) {
      wake?.takeIf { it.isHeld }?.release()
      wake = null
    }
  }

  /** İşlemci uyusa da bölüm sonunda uyandırır */
  private fun alarm(at: Long?) {
    val i = Intent(this, FocusService::class.java).setAction(TICK)
    val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    val pi = if (Build.VERSION.SDK_INT >= 26) PendingIntent.getForegroundService(this, 7, i, flags)
    else PendingIntent.getService(this, 7, i, flags)
    val m = getSystemService(AlarmManager::class.java)
    if (at == null) m.cancel(pi) else Reminders.exact(this, m, at + 300, pi)
  }

  override fun onDestroy() {
    handler.removeCallbacks(tick)
    hold(false, 0)
    super.onDestroy()
  }

  companion object {
    const val START = "planlay.START"
    const val PAUSE = "planlay.PAUSE"
    const val RESUME = "planlay.RESUME"
    const val SKIP = "planlay.SKIP"
    const val EXTEND = "planlay.EXTEND"
    const val STOP = "planlay.STOP"
    const val HIDE = "planlay.HIDE"
    const val TICK = "planlay.TICK"

    /** Kalan süre bir sonraki tam dakikaya inene kadar geçecek zaman */
    fun untilTurn(left: Long) = ((left - 1).coerceAtLeast(0) % 60_000) + 1 + 20

    var listener: ((String?) -> Unit)? = null
    private fun emit(s: Session?) = listener?.invoke(s?.json?.toString())

    fun send(c: Context, action: String, session: String? = null) {
      val i = Intent(c, FocusService::class.java).setAction(action)
      if (session != null) i.putExtra("session", session)
      if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i)
    }
  }
}
