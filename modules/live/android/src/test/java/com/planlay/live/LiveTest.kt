package com.planlay.live

import android.app.AlarmManager
import android.app.Notification
import android.content.Context
import android.content.Intent
import androidx.test.core.app.ApplicationProvider
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/** Bildirim modülünün mantığı; gerçek cihaz görüntüsünün yerini tutmaz */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [28, 36], application = android.app.Application::class)
class LiveTest {
  private val c = ApplicationProvider.getApplicationContext<Context>()
  private val min = 60_000L

  private fun json(acc: Long = 0, since: Long = 0) = JSONObject()
    .put("id", "1").put("taskId", "t").put("title", "Rapor").put("kind", "is").put("color", "#23266B").put("restColor", "#0E8A6A")
    .put("segs", JSONArray().put(seg("f", 25)).put(seg("b", 5)).put(seg("f", 25))).put("acc", acc).put("since", since).put("skipped", 0L)

  private fun seg(k: String, m: Int) = JSONObject().put("k", k).put("ms", m * min)
  private fun note(id: Int) = shadowOf(Notifs.manager(c)).getNotification(id)
  private fun title(n: Notification) = n.extras.getCharSequence(Notification.EXTRA_TITLE).toString()
  private fun text(n: Notification) = n.extras.getCharSequence(Notification.EXTRA_TEXT).toString()
  private fun alarms() = shadowOf(c.getSystemService(AlarmManager::class.java)).scheduledAlarms

  /** src/lib/__tests__/core.test.ts ile aynı beklentiler */
  @Test fun `oturum hesabı JS ikiziyle aynı`() {
    val s = Session(json(since = 1000))
    assertEquals(0 to 25 * min, s.at(1000 + 10 * min))
    assertEquals(1 to 30 * min, s.at(1000 + 27 * min))
    assertTrue(s.isOver(1000 + 55 * min))
    s.skip(1000 + 10 * min)
    assertEquals(1, s.at(1000 + 10 * min).first)
    assertEquals(10 * min, s.focusMs(1000 + 10 * min))
    val p = Session(json(since = 1000))
    p.pause(1000 + 10 * min)
    assertEquals(10 * min, p.elapsed(1000 + 60 * min))
    p.extend(1000 + 60 * min, 5 * min)
    assertEquals(60 * min, p.total)
  }

  @Test fun `canlı bildirim her durumda kurulur`() {
    Notifs.channels(c)
    val now = System.currentTimeMillis()
    val run = Notifs.session(c, Session(json(since = now - min)), now)
    assertEquals("Rapor", title(run))
    assertTrue(text(run), text(run).startsWith("24 dk kaldı, mola "))
    assertEquals("1/2. tur", run.extras.getCharSequence(Notification.EXTRA_SUB_TEXT).toString())
    assertEquals(3, run.actions.size)
    val rest = Notifs.session(c, Session(json(acc = 26 * min, since = now)), now)
    assertEquals("Mola", title(rest))
    assertTrue(text(rest), text(rest).startsWith("4 dk kaldı, 2. tur "))
    assertEquals("Molayı geç", rest.actions[1].title.toString())
    val stop = Notifs.session(c, Session(json(acc = 31 * min)), now)
    assertEquals("Duraklatıldı, 24 dk kaldı", text(stop))
    assertEquals(listOf("Devam et", "Bitir"), stop.actions.map { it.title.toString() })
  }

  @Test fun `kalan süre dakika dakika iner, son dakika ayrı yazılır`() {
    assertEquals(listOf("25 dk kaldı", "18 dk kaldı", "2 dk kaldı", "Son dakika", "Son dakika", "1 sa kaldı", "1 sa 5 dk kaldı"),
      listOf(25 * min, 17 * min + 20_000, min + 1, min, 1L, 60 * min, 65 * min).map { Notifs.left(it) })
    // uyanma, yazının değiştiği ana denk gelir
    for (left in listOf(25 * min, 17 * min + 20_000, min + 1, min, 900L)) {
      val then = left - FocusService.untilTurn(left)
      assertTrue("$left", then <= 0 || Notifs.left(then) != Notifs.left(left))
      assertTrue("$left", FocusService.untilTurn(left) <= min + 20)
    }
    val now = System.currentTimeMillis()
    assertTrue(text(Notifs.session(c, Session(json(acc = 24 * min + 30_000, since = now)), now)).startsWith("Son dakika, mola"))
    val run = Notifs.session(c, Session(json(since = now)), now)
    assertEquals(Notification.VISIBILITY_PUBLIC, run.visibility)
    assertTrue(run.flags and Notification.FLAG_ONGOING_EVENT != 0)
  }

