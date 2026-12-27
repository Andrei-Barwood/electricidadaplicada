#!/bin/sh
""":"
# Este archivo es dos programas a la vez. La terminal corre estas líneas hasta exec, y Python las toma como un texto suelto.
# Hace falta porque sin Python instalado un programa en Python no alcanza ni a decir que falta Python.
case "${PREFIX:-}" in
  *com.termux*)
    if ! python3 -c "" 2>/dev/null; then
      echo "voy a instalar python3 y continuo"
      # Termux baja los paquetes de un servidor al azar, y a veces toca uno que no responde: se intenta con otro
      pkg install -y python || pkg --check-mirror install -y python
      python3 -c "" || { echo "✗ No se pudo instalar python3. Revisa tu conexión, pon Termux al día con: pkg upgrade -y  y vuelve a correr esto." >&2; exit 1; }
    fi ;;
  *) command -v python3 >/dev/null || { echo "✗ Falta python3. Instálalo y vuelve a correr esto." >&2; exit 1; } ;;
esac
exec python3 "$0" "$@"
":"""
import hashlib
import os
import plistlib
import re
import shutil
import ssl
import struct
import subprocess
import sys
import time
from pathlib import Path

AYUDA = """Actualiza Electricidad Aplicada desde este repositorio, sin bajar el APK ni el binario.

  bash update.py             trae los cambios, arma la app, reemplaza la instalada y revisa tus datos
  bash update.py --revisar   muestra qué hay instalado y dónde están tus datos, sin cambiar nada

Reconoce el sistema solo. En una Mac reemplaza la app de Aplicaciones y el comando de la terminal.
En Android se usa desde Termux: instala python3 si falta, arma el APK en el teléfono y abre el instalador."""

RAIZ = Path(__file__).resolve().parent
CASA = Path.home()
NOMBRE = "electricidad-aplicada"
APP = "Electricidad Aplicada.app"
APLICACIONES = [Path("/Applications"), CASA / "Applications"]
COMANDO = CASA / ".local" / "bin" / NOMBRE
RESPALDO = CASA / "Library" / "Application Support" / "Electricidad Aplicada" / "respaldo-datos"
APK = RAIZ / "android" / "salida" / "Electricidad-Aplicada.apk"
LLAVE = Path(os.environ.get("XDG_CONFIG_HOME") or CASA / ".config") / NOMBRE / "llave-android.pem"
PAQUETE = "app.electricidadaplicada"


class Falla(Exception):
    """Algo que la persona puede resolver: se muestra sin el rastro de Python."""


def paso(texto):
    print(f"\n▸ {texto}", flush=True)


def bien(texto):
    print(f"✓ {texto}", flush=True)


def leer(*orden, plazo=60):
    """Lo que escribe una orden, o None si falla o no existe."""
    try:
        r = subprocess.run([str(x) for x in orden], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=plazo)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return r.stdout.decode("utf-8", "replace").strip() if r.returncode == 0 else None


def correr(*orden):
    if subprocess.run([str(x) for x in orden], cwd=str(RAIZ)).returncode:
        raise Falla("Se detuvo en el paso de arriba. Lo que tenías instalado sigue igual.")


def esperar(texto):
    try:
        input(texto)
    except EOFError:
        raise Falla("Este paso necesita que respondas: córrelo en una terminal.") from None


# ---------- Repositorio ----------


