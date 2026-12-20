# How expo-music-understanding works

Same shape as the other two modules (read `expo-apple-weatherkit/HOW_IT_WORKS.md` first, then `expo-vision-documents/HOW_IT_WORKS.md`).
This file covers only what's **new** here.

```
example/App.tsx                         analyze(uri, { types })
src/index.ts                            checks we're on iOS
ios/ExpoMusicUnderstandingModule.swift  validates the file, runs MusicUnderstandingSession, cancellation
ios/MusicRecords.swift                  turns Apple's results into JS objects (all times in seconds)
ios/MusicExceptions.swift               error codes
```

## 1. Actors: shared state without data races

`cancelAnalysis()` has to reach the session that `analyze()` started. Both run on background threads, possibly at the same time.
In JS that's never a problem (one thread). In Swift it's a **data race** unless you protect the variable.

```swift
actor SessionStore {
  private var session: AnyObject?
  private(set) var isCancelled = false

  func begin() { isCancelled = false; session = nil }
  func attach(_ session: AnyObject) -> Bool { if isCancelled { return false }; self.session = session; return true }
  func cancel() async { isCancelled = true; /* and cancel the session, if there is one */ }
}

await store.begin()   // from outside an actor, every call needs `await`
```

- An `actor` is like a class, but only **one task at a time** can run code inside it. Others wait their turn (that's the `await`).
- Think of it as a tiny server with a queue: you send it a message, it handles messages one by one.
- `private(set) var` = readable from outside, writable only inside.
- `MusicUnderstandingSession` itself is an actor (`public actor MusicUnderstandingSession`), which is why its methods need `await`.
- Why `AnyObject?` and not `MusicUnderstandingSession?`: the actor must compile for iOS 16 too, where that type doesn't exist. We cast back with `as?` inside an `#available` check.
- Dojo World 9 (Thread Storm).

**A real bug this caught.** The first version only stored the session and cancelled *it*. The Maestro test tapped Cancel
right after Start, while the file was still opening, so there was no session yet: cancel did nothing and the analysis finished.
The fix is to remember that a cancel was *requested* (`isCancelled`) and check it at every step:

```swift
await store.begin()
let session = try await MusicUnderstandingSession(asset: asset)
guard await store.attach(session) else { throw CancellationError() }   // cancelled while opening the file
...
if await store.isCancelled { throw CancellationError() }                // cancelled while analysing
```

Lesson: with async code, "cancel" can arrive at *any* point, including before the thing you want to cancel exists.

**A second surprise, found with debug logs:** after `session.cancel()`, Apple's `analyze()` doesn't throw. It *returns* early with
partial results. Without the `isCancelled` check after it, the app would receive half an analysis as if all was well.
Lesson: read what an API actually does (log it), not what you assume `cancel` means.

## 2. `defer`: Swift's `finally`

```swift
guard await store.attach(session) else { throw CancellationError() }
defer { Task { await store.finish() } }
```

`defer { }` runs when the current scope exits, whether by `return` or by `throw`. Put clean-up right next to the set-up so you can't forget it.
`defer` can't `await`, so we start a small `Task { }` (fire-and-forget, like calling an async function without awaiting it in JS).

## 3. `CMTime`: exact media time

Apple's media APIs use `CMTime`, a **fraction** (`value / timescale`), e.g. `44100 / 44100` = 1 second.
Fractions don't drift the way floating-point seconds do over a long track. JS has no such type, so we convert:

```swift
range.start.seconds        // CMTime → Double
beats.map(\.seconds)       // every beat → seconds
```

`\.seconds` is a **key path**: a reference to a property. `beats.map(\.seconds)` is the same as `beats.map { $0.seconds }`.
Similar to `beats.map(b => b.seconds)`, but checked by the compiler.

## 4. Passing an initializer as a function

```swift
rhythm = result.rhythm.map(RhythmRecord.init)
sections = s.sections.map(TimeRangeRecord.init)
```

`RhythmRecord.init` *is* a function `(RhythmResult) -> RhythmRecord`, so you can hand it to `map` directly.
In JS: `items.map(x => new Thing(x))`, except here you don't need the arrow.

`result.rhythm` is optional, so `.map` here is **Optional's** map: it runs only if there's a value (Dojo World 2).

## 5. Dictionaries and sets

Finding the main key (the one that covers the most time):

```swift
let totals = Dictionary(ranges.map { ($0.name, $0.end - $0.start) }, uniquingKeysWith: +)
let best = totals.max(by: { $0.value < $1.value })?.key
```

- `Dictionary(pairs, uniquingKeysWith: +)` builds a dictionary from `(key, value)` pairs and **adds** values when a key repeats.
  JS: `pairs.reduce((acc, [k, v]) => ({ ...acc, [k]: (acc[k] ?? 0) + v }), {})`.
- `+` passed as a function: operators are functions too.
- `max(by:)` takes a "less than" closure and returns the biggest element (or `nil` if empty, hence `?.key`).

Merging instruments from two dictionaries:

```swift
let instruments = Set(a.ranges.keys).union(a.activity.keys)
```

A `Set` has no duplicates and no order, like JS `new Set()`. `.union` combines two sets. We sort afterwards so the output is stable.

## 6. Turning Apple's errors into codes

```swift
} catch let error as MusicUnderstandingError {
  switch error {
  case .invalidAsset, .emptyAnalysisSet: throw InvalidAssetException()
  case .hasProtectedContent: throw ProtectedContentException()
  default: throw AnalysisFailedException(String(describing: error))
  }
} catch is CancellationError {
  throw AnalysisCancelledException()
}
```

- One `case` can match several values: `case .invalidAsset, .emptyAnalysisSet:`.
- `catch is CancellationError` matches the *type* without binding it (we don't need the value).
- `hasProtectedContent`: songs downloaded from Apple Music are DRM-protected, so apps can analyse your own files and recordings, not the user's Apple Music library.

## 7. A string-keyed "enum" that can grow

Apple declares instruments as a struct with a `rawValue` and static constants (`.vocal`, `.drum`, …), not a Swift `enum`.
That lets Apple add instruments later without breaking your code. We send `rawValue` to JS, and the TS type is
`'vocal' | 'drum' | 'bass' | 'other' | (string & {})`: autocomplete for the known names, but any string is still allowed.

## Everyday commands

```bash
cd ~/Desktop/workspace/swiftio/expo-music-understanding && nvm use
npm run prepare                          # build TS
cd example && npx expo run:ios           # after Swift changes (needs the iOS 27 Simulator)
maestro test .maestro/music.yaml         # end-to-end test (Metro must be running)
python3 scripts/make_song.py             # regenerate the synthetic test song
```

You can't try MusicUnderstanding in a quick `swift` script on this Mac: the framework needs **macOS 27**, and the Mac runs 26.
The iOS 27 Simulator is the test bench.
