import CoreMedia
import ExpoModulesCore
import MusicUnderstanding

// Records become plain JS objects. All times are in SECONDS (Double), like <audio>.currentTime.
// Apple uses CMTime (a fraction: value / timescale) for exact media timing; we convert with `.seconds`.

struct TimeRangeRecord: Record {
  @Field var start: Double = 0
  @Field var end: Double = 0

  init() {}

  init(_ range: CMTimeRange) {
    start = range.start.seconds
    end = range.end.seconds
  }
}

struct TimedValueRecord: Record {
  @Field var time: Double = 0
  @Field var value: Double = 0

  init() {}
}

struct RangedValueRecord: Record {
  @Field var start: Double = 0
  @Field var end: Double = 0
  @Field var value: Double = 0

  init() {}
}

struct KeyRecord: Record {
  @Field var start: Double = 0
  @Field var end: Double = 0
  @Field var tonic: String = ""  // "c", "fSharp", "bFlat", … (Apple's names)
  @Field var mode: String = ""   // "major" | "minor"
  @Field var name: String = ""   // "C major", "F# minor", "Bb major"

  init() {}
}

struct KeyResultRecord: Record {
  @Field var primary: KeyRecord? = nil  // the key that covers the most time
  @Field var ranges: [KeyRecord] = []

  init() {}
}

struct RhythmRecord: Record {
  @Field var bpm: Double? = nil
  @Field var beats: [Double] = []  // seconds
  @Field var bars: [Double] = []   // seconds, start of each bar

  init() {}
}

struct StructureRecord: Record {
  @Field var sections: [TimeRangeRecord] = []  // big parts: intro, verse, chorus…
  @Field var segments: [TimeRangeRecord] = []
  @Field var phrases: [TimeRangeRecord] = []   // smallest musical units

  init() {}
}

struct PaceRecord: Record {
  @Field var ranges: [RangedValueRecord] = []

  init() {}
}

struct LoudnessRecord: Record {
  @Field var integrated: Double = 0   // LUFS for the whole track (streaming services target about -14)
  @Field var peak: Double = 0
  @Field var peakTime: Double = 0
  @Field var momentary: [TimedValueRecord] = []
  @Field var shortTerm: [TimedValueRecord] = []

  init() {}
}

struct InstrumentRecord: Record {
  @Field var name: String = ""                 // "vocal", "drum", "bass", "other"
  @Field var ranges: [TimeRangeRecord] = []    // when it's playing
  @Field var activity: [TimedValueRecord] = [] // how active, over time

  init() {}
}

struct AnalysisRecord: Record {
  @Field var duration: Double = 0
  @Field var rhythm: RhythmRecord? = nil
  @Field var key: KeyResultRecord? = nil
  @Field var structure: StructureRecord? = nil
  @Field var pace: PaceRecord? = nil
  @Field var loudness: LoudnessRecord? = nil
  @Field var instruments: [InstrumentRecord]? = nil

  init() {}
}

// MARK: - Converting Apple's results

@available(iOS 27.0, tvOS 27.0, *)
extension AnalysisRecord {
  init(_ result: MusicUnderstandingSession.SessionResult, duration: Double) {
    self.init()
    self.duration = duration
    rhythm = result.rhythm.map(RhythmRecord.init)
    key = result.key.map(KeyResultRecord.init)
    structure = result.structure.map(StructureRecord.init)
    pace = result.pace.map(PaceRecord.init)
    loudness = result.loudness.map(LoudnessRecord.init)
    instruments = result.instrumentActivity.map(instrumentRecords)
  }
}

@available(iOS 27.0, tvOS 27.0, *)
extension RhythmRecord {
  init(_ r: RhythmResult) {
    self.init()
    bpm = r.beatsPerMinute.map(Double.init)
    beats = r.beats.map(\.seconds)  // `\.seconds` is a key path: same as `{ $0.seconds }`
    bars = r.bars.map(\.seconds)
  }
}

@available(iOS 27.0, tvOS 27.0, *)
extension KeyResultRecord {
  init(_ k: KeyResult) {
    self.init()
    ranges = k.ranges.map { ranged in
      var r = KeyRecord()
      r.start = ranged.range.start.seconds
      r.end = ranged.range.end.seconds
      r.tonic = ranged.value.tonic.rawValue
      r.mode = ranged.value.mode.rawValue
      r.name = "\(noteName(ranged.value.tonic)) \(ranged.value.mode.rawValue)"
      return r
    }
    // Total time per key name, then pick the longest. `Dictionary(_:uniquingKeysWith:)` sums duplicates.
    let totals = Dictionary(ranges.map { ($0.name, $0.end - $0.start) }, uniquingKeysWith: +)
    if let best = totals.max(by: { $0.value < $1.value })?.key {
      primary = ranges.first { $0.name == best }
    }
  }
}

/// Apple's tonic → how musicians write it: .cSharp → "C#", .bFlat → "Bb".
@available(iOS 27.0, tvOS 27.0, *)
func noteName(_ tonic: KeyResult.Tonic) -> String {
  let raw = tonic.rawValue  // e.g. "cSharp"
  let letter = raw.prefix(1).uppercased()
  if raw.hasSuffix("Sharp") { return letter + "#" }
  if raw.hasSuffix("Flat") { return letter + "b" }
  return letter
}

@available(iOS 27.0, tvOS 27.0, *)
extension StructureRecord {
  init(_ s: StructureResult) {
    self.init()
    sections = s.sections.map(TimeRangeRecord.init)
    segments = s.segments.map(TimeRangeRecord.init)
    phrases = s.phrases.map(TimeRangeRecord.init)
  }
}

@available(iOS 27.0, tvOS 27.0, *)
extension PaceRecord {
  init(_ p: PaceResult) {
    self.init()
    ranges = p.ranges.map { ranged in
      var r = RangedValueRecord()
      r.start = ranged.range.start.seconds
      r.end = ranged.range.end.seconds
      r.value = ranged.value
      return r
    }
  }
}

@available(iOS 27.0, tvOS 27.0, *)
extension LoudnessRecord {
  init(_ l: LoudnessResult) {
    self.init()
    integrated = Double(l.integrated.value)
    peak = Double(l.peak.value)
    peakTime = l.peak.time.seconds
    momentary = l.momentary.map(timedValue)
    shortTerm = l.shortTerm.map(timedValue)
  }
}

@available(iOS 27.0, tvOS 27.0, *)
func timedValue(_ v: MusicUnderstandingSession.TimedValue<Float>) -> TimedValueRecord {
  var r = TimedValueRecord()
  r.time = v.time.seconds
  r.value = Double(v.value)
  return r
}

@available(iOS 27.0, tvOS 27.0, *)
func instrumentRecords(_ a: InstrumentActivityResult) -> [InstrumentRecord] {
  // Apple gives two dictionaries keyed by instrument. Merge them into one list, sorted by name for a stable order.
  let instruments = Set(a.ranges.keys).union(a.activity.keys)
  return instruments
    .map { instrument in
      var r = InstrumentRecord()
      r.name = instrument.rawValue
      r.ranges = (a.ranges[instrument] ?? []).map(TimeRangeRecord.init)
      r.activity = (a.activity[instrument] ?? []).map(timedValue)
      return r
    }
    .sorted { $0.name < $1.name }
}
