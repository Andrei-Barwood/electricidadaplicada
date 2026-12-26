import Foundation
#if canImport(Darwin)
import Darwin
private let FLUJO = SOCK_STREAM
#else
import Glibc
private let FLUJO = Int32(SOCK_STREAM.rawValue)
#endif

/// Servidor HTTP mínimo: solo lectura, solo desde este computador.
final class Servidor {
    enum Falla: Error { case ocupado, sistema(String) }

    private let escucha: Int32
    let puerto: UInt16

    init(puerto pedido: UInt16) throws {
        signal(SIGPIPE, SIG_IGN) // si el navegador corta a mitad de camino, write avisa y no se cae el programa
        let s = socket(AF_INET, FLUJO, 0)
        guard s >= 0 else { throw Falla.sistema(String(cString: strerror(errno))) }
        var si: Int32 = 1
        setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &si, socklen_t(MemoryLayout<Int32>.size))
        var d = sockaddr_in()
        d.sin_family = sa_family_t(AF_INET)
        d.sin_port = pedido.bigEndian
        d.sin_addr.s_addr = UInt32(0x7f00_0001).bigEndian // 127.0.0.1
        var largo = socklen_t(MemoryLayout<sockaddr_in>.size)
        let atado = withUnsafePointer(to: &d) { p in
            p.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(s, $0, largo) }
        }
        guard atado == 0, listen(s, 64) == 0 else {
            let n = errno
            close(s)
            throw n == EADDRINUSE ? Falla.ocupado : Falla.sistema(String(cString: strerror(n)))
        }
        _ = withUnsafeMutablePointer(to: &d) { p in
            p.withMemoryRebound(to: sockaddr.self, capacity: 1) { getsockname(s, $0, &largo) }
        }
        escucha = s
        puerto = UInt16(bigEndian: d.sin_port)
    }

    func atender() -> Never {
        while true {
            let c = accept(escucha, nil, nil)
            if c < 0 {
                if errno != EINTR { usleep(50_000) } // por ejemplo, sin descriptores libres: se espera y se sigue
                continue
            }
            // Un hilo por conexión: los navegadores abren algunas de reserva que se quedan calladas
            Thread.detachNewThread { Self.responder(c) }
        }
    }

    private static func responder(_ c: Int32) {
        defer { close(c) }
        var espera = timeval(tv_sec: 10, tv_usec: 0)
        setsockopt(c, SOL_SOCKET, SO_RCVTIMEO, &espera, socklen_t(MemoryLayout<timeval>.size))
        setsockopt(c, SOL_SOCKET, SO_SNDTIMEO, &espera, socklen_t(MemoryLayout<timeval>.size))

        var pedido = [UInt8](), trozo = [UInt8](repeating: 0, count: 4096)
        let fin: [UInt8] = [13, 10, 13, 10]
        while pedido.count < 32_768 {
            let n = recv(c, &trozo, trozo.count, 0)
            if n <= 0 { return }
            let desde = max(0, pedido.count - 3)
            pedido += trozo[0..<n]
            if pedido.count >= 4, (desde...(pedido.count - 4)).contains(where: { Array(pedido[$0..<$0 + 4]) == fin }) { break }
        }
        let linea = String(decoding: pedido.prefix { $0 != 13 }, as: UTF8.self).split(separator: " ")
        guard linea.count == 3, linea[2].hasPrefix("HTTP/1.") else { return enviar(c, "400 Bad Request", "Pedido no válido", true) }
        let conCuerpo = linea[0] == "GET"
        guard conCuerpo || linea[0] == "HEAD" else { return enviar(c, "405 Method Not Allowed", "Solo GET y HEAD", true) }
        let ruta = String(linea[1].prefix { $0 != "?" && $0 != "#" })
        guard let a = Sitio.comun.buscar(ruta) else { return enviar(c, "404 Not Found", "No existe \(ruta)", conCuerpo) }
        enviar(c, "200 OK", a.t, Sitio.comun.datos(a), conCuerpo)
    }

    private static func enviar(_ c: Int32, _ estado: String, _ texto: String, _ conCuerpo: Bool) {
        enviar(c, estado, "text/plain; charset=utf-8", Data(texto.utf8), conCuerpo)
    }

    private static func enviar(_ c: Int32, _ estado: String, _ tipo: String, _ cuerpo: Data, _ conCuerpo: Bool) {
        let cabeza = "HTTP/1.1 \(estado)\r\nContent-Type: \(tipo)\r\nContent-Length: \(cuerpo.count)\r\n" +
            "Cache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nServer: electricidad-aplicada\r\nConnection: close\r\n\r\n"
        guard escribir(c, Data(cabeza.utf8)) else { return }
        if conCuerpo { _ = escribir(c, cuerpo) }
        shutdown(c, Int32(SHUT_WR))
    }

    private static func escribir(_ c: Int32, _ datos: Data) -> Bool {
        datos.withUnsafeBytes { (b: UnsafeRawBufferPointer) in
            var hecho = 0
            while hecho < b.count {
                let n = send(c, b.baseAddress! + hecho, b.count - hecho, 0)
                if n < 0 && errno == EINTR { continue }
                if n <= 0 { return false }
                hecho += n
            }
            return true
        }
    }
}
