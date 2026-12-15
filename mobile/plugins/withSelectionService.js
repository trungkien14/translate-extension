/* Expo config plugin: Android AccessibilityService that translates text in ANY app.
   1) On selection it shows a floating button; tapping it opens PopupActivity (see withProcessText.js).
   2) A movable bubble starts "tap mode": tap a text block, then pick the word or sentence in the popup.
      (Character positions reported by apps proved unreliable, so they are not used.)
   Logs tag "BTSel" with package + length only (never the text).
   Writes SelectionService.kt + res/xml/bt_accessibility_config.xml, adds the <service> to AndroidManifest,
   adds a description string. Needs EAS/dev build (native code). The user must enable it by hand:
   Settings > Accessibility > Brave Translate. Password fields are ignored. */
const fs = require('fs');
const path = require('path');
const { AndroidConfig, withAndroidManifest, withDangerousMod, withStringsXml } = require('expo/config-plugins');

const KOTLIN = (pkg) => `package ${pkg}

import android.accessibilityservice.AccessibilityService
import android.app.Activity
import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.IntentFilter
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Gravity
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import android.widget.TextView
import android.widget.Toast

class SelectionService : AccessibilityService() {
  private var button: View? = null
  private val handler = Handler(Looper.getMainLooper())
  private val hide = Runnable { hideButton() }
  private var bubble: View? = null
  private var overlay: View? = null
  private var closeTarget: View? = null
  private val cancelTap = Runnable { endTapMode() }

  /* Screen off -> hide the bubble (it would be drawn over the lock screen). Unlocked -> show it again if the user wants it. */
  private val screenReceiver = object : BroadcastReceiver() {
    override fun onReceive(c: Context?, i: Intent?) {
      when (i?.action) {
        Intent.ACTION_SCREEN_OFF -> { hideButton(); removeBubble() }
        Intent.ACTION_USER_PRESENT -> if (wanted(this@SelectionService)) showBubble()
      }
    }
  }

  private val wm get() = getSystemService(WINDOW_SERVICE) as WindowManager

  companion object {
    var instance: SelectionService? = null
    fun wanted(c: Context) = c.getSharedPreferences("bt", 0).getBoolean("bubble", true)
    fun setWanted(c: Context, on: Boolean) = c.getSharedPreferences("bt", 0).edit().putBoolean("bubble", on).apply()
  }

  override fun onServiceConnected() {
    instance = this
    val f = IntentFilter(Intent.ACTION_SCREEN_OFF)
    f.addAction(Intent.ACTION_USER_PRESENT)
    registerReceiver(screenReceiver, f)
    val locked = (getSystemService(KEYGUARD_SERVICE) as KeyguardManager).isKeyguardLocked
    if (wanted(this) && !locked) showBubble() else mark(false)
  }

  /* Marker file = "bubble is on screen"; App.js reads it to position the switch. */
  private fun mark(on: Boolean) {
    val f = java.io.File(filesDir, "bt_bubble_on")
    if (on) f.createNewFile() else f.delete()
  }

  fun showBubble() {
    if (bubble != null) {
      if (bubble?.isAttachedToWindow == true) { mark(true); return }
      bubble = null // stale reference: the system already dropped the window
    }
    val d = resources.displayMetrics.density
    val v = pill("文")
    v.alpha = 0.7f
    v.setOnClickListener { startTapMode() }
    val lp = overlayParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT)
    lp.gravity = Gravity.START or Gravity.CENTER_VERTICAL
    lp.x = (4 * d).toInt()
    makeDraggable(v, lp)
    wm.addView(v, lp)
    bubble = v
    mark(true)
  }

  fun removeBubble() {
    hideCloseTarget()
    endTapMode()
    bubble?.let {
      try { wm.removeView(it) } catch (e: IllegalArgumentException) { Log.w("BTSel", "bubble already gone") }
    }
    bubble = null
    mark(false)
  }

  /* Tap = tap mode, drag = move, drop on the bottom target = off until turned on again in the app. */
  private fun makeDraggable(v: View, lp: WindowManager.LayoutParams) {
    val slop = ViewConfiguration.get(this).scaledTouchSlop
    var downX = 0f
    var downY = 0f
    var startX = 0
    var startY = 0
    var dragging = false
    v.setOnTouchListener { _, m ->
      val overClose = m.rawY > resources.displayMetrics.heightPixels * 0.82f
      when (m.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          downX = m.rawX
          downY = m.rawY
          startX = lp.x
          startY = lp.y
          dragging = false
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = m.rawX - downX
          val dy = m.rawY - downY
          if (!dragging && (Math.abs(dx) > slop || Math.abs(dy) > slop)) {
            dragging = true
            showCloseTarget()
          }
          if (dragging) {
            lp.x = startX + dx.toInt()
            lp.y = startY + dy.toInt()
            wm.updateViewLayout(v, lp)
            closeTarget?.alpha = if (overClose) 1f else 0.6f
          }
        }
        MotionEvent.ACTION_UP -> {
          hideCloseTarget()
          if (!dragging) {
            v.performClick()
          } else if (overClose) {
            setWanted(this, false)
            removeBubble()
            Toast.makeText(this, "Đã tắt bong bóng. Mở app > Cài đặt để bật lại.", Toast.LENGTH_LONG).show()
          }
        }
        MotionEvent.ACTION_CANCEL -> hideCloseTarget()
      }
      true
    }
  }

  private fun showCloseTarget() {
    val v = pill("✕ Thả vào đây để tắt")
    v.alpha = 0.6f
    val lp = overlayParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT)
    lp.gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
    lp.y = (48 * resources.displayMetrics.density).toInt()
    wm.addView(v, lp)
    closeTarget = v
  }

  private fun hideCloseTarget() {
    closeTarget?.let { wm.removeView(it) }
    closeTarget = null
  }

  private fun pill(label: String): TextView {
    val d = resources.displayMetrics.density
    val v = TextView(this)
    v.text = label
    v.setTextColor(Color.WHITE)
    v.textSize = 16f
    v.setPadding((18 * d).toInt(), (12 * d).toInt(), (18 * d).toInt(), (12 * d).toInt())
    v.background = GradientDrawable().apply {
      setColor(Color.parseColor("#4f46e5"))
      cornerRadius = 24 * d
    }
    return v
  }

  private fun overlayParams(w: Int, h: Int) = WindowManager.LayoutParams(
    w, h,
    WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
    PixelFormat.TRANSLUCENT
  )

  private fun startTapMode() {
    endTapMode()
    hideButton()
    val v = TextView(this)
    v.text = "Chạm vào đoạn chữ cần dịch"
    v.gravity = Gravity.CENTER_HORIZONTAL
    v.setTextColor(Color.WHITE)
    v.textSize = 16f
    v.setPadding(0, (48 * resources.displayMetrics.density).toInt(), 0, 0)
    v.setShadowLayer(8f, 0f, 0f, Color.BLACK)
    v.setBackgroundColor(Color.parseColor("#33000000"))
    var x = 0
    var y = 0
    v.setOnTouchListener { _, m ->
      x = m.rawX.toInt()
      y = m.rawY.toInt()
      false
    }
    v.setOnClickListener { pick(x, y) }
    wm.addView(v, overlayParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT))
    overlay = v
    handler.postDelayed(cancelTap, 10000)
  }

  private fun endTapMode() {
    handler.removeCallbacks(cancelTap)
    overlay?.let { wm.removeView(it) }
    overlay = null
  }

  private fun pick(x: Int, y: Int) {
    endTapMode()
    val node = nodeAt(x, y)
    val full = (node?.text?.takeIf { it.isNotBlank() } ?: node?.contentDescription)?.toString()
    if (full.isNullOrBlank()) {
      Toast.makeText(this, "Không thấy chữ ở đây", Toast.LENGTH_SHORT).show()
      return
    }
    Log.d("BTSel", "tap len=" + full.length)
    openPopup(full.trim().take(2000), true)
  }

  private fun nodeAt(x: Int, y: Int): AccessibilityNodeInfo? {
    val bounds = Rect()
    for (w in windows) {
      if (w.type != AccessibilityWindowInfo.TYPE_APPLICATION) continue
      w.getBoundsInScreen(bounds)
      if (bounds.contains(x, y)) return w.root?.let { find(it, x, y) }
    }
    return null
  }

  private fun find(node: AccessibilityNodeInfo, x: Int, y: Int): AccessibilityNodeInfo? {
    if (!node.isVisibleToUser) return null
    for (i in node.childCount - 1 downTo 0) {
      val child = node.getChild(i) ?: continue
      find(child, x, y)?.let { return it }
    }
    val r = Rect()
    node.getBoundsInScreen(r)
    val hasText = !node.text.isNullOrBlank() || !node.contentDescription.isNullOrBlank()
    return if (hasText && !node.isPassword && r.contains(x, y)) node else null
  }

  private fun openPopup(sel: String, pickWord: Boolean = false) {
    startActivity(Intent(this, PopupActivity::class.java)
      .setAction(Intent.ACTION_SEND)
      .setType("text/plain")
      .putExtra(Intent.EXTRA_TEXT, sel)
      .putExtra("bt.pick", pickWord)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK))
  }

  override fun onAccessibilityEvent(e: AccessibilityEvent?) {
    if (e == null || e.eventType != AccessibilityEvent.TYPE_VIEW_TEXT_SELECTION_CHANGED) return
    if (e.packageName?.toString() == packageName) return
    val node = e.source
    if (node?.isPassword == true) return
    val text: CharSequence = node?.text ?: e.text.firstOrNull() ?: return
    var s = node?.textSelectionStart ?: -1
    var t = node?.textSelectionEnd ?: -1
    if (s < 0 || t <= s) { s = e.fromIndex; t = e.toIndex }
    if (s < 0 || t <= s || t > text.length) {
      hideButton()
      return
    }
    val sel = text.subSequence(s, t).toString()
    Log.d("BTSel", "pkg=" + e.packageName + " len=" + sel.length)
    showButton(sel)
  }

  private fun showButton(sel: String) {
    hideButton()
    val d = resources.displayMetrics.density
    val v = pill("Dịch")
    v.setOnClickListener {
      hideButton()
      openPopup(sel)
    }
    val lp = overlayParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT)
    lp.gravity = Gravity.END or Gravity.CENTER_VERTICAL
    lp.x = (8 * d).toInt()
    wm.addView(v, lp)
    button = v
    handler.postDelayed(hide, 6000)
  }

  private fun hideButton() {
    handler.removeCallbacks(hide)
    button?.let { wm.removeView(it) }
    button = null
  }

  override fun onDestroy() {
    instance = null
    try { unregisterReceiver(screenReceiver) } catch (e: IllegalArgumentException) { }
    hideButton()
    removeBubble()
    super.onDestroy()
  }

  override fun onInterrupt() {}
}

/* No UI: the app's on/off buttons start this to show or hide the bubble. */
class BubbleActivity : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    val on = intent.getBooleanExtra("bt.on", true)
    SelectionService.setWanted(this, on)
    val service = SelectionService.instance
    if (on) service?.showBubble() else service?.removeBubble()
    Log.d("BTSel", "bubble on=" + on + " service=" + (service != null))
    if (service == null) java.io.File(filesDir, "bt_bubble_on").delete() // clear a stale marker
    var msg = if (on) "Đã bật bong bóng" else "Đã tắt bong bóng"
    if (on && service == null) {
      msg = "Hãy bật Brave Translate trong Trợ năng"
      startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
    }
    Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
    finish()
  }
}
`;

