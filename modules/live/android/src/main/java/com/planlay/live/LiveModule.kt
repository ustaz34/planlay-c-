package com.planlay.live

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.os.bundleOf
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONArray

class LiveModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Live")
    Events("onSession")

    OnCreate {
      Notifs.channels(context)
      FocusService.listener = { json -> sendEvent("onSession", bundleOf("json" to json)) }
    }
    OnDestroy { FocusService.listener = null }

    Function("start") { json: String -> FocusService.send(context, FocusService.START, json) }
    Function("command") { name: String ->
      val s = Store.load(context)
      if (s != null) FocusService.send(context, "planlay." + name.uppercase(java.util.Locale.ROOT))
    }
    Function("getSession") {
      val s = Store.load(context)
      val now = System.currentTimeMillis()
      // telefon kapanmış ve oturumun süresi bu arada dolmuşsa kaydı burada düşülür
      if (s != null && s.isOver(now)) { Store.finish(context, s, now); null } else s?.json?.toString()
    }
    Function("drainLog") { Store.drain(context) }
    AsyncFunction("syncReminders") { list: String, open: List<String> ->
      Reminders.sync(context, JSONArray(list), open.toSet())
    }

    // "live": canlı gösterilebilir, "off": kullanıcı kapatmış, "old": Android 16'dan eski, "blocked": bildirim izni yok
    Function("status") {
      when {
        !NotificationManagerCompat.from(context).areNotificationsEnabled() -> "blocked"
        Build.VERSION.SDK_INT < 36 -> "old"
        Notifs.manager(context).canPostPromotedNotifications() -> "live"
        else -> "off"
      }
    }
    Function("openSettings") { promotion: Boolean ->
      val plain = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))
      val exact = if (promotion && Build.VERSION.SDK_INT >= 36) Intent("android.settings.APP_NOTIFICATION_PROMOTION_SETTINGS")
      else Intent("android.settings.APP_NOTIFICATION_SETTINGS")
      exact.putExtra("android.provider.extra.APP_PACKAGE", context.packageName)
      try { context.startActivity(exact.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
      catch (e: Exception) { context.startActivity(plain.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    }
  }
}
