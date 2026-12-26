// swift-tools-version: 5.9
import PackageDescription
let package = Package(
    name: "GoogleAccountManager",
    platforms: [.macOS(.v14)],
    products: [.executable(name: "GoogleAccountManager", targets: ["GoogleAccountManager"])],
    targets: [
        .systemLibrary(name: "CSQLite", pkgConfig: "sqlite3"),
        .executableTarget(name: "GoogleAccountManager", dependencies: ["CSQLite"],
            linkerSettings: [.linkedFramework("SwiftUI"), .linkedFramework("Security")])
    ]
)
