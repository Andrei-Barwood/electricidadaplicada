// swift-tools-version:5.9
import PackageDescription

// El Info.plist va dentro del binario: así el ejecutable suelto y la .app comparten identidad, y con ella los datos guardados.
let info = Context.packageDirectory + "/Info.plist"

let package = Package(
    name: "electricidad-aplicada",
    platforms: [.macOS(.v12)],
    targets: [
        .target(name: "CSitio", exclude: ["sitio.bin"], cSettings: [.headerSearchPath(".")]),
        .executableTarget(
            name: "electricidad-aplicada",
            dependencies: ["CSitio"],
            linkerSettings: [
                .unsafeFlags(["-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist", "-Xlinker", info],
                             .when(platforms: [.macOS]))
            ]
        ),
    ]
)
