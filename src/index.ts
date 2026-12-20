import NativeModule from './ExpoMusicUnderstandingModule';
import { AnalyzeOptions, MusicAnalysis } from './ExpoMusicUnderstanding.types';

export * from './ExpoMusicUnderstanding.types';

class MusicUnderstandingUnavailableError extends Error {
  code = 'ERR_UNAVAILABLE' as const;
  constructor() {
    super('expo-music-understanding is only available on iOS.');
  }
}

/** `true` on iOS 27 and newer. `false` on older iOS, Android and web. */
export function isAvailable(): boolean {
  return NativeModule?.isAvailable() ?? false;
}

/**
 * Analyses a local audio file on-device: tempo and beats, key, structure, pace, loudness and instruments.
 * @param uri `file://` URI or absolute path to an audio file (m4a, mp3, wav, aiff, caf…). DRM-protected files are rejected.
 * @throws `ERR_UNSUPPORTED_OS`, `ERR_INVALID_AUDIO_URI`, `ERR_AUDIO_NOT_FOUND`, `ERR_INVALID_ANALYSIS_TYPE`,
 *   `ERR_INVALID_ASSET`, `ERR_PROTECTED_CONTENT`, `ERR_ANALYSIS_CANCELLED`, `ERR_ANALYSIS_FAILED`, `ERR_UNAVAILABLE`
 */
export async function analyze(uri: string, options: AnalyzeOptions = {}): Promise<MusicAnalysis> {
  if (!NativeModule) throw new MusicUnderstandingUnavailableError();
  return NativeModule.analyze(uri, options);
}

/** Cancels the analysis in progress. Its promise rejects with `ERR_ANALYSIS_CANCELLED`. */
export async function cancelAnalysis(): Promise<void> {
  await NativeModule?.cancelAnalysis();
}
