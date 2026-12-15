/* Port of background/detect.js. chrome.i18n.detectLanguage does not exist on mobile, so only script heuristics remain:
 * Han is mapped to zh-CN (cannot tell Traditional); other Latin-script languages fall back to 'en' (the user picks the source). */
const KANA = /[\u3040-\u30ff\u31f0-\u31ff]/;
const HANGUL = /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/;
const HAN = /[\u3400-\u4dbf\u4e00-\u9fff]/;
const VI = /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸ]/;
const CYRILLIC = /[\u0400-\u04ff]/;
const THAI = /[\u0e00-\u0e7f]/;

export function detectLanguage(text) {
  if (KANA.test(text)) return 'ja';
  if (HANGUL.test(text)) return 'ko';
  if (THAI.test(text)) return 'th';
  if (HAN.test(text)) return 'zh-CN';
  if (CYRILLIC.test(text)) return 'ru';
  if (VI.test(text)) return 'vi';
  return 'en';
}
