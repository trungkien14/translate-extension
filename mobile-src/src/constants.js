/* Port of shared/constants.js + shared/languages.js (no globalThis.BT: plain ES exports). */
export const MAX_TEXT_CHARS = 5000;
export const MAX_GEMINI_KEYS = 10;

export const DEFAULT_SETTINGS = {
  autoDetect: true,
  sourceLang: 'auto',
  targetLang: 'vi',
  provider: 'mymemory', // mymemory | gemini
  providerConfig: { gemini: { model: 'gemini-3.5-flash' } },
  history: { enabled: true, limit: 200 },
  words: { enabled: true, limit: 2000 }
};
export const DEFAULT_SECRETS = { mymemoryEmail: '', geminiKeys: [] };

export const LANGUAGES = [
  { code: 'en', name: 'English' }, { code: 'vi', name: 'Tiếng Việt' }, { code: 'ja', name: '日本語' },
  { code: 'zh-CN', name: '简体中文' }, { code: 'zh-TW', name: '繁體中文' }, { code: 'ko', name: '한국어' },
  { code: 'fr', name: 'Français' }, { code: 'de', name: 'Deutsch' }, { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' }, { code: 'it', name: 'Italiano' }, { code: 'ru', name: 'Русский' },
  { code: 'th', name: 'ไทย' }, { code: 'id', name: 'Bahasa Indonesia' }
];
// English names are what the Gemini prompt uses (same as the extension).
const EN_NAMES = {
  en: 'English', vi: 'Vietnamese', ja: 'Japanese', 'zh-CN': 'Chinese (Simplified)', 'zh-TW': 'Chinese (Traditional)',
  ko: 'Korean', fr: 'French', de: 'German', es: 'Spanish', pt: 'Portuguese', it: 'Italian', ru: 'Russian', th: 'Thai', id: 'Indonesian'
};

export function langName(code) {
  if (!code || code === 'auto') return 'Auto-detect';
  return EN_NAMES[code] || String(code).toUpperCase();
}
export function isCJK(code) {
  return code === 'ja' || code === 'ko' || (code || '').startsWith('zh');
}
export function normalizeLang(code) {
  if (!code) return null;
  const c = String(code).trim();
  if (LANGUAGES.some((l) => l.code === c)) return c;
  const lower = c.toLowerCase();
  if (lower === 'zh' || lower === 'zh-cn' || lower === 'zh-hans') return 'zh-CN';
  if (lower === 'zh-tw' || lower === 'zh-hant') return 'zh-TW';
  return lower.split(/[-_]/)[0];
}
