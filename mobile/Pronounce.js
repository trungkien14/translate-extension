/* Pronunciation buttons shared by App.js and Popup.js.
 * Honesty rule (CONTEXT.md): expo-speech = "Giọng tổng hợp", dictionary audio = "Bản ghi". */
import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import * as Speech from 'expo-speech';
import { createAudioPlayer } from 'expo-audio';
import { dictTarget, lookupPronunciation } from './src/dictionary';

const SPEECH_TAGS = {
  en: 'en-US', vi: 'vi-VN', ja: 'ja-JP', 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW', ko: 'ko-KR', fr: 'fr-FR',
  de: 'de-DE', es: 'es-ES', pt: 'pt-PT', it: 'it-IT', ru: 'ru-RU', th: 'th-TH', id: 'id-ID'
};
const MAX_SPEECH_CHARS = 1500;

let player = null;
function stopRecording() {
  if (player) { player.remove(); player = null; } // releases the native player
}
function playRecording(url) {
  stopRecording();
  player = createAudioPlayer({ uri: url });
  player.play();
}

async function hasVoice(tag) {
  const voices = await Speech.getAvailableVoicesAsync();
  if (!voices.length) return true; // engine not ready yet: let speak() try
  const base = tag.split('-')[0];
  const bases = base === 'id' ? ['id', 'in'] : [base]; // Android may report the legacy code "in"
  return voices.some((v) => bases.includes(String(v.language).toLowerCase().split(/[-_]/)[0]));
}

/* result: translate() output plus `text` (the original that was translated). */
export default function Pronounce({ result }) {
  const [speaking, setSpeaking] = useState(null);
  const [dict, setDict] = useState(null);
  const [error, setError] = useState('');
  const run = useRef(0); // ignores callbacks of superseded utterances
  const word = dictTarget(result);

  const stop = () => {
    run.current += 1;
    Speech.stop();
    stopRecording();
    setSpeaking(null);
  };

  useEffect(() => {
    let stale = false;
    setDict(null);
    setError('');
    if (word) {
      lookupPronunciation(word).then(
        (d) => { if (!stale) setDict(d); },
        (e) => { if (!stale) setError(e.message); }
      );
    }
    return () => { stale = true; stop(); };
  }, [result]);

  const speak = async (which) => {
    const wasSpeaking = speaking === which;
    stop();
    setError('');
    if (wasSpeaking) return;
    const id = run.current;
    const text = (which === 'orig' ? result.text : result.translation).slice(0, MAX_SPEECH_CHARS);
    const code = which === 'orig' ? result.source : result.target;
    const tag = SPEECH_TAGS[code] || code;
    const done = () => { if (run.current === id) setSpeaking(null); };
    const fail = (msg) => { if (run.current === id) { setSpeaking(null); setError(msg); } };
    setSpeaking(which);
    try {
      if (!(await hasVoice(tag))) return fail(`Máy chưa cài giọng đọc cho "${code}".`);
      if (run.current !== id) return;
      Speech.speak(text, { language: tag, onDone: done, onStopped: done, onError: () => fail('Không đọc được.') });
    } catch (e) {
      fail('Không đọc được.');
    }
  };

  const record = (url) => {
    stop();
    setError('');
    try { playRecording(url); } catch (e) { setError('Không phát được bản ghi.'); }
  };

  const button = (label, onPress) => (
    <Pressable key={label} onPress={onPress} style={s.btn}><Text style={s.btnText}>{label}</Text></Pressable>
  );

  return (
    <View style={s.box}>
      {!!(dict && dict.ipa) && <Text style={s.note}>{word} {dict.ipa}</Text>}
      <View style={s.row}>
        {button(speaking === 'orig' ? '■ Dừng' : '🔊 Bản gốc', () => speak('orig'))}
        {button(speaking === 'trans' ? '■ Dừng' : '🔊 Bản dịch', () => speak('trans'))}
        {dict && dict.audios.map((a, i) => button(`▶ Bản ghi ${a.label}${dict.audios.length > 1 ? ' ' + (i + 1) : ''}`, () => record(a.url)))}
      </View>
      <Text style={s.note}>🔊 = giọng tổng hợp{dict && dict.audios.length ? ` · ▶ = bản ghi từ điển của "${word}" (Free Dictionary API)` : ''}</Text>
      {!!error && <Text style={s.error}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  box: { marginTop: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  btn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: '#d4d4d8' },
  btnText: { color: '#4f46e5', fontWeight: '600' },
  note: { color: '#71717a', fontSize: 12 },
  error: { color: '#b91c1c', marginTop: 4 }
});
