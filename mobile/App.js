import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable, ScrollView, FlatList, StyleSheet, Platform, StatusBar, ActivityIndicator, Linking, Animated
} from 'react-native';
import { File, Paths } from 'expo-file-system';
import { LANGUAGES, MAX_GEMINI_KEYS } from './src/constants';
import { translate } from './src/translate';
import { listProviders } from './src/providers';
import * as storage from './src/storage';
import Pronounce from './Pronounce';

const ACCENT = '#4f46e5';

function Chip({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipOn]}>
      <Text style={active ? s.chipTextOn : s.chipText}>{label}</Text>
    </Pressable>
  );
}
function Btn({ label, onPress, disabled, flat }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={[s.btn, flat && s.btnFlat, disabled && { opacity: 0.5 }]}>
      <Text style={flat ? s.btnFlatText : s.btnText}>{label}</Text>
    </Pressable>
  );
}

/* Công tắc gạt tự vẽ (thay Switch hệ thống: nền xám khi tắt, tím khi bật). */
function Toggle({ value, onChange }) {
  const x = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.timing(x, { toValue: value ? 1 : 0, duration: 150, useNativeDriver: true }).start(); }, [value, x]);
  return (
    <Pressable onPress={() => onChange(!value)} hitSlop={8} accessibilityRole="switch" accessibilityState={{ checked: value }} style={[s.track, value && s.trackOn]}>
      <Animated.View style={[s.thumb, { transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }] }]} />
    </Pressable>
  );
}

/* Tab 1: translate. Select (bôi đen) text in the box, then tap "Dịch phần bôi đen". */
function TranslateTab({ incoming }) {
  const [text, setText] = useState('');
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [target, setTarget] = useState('vi');
  const [source, setSource] = useState('auto');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { storage.getSettings().then((st) => setTarget(st.targetLang)); }, []);

  const runWith = useCallback(async (picked, src, tgt) => {
    setBusy(true); setError(''); setResult(null);
    try {
      const r = await translate({ text: picked, source: src === 'auto' ? undefined : src, target: tgt, save: true });
      setResult({ ...r, text: picked });
    } catch (e) {
      setError(e && e.message ? e.message : 'Không dịch được.');
    } finally { setBusy(false); }
  }, []);
  const run = () => runWith(sel.end > sel.start ? text.slice(sel.start, sel.end) : text, source, target);

  /* Text sent from another app's selection menu (PROCESS_TEXT): translate + save right away. */
  useEffect(() => {
    if (!incoming) return;
    setText(incoming.text); setSource('auto');
    storage.getSettings().then((st) => { setTarget(st.targetLang); runWith(incoming.text, 'auto', st.targetLang); });
  }, [incoming, runWith]);

  const cycleSource = () => {
    const codes = ['auto', ...LANGUAGES.map((l) => l.code)];
    setSource(codes[(codes.indexOf(source) + 1) % codes.length]);
  };
  const hasSel = sel.end > sel.start;

  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      <TextInput
        style={s.input} multiline value={text} onChangeText={setText} onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
        placeholder="Dán hoặc gõ văn bản, bôi đen đoạn cần dịch…" textAlignVertical="top"
      />
      <View style={s.row}>
        <Btn flat label={`Từ: ${source === 'auto' ? 'Tự nhận' : source}`} onPress={cycleSource} />
        <Btn flat label="Xoá" onPress={() => { setText(''); setResult(null); setError(''); }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 8 }}>
        {LANGUAGES.map((l) => (
          <Chip key={l.code} label={l.name} active={l.code === target}
            onPress={() => { setTarget(l.code); storage.saveSettings({ targetLang: l.code }); }} />
        ))}
      </ScrollView>
      <Btn label={hasSel ? 'Dịch phần bôi đen' : 'Dịch'} onPress={run} disabled={busy || !text.trim()} />
      {busy && <ActivityIndicator style={{ marginTop: 16 }} color={ACCENT} />}
      {!!error && <Text style={s.error}>{error}</Text>}
      {result && (
        <View style={s.card}>
          <Text style={s.meta}>{result.source} → {result.target} · {result.provider.name}{result.truncated ? ' · đã cắt bớt' : ''}</Text>
          <Text selectable style={s.resultText}>{result.translation}</Text>
          {result.alternatives.map((a) => <Text key={a} selectable style={s.alt}>• {a}</Text>)}
          <Pronounce result={result} />
        </View>
      )}
    </ScrollView>
  );
}

