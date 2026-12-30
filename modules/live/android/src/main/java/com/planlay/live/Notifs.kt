package com.planlay.live

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.graphics.drawable.IconCompat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object Notifs {
  const val SESSION_ID = 1
  const val SIGNAL_ID = 2
  const val DONE_ID = 3
  private const val LIVE = "live"
  private const val SIGNAL = "signal"
  private const val PLAN = "plan"
  private const val BRIEF = "brief"
  private const val IMMUTABLE = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

  fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)!!

  fun channels(c: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val m = manager(c)
    fun add(id: String, name: String, about: String, importance: Int, silent: Boolean = false) =
      m.createNotificationChannel(NotificationChannel(id, name, importance).apply {
        description = about
        if (silent) { setSound(null, null); enableVibration(false) }
        setShowBadge(!silent)
      })
    add(LIVE, "Canlı odak", "Süren oturumun geri sayımı", NotificationManager.IMPORTANCE_DEFAULT, true)
    add(SIGNAL, "Odak ve mola geçişi", "Bölüm değiştiğinde ses ve titreşim", NotificationManager.IMPORTANCE_HIGH)
    add(PLAN, "Plan hatırlatmaları", "Planladığın işin vakti geldiğinde", NotificationManager.IMPORTANCE_HIGH)
    add(BRIEF, "Sabah ve akşam özeti", "Güne başlarken ve kapatırken", NotificationManager.IMPORTANCE_DEFAULT)
  }

  fun open(c: Context, path: String): PendingIntent {
    val i = Intent(Intent.ACTION_VIEW, Uri.parse("planlay://$path")).setPackage(c.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(c, path.hashCode(), i, IMMUTABLE)
  }

  private fun command(c: Context, action: String) =
    PendingIntent.getService(c, action.hashCode(), Intent(c, FocusService::class.java).setAction(action), IMMUTABLE)

  private fun clock(ms: Long) = SimpleDateFormat("HH:mm", Locale.ROOT).format(Date(ms))
  private fun left(ms: Long) = ((ms + 999) / 1000).let { "%d:%02d".format(Locale.ROOT, it / 60, it % 60) }

  /** Android 16+ üzerinde canlı bildirim: durum çubuğu çipi, kilit ekranı ve parçalı ilerleme */
  fun session(c: Context, s: Session, now: Long): Notification {
    val (i, end) = s.at(now)
    val segs = s.segs
    val e = s.elapsed(now)
    val focus = segs[i].focus
    val rounds = segs.count { it.focus }
    val round = segs.take(i + 1).count { it.focus }
    val endsAt = now + (end - e)
    val last = i == segs.size - 1
    val tint = Color.parseColor(if (focus) s.color else s.restColor)
    val text = when {
      !s.running -> "Duraklatıldı, ${left(end - e)} kaldı"
      !focus -> "Mola, ${clock(endsAt)} gibi ${minOf(round + 1, rounds)}. tur"
      last -> "Son tur, bitiş ${clock(endsAt)}"
      else -> "$round/$rounds. tur, mola ${clock(endsAt)}"
    }
    val b = NotificationCompat.Builder(c, LIVE)
      .setSmallIcon(R.drawable.live_mark)
      .setContentTitle(if (focus) s.title else "Mola")
      .setContentText(text)
      .setColor(tint)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .setContentIntent(open(c, "odak"))
      .setDeleteIntent(command(c, FocusService.HIDE))
      .setRequestPromotedOngoing(true)
    if (s.running) b.setWhen(endsAt).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
    else b.setShowWhen(false).setShortCriticalText("Durdu")

    if (Build.VERSION.SDK_INT >= 36) {
      b.setStyle(NotificationCompat.ProgressStyle()
        .setStyledByProgress(true)
        .setProgressTrackerIcon(IconCompat.createWithResource(c, R.drawable.live_shuttle))
        .setProgressSegments(segs.map {
          NotificationCompat.ProgressStyle.Segment(maxOf(1, (it.ms / 1000).toInt()))
            .setColor(Color.parseColor(if (it.focus) s.color else s.restColor))
        })
        .setProgress((e / 1000).toInt()))
    } else {
      b.setProgress((s.total / 1000).toInt(), (e / 1000).toInt(), false)
    }
    if (s.running) b.addAction(0, "Duraklat", command(c, FocusService.PAUSE))
    else b.addAction(0, "Devam et", command(c, FocusService.RESUME))
    if (!last) b.addAction(0, if (focus) "Molaya geç" else "Molayı geç", command(c, FocusService.SKIP))
    b.addAction(0, "Bitir", command(c, FocusService.STOP))
    return b.build()
  }

  fun signal(c: Context, s: Session, now: Long) {
    val seg = s.segs[s.at(now).first]
    val min = seg.ms / 60_000
    val b = NotificationCompat.Builder(c, SIGNAL).setSmallIcon(R.drawable.live_mark)
      .setContentTitle(if (seg.focus) "Mola bitti" else "Mola zamanı")
      .setContentText(if (seg.focus) "${s.title}, $min dakika" else "$min dakika. Ayağa kalk, uzağa bak.")
      .setPriority(NotificationCompat.PRIORITY_HIGH).setTimeoutAfter(12_000).setAutoCancel(true)
      .setContentIntent(open(c, "odak"))
    manager(c).notify(SIGNAL_ID, b.build())
  }

  fun done(c: Context, s: Session, ms: Long) {
    val b = NotificationCompat.Builder(c, SIGNAL).setSmallIcon(R.drawable.live_mark)
      .setContentTitle("${s.title}: oturum bitti").setContentText("${ms / 60_000} dakika odaklandın.")
      .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).setContentIntent(open(c, "odak"))
    manager(c).notify(DONE_ID, b.build())
  }

  fun reminder(c: Context, r: org.json.JSONObject) {
    val id = r.getString("id")
    val code = 100 + (id.hashCode() and 0xFFFFF)
    val brief = r.optString("type") == "brief"
    val b = NotificationCompat.Builder(c, if (brief) BRIEF else PLAN).setSmallIcon(R.drawable.live_mark)
      .setContentTitle(r.getString("title")).setContentText(r.optString("text"))
      .setStyle(NotificationCompat.BigTextStyle().bigText(r.optString("text")))
      .setPriority(if (brief) NotificationCompat.PRIORITY_DEFAULT else NotificationCompat.PRIORITY_HIGH)
      .setCategory(NotificationCompat.CATEGORY_REMINDER).setAutoCancel(true)
      .setContentIntent(open(c, r.optString("path", "bugun")))
    r.optString("color").takeIf { it.startsWith("#") }?.let { b.setColor(Color.parseColor(it)) }
    r.optJSONObject("session")?.let { s ->
      val start = Intent(c, FocusService::class.java).setAction(FocusService.START)
        .putExtra("session", s.toString()).putExtra("cancel", code)
      val pi = if (Build.VERSION.SDK_INT >= 26) PendingIntent.getForegroundService(c, code, start, IMMUTABLE)
      else PendingIntent.getService(c, code, start, IMMUTABLE)
      val later = Intent(c, ReminderReceiver::class.java).setAction(ReminderReceiver.SNOOZE)
        .putExtra("reminder", r.toString()).putExtra("cancel", code)
      b.addAction(0, "Başla", pi)
      b.addAction(0, "10 dk sonra", PendingIntent.getBroadcast(c, code, later, IMMUTABLE))
    }
    manager(c).notify(code, b.build())
  }
}
