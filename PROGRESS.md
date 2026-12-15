# PROGRESS — Brave Translate

## QUY ƯỚC GHI (đọc trước, áp dụng mọi phiên)
1. **Việc còn dở / chưa kiểm chứng / bước tiếp theo CHỈ ghi ở MỤC 1 (Sổ việc). Không ghi ở nơi nào khác.** Nhật ký (mục 2) chỉ ghi ĐÃ LÀM, tuyệt đối không có "CÒN DỞ"/"bước tiếp theo" (đã làm trước đây gây lỗi thời).
2. Cuối phiên: (a) thêm 1-3 dòng vào Nhật ký; (b) việc mới phát sinh thêm vào Sổ việc; (c) việc xong thì chuyển sang mục 3 "Đã đóng" kèm số phiên, KHÔNG xóa lặng; (d) cập nhật dòng "Cập nhật lần cuối".
3. Phân biệt rõ CHƯA KIỂM CHỨNG (code đã viết, chưa chạy) với CHƯA LÀM.
4. Mỗi dòng Sổ việc: việc | vì sao | file/vị trí | ưu tiên.
5. Kiến trúc/quyết định thiết kế -> CONTEXT.md, không ghi ở đây.

## 1. SỔ VIỆC (NGUỒN SỰ THẬT DUY NHẤT) — cập nhật lần cuối: Phiên 19

### A. Nợ KIỂM CHỨNG (làm trước khi thêm tính năng)

**Extension (chạy trong Brave)**
- [A19] Nhập danh sách key Gemini (phiên 17): ô `gmKey` đổi sang textarea, Save tách theo khoảng trắng/xuống dòng/`,`/`;`, bỏ trùng, từ chối nếu vượt 10. Lệnh: `node --check options/options.js` rồi reload extension trong Brave. Thử: dán 3 key mỗi dòng -> Save -> danh sách hiện 3 dòng `Key n · …4 ký tự cuối`; dán lại cùng danh sách -> "already saved"; dán quá 10 -> báo lỗi, không lưu gì; khi khoá passphrase -> báo lỗi LOCKED, không crash; ô nhập chữ hiện dạng chấm tròn (`-webkit-text-security`). | chưa chạy trong Brave | `options/options.js` (saveGemini), `options.html`, `options.css` | TRUNG BÌNH
- [A7] Rủi ro cần xem khi chạy: Brave Shields có thể ẩn `speechSynthesis.getVoices()`; MyMemory/dictionaryapi.dev truy cập được từ worker; phát mp3 qua offscreen. | chưa biết có xảy ra không | `content/tts`, `background/audio`, offscreen | THẤP

