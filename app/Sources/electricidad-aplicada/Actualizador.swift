#if os(macOS)
import AppKit
import CryptoKit

/// «Buscar actualizaciones»: baja la versión publicada más nueva, la comprueba, reemplaza la app y la vuelve a abrir.
/// Solo se conecta cuando la persona lo pide. Los datos no se tocan: macOS los guarda fuera de la app.
@MainActor
enum Actualizador {
    struct Falla: LocalizedError {
        let errorDescription: String?
        init(_ texto: String) { errorDescription = texto }
    }

    struct Nueva {
        let version: String
        let zip: URL
        let sumas: URL
    }

    private struct Publicada: Decodable {
        struct Archivo: Decodable {
            let name: String
            let browser_download_url: URL
        }
        let tag_name: String
        let draft: Bool
        let prerelease: Bool
        let assets: [Archivo]
    }

    nonisolated static let lista = URL(string: "https://api.github.com/repos/Andrei-Barwood/electricidadaplicada/releases?per_page=30")!
    private static let nombre = "Electricidad Aplicada.app"
    private static var ocupado = false

    static var tengo: String { version(Bundle.main) ?? Sitio.comun.version }
    private static func version(_ b: Bundle) -> String? { b.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String }
    private static func esMasNueva(_ a: String, que b: String) -> Bool { a.compare(b, options: .numeric) == .orderedDescending }

