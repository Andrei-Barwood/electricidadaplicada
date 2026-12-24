/* Simuladores solar y eólico: equipos y análisis eléctrico de ambos, y los 24 casos solares (los eólicos, en casos-eolicos.js). Sin gráfica, para poder probarlo aparte.
   En continua suma las tensiones de módulos y baterías; en alterna sigue fase, neutro y tierra. Un equipo parte solo si
   todo lo que necesita está bien conectado, y una protección cuenta solo si al abrirla corta lo que debe cortar. */
const CasosSolares = (() => {
  "use strict";

  const S = typeof module !== "undefined" ? require("./calculo-solar.js") : CalculoSolar, AL = typeof module !== "undefined" ? require("./calculo-alimentadores.js") : CalculoAlimentadores;
  const MOD = S.MODULOS.M550, FRIO = 1.0853; // Voc a −6 °C respecto de 25 °C, con −0,275 %/°C
  const num = (v, d = 0) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d });

  /* ---------- Equipos: tamaño en el plano, bornes [clave, x, arriba(1) o abajo(-1), papel, letrero] ---------- */

  const f = (clave, x, s, papel, letrero = clave) => ({ clave, x, s, papel, letrero });
  const TIPOS = {
    panel: () => ({ w: 168, h: 128, b: [f("neg", -50, 1, "neg", "−"), f("pos", 50, 1, "pos", "+"), f("pe", 0, 1, "PE", "PE")] }),
    panel12: () => ({ w: 168, h: 128, b: [f("neg", -50, 1, "neg", "−"), f("pos", 50, 1, "pos", "+")] }),
    seccionador: () => ({ w: 110, h: 170, corta: true, b: [f("ip", -18, 1, "pos", "+"), f("in", 18, 1, "neg", "−"), f("op", -18, -1, "pos", "+"), f("on", 18, -1, "neg", "−")], une: [["ip", "op"], ["in", "on"]] }),
    fusibles: () => ({ w: 110, h: 170, corta: true, b: [f("ip", -18, 1, "pos", "+"), f("in", 18, 1, "neg", "−"), f("op", -18, -1, "pos", "+"), f("on", 18, -1, "neg", "−")], une: [["ip", "op"], ["in", "on"]] }),
    dpscc: () => ({ w: 130, h: 170, b: [f("p", -36, 1, "pos", "+"), f("n", 36, 1, "neg", "−"), f("pe", 0, -1, "PE", "PE")] }),
    repartidor: () => ({ w: 230, h: 100, b: [...[-80, -30, 20, 70].map((x, i) => f(`p${i + 1}`, x, 1, "pos", "+")), ...[-80, -30, 20, 70].map((x, i) => f(`n${i + 1}`, x, -1, "neg", "−"))], une: [["p1", "p2"], ["p2", "p3"], ["p3", "p4"], ["n1", "n2"], ["n2", "n3"], ["n3", "n4"]] }),
    inversor: (o) => ({ w: 70 + 100 * (o.mppt || 1), h: 170, b: [...mppts(o.mppt || 1), f("L", -34, -1, "L1", "L"), f("N", 0, -1, "N", "N"), f("pe", 34, -1, "PE", "PE"), ...(o.datos ? [f("com", 66, -1, "dato", "COM")] : [])] }),
    inversor3: (o) => ({ w: 280, h: 170, b: [...mppts(o.mppt || 2), f("L1", -84, -1, "L1"), f("L2", -42, -1, "L2"), f("L3", 0, -1, "L3"), f("N", 42, -1, "N"), f("pe", 84, -1, "PE", "PE")] }),
    hibrido: (o) => ({ w: 330, h: 180, b: [...mppts(o.mppt || 1, -100), f("bp", 70, 1, "pos", "BAT+"), f("bn", 115, 1, "neg", "BAT−"), f("L", -120, -1, "L1", "RED L"), f("N", -75, -1, "N", "RED N"), f("SL", -5, -1, "L1", "RESP L"), f("SN", 45, -1, "N", "RESP N"), f("pe", 115, -1, "PE", "PE")] }),
    micro: (o) => ({ w: 60 + 80 * (o.mppt || 1), h: 120, b: [...mppts(o.mppt || 1), f("L", -30, -1, "L1", "L"), f("N", 0, -1, "N", "N"), f("pe", 30, -1, "PE", "PE")] }),
    aislado: () => ({ w: 180, h: 160, b: [f("bp", -30, 1, "pos", "BAT+"), f("bn", 30, 1, "neg", "BAT−"), f("SL", -40, -1, "L1", "L"), f("SN", 0, -1, "N", "N"), f("pe", 40, -1, "PE", "PE")] }),
    regulador: () => ({ w: 180, h: 160, b: [f("p1", -30, 1, "pos", "PV+"), f("m1", 30, 1, "neg", "PV−"), f("bp", -30, -1, "pos", "BAT+"), f("bn", 30, -1, "neg", "BAT−")] }),
    bateria: () => ({ w: 150, h: 130, b: [f("neg", -40, 1, "neg", "−"), f("pos", 40, 1, "pos", "+")] }),
    tm2: () => ({ w: 110, h: 170, corta: true, b: [f("iL", -18, 1, "L1", "L"), f("iN", 18, 1, "N", "N"), f("oL", -18, -1, "L1", "L"), f("oN", 18, -1, "N", "N")], une: [["iL", "oL"], ["iN", "oN"]] }),
    id2: () => TIPOS.tm2(),
    tm4: () => ({ w: 180, h: 170, corta: true, b: ["L1", "L2", "L3", "N"].flatMap((n, i) => [f(`i${n}`, -54 + i * 36, 1, n, n), f(`o${n}`, -54 + i * 36, -1, n, n)]), une: ["L1", "L2", "L3", "N"].map((n) => [`i${n}`, `o${n}`]) }),
    id4: () => TIPOS.tm4(),
    red: () => ({ w: 170, h: 110, b: [f("L", -34, -1, "L1", "L"), f("N", 34, -1, "N", "N")] }),
    red3: () => ({ w: 220, h: 110, b: [f("L1", -66, -1, "L1"), f("L2", -22, -1, "L2"), f("L3", 22, -1, "L3"), f("N", 66, -1, "N")] }),
    tablero: () => ({ w: 230, h: 100, b: [...[-80, -30, 20, 70].map((x, i) => f(`L${i + 1}`, x, 1, "L1", "L")), ...[-80, -30, 20, 70].map((x, i) => f(`N${i + 1}`, x, -1, "N", "N"))], une: [["L1", "L2"], ["L2", "L3"], ["L3", "L4"], ["N1", "N2"], ["N2", "N3"], ["N3", "N4"]] }),
    tierra: (o) => ({ w: 40 * (o.n || 6), h: 70, b: Array.from({ length: o.n || 6 }, (_, i) => f(`t${i + 1}`, 37 * (i - ((o.n || 6) - 1) / 2), 1, "PE", "")) }),
    luz: () => ({ w: 120, h: 120, b: [f("L", -30, 1, "L1", "L"), f("N", 0, 1, "N", "N"), f("pe", 30, 1, "PE", "PE")] }),
    enchufe: () => TIPOS.luz(),
    auto: () => ({ w: 140, h: 150, b: TIPOS.luz().b }),
    luzcc: () => ({ w: 120, h: 120, b: [f("p", -25, 1, "pos", "+"), f("n", 25, 1, "neg", "−")] }),
    bomba: () => TIPOS.auto(),
    // Viento: el generador entrega tres fases de tensión y frecuencia variables
    aero: () => ({ w: 170, h: 200, b: [f("U", -48, -1, "L1"), f("V", -16, -1, "L2"), f("W", 16, -1, "L3"), f("pe", 50, -1, "PE", "PE")] }),
    aerocc: () => ({ w: 170, h: 200, b: [f("neg", -34, -1, "neg", "−"), f("pos", 4, -1, "pos", "+"), f("pe", 48, -1, "PE", "PE")] }),
    freno: () => ({ w: 140, h: 170, corta: true, b: ["U", "V", "W"].flatMap((n, i) => [f(`i${n}`, -36 + i * 36, 1, `L${i + 1}`, n), f(`o${n}`, -36 + i * 36, -1, `L${i + 1}`, n)]), une: ["U", "V", "W"].map((n) => [`i${n}`, `o${n}`]) }),
    tm3: () => TIPOS.freno(),
    dps3: () => ({ w: 140, h: 170, b: [f("U", -36, 1, "L1"), f("V", 0, 1, "L2"), f("W", 36, 1, "L3"), f("pe", 0, -1, "PE", "PE")] }),
    rect: () => ({ w: 270, h: 170, b: [...fases3(-110, 34), f("dp", 50, 1, "pos", "DESC+"), f("dn", 100, 1, "neg", "DESC−"), f("pos", -60, -1, "pos", "CC+"), f("neg", -15, -1, "neg", "CC−"), f("pe", 60, -1, "PE", "PE")] }),
    ctrl: () => ({ w: 270, h: 170, b: [...fases3(-110, 34), f("dp", 50, 1, "pos", "DESC+"), f("dn", 100, 1, "neg", "DESC−"), f("bp", -60, -1, "pos", "BAT+"), f("bn", -15, -1, "neg", "BAT−"), f("pe", 60, -1, "PE", "PE")] }),
    ctrlhib: () => ({ w: 350, h: 180, b: [...fases3(-150, 34), f("p1", -32, 1, "pos", "PV+"), f("m1", 10, 1, "neg", "PV−"), f("dp", 92, 1, "pos", "DESC+"), f("dn", 142, 1, "neg", "DESC−"), f("bp", -60, -1, "pos", "BAT+"), f("bn", -15, -1, "neg", "BAT−"), f("pe", 60, -1, "PE", "PE")] }),
    resistencia: () => ({ w: 130, h: 120, b: [f("a", -26, 1, "pos", "R1"), f("b", 26, 1, "neg", "R2")] }),
    medidor: () => ({ w: 140, h: 150, corta: true, b: [f("iL", -36, 1, "L1", "L"), f("iN", 36, 1, "N", "N"), f("oL", -36, -1, "L1", "L"), f("oN", 0, -1, "N", "N"), f("com", 40, -1, "dato", "COM")], une: [["iL", "oL"], ["iN", "oN"]] }),
    conmutador: (o) => ({ w: 190, h: 170, b: [f("rL", -60, 1, "L1", "RED L"), f("rN", -24, 1, "N", "RED N"), f("sL", 24, 1, "L1", `${(o.otra || "sol").toUpperCase()} L`), f("sN", 60, 1, "N", `${(o.otra || "sol").toUpperCase()} N`), f("oL", -20, -1, "L1", "L"), f("oN", 20, -1, "N", "N")] }),
  };
  function fases3(x0, paso) { return ["U", "V", "W"].map((n, i) => f(n, x0 + i * paso, 1, `L${i + 1}`)); }
  function mppts(n, x0 = 0) { return Array.from({ length: n }, (_, i) => { const c = x0 + (i - (n - 1) / 2) * 100; return [f(`p${i + 1}`, c - 22, 1, "pos", n > 1 ? `${i + 1}+` : "PV+"), f(`m${i + 1}`, c + 22, 1, "neg", n > 1 ? `${i + 1}−` : "PV−")]; }).flat(); }

  const NOMBRES = { panel: "Módulo 550 W", panel12: "Módulo 180 W", seccionador: "Seccionador CC", fusibles: "Fusibles gPV", dpscc: "DPS CC tipo 2", repartidor: "Repartidor CC", inversor: "Inversor", inversor3: "Inversor trifásico", hibrido: "Inversor híbrido", micro: "Microinversor", aislado: "Inversor aislado", regulador: "Regulador MPPT", bateria: "Batería", tm2: "Termomagnético 2P", id2: "Diferencial 2P", tm4: "Termomagnético 4P", id4: "Diferencial 4P", red: "Empalme", red3: "Empalme trifásico", tablero: "Barras del tablero", tierra: "Barra de tierra", luz: "Luces", enchufe: "Enchufes", auto: "Cargador de auto", luzcc: "Luz de 12 V", medidor: "Medidor de inyección", conmutador: "Conmutador 1-0-2", bomba: "Bomba de agua", aero: "Aerogenerador", aerocc: "Aerogenerador", freno: "Freno de la turbina", tm3: "Termomagnético 3P", dps3: "DPS de la turbina", rect: "Rectificador eólico", ctrl: "Controlador eólico", ctrlhib: "Controlador eólico y solar", resistencia: "Resistencia de descarga" };
  const CARGAS = ["luz", "enchufe", "auto", "bomba"], EOLICOS = ["rect", "ctrl", "ctrlhib"], FASES = ["U", "V", "W"];

  /* ---------- Armado: instancia los equipos de un caso con sus posiciones ---------- */

  const ANCHO = 1300, AIRE = 44;
  function armar(caso) {
    const comps = [], porId = new Map(); let y = 66;
    caso.filas.forEach((fila) => {
      const lista = fila.map(([id, tipo, o = {}]) => { const t = TIPOS[tipo](o); return { id, tipo, o, ...t, nombre: o.nombre || (tipo.startsWith("panel") ? `Módulo ${id.slice(1)}` : NOMBRES[tipo]), abierto: false, pos: 2 }; }), alto = Math.max(...lista.map((c) => c.h)), libre = Math.max(AIRE, Math.min(90, (ANCHO - 72 - lista.reduce((s, c) => s + c.w, 0)) / (lista.length + 1))), total = lista.reduce((s, c) => s + c.w, 0) + libre * (lista.length - 1); let x = (ANCHO - total) / 2;
      lista.forEach((c) => { c.x = x + c.w / 2; c.y = y + alto / 2; x += c.w + libre; c.nodos = c.b.map((q) => ({ id: `${c.id}.${q.clave}`, clave: q.clave, papel: q.papel, letrero: q.letrero, dx: q.x, dy: (-q.s * c.h) / 2, comp: c })); c.n = Object.fromEntries(c.nodos.map((n) => [n.clave, n])); comps.push(c); porId.set(c.id, c); }); y += alto + 74;
    });
    return { comps, alto: y, nodo: (r) => { const [a, b] = r.split("."), c = porId.get(a), n = c && c.n[b]; if (!n) throw new Error(`Borne ${r} no existe`); return n; } };
  }
  const cablesDe = (caso, a) => caso.sol.map((s) => s.split(" ").map(a.nodo));

  /* ---------- Análisis ---------- */

  // cables: [[nodo, nodo]]. omitir: Set de componentes que se consideran abiertos; polo: "ip" abre solo ese
  function redes(comps, cables, omitir = null, polo = null) {
    const p = new Map(); const raiz = (n) => { let r = n; while (p.get(r) !== r) r = p.get(r); while (p.get(n) !== r) { const s = p.get(n); p.set(n, r); n = s; } return r; }, une = (a, b) => p.set(raiz(a), raiz(b));
    comps.forEach((c) => c.nodos.forEach((n) => p.set(n, n)));
    cables.forEach(([a, b]) => une(a, b));
    comps.forEach((c) => {
      if (c.tipo === "tierra") c.nodos.slice(1).forEach((n) => une(c.nodos[0], n));
      if (c.tipo === "conmutador" && c.pos) { const k = c.pos === 1 ? "r" : "s"; une(c.n[`${k}L`], c.n.oL); une(c.n[`${k}N`], c.n.oN); }
      if (!c.une || c.abierto) return; c.une.forEach(([a, b]) => { if (omitir === c && (!polo || a === polo)) return; une(c.n[a], c.n[b]); });
    });
    return raiz;
  }

  function estudiar(comps, cables, omitir, polo) {
    const r = redes(comps, cables, omitir, polo), faltas = [], v = new Map(), grupo = new Map();
    // Viento: un controlador trabaja si recibe las tres fases de una turbina suelta de freno y tiene su resistencia de descarga
    const aeros = comps.filter((c) => c.tipo === "aero"), tres = (c, k = "") => FASES.map((q) => r(c.n[k + q])), iguales = (a, b) => new Set(a).size === 3 && new Set(b).size === 3 && a.every((q) => b.includes(q));
    const frenada = (a) => comps.some((c) => c.tipo === "freno" && c.abierto && (iguales(tres(c, "i"), tres(a)) || iguales(tres(c, "o"), tres(a)))), viento = new Map();
    comps.filter((c) => EOLICOS.includes(c.tipo)).forEach((c) => {
      if (r(c.n.dp) === r(c.n.dn)) faltas.push({ t: `La salida de descarga de ${c.nombre} quedó en cortocircuito.`, corto: true });
      viento.set(c, { gen: aeros.find((a) => iguales(tres(c), tres(a)) && !frenada(a)) || null, desc: comps.some((q) => q.tipo === "resistencia" && ((r(q.n.a) === r(c.n.dp) && r(q.n.b) === r(c.n.dn)) || (r(q.n.a) === r(c.n.dn) && r(q.n.b) === r(c.n.dp)))) });
    });
    const rectifica = (c) => c.tipo === "rect" && viento.get(c).gen && viento.get(c).desc;
    // Continua: cada módulo o batería fija una diferencia de tensión entre sus redes
    const fuentes = comps.filter((c) => ["panel", "panel12", "bateria"].includes(c.tipo) || rectifica(c)).map((c) => ({ c, a: r(c.n.neg), b: r(c.n.pos), e: c.o.v || MOD.vmp, solar: c.tipo.startsWith("panel"), viento: c.tipo === "rect" }));
    const vecinas = new Map(), agrega = (k, x) => { if (!vecinas.has(k)) vecinas.set(k, []); vecinas.get(k).push(x); }; fuentes.forEach((q) => { if (q.a === q.b) faltas.push({ t: `${q.c.nombre} en cortocircuito: su positivo y su negativo quedaron unidos.`, corto: true }); else { agrega(q.a, [q.b, q.e, q]); agrega(q.b, [q.a, -q.e, q]); } });
    let g = 0; vecinas.forEach((_, k) => { if (v.has(k)) return; g += 1; v.set(k, 0); grupo.set(k, g); const cola = [k]; while (cola.length) { const x = cola.pop(); vecinas.get(x).forEach(([y, e]) => { if (!v.has(y)) { v.set(y, v.get(x) + e); grupo.set(y, g); cola.push(y); } }); } });
    if (fuentes.some((q) => q.a !== q.b && Math.abs(v.get(q.b) - v.get(q.a) - q.e) > 0.01)) faltas.push({ t: "Hay ramas en paralelo con distinta tensión: deben tener la misma cantidad de módulos o baterías, y la misma polaridad.", corto: true });
    const tension = (p, n) => { const a = r(p), b = r(n); return v.has(a) && grupo.get(a) === grupo.get(b) ? v.get(a) - v.get(b) : null; };
    // Módulos o baterías que de verdad aportan entre dos bornes: se podan las ramas que no cierran circuito
    const aportan = (p, n) => {
      let l = fuentes.filter((q) => q.a !== q.b && grupo.get(q.a) === grupo.get(r(p))).map((q) => ({ a: q.a, b: q.b, q })); l.push({ a: r(p), b: r(n) });
      for (let cambia = true; cambia;) { const g = new Map(); l.forEach((x) => [x.a, x.b].forEach((k) => g.set(k, (g.get(k) || 0) + 1))); const s = l.filter((x) => g.get(x.a) > 1 && g.get(x.b) > 1); cambia = s.length !== l.length; l = s; }
      return l.filter((x) => x.q).map((x) => x.q);
    };

    // Alterna: etiquetas de cada red. LS y NS son la salida de un inversor que forma su propia red
    const et = new Map(), pon = (n, e) => { const k = r(n); if (!et.has(k)) et.set(k, new Set()); et.get(k).add(e); }, tiene = (n, e) => { const s = et.get(r(n)); return Boolean(s && s.has(e)); };
    fuentes.forEach((q) => { pon(q.c.n.neg, "CC"); pon(q.c.n.pos, "CC"); });
    comps.forEach((c) => { if (c.tipo === "tierra") pon(c.nodos[0], "PE"); if (c.tipo === "red" && !c.abierto) { pon(c.n.L, "L1"); pon(c.n.N, "N"); } if (c.tipo === "red3" && !c.abierto) ["L1", "L2", "L3", "N"].forEach((k) => pon(c.n[k], k)); });

    aeros.forEach((a) => FASES.forEach((k) => pon(a.n[k], `G:${a.id}:${k}`)));

    const est = new Map(); comps.forEach((c) => est.set(c, { ...(viento.get(c) || {}) }));
    const entradas = (c) => { const l = []; for (let i = 1; c.n[`p${i}`]; i++) { const t = tension(c.n[`p${i}`], c.n[`m${i}`]), e = { i, t, serie: 0, paralelo: 0, ok: false }; if (t !== null) { const u = c.o.vmod || MOD.vmp, l1 = aportan(c.n[`p${i}`], c.n[`m${i}`]), k = l1.filter((q) => q.solar).length, eo = l1.filter((q) => q.viento).length; e.serie = Math.round(t / u); e.paralelo = e.serie > 0 ? k / e.serie : 0; e.modulos = k; e.frio = t * ((MOD.voc * FRIO) / MOD.vmp); e.ok = t >= (c.o.vmin || 90) && e.frio <= (c.o.vmax || 600) && Number.isInteger(e.paralelo); if (eo) Object.assign(e, { viento: eo, serie: 0, paralelo: eo, frio: t, ok: eo === l1.length && t >= (c.o.vmin || 90) && t <= (c.o.vmax || 600) }); } l.push(e); } return l; };
    const bateriaOk = (c) => { const t = tension(c.n.bp, c.n.bn); return { t, ok: t !== null && Math.abs(t - c.o.vb) < c.o.vb * 0.1, n: t === null ? 0 : aportan(c.n.bp, c.n.bn).filter((q) => q.c.tipo === "bateria").length }; };
    comps.forEach((c) => {
      const e = est.get(c); if (c.n.p1) { e.pv = entradas(c); if (c.tipo !== "repartidor") e.pv.forEach((x) => { if (x.t !== null && x.t < -1) faltas.push({ t: `Polaridad invertida en ${c.nombre}${e.pv.length > 1 ? `, entrada ${x.i}` : ""}: llegan ${num(x.t)} V.` }); else if (x.t !== null && x.frio > (c.o.vmax || 600)) faltas.push({ t: `${c.nombre}: ${num(x.frio)} V en frío superan los ${c.o.vmax || 600} V que admite.` }); }); }
      if (c.n.bp) { e.bat = bateriaOk(c); if (e.bat.t !== null && e.bat.t < -1) faltas.push({ t: `Polaridad invertida en la batería de ${c.nombre}.`, corto: true }); else if (e.bat.t !== null && !e.bat.ok && c.tipo !== "regulador") faltas.push({ t: `${c.nombre} pide ${c.o.vb} V y el banco entrega ${num(e.bat.t)} V.` }); }
      if (c.tipo === "aislado") { e.marcha = e.bat.ok; if (e.marcha) { pon(c.n.SL, "LS"); pon(c.n.SN, "NS"); } }
      if (c.tipo === "hibrido") { e.red = tiene(c.n.L, "L1") && tiene(c.n.N, "N"); e.sol = e.pv.some((x) => x.ok); e.respaldo = e.bat.ok || e.sol; e.marcha = e.respaldo; if (e.respaldo) { pon(c.n.SL, "LS"); pon(c.n.SN, "NS"); } }
    });
    comps.forEach((c) => {
      const e = est.get(c);
      if (c.tipo === "inversor" || c.tipo === "micro") { e.red = tiene(c.n.L, "L1") && tiene(c.n.N, "N"); e.sol = e.pv.some((x) => x.ok); e.marcha = e.red && e.sol; }
      if (c.tipo === "inversor3") { e.red = ["L1", "L2", "L3"].every((k) => ["L1", "L2", "L3"].some((q) => tiene(c.n[k], q))) && new Set(["L1", "L2", "L3"].map((k) => r(c.n[k]))).size === 3 && tiene(c.n.N, "N"); e.sol = e.pv.some((x) => x.ok); e.marcha = e.red && e.sol; }
      if (c.tipo === "regulador") { e.sol = e.pv.some((x) => x.ok); e.marcha = e.sol && e.bat.ok; }
      if (c.tipo === "rect") e.marcha = Boolean(rectifica(c));
      if (c.tipo === "ctrl") e.marcha = Boolean(e.gen && e.desc && e.bat.ok);
      if (c.tipo === "ctrlhib") { e.sol = e.pv.some((x) => x.ok); e.marcha = Boolean(e.gen && e.desc && e.bat.ok); }
      if (c.tipo === "aerocc") { const t = tension(c.n.pos, c.n.neg); e.t = t; e.marcha = t !== null && Math.abs(t - c.o.v) < c.o.v * 0.1; if (t !== null && t < -1) faltas.push({ t: `Polaridad invertida en ${c.nombre}: la batería se descarga por el rectificador.`, corto: true }); else if (t !== null && !e.marcha) faltas.push({ t: `${c.nombre} pide ${c.o.v} V y el banco entrega ${num(t)} V.` }); }
      if (CARGAS.includes(c.tipo)) e.marcha = (tiene(c.n.L, "L1") && tiene(c.n.N, "N")) || (tiene(c.n.L, "LS") && tiene(c.n.N, "NS"));
      if (c.tipo === "luzcc") { const t = tension(c.n.p, c.n.n); e.marcha = t !== null && Math.abs(t - 12) < 2; if (t !== null && t > 15) faltas.push({ t: `${c.nombre} recibe ${num(t)} V: se quema.` }); }
      if (c.n.pe) e.tierra = tiene(c.n.pe, "PE");
    });
    // La turbina gira cargada si algún controlador la toma; suelta, se embala
    aeros.forEach((a) => { const e = est.get(a), usa = comps.filter((c) => est.get(c).gen === a); e.frenada = frenada(a); e.marcha = usa.some((c) => est.get(c).marcha); e.suelta = !e.marcha && !e.frenada && cables.some((k) => k.some((q) => q.comp === a && FASES.includes(q.clave))); });
    const vistas = new Set(); et.forEach((s) => {
      const f3 = ["L1", "L2", "L3", "N"].filter((x) => s.has(x)); let t = null; const gs = [...s].filter((x) => x.startsWith("G:")), turbinas = new Set(gs.map((x) => x.split(":")[1])).size;
      if (turbinas > 1) t = ["Dos aerogeneradores quedaron en paralelo en alterna: sus frecuencias no coinciden. Júntalos en continua, después de rectificar.", true]; else if (gs.length > 1) t = ["Se unieron dos fases del aerogenerador: la turbina se frena de golpe.", true]; else if (gs.length && s.has("PE")) t = ["Una fase del aerogenerador quedó unida a tierra.", true]; else if (gs.length && (f3.length || s.has("LS") || s.has("NS") || s.has("CC"))) t = ["El aerogenerador quedó unido sin rectificar: su tensión y su frecuencia cambian con el viento.", true];
      else if (f3.length > 1) t = [`Cortocircuito en alterna: se unieron ${f3.slice(0, -1).join(", ")} y ${f3[f3.length - 1]}.`, true]; else if (s.has("CC") && (f3.length || s.has("LS") || s.has("NS"))) t = ["Se unieron un conductor de continua y uno de alterna.", true]; else if (s.has("LS") && s.has("NS")) t = ["La salida del inversor quedó en cortocircuito.", true]; else if (s.has("LS") && f3.length || s.has("NS") && f3.some((x) => x !== "N")) t = ["La salida del inversor quedó unida a la red: son dos fuentes sin sincronizar.", true];
      else if (s.has("PE") && (f3.some((x) => x !== "N") || s.has("LS"))) t = ["Una fase quedó unida a tierra: el diferencial abre.", true]; else if (s.has("PE") && (s.has("N") || s.has("NS"))) t = ["El neutro y la tierra quedaron unidos aguas abajo: el diferencial abre.", true]; else if (s.has("PE") && s.has("CC")) t = ["Un polo de continua quedó unido a tierra: el inversor detecta la fuga y no parte.", true];
      if (t && !vistas.has(t[0])) { vistas.add(t[0]); faltas.push({ t: t[0], corto: t[1] }); }
    });
    return { r, est, faltas, tension, tiene, et, v, grupo };
  }

  const generadores = ["inversor", "inversor3", "hibrido", "micro", "regulador", "ctrlhib"];
  /* Devuelve { faltas, revision: [{ t, ok, d }], completo, est, culpable, vivos }. revision es la lista que ve la persona. */
  function analizar(caso, comps, cables) {
    const x = estudiar(comps, cables), rev = [], si = (t, ok, d = "") => rev.push({ t, ok: Boolean(ok), d }), de = (...t) => comps.filter((c) => t.includes(c.tipo)), { est } = x;
    de(...EOLICOS).forEach((c) => { const e = est.get(c); si(`${c.nombre}: tres fases de la turbina`, e.gen, e.gen ? `${e.gen.o.vg} V` : ""); si(`${c.nombre}: resistencia de descarga`, e.desc); if (e.bat) si(`${c.nombre}: salida al banco`, e.bat.ok, e.bat.t === null ? "" : `${num(e.bat.t, 1)} V`); });
    de("aerocc").forEach((c) => si(`${c.nombre}: carga la batería`, est.get(c).marcha, est.get(c).t === null ? "" : `${num(est.get(c).t)} V`));
    de(...generadores).forEach((c) => {
      const e = est.get(c), plan = caso.arreglo && caso.arreglo[c.id];
      if (e.pv) e.pv.forEach((q) => { const pide = plan && plan[q.i - 1]; if (!pide) return; if (pide[0] === "viento") { si(`${c.nombre}: ${pide[1] > 1 ? `${pide[1]} turbinas rectificadas` : "continua del rectificador"}`, q.ok && q.viento === pide[1], q.t === null ? "Sin tensión" : `${num(q.t)} V`); return; } const [s, p] = pide, ok = q.ok && q.serie === s && q.paralelo === p; si(`${c.nombre}${e.pv.length > 1 ? `, entrada ${q.i}` : ""}: ${p > 1 ? `${p} strings` : s === 1 ? "un módulo" : "un string"}${s === 1 ? "" : ` de ${s} módulos`}`, ok, q.t === null ? "Sin tensión" : `${num(q.t)} V`); });
      if (c.tipo === "regulador") si(`${c.nombre}: salida al banco de ${c.o.vb} V`, e.bat.ok, e.bat.t === null ? "" : `${num(e.bat.t)} V`);
      if (c.tipo === "hibrido") si(caso.bancos ? `${c.nombre}: ${caso.bancos} baterías en paralelo` : `${c.nombre}: batería conectada`, e.bat.ok && (!caso.bancos || e.bat.n === caso.bancos), e.bat.t === null ? "" : `${num(e.bat.t, 1)} V`);
      if (["inversor", "inversor3", "micro", "hibrido"].includes(c.tipo)) si(`${c.nombre}: conectado a la red`, e.red, c.tipo === "inversor3" ? "380 V" : "220 V");
    });
    de("aislado").forEach((c) => si(`${c.nombre}: alimentado por el banco`, est.get(c).bat.ok, est.get(c).bat.t === null ? "" : `${num(est.get(c).bat.t)} V`));
    de(...CARGAS, "luzcc").forEach((c) => si(`${c.nombre}: con energía`, est.get(c).marcha));

    // Una protección vale si, al abrir cada uno de sus polos, algo que estaba andando se detiene
    const anda = (y) => comps.map((c) => { const e = y.est.get(c); return [e.marcha, e.red, Boolean(e.gen), ...(e.pv || []).flatMap((q) => [q.ok, q.ok ? q.modulos + (q.viento || 0) : 0]), e.bat && e.bat.ok, e.bat && e.bat.ok ? e.bat.n : 0].map(Number).join(","); }).join("|"), base = anda(x);
    comps.filter((c) => c.corta).forEach((c) => {
      if (c.abierto) { si(`${c.nombre}: ${c.tipo === "freno" ? "en marcha" : "cerrado y en servicio"}`, false, c.tipo === "freno" ? "Frenada" : "Abierto"); return; } const ok = !x.faltas.length && c.une.every(([a]) => anda(estudiar(comps, cables, c, a)) !== base); let d = "";
      if (ok && ["id2", "id4"].includes(c.tipo) && comps.some((q) => ["tm2", "tm4"].includes(q.tipo))) d = "Protege personas"; si(`${c.nombre}: ${c.tipo === "freno" ? "detiene la turbina" : "corta todos sus polos"}`, ok, d);
    });
    de("dpscc").forEach((c) => { const t = x.tension(c.n.p, c.n.n); si(`${c.nombre}: entre polos y a tierra`, t !== null && t > 1 && est.get(c).tierra && comps.some((q) => est.get(q).pv && est.get(q).pv.some((m) => m.i && x.r(q.n[`p${m.i}`]) === x.r(c.n.p) && x.r(q.n[`m${m.i}`]) === x.r(c.n.n)))); });
    de("dps3").forEach((c) => { const q = FASES.map((k) => x.r(c.n[k])); si(`${c.nombre}: entre fases y a tierra`, est.get(c).tierra && new Set(q).size === 3 && comps.some((a) => a.tipo === "aero" && FASES.every((k) => q.includes(x.r(a.n[k]))))); });
    if (comps.some((c) => c.tipo === "tierra")) { const l = comps.filter((c) => c.n.pe && !c.tipo.startsWith("dps")), hay = l.filter((c) => est.get(c).tierra).length; si("Tierra de protección en marcos y equipos", hay === l.length, `${hay} de ${l.length}`); }
    de("medidor").forEach((c) => { const i = comps.find((q) => q.id === caso.controla); si("Comunicación entre medidor e inversor", x.r(c.n.com) === x.r(i.n.com)); });
    de("conmutador").forEach((c) => { const p = c.pos, prueba = [1, 2].map((k) => { c.pos = k; const y = estudiar(comps, cables), ok = !y.faltas.length && de(...CARGAS).every((q) => y.est.get(q).marcha); c.pos = p; return ok; }); si("Conmutador: la casa funciona con la red (1)", prueba[0]); si(`Conmutador: la casa funciona con el ${c.o.otra || "sol"} (2)`, prueba[1]); });
    const completo = !x.faltas.length && rev.length > 0 && rev.every((q) => q.ok);
    let culpable = null; if (x.faltas.some((q) => q.corto)) for (let i = cables.length - 1; i >= 0 && !culpable; i--) if (!estudiar(comps, cables.filter((_, k) => k !== i)).faltas.some((q) => q.corto)) culpable = cables[i];
    // Cables con energía: los que están en una red con fuente activa
    const vivos = new Set(); if (!x.faltas.length) cables.forEach((k) => { const s = x.et.get(x.r(k[0])); if (!s) return; const g = [...s].find((q) => q.startsWith("G:")); if (g) { if (est.get(comps.find((c) => c.id === g.split(":")[1])).marcha) vivos.add(k); return; } if (["L1", "L2", "L3", "LS"].some((q) => s.has(q)) || (s.has("CC") && comps.some((c) => { const e = est.get(c); return (e.pv && e.pv.some((q) => q.ok && x.grupo.get(x.r(c.n[`p${q.i}`])) === x.grupo.get(x.r(k[0])))) || (c.tipo === "aerocc" && e.marcha && x.grupo.get(x.r(c.n.pos)) === x.grupo.get(x.r(k[0]))) || (e.bat && e.bat.ok && x.grupo.get(x.r(c.n.bp)) === x.grupo.get(x.r(k[0]))); }))) vivos.add(k); });
    const kw = comps.reduce((t, c) => { const e = est.get(c); if (c.tipo.startsWith("aero")) return t + (e.marcha && !x.faltas.length ? c.o.kw * 1000 : 0); return e.pv && e.marcha && !x.faltas.length ? t + e.pv.reduce((a, q) => a + (q.ok ? q.modulos : 0), 0) * (c.o.pmod || 550) : t; }, 0) / 1000;
    return { ...x, revision: rev, completo, culpable, vivos, kw };
  }

  /* ---------- Los 24 casos ---------- */

  const P = (n, k = 1) => Array.from({ length: n }, (_, i) => [`m${i + k}`, "panel", {}]); const P12 = (n) => Array.from({ length: n }, (_, i) => [`m${i + 1}`, "panel12", { v: 18, pmod: 180 }]);
  const serie = (a, b) => Array.from({ length: b - a }, (_, i) => `m${a + i}.pos m${a + i + 1}.neg`), marcos = (a, b, t = 1) => Array.from({ length: b - a + 1 }, (_, i) => `m${a + i}.pe tie.t${t + i}`);
  const GRUPOS = [["red", "Con la red", "Inversor de string: del primer arreglo al sistema completo."], ["micro", "Microinversores", "Un inversor pequeño por módulo, en alterna desde el techo."], ["cero", "Sin inyección", "Control de inyección cero, según el RIC N°09."], ["bat", "Con baterías", "Inversores híbridos, respaldo y auto eléctrico."], ["aislado", "Aislados", "Sin red: regulador, banco e inversor."], ["tri", "Trifásico", "Hogares y talleres con empalme trifásico."]];
  const CASOS = [
    { g: "red", t: "El primer string", o: "Une cuatro módulos en serie, positivo con negativo, y lleva los extremos al inversor. Después conecta su salida al empalme.", filas: [P(4), [["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2 }], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos inv.p1", "m1.neg inv.m1", "inv.L red.L", "inv.N red.N"] },
    { g: "red", t: "Seccionador en continua", o: "El arreglo entrega tensión mientras haya sol. Intercala el seccionador, con los dos polos, para trabajar sin peligro en el inversor.", filas: [P(4), [["sec", "seccionador"], ["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2 }], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos sec.ip", "m1.neg sec.in", "sec.op inv.p1", "sec.on inv.m1", "inv.L red.L", "inv.N red.N"] },
    { g: "red", t: "Protecciones de alterna", o: "Entre el inversor y el empalme van un termomagnético y un diferencial, ambos cortando fase y neutro.", filas: [P(4), [["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2 }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 16 }], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos inv.p1", "m1.neg inv.m1", "inv.L dif.iL", "inv.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL red.L", "tm.oN red.N"] },
    { g: "red", t: "Tierra de los marcos", o: "Une cada marco y el inversor a la barra de tierra. Cada equipo lleva su propio conductor.", filas: [P(4), [["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2 }], ["tie", "tierra", { n: 5 }], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), ...marcos(1, 4), "inv.pe tie.t5", "m4.pos inv.p1", "m1.neg inv.m1", "inv.L red.L", "inv.N red.N"] },
    { g: "red", t: "Descargador de sobretensión", o: "El DPS se conecta en paralelo: un borne a cada polo y el tercero a tierra. No va en el camino de la corriente.", filas: [P(4), [["sec", "seccionador"], ["dps", "dpscc"], ["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2 }], ["tie", "tierra", { n: 6 }], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), ...marcos(1, 4), "inv.pe tie.t5", "dps.pe tie.t6", "m4.pos sec.ip", "m1.neg sec.in", "sec.op inv.p1", "sec.on inv.m1", "sec.op dps.p", "sec.on dps.n", "inv.L red.L", "inv.N red.N"] },
    { g: "red", t: "Dos aguas, dos entradas", o: "Tres módulos miran al oriente y tres al poniente. Cada orientación va a su propia entrada MPPT.", filas: [P(6), [["inv", "inversor", { nombre: "Inversor 3 kW", kw: 3, mppt: 2 }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 20 }], ["red", "red"]]], arreglo: { inv: [[3, 1], [3, 1]] }, sol: [...serie(1, 3), ...serie(4, 6), "m3.pos inv.p1", "m1.neg inv.m1", "m6.pos inv.p2", "m4.neg inv.m2", "inv.L dif.iL", "inv.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL red.L", "tm.oN red.N"] },
    { g: "red", t: "Strings en paralelo", o: "Dos strings de tres módulos se juntan en el repartidor. Cada uno pasa antes por sus fusibles, en ambos polos.", filas: [P(6), [["f1", "fusibles", { nombre: "Fusibles gPV 1" }], ["rep", "repartidor"], ["f2", "fusibles", { nombre: "Fusibles gPV 2" }]], [["inv", "inversor", { nombre: "Inversor 3 kW", kw: 3 }], ["red", "red"]]], arreglo: { inv: [[3, 2]] }, sol: [...serie(1, 3), ...serie(4, 6), "m3.pos f1.ip", "m1.neg f1.in", "m6.pos f2.ip", "m4.neg f2.in", "f1.op rep.p1", "f1.on rep.n1", "f2.op rep.p4", "f2.on rep.n4", "rep.p2 inv.p1", "rep.n2 inv.m1", "inv.L red.L", "inv.N red.N"] },
    { g: "red", t: "Casa completa de 3 kW", o: "El sistema como se declara: seccionador, DPS, tierra, diferencial y termomagnético, conectado a las barras del tablero junto con la casa.", filas: [P(6), [["sec", "seccionador"], ["dps", "dpscc"], ["inv", "inversor", { nombre: "Inversor 3 kW", kw: 3 }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 20 }], ["tie", "tierra", { n: 9 }]], [["tab", "tablero"], ["luz", "luz"], ["red", "red"]]], arreglo: { inv: [[6, 1]] }, sol: [...serie(1, 6), ...marcos(1, 6), "inv.pe tie.t7", "dps.pe tie.t8", "luz.pe tie.t9", "m6.pos sec.ip", "m1.neg sec.in", "sec.op inv.p1", "sec.on inv.m1", "sec.op dps.p", "sec.on dps.n", "inv.L dif.iL", "inv.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL tab.L1", "tm.oN tab.N1", "tab.L2 luz.L", "tab.N2 luz.N", "tab.L4 red.L", "tab.N4 red.N"] },
    { g: "micro", t: "Un módulo y su microinversor", o: "El módulo se conecta directo al microinversor. Del techo ya baja corriente alterna.", filas: [P(1), [["u1", "micro", { nombre: "Microinversor 500 W", kw: 0.5, vmin: 22, vmax: 60 }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 6 }], ["red", "red"]]], arreglo: { u1: [[1, 1]] }, sol: ["m1.pos u1.p1", "m1.neg u1.m1", "u1.L dif.iL", "u1.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL red.L", "tm.oN red.N"] },
    { g: "micro", t: "Microinversor doble", o: "Cada módulo tiene su entrada. No los unas en serie: el equipo trabaja con la tensión de uno solo.", filas: [P(2), [["u1", "micro", { nombre: "Microinversor 1 kW", kw: 1, mppt: 2, vmin: 22, vmax: 60 }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 6 }], ["red", "red"]], [["tie", "tierra", { n: 3 }]]], arreglo: { u1: [[1, 1], [1, 1]] }, sol: ["m1.pos u1.p1", "m1.neg u1.m1", "m2.pos u1.p2", "m2.neg u1.m2", ...marcos(1, 2), "u1.pe tie.t3", "u1.L dif.iL", "u1.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL red.L", "tm.oN red.N"] },
    { g: "micro", t: "Tres microinversores en ramal", o: "Las salidas se unen en paralelo, una tras otra, y el ramal baja a un solo diferencial y un solo termomagnético.", filas: [P(3), [1, 2, 3].map((i) => [`u${i}`, "micro", { nombre: `Micro ${i}, 500 W`, kw: 0.5, vmin: 22, vmax: 60 }]), [["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 10 }], ["red", "red"]]], arreglo: { u1: [[1, 1]], u2: [[1, 1]], u3: [[1, 1]] }, sol: [...[1, 2, 3].flatMap((i) => [`m${i}.pos u${i}.p1`, `m${i}.neg u${i}.m1`]), "u1.L u2.L", "u1.N u2.N", "u2.L u3.L", "u2.N u3.N", "u3.L dif.iL", "u3.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL red.L", "tm.oN red.N"] },
    { g: "micro", t: "Ramal completo con tablero", o: "Dos microinversores dobles, tierra en marcos y equipos, y conexión a las barras del tablero con los enchufes de la casa.", filas: [P(4), [["u1", "micro", { nombre: "Micro 1, 1 kW", kw: 1, mppt: 2, vmin: 22, vmax: 60 }], ["u2", "micro", { nombre: "Micro 2, 1 kW", kw: 1, mppt: 2, vmin: 22, vmax: 60 }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 16 }], ["tie", "tierra", { n: 7 }]], [["tab", "tablero"], ["ench", "enchufe"], ["red", "red"]]], arreglo: { u1: [[1, 1], [1, 1]], u2: [[1, 1], [1, 1]] }, sol: ["m1.pos u1.p1", "m1.neg u1.m1", "m2.pos u1.p2", "m2.neg u1.m2", "m3.pos u2.p1", "m3.neg u2.m1", "m4.pos u2.p2", "m4.neg u2.m2", ...marcos(1, 4), "u1.pe tie.t5", "u2.pe tie.t6", "ench.pe tie.t7", "u1.L u2.L", "u1.N u2.N", "u2.L dif.iL", "u2.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL tab.L1", "tm.oN tab.N1", "tab.L2 ench.L", "tab.N2 ench.N", "tab.L4 red.L", "tab.N4 red.N"] },
    { g: "cero", t: "Inyección cero", o: "El medidor va junto al empalme, por donde pasa toda la energía, y le avisa al inversor para que no entregue de más a la red.", controla: "inv", filas: [P(4), [["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2, datos: true }], ["tm", "tm2", { a: 16 }], ["tab", "tablero"]], [["luz", "luz"], ["med", "medidor"], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos inv.p1", "m1.neg inv.m1", "inv.L tm.iL", "inv.N tm.iN", "tm.oL tab.L1", "tm.oN tab.N1", "tab.L2 luz.L", "tab.N2 luz.N", "tab.L4 med.oL", "tab.N4 med.oN", "med.iL red.L", "med.iN red.N", "med.com inv.com"] },
    { g: "cero", t: "Inyección cero protegida", o: "Agrega seccionador, diferencial y tierra al sistema sin inyección. El medidor sigue siendo lo primero después del empalme.", controla: "inv", filas: [P(4), [["sec", "seccionador"], ["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2, datos: true }], ["dif", "id2", { ma: 30 }], ["tm", "tm2", { a: 16 }], ["tie", "tierra", { n: 6 }]], [["tab", "tablero"], ["ench", "enchufe"], ["med", "medidor"], ["red", "red"]]], arreglo: { inv: [[4, 1]] }, sol: [...serie(1, 4), ...marcos(1, 4), "inv.pe tie.t5", "ench.pe tie.t6", "m4.pos sec.ip", "m1.neg sec.in", "sec.op inv.p1", "sec.on inv.m1", "inv.L dif.iL", "inv.N dif.iN", "dif.oL tm.iL", "dif.oN tm.iN", "tm.oL tab.L1", "tm.oN tab.N1", "tab.L2 ench.L", "tab.N2 ench.N", "tab.L4 med.oL", "tab.N4 med.oN", "med.iL red.L", "med.iN red.N", "med.com inv.com"] },
    { g: "bat", t: "Híbrido con batería", o: "El inversor híbrido recibe los módulos, la batería y la red. Protege la batería con su propio seccionador fusible.", filas: [P(4), [["bat", "bateria", { nombre: "Batería 51 V, 5 kWh", v: 51.2, kwh: 5 }], ["fb", "fusibles", { nombre: "Fusible de batería" }], ["hib", "hibrido", { nombre: "Híbrido 3 kW", kw: 3, vb: 51.2 }], ["red", "red"]]], arreglo: { hib: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos hib.p1", "m1.neg hib.m1", "bat.pos fb.ip", "bat.neg fb.in", "fb.op hib.bp", "fb.on hib.bn", "hib.L red.L", "hib.N red.N"] },
    { g: "bat", t: "Respaldo ante cortes", o: "Las cargas críticas cuelgan de la salida de respaldo. Corta el empalme y mira cómo las luces siguen encendidas.", filas: [P(4), [["bat", "bateria", { nombre: "Batería 51 V, 5 kWh", v: 51.2, kwh: 5 }], ["fb", "fusibles", { nombre: "Fusible de batería" }], ["hib", "hibrido", { nombre: "Híbrido 3 kW", kw: 3, vb: 51.2 }], ["tm", "tm2", { nombre: "TM de red", a: 20 }], ["red", "red"]], [["dif", "id2", { nombre: "ID de respaldo", ma: 30 }], ["luz", "luz", { nombre: "Luces críticas" }]]], arreglo: { hib: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos hib.p1", "m1.neg hib.m1", "bat.pos fb.ip", "bat.neg fb.in", "fb.op hib.bp", "fb.on hib.bn", "hib.L tm.iL", "hib.N tm.iN", "tm.oL red.L", "tm.oN red.N", "hib.SL dif.iL", "hib.SN dif.iN", "dif.oL luz.L", "dif.oN luz.N"] },
    { g: "bat", t: "Dos baterías en paralelo", o: "Para doblar la energía sin cambiar la tensión, une las baterías en paralelo en el repartidor: positivo con positivo.", filas: [P(4), [["b1", "bateria", { nombre: "Batería 1, 51 V", v: 51.2, kwh: 5 }], ["b2", "bateria", { nombre: "Batería 2, 51 V", v: 51.2, kwh: 5 }], ["rep", "repartidor"], ["fb", "fusibles", { nombre: "Fusible de batería" }]], [["hib", "hibrido", { nombre: "Híbrido 5 kW", kw: 5, vb: 51.2 }], ["red", "red"]]], arreglo: { hib: [[4, 1]] }, bancos: 2, sol: [...serie(1, 4), "m4.pos hib.p1", "m1.neg hib.m1", "b1.pos rep.p1", "b1.neg rep.n1", "b2.pos rep.p2", "b2.neg rep.n2", "rep.p4 fb.ip", "rep.n4 fb.in", "fb.op hib.bp", "fb.on hib.bn", "hib.L red.L", "hib.N red.N"] },
    { g: "bat", t: "Batería sobre un sistema existente", o: "Ya hay un inversor de string. Agrega un híbrido con batería, ambos unidos en las barras del tablero: es el acople en alterna.", filas: [[...P(3), ["bat", "bateria", { nombre: "Batería 51 V, 5 kWh", v: 51.2, kwh: 5 }], ["fb", "fusibles", { nombre: "Fusible de batería" }]], [["inv", "inversor", { nombre: "Inversor 2 kW", kw: 2 }], ["t1", "tm2", { nombre: "TM solar", a: 16 }], ["hib", "hibrido", { nombre: "Híbrido 3 kW", kw: 3, vb: 51.2 }], ["t2", "tm2", { nombre: "TM híbrido", a: 20 }]], [["tab", "tablero"], ["red", "red"]]], arreglo: { inv: [[3, 1]] }, sol: [...serie(1, 3), "m3.pos inv.p1", "m1.neg inv.m1", "bat.pos fb.ip", "bat.neg fb.in", "fb.op hib.bp", "fb.on hib.bn", "inv.L t1.iL", "inv.N t1.iN", "t1.oL tab.L1", "t1.oN tab.N1", "hib.L t2.iL", "hib.N t2.iN", "t2.oL tab.L2", "t2.oN tab.N2", "tab.L4 red.L", "tab.N4 red.N"] },
    { g: "bat", t: "Sol para el auto eléctrico", o: "El cargador va en su propio circuito, con termomagnético y diferencial, desde las mismas barras donde entrega el inversor. Si el cargador no detecta fugas de 6 mA en continua, el diferencial debe ser tipo B.", filas: [P(6), [["inv", "inversor", { nombre: "Inversor 3 kW", kw: 3 }], ["t1", "tm2", { nombre: "TM solar", a: 20 }], ["tab", "tablero"], ["red", "red"]], [["t2", "tm2", { nombre: "TM cargador", a: 40 }], ["dif", "id2", { nombre: "ID cargador", ma: 30 }], ["ev", "auto"], ["tie", "tierra", { n: 8 }]]], arreglo: { inv: [[6, 1]] }, sol: [...serie(1, 6), ...marcos(1, 6), "inv.pe tie.t7", "ev.pe tie.t8", "m6.pos inv.p1", "m1.neg inv.m1", "inv.L t1.iL", "inv.N t1.iN", "t1.oL tab.L1", "t1.oN tab.N1", "tab.L2 t2.iL", "tab.N2 t2.iN", "t2.oL dif.iL", "t2.oN dif.iN", "dif.oL ev.L", "dif.oN ev.N", "tab.L4 red.L", "tab.N4 red.N"] },
    { g: "aislado", t: "Kit de 12 V", o: "Módulo, regulador, batería y una luz en continua. Conecta primero la batería al regulador y después el módulo.", filas: [P12(1), [["reg", "regulador", { nombre: "Regulador 20 A", vb: 12, vmin: 15, vmax: 60, vmod: 18, pmod: 180, a: 20 }], ["fb", "fusibles", { nombre: "Fusible de batería" }], ["bat", "bateria", { nombre: "Batería 12 V", v: 12 }], ["luz", "luzcc"]]], arreglo: { reg: [[1, 1]] }, sol: ["m1.pos reg.p1", "m1.neg reg.m1", "reg.bp fb.ip", "reg.bn fb.in", "fb.op bat.pos", "fb.on bat.neg", "reg.bp luz.p", "reg.bn luz.n"] },
    { g: "aislado", t: "Cabaña a 24 V", o: "Dos baterías de 12 V en serie forman el banco de 24 V. De él sale el inversor que alimenta la luz en 220 V.", filas: [[...P12(2), ["reg", "regulador", { nombre: "Regulador 24 V, 20 A", vb: 24, vmin: 30, vmax: 100, vmod: 18, pmod: 180, a: 20 }]], [["b1", "bateria", { nombre: "Batería 1, 12 V", v: 12 }], ["b2", "bateria", { nombre: "Batería 2, 12 V", v: 12 }], ["fb", "fusibles", { nombre: "Fusible de banco" }], ["ais", "aislado", { nombre: "Inversor 24 V, 1 kW", kw: 1, vb: 24 }], ["luz", "luz"]], [["tie", "tierra", { n: 2 }]]], arreglo: { reg: [[2, 1]] }, sol: ["m1.pos m2.neg", "m2.pos reg.p1", "m1.neg reg.m1", "b1.pos b2.neg", "b2.pos fb.ip", "b1.neg fb.in", "fb.op reg.bp", "fb.on reg.bn", "fb.op ais.bp", "fb.on ais.bn", "ais.SL luz.L", "ais.SN luz.N", "ais.pe tie.t1", "luz.pe tie.t2"] },
    { g: "aislado", t: "Parcela a 48 V", o: "Cuatro baterías en serie dan 48 V, y cuatro módulos en serie cargan el banco. La casa se protege con termomagnético y diferencial.", filas: [[...P12(4), ["reg", "regulador", { nombre: "Regulador 48 V, 30 A", vb: 48, vmin: 58, vmax: 150, vmod: 18, pmod: 180, a: 30 }]], [1, 2, 3, 4].map((i) => [`b${i}`, "bateria", { nombre: `Batería ${i}, 12 V`, v: 12 }]).concat([["fb", "fusibles", { nombre: "Fusible de banco" }]]), [["ais", "aislado", { nombre: "Inversor 48 V, 3 kW", kw: 3, vb: 48 }], ["tm", "tm2", { a: 20 }], ["dif", "id2", { ma: 30 }], ["ench", "enchufe"]]], arreglo: { reg: [[4, 1]] }, sol: [...serie(1, 4), "m4.pos reg.p1", "m1.neg reg.m1", "b1.pos b2.neg", "b2.pos b3.neg", "b3.pos b4.neg", "b4.pos fb.ip", "b1.neg fb.in", "fb.op reg.bp", "fb.on reg.bn", "fb.op ais.bp", "fb.on ais.bn", "ais.SL tm.iL", "ais.SN tm.iN", "tm.oL dif.iL", "tm.oN dif.iN", "dif.oL ench.L", "dif.oN ench.N"] },
    { g: "aislado", t: "Red o sol, nunca ambos", o: "El inversor aislado no se sincroniza con la red. El conmutador 1-0-2 elige una fuente y pasa siempre por cero: es la transferencia abierta.", filas: [[...P12(2), ["reg", "regulador", { nombre: "Regulador 24 V, 20 A", vb: 24, vmin: 30, vmax: 100, vmod: 18, pmod: 180, a: 20 }], ["fb", "fusibles", { nombre: "Fusible de banco" }], ["bat", "bateria", { nombre: "Batería 24 V", v: 24 }]], [["red", "red"], ["tm", "tm2", { nombre: "TM de red", a: 16 }], ["con", "conmutador"], ["ais", "aislado", { nombre: "Inversor 24 V, 1 kW", kw: 1, vb: 24 }], ["luz", "luz"]]], arreglo: { reg: [[2, 1]] }, enRed: ["tm"], sol: ["m1.pos m2.neg", "m2.pos reg.p1", "m1.neg reg.m1", "bat.pos fb.ip", "bat.neg fb.in", "fb.op reg.bp", "fb.on reg.bn", "fb.op ais.bp", "fb.on ais.bn", "red.L tm.iL", "red.N tm.iN", "tm.oL con.rL", "tm.oN con.rN", "ais.SL con.sL", "ais.SN con.sN", "con.oL luz.L", "con.oN luz.N"] },
    { g: "tri", t: "Trifásico de 5 kW", o: "Dos strings en dos entradas y salida a las tres fases. El termomagnético y el diferencial son de cuatro polos: también cortan el neutro.", filas: [[...P(8)].slice(0, 6), [["m7", "panel", {}], ["m8", "panel", {}], ["inv", "inversor3", { nombre: "Inversor 5 kW, 380 V", kw: 5, mppt: 2, vmin: 140, vmax: 1000 }], ["tie", "tierra", { n: 9 }]], [["dif", "id4", { ma: 30 }], ["tm", "tm4", { a: 10 }], ["red", "red3"]]], arreglo: { inv: [[4, 1], [4, 1]] }, sol: [...serie(1, 4), ...serie(5, 8), "m4.pos inv.p1", "m1.neg inv.m1", "m8.pos inv.p2", "m5.neg inv.m2", ...marcos(1, 8), "inv.pe tie.t9", ...["L1", "L2", "L3", "N"].flatMap((k) => [`inv.${k} dif.i${k}`, `dif.o${k} tm.i${k}`, `tm.o${k} red.${k}`])] },
  ].map((c, i) => ({ ...c, n: i + 1, id: `solar-${i + 1}` }));

  /* ---------- Cableado de cada caso: corriente, conductor y protección ---------- */

  const NORMALES = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200];
  const dos = (tipo, i, pide, tres, largo, metodo = "B1") => ["H07V", "THHN"].map((cable) => { const r = AL.dimensionar({ tipo, i, idis: pide, in: NORMALES.find((x) => x >= pide - 1e-9), tres, largo, cable, metodo, temp: 30, circuitos: 1, neutro: "lineal", fp: 1 }); return r.error ? "" : AL.nombreSeccion(cable, r.s); }).filter(Boolean).join(" o ");
  // Batería: 1,25 veces la corriente máxima del equipo y caída bajo 1,5 % (RGR N°06/2024, 10), en 2 m
  function banco(i, V) { const Q = AL.S, k = Q.findIndex((s, n) => s >= 2.5 && AL.CAPACIDAD[90].B1[n] >= 1.25 * i && (2 * 2 * i * AL.R20.flexible[n] * 1.275) / 1000 / V < 0.015); return { s: Q[k], a: NORMALES.find((x) => x >= i) }; }
  function cableado(caso) {
    const l = [], todos = caso.filas.flat(), de = (...t) => todos.filter(([, x]) => t.includes(x)), pon = (tramo, i, cable, prot, punto) => l.push({ tramo, i: i ? `${num(i, 1)} A` : "", cable, prot, punto }), R = "RGR N°02/2024", chico = de("panel12").length > 0, isc = chico ? 10.5 : MOD.isc, par = Math.max(1, ...Object.values(caso.arreglo).flat().map(([, p]) => p)), sec = de("seccionador").length, fus = de("fusibles").some(([, , o]) => /gPV/.test(o.nombre));
    if (de("micro").length) pon("Módulo a microinversor", 1.25 * MOD.isc, "Conectores MC4 del equipo", "Integrada", `${R}, 9.6`);
    else {
      const n = Object.values(caso.arreglo).flat()[0][0], cc = chico ? null : S.conductorCC(MOD, { por: par, largo: n }, 15, 60), k = AL.S.findIndex((s, i) => s >= 4 && (2 * 6 * 10 * AL.R20.flexible[i] * 1.275) / 1000 / (18 * n) < 0.03); // aislado: 6 m y caída bajo 3 %, criterio habitual
      pon("Módulos a " + (chico ? "regulador" : "inversor"), 1.25 * isc * par, `H1Z2Z2-K, ${num(chico ? AL.S[k] : cc.s)} mm²`, [fus ? "Fusibles gPV de 20 A" : "", sec ? "Seccionador bipolar" : ""].filter(Boolean).join(" y ") || "Protección del equipo", chico ? "Caída bajo 3 % en 6 m" : `${R}, 11.16 y 11.17`); }
    de("hibrido").forEach(([, , o]) => { const i = (o.kw * 1000) / (o.vb * 0.92), q = banco(i, o.vb); pon(`Batería a ${o.nombre[0].toLowerCase()}${o.nombre.slice(1)}`, i, `${num(q.s)} mm², flexible`, `Fusible de ${q.a} A, bipolar`, "RGR N°06/2024, 10 y 13"); });
    de("aislado").forEach(([, , o]) => { const i = (o.kw * 1000) / (o.vb * 0.9), q = banco(i, o.vb); pon("Banco a inversor", i, `${num(q.s)} mm², flexible`, `Fusible de ${q.a} A, bipolar`, "RGR N°06/2024, 10 y 13"); const x = (o.kw * 1000) / 220; pon("Inversor aislado a cargas", x, dos("sub", x, 1.25 * x, false, 10), `Termomagnético de ${NORMALES.find((n) => n >= 1.25 * x)} A`, "RIC N°04, tabla 4.4"); });
    de("regulador").forEach(([, , o]) => { const q = banco(o.a, o.vb); pon("Regulador a batería", o.a, `${num(Math.max(4, q.s))} mm², flexible`, `Fusible de ${o.a} A`, "RGR N°06/2024, 10"); });
    const micros = de("micro").reduce((s, [, , o]) => s + o.kw, 0); if (micros) { const i = (micros * 1000) / 220; pon("Ramal de microinversores", i, dos("sub", i, 1.25 * i, false, 15), `TM de ${NORMALES.find((n) => n >= 1.25 * i)} A, ID de 30 mA tipo A`, `${R}, 9.6 y 11.18`); }
    de("inversor", "inversor3", "hibrido").forEach(([, t, o]) => { const tres = t === "inversor3", c = S.conductorCA({ kw: o.kw, tres }, 12, "H07V", "B1", 30); pon(`${o.nombre} a tablero`, c.i, dos("sub", c.i, c.pide, tres, 12), `TM de ${c.term} A, ID de 30 mA tipo A`, `${R}, 11.18, 14.12 y 14.16`); });
    de("auto").forEach(() => pon("Circuito del cargador, 32 A", 1.1 * 32, dos("sub", 32, 40, false, 15), "TM de 40 A, ID de 30 mA tipo A con detección de 6 mA CC, o ID tipo B", "RIC N°15, 12.5.4 y 12.6.2")); if (de("medidor").length) pon("Medidor a inversor", 0, "Par trenzado apantallado, RS485", "Sin protección", "RIC N°09, 6.7"); if (de("tierra").length) pon("Tierra de marcos y equipos", 0, "4 mm², verde o verde-amarillo", "Sin interrupción", `${R}, 11.22`);
    return l;
  }
  const equipos = (caso) => { const m = new Map(); caso.filas.flat().forEach(([, t, o = {}]) => { const n = (o.nombre || NOMBRES[t]).replace(/^(Batería|Micro|Fusibles gPV) \d(, |$)/, (x, a, b) => a + (b ? " " : "")), k = n + (o.a ? ` de ${o.a} A` : "") + (o.ma ? ` de ${o.ma} mA, tipo A` : ""), q = /\d A de \d+ A/.test(k) ? n : k; m.set(q, (m.get(q) || 0) + 1); }); return [...m]; };

  // Lo que el ejercicio deja fuera y una obra lleva igual
  function faltaEnObra(caso) {
    const hay = (...t) => caso.filas.flat().some(([, x]) => t.includes(x)), l = [], techo = hay("inversor", "inversor3", "hibrido"); if (techo && caso.arreglo && !hay("seccionador")) l.push("seccionador en continua"); if (techo && !hay("dpscc")) l.push("descargador de sobretensión"); if (!hay("luzcc")) { if (!hay("tm2", "tm4")) l.push("termomagnético"); if (!hay("id2", "id4")) l.push("diferencial"); } if (!hay("tierra")) l.push("tierra de protección"); return l;
  }

  // En "Red o sol" las protecciones de la red se revisan con el conmutador en 1
  const original = analizar; const analizarCaso = (caso, comps, cables) => {
    if (!caso.enRed) return original(caso, comps, cables); const con = comps.find((c) => c.tipo === "conmutador"), r = original(caso, comps, cables), p = con.pos; con.pos = 1; const q = original(caso, comps, cables), qs = q.revision; con.pos = 2; const s = original(caso, comps, cables).revision; con.pos = p;
    r.revision = r.revision.map((x, i) => (/^Conmutador/.test(x.t) ? x : { ...x, ok: qs[i].ok || s[i].ok })); r.completo = !r.faltas.length && r.revision.every((x) => x.ok); return r;
  };

  return { TEMA: { clave: "ea-casos-solares", titulo: "Generación solar domiciliaria", archivo: "lamina-solar" }, TIPOS, NOMBRES, GRUPOS, CASOS, ANCHO, armar, cablesDe, analizar: analizarCaso, cableado, equipos, faltaEnObra, banco, MOD, NORMALES };
})();
if (typeof module !== "undefined") module.exports = CasosSolares;
