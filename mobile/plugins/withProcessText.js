/* Expo config plugin: Android "select text -> Translate" (ACTION_PROCESS_TEXT) and "Share" (ACTION_SEND).
   The result is a floating popup over the current app, not the full Brave Translate screen:
   1) AndroidManifest: a translucent .PopupActivity owns both intent-filters.
   2) PopupActivity.kt: renders the React component "btpopup" (Popup.js) with prop { text }.
   3) res/values/bt_popup_styles.xml: transparent window theme (no OEM preview window); res/values-v31 + drawable/bt_splash_logo.xml: own splash logo.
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
    <item name="android:windowDisablePreview">true</item>
  </style>
</resources>
`;

// Android 12+: the system splash (shown before React renders) uses our own logo instead of the OEM grey placeholder.
const STYLES_V31 = `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <style name="Theme.BtPopup" parent="Theme.AppCompat.DayNight.NoActionBar">
    <item name="android:windowIsTranslucent">true</item>
    <item name="android:windowBackground">@android:color/transparent</item>
    <item name="android:windowContentOverlay">@null</item>
    <item name="android:backgroundDimEnabled">false</item>
    <item name="android:statusBarColor">@android:color/transparent</item>
    <item name="android:windowDisablePreview">false</item>
    <item name="android:windowSplashScreenBackground">#4f46e5</item>
    <item name="android:windowSplashScreenAnimatedIcon">@drawable/bt_splash_logo</item>
  </style>
</resources>
`;

// Hand-drawn logo (two overlapping speech bubbles, white on the accent colour), 108dp canvas, art inside the 66dp safe zone.
const LOGO = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
  <group android:pivotX="54" android:pivotY="54" android:scaleX="0.75" android:scaleY="0.75">
    <path android:fillColor="#FFFFFFFF"
      android:pathData="M36,34 h22 a6,6 0 0 1 6,6 v14 a6,6 0 0 1 -6,6 h-14 l-8,7 v-7 a6,6 0 0 1 -6,-6 v-14 a6,6 0 0 1 6,-6 z" />
    <path android:fillColor="#B3FFFFFF"
      android:pathData="M50,50 h22 a6,6 0 0 1 6,6 v14 a6,6 0 0 1 -6,6 h-2 v7 l-8,-7 h-12 a6,6 0 0 1 -6,-6 v-14 a6,6 0 0 1 6,-6 z" />
  </group>
</vector>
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
    const v31Dir = path.join(root, 'app', 'src', 'main', 'res', 'values-v31');
    const dDir = path.join(root, 'app', 'src', 'main', 'res', 'drawable');
    fs.mkdirSync(vDir, { recursive: true });
    fs.mkdirSync(v31Dir, { recursive: true });
    fs.mkdirSync(dDir, { recursive: true });
    fs.writeFileSync(path.join(kDir, 'PopupActivity.kt'), KOTLIN(pkg));
    fs.writeFileSync(path.join(vDir, 'bt_popup_styles.xml'), STYLES);
    fs.writeFileSync(path.join(v31Dir, 'bt_popup_styles.xml'), STYLES_V31);
    fs.writeFileSync(path.join(dDir, 'bt_splash_logo.xml'), LOGO);
    return cfg;
  }]);
}

module.exports = (config) => writeFiles(addActivity(config));
