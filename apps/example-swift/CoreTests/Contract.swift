import Foundation

enum Contract {
  private static let repo = URL(filePath: #filePath)
    .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()

  static func text(_ path: String) throws -> String {
    try String(contentsOf: repo.appending(path: path), encoding: .utf8)
  }

  static func schema(_ name: String) throws -> [String: Any] {
    let spec = try JSONSerialization.jsonObject(with: Data(text("packages/core/spec/openapi.json").utf8))
    let components = (spec as? [String: Any])?["components"] as? [String: Any]
    let schemas = components?["schemas"] as? [String: Any]
    let shared = (schemas?["__shared"] as? [String: Any])?["$defs"] as? [String: Any]
    guard let schema = (schemas?[name] ?? shared?[name]) as? [String: Any] else { throw Missing(name: name) }
    return schema
  }

  static func property(_ name: String, of schemaName: String) throws -> [String: Any] {
    let properties = try schema(schemaName)["properties"] as? [String: Any]
    guard let property = properties?[name] as? [String: Any] else { throw Missing(name: "\(schemaName).\(name)") }
    return property
  }

  static func problems(in body: [String: Any], as schemaName: String) throws -> [String] {
    let schema = try schema(schemaName)
    let properties = schema["properties"] as? [String: Any] ?? [:]
    let required = schema["required"] as? [String] ?? []
    let missing = required.filter { body[$0] == nil }.map { "\(schemaName).\($0) is missing" }
    let wrong = try body.flatMap { name, value -> [String] in
      guard let property = properties[name] as? [String: Any] else { return ["\(schemaName).\(name) is not in the contract"] }
      return try problems(in: value, property: property).map { "\(schemaName).\(name) \($0)" }
    }
    return missing + wrong
  }

  private static func problems(in value: Any, property: [String: Any]) throws -> [String] {
    if let reference = property["$ref"] as? String, let name = reference.split(separator: "/").last {
      return try problems(in: value as? [String: Any] ?? [:], as: String(name))
    }
    if let items = property["items"] as? [String: Any] {
      return try (value as? [Any] ?? []).flatMap { try problems(in: $0, property: items) }
    }
    guard let text = value as? String else { return property["type"] as? String == "string" ? ["is not text"] : [] }
    var found: [String] = []
    if let least = property["minLength"] as? Int, text.utf16.count < least { found.append("is too short") }
    if let most = property["maxLength"] as? Int, text.utf16.count > most { found.append("is too long") }
    if let allowed = property["enum"] as? [String], !allowed.contains(text) { found.append("is not one of \(allowed)") }
    if let pattern = property["pattern"] as? String, try Regex(pattern).firstMatch(in: text) == nil {
      found.append("does not match \(pattern)")
    }
    return found
  }

  struct Missing: Error {
    let name: String
  }
}