def git(*orden):
    r = subprocess.run(["git", "-C", str(RAIZ), *orden], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    return r.returncode == 0, r.stdout.decode("utf-8", "replace").strip()


def traer():
    """git pull. Si trajo algo, vuelve a partir con el update.py nuevo."""
    paso("Repositorio")
    if not shutil.which("git") or not git("rev-parse", "HEAD")[0]:
        raise Falla("Esta carpeta no es un clon de git. Clona el repositorio y corre update.py desde ahí.")
    cambios = git("status", "--porcelain", "--untracked-files=no")[1]
    if cambios:
        raise Falla(f"Hay archivos modificados en esta copia, y no los toco:\n{cambios}\nGuárdalos en un commit, o descártalos, y vuelve a correrlo.")
    rama = git("rev-parse", "--abbrev-ref", "HEAD")[1]
    if rama == "HEAD":
        raise Falla("El repositorio no está en ninguna rama. Vuelve con: git switch main")
    antes = git("rev-parse", "HEAD")[1]
    trajo, dijo = git("pull", "--ff-only")
    if not trajo:
        raise Falla(f"No se pudieron traer los cambios:\n{dijo}")
    ahora = git("rev-parse", "HEAD")[1]
    if rama != "main":
        print(f"Estás en la rama {rama}: actualizo con lo que tiene esa.")
    if antes == ahora:
        bien("No hay cambios nuevos")
        return
    bien(f"Cambios traídos: {git('rev-list', '--count', f'{antes}..{ahora}')[1]}")
    print(git("log", "--no-merges", "--format=  %s", "-6", f"{antes}..{ahora}")[1])
    os.execv(sys.executable, [sys.executable, str(RAIZ / "update.py"), "--sin-traer", *sys.argv[1:]])


# ---------- Archivos ----------


def suma(archivo):
    h = hashlib.sha256()
    with open(archivo, "rb") as f:
        for trozo in iter(lambda: f.read(1 << 20), b""):
            h.update(trozo)
    return h.hexdigest()


def inventario(ruta):
    """{archivo: huella} de una carpeta o de un archivo suelto."""
    if ruta.is_file():
        return {"": suma(ruta)}
    return {str(a.relative_to(ruta)): suma(a) for a in sorted(ruta.rglob("*")) if a.is_file() and a.name != ".DS_Store"}


def borrar(ruta):
    if ruta.is_dir() and not ruta.is_symlink():
        shutil.rmtree(ruta)
    elif ruta.exists() or ruta.is_symlink():
        ruta.unlink()


def copiar(de, a):
    if de.is_dir():
        shutil.copytree(de, a, symlinks=True)
    else:
        shutil.copy2(de, a)


def al_lado(destino, cual):
    return destino.with_name(f".{destino.name}.{cual}")


def recuperar(destino):
    """Si una actualización se cortó justo entre los dos cambios de nombre, la anterior quedó al lado: vuelve a su lugar."""
    if al_lado(destino, "anterior").exists() and not destino.exists():
        al_lado(destino, "anterior").rename(destino)


def reemplazar(nueva, destino, comprobar):
    """Pone la nueva al lado, cambia los nombres y comprueba. Si algo sale mal, vuelve la anterior."""
    destino.parent.mkdir(parents=True, exist_ok=True)
    lista, anterior = al_lado(destino, "nueva"), al_lado(destino, "anterior")
    try:
        borrar(lista)
        borrar(anterior)
        copiar(nueva, lista)
        if destino.exists():
            destino.rename(anterior)
        try:
            lista.rename(destino)
            if inventario(destino) != inventario(nueva):
                raise Falla(f"{destino} no quedó igual a la recién compilada.")
            comprobar(destino)
        except BaseException:
            borrar(destino)
            if anterior.exists():
                anterior.rename(destino)
            raise
        borrar(anterior)
    except PermissionError as e:
        raise Falla(f"macOS no dejó reemplazar {destino}: {e.strerror}. Revisa Ajustes del Sistema → Privacidad y seguridad → "
                    "Gestión de apps, permite tu terminal y vuelve a correrlo. La anterior sigue en su lugar.") from None
    finally:
        borrar(lista)


# ---------- Mac y Linux ----------


def version(binario):
    m = re.search(r"(\S+) \((\S+)\)", leer(binario, "--version") or "")
    return f"{m[1]} ({m[2]})" if m else None


def dentro(app):
    return app / "Contents" / "MacOS" / NOMBRE if app.suffix == ".app" else app


def lugares():
    return [*([c / APP for c in APLICACIONES] if sys.platform == "darwin" else []), COMANDO]


def identidad(app):
    with open(app / "Contents" / "Info.plist", "rb") as f:
        return plistlib.load(f)["CFBundleIdentifier"]


def carpeta_datos():
    with open(RAIZ / "app" / "Info.plist", "rb") as f:
        return CASA / "Library" / "WebKit" / plistlib.load(f)["CFBundleIdentifier"]


def datos():
    """El inventario de los datos de la app en la Mac, o None si macOS no deja leerlos."""
    try:
        c = carpeta_datos()
        if c.exists():
            os.listdir(c)  # rglob calla los permisos: esto no
        return inventario(c)
    except PermissionError:
        return None


def describir(d):
    if d is None:
        return f"macOS no deja que esta terminal lea {carpeta_datos()}"
    if not d:
        return "la app todavía no ha guardado nada"
    largo = sum((carpeta_datos() / a).stat().st_size for a in d)
    return f"{len(d)} {'archivo' if len(d) == 1 else 'archivos'}, {largo / 1e6:.1f} MB".replace(".", ",")


def abierta():
    # El nombre puede venir con su ruta completa, y Linux lo corta en 15 letras
    return any(x.strip().split("/")[-1].startswith(NOMBRE[:15]) for x in (leer("ps", "-axo", "comm=") or "").splitlines())


def cerrar():
    if abierta():
        print("La app está abierta. Guarda lo que estés haciendo y ciérrala con ⌘Q: sigo apenas se cierre.", flush=True)
        while abierta():
            time.sleep(1)
    antes = datos()  # WebKit termina de escribir un momento después
    for _ in range(10):
        time.sleep(1)
        ahora = datos()
        if ahora == antes:
            break
        antes = ahora
    return antes


def respaldar(d):
    if not d:
        return  # sin datos no se pisa un respaldo que sí los tenga
    nueva = RESPALDO.with_name(RESPALDO.name + ".nuevo")
    nueva.parent.mkdir(parents=True, exist_ok=True)
    borrar(nueva)
    copiar(carpeta_datos(), nueva)
    borrar(RESPALDO)
    nueva.rename(RESPALDO)
    print(f"Copia de tus datos en {RESPALDO}")


def escritorio(solo_revisar):
    mac = sys.platform == "darwin"
    if os.geteuid() == 0:
        raise Falla("Córrelo sin sudo: con otra cuenta no encuentra ni tu app ni tus datos.")
    if not solo_revisar:
        for x in lugares():
            recuperar(x)
    paso("Instalada")
    tengo, commit = [x for x in lugares() if x.exists()], git("rev-parse", "HEAD")[1]
    for x in tengo:
        print(f"{version(dentro(x)) or 'no dice su versión'}  {x}")
    if not tengo:
        print("Todavía no está instalada.")
    if mac:
        print(f"Tus datos: {describir(datos())}")
    if solo_revisar:
        return
    if tengo and all(commit.startswith((version(dentro(x)) or "(?)").split("(")[1][:-1]) for x in tengo):
        bien("Ya tienes lo último. No hay nada que reemplazar")
        return

    correr("bash", RAIZ / "app" / "instalar.sh", "--solo-compilar")
    salida = RAIZ / "app" / "salida"
    destinos = tengo or [APLICACIONES[0] / APP if mac else COMANDO]
    nuevas = {d: salida / (APP if d.suffix == ".app" else NOMBRE) for d in destinos}
    esperada = version(salida / NOMBRE)
    if not esperada:
        raise Falla("La app recién compilada no parte. No toqué la que tenías.")
    for d, n in nuevas.items():
        if d.suffix == ".app" and d.exists() and identidad(d) != identidad(n):
            raise Falla(f"{d} tiene otra identidad ({identidad(d)}): reemplazarla dejaría sus datos atrás. No la toqué.")

    def comprobar(d):
        if mac and leer("codesign", "--verify", "--strict", d) is None:
            raise Falla(f"La firma de {d} no quedó bien. Volví a dejar la anterior.")
        if version(dentro(d)) != esperada:
            raise Falla(f"{d} no parte. Volví a dejar la anterior.")

    paso("Reemplazo")
    antes = cerrar() if mac else None
    if mac:
        respaldar(antes)
    for d, n in nuevas.items():
        reemplazar(n, d, comprobar)
        bien(f"{esperada}  {d}")

    paso("Tus datos")
    if not mac:
        print("En Linux los guarda tu navegador, y esta actualización no lo toca.")
        return
    ahora = datos()
    if antes is None or ahora is None:
        raise Falla(f"La app quedó actualizada, pero no pude revisar los datos: {describir(None)}.")
    if ahora != antes:
        cambiaron = sorted(k for k in antes.keys() | ahora.keys() if antes.get(k) != ahora.get(k))
        raise Falla(f"Los datos cambiaron durante la actualización, quizás porque la app se abrió: {', '.join(cambiaron[:5])}.\n"
                    f"Ábrela y mira si está todo. Si falta algo, la copia de antes está en {RESPALDO}")
    bien(f"Siguen intactos, idénticos byte a byte: {describir(ahora)}" if ahora else "No había nada guardado")


# ---------- Android ----------


def tramo(b, i=0, formato="<I"):
    """Un pedazo con su largo adelante, y dónde termina."""
    n = struct.calcsize(formato)
    fin = i + n + struct.unpack_from(formato, b, i)[0]
    return b[i + n:fin], fin


def certificado(apk):
    """El certificado con que está firmado un APK, según el esquema v2 o v3 de Android."""
    b = Path(apk).read_bytes()
    directorio = struct.unpack_from("<I", b, b.rindex(b"PK\x05\x06") + 16)[0]
    if b[directorio - 16:directorio] != b"APK Sig Block 42":
        return None
    i, firmas = directorio - struct.unpack_from("<Q", b, directorio - 24)[0], {}
    while i < directorio - 24:
        par, i = tramo(b, i, "<Q")
        firmas[struct.unpack_from("<I", par)[0]] = par[4:]
    for esquema in (0x7109871A, 0xF05368C0):
        if esquema in firmas:
            firmante = tramo(tramo(firmas[esquema])[0])[0]
            firmado = tramo(firmante)[0]
            return tramo(tramo(firmado, tramo(firmado)[1])[0])[0]
    return None


def instalado():
    """El APK de la app instalada, o None si no está o Android no deja verlo."""
    usuario = str(os.getuid() // 100000)
    for orden in (("pm", "path", "--user", usuario, PAQUETE), ("pm", "path", PAQUETE)):
        for x in (leer(*orden) or "").splitlines():
            ruta = Path(x.replace("package:", "", 1).strip())
            if ruta.name == "base.apk" and os.access(str(ruta), os.R_OK):
                return ruta
    return None


def numero():
    """El versionCode instalado."""
    m = re.search(rf"^package:{re.escape(PAQUETE)}\s+versionCode:(\d+)", leer("pm", "list", "packages", "--show-versioncode", "--user", str(os.getuid() // 100000), PAQUETE) or "", re.M)
    return int(m[1]) if m else None


def misma_llave(apk):
    if not LLAVE.exists():
        return False
    pem = re.search(r"-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----", LLAVE.read_text(), re.S)
    return bool(pem) and certificado(apk) == ssl.PEM_cert_to_DER_cert(pem[0])


def android(solo_revisar):
    paso("Instalada")
    manifiesto = (RAIZ / "android" / "AndroidManifest.xml").read_text(encoding="utf-8")
    nombre, codigo = (re.search(rf'android:{x}="([^"]+)"', manifiesto)[1] for x in ("versionName", "versionCode"))
    tengo, n = instalado(), numero()
    if tengo:
        print("Está instalada" + (f", con el número de versión {n}" if n else "") + f". El repositorio trae la {nombre}, número {codigo}.")
        if not misma_llave(tengo):
            raise Falla(f"La app instalada está firmada con otra llave que la de {LLAVE}, y Android no va a dejar reemplazarla.\n"
                        "No la desinstales para forzarlo: eso borra tus datos. Puedes:\n"
                        "  · recuperar esa llave, si la tienes en otra copia de Termux, y volver a correr esto;\n"
                        "  · si la instalaste desde Releases, actualizarla con el APK de ahí, que lleva su misma llave:\n"
                        "    https://github.com/Andrei-Barwood/electricidadaplicada/releases/latest/download/Electricidad-Aplicada.apk")
        bien("Tiene la misma llave: se puede instalar encima y conserva los datos")
    else:
        print("No veo la app instalada, o Android no deja que Termux la mire.\n"
              "Si la tienes y el instalador avisa de un conflicto, no la desinstales: eso borra tus datos.")
    if solo_revisar:
        print("Tus datos los guarda la app, y Android no deja que Termux los lea. La app los revisa sola después de cada actualización.")
        return

    correr("bash", RAIZ / "android" / "instalar.sh", "--solo-armar")
    nueva = suma(APK)
    if tengo and suma(tengo) == nueva:
        bien("Ya tienes esta misma versión, idéntica byte a byte")
    else:
        paso("Reemplazo")
        if not shutil.which("termux-open"):
            raise Falla(f"La app está lista en {APK}, pero solo Termux puede abrir el instalador.")
        print("Se abre el instalador de Android. Elige Actualizar y, cuando termine, vuelve a Termux.", flush=True)
        correr("termux-open", "--content-type", "application/vnd.android.package-archive", APK)
        esperar("Presiona Enter cuando haya terminado: ")
        while tengo:  # si no se podía ver antes, tampoco ahora
            ahora = instalado()
            if ahora and suma(ahora) == nueva:
                bien("La app instalada es la recién armada, idéntica byte a byte")
                break
            if not ahora:
                raise Falla("La app ya no aparece instalada. Corre esto de nuevo para instalarla.")
            esperar("Todavía está la anterior. Presiona Enter cuando el instalador termine, o Ctrl-C para dejarlo: ")

    paso("Tus datos")
    print("Termux no puede leerlos: los compara la misma app con lo que había antes de actualizar, y te muestra el resultado al abrirse.", flush=True)
    dijo = leer("am", "start", "-n", f"{PAQUETE}/.Principal", "--ez", "verificar", "true")
    if dijo is None or "Error" in dijo:
        print("No la pude abrir desde aquí. Ábrela tú: el aviso sale igual.")


# ---------- Partida ----------


def sistema():
    if "com.termux" in os.environ.get("PREFIX", ""):
        return android
    if sys.platform == "darwin" or sys.platform.startswith("linux"):
        return escritorio
    raise Falla("Hay app para Mac, Android y Linux. En otros sistemas, usa el sitio: https://electricidadaplicada.app")


def main(args):
    if any(a in ("-h", "--ayuda", "--help") for a in args):
        print(AYUDA)
        return 0
    mal = [a for a in args if a not in ("--revisar", "--sin-traer")]
    try:
        if mal:
            raise Falla(f"No conozco la opción {mal[0]}. Prueba con --ayuda")
        actualizar, revisar = sistema(), "--revisar" in args
        if not revisar and "--sin-traer" not in args:
            traer()
        actualizar(revisar)
    except Falla as e:
        print(f"\n✗ {e}", file=sys.stderr)
        return 1
    except OSError as e:
        print(f"\n✗ No se pudo terminar: {e}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        print("\n✗ Lo dejaste a medias. Vuelve a correrlo cuando quieras: parte de donde corresponde.", file=sys.stderr)
        return 130
    if not revisar:
        print("\n✓ Listo.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
