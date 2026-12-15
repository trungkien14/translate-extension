/* Floating popup shown over another app (rendered by PopupActivity, see plugins/withProcessText.js). */
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, BackHandler, StyleSheet } from 'react-native';
import { translate } from './src/translate';
import Pronounce from './Pronounce';

const EDGE_PUNCTUATION = /^[.,;:!?"'()\[\]{}<>“”‘’«»…\-]+|[.,;:!?"'()\[\]{}<>“”‘’«»…\-]+$/g;
const sentencesOf = (t) => t.match(/[^.!?。！？\n]+[.!?。！？]*|\n+/g) || [t]; // keep line breaks, or lines get glued

export default function Popup({ text, pick }) {
  // pick: the text is a whole block tapped on screen; the user chooses a word (tap) or sentence (long press).
  const picking = !!pick && /\s/.test(text.trim());
  const [chosen, setChosen] = useState(picking ? '' : text);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setResult(null);
    setError('');
    if (!chosen) return undefined;
    let stale = false;
    translate({ text: chosen, save: true }).then(
      (r) => { if (!stale) setResult({ ...r, text: chosen }); },
      (e) => { if (!stale) setError((e && e.message) || 'Không dịch được.'); }
    );
    return () => { stale = true; };
  }, [chosen]);

  const close = () => BackHandler.exitApp(); // finishes PopupActivity only

  return (
    <View style={s.root}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} />
      <View style={s.card}>
        <View style={s.head}>
          <Text style={s.meta}>{result ? `${result.source} → ${result.target} · ${result.provider.name}${result.truncated ? ' · đã cắt bớt' : ''}` : 'Brave Translate'}</Text>
          <Pressable onPress={close} hitSlop={12}><Text style={s.close}>✕</Text></Pressable>
        </View>
        {picking && (
          <ScrollView style={s.pickBox}>
            <Text style={s.pickText}>
              {sentencesOf(text).map((sentence, i) => sentence.split(/(\s+)/).map((token, j) => (
                token.trim()
                  ? <Text key={`${i}-${j}`} onPress={() => setChosen(token.replace(EDGE_PUNCTUATION, '') || token)} onLongPress={() => setChosen(sentence.trim())}>{token}</Text>
                  : token
              )))}
            </Text>
          </ScrollView>
        )}
        <ScrollView>
          {!chosen && <Text style={s.source}>Chạm một từ để dịch, giữ để dịch cả câu.</Text>}
          {!!chosen && <Text style={s.source} numberOfLines={3}>{chosen}</Text>}
          {!!chosen && !result && !error && <ActivityIndicator color="#4f46e5" />}
          {!!error && <Text style={s.error}>{error}</Text>}
          {result && <Text selectable style={s.result}>{result.translation}</Text>}
          {result && result.alternatives.map((a) => <Text key={a} selectable style={s.alt}>• {a}</Text>)}
          {result && <Pronounce result={result} />}
        </ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  card: { maxHeight: '60%', margin: 12, marginBottom: 48, padding: 16, borderRadius: 16, backgroundColor: '#fff' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  meta: { color: '#71717a', fontSize: 12 },
  close: { fontSize: 18, color: '#71717a' },
  pickBox: { maxHeight: 180, marginBottom: 12 },
  pickText: { fontSize: 18, lineHeight: 30, color: '#18181b' },
  source: { color: '#71717a', marginBottom: 10 },
  result: { fontSize: 18, lineHeight: 26, color: '#18181b' },
  alt: { marginTop: 6, color: '#3f3f46' },
  error: { color: '#b91c1c' }
});
