/* Verificación inicial según el RIC N°19: inspección, ensayos por tablero y criterios de aceptación. Solo cálculo, sin página. */
const CalculoVerificacion = (() => {
  "use strict";

  const num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec }), VN = 220;
  // Secciones 6.2 y 6.3: [punto, texto, frase de ayuda]
  const INSPECCION = [
    ["6.2.1", "El proyecto cumple el reglamento y sus pliegos"], ["6.2.2", "Lo ejecutado coincide con lo declarado en el proyecto"], ["6.2.3", "Materiales y equipos bien elegidos e instalados"], ["6.2.4", "Materiales y equipos con certificación o autorización"], ["6.2.5", "Fichas técnicas e instrucciones coherentes con lo instalado"], ["6.2.6", "Sin daños ni riesgos visibles"],
    ["6.3.1", "Protección contra choques eléctricos y distancias de seguridad"], ["6.3.2", "Barreras cortafuego, sellos y protección térmica"], ["6.3.3", "Conductores según corriente, caída de tensión y puesta a tierra"], ["6.3.4", "Protecciones y control bien elegidos, instalados y regulados"], ["6.3.5", "Seccionamiento y mando presentes e instalados"], ["6.3.6", "Equipos apropiados al ambiente: clima, polvo, sol"], ["6.3.7", "Neutro, tierra y fases identificados por color"], ["6.3.8", "Seccionamiento de fases y neutro con los polos que corresponden"], ["6.3.9", "Rotulado, diagrama unilineal y señalética en su lugar"], ["6.3.10", "Circuitos, protecciones, bornes y barras identificados"], ["6.3.11", "Conexiones firmes, aisladas y con sus terminales"], ["6.3.12", "Conductores de protección y equipotenciales instalados"], ["6.3.13", "Emergencia y respaldo operativos y señalizados"], ["6.3.14", "Canalizaciones bien emplazadas y fijadas"], ["6.3.15", "Accesos cómodos para operar y mantener"],
  ];
  const GENERALES = [["fases", "Orden de las fases", "7.9.1"], ["func", "Funcionamiento de equipos, mandos y enclavamientos", "7.11.1"], ["disp", "Funcionamiento de los dispositivos de protección", "7.11.2"]];
  const ETAPAS = { tableros: "Tableros", protecciones: "Protecciones", canalizaciones: "Canalizaciones", continuidad: "Ensayo de continuidad", aislamiento: "Ensayo de aislamiento", lazo: "Impedancia de lazo", diferencial: "Ensayo de diferenciales", tierra: "Puesta a tierra", iluminacion: "Iluminación", otra: "Otra" };

  // Tabla 19.2.1, 220 V: impedancia máxima del lazo por corriente nominal y curva
  const TABLA = { 2: [22, 11, 5.5], 4: [11, 5.5, 2.8], 6: [7.3, 3.65, 1.83], 10: [4.4, 2.2, 1.1], 16: [2.8, 1.4, 0.7], 20: [2.2, 1.1, 0.55], 25: [1.8, 0.9, 0.45], 32: [1.4, 0.7, 0.34], 35: [1.3, 0.65, 0.31], 40: [1.1, 0.55, 0.27], 50: [0.9, 0.45, 0.22], 63: [0.7, 0.35, 0.17] }, VECES = { B: 5, C: 10, D: 20, M: 13, R: 10 };
  const zMax = (curva, In) => { const k = "BCD".indexOf(curva); if (k >= 0 && TABLA[In]) return TABLA[In][k]; const z = VN / (VECES[curva] * In), d = z < 0.1 ? 1000 : 100; return Math.floor(z * d) / d; }; // bajo 0,1 ohm, tres decimales: con dos, un alimentador grande se rechazaba por redondeo
  const LAZO_TT = 80; // anexo 19.2 y 7.6.6.4
  // Tiempos máximos de los diferenciales, en ms: a la corriente asignada (IEC 61008-1)
  const T_DIF = { general: [0, 300], S: [130, 500] };
  const puesto = (v) => v !== "" && v !== undefined && v !== null;

  /* c: { In, curva, dif: "no" | "30" | "300", doble, zCalc }. Dice si el lazo sirve y por qué camino */
  function lazo(c, z, esquema) {
    const tabla = zMax(c.curva, c.In);
    if (esquema === "TT") return { max: LAZO_TT, ok: z < LAZO_TT, via: "Esquema TT" };
    if (z <= tabla) return { max: tabla, ok: true, via: "Tabla 19.2.1" };
    if (c.doble && z <= LAZO_TT) return { max: LAZO_TT, ok: true, via: "Doble diferencial, 7.6.6.4" };
    return { max: c.doble ? LAZO_TT : tabla, ok: false, via: c.doble ? "Doble diferencial, 7.6.6.4" : "Tabla 19.2.1" };
  }

  const NUEVO = { inst: { nombre: "", clase: "", licencia: "", fecha: "", equipo: "", serie: "", calibracion: "" }, insp: {}, circ: {}, dif: {}, gen: { ra: "" }, ilum: {}, dps: "", esquema: "", propios: [] };

  /* d: { circuitos: [{ id, nombre, tablero, In, curva, dif, doble, peCalc, zCalc, caida, poder }], difs: [{ id, nombre, In, sens, tipoS }], tierra: { max, calc, punto }, recintos: [{ id, nombre, em, calc }], tri, esquema, fotos: [etapa] } */
  function evaluar(e, d) {
    const fallas = [], faltan = [], esquema = e.esquema || d.esquema || "TN", R = "RIC N°19"; let total = 0, hechos = 0;
    const marca = (estado, texto, punto, pide) => { total += 1; if (estado === "pend") { if (pide) faltan.push([pide, punto]); } else hechos += 1; if (estado === "no") fallas.push([texto, `${R}, ${punto}`]); return estado; };
    const inspeccion = INSPECCION.map(([p, t]) => { const q = e.insp[p] || {}; return { p, t, v: q.v || "", n: q.n || "", estado: marca(!q.v ? "pend" : q.v === "no" ? "no" : "ok", `${t}: no cumple${q.n ? `. ${q.n}` : ""}.`, p) }; }), sinMirar = inspeccion.filter((q) => q.estado === "pend").length; if (sinMirar) faltan.push([`Inspección: ${sinMirar === 1 ? "un punto" : `${sinMirar} puntos`} sin revisar.`, "sección 6"]);
    const aisMin = e.dps ? 1 : 0.5;
    const circuitos = d.circuitos.map((c) => {
      const m = e.circ[c.id] || {}, v = {}, n = c.nombre;
      v.pe = { estado: marca(!puesto(m.pe) ? "pend" : "ok", "", "7.2.2.1"), ojo: puesto(m.pe) && c.peCalc ? +m.pe > 2 * c.peCalc + 0.2 : false };
      v.ais = { min: aisMin, estado: marca(!puesto(m.ais) ? "pend" : +m.ais >= aisMin ? "ok" : "no", `${n}: aislamiento de ${num(m.ais, 2)} MΩ, bajo ${num(aisMin)} MΩ.`, e.dps ? "7.3.6" : "tabla 19.1") };
      // Con el cálculo disponible, basta la continuidad del conductor de protección (nota de 7.6.6.3)
      const calc = !puesto(m.zs) && esquema !== "TT" && c.zCalc && puesto(m.pe) && !v.pe.ojo, z = puesto(m.zs) ? +m.zs : calc ? c.zCalc : null, l = lazo(c, z === null ? Infinity : z, esquema);
      v.zs = { z, calc: Boolean(calc), max: l.max, tabla: zMax(c.curva, c.In), via: z === null ? "" : l.via, ipcc: z ? (1.06 * VN) / z : null, estado: marca(z === null ? "pend" : l.ok ? "ok" : "no", `${n}: lazo de ${num(z || 0, 2)} Ω${calc ? " por cálculo" : ""}, sobre ${num(l.max, 2)} Ω.`, esquema === "TT" ? "anexo 19.2" : "tabla 19.2.1") };
      if (v.zs.ipcc && c.poder && v.zs.ipcc / 1000 > c.poder) { v.zs.corte = true; fallas.push([`${n}: la corriente de falla prevista, ${num(v.zs.ipcc / 1000, 1)} kA, supera el poder de corte de ${num(c.poder)} kA.`, `${R}, anexo 19.2`]); }
      const cv = puesto(m.caida) ? +m.caida : c.caida || null; v.caida = { v: cv, calc: !puesto(m.caida) && cv !== null, estado: marca(cv === null ? "pend" : cv <= 3 + 1e-9 ? "ok" : "no", `${n}: caída de tensión de ${num(cv || 0, 2)} %, sobre 3 %.`, "7.10.1") };
      v.pol = { estado: marca(!m.pol ? "pend" : m.pol === "si" ? "ok" : "no", `${n}: polaridad invertida o neutro con corte unipolar.`, "7.8.1") };
      return { ...c, m, v, falla: Object.values(v).some((q) => q.estado === "no"), listo: Object.values(v).every((q) => q.estado !== "pend") };
    });
    const pend = circuitos.filter((c) => !c.listo).length; if (pend) faltan.push([`Ensayos: ${pend === 1 ? "un circuito" : `${pend} circuitos`} con medidas pendientes.`, "sección 7"]); if (!circuitos.length) faltan.push(["Agrega los circuitos del tablero.", "sección 7"]);
    circuitos.filter((c) => c.v.pe.ojo && !puesto(c.m.zs)).forEach((c) => faltan.push([`${c.nombre}: la continuidad marca ${num(c.m.pe, 2)} Ω y por cálculo serían ${num(c.peCalc, 2)} Ω. Revisa las uniones.`, "7.2"]));
    const difs = d.difs.map((q) => {
      const m = e.dif[q.id] || {}, [a, b] = T_DIF[q.tipoS ? "S" : "general"], i = puesto(m.i) ? +m.i : null, t = puesto(m.t) ? +m.t : null;
      const okI = i === null ? null : i > 0 && i <= q.sens, okT = t === null ? null : t >= a && t <= b, bajo = i !== null && i <= q.sens / 2;
      return { ...q, m, min: a, max: b, i: marca(okI === null ? "pend" : okI && !bajo ? "ok" : "no", okI ? `${q.nombre}: abre con ${num(i)} mA, bajo la mitad de su sensibilidad, y dará cortes sin causa.` : `${q.nombre}: abre con ${num(i || 0)} mA, sobre los ${q.sens} mA asignados.`, "anexo 19.3"), t: marca(okT === null ? "pend" : okT ? "ok" : "no", `${q.nombre}: abre en ${num(t || 0, 0)} ms y debe hacerlo ${a ? `entre ${a} y ${b}` : `antes de ${b}`} ms.`, "7.6.7") };
    }); const dp = difs.filter((q) => q.i === "pend" || q.t === "pend").length; if (dp) faltan.push([`Diferenciales: ${dp === 1 ? "uno" : dp} sin ensayar.`, "7.6.7"]);
    const ra = puesto(e.gen.ra) ? +e.gen.ra : null, tierra = { v: ra, max: d.tierra.max, calc: d.tierra.calc || null, punto: d.tierra.punto, estado: marca(ra === null ? "pend" : ra <= d.tierra.max ? "ok" : "no", `Puesta a tierra de ${num(ra || 0)} Ω, sobre ${num(d.tierra.max)} Ω.`, "7.6.5", "Mide la resistencia de la puesta a tierra.") };
    const generales = GENERALES.filter(([k]) => k !== "fases" || d.tri).map(([k, t, p]) => { const v = e.gen[k] || ""; return { k, t, p, v, estado: marca(!v ? "pend" : v === "no" ? "no" : "ok", `${t}: no cumple.`, p, `${t}: sin comprobar.`) }; });
    const recintos = (d.recintos || []).map((q) => { const v = puesto(e.ilum[q.id]) ? +e.ilum[q.id] : null; return { ...q, v, estado: marca(v === null ? "pend" : v >= q.em ? "ok" : "no", `${q.nombre}: ${num(v || 0, 0)} lux medidos y se piden ${num(q.em, 0)}.`, "7.1.3.11", `${q.nombre}: mide la iluminancia.`) }; });
    // Informe fotográfico: etapas de la obra y cada ensayo con resultados (8.1.2.3)
    const f = new Set(d.fotos || []), pide = ["tableros", "protecciones", "canalizaciones"]; if (circuitos.some((c) => puesto(c.m.pe))) pide.push("continuidad"); if (circuitos.some((c) => puesto(c.m.ais))) pide.push("aislamiento"); if (circuitos.some((c) => puesto(c.m.zs))) pide.push("lazo"); if (difs.some((q) => puesto(q.m.i) || puesto(q.m.t))) pide.push("diferencial"); if (ra !== null) pide.push("tierra"); if (recintos.some((q) => q.v !== null)) pide.push("iluminacion");
    const sinFoto = pide.filter((k) => !f.has(k)); total += pide.length; hechos += pide.length - sinFoto.length; if (sinFoto.length) faltan.push([`Fotos: ${sinFoto.map((k) => ETAPAS[k].toLowerCase()).join(", ")}.`, "8.1.2.3"]);
    ["nombre", "licencia", "fecha", "equipo"].forEach((k) => { total += 1; if (e.inst[k]) hechos += 1; }); if (!e.inst.nombre || !e.inst.licencia) faltan.push(["Identifica al instalador autorizado y su licencia.", "5.4"]); if (!e.inst.equipo) faltan.push(["Identifica el instrumento de medida.", "7.1.2"]);
    // Lecturas traídas del simulador de ejecución: sirven para practicar el informe, nunca para declarar
    if (e.practica) faltan.unshift([`Las medidas son de práctica, simuladas en «${e.practica.obra}». No acreditan nada: reemplázalas por las de terreno.`, "8.1.2"]);
    return { esquema, aisMin, inspeccion, circuitos, difs, tierra, generales, recintos, sinFoto, fallas, faltan, total, hechos, practica: e.practica || null, conforme: !e.practica && !fallas.length && hechos === total, tableros: [...new Set(circuitos.map((c) => c.tablero))] };
  }

  return { INSPECCION, GENERALES, ETAPAS, TABLA, VECES, NUEVO, LAZO_TT, VN, zMax, lazo, evaluar, num };
})();
if (typeof module !== "undefined") module.exports = CalculoVerificacion;
