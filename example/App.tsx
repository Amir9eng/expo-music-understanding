import { Asset } from 'expo-asset';
import * as DocumentPicker from 'expo-document-picker';
import * as Music from 'expo-music-understanding';
import type { AnalysisType, MusicAnalysis, TimeRange } from 'expo-music-understanding';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';

const COLORS: Record<string, string> = { vocal: '#db2777', drum: '#f05138', bass: '#2563eb', other: '#16a34a' };

export default function App() {
  const [result, setResult] = useState<MusicAnalysis | null>(null);
  const [file, setFile] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [ms, setMs] = useState<number | null>(null);

  async function run(uri: string, name: string, types?: AnalysisType[]) {
    setFile(name);
    setResult(null);
    setError(null);
    setLoading(true);
    const start = Date.now();
    try {
      setResult(await Music.analyze(uri, { types }));
    } catch (e: any) {
      setError(`${e.code ?? 'ERROR'}\n${e.message}`);
    } finally {
      setMs(Date.now() - start);
      setLoading(false);
    }
  }

  async function testSong(types?: AnalysisType[]) {
    // Bundled audio → a local file:// URI the native module can read.
    const [asset] = await Asset.loadAsync(require('./assets/test-song.m4a'));
    await run(asset.localUri!, 'test-song.m4a (120 BPM, C major)', types);
  }

  async function startThenCancel() {
    // Shows cancelAnalysis(): start, then cancel after 1 s. The analyze() promise rejects with ERR_ANALYSIS_CANCELLED.
    setTimeout(() => Music.cancelAnalysis(), 1000);
    await testSong();
  }

  async function pickFile() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (res.canceled) return;
    await run(res.assets[0].uri, res.assets[0].name);
  }

  return (
    <View style={s.screen}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <Text style={s.title}>expo-music-understanding</Text>
        <Text style={s.muted}>isAvailable(): {String(Music.isAvailable())}</Text>

        <View style={s.row}>
          <Chip label="Test song" onPress={() => testSong()} />
          <Chip label="Rhythm only" onPress={() => testSong(['rhythm'])} />
          <Chip label="Pick audio file" onPress={pickFile} />
          <Chip label="Cancel" onPress={() => Music.cancelAnalysis()} />
          <Chip label="Start + cancel after 1 s" onPress={startThenCancel} />
          <Chip label="Missing file" onPress={() => run('file:///does/not/exist.m4a', 'missing')} />
        </View>

        {file && <Text style={[s.muted, { marginTop: 14 }]}>{file}</Text>}
        {loading && <ActivityIndicator style={{ marginTop: 20 }} />}
        {ms !== null && !loading && <Text style={s.muted}>Analysed in {ms} ms, on-device</Text>}

        {error && (
          <View style={[s.card, s.errorCard]}>
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}

        {result && <ResultView r={result} />}
      </ScrollView>
    </View>
  );
}