  @Test fun `geçişler kendi sesiyle, kendi kanalından gelir`() {
    val now = System.currentTimeMillis()
    if (android.os.Build.VERSION.SDK_INT >= 26) Notifs.manager(c).createNotificationChannel(android.app.NotificationChannel("signal", "eski", 4))
    Notifs.channels(c)
    assertNull(Notifs.manager(c).getNotificationChannel("signal"))
    for ((id, name) in listOf(Notifs.FOCUS to "odak", Notifs.REST to "mola", Notifs.DONE to "bitti")) {
      val ch = Notifs.manager(c).getNotificationChannel(id)
      assertEquals("android.resource://${c.packageName}/raw/$name", ch.sound.toString())
      assertEquals(4, ch.importance)
      assertTrue(c.resources.getIdentifier(name, "raw", c.packageName) != 0)
    }
    val live = Notifs.manager(c).getNotificationChannel("live")
    assertNull(live.sound); assertEquals(3, live.importance)
    Notifs.signal(c, Session(json(acc = 26 * min, since = now)), now)
    assertEquals(Notifs.REST, note(Notifs.SIGNAL_ID).channelId)
    Notifs.signal(c, Session(json(acc = 31 * min, since = now)), now)
    assertEquals(Notifs.FOCUS, note(Notifs.SIGNAL_ID).channelId)
    Notifs.done(c, Session(json()), 50 * min)
    assertEquals(Notifs.DONE, note(Notifs.DONE_ID).channelId)
  }

  @Test fun `widget'ta işaretlenen iş hatırlatılmaz`() {
    val r = JSONObject().put("id", "t:2026-12-30").put("type", "plan").put("at", 0).put("title", "Diş hekimi")
    val p = c.getSharedPreferences("planlay_lists", Context.MODE_PRIVATE)
    fun op(on: Boolean) = JSONObject().put("t", "task").put("list", "").put("item", "t").put("day", "2026-12-30").put("on", on)
    fun fire() { Notifs.manager(c).cancelAll(); ReminderReceiver().onReceive(c, Intent().setAction(ReminderReceiver.FIRE).putExtra("reminder", r.toString())) }
    p.edit().putString("ops", JSONArray().put(op(true)).toString()).commit(); fire()
    assertEquals(0, shadowOf(Notifs.manager(c)).allNotifications.size)
    p.edit().putString("ops", JSONArray().put(op(true)).put(op(false)).toString()).commit(); fire()
    assertEquals(1, shadowOf(Notifs.manager(c)).allNotifications.size)
  }

  @Test fun `servis başlatır, duraklatır, bitirir ve kaydı saklar`() {
    val svc = Robolectric.buildService(FocusService::class.java).create()
    fun send(action: String, f: Intent.() -> Unit = {}) = svc.get().onStartCommand(Intent(c, FocusService::class.java).setAction(action).apply(f), 0, 1)
    send(FocusService.START) { putExtra("session", json().toString()) }
    assertTrue(Store.load(c)!!.running)
    assertNotNull(note(Notifs.SESSION_ID))
    assertEquals(1, alarms().size)
    send(FocusService.PAUSE)
    assertTrue(!Store.load(c)!!.running)
    assertEquals(0, alarms().size)
    // on dakika odaklanılmış gibi
    Store.save(c, Session(json(acc = 10 * min)))
    send(FocusService.RESUME)
    send(FocusService.STOP)
    assertNull(Store.load(c))
    val log = JSONArray(Store.drain(c))
    assertEquals(1, log.length())
    assertEquals(10L, log.getJSONObject(0).getLong("ms") / min)
    assertEquals("[]", Store.drain(c))
  }

  @Test fun `süresi dolan oturum bitiş bildirimi verir`() {
    Store.save(c, Session(json(acc = 0, since = System.currentTimeMillis() - 56 * min)))
    Robolectric.buildService(FocusService::class.java).create().get().onStartCommand(Intent().setAction(FocusService.TICK), 0, 1)
    assertNull(Store.load(c))
    assertEquals("Rapor: oturum bitti", title(note(Notifs.DONE_ID)))
    assertEquals("50 dakika odaklandın.", text(note(Notifs.DONE_ID)))
  }

  @Test fun `hatırlatma kurulur, erteleme durur, iş kapanınca kalkar`() {
    val at = System.currentTimeMillis() + 60 * min
    val r = JSONObject().put("id", "t:1").put("type", "plan").put("taskId", "t").put("at", at).put("title", "Diş hekimi")
      .put("text", "14:30, 45 dk").put("path", "bugun").put("color", "#D3214B").put("session", json())
    Reminders.sync(c, JSONArray().put(r), setOf("t"))
    assertEquals(1, alarms().size)
    ReminderReceiver().onReceive(c, Intent().setAction(ReminderReceiver.FIRE).putExtra("reminder", r.toString()))
    val n = shadowOf(Notifs.manager(c)).allNotifications.last()
    assertEquals("Diş hekimi", title(n))
    assertEquals(listOf("Başla", "10 dk sonra"), n.actions.map { it.title.toString() })
    ReminderReceiver().onReceive(c, Intent().setAction(ReminderReceiver.SNOOZE).putExtra("reminder", r.toString()).putExtra("cancel", 5))
    assertEquals(2, alarms().size)
    Reminders.sync(c, JSONArray().put(r), setOf("t"))
    assertEquals(2, alarms().size)
    Reminders.sync(c, JSONArray(), emptySet())
    assertEquals(0, alarms().size)
  }
}
