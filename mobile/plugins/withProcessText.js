/* Expo config plugin: Android "select text -> Translate" (ACTION_PROCESS_TEXT) and "Share" (ACTION_SEND).
   The result is a floating popup over the current app, not the full Brave Translate screen:
   1) AndroidManifest: a translucent .PopupActivity owns both intent-filters.
   2) PopupActivity.kt: renders the React component "btpopup" (Popup.js) with prop { text }.
   3) res/values/bt_popup_styles.xml: transparent window theme.
   Needs a dev build / EAS (native code). Does not work in Expo Go. */
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const KOTLIN = (pkg) => `package ${pkg}

import android.content.Intent
import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import expo.modules.ReactActivityDelegateWrapper

class PopupActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(null)
  }

  override fun getMainComponentName(): String = "btpopup"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
    ReactActivityDelegateWrapper(this, object : DefaultReactActivityDelegate(this, mainComponentName) {
      override fun getLaunchOptions(): Bundle = Bundle().apply {
        putString("text", incomingText())
        putBoolean("pick", pickMode())
      }
    })

  private fun pickMode(): Boolean = intent?.getBooleanExtra("bt.pick", false) == true

  private fun incomingText(): String {
    val key = if (intent?.action == Intent.ACTION_PROCESS_TEXT) Intent.EXTRA_PROCESS_TEXT else Intent.EXTRA_TEXT
    return intent?.getCharSequenceExtra(key)?.toString() ?: ""
  }
}
`;

const STYLES = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.BtPopup" parent="Theme.AppCompat.DayNight.NoActionBar">
    <item name="android:windowIsTranslucent">true</item>
    <item name="android:windowBackground">@android:color/transparent</item>
    <item name="android:windowContentOverlay">@null</item>
    <item name="android:backgroundDimEnabled">false</item>
    <item name="android:statusBarColor">@android:color/transparent</item>
  </style>
</resources>
`;

const textFilter = (action) => ({
  action: [{ $: { 'android:name': action } }],
  category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
  data: [{ $: { 'android:mimeType': 'text/plain' } }]
});

function addActivity(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    app.activity = app.activity || [];
    if (!app.activity.some((a) => a.$['android:name'] === '.PopupActivity')) {
      app.activity.push({
        $: {
          'android:name': '.PopupActivity',
          'android:exported': 'true',
          'android:theme': '@style/Theme.BtPopup',
          'android:excludeFromRecents': 'true',
          'android:taskAffinity': '',
          'android:configChanges': 'keyboard|keyboardHidden|orientation|screenSize|screenLayout|uiMode'
        },
        'intent-filter': [textFilter('android.intent.action.PROCESS_TEXT'), textFilter('android.intent.action.SEND')]
      });
    }
    return cfg;
  });
}

function writeFiles(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    const pkg = cfg.android && cfg.android.package;
    if (!pkg) throw new Error('withProcessText: android.package missing in app.json');
    const root = cfg.modRequest.platformProjectRoot;
    const kDir = path.join(root, 'app', 'src', 'main', 'java', ...pkg.split('.'));
    const vDir = path.join(root, 'app', 'src', 'main', 'res', 'values');
    fs.mkdirSync(kDir, { recursive: true });
    fs.mkdirSync(vDir, { recursive: true });
    fs.writeFileSync(path.join(kDir, 'PopupActivity.kt'), KOTLIN(pkg));
    fs.writeFileSync(path.join(vDir, 'bt_popup_styles.xml'), STYLES);
    return cfg;
  }]);
}

module.exports = (config) => writeFiles(addActivity(config));
