/* Corre laminas.py dentro del navegador: Pyodide es Python en WebAssembly, y con él ezdxf escribe el DXF. Todo sale de vendor/ezdxf,
   que se arma con planos/preparar_ezdxf_web.mjs. Sirve de dos formas: como hilo aparte (worker) o importado desde la página. */
import { loadPyodide } from "./vendor/ezdxf/pyodide.mjs";

const aqui = (n) => new URL(n, import.meta.url).href;
async function traer(archivo, como) {
  const r = await fetch(aqui(archivo)); if (!r.ok) throw new Error(`no se pudo bajar ${archivo} (${r.status})`); return r[como]();
}

let python = null;
function preparar() {
  python = python || (async () => {
    const [P, paquetes, codigo] = await Promise.all([loadPyodide({ indexURL: aqui("vendor/ezdxf/") }), traer("vendor/ezdxf/paquetes.zip", "arrayBuffer"), traer("laminas.py", "text")]);
    P.unpackArchive(paquetes, "zip"); P.runPython(codigo); return P;
  })();
  python.catch(() => { python = null; }); return python; // si falló la descarga, la próxima vez se intenta de nuevo
}

// Devuelve los bytes del ZIP con el DXF y el PDF
export async function armar(datos, pdf, archivo) {
  const P = await preparar(), f = P.globals.get("armar"), q = P.toPy(pdf);
  try { const z = f(JSON.stringify(datos), q, archivo), b = z.toJs(); z.destroy(); return b; } finally { f.destroy(); q.destroy(); }
}

if (typeof WorkerGlobalScope !== "undefined") onmessage = async ({ data }) => {
  try { const zip = await armar(...data); postMessage({ zip }, [zip.buffer]); } catch (e) { postMessage({ falla: String(e.message || e) }); }
};
