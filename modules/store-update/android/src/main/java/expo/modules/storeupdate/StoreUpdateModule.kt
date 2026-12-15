package expo.modules.storeupdate

import com.google.android.play.core.appupdate.AppUpdateManagerFactory
import com.google.android.play.core.install.model.UpdateAvailability
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Asks Google Play whether it has a newer build of this app for this install
// (src/lib/storeUpdate.ts). Play answers for whichever track the person is on
// (closed testing too), and only for an app installed from Play: anywhere else
// (a sideloaded or development build) it fails, and the answer is null.
class StoreUpdateModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StoreUpdate")

    // { available, versionCode } from Play, or null if Play couldn't say.
    AsyncFunction("check") { promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.resolve(null)
        return@AsyncFunction
      }
      AppUpdateManagerFactory.create(context).appUpdateInfo
        .addOnSuccessListener { info ->
          promise.resolve(
            mapOf(
              "available" to (info.updateAvailability() == UpdateAvailability.UPDATE_AVAILABLE),
              "versionCode" to info.availableVersionCode(),
            )
          )
        }
        .addOnFailureListener { promise.resolve(null) }
    }
  }
}
