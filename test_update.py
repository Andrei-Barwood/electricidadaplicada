#!/usr/bin/env python3
"""update.py con repositorios, apps y teléfonos de mentira: todo ocurre en una carpeta temporal. Uso: python3 test_update.py (necesita git y ruby)"""
import contextlib
import io
import os
import plistlib
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.dont_write_bytecode = True
import update as u

REPO = Path(__file__).resolve().parent
ID = "app.electricidadaplicada.escritorio"


def programa(ruta, texto):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(f"#!/bin/sh\n{texto}\n")
    ruta.chmod(0o755)


class Base(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.t = Path(t.name).resolve()
        self.dicho = io.StringIO()
        for c in (contextlib.redirect_stdout(self.dicho), mock.patch("time.sleep")):
            c.__enter__()
            self.addCleanup(c.__exit__, None, None, None)

    def cambia(self, **valores):
        for k, v in valores.items():
            p = mock.patch.object(u, k, v)
            p.start()
            self.addCleanup(p.stop)

    def falla(self, dice, f, *a):
        with self.assertRaises(u.Falla) as e:
            f(*a)
        self.assertIn(dice, str(e.exception))


class Repositorio(Base):
    def setUp(self):
        super().setUp()
        self.cambia(RAIZ=self.t / "clon")
        self.hacer(self.t, "init", "-q", "--bare", "-b", "main", "origen")
        self.hacer(self.t, "clone", "-q", "origen", "otra")
        self.subir("uno")
        self.hacer(self.t, "clone", "-q", "origen", "clon")

    def hacer(self, donde, *orden):
        subprocess.run(["git", "-c", "user.name=a", "-c", "user.email=a@a", *orden], cwd=str(donde), check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def subir(self, texto):
        otra = self.t / "otra"
        (otra / "a.txt").write_text(texto)
        self.hacer(otra, "add", "-A")
        self.hacer(otra, "commit", "-qm", f"Cambio {texto}")
        self.hacer(otra, "push", "-q", "origin", "HEAD:main")

    def test_trae_y_vuelve_a_partir(self):
        self.subir("dos")
        with mock.patch("os.execv") as otra:
            u.traer()
        self.assertEqual((self.t / "clon/a.txt").read_text(), "dos")
        self.assertIn("--sin-traer", otra.call_args[0][1])
        self.assertIn("Cambio dos", self.dicho.getvalue())

    def test_sin_cambios_sigue(self):
        with mock.patch("os.execv") as otra:
            u.traer()
        otra.assert_not_called()

    def test_no_toca_lo_que_se_esta_editando(self):
        (self.t / "clon/a.txt").write_text("mío")
        self.subir("dos")
        self.falla("archivos modificados", u.traer)
        self.assertEqual((self.t / "clon/a.txt").read_text(), "mío")

    def test_no_mezcla_historias(self):
        clon = self.t / "clon"
        (clon / "b.txt").write_text("mío")
        self.hacer(clon, "add", "-A")
        self.hacer(clon, "commit", "-qm", "Propio")
        self.subir("dos")
        self.falla("No se pudieron traer", u.traer)

    def test_carpeta_sin_git(self):
        self.cambia(RAIZ=self.t)
        self.falla("no es un clon", u.traer)


class Mac(Base):
    def setUp(self):
        super().setUp()
        casa = self.t / "casa"
        self.app, self.comando, self.datos = self.t / "Applications" / u.APP, casa / "bin" / u.NOMBRE, casa / "Library/WebKit" / ID
        self.cambia(RAIZ=self.t, CASA=casa, APLICACIONES=[self.t / "Applications", casa / "Applications"], COMANDO=self.comando, RESPALDO=casa / "respaldo/datos",
                    git=lambda *a: (True, "fffffff000"), abierta=lambda: False, correr=lambda *a: self.compilar())
        self.nueva = "echo 'electricidad-aplicada 2.0 (fffffff)'"
        self.id_nueva = ID
        leer = u.leer
        self.firma = ""
        self.cambia(leer=lambda *a, **k: self.firma if a[0] == "codesign" else leer(*a, **k))
        for c in (mock.patch.object(sys, "platform", "darwin"), mock.patch("os.geteuid", return_value=501)):
            c.start()
            self.addCleanup(c.stop)
        (self.t / "app").mkdir()
        (self.t / "app/Info.plist").write_bytes(plistlib.dumps({"CFBundleIdentifier": ID}))
        self.hacer_app(self.app, "echo 'electricidad-aplicada 1.0 (aaaaaaa)'")
        (self.app / "Contents/viejo.txt").write_text("de la anterior")
        programa(self.comando, "echo 'electricidad-aplicada 1.0 (aaaaaaa)'")
        self.guardar("Default/LocalStorage/localstorage.sqlite3", b"proyecto")
        self.guardar("Default/fotos.sqlite3", b"\0" * 5000)

    def guardar(self, ruta, que):
        (self.datos / ruta).parent.mkdir(parents=True, exist_ok=True)
        (self.datos / ruta).write_bytes(que)

    def hacer_app(self, ruta, texto, identidad=ID):
        programa(ruta / "Contents/MacOS" / u.NOMBRE, texto)
        (ruta / "Contents/Info.plist").write_bytes(plistlib.dumps({"CFBundleIdentifier": identidad}))

    def compilar(self):
        salida = self.t / "app/salida"
        self.hacer_app(salida / u.APP, self.nueva, self.id_nueva)
        programa(salida / u.NOMBRE, "echo 'electricidad-aplicada 2.0 (fffffff)'")

    def sobras(self):
        return [x.name for d in (self.app.parent, self.comando.parent) for x in d.iterdir() if x.name.startswith(".")]

    def sigue_la_anterior(self):
        self.assertEqual(u.version(u.dentro(self.app)), "1.0 (aaaaaaa)")
        self.assertTrue((self.app / "Contents/viejo.txt").exists())
        self.assertEqual(self.sobras(), [])

    def test_reemplaza_y_confirma(self):
        antes = u.inventario(self.datos)
        u.escritorio(False)
        self.assertEqual([u.version(u.dentro(x)) for x in (self.app, self.comando)], ["2.0 (fffffff)"] * 2)
        self.assertFalse((self.app / "Contents/viejo.txt").exists())
        self.assertEqual(self.sobras(), [])
        self.assertEqual((u.inventario(self.datos), u.inventario(u.RESPALDO)), (antes, antes))
        self.assertIn("Siguen intactos, idénticos byte a byte: 2 archivos", self.dicho.getvalue())

    def test_revisar_no_cambia_nada(self):
        antes = u.inventario(self.t)
        u.escritorio(True)
        self.assertEqual(u.inventario(self.t), antes)
        self.assertIn("2 archivos", self.dicho.getvalue())

    def test_al_dia_no_compila(self):
        for x in (self.app, self.comando):
            programa(u.dentro(x), self.nueva)
        self.cambia(correr=mock.Mock(side_effect=AssertionError("compiló")))
        u.escritorio(False)
        self.assertIn("Ya tienes lo último", self.dicho.getvalue())

    def test_si_no_parte_vuelve_la_anterior(self):
        self.nueva = "exit 1"
        self.falla("no parte", u.escritorio, False)
        self.sigue_la_anterior()

    def test_si_la_firma_no_sirve_vuelve_la_anterior(self):
        self.firma = None
        self.falla("La firma", u.escritorio, False)
        self.sigue_la_anterior()

    def test_si_macos_no_deja_vuelve_la_anterior(self):
        rename = Path.rename
        def solo_afuera(de, a):
            if de == self.app:
                raise PermissionError(1, "Operation not permitted")
            return rename(de, a)
        with mock.patch.object(Path, "rename", solo_afuera):
            self.falla("Gestión de apps", u.escritorio, False)
        self.sigue_la_anterior()

    def test_otra_identidad_dejaria_los_datos_atras(self):
        self.id_nueva = "app.otra"
        self.falla("otra identidad", u.escritorio, False)
        self.sigue_la_anterior()

    def test_si_los_datos_cambian_lo_dice(self):
        respaldar = u.respaldar
        self.cambia(respaldar=lambda d: (respaldar(d), self.guardar("Default/fotos.sqlite3", b"")))
        self.falla("Los datos cambiaron", u.escritorio, False)
        self.assertEqual((u.RESPALDO / "Default/fotos.sqlite3").stat().st_size, 5000)

    def test_sin_permiso_para_leer_no_lo_da_por_bueno(self):
        self.cambia(datos=lambda: None)
        self.falla("no pude revisar los datos", u.escritorio, False)
        self.assertNotIn("intactos", self.dicho.getvalue())

    def test_sin_datos_no_pisa_el_respaldo(self):
        u.escritorio(False)
        shutil.rmtree(self.datos)
        self.hacer_app(self.app, "echo 'electricidad-aplicada 1.0 (aaaaaaa)'")
        u.escritorio(False)
        self.assertEqual(len(u.inventario(u.RESPALDO)), 2)

    def test_retoma_una_que_se_corto(self):
        self.app.rename(u.al_lado(self.app, "anterior"))
        self.nueva = "exit 1"
        self.falla("no parte", u.escritorio, False)
        self.sigue_la_anterior()

    def test_primera_vez(self):
        shutil.rmtree(self.app)
        self.comando.unlink()
        u.escritorio(False)
        self.assertEqual(u.version(u.dentro(self.app)), "2.0 (fffffff)")

    def test_con_sudo_no(self):
        with mock.patch("os.geteuid", return_value=0):
            self.falla("sin sudo", u.escritorio, False)


class Telefono(Base):
    def setUp(self):
        super().setUp()
        (self.t / "sitio").mkdir()
        (self.t / "sitio/index.html").write_text("hola")
        for f in ("AndroidManifest.xml", "resources.arsc", "classes.dex"):
            (self.t / "compilado").mkdir(exist_ok=True)
            (self.t / "compilado" / f).write_text(f * 50)
        self.base, bin_ = self.t / "data/app/base.apk", self.t / "bin"
        self.base.parent.mkdir(parents=True)
        self.cambia(APK=self.t / "salida/nueva.apk", LLAVE=self.t / "llave.pem", correr=self.correr, RAIZ=REPO)
        self.instala, self.abrio = True, []
        programa(bin_ / "pm", f'case "$*" in path*) [ -f {self.base} ] && echo package:{self.base};; *) echo "package:{u.PAQUETE} versionCode:3";; esac')
        programa(bin_ / "am", f'echo "$*" > {self.t}/am.txt; echo "Starting: Intent"')
        programa(bin_ / "termux-open", "true")
        p = mock.patch.dict(os.environ, {"PATH": f"{bin_}:{os.environ['PATH']}"})
        p.start()
        self.addCleanup(p.stop)
        self.armar("1.0", self.base)

    def armar(self, version, salida, llave=None):
        (self.t / "sitio/index.html").write_text(f"hola {version}")
        subprocess.run(["ruby", str(REPO / "android/armar.rb"), str(self.t / "compilado"), str(self.t / "sitio"), str(llave or u.LLAVE), str(salida)], check=True, stdout=subprocess.DEVNULL)

    def correr(self, *orden):
        if orden[0] == "bash":
            self.armar("2.0", u.APK)
        else:
            self.abrio.append(orden)

    def tocar_actualizar(self, texto):
        if self.instala:
            shutil.copy(u.APK, self.base)
        self.instala = True  # a la segunda, sí

    def test_instala_encima_y_pide_la_comparacion(self):
        self.cambia(esperar=self.tocar_actualizar)
        u.android(False)
        self.assertEqual(u.suma(self.base), u.suma(u.APK))
        self.assertEqual(len(self.abrio), 1)
        self.assertIn("--ez verificar true", (self.t / "am.txt").read_text())

    def test_espera_si_todavia_esta_la_anterior(self):
        self.instala = False
        dichos = []
        self.cambia(esperar=lambda t: (dichos.append(t), self.tocar_actualizar(t)))
        u.android(False)
        self.assertIn("Todavía está la anterior", dichos[1])

    def test_con_otra_llave_ni_arma_ni_instala(self):
        self.armar("1.0", self.base, self.t / "otra.pem")
        self.cambia(correr=mock.Mock(side_effect=AssertionError("siguió")))
        self.falla("No la desinstales", u.android, False)

    def test_sin_llave_no_crea_una_nueva(self):
        u.LLAVE.unlink()
        self.falla("otra llave", u.android, False)
        self.assertFalse(u.LLAVE.exists())

    def test_la_misma_version_no_abre_el_instalador(self):
        self.armar("2.0", self.base)
        u.android(False)
        self.assertEqual(self.abrio, [])

    def test_si_android_no_deja_verla_sigue_con_aviso(self):
        self.base.unlink()
        self.cambia(esperar=lambda t: None)
        u.android(False)
        self.assertIn("no la desinstales", self.dicho.getvalue())
        self.assertNotIn("idéntica", self.dicho.getvalue())

    def test_revisar(self):
        u.android(True)
        self.assertFalse(u.APK.exists())
        self.assertIn("misma llave", self.dicho.getvalue())


class Partida(Base):
    """Corrido con sh o bash, antes de que haya Python."""

    def con_sh(self, shell, termux=True, tiene=False, llega=True, primero=True):
        bin_, real = self.t / "bin", Path(sys.executable).resolve()
        shutil.rmtree(bin_, ignore_errors=True)
        bin_.mkdir()
        if tiene:
            programa(bin_ / "python3", f'exec {real} "$@"')
        listo = f"printf '#!/bin/sh\\nexec {real} \"$@\"\\n' > {bin_}/python3; /bin/chmod +x {bin_}/python3" if llega else "exit 100"
        corte = "" if primero else 'case "$1" in --check-mirror) ;; *) echo "servidor caído"; exit 100;; esac\n'
        programa(bin_ / "pkg", f'echo "pkg $*"\n{corte}{listo}')
        entorno = {"PATH": str(bin_), "HOME": str(self.t), "PREFIX": "/data/data/com.termux/files/usr" if termux else ""}
        r = subprocess.run([shutil.which(shell), str(REPO / "update.py"), "--ayuda"], env=entorno, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        return r.returncode, r.stdout.decode()

    def test_en_termux_sin_python_lo_instala_y_sigue(self):
        for shell in ("sh", "bash"):
            codigo, dijo = self.con_sh(shell)
            self.assertEqual(codigo, 0, dijo)
            self.assertEqual(dijo.splitlines()[:2], ["voy a instalar python3 y continuo", "pkg install -y python"])
            self.assertIn("Actualiza Electricidad Aplicada", dijo)  # siguió, y con sus opciones

    def test_en_termux_con_python_no_instala_nada(self):
        codigo, dijo = self.con_sh("sh", tiene=True)
        self.assertEqual((codigo, "instalar python3 y continuo" in dijo, "pkg" in dijo.split("update.py")[0]), (0, False, False), dijo)

    def test_si_el_servidor_no_responde_prueba_con_otro(self):
        codigo, dijo = self.con_sh("sh", primero=False)
        self.assertEqual(codigo, 0, dijo)
        self.assertIn("servidor caído\npkg --check-mirror install -y python\nActualiza", dijo)

    def test_si_no_se_pudo_instalar_lo_dice(self):
        codigo, dijo = self.con_sh("sh", llega=False)
        self.assertEqual(codigo, 1)
        self.assertIn("pkg upgrade -y", dijo)

    def test_fuera_de_termux_no_instala_nada(self):
        codigo, dijo = self.con_sh("sh", termux=False)
        self.assertEqual((codigo, "Falta python3" in dijo, "pkg" in dijo), (1, True, False), dijo)

    def test_reconoce_el_sistema(self):
        with mock.patch.dict(os.environ, {"PREFIX": "/data/data/com.termux/files/usr"}):
            self.assertIs(u.sistema(), u.android)
        with mock.patch.dict(os.environ, {"PREFIX": ""}):
            for s in ("darwin", "linux"):
                with mock.patch.object(sys, "platform", s):
                    self.assertIs(u.sistema(), u.escritorio)
            with mock.patch.object(sys, "platform", "win32"):
                self.falla("Mac, Android y Linux", u.sistema)


if __name__ == "__main__":
    unittest.main()
