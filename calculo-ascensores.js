/* Ascensores, montacargas y escaleras mecánicas según el RIC N°11, sección 8. Solo cálculo, sin página.
   Potencias en kW, corrientes en A, largos en m, velocidades en m/s. Todos los equipos cuelgan de un mismo alimentador. */
const CalculoAscensores = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", A = nodo ? require("./calculo-alimentadores.js") : CalculoAlimentadores, C = nodo ? require("./calculo-cargas.js") : CalculoCargas, P = "RIC N°11", R3 = Math.sqrt(3), G = 9.81;
  const num = (v) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; }, puesto = (v) => String(v ?? "").trim() !== "", es = (v, d = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d });

  // [nombre, intermitente (8.16.2), tiene cabina y pozo, cuenta como ascensor en la tabla 11.1]
  const TIPOS = { ascensor: ["Ascensor", true, true, true], camas: ["Ascensor de camas", true, true, true], montacargas: ["Montacargas", true, true, true], escalera: ["Escalera mecánica o rampa móvil", false, false, false], plataforma: ["Plataforma o elevador de silla de ruedas", true, false, false] };
  /* Máquina: [nombre, parte de la carga que levanta el motor, rendimiento]. Son valores usuales: el contrapeso equilibra la cabina
     y la mitad de la carga; en el hidráulico no hay contrapeso y la bomba sube también la cabina. */
  const MAQUINAS = { directa: ["Tracción directa, sin engranaje", 0.5, 0.8], engranaje: ["Tracción con engranaje", 0.5, 0.6], hidraulica: ["Hidráulica", 1.7, 0.7] };
  const REGIMEN = { 5: ["5 minutos", 0.85], 15: ["15 minutos", 0.85], 60: ["30 a 60 minutos", 0.9], mas: ["Más de 60 minutos", 1.4] }; // RIC N°07, tabla 7.1, motores intermitentes
  const PARTIDAS = { variador: ["Con variador", 1.5], estrella: ["Estrella y triángulo", 2.5], directa: ["Directa", 6] };
  const nuevo = (tipo = "ascensor") => ({ nombre: "", tipo, cantidad: 1, personas: tipo === "camas" ? 21 : tipo === "ascensor" ? 8 : "", carga: tipo === "montacargas" ? 1000 : "", v: tipo === "ascensor" || tipo === "camas" ? 1 : 0.5, maquina: "directa", kw: tipo === "escalera" ? 7.5 : tipo === "plataforma" ? 2.2 : "", In: "", regimen: "60", partida: "variador", recorrido: "", Lc: 5, aire: false, rescate: false });
  const NUEVO = { equipos: [], L: "", metodo: "B1", sala: true, otros: "", items: {} };

  const ITEMS = [
    ["fuera", "Alimentador por fuera de la caja del ascensor, salvo que el motor vaya dentro de ella", "8.13.8", (r) => r.conCaja],
    ["tension", "Alimentación de 400 V o menos entre conductores", "8.3.1 y 8.3.2", () => true],
    ["sobretension", "Protección contra sobretensiones transitorias y permanentes", "8.3.12", () => true],
    ["corte", "Un corte por equipo que abre todos los polos, bloqueable con candado y a la vista del controlador", "8.15.1 a 8.15.6", () => true],
    ["marca", "Cada corte rotulado, con su equipo y el lado de la alimentación", "8.15.10 y 8.15.18", () => true],
    ["puertas", "Enclavamiento de puertas con conductor SF, AS+ o equivalente, para 200 °C", "8.4.1", (r) => r.conCaja],
    ["cabina", "Circuito independiente para luz, enchufe y ventilación de cada cabina, con su corte", "8.10.1 y 8.15.14", (r) => r.conCaja],
    ["aire", "Circuito dedicado para calefacción o aire de cada cabina, con su corte", "8.10.2 y 8.15.17", (r) => r.equipos.some((q) => q.aire)],
    ["maquinas", "Sala de máquinas cerrada, con luz a la entrada, enchufe doble de 16 A y diferencial de 30 mA tipo A", "8.11, 8.17.1 y 8.18.5", (r) => r.sala],
    ["pozo", "Circuito independiente para luz y enchufe doble de 16 A en cada pozo, con diferencial de 30 mA tipo A", "8.12 y 8.18.4", (r) => r.conCaja],
    ["ajeno", "Nada ajeno al ascensor dentro de la caja ni de la sala de máquinas", "8.13.7", (r) => r.conCaja],
    ["soportes", "Canalización vertical con soportes cada 4,5 m o menos", "8.13.1", () => true],
    ["tierra", "A tierra las carcasas de motor, controlador y equipos, y las partes metálicas de la cabina", "8.18.1 a 8.18.3", () => true],
    ["escalera", "Corte de la escalera mecánica al lado de su controlador", "8.15.8", (r) => r.equipos.some((q) => q.tipo === "escalera")],
    ["rociadores", "Si hay rociadores en la caja o en la sala, corte de la energía antes del agua, con reposición manual", "8.15.3", (r) => r.conCaja],
  ];

  const linea = (i, term, largo, metodo, previa = 0) => A.dimensionar({ tipo: "sub", i, idis: i, in: term, tres: true, largo, cable: "RZ1K", metodo, temp: 30, circuitos: 1, neutro: "lineal", fp: 0.85, previa }), proteccion = (i) => A.PROTECCIONES.find((x) => x >= i - 1e-6) || null;

  function equipo(z) {
    const T = TIPOS[z.tipo] || TIPOS.ascensor, M = MAQUINAS[z.maquina] || MAQUINAS.directa, nombre = String(z.nombre || "").trim() || T[0], cantidad = Math.max(1, Math.round(num(z.cantidad) || 1)), avisos = [], falta = [];
    // Potencia por levantar la carga: P = k·Q·g·v / η. Cada persona cuenta 75 kg
    const Q = puesto(z.carga) ? num(z.carga) : num(z.personas) * 75, v = num(z.v), mecanica = T[2] && Q > 0 && v > 0 ? (M[1] * Q * G * v) / (1000 * M[2]) : 0, serie = [...C.MOTORES.keys()], propuesto = mecanica ? serie.find((k) => k >= mecanica - 1e-9) || null : null, kw = puesto(z.kw) ? num(z.kw) : propuesto || 0;
    const m = C.MOTORES.get(kw) || C.MOTORES.get(serie.find((k) => k >= kw - 1e-9)), tabla = kw && m ? m[1500][1] * (C.MOTORES.has(kw) ? 1 : kw / serie.find((k) => k >= kw - 1e-9)) : 0, In = num(z.In) || tabla, f = T[1] ? (REGIMEN[z.regimen] || REGIMEN[60])[1] : 1.25, pide = f * In, term = In ? proteccion(Math.max(In, T[1] && z.regimen !== "mas" ? In : pide)) : null, ini = (PARTIDAS[z.partida] || PARTIDAS.variador)[1] * In;
    if (!In) falta.push([`${nombre}: ${T[2] ? "anota personas y velocidad, o la potencia del motor" : "anota la potencia del motor"}.`, `${P}, 8.5.2`]); if (mecanica && puesto(z.kw) && kw < mecanica - 1e-9) avisos.push([`${nombre}: el motor de ${es(kw)} kW no alcanza para la carga y velocidad, que piden ${es(mecanica)} kW`, "Balance de potencia"]);
    // Cable viajero: colgado a media altura, su largo libre es la mitad del recorrido más el bucle
    const H = num(z.recorrido), libre = T[2] && H ? H / 2 + 2 : null, soporte = libre === null ? "" : libre < 30 ? "Basta un bucle alrededor del soporte" : libre < 60 ? "Soporte que aprieta el cable con el peso" : "Cable con refuerzo de acero"; if (T[2] && !H) falta.push([`${nombre}: anota el recorrido.`, `${P}, 8.14.2`]);
    return { ...z, T, nombre, cantidad, intermitente: T[1], caja: T[2], cuenta: T[3], Q, v, mecanica, propuesto, kw, In, placa: num(z.In) > 0, f, pide, term, ini, libre, soporte, aire: Boolean(z.aire) && T[2], rescate: Boolean(z.rescate) && T[2], avisos, falta };
  }

  function evaluar(e) {
    const equipos = (e.equipos || []).map(equipo), avisos = equipos.flatMap((q) => q.avisos), falta = equipos.flatMap((q) => q.falta), hay = equipos.length > 0, sala = e.sala !== false, conCaja = equipos.some((q) => q.caja), listos = equipos.filter((q) => q.In > 0), n = equipos.filter((q) => q.cuenta).reduce((s, q) => s + q.cantidad, 0), total = equipos.reduce((s, q) => s + q.cantidad, 0), fd = C.factorAscensores(n);
    let grupo = null;
    if (listos.length) {
      const suma = (l) => l.reduce((s, q) => s + q.In * q.cantidad, 0), asc = listos.filter((q) => q.cuenta), perm = listos.filter((q) => !q.intermitente), resto = listos.filter((q) => q.intermitente && !q.cuenta), mayor = Math.max(0, ...perm.map((q) => q.In)), otros = (num(e.otros) * 1000) / (R3 * 380 * 0.93), solo = total === 1 && listos.length === 1;
      // Un solo equipo: 8.5.2.1 lleva a la tabla 7.1. Varios: suma de corrientes de placa (8.5.2.4) por el factor de la tabla 11.1
      const sumaA = suma(asc), base = solo ? Math.max(listos[0].pide, listos[0].In) : fd * sumaA + suma(resto) + suma(perm) + 0.25 * mayor, I = base + otros, mayorTerm = Math.max(...listos.map((q) => q.term || 0));
      // Selectiva con cada equipo (8.16.3): al menos 1,6 veces la mayor. Un equipo solo comparte la protección con su alimentador
      const pide = solo && !otros ? listos[0].term : Math.max(I, 1.6 * mayorTerm), term = proteccion(pide), L = num(e.L), r = term ? linea(I, term, L, e.metodo || "B1") : { error: "Pasa la gama de protecciones." };
      grupo = { solo, n, fd, sumaA, resto: suma(resto), perm: suma(perm), mayor, otros, base, I, mayorTerm, term, L, r, kw: listos.reduce((s, q) => s + q.kw * q.cantidad, 0) }; if (r.error) avisos.push([`Alimentador: ${r.error}`, "RIC N°03, 5.1.3"]); if (!L) falta.push(["Anota el largo del alimentador.", "RIC N°03, 5.1.3"]);
      listos.forEach((q) => { q.r = q.term ? linea(q.In, q.term, num(q.Lc) || 5, e.metodo || "B1", r.error ? 0 : r.total || 0) : { error: "Fuera de gama." }; if (q.r.error) avisos.push([`${q.nombre}: ${q.r.error}`, "RIC N°03, 5.1.3"]); });
      // Caída mientras parte el equipo más exigente y los demás siguen en marcha
      if (!r.error && L) { const p = listos.reduce((a, q) => (q.ini - q.In > a.ini - a.In ? q : a)); grupo.parte = p; grupo.iParte = I - (solo ? base : (p.cuenta ? fd : 1) * p.In) + p.ini; grupo.caeParte = A.caida({ i: grupo.iParte, largo: L, tres: true, fp: p.partida === "variador" ? 0.9 : 0.4, cable: "RZ1K", k: r.k, par: r.par || 1 }).pct; if (grupo.caeParte > 10) avisos.push([`Al partir ${p.nombre.toLowerCase()} la tensión cae ${es(grupo.caeParte)} %: usa un variador o más sección`, "Buena práctica: hasta 10 %"]); }
    }
    const caja = equipos.filter((q) => q.caja), circuitos = hay ? [...(caja.length ? [["Luz, enchufe y ventilación de cabina", caja.reduce((s, q) => s + q.cantidad, 0), 10, "8.10.1"]] : []), ...(equipos.some((q) => q.aire) ? [["Calefacción o aire de cabina", equipos.filter((q) => q.aire).reduce((s, q) => s + q.cantidad, 0), 16, "8.10.2"]] : []), ...(sala ? [["Luz y enchufe de sala de máquinas", 1, 16, "8.11"]] : []), ...(caja.length ? [["Luz y enchufe de pozo", caja.reduce((s, q) => s + q.cantidad, 0), 16, "8.12"]] : [])].map(([nombre, cant, In, punto]) => ({ nombre, cant, In, punto: `${P}, ${punto}` })) : [];
    const items = hay ? ITEMS.filter((q) => q[3]({ equipos, conCaja, sala })).map(([id, t, p]) => ({ id, t, punto: `${P}, ${p}`, listo: Boolean((e.items || {})[id]) })) : [], pend = items.filter((q) => !q.listo).length; if (pend) falta.push([`${pend} ${pend === 1 ? "requisito" : "requisitos"} por confirmar.`, `${P}, sección 8`]);
    return { hay, equipos, total, n, fd, grupo, sala, conCaja, circuitos, items, avisos, falta };
  }

  // Filas para Cargas, como motores de ascensor, y cargas de rescate para Emergencia
  const cargas = (r) => r.equipos.filter((q) => q.kw > 0).map((q) => ({ id: `asc-${q.id}`, lugar: q.nombre, clase: q.cuenta ? "ascensor" : "motor", kw: String([...C.MOTORES.keys()].find((k) => k >= q.kw - 1e-9) || q.kw), rpm: "1500", cantidad: q.cantidad, fase: "3F" }));
  const emergencia = (r) => r.equipos.filter((q) => q.rescate && q.kw > 0).map((q) => ({ id: `asc-${q.id}`, nombre: `${q.nombre}, de rescate`, kw: q.kw, fp: 0.85, arr: q.partida === "directa" ? "directo" : q.partida, grupo: 1, serv: "rescate" }));
  return { TIPOS, MAQUINAS, REGIMEN, PARTIDAS, ITEMS, NUEVO, nuevo, equipo, evaluar, cargas, emergencia, num };
})();
if (typeof module !== "undefined") module.exports = CalculoAscensores;