/* Tab 2: history + saved words */
function SavedTab() {
  const [mode, setMode] = useState('words');
  const [items, setItems] = useState([]);
  const load = useCallback(async () => { setItems(mode === 'words' ? await storage.getWords() : await storage.getHistory()); }, [mode]);
  useEffect(() => { load(); }, [load]);

  const remove = async (id) => { await (mode === 'words' ? storage.removeWord(id) : storage.removeHistory(id)); load(); };
  const clear = async () => { await (mode === 'words' ? storage.clearWords() : storage.clearHistory()); load(); };

  return (
    <View style={{ flex: 1 }}>
      <View style={[s.row, { padding: 12 }]}>
        <Chip label="Từ đã lưu" active={mode === 'words'} onPress={() => setMode('words')} />
        <Chip label="Lịch sử" active={mode === 'history'} onPress={() => setMode('history')} />
        <Btn flat label="Làm mới" onPress={load} />
        <Btn flat label="Xoá hết" onPress={clear} />
      </View>
      <FlatList
        data={items} keyExtractor={(i) => i.id} ListEmptyComponent={<Text style={s.empty}>Chưa có gì.</Text>}
        renderItem={({ item }) => (
          <View style={s.listRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.listMain}>{item.word || item.text}</Text>
              <Text style={s.listSub}>{item.translation}</Text>
              <Text style={s.meta}>{item.source} → {item.target}</Text>
            </View>
            <Pressable onPress={() => remove(item.id)} hitSlop={10}><Text style={s.del}>✕</Text></Pressable>
          </View>
        )}
      />
    </View>
  );
}

/* Tab 3: settings (provider, Gemini keys + model, MyMemory email) */
function SettingsTab() {
  const [settings, setSettings] = useState(null);
  const [secrets, setSecrets] = useState(null);
  const [newKey, setNewKey] = useState('');
  const [model, setModel] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [bubbleOn, setBubbleOn] = useState(false);

  /* Real bubble state = marker file written by SelectionService. Polled: the bubble can also be dropped on ✕. */
  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const read = () => setBubbleOn(new File(Paths.document, 'bt_bubble_on').exists);
    read();
    const timer = setInterval(read, 800);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    (async () => {
      const [st, sc] = await Promise.all([storage.getSettings(), storage.getSecrets()]);
      setSettings(st); setSecrets(sc); setModel(st.providerConfig.gemini.model); setEmail(sc.mymemoryEmail);
    })();
  }, []);
  if (!settings || !secrets) return <ActivityIndicator style={{ marginTop: 24 }} color={ACCENT} />;

  const pickProvider = async (id) => setSettings(await storage.saveSettings({ provider: id }));
  const saveModel = async () => { setSettings(await storage.saveSettings({ providerConfig: { gemini: { model: model.trim() } } })); setMsg('Đã lưu model.'); };
  const saveEmail = async () => { setSecrets(await storage.saveSecrets({ mymemoryEmail: email.trim() })); setMsg('Đã lưu email.'); };
  const addKey = async () => {
    /* Nhận 1 key hoặc cả danh sách: tách theo khoảng trắng/xuống dòng/dấu phẩy/chấm phẩy, bỏ trùng. */
    const pasted = [...new Set(newKey.split(/[\s,;]+/).filter(Boolean))];
    if (!pasted.length) return;
    const fresh = pasted.filter((k) => !secrets.geminiKeys.includes(k));
    if (!fresh.length) { setMsg('Các key này đã có sẵn.'); return; }
    if (secrets.geminiKeys.length + fresh.length > MAX_GEMINI_KEYS) {
      setMsg(`Tối đa ${MAX_GEMINI_KEYS} key (đang có ${secrets.geminiKeys.length}, thêm ${fresh.length}). Xoá bớt rồi thử lại.`); return;
    }
    setSecrets(await storage.saveSecrets({ geminiKeys: [...secrets.geminiKeys, ...fresh] }));
    setNewKey(''); setMsg(`Đã thêm ${fresh.length} key.`);
  };
  const removeKey = async (i) => setSecrets(await storage.saveSecrets({ geminiKeys: secrets.geminiKeys.filter((_, x) => x !== i) }));
  const toggle = async (group) => setSettings(await storage.saveSettings({ [group]: { enabled: !settings[group].enabled } }));

  /* Handled natively by BubbleActivity (plugins/withSelectionService.js). */
  const setBubble = (on) => Linking.sendIntent('bravetranslate.action.BUBBLE', [{ key: 'bt.on', value: on }])
    .catch(() => setMsg('Không điều khiển được bong bóng. Cần build lại app.'));

  return (
    <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
      {Platform.OS === 'android' && (
        <View>
          <Text style={s.h}>Bong bóng dịch</Text>
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text>{bubbleOn ? 'Đang bật' : 'Đang tắt'}</Text>
            <Toggle value={bubbleOn} onChange={(on) => { setBubbleOn(on); setBubble(on); }} />
          </View>
        </View>
      )}

      <Text style={s.h}>Dịch vụ dịch</Text>
      <View style={s.row}>{listProviders().map((p) => <Chip key={p.id} label={p.name} active={settings.provider === p.id} onPress={() => pickProvider(p.id)} />)}</View>

      <Text style={s.h}>Gemini</Text>
      <TextInput style={s.line} value={model} onChangeText={setModel} autoCapitalize="none" placeholder="Tên model" />
      <Btn flat label="Lưu model" onPress={saveModel} />
      {secrets.geminiKeys.map((k, i) => (
        <View key={i} style={s.listRow}>
          <Text style={{ flex: 1 }}>Key {i + 1} · …{k.slice(-4)}</Text>
          <Pressable onPress={() => removeKey(i)} hitSlop={10}><Text style={s.del}>✕</Text></Pressable>
        </View>
      ))}
      <TextInput style={[s.line, { minHeight: 80 }]} value={newKey} onChangeText={setNewKey} multiline textAlignVertical="top" autoCapitalize="none" autoCorrect={false} placeholder="Dán 1 key hoặc cả danh sách key (mỗi key 1 dòng)" />
      <Btn flat label="Thêm key" onPress={addKey} />

      <Text style={s.h}>MyMemory (tuỳ chọn)</Text>
      <TextInput style={s.line} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email (tăng hạn mức/ngày)" />
      <Btn flat label="Lưu email" onPress={saveEmail} />

      <Text style={s.h}>Lưu trữ</Text>
      <View style={s.row}>
        <Chip label={`Lịch sử: ${settings.history.enabled ? 'bật' : 'tắt'}`} active={settings.history.enabled} onPress={() => toggle('history')} />
        <Chip label={`Từ đã lưu: ${settings.words.enabled ? 'bật' : 'tắt'}`} active={settings.words.enabled} onPress={() => toggle('words')} />
      </View>
      {!!msg && <Text style={s.meta}>{msg}</Text>}
    </ScrollView>
  );
}

