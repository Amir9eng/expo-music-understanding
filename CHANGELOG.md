# Changelog

## 0.1.1

- README: add a screenshot of an analysed song. No code changes.

## 0.1.0

First release.

- `analyze(uri, { types })`, `cancelAnalysis()`, `isAvailable()`.
- Rhythm (BPM, beats, bars), key (with a `primary` key and human-readable names), structure (sections, segments, phrases), pace, loudness (LUFS) and instrument activity (vocal, drum, bass, other). All times in seconds.
- Error codes: `ERR_UNSUPPORTED_OS`, `ERR_INVALID_AUDIO_URI`, `ERR_AUDIO_NOT_FOUND`, `ERR_INVALID_ANALYSIS_TYPE`, `ERR_INVALID_ASSET`, `ERR_PROTECTED_CONTENT`, `ERR_ANALYSIS_CANCELLED`, `ERR_ANALYSIS_FAILED`, `ERR_UNAVAILABLE`.