const XML = `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeViewTextSelectionChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:canRetrieveWindowContent="true"
    android:accessibilityFlags="flagRetrieveInteractiveWindows"
    android:notificationTimeout="200"
    android:description="@string/bt_selection_service_desc" />
`;

function addService(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    app.service = app.service || [];
    const has = app.service.some((s) => s.$['android:name'] === '.SelectionService');
    if (!has) {
      app.service.push({
        $: {
          'android:name': '.SelectionService',
          'android:exported': 'true',
          'android:label': 'Brave Translate',
          'android:permission': 'android.permission.BIND_ACCESSIBILITY_SERVICE'
        },
        'intent-filter': [{ action: [{ $: { 'android:name': 'android.accessibilityservice.AccessibilityService' } }] }],
        'meta-data': [{ $: { 'android:name': 'android.accessibilityservice', 'android:resource': '@xml/bt_accessibility_config' } }]
      });
    }
    app.activity = app.activity || [];
    if (!app.activity.some((a) => a.$['android:name'] === '.BubbleActivity')) {
      app.activity.push({
        $: {
          'android:name': '.BubbleActivity',
          'android:exported': 'true',
          'android:excludeFromRecents': 'true',
          'android:theme': '@android:style/Theme.NoDisplay'
        },
        'intent-filter': [{
          action: [{ $: { 'android:name': 'bravetranslate.action.BUBBLE' } }],
          category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }]
        }]
      });
    }
    return cfg;
  });
}

