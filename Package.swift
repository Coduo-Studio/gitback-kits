// swift-tools-version: 6.0
import PackageDescription

let package = Package(
  name: "GitbackKits",
  platforms: [.iOS(.v17), .macOS(.v14)],
  products: [.library(name: "GitbackKitCore", targets: ["GitbackKitCore"])],
  targets: [
    .target(name: "GitbackKitCore", path: "apps/example-swift/Kit/Core"),
    .testTarget(name: "GitbackKitCoreTests", dependencies: ["GitbackKitCore"], path: "apps/example-swift/CoreTests"),
  ]
)
