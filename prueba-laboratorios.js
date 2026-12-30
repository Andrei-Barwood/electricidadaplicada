/* Lo que debe cumplir cualquier colección de laboratorios (empalmes, tableros…). Lo usan sus pruebas: require("./prueba-laboratorios.js")(motor, datos) devuelve un resumen con las cuentas.
   No es una prueba por sí sola ni se publica. */
const assert = require("assert"), igual = assert.strictEqual, copia = (v) => JSON.parse(JSON.stringify(v));
const claves = (E, l, e) => [...new Set(E.revisar(l, e).filter((q) => q.tipo !== "falta" || q.clave === "sin-tierra").map((q) => q.clave))];
const pon = (E, l, e, k, v) => { if (E.esCaja(l)) { const [a, c] = k.split("."); e.ajustes[a] = { ...(e.ajustes[a] || {}), [c]: v }; } else e[k] = v; return e; };
function revisa(E, L, { cruces = true } = {}) {
  igual(L.LISTA.length, 27); igual(new Set(L.LISTA.map((l) => l.id)).size, 27); const n = { campos: 0, malas: 0, cables: 0, cruces: 0 };
  // Nueve temas con tres laboratorios: decidir, montar y encontrar la falla
  L.TEMAS.forEach((t, i) => { assert.deepStrictEqual(L.deTema(i).map((l) => l.modo), ["decide", "monta", "falla"], t.id); assert(t.norma.length >= 4 && t.materiales.length >= 3 && t.terreno.length >= 3, t.id); t.norma.forEach(([p, x]) => assert(/^(RIC N°\d\d|SAESA), /.test(p) && /\.$/.test(x), `${p}: ${x}`)); });
  L.LISTA.forEach((l) => {
    [l.t, l.historia, l.objetivo, l.cierre, l.lugar].forEach((t) => assert(t && t.length > 3, l.id)); const s = E.solucion(l);
    // La respuesta no deja observaciones; el punto de partida, sí. En los de falla aparecen justo las que se anuncian
    assert.deepStrictEqual(E.revisar(l, s).map((q) => q.t), [], l.id); assert(!E.listo(l, E.inicio(l)), l.id); if (l.modo === "falla") assert.deepStrictEqual(claves(E, l, E.inicio(l)).sort(), [...l.fallas].sort(), l.id);
    // Siguiendo las pistas se llega al final
    { const e = E.inicio(l); let v = 0, p; while ((p = E.siguiente(l, e)) && v++ < 160) { if (p.tipo === "quita") e.cables.splice(p.i, 1); else if (p.tipo === "cable") e.cables.push({ a: p.s.a, b: p.s.b, ...p.m }); else { igual(p.tipo, "campo", `${l.id}: se queda en ${p.obs && p.obs.t}`); pon(E, l, e, p.k, p.v); } } assert(!p, `${l.id} no termina: ${p && p.obs && p.obs.t}`); }
    // Cada opción se puede poner sin que nada se rompa, y toda observación dice qué, por qué y dónde está escrito
    E.campos(l).forEach((c) => {
      const ops = c.op ? c.op.map(([v]) => v) : c.si ? [true, false] : [c.min, (c.min + c.max) / 2, c.max]; igual(new Set(ops.map(String)).size, ops.length); assert(ops.length >= 2 && c.t, `${l.id}: ${c.t}`); n.campos += 1; let hay = 0;
      ops.forEach((v) => { const r = E.revisar(l, pon(E, l, copia(s), c.k, v)); r.forEach((q) => { assert(q.t && q.pasa && q.punto && !/undefined|NaN|null|Infinity|\$\{/.test(q.t + q.pasa + q.punto), `${l.id} ${c.k}=${v}: ${q.t} ${q.pasa}`); if (!E.esCaja(l)) assert(E.campos(l).some((z) => z.k === q.de), q.de); }); hay += r.length ? 1 : 0; }); n.malas += hay;
      if (c.op && (l.modo === "decide" || !E.esCaja(l)) && !(l.inicio && c.k in l.inicio)) assert(hay >= 1, `${l.id}: ninguna opción de «${c.t}» está mal`);
    });
    if (!E.esCaja(l)) return;
    // En una caja, quitar cualquier cable se nota. En las de montar, cruzar dos cualesquiera también
    s.cables.forEach((w, i) => { n.cables += 1; const e = copia(s); e.cables.splice(i, 1); assert(!E.listo(l, e), `${l.id} sin el cable ${w.a} a ${w.b}`); }); if (l.modo !== "monta" || !cruces) return; const o = E.hoja(l);
    s.cables.forEach((w, i) => s.cables.slice(i + 1).forEach((z, j) => { if (o.red(w.b) === o.red(z.b) || w.a === z.b || z.a === w.b) return; const e = copia(s); [e.cables[i].b, e.cables[i + 1 + j].b] = [z.b, w.b]; n.cruces += 1; assert(!E.listo(l, e), `${l.id}: ${w.a}→${z.b} y ${z.a}→${w.b}`); }));
  }); return n;
}

/* ---------- Láminas y manual ---------- */

const RARO = /undefined|NaN|null|Infinity|\[object/;
// Arma las láminas de los 27 y el manual. sinDiagramas: laboratorios que no llevan unilineal, porque son una inspección
async function laminas(E, LB, LE, { sinDiagramas = [], paginas = [40, 75] } = {}) {
  const fs = require("fs"), vm = require("vm"), JS = require("./vendor/jspdf.umd.min.js"); global.window = { jspdf: { ...JS } }; global.Ruteador = require("./ruteador.js"); const A = require("./laminas.js"), n = { laminas: 0, planos: 0, filas: 0, paginas: 0 };
  for (const l of LB.LISTA) {
    assert(LE.pasos(l).length >= 4, `${l.id}: faltan pasos`); assert(LE.proyecto(l, E.inicio(l)).falta, `${l.id}: exporta sin resolver`); const s = E.solucion(l), p = LE.proyecto(l, s); assert(!p.falta, `${l.id}: ${p.falta}`); assert(/^[a-z0-9-]+$/.test(p.archivo), p.archivo);
    // Toda práctica lleva unilineal, conexiones y conexionado
    const nombres = p.hojas.map((h) => h.nombre).join("|"); if (sinDiagramas.includes(l.id)) assert(/^Acta/.test(nombres)); else { [/Diagrama unilineal/, /Conexiones\./, /Tabla de conexionado/].forEach((r) => assert(r.test(nombres), `${l.id}: falta ${r}`)); igual(p.planilla.length, 1); n.filas += p.planilla[0].filas.length; }
    if (E.esCaja(l)) { igual(p.planilla[0].filas.length, E.hoja(l).sol.length); assert(p.planilla[0].filas.every((f) => f[9] === "Coincide"), `${l.id}: el conexionado no coincide`); }
    const x = await A.armar(p); n.laminas += x.laminas.length; n.planos += x.laminas.filter((z) => z.escala > 1).length; assert(String.fromCharCode(...x.pdf.slice(0, 5)) === "%PDF-");
    x.laminas.forEach((z) => [...(z.modelo || []), ...z.papel].forEach((t) => { if (t[0] === "texto") { assert(!RARO.test(t[2]), `${l.id}: ${t[2]}`); assert(t[5] >= 1.79, `${l.id}: letra de ${t[5]} mm en ${t[2]}`); } const v = JSON.stringify(t); assert(!/null/.test(v), `${l.id}, ${z.nombre}: ${v.slice(0, 160)}`); }));
    // Lo dibujado cabe en su ventana
    x.laminas.filter((z) => z.modelo && z.ventana).forEach((z) => { const [vx, vy, w, h] = z.ventana; z.modelo.filter(([q]) => q === "camino").forEach(([, , pts]) => pts.forEach(([a, b]) => assert(a >= vx - 1 && a <= vx + w + 1 && b >= vy - 1 && b <= vy + h + 1, `${l.id}, ${z.nombre}: se sale en ${a}, ${b}`))); });
  }
  // Manual: el título de cada laboratorio sale en el índice, en su tema y en las respuestas
  for (const f of ["vendor/fuente-formulas.js", "formulas.js", "memoria.js"]) vm.runInThisContext(fs.readFileSync(f, "utf8").replace(/^const (\w+) =/gm, "var $1 ="), { filename: f });
  let doc; const textos = [], O = JS.jsPDF; window.jspdf.jsPDF = function (...a) { doc = new O(...a); const t = doc.text.bind(doc); doc.text = (s, ...z) => { textos.push(...[].concat(s)); return t(s, ...z); }; return doc; }; LE.manual({ bajar: false }); n.paginas = doc.getNumberOfPages(); const todo = textos.join(" ");
  assert(n.paginas > paginas[0] && n.paginas < paginas[1], `${n.paginas} páginas`); assert(!RARO.test(todo), todo.match(RARO)); LB.TEMAS.forEach((t) => t.norma.forEach(([p]) => assert(todo.includes(p), p))); igual((todo.match(/Laboratorio \d+\./g) || []).length, 27 * 3); return n;
}
module.exports = Object.assign(revisa, { claves, pon, copia, laminas });
