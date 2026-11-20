# LEARNING — my learning log

> Write this file in YOUR OWN words. Claude must not fill in the "my explanation" parts for you.
> Rule: each feature = 1-2 new concepts to learn properly; let Claude help with the rest.

## How I work on each piece of code
1. Before: describe in my own words how I plan to do it, ask Claude to challenge it.
2. During: ask for one small part at a time (one function, one component). For each part ask:
   "Explain every important line, and what happens if I remove part X?"
3. After:
   - Feynman check: write 3-5 sentences explaining what I just built, ask Claude to grade them.
   - Break it: change one line on purpose, predict the error, run it, compare.
   - Write an entry below.
4. Debugging: read the error message and guess the cause BEFORE pasting it to Claude.

## Concepts in this project worth learning (tick when I can explain it without help)
- [ ] Manifest V3: what `manifest.json` declares (permissions, host_permissions, content_scripts, background)
- [ ] Service worker vs content script vs popup/options page: who runs where, who can call the network
- [ ] Message passing: `chrome.runtime.sendMessage` / `onMessage`, and why replies are `{ok, data | error}`
- [ ] Shadow DOM and why the modal uses it
- [ ] `chrome.storage.local` vs `session`, and why not `localStorage`
- [ ] CORS and CSP, and why network calls live in the service worker
- [ ] Offscreen document: why audio is played there
- [ ] `async/await`, Promises, and parallel work (`Promise.all`) in translate.js chunking
- [ ] Web Crypto: AES-GCM and PBKDF2 (key encryption in storage.js)
- [ ] Why `textContent` and not `innerHTML` (XSS)
- [X] REST APIs: MyMemory, Gemini, dictionaryapi.dev (read each official doc once)
- [X] Git: commit, branch, restore a previous point

## Weekly routine
- [ ] Rebuild one small piece WITHOUT AI (e.g. rewrite `chunk.js` from memory)
- [ ] Ask Claude for 3-5 quiz questions about what I did this week; answer first, then read the answers

## Entry template (copy for each new entry)
### YYYY-MM-DD — short title
- **What I built / changed:**
- **New concept(s):**
- **My explanation (3-5 sentences, my words):**
- **Bug I hit + cause + fix:**
- **What I still don't understand:**
- **Where I read the official docs:**

---

## Entries
failover / retry với lỗi tạm thời so với lỗi vĩnh viễn (từ khóa: “transient vs permanent errors”, “retry with backoff”) và AbortController timeout của fetch.
