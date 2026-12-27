import Foundation

setvbuf(stdout, nil, _IOLBF, 0) // cada línea sale al tiro, también si se redirige a un archivo

let ayuda = """
Electricidad Aplicada \(Sitio.comun.version)

Uso: electricidad-aplicada [página] [opciones]

  (sin opciones)     abre la app en su ventana; en Linux, la sirve al navegador
  página             parte en esa página: simulador, ejecucion, cargas, subestaciones…
  --servidor         la sirve en este computador y abre el navegador. Se detiene con Ctrl-C
  --puerto N         puerto del servidor (8417). El navegador guarda los datos por puerto: usa siempre el mismo
  --sin-abrir        con --servidor, no abre el navegador
  --paginas          lista las páginas
  --probar           comprueba que la app funcione en este computador
  --version          versión y commit
  --ayuda            esta ayuda
"""

func salir(_ mensaje: String) -> Never {
    FileHandle.standardError.write(Data((mensaje + "\n").utf8))
    exit(1)
}

var pagina = "index.html", puerto: UInt16 = 8417, servidor = false, abrir = true, probar = false, lista: URL?
var args = Array(CommandLine.arguments.dropFirst())
while !args.isEmpty {
    let a = args.removeFirst()
    switch a {
    case "--ayuda", "--help", "-h": print(ayuda); exit(0)
    case "--version": print("electricidad-aplicada \(Sitio.comun.version) (\(Sitio.comun.commit))"); exit(0)
    case "--paginas": Sitio.comun.paginas.forEach { print($0) }; exit(0)
    case "--servidor": servidor = true
    case "--sin-abrir": abrir = false
    case "--probar": probar = true
    case "--probar-actualizar": // solo para las pruebas: con la dirección de una lista como la de GitHub
        guard let u = args.first.flatMap({ URL(string: $0) }) else { salir("--probar-actualizar necesita la dirección de la lista") }
        args.removeFirst()
        lista = u
    case "--puerto":
        guard let n = args.first.flatMap({ UInt16($0) }) else { salir("--puerto necesita un número de 0 a 65535") }
        args.removeFirst()
        puerto = n
        servidor = true
    case _ where a.hasPrefix("-psn"): break // lo agregan algunas versiones de macOS al abrir desde el Finder
    case _ where a.hasPrefix("-"): salir("No conozco la opción \(a). Prueba con --ayuda")
    default:
        guard let p = Sitio.comun.pagina(a) else { salir("No existe la página «\(a)». Se listan con --paginas") }
        pagina = p
    }
}

func abrirNavegador(_ url: String) {
    let p = Process()
    #if os(macOS)
    p.executableURL = URL(fileURLWithPath: "/usr/bin/open")
    #else
    p.executableURL = URL(fileURLWithPath: "/usr/bin/xdg-open")
    #endif
    p.arguments = [url]
    p.standardError = FileHandle.nullDevice
    do { try p.run() } catch { print("Abre esa dirección en tu navegador.") }
}

func servir() -> Never {
    do {
        let s = try Servidor(puerto: puerto), url = "http://127.0.0.1:\(s.puerto)/\(pagina == "index.html" ? "" : pagina)"
        print("Electricidad Aplicada en \(url)\nSe detiene con Ctrl-C.")
        if abrir { abrirNavegador(url) }
        s.atender()
    } catch Servidor.Falla.ocupado {
        salir("El puerto \(puerto) está ocupado, quizás por otra copia de la app. Ciérrala o elige otro con --puerto N.")
    } catch { salir("No se pudo partir el servidor: \(error)") }
}

#if os(macOS)
if let u = lista {
    Task { @MainActor in exit(await Actualizador.probar(u)) }
    RunLoop.main.run()
}
if servidor && !probar { servir() }
MainActor.assumeIsolated { Aplicacion.partir(pagina, probar: probar) }
#else
if probar { salir("--probar necesita la ventana de macOS") }
servir()
#endif
