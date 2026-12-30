package com.planlay.widget

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WidgetModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ListWidget")
    Events("onOps")
    OnCreate { ListWidget.listener = { sendEvent("onOps") } }
    OnDestroy { ListWidget.listener = null }

    AsyncFunction("sync") { lists: String, agenda: String, seen: Double ->
      Lists.sync(context, lists, agenda, seen.toLong())
      Render.refresh(context)
    }
    Function("settle") { seq: Double -> Lists.settle(context, seq.toLong()) }
    Function("ops") { after: Double -> Lists.ops(context, after.toLong()) }
  }
}
