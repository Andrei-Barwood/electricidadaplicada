#if os(macOS)
import AppKit
import WebKit

/// --probar: abre todas las páginas en la ventana real y comprueba que carguen sin errores ni internet,
/// que guarden datos, descarguen e impriman. Termina con código 1 si algo falla.
@MainActor
final class Prueba {
    /// Va dentro de cada página: junta sus errores, también los de archivos que no cargan.
    static let vigia = """
    window.__fallas = [];
    addEventListener("error", (e) => __fallas.push(e.message || "no carga " + (e.target.src || e.target.href)), true);
    addEventListener("unhandledrejection", (e) => __fallas.push("promesa: " + e.reason));
    """

    private var fallas = 0
    private var v: Ventana!

    private func anotar(_ bien: Bool, _ que: String, _ detalle: String = "") {
        print("\(bien ? "✓" : "✗") \(que)\(detalle.isEmpty ? "" : ": \(detalle)")")
        if !bien { fallas += 1 }
    }

    private func esperar(_ segundos: Double, _ listo: () async -> Bool) async -> Bool {
        let tope = Date().addingTimeInterval(segundos)
        while Date() < tope {
            if await listo() { return true }
            try? await Task.sleep(nanoseconds: 50_000_000)
        }
        return false
    }

    private func js(_ codigo: String) async -> Any? {
        do { return try await v.web.callAsyncJavaScript(codigo, arguments: [:], in: nil, contentWorld: .page) } catch { return "ERROR \(error)" }
    }

    private func cargar(_ pagina: String) async -> Bool {
        let url = Esquema.url(pagina)
        v.abrir(pagina)
        return await esperar(30) {
            guard !v.web.isLoading, v.web.url?.path == url.path else { return false }
            return await js("return document.readyState") as? String == "complete"
        }
    }

