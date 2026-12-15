/* Translation orchestration: detection -> provider (chunked) -> history. Pure logic, no UI. */
import '../shared/constants.js';
import '../shared/languages.js';
import '../shared/storage.js';
import { chunkText } from './chunk.js';
import { detectLanguage } from './detect.js';
import { getProvider } from './providers/index.js';
import { ProviderError } from './providers/http.js';

const BT = globalThis.BT;

const MAX_PARALLEL_CHUNKS = 3;
const CACHE_MAX_ENTRIES = 60;
// Small in-memory LRU (avoids duplicate API calls); lost when the service worker sleeps.
const translationCache = new Map();

function cacheGet(cacheKey) {
  if (!translationCache.has(cacheKey)) return null;
  const value = translationCache.get(cacheKey);
  translationCache.delete(cacheKey); // re-insert = mark as most recently used
  translationCache.set(cacheKey, value);
  return value;
}

function cacheSet(cacheKey, value) {
  translationCache.set(cacheKey, value);
  if (translationCache.size > CACHE_MAX_ENTRIES) translationCache.delete(translationCache.keys().next().value);
}

/** Collapse whitespace and cap the length. @returns {{text: string, truncated: boolean}} */
function normalizeInputText(rawText) {
  let text = String(rawText || '').replace(/\s+/g, ' ').trim();
  if (!text) throw new ProviderError('UNSUPPORTED', 'There is no text to translate.');
  const truncated = text.length > BT.MAX_SELECTION_CHARS;
  if (truncated) text = text.slice(0, BT.MAX_SELECTION_CHARS);
  return { text, truncated };
}

/** Locked keys must not block the keyless default provider. */
async function loadSecretsForProvider(provider) {
  try {
    return await BT.storage.getSecrets();
  } catch (e) {
    if (e && e.code === 'LOCKED' && provider.id === 'mymemory') return { ...BT.DEFAULT_SECRETS };
    throw e;
  }
}

/**
 * Translate every chunk, up to MAX_PARALLEL_CHUNKS at once (chunks are independent).
 * With source 'auto' and several chunks, the first reply fixes the source language for the rest.
 * @returns {Promise<{translation: string, providerDetected: string|null, alternatives: Array}>}
 */
async function translateChunks({ provider, chunks, source, target, config, secrets }) {
  const chunkResults = new Array(chunks.length);
  let providerDetected = null;
  let chunkSource = source;

  const translateChunk = async (index) => {
    chunkResults[index] = await provider.translate({ text: chunks[index], source: chunkSource, target, config, secrets });
  };

  let firstPendingIndex = 0;
  if (chunkSource === 'auto' && chunks.length > 1) {
    await translateChunk(0);
    firstPendingIndex = 1;
    if (chunkResults[0].detectedSource) {
      providerDetected = BT.normalizeLang(chunkResults[0].detectedSource);
      chunkSource = providerDetected;
    }
  }

  // Each runner pulls the next unclaimed index (safe: JS is single-threaded between awaits).
  let nextIndex = firstPendingIndex;
  const runNextChunks = async () => { while (nextIndex < chunks.length) await translateChunk(nextIndex++); };
  const runnerCount = Math.min(MAX_PARALLEL_CHUNKS, chunks.length - firstPendingIndex);
  await Promise.all(Array.from({ length: runnerCount }, runNextChunks));

  for (const chunkResult of chunkResults) {
    if (!providerDetected && chunkResult.detectedSource) providerDetected = BT.normalizeLang(chunkResult.detectedSource);
  }
  const joiner = BT.isCJK(target) ? '' : ' ';
  return {
    translation: chunkResults.map((r) => r.text).join(joiner).trim(),
    providerDetected,
    alternatives: chunks.length === 1 ? chunkResults[0].alternatives || [] : []
  };
}

export async function translate({ text, source, target, save = false, providerId }) {
  const { text: cleanText, truncated } = normalizeInputText(text);

  const settings = await BT.storage.getSettings();
  const provider = getProvider(providerId || settings.provider);
  const secrets = await loadSecretsForProvider(provider);
  const config = (settings.providerConfig && settings.providerConfig[provider.id]) || {};
  const targetLang = target || settings.targetLang;
  const requestedSource = source || (settings.autoDetect ? 'auto' : settings.sourceLang || 'auto');

  if (!provider.isConfigured(config, secrets)) {
    throw new ProviderError('NOT_CONFIGURED', `${provider.name} is not configured. Open Settings → Translation provider.`);
  }

  // Language detection: only needed when the provider cannot auto-detect itself.
  let effectiveSource = requestedSource;
  let detectedSource = null;
  if (requestedSource === 'auto') {
    if (!provider.capabilities.autoDetect) {
      detectedSource = await detectLanguage(cleanText);
      effectiveSource = detectedSource;
    }
  } else {
    detectedSource = requestedSource;
  }

  const commonFields = { target: targetLang, provider: { id: provider.id, name: provider.name }, truncated };
  if (effectiveSource !== 'auto' && effectiveSource === targetLang) {
    return {
      ...commonFields,
      translation: cleanText,
      source: effectiveSource,
      detectedSource: detectedSource || effectiveSource,
      alternatives: [],
      sameLanguage: true
    };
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
    finalSource = translated.providerDetected || (await detectLanguage(cleanText));
    detectedSource = finalSource;
  }

  const result = {
    ...commonFields,
    translation: translated.translation,
    source: finalSource,
    detectedSource: detectedSource || finalSource,
    alternatives: translated.alternatives,
    sameLanguage: false
  };

  if (save && settings.history.enabled) {
    try {
      await BT.storage.addHistory(
        { text: cleanText, translation: result.translation, source: result.source, target: targetLang },
        settings.history.limit
      );
    } catch (e) { /* history failure must never break translation */ }
  }
  return result;
}
