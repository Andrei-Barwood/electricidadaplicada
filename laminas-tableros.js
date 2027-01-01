/* Láminas A1 de Hogar e Industrial: unilineal, diagrama de conexiones y tabla de conexionado. En pantalla sus aparatos son ilustraciones que se mueven y cambian de tamaño; en la lámina van con los
   símbolos de simbolos.js, en filas y en el mismo orden en que se ven. Los cables son los que tendió la persona, con los mismos bornes.
   Lee components, wires, nodes, activeLevel y circuitAnalysis del simulador. Se ofrece mientras siga el cableado que completó la plantilla. */
(() => {
  "use strict";

  const HOGAR = typeof calcCuadroCargas === "function", FA = ["L1", "L2", "L3"], SALE = -1, ENTRA = 1; // los bornes de entrada van arriba

  /* ---------- Aparatos ---------- */

  // Bornes: [propiedad del simulador, distancia al centro, lado, letrero, nombre que espera el símbolo]
  const unidad = (t) => String(t || "").replace(/(\d)(m?A)\b/g, "$1 $2"), polos4 = (tipo) => (c) => ({ tipo, w: 180, h: 170, corta: true, b: [...FA, "N"].flatMap((k, i) => [[`in${k}`, -54 + i * 36, ENTRA, k], [`out${k}`, -54 + i * 36, SALE, k]]), dato: unidad(c.rating) });
  // Las fases primero y el neutro al final, como en las barras de Ejecución. En continua no son fases: van numeradas. El nombre, a la derecha
  const barra = (nombres) => (c) => {
    const n = c.bars.length, orden = n !== 4 ? [1, 0] : continua() ? [0, 1, 2, 3] : [1, 2, 3, 0], libre = 120, w = n * 84 + 50 + libre, letra = (i) => (n === 4 && continua() ? String(i + 1) : nombres[i]);
    const b = orden.flatMap((i, j) => { const x = (j - (n - 1) / 2) * 84 - libre / 2; return [[c.bars[i][0], x, ENTRA, letra(i)], [c.bars[i][1], x - 21, SALE, letra(i)], [c.bars[i][2], x + 21, SALE, letra(i)]]; });
    return { tipo: "polos", w, h: n * 15 + 120, libre, b, arma: (o, de) => { o.barras = orden.map((i) => c.bars[i].map(de)); o.rotulo = [w / 2 - libre / 2 - 4, 0, libre - 16]; }, dato: `${n} polos, 3 bornes en cada uno` };
  };
  const dos = (tipo, a, b, x = {}) => () => ({ tipo, w: 130, h: 120, b: [[a, -24, ENTRA, "+"], [b, 24, ENTRA, "−"]], ...x });
  const APARATOS = {
    // Hogar
    BoardBreaker: () => ({ tipo: "tm1", w: 92, h: 170, corta: true, b: [["inNode", 0, ENTRA, "L"], ["outNode", 0, SALE, "L"]], dato: "Un polo" }), BoardDifferential: () => ({ tipo: "id2", w: 120, h: 170, corta: true, b: [["inL", -22, ENTRA, "L"], ["inN", 22, ENTRA, "N"], ["outL", -22, SALE, "L"], ["outN", 22, SALE, "N"]], dato: "Dos polos" }),
    DistributionBus: (c) => { const k = c.type === "neutro" ? "N" : "L"; return { tipo: "polos", w: 180, h: 130, b: [["n1", 0, ENTRA, k], ["n2", -56, SALE, k], ["n3", 56, SALE, k]], arma: (o) => { o.barras = [o.nodes]; o.rotulo = [0, 22, 104]; }, dato: "3 bornes" }; },
    Switch: () => ({ tipo: "int1", w: 110, h: 170, corta: true, b: [["a", 0, ENTRA, "L"], ["b", 0, SALE, "1"]], dato: "Un efecto" }), Breaker: () => ({ tipo: "tm1", w: 92, h: 170, corta: true, b: [["a", 0, ENTRA, "L"], ["b", 0, SALE, "L"]], dato: "Un polo" }),
    Push: () => ({ tipo: "pulsador", w: 100, h: 120, b: [["a", -24, SALE, "1", "n1"], ["b", 24, SALE, "2", "n2"]], btnType: "NO", dato: "Contacto NO" }), Commutator: () => ({ tipo: "conmuta", w: 120, h: 170, b: [["common", 0, ENTRA, "C"], ["a", -24, SALE, "A"], ["b", 24, SALE, "B"]], dato: "Conmutador de escalera" }),
    Crossover: () => ({ tipo: "cruce", w: 120, h: 170, b: [["a1", -24, ENTRA, "A"], ["a2", 24, ENTRA, "B"], ["b1", -24, SALE, "A"], ["b2", 24, SALE, "B"]], dato: "Cruzamiento" }),
    Gang: (c) => { const n = c.keyList.length; return { tipo: "llaves", w: 60 + n * 44, h: 170, b: [["common", 0, ENTRA, "C"], ...c.keyList.map((k, i) => [k.node, (i - (n - 1) / 2) * 44, SALE, k.name])], arma: (o) => { o.sale = o.nodes.slice(1); }, dato: `${n} efectos` }; },
    Bipolar: () => ({ tipo: "seccionador", w: 120, h: 170, corta: true, b: [["fi", -22, ENTRA, "L"], ["ni", 22, ENTRA, "N"], ["fo", -22, SALE, "L"], ["no", 22, SALE, "N"]], dato: "Corta fase y neutro" }),
    Load: (c) => (c.kind === "socket" ? { tipo: "enchufe", w: 140, h: 120, b: [["input", -38, ENTRA, "L"], ["output", 0, ENTRA, "N"], ["earth", 38, ENTRA, "PE"]], dato: "2P+T" } : { tipo: c.kind === "bell" ? "timbre" : "luz", w: 130, h: 120, b: [["input", -34, ENTRA, "L", "L"], ["output", 34, ENTRA, "N", "N"]], dato: c.kind === "bell" ? "Señal" : "Punto de luz" }),
    // Industrial
    Source3Phase: () => ({ tipo: "red3", w: 230, h: 110, b: [["l1", -78, SALE, "L1"], ["l2", -26, SALE, "L2"], ["l3", 26, SALE, "L3"], ["n", 78, SALE, "N"]], dato: "380/220 V" }), TermomagneticoIndustrial: polos4("tm4"), DisyuntorDiferencialIndustrial: polos4("id4"),
    BarraTetrapolar: barra(["N", ...FA]), BarraBipolar: barra(["−", "+"]),
    Contactor: () => ({ tipo: "contactor", w: 260, h: 200, b: [["a1", -105, ENTRA, "A1"], ...FA.map((k, i) => [`l${i + 1}`, -63 + i * 42, ENTRA, `${2 * i + 1}/${k}`]), ["no13", 63, ENTRA, "13"], ["nc21", 105, ENTRA, "21"], ["a2", -105, SALE, "A2"], ...FA.map((k, i) => [`t${i + 1}`, -63 + i * 42, SALE, `${2 * i + 2}/T${i + 1}`]), ["no14", 63, SALE, "14"], ["nc22", 105, SALE, "22"]], dato: "3 polos, 1 NO y 1 NC" }),
    ReleTermico: () => ({ tipo: "rele", w: 250, h: 170, b: [...FA.map((k, i) => [`l${i + 1}`, -60 + i * 60, ENTRA, `${2 * i + 1}/${k}`]), ...FA.map((k, i) => [`t${i + 1}`, -104 + i * 34, SALE, `T${i + 1}`]), ["nc95", 6, SALE, "95"], ["nc96", 38, SALE, "96"], ["no97", 72, SALE, "97"], ["no98", 104, SALE, "98"]], dato: "1 NC (95-96) y 1 NO (97-98)" }),
    Timer: (c) => ({ tipo: "temporizador", w: 150, h: 170, b: [["a1", -46, ENTRA, "A1"], ["nc1", 0, ENTRA, "15"], ["no1", 46, ENTRA, "17"], ["a2", -46, SALE, "A2"], ["nc2", 0, SALE, "16"], ["no2", 46, SALE, "18"]], dato: `A la conexión, ${String(c.delayMs / 1000).replace(".", ",")} s` }),
    Pushbutton: (c) => ({ tipo: "pulsador", w: 100, h: 120, b: [["n1", -24, SALE, c.n1.label], ["n2", 24, SALE, c.n2.label]], btnType: c.btnType === "NC" ? "NC" : "NO", dato: `Contacto ${c.btnType === "NC" ? "NC" : "NO"}${c.isToggle ? ", biestable" : ""}` }), LamparaPiloto: () => ({ tipo: "piloto", w: 110, h: 120, b: [["x1", -26, SALE, "X1"], ["x2", 26, SALE, "X2"]], dato: "Señal" }),
    Motor3Phase: () => ({ tipo: "motor", w: 200, h: 220, b: [...["u1", "v1", "w1"].map((k, i) => [k, -48 + i * 48, ENTRA, k.toUpperCase()]), ...["u2", "v2", "w2"].map((k, i) => [k, -48 + i * 48, SALE, k.toUpperCase()])], dato: "Trifásico, 6 bornes" }),
    VFD: () => ({ tipo: "variador", w: 300, h: 230, b: [["l1", -110, ENTRA, "L1"], ["l2", -66, ENTRA, "L2"], ["l3", -22, ENTRA, "L3"], ["v24", 80, ENTRA, "24V"], ["outU", -110, SALE, "U"], ["outV", -66, SALE, "V"], ["outW", -22, SALE, "W"], ["di1", 50, SALE, "DI1"], ["di2", 100, SALE, "DI2"]], dato: "Trifásico" }),
    PLCLogo: () => ({ tipo: "plc", w: 340, h: 180, b: [["l1", -140, ENTRA, "L1"], ["n", -100, ENTRA, "N"], ...[1, 2, 3, 4].map((i) => [`i${i}`, -20 + (i - 1) * 46, ENTRA, `I${i}`]), ...[1, 2, 3].flatMap((i) => [[`q${i}a`, -140 + (i - 1) * 100, SALE, `Q${i}.1`], [`q${i}b`, -98 + (i - 1) * 100, SALE, `Q${i}.2`]])], arma: (o) => { o.reles = [1, 2, 3].map((i) => [o[`q${i}a`], o[`q${i}b`]]); o.rotulo = [110, -8, 110]; }, dato: "4 entradas y 3 salidas por relé" }),
    PanelSolar: () => ({ tipo: "panel", w: 168, h: 128, b: [["neg", -50, ENTRA, "−"], ["pos", 50, ENTRA, "+"]] }), Bateria: () => ({ tipo: "bateria", w: 150, h: 130, b: [["neg", -40, ENTRA, "−"], ["pos", 40, ENTRA, "+"]], dato: "12 V" }),
    ControladorCarga: () => ({ tipo: "regulador", w: 180, h: 160, b: [["pPos", -30, ENTRA, "PV+"], ["pNeg", 30, ENTRA, "PV−"], ["bPos", -30, SALE, "BAT+"], ["bNeg", 30, SALE, "BAT−"]] }), Inversor: () => ({ tipo: "inversor", w: 170, h: 170, b: [["dcPos", -30, ENTRA, "CC+"], ["dcNeg", 30, ENTRA, "CC−"], ["acFase", -30, SALE, "L"], ["acNeutro", 30, SALE, "N"]] }),
    LM2596: () => ({ tipo: "regulador", w: 180, h: 160, b: [["inPos", -30, ENTRA, "IN+"], ["inNeg", 30, ENTRA, "IN−"], ["outPos", -30, SALE, "OUT+"], ["outNeg", 30, SALE, "OUT−"]], dato: "24 a 5 V" }), Turbina: dos("bomba", "pos", "neg"), MotorDC: dos("bomba", "pos", "neg"),
  };

  const idDe = (n) => `b${nodes.indexOf(n)}`;
  // Traduce el tablero en pantalla. Los bornes conservan su identidad: de cada uno viejo se llega al nuevo
  function traducir() {
    const nuevos = new Map(), de = (n) => nuevos.get(n), sueltos = nodes.filter((n) => !components.some((c) => c.nodes.includes(n)));
    const pasa = (c, q) => {
      const o = { id: c.id, label: c.label, x: 0, y: 0, x0: c.x, y0: c.y, closed: q.tipo.startsWith("red"), on: false, o: {}, nodes: [], ...q };
      q.b.forEach(([k, dx, lado, letrero, clave = k]) => { const viejo = typeof k === "string" ? c[k] : k, n = { id: idDe(viejo), clave: typeof clave === "string" ? clave : letrero, label: letrero, dx, dy: (-lado * q.h) / 2, dueno: o, lado }; nuevos.set(viejo, n); o.nodes.push(n); if (typeof clave === "string") o[clave] = n; }); if (q.arma) q.arma(o, de); return o;
    };
    const lista = components.map((c) => { const f = APARATOS[c.constructor.name]; if (!f) throw new Error(`Sin símbolo para ${c.constructor.name}`); return pasa(c, f(c)); });
    if (HOGAR) { // la red y la barra de tierra del TDA son bornes sin aparato
      const [l, n] = ["tda-red-l", "tda-red-n"].map((id) => sueltos.find((x) => x.id === id)), pe = sueltos.filter((x) => x.type === "tierra"); lista.unshift(pasa({ id: "red", label: "Red 220 V", x: -2, y: 0 }, { tipo: "red", w: 150, h: 110, b: [[l, -34, SALE, "L"], [n, 34, SALE, "N"]], dato: "Monofásica" }));
      lista.push(pasa({ id: "pe", label: "Barra de tierra", x: 1000, y: 0 }, { tipo: "tierra", w: 150, h: 80, b: pe.map((x, i) => [x, (i - (pe.length - 1) / 2) * 70, ENTRA, "PE"]), dato: `${pe.length} bornes` }));
      const orden = ["red", "tda-tm", "tda-dif", "tda-bar-l", "tda-bar-n", "pe"]; lista.forEach((o) => { const i = orden.indexOf(o.id); if (i >= 0) { o.x0 = i; o.y0 = -1000; } }); // el tablero va arriba, en el orden de la corriente
    }
    const hilos = wires.map((w) => ({ from: de(w.from), to: de(w.to), type: w.type })); if (hilos.some((w) => !w.from || !w.to)) throw new Error("Hay un cable en un borne que no se dibuja"); return { lista, hilos };
  }

  /* ---------- Disposición ---------- */

  // Filas según la altura que tienen en pantalla. Entre fila y fila queda lugar para los cables que pasan por ahí
  function disponer({ lista, hilos }) {
    const filas = []; [...lista].sort((a, b) => a.y0 - b.y0).forEach((o) => { const f = filas[filas.length - 1]; if (f && o.y0 - f.y0 < 95) f.l.push(o); else filas.push({ y0: o.y0, l: [o] }); });
    for (let i = 0; i < filas.length; i++) { const f = filas[i]; f.l.sort((a, b) => a.x0 - b.x0); if (f.l.reduce((s, o) => s + o.w + 70, 0) > 1500) { const m = Math.ceil(f.l.length / 2); filas.splice(i, 1, { y0: f.y0, l: f.l.slice(0, m) }, { y0: f.y0, l: f.l.slice(m) }); i -= 1; } }
    const suma = (f) => f.l.reduce((s, o) => s + o.w, 0), ancho = Math.max(900, ...filas.map((f) => suma(f) + f.l.length * 80 + 80)), en = (o) => filas.findIndex((f) => f.l.includes(o)); let y = 90;
    filas.forEach((f, i) => {
      const alto = Math.max(...f.l.map((o) => o.h)), libre = (ancho - 80 - suma(f)) / f.l.length; let x = 40; f.l.forEach((o) => { x += libre / 2; o.x = Math.round(x + o.w / 2); o.y = Math.round(y + alto / 2); x += o.w + libre / 2; o.nodes.forEach((n) => { n.x = o.x + n.dx; n.y = o.y + n.dy; }); });
      const pasan = hilos.filter((w) => { const [a, b] = [en(w.from.dueno), en(w.to.dueno)].sort((p, q) => p - q); return a <= i && b >= i; }).length; y += alto + Math.min(340, Math.max(120, 60 + 10 * pasan));
    });
    return { lista, hilos, ancho, alto: y + 40 };
  }

  /* ---------- Programa del PLC ---------- */

  function escalera(plc) {
    const g = plc.ladderGrid.filter((r) => r[5] && r[5].type === "COIL"), W = 130, H = 120;
    return (L) => {
      [0, 6 * W].forEach((x) => L.traza([[x, -30], [x, g.length * H - 50]]));
      g.forEach((r, i) => {
        const y = i * H + 20; L.texto(String(i + 1), -26, y, 14);
        r.forEach((c, j) => { const x = j * W, m = x + W / 2; if (c.type === "EMPTY") return; if (c.type === "WIRE") { L.linea(x, y, x + W, y); return; } const d = c.type === "COIL" ? 18 : 9; L.linea(x, y, m - d, y); L.linea(m + d, y, x + W, y); if (c.type === "COIL") L.elipse(m, y, 36, 36); else { [-9, 9].forEach((q) => L.linea(m + q, y - 18, m + q, y + 18)); if (c.type === "NC") L.linea(m - 16, y + 20, m + 16, y - 20); } L.texto(c.operand || "", m, y - 34, 15); });
      });
    };
  }
  function tablasPLC(plc, { lista, hilos }) {
    const o = lista.find((x) => x.id === plc.id), va = (n) => hilos.flatMap((w) => (w.from === n ? [w.to] : w.to === n ? [w.from] : [])).map(borne).join("; ") || "Libre", usa = new Set(plc.ladderGrid.flat().map((c) => c.operand).filter(Boolean));
    const enlace = (a, b) => (a === "Libre" && b === "Libre" ? "Libre" : `De ${a} a ${b}`), fila = (k) => (k[0] === "I" ? [k, "Entrada", va(o[k.toLowerCase()])] : k[0] === "T" ? [k, "Temporizador", "Interno, a la conexión, 3 s"] : o[`q${k[1]}a`] ? [k, "Salida por relé", enlace(va(o[`q${k[1]}a`]), va(o[`q${k[1]}b`]))] : [k, "Salida", "Sin borne"]);
    return [{ titulo: "Entradas, salidas y temporizadores", cols: [["Operando", 24], ["Clase", 40], ["Conectado a", 140]], filas: [...usa].sort().map(fila) }];
  }

  /* ---------- Proyecto ---------- */

  const borne = (n) => `${n.dueno.label}, ${n.label}${n.dueno.corta ? (n.lado === ENTRA ? " entrada" : " salida") : ""}`, continua = () => !HOGAR && esContinua(), limpia = (t) => t.replace(/^\d+ · /, "");
  const CAPAS = () => (HOGAR ? { fase: ["COND_FASE", "#ED4329", "Fase"], neutro: ["COND_NEUTRO", "#8E9BB5", "Neutro"], tierra: ["COND_TIERRA", "#3E9B4F", "Tierra"] }
    : continua() ? { L1: ["COND_POSITIVO", "#ED4329", "Positivo"], L2: ["COND_PUENTE", "#000000", "Puente en serie"], L3: ["COND_POSITIVO_5V", "#D35400", "Positivo 5 V"], N: ["COND_NEGATIVO", "#8E9BB5", "Negativo"] }
    : { L1: ["COND_FASE_1", "#6D78DB", "Fase 1"], L2: ["COND_FASE_2", "#000000", "Fase 2"], L3: ["COND_FASE_3", "#ED4329", "Fase 3"], N: ["COND_NEUTRO", "#8E9BB5", "Neutro"] });
  const tablas = ({ lista }) => [{ titulo: "Aparatos", cols: [["Aparato", 116], ["Características", 88]], filas: lista.map((o) => [o.label, o.dato || ""]) }];

  /* ---------- Unilineal ---------- */

  const PAPEL = (t, o) => (/^N$|^−$|−$/.test(t) || (o.tipo === "polos" && continua() && t === "1") ? "N" : t === "PE" ? "PE" : "L1"), U = Unilineal, red = (lista) => lista.find((o) => o.tipo.startsWith("red"));
  // El PLC es una carga más. Cada salida que alimenta una carga, y no una bobina, va aparte como contacto
  function aparatos(lista, hilos) {
    const l = lista.map((o) => ({ id: o.id, tipo: o.tipo === "seccionador" ? "seccionadorL" : o.tipo, nombre: unidad(o.label), x: o.x0, bornes: o.nodes.map((n) => ({ id: n.id, clave: n.clave, papel: PAPEL(n.label, o) })) }));
    lista.filter((o) => o.tipo === "plc").forEach((o) => [1, 2, 3].forEach((i) => { const [a, b] = [o[`q${i}a`], o[`q${i}b`]]; if (hilos.some((w) => [w.from, w.to].includes(b) && [w.from, w.to].some((n) => ["bomba", "motor", "luz"].includes(n.dueno.tipo)))) l.push({ id: `${o.id}-q${i}`, tipo: "contactor", nombre: `Salida Q${i} del PLC`, x: o.x0 + i, bornes: [{ id: a.id, clave: "l1", papel: "L1" }, { id: b.id, clave: "t1", papel: "L1" }] }); })); return l;
  }
  const coma = (t) => String(t).replace(/(\d)\.(\d)/g, "$1,$2").replace(/ × /g, " x "), recorre = (h, f, padres = []) => { f(h, padres); h.hijos.forEach((q) => recorre(q, f, [...padres, h])); }, tabla = (t) => ({ ...t, letra: 2 });
  function unilineal({ lista, hilos }) {
    const mando = U.MANDO.filter((t) => !HOGAR || t !== "pulsador"), cables = hilos.map((w) => ({ a: w.from.id, b: w.to.id })), orden = new Map(lista.map((o) => [o.id, o])), CC = continua(), carga = (o) => ["luz", "enchufe", "timbre", "motor", "bomba", "plc"].includes(o.tipo);
    const de = (c) => { const o = orden.get(c.id); if (!o) return { t: [c.nombre] }; const nombre = unidad(o.label), suyo = o.tipo.startsWith("red") || (HOGAR ? o.id.startsWith("tda-") || o.tipo === "tm1" : !["motor", "bomba"].includes(o.tipo)); return { dentro: suyo, ...(o.tipo === "bomba" ? { s: "motorcc" } : {}), ...(o.tipo.startsWith("red") ? {} : o.tipo === "polos" ? { t: [nombre] } : carga(o) && (o.tipo !== "plc" || CC) ? { pie: [nombre] } : { t: [nombre, o.dato !== o.label && !/Trifásico$/.test(o.dato || "") ? o.dato : ""].filter(Boolean) }) }; };
    const arboles = U.arbol({ aparatos: aparatos(lista, hilos), cables }, de, { mando }), polos = HOGAR ? 2 : 4; if (!arboles.length) return null;
    const c = HOGAR ? calcCuadroCargas(activeLevel) : null, circuito = (h) => { let e = null; recorre(h, (q) => { if (!e && !q.hijos.length) e = q.s; }); return c.circuits.find((k) => (k.name === "Enchufes") === (e === "enchufe")) || c.circuits[0]; };
    if (HOGAR) arboles.forEach((a) => recorre(a, (h, padres) => { if (h.dentro || !padres.every((p) => p.dentro !== false)) return; const k = circuito(h); h.n = k.id.replace(/\D/g, ""); recorre(h, (q) => { if (q.pie) q.pie = [...q.pie, coma(k.wire), `Ducto de ${k.conduit}`]; }); }));
    const cabeza = !red(lista) ? {} : { empresa: "EMPRESA DISTRIBUIDORA", polos, empalme: HOGAR ? [unidad(coma(c.empalme)), "220 V, 50 Hz", "Acometida: la define la distribuidora"] : ["Empalme trifásico, 380/220 V, 50 Hz", "Acometida: la define la distribuidora"], tierra: HOGAR ? ["TP y TS: electrodo de la vivienda", "Su valor se mide con telurímetro y se anota en la verificación inicial"] : ["TP y TS: electrodo del empalme", "El ejercicio no cablea el conductor de protección. En obra va a cada tablero y a la carcasa de cada motor"], alimentador: ["Alimentador", "Sección, largo y caída de tensión: según la obra"] };
    const marco = !red(lista) ? null : HOGAR ? { sigla: "T.D.A. 01", nombre: "TABLERO DE ALUMBRADO" } : { sigla: "T.D.F.", nombre: "TABLERO DE FUERZA Y MANDO", tierra: false, neutro: false }, bloque = U.bloque({ cabeza, arboles, marco });
    const hoja = U.laminas([bloque], "Diagrama unilineal", "RIC N°18, punto 6.3.15 y anexo 18.5", { tablas: [U.simbologia([bloque])].map((t) => ({ ...t, cols: [["Símbolo", 24], ["Designación", 76], ["Características", 104]] })) }), extra = [];
    if (HOGAR) {
      const n = (k, q) => (k.name === q ? parseInt(k.points, 10) : ""), suma = (q) => c.circuits.reduce((s, k) => s + (n(k, q) || 0), 0) || "", v = (t) => String(t).replace(/ × /g, "x").replace(/(\d)(m?A)\b/g, "$1 $2").replace(/ Curva /, " ");
      extra.push(tabla(U.cuadros.alumbrado(c.circuits.map((k) => ["T.D.A. 01", k.id.replace(/\D/g, ""), n(k, "Alumbrado"), n(k, "Enchufes"), "", parseInt(k.points, 10), k.powerW, "T", v(k.diff), v(k.breaker), coma(k.wire).replace(" (F+N+PE)", ""), k.conduit.replace(" PVC", ""), k.location]), [suma("Alumbrado"), suma("Enchufes"), "", (suma("Alumbrado") || 0) + (suma("Enchufes") || 0), c.totalPowerW])));
    } else if (!CC) {
      const filas = []; arboles.forEach((a) => recorre(a, (h, padres) => { if (h.s !== "motor") return; const s = padres.map((p) => p.s), dato = (t) => { const p = padres.find((q) => q.s === t); return p ? (orden.get(p.c.id).dato || "") : ""; }, k = lista.filter((o) => o.tipo === "contactor").length, yd = h.hijos.length > 0; filas.push(["T.D.F.", filas.length + 1, "", "", dato("id4"), dato("tm4"), s.includes("rele") ? "Sí" : "", filas.length + 1, "", "RST", "", "", yd || s.includes("variador") || !k ? "" : "X", yd ? "Estrella-triángulo" : s.includes("variador") ? "Variador" : "", "", h.nombre]); }));
      if (filas.length) extra.push(tabla(U.cuadros.fuerza(filas, "")));
    }
    if (extra.length) hoja[0].franja = extra[0]; return { hoja };
  }

  /* ---------- Conexionado: lo tendido contra la solución de la plantilla ---------- */

  let guardada = null;
  // Corre el autocompletado del simulador sin que se note: anota sus cables y deja todo como estaba
  function solucion() {
    if (guardada && guardada.nivel === activeLevel) return guardada.hilos;
    const simple = (v) => v === null || ["boolean", "number", "string"].includes(typeof v), foto = components.map((c) => [c, Object.entries(c).filter(([k, v]) => simple(v) || k === "ladderGrid")]), teclas = components.flatMap((c) => c.keyList || []).map((k) => [k, k.closed]), antes = [wires, circuitAnalysis], tapa = ["analizarCircuito", ...(HOGAR ? [] : ["savePLC"])], originales = tapa.map((k) => window[k]), plc = HOGAR ? null : [activePLC, plcGridData]; let hilos = [];
    try { tapa.forEach((k) => { window[k] = () => {}; }); wires = []; if (HOGAR) { autoWireTdaInternal(); autoWireScenario(); } else autocompleteCurrentLevel(); hilos = wires; }
    finally { tapa.forEach((k, i) => { window[k] = originales[i]; }); [wires, circuitAnalysis] = antes; if (plc) [activePLC, plcGridData] = plc; foto.forEach(([c, l]) => { Object.keys(c).forEach((k) => { if (k === "ladderGrid" && !l.some(([q]) => q === k)) delete c[k]; }); l.forEach(([k, v]) => { c[k] = v; }); }); teclas.forEach(([k, v]) => { k.closed = v; }); }
    guardada = { nivel: activeLevel, hilos }; return hilos;
  }
  function conexionado(t = traducir(), K = CAPAS()) {
    const pasa = (l) => l.map((w) => ({ a: idDe(w.from), b: idDe(w.to), papel: K[w.type][2], mat: K[w.type][2] })), porId = new Map(t.lista.flatMap((o) => o.nodes.map((n) => [n.id, n]))), barras = t.lista.filter((o) => o.barras).flatMap((o) => o.barras).concat(t.lista.filter((o) => o.tipo === "tierra").map((o) => o.nodes));
    const r = Conexionado.comparar({ plan: pasa(solucion()), real: pasa(wires), internos: barras.flatMap((l) => l.slice(1).map((n) => [l[0].id, n.id])) }), op = { borne: (id) => { const n = porId.get(id); return [n.dueno.label, `${n.label}${n.dueno.corta ? (n.lado === ENTRA ? " entrada" : " salida") : ""}`]; }, papel: (p) => p }; return { r, op };
  }
  const archivo = () => `${HOGAR ? "hogar" : "industrial"}-${activeLevel.id}`;
  function avance() { if (!activeLevel || !wires.length) return { falta: "Todavía no hay cables que comparar." }; const c = conexionado(); return { proyecto: `Conexionado de ${limpia(activeLevel.headline)}`, archivo: archivo(), planilla: [Conexionado.hoja(c.r, c.op)] }; }
  const firma = () => JSON.stringify([wires.map((w) => `${[w.from.id, w.to.id].sort().join(">")}|${w.type}`).sort(), components.map((c) => c.ladderGrid || 0)]);
  let bueno = null; const vale = () => Boolean(bueno && activeLevel && bueno.nivel === activeLevel && bueno.firma === firma());
  function proyectoA1() {
    if (!vale()) return { falta: "El cableado cambió. Complétalo otra vez para exportarlo." };
    const K = CAPAS(), t = disponer(traducir()), plc = components.find((c) => c.ladderGrid), nombre = limpia(activeLevel.headline), capas = Object.fromEntries(Object.values(K).map(([n, c]) => [n, [c, 0.5]]));
    const dibujar = (L) => { t.lista.forEach((o) => Simbolos.equipo(o, L)); const r = Simbolos.trazar(t.lista, t.hilos, t.ancho, t.alto); t.hilos.forEach((w) => L.cable(w, r.get(w))); t.lista.forEach((o) => o.nodes.forEach((n) => { L.borne(n); L.texto(n.label, n.x, n.y + (n.dy < 0 ? 20 : -20), 10); })); };
    const u = unilineal(t), c = conexionado(), hojas = [...(u ? u.hoja : []), { nombre: "Diagrama de conexiones", sub: HOGAR ? "Tablero y circuitos" : plc ? "Fuerza y mando" : "", dibujar, capa: (w) => K[w.type][0], tablas: tablas(t) }]; if (plc) hojas.push({ nombre: "Programa del PLC", dibujar: escalera(plc), tablas: tablasPLC(plc, t) });
    hojas.push({ nombre: "Tabla de conexionado", sub: "Lo tendido contra la solución de la plantilla", flujo: [Conexionado.tabla(c.r, c.op)] });
    return { proyecto: nombre, archivo: archivo(), fecha: Laminas.hoy(), capas, hojas, planilla: [Conexionado.hoja(c.r, c.op)] };
  }

  /* ---------- En la página ---------- */

  // Industrial completa la plantilla mientras el motor gira. Al detenerlo el cableado sigue siendo el bueno: se recuerda cuál fue
  const exporta = Laminas.conectar(document.getElementById("exporta"), proyectoA1, undefined, undefined, avance), analizar = window.analizarCircuito;
  window.analizarCircuito = function (...a) { const r = analizar.apply(this, a); if (activeLevel && circuitAnalysis.complete) bueno = { nivel: activeLevel, firma: firma() }; exporta.mostrar(vale(), Boolean(activeLevel) && wires.length > 0); return r; };
  Object.assign(window, { proyectoA1, avanceA1: avance });
})();
