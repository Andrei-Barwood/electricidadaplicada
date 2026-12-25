/* Simulador de ejecución: arma la obra desde su plantilla, revisa lo que se montó y dice qué pasa al dar tensión. Solo cálculo, sin página.
   La obra no trae valores propios: circuitos, secciones y protecciones salen de los demás motores. La forma del tablero es una propuesta.
   Un borne se nombra "aparato.clave". Un cable es { a, b, c: tipo, s: mm², k: color }. */
const CalculoEjecucion = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", q = (n, g) => (nodo ? require(n) : g()), A = q("./calculo-alimentadores.js", () => CalculoAlimentadores), C = q("./calculo-cargas.js", () => CalculoCargas), CC = q("./calculo-cortocircuito.js", () => CalculoCortocircuito), PR = q("./calculo-protecciones.js", () => CalculoProtecciones);
  const OBRAS = ["cabana", "casa-rural", "sede", "casa-calor"], ETAPAS = [["tierra", "Puesta a tierra"], ["tablero", "Tablero"], ["alimentador", "Alimentador"], ["circuitos", "Circuitos"], ["revision", "Revisión"], ["energia", "Energización"]];
  const COLORES = { azul: ["Azul", "#6D78DB"], negro: ["Negro", "#15151d"], rojo: ["Rojo", "#ED4329"], blanco: ["Blanco", "#F4F6FA"], verde: ["Verde", "#3E9B4F"] }, FASES = ["azul", "negro", "rojo"]; // RIC N°04, 5.32
  const CORRIENTES = [6, 10, 16, 20, 25, 32, 35, 40, 50, 63], CURVAS = ["B", "C", "D"], MAGNETICO = { B: 3, C: 5, D: 10 }, NOMINALES = [25, 40, 63, 80], GABINETES = [8, 12, 18, 24, 36, 48, 54], SENSIBLES = { circuito: ["10", "30", "300"], general: ["30", "300", "300S"] };
  // Todo lo que la revisión sabe detectar. test_calculo_ejecucion.js provoca cada uno
  const CLAVES = ["cable", "sin-tierra", "proteccion", "polaridad", "carcasa", "sin-diferencial", "sin-termomagnetico", "corto", "corto-tierra", "union-abajo", "mezcla", "salta", "sobra", "puente", "recorrido", "cable-lugar", "color", "color-fase", "neutro-menor", "tierra-menor", "interno", "capacidad", "seccion-minima", "caida", "in-menor", "curva", "selectividad", "general-selectivo", "general-empalme", "cocina", "enchufe", "sensibilidad", "nominal-id", "halogenos", "partida", "sin-gabinete", "gabinete", "bandeja", "sin-rotulo", "rotulo", "sin-revisar", "con-tension"];
  const mm = (c, s) => A.nombreSeccion(c, s, true), coma = (v) => String(v).replace(".", ","), sens = (v) => (v === "300S" ? "300 mA tipo S" : `${v} mA`);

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
    enchufe: () => TIPOS.luz(), equipo: () => TIPOS.luz(), clima: () => TIPOS.luz(), bomba: () => TIPOS.luz(),
  };
  const ANCHO = 1300, AIRE = 38, ALTO = 74, CARGAS = ["luz", "enchufe", "equipo", "clima", "bomba"];

  /* ---------- La obra ---------- */

  function obra(p, t = {}) {
    const res = C.evaluar(p.cargas), tramos = arbol(p, {}), general = tramos[0], circuitos = tramos.slice(1), fallas = CC.evaluar(tramos, p.cortocircuito, p.cortocircuito.curvas || {}, false), co = PR.evaluar(fallas, p.protecciones, (p.tierra || {}).dif || {}, p.alimentadores.neutro);
    const curva = Object.fromEntries(fallas.filas.map((f) => [f.q.t.id, f.curva])), grupos = co.grupos, conGeneral = Boolean(co.vertical), nPE = Math.max(6, circuitos.length + 2);
    // Disposición propuesta: afuera, a la izquierda, el empalme y el electrodo; al centro el gabinete; abajo las cargas
    const carga = (id) => { const c = [...p.cargas.alumbrado, ...p.cargas.fuerza, ...p.cargas.clima].find((x) => x.id === id) || {}; return +c.luces ? "luz" : +c.enchufes ? "enchufe" : c.arranca ? "bomba" : p.cargas.clima.includes(c) ? "clima" : "equipo"; };
    const suma = (l) => l.reduce((x, c) => x + c.w, 0) + AIRE * (l.length - 1), crea = ([id, tipo, nombre, n]) => ({ id, tipo, nombre, ...TIPOS[tipo](n) }), uno = [["tmg", "tm2", "General"], ...(conGeneral ? [["idg", "id2", "Diferencial general"]] : []), ["bg", "tablero", "Barras generales"]].map(crea);
    const dos = grupos.flatMap((g, i) => [[`id${i + 1}`, "id2", `Diferencial ${i + 1}`], ...(g.circuitos.length > 1 ? [[`b${i + 1}`, "tablero", `Barras del diferencial ${i + 1}`]] : [])]).map(crea), tres = grupos.flatMap((g) => g.circuitos.map((c) => [`tm-${c.id}`, "tm1", c.nombre])).map(crea), pe = crea(["pe", "tierra", "Barra de tierra", nPE]);
    const adentro = suma([...tres, pe]) <= 920 ? [uno, dos, [...tres, pe]] : [uno, dos, tres, [pe]], salidas = circuitos.map((x) => crea([x.t.id, carga(x.t.id), x.t.nombre])), wm = Math.max(...adentro.map(suma)), w = Math.max(wm + 60, suma(salidas)), ancho = Math.max(ANCHO, 330 + w), cx = 285 + (ancho - 330) / 2;
    const comps = [], fila = (l, y, centro, ancho0) => { const alto = Math.max(...l.map((c) => c.h)), libre = Math.min(90, (ancho0 - l.reduce((x, c) => x + c.w, 0)) / Math.max(1, l.length - 1)); let x = centro - (l.reduce((v, c) => v + c.w, 0) + libre * (l.length - 1)) / 2; l.forEach((c) => { c.x = x + c.w / 2; c.y = y + alto / 2; x += c.w + libre; comps.push(c); }); return y + alto; };
    let y = 76; const ys = []; adentro.forEach((l) => { ys.push(y); y = fila(l, y, cx, wm) + ALTO; }); const marco = { x: cx, y: (ys[0] + y - ALTO) / 2, w: wm + 60, h: y - ALTO - ys[0] + 84 }; y = fila(salidas, y + 26, cx, w) + 46;
    [["emp", "red", "Empalme", ys[0] + 30], ["ele", "electrodo", "Electrodo", ys[2] + 25]].forEach(([id, tipo, n, y0]) => { const c = crea([id, tipo, n]); fila([c], y0, 140, c.w); });
    comps.forEach((c) => { c.bornes = c.b.map(([clave, dx, s, papel, letrero]) => ({ id: `${c.id}.${clave}`, clave, papel, letrero, dx, dy: (-s * c.h) / 2, comp: c.id })); const x = circuitos.find((q) => q.t.id === c.id); if (x) c.potencia = `${x.t.kw.toLocaleString("es-CL", { maximumFractionDigits: 1 })} kW`; });
    // Conexiones que pide la obra
    const sol = [], une = (etapa, tramo, papel, a, b, aguas) => sol.push({ etapa, tramo, papel, a, b, ...(aguas ? { aguas } : {}) }), pend = {}, toma = (id, k) => { pend[id + k] = (pend[id + k] || 0) + 1; return `${id}.${k}${pend[id + k]}`; };
    une("tierra", "tierra", "PE", "ele.tp", toma("pe", "t")); une("tierra", "servicio", "N", "ele.ts", "emp.ts"); une("tierra", "union", "UN", toma("pe", "t"), "tmg.oN");
    let L = "tmg.oL", N = "tmg.oN"; if (conGeneral) { une("tablero", "interno", "L", L, "idg.iL"); une("tablero", "interno", "N", N, "idg.iN"); L = "idg.oL"; N = "idg.oN"; }
    une("tablero", "interno", "L", L, toma("bg", "L")); une("tablero", "interno", "N", N, toma("bg", "N"));
    const salida = {};
    grupos.forEach((g, i) => {
      const id = `id${i + 1}`, b = `b${i + 1}`, varios = g.circuitos.length > 1, todos = g.circuitos.map((c) => c.id); une("tablero", "interno", "L", toma("bg", "L"), `${id}.iL`, todos); une("tablero", "interno", "N", toma("bg", "N"), `${id}.iN`, todos);
      if (varios) { une("tablero", "interno", "L", `${id}.oL`, toma(b, "L"), todos); une("tablero", "interno", "N", `${id}.oN`, toma(b, "N"), todos); }
      g.circuitos.forEach((c) => { une("tablero", "interno", "L", varios ? toma(b, "L") : `${id}.oL`, `tm-${c.id}.iL`, [c.id]); salida[c.id] = varios ? toma(b, "N") : `${id}.oN`; });
    });
    une("alimentador", "general", "L", "emp.L", "tmg.iL"); une("alimentador", "general", "N", "emp.N", "tmg.iN");
    circuitos.forEach((x) => { const id = x.t.id; une("circuitos", id, "L", `tm-${id}.oL`, `${id}.L`); une("circuitos", id, "N", salida[id], `${id}.N`); une("circuitos", id, "PE", toma("pe", "t"), `${id}.pe`); });
    // Protecciones por elegir, con lo que trae la plantilla
    const prots = [{ id: "tmg", clase: "tm", tramo: "general", nombre: "General", bien: { in: general.t.in, curva: curva.general } }, ...(conGeneral ? [{ id: "idg", clase: "id", tramo: "general", nombre: "Diferencial general", bien: { in: PR.agrupar([{ id: "x", in: general.t.in }], 1)[0].In, sens: (co.e.general === "S" ? "300S" : "300") } }] : []),
      ...grupos.map((g, i) => ({ id: `id${i + 1}`, clase: "id", nombre: `Diferencial ${i + 1}`, circuitos: g.circuitos.map((c) => c.id), bien: { in: g.In, sens: String(g.sens) } })), ...circuitos.map((x) => ({ id: `tm-${x.t.id}`, clase: "tm", tramo: x.t.id, nombre: x.t.nombre, bien: { in: x.t.in, curva: curva[x.t.id] } }))];
    const cocina = p.cargas.alumbrado.filter((c) => c.cocina).map((c) => c.id), ob = { id: t.id, nombre: p.nombre, kw: res.instalada, p, comps, ancho, alto: y, marco, sol, prots, tramos, general, circuitos, cocina, empalme: general.t.in, reunion: Boolean(p.alimentadores.reunion), modulos: comps.filter((c) => c.corta).reduce((x, c) => x + (c.tipo === "tm1" ? 1 : 2), 0), mojados: circuitos.filter((x) => x.f.cable === "RVK" && p.alimentadores.habitual === "THHN").map((x) => x.t.id), arranca: Object.fromEntries(p.cargas.fuerza.filter((c) => c.arranca).map((c) => [c.id, c.arranca])), dispositivos: comps.filter((c) => c.corta).map((c) => c.id), porId: new Map(comps.map((c) => [c.id, c])), bornes: new Map(comps.flatMap((c) => c.bornes.map((b) => [b.id, b]))) };
    // Qué bornes forman un mismo punto cuando todo está bien, sin contar la unión entre neutro y tierra
    ob.red = redes(ob, sol.filter((s) => s.papel !== "UN"), { cerrados: new Set() }); ob.sabido = new Set(avisosDe(ob, p, {}, {}, null).map((o) => o.t)); return ob;
  }
  function arbol(p, filas) { const al = { ...A.NUEVO, ...p.alimentadores }, e = { ...al, filas: { ...al.filas } }; Object.entries(filas).forEach(([k, v]) => { e.filas[k] = { ...e.filas[k], ...v }; }); return A.arbol(A.desdeCargas(p.cargas, C.evaluar(p.cargas)), e, p.cargas); }

  // Material que corresponde a una conexión, con los datos de la plantilla
  function material(ob, s) {
    const g = ob.general, habitual = A.ajuste({ id: "", tipo: "enchufes" }, { ...A.NUEVO, ...ob.p.alimentadores, filas: {} }).cable, t = ob.tramos.find((x) => x.t.id === s.tramo), k = s.papel === "PE" ? "verde" : s.papel === "L" ? FASES[Math.max(0, ["L1", "L2", "L3"].indexOf((ob.circuitos[0] || {}).t.fase))] : "blanco";
    if (t) return { c: t.f.cable, s: s.papel === "PE" ? t.r.pe : s.papel === "N" ? t.r.neutro : t.r.s, k, ducto: t.r.ducto };
    if (s.tramo === "interno") { const fino = Math.max(0, ...ob.circuitos.filter((x) => (s.aguas || []).includes(x.t.id)).map((x) => x.r.s)), pide = lleva(ob, s, {}); return { c: habitual, s: A.serie(habitual).S.find((v) => capacidad(habitual, v) >= pide && v >= fino - 1e-9), k }; }
    if (s.tramo === "union") return { c: habitual, s: A.serie(habitual).S.find((v) => v >= g.r.neutro - 1e-9), k };
    return { c: g.f.cable, s: Math.max(4, g.r.s), k };
  }
  const capacidad = (c, s) => { const q = A.serie(c), t = q.CAPACIDAD[A.CABLES[c].temp].A1; return t[q.S.indexOf(+s)] || 0; }; // cableado del tablero: método A1 (RIC N°02, 6.2.2)

  // Lo más que puede circular por un conductor del tablero: lo que deja pasar la general, o la suma de los automáticos que alimenta
  function lleva(ob, s, prot) { const de = (id) => (prot[id] || {}).in || ob.prots.find((x) => x.id === id).bien.in, g = de("tmg"); return s.aguas ? Math.min(g, s.aguas.reduce((x, c) => x + de(`tm-${c}`), 0)) : g; }
  const reserva = (ob) => Math.ceil(1.25 * ob.modulos), pideBandeja = (ob) => ob.circuitos.length >= 8, gabinete = (ob) => ({ modulos: GABINETES.find((m) => m >= reserva(ob)), bandeja: pideBandeja(ob) }); // RIC N°02, 6.1.16

  const nuevo = () => ({ cables: [], prot: {}, gabinete: {}, rotulos: {}, cerrados: {}, revisada: false, sinRevisar: false, graves: 0 });
  function correcto(ob) { const e = nuevo(); e.cables = ob.sol.map((s) => { const m = material(ob, s); return { a: s.a, b: s.b, c: m.c, s: m.s, k: m.k }; }); ob.prots.forEach((x) => { e.prot[x.id] = { ...x.bien }; }); e.gabinete = gabinete(ob); ob.circuitos.forEach((x) => { e.rotulos[`tm-${x.t.id}`] = x.t.id; }); e.revisada = true; ["emp", ...ob.dispositivos].forEach((id) => { e.cerrados[id] = true; }); return e; }

  /* ---------- Redes: qué bornes quedan unidos ---------- */

  // cerrados: aparatos que conducen. abre: { id, polo } abre además un polo. electrodo: une TS con TP bajo tierra
  function redes(ob, cables, { cerrados = new Set(ob.dispositivos), abre = null, electrodo = false } = {}) {
    const p = new Map([...ob.bornes.keys()].map((k) => [k, k])), raiz = (n) => { while (p.get(n) !== n) n = p.get(n); return n; }, une = (a, b) => p.set(raiz(a), raiz(b));
    ob.comps.forEach((c) => {
      if (c.tipo === "tablero") ["L", "N"].forEach((k) => [2, 3, 4].forEach((i) => une(`${c.id}.${k}1`, `${c.id}.${k}${i}`))); if (c.tipo === "tierra") c.bornes.slice(1).forEach((b) => une(c.bornes[0].id, b.id)); if (c.tipo === "red") une(`${c.id}.N`, `${c.id}.ts`); if (c.tipo === "electrodo" && electrodo) une(`${c.id}.tp`, `${c.id}.ts`);
      if (c.corta && cerrados.has(c.id)) ["L", "N"].forEach((k) => { if (ob.bornes.has(`${c.id}.i${k}`) && !(abre && abre.id === c.id && (!abre.polo || abre.polo === k))) une(`${c.id}.i${k}`, `${c.id}.o${k}`); });
    }); cables.forEach((w) => une(w.a, w.b)); return raiz;
  }
  const papel = (ob, b) => ob.bornes.get(b).papel, esUnion = (ob, w) => { const l = [papel(ob, w.a), papel(ob, w.b)]; return l.includes("N") && l.includes("PE"); };

  /* ---------- Qué pasa con tensión ---------- */

  function simular(ob, cables, cerrados) {
    const cierra = new Set(cerrados), red = cierra.has("emp"), v = (abre) => redes(ob, cables, { cerrados: cierra, abre, electrodo: true }), r = v(null), L = "emp.L", N = "emp.N", cargas = new Map(), sale = { corto: null, abre: [], cargas, vivos: new Set() }, activos = ob.dispositivos.filter((d) => cierra.has(d));
    ob.circuitos.forEach(({ t: { id } }) => cargas.set(id, { on: false, invertida: false, tierra: r(`${id}.pe`) === r("ele.tp"), carcasa: false })); if (!red) return sale;
    if (r(L) === r(N)) {
      // Sin las uniones entre neutro y tierra se sabe si la falla es entre activos o a tierra
      const directa = (() => { const s = redes(ob, cables.filter((w) => !esUnion(ob, w)), { cerrados: cierra }); return s(L) === s(N); })(), limpian = activos.filter((d) => ob.porId.get(d).tipo.startsWith("tm") && (() => { const s = v({ id: d }); return s(L) !== s(N); })());
      const ultimo = limpian.find((d) => { const s = v({ id: d }); return limpian.every((o) => o === d || s(`${o}.iL`) === s(L)); }) || null, difs = directa ? [] : activos.filter((d) => ob.porId.get(d).tipo === "id2" && (() => { const s = v({ id: d, polo: "L" }); return s(L) !== s(N); })());
      sale.corto = { tierra: !directa, limpia: ultimo }; sale.abre = ultimo ? [ultimo] : difs.length ? [difs[difs.length - 1]] : ["emp"]; return sale;
    }
    ob.circuitos.forEach(({ t: { id } }) => {
      const a = r(`${id}.L`), b = r(`${id}.N`), q = cargas.get(id); q.invertida = a === r(N) && b === r(L); q.on = (a === r(L) && b === r(N)) || q.invertida; q.carcasa = r(`${id}.pe`) === r(L);
      if (!q.on) return; const [viva, vuelve] = q.invertida ? ["N", "L"] : ["L", "N"];
      q.difs = []; activos.forEach((d) => { const id2 = ob.porId.get(d).tipo === "id2", cubre = (polo, borne, fuente) => { const s = v({ id: d, polo }); return s(`${id}.${borne}`) !== s(fuente); }; if (!id2) { if (cubre(null, viva, L)) (q.tms = q.tms || []).push(d); return; } const x = cubre("L", viva, L) || cubre("N", viva, L), y = cubre("N", vuelve, N) || cubre("L", vuelve, N); if (x && y) q.difs.push(d); else if (x !== y && !sale.abre.includes(d)) sale.abre.push(d); });
    });
    const alguna = [...cargas.values()].some((q) => q.on); cables.forEach((w, i) => { const x = r(w.a); if (x === r(L) || (alguna && x === r(N) && papel(ob, w.a) !== "PE" && papel(ob, w.b) !== "PE" && w.a !== "ele.ts" && w.b !== "ele.ts")) sale.vivos.add(i); }); return sale;
  }
  // Estado de la obra tal como está, con sus aparatos arriba o abajo
  const energizar = (ob, e) => simular(ob, e.cables, Object.keys(e.cerrados).filter((k) => e.cerrados[k]));

  /* ---------- Revisión ---------- */

  // Nombres como se dicen: "el automático de Luces", "la fase de salida del general"
  const minus = (t) => t[0].toLowerCase() + t.slice(1), mayus = (t) => t[0].toUpperCase() + t.slice(1), nombre = (ob, id) => ob.porId.get(id).nombre;
  const quien = (ob, id) => { const c = ob.porId.get(id); return c.tipo === "tm1" ? `el automático de ${c.nombre}` : c.tipo === "tablero" ? `las ${minus(c.nombre)}` : c.tipo === "tierra" ? "la barra de tierra" : CARGAS.includes(c.tipo) ? c.nombre : `el ${minus(c.nombre)}`; }, de = (t) => (t.startsWith("el ") ? `del ${t.slice(3)}` : `de ${t}`);
  const delBorne = (ob, b) => { const x = ob.bornes.get(b), c = ob.porId.get(x.comp); return c.tipo === "tierra" ? "la barra de tierra" : `${{ L: "la fase", N: x.letrero === "TS" ? "la tierra de servicio" : "el neutro", PE: "la tierra" }[x.papel]}${c.corta ? (x.clave[0] === "i" ? " de entrada" : " de salida") : ""} ${de(quien(ob, c.id))}`; };
  const PASA = {
    capacidad: "El conductor se calienta y la protección no abre, porque para ella la corriente es normal. Con el tiempo se tuesta la aislación.", "seccion-minima": "Queda sin margen mecánico ni para ampliar, aunque la carga de hoy la soporte.", caida: "Llega menos tensión a la obra: la luz baja y los motores se esfuerzan.",
    "in-menor": "La protección abre en uso normal.", curva: "Una falla lejana puede tardar en abrir, y el cable aguanta ese tiempo con corriente de cortocircuito.", selectividad: "Una falla en ese circuito puede apagar la cabaña completa.", "general-selectivo": "Una fuga en un circuito puede abrir el general y dejar todo sin luz.",
  };
  // Avisos de los motores de cálculo, con los cables y protecciones que se eligieron
  function avisosDe(ob, p, filas, curvas, general) {
    const l = [], pon = (clave, tramo, t, punto) => l.push({ clave, tramo, t, punto }), tramos = arbol(p, filas), nom = (x) => (x.t.id === "general" ? "Alimentador" : x.t.nombre);
    tramos.forEach((x) => { if (x.r.error) return pon("capacidad", x.t.id, `${nom(x)}: ${x.r.error}`, "RIC N°04, 6.2"); x.r.avisos.forEach(([t, punto]) => pon(/^Transporta/.test(t) ? "capacidad" : /mínima/.test(t) ? "seccion-minima" : /halógenos/.test(t) ? "halogenos" : "caida", x.t.id, `${nom(x)}: ${t[0].toLowerCase()}${t.slice(1)}`, punto)); });
    if (tramos.some((x) => x.r.error)) return l; const f = CC.evaluar(tramos, p.cortocircuito, { ...p.cortocircuito.curvas, ...curvas }, false), co = PR.evaluar(f, { ...p.protecciones, ...(general ? { general } : {}) }, (p.tierra || {}).dif || {}, p.alimentadores.neutro);
    f.filas.forEach((x) => x.avisos.forEach((t) => pon("curva", x.q.t.id, `${nom(x.q)}: ${t[0].toLowerCase()}${t.slice(1)}`, "RIC N°10, 5.1.4.2"))); co.avisos.forEach(([t, punto]) => { const x = tramos.find((z) => t.startsWith(`${z.t.nombre}:`)); pon(/es menor que los/.test(t) ? "in-menor" : /tipo S/.test(t) ? "general-selectivo" : "selectividad", x ? x.t.id : "general", t, punto); }); return l;
  }

  function revisar(ob, e) {
    const l = [], cables = e.cables, pon = (tipo, clave, etapa, t, pasa, punto, refs = [], tramo = "") => { const ya = l.find((o) => o.clave === clave && o.t === t); if (ya) { refs.forEach((r) => ya.refs.includes(r) || ya.refs.push(r)); return; } l.push({ tipo, clave, etapa, t, pasa, punto, refs, tramo }); };
    const real = redes(ob, cables, { cerrados: new Set() }), arriba = [ob.red("emp.N"), ob.red("tmg.oN")], nu = (w) => esUnion(ob, w) && arriba.includes(ob.red(papel(ob, w.a) === "N" ? w.a : w.b)) && ob.red(papel(ob, w.a) === "N" ? w.b : w.a) === ob.red("pe.t1");
    const todo = simular(ob, cables, ["emp", ...ob.dispositivos]), etapaDe = (w) => { const s = ref(w); return s ? s.etapa : "tablero"; };
    const par = (w) => [w.a, w.b].map((b) => ob.bornes.get(b).comp).sort().join("|"), solPar = new Map(ob.sol.map((s) => [`${par(s)}|${s.papel}`, s])); const ref = (w) => (nu(w) ? ob.sol.find((s) => s.papel === "UN") : solPar.get(`${par(w)}|${papel(ob, w.a)}`) || ob.sol.find((s) => s.papel !== "UN" && ob.red(s.a) === ob.red(w.a) && [w.a, w.b].some((b) => [s.a, s.b].some((z) => ob.bornes.get(z).comp === ob.bornes.get(b).comp && !["pe", "bg"].includes(ob.bornes.get(z).comp)))) || ob.sol.find((s) => ob.red(s.a) === ob.red(w.a)));

    // Un artefacto con fase y neutro cruzados es un solo error, no cuatro
    const ajenos = cables.flatMap((w, i) => (ob.red(w.a) !== ob.red(w.b) && !nu(w) ? [i] : [])), toca = (b) => ajenos.filter((i) => [cables[i].a, cables[i].b].includes(b)), otro = (i, b) => papel(ob, cables[i].a === b ? cables[i].b : cables[i].a);
    const cruzadas = new Set(ob.circuitos.map((x) => x.t.id).filter((id) => toca(`${id}.L`).some((i) => otro(i, `${id}.L`) === "N" && !toca(`${id}.N`).includes(i)) && toca(`${id}.N`).some((i) => otro(i, `${id}.N`) === "L" && !toca(`${id}.L`).includes(i))));

    // 1. Lo que falta
    const pend = ob.sol.filter((s) => !(cruzadas.has(s.tramo) && s.papel !== "PE") && (s.papel === "UN" ? !arriba.some((n) => [...ob.bornes.keys()].some((b) => ob.red(b) === n && real(b) === real(s.a))) : real(s.a) !== real(s.b)));
    pend.forEach((s) => { const carga = ob.circuitos.find((x) => x.t.id === s.tramo); pon("falta", s.papel === "PE" && carga ? "sin-tierra" : "cable", s.etapa, `Falta unir ${delBorne(ob, s.a)} con ${delBorne(ob, s.b)}.`, s.papel === "PE" ? (carga ? "Funciona igual, pero si la carcasa toma la fase queda con tensión y nadie lo nota hasta tocarla." : "La barra de tierra queda sin electrodo: una falla no tiene por dónde volver.") : s.papel === "UN" || s.tramo === "servicio" ? "El neutro queda sin su referencia a tierra en la obra y el esquema deja de ser TN-S." : "El circuito no cierra y no llega tensión a lo que sigue.", s.papel === "PE" ? (carga ? (carga.t.tipo === "iluminacion" ? "RIC N°10, 5.1.2.13" : "RIC N°06, 7.8") : "RIC N°06, 7.11 b)") : s.papel === "UN" ? "RIC N°05, 6.4.3" : s.tramo === "servicio" ? "RIC N°06, 6.3" : "RIC N°19, 6.2.2"); });
    const sinElegir = ob.prots.filter((x) => { const v = e.prot[x.id] || {}; return !v.in || !(x.clase === "tm" ? v.curva : v.sens); }); sinElegir.forEach((x) => pon("falta", "proteccion", "tablero", `Falta elegir ${x.clase === "tm" ? "corriente y curva" : "corriente y sensibilidad"} de ${x.id.startsWith("tm-") ? `la protección de ${x.nombre}` : x.nombre}.`, "Sin ese dato no se sabe si protege al cable y a las personas.", "RIC N°19, 6.3.4"));

    // 2. Lo que está mal conectado. Cada cable ajeno se prueba solo, sobre una obra bien hecha
    const ideal = ob.sol.map((s) => ({ a: s.a, b: s.b })), explicados = new Set();
    ob.circuitos.forEach(({ t }) => {
      const q = todo.cargas.get(t.id), L = toca(`${t.id}.L`), N = toca(`${t.id}.N`); if (cruzadas.has(t.id)) { [...L, ...N].forEach((i) => explicados.add(i)); pon("mal", "polaridad", "circuitos", `${t.nombre}: fase y neutro están invertidos.`, "Funciona, pero al apagar o al bajar su protección el artefacto sigue con fase. Quien lo repara recibe la descarga.", "RIC N°19, 7.8", [...L, ...N]); }
      if (q.carcasa) pon("mal", "carcasa", "circuitos", `${t.nombre}: la fase llega a la carcasa.`, "La carcasa queda a 220 V y ninguna protección abre, porque no está conectada a tierra.", "RIC N°06, 7.8", toca(`${t.id}.pe`));
      if (q.on && !todo.abre.length) { if (!(q.difs || []).some((d) => d !== "idg")) pon("mal", "sin-diferencial", "tablero", `${t.nombre} quedó sin diferencial de 30 mA.`, "Una persona que toque la fase no tiene quien corte a tiempo.", "RIC N°10, 5.1.3.5"); if (!(q.tms || []).some((d) => d !== "tmg")) pon("mal", "sin-termomagnetico", "tablero", `${t.nombre} quedó sin su propio termomagnético.`, "Una falla ahí solo la ve el general, y el cable del circuito no está pensado para esa corriente.", "RIC N°10, 5.1.3.4"); }
    });
    ajenos.filter((i) => !explicados.has(i)).forEach((i) => {
      const w = cables[i], s = simular(ob, [...ideal, w], ["emp", ...ob.dispositivos]), t = `Se unió ${delBorne(ob, w.a)} con ${delBorne(ob, w.b)}`, abre = (d) => (d === "emp" ? "la protección del empalme" : quien(ob, d)), etapa = etapaDe(w);
      if (s.corto) return pon("mal", s.corto.tierra ? "corto-tierra" : "corto", etapa, `${t}.`, s.corto.tierra ? `Es un contacto de fase a tierra. Al dar tensión abre ${abre(s.abre[0])}.` : `Es un cortocircuito entre fase y neutro. Al dar tensión abre ${abre(s.abre[0])}.`, s.corto.tierra ? "RIC N°05, 6.4.2" : "RIC N°19, 6.2.3", [i]);
      if (s.abre.length) return pon("mal", esUnion(ob, w) ? "union-abajo" : "mezcla", etapa, `${t}.`, esUnion(ob, w) ? `El neutro toca tierra después del diferencial: parte de la corriente vuelve por la tierra y abre ${s.abre.map(abre).join(" y ")}.` : `La corriente sale por un diferencial y vuelve por otro camino. Con carga abre ${s.abre.map(abre).join(" y ")}, aunque no haya fuga.`, esUnion(ob, w) ? "RIC N°05, 6.4.3" : "RIC N°10, 5.1.3.6", [i]);
      const salta = entre(ob, w.a, w.b).filter((d) => ob.porId.get(d).tipo.startsWith("tm")); if (salta.length) return pon("mal", "salta", etapa, `${t}.`, `Deja fuera de servicio a ${salta.map(abre).join(" y ")}: aunque lo bajes, el circuito sigue con tensión.`, "RIC N°10, 5.1.3.4", [i]);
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
    const filas = {}, porTramo = new Map(); buenos.forEach(([w, i]) => { const s = ref(w), k = nu(w) ? "UN" : papel(ob, w.a) === "PE" ? "PE" : s.papel === "UN" ? "N" : s.papel; if (!porTramo.has(s.tramo)) porTramo.set(s.tramo, []); porTramo.get(s.tramo).push({ w, i, k, s }); });
    const nomTramo = (t) => ({ general: "Alimentador", interno: "Cableado del tablero", tierra: "Tierra de protección", servicio: "Tierra de servicio", union: "Unión entre neutro y tierra" }[t] || nombre(ob, t)), inG = (e.prot.tmg || {}).in || ob.empalme, sinMetodo = new Set();
    porTramo.forEach((lista, t) => {
      const x = ob.tramos.find((z) => z.t.id === t), metodo = x ? x.f.metodo : ["tierra", "servicio"].includes(t) ? "D1" : "A1", etapa = lista[0].s.etapa, L = lista.filter((q) => q.k === "L"), menor = (l2) => Math.min(...l2.map((q) => q.w.s));
      lista.forEach(({ w, i, k }) => {
        const c = A.CABLES[w.c]; if (!c.metodos.includes(metodo)) { sinMetodo.add(t); pon("norma", "cable-lugar", etapa, `${nomTramo(t)}: el ${c.nombre} no va ${metodo[0] === "D" ? "bajo tierra" : "en ese lugar"}.`, "El ducto enterrado junta agua y la aislación no está hecha para eso: termina en una fuga.", "RIC N°04, tabla 4.2", [i]); }
        if (c.metodos.includes(metodo) && ob.mojados.includes(t) && !c.metodos.includes("D1")) pon("norma", "cable-lugar", etapa, `${nomTramo(t)}: el ${c.nombre} no va a la intemperie ni en lugares húmedos.`, "La humedad entra por las cajas y la aislación, sin cubierta, termina con una fuga.", "RIC N°04, tabla 4.2", [i]);
        if (ob.reunion && !c.libre) pon("norma", "halogenos", etapa, `${nomTramo(t)}: el ${c.nombre} tiene halógenos.`, "En un incendio su humo es tóxico y no deja ver la salida. Aquí se reúnen personas.", "RIC N°04, 5.5", [i]);
        const ok = k === "L" ? FASES : k === "PE" ? ["verde"] : k === "UN" ? ["blanco", "verde"] : ["blanco"]; if (!ok.includes(w.k)) pon("norma", "color", etapa, `${nomTramo(t)}: ${k === "L" ? "la fase" : k === "PE" ? "la tierra" : k === "UN" ? "la unión" : t === "servicio" ? "la tierra de servicio" : "el neutro"} va en ${COLORES[w.k][0].toLowerCase()}.`, `El próximo que abra ese tablero creerá que es otro conductor. Corresponde ${k === "L" ? "azul, negro o rojo" : k === "PE" ? "verde" : "blanco"}.`, "RIC N°04, 5.32", [i]);
      });
      if (x) {
        if (L.length) filas[t] = { cable: L[0].w.c, seccion: menor(L) }; const base = L.length ? menor(L) : x.r.s, corto = lista.filter((q) => q.k === "N" && q.w.s < base - 1e-9), pe = lista.filter((q) => q.k === "PE" && q.w.s < A.proteccionPE(base, A.serie(q.w.c).S) - 1e-9);
        if (corto.length) pon("norma", "neutro-menor", etapa, `${nomTramo(t)}: el neutro es más delgado que la fase.`, "Lleva la misma corriente que la fase, así que se calienta más que ella.", t === "general" ? "RIC N°06, 6.6.3" : "RIC N°06, 6.6.4", corto.map((q) => q.i)); if (pe.length) pon("norma", "tierra-menor", etapa, `${nomTramo(t)}: el conductor de tierra es más delgado que lo exigido.`, "En una falla puede cortarse antes de que abra la protección.", "RIC N°06, 7.7", pe.map((q) => q.i));
      } else if (t === "interno") lista.forEach(({ w, i, s }) => { const I = lleva(ob, s, e.prot), cap = capacidad(w.c, w.s); if (cap < I) pon("norma", "interno", etapa, `${nomTramo(t)}: entre ${quien(ob, ob.bornes.get(w.a).comp)} y ${quien(ob, ob.bornes.get(w.b).comp)} pueden circular ${I} A, y ese conductor soporta ${cap} A.`, "Se calienta dentro del tablero sin que nada abra.", "RIC N°02, 6.2.2", [i]); });
      else { const alim = (porTramo.get("general") || []).filter((q) => q.k === "L"), pide = t === "tierra" ? Math.max(4, alim.length ? Math.min(...alim.map((q) => q.w.s)) : ob.general.r.s) : 4, m = lista.filter((q) => q.w.s < pide - 1e-9); if (m.length) pon("norma", "tierra-menor", etapa, `${nomTramo(t)}: se piden ${coma(pide)} mm² o más.`, "En una falla puede cortarse antes de que abra la protección.", t === "tierra" ? "RIC N°06, 7.11 b)" : "RIC N°06, 6.6.2", m.map((q) => q.i)); }
    });
    const tonos = new Set(buenos.filter(([w]) => papel(ob, w.a) === "L" && FASES.includes(w.k)).map(([w]) => w.k)); if (tonos.size > 1) pon("norma", "color-fase", "tablero", "La fase cambia de color dentro de la obra.", "Con una sola fase, dos colores hacen pensar que hay dos. Entre ellas se esperarían 380 V.", "RIC N°04, 5.32", buenos.filter(([w]) => papel(ob, w.a) === "L").map(([, i]) => i));
    // Protecciones elegidas, con los mismos motores del proyecto
    const curvas = {}; ob.prots.forEach((x) => { const v = e.prot[x.id] || {}; if (x.clase === "tm") { if (v.in) filas[x.tramo] = { ...filas[x.tramo], in: v.in }; if (v.curva) curvas[x.tramo] = v.curva; } }); sinMetodo.forEach((t) => { if (filas[t]) { delete filas[t].cable; delete filas[t].seccion; } });
    const vg = e.prot.idg || {}, refsDe = (t) => (porTramo.get(t) || []).filter((q) => q.k === "L").map((q) => q.i);
    avisosDe(ob, ob.p, filas, curvas, vg.sens === "300" ? "si" : null).filter((o) => !ob.sabido.has(o.t) && o.clave !== "halogenos").forEach((o) => pon("norma", o.clave, /^(capacidad|seccion|caida)/.test(o.clave) ? (o.tramo === "general" ? "alimentador" : "circuitos") : "tablero", /\.$/.test(o.t) ? o.t : `${o.t}.`, PASA[o.clave], o.punto, o.clave === "capacidad" ? refsDe(o.tramo) : []));
    if (vg.sens === "30") pon("norma", "general-selectivo", "tablero", "El diferencial general de 30 mA no es selectivo con los de los circuitos.", PASA["general-selectivo"], "RIC N°05, 8.7.6.9");
    if (inG > ob.empalme) pon("norma", "general-empalme", "tablero", `La general de ${inG} A supera los ${ob.empalme} A del empalme.`, "Ante una sobrecarga abre primero la del empalme, que está fuera de la casa.", "RIC N°10, 5.1.4.2");
    ob.prots.forEach((x) => {
      const v = e.prot[x.id] || {}; if (!v.in) return;
      if (x.clase === "tm" && ob.cocina.includes(x.tramo) && v.in < 16) pon("norma", "cocina", "tablero", `${x.nombre}: el circuito es de ${v.in} A y se piden 16 A o más.`, "Con hervidor y microondas juntos, abre.", "RIC N°10, 5.2 d)"); if (x.clase === "tm" && x.tramo !== "general" && ob.porId.get(x.tramo).tipo === "enchufe" && v.in > 16) pon("norma", "enchufe", "tablero", `${x.nombre}: ${v.in} A es más de lo que soporta un enchufe de 10/16 A.`, "El enchufe se derrite antes de que abra la protección.", "RIC N°10, 5.1.3.4");
      if (ob.arranca[x.tramo] && v.curva) { const I = ob.arranca[x.tramo] * ob.tramos.find((z) => z.t.id === x.tramo).t.i; if (MAGNETICO[v.curva] * v.in <= I) pon("norma", "partida", "tablero", `${x.nombre}: parte con unos ${Math.round(I)} A y la curva ${v.curva} de ${v.in} A puede abrir desde ${MAGNETICO[v.curva] * v.in} A.`, "La bomba parte a veces sí y a veces no, según en qué punto de la onda se conecte.", "RIC N°07, 5.6.2.1", [], x.tramo); }
      if (x.circuitos) { if (v.sens && +v.sens > 30) pon("norma", "sensibilidad", "tablero", `${x.nombre}: ${sens(v.sens)} no protege a las personas.`, "Una fuga de 300 mA puede detener el corazón. Se pide 30 mA o menos.", "RIC N°10, 5.1.3.5"); const suma = x.circuitos.reduce((s, c) => s + ((e.prot[`tm-${c}`] || {}).in || 0), 0); if (v.in < inG && v.in < suma) pon("norma", "nominal-id", "tablero", `${x.nombre}: es de ${v.in} A y puede pasarle más corriente.`, "El diferencial no se protege solo de la sobrecarga: se quema por dentro y deja de cortar.", "RIC N°10, 5.1.3.6"); }
      else if (x.id === "idg" && v.in < inG) pon("norma", "nominal-id", "tablero", `${x.nombre}: es de ${v.in} A y la general es de ${inG} A.`, "El diferencial no se protege solo de la sobrecarga: se quema por dentro y deja de cortar.", "RIC N°10, 5.1.3.6");
    });
    const gab = e.gabinete || {}; if (!gab.modulos) pon("falta", "sin-gabinete", "tablero", "Falta elegir el gabinete.", "Sin saber el espacio no se sabe si caben los aparatos y la ampliación.", "RIC N°02, 6.1.16");
    else { if (gab.modulos < reserva(ob)) pon(gab.modulos < ob.modulos ? "mal" : "norma", "gabinete", "tablero", `El gabinete es de ${gab.modulos} módulos y los aparatos ocupan ${ob.modulos}.`, gab.modulos < ob.modulos ? "No caben." : `No queda el 25 % libre: se piden ${reserva(ob)} o más. El próximo circuito obliga a cambiar el tablero.`, "RIC N°02, 6.1.16.3"); if (pideBandeja(ob) && !gab.bandeja) pon("norma", "bandeja", "tablero", `Con ${ob.circuitos.length} circuitos, el cableado va en bandejas portaconductores.`, "Sin ellas los cables se cruzan, se calientan y nadie los puede seguir.", "RIC N°02, 6.1.16.1"); }
    ob.circuitos.forEach(({ t }) => { const d = `tm-${t.id}`, puesto = (e.rotulos || {})[d], sirve = [...todo.cargas].filter(([, c]) => (c.tms || []).includes(d)).map(([id]) => id), bien = sirve.length ? sirve : [t.id]; if (!puesto) pon("falta", "sin-rotulo", "revision", `Falta rotular ${quien(ob, d)}.`, "En una emergencia hay que saber cuál bajar sin probar.", "RIC N°02, 5.3.7"); else if (!bien.includes(puesto)) pon("norma", "rotulo", "revision", `El automático que alimenta ${nombre(ob, bien[0])} dice «${nombre(ob, puesto)}».`, "Alguien baja el equivocado y mete la mano donde todavía hay tensión.", "RIC N°02, 5.3.7"); });
    if (e.sinRevisar) pon("norma", "sin-revisar", "revision", "Diste tensión sin revisar antes.", "La inspección va antes de alimentar: después, el error ya se nota con chispa.", "RIC N°19, 6.1");
    if (e.graves) pon("grave", "con-tension", "energia", "Tocaste la obra con tensión.", "Falta grave: se corta, se bloquea y se comprueba que no hay tensión antes de meter las manos.", "RIC N°17, 6.3");
    const orden = ["grave", "mal", "norma", "falta"]; l.sort((a, b) => orden.indexOf(a.tipo) - orden.indexOf(b.tipo));
    return { obs: l, pend, sinElegir, rotulados: ob.circuitos.length - l.filter((o) => o.clave === "sin-rotulo").length, errores: l.filter((o) => o.tipo !== "falta"), calor: [...new Set(l.filter((o) => ["capacidad", "interno", "neutro-menor"].includes(o.clave)).flatMap((o) => o.refs))], culpables: [...new Set(l.filter((o) => o.tipo === "mal").flatMap((o) => o.refs))] };
  }
  // Aparatos que hay entre dos puntos de la obra
  function entre(ob, a, b) {
    const ini = ob.red(a), fin = ob.red(b), cola = [[ini, []]], visto = new Set([ini]), pasos = ob.dispositivos.flatMap((d) => ["L", "N"].filter((k) => ob.bornes.has(`${d}.i${k}`)).map((k) => [ob.red(`${d}.i${k}`), ob.red(`${d}.o${k}`), d]));
    while (cola.length) { const [x, l] = cola.shift(); if (x === fin) return l; pasos.forEach(([p, q, d]) => [[p, q], [q, p]].forEach(([u, v]) => { if (u === x && !visto.has(v)) { visto.add(v); cola.push([v, [...l, d]]); } })); } return [];
  }

  /* ---------- Replicar: un circuito terminado se repite en los que piden lo mismo ---------- */

  const propios = (ob, id) => ob.sol.filter((s) => s.tramo === id || s.b === `tm-${id}.iL`), igualA = (ob, id) => { const x = ob.circuitos.find((z) => z.t.id === id), b = ob.prots.find((z) => z.id === `tm-${id}`).bien; return [ob.porId.get(id).tipo, b.in, b.curva, x.f.cable, x.f.metodo, x.r.s].join("|"); };
  const iguales = (ob, id) => ob.circuitos.map((x) => x.t.id).filter((o) => o !== id && igualA(ob, o) === igualA(ob, id));
  const comp = (b) => b.split(".")[0], cableDe = (ob, e, s) => e.cables.findIndex((w) => [w.a, w.b].map(comp).sort().join() === [s.a, s.b].map(comp).sort().join() && papel(ob, w.a) === s.papel && papel(ob, w.b) === s.papel);
  // Listo: protección elegida, sus cuatro conductores puestos y ninguna observación que lo toque
  function listo(ob, e, id, r = revisar(ob, e)) { const v = e.prot[`tm-${id}`] || {}, l = propios(ob, id).map((s) => cableDe(ob, e, s)), n = nombre(ob, id); return Boolean(v.in && v.curva) && l.every((i) => i >= 0) && !r.errores.some((o) => o.tramo === id || o.t.startsWith(`${n}:`) || o.t.startsWith(`${n} quedó`) || o.refs.some((i) => l.includes(i))); }
  // Devuelve lo que falta en el circuito de destino, con los materiales del de origen
  function replicar(ob, e, de0, a) {
    const real = redes(ob, e.cables, { cerrados: new Set() }), origen = propios(ob, de0), l = propios(ob, a).flatMap((s, i) => { if (real(s.a) === real(s.b)) return []; const w = e.cables[cableDe(ob, e, origen[i])]; return [{ a: s.a, b: s.b, c: w.c, s: w.s, k: w.k }]; });
    return { cables: l, prot: { ...e.prot[`tm-${de0}`] } };
  }

  /* ---------- Avance y paso siguiente ---------- */

  function avance(ob, e, r = revisar(ob, e)) {
    const sim = energizar(ob, e), cuenta = (etapa) => { const l = ob.sol.filter((s) => s.etapa === etapa); return [l.length - r.pend.filter((s) => s.etapa === etapa).length, l.length]; }, a = Object.fromEntries(ETAPAS.map(([k]) => [k, cuenta(k)])), aparatos = ["emp", ...ob.dispositivos];
    a.tablero = [a.tablero[0] + ob.prots.length - r.sinElegir.length + ((e.gabinete || {}).modulos ? 1 : 0), a.tablero[1] + ob.prots.length + 1]; a.revision = [r.rotulados + (e.revisada && !r.obs.some((o) => o.etapa !== "energia") ? 1 : 0), ob.circuitos.length + 1]; a.energia = [aparatos.filter((d) => e.cerrados[d]).length, aparatos.length];
    return { etapas: a, sim, completa: !r.obs.length && a.revision[0] === a.revision[1] && a.energia[0] === aparatos.length && [...sim.cargas.values()].every((q) => q.on && q.tierra) && !sim.abre.length };
  }
  function siguiente(ob, e, r = revisar(ob, e)) {
    if (r.errores.length) return { tipo: "corregir", obs: r.errores[0] };
    for (const [etapa] of ETAPAS) {
      if (etapa === "tablero" && !(e.gabinete || {}).modulos) return { tipo: "gabinete", etapa, bien: gabinete(ob) };
      if (etapa === "tablero" && r.sinElegir.length) { const x = r.sinElegir[0]; return { tipo: "proteccion", etapa, x, bien: x.bien }; }
      const s = r.pend.find((z) => z.etapa === etapa); if (s) return { tipo: "cable", etapa, s, m: material(ob, s), replica: etapa === "circuitos" ? iguales(ob, s.tramo).find((id) => listo(ob, e, id, r)) || null : null };
      if (etapa === "revision") { const x = ob.circuitos.find((z) => !(e.rotulos || {})[`tm-${z.t.id}`]); if (x) return { tipo: "rotulo", etapa, id: `tm-${x.t.id}`, bien: x.t.id }; }
      if (etapa === "revision" && !e.revisada) return { tipo: "revisar", etapa };
      if (etapa === "energia") { const d = ["emp", ...ob.dispositivos].find((x) => !e.cerrados[x]); if (d) return { tipo: "subir", etapa, id: d }; }
    } return { tipo: "listo" };
  }
  const textoProt = (x, v) => (x.clase === "tm" ? `${v.in} A curva ${v.curva}` : `${v.in} A, ${sens(v.sens)}`), textoMaterial = (m) => `${A.CABLES[m.c].nombre} de ${mm(m.c, m.s)}, ${COLORES[m.k][0].toLowerCase()}`;
  return { OBRAS, CLAVES, ETAPAS, COLORES, CORRIENTES, CURVAS, NOMINALES, SENSIBLES, GABINETES, iguales, listo, replicar, reserva, obra, material, nuevo, correcto, simular, energizar, revisar, avance, siguiente, delBorne, nombre, quien, mayus, sens, textoProt, textoMaterial };
})();
if (typeof module !== "undefined") module.exports = CalculoEjecucion;