    private static func bajar(_ u: URL) async throws -> Data {
        let (datos, r) = try await URLSession.shared.data(for: URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 60))
        if let h = r as? HTTPURLResponse, h.statusCode != 200 { throw Falla("GitHub respondió con el código \(h.statusCode). Prueba de nuevo en un rato.") }
        return datos
    }

    /// Corre una orden fuera del hilo de la ventana. Falla si la orden falla.
    private static func correr(_ programa: String, _ args: String..., si falla: String) async throws {
        let bien = await Task.detached {
            let p = Process()
            p.executableURL = URL(fileURLWithPath: programa)
            p.arguments = args
            p.standardOutput = FileHandle.nullDevice
            p.standardError = FileHandle.nullDevice
            do { try p.run() } catch { return false }
            p.waitUntilExit()
            return p.terminationStatus == 0
        }.value
        if !bien { throw Falla(falla) }
    }

    /// La publicada más nueva que ya trae sus archivos, si es más nueva que esta.
    static func buscar(en lista: URL = lista) async throws -> Nueva? {
        let nuevas = try JSONDecoder().decode([Publicada].self, from: await bajar(lista)).compactMap { p -> Nueva? in
            guard !p.draft, !p.prerelease, p.tag_name.hasPrefix("app-v"),
                  let zip = p.assets.first(where: { $0.name == "Electricidad-Aplicada-macos.zip" }),
                  let sumas = p.assets.first(where: { $0.name == "SHA256SUMS.txt" }) else { return nil }
            return Nueva(version: String(p.tag_name.dropFirst(5)), zip: zip.browser_download_url, sumas: sumas.browser_download_url)
        }
        guard let n = nuevas.max(by: { esMasNueva($1.version, que: $0.version) }), esMasNueva(n.version, que: tengo) else { return nil }
        return n
    }

    static func instalar(_ n: Nueva, en app: URL) async throws {
        guard !app.path.contains("/AppTranslocation/") else {
            throw Falla("macOS la está mostrando desde una copia temporal. Arrastra la app a la carpeta Aplicaciones, ábrela desde ahí y vuelve a intentarlo.")
        }
        let zip = try await bajar(n.zip), sumas = String(decoding: try await bajar(n.sumas), as: UTF8.self)
        let suma = SHA256.hash(data: zip).map { String(format: "%02x", $0) }.joined()
        guard sumas.split(separator: "\n").contains(where: { $0.hasPrefix(suma) && $0.hasSuffix(n.zip.lastPathComponent) }) else {
            throw Falla("Lo que bajó no es igual a lo publicado. No cambié nada.")
        }
        // Todo se prepara al lado, en el mismo disco. La app se cambia de una vez, y solo si la nueva sirve
        let fm = FileManager.default, mesa = try fm.url(for: .itemReplacementDirectory, in: .userDomainMask, appropriateFor: app, create: true)
        defer { try? fm.removeItem(at: mesa) }
        let archivo = mesa.appendingPathComponent("nueva.zip"), nueva = mesa.appendingPathComponent(nombre)
        try zip.write(to: archivo)
        try await correr("/usr/bin/ditto", "-x", "-k", archivo.path, mesa.path, si: "No se pudo abrir lo que bajó. No cambié nada.")
        try await correr("/usr/bin/codesign", "--verify", "--strict", nueva.path, si: "La versión nueva llegó dañada. No cambié nada.")
        guard let b = Bundle(url: nueva), b.bundleIdentifier == Bundle.main.bundleIdentifier, version(b) == n.version, let binario = b.executablePath else {
            throw Falla("Lo que bajó no es la \(n.version) de esta app. No cambié nada.")
        }
        try await correr(binario, "--version", si: "La versión nueva no parte en esta Mac. No cambié nada.")
        do { _ = try fm.replaceItemAt(app, withItemAt: nueva, options: .usingNewMetadataOnly) } catch {
            throw Falla("macOS no dejó reemplazar la app: \(error.localizedDescription)")
        }
    }

    /// Espera a que esta copia termine y abre la nueva.
    private static func reabrir(_ app: URL) {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/sh")
        p.arguments = ["-c", "while kill -0 \"$1\" 2>/dev/null; do sleep 0.2; done; open \"$2\"", "sh", String(ProcessInfo.processInfo.processIdentifier), app.path]
        try? p.run()
        NSApp.terminate(nil)
    }

    // MARK: Con la persona

    private static func decir(_ titulo: String, _ texto: String, _ botones: String...) -> Bool {
        let a = NSAlert()
        a.messageText = titulo
        a.informativeText = texto
        botones.forEach { a.addButton(withTitle: $0) }
        return a.runModal() == .alertFirstButtonReturn
    }

    private static func abrirPagina() {
        NSWorkspace.shared.open(URL(string: "https://electricidadaplicada.app/actualizar?app=mac&v=\(tengo)")!)
    }

    private static func aviso(_ texto: String) -> NSWindow {
        let v = NSPanel(contentRect: NSRect(x: 0, y: 0, width: 340, height: 92), styleMask: [.titled], backing: .buffered, defer: false)
        let t = NSTextField(labelWithString: texto), b = NSProgressIndicator()
        b.style = .bar
        b.startAnimation(nil)
        let pila = NSStackView(views: [t, b])
        pila.orientation = .vertical
        pila.edgeInsets = NSEdgeInsets(top: 18, left: 20, bottom: 18, right: 20)
        v.title = "Electricidad Aplicada"
        v.contentView = pila
        v.isReleasedWhenClosed = false
        v.center()
        v.makeKeyAndOrderFront(nil)
        return v
    }

    static func preguntar() {
        guard !ocupado else { return }
        let app = Bundle.main.bundleURL
        guard app.pathExtension == "app" else { abrirPagina(); return } // el comando suelto se actualiza con update.py o desde la página
        ocupado = true
        Task {
            defer { ocupado = false }
            var espera: NSWindow?
            do {
                guard let n = try await buscar() else {
                    _ = decir("Tienes la última versión", "Es la \(tengo).", "Aceptar")
                    return
                }
                guard decir("Ya salió la \(n.version)", "Tienes la \(tengo). La app baja la nueva, se cierra y se vuelve a abrir. Tus datos no se tocan.", "Actualizar", "Ahora no") else { return }
                espera = aviso("Bajando la \(n.version)…")
                try await instalar(n, en: app)
                reabrir(app)
            } catch {
                espera?.close()
                if decir("No se pudo actualizar", "\(error.localizedDescription)\n\nTambién puedes bajarla desde el sitio.", "Abrir el sitio", "Cerrar") { abrirPagina() }
            }
        }
    }

    /// --probar-actualizar: lo mismo, con la lista que se le dé, sin preguntar ni volver a abrirse.
    static func probar(_ lista: URL) async -> Int32 {
        do {
            guard let n = try await buscar(en: lista) else { print("✓ Tienes la última versión, la \(tengo)"); return 0 }
            print("Ya salió la \(n.version). Tienes la \(tengo)")
            try await instalar(n, en: Bundle.main.bundleURL)
            print("✓ Actualizada a la \(n.version)")
            return 0
        } catch { print("✗ \(error.localizedDescription)"); return 1 }
    }
}
#endif