/* bravetranslate://process?text=<encoded> (made by plugins/withProcessText.js) -> { text, n } */
function parseProcessUrl(url) {
  const m = /[?&]text=([^&#]*)/.exec(url || '');
  if (!m) return null;
  try { const t = decodeURIComponent(m[1]).trim(); return t ? { text: t, n: Date.now() } : null; } catch { return null; }
}

export default function App() {
  const [tab, setTab] = useState('translate');
  const [incoming, setIncoming] = useState(null);
  useEffect(() => {
    const take = (url) => { const p = parseProcessUrl(url); if (p) { setTab('translate'); setIncoming(p); } };
    Linking.getInitialURL().then(take);
    const sub = Linking.addEventListener('url', (e) => take(e.url));
    return () => sub.remove();
  }, []);
  return (
    <View style={s.root}>
      <View style={{ flex: 1 }}>
        {tab === 'translate' && <TranslateTab incoming={incoming} />}
        {tab === 'saved' && <SavedTab />}
        {tab === 'settings' && <SettingsTab />}
      </View>
      <View style={s.tabs}>
        {[['translate', 'Dịch'], ['saved', 'Đã lưu'], ['settings', 'Cài đặt']].map(([id, label]) => (
          <Pressable key={id} style={s.tab} onPress={() => setTab(id)}>
            <Text style={tab === id ? s.tabOn : s.tabOff}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff', paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 24 : 48 },
  pad: { padding: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  input: { minHeight: 140, borderWidth: 1, borderColor: '#d4d4d8', borderRadius: 10, padding: 12, fontSize: 16 },
  line: { borderWidth: 1, borderColor: '#d4d4d8', borderRadius: 8, padding: 10, marginVertical: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: '#d4d4d8', marginRight: 6 },
  chipOn: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { color: '#27272a' }, chipTextOn: { color: '#fff' },
  btn: { backgroundColor: ACCENT, borderRadius: 10, paddingVertical: 12, alignItems: 'center', paddingHorizontal: 14 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  btnFlat: { backgroundColor: 'transparent', paddingVertical: 8 }, btnFlatText: { color: ACCENT, fontWeight: '600' },
  error: { color: '#b91c1c', marginTop: 12 },
  card: { marginTop: 16, padding: 14, borderRadius: 10, backgroundColor: '#f4f4f5' },
  meta: { color: '#71717a', fontSize: 12, marginBottom: 4 },
  resultText: { fontSize: 18, lineHeight: 26 }, alt: { marginTop: 6, color: '#3f3f46' },
  h: { fontWeight: '700', fontSize: 16, marginTop: 18, marginBottom: 6 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#d4d4d8' },
  listMain: { fontSize: 16, fontWeight: '600' }, listSub: { fontSize: 15, color: '#3f3f46' },
  del: { fontSize: 18, color: '#b91c1c', paddingHorizontal: 8 }, empty: { textAlign: 'center', marginTop: 32, color: '#71717a' },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#d4d4d8', paddingBottom: Platform.OS === 'ios' ? 20 : 0 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabOn: { color: ACCENT, fontWeight: '700' }, tabOff: { color: '#71717a' },
  track: { width: 52, height: 30, borderRadius: 15, backgroundColor: '#d4d4d8', padding: 3 },
  trackOn: { backgroundColor: ACCENT },
  thumb: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff' }
});
