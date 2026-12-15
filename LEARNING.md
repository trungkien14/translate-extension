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

## Entries (theo chủ đề; chỉ từ khóa, không giải thích)

### (2) Build & CI
- Characterization / regression test khi refactor (từ khóa: “characterization test”, “golden master”, “mock dependency”, “node --check”, “smoke test trong CI”, “refactor an toàn”)
  - Câu hỏi: Nếu đưa kiểm tra này vào pipeline CI, nó nên chặn merge ở bước nào và vì sao?
  - Câu hỏi: Mock provider khác gì so với chạy thật trên server, và rủi ro nào mock không phát hiện?

### (6) Logging, monitoring & debug
- failover / retry với lỗi tạm thời so với lỗi vĩnh viễn (từ khóa: “transient vs permanent errors”, “retry with backoff”, “AbortController timeout của fetch”, “giới hạn đồng thời / concurrency limit”)

### (2) Build & CI (bổ sung)
- Debug build vs release build, nhúng JS bundle (từ khóa: “Metro bundler”, “debug vs release APK”, “JS bundle embedded”, “cold start intent”, “Android launchMode singleTask”)
  - Câu hỏi: Vì sao bản debug cần máy tính chạy Metro còn bản release thì không, và điều đó ảnh hưởng gì khi phát hành?
  - Câu hỏi: Khóa ký (keystore) của bản release khác gì debug keystore, và mất khóa thì hậu quả vận hành ra sao?

### Bảo mật vận hành
- Thành phần mở ra cho app khác gọi (từ khóa: “android:exported”, “intent-filter”, “untrusted input”, “attack surface”, “adb shell am start”)
  - Câu hỏi: App khác cố tình gọi liên tục activity này thì tốn tài nguyên gì (quota, lịch sử), và bạn phát hiện bằng cách nào?
  - Câu hỏi: Trước mỗi lần phát hành, bạn kiểm manifest sau khi merge thế nào để biết thành phần nào đang exported?

- Quyền đặc quyền cao trên thiết bị (từ khóa: “AccessibilityService”, “least privilege”, “restricted settings Android 13”, “background activity launch”, “PII trong logcat”)
  - Câu hỏi: Khi người dùng báo "nút không hiện" trên một dòng máy, bạn cần thu thập log/trạng thái gì mà không lấy nội dung riêng tư của họ?
  - Câu hỏi: Phát hành lên store với quyền này cần khai báo gì, và rủi ro bị từ chối ảnh hưởng kế hoạch release ra sao?

- Quyền do dependency tự thêm vào app (từ khóa: “manifest merger”, “Expo config plugin”, “RECORD_AUDIO”, “expo prebuild”, “aapt dump permissions”)
  - Câu hỏi: Làm sao phát hiện trong CI rằng một lần nâng thư viện đã thêm quyền mới vào APK?
  - Câu hỏi: Đổi dependency native thì vì sao phải build lại binary thay vì chỉ cập nhật JS?
