/* Port of background/dictionary.js, pronunciation fields only (IPA + recordings). English words, dictionaryapi.dev. */
import { ProviderError, fetchJson } from './http';

const cache = new Map();
const CACHE_MAX = 100;
const EN_WORD = /^[A-Za-z][A-Za-z'’-]{0,39}$/;
const trimEdges = (s) => String(s || '').replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');

/* Same rule as dictTarget() in content/ui.js: the English side of the pair, if it is a single word. */
export function dictTarget(result) {
  const raw = result.source === 'en' ? result.text : result.target === 'en' ? result.translation : '';
  const word = trimEdges(raw);
  return EN_WORD.test(word) ? word : null;
}

function audioLabel(url) {
  const m = /-(us|uk|au)\.(mp3|ogg|wav)/i.exec(url);
  return m ? m[1].toUpperCase() : 'Audio';
}

export async function lookupPronunciation(word) {
  const key = word.toLowerCase();
  if (cache.has(key)) return cache.get(key);

  const { status, data } = await fetchJson(
    'https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(key),
    { timeoutMs: 8000 }
  );
  let ipa = null;
  const audios = [];
  if (status === 429) throw new ProviderError('QUOTA', 'Từ điển đang giới hạn lượt gọi, thử lại sau vài phút.', { status, retryable: true });
  if (status !== 404) {
    if (status >= 400 || !Array.isArray(data)) throw new ProviderError('UPSTREAM', 'Dịch vụ từ điển đang lỗi.', { status, retryable: true });
    for (const e of data) {
      if (!ipa) ipa = e.phonetic || (e.phonetics || []).map((p) => p.text).find(Boolean) || null;
      for (const p of e.phonetics || []) {
        if (p.audio && /^https:\/\//i.test(p.audio) && !audios.some((a) => a.url === p.audio)) {
          audios.push({ url: p.audio, label: audioLabel(p.audio) });
        }
      }
    }
  }
  const result = { ipa, audios: audios.slice(0, 3) };
  cache.set(key, result);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
  return result;
}
