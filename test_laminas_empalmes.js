// Láminas y manual de los laboratorios de empalmes. Uso: node test_laminas_empalmes.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), JS = require("./vendor/jspdf.umd.min.js"); global.window = { jspdf: { ...JS } }; global.Ruteador = require("./ruteador.js");
const E = require("./calculo-empalmes.js"), LB = require("./laboratorios-empalmes.js"), LE = require("./laminas-empalmes.js"), A = require("./laminas.js"), igual = assert.strictEqual, RARO = /undefined|NaN|null|Infinity|\[object/;
(async () => {
  let laminas = 0, planos = 0, filas = 0;
  for (const l of LB.LISTA) {
    assert(LE.pasos(l).length >= 4, `${l.id}: faltan pasos`); assert(LE.proyecto(l, E.inicio(l)).falta, `${l.id}: exporta sin resolver`); const s = E.solucion(l), p = LE.proyecto(l, s); assert(!p.falta, `${l.id}: ${p.falta}`); assert(/^[a-z0-9-]+$/.test(p.archivo), p.archivo);
    // Toda práctica con cables o con un empalme lleva unilineal, conexiones y conexionado. La visita del 27 es un acta
    const nombres = p.hojas.map((h) => h.nombre).join("|"); if (l.escena === "energiza") assert(/Acta de visita/.test(nombres)); else { [/Diagrama unilineal/, /Conexiones\./, /Tabla de conexionado/].forEach((r) => assert(r.test(nombres), `${l.id}: falta ${r}`)); igual(p.planilla.length, 1); filas += p.planilla[0].filas.length; }
    if (E.esCaja(l)) { const o = E.hoja(l), u = LE.unilineal(l, s)[0]; igual(p.planilla[0].filas.length, o.sol.length); assert(p.planilla[0].filas.every((f) => f[9] === "Coincide"), `${l.id}: el conexionado no coincide`); assert(u.usados.has("medidor") && (l.escena !== "semidirecto" || u.usados.has("tc"))); }
    const x = await A.armar(p); laminas += x.laminas.length; planos += x.laminas.filter((z) => z.escala > 1).length; assert(String.fromCharCode(...x.pdf.slice(0, 5)) === "%PDF-");
    x.laminas.forEach((z) => [...(z.modelo || []), ...z.papel].forEach((t) => { if (t[0] === "texto") { assert(!RARO.test(t[2]), `${l.id}: ${t[2]}`); assert(t[5] >= 1.79, `${l.id}: letra de ${t[5]} mm en ${t[2]}`); } const v = JSON.stringify(t); assert(!/null/.test(v), `${l.id}, ${z.nombre}: ${v.slice(0, 160)}`); }));
    // Lo dibujado a escala cabe en su ventana
    x.laminas.filter((z) => z.escala > 1).forEach((z) => { const [vx, vy, w, h] = z.ventana; z.modelo.filter(([q]) => q === "camino").forEach(([, , pts]) => pts.forEach(([a, b]) => assert(a >= vx - 1 && a <= vx + w + 1 && b >= vy - 1 && b <= vy + h + 1, `${l.id}, ${z.nombre}: se sale en ${a}, ${b}`))); });
  }
  // El interruptor del empalme va rotulado con la curva más lenta (RIC N°01, 8.1), también en las obras y en la recarga
  ["unilineal-obra.js", "laminas-recarga.js"].forEach((f) => assert(!/Interruptor \$\{[^`]*curva C/.test(fs.readFileSync(f, "utf8")), `${f}: el empalme va con curva D`));
  // Manual
  for (const f of ["vendor/fuente-formulas.js", "formulas.js", "memoria.js"]) vm.runInThisContext(fs.readFileSync(f, "utf8").replace(/^const (\w+) =/gm, "var $1 ="), { filename: f });
  let doc, textos = []; const O = JS.jsPDF; window.jspdf.jsPDF = function (...a) { doc = new O(...a); const t = doc.text.bind(doc); doc.text = (s, ...z) => { textos.push(...[].concat(s)); return t(s, ...z); }; return doc; }; LE.manual({ bajar: false }); const n = doc.getNumberOfPages(), todo = textos.join(" ");
  assert(n > 40 && n < 70, `${n} páginas`); assert(!RARO.test(todo)); LB.LISTA.forEach((l) => assert(todo.includes(l.t.split(" ")[0]))); LB.TEMAS.forEach((t) => t.norma.forEach(([p]) => assert(todo.includes(p), p))); igual((todo.match(/Laboratorio \d+\./g) || []).length, 27 * 3); // el índice, el tema y la respuesta
  console.log(`Láminas de empalmes: 27 laboratorios, ${laminas} láminas, ${planos} a escala, ${filas} conexiones y un manual de ${n} páginas.`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