    func correr() async {
        let carpeta = FileManager.default.temporaryDirectory.appendingPathComponent("electricidad-\(UUID().uuidString)")
        try! FileManager.default.createDirectory(at: carpeta, withIntermediateDirectories: true)
        Ventana.carpetaPrueba = carpeta
        anotar(Bundle.main.bundleIdentifier == "app.electricidadaplicada.escritorio", "Identidad", Bundle.main.bundleIdentifier ?? "ninguna")
        anotar(iconoPropio(), "Ícono")
        // Datos en memoria: la prueba no toca los proyectos guardados de quien la corre
        let conf = Ventana.configuracion()
        conf.websiteDataStore = .nonPersistent()
        v = Ventana(conf)

        for p in Sitio.comun.paginas {
            guard await cargar(p) else { anotar(false, p, "no terminó de cargar, quedó en \(v.web.url?.absoluteString ?? "nada")"); continue }
            try? await Task.sleep(nanoseconds: 400_000_000) // un respiro para los lienzos
            let r = await js("""
            const afuera = performance.getEntriesByType("resource").map((x) => x.name).filter((n) => /^https?:/.test(n));
            return [...__fallas, ...afuera.map((n) => "pide " + n), ...(document.body.innerText.trim() ? [] : ["página vacía"])].join(" | ");
            """) as? String
            anotar(r == "", p, r ?? "sin respuesta")
        }

        _ = await cargar("cargas.html")
        _ = await js("localStorage.setItem('ea-prueba', 'sí')")
        _ = await cargar("tierra.html")
        anotar(await js("return localStorage.getItem('ea-prueba')") as? String == "sí", "Los datos pasan de una página a otra")
        anotar(await js("return await Proyecto.fotos('readwrite', (s) => s.put({ id: 1 })) !== null") as? Bool == true, "Guarda fotos")
        anotar(await js("await document.fonts.load('600 16px \"IBM Plex Sans\"'); return document.fonts.check('600 16px \"IBM Plex Sans\"')") as? Bool == true, "Tipografías locales")
        anotar(await js("return confirm('¿Seguir?')") as? Bool == true, "Diálogos")

        _ = await js("new jspdf.jsPDF().text('Prueba', 20, 20).save('memoria.pdf')")
        let pdf = carpeta.appendingPathComponent("memoria.pdf")
        let bajo = await esperar(15) { esPDF(pdf) }
        anotar(bajo, "Descarga un PDF", bajo ? "" : "bajados: \(Ventana.bajados)")

        // El patio 3D de subestaciones. Sin WebGL tiene que quedar el plano 2D
        _ = await cargar("SubstationTopologySim/index.html#libre/SINGLE_BUS")
        let patio = await js("""
        const a = window.__substationApp, d = a?.patio?.activa && a.patio.datos();
        if (d) return d.equipos > 20 && d.equipos === a.networkModel.components.size && d.ramas === a.networkModel.connections.length ? 'patio' : JSON.stringify(d);
        const plano = document.querySelector('.canvas-viewport');
        return a?.sin3d && plano && getComputedStyle(plano).visibility === 'visible' ? 'queda el plano 2D, ' + a.sin3d : 'ni patio ni plano'
        """) as? String ?? "sin respuesta"
        anotar(patio == "patio" || patio.hasPrefix("queda el plano 2D"), "Abre el patio de subestaciones", patio == "patio" ? "" : patio)

        // Las láminas A1: Python escribe el DXF adentro de la página. Si no pudiera, bajaría solo el PDF
        for (pagina, boton, estado, nombre) in [
            ("simulador-solar.html", "#exporta button", "#exporta p", "solar-1-A1.zip"),
            ("SubstationTopologySim/index.html#libre/SINGLE_BUS", "#btn-export-dxf", "#export-estado", "subestacion-single-bus-A1.zip"), // carga todo desde otra carpeta
        ] {
            _ = await cargar(pagina)
            _ = await js("document.getElementById('btn-autocomplete')?.click(); document.querySelector('\(boton)').click()")
            let zip = carpeta.appendingPathComponent(nombre)
            let armo = await esperar(90) { ((try? Data(contentsOf: zip)) ?? Data()).suffix(22).starts(with: Data("PK".utf8)) }
            anotar(armo, "Exporta \(nombre)", armo ? "" : (await js("return [...__fallas, document.querySelector('\(estado)').textContent].join(' | ')") as? String ?? "") + " \(Ventana.bajados.map(\.lastPathComponent))")
        }

        // El diagrama industrial: ventana nueva, imprimir y cerrarse sola
        _ = await cargar("industrial.html")
        _ = await js("document.getElementById('btn-export-pdf').click()")
        let impreso = carpeta.appendingPathComponent("impreso.pdf")
        let imprimio = await esperar(30) { esPDF(impreso) }
        anotar(imprimio, "Imprime el diagrama industrial", imprimio ? "" : "\(Ventana.abiertas.count) ventanas")
        let cerro = await esperar(10) { Ventana.abiertas.count == 1 }
        anotar(cerro, "Cierra la ventana al terminar de imprimir")

        try? FileManager.default.removeItem(at: carpeta)
        print(fallas == 0 ? "Todo bien." : "\(fallas) fallas.")
        exit(fallas == 0 ? 0 : 1)
    }

    /// Mira el ícono que muestra el Dock: sobre el centro de la onda está el celeste del hexágono. El genérico es gris.
    private func iconoPropio() -> Bool {
        guard let icono = NSApp.applicationIconImage,
              let mapa = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 128, pixelsHigh: 128, bitsPerSample: 8, samplesPerPixel: 4,
                                          hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)
        else { return false }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: mapa)
        icono.draw(in: NSRect(x: 0, y: 0, width: 128, height: 128))
        NSGraphicsContext.restoreGraphicsState()
        guard let c = mapa.colorAt(x: 64, y: 56) else { return false } // y se cuenta desde arriba
        return c.blueComponent > 0.7 && c.redComponent < 0.55 && c.blueComponent - c.redComponent > 0.3
    }

    private func esPDF(_ u: URL) -> Bool {
        guard let d = try? Data(contentsOf: u) else { return false }
        return d.starts(with: Data("%PDF".utf8)) && d.suffix(32).range(of: Data("%%EOF".utf8)) != nil
    }
}
#endif
