// Láminas A1: compone un proyecto de mentira, arma el PDF y escribe el DXF con el Python que se publica en vendor/ezdxf. Uso: node test_laminas.js
const assert = require("assert"), fs = require("fs"), path = require("path"), { pathToFileURL } = require("url");
global.window = { jspdf: require("./vendor/jspdf.umd.min.js") }; const L = require("./laminas.js"), Planilla = require("./planilla.js"), V = path.join(__dirname, "vendor/ezdxf");

// Dos aparatos con n cables entre ellos, dibujados como lo hace dibujarPlano
const hoja = (nombre, n) => ({ nombre, capa: () => "COND_AZUL", dibujar(p) {
  p.cuerpo(100, 100, 120, 90); p.cuerpo(700, 400, 120, 90); p.linea(80, 90, 120, 110); p.caja(100, 100, 30, 20); p.elipse(100, 100, 20, 20); p.elipse(700, 400, 40, 10); p.elipse(700, 400, 10, 40); p.curva([90, 100], [95, 90], [105, 110], [110, 100]); p.texto("Ω < 50 k", 100, 100, 13); p.texto("Enchufes administración y casino 3", 700, 420, 11, 102);
  p.cable({}, [[100, 145], [100, 161], [700, 161], [700, 355]]); p.borne({ x: 100, y: 145 }); p.borne({ x: 700, y: 355 });
}, tablas: [{ titulo: "Conductores", cols: [["N°", 12, true], ["Desde", 96], ["Hasta", 96]], filas: Array.from({ length: n }, (_, i) => [i + 1, "Automático de luces, L salida", "Luces, L"]) }] });
// Una planta a escala, con todo lo que usan las de subestaciones: cotas, achurado, círculos llenos y bloques con datos
const planta = { nombre: "Planta", escala: "auto", todo: true, dibujar(p) {
  p.capa = "SIMBOLOS"; p.caja(30, 20, 60, 40); p.lleno([[2, 2], [6, 2], [6, 5]]); p.disco(20, 20, 0.4); p.contorno([[40, 10], [50, 10], [45, 18]]); p.letra("Patio", 30, 20, 3, "c"); p.cota(0, 40, 60, 40, 8);
  p.bloque("EQUIPO", 10, 30, { SIGLA: "52-1" }, (q) => { q.capa = "SIMBOLOS"; q.caja(0, 0, 2, 2); });
} };
const proyecto = { proyecto: "Obra de prueba, Paillaco", fecha: "01-01-2027", capas: { COND_AZUL: ["#6D78DB", 0.5] }, hojas: [hoja("Tablero: general", 130), hoja("Partidor", 5), hoja("Sala", 260), planta], planilla: [{ nombre: "Conexionado", nota: "Prueba", cols: [["Orden", 13, true], ["Coincidencia", 27]], filas: [[1, "Coincide"]], estados: { col: 1, tonos: { Coincide: "COINCIDE" } } }] };

