/* Base común de los laboratorios de los pliegos RIC. Solo cálculo, sin página. Cada pliego trae sus escenas y sus cajas (calculo-empalmes.js, calculo-ric02.js…), y esto las hace andar.
   Una escena es { campos(caso), revisar(estado, caso) } y su estado, { campo: valor }. Una caja es una función que arma una hoja de calculo-hojas.js, y su estado, { cables, ajustes }.
   Un campo es { k, t: nombre, op: [[valor, texto]] | si: true | min, max, paso, u }. Una observación es { tipo, clave, t: qué, pasa: qué provoca, punto: dónde está escrito, de: campo }.
   A una hoja se le puede agregar fuentes (bornes con tensión), puentes (pares unidos por dentro, como los de un medidor) y sueltos (tramos que no cambian el funcionamiento, como la tierra). */
const CalculoLaboratorios = (() => {
  "use strict";

  const H = typeof module !== "undefined" ? require("./calculo-hojas.js") : CalculoHojas, { num, b } = H;
  const puesto = (v) => v !== undefined && v !== null && v !== "", entre = (v, a, z) => Math.min(z, Math.max(a, v)), listado = (l) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}` : `${l[0]}`), copia = (v) => JSON.parse(JSON.stringify(v));

  /* ---------- Para escribir escenas ---------- */

  // Anota lo que falta y lo que está mal, campo por campo
  function cuaderno(campos, e) {
    const l = [], mal = (clave, de, t, pasa, punto, tipo = "mal") => l.push({ tipo, clave, de, t, pasa, punto });
    campos.forEach((c) => { if (!c.libre && !puesto(e[c.k])) l.push({ tipo: "falta", clave: "falta", de: c.k, t: `Falta ${c.falta || `elegir: ${c.t[0].toLowerCase()}${c.t.slice(1)}`}.`, pasa: "", punto: c.punto || "" }); });
    return { l, mal, hay: (...k) => k.every((x) => puesto(e[x])) };
  }
  // Visitas: varios lugares, y en cada uno se decide sí o no y se da el motivo. caso.casos = [{ t, ve: [lo que se ve], motivo, pasa, pista, punto }]; el motivo "bien" es el sí
  function visita(motivos, { si = "Conectar", no = "No conectar", negaste = "se puede conectar y lo rechazaste", aceptaste = "lo conectaste y no se podía" } = {}) {
    const E = {
      campos: (k) => k.casos.flatMap((c, i) => [{ k: `d${i}`, t: c.t, op: [["si", si], ["no", no]], caso: i, falta: `decidir qué hacer con ${H.minus(c.t)}` }, { k: `m${i}`, t: "Por qué", op: motivos, caso: i, falta: `dar el motivo para ${H.minus(c.t)}` }]),
      revisar(e, k) { const { l, mal, hay } = cuaderno(E.campos(k), e); k.casos.forEach((c, i) => { const va = c.motivo === "bien"; if (hay(`d${i}`) && (e[`d${i}`] === "si") !== va) mal("decision", `d${i}`, `${c.t}: ${va ? negaste : aceptaste}.`, c.pasa, c.punto); else if (hay(`d${i}`, `m${i}`) && e[`m${i}`] !== c.motivo) mal("motivo", `m${i}`, `${c.t}: la decisión es correcta, pero el motivo es otro.`, c.pista, c.punto); }); return l; },
      motivos, si, no,
    }; return E;
  }

  /* ---------- Para escribir cajas ---------- */

  const filaB = (l, s, paso) => l.map(([k, p, n], i) => b(k, (i - (l.length - 1) / 2) * paso, s, p, n)); // bornes en fila: [clave, papel, letrero]
  const malo = (clave, t, pasa, punto) => ({ clave, t, pasa, punto }), campo = (k, t, opciones, bien, valida) => ({ k, t, opciones, bien, valida }), anota = (l) => (clave, t, pasa, punto) => { if (!l.some((q) => q.clave === clave && q.t === t)) l.push({ clave, t, pasa, punto, etapa: "fuerza" }); };
  const cierra = (o, sin = []) => o.comps.filter((c) => c.corta && !sin.includes(c.id)).flatMap((c) => c.polos.map(([p, q]) => [`${c.id}.${p}`, `${c.id}.${q}`])), TRAMO = (nombre, c, s, pe = s) => ({ nombre, c, s, pe, metodo: "A1", smin: 0, pide: 0 }), ETAPAS = [["ajustes", "Selección"], ["fuerza", "Conexiones"]];

  /* ---------- Un pliego ---------- */

  // medidor(o, cables) dice qué marcaría el instrumento de la caja, o null. mudas: claves de falla con las que la caja no llega a funcionar
  function motor({ ESCENAS, CAJAS, medidor = () => null, mudas = ["corto", "sin-tension"] }) {
    const guarda = new WeakMap(), hoja = (lab) => { if (!guarda.has(lab)) guarda.set(lab, CAJAS[lab.escena]({ id: lab.id, ...lab.caso })); return guarda.get(lab); }, esCaja = (lab) => Boolean(CAJAS[lab.escena]);
    function revisar(lab, e) {
      if (!esCaja(lab)) return ESCENAS[lab.escena].revisar(e, lab.caso);
      const o = hoja(lab), cables = e.cables || [], r = H.revisar(o, { ...H.nuevo(), ...e, cables, ajustes: e.ajustes || {} }), junto = o.prueba(o, cables, e.ajustes || {}), anda = !junto.some((q) => mudas.includes(q.clave)), sueltos = o.sueltos || []; let obs = r.obs, pend = r.pend;
      // Si la caja ya da tensión, se la juzga por cómo funciona y no cable por cable. Lo que no cambia el funcionamiento, como las tierras, se pide aparte
      if (anda && junto.length) { const suelta = (q) => q.tipo === "falta" && q.clave === "cable" && !pend.some((s) => sueltos.includes(s.tramo) && q.t === `Falta unir ${H.delBorne(o, s.a)} con ${H.delBorne(o, s.b)}.`); obs = [...junto.map((q) => ({ tipo: "mal", ...q, refs: r.culpables })), ...obs.filter((q) => (q.tipo !== "mal" || q.clave === "secuencia" || (o.propias || []).includes(q.clave)) && !suelta(q))]; }
      return Object.assign([...obs], { pend, culpables: r.culpables, anda });
    }
    const campos = (lab) => (esCaja(lab) ? hoja(lab).ajustes.flatMap((a) => a.campos.map((c) => ({ k: `${a.id}.${c.k}`, t: `${a.nombre}: ${H.minus(c.t)}`, op: c.opciones, pieza: a.id }))) : ESCENAS[lab.escena].campos(lab.caso));
    // La respuesta completa de un laboratorio
    function solucion(lab) { if (!esCaja(lab)) return { ...lab.bien }; const c = H.correcto(hoja(lab)); return { cables: c.cables, ajustes: c.ajustes }; }
    // Cómo parte cada laboratorio: decidir (cables puestos, sin elegir), montar (elegido, sin cables) o encontrar la falla (todo puesto, con errores)
    function inicio(lab) { if (!esCaja(lab)) return copia(lab.inicio || {}); const s = copia(solucion(lab)); if (lab.modo === "decide") return { cables: s.cables, ajustes: {} }; if (lab.modo === "monta") return { cables: [], ajustes: s.ajustes }; lab.dana(s, hoja(lab)); return s; }
    const listo = (lab, e) => !revisar(lab, e).length;
    // El primer paso que falta: un campo por poner, un error por corregir o un cable por tender
    function siguiente(lab, e) {
      const obs = revisar(lab, e); if (!obs.length) return null;
      if (!esCaja(lab)) { const difiere = (k) => String(e[k]) !== String(lab.bien[k]), q = obs.find((z) => z.tipo !== "falta" && difiere(z.de)) || obs.find((z) => difiere(z.de)), k = q ? q.de : Object.keys(lab.bien).find(difiere); return { tipo: "campo", k, v: lab.bien[k], obs: q || obs[0] }; }
      const o = hoja(lab); if (obs.culpables && obs.culpables.length) return { tipo: "quita", i: obs.culpables[0], obs: obs.find((z) => z.tipo === "mal") || obs[0] };
      const a = o.ajustes.flatMap((z) => z.campos.map((c) => ({ z, c }))).find(({ z, c }) => { const v = (e.ajustes[z.id] || {})[c.k]; return !puesto(v) || (c.valida && c.valida(v)); }); if (a) return { tipo: "campo", k: `${a.z.id}.${a.c.k}`, v: a.c.bien, obs: obs[0] };
      const s = obs.pend[0]; return s ? { tipo: "cable", s, m: H.material(o, s), obs: obs[0] } : { tipo: "mira", obs: obs[0] };
    }
    return { ESCENAS, CAJAS, hoja, esCaja, revisar, campos, solucion, inicio, listo, siguiente, medidor: (lab, e) => (esCaja(lab) ? medidor(hoja(lab), e.cables || [], lab, e) : null), puesto, H, num };
  }

  // Los tres pasos de cada tema, y cómo se echa a perder una caja ya cableada: sacar un cable, o cambiarlo de lugar
  const MODOS = { decide: "Decidir", monta: "Montar", falla: "Encontrar la falla" }, sacar = (s, a, z) => { const i = s.cables.findIndex((w) => (w.a === a && w.b === z) || (w.a === z && w.b === a)); if (i < 0) throw new Error(`No hay cable entre ${a} y ${z}`); return s.cables.splice(i, 1)[0]; }, cambio = (s, a, z, c, d) => { const w = sacar(s, a, z); s.cables.push({ ...w, a: c, b: d }); };
  // Una colección: temas con su norma, y laboratorios numerados en orden
  function coleccion(TEMAS, lista) { const LISTA = lista.map((l, i) => ({ ...l, n: i + 1, tema: TEMAS.findIndex((t) => t.id === l.tema) })); return { MODOS, TEMAS, LISTA, porId: (id) => LISTA.find((l) => l.id === id), deTema: (i) => LISTA.filter((l) => l.tema === i) }; }

  return { H, num, puesto, entre, listado, copia, cuaderno, visita, filaB, malo, campo, anota, cierra, TRAMO, ETAPAS, motor, coleccion, sacar, cambio };
})();
if (typeof module !== "undefined") module.exports = CalculoLaboratorios;