function addString(config) {
  return withStringsXml(config, (cfg) => {
    cfg.modResults = AndroidConfig.Strings.setStringItem(
      [{ $: { name: 'bt_selection_service_desc', translatable: 'false' }, _: 'Doc chu ban boi den, hoac chu ban cham vao o che do cham, de dich. Chi khi bam nut Dich hoac cham vao chu, chu moi duoc gui toi dich vu dich va luu vao lich su. Khong doc o mat khau.' }],
      cfg.modResults
    );
    return cfg;
  });
}

function writeFiles(config) {
  return withDangerousMod(config, ['android', async (cfg) => {
    const pkg = cfg.android && cfg.android.package;
    if (!pkg) throw new Error('withSelectionService: android.package missing in app.json');
    const root = cfg.modRequest.platformProjectRoot;
    const kDir = path.join(root, 'app', 'src', 'main', 'java', ...pkg.split('.'));
    const xDir = path.join(root, 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(kDir, { recursive: true });
    fs.mkdirSync(xDir, { recursive: true });
    fs.writeFileSync(path.join(kDir, 'SelectionService.kt'), KOTLIN(pkg));
    fs.writeFileSync(path.join(xDir, 'bt_accessibility_config.xml'), XML);
    return cfg;
  }]);
}

module.exports = (config) => writeFiles(addString(addService(config)));
