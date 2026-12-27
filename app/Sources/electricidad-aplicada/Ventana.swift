#if os(macOS)
import AppKit
import WebKit

/// Entrega los archivos del binario a la ventana, sin abrir ningún puerto.
final class Esquema: NSObject, WKURLSchemeHandler {
    static let nombre = "electricidad"

    static func url(_ pagina: String) -> URL { URL(string: "\(nombre)://app/\(pagina)")! }

    func webView(_ web: WKWebView, start tarea: WKURLSchemeTask) {
        let url = tarea.request.url!
        let a = Sitio.comun.buscar(URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedPath ?? "")
        let datos = a.map(Sitio.comun.datos) ?? Data("No existe \(url.path)".utf8)
        tarea.didReceive(HTTPURLResponse(url: url, statusCode: a == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": a?.t ?? "text/plain; charset=utf-8", "Content-Length": String(datos.count),
        ])!)
        tarea.didReceive(datos)
        tarea.didFinish()
    }

    func webView(_ web: WKWebView, stop tarea: WKURLSchemeTask) {} // start ya entregó todo
}

/// WKWebView no trae window.print(): la página avisa y la ventana imprime.
final class Mensajero: NSObject, WKScriptMessageHandler {
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        Ventana.abiertas.first { $0.web === m.webView }?.imprimir(nil)
    }
}

