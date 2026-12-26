import CSitio
import Foundation

/// El sitio incrustado en el binario. El formato está descrito en app/empaquetar.rb.
final class Sitio {
    struct Archivo: Decodable {
        let r: String // ruta
        let t: String // tipo MIME
        let i: Int // inicio, contado desde el fin del índice
        let n: Int // largo
    }

    private struct Indice: Decodable {
        let version: String
        let commit: String
        let archivos: [Archivo]
    }

    static let comun = Sitio()

    let version: String
    let commit: String
    let archivos: [Archivo]
    private let porRuta: [String: Archivo]
    private let base: UnsafePointer<UInt8>

    private init() {
        let p = ea_sitio()!
        let total = Int(ea_sitio_largo())
        let largo = (0..<8).reduce(0) { $0 | Int(p[8 + $1]) << (8 * $1) }
        guard total > 16, String(decoding: UnsafeBufferPointer(start: p, count: 8), as: UTF8.self) == "EASITIO1", 16 + largo <= total,
              let x = try? JSONDecoder().decode(Indice.self, from: Data(bytes: p + 16, count: largo)),
              x.archivos.allSatisfy({ $0.i >= 0 && $0.n >= 0 && 16 + largo + $0.i + $0.n <= total })
        else { fatalError("El sitio incrustado está dañado") }
        version = x.version
        commit = x.commit
        archivos = x.archivos
        porRuta = Dictionary(uniqueKeysWithValues: x.archivos.map { ($0.r, $0) })
        base = p + 16 + largo
    }

    /// Busca por la ruta de una dirección, con sus %XX. Solo existe lo que está en el índice.
    func buscar(_ ruta: String) -> Archivo? {
        guard var r = ruta.removingPercentEncoding else { return nil }
        if r.hasPrefix("/") { r.removeFirst() }
        if r.isEmpty || r.hasSuffix("/") { r += "index.html" }
        return porRuta[r]
    }

    /// Los bytes viven en el binario: no se copian.
    func datos(_ a: Archivo) -> Data {
        guard a.n > 0 else { return Data() }
        return Data(bytesNoCopy: UnsafeMutableRawPointer(mutating: base + a.i), count: a.n, deallocator: .none)
    }

    /// "simulador" o "simulador.html" → "simulador.html"; "subestaciones" → su carpeta.
    func pagina(_ nombre: String) -> String? {
        if nombre.isEmpty || nombre == "inicio" { return "index.html" }
        if nombre == "subestaciones" { return "SubstationTopologySim/index.html" }
        return [nombre, nombre + ".html"].first { $0.hasSuffix(".html") && porRuta[$0] != nil }
    }

    /// electricidad-aplicada.html es copia de la portada, así que no se lista.
    var paginas: [String] {
        archivos.map(\.r).filter { $0.hasSuffix(".html") && $0 != "electricidad-aplicada.html" }
    }
}
