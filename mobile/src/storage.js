/* Port of shared/storage.js. Same data shapes and rules (history dedupe by text+target, words unique by word+source+target).
 * Settings/history/words -> AsyncStorage. API keys -> expo-secure-store (Android Keystore / iOS Keychain), which replaces the
 * extension's passphrase encryption: the OS protects the key, so there is no LOCKED state. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { DEFAULT_SETTINGS, DEFAULT_SECRETS, MAX_GEMINI_KEYS } from './constants';

const KEYS = { SETTINGS: 'settings', SECRETS: 'secrets', HISTORY: 'history', WORDS: 'words' };

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const clone = (o) => JSON.parse(JSON.stringify(o));
export function deepMerge(base, over) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!isObj(over)) return out;
  for (const k of Object.keys(over)) out[k] = isObj(base[k]) && isObj(over[k]) ? deepMerge(base[k], over[k]) : over[k];
  return out;
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

async function readJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) { return fallback; }
}
const writeJson = (key, value) => AsyncStorage.setItem(key, JSON.stringify(value));

function normSecrets(o) {
  const out = { ...DEFAULT_SECRETS, ...(o || {}) };
  out.geminiKeys = [...new Set((Array.isArray(out.geminiKeys) ? out.geminiKeys : []).map((k) => String(k).trim()).filter(Boolean))].slice(0, MAX_GEMINI_KEYS);
  return { mymemoryEmail: String(out.mymemoryEmail || ''), geminiKeys: out.geminiKeys };
}

export async function getSettings() {
  return deepMerge(clone(DEFAULT_SETTINGS), await readJson(KEYS.SETTINGS, {}));
}
export async function saveSettings(patch) {
  const next = deepMerge(await getSettings(), patch);
  await writeJson(KEYS.SETTINGS, next);
  return next;
}

export async function getSecrets() {
  try {
    const raw = await SecureStore.getItemAsync(KEYS.SECRETS);
    return normSecrets(raw ? JSON.parse(raw) : null);
  } catch (e) { return normSecrets(null); }
}
export async function saveSecrets(patch) {
  const next = normSecrets({ ...(await getSecrets()), ...patch });
  await SecureStore.setItemAsync(KEYS.SECRETS, JSON.stringify(next));
  return next;
}

export const getHistory = async () => {
  const l = await readJson(KEYS.HISTORY, []);
  return Array.isArray(l) ? l : [];
};
export async function addHistory(entry, limit) {
  const filtered = (await getHistory()).filter((e) => !(e.text === entry.text && e.target === entry.target));
  filtered.unshift({ id: newId(), ts: Date.now(), ...entry });
  await writeJson(KEYS.HISTORY, filtered.slice(0, Math.max(1, Number(limit) || 200)));
}
export async function removeHistory(id) {
  await writeJson(KEYS.HISTORY, (await getHistory()).filter((e) => e.id !== id));
}
export const clearHistory = () => writeJson(KEYS.HISTORY, []);

export const getWords = async () => {
  const l = await readJson(KEYS.WORDS, []);
  return Array.isArray(l) ? l : [];
};
let wordQueue = Promise.resolve();
/** Insert or update a word (same word + source + target). Calls are serialised. */
export function upsertWord(entry, limit) {
  const run = async () => {
    const list = await getWords();
    const key = (e) => [String(e.word).toLowerCase(), e.source, e.target].join('|');
    const k = key(entry);
    const old = list.find((e) => key(e) === k);
    const rest = list.filter((e) => key(e) !== k);
    rest.unshift({
      id: old ? old.id : newId(), ts: Date.now(), word: entry.word, translation: entry.translation,
      ipa: entry.ipa || (old && old.ipa) || '', source: entry.source, target: entry.target
    });
    await writeJson(KEYS.WORDS, rest.slice(0, Math.max(1, Number(limit) || 2000)));
  };
  const p = wordQueue.then(run, run);
  wordQueue = p.catch(() => {});
  return p;
}
export async function removeWord(id) {
  await writeJson(KEYS.WORDS, (await getWords()).filter((e) => e.id !== id));
}
export const clearWords = () => writeJson(KEYS.WORDS, []);
