package com.planlay.live

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Bir odak oturumu. Durum her zaman saatten hesaplanır; sayaç tutulmaz. Aynı hesap JS tarafında
 * src/lib/session.ts içinde de var, ikisi birlikte değişmeli.
 */
class Session(val json: JSONObject) {
  class Seg(val focus: Boolean, val ms: Long)

  val title: String get() = json.optString("title", "Odak")
  val color: String get() = json.optString("color", "#9A2B20")
  val restColor: String get() = json.optString("restColor", "#5A6636")
  val running: Boolean get() = json.optLong("since") > 0
  var hidden: Boolean
    get() = json.optBoolean("hidden")
    set(v) { json.put("hidden", v) }

  val segs: List<Seg>
    get() {
      val a = json.getJSONArray("segs")
      return List(a.length()) { a.getJSONObject(it).let { s -> Seg(s.getString("k") == "f", s.getLong("ms")) } }
    }
  val total: Long get() = segs.sumOf { it.ms }

  fun elapsed(now: Long): Long {
    val since = json.optLong("since")
    return (json.optLong("acc") + if (since > 0) maxOf(0, now - since) else 0).coerceIn(0, total)
  }

  fun isOver(now: Long) = elapsed(now) >= total

  /** Şu anki bölümün sırası ve bittiği an (geçen süre cinsinden) */
  fun at(now: Long): Pair<Int, Long> {
    val e = elapsed(now)
    var end = 0L
    val all = segs
    all.forEachIndexed { i, s -> end += s.ms; if (e < end) return i to end }
    return all.size - 1 to end
  }

  fun focusMs(now: Long): Long {
    val e = elapsed(now)
    var start = 0L
    var sum = 0L
    for (s in segs) {
      if (s.focus) sum += (e - start).coerceIn(0, s.ms)
      start += s.ms
    }
    return maxOf(0, sum - json.optLong("skipped"))
  }

  fun pause(now: Long) {
    json.put("acc", elapsed(now))
    json.put("since", 0L)
  }

  fun resume(now: Long) {
    if (!running) json.put("since", now)
  }

  fun skip(now: Long) {
    val e = elapsed(now)
    val (i, end) = at(now)
    if (segs[i].focus) json.put("skipped", json.optLong("skipped") + (end - e))
    json.put("acc", end)
    if (running) json.put("since", now)
  }

  fun extend(now: Long, ms: Long) {
    val seg = json.getJSONArray("segs").getJSONObject(at(now).first)
    seg.put("ms", seg.getLong("ms") + ms)
  }
}

object Store {
  private fun prefs(c: Context) = c.getSharedPreferences("planlay_live", Context.MODE_PRIVATE)

  fun load(c: Context): Session? = prefs(c).getString("session", null)?.let {
    runCatching { Session(JSONObject(it)).also { s -> s.segs } }.getOrNull()
  }

  fun save(c: Context, s: Session?) {
    prefs(c).edit().apply { if (s == null) remove("session") else putString("session", s.json.toString()) }.apply()
  }

  /** Biten oturum, uygulama açılıp okuyana kadar burada bekler */
  @Synchronized
  fun finish(c: Context, s: Session, now: Long): Long {
    val ms = s.focusMs(now)
    if (ms >= 60_000) {
      val log = JSONArray(prefs(c).getString("log", "[]"))
      log.put(JSONObject().put("id", s.json.optString("id")).put("taskId", s.json.optString("taskId"))
        .put("kind", s.json.optString("kind")).put("title", s.title).put("ms", ms).put("at", now)
        .put("full", s.isOver(now)))
      prefs(c).edit().putString("log", log.toString()).apply()
    }
    save(c, null)
    return ms
  }

  @Synchronized
  fun drain(c: Context): String {
    val log = prefs(c).getString("log", "[]")!!
    prefs(c).edit().remove("log").apply()
    return log
  }

  fun list(c: Context, key: String) = JSONArray(prefs(c).getString(key, "[]"))
  fun putList(c: Context, key: String, a: JSONArray) = prefs(c).edit().putString(key, a.toString()).apply()
}
