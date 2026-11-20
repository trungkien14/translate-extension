# PROGRESS — Brave Translate

**Last updated:** 2026-11-20 (session 4)
Legend: `[x]` code written (verified only where stated) · `[ ]` not done · `[!]` blocked

## Current state
The extension has been loaded in Brave. The user hand-checked: API key encryption + "Remember on this device", parallel
chunking, Gemini minimal thinking. The reduction to MyMemory + Gemini only, and the Gemini multi-key feature, were checked
with syntax and Node mock tests only (not in Brave). The full docs/TESTING.md scenario list (section 3 below) is NOT recorded as run.
Nothing is partially written. No known bugs (none could be found without running it).

## 1. Done (code written)
- Foundation: manifest, shared/ (constants, languages, storage, tokens.css), docs/DESIGN_SYSTEM.md
- Background: service-worker, translate, detect, chunk, dictionary, audio + offscreen, providers (MyMemory, Gemini)
- Content: selection, styles, tts (browser-tts + dictionary-audio), ui, main
- Pages: popup (quick translate + history), options (general, languages, provider + keys + test, voices, shortcut, history, saved words, security)
- Saved words feature (auto-save, list, remove, clear, CSV export)
- API key security (passphrase encryption, write-only fields, LOCKED handling) — checked by hand by the user
- Remember on this device, parallel chunking, Gemini minimal thinking — checked by hand by the user
- Providers reduced to MyMemory + Gemini; old provider files are already deleted from disk
- Gemini multi-key (up to 10, round-robin, failover, legacy migration) — mock tests pass
- 2026-11-20 FIX "The service took too long to respond" with several keys: gemini.js now fails over to the next key on TIMEOUT and retryable 5xx too (before: only QUOTA/AUTH), per-key timeout 20 s -> 10 s, max 3 slow attempts per request. Node mock test passes; NOT yet confirmed in Brave.

## 2. Still to verify in Brave (code exists, not run)
- [ ] Settings lists only MyMemory and Gemini; no console errors on the options page; Test connection works for both; an old stored provider falls back to MyMemory
- [ ] Saved words: look up an English word -> appears in Settings -> Saved words with IPA; repeat lookup does not duplicate; toggle off stops saving; Remove / Clear all / Export CSV work
- [ ] docs/SECURITY.md checklist (encrypt, restart, unlock, wrong passphrase, remove encryption, wipe); Gemini Save button after the write-only change
- [ ] Gemini multi-key: add 2+ keys, list shows "Key N · …xxxx", Remove works, an invalid first key falls through to a valid one, encrypted/locked state still manages keys
- [ ] Risks: Brave Shields may hide `speechSynthesis.getVoices()`; MyMemory/dictionaryapi.dev reachable from the worker; offscreen mp3 playback

## 3. docs/TESTING.md scenarios (tick ONLY after running in Brave)
- [ ] 0 Load unpacked with no errors · [ ] 1 English word · [ ] 2 phrase · [ ] 3 sentence
- [ ] 4 Vietnamese · [ ] 5 Japanese · [ ] 6 Chinese · [ ] 7 Korean
- [ ] 8 Long paragraph (chunking, truncation notice)
- [ ] 9 Selection near right edge · [ ] 10 near bottom edge
- [ ] 11 Repeated selection (no duplicate trigger/modal) · [ ] 12 New selection while modal open
- [ ] 13 Escape closes · [ ] 14 Click outside closes · [ ] 15 Copy original / translation
- [ ] 16 Original pronunciation · [ ] 17 Translated pronunciation
- [ ] 18 Offline error + Retry · [ ] 19 Invalid/missing Gemini key
- [ ] 20 Restart Brave: settings + history persist
- [ ] 21 Popup: translate box + history · [ ] 22 Options: every control persists, Test connection
- [ ] 23 Shortcut Alt+Shift+T · [ ] 24 SPA page and a strict-CSP page

## 4. Not implemented / ideas
- [ ] Extension icons (PNG 16/48/128) + `icons` and `action.default_icon` in manifest (user supplies the PNGs)
- [ ] Context-aware translation (send the surrounding sentence) to improve phrase quality
- [ ] Alternative pronunciation provider beyond browser TTS (registry is ready)
- [ ] file:// pages and iframe support (`all_frames`)
- [ ] Optional: Anki export, search box in saved words, Notion/Sheets sync (needs OAuth/API research first)

## 5. Bugs found
- 2026-11-20 timeout error shown after a few translations despite 6 keys (screenshot). Cause (inferred from code): failover ignored TIMEOUT/5xx. Fixed in gemini.js, to confirm in Brave. If it still happens: check in AI Studio whether model `gemini-3.5-flash` is overloaded/slow and try a lighter Flash model name in Settings; also consider logging which key/status times out.

## 6. Blockers
- Claude's tools cannot launch Brave, so a human must load the extension and report errors. Claude's shell has no network access.
- Claude's Filesystem tools cannot delete files: the user deletes files by hand.

## 7. Exact next action
1. User: reload the extension in `brave://extensions`, translate ~15 words in a row, report whether the timeout error still appears (and the model name set in Settings).
2. Claude: fix each reported error with the smallest edit.
3. Walk through docs/TESTING.md one group at a time; tick section 3 only for what was really run.
4. Then add icons, re-test, finalize README.
5. Commit to git after each working step.

## 8. Before stopping a session
Ask Claude: "Update CONTEXT.md and PROGRESS.md so I can switch to a new session." Add a line to CHANGELOG.md if code changed.
Commit to git.
