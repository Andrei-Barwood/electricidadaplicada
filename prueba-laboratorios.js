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
module.exports = Object.assign(revisa, { claves, pon, copia });
