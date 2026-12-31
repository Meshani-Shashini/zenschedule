// swift-tools-version: 5.9
import PackageDescription

// DO NOT MODIFY THIS FILE - managed by Capacitor CLI commands
let package = Package(
    name: "CapApp-SPM",
    platforms: [.iOS(.v16)],
    products: [
        .library(
            name: "CapApp-SPM",
            targets: ["CapApp-SPM"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../../node_modules/@capacitor/ios"),
        .package(name: "capacitor-secure-storage-plugin", path: "../../../node_modules/capacitor-secure-storage-plugin"),
        .package(name: "capacitor-community-generic-oauth2", path: "../../../node_modules/@capacitor-community/generic-oauth2"),
        .package(name: "capacitor-community-sqlite", path: "../../../node_modules/@capacitor-community/sqlite"),
        .package(name: "capacitor-local-notifications", path: "../../../node_modules/@capacitor/local-notifications")
    ],
    targets: [
        .target(
            name: "CapApp-SPM",
            dependencies: [
                .product(name: "Capacitor", package: "capacitor-ios"),
                .product(name: "CapacitorSecureStoragePlugin", package: "capacitor-secure-storage-plugin"),
                .product(name: "CapacitorCommunityGenericOauth2", package: "capacitor-community-generic-oauth2"),
                .product(name: "CapacitorCommunitySqlite", package: "capacitor-community-sqlite"),
                .product(name: "CapacitorLocalNotifications", package: "capacitor-local-notifications")
            ]
        )
    ]
)
