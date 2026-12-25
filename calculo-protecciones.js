/* Coordinación y selectividad de protecciones con las bandas de disparo normalizadas, sin depender de una marca.
   Corrientes en A y tiempos en s. Solo cálculo, sin página. */
const CalculoProtecciones = (() => {
  "use strict";

  const INF = Infinity, RAZON = 1.6; // razón de corrientes nominales con que los fabricantes dan por selectiva la zona de sobrecarga
  // Zona magnética: [no dispara hasta, dispara siempre desde], en veces la nominal o la regulación
  const MAGNETICO = { B: [3, 5], C: [5, 10], D: [10, 20], M: [10.4, 15.6], R: [8, 12] };
  /* Puntos de la zona térmica [veces, s]. B, C y D: IEC 60898-1, tabla 6. M: guardamotor clase 10, IEC 60947-4-1, tablas 2 y 3, con disparo
     magnético a 13 In ± 20 %. R: caja moldeada, IEC 60947-2, con forma típica entre los puntos que fija la norma. */
  function puntos(tipo, In) {
    const h = In > 63 ? 7200 : 3600, [m] = MAGNETICO[tipo];
    if (tipo === "M") return { min: [[1.05, 7200], [7.2, 4], [m, 4 * (7.2 / m) ** 2]], max: [[1.2, 7200], [1.5, 240], [7.2, 10]] };
    if (tipo === "R") return { min: [[1.05, 7200], [6, 3], [m, 3 * (6 / m) ** 2]], max: [[1.3, 7200], [6, 20]] };
    return { min: [[1.13, h], [2.55, 1], [m, 0.1]], max: [[1.45, h], [2.55, In > 32 ? 120 : 60]] };
  }
  const entre = (p, x) => { for (let i = 1; i < p.length; i++) if (x <= p[i][0]) { const [a, b] = p[i - 1], [c, d] = p[i], f = Math.log(x / a) / Math.log(c / a); return b * (d / b) ** f; } const [a, b] = p[p.length - 1]; return b * (a / x) ** 2; }; // después del último punto, I²t constante
  // Tiempo mínimo y máximo con que puede abrir una protección para la corriente I
  function banda(tipo, In, I) {
    const x = I / In, p = puntos(tipo, In), [a, b] = MAGNETICO[tipo];
    const min = x < p.min[0][0] ? INF : x >= a ? 0 : entre(p.min, x), max = x < p.max[0][0] ? INF : x >= b ? 0.1 : entre(p.max, x);
    return { min: Math.min(min, max), max }; // entre dos puntos de ensayo la recta de lo más rápido puede pasar a la de lo más lento
  }

  /* U aguas arriba y D aguas abajo: { tipo, In }. ik: mayor cortocircuito donde está D */
  function par(U, D, ik) {
    const Is = MAGNETICO[U.tipo][0] * U.In, fin = MAGNETICO[D.tipo][1] * D.In, razon = U.In / D.In; let desde = null, hasta = null;
    for (let i = 0, a = D.In, b = Math.min(Is, Math.max(ik, D.In * 2)); i <= 400; i++) { const I = a * (b / a) ** (i / 400), u = banda(U.tipo, U.In, I).min, d = banda(D.tipo, D.In, I).max; if (u !== INF && I < Is * 0.9999 && d > u * 1.0001) { if (desde === null) desde = I; hasta = I; } }
    const sobrecarga = desde === null ? "segura" : razon >= RAZON - 1e-9 ? "razon" : "no";
    const corto = ik <= Is ? "total" : Is >= fin - 1e-9 ? "parcial" : "limitada";
    return { razon, Is, fin, ik, cruce: desde === null ? null : [desde, hasta], sobrecarga, corto };
  }

  // Partida directa: Ia durante tp no debe disparar al guardamotor ni a la protección de cabecera
  function motor(In, k, tp, U, cargaU) {
    const Ia = k * In, propia = banda("M", In, Ia).min, total = Math.max(0, cargaU - In) + Ia, cabecera = U ? banda(U.tipo, U.In, total).min : INF;
    return { Ia, tpMax: propia, okPropia: tp < propia, total, tCabecera: cabecera, okCabecera: tp < cabecera };
  }

  /* ---------- Diferenciales ---------- */

  const NORMALES = [25, 40, 63, 80, 100, 125, 160, 200, 250];
  // IEC 61008-1, tabla 1, en s para 1, 2 y 5 veces la sensibilidad: corte máximo del tipo general y no operación mínima del tipo S
  const TIEMPOS = { general: [0.3, 0.15, 0.04], selectivo: [0.13, 0.06, 0.05] };
  const escalon = (l, x) => (x >= 5 ? l[2] : x >= 2 ? l[1] : l[0]);
  // Con el tipo S arriba, revisa desde su mitad de sensibilidad (bajo ella no opera) hasta 5 veces
  function vertical(arriba, abajo, selectivo) {
    if (arriba / abajo < 3 - 1e-9 || !selectivo) return { ok: false, filas: [] };
    const filas = [1, 2, 5].map((x) => { const I = x * arriba; return { I, abajo: escalon(TIEMPOS.general, I / abajo), arriba: escalon(TIEMPOS.selectivo, x) }; });
    return { ok: filas.every((f) => f.abajo < f.arriba), filas };
  }
  // circuitos: [{ id, nombre, origen, inArriba, in, fase, tres, sens, motor }]. Agrupa hasta `por` circuitos del mismo tablero y fase
  function agrupar(circuitos, por) {
    const g = new Map(); circuitos.forEach((c, i) => { const k = c.motor || por < 2 ? `solo${i}` : [c.origen, c.sens, c.tres ? "3F" : c.fase || "F"].join("|"); if (!g.has(k)) g.set(k, []); g.get(k).push(c); });
    const l = [...g.values()].flatMap((v) => Array.from({ length: Math.ceil(v.length / por) }, (_, i) => v.slice(i * por, (i + 1) * por)));
    if (l.length === 1 && l[0].length > 1) l.push(l[0].splice(Math.ceil(l[0].length / 2))); // uno solo no puede abarcar toda la instalación
    return l.map((c, i) => { const suma = c.reduce((s, x) => s + x.in, 0), pide = Math.min(suma, c[0].inArriba || INF), In = NORMALES.find((x) => x >= pide - 1e-9) || null; return { nombre: `ID${i + 1}`, circuitos: c, suma, pide, In, sens: c[0].sens, polos: c[0].tres ? 4 : 2, todo: c.length > 1 && c.length === circuitos.length, ok: Boolean(In) && c.length <= 3 && !(c.length > 1 && c.length === circuitos.length) }; });
  }

  /* ---------- Proyecto completo ---------- */

  const NUEVO = { partida: 7, tp: 2, servicio: 1.15, agrupar: 3, general: "S" };
  const troncal = (t) => t.tipo === "alimentador" || t.tipo === "sub";
  // fallas: salida de CalculoCortocircuito.evaluar. dif: diferenciales elegidos en puesta a tierra
  function evaluar(fallas, g, dif = {}, neutro = "lineal") {
    const e = { ...NUEVO, ...g }, f = new Map(fallas.filas.filter((x) => !x.error).map((x) => [x.q.t.id, x])), prot = (x) => ({ id: x.q.t.id, nombre: x.q.t.nombre, tipo: x.curva, In: x.q.t.in || x.q.t.i }), filas = [], motores = [], circuitos = [], avisos = [];
    f.forEach((x) => {
      const { t } = x.q, minimo = t.tipo === "motor" && !t.in ? 0 : t.tipo === "iluminacion" || t.tipo === "enchufes" ? t.i / 0.9 : t.idis; if (t.in && t.in < minimo - 0.05) avisos.push([`${t.nombre}: la protección de ${t.in} A es menor que los ${minimo.toFixed(1).replace(".", ",")} A que necesita.`, "RIC N°03, 5.2.2"]);
      if (t.tipo === "alimentador") return; const a = f.get(t.tipo === "sub" ? "general" : x.q.padre); if (!a) return;
      const U = prot(a), D = prot(x), r = par(U, D, x.iMax); filas.push({ x, U, D, ...r });
      if (t.tipo === "motor" && !t.in) { const m = motor(t.i, +e.partida || 7, +e.tp || 2, U, a.q.t.i); motores.push({ t, U, ...m, limite: (+e.servicio || 1.15) * t.i }); }
      if (!troncal(t)) { const s = dif[t.id] || "30"; if (s !== "no") circuitos.push({ id: t.id, nombre: t.nombre, origen: a.q.t.nombre, inArriba: U.In, in: t.in || t.i, fase: t.fase, tres: t.tres, sens: +s, motor: t.tipo === "motor" }); else if (t.tipo === "iluminacion" || t.tipo === "enchufes") avisos.push([`${t.nombre}: los circuitos de alumbrado llevan diferencial de 30 mA o menos.`, "RIC N°10, 5.1.3.5"]); }
    });
    const grupos = agrupar(circuitos, Math.min(3, Math.max(1, +e.agrupar || 3))), v = e.general === "no" ? null : vertical(300, 30, e.general === "S"), clase = neutro === "lineal" ? "AC" : "A";
    filas.filter((r) => r.sobrecarga === "no").forEach((r) => avisos.push([`${r.D.nombre}: la razón con ${r.U.nombre} es ${r.razon.toFixed(2).replace(".", ",")}, menor que 1,6, y ambas pueden abrir ante una sobrecarga.`, "RIC N°10, 5.1.4.2"]));
    filas.filter((r) => r.corto === "limitada").forEach((r) => avisos.push([`${r.D.nombre}: su zona magnética se traslapa con la de ${r.U.nombre} desde ${Math.round(r.Is)} A.`, "RIC N°10, 5.1.4.2"]));
    motores.forEach((m) => { if (!m.okPropia) avisos.push([`${m.t.nombre}: la partida dura más de lo que admite el guardamotor, ${m.tpMax.toFixed(1).replace(".", ",")} s.`, "RIC N°07, 5.6.2.1"]); if (!m.okCabecera) avisos.push([`${m.t.nombre}: su partida puede abrir la protección de ${m.U.nombre}.`, "RIC N°07, 5.6.2.2"]); });
    grupos.filter((q) => q.todo).forEach(() => avisos.push(["Un solo diferencial no puede dejar sin servicio a toda la instalación: separa los circuitos en dos o más.", "RIC N°10, 5.1.3.7"]));
    if (v && !v.ok) avisos.push(["El diferencial general instantáneo no es selectivo con los de 30 mA: se requiere uno tipo S.", "RIC N°05, 8.7.6.9"]);
    const general = f.get("general"), peor = Math.min(INF, ...filas.map((r) => r.razon));
    return { e, filas, motores, grupos, vertical: v, clase, avisos, general: general && prot(general), peor };
  }
  // Nominal normalizada más chica para que la cabecera guarde la razón de 1,6 con todo lo que alimenta
  const cabecera = (filas, id, serie, minimo = 0) => { const h = filas.filter((r) => r.U.id === id); return h.length ? serie.find((s) => s >= Math.max(minimo, RAZON * Math.max(...h.map((r) => r.D.In))) - 1e-9) || null : null; };
  // Puntos para dibujar una banda entre dos corrientes
  const serie = (p, a, b, k = 160) => Array.from({ length: k + 1 }, (_, i) => { const I = a * (b / a) ** (i / k); return { I, ...banda(p.tipo, p.In, I) }; });

  return { RAZON, MAGNETICO, TIEMPOS, NUEVO, banda, par, motor, vertical, agrupar, evaluar, cabecera, serie };
})();
if (typeof module !== "undefined") module.exports = CalculoProtecciones;