function ResultView({ r }: { r: MusicAnalysis }) {
  return (
    <>
      <View style={[s.card, s.stats]}>
        <Stat label="Tempo" value={r.rhythm?.bpm != null ? `${Math.round(r.rhythm.bpm)} BPM` : '—'} />
        <Stat label="Key" value={r.key?.primary?.name ?? '—'} />
        <Stat label="Loudness" value={r.loudness ? `${r.loudness.integrated.toFixed(1)} LUFS` : '—'} />
        <Stat label="Length" value={`${r.duration.toFixed(1)} s`} />
      </View>

      {r.structure && (
        <View style={s.card}>
          <Text style={s.label}>Sections</Text>
          <Timeline duration={r.duration} ranges={r.structure.sections} color="#111827" numbered />
          <Text style={s.small}>
            {r.structure.sections.map((x) => `${x.start.toFixed(1)}–${x.end.toFixed(1)}s`).join(' · ')}
          </Text>
          <Text style={[s.small, { marginTop: 6 }]}>
            {r.structure.segments.length} segments · {r.structure.phrases.length} phrases
          </Text>
        </View>
      )}

      {r.instruments && (
        <View style={s.card}>
          <Text style={s.label}>Instruments</Text>
          {r.instruments.map((inst) => (
            <View key={inst.name} style={{ marginBottom: 10 }}>
              <Text style={[s.small, { color: COLORS[inst.name] ?? '#374151', fontWeight: '600' }]}>
                {inst.name} · {inst.ranges.map((x) => `${x.start.toFixed(1)}–${x.end.toFixed(1)}s`).join(', ') || 'not detected'}
              </Text>
              <Timeline duration={r.duration} ranges={inst.ranges} color={COLORS[inst.name] ?? '#6b7280'} />
            </View>
          ))}
        </View>
      )}

      {r.rhythm && (
        <View style={s.card}>
          <Text style={s.label}>Rhythm</Text>
          <Text>
            {r.rhythm.beats.length} beats · {r.rhythm.bars.length} bars
          </Text>
          <Text style={s.small}>First beats: {r.rhythm.beats.slice(0, 6).map((b) => b.toFixed(2)).join(', ')} s</Text>
        </View>
      )}

      {r.key && r.key.ranges.length > 1 && (
        <View style={s.card}>
          <Text style={s.label}>Key changes</Text>
          {r.key.ranges.map((k, i) => (
            <Text key={i} style={s.small}>
              {k.start.toFixed(1)}–{k.end.toFixed(1)}s: {k.name}
            </Text>
          ))}
        </View>
      )}

      {r.loudness && (
        <View style={s.card}>
          <Text style={s.label}>Loudness</Text>
          <Text style={s.small}>
            Peak {r.loudness.peak.toFixed(1)} at {r.loudness.peakTime.toFixed(1)}s · {r.loudness.shortTerm.length} short-term
            readings
          </Text>
        </View>
      )}

      <View style={s.card}>
        <Text style={s.label}>Raw (truncated)</Text>
        <Text style={s.mono}>{JSON.stringify(r, (k, v) => (Array.isArray(v) && v.length > 4 ? [...v.slice(0, 4), `…${v.length - 4} more`] : v), 2)}</Text>
      </View>
    </>
  );
}

function Timeline({ duration, ranges, color, numbered }: { duration: number; ranges: TimeRange[]; color: string; numbered?: boolean }) {
  return (
    <View style={s.track}>
      {ranges.map((x, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: `${(x.start / duration) * 100}%`,
            width: `${((x.end - x.start) / duration) * 100}%`,
            top: 0,
            bottom: 0,
            backgroundColor: color,
            opacity: numbered ? 0.35 + (i % 2) * 0.4 : 0.85,
            borderRadius: 4,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          {numbered && <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{i + 1}</Text>}
        </View>
      ))}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ width: '50%', marginBottom: 12 }}>
      <Text style={s.muted}>{label}</Text>
      <Text style={s.statValue}>{value}</Text>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable style={s.chip} onPress={onPress}>
      <Text>{label}</Text>
    </Pressable>
  );
}

const s = {
  // Plain View + top padding: React Native's SafeAreaView is deprecated, and the example doesn't need another native library.
  screen: { flex: 1, backgroundColor: '#f2f3f7', paddingTop: 54 },
  title: { fontSize: 24, fontWeight: '700' as const, marginBottom: 4 },
  muted: { color: '#6b7280' },
  small: { fontSize: 12, color: '#6b7280' },
  row: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, marginTop: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#fff' },
  card: { marginTop: 16, backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  stats: { flexDirection: 'row' as const, flexWrap: 'wrap' as const },
  statValue: { fontSize: 22, fontWeight: '700' as const },
  errorCard: { backgroundColor: '#fdecec' },
  errorText: { color: '#b42318', fontFamily: 'Menlo' },
  label: { fontSize: 13, fontWeight: '700' as const, textTransform: 'uppercase' as const, marginBottom: 10, color: '#374151' },
  track: { height: 22, backgroundColor: '#f3f4f6', borderRadius: 4, marginVertical: 6, overflow: 'hidden' as const },
  mono: { fontFamily: 'Menlo', fontSize: 10, color: '#374151' },
};
