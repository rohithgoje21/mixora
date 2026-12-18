package expo.modules.processtextaction

import android.app.Activity
import android.content.Intent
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
