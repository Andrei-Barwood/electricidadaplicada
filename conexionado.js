/* Tabla de conexionado: compara lo que está cableado con lo que pide el plano, conductor por conductor. Solo cálculo, sin página.
   plan y real son listas de { a, b, papel, mat }: a y b, los bornes; papel, la función del conductor, y mat, su material. internos son los pares de
   bornes que un aparato ya trae unidos por dentro, como los de una barra. El orden del plano es el orden en que conviene cablear.
   Si real es null no hay nada cableado que comparar: la tabla sale lista para marcarla en terreno. */
const Conexionado = (() => {
  "use strict";

  const ESTADOS = { si: ["Coincide", "COINCIDE"], otro: ["Otro conductor", "EQUIVALE"], igual: ["Equivale", "EQUIVALE"], falta: ["Falta", "REVISAR"], fuera: ["Fuera del plano", "REVISAR"], pend: ["Por marcar", "TEXTOS"] };
  const nodos = (pares) => { const p = new Map(), raiz = (n) => { while (p.has(n)) n = p.get(n); return n; }; pares.forEach(([a, b]) => { const x = raiz(a), y = raiz(b); if (x !== y) p.set(x, y); }); return raiz; };
  const lista = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : `${l[0]}`);

  function comparar({ plan, real, internos = [] }) {
    if (!real) return { filas: plan.map((w, i) => ({ orden: i + 1, a: w.a, b: w.b, papel: w.papel, plan: w.mat || "", cable: "", real: "", estado: "pend", nota: "" })), cuenta: { pend: plan.length }, plan: plan.length, real: 0 };
    const interno = nodos(internos), par = (w) => [w.a, w.b].sort().join(" "), casi = (w) => [interno(w.a), interno(w.b)].sort().join(" "), usados = new Set(), filas = [];
    const toma = (clave, w) => { const i = real.findIndex((q, j) => !usados.has(j) && clave(q) === clave(w)); if (i >= 0) usados.add(i); return i; }, exactos = plan.map((w) => toma(par, w)), cercanos = plan.map((w, i) => (exactos[i] < 0 ? toma(casi, w) : -1));
    // Camino de cables tendidos entre dos bornes, contando lo que las barras unen por dentro
    const vecinos = new Map(), une = (a, b, n) => { [[a, b], [b, a]].forEach(([x, y]) => { if (!vecinos.has(x)) vecinos.set(x, []); vecinos.get(x).push([y, n]); }); }; real.forEach((w, i) => une(interno(w.a), interno(w.b), i + 1));
    const camino = (a, b) => { const de = interno(a), hasta = interno(b), viene = new Map([[de, null]]), cola = [de]; while (cola.length) { const n = cola.shift(); if (n === hasta) { const l = []; for (let k = n; viene.get(k); k = viene.get(k)[0]) l.push(viene.get(k)[1]); return l.sort((x, y) => x - y); } (vecinos.get(n) || []).forEach(([m, c]) => { if (!viene.has(m)) { viene.set(m, [n, c]); cola.push(m); } }); } return null; };
    plan.forEach((w, i) => {
      const n = exactos[i] >= 0 ? exactos[i] : cercanos[i], q = real[n]; let estado = "falta", nota = "";
      if (q) { const material = (w.mat || "") === (q.mat || ""); estado = !material ? "otro" : exactos[i] >= 0 ? "si" : "igual"; nota = [exactos[i] < 0 ? "En otro borne de la misma barra" : "", material ? "" : "Cambia el conductor"].filter(Boolean).join(". "); }
      else { const l = camino(w.a, w.b); if (l) { estado = "igual"; nota = l.length ? `Mismo punto, por ${l.length > 1 ? "los cables" : "el cable"} ${lista(l)}` : "Unidos por la barra"; } }
      filas.push({ orden: i + 1, a: w.a, b: w.b, papel: w.papel, plan: w.mat || "", cable: q ? n + 1 : "", real: q ? q.mat || "" : "", estado, nota });
    });
    const planeado = nodos([...internos, ...plan.map((w) => [w.a, w.b])]);
    real.forEach((w, i) => { if (usados.has(i)) return; const igual = planeado(w.a) === planeado(w.b); filas.push({ orden: "", a: w.a, b: w.b, papel: w.papel, plan: "", cable: i + 1, real: w.mat || "", estado: igual ? "igual" : "fuera", nota: igual ? "Une un punto que el plano ya une por otro lado" : "El plano no une estos bornes" }); });
    const cuenta = Object.fromEntries(Object.keys(ESTADOS).map((k) => [k, filas.filter((f) => f.estado === k).length])); return { filas, cuenta, plan: plan.length, real: real.length };
  }

  const COLS = [["Orden", 13, true], ["Desde", 62], ["Borne", 24], ["Hasta", 62], ["Borne", 24], ["Función", 22], ["Según el plano", 48], ["Conectado", 48], ["Cable N°", 14, true], ["Coincidencia", 27], ["Observación", 48]];
  function resumen(r) {
    if (r.cuenta.pend) return `${r.plan} conexiones en el plano. Marca cada una cuando esté conectada y revisada en terreno.`;
    const c = r.cuenta, bien = c.si + c.igual + c.otro, partes = [[c.si, "coincide", "coinciden"], [c.igual, "equivale", "equivalen"], [c.otro, "va con otro conductor", "van con otro conductor"], [c.falta, "falta", "faltan"], [c.fuera, "está fuera del plano", "están fuera del plano"]].filter(([n]) => n).map(([n, u, v]) => `${n} ${n === 1 ? u : v}`);
    return `${r.plan} conexiones en el plano y ${r.real} ${r.real === 1 ? "cable tendido" : "cables tendidos"}: ${lista(partes)}.${!c.falta && !c.fuera && bien ? " El conexionado corresponde a la planimetría." : ""}`;
  }
  // borne(id) devuelve [aparato, borne]; papel(clave), el nombre de la función
  const celdas = (r, borne, papel) => r.filas.map((f) => [f.orden, ...borne(f.a), ...borne(f.b), papel(f.papel), f.plan, f.real, f.cable, ESTADOS[f.estado][0], f.nota]);
  function tabla(r, { titulo = "Tabla de conexionado", borne, papel }) { const l = celdas(r, borne, papel); return { titulo, cols: COLS, letra: 2.2, filas: [{ ancha: resumen(r) }, ...l.map((c, i) => c.map((v, j) => (j === 9 ? { t: v, capa: ESTADOS[r.filas[i].estado][1] } : v)))] }; }
  function hoja(r, { titulo = "Conexionado", borne, papel }) { return { nombre: titulo, nota: resumen(r), cols: COLS, filas: celdas(r, borne, papel), estados: { col: 9, tonos: Object.fromEntries(Object.values(ESTADOS).map(([t, k]) => [t, k])) } }; }
  return { comparar, resumen, tabla, hoja, ESTADOS };
})();
if (typeof module !== "undefined") module.exports = Conexionado;