(async () => {
  const x = await L.armar(proyecto), textos = (i) => [...(x.laminas[i].modelo || []), ...x.laminas[i].papel].filter((t) => t[0] === "texto" && t[1] !== "REFERENCIAS"), dice = (i, r) => textos(i).some((t) => r.test(t[2]));
  // Cuatro planos y una lámina con lo que no cupo. Ninguna fila se pierde y las notas apuntan bien
  assert.strictEqual(x.laminas.length, 5); assert(dice(0, /^Láminas del proyecto$/) && dice(0, /^Sigue en la lámina 5$/) && !dice(1, /^Sigue/) && dice(2, /^Sigue en la lámina 5$/) && dice(4, /^Sala\. Conductores \(continuación\)$/) && dice(3, /^ESCALA: 1:100$/));
  assert.strictEqual(x.laminas.reduce((s, l, i) => s + textos(i).filter((t) => t[2] === "Luces, L").length, 0), 395); x.laminas.forEach((l, i) => assert(dice(i, new RegExp(`^LÁMINA ${i + 1} DE 5$`))));
  // Formato del RIC N°18: margen de 30 mm a la izquierda, rotulación, timbre, croquis y modificaciones en cada lámina
  x.laminas.forEach((l, i) => [/^MODIFICACIONES$/, /^CROQUIS DE UBICACIÓN$/, /^TIMBRE DE INSCRIPCIÓN$/, /^ACEPTACIÓN PROPIETARIO$/, /^INSTALADOR$/, /^COMUNA/].forEach((r) => assert(dice(i, r), `${i} ${r}`)));
  // Todo dentro del marco, con letra de 1,8 mm o más
  x.laminas.forEach((l, i) => textos(i).forEach(([, , t, a, b, alto, , f]) => assert(a >= 20 && a <= 831 && b >= 10 && b <= 584 && alto >= 1.8 && f >= 0.5, `${t} ${a} ${b} ${alto}`)));
  const pdf = Buffer.from(x.pdf).toString("latin1"); assert(pdf.startsWith("%PDF")); assert.strictEqual((pdf.match(/\/MediaBox \[0 0 2383\.\d+ 1683\.\d+\]/g) || []).length, 5, "páginas A1");

  const { loadPyodide } = await import(pathToFileURL(path.join(V, "pyodide.mjs"))), P = await loadPyodide({ indexURL: `${V}/` }); P.unpackArchive(new Uint8Array(fs.readFileSync(path.join(V, "paquetes.zip"))), "zip"); P.runPython(fs.readFileSync(path.join(__dirname, "laminas.py"), "utf8"));
  P.globals.set("datos", JSON.stringify(x.dxf)); P.globals.set("pdf", P.toPy(x.pdf)); P.globals.set("planilla", P.toPy(Planilla.crear(proyecto.planilla, "Prueba")));
  const r = JSON.parse(P.runPython(`
z = zipfile.ZipFile(io.BytesIO(armar(datos, pdf, "obra-A1", planilla)))
doc = ezdxf.read(io.StringIO(z.read("obra-A1.dxf").decode("utf-8")))
hojas = [l for l in doc.layouts if l.name != "Model"]
json.dumps({
    "archivos": z.namelist(), "pdf": z.read("obra-A1.pdf") == bytes(pdf), "errores": len(doc.audit().errors), "version": doc.dxfversion,
    "hojas": [[l.name, l.dxf.paper_width, l.dxf.paper_height, l.dxf.scale_numerator, l.dxf.scale_denominator, l.dxf.plot_configuration_file] for l in hojas],
    "ventanas": [[round(v.get_scale(), 6), bool(v.dxf.flags & 0x4000)] for l in hojas for v in l.query("VIEWPORT") if v.dxf.id > 1],
    "modelo": sorted({e.dxftype() for e in doc.modelspace()}), "negro": doc.layers.get("MARCO").color, "azul": doc.layers.get("COND_AZUL").rgb, "ohm": any("Ω" in e.dxf.text for e in doc.modelspace().query("TEXT")),
})`));
  assert.deepStrictEqual(r.archivos, ["obra-A1.dxf", "obra-A1.pdf", "obra-A1.xlsx"]); assert(r.pdf && r.ohm); assert.strictEqual(r.errores, 0); assert.strictEqual(r.version, "AC1024"); assert.deepStrictEqual(r.hojas.map((h) => h[0]), ["01 Tablero- general", "02 Partidor", "03 Sala", "04 Planta", "05 Tablas que siguen"]);
  r.hojas.forEach((h) => assert.deepStrictEqual(h.slice(1), [841, 594, 1, 1, "DWG To PDF.pc3"])); assert.deepStrictEqual(r.ventanas, [[1, true], [1, true], [1, true], [0.01, true]]); assert.deepStrictEqual(r.modelo, ["CIRCLE", "DIMENSION", "ELLIPSE", "HATCH", "INSERT", "LINE", "LWPOLYLINE", "SPLINE", "TEXT"]); assert.strictEqual(r.negro, 7); assert.deepStrictEqual(r.azul, [0x6d, 0x78, 0xdb]);
  console.log("Láminas A1: 5 láminas, PDF, DXF y planilla en orden.");
})().catch((e) => { console.error(e.message || e); process.exit(1); });
