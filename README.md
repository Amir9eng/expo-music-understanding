# expo-music-understanding

Apple's **Music Understanding** (iOS 27) for Expo and React Native: tempo (BPM), every beat and bar, musical key, song structure, pace, loudness (LUFS) and when vocals, drums and bass play. Analysed **on-device**.

<p align="center">
  <img src="https://raw.githubusercontent.com/Amir9eng/expo-music-understanding/main/docs/analysis.png" alt="Tempo, key, loudness, song sections and instrument activity" width="360">
  <br>
  <sub>A 40-second test song analysed by the example app.</sub>
</p>

```ts
import { analyze } from 'expo-music-understanding';

const song = await analyze(fileUri);

song.rhythm.bpm;           // 120
song.key.primary.name;     // "C major"
song.structure.sections;   // [{ start: 0, end: 8 }, { start: 8, end: 24 }, { start: 24, end: 40 }]
song.instruments;          // [{ name: "drum", ranges: [{ start: 8, end: 39.9 }], activity: […] }, …]
song.loudness.integrated;  // -19.5 (LUFS)
```

- **No server, no API key.** Runs on the device; audio never leaves it.
- All times are in **seconds**, ready for a player's `currentTime`.
- Ask only for what you need (`types: ['rhythm']`) for faster results.
- Cancellable. Fully typed.

Ideas: beat-synced animations and haptics, workout playlists by tempo, DJ and karaoke apps, practice tools (loop a section, slow down), auto-chapters for long recordings, loudness checks before upload.

| Platform | Supported |
|---|---|
| iOS 27+ | ✅ |
| iOS 16.4–26 | Installs and builds. `isAvailable()` returns `false`, `analyze` rejects with `ERR_UNSUPPORTED_OS` |
| Android, web | ❌ `isAvailable()` returns `false`, calls reject with `ERR_UNAVAILABLE` |

Needs a [development build](https://docs.expo.dev/develop/development-builds/introduction/); it doesn't work in Expo Go. No config plugin, entitlement or permission is needed.

## Installation

```bash
npx expo install expo-music-understanding
npx expo run:ios
```

Bare React Native: install [`expo`](https://docs.expo.dev/bare/installing-expo-modules/) first, then `npx pod-install`.

## Usage

With [`expo-document-picker`](https://docs.expo.dev/versions/latest/sdk/document-picker/):

```tsx
import * as DocumentPicker from 'expo-document-picker';
import { analyze, isAvailable } from 'expo-music-understanding';

async function analyzeSong() {
  if (!isAvailable()) return alert('Needs iOS 27');

  const res = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  if (res.canceled) return;

  const song = await analyze(res.assets[0].uri);
  console.log(`${Math.round(song.rhythm!.bpm ?? 0)} BPM in ${song.key!.primary?.name}`);
}
```

A bundled file works too: `const [asset] = await Asset.loadAsync(require('./song.m4a')); analyze(asset.localUri!)`.

### Only what you need

```ts
const { rhythm } = await analyze(uri, { types: ['rhythm'] });
// Other fields are null. Types: rhythm, key, structure, pace, loudness, instrumentActivity
```

### Beat-synced UI

```ts
const { rhythm } = await analyze(uri, { types: ['rhythm'] });
// With any player that gives you the current position in seconds:
const isOnBeat = (t: number) => rhythm!.beats.some((b) => Math.abs(b - t) < 0.05);
```

### Cancelling

```ts
const promise = analyze(uri);
await cancelAnalysis();   // promise rejects with ERR_ANALYSIS_CANCELLED
```

## API

### `isAvailable(): boolean`

`true` on iOS 27 and newer. Synchronous.

### `analyze(uri, options?): Promise<MusicAnalysis>`

`uri` is a **local audio file**: a `file://` URI or an absolute path (m4a, mp3, wav, aiff, caf…).
`options.types` limits the analysis (default: all).

| Field | Type | |
|---|---|---|
| `duration` | `number` | Seconds |
| `rhythm` | `{ bpm, beats, bars } \| null` | `bpm` can be `null` when there's no clear beat. `beats` and `bars` are times in seconds |
| `key` | `{ primary, ranges } \| null` | Each key: `{ start, end, tonic, mode, name }`, e.g. `name: "F# minor"`. `primary` = the key covering the most time |
| `structure` | `{ sections, segments, phrases } \| null` | Lists of `{ start, end }`, from big parts (sections) to small (phrases). Boundaries only, no "verse"/"chorus" labels |
| `pace` | `{ ranges } \| null` | `{ start, end, value }` over time |
| `loudness` | `{ integrated, peak, peakTime, momentary, shortTerm } \| null` | `integrated` in LUFS. `momentary`/`shortTerm` are `{ time, value }` lists |
| `instruments` | `{ name, ranges, activity }[] \| null` | `name`: `vocal`, `drum`, `bass`, `other`. `ranges`: when it plays. `activity`: `{ time, value }` |

A field is `null` when it wasn't requested in `types`.

### `cancelAnalysis(): Promise<void>`

Cancels the analysis in progress. Its promise rejects with `ERR_ANALYSIS_CANCELLED`. Does nothing if nothing is running.

### Errors

| `code` | When |
|---|---|
| `ERR_UNSUPPORTED_OS` | iOS older than 27 |
| `ERR_INVALID_AUDIO_URI` | `uri` isn't a `file://` URI or an absolute path |
| `ERR_AUDIO_NOT_FOUND` | No file at that path |
| `ERR_INVALID_ANALYSIS_TYPE` | Unknown name in `types` |
| `ERR_INVALID_ASSET` | Not audio Apple can read, or no audio track |
| `ERR_PROTECTED_CONTENT` | DRM-protected file (e.g. an Apple Music download) |
| `ERR_ANALYSIS_CANCELLED` | `cancelAnalysis()` was called |
| `ERR_ANALYSIS_FAILED` | Anything else. `message` has Apple's reason |
| `ERR_UNAVAILABLE` | Android or web |

## Good to know

- **Accuracy check:** the example's test song is synthetic with known answers (120 BPM, C major, sections at 0/8/24 s, drums and bass from 8 s, no vocals). Apple got all of them right, in about 3.5 s for 40 s of audio on the Simulator.
- **The first beat is where the beat starts.** The test song's intro has no drums, so the first beat is reported at 0.5 s and the first bar at 2 s.
- **Sections have no names.** Apple gives the boundaries; deciding which one is the chorus is up to you (e.g. the loudest repeated section).
- **Apple Music downloads can't be analysed** (DRM). Your own files, recordings and imported audio can.
- **The Simulator works**, so you can test without a device.

## Example app

[`example/`](https://github.com/Amir9eng/expo-music-understanding/tree/main/example) analyses a bundled synthetic test song or any audio file you pick, and draws the sections and instruments as timelines.

```bash
git clone https://github.com/Amir9eng/expo-music-understanding
cd expo-music-understanding && npm install && npm run prepare
cd example && npm install && npx expo run:ios
```

End-to-end test with [Maestro](https://maestro.dev): `cd example && maestro test .maestro/music.yaml`.
The test song is generated by `example/scripts/make_song.py`, so its "right answers" are known.

## Roadmap

- Live analysis from the microphone (Apple supports streaming audio buffers)
- Live loudness as events (`loudnessResults`)
- Progress events

## License

MIT
