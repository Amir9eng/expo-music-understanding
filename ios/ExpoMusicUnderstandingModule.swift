import AVFoundation
import ExpoModulesCore
import MusicUnderstanding

struct AnalyzeOptions: Record {
  @Field var types: [String]? = nil  // nil = everything
}

public class ExpoMusicUnderstandingModule: Module {
  // One store per module instance. An actor makes "the current session" safe to read and write from any thread.
  private let store = SessionStore()

  public func definition() -> ModuleDefinition {
    Name("ExpoMusicUnderstanding")

    Function("isAvailable") { () -> Bool in
      if #available(iOS 27.0, tvOS 27.0, *) { return true }
      return false
    }

    AsyncFunction("analyze") { (uri: String, options: AnalyzeOptions) async throws -> AnalysisRecord in
      guard #available(iOS 27.0, tvOS 27.0, *) else { throw UnsupportedOSException() }
      let url = try fileURL(from: uri)
      let types = try analysisTypes(from: options.types)
      return try await analyze(url: url, types: types, store: store)
    }

    AsyncFunction("cancelAnalysis") { () async in
      await store.cancel()
    }
  }
}

/// Holds the running session so `cancelAnalysis()` can reach it.
/// `actor` = a class whose state only one task can touch at a time (no data races). Calls from outside need `await`.
///
/// Cancelling can happen at any moment, even before the session exists (while the file is still being opened).
/// So we also remember *that* a cancel was asked for, and `analyze` checks it at each step.
actor SessionStore {
  private var session: AnyObject?  // AnyObject so this type also compiles where MusicUnderstanding doesn't exist
  private(set) var isCancelled = false  // `private(set)`: anyone can read it, only the actor can change it

  func begin() {
    isCancelled = false
    session = nil
  }

  /// Returns `false` if a cancel already came in, so the caller can stop instead of starting the analysis.
  func attach(_ session: AnyObject) -> Bool {
    if isCancelled { return false }
    self.session = session
    return true
  }

  func finish() { session = nil }

  func cancel() async {
    isCancelled = true
    if #available(iOS 27.0, tvOS 27.0, *), let session = session as? MusicUnderstandingSession {
      await session.cancel()
    }
    session = nil
  }
}

func fileURL(from uri: String) throws -> URL {
  let url: URL
  if uri.hasPrefix("/") {
    url = URL(fileURLWithPath: uri)
  } else if let parsed = URL(string: uri), parsed.isFileURL {
    url = parsed
  } else {
    throw InvalidAudioURIException(uri)
  }
  guard FileManager.default.fileExists(atPath: url.path) else { throw AudioNotFoundException(uri) }
  return url
}

@available(iOS 27.0, tvOS 27.0, *)
func analysisTypes(from names: [String]?) throws -> Set<AnalysisType>? {
  guard let names, !names.isEmpty else { return nil }
  return Set(try names.map { name -> AnalysisType in
    switch name {
    case "rhythm": return .rhythm
    case "key": return .key
    case "structure": return .structure
    case "pace": return .pace
    case "loudness": return .loudness
    case "instrumentActivity": return .instrumentActivity
    default: throw InvalidAnalysisTypeException(name)
    }
  })
}

@available(iOS 27.0, tvOS 27.0, *)
func analyze(url: URL, types: Set<AnalysisType>?, store: SessionStore) async throws -> AnalysisRecord {
  let asset = AVURLAsset(url: url)
  await store.begin()
  do {
    let duration = try await asset.load(.duration).seconds
    let session = try await MusicUnderstandingSession(asset: asset)
    guard await store.attach(session) else { throw CancellationError() }  // cancelled while opening the file
    // `defer` runs when this function exits, success or error: like `finally`.
    defer { Task { await store.finish() } }

    let result: MusicUnderstandingSession.SessionResult
    if let types {
      result = try await session.analyze(for: types)  // only what was asked for: faster
    } else {
      result = try await session.analyze()            // everything
    }
    // Apple's `session.cancel()` makes `analyze()` RETURN early (with partial results), not throw.
    // So we check our own flag, or the app would get partial results as if nothing happened.
    if await store.isCancelled { throw CancellationError() }  // cancelled while analysing
    return AnalysisRecord(result, duration: duration)
  } catch let error as MusicUnderstandingError {
    switch error {
    case .invalidAsset, .emptyAnalysisSet: throw InvalidAssetException()
    case .hasProtectedContent: throw ProtectedContentException()
    default: throw AnalysisFailedException(String(describing: error))
    }
  } catch is CancellationError {
    throw AnalysisCancelledException()
  } catch let error as Exception {
    throw error
  } catch {
    throw AnalysisFailedException(error.localizedDescription)
  }
}
