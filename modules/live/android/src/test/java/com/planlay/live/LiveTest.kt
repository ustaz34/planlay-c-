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
    assertTrue(text(run).startsWith("1/2. tur, mola"))
    assertEquals(3, run.actions.size)
    val rest = Notifs.session(c, Session(json(acc = 26 * min, since = now)), now)
    assertEquals("Mola", title(rest))
    assertEquals("Molayı geç", rest.actions[1].title.toString())
    val stop = Notifs.session(c, Session(json(acc = 31 * min)), now)
    assertEquals("Duraklatıldı, 24:00 kaldı", text(stop))
    assertEquals(listOf("Devam et", "Bitir"), stop.actions.map { it.title.toString() })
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
