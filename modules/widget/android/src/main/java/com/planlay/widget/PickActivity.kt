package com.planlay.widget

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Intent
import android.os.Bundle
import android.util.TypedValue
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import org.json.JSONObject

/** Widget eklenirken hangi listenin gösterileceğini sorar; "Yeniden ayarla" ile de açılır. */
class PickActivity : Activity() {
  private var id = AppWidgetManager.INVALID_APPWIDGET_ID

  override fun onCreate(b: Bundle?) {
    super.onCreate(b)
    // vazgeçilirse widget eklenmez
    setResult(RESULT_CANCELED)
    id = intent?.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID) ?: AppWidgetManager.INVALID_APPWIDGET_ID
    if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return finish()
    // uygulama hiç açılmadıysa ya da tek liste varsa sorulacak bir şey yok
    val lists = Lists.all(this).orEmpty()
    if (lists.size < 2) return choose(lists.firstOrNull())
    setContentView(page(lists))
  }

  private fun choose(l: JSONObject?) {
    val s = Lists.state(this, id)
    if (l != null) s.put("cur", l.getString("id"))
    Lists.put(this, id, s.put("view", "").put("edit", false))
    val m = AppWidgetManager.getInstance(this)
    m.updateAppWidget(id, Render.widget(this, m, id))
    ListWidget.arm(this)
    setResult(RESULT_OK, Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id))
    finish()
  }

  private fun px(dp: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, dp.toFloat(), resources.displayMetrics).toInt()
  private fun page(lists: List<JSONObject>): View {
    val col = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(px(22), px(28), px(22), px(28)) }
    val head = LayoutInflater.from(this).inflate(R.layout.w_note, col, false)
    head.setPadding(0, 0, 0, px(12))
    head.findViewById<ImageView>(R.id.w_serif).apply { val t = "Hangi liste?"; setImageBitmap(Render.serif(this@PickActivity, t, 32f, 300f)); contentDescription = t }
    head.findViewById<TextView>(R.id.w_text).text = "Sonra widget’taki addan değiştirebilirsin."
    col.addView(head)
    val now = Lists.state(this, id).optString("cur")
    val day = Day.of(System.currentTimeMillis())
    for (l in lists) {
      val on = l.getString("id") == now
      val st = Style.of(l)
      val row = LayoutInflater.from(this).inflate(if (on) R.layout.w_choice_on else R.layout.w_choice, col, false)
      row.minimumHeight = px(64)
      row.findViewById<ImageView>(R.id.w_icon).setImageResource(st.icon)
      row.findViewById<TextView>(R.id.w_text).text = l.getString("name")
      row.findViewById<TextView>(R.id.w_count).text = "${l.items().count { !st.done(it, day) }} ${st.word}"
      row.setOnClickListener { choose(l) }
      col.addView(row)
    }
    return LinearLayout(this).apply {
      fitsSystemWindows = true
      addView(View(this@PickActivity).apply { setBackgroundResource(R.drawable.w_edge) }, LinearLayout.LayoutParams(px(16), ViewGroup.LayoutParams.MATCH_PARENT))
      addView(ScrollView(this@PickActivity).apply { addView(col) }, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
    }
  }
}
