/** All times are in seconds. */
export type TimeRange = { start: number; end: number };
export type TimedValue = { time: number; value: number };
export type RangedValue = TimeRange & { value: number };

export type AnalysisType =
  'rhythm' | 'key' | 'structure' | 'pace' | 'loudness' | 'instrumentActivity';

export type Rhythm = {
  /** Tempo in beats per minute, or `null` when there's no clear beat. */
  bpm: number | null;
  /** Time of every beat, in seconds. */
  beats: number[];
  /** Start of every bar, in seconds. */
  bars: number[];
};

export type KeyMode = 'major' | 'minor';

export type MusicalKey = TimeRange & {
  /** Apple's tonic name: `"c"`, `"fSharp"`, `"bFlat"`, … */
  tonic: string;
  mode: KeyMode;
  /** Human-readable, e.g. `"C major"`, `"F# minor"`, `"Bb major"`. */
  name: string;
};

export type KeyResult = {
  /** The key that covers the most time, or `null` if none was found. */
  primary: MusicalKey | null;
  /** The key over time. A song that modulates has several ranges. */
  ranges: MusicalKey[];
};

export type Structure = {
  /** The big parts of the song (intro, verse, chorus…). Unlabelled: Apple gives boundaries, not names. */
  sections: TimeRange[];
  segments: TimeRange[];
  /** The smallest musical units. */
  phrases: TimeRange[];
};

export type Pace = { ranges: RangedValue[] };

export type Loudness = {
  /** Integrated loudness of the whole track, in LUFS (streaming services aim for about -14). */
  integrated: number;
  peak: number;
  /** Seconds. */
  peakTime: number;
  momentary: TimedValue[];
  shortTerm: TimedValue[];
};

export type InstrumentName = 'vocal' | 'drum' | 'bass' | 'other' | (string & {});

export type Instrument = {
  name: InstrumentName;
  /** When the instrument is playing. */
  ranges: TimeRange[];
  /** How active it is over time. */
  activity: TimedValue[];
};

export type MusicAnalysis = {
  /** Track length in seconds. */
  duration: number;
  /** `null` when not requested in `types`. Same for the fields below. */
  rhythm: Rhythm | null;
  key: KeyResult | null;
  structure: Structure | null;
  pace: Pace | null;
  loudness: Loudness | null;
  instruments: Instrument[] | null;
};

export type AnalyzeOptions = {
  /** Only run these analyses (faster). Default: all of them. */
  types?: AnalysisType[];
};

export type MusicUnderstandingErrorCode =
  | 'ERR_UNSUPPORTED_OS'
  | 'ERR_INVALID_AUDIO_URI'
  | 'ERR_AUDIO_NOT_FOUND'
  | 'ERR_INVALID_ANALYSIS_TYPE'
  | 'ERR_INVALID_ASSET'
  | 'ERR_PROTECTED_CONTENT'
  | 'ERR_ANALYSIS_CANCELLED'
  | 'ERR_ANALYSIS_FAILED'
  | 'ERR_UNAVAILABLE';