**Mobile (Expo)**
- [A23] Ẩn bong bóng khi tắt màn hình/khoá máy (phiên 19): `SelectionService` đăng ký receiver `ACTION_SCREEN_OFF` (gỡ bong bóng, KHÔNG đổi cờ `wanted`) và `ACTION_USER_PRESENT` (hiện lại nếu `wanted`); `onServiceConnected` không hiện khi đang khoá. Lệnh: như A22 (prebuild --clean + build lại). Thử: bật bong bóng -> tắt màn hình -> bật lại: màn hình khoá không còn bong bóng; mở khoá xong bong bóng hiện lại; bong bóng đang TẮT trong app thì không tự hiện sau khi mở khoá. | chưa chạy | `plugins/withSelectionService.js` | TRUNG BÌNH
- [A22] Tắt bong bóng rồi bật lại phải tắt/bật Trợ năng (phiên 19): `showBubble` không còn thoát sớm khi tham chiếu `bubble` đã cũ (kiểm `isAttachedToWindow`), `removeBubble` bắt lỗi `removeView`, `BubbleActivity` ghi log `BTSel bubble on=.. service=..`. Lệnh: `cd mobile; npx expo prebuild --platform android --clean` rồi build lại, mở `adb logcat -s BTSel`. Thử: tắt bong bóng -> bật lại bằng Toggle trong app, KHÔNG đụng Trợ năng. Nếu log hiện `service=false` thì service bị hệ thống (MIUI) giết/ngắt kết nối: lỗi nằm ở ngoài code này (cần đặt app 'Không hạn chế' pin + Tự khởi động), báo lại log. | chưa chạy | `plugins/withSelectionService.js` | TRUNG BÌNH
- [A21] Popup mở lên hiện khung trắng có lưới + elip xám (phiên 18): `withProcessText.js` thêm `windowDisablePreview=true` (bỏ cửa sổ xem trước của MIUI), và với Android 12+ (`values-v31`) splash dùng logo tự vẽ `drawable/bt_splash_logo.xml` (2 bong bóng thoại trắng trên nền #4f46e5). Lệnh: `cd mobile; node --check plugins/withProcessText.js; npx expo prebuild --platform android --clean` rồi build lại (`npx expo run:android` hoặc EAS). Thử: bôi đen chữ ở Chrome -> Dịch: không còn khung trắng lưới; nếu vẫn còn thì đó là cửa sổ do MIUI vẽ, báo lại model + bản MIUI. Rủi ro: splash tím có thể nháy ngắn trước popup (Android 12+); nếu khó chịu đổi `windowDisablePreview` v31 thành true. | chưa chạy | `plugins/withProcessText.js` | TRUNG BÌNH
- [A20] Nhập danh sách key Gemini trên mobile (phiên 17): `addKey` trong `SettingsTab` tách danh sách, bỏ trùng, từ chối nếu vượt 10; ô nhập đổi sang đa dòng và KHÔNG còn che ký tự (RN không hỗ trợ `secureTextEntry` cho ô đa dòng đáng tin cậy; key hiện đến khi bấm Thêm). Lệnh: `cd mobile; npx expo export --platform android` (báo lỗi cú pháp/bundle) hoặc `npx expo start`. Thử: dán 3 key mỗi dòng -> Thêm key -> 3 dòng `Key n · …xxxx`; dán lại -> "đã có sẵn"; quá 10 -> báo lỗi, không lưu. | chưa chạy | `mobile/App.js` | TRUNG BÌNH
- [A17] Phát âm (phiên 14). Lệnh: `cd mobile; npx expo install expo-speech expo-audio; npx eas-cli build -p android --profile preview`. Thử ở tab Dịch và popup nổi: `hello` -> đọc bản gốc/bản dịch, bấm lại để dừng, có IPA + nút Bản ghi; đóng popup đang đọc thì tiếng tắt; tắt mạng -> không crash; app không xin quyền micro. | chưa cài dependency/build/chạy | `Pronounce.js`, `src/dictionary.js`, `App.js`, `Popup.js`, `app.json` | CAO

### B. Tính năng/cải tiến CHƯA LÀM (chỉ làm khi bạn yêu cầu, từng cái một)
- [B3] Dịch theo ngữ cảnh (gửi câu xung quanh) để cải thiện chất lượng dịch cụm từ. | cụm từ dịch chưa tốt | `background/translate` | THẤP
- [B4] Nhà cung cấp phát âm khác ngoài browser TTS (registry đã sẵn sàng). | giọng trình duyệt hạn chế | `content/tts` | THẤP
- [B5] Hỗ trợ trang `file://` và iframe (`all_frames`). | hiện chưa chạy ở các trang này | `manifest`, `content/` | THẤP
- [B6] Tùy chọn: xuất Anki, ô tìm kiếm trong từ đã lưu, đồng bộ Notion/Sheets (cần nghiên cứu OAuth/API trước). | tiện ích thêm | `options/` | THẤP
- [B7] Mobile: phần còn lại của từ điển (định nghĩa, ví dụ, đồng nghĩa, lưu IPA vào từ đã lưu). Phát âm + IPA đã viết, xem A17. | bản mobile chưa có | `mobile/` | TRUNG BÌNH
- [B9] Mobile: icon/tên hiển thị trong menu chọn khi bôi đen. | menu hiện chưa chỉnh | `plugins/withProcessText.js`, `app.json` | THẤP
- [B10] Mobile: xoá thư mục `mobile-src` sau khi đã chép sang `mobile/src` (người dùng xoá tay, công cụ của Claude không xoá được file). Phụ thuộc A9. | tránh hai bản code | `mobile-src/` | THẤP
- [B11] Mobile: popup nổi cho MỌI app (phần menu bôi đen/Chia sẻ đã viết, xem A12). Nút nổi từ Accessibility đã viết (xem A11). Còn: xử lý app không phát sự kiện chọn chữ (nếu gặp khi chạy A11). | app không có menu bôi đen | `plugins/withSelectionService.js` | TRUNG BÌNH
- [B12] Mobile: dọn code đọc `bravetranslate://process` trong `App.js` (không còn ai gọi). Sau khi A12 đạt. | code thừa | `mobile/App.js` | THẤP

### C. Quyết định hành vi đang mở (chốt khi xem trận)
- [C1] Mobile: detect ngôn ngữ chỉ theo chữ viết, nên chữ Latin ngoài tiếng Anh phải chọn "Từ:" thủ công. Có cần nhận diện tốt hơn không? | khác với extension | `mobile-src/src/detect.js` | THẤP
- [C2] Mobile: mã hoá bằng passphrase tính sau (hiện key lưu bằng `expo-secure-store`, không có passphrase/LOCKED). Có cần thêm không? | khác với extension | `mobile/src` | THẤP

### D. KHÔNG LÀM (chủ ý, chỉ làm nếu đổi hợp đồng)
- Cài `expo-dev-client` cho app mobile: launcher của nó chặn cold start (kịch bản thoát app rồi bôi đen ở app khác). Muốn test kịch bản đó, dùng bản debug (`npx expo run:android`) với Metro (`npm start`) đang chạy và điện thoại cắm USB/cùng mạng, hoặc bản RELEASE (JS nhúng sẵn, chạy độc lập không cần PC).
- Các provider dịch ngoài MyMemory và Gemini (đã thu gọn, file cũ đã xoá khỏi đĩa).

## 2. NHẬT KÝ PHIÊN (chỉ ghi ĐÃ LÀM; chi tiết cơ chế nằm trong CONTEXT.md)

- Trước phiên 5 (số phiên chưa ghi): Dựng nền (manifest, `shared/`: constants, languages, storage, `tokens.css`, `docs/DESIGN_SYSTEM.md`); background (service-worker, translate, detect, chunk, dictionary, audio + offscreen, providers MyMemory/Gemini); content (selection, styles, tts gồm browser-tts + dictionary-audio, ui, main); trang popup (dịch nhanh + lịch sử) và options (chung, ngôn ngữ, provider + key + test, giọng đọc, phím tắt, lịch sử, từ đã lưu, bảo mật).
- Trước phiên 5 (số phiên chưa ghi): Tính năng từ đã lưu (tự lưu, danh sách, xoá, xoá hết, xuất CSV). Bảo mật API key (mã hoá passphrase, trường chỉ ghi, xử lý LOCKED), "Remember on this device", chunking song song, Gemini minimal thinking: các mục này người dùng ĐÃ KIỂM TAY trong Brave.
- Trước phiên 5 (số phiên chưa ghi): Thu gọn provider còn MyMemory + Gemini, file provider cũ đã xoá khỏi đĩa. Gemini nhiều key (tối đa 10, round-robin, failover, di chuyển dữ liệu cũ): chỉ kiểm bằng cú pháp + Node mock test.
- Phiên 5: Refactor đổi tên + tách file sang tên tiếng Anh (các file còn lại xem B1). Chưa kiểm chứng (xem A1).
- Phiên 5 (2026-11-20): Sửa failover Gemini: chuyển key khi TIMEOUT và 5xx có thể thử lại, timeout mỗi key 10s, tối đa 3 lần chậm/yêu cầu (`gemini.js`). Node mock test đạt; chưa xác nhận trong Brave (xem A2).
- Phiên 6: Bản mobile Expo giai đoạn 1: `mobile/App.js` 3 tab Dịch / Đã lưu / Cài đặt; `mobile-src/src/*` port logic chunk, http, detect, mymemory, gemini nhiều key, translate, storage (key lưu bằng `expo-secure-store`); scaffold `mobile/` bằng create-expo-app. Chưa chạy (xem A9). Bản nháp đầu của phiên này (`mobile_src/App.js` + `translate.js`, một ô văn bản) đã bị thay bằng bản trên.
- Phiên 7: `mobile/App.js` đọc URL `bravetranslate://process?text=...` (cold start + app nền) để tự dịch và lưu chữ bôi đen từ app khác; rà tĩnh `withProcessText.js`, `App.js`, `translate.js`; chốt không cài `expo-dev-client` (xem D). Chưa chạy (xem A10).
- Phiên 8: `withProcessText.js` thêm intent-filter + xử lý `ACTION_SEND` (Chia sẻ chữ -> cùng đường `bravetranslate://process`). Chrome đã xác nhận hiện menu PROCESS_TEXT. ACTION_SEND chưa chạy (xem A10).
- Phiên 8: thêm `plugins/withSelectionService.js` (AccessibilityService bước 1: Toast chữ bôi đen) + đăng ký trong `app.json`. Chưa chạy (xem A11).
- Phiên 9: `withProcessText.js` chuyển PROCESS_TEXT/SEND sang `PopupActivity` trong suốt (bỏ phần vá `MainActivity`), thêm `mobile/Popup.js`, đăng ký `btpopup` trong `index.js`.

- Phiên 10: đăng ký `withSelectionService` trong `app.json`; thay Toast bằng nút nổi "Dịch" mở `PopupActivity`; log không còn ghi nội dung chữ bôi đen.

- Phiên 11: `withSelectionService.js` thêm chế độ chạm để dịch (bong bóng + lớp phủ, tìm chữ qua cây Trợ năng, tách từ/câu bằng `BreakIterator`).

- Phiên 12 (2026-12-15): thêm nút Bật/Tắt bong bóng trong app (`BubbleActivity` + `Linking.sendIntent`), trạng thái lưu trong SharedPreferences.

- Phiên 13: `Popup.js` `sentencesOf` giữ ký tự xuống dòng (trước đó bị bỏ, 2 dòng dính thành một).

- Phiên 14 (2026-12-15): viết phát âm cho mobile: `Pronounce.js` (giọng tổng hợp + bản ghi từ điển + IPA), `src/dictionary.js`, gắn vào `App.js` và `Popup.js`, cấu hình `expo-audio` trong `app.json`.

- Phiên 15 (2026-12-15): thay 2 nút bật/tắt bong bóng bằng `Switch`; service ghi file `bt_bubble_on`, `App.js` đọc bằng `expo-file-system`.

- Phiên 16 (2026-12-15): `App.js` bong bóng: bỏ `Switch` hệ thống (nền gạt vẫn nhuộm màu khi tắt), thay bằng `Toggle` tự vẽ (`Pressable` + `Animated`, nền xám/tím, núm trắng trượt), cập nhật trạng thái ngay khi bấm.

- Phiên 17 (2026-12-15): options: ô thêm key Gemini thành textarea nhận danh sách, `saveGemini()` tách + bỏ trùng + kiểm giới hạn 10 trước khi lưu (xem A19).

- Phiên 17 (cùng ngày): mobile `App.js` `addKey` nhận danh sách key như extension (xem A20).

- Phiên 18 (2026-12-15): `withProcessText.js` sinh thêm `values-v31/bt_popup_styles.xml` + `drawable/bt_splash_logo.xml` (logo vẽ tay dạng vector), thêm `windowDisablePreview` (xem A21).
- Phiên 19 (2026-12-15): `withSelectionService.js`: `showBubble` bỏ tham chiếu cũ, `removeBubble` bắt `IllegalArgumentException`, thêm log chẩn đoán trong `BubbleActivity` (xem A22).

## 3. ĐÃ ĐÓNG (việc xong, kèm số phiên)

- (chưa có)

## Ghi chú kỹ thuật
- Công cụ của Claude không mở được Brave nên phải có người tải extension và báo lỗi; shell của Claude không có mạng.
- Công cụ Filesystem của Claude không xoá được file: người dùng xoá tay.
- Cuối mỗi phiên, nhờ Claude: "Update CONTEXT.md and PROGRESS.md so I can switch to a new session." Thêm một dòng vào CHANGELOG.md nếu code có đổi. Commit git sau mỗi bước chạy được.
- Dự án không có cơ sở dữ liệu nên không có script SQL.