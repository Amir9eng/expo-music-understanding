import ExpoModulesCore

// JS `error.code` comes from the class name: UnsupportedOSException → "ERR_UNSUPPORTED_OS".
// Write "Uri", not "URI": Expo would turn "URI" into "UR_I".

final class UnsupportedOSException: Exception, @unchecked Sendable {
  override var reason: String { "Music analysis needs iOS 27 or newer. Check isAvailable() before calling." }
}

final class InvalidAudioUriException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "Not a local audio file: '\(param)'. Pass a file:// URI or an absolute path (for example from expo-document-picker or expo-asset)."
  }
}

final class AudioNotFoundException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "No file at '\(param)'." }
}

final class InvalidAnalysisTypeException: GenericException<String>, @unchecked Sendable {
  override var reason: String {
    "Unknown analysis type '\(param)'. Use: rhythm, key, structure, pace, loudness, instrumentActivity."
  }
}

final class InvalidAssetException: Exception, @unchecked Sendable {
  override var reason: String { "The file isn't audio Apple can analyse, or it has no audio track." }
}

final class ProtectedContentException: Exception, @unchecked Sendable {
  override var reason: String { "The file is DRM-protected (for example an Apple Music download) and can't be analysed." }
}

final class AnalysisCancelledException: Exception, @unchecked Sendable {
  override var reason: String { "The analysis was cancelled." }
}

final class AnalysisFailedException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "Music analysis failed: \(param)" }
}
