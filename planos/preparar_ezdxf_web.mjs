/* Arma vendor/ezdxf: Pyodide y los módulos de Python que usa laminas.py para escribir el DXF en el navegador.
   Uso: node planos/preparar_ezdxf_web.mjs     (Node 22 o superior, con tar; baja 14 MB de npm y PyPI)

   Hay que correrlo de nuevo si cambia una versión de la lista, o si laminas.py empieza a usar otra parte de ezdxf: el paquete trae solo
   los módulos que carga de verdad, ya compilados. Así pesa menos de la mitad y parte tres veces más rápido. */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = join(fileURLToPath(import.meta.url), "../.."), DESTINO = join(RAIZ, "vendor/ezdxf");
const PYODIDE = ["pyodide", "314.0.8", "ef85aad645ce0be08213301fc6e4403bbd359c070230b8dff0daf0bd6a6ef12e35755317c1798b434e5d601f85e1ee3a01d9c6a34a2aed81d2554a47b286ab2d"];
// numpy publica en PyPI su versión para navegador desde la 2.6
const PAQUETES = [
  ["ezdxf", "1.4.5", "py3-none-any", "70a79ec7d40990f60453e3c87ffe9f668907ee061cf6f4c0a3794d032ec2b40e"],
  ["numpy", "2.6.0rc1", "cp314-cp314-pyemscripten_2026_0_wasm32", "e716de8a724cf127b8a0accf200d13cc1f985021dfa99894085ea60c16755da8"],
  ["fonttools", "4.62.1", "py3-none-any", "7487782e2113861f4ddcc07c3436450659e3caa5e470b27dc2177cade2d8e7fd"],
  ["pyparsing", "3.3.2", "py3-none-any", "850ba148bd908d7e2411587e247a1e4f0327839c40e2e5e6d05a007ecc69911d"],
  ["typing_extensions", "4.15.0", "py3-none-any", "f0fa19c6845758ab08074a0cfa8b7aecb71c999ca73d62883bc25cc018c4e548"],
];

async function bajar(url, algoritmo, huella) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = new Uint8Array(await r.arrayBuffer()), h = createHash(algoritmo).update(b).digest("hex");
  if (h !== huella) throw new Error(`${url} llegó distinto de lo esperado (${h}). No lo uso.`); return b;
}

const tmp = mkdtempSync(join(tmpdir(), "ezdxf-web-"));
try {
  const [nombre, version, huella] = PYODIDE;
  writeFileSync(join(tmp, "p.tgz"), await bajar(`https://registry.npmjs.org/${nombre}/-/${nombre}-${version}.tgz`, "sha512", huella)); execFileSync("tar", ["xzf", "p.tgz"], { cwd: tmp }); const P0 = join(tmp, "package");
  const { loadPyodide } = await import(pathToFileURL(join(P0, "pyodide.mjs"))), P = await loadPyodide({ indexURL: `${P0}/` });
  for (const [n, v, plataforma, h] of PAQUETES) {
    const { urls } = await (await fetch(`https://pypi.org/pypi/${n}/${v}/json`)).json(), u = urls.find((x) => x.filename.endsWith(`-${plataforma}.whl`)); P.unpackArchive(await bajar(u.url, "sha256", h), "wheel");
  }
  P.runPython(readFileSync(join(RAIZ, "laminas.py"), "utf8"));
  // Un trazo de cada clase, para que cargue todo lo que usa
  const muestra = { ficha: { Autor: "x" }, ventana: [30, 20, 100, 100], capas: { A: ["#000000", 0.5], B: ["#123456", 0.25] }, laminas: [{ nombre: "Prueba", papel: [["linea", "A", 0, 0, 1, 1]], modelo: [["camino", "A", [[0, 0], [1, 1]], true], ["elipse", "B", 1, 1, 2, 2], ["elipse", "B", 1, 1, 3, 2], ["elipse", "B", 1, 1, 2, 3], ["curva", "B", [0, 0], [1, 1], [2, 0], [3, 1]], ["texto", "A", "ñ", 1, 1, 2.5, "c", 0.9]] }] };
  P.globals.set("muestra", JSON.stringify(muestra));
  const licencias = P.runPython(`
armar(muestra, b"", "prueba")
import pathlib, py_compile, sys
base = pathlib.Path(ezdxf.__file__).parent.parent
usados = sorted({m.__file__ for m in list(sys.modules.values()) if (getattr(m, "__file__", None) or "").startswith(str(base) + "/")})
with zipfile.ZipFile("/tmp/paquetes.zip", "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    def poner(nombre, contenido):
        z.writestr(zipfile.ZipInfo(nombre), contenido, zipfile.ZIP_DEFLATED, 9)  # con fecha fija: la misma entrada da el mismo archivo
    for f in map(pathlib.Path, usados):
        nombre = str(f.relative_to(base))
        if f.suffix == ".py":
            py_compile.compile(str(f), "/tmp/x.pyc", dfile=nombre, optimize=2, invalidation_mode=py_compile.PycInvalidationMode.UNCHECKED_HASH, doraise=True)
            poner(nombre + "c", pathlib.Path("/tmp/x.pyc").read_bytes())
        else:
            poner(nombre, f.read_bytes())
"\\n\\n".join(f"===== {f.relative_to(base).parts[0].split('.dist-info')[0]}: {f.name} =====\\n\\n{f.read_text().strip()}" for f in sorted(base.glob("*.dist-info/**/*")) if f.is_file() and f.name.upper().startswith(("LICENSE", "LICENCE", "COPYING")))
`);
  rmSync(DESTINO, { recursive: true, force: true }); mkdirSync(DESTINO, { recursive: true });
  for (const f of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip"]) writeFileSync(join(DESTINO, f), readFileSync(join(P0, f)));
  // El catálogo de Pyodide ofrece paquetes de su servidor. Aquí no se usa ninguno: basta con sus datos de versión
  writeFileSync(join(DESTINO, "pyodide-lock.json"), JSON.stringify({ info: JSON.parse(readFileSync(join(P0, "pyodide-lock.json"), "utf8")).info, packages: {} }));
  writeFileSync(join(DESTINO, "paquetes.zip"), P.FS.readFile("/tmp/paquetes.zip"));
  writeFileSync(join(DESTINO, "LICENCIAS.txt"), `Programas de esta carpeta, armada con planos/preparar_ezdxf_web.mjs.

Pyodide ${version}: Mozilla Public License 2.0, https://www.mozilla.org/MPL/2.0/. Código en https://github.com/pyodide/pyodide
Python ${P.runPython("sys.version.split()[0]")}, incluido en Pyodide: Python Software Foundation License, https://docs.python.org/3/license.html
${PAQUETES.map(([n, v]) => `${n} ${v}: https://pypi.org/project/${n}/${v}/`).join("\n")}

Sin cambios de código; de los paquetes van solo los módulos que se usan, compilados.

${licencias}
`);
  console.log(execFileSync("ls", ["-l", DESTINO]).toString());
} finally { rmSync(tmp, { recursive: true, force: true }); }
