# CONTEXT — Brave Translate

> Paste this file + PROGRESS.md at the start of every new Claude session.
> If this file and the source code disagree, the SOURCE is the truth: fix this file.

## 1. What the project does
A Manifest V3 browser extension for Brave (Chromium). The user selects a word/phrase/sentence on a web page,
a small floating button appears, and clicking it opens a compact modal with the translation, detected language,
pronunciation buttons and (for English words) dictionary details (IPA, definitions, examples, synonyms).
It is NOT a full-page translator.

Goals: lightweight, fast, non-intrusive; works on SPA pages; works with no key (MyMemory); honest pronunciation labels;
privacy (history stays local, text goes only to the chosen provider).

## 2. Tech stack
- Manifest V3, plain JavaScript, HTML, CSS. **No build step, no npm dependencies.**
- Content-script UI inside a Shadow DOM (style isolation).
- Background service worker (ES module) makes ALL network calls.
- Offscreen document plays recorded dictionary audio (page CSP cannot block it).
- `chrome.storage.local` for settings, secrets, history, saved words. `chrome.commands` for the shortcut (Alt+Shift+T).
- Shared classic scripts (`shared/*.js`) attach to `globalThis.BT`; the service worker imports them for the side effect.

## 3. Folder structure
```
manifest.json
shared/      constants.js languages.js storage.js tokens.css
background/  service-worker.js translate.js detect.js chunk.js dictionary.js audio.js
             providers/ index.js http.js mymemory.js gemini.js
content/     styles.js tts.js selection.js ui.js main.js      (load order = manifest order)
offscreen/   offscreen.html offscreen.js
popup/       popup.html popup.css popup.js
options/     options.html options.css options.js
docs/        DESIGN_SYSTEM.md SECURITY.md TESTING.md           (reference docs)
README.md  CHANGELOG.md  CONTEXT.md  PROGRESS.md  LEARNING.md
```

## 4. Architecture (where each concern lives)
| Concern | Where |
|---|---|
| Selection detection | content/selection.js, content/main.js |
| Translation orchestration | background/translate.js (+ chunk.js, detect.js) |
| Providers (pluggable) | background/providers/{index,http,mymemory,gemini}.js |
| Dictionary (English only) | background/dictionary.js (dictionaryapi.dev) |
| Pronunciation | content/tts.js (registry), background/audio.js + offscreen/ |
| Storage + key encryption | shared/storage.js |
| UI | content/ui.js + content/styles.js (modal), popup/, options/ |

Message protocol (content/popup/options -> service worker): `BT.MSG` in shared/constants.js
(TRANSLATE, DICTIONARY, PLAY_AUDIO, OPEN_OPTIONS, TEST_PROVIDER, SAVE_WORD). Worker -> content: ACTIVATE.
Replies are `{ok:true,data}` or `{ok:false,error:{code,message,retryable}}`.

Flow: selection event -> `BT.selection.read()` -> trigger button -> click or Alt+Shift+T -> `TRANSLATE` ->
worker detects language -> provider translates (chunked, up to 3 in parallel) -> saves history -> content shows result ->
`DICTIONARY` fills definitions progressively.

## 5. Conventions (rules for every change)
- No build step, no new dependency without a strong reason. No localStorage; `chrome.storage` only.
- Never put API keys in source. Never show saved keys back in the UI.
- Build DOM with `createElement`/`textContent`. Never `innerHTML` with page or API text (only static icon SVG).
- Smallest possible edit. Do not rebuild or re-architect.
- Never mark something "verified" unless it was actually run in Brave (see docs/TESTING.md).
- Never scrape Google Translate or similar sites.

## 6. Key decisions (LOCKED = do not reverse without a written reason)
**Architecture**
- LOCKED: MV3 + plain JS + no build step (loads straight from disk, easy for a new Claude account to read).
- LOCKED: all network calls in the service worker (avoids CORS/CSP, keeps keys out of page contexts).
- LOCKED: UI in an open Shadow DOM; stylesheet is a JS string applied via adoptedStyleSheets (fallback `<style>`).
- LOCKED: DOM via createElement/textContent only.
- Selection logic (selection.js) is separate from UI (ui.js); orchestration (translate.js) separate from providers and dictionary; pronunciation is its own registry.

**Storage and secrets**
- LOCKED: `chrome.storage.local` only. Keys: `settings`, `secrets`, `secretsEnc`, `history`, `words`. No sync.
- LOCKED: optional passphrase encryption of keys (AES-GCM-256, PBKDF2-SHA256 600k) in shared/storage.js. Unlock key lives in
  `chrome.storage.session`. Locked state throws code `LOCKED` (MyMemory still works). Key inputs are write-only. Threat model: docs/SECURITY.md.
