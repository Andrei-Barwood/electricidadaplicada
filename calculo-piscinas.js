/* Piscinas y fuentes de agua según el RIC N°11, 5.7 y 5.8. Solo cálculo, sin página.
   Largos y distancias en m, potencias en W o kW, tensiones en V. d es la distancia horizontal al borde del agua y h la altura sobre el suelo. */
const CalculoPiscinas = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", A = nodo ? require("./calculo-alimentadores.js") : CalculoAlimentadores, C = nodo ? require("./calculo-cargas.js") : CalculoCargas, P = "RIC N°11", PI = Math.PI;
  const num = (v) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; }, puesto = (v) => String(v ?? "").trim() !== "", es = (v, d = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d });
  const Z1 = 2, Z2 = 3.5, ALTO = 2.5, TRAMP = 1.5; // 5.7.2.1

  const FORMAS = { rect: "Rectangular", redonda: "Redonda", ovalada: "Con extremos redondos" };
  // [nombre, valores de partida]. maniobra: corta o conecta, así que no va en las zonas 0 y 1 (5.7.4.4)
  const TIPOS = {
    foco: ["Foco bajo el agua", { d: 0, h: -0.6, red: "teb", v: 24, w: 35, ip: 8, dif: "30", cantidad: 4, L: 15 }],
    luminaria: ["Luminaria de borde o muro", { d: 2.5, h: 2.2, red: "220", w: 40, ip: 5, dif: "30", cantidad: 2, L: 20 }],
    enchufe: ["Enchufe", { d: 3.6, h: 0.5, red: "220", w: 250, ip: 4, dif: "30", cantidad: 1, L: 20 }, true],
    interruptor: ["Interruptor o programador", { d: 4, h: 1.2, red: "220", w: 0, ip: 4, dif: "30", cantidad: 1, L: 20 }, true],
    caja: ["Caja de conexión", { d: 1.5, h: 0.2, red: "teb", v: 24, w: 0, ip: 5, dif: "30", cantidad: 1, L: 10 }],
    bomba: ["Bomba o filtro", { sala: true, d: 6, h: 0.3, red: "220", w: 1100, ip: 5, dif: "30", cantidad: 1, L: 15 }],
    calor: ["Calefacción del agua", { sala: true, d: 6, h: 0.3, red: "220", w: 2500, ip: 4, dif: "30", cantidad: 1, L: 15 }],
    fuente: ["Fuente de tensión extra baja", { sala: true, d: 6, h: 1.5, red: "220", w: 0, ip: 4, dif: "30", cantidad: 1, L: 15 }],
    tablero: ["Tablero eléctrico", { sala: true, d: 6, h: 1.5, red: "220", w: 0, ip: 4, dif: "no", cantidad: 1, L: 0 }, true],
    linea: ["Línea aérea", { d: 6, h: 5, red: "220", w: 0, ip: 4, dif: "no", cantidad: 1, L: 0 }],
    otro: ["Otro equipo", { d: 3, h: 0.5, red: "220", w: 500, ip: 5, dif: "30", cantidad: 1, L: 20 }],
  };
  const PARTES = { armadura: "Armadura del hormigón", escalera: "Escaleras y pasamanos", trampolin: "Trampolín, tobogán o partidor", boquillas: "Boquillas, rejillas y surtidores metálicos", tuberias: "Tuberías metálicas", cierre: "Cierre, marcos o estructura metálica", carcasas: "Carcasas de equipos dentro de las zonas", suelo: "Suelo no aislado" };
  const nuevo = (tipo = "foco") => ({ nombre: "", tipo, sala: false, dt: "", v: 24, cc: false, ...TIPOS[tipo][1] });
  const NUEVO = { uso: "piscina", forma: "rect", a: 8, b: 4, prof: 1.4, interior: false, chorro: false, chica: false, tramp: "", horas: 6, H: 12, sube: "", en: 24, partes: {}, mec: false, Leq: 6, equipos: [], items: {} };

  // [id, texto, punto, cuándo]
  const ITEMS = [
    ["maquinas", "Sala de máquinas cerrada al público, con drenaje y espacio para la mantención", `${P}, 5.7.3.1 a 5.7.3.3`, (r) => r.sala],
    ["canal", "Canalizaciones sin cubierta metálica al alcance en las zonas", `${P}, 5.7.4.1`, () => true],
    ["alcance", "Canalización de la zona 0 fuera del alcance de los bañistas", `${P}, 5.7.4.7`, (r) => r.hay0],
    ["contacto", "Protección contra contactos directos sin usar obstáculos ni alejamiento", `${P}, 5.7.5.1`, () => true],
    ["extrabaja", "Tensión extra baja con separación galvánica, sin poner a tierra su circuito ni sus carcasas", "RIC N°05, 8.6.2", (r) => r.teb.length > 0],
    ["focos", "Focos ensayados según la IEC 60598-2-18", `${P}, 5.7.4.3`, (r) => r.equipos.some((q) => q.tipo === "foco")],
    ["rejas", "Rejas de los focos sin contacto eléctrico con la luminaria", `${P}, 5.7.7.2`, (r) => r.equipos.some((q) => q.tipo === "foco") && !r.fuente],
    ["rejilla", "Equipos tras rejillas que solo se quitan con herramienta", `${P}, 5.8.2.2 a)`, (r) => r.fuente],
    ["bombas", "Bombas según la IEC 60335-2-41, clase I o III, o hechas para fuentes", `${P}, 5.8.2.2 b) y e)`, (r) => r.fuente && r.equipos.some((q) => q.tipo === "bomba")],
    ["locales", "Camarines y sala de máquinas con el grado IP de local húmedo o mojado", `${P}, 5.5 y 5.6`, () => true],
  ];

  /* ---------- Geometría ---------- */

  // Al desplazar una figura convexa una distancia r, su área crece en P·r + π·r² (fórmula de Steiner)
  function vaso(e) {
    const a = num(e.a), b = e.forma === "redonda" ? a : num(e.b), l = Math.max(a, b), c = Math.min(a, b); if (!(a > 0 && b > 0)) return null;
    const area = e.forma === "redonda" ? (PI * a * a) / 4 : e.forma === "ovalada" ? (l - c) * c + (PI * c * c) / 4 : a * b, per = e.forma === "redonda" ? PI * a : e.forma === "ovalada" ? 2 * (l - c) + PI * c : 2 * (a + b), corona = (r1, r2) => per * (r2 - r1) + PI * (r2 * r2 - r1 * r1);
    return { a, b, area, per, volumen: area * num(e.prof), z1: corona(0, Z1), z2: e.uso === "fuente" ? 0 : corona(Z1, Z2) };
  }
  // Zona de un punto: 0, 1, 2 o null si queda fuera
  function zona(o, e) {
    if (o.sala) return null; const d = num(o.d), h = num(o.h), t = num(e.tramp); if (d <= 0 && h <= 0) return 0;
    if (h <= ALTO && d <= Z1) return 1; if (e.uso !== "fuente" && t > 0 && puesto(o.dt) && num(o.dt) <= TRAMP && h <= t + ALTO) return 1; if (e.uso !== "fuente" && h <= ALTO && d <= Z2) return 2; return null;
  }
  const ipPide = (z, e, sala) => (z === 0 ? 8 : z === 1 ? (e.uso !== "fuente" && e.interior && !e.chorro ? 4 : 5) : z === 2 ? (e.chorro ? 5 : e.interior ? 2 : 4) : sala || e.interior ? 1 : 4);
  // IPX7 e IPX8 prueban inmersión, no chorros: solo no bastan donde se pide IPX5
  const ipCumple = (ip, pide) => (pide === 8 ? ip === 8 : pide >= 5 ? ip === 5 || ip === 6 : ip >= pide);

  /* ---------- Un equipo en su lugar ---------- */

  const TEBS = [1.5, 2.5, 4, 6, 10, 16, 25], TRAFOS = [50, 100, 160, 250, 400, 630, 1000, 1600, 2500];
  function equipo(o, e) {
    const T = TIPOS[o.tipo] || TIPOS.otro, nombre = String(o.nombre || "").trim() || T[0], z = zona(o, e), ip = Math.round(num(o.ip)), pide = ipPide(z, e, o.sala), teb = o.red === "teb", v = teb ? num(o.v) : o.red === "380" ? 380 : 220, cantidad = Math.max(1, Math.round(num(o.cantidad) || 1)), dif = o.dif === "no" ? Infinity : num(o.dif) || 30, avisos = [], di = (t, p) => avisos.push([`${nombre}: ${t}`, p.startsWith("RIC") || p.startsWith("IEC") ? p : `${P}, ${p}`]), fuente = e.uso === "fuente", dentro = z !== null, maximo = o.cc ? 60 : 24;
    if (o.tipo === "linea") { if (!o.sala && num(o.d) <= (fuente ? Z1 : Z2)) di("no se permiten líneas aéreas sobre las zonas de la piscina", "5.7.4.7"); return { ...o, T, nombre, z: null, cantidad, w: 0, avisos, linea: true }; }
    if (!ipCumple(ip, pide)) di(`lleva IPX${ip} y ${z === null ? "ese lugar" : `la zona ${z}`} pide IPX${pide}${pide === 5 && ip > 6 ? ", porque la inmersión no prueba los chorros" : ""}`, z === null ? "5.5 y 5.6" : fuente ? "5.8.4" : "5.7.3.4");
    if (fuente && dentro) {
      // En fuentes, zonas 0 y 1 solo con tensión extra baja y su diferencial (5.8.2.1)
      if (T[2]) di("en una fuente no van enchufes ni mandos dentro de las zonas", "5.8.2.2 d)"); if (!teb) di("en las zonas de una fuente solo se usa tensión extra baja", "5.8.2.1"); else if (v <= (o.cc ? 30 : 12) ? dif > 30 : dif > 10) di(v <= (o.cc ? 30 : 12) ? "necesita diferencial de 30 mA o menos" : `con ${es(v)} V necesita diferencial de 10 mA o menos`, "5.8.2.1");
    } else if (dentro) {
      const chica = e.chica && o.tipo === "enchufe" && z === 1 && num(o.d) >= 1.25 && num(o.h) >= 0.3, limChica = teb && v <= (o.cc ? 60 : 25);
      if (T[2] && z < 2 && !chica) di(o.tipo === "enchufe" ? "no va en las zonas 0 y 1. En una piscina chica se admite a 1,25 m del agua y 0,3 m del suelo" : "no va en las zonas 0 y 1", o.tipo === "enchufe" ? "5.7.4.4 y 5.7.4.5" : "5.7.4.4"); if (chica && !limChica && dif > 10) di("tan cerca del agua necesita diferencial de 10 mA, o tensión extra baja", "5.7.4.5");
      if (o.tipo === "tablero" && z === 2) di("las protecciones van fuera de las zonas", "5.7.4.6 b)"); if (o.tipo === "caja" && (z === 0 || (z === 1 && !teb))) di(z === 0 ? "no va en la zona 0" : "en la zona 1 solo se admite para tensión extra baja", "5.7.4.2"); if (o.tipo === "foco" && (!teb || v > maximo)) di(`bajo el agua se permite como máximo ${maximo} V en corriente ${o.cc ? "continua" : "alterna"}`, "5.7.7.1");
      if (o.tipo === "fuente" && z < 2) di("la fuente va fuera de las zonas 0 y 1", "5.7.4.5 a)"); if (z === 0 && !teb && o.tipo !== "foco" && !T[2] && o.tipo !== "caja") di("con personas en el agua, en la zona 0 solo conviene tensión extra baja", "IEC 60364-7-702");
      if (!teb && dif > 30 && o.tipo !== "tablero" && !chica) di("necesita diferencial de 30 mA o menos", z === 2 && T[2] ? "5.7.4.6" : "5.7.6.1");
    } else if (o.tipo !== "tablero" && !teb && dif > 30) di("los equipos de la piscina llevan diferencial de 30 mA o menos", "5.7.6.1"); if (o.tipo === "foco" && z !== 0 && (!teb || v > maximo) && !fuente && !dentro) di(`el foco se alimenta con ${maximo} V o menos`, "5.7.7.1");
    const w = num(o.w), L = num(o.L), i = w ? (o.red === "380" ? w / (Math.sqrt(3) * 380 * 0.85) : w / (v * (teb ? 1 : 0.9))) : 0; let linea = null;
    if (w && teb && v > 0) { const S = TEBS.find((s) => (A.caida({ i, largo: L, tres: false, fp: 1, cable: "RVK", k: A.S.indexOf(s) }).volts / v) * 100 <= 3 + 1e-9) || null; linea = { S, pct: S ? (A.caida({ i, largo: L, tres: false, fp: 1, cable: "RVK", k: A.S.indexOf(S) }).volts / v) * 100 : null, teb: true }; if (!S) di(`a ${es(v)} V y ${es(L, 0)} m no hay sección razonable: acerca la fuente o sube la tensión`, "RIC N°03, 5.1.3"); }
    else if (w) { const term = A.PROTECCIONES.find((x) => x >= Math.max(10, (i * 1.25)) - 1e-9), r = A.dimensionar({ tipo: "enchufes", i, idis: i * 1.25, in: term, tres: o.red === "380", largo: L, cable: "RZ1K", metodo: "D1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.9 }); linea = { r, term, S: r.error ? null : r.s, pe: r.error ? 0 : r.pe, pct: r.error ? null : r.pct }; if (r.error) di(r.error, "RIC N°03, 5.1.3"); }
    return { ...o, T, nombre, z, ip, pide, teb, v, cantidad, dif, w, i, L, linea, avisos };
  }

  function evaluar(e0) {
    const e = { ...NUEVO, ...e0 }, g = vaso(e), equipos = (e.equipos || []).map((o) => equipo(o, e)), avisos = equipos.flatMap((q) => q.avisos), falta = [], fuente = e.uso === "fuente", teb = equipos.filter((q) => q.teb && q.w), sala = equipos.some((q) => q.sala), hay0 = equipos.some((q) => q.z === 0);
    if (!g) falta.push(["Anota las medidas del agua.", `${P}, 5.7.2`]);
    // Una fuente por cada tensión, cargada al 80 %
    const fuentes = [...new Set(teb.map((q) => `${q.v}|${q.cc ? "cc" : "ca"}`))].map((k) => { const [v, c] = k.split("|"), l = teb.filter((q) => `${q.v}|${q.cc ? "cc" : "ca"}` === k), w = l.reduce((s, q) => s + q.w * q.cantidad, 0); return { v: +v, cc: c === "cc", w, va: TRAFOS.find((x) => x * 0.8 >= w - 1e-9) || null }; }); if (teb.length && !equipos.some((q) => q.tipo === "fuente")) falta.push(["Agrega la fuente de tensión extra baja y su lugar.", `${P}, 5.7.4.5 a)`]);
    // Conductor equipotencial: la mitad del de protección, con 4 mm², o 2,5 si va protegido (RIC N°06, anexo 6.4)
    const partes = Object.keys(PARTES).filter((k) => (e.partes || {})[k]), pe = Math.max(0, ...equipos.filter((q) => q.z !== null && q.linea && q.linea.pe).map((q) => q.linea.pe)), pideEq = Math.max(e.mec ? 2.5 : 4, pe / 2), Seq = A.S.find((s) => s >= pideEq - 1e-9), eq = { partes, S: Seq, pe, largo: g ? g.per + partes.length * num(e.Leq) : 0 }; if (!partes.length) falta.push(["Marca las partes metálicas que se unen a la conexión equipotencial.", fuente ? `${P}, 5.8.3` : `${P}, 5.7.5.2`]);
    // Agua: caudal de renovación, potencia hidráulica con 50 % de rendimiento y calor para subir la temperatura, con COP 5
    let agua = null; if (g && g.volumen > 0) { const Q = num(e.horas) > 0 ? g.volumen / num(e.horas) : 0, kw = (1000 * 9.81 * (Q / 3600) * num(e.H)) / 0.5 / 1000, calor = num(e.sube) > 0 && num(e.en) > 0 ? (g.volumen * 1.163 * num(e.sube)) / num(e.en) : 0; agua = { V: g.volumen, Q, kw, motor: [0.37, 0.55, ...C.MOTORES.keys()].find((k) => k >= kw - 1e-9) || null, calor, bc: calor / 5 }; }
    const base = { equipos, sala, hay0, teb, fuente }, hay = equipos.length > 0, items = hay ? ITEMS.filter((q) => q[3](base)).map(([id, t, punto]) => ({ id, t, punto, listo: Boolean((e.items || {})[id]) })) : [], pend = items.filter((q) => !q.listo).length; if (pend) falta.push([`${pend} ${pend === 1 ? "requisito" : "requisitos"} por confirmar.`, `${P}, 5.7${fuente ? " y 5.8" : ""}`]);
    return { e, g, hay, ...base, fuentes, eq, agua, items, avisos, falta, w: equipos.filter((q) => !q.teb).reduce((s, q) => s + q.w * q.cantidad, 0) + fuentes.reduce((s, q) => s + q.w / 0.9, 0) };
  }

  // Filas para Cargas. En trifásico las bombas de tamaño normalizado van como motor
  function cargas(r, tri) {
    const l = r.equipos.filter((q) => !q.teb && q.w > 0 && !["enchufe", "fuente"].includes(q.tipo)).map((q) => { const kw = q.w / 1000, motor = tri && q.tipo === "bomba" && C.MOTORES.has(kw) && q.red === "380", b = { id: `pis-${q.id}`, lugar: q.nombre, cantidad: q.cantidad }; return motor ? { ...b, clase: "motor", kw: String(kw), rpm: "1500", fase: "3F" } : { ...b, clase: "equipo", w: q.w, fase: tri && q.red === "380" ? "3F" : "L1" }; });
    const w = r.fuentes.reduce((s, q) => s + q.w / 0.9, 0); if (w) l.push({ id: "pis-teb", lugar: "Fuente de focos de la piscina", cantidad: 1, clase: "equipo", w: Math.round(w), fase: "L1" }); return l;
  }
  return { FORMAS, TIPOS, PARTES, ITEMS, NUEVO, Z1, Z2, ALTO, nuevo, vaso, zona, ipPide, ipCumple, equipo, evaluar, cargas, num };
})();
if (typeof module !== "undefined") module.exports = CalculoPiscinas;
