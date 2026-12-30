package com.planlay.scene

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Typeface
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.widget.FrameLayout
import android.widget.ScrollView
import androidx.test.core.app.ApplicationProvider
import com.swmansion.gesturehandler.core.GestureHandler
import com.swmansion.gesturehandler.core.GestureHandlerOrchestrator
import com.swmansion.gesturehandler.core.GestureHandlerInteractionController
import com.swmansion.gesturehandler.core.GestureHandlerRegistry
import com.swmansion.gesturehandler.core.ManualGestureHandler
import com.swmansion.gesturehandler.core.NativeViewGestureHandler
import com.swmansion.gesturehandler.core.PinchGestureHandler
import com.swmansion.gesturehandler.react.RNViewConfigurationHelper
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/** Geçiş tuvali ve iki parmağın kaydırmayı durdurması. Telefondaki akıcılığın yerini tutmaz. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [36], application = android.app.Application::class, qualifiers = "w411dp-h891dp-xhdpi")
class SceneTest {
  private val c get() = ApplicationProvider.getApplicationContext<Context>()
  private val fonts = File(System.getProperty("fonts") ?: "../../../node_modules/@expo-google-fonts")
  private fun face(f: String) = File(fonts, f).takeIf { it.exists() }?.let { Typeface.createFromFile(it) } ?: Typeface.DEFAULT
  private val faces get() = mapOf(
    "r" to face("familjen-grotesk/400Regular/FamiljenGrotesk_400Regular.ttf"), "m" to face("familjen-grotesk/500Medium/FamiljenGrotesk_500Medium.ttf"),
    "s" to face("familjen-grotesk/600SemiBold/FamiljenGrotesk_600SemiBold.ttf"), "b" to face("familjen-grotesk/700Bold/FamiljenGrotesk_700Bold.ttf"), "serif" to face("fraunces/400Regular/Fraunces_400Regular.ttf"))
  private fun json(n: String) = File("../fixtures/$n.json").readText()

  @Test fun `bütün sahneler her anında çizilir`() {
    val w = 716; val h = 1200
    for ((theme, bg) in listOf("acik" to "#F3EADA", "koyu" to "#1C1512")) {
      val key = if (theme == "acik") 1 else 2
      for (i in 0..2) Shots.put(key, i, Shot(json("$theme-$i"), faces))
      for (z in listOf(0f, 0.35f, 0.7f, 1f, 1.35f, 1.7f, 2f, 2.35f, 2.7f, 3f)) {
        val b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        b.eraseColor(Color.parseColor(bg))
        SceneView.paint(Canvas(b), w, h, 2f, key, z, 0, 2)
        var other = 0
        for (x in 0 until w step 7) for (y in 0 until h step 7) if (b.getPixel(x, y) != Color.parseColor(bg)) other++
        assertTrue("$theme $z boş", other > 200)
        System.getProperty("scene.out")?.let { File(it).mkdirs(); File(it, "$theme-$z.png").outputStream().use { o -> b.compress(Bitmap.CompressFormat.PNG, 100, o) } }
      }
    }
    // eski geçişin geç gelen sahnesi yenisinin yerine geçmez
    val now = Shots.get(2, 0)
    Shots.put(1, 0, Shot(json("acik-0"), faces))
    assertEquals(now, Shots.get(2, 0)); assertEquals(null, Shots.get(1, 0))
  }
  @Test fun `renk web sırasından okunur`() {
    assertEquals(0x1F2B3A67, Shot.css("#2B3A671F")); assertEquals(Color.parseColor("#2B3A67"), Shot.css("#2B3A67"))
  }

  // ---- src/app/(tabs)/plan.tsx içindeki kurulumun aynısı: kaydırma, iki parmak ve kıstırma birlikte tanınır
  private inner class Rig {
    val scroll = ScrollView(c).apply { addView(View(c).apply { minimumHeight = 5000 }) }
    val wrap = FrameLayout(c).apply { addView(scroll, 800, 1200) }
    val root = FrameLayout(c).apply { addView(wrap, 800, 1200) }
    val native = NativeViewGestureHandler(); val two = ManualGestureHandler(); val pinch = PinchGestureHandler()
    val all = mapOf<View, ArrayList<GestureHandler>>(scroll to arrayListOf(native), wrap to arrayListOf(pinch, two))
    val run = GestureHandlerOrchestrator(root, object : GestureHandlerRegistry { override fun getHandlersForView(view: View) = all[view]; override fun getHandlersForViewWithTag(viewTag: Int) = null }, RNViewConfigurationHelper(), root, object : com.swmansion.gesturehandler.core.OnJSResponderCancelListener { override fun onCancelJSResponderRequested(handler: GestureHandler) {} }).apply { minimumAlphaForTraversal = 0.1f }
    init {
      root.measure(View.MeasureSpec.makeMeasureSpec(800, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(1200, View.MeasureSpec.EXACTLY)); root.layout(0, 0, 800, 1200)
      val friends = object : GestureHandlerInteractionController {
        override fun shouldWaitForHandlerFailure(handler: GestureHandler, otherHandler: GestureHandler) = false
        override fun shouldRequireHandlerToWaitForFailure(handler: GestureHandler, otherHandler: GestureHandler) = false
        override fun shouldRecognizeSimultaneously(handler: GestureHandler, otherHandler: GestureHandler) = true
        override fun shouldHandlerBeCancelledBy(handler: GestureHandler, otherHandler: GestureHandler) = false
      }
      listOf(native, two, pinch).forEachIndexed { i, h -> h.tag = i + 1; h.setInteractionController(friends) }
    }
    val down = SystemClock.uptimeMillis(); var t = down
    fun send(action: Int, vararg p: Pair<Float, Float>) {
      t += 16
      val props = Array(p.size) { i -> MotionEvent.PointerProperties().apply { id = i; toolType = MotionEvent.TOOL_TYPE_FINGER } }
      val at = Array(p.size) { i -> MotionEvent.PointerCoords().apply { x = p[i].first; y = p[i].second; pressure = 1f; size = 1f } }
      val e = MotionEvent.obtain(down, t, action, p.size, props, at, 0, 0, 1f, 1f, 0, 0, android.view.InputDevice.SOURCE_TOUCHSCREEN, 0)
      run.onTouchEvent(e); e.recycle()
      // plan.tsx onTouchesDown; burada dokunma verisi yerel kitaplık istediğinden olay elle verilir
      if (action and MotionEvent.ACTION_MASK == MotionEvent.ACTION_POINTER_DOWN && p.size >= 2) { two.activate(force = true); native.fail() }
    }
  }

  @Test fun `tek parmak kaydırır, ikinci parmak değdiği anda kaydırma durur`() {
    val r = Rig()
    var y = 900f
    r.send(MotionEvent.ACTION_DOWN, 400f to y)
    repeat(12) { y -= 20; r.send(MotionEvent.ACTION_MOVE, 400f to y) }
    val moved = r.scroll.scrollY
    assertTrue("tek parmak kaydırmadı", moved > 100)
    assertEquals(GestureHandler.STATE_ACTIVE, r.native.state)
    r.send(MotionEvent.ACTION_POINTER_DOWN or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), 400f to y, 300f to 300f)
    assertTrue("kaydırma bitmedi", r.native.state != GestureHandler.STATE_ACTIVE)
    assertEquals(GestureHandler.STATE_ACTIVE, r.two.state)
    // iki parmak birlikte yürür: sayfa yerinde kalır
    repeat(12) { y -= 20; r.send(MotionEvent.ACTION_MOVE, 400f to y, 300f to 300f - it * 20) }
    assertEquals(moved, r.scroll.scrollY)
  }
  @Test fun `iki parmakla başlanırsa sayfa hiç kaymaz, kıstırma tanınır`() {
    val r = Rig()
    r.send(MotionEvent.ACTION_DOWN, 400f to 700f)
    r.send(MotionEvent.ACTION_POINTER_DOWN or (1 shl MotionEvent.ACTION_POINTER_INDEX_SHIFT), 400f to 700f, 400f to 500f)
    repeat(20) { r.send(MotionEvent.ACTION_MOVE, 400f to 700f + it * 12, 400f to 500f - it * 12) }
    assertEquals(0, r.scroll.scrollY)
    assertEquals(GestureHandler.STATE_ACTIVE, r.pinch.state)
    assertTrue(r.pinch.scale > 1.5)
  }
}
