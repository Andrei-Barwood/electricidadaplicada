/* Hojas de una obra: partidores, transferencias, salas y otras partes que se montan aparte del tablero. Solo cálculo, sin página.
   Una hoja trae aparatos, conexiones, ajustes y una prueba de funcionamiento. Lo que funciona como debe se acepta aunque el cableado
   de mando siga otro orden. Un borne se nombra "aparato.clave" y un cable es { a, b, c: tipo, s: mm², k: color }. */
const CalculoHojas = (() => {
  "use strict";

  const A = typeof module !== "undefined" ? require("./calculo-alimentadores.js") : CalculoAlimentadores, FA = ["L1", "L2", "L3"], VF = 220, HEX = Math.sqrt(3) / 2, VOLT = [[VF, 0], [-VF / 2, -VF * HEX], [-VF / 2, VF * HEX]];
  const COLORES = { azul: ["Azul", "#6D78DB"], negro: ["Negro", "#15151d"], rojo: ["Rojo", "#ED4329"], blanco: ["Blanco", "#F4F6FA"], verde: ["Verde", "#3E9B4F"] }, FASES = ["azul", "negro", "rojo"]; // RIC N°04, 5.32
  const modulo = ([a, b]) => Math.hypot(a, b), resta = (a, b) => [a[0] - b[0], a[1] - b[1]], esFase = (p) => p[0] === "L", minus = (t) => (/^[A-ZÁÉÍÓÚ]{2}/.test(t) ? t : t[0].toLowerCase() + t.slice(1)), mayus = (t) => t[0].toUpperCase() + t.slice(1), num = (v, d = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d });
  const capacidad = (c, s, metodo = "A1") => { const q = A.serie(c), t = q.CAPACIDAD[A.CABLES[c].temp][metodo] || q.CAPACIDAD[A.CABLES[c].temp].A1; return t[q.S.indexOf(+s)] || 0; };

  /* Tensión de cada punto por el método de los nodos. ramas: [punto, punto, conductancia]; fijas: Map(punto -> [real, imaginaria]) */
  function tensiones(ramas, fijas) {
    const nudos = [...new Set(ramas.flatMap(([a, b]) => [a, b]))].filter((n) => !fijas.has(n)), n = nudos.length, idx = new Map(nudos.map((x, i) => [x, i])), M = nudos.map((_, i) => Array.from({ length: n + 2 }, (_, j) => (i === j ? 1e-9 : 0)));
    ramas.forEach(([a, b, g]) => [[a, b], [b, a]].forEach(([u, w]) => { const i = idx.get(u); if (i === undefined || u === w) return; M[i][i] += g; if (idx.has(w)) M[i][idx.get(w)] -= g; else { M[i][n] += g * fijas.get(w)[0]; M[i][n + 1] += g * fijas.get(w)[1]; } }));
    for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i; [M[c], M[p]] = [M[p], M[c]]; for (let i = 0; i < n; i++) if (i !== c && M[i][c]) { const k = M[i][c] / M[c][c]; for (let j = c; j < n + 2; j++) M[i][j] -= k * M[c][j]; } }
    return (x) => (fijas.has(x) ? fijas.get(x) : idx.has(x) ? [M[idx.get(x)][n] / M[idx.get(x)][idx.get(x)], M[idx.get(x)][n + 1] / M[idx.get(x)][idx.get(x)]] : [0, 0]);
  }

  /* ---------- Aparatos comunes: tamaño en el plano y bornes [clave, x, arriba(1) o abajo(-1), papel, letrero] ---------- */

  const b = (clave, x, s, papel, letrero = clave.toUpperCase()) => [clave, x, s, papel, letrero], tres = (pre, xs, s, letras) => xs.map((x, i) => b(`${pre}${i + 1}`, x, s, FA[i], letras ? letras[i] : `${pre.toUpperCase()}${i + 1}`));
  const TIPOS = {
    llegada: () => ({ tipo: "red3", w: 250, h: 110, b: [...tres("L", [-95, -50, -5], -1), b("N", 45, -1, "N"), b("PE", 95, -1, "PE")] }),
    llegada1: () => ({ tipo: "red", w: 190, h: 110, b: [b("L", -60, -1, "L1"), b("N", 0, -1, "N"), b("PE", 60, -1, "PE")] }),
    corte3: () => ({ tipo: "tm3", w: 140, h: 170, corta: true, polos: FA.map((k) => [`i${k}`, `o${k}`]), b: FA.flatMap((k, i) => [b(`i${k}`, -36 + i * 36, 1, k, k), b(`o${k}`, -36 + i * 36, -1, k, k)]) }),
    corte4: () => ({ tipo: "tm4", w: 180, h: 170, corta: true, polos: [...FA, "N"].map((k) => [`i${k}`, `o${k}`]), b: [...FA, "N"].flatMap((k, i) => [b(`i${k}`, -54 + i * 36, 1, k, k), b(`o${k}`, -54 + i * 36, -1, k, k)]) }),
    corte2: () => ({ tipo: "tm2", w: 110, h: 170, corta: true, polos: [["iL", "oL"], ["iN", "oN"]], b: [b("iL", -18, 1, "L1", "L"), b("iN", 18, 1, "N", "N"), b("oL", -18, -1, "L1", "L"), b("oN", 18, -1, "N", "N")] }),
    dif2: () => ({ ...TIPOS.corte2(), tipo: "id2" }), corte1: () => ({ tipo: "tm1", w: 80, h: 170, corta: true, polos: [["iL", "oL"]], b: [b("iL", 0, 1, "L1", "L"), b("oL", 0, -1, "L1", "L")] }),
    contactor: () => ({ w: 260, h: 200, b: [b("a1", -105, 1, "M"), ...tres("l", [-63, -21, 21], 1, ["1/L1", "3/L2", "5/L3"]), b("no13", 63, 1, "M", "13"), b("nc21", 105, 1, "M", "21"), b("a2", -105, -1, "N"), ...tres("t", [-63, -21, 21], -1, ["2/T1", "4/T2", "6/T3"]), b("no14", 63, -1, "M", "14"), b("nc22", 105, -1, "M", "22")] }),
    rele: () => ({ w: 250, h: 170, b: [...tres("l", [-60, 0, 60], 1, ["1/L1", "3/L2", "5/L3"]), ...tres("t", [-104, -70, -36], -1, ["T1", "T2", "T3"]), b("nc95", 6, -1, "M", "95"), b("nc96", 38, -1, "M", "96"), b("no97", 72, -1, "M", "97"), b("no98", 104, -1, "M", "98")] }),
    temporizador: () => ({ w: 150, h: 170, b: [b("a1", -46, 1, "M"), b("nc1", 0, 1, "M", "15"), b("no1", 46, 1, "M", "17"), b("a2", -46, -1, "N"), b("nc2", 0, -1, "M", "16"), b("no2", 46, -1, "M", "18")] }),
    pulsador: () => ({ w: 100, h: 120, momentaneo: true, b: [b("n1", -24, -1, "M", "1"), b("n2", 24, -1, "M", "2")] }),
    piloto: () => ({ w: 100, h: 120, b: [b("x1", -24, -1, "M"), b("x2", 24, -1, "N")] }),
    motor: () => ({ w: 200, h: 220, b: [...tres("", [-66, -26, 14], 1, ["U1", "V1", "W1"]).map((x, i) => [["u1", "v1", "w1"][i], ...x.slice(1)]), b("pe", 70, 1, "PE"), ...[["u2", "U2"], ["v2", "V2"], ["w2", "W2"]].map(([k, l], i) => b(k, -40 + i * 40, -1, FA[i], l))] }),
    variador: () => ({ w: 300, h: 230, b: [...tres("l", [-115, -77, -39], 1, FA), b("pe", 0, 1, "PE"), b("v24", 77, 1, "M", "24V"), b("di2", 40, -1, "M", "DI2"), b("di1", 85, -1, "M", "DI1"), ...["u", "v", "w"].map((k, i) => b(`o${k}`, -115 + i * 42, -1, FA[i], k.toUpperCase()))] }),
  };
  const ANCHO = 1300, AIRE = 44, ALTO = 74;

  /* h = { id, nombre, etapas, filas: [[ [id, tipo, nombre, extra] ]], sol, tramos, ajustes, flexibles, iguales, ... ganchos } */
  function arma(h) {
    const comps = [], filas = h.filas.map((l) => l.map(([id, tipo, nombre, x = {}]) => { const { filas: _, ...q } = x, t = (x.tipos || TIPOS)[tipo] ? (x.tipos || TIPOS)[tipo](q) : q; return { id, tipo, nombre, ...t, ...(q.w ? q : {}), dice: x.dice, potencia: x.potencia, nc: x.nc, articulo: x.articulo, fase: x.fase, inicial: x.inicial }; })), suma = (l) => l.reduce((s, c) => s + c.w, 0) + AIRE * (l.length - 1), w = Math.max(...filas.map(suma)), ancho = Math.max(ANCHO, w + 110); let y = 112;
    filas.forEach((l) => { const alto = Math.max(...l.map((c) => c.h)), libre = Math.min(110, (ancho - 110 - l.reduce((s, c) => s + c.w, 0)) / Math.max(1, l.length - 1)); let x = (ancho - l.reduce((s, c) => s + c.w, 0) - libre * (l.length - 1)) / 2; l.forEach((c) => { c.x = x + c.w / 2; c.y = y + alto / 2; x += c.w + libre; c.bornes = c.b.map(([clave, dx, s, papel, letrero]) => ({ id: `${c.id}.${clave}`, clave, papel: c.fase && papel === "L1" ? c.fase : papel, letrero, dx, dy: (-s * c.h) / 2, comp: c.id })); comps.push(c); }); y += alto + ALTO; });
    const o = { ...h, H: true, comps, ancho, alto: y + 34, marco: h.marco || null, porId: new Map(comps.map((c) => [c.id, c])), bornes: new Map(comps.flatMap((c) => c.bornes.map((q) => [q.id, q]))), dispositivos: comps.filter((c) => c.corta).map((c) => c.id), prots: [], circuitos: [], flexibles: h.flexibles || [], iguales: h.iguales || [], ajustes: h.ajustes || [], pasos: h.pasos || [] };
    o.sol.forEach((s) => [s.a, s.b].forEach((x) => { if (!o.bornes.has(x)) throw new Error(`Borne ${x} no existe en ${h.id}`); })); o.fijas = h.fijas || []; o.red = redes(o, o.sol, []); return o;
  }
  function redes(o, cables, une) { const p = new Map([...o.bornes.keys()].map((k) => [k, k])), raiz = (n) => { while (p.get(n) !== n) n = p.get(n); return n; }, j = (x, y) => p.set(raiz(x), raiz(y)); (o.fijas || []).forEach(([x, y]) => j(x, y)); cables.forEach((w) => j(w.a, w.b)); const v = o.averia; une.forEach(([x, y]) => { if (!(v && (v.abre.has(`${x}|${y}`) || v.abre.has(`${y}|${x}`)))) j(x, y); }); if (v) v.une.forEach(([x, y]) => j(x, y)); return raiz; }
  const papel = (o, x) => o.bornes.get(x).papel, nombre = (o, id) => o.porId.get(id).nombre, quien = (o, id) => { const c = o.porId.get(id); return c.articulo === "" ? c.nombre : `${c.articulo || "el"} ${minus(c.nombre).replace(/\b([kqfmths])(\d)/g, (_, l, d) => l.toUpperCase() + d)}`; };
  const delBorne = (o, x) => { const q = o.bornes.get(x), c = o.porId.get(q.comp), t = quien(o, c.id), de = t.startsWith("el ") ? `del ${t.slice(3)}` : `de ${t}`; return c.b.length === 1 ? t : `${q.papel === "PE" ? "la tierra" : `el borne ${q.letrero}${c.corta && /^[io]/.test(q.clave) ? (q.clave[0] === "i" ? " de entrada" : " de salida") : ""}`} ${de}`; };

  const nuevo = () => ({ cables: [], ajustes: {}, cerrados: {}, revisada: false, sinRevisar: false, graves: 0, hechos: {} });
  function material(o, s) { const t = o.tramos[s.tramo], k = s.k || (s.papel === "PE" ? "verde" : s.papel === "N" ? "blanco" : esFase(s.papel) ? FASES[FA.indexOf(s.papel)] : "azul"); return { c: t.c, s: s.papel === "PE" ? Math.max(t.pe || 0, t.s) : t.s, k }; }
  function correcto(o) { const e = nuevo(); e.cables = o.sol.map((s) => ({ a: s.a, b: s.b, ...material(o, s) })); o.ajustes.forEach((x) => { e.ajustes[x.id] = Object.fromEntries(x.campos.map((c) => [c.k, c.numero ? 40 : c.bien])); }); e.revisada = true; ["emp", ...o.dispositivos].forEach((d) => { e.cerrados[d] = true; }); o.pasos.forEach((x) => { e.hechos[x.id] = true; }); return e; }

  /* ---------- Revisión ---------- */

  // Un contacto se puede cablear por cualquiera de sus dos lados: se busca la lectura que mejor calza
  function normaliza(o, cables) {
    let l = cables, malos = (x) => x.filter((w) => o.red(w.a) !== o.red(w.b)).length, n = malos(l); for (let cambio = true; cambio && n;) { cambio = false; for (const [x, y] of o.iguales) { const f = (q) => (q === x ? y : q === y ? x : q), m = l.map((w) => ({ ...w, a: f(w.a), b: f(w.b) })), k = malos(m); if (k < n) { l = m; n = k; cambio = true; } } } return l;
  }
  function revisar(o, e) {
    const l = [], pon = (tipo, clave, etapa, t, pasa, punto, refs = [], tramo = "") => { const ya = l.find((q) => q.clave === clave && q.t === t); if (ya) { refs.forEach((r) => ya.refs.includes(r) || ya.refs.push(r)); return; } l.push({ tipo, clave, etapa, t, pasa, punto, refs, tramo }); }, ctx = { pon, o, e };
    const cables = normaliza(o, e.cables), real = redes(o, cables, []), comp = (x) => o.bornes.get(x).comp, par = (w) => [comp(w.a), comp(w.b)].sort().join("|"), flexible = (s) => o.flexibles.includes(s.tramo);
    // Fases cambiadas entre dos aparatos: se mira el conjunto
    const ajenos = cables.flatMap((w, i) => (o.red(w.a) !== o.red(w.b) ? [i] : [])), cambios = new Map(), explicados = new Set();
    ajenos.forEach((i) => { const w = cables[i], k = par(w), [x, y] = [papel(o, w.a), papel(o, w.b)]; if (!esFase(x) || !esFase(y) || x === y || cambios.has(k)) return; const c = comp(w.a), van = cables.map((z, n) => ({ z, n })).filter(({ z }) => par(z) === k && esFase(papel(o, z.a)) && esFase(papel(o, z.b))).map(({ z, n }) => { const inv = comp(z.a) !== c; return { n, de: papel(o, inv ? z.b : z.a), a: papel(o, inv ? z.a : z.b) }; }), pide = o.sol.filter((s) => par(s) === k && esFase(s.papel) && !flexible(s)).length;
      if (pide === 3 && van.length === 3 && new Set(van.map((v) => v.de)).size === 3 && new Set(van.map((v) => v.a)).size === 3) cambios.set(k, { van, inversa: van.filter((v) => v.de !== v.a).length === 2, c, d: comp(w.b) }); });
    const pend = o.sol.filter((s) => !(esFase(s.papel) && !flexible(s) && cambios.has(par(s))) && real(s.a) !== real(s.b)), duros = pend.filter((s) => !flexible(s)), usa = { ...e, ajustes: ajustesDe(o, e) };
    // El mando y los puentes se juzgan por cómo funciona el conjunto
    const fallas = duros.length || !o.prueba ? null : o.prueba(o, cables, usa), sirve = fallas && !fallas.length && !cambios.size; const tocado = new Set(cables.flatMap((w) => [w.a, w.b])), montado = fallas && !sirve && fallas.length && !cambios.size && ajenos.length && pend.every((s) => tocado.has(s.a) && tocado.has(s.b)); const faltan = sirve ? [] : pend;
    if (!montado) faltan.forEach((s) => pon("falta", s.papel === "PE" ? "sin-tierra" : "cable", s.etapa, `Falta unir ${delBorne(o, s.a)} con ${delBorne(o, s.b)}.`, s.pasa || (s.papel === "PE" ? "Funciona igual, pero si la carcasa toma la fase queda con tensión." : s.tramo === "mando" ? "El mando queda cortado en ese punto." : "La corriente no llega a lo que sigue."), s.punto || (s.papel === "PE" ? "RIC N°06, 7.8" : "RIC N°19, 6.2.2")));
    o.ajustes.forEach((x) => x.campos.forEach((c) => { const v = (e.ajustes[x.id] || {})[c.k]; if (!puesto(c, v)) { pon("falta", "ajuste", x.etapa || "ajustes", `${x.nombre}: falta ${c.si ? "confirmar" : "elegir"} ${minus(c.t)}.`, "Sin ese dato no se sabe si protege o si aguanta.", "RIC N°19, 6.3.4"); return; } const m = c.valida && c.valida(v, usa, o); if (m) pon(m.tipo || "norma", m.clave, x.etapa || "ajustes", m.t, m.pasa, m.punto); }));
    cambios.forEach(({ van, inversa, c, d }) => { const mal = van.filter((v) => v.de !== v.a); mal.forEach((v) => explicados.add(v.n)); pon(inversa ? "mal" : "norma", "secuencia", "fuerza", `Entre ${quien(o, c)} y ${quien(o, d)} las fases quedaron ${inversa ? "en otro orden" : "corridas"}.`, inversa ? o.alReves || "Lo que gire a partir de ahí, gira al revés." : "El giro se mantiene, pero los colores ya no dicen la verdad.", "RIC N°19, 7.9", mal.map((v) => v.n)); });
    // Cada cable ajeno se prueba solo, sobre una hoja bien hecha y en el lugar del que falta
    const blando = (x) => o.sol.some((s) => flexible(s) && o.red(s.a) === o.red(x)), libre = (w) => sirve && pend.length && blando(w.a) && blando(w.b);
    if (!montado) ajenos.filter((i) => !explicados.has(i) && !libre(cables[i])).forEach((i) => {
      const w = cables[i], base = o.sol.filter((s) => !(pend.includes(s) && [s.a, s.b].some((x) => [w.a, w.b].includes(x)))).map((s) => ({ a: s.a, b: s.b })), t = `Se unió ${delBorne(o, w.a)} con ${delBorne(o, w.b)}.`, m = o.prueba ? o.prueba(o, [...base, { a: w.a, b: w.b }], { ...correcto(o), cables: [] })[0] : null, etapa = (o.sol.find((s) => comp(s.a) === comp(w.a) || comp(s.b) === comp(w.b)) || { etapa: "fuerza" }).etapa;
      if (m) pon("mal", m.clave, etapa, t, m.pasa, m.punto, [i]); else pon("norma", "ajeno", etapa, t, "Hoy no cambia nada, pero ese cable no es parte del esquema y confunde a quien lo revise.", "RIC N°19, 6.2.2", [i]);
    });
    if (fallas && (montado || !faltan.length) && !cambios.size && !l.some((q) => q.tipo === "mal")) fallas.forEach((m) => pon("mal", m.clave, m.etapa || "mando", m.t, m.pasa, m.punto, montado ? ajenos : []));
    // Material
    const junta = new Map(), base = redes(o, [], []), raiz = (n) => { n = base(n); while (junta.has(n)) n = junta.get(n); return n; };
    cables.forEach((w, i) => {
      const [x, y] = [raiz(w.a), raiz(w.b)]; if (x === y) pon("norma", "sobra", "revision", `Hay un cable de más entre ${quien(o, comp(w.a))} y ${quien(o, comp(w.b))}.`, "No cambia nada hoy, pero al desconectar uno el otro mantiene la tensión.", "RIC N°19, 6.2.2", [i]); else junta.set(x, y);
      if (ajenos.includes(i) && !sirve) return; const s = o.sol.find((q) => par(q) === par(w) && o.red(q.a) === o.red(w.a)) || o.sol.find((q) => [q.a, q.b].some((z) => [w.a, w.b].includes(z))) || o.sol.find((q) => o.red(q.a) === o.red(w.a)); if (!s) return; const t = o.tramos[s.tramo], c = A.CABLES[w.c], rol = o.sol.filter((q) => o.red(q.a) === o.red(w.a)).map((q) => q.papel), quiere = rol.includes("PE") ? ["verde"] : rol.includes("N") ? ["blanco"] : esFase(s.papel) && s.tramo !== "mando" && !flexible(s) ? [FASES[FA.indexOf(s.papel)]] : FASES;
      if (!quiere.includes(w.k)) pon("norma", "color", s.etapa, `${t.nombre}: hay un conductor ${COLORES[w.k][0].toLowerCase()} que va en ${quiere.length > 1 ? "color de fase" : COLORES[quiere[0]][0].toLowerCase()}.`, "El próximo que abra ese gabinete creerá que es otro conductor.", "RIC N°04, 5.32", [i]);
      if (!c.metodos.includes(t.metodo || "A1") || (t.mojado && !c.metodos.includes("D1"))) pon("norma", "cable-lugar", s.etapa, `${t.nombre}: el ${c.nombre} no va ahí.`, "La humedad entra por las cajas y la aislación, sin cubierta, termina con una fuga.", "RIC N°04, tabla 4.2", [i]); if (o.reunion && !c.libre) pon("norma", "halogenos", s.etapa, `${t.nombre}: el ${c.nombre} tiene halógenos.`, "En un incendio su humo es tóxico y no deja ver la salida. Aquí se reúnen personas.", "RIC N°04, 5.5", [i]);
      const cap = capacidad(w.c, w.s, t.metodo); if (t.pide && s.papel !== "PE" && cap < t.pide) pon("norma", "capacidad", s.etapa, `${t.nombre}: el conductor soporta ${num(cap)} A y se piden ${num(t.pide)} A.`, t.pasa || "Se calienta sin que la protección abra.", t.punto || "RIC N°04, 6.2", [i]); else if (w.s < (s.papel === "PE" ? t.pe || t.smin || 0 : t.smin || 0) - 1e-9) pon("norma", s.papel === "PE" ? "tierra-menor" : "seccion-minima", s.etapa, `${t.nombre}: se piden ${num(s.papel === "PE" ? t.pe || t.smin : t.smin, 2)} mm² o más.`, s.papel === "PE" ? "En una falla puede cortarse antes de que abra la protección." : "Queda sin margen mecánico.", s.papel === "PE" ? "RIC N°06, 7.7" : t.puntoMin || "RIC N°04, 5.4", [i]);
    });
    if (o.extra) o.extra(ctx); if (e.sinRevisar) pon("norma", "sin-revisar", "revision", "Diste tensión sin revisar antes.", "La inspección va antes de alimentar: después, el error ya se nota con chispa.", "RIC N°19, 6.1"); if (e.graves) pon("grave", "con-tension", "prueba", "Tocaste el montaje con tensión.", "Falta grave: se corta, se bloquea y se comprueba que no hay tensión antes de meter las manos.", "RIC N°17, 6.3");
    const orden = ["grave", "mal", "norma", "falta"]; l.sort((x, y) => orden.indexOf(x.tipo) - orden.indexOf(y.tipo)); return { obs: l, pend: faltan, sinElegir: [], errores: l.filter((q) => q.tipo !== "falta"), calor: [...new Set(l.filter((q) => q.clave === "capacidad").flatMap((q) => q.refs))], culpables: [...new Set(l.filter((q) => q.tipo === "mal").flatMap((q) => q.refs))] };
  }
  const ajustesDe = (o, e) => Object.fromEntries(o.ajustes.map((x) => [x.id, { ...Object.fromEntries(x.campos.map((c) => [c.k, c.bien])), ...Object.fromEntries(Object.entries(e.ajustes[x.id] || {}).filter(([, v]) => v !== "")) }]));
  const puesto = (c, v) => (c.numero ? +v > 0 : c.si ? v !== undefined || !c.bien : v !== undefined && v !== "");

  /* ---------- Avance ---------- */

  function avance(o, e, r = revisar(o, e)) {
    const a = {}, cuenta = (k, x, y) => { a[k] = [(a[k] || [0, 0])[0] + x, (a[k] || [0, 0])[1] + y]; }; o.etapas.forEach(([k]) => cuenta(k, 0, 0)); o.sol.forEach((s) => cuenta(s.etapa, r.pend.includes(s) ? 0 : 1, 1)); o.ajustes.forEach((x) => { const c = x.campos; cuenta(x.etapa || "ajustes", c.filter((q) => puesto(q, (e.ajustes[x.id] || {})[q.k])).length, c.length); });
    a.revision = [e.revisada && !r.obs.some((q) => q.etapa !== "prueba") ? 1 : 0, 1]; a.prueba = [o.pasos.filter((p) => e.hechos[p.id]).length, o.pasos.length]; return { etapas: a, completa: !r.obs.length && a.revision[0] === 1 && a.prueba[0] === a.prueba[1] };
  }
  function siguiente(o, e, r = revisar(o, e)) {
    if (r.errores.length) return { tipo: "corregir", obs: r.errores[0] };
    for (const [etapa] of o.etapas) {
      const x = o.ajustes.find((q) => (q.etapa || "ajustes") === etapa && q.campos.some((c) => !puesto(c, (e.ajustes[q.id] || {})[c.k]))); if (x) return { tipo: "ajuste", etapa, x, bien: Object.fromEntries(x.campos.map((c) => [c.k, c.bien])) };
      const s = r.pend.find((z) => z.etapa === etapa); if (s) return { tipo: "cable", etapa, s, m: material(o, s), replica: null };
      if (etapa === "revision" && !e.revisada) return { tipo: "revisar", etapa }; if (etapa === "prueba") { const p = o.pasos.find((q) => !e.hechos[q.id]); if (p) return { tipo: "probar", etapa, p }; }
    } return { tipo: "listo" };
  }

  return { A, FA, VF, VOLT, COLORES, FASES, TIPOS, arma, redes, tensiones, capacidad, nuevo, material, correcto, revisar, avance, siguiente, ajustesDe, normaliza, nombre, quien, delBorne, papel, modulo, resta, esFase, minus, mayus, num, b };
})();
if (typeof module !== "undefined") module.exports = CalculoHojas;