@MainActor
final class Ventana: NSObject, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    static var abiertas: [Ventana] = []
    /// Durante --probar nadie responde diálogos: lo descargado y lo impreso va a esta carpeta.
    static var carpetaPrueba: URL?
    static var bajados: [URL] = []

    let web: WKWebView
    private let ventana: NSWindow
    private var titulo: NSKeyValueObservation?
    private var imprimiendo = false, cerrarAlTerminar = false

    static func configuracion() -> WKWebViewConfiguration {
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Esquema(), forURLScheme: Esquema.nombre)
        // Con el nombre de Safari, las páginas descargan sus archivos como en el navegador
        c.applicationNameForUserAgent = "Version/17.0 Safari/605.1.15 ElectricidadAplicada/\(Sitio.comun.version)"
        c.preferences.javaScriptCanOpenWindowsAutomatically = true
        c.userContentController.add(Mensajero(), name: "imprimir")
        c.userContentController.addUserScript(WKUserScript(
            source: "window.print = () => window.webkit.messageHandlers.imprimir.postMessage(null);",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        if carpetaPrueba != nil {
            c.userContentController.addUserScript(WKUserScript(source: Prueba.vigia, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        return c
    }

    init(_ configuracion: WKWebViewConfiguration) {
        let marco = NSRect(x: 0, y: 0, width: 1280, height: 860)
        web = WKWebView(frame: marco, configuration: configuracion)
        ventana = NSWindow(contentRect: marco, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init()
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        ventana.title = "Electricidad Aplicada"
        ventana.contentView = web
        ventana.contentMinSize = NSSize(width: 380, height: 480)
        ventana.isReleasedWhenClosed = false
        ventana.delegate = self
        if let otra = Self.abiertas.last?.ventana {
            ventana.setFrameTopLeftPoint(NSPoint(x: otra.frame.minX + 28, y: otra.frame.maxY - 28))
        } else {
            ventana.center()
            ventana.setFrameAutosaveName("principal")
        }
        titulo = web.observe(\.title) { [weak self] w, _ in
            MainActor.assumeIsolated { if let t = w.title, !t.isEmpty { self?.ventana.title = t } }
        }
        Self.abiertas.append(self)
        ventana.makeKeyAndOrderFront(nil)
    }

    func abrir(_ pagina: String) { web.load(URLRequest(url: Esquema.url(pagina))) }

    func windowWillClose(_ n: Notification) {
        titulo = nil
        // Quien cierra puede ser WebKit o la impresión, y todavía usan la ventana: se suelta en la vuelta siguiente
        DispatchQueue.main.async { Self.abiertas.removeAll { $0 === self } }
    }

    // MARK: Menú

    @objc func imprimir(_ s: Any?) {
        guard !imprimiendo else { return }
        imprimiendo = true
        let info = NSPrintInfo.shared.copy() as! NSPrintInfo
        info.horizontalPagination = .fit
        info.isHorizontallyCentered = true
        if let c = Self.carpetaPrueba {
            info.jobDisposition = .save
            info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = c.appendingPathComponent("impreso.pdf")
        }
        let op = web.printOperation(with: info)
        op.view?.frame = web.bounds // sin un marco, WebKit imprime hojas en blanco
        op.showsPrintPanel = Self.carpetaPrueba == nil
        op.showsProgressPanel = Self.carpetaPrueba == nil
        op.runModal(for: ventana, delegate: self, didRun: #selector(impreso(_:bien:contexto:)), contextInfo: nil)
    }

    @objc private func impreso(_ op: NSPrintOperation, bien: Bool, contexto: UnsafeMutableRawPointer?) {
        imprimiendo = false
        if cerrarAlTerminar { DispatchQueue.main.async { self.ventana.close() } }
    }

    @objc func recargar(_ s: Any?) { web.reload() }
    @objc func atras(_ s: Any?) { web.goBack() }
    @objc func adelante(_ s: Any?) { web.goForward() }
    @objc func inicio(_ s: Any?) { abrir("index.html") }
    @objc func acercar(_ s: Any?) { web.pageZoom = min(3, web.pageZoom * 1.1) }
    @objc func alejar(_ s: Any?) { web.pageZoom = max(0.5, web.pageZoom / 1.1) }
    @objc func tamanoReal(_ s: Any?) { web.pageZoom = 1 }

    // MARK: Navegación

    /// Los enlaces a internet se abren en el navegador, no dentro de la app.
    private func deAfuera(_ url: URL?) -> Bool {
        guard let u = url, ["http", "https", "mailto", "tel"].contains(u.scheme?.lowercased() ?? "") else { return false }
        guard Self.carpetaPrueba == nil else { return true }
        // El botón de la portada: aquí la app se actualiza sola, sin pasar por el navegador
        if u.host == "electricidadaplicada.app", u.path == "/actualizar" { Actualizador.preguntar() } else { NSWorkspace.shared.open(u) }
        return true
    }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        if a.shouldPerformDownload { return .download }
        return deAfuera(a.request.url) ? .cancel : .allow
    }

    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        r.canShowMIMEType ? .allow : .download
    }

    func webView(_ w: WKWebView, navigationAction a: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse r: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        deAfuera(a.request.url) ? nil : Ventana(c).web
    }

    func webViewDidClose(_ w: WKWebView) {
        // El diagrama industrial se cierra solo apenas pide imprimir: se espera a que termine
        if imprimiendo { cerrarAlTerminar = true } else { ventana.close() }
    }

    // MARK: Descargas

    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename nombre: String) async -> URL? {
        if let c = Self.carpetaPrueba {
            let u = c.appendingPathComponent(nombre)
            Self.bajados.append(u)
            return u
        }
        let panel = NSSavePanel()
        panel.nameFieldStringValue = nombre
        guard await panel.beginSheetModal(for: ventana) == .OK, let u = panel.url else { return nil }
        try? FileManager.default.removeItem(at: u) // el panel ya preguntó si se reemplaza
        return u
    }

    func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) {
        if (e as NSError).code != NSURLErrorCancelled { aviso("No se pudo guardar el archivo", e.localizedDescription) }
    }

    // MARK: Diálogos de la página

    private func dialogo(_ texto: String, _ detalle: String, cancelar: Bool, campo: NSTextField? = nil) async -> Bool {
        if Self.carpetaPrueba != nil { return true }
        let a = NSAlert()
        a.messageText = texto
        a.informativeText = detalle
        a.accessoryView = campo
        a.addButton(withTitle: "Aceptar")
        if cancelar { a.addButton(withTitle: "Cancelar") }
        return await a.beginSheetModal(for: ventana) == .alertFirstButtonReturn
    }

    private func aviso(_ texto: String, _ detalle: String) {
        Task { _ = await dialogo(texto, detalle, cancelar: false) }
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async {
        _ = await dialogo("Electricidad Aplicada", m, cancelar: false)
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async -> Bool {
        await dialogo("Electricidad Aplicada", m, cancelar: true)
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt m: String, defaultText: String?, initiatedByFrame f: WKFrameInfo) async -> String? {
        let campo = NSTextField(frame: NSRect(x: 0, y: 0, width: 260, height: 24))
        campo.stringValue = defaultText ?? ""
        return await dialogo("Electricidad Aplicada", m, cancelar: true, campo: campo) ? campo.stringValue : nil
    }

    func webView(_ w: WKWebView, runOpenPanelWith p: WKOpenPanelParameters, initiatedByFrame f: WKFrameInfo) async -> [URL]? {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = p.allowsMultipleSelection
        panel.canChooseDirectories = p.allowsDirectories
        return await panel.beginSheetModal(for: ventana) == .OK ? panel.urls : nil
    }
}

@MainActor
final class Aplicacion: NSObject, NSApplicationDelegate {
    private static var yo: Aplicacion! // NSApplication no retiene a su delegado
    private let pagina: String, probar: Bool

    private init(_ pagina: String, _ probar: Bool) {
        self.pagina = pagina
        self.probar = probar
    }

    static func partir(_ pagina: String, probar: Bool) {
        yo = Aplicacion(pagina, probar)
        let app = NSApplication.shared
        app.setActivationPolicy(.regular) // el binario suelto no es una .app: sin esto no tendría menú ni Dock
        app.delegate = yo
        app.mainMenu = yo.menu()
        app.run()
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        if Bundle.main.bundleURL.pathExtension != "app", let a = Sitio.comun.buscar("icono.png") {
            NSApp.applicationIconImage = NSImage(data: Sitio.comun.datos(a)) // la .app ya trae el suyo
        }
        if probar { Task { await Prueba().correr() }; return }
        Ventana(Ventana.configuracion()).abrir(pagina)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { !probar }

    @objc private func nueva(_ s: Any?) { Ventana(Ventana.configuracion()).abrir("index.html") }
    @objc private func actualizar(_ s: Any?) { Actualizador.preguntar() }

    private func menu() -> NSMenu {
        typealias Fila = (String, Selector, String)
        let barra = NSMenu()
        func agregar(_ titulo: String, _ filas: [Fila?]) {
            let m = NSMenu(title: titulo), i = NSMenuItem()
            for f in filas {
                guard let (nombre, accion, tecla) = f else { m.addItem(.separator()); continue }
                m.addItem(withTitle: nombre, action: accion, keyEquivalent: tecla)
            }
            i.submenu = m
            barra.addItem(i)
        }
        agregar("Electricidad Aplicada", [
            ("Acerca de Electricidad Aplicada", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""),
            ("Buscar actualizaciones…", #selector(actualizar(_:)), ""), nil,
            ("Ocultar Electricidad Aplicada", #selector(NSApplication.hide(_:)), "h"), nil,
            ("Salir de Electricidad Aplicada", #selector(NSApplication.terminate(_:)), "q"),
        ])
        agregar("Archivo", [
            ("Nueva ventana", #selector(nueva(_:)), "n"), ("Cerrar", #selector(NSWindow.performClose(_:)), "w"), nil,
            ("Imprimir…", #selector(Ventana.imprimir(_:)), "p"),
        ])
        agregar("Edición", [
            ("Deshacer", Selector(("undo:")), "z"), ("Rehacer", Selector(("redo:")), "Z"), nil,
            ("Cortar", #selector(NSText.cut(_:)), "x"), ("Copiar", #selector(NSText.copy(_:)), "c"),
            ("Pegar", #selector(NSText.paste(_:)), "v"), ("Seleccionar todo", #selector(NSText.selectAll(_:)), "a"),
        ])
        agregar("Ver", [
            ("Inicio", #selector(Ventana.inicio(_:)), "H"), ("Atrás", #selector(Ventana.atras(_:)), "["),
            ("Adelante", #selector(Ventana.adelante(_:)), "]"), ("Recargar", #selector(Ventana.recargar(_:)), "r"), nil,
            ("Acercar", #selector(Ventana.acercar(_:)), "+"), ("Alejar", #selector(Ventana.alejar(_:)), "-"),
            ("Tamaño real", #selector(Ventana.tamanoReal(_:)), "0"),
        ])
        return barra
    }
}
#endif
