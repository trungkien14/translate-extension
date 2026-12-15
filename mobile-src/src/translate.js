/* Port of background/translate.js: detection -> provider (chunked, <=3 parallel) -> history (+ saved word). Pure logic, no UI. */
import { MAX_TEXT_CHARS, DEFAULT_SECRETS, isCJK, normalizeLang } from './constants';
import * as storage from './storage';
import { chunkText } from './chunk';
import { detectLanguage } from './detect';
import { getProvider } from './providers';
import { ProviderError } from './http';

const MAX_PARALLEL_CHUNKS = 3;
const CACHE_MAX_ENTRIES = 60;
const translationCache = new Map(); // in-memory LRU, lost when the app process dies

function cacheGet(k) {
  if (!translationCache.has(k)) return null;
  const v = translationCache.get(k);
  translationCache.delete(k);
  translationCache.set(k, v);
  return v;
}
function cacheSet(k, v) {
  translationCache.set(k, v);
  if (translationCache.size > CACHE_MAX_ENTRIES) translationCache.delete(translationCache.keys().next().value);
}

function normalizeInputText(rawText) {
  let text = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!text) throw new ProviderError('UNSUPPORTED', 'There is no text to translate.');
  const truncated = text.length > MAX_TEXT_CHARS;
  if (truncated) text = text.slice(0, MAX_TEXT_CHARS);
  return { text, truncated };
}

async function translateChunks({ provider, chunks, source, target, config, secrets }) {
  const chunkResults = new Array(chunks.length);
  let providerDetected = null;
  let chunkSource = source;
  const translateChunk = async (i) => {
    chunkResults[i] = await provider.translate({ text: chunks[i], source: chunkSource, target, config, secrets });
  };
  let nextIndex = 0;
  if (chunkSource === 'auto' && chunks.length > 1) {
    await translateChunk(0);
    nextIndex = 1;
    if (chunkResults[0].detectedSource) {
      providerDetected = normalizeLang(chunkResults[0].detectedSource);
      chunkSource = providerDetected;
    }
  }
  const runner = async () => { while (nextIndex < chunks.length) await translateChunk(nextIndex++); };
  await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL_CHUNKS, chunks.length - nextIndex) }, runner));
  for (const r of chunkResults) {
    if (!providerDetected && r.detectedSource) providerDetected = normalizeLang(r.detectedSource);
  }
  return {
    translation: chunkResults.map((r) => r.text).join(isCJK(target) ? '' : ' ').trim(),
    providerDetected,
    alternatives: chunks.length === 1 ? chunkResults[0].alternatives || [] : []
  };
}

const isSingleWord = (text, lang) => !/\s/.test(text) && text.length <= (isCJK(lang) ? 6 : 40);

export async function translate({ text, source, target, save = false, providerId }) {
  const { text: cleanText, truncated } = normalizeInputText(text);
  const settings = await storage.getSettings();
  const provider = getProvider(providerId || settings.provider);
  const secrets = provider.id === 'mymemory' ? { ...DEFAULT_SECRETS, ...(await storage.getSecrets()) } : await storage.getSecrets();
  const config = (settings.providerConfig && settings.providerConfig[provider.id]) || {};
  const targetLang = target || settings.targetLang;
  const requestedSource = source || (settings.autoDetect ? 'auto' : settings.sourceLang || 'auto');

  if (!provider.isConfigured(config, secrets)) {
    throw new ProviderError('NOT_CONFIGURED', `${provider.name} is not configured. Open Settings.`);
  }

  let effectiveSource = requestedSource;
  let detectedSource = null;
  if (requestedSource === 'auto') {
    if (!provider.capabilities.autoDetect) {
      detectedSource = detectLanguage(cleanText);
      effectiveSource = detectedSource;
    }
  } else {
    detectedSource = requestedSource;
  }

  const common = { target: targetLang, provider: { id: provider.id, name: provider.name }, truncated };
  if (effectiveSource !== 'auto' && effectiveSource === targetLang) {
    return { ...common, translation: cleanText, source: effectiveSource, detectedSource: detectedSource || effectiveSource, alternatives: [], sameLanguage: true };
  }

  const cacheKey = [provider.id, effectiveSource, targetLang, cleanText].join('\u0001');
  let translated = cacheGet(cacheKey);
  if (!translated) {
    const chunks = chunkText(cleanText, provider.capabilities.maxBytes);
    translated = await translateChunks({ provider, chunks, source: effectiveSource, target: targetLang, config, secrets });
    cacheSet(cacheKey, translated);
  }

  let finalSource = effectiveSource;
  if (finalSource === 'auto') {
    finalSource = translated.providerDetected || detectLanguage(cleanText);
    detectedSource = finalSource;
  }
  const result = { ...common, translation: translated.translation, source: finalSource, detectedSource: detectedSource || finalSource, alternatives: translated.alternatives, sameLanguage: false };

  if (save) {
    try {
      if (settings.history.enabled) {
        await storage.addHistory({ text: cleanText, translation: result.translation, source: result.source, target: targetLang }, settings.history.limit);
      }
      if (settings.words.enabled && isSingleWord(cleanText, result.source)) {
        await storage.upsertWord({ word: cleanText, translation: result.translation, ipa: '', source: result.source, target: targetLang }, settings.words.limit);
      }
    } catch (e) { /* saving must never break translation */ }
  }
  return result;
}
