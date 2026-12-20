import { NativeModule, requireOptionalNativeModule } from 'expo';

import { AnalyzeOptions, MusicAnalysis } from './ExpoMusicUnderstanding.types';

// Mirrors the Swift `definition()`.
export declare class ExpoMusicUnderstandingNativeModule extends NativeModule<{}> {
  isAvailable(): boolean;
  analyze(uri: string, options: AnalyzeOptions): Promise<MusicAnalysis>;
  cancelAnalysis(): Promise<void>;
}

// `null` on Android and web, so importing the package never crashes there.
export default requireOptionalNativeModule<ExpoMusicUnderstandingNativeModule>('ExpoMusicUnderstanding');