- Optional "Remember on this device" stores the derived key in storage.local (`secretsKeyRemembered`). Deliberate trade-off, OFF by default.
- `saveSecrets()` keeps only fields in `BT.DEFAULT_SECRETS` (stale secrets of removed providers are dropped).
- Gemini supports up to 10 API keys (`geminiKeys`), round-robin with failover on QUOTA/AUTH; the old single `geminiKey` is migrated.
- History: newest first, dedupe by (text, target), capped by `settings.history.limit` (default 200).

**Providers (only two are kept)**
- MyMemory (default, keyless): 500-byte `q` limit (we chunk), ~5,000 chars/day anonymous, ~50,000 with `de` email. No auto-detect; we detect locally (detect.js). Quality is translation-memory level: noisy for phrases.
- Gemini (Google AI Studio): free key, no card. Model name is user-editable. Prompt treats page text as data, not instructions. Thinking minimised (`thinkingLevel: minimal` for gemini-3*, `thinkingBudget: 0` for gemini-2.5-flash*). Free-tier data may be used by Google: re-check on ai.google.dev.
- REMOVED 2026-11-10: LibreTranslate, Google Cloud Translation, Microsoft Translator. To bring one back: providers/index.js, options, constants, manifest hosts.
- Dictionary: dictionaryapi.dev, English only, keyless, rate-limited, sometimes unreliable; must degrade gracefully. No translations from it.

**Saved words**
- Storage key `words`: `{id, ts, word, translation, ipa, source, target}`, unique by lowercase word + source + target, cap 2000.
- Saved only for single words with source != target, written by the worker (SAVE_WORD) so writes are serialised.
- IPA only when the looked-up word itself is English. Google Keep API is Workspace-only, so export is CSV.

**Pronunciation**
- LOCKED honesty rule: browser speechSynthesis = "synthesized voice"; dictionary audio = "Recorded". Never present synthesized speech as a native recording.
- New providers: `BT.pronunciation.register({id,label,kind,speak,stop})` in content/tts.js.

**UI and permissions**
- Tokens in shared/tokens.css (pages) mirrored in content/styles.js (modal): keep in sync. Accent #4f46e5 light / #8b8dfc dark. Theme: system | light | dark.
- Modal adapts by kind: word (dictionary), phrase, sentence ("Show more" clamp).
- Permissions: `storage`, `offscreen` only; fixed host permissions for MyMemory, dictionaryapi.dev, Gemini. No `tabs`, `activeTab`, `<all_urls>`.

**Mobile (added 2026-12-11)**
- Mobile app = separate Expo (React Native) project in `mobile/`, created from `mobile_src/` (App.js, translate.js). The Brave extension stays as is; mobile does NOT reuse `shared/*.js` (they depend on `globalThis.BT` and `chrome.*`): logic is ported into plain ES modules instead.
- Expo Go cannot add items to other apps' text-selection menu; that needs a dev build (Android PROCESS_TEXT). Phase 1 translates selection inside the app only.

## 7. Known limitations
- Not supported: brave://, chrome://, Web Store, extension pages, built-in PDF viewer, file://.
- Top frame only (`all_frames: false`); closed shadow roots and cross-origin iframes are not seen.
- Short Latin-script text can be misdetected (fallback `en`); the user can pick the source language in the modal.
- In-memory caches are lost when the service worker sleeps.
- No extension icons yet (PNG needed).
- Removing and re-loading the unpacked extension gives a new extension ID: all settings and keys are lost. Use the reload button.

## 8. Prompt to start a new session
```
Here are CONTEXT.md and PROGRESS.md of the project (pasted below). Today I want to do [one small task].
Before writing code, summarise how you understand the project and propose the steps. Then guide me step by step,
explain the reasons, and at the end ask me 2-3 questions to check that I understood.
```


## 9. Mobile app (added session 6)
- LOCKED: `mobile/` = Expo (React Native, plain JS) app reusing the extension's translation core ported 1:1 to ES modules (`mobile/src/`). The extension in the root is unchanged; the "no build step" rule applies to the extension only.
- Pronunciation on mobile: `expo-speech` (synthesized) + `expo-audio` (dictionary recordings, played directly, no offscreen), shared UI in `mobile/Pronounce.js`. Same honesty labels as the extension. `expo-audio` plugin keeps microphone and background playback OFF.
- Storage on mobile: settings/history/words in AsyncStorage (same shapes as the extension); API keys in expo-secure-store (OS keystore) instead of passphrase encryption.
- Popup over other apps (B11): PROCESS_TEXT/SEND go to a translucent `PopupActivity` (React root `btpopup`, `mobile/Popup.js`), not `MainActivity`. No extra permission. Any later trigger (e.g. accessibility button) should launch this same activity.
- System-wide "select text -> Translate" needs native code (Android ACTION_PROCESS_TEXT, iOS Share Extension) = custom dev build, not Expo Go.
- Tap-to-translate (session 11): reads text from the accessibility node tree under the finger. No screen capture / OCR, so text inside images is not supported.
- (same day) Character positions from the accessibility API are NOT used (wrong on Xiaomi Notes). Tap picks the text block; the word/sentence is picked inside Popup.js.
