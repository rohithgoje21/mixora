package expo.modules.processtextaction

import android.app.Activity
import android.content.Intent
import android.os.Build
import android.view.View
import android.view.WindowInsetsController
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Acts on the translucent ProcessTextActivity that Android opened for
// "Translate with Mixora". The selected text itself reaches JS as the root
// component's initial props (see app.plugin.js), so this module only closes
// the sheet -- with or without a replacement for the caller.
class ProcessTextActionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ProcessTextAction")

    // Sends the translation back to the app the text was selected in,
    // replacing the selection. Android ignores the result if the selection
    // was read-only.
    Function("replaceText") { text: String ->
      val activity = processTextActivity() ?: return@Function false
      activity.setResult(
        Activity.RESULT_OK,
        Intent().putExtra(Intent.EXTRA_PROCESS_TEXT, text as CharSequence)
      )
      activity.finish()
      true
    }

    Function("closeProcessText") {
      val activity = processTextActivity() ?: return@Function false
      activity.setResult(Activity.RESULT_CANCELED)
      activity.finish()
      true
    }

    // Makes the status bar and the 3-button navigation bar follow the app's
    // own theme (Settings > Theme), not the phone's: light icons on dark,
    // dark icons on light, and no grey contrast strip behind the buttons.
    Function("setSystemBarsDark") { dark: Boolean ->
      val activity = appContext.currentActivity ?: return@Function false
      activity.runOnUiThread { applySystemBars(activity, dark) }
      true
    }
  }

  private fun applySystemBars(activity: Activity, dark: Boolean) {
    val window = activity.window ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
        WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
      window.insetsController?.setSystemBarsAppearance(if (dark) 0 else mask, mask)
    } else {
      @Suppress("DEPRECATION")
      val flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
      val decor = window.decorView
      @Suppress("DEPRECATION")
      decor.systemUiVisibility =
        if (dark) decor.systemUiVisibility and flags.inv() else decor.systemUiVisibility or flags
    }
  }

  // Never touch MainActivity: only finish the sheet activity, opened either
  // by PROCESS_TEXT or by the "Translate copied text" Quick Settings tile.
  private fun processTextActivity(): Activity? {
    val activity = appContext.currentActivity ?: return null
    return activity.takeIf { it.intent?.action in SHEET_ACTIONS }
  }

  companion object {
    private val SHEET_ACTIONS = setOf(
      Intent.ACTION_PROCESS_TEXT,
      "com.rohithgoje.mixora.TRANSLATE_CLIPBOARD"
    )
  }
}
