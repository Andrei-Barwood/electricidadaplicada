/* Simulador de ejecución: arma la obra desde su plantilla, revisa lo que se montó y dice qué pasa al dar tensión. Solo cálculo, sin página.
   La obra no trae valores propios: circuitos, secciones y protecciones salen de los demás motores. La forma del tablero es una propuesta.
   Un borne se nombra "aparato.clave". Un cable es { a, b, c: tipo, s: mm², k: color }. */
const CalculoEjecucion = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", q = (n, g) => (nodo ? require(n) : g()), A = q("./calculo-alimentadores.js", () => CalculoAlimentadores), C = q("./calculo-cargas.js", () => CalculoCargas), CC = q("./calculo-cortocircuito.js", () => CalculoCortocircuito), PR = q("./calculo-protecciones.js", () => CalculoProtecciones);
  const OBRAS = ["cabana", "casa-rural", "sede", "casa-calor", "almacen", "apr", "taller", "panaderia", "cerveceria", "riego", "lecheria", "lena", "packing", "piscicultura", "aserradero", "molduras", "lacteos", "restaurante", "hostal", "escuela", "supermercado", "consulta", "kine", "farmacia-v", "posta", "dental", "laboratorio", "endoscopia", "cecosf", "oftalmo", "imagenes", "sapu", "angio", "dialisis", "cesfam", "sar", "sangre", "cirugia", "hosp12"], ETAPAS = [["tierra", "Puesta a tierra"], ["tablero", "Tablero"], ["alimentador", "Alimentador"], ["circuitos", "Circuitos"], ["revision", "Revisión"], ["energia", "Energización"]];
  const COLORES = { azul: ["Azul", "#6D78DB"], negro: ["Negro", "#15151d"], rojo: ["Rojo", "#ED4329"], blanco: ["Blanco", "#F4F6FA"], verde: ["Verde", "#3E9B4F"] }, FASES = ["azul", "negro", "rojo"]; // RIC N°04, 5.32
  const CORRIENTES = [...new Set([...A.PROTECCIONES, 63])].sort((x, y) => x - y), CURVAS = ["B", "C", "D"], MAGNETICO = { B: 3, C: 5, D: 10, R: 8 }, NOMINALES = [25, 40, 63, 80, 100, 125, 160, 200, 250, 400, 630, 1000], GABINETES = [8, 12, 18, 24, 36, 48, 54, 72, 96, 120, 144, 168, 192, 240], SENSIBLES = { circuito: ["10", "30", "300"], general: ["30", "300", "300S"] };
  // Todo lo que la revisión sabe detectar. test_calculo_ejecucion.js provoca cada uno
  const CLAVES = ["cable", "sin-tierra", "proteccion", "polaridad", "carcasa", "sin-diferencial", "sin-termomagnetico", "corto", "corto-tierra", "union-abajo", "mezcla", "salta", "sobra", "puente", "recorrido", "cable-lugar", "color", "color-fase", "neutro-menor", "tierra-menor", "interno", "capacidad", "seccion-minima", "caida", "in-menor", "curva", "selectividad", "general-selectivo", "general-empalme", "cocina", "enchufe", "sensibilidad", "nominal-id", "halogenos", "partida", "sin-gabinete", "gabinete", "bandeja", "sin-reparto", "equilibrio", "otra-fase", "secuencia", "fase-repetida", "guardamotor", "interruptor", "medida", "cuadro", "canal", "ducto", "tipo-ac", "union-doble", "sin-rotulo", "rotulo", "sin-revisar", "con-tension"];
  const FA = ["L1", "L2", "L3"], VF = 220, HOLGURA = 0.1, esFase = (p) => p[0] === "L", polosDe = { tm1: 1, tm2: 2, tm3: 3, tm4: 4, sec4: 4, id2: 2, id4: 4 };
  const mm = (c, s) => A.nombreSeccion(c, s, true), coma = (v) => String(v).replace(".", ","), sens = (v) => (v === "300S" ? "300 mA tipo S" : `${v} mA`);

  // Barras de cobre pintadas, una por fase: RIC N°02, tabla 2.3. [ancho x espesor en mm, A]
  const PLETINAS = { 24: ["12x2", 125], 30: ["15x2", 155], 45: ["15x3", 185], 40: ["20x2", 205], 60: ["20x3", 245], 75: ["25x3", 300], 100: ["20x5", 325], 125: ["25x5", 395], 150: ["30x5", 450], 200: ["40x5", 600], 300: ["30x10", 676], 400: ["40x10", 850], 500: ["50x10", 1030] }, SPLETINA = Object.keys(PLETINAS).map(Number).sort((x, y) => PLETINAS[x][1] - PLETINAS[y][1]);
  const tipoDe = (c) => (c === "CU" ? { nombre: "Pletina de cobre", metodos: ["A1"], libre: true } : A.CABLES[c]), seccionesDe = (c) => (c === "CU" ? SPLETINA : A.serie(c).S), rotuloSeccion = (c, x) => (c === "CU" ? `${PLETINAS[x][0].replace("x", " x ")} mm` : A.nombreSeccion(c, x, true));

  /* ---------- Aparatos: tamaño en el plano y bornes [clave, x, arriba(1) o abajo(-1), papel, letrero] ---------- */

  const TIPOS = {
    red: () => ({ w: 190, h: 110, b: [["L", -60, -1, "L", "L"], ["N", 0, -1, "N", "N"], ["ts", 60, -1, "N", "TS"]] }),
    tm2: () => ({ w: 110, h: 170, corta: true, b: [["iL", -18, 1, "L", "L"], ["iN", 18, 1, "N", "N"], ["oL", -18, -1, "L", "L"], ["oN", 18, -1, "N", "N"]] }),
    id2: () => TIPOS.tm2(),
    tm1: () => ({ w: 80, h: 170, corta: true, b: [["iL", 0, 1, "L", "L"], ["oL", 0, -1, "L", "L"]] }),
    tablero: () => ({ w: 230, h: 100, b: [...[-80, -30, 20, 70].map((x, i) => [`L${i + 1}`, x, 1, "L", "L"]), ...[-80, -30, 20, 70].map((x, i) => [`N${i + 1}`, x, -1, "N", "N"])] }),
    tierra: (n) => ({ w: 40 * n, h: 70, b: Array.from({ length: n }, (_, i) => [`t${i + 1}`, 37 * (i - (n - 1) / 2), 1, "PE", ""]) }),
    electrodo: () => ({ w: 150, h: 120, b: [["tp", -34, 1, "PE", "TP"], ["ts", 34, 1, "N", "TS"]] }),
    luz: () => ({ w: 130, h: 120, b: [["L", -30, 1, "L", "L"], ["N", 0, 1, "N", "N"], ["pe", 30, 1, "PE", "PE"]] }),
    // Trifásicos. Las barras llevan arriba las tres fases, en orden, y abajo el neutro; cuenta: bornes de cada barra
    red3: () => ({ w: 250, h: 110, b: [...FA.map((k, i) => [k, -95 + i * 45, -1, k, k]), ["N", 45, -1, "N", "N"], ["ts", 95, -1, "N", "TS"]] }),
    tm4: () => ({ w: 180, h: 170, corta: true, b: [...FA, "N"].flatMap((k, i) => [[`i${k}`, -54 + i * 36, 1, k, k], [`o${k}`, -54 + i * 36, -1, k, k]]) }), id4: () => TIPOS.tm4(), sec4: () => TIPOS.tm4(),
    red3s: () => ({ ...TIPOS.red3(), b: TIPOS.red3().b.map((x) => (x[0] === "ts" ? ["PE", 95, -1, "PE", "PE"] : x)) }),
    tm3: () => ({ w: 140, h: 170, corta: true, b: FA.flatMap((k, i) => [[`i${k}`, -36 + i * 36, 1, k, k], [`o${k}`, -36 + i * 36, -1, k, k]]) }),
    barras: (cuenta) => { const paso = 40, hueco = 26, arriba = FA.reduce((x, k) => x + cuenta[k], 0) * paso + 2 * hueco, w = Math.max(arriba, cuenta.N * paso) + 40, b = []; let x = -arriba / 2 + paso / 2; FA.forEach((k) => { for (let i = 1; i <= cuenta[k]; i++) { b.push([`${k}-${i}`, x, 1, k, k]); x += paso; } x += hueco; }); for (let i = 1; i <= cuenta.N; i++) b.push([`N-${i}`, (i - (cuenta.N + 1) / 2) * paso, -1, "N", "N"]); return { w, h: 150, b }; },
    equipo3: () => ({ w: 220, h: 120, b: [...FA.map((k, i) => [k, -80 + i * 40, 1, k, k]), ["N", 40, 1, "N", "N"], ["pe", 80, 1, "PE", "PE"]] }),
    enchufe: () => TIPOS.luz(), equipo: () => TIPOS.luz(), clima: () => TIPOS.luz(), bomba: () => TIPOS.luz(),
  };
  const ANCHO = 1300, AIRE = 38, ALTO = 74, CARGAS = ["luz", "enchufe", "equipo", "clima", "bomba", "equipo3"];

  /* ---------- La obra ---------- */

  // Fase elegida para cada circuito monofásico. fases: { id: "L1" }
  const LISTAS = ["alumbrado", "fuerza", "clima"], conFases = (p, fases) => (p.cargas.sistema !== "tri" ? p : { ...p, cargas: { ...p.cargas, ...Object.fromEntries(LISTAS.map((k) => [k, p.cargas[k].map((c) => (fases && FA.includes(fases[c.id]) && c.fase !== "3F" ? { ...c, fase: fases[c.id] } : c))])) } });
  // "Vitrinas, 2, una por circuito" son dos circuitos con su propio automático
  function expandir(p) {
    const filas = { ...p.alimentadores.filas }, curvas = { ...p.cortocircuito.curvas }, abre = (l) => l.flatMap((c) => { const n = Math.round(+c.cantidad || 1); if (n < 2) return [c]; return Array.from({ length: n }, (_, i) => { const id = `${c.id}-${i + 1}`; if (filas[c.id]) filas[id] = filas[c.id]; if (curvas[c.id]) curvas[id] = curvas[c.id]; return { ...c, id, cantidad: 1, lugar: `${c.lugar} ${i + 1}` }; }); });
    return { ...p, cargas: { ...p.cargas, fuerza: abre(p.cargas.fuerza), clima: abre(p.cargas.clima) }, alimentadores: { ...p.alimentadores, filas }, cortocircuito: { ...p.cortocircuito, curvas } };
  }
  // Corriente de cada fase y del neutro según el reparto. Las cargas trifásicas parejas no aportan al neutro
  const enNeutro = ([a, b, c]) => Math.sqrt(Math.max(0, a * a + b * b + c * c - a * b - b * c - c * a));
  function reparto(p, fases) {
    const l = arbol(conFases(p, fases), {}).slice(1).map((x) => x.t).filter((t) => t.tipo !== "sub"), I = [0, 0, 0], sueltos = l.filter((t) => !t.tres).map((t) => ({ id: t.id, nombre: t.nombre.replace(/ \(.*/, ""), i: t.i * (t.cuantos || 1), cuantos: t.cuantos || 1, fase: (fases || {})[t.id] || "" }));
    l.filter((t) => t.tres).forEach((t) => I.forEach((_, k) => { I[k] += t.i * (t.cuantos || 1); })); sueltos.forEach((c) => { const k = FA.indexOf(c.fase); if (k >= 0) I[k] += c.i; }); const media = (I[0] + I[1] + I[2]) / 3; return { sueltos, I, N: enNeutro(I), desvio: media ? Math.max(...I) / media - 1 : 0, faltan: sueltos.filter((c) => !c.fase).length };
  }
  const fasesDe = (p) => Object.fromEntries(LISTAS.flatMap((k) => p.cargas[k]).map((c) => [c.id, c.fase]).filter(([, x]) => FA.includes(x)));

  // Lo que se calcula una vez para todos los tableros de la obra
  let ultima = null;
  function base(p0, fases) {
    const llave = JSON.stringify(fases || {}); if (ultima && ultima.p0 === p0 && ultima.llave === llave) return ultima; const tri = p0.cargas.sistema === "tri", p1 = conFases(p0, fases), p = expandir(p1), calcula = (x) => { const tr = arbol(x, {}), fa = CC.evaluar(tr, x.cortocircuito, x.cortocircuito.curvas || {}, tri); return { tramos: tr, fallas: fa, co: PR.evaluar(fa, x.protecciones, (x.tierra || {}).dif || {}, x.alimentadores.neutro) }; };
    const { tramos, fallas, co } = calcula(p), general = tramos[0], circuitos = tramos.slice(1), unidades = (id) => circuitos.filter((x) => x.t.id === id || x.t.id.replace(/-\d+$/, "") === id), I = (x) => x.t.in || x.t.i, padre = (x) => (x.padre && x.padre !== "general" ? x.padre : "general");
    // Los diferenciales, tal como los agrupa el proyecto. Las unidades iguales comparten el suyo, de a tres; un motor lleva el suyo (RIC N°07, 5.6.2.9)
    const grupos = calcula(p1).co.grupos.flatMap((g) => { const u = g.circuitos.flatMap((c) => unidades(c.id)), l = [], paso = u.some((x) => x.t.tipo === "motor" && !x.t.in) ? 1 : 3; for (let i = 0; i < u.length; i += paso) l.push(u.slice(i, i + paso)); return l.map((c) => { const suma = c.reduce((x, z) => x + I(z), 0), tres = c[0].t.tres; return { circuitos: c, tres, fase: tri ? (tres ? "" : c[0].t.fase) : "L", sens: g.sens, de: padre(c[0]), In: Math.max(g.In || 0, NOMINALES.find((x) => x >= Math.min(suma, general.t.in) - 1e-9) || 0) }; }); });
    // Los subtableros y lo que no lleva diferencial salen directo de las barras
    const con = new Set(grupos.flatMap((g) => g.circuitos)); circuitos.filter((x) => !con.has(x)).forEach((x) => grupos.push({ circuitos: [x], tres: x.t.tres, fase: tri ? (x.t.tres ? "" : x.t.fase) : "L", de: x.t.tipo === "sub" ? "general" : padre(x), sin: true }));
    // Un tablero grande se arma por cuerpos: cada uno con su interruptor y sus barras
    const hojas = [], anchoB = (l) => 132 + 40 * (3 + l.reduce((x, g) => x + (g.tres ? 3 : 1), 0)); [general, ...circuitos.filter((x) => x.t.tipo === "sub")].forEach((x, i) => { const id = i ? x.t.id : "general", l = grupos.filter((g) => g.de === id).sort((a, b) => (a.sin ? 1 : 0) - (b.sin ? 1 : 0)), c = []; if (!l.length) return; l.forEach((g) => { const u = c[c.length - 1]; if (u && (!tri || (anchoB([...u, g]) <= 1340 && [...u, g].reduce((q, z) => q + z.circuitos.length, 0) <= 14))) u.push(g); else c.push([g]); });
      c.forEach((q, n) => hojas.push({ id: n ? `${id}~${n + 1}` : id, tablero: id, cuerpo: n + 1, cuerpos: c.length, general: x, grupos: q, nombre: `${i ? x.t.nombre : "Tablero general"}${c.length > 1 ? `, cuerpo ${n + 1}` : ""}` })); });
    ultima = { p0, llave, tri, p1, p, tramos, fallas, co, general, circuitos, hojas, res: C.evaluar(p.cargas), curva: Object.fromEntries(fallas.filas.map((f) => [f.q.t.id, f.curva])) }; return ultima;
  }
  const tableros = (p0, fases) => base(p0, fases).hojas.map(({ id, nombre, tablero, cuerpo, cuerpos, grupos }) => ({ id, nombre, tablero, cuerpo, cuerpos, circuitos: grupos.flatMap((g) => g.circuitos.map((x) => x.t.id)) }));

  // Un tablero de la obra. hoja: cuál, según tableros(); sin decirlo, el general
  function obra(p0, t = {}, fases = null, hoja = "general") {
    const { tri, p, fallas, co, res, curva, hojas } = base(p0, fases), h = hojas.find((x) => x.id === hoja) || hojas[0], F = tri ? FA : ["L"], principal = h.id === "general", cuerpo = h.cuerpo > 1, { general, grupos } = h, circuitos = principal && h.cuerpos === 1 ? base(p0, fases).circuitos.filter((x) => grupos.some((g) => g.circuitos.includes(x))) : grupos.flatMap((g) => g.circuitos), tramos = cuerpo ? circuitos : [general, ...circuitos], conGeneral = principal && Boolean(co.vertical), nPE = Math.max(6, circuitos.length + 2), alim = general.t.id, I = (x) => x.t.in || x.t.i, sumaC = circuitos.reduce((x, c) => x + I(c), 0), llegada = cuerpo ? A.PROTECCIONES.find((x) => x >= Math.min(general.t.in, sumaC) - 1e-9) : general.t.in;
    // Disposición propuesta: afuera, a la izquierda, el empalme y el electrodo; al centro el gabinete; abajo las cargas
    const carga = (x) => { const c = LISTAS.flatMap((k) => p.cargas[k]).find((z) => z.id === x.t.id) || {}; return x.t.tres || x.t.tipo === "sub" ? "equipo3" : +c.luces ? "luz" : +c.enchufes ? "enchufe" : c.arranca ? "bomba" : p.cargas.clima.includes(c) ? "clima" : "equipo"; };
    const suma = (l) => l.reduce((x, c) => x + c.w, 0) + AIRE * (l.length - 1), faseDe = {}, crea = ([id, tipo, nombre, n]) => ({ id, tipo, nombre, ...TIPOS[tipo](n) }), cuenta = Object.fromEntries([...FA, "N"].map((k) => [k, 1 + grupos.filter((g) => k === "N" || g.tres || g.fase === k).length]));
    const uno = [["tmg", principal ? (tri ? "tm4" : "tm2") : "sec4", principal ? "General" : cuerpo ? `Interruptor del cuerpo ${h.cuerpo}` : "Interruptor del tablero"], ...(conGeneral ? [["idg", tri ? "id4" : "id2", "Diferencial general"]] : []), ["bg", tri ? "barras" : "tablero", "Barras generales", cuenta]].map(crea);
    const dos = grupos.flatMap((g, i) => { const n = g.circuitos.length; [`id${i + 1}`, `b${i + 1}`, ...g.circuitos.flatMap((x) => [`tm-${x.t.id}`, x.t.id])].forEach((id) => { faseDe[id] = g.fase; }); return g.sin ? [] : [[`id${i + 1}`, g.tres ? "id4" : "id2", `Diferencial ${i + 1}`], ...(n > 1 ? [[`b${i + 1}`, g.tres ? "barras" : "tablero", `Barras del diferencial ${i + 1}`, { L1: n + 1, L2: n + 1, L3: n + 1, N: n + 1 }]] : [])]; }).map(crea);
    const tres = grupos.flatMap((g) => g.circuitos.map((x) => [`tm-${x.t.id}`, g.tres ? "tm3" : "tm1", x.t.nombre])).map(crea), pe = crea(["pe", "tierra", "Barra de tierra", nPE]), parte = (l) => { const n = Math.ceil(suma(l) / 1330), k = Math.ceil(l.length / n); return l.length ? Array.from({ length: Math.ceil(l.length / k) }, (_, i) => l.slice(i * k, (i + 1) * k)) : []; };
    const adentro = [uno, ...parte(dos), ...(suma([...tres, pe]) <= 920 ? [[...tres, pe]] : [...parte(tres), [pe]])], salidas = parte((tri ? grupos.flatMap((g) => g.circuitos) : circuitos).map((x) => crea([x.t.id, carga(x), x.t.nombre]))), wm = Math.max(...adentro.map(suma)), w = Math.max(wm + 60, ...salidas.map(suma)), izq = tri ? 60 : 0, ancho = Math.max(ANCHO, 330 + izq + w), cx = 285 + izq + (ancho - 330 - izq) / 2;
    const comps = [], fila = (l, y, centro, ancho0) => { const alto = Math.max(...l.map((c) => c.h)), libre = Math.min(90, (ancho0 - l.reduce((x, c) => x + c.w, 0)) / Math.max(1, l.length - 1)); let x = centro - (l.reduce((v, c) => v + c.w, 0) + libre * (l.length - 1)) / 2; l.forEach((c) => { c.x = x + c.w / 2; c.y = y + alto / 2; x += c.w + libre; comps.push(c); }); return y + alto; };
    let y = 76; const ys = []; adentro.forEach((l) => { ys.push(y); y = fila(l, y, cx, wm) + ALTO; }); const marco = { x: cx, y: (ys[0] + y - ALTO) / 2, w: wm + 60, h: y - ALTO - ys[0] + 84 }; y += 26; salidas.forEach((l) => { y = fila(l, y, cx, w) + ALTO; }); y += 46 - ALTO;
    (principal ? [["emp", tri ? "red3" : "red", "Empalme", ys[0] + 30], ["ele", "electrodo", "Electrodo", ys[2] + 25]] : [["emp", "red3s", cuerpo ? "Barras del cuerpo 1" : "Llegada del general", ys[0] + 30]]).forEach(([id, tipo, n, y0]) => { const c = crea([id, tipo, n]); fila([c], y0, 140 + izq / 2, c.w); });
    comps.forEach((c) => { c.bornes = c.b.map(([clave, dx, z, papel, letrero]) => ({ id: `${c.id}.${clave}`, clave, papel: papel === "L" && tri ? faseDe[c.id] : papel, letrero, dx, dy: (-z * c.h) / 2, comp: c.id })); const x = circuitos.find((q) => q.t.id === c.id); if (x && x.t.tipo === "sub") c.sub = true; if (x && x.t.tipo === "motor" && !x.t.in) c.motor = true; if (x) c.potencia = `${x.t.kw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW`; });
    const porId = new Map(comps.map((c) => [c.id, c]));
    // Conexiones que pide la obra. borne() da el de un aparato para una fase o el neutro; en las barras toma el siguiente libre
    const sol = [], une = (etapa, tramo, papel, a, b, aguas) => sol.push({ etapa, tramo, papel, a, b, ...(aguas ? { aguas } : {}) }), pend = {}, toma = (id, k) => { pend[id + k] = (pend[id + k] || 0) + 1; return `${id}.${k}${pend[id + k]}`; };
    const borne = (id, lado, k) => { const c = porId.get(id), corto = k === "N" ? "N" : "L"; return c.tipo === "tablero" ? toma(id, corto) : c.tipo === "barras" ? toma(id, `${k}-`) : `${id}.${c.corta ? lado : ""}${["tm1", "tm2", "id2", "red", "luz", "enchufe", "equipo", "clima", "bomba"].includes(c.tipo) ? corto : k}`; };
    const tiende = (etapa, tramo, de, a, polos, aguas) => polos.forEach((k) => une(etapa, tramo, k, borne(de, "o", k), borne(a, "i", k), aguas));
    if (principal) { une("tierra", "tierra", "PE", "ele.tp", toma("pe", "t")); une("tierra", "servicio", "N", "ele.ts", "emp.ts"); une("tierra", "union", "UN", toma("pe", "t"), "tmg.oN"); }
    const todosC = circuitos.map((x) => x.t.id); if (cuerpo) tiende("tablero", "interno", "emp", "tmg", [...F, "N"], todosC);
    if (conGeneral) tiende("tablero", "interno", "tmg", "idg", [...F, "N"]); tiende("tablero", "interno", conGeneral ? "idg" : "tmg", "bg", [...F, "N"]); const salida = {};
    grupos.forEach((g, i) => {
      const id = `id${i + 1}`, b = `b${i + 1}`, fs = g.tres ? FA : [g.fase], varios = g.circuitos.length > 1, todos = g.circuitos.map((x) => x.t.id); if (g.sin) { const x = g.circuitos[0]; x.fs = fs; tiende("tablero", "interno", "bg", `tm-${x.t.id}`, fs, todos); salida[x.t.id] = borne("bg", "o", "N"); return; } tiende("tablero", "interno", "bg", id, [...fs, "N"], todos); if (varios) tiende("tablero", "interno", id, b, [...fs, "N"], todos);
      g.circuitos.forEach((x) => { tiende("tablero", "interno", varios ? b : id, `tm-${x.t.id}`, fs, [x.t.id]); salida[x.t.id] = varios ? borne(b, "o", "N") : `${id}.oN`; x.fs = fs; });
    });
    if (!cuerpo) tiende("alimentador", alim, "emp", "tmg", [...F, "N"]); if (!principal) une(cuerpo ? "tablero" : "alimentador", cuerpo ? "interno" : alim, "PE", "emp.PE", toma("pe", "t"));
    circuitos.forEach((x) => { const id = x.t.id; tiende("circuitos", id, `tm-${id}`, id, x.fs); une("circuitos", id, "N", salida[id], `${id}.N`); une("circuitos", id, "PE", toma("pe", "t"), `${id}.pe`); });
    // Protecciones por elegir, con lo que trae la plantilla
    const red1 = (v) => Math.round(v * 10) / 10, prots = [principal ? { id: "tmg", clase: "tm", tramo: "general", nombre: "General", bien: { in: general.t.in, curva: curva.general } } : { id: "tmg", clase: "sec", nombre: h.cuerpo > 1 ? `Interruptor del cuerpo ${h.cuerpo}` : "Interruptor del tablero", bien: { in: llegada } }, ...(conGeneral ? [{ id: "idg", clase: "id", tramo: "general", nombre: "Diferencial general", bien: { in: NOMINALES.find((x) => x >= general.t.in), sens: (co.e.general === "S" ? "300S" : "300") } }] : []),
      ...grupos.flatMap((g, i) => (g.sin ? [] : [{ id: `id${i + 1}`, clase: "id", nombre: `Diferencial ${i + 1}`, circuitos: g.circuitos.map((x) => x.t.id), bien: { in: g.In, sens: String(g.sens), ...(p.medicos ? { tipo: "A" } : {}) } }])), ...circuitos.map((x) => (x.t.in ? { id: `tm-${x.t.id}`, clase: "tm", tramo: x.t.id, nombre: x.t.nombre, bien: { in: x.t.in, curva: curva[x.t.id] } } : { id: `tm-${x.t.id}`, clase: "gm", tramo: x.t.id, nombre: x.t.nombre, I: x.t.i, regula: [0.63, 0.8, 1, 1.25, 1.6].map((k) => red1(k * x.t.i)), bien: { in: red1(x.t.i) } }))];
    const etapas = ETAPAS.filter(([k]) => ["tablero", "circuitos", "revision", "energia"].includes(k) || sol.some((x) => x.etapa === k)), cocina = p.cargas.alumbrado.filter((c) => c.cocina).map((c) => c.id), ob = { id: t.id, hoja: h.id, conSubs: base(p0, fases).circuitos.some((x) => x.t.tipo === "sub"), canal: principal || cuerpo ? null : { metodo: general.f.metodo, ducto: general.r.ducto || "" }, principal, cuerpo, alim, llegada, etapas, TP: principal ? "ele.tp" : "emp.PE", nombre: p.nombre, kw: res.instalada, tri, F, p0, p, comps, ancho, alto: y, marco, sol, prots, tramos, general, circuitos, cocina, empalme: llegada, reunion: Boolean(p.alimentadores.reunion), modulos: comps.filter((c) => c.corta).reduce((x, c) => x + polosDe[c.tipo], 0), mojados: circuitos.filter((x) => x.f.cable === "RVK" && p.alimentadores.habitual === "THHN").map((x) => x.t.id), arranca: Object.fromEntries(p.cargas.fuerza.filter((c) => c.arranca).map((c) => [c.id, c.arranca])), dispositivos: comps.filter((c) => c.corta).map((c) => c.id), porId, bornes: new Map(comps.flatMap((c) => c.bornes.map((b) => [b.id, b]))) };
    // Qué bornes forman un mismo punto cuando todo está bien, sin contar la unión entre neutro y tierra
    ob.red = redes(ob, sol.filter((s) => s.papel !== "UN"), { cerrados: new Set() }); ob.sabido = new Set(avisosDe(ob, expandir(p0), {}, {}, null).map((o) => o.t)); return ob;
  }
  function arbol(p, filas) { const al = { ...A.NUEVO, ...p.alimentadores }, e = { ...al, filas: { ...al.filas } }; Object.entries(filas).forEach(([k, v]) => { e.filas[k] = { ...e.filas[k], ...v }; }); return A.arbol(A.desdeCargas(p.cargas, C.evaluar(p.cargas)), e, p.cargas); }

  // Material que corresponde a una conexión, con los datos de la plantilla
  function material(ob, s) {
    const g = ob.general, nPar = (x) => (x.r.par > 1 ? { n: x.r.par } : {}), habitual = A.ajuste({ id: "", tipo: "enchufes" }, { ...A.NUEVO, ...ob.p.alimentadores, filas: {} }).cable, t = ob.tramos.find((x) => x.t.id === s.tramo), k = s.papel === "PE" ? "verde" : esFase(s.papel) ? FASES[Math.max(0, FA.indexOf(ob.tri ? s.papel : (ob.circuitos[0] || {}).t.fase))] : "blanco";
    if (t) return { c: t.f.cable, s: s.papel === "PE" ? t.r.pe : s.papel === "N" ? t.r.neutro || t.r.pe : t.r.s, k, ducto: t.r.ducto, ...nPar(t) };
    if (s.tramo === "interno") { const fino = Math.max(0, ...ob.circuitos.filter((x) => (s.aguas || []).includes(x.t.id)).map((x) => x.r.s)), pide = lleva(ob, s, {}); if (s.papel === "PE") return { c: habitual, s: A.serie(habitual).S.find((v) => v >= g.r.pe - 1e-9), k }; return pide > 100 ? { c: "CU", s: SPLETINA.find((v) => capacidad("CU", v) >= pide), k } : { c: habitual, s: A.serie(habitual).S.find((v) => capacidad(habitual, v) >= pide && v >= fino - 1e-9), k }; }
    if (s.tramo === "union") return { c: habitual, s: A.serie(habitual).S.find((v) => v >= g.r.neutro - 1e-9), k };
    return { c: g.f.cable, s: Math.max(4, g.r.s), k };
  }
  const capacidad = (c, s) => { if (c === "CU") return (PLETINAS[s] || [0, 0])[1]; const q = A.serie(c), t = q.CAPACIDAD[A.CABLES[c].temp].A1; return t[q.S.indexOf(+s)] || 0; }; // cableado del tablero: método A1 (RIC N°02, 6.2.2)

  // Lo más que puede circular por un conductor del tablero: lo que deja pasar la general, o la suma de los automáticos que alimenta
  function lleva(ob, s, prot) { const de = (id) => (prot[id] || {}).in || ob.prots.find((x) => x.id === id).bien.in, g = ob.principal ? de("tmg") : ob.llegada; return s.aguas ? Math.min(g, s.aguas.reduce((x, c) => x + de(`tm-${c}`), 0)) : g; }
  const reserva = (ob) => Math.ceil(1.25 * ob.modulos), pideBandeja = (ob) => ob.circuitos.length >= 8, pideMedida = (ob) => !ob.cuerpo && ob.empalme >= 100, gabinete = (ob) => ({ modulos: GABINETES.find((m) => m >= reserva(ob)), bandeja: pideBandeja(ob), ...(pideMedida(ob) ? { medida: true } : {}), ...(pideCuadro(ob) ? { cuadro: true } : {}) });
  const pideCuadro = (ob) => ob.conSubs && !ob.cuerpo, DIAMETROS = [16, 20, 25, 32, 40, 50, 63, 75, 90, 110, 160], enDucto = (m) => ["A1", "A2", "B1", "B2", "D1"].includes(m), sinCanal = (ob, e) => Boolean(ob.canal) && (!(e.canal || {}).metodo || (enDucto(e.canal.metodo) && ob.canal.ducto && !e.canal.ducto)); // RIC N°02, 6.1.16

  const nuevo = () => ({ cables: [], prot: {}, gabinete: {}, rotulos: {}, cerrados: {}, revisada: false, sinRevisar: false, graves: 0 });
  function correcto(ob) { const e = nuevo(); e.cables = ob.sol.map((s) => { const m = material(ob, s); return { a: s.a, b: s.b, c: m.c, s: m.s, k: m.k, ...(m.n ? { n: m.n } : {}) }; }); ob.prots.forEach((x) => { e.prot[x.id] = { ...x.bien }; }); e.gabinete = gabinete(ob); if (ob.canal) e.canal = { ...ob.canal }; ob.circuitos.forEach((x) => { e.rotulos[`tm-${x.t.id}`] = x.t.id; }); if (ob.tri && ob.principal) e.fases = fasesDe(conFases(ob.p0, Object.fromEntries(ob.circuitos.map((x) => [x.t.id.replace(/-\d+$/, ""), x.t.fase])))); e.revisada = true; ["emp", ...ob.dispositivos].forEach((id) => { e.cerrados[id] = true; }); return e; }

  /* ---------- Redes: qué bornes quedan unidos ---------- */

  // cerrados: aparatos que conducen. abre: { id, polo } abre además un polo. electrodo: une TS con TP bajo tierra
  function redes(ob, cables, { cerrados = new Set(ob.dispositivos), abre = null, electrodo = false } = {}) {
    const p = new Map([...ob.bornes.keys()].map((k) => [k, k])), raiz = (n) => { while (p.get(n) !== n) n = p.get(n); return n; }, une = (a, b) => p.set(raiz(a), raiz(b));
    ob.comps.forEach((c) => {
      if (c.tipo === "tablero") ["L", "N"].forEach((k) => [2, 3, 4].forEach((i) => une(`${c.id}.${k}1`, `${c.id}.${k}${i}`))); if (c.tipo === "barras") c.bornes.forEach((b) => une(b.id, `${c.id}.${b.papel}-1`)); if (c.tipo === "tierra") c.bornes.slice(1).forEach((b) => une(c.bornes[0].id, b.id)); if (c.tipo.startsWith("red")) { if (c.tipo !== "red3s") une(`${c.id}.N`, `${c.id}.ts`); else if (electrodo) une(`${c.id}.N`, `${c.id}.PE`); } if (c.tipo === "electrodo" && electrodo) une(`${c.id}.tp`, `${c.id}.ts`);
      if (c.corta && cerrados.has(c.id)) c.bornes.filter((b) => b.clave[0] === "i").map((b) => b.clave.slice(1)).forEach((k) => { if (!(abre && abre.id === c.id && (!abre.polo || abre.polo === k))) une(`${c.id}.i${k}`, `${c.id}.o${k}`); });
    }); cables.forEach((w) => une(w.a, w.b)); return raiz;
  }
  const papel = (ob, b) => ob.bornes.get(b).papel, esUnion = (ob, w) => { const l = [papel(ob, w.a), papel(ob, w.b)]; return l.includes("N") && l.includes("PE"); };

  /* ---------- Qué pasa con tensión ---------- */

  const HEX = Math.sqrt(3) / 2, VOLT = [[VF, 0], [-VF / 2, -VF * HEX], [-VF / 2, VF * HEX]], modulo = ([a, b]) => Math.hypot(a, b), resta = (a, b) => [a[0] - b[0], a[1] - b[1]];
  /* Tensión de cada punto por el método de los nodos. ramas: [punto, punto, conductancia]; fijas: Map(punto -> [real, imaginaria]).
     Todas las cargas se toman con el mismo factor de potencia, así que se cancela y basta su conductancia, P / 220². */
  function tensiones(ramas, fijas) {
    const nudos = [...new Set(ramas.flatMap(([a, b]) => [a, b]))].filter((n) => !fijas.has(n)), n = nudos.length, idx = new Map(nudos.map((x, i) => [x, i])), M = nudos.map((_, i) => Array.from({ length: n + 2 }, (_, j) => (i === j ? 1e-9 : 0)));
    ramas.forEach(([a, b, g]) => [[a, b], [b, a]].forEach(([u, w]) => { const i = idx.get(u); if (i === undefined || u === w) return; M[i][i] += g; if (idx.has(w)) M[i][idx.get(w)] -= g; else { M[i][n] += g * fijas.get(w)[0]; M[i][n + 1] += g * fijas.get(w)[1]; } }));
    for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i; [M[c], M[p]] = [M[p], M[c]]; for (let i = 0; i < n; i++) if (i !== c && M[i][c]) { const k = M[i][c] / M[c][c]; for (let j = c; j < n + 2; j++) M[i][j] -= k * M[c][j]; } }
    return (x) => (fijas.has(x) ? fijas.get(x) : idx.has(x) ? [M[idx.get(x)][n] / M[idx.get(x)][idx.get(x)], M[idx.get(x)][n + 1] / M[idx.get(x)][idx.get(x)]] : [0, 0]);
  }

  function simular(ob, cables, cerrados) {
    const cierra = new Set(cerrados), v = (abre) => redes(ob, cables, { cerrados: cierra, abre, electrodo: true }), r = v(null), N = "emp.N", fuentes = ob.F.map((k) => `emp.${k}`), cargas = new Map(), sale = { corto: null, abre: [], cargas, vivos: new Set(), I: [0, 0, 0], IN: 0 }, activos = ob.dispositivos.filter((d) => cierra.has(d)), tipo = (d) => ob.porId.get(d).tipo, hay = (s) => { const l = [...fuentes, N].map(s); return new Set(l).size < l.length; };
    ob.circuitos.forEach(({ t: { id, tres } }) => cargas.set(id, { on: false, invertida: false, tierra: r(`${id}.pe`) === r(ob.TP), carcasa: false, V: 0, difs: [], tms: [], ...(tres ? { Vs: [0, 0, 0], secuencia: 0 } : {}) })); if (!cierra.has("emp")) return sale;
    if (hay(r)) {
      // Sin las uniones entre neutro y tierra se sabe si la falla es entre activos o a tierra
      const s0 = redes(ob, cables.filter((w) => !esUnion(ob, w)), { cerrados: cierra }), directa = hay(s0), limpian = activos.filter((d) => tipo(d).startsWith("tm") && !hay(v({ id: d }))), viva = (d, s) => ob.porId.get(d).bornes.some((b) => b.clave[0] === "i" && esFase(b.papel) && fuentes.some((f) => s(f) === s(b.id)));
      const ultimo = limpian.find((d) => { const s = v({ id: d }); return limpian.every((o) => o === d || viva(o, s)); }) || null, difs = directa ? [] : activos.filter((d) => tipo(d).startsWith("id") && !hay(v({ id: d })));
      sale.corto = { tierra: !directa, fases: directa && new Set(fuentes.map(s0)).size < fuentes.length, limpia: ultimo }; sale.abre = ultimo ? [ultimo] : difs.length ? [difs[difs.length - 1]] : ["emp"]; return sale;
    }
    // Tensión en cada carga
    const fijas = new Map([[r(N), [0, 0]], ...fuentes.map((f, i) => [r(f), VOLT[i]])]), ramas = [], polos = (id, tres) => (tres ? FA : ["L"]).map((k) => `${id}.${k}`); ob.circuitos.forEach(({ t }) => { const l = polos(t.id, t.tres), g = (t.kw * 1000) / VF / VF / l.length; l.forEach((b) => ramas.push([r(b), r(`${t.id}.N`), g])); });
    const U = tensiones(ramas, fijas), de = (b) => { const x = r(b); return x === r(N) ? "N" : fuentes.findIndex((f) => r(f) === x); }, fuente = (k) => (k === "N" ? N : fuentes[k]);
    ramas.forEach(([a, b, g]) => { const i = resta(U(a), U(b)); [[a, 1], [b, -1]].forEach(([x, signo]) => fuentes.forEach((f, k) => { if (r(f) === x) { sale.I[k] = resta(sale.I[k] || [0, 0], [-signo * g * i[0], -signo * g * i[1]]); } })); }); sale.I = sale.I.map((x) => (Array.isArray(x) ? x : [0, 0])); const fp = +ob.p.cargas.fp || 0.93; sale.IN = modulo(sale.I.reduce((x, y) => [x[0] + y[0], x[1] + y[1]], [0, 0])) / fp; sale.I = sale.I.map((x) => modulo(x) / fp); // la corriente incluye la parte reactiva
    // Cada aparato, polo por polo, para saber por dónde va y vuelve la corriente de cada carga
    const abiertos = activos.map((d) => ({ d, id: tipo(d).startsWith("id"), s: tipo(d).startsWith("id") ? ob.porId.get(d).bornes.filter((b) => b.clave[0] === "i").map((b) => v({ id: d, polo: b.clave.slice(1) })) : [v({ id: d })] }));
    ob.circuitos.forEach(({ t: { id, tres } }) => {
      const l = polos(id, tres), q = cargas.get(id), vs = l.map((b) => modulo(resta(U(r(b)), U(r(`${id}.N`))))); q.V = tres ? Math.min(...vs) : vs[0]; q.maxima = Math.max(...vs); q.on = q.V > 0.8 * VF; q.alta = q.maxima > 1.1 * VF; q.carcasa = fuentes.some((f) => r(f) === r(`${id}.pe`)); q.invertida = !tres && de(`${id}.L`) === "N" && de(`${id}.N`) !== "N" && de(`${id}.N`) >= 0;
      if (tres) { q.Vs = vs; const k = l.map(de); q.faltan = 3 - new Set(k.filter((x) => x !== "N" && x >= 0)).size; q.secuencia = q.faltan ? 0 : (k[1] - k[0] + 3) % 3 === 1 ? 1 : -1; }
      const va = (tres ? l : [...l, `${id}.N`]).map((b) => [b, de(b)]).filter(([, k]) => k === "N" || k >= 0), corre = tres ? va.length > 0 && q.maxima > 1 : va.length === 2 && va[0][1] !== va[1][1]; q.corre = corre; if (!corre) return;
      abiertos.forEach(({ d, id: dif, s }) => { const c = va.map(([b, k]) => s.some((z) => z(b) !== z(fuente(k)))); if (!dif) { if (c.some((x, i) => x && va[i][1] !== "N")) q.tms.push(d); } else if (c.every(Boolean)) q.difs.push(d); else if (c.some(Boolean) && !sale.abre.includes(d)) sale.abre.push(d); });
    });
    const alguna = [...cargas.values()].some((q) => q.maxima > 1), vivas = new Set(fuentes.map(r)); cables.forEach((w, i) => { const x = r(w.a); if (vivas.has(x) || (alguna && x === r(N) && papel(ob, w.a) !== "PE" && papel(ob, w.b) !== "PE" && w.a !== "ele.ts" && w.b !== "ele.ts")) sale.vivos.add(i); }); return sale;
  }
  // Secuencímetro: orden de las fases en las barras o en una carga trifásica. 1 directo, -1 inverso, 0 si falta alguna
  function secuencia(ob, e, id) {
    const c = ob.porId.get(id), cierra = new Set(Object.keys(e.cerrados).filter((k) => e.cerrados[k])); if (!cierra.has("emp")) return { orden: 0, llegan: [] }; const r = redes(ob, e.cables, { cerrados: cierra, electrodo: true }), k = FA.map((f) => ob.F.findIndex((x) => r(`emp.${x}`) === r(c.tipo === "barras" ? `${id}.${f}-1` : `${id}.${c.corta ? "i" : ""}${f}`)));
    return { orden: new Set(k).size < 3 || k.includes(-1) ? 0 : (k[1] - k[0] + 3) % 3 === 1 ? 1 : -1, llegan: k.map((x) => (x < 0 ? null : x + 1)) };
  }
  // Estado de la obra tal como está, con sus aparatos arriba o abajo
  const energizar = (ob, e) => simular(ob, e.cables, Object.keys(e.cerrados).filter((k) => e.cerrados[k]));

  /* ---------- Revisión ---------- */

  // Nombres como se dicen: "el automático de Luces", "la fase de salida del general"
  const minus = (t) => t[0].toLowerCase() + t.slice(1), mayus = (t) => t[0].toUpperCase() + t.slice(1), nombre = (ob, id) => ob.porId.get(id).nombre;
  const quien = (ob, id) => { const c = ob.porId.get(id); return ["tm1", "tm3"].includes(c.tipo) ? `${ob.prots.find((x) => x.id === id && x.clase === "gm") ? "el guardamotor" : "el automático"} de ${c.nombre}` : c.tipo === "red3s" ? (ob.cuerpo ? `las ${minus(c.nombre)}` : `la ${minus(c.nombre)}`) : ["tablero", "barras"].includes(c.tipo) ? `las ${minus(c.nombre)}` : c.tipo === "tierra" ? "la barra de tierra" : CARGAS.includes(c.tipo) ? c.nombre : `el ${minus(c.nombre)}`; }, de = (t) => (t.startsWith("el ") ? `del ${t.slice(3)}` : `de ${t}`);
  const delBorne = (ob, b) => { const x = ob.bornes.get(b), c = ob.porId.get(x.comp); return c.tipo === "tierra" ? "la barra de tierra" : `${esFase(x.papel) ? `la fase${x.papel === "L" ? "" : ` ${x.papel[1]}`}` : { N: x.letrero === "TS" ? "la tierra de servicio" : "el neutro", PE: "la tierra" }[x.papel]}${c.corta ? (x.clave[0] === "i" ? " de entrada" : " de salida") : ""} ${de(quien(ob, c.id))}`; };
  const PASA = {
    capacidad: "El conductor se calienta y la protección no abre, porque para ella la corriente es normal. Con el tiempo se tuesta la aislación.", "seccion-minima": "Queda sin margen mecánico ni para ampliar, aunque la carga de hoy la soporte.", caida: "Llega menos tensión a la obra: la luz baja y los motores se esfuerzan.",
    "in-menor": "La protección abre en uso normal.", curva: "Una falla lejana puede tardar en abrir, y el cable aguanta ese tiempo con corriente de cortocircuito.", selectividad: "Una falla en ese circuito puede apagar la obra completa.", "general-selectivo": "Una fuga en un circuito puede abrir el general y dejar todo sin luz.",
  };
  // Avisos de los motores de cálculo, con los cables y protecciones que se eligieron
  function avisosDe(ob, p, filas, curvas, general) {
    const mios = new Set(ob.tramos.map((x) => x.t.id)), l = [], pon = (clave, tramo, t, punto) => mios.has(tramo) && l.push({ clave, tramo, t, punto }), tramos = arbol(p, filas), nom = (x) => (x.t.id === ob.alim ? "Alimentador" : x.t.nombre);
    tramos.forEach((x) => { if (x.r.error) return pon("capacidad", x.t.id, `${nom(x)}: ${x.r.error}`, "RIC N°04, 6.2"); x.r.avisos.forEach(([t, punto]) => pon(/^Transporta/.test(t) ? "capacidad" : /mínima/.test(t) ? "seccion-minima" : /halógenos/.test(t) ? "halogenos" : "caida", x.t.id, `${nom(x)}: ${t[0].toLowerCase()}${t.slice(1)}`, punto)); });
    if (tramos.some((x) => x.r.error)) return l; const f = CC.evaluar(tramos, p.cortocircuito, { ...p.cortocircuito.curvas, ...curvas }, ob.tri), co = PR.evaluar(f, { ...p.protecciones, ...(general ? { general } : {}) }, (p.tierra || {}).dif || {}, p.alimentadores.neutro);
    f.filas.forEach((x) => x.avisos.forEach((t) => pon("curva", x.q.t.id, `${nom(x.q)}: ${t[0].toLowerCase()}${t.slice(1)}`, "RIC N°10, 5.1.4.2"))); co.avisos.forEach(([t, punto]) => { const x = tramos.find((z) => t.startsWith(`${z.t.nombre}:`)); pon(/es menor que los/.test(t) ? "in-menor" : /tipo S/.test(t) ? "general-selectivo" : "selectividad", x ? (!mios.has(x.t.id) && mios.has(x.padre) && ob.alim !== x.padre ? x.padre : x.t.id) : "general", t, punto); }); return l;
  }

  const cabecera = (ob) => (ob.principal ? "la protección del empalme" : ob.cuerpo ? "el interruptor general" : "la protección de este tablero, en el tablero general"), red1 = (v) => Math.round(v * 10) / 10;
  function revisar(ob, e) {
    const l = [], cables = e.cables, pon = (tipo, clave, etapa, t, pasa, punto, refs = [], tramo = "") => { const ya = l.find((o) => o.clave === clave && o.t === t); if (ya) { refs.forEach((r) => ya.refs.includes(r) || ya.refs.push(r)); return; } l.push({ tipo, clave, etapa, t, pasa, punto, refs, tramo }); };
    const real = redes(ob, cables, { cerrados: new Set() }), arriba = [ob.red("emp.N"), ob.red("tmg.oN")], nu = (w) => ob.principal && esUnion(ob, w) && arriba.includes(ob.red(papel(ob, w.a) === "N" ? w.a : w.b)) && ob.red(papel(ob, w.a) === "N" ? w.b : w.a) === ob.red("pe.t1");
    const todo = simular(ob, cables, ["emp", ...ob.dispositivos]), etapaDe = (w) => { const s = ref(w); return s ? s.etapa : "tablero"; };
    const par = (w) => [w.a, w.b].map((b) => ob.bornes.get(b).comp).sort().join("|"), solPar = new Map(ob.sol.map((s) => [`${par(s)}|${s.papel}`, s])); const ref = (w) => (nu(w) ? ob.sol.find((s) => s.papel === "UN") : solPar.get(`${par(w)}|${papel(ob, w.a)}`) || ob.sol.find((s) => s.papel !== "UN" && ob.red(s.a) === ob.red(w.a) && [w.a, w.b].some((b) => [s.a, s.b].some((z) => ob.bornes.get(z).comp === ob.bornes.get(b).comp && !["pe", "bg"].includes(ob.bornes.get(z).comp)))) || ob.sol.find((s) => ob.red(s.a) === ob.red(w.a)));

    // Un artefacto con fase y neutro cruzados es un solo error, no cuatro
    const ajenos = cables.flatMap((w, i) => (ob.red(w.a) !== ob.red(w.b) && !nu(w) ? [i] : [])), toca = (b) => ajenos.filter((i) => [cables[i].a, cables[i].b].includes(b)), otro = (i, b) => papel(ob, cables[i].a === b ? cables[i].b : cables[i].a);
    const cruzadas = new Set(ob.circuitos.map((x) => x.t.id).filter((id) => toca(`${id}.L`).some((i) => otro(i, `${id}.L`) === "N" && !toca(`${id}.N`).includes(i)) && toca(`${id}.N`).some((i) => otro(i, `${id}.N`) [0] === "L" && !toca(`${id}.L`).includes(i))));
    // Fases cambiadas entre dos aparatos: se mira el conjunto, porque cada cable por sí solo parecería un cortocircuito
    const cambios = new Map(); if (ob.tri) ajenos.forEach((i) => { const w = cables[i], [x, y] = [papel(ob, w.a), papel(ob, w.b)]; if (!esFase(x) || !esFase(y) || x === y) return; const k = par(w); if (cambios.has(k)) return; const [c, d] = [w.a, w.b].map((b) => ob.bornes.get(b).comp), van = cables.map((z, n) => ({ z, n })).filter(({ z }) => par(z) === k && esFase(papel(ob, z.a)) && esFase(papel(ob, z.b))).map(({ z, n }) => { const inv = ob.bornes.get(z.a).comp !== c; return { n, de: papel(ob, inv ? z.b : z.a), a: papel(ob, inv ? z.a : z.b) }; });
      const pide = ob.sol.filter((q) => par(q) === k && esFase(q.papel)).length; if (pide === 1 && van.length === 1) cambios.set(k, { clase: "otra-fase", van, c, d }); else if (pide === 3 && van.length === 3 && new Set(van.map((v) => v.de)).size === 3 && new Set(van.map((v) => v.a)).size === 3) cambios.set(k, { clase: "secuencia", van, c, d, inversa: van.filter((v) => v.de !== v.a).length === 2 }); });

    // 1. Lo que falta
    const pend = ob.sol.filter((s) => !(cruzadas.has(s.tramo) && s.papel !== "PE") && !(esFase(s.papel) && cambios.has(par(s))) && (s.papel === "UN" ? !arriba.some((n) => [...ob.bornes.keys()].some((b) => ob.red(b) === n && real(b) === real(s.a))) : real(s.a) !== real(s.b)));
    pend.forEach((s) => { const carga = ob.circuitos.find((x) => x.t.id === s.tramo); pon("falta", s.papel === "PE" && carga ? "sin-tierra" : "cable", s.etapa, `Falta unir ${delBorne(ob, s.a)} con ${delBorne(ob, s.b)}.`, s.papel === "PE" ? (carga ? "Funciona igual, pero si la carcasa toma la fase queda con tensión y nadie lo nota hasta tocarla." : "La barra de tierra queda sin electrodo: una falla no tiene por dónde volver.") : s.papel === "UN" || s.tramo === "servicio" ? "El neutro queda sin su referencia a tierra en la obra y el esquema deja de ser TN-S." : ob.tri && s.papel === "N" && s.tramo === ob.alim && ob.principal ? "El neutro vuelve por los conductores de tierra, que no están para eso." : ob.tri && s.papel === "N" && s.tramo === "interno" && !s.aguas ? "Neutro abierto: las cargas quedan en serie entre dos fases. Unas reciben mucho más de 220 V y se queman." : ob.tri && esFase(s.papel) && (carga ? carga.t.tres : !s.aguas) ? `Falta la fase ${s.papel[1]}: lo monofásico de esa fase se apaga y lo trifásico trabaja con dos.` : "El circuito no cierra y no llega tensión a lo que sigue.", s.papel === "PE" ? (carga ? (carga.t.tipo === "iluminacion" ? "RIC N°10, 5.1.2.13" : "RIC N°06, 7.8") : "RIC N°06, 7.11 b)") : s.papel === "UN" ? "RIC N°05, 6.4.3" : s.tramo === "servicio" ? "RIC N°06, 6.3" : "RIC N°19, 6.2.2"); });
    const sinElegir = ob.prots.filter((x) => { const v = e.prot[x.id] || {}; return !v.in || (x.bien.tipo && !v.tipo) || (["tm", "id"].includes(x.clase) && !(x.clase === "tm" ? v.curva : v.sens)); }); sinElegir.forEach((x) => pon("falta", "proteccion", "tablero", `Falta elegir ${{ tm: "corriente y curva", id: x.bien.tipo ? "corriente, sensibilidad y tipo" : "corriente y sensibilidad", gm: "la regulación", sec: "la corriente" }[x.clase]} de ${x.id.startsWith("tm-") ? `la protección de ${x.nombre}` : x.nombre}.`, "Sin ese dato no se sabe si protege al cable y a las personas.", "RIC N°19, 6.3.4"));

    // 2. Lo que está mal conectado. Cada cable ajeno se prueba solo, sobre una obra bien hecha
    const ideal = ob.sol.map((s) => ({ a: s.a, b: s.b })), explicados = new Set();
    cambios.forEach(({ clase, van, c, d, inversa }) => {
      const mal = van.filter((v) => v.de !== v.a); mal.forEach((v) => explicados.add(v.n)); if (clase === "otra-fase") { const uno = ["tm1", "id2", ...CARGAS].includes(ob.porId.get(c).tipo) ? [c, van[0].de, van[0].a] : [d, van[0].a, van[0].de], x = uno[0]; pon("norma", "otra-fase", etapaDe(cables[mal[0].n]), `${mayus(quien(ob, x))} quedó en la fase ${uno[2][1]}, y tu reparto lo puso en la fase ${uno[1][1]}.`, "El desequilibrio real no es el que calculaste, y el color de sus cables engaña a quien los mida.", "RIC N°10, 5.1.1.5", mal.map((v) => v.n)); }
      else pon("mal", "secuencia", etapaDe(cables[mal[0].n]), `Entre ${quien(ob, c)} y ${quien(ob, d)} las fases quedaron ${inversa ? "en otro orden" : "corridas"}.`, inversa ? "Todo enciende igual, pero un motor conectado ahí gira al revés." : "El giro se mantiene, pero ni los colores ni el reparto dicen la verdad.", "RIC N°19, 7.9", mal.map((v) => v.n));
    });
    ob.circuitos.forEach(({ t }) => {
      const q = todo.cargas.get(t.id), L = toca(`${t.id}.L`), N = toca(`${t.id}.N`); if (cruzadas.has(t.id)) { [...L, ...N].forEach((i) => explicados.add(i)); pon("mal", "polaridad", "circuitos", `${t.nombre}: fase y neutro están invertidos.`, "Funciona, pero al apagar o al bajar su protección el artefacto sigue con fase. Quien lo repara recibe la descarga.", "RIC N°19, 7.8", [...L, ...N]); }
      if (q.carcasa) pon("mal", "carcasa", "circuitos", `${t.nombre}: la fase llega a la carcasa.`, "La carcasa queda a 220 V y ninguna protección abre, porque no está conectada a tierra.", "RIC N°06, 7.8", toca(`${t.id}.pe`));
      if (q.on && q.corre && !todo.abre.length) { if (ob.prots.some((x) => (x.circuitos || []).includes(t.id)) && !(q.difs || []).some((d) => d !== "idg")) pon("mal", "sin-diferencial", "tablero", `${t.nombre} quedó sin diferencial de 30 mA.`, "Una persona que toque la fase no tiene quien corte a tiempo.", "RIC N°10, 5.1.3.5"); if (!(q.tms || []).some((d) => d !== "tmg")) pon("mal", "sin-termomagnetico", "tablero", `${t.nombre} quedó sin su propio termomagnético.`, "Una falla ahí solo la ve el general, y el cable del circuito no está pensado para esa corriente.", "RIC N°10, 5.1.3.4"); }
    });
    ajenos.filter((i) => !explicados.has(i)).forEach((i) => {
      // Si el cable ocupa el lugar de uno que falta, se prueba sin ese
      const w = cables[i], extremo = (b) => { const c = ob.porId.get(ob.bornes.get(b).comp); return c.corta || CARGAS.includes(c.tipo); }, base = ob.tri ? ob.sol.filter((z) => !(pend.includes(z) && [z.a, z.b].some((b) => [w.a, w.b].includes(b) && extremo(b)))).map((z) => ({ a: z.a, b: z.b })) : ideal, s = simular(ob, [...base, w], ["emp", ...ob.dispositivos]), t = `Se unió ${delBorne(ob, w.a)} con ${delBorne(ob, w.b)}`, abre = (d) => (d === "emp" ? cabecera(ob) : quien(ob, d)), etapa = etapaDe(w);
      if (s.corto) return pon("mal", s.corto.tierra ? "corto-tierra" : "corto", etapa, `${t}.`, s.corto.tierra ? `Es un contacto de fase a tierra. Al dar tensión abre ${abre(s.abre[0])}.` : `Es un cortocircuito entre ${s.corto.fases ? "fases" : "fase y neutro"}. Al dar tensión abre ${abre(s.abre[0])}.`, s.corto.tierra ? "RIC N°05, 6.4.2" : "RIC N°19, 6.2.3", [i]);
      if (s.abre.length) return pon("mal", esUnion(ob, w) ? "union-abajo" : "mezcla", etapa, `${t}.`, esUnion(ob, w) ? `El neutro toca tierra después del diferencial: parte de la corriente vuelve por la tierra y abre ${s.abre.map(abre).join(" y ")}.` : `La corriente sale por un diferencial y vuelve por otro camino. Con carga abre ${s.abre.map(abre).join(" y ")}, aunque no haya fuga.`, esUnion(ob, w) ? "RIC N°05, 6.4.3" : "RIC N°10, 5.1.3.6", [i]);
      const roles = [papel(ob, w.a), papel(ob, w.b)]; if (roles.every(esFase) && roles[0] !== roles[1]) return pon("mal", "fase-repetida", etapa, `${t}.`, "La misma fase llega a dos polos: lo trifásico trabaja con dos fases, rinde menos y se calienta.", "RIC N°19, 7.9", [i]);
      if (roles.every((x) => x === "N") && entre(ob, w.a, w.b).some((d) => ob.porId.get(d).tipo.startsWith("id"))) return pon("mal", "mezcla", etapa, `${t}.`, "Con la carga pareja no se nota. Cuando se desequilibre, el neutro vuelve por otro diferencial y ambos abren.", "RIC N°10, 5.1.3.6", [i]);
      if (!ob.principal && esUnion(ob, w)) return pon("mal", "union-doble", etapa, `${t}.`, "El neutro ya se unió a tierra en el tablero general. Con otra unión aquí, parte de su corriente vuelve por el conductor de tierra y abre el diferencial general.", "RIC N°05, 6.4.3", [i]);
      const salta = entre(ob, w.a, w.b).filter((d) => /^(tm|sec)/.test(ob.porId.get(d).tipo)); if (salta.length) return pon("mal", "salta", etapa, `${t}.`, `Deja fuera de servicio a ${salta.map(abre).join(" y ")}: aunque lo bajes, el circuito sigue con tensión.`, "RIC N°10, 5.1.3.4", [i]);
      pon("mal", "ajeno", etapa, `${t}.`, "Ese cable no es parte de la obra y confunde a quien la revise.", "RIC N°19, 6.2.3", [i]);
    });

    // 3. Funciona, pero no cumple
    const buenos = cables.map((w, i) => [w, i]).filter(([w, i]) => !ajenos.includes(i)), visto = redes(ob, [], { cerrados: new Set() }), junta = new Map(), raiz = (n) => { n = visto(n); while (junta.has(n)) n = junta.get(n); return n; };
    buenos.forEach(([w, i]) => {
      const [x, y] = [w.a, w.b].map((b) => ob.porId.get(ob.bornes.get(b).comp)), a = raiz(w.a), b = raiz(w.b), rol = papel(ob, w.a);
      if (a === b) pon("norma", "sobra", etapaDe(w), `Hay un cable de más entre ${quien(ob, x.id)} y ${quien(ob, y.id)}.`, "No cambia nada hoy, pero al desconectar uno el otro mantiene la tensión.", "RIC N°19, 6.2.2", [i]); else junta.set(a, b);
      if (nu(w) || solPar.has(`${par(w)}|${rol}`)) return;
      if (x.corta && y.corta) pon("norma", "puente", "tablero", `Hay un puente directo entre ${quien(ob, x.id)} y ${quien(ob, y.id)}.`, "Si aflojas el primero para cambiarlo, el segundo queda sin conexión o con el neutro abierto. Va por la barra de distribución.", "RIC N°02, 6.2.4", [i]);
      else pon("norma", "recorrido", etapaDe(w), `El cable entre ${quien(ob, x.id)} y ${quien(ob, y.id)} no sigue el recorrido de la obra.`, "Cada aparato depende del anterior: si se retira uno, los demás pierden la conexión.", "RIC N°19, 6.2.2", [i]);
    });
    const uniones = buenos.filter(([w]) => nu(w)); if (uniones.length > 1) pon("norma", "sobra", "tierra", "El neutro y la tierra están unidos en más de un punto del tablero.", "Parte de la corriente del neutro se va por la tierra de protección, y al bajar el general el neutro sigue conectado.", "RIC N°05, 6.4.3", uniones.map(([, i]) => i));
    uniones.filter(([w]) => ![w.a, w.b].some((b) => ob.bornes.get(b).comp === "pe")).forEach(([w, i]) => pon("norma", "recorrido", "tierra", `La unión entre neutro y tierra se hizo en ${quien(ob, ob.bornes.get(papel(ob, w.a) === "PE" ? w.a : w.b).comp)}.`, "Si se desconecta ese aparato, toda la obra pierde la unión. Va en la barra de tierra del tablero.", "RIC N°05, 6.4.3", [i]));
    // Material de cada tramo
    const filas = {}, porTramo = new Map(); buenos.forEach(([w, i]) => { const s = ref(w), k = nu(w) ? "UN" : papel(ob, w.a) === "PE" ? "PE" : s.papel === "UN" ? "N" : esFase(s.papel) ? "L" : s.papel; if (!porTramo.has(s.tramo)) porTramo.set(s.tramo, []); porTramo.get(s.tramo).push({ w, i, k, s }); });
    const nomTramo = (t) => ({ [ob.alim]: "Alimentador", interno: "Cableado del tablero", tierra: "Tierra de protección", servicio: "Tierra de servicio", union: "Unión entre neutro y tierra" }[t] || nombre(ob, t)), inG = (ob.principal && (e.prot.tmg || {}).in) || ob.empalme, sinMetodo = new Set();
    porTramo.forEach((lista, t) => {
      const x = ob.tramos.find((z) => z.t.id === t), metodo = t === ob.alim && ob.canal && (e.canal || {}).metodo ? e.canal.metodo : x ? x.f.metodo : ["tierra", "servicio"].includes(t) ? "D1" : "A1", etapa = lista[0].s.etapa, L = lista.filter((q) => q.k === "L"), menor = (l2) => Math.min(...l2.map((q) => q.w.s));
      lista.forEach(({ w, i, k }) => {
        const c = tipoDe(w.c); if (w.c === "CU" && t !== "interno") { sinMetodo.add(t); pon("norma", "cable-lugar", etapa, `${nomTramo(t)}: la pletina de cobre va solo dentro del tablero.`, "Está a la vista y con tensión: fuera del gabinete, cualquiera la toca.", "RIC N°02, 6.2.7", [i]); return; } if (!c.metodos.includes(metodo)) { sinMetodo.add(t); pon("norma", "cable-lugar", etapa, `${nomTramo(t)}: el ${c.nombre} no va ${metodo[0] === "D" ? "bajo tierra" : "en ese lugar"}.`, "El ducto enterrado junta agua y la aislación no está hecha para eso: termina en una fuga.", "RIC N°04, tabla 4.2", [i]); }
        if (c.metodos.includes(metodo) && ob.mojados.includes(t) && !c.metodos.includes("D1")) pon("norma", "cable-lugar", etapa, `${nomTramo(t)}: el ${c.nombre} no va a la intemperie ni en lugares húmedos.`, "La humedad entra por las cajas y la aislación, sin cubierta, termina con una fuga.", "RIC N°04, tabla 4.2", [i]);
        if (ob.reunion && !c.libre) pon("norma", "halogenos", etapa, `${nomTramo(t)}: el ${c.nombre} tiene halógenos.`, "En un incendio su humo es tóxico y no deja ver la salida. Aquí se reúnen personas.", "RIC N°04, 5.5", [i]);
        const ok = k === "L" ? (ob.tri ? [FASES[FA.indexOf(papel(ob, w.a))]] : FASES) : k === "PE" ? ["verde"] : k === "UN" ? ["blanco", "verde"] : ["blanco"]; if (!ok.includes(w.k)) pon("norma", "color", etapa, `${nomTramo(t)}: ${k === "L" ? (ob.tri ? `la fase ${papel(ob, w.a)[1]}` : "la fase") : k === "PE" ? "la tierra" : k === "UN" ? "la unión" : t === "servicio" ? "la tierra de servicio" : "el neutro"} va en ${COLORES[w.k][0].toLowerCase()}.`, `El próximo que abra ese tablero creerá que es otro conductor. Corresponde ${k === "L" ? (ob.tri ? COLORES[ok[0]][0].toLowerCase() : "azul, negro o rojo") : k === "PE" ? "verde" : "blanco"}.`, "RIC N°04, 5.32", [i]);
      });
      if (x) {
        if (L.length && L[0].w.c !== "CU") filas[t] = { cable: L[0].w.c, seccion: menor(L), ...(x.r.par > 1 || L.some((q) => q.w.n > 1) ? { par: Math.min(...L.map((q) => q.w.n || 1)) } : {}) }; const base = L.length ? menor(L) : x.r.s, corto = lista.filter((q) => q.k === "N" && x.r.neutro && q.w.s < base - 1e-9), pe = lista.filter((q) => q.k === "PE" && q.w.s < Math.min(x.r.pe && base === x.r.s ? x.r.pe : Infinity, A.proteccionPE(base, seccionesDe(q.w.c))) - 1e-9);
        if (corto.length) pon("norma", "neutro-menor", etapa, `${nomTramo(t)}: el neutro es más delgado que la fase.`, "Lleva la misma corriente que la fase, así que se calienta más que ella.", t === ob.alim ? "RIC N°06, 6.6.3" : "RIC N°06, 6.6.4", corto.map((q) => q.i)); if (pe.length) pon("norma", "tierra-menor", etapa, `${nomTramo(t)}: el conductor de tierra es más delgado que lo exigido.`, "En una falla puede cortarse antes de que abra la protección.", "RIC N°06, 7.7", pe.map((q) => q.i));
      } else if (t === "interno") lista.forEach(({ w, i, s, k }) => { if (k === "PE") return; const I = lleva(ob, s, e.prot), cap = capacidad(w.c, w.s); if (cap < I) pon("norma", "interno", etapa, `${nomTramo(t)}: entre ${quien(ob, ob.bornes.get(w.a).comp)} y ${quien(ob, ob.bornes.get(w.b).comp)} pueden circular ${coma(Math.round(I * 10) / 10)} A, y ese conductor soporta ${cap} A.`, "Se calienta dentro del tablero sin que nada abra.", "RIC N°02, 6.2.2", [i]); });
      else { const alim = (porTramo.get(ob.alim) || []).filter((q) => q.k === "L"), pide = t === "tierra" ? Math.max(4, alim.length ? Math.min(...alim.map((q) => q.w.s)) : ob.general.r.s) : 4, m = lista.filter((q) => q.w.s < pide - 1e-9); if (m.length) pon("norma", "tierra-menor", etapa, `${nomTramo(t)}: se piden ${coma(pide)} mm² o más.`, "En una falla puede cortarse antes de que abra la protección.", t === "tierra" ? "RIC N°06, 7.11 b)" : "RIC N°06, 6.6.2", m.map((q) => q.i)); }
    });
    const tonos = new Set(buenos.filter(([w]) => papel(ob, w.a) === "L" && FASES.includes(w.k)).map(([w]) => w.k)); if (tonos.size > 1) pon("norma", "color-fase", "tablero", "La fase cambia de color dentro de la obra.", "Con una sola fase, dos colores hacen pensar que hay dos. Entre ellas se esperarían 380 V.", "RIC N°04, 5.32", buenos.filter(([w]) => papel(ob, w.a) === "L").map(([, i]) => i));
    // Protecciones elegidas, con los mismos motores del proyecto
    const curvas = {}; ob.prots.forEach((x) => { const v = e.prot[x.id] || {}; if (x.clase === "tm") { if (v.in) filas[x.tramo] = { ...filas[x.tramo], in: v.in }; if (v.curva) curvas[x.tramo] = v.curva; } }); sinMetodo.forEach((t) => { if (filas[t]) { delete filas[t].cable; delete filas[t].seccion; } });
    if (sinCanal(ob, e)) pon("falta", "canal", "alimentador", "Falta elegir por dónde va el subalimentador y en qué ducto.", "De eso depende cuánta corriente soporta el conductor.", "RIC N°04, 6.2"); if (ob.canal && (e.canal || {}).metodo && filas[ob.alim]) filas[ob.alim].metodo = e.canal.metodo;
    if (ob.canal && (e.canal || {}).ducto && enDucto(e.canal.metodo)) { const q = arbol(ob.p, { [ob.alim]: filas[ob.alim] || {} }).find((x) => x.t.id === ob.alim).r.ducto; if (q && +e.canal.ducto < q) pon("norma", "ducto", "alimentador", `El ducto es de ${e.canal.ducto} mm y el juego de conductores pide ${q} mm.`, "Los cables entran a la fuerza, se daña la aislación y no disipan el calor.", "RIC N°04, 7.16.1.14"); }
    const vg = e.prot.idg || {}, refsDe = (t) => (porTramo.get(t) || []).filter((q) => q.k === "L").map((q) => q.i);
    avisosDe(ob, ob.p, filas, curvas, vg.sens === "300" ? "si" : null).filter((o) => !ob.sabido.has(o.t) && o.clave !== "halogenos").forEach((o) => pon("norma", o.clave, /^(capacidad|seccion|caida)/.test(o.clave) ? (o.tramo === ob.alim ? "alimentador" : "circuitos") : "tablero", /\.$/.test(o.t) ? o.t : `${o.t}.`, PASA[o.clave], o.punto, o.clave === "capacidad" ? refsDe(o.tramo) : []));
    if (vg.sens === "30") pon("norma", "general-selectivo", "tablero", "El diferencial general de 30 mA no es selectivo con los de los circuitos.", PASA["general-selectivo"], "RIC N°05, 8.7.6.9");
    if (ob.principal && inG > ob.empalme) pon("norma", "general-empalme", "tablero", `La general de ${inG} A supera los ${ob.empalme} A del empalme.`, "Ante una sobrecarga abre primero la del empalme, que está fuera de la casa.", "RIC N°10, 5.1.4.2");
    ob.prots.forEach((x) => {
      const v = e.prot[x.id] || {}; if (!v.in) return; if (x.clase === "sec" && v.in < x.bien.in - 1e-9) pon("norma", "interruptor", "tablero", `${x.nombre}: es de ${v.in} A y pueden pasarle ${x.bien.in} A.`, "Un interruptor no se protege solo: se calienta hasta fundir sus contactos.", "RIC N°10, 5.1.4.2");
      if (x.clase === "gm") { if (v.in < 0.95 * x.I) pon("norma", "guardamotor", "tablero", `${x.nombre}: el guardamotor quedó en ${coma(v.in)} A y el motor toma ${coma(red1(x.I))} A.`, "Abre con el motor trabajando normal.", "RIC N°07, 5.6.1.2"); else if (v.in > 1.15 * x.I) pon("norma", "guardamotor", "tablero", `${x.nombre}: el guardamotor quedó en ${coma(v.in)} A y el motor toma ${coma(red1(x.I))} A.`, "El motor se quema antes de que abra.", "RIC N°07, 5.6.1.2"); return; }
      if (x.clase === "tm" && ob.cocina.includes(x.tramo) && v.in < 16) pon("norma", "cocina", "tablero", `${x.nombre}: el circuito es de ${v.in} A y se piden 16 A o más.`, "Con hervidor y microondas juntos, abre.", "RIC N°10, 5.2 d)"); if (x.clase === "tm" && x.tramo !== "general" && ob.porId.get(x.tramo).tipo === "enchufe" && v.in > 16) pon("norma", "enchufe", "tablero", `${x.nombre}: ${v.in} A es más de lo que soporta un enchufe de 10/16 A.`, "El enchufe se derrite antes de que abra la protección.", "RIC N°10, 5.1.3.4");
      if (ob.arranca[x.tramo] && v.curva) { const I = ob.arranca[x.tramo] * ob.tramos.find((z) => z.t.id === x.tramo).t.i; if (MAGNETICO[v.curva] * v.in <= I) pon("norma", "partida", "tablero", `${x.nombre}: parte con unos ${Math.round(I)} A y la curva ${v.curva} de ${v.in} A puede abrir desde ${MAGNETICO[v.curva] * v.in} A.`, "La bomba parte a veces sí y a veces no, según en qué punto de la onda se conecte.", "RIC N°07, 5.6.2.1", [], x.tramo); }
      if (x.bien.tipo && v.tipo === "AC") pon("norma", "tipo-ac", "tablero", `${x.nombre}: es tipo AC y en un recinto médico se pide tipo A.`, "Los equipos médicos fugan corriente pulsante. El tipo AC se ciega con ella y no abre.", "RIC N°11, 3.8.1.1");
      if (x.circuitos) { if (v.sens && +v.sens > 30) pon("norma", "sensibilidad", "tablero", `${x.nombre}: ${sens(v.sens)} no protege a las personas.`, "Una fuga de 300 mA puede detener el corazón. Se pide 30 mA o menos.", "RIC N°10, 5.1.3.5"); const suma = x.circuitos.reduce((s, c) => s + ((e.prot[`tm-${c}`] || {}).in || 0), 0); if (v.in < inG && v.in < suma) pon("norma", "nominal-id", "tablero", `${x.nombre}: es de ${v.in} A y puede pasarle más corriente.`, "El diferencial no se protege solo de la sobrecarga: se quema por dentro y deja de cortar.", "RIC N°10, 5.1.3.6"); }
      else if (x.id === "idg" && v.in < inG) pon("norma", "nominal-id", "tablero", `${x.nombre}: es de ${v.in} A y la general es de ${inG} A.`, "El diferencial no se protege solo de la sobrecarga: se quema por dentro y deja de cortar.", "RIC N°10, 5.1.3.6");
    });
    if (ob.tri && ob.principal) { const x = reparto(ob.p0, e.fases || {}), bien = reparto(ob.p0, fasesDe(ob.p0)); x.sueltos.filter((c) => !c.fase).forEach((c) => pon("falta", "sin-reparto", "tablero", `Falta elegir la fase de ${c.nombre}.`, "Sin repartir no se sabe cuánto lleva cada fase.", "RIC N°10, 5.1.1.5")); if (!x.faltan && x.desvio > Math.max(HOLGURA, bien.desvio) + 1e-6) pon("norma", "equilibrio", "tablero", `La fase más cargada lleva ${Math.round(x.desvio * 100)} % más que el promedio.`, `El neutro queda con ${x.N.toFixed(1).replace(".", ",")} A y la general abre por una sola fase. La norma pide equilibrar sin dar un número; aquí se acepta hasta ${Math.round(Math.max(HOLGURA, bien.desvio) * 100)} %.`, "RIC N°10, 5.1.1.5"); }
    const gab = e.gabinete || {}; if (!gab.modulos) pon("falta", "sin-gabinete", "tablero", "Falta elegir el gabinete.", "Sin saber el espacio no se sabe si caben los aparatos y la ampliación.", "RIC N°02, 6.1.16");
    else { if (gab.modulos < reserva(ob)) pon(gab.modulos < ob.modulos ? "mal" : "norma", "gabinete", "tablero", `El gabinete es de ${gab.modulos} módulos y los aparatos ocupan ${ob.modulos}.`, gab.modulos < ob.modulos ? "No caben." : `No queda el 25 % libre: se piden ${reserva(ob)} o más. El próximo circuito obliga a cambiar el tablero.`, "RIC N°02, 6.1.16.3"); if (pideBandeja(ob) && !gab.bandeja) pon("norma", "bandeja", "tablero", `Con ${ob.circuitos.length} circuitos, el cableado va en bandejas portaconductores.`, "Sin ellas los cables se cruzan, se calientan y nadie los puede seguir.", "RIC N°02, 6.1.16.1"); if (pideMedida(ob) && !gab.medida) pon("norma", "medida", "tablero", `Un tablero de ${ob.empalme} A lleva instrumentos que muestren tensión y corriente de cada fase.`, "Sin ellos nadie ve el desequilibrio ni la sobrecarga hasta que algo abre.", "RIC N°02, 6.2.13"); if (pideCuadro(ob) && !gab.cuadro) pon("norma", "cuadro", "tablero", "Falta el cuadro indicador y el diagrama unilineal en la puerta.", "Con varios tableros, nadie sabe de cuál sale cada circuito.", "RIC N°02, 5.3.6"); }
    ob.circuitos.forEach(({ t }) => { const d = `tm-${t.id}`, puesto = (e.rotulos || {})[d], sirve = [...todo.cargas].filter(([, c]) => (c.tms || []).includes(d)).map(([id]) => id), bien = sirve.length ? sirve : [t.id]; if (!puesto) pon("falta", "sin-rotulo", "revision", `Falta rotular ${quien(ob, d)}.`, "En una emergencia hay que saber cuál bajar sin probar.", "RIC N°02, 5.3.7"); else if (!bien.includes(puesto)) pon("norma", "rotulo", "revision", `El automático que alimenta ${nombre(ob, bien[0])} dice «${nombre(ob, puesto)}».`, "Alguien baja el equivocado y mete la mano donde todavía hay tensión.", "RIC N°02, 5.3.7"); });
    if (e.sinRevisar) pon("norma", "sin-revisar", "revision", "Diste tensión sin revisar antes.", "La inspección va antes de alimentar: después, el error ya se nota con chispa.", "RIC N°19, 6.1");
    if (e.graves) pon("grave", "con-tension", "energia", "Tocaste la obra con tensión.", "Falta grave: se corta, se bloquea y se comprueba que no hay tensión antes de meter las manos.", "RIC N°17, 6.3");
    const orden = ["grave", "mal", "norma", "falta"]; l.sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo));
    return { filas, curvas, obs: l, pend, sinElegir, repartido: !ob.principal || !l.some((o) => o.clave === "sin-reparto"), rotulados: ob.circuitos.length - l.filter((o) => o.clave === "sin-rotulo").length, errores: l.filter((o) => o.tipo !== "falta"), calor: [...new Set(l.filter((o) => ["capacidad", "interno", "neutro-menor"].includes(o.clave)).flatMap((o) => o.refs))], culpables: [...new Set(l.filter((o) => o.tipo === "mal").flatMap((o) => o.refs))] };
  }
  // Aparatos que hay entre dos puntos de la obra
  function entre(ob, a, b) {
    const ini = ob.red(a), fin = ob.red(b), cola = [[ini, []]], visto = new Set([ini]), pasos = ob.dispositivos.flatMap((d) => ob.porId.get(d).bornes.filter((b) => b.clave[0] === "i").map((b) => [ob.red(b.id), ob.red(`${d}.o${b.clave.slice(1)}`), d]));
    while (cola.length) { const [x, l] = cola.shift(); if (x === fin) return l; pasos.forEach(([p, q, d]) => [[p, q], [q, p]].forEach(([u, v]) => { if (u === x && !visto.has(v)) { visto.add(v); cola.push([v, [...l, d]]); } })); } return [];
  }

  /* ---------- Replicar: un circuito terminado se repite en los que piden lo mismo ---------- */

  const propios = (ob, id) => ob.sol.filter((s) => s.tramo === id || s.b.startsWith(`tm-${id}.i`)), igualA = (ob, id) => { const x = ob.circuitos.find((z) => z.t.id === id), b = ob.prots.find((z) => z.id === `tm-${id}`).bien; return [ob.porId.get(id).tipo, Boolean(ob.porId.get(id).motor), b.in, b.curva, x.f.cable, x.f.metodo, x.r.s].join("|"); };
  const iguales = (ob, id) => ob.circuitos.map((x) => x.t.id).filter((o) => o !== id && igualA(ob, o) === igualA(ob, id));
  const comp = (b) => b.split(".")[0], cableDe = (ob, e, s) => e.cables.findIndex((w) => [w.a, w.b].map(comp).sort().join() === [s.a, s.b].map(comp).sort().join() && papel(ob, w.a) === s.papel && papel(ob, w.b) === s.papel);
  // Listo: protección elegida, sus cuatro conductores puestos y ninguna observación que lo toque
  function listo(ob, e, id, r = revisar(ob, e)) { const v = e.prot[`tm-${id}`] || {}, l = propios(ob, id).map((s) => cableDe(ob, e, s)), n = nombre(ob, id); return Boolean(v.in && (v.curva || ob.prots.find((x) => x.id === `tm-${id}`).clase === "gm")) && l.every((i) => i >= 0) && !r.errores.some((o) => o.tramo === id || o.t.startsWith(`${n}:`) || o.t.startsWith(`${n} quedó`) || o.refs.some((i) => l.includes(i))); }
  // Devuelve lo que falta en el circuito de destino, con los materiales del de origen
  function replicar(ob, e, de0, a) {
    const real = redes(ob, e.cables, { cerrados: new Set() }), origen = propios(ob, de0), l = propios(ob, a).flatMap((s, i) => { if (real(s.a) === real(s.b)) return []; const w = e.cables[cableDe(ob, e, origen[i])]; return [{ a: s.a, b: s.b, c: w.c, s: w.s, ...(w.n ? { n: w.n } : {}), k: ob.tri && esFase(s.papel) ? material(ob, s).k : w.k }]; });
    return { cables: l, prot: { ...e.prot[`tm-${de0}`] } };
  }

  /* ---------- Falla provocada: qué protección abre, con las que se eligieron ---------- */

  const LUGARES = { final: "Cortocircuito al final del circuito", inicio: "Cortocircuito junto al tablero", carga: "Sobrecarga de 1,6 veces" };
  // raiz: el tablero general, de donde salen las protecciones de cabecera
  function estudio(ob, e, r, raiz = {}) {
    const filas = { ...r.filas }, curvas = { ...r.curvas }, arriba = raiz.prot || {}; if (!ob.principal || ob.cuerpo) { const g = arriba.tmg || {}, c = arriba[`tm-${ob.alim}`] || {}; if (g.in) filas.general = { ...filas.general, in: g.in }; if (g.curva) curvas.general = g.curva; if (ob.alim !== "general") { if (c.in) filas[ob.alim] = { ...filas[ob.alim], in: c.in }; if (c.curva) curvas[ob.alim] = c.curva; } }
    const tramos = arbol(ob.p, filas), f = CC.evaluar(tramos, ob.p.cortocircuito, { ...ob.p.cortocircuito.curvas, ...curvas }, ob.tri); return { tramos, f, co: PR.evaluar(f, ob.p.protecciones, (ob.p.tierra || {}).dif || {}, ob.p.alimentadores.neutro) };
  }
  function provoca(ob, e, id, lugar = "final", raiz = {}, r = revisar(ob, e), hecho = estudio(ob, e, r, raiz)) {
    const de = (k) => hecho.f.filas.find((x) => x.q.t.id === k), x = de(id); if (!x || x.error) return null; const cadena = [id]; if (x.q.t.tipo !== "sub" && x.q.padre && x.q.padre !== "general") cadena.push(x.q.padre); cadena.push("general");
    const prot = (k) => { const y = de(k), gm = (e.prot[`tm-${k}`] || {}).in, In = y.q.t.in || (k === id && gm) || y.q.t.i; return { id: k, aparato: k === "general" ? "tmg" : `tm-${k}`, nombre: k === "general" ? "General" : y.q.t.nombre, tipo: y.curva, In }; }, P = cadena.map(prot), I = lugar === "carga" ? 1.6 * P[0].In : lugar === "inicio" ? x.iMax : x.iMin || x.iFin;
    P.forEach((p) => Object.assign(p, PR.banda(p.tipo, p.In, I))); const D = P[0], pares = P.slice(1).map((U) => ({ U, D, ...PR.par(U, D, x.iMax) }));
    // Con las curvas de la norma: sobre el límite de selectividad la de arriba puede abrir, y lo decide la tabla del fabricante. Si las zonas se traslapan, abren ambas
    const juntas = pares.filter((q) => (lugar === "carga" ? q.sobrecarga === "no" : I > q.Is && q.corto === "limitada")).map((q) => q.U), quiza = lugar === "carga" ? [] : pares.filter((q) => I > q.Is && q.corto === "parcial").map((q) => q.U); return { I, lugar, P, D, juntas, quiza, pares, instante: D.max <= 0.1 };
  }
  // Caída de tensión desde el empalme hasta el tablero, con los conductores elegidos
  function caidaHasta(ob, r) { const x = arbol(ob.p, r.filas).find((z) => z.t.id === ob.alim); return x && !x.r.error && x.r.total !== null ? { tramo: x.r.pct, total: x.r.total } : null; }

  /* ---------- Avance y paso siguiente ---------- */

  function avance(ob, e, r = revisar(ob, e)) {
    const sim = energizar(ob, e), cuenta = (etapa) => { const l = ob.sol.filter((s) => s.etapa === etapa); return [l.length - r.pend.filter((s) => s.etapa === etapa).length, l.length]; }, a = Object.fromEntries(ob.etapas.map(([k]) => [k, cuenta(k)])), aparatos = ["emp", ...ob.dispositivos];
    a.tablero = [a.tablero[0] + ob.prots.length - r.sinElegir.length + ((e.gabinete || {}).modulos ? 1 : 0), a.tablero[1] + ob.prots.length + 1]; if (ob.canal) a.alimentador = [a.alimentador[0] + (sinCanal(ob, e) ? 0 : 1), a.alimentador[1] + 1]; if (ob.tri && ob.principal) a.tablero = [a.tablero[0] + (r.repartido ? 1 : 0), a.tablero[1] + 1]; a.revision = [r.rotulados + (e.revisada && !r.obs.some((o) => o.etapa !== "energia") ? 1 : 0), ob.circuitos.length + 1]; a.energia = [aparatos.filter((d) => e.cerrados[d]).length, aparatos.length];
    return { etapas: a, sim, completa: !r.obs.length && a.revision[0] === a.revision[1] && a.energia[0] === aparatos.length && [...sim.cargas.values()].every((q) => q.on && !q.alta && q.tierra) && !sim.abre.length };
  }
  function siguiente(ob, e, r = revisar(ob, e)) {
    if (r.errores.length) return { tipo: "corregir", obs: r.errores.find((o) => o.clave === "equilibrio") || r.errores[0] }; // el desequilibrio arrastra a los demás
    for (const [etapa] of ob.etapas) {
      if (etapa === "tablero" && ob.tri && !r.repartido) return { tipo: "reparto", etapa, bien: fasesDe(ob.p0) };
      if (etapa === "tablero" && !(e.gabinete || {}).modulos) return { tipo: "gabinete", etapa, bien: gabinete(ob) };
      if (etapa === "tablero" && r.sinElegir.length) { const x = r.sinElegir[0]; return { tipo: "proteccion", etapa, x, bien: x.bien }; }
      if (etapa === "alimentador" && sinCanal(ob, e)) return { tipo: "canal", etapa, bien: { ...ob.canal } };
      const s = r.pend.find((z) => z.etapa === etapa); if (s) return { tipo: "cable", etapa, s, m: material(ob, s), replica: etapa === "circuitos" ? iguales(ob, s.tramo).find((id) => listo(ob, e, id, r)) || null : null };
      if (etapa === "revision") { const x = ob.circuitos.find((z) => !(e.rotulos || {})[`tm-${z.t.id}`]); if (x) return { tipo: "rotulo", etapa, id: `tm-${x.t.id}`, bien: x.t.id }; }
      if (etapa === "revision" && !e.revisada) return { tipo: "revisar", etapa };
      if (etapa === "energia") { const d = ["emp", ...ob.dispositivos].find((x) => !e.cerrados[x]); if (d) return { tipo: "subir", etapa, id: d }; }
    } return { tipo: "listo" };
  }
  const textoProt = (x, v) => (x.clase === "gm" ? `${coma(v.in)} A, la corriente del motor` : x.clase === "sec" ? `${v.in} A` : x.clase === "tm" ? `${v.in} A curva ${v.curva}` : `${v.in} A, ${sens(v.sens)}${v.tipo ? `, tipo ${v.tipo}` : ""}`), textoMaterial = (m) => `${tipoDe(m.c).nombre} de ${m.n > 1 ? `${m.n} x ` : ""}${rotuloSeccion(m.c, m.s)}, ${COLORES[m.k][0].toLowerCase()}`;
  return { PLETINAS, tableros, LUGARES, DIAMETROS, enDucto, provoca, estudio, caidaHasta, pideCuadro, tipoDe, seccionesDe, rotuloSeccion, pideMedida, cabecera, OBRAS, CLAVES, ETAPAS, COLORES, CORRIENTES, CURVAS, NOMINALES, SENSIBLES, GABINETES, iguales, listo, replicar, propios, reserva, reparto, fasesDe, tensiones, secuencia, HOLGURA, VF, obra, material, nuevo, correcto, simular, energizar, revisar, avance, siguiente, delBorne, nombre, quien, mayus, sens, textoProt, textoMaterial };
})();
if (typeof module !== "undefined") module.exports = CalculoEjecucion;
