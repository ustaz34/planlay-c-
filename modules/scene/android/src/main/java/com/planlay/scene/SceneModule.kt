package com.planlay.scene

import android.graphics.Typeface
import com.facebook.react.common.assets.ReactFontManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SceneModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("Scene")
    // AsyncFunction kendi iş parçacığında çalışır: çözümleme ve yazı ölçümü parmağı bekletmez
    AsyncFunction("load") { key: Int, i: Int, json: String, fonts: Map<String, String> ->
      val faces = fonts.mapValues { ReactFontManager.getInstance().getTypeface(it.value, Typeface.NORMAL, context.assets) }
      Shots.put(key, i, Shot(json, faces))
    }
    View(SceneView::class) {
      Prop("shot") { v: SceneView, n: Int -> v.shot = n }
      Prop("level") { v: SceneView, z: Float -> v.level = z }
      Prop("lo") { v: SceneView, n: Int -> v.lo = n }
      Prop("hi") { v: SceneView, n: Int -> v.hi = n }
    }
  }
}
