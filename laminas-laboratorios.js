/* Documentos de los laboratorios: las láminas A1 y el manual en PDF, iguales para todos los pliegos. Cada pliego entrega lo suyo (laminas-empalmes.js, laminas-ric02.js…):
     { motor, datos, titulo, archivo, pliego, pasos: { escena: { hacer | decide, monta, falla } }, planos: { escena: (caso, estado) => [láminas] }, unilineal(lab, e) => [bloques],
       cajaDe(lab): la caja que acompaña a un laboratorio de terreno, lugar(lab) => [[dato, valor]], ejemplo: { escena: [caso, estado] }, acta: { titulo, sub }, manual: { archivo, titulo, bajada } }
   Los planos van en metros, con Y hacia abajo. */
const LaminasLaboratorios = (() => {
  "use strict";

  const nodo = typeof module !== "undefined", q = (n, g) => (nodo ? require(n) : g()), A = q("./calculo-alimentadores.js", () => CalculoAlimentadores), U = q("./unilineal.js", () => Unilineal), X = q("./conexionado.js", () => Conexionado), Y = q("./simbolos.js", () => Simbolos), { H, num, puesto } = q("./calculo-laboratorios.js", () => CalculoLaboratorios);
  const m2 = (v) => `${num(v, 2)} m`, sec = (c, s) => A.nombreSeccion(c, s, false);

  /* ---------- Para dibujar planos ---------- */

  const capa = (L, c, f) => { const antes = L.capa; L.capa = c; f(); L.capa = antes; }, rect = (L, x0, y0, x1, y1) => L.contorno([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), achura = (L, x0, y0, x1, y1, paso) => { for (let d = paso; d < x1 - x0 + (y1 - y0); d += paso) { const a = Math.max(0, d - (y1 - y0)), b = Math.min(d, x1 - x0); L.linea(x0 + a, y0 + d - a, x0 + b, y0 + d - b); } }, suelo = (L, a, b, y = 0) => { capa(L, "BARRAS", () => L.linea(a, y, b, y)); };
  const REVISA = "Revisa. Si queda algo, verás qué provoca, pero no cuál es: eso lo buscas tú.";
  const BUSCA = ["Mira qué marca el medidor y qué dice la historia: son los síntomas.", "Sigue cada conductor de borne a borne. Tocar un cable corta la tensión.", "Borra el que está mal y tiéndelo donde va. No desarmes lo que funciona.", "Revisa también lo elegido en el panel: interruptor, aparatos y materiales.", REVISA];

  function crear(T0) {
  const { motor: E, datos: LB, planos: PLANOS, unilineal, cajaDe, lugar, ejemplo: EJEMPLO } = T0, PASOS = T0.pasos;
  const pasos = (lab) => { const p = PASOS[lab.escena]; return lab.modo === "falla" ? p.falla || BUSCA : p.hacer || p[lab.modo]; };

  /* ---------- Láminas ---------- */

  const valor = (lab, c, e) => { const v = E.esCaja(lab) ? (([a, k]) => (e.ajustes[a] || {})[k])(c.k.split(".")) : e[c.k]; return !puesto(v) ? "" : c.op ? (c.op.find(([x]) => String(x) === String(v)) || [0, ""])[1] : c.si ? (v ? "Sí" : "No") : c.u === "m" ? m2(+v) : c.u === "%" ? `${num(+v)} %` : num(+v, 2); };
  const datos = (lab, e) => ({ titulo: E.esCaja(lab) ? "Selección" : "Datos del montaje", letra: 2.2, cols: [["Dato", 92], ["Definido", 112]], filas: E.campos(lab).map((c) => [c.t, valor(lab, c, e)]) }), norma = (lab) => ({ titulo: "Exigencias", letra: 2.2, cols: [["Norma", 46], ["Exigencia", 158]], filas: LB.TEMAS[lab.tema].norma });
  const material = (w) => `${A.CABLES[w.c].nombre} ${sec(w.c, w.s)}, ${H.COLORES[w.k][0].toLowerCase()}`, PAPEL = { L1: "Fase L1", L2: "Fase L2", L3: "Fase L3", N: "Neutro", PE: "Tierra", M: "Medida" }, CAPA = Object.fromEntries(Object.entries(H.COLORES).map(([k, [, c]]) => [`COND_${k.toUpperCase()}`, [k === "blanco" ? "#8E9BB5" : k === "negro" ? "#000000" : c, 0.5]]));
  function conexionado(o, reales) { const op = { borne: (id) => { const n = o.bornes.get(id), a = o.porId.get(id.split(".")[0]); return [a.nombre, `${n.letrero || n.clave}${a.corta && /^[io]/.test(n.clave) ? (n.clave[0] === "i" ? " entrada" : " salida") : ""}`]; }, papel: (p) => PAPEL[p] || p }, c = X.comparar({ plan: o.sol.map((w) => ({ a: w.a, b: w.b, papel: w.papel, mat: material(H.material(o, w)) })), real: reales ? reales.map((w) => ({ a: w.a, b: w.b, papel: H.papel(o, w.a), mat: material(w) })) : null, internos: o.fijas }); return { tabla: X.tabla(c, op), hoja: X.hoja(c, op) }; }
  const acta = (lab, e) => [{ titulo: T0.acta.titulo, letra: 2.5, cols: [["N°", 12], ["Lugar", 60], ["Lo que se encontró", 220], ["Decisión", 36], ["Motivo", 92], ["Norma", 70]], filas: lab.caso.casos.map((c, i) => [i + 1, c.t, c.ve.join(" "), e[`d${i}`] === "si" ? E.ESCENAS[lab.escena].si : E.ESCENAS[lab.escena].no, (E.ESCENAS[lab.escena].motivos.find(([k]) => k === e[`m${i}`]) || [0, ""])[1], c.punto]) }];
  function proyecto(lab, e, fecha = "") {
    if (!E.listo(lab, e)) return { falta: "Resuelve el laboratorio y revísalo para bajar sus láminas." };
    const b = unilineal(lab, e), propia = E.esCaja(lab), o = propia ? E.hoja(lab) : lab.caso.casos ? null : E.hoja(cajaDe(lab)), c = o && conexionado(o, propia ? e.cables : null), T = LB.TEMAS[lab.tema], grande = b.some((z) => z.w > 480) && Boolean(PLANOS[lab.escena]), /* un unilineal muy ancho ocupa la lámina entera, y su simbología va con las tablas */ lado = [datos(lab, e), norma(lab)], planos = (PLANOS[lab.escena] ? PLANOS[lab.escena](lab.caso, e) : []).map((h, i) => ({ ...h, tablas: i ? [] : lado })); planos.forEach((h, i) => { if (i && !h.tablas.length) { h.todo = true; delete h.tablas; } });
    return { proyecto: `${T0.titulo}, laboratorio ${lab.n}: ${lab.t}`, destino: T.t, comuna: lab.lugar, archivo: `${T0.archivo}-${String(lab.n).padStart(2, "0")}-${lab.id}`, fecha, capas: { ...CAPA, ...U.CAPAS }, aviso: `Práctica del ${T0.pliego}. No reemplaza el proyecto ni la declaración ante la SEC.`, planilla: c ? [c.hoja] : [],
      hojas: [...planos, ...(b.length ? U.laminas(b, "Diagrama unilineal", "RIC N°18, 6.3.15 y anexo 18.5", grande ? {} : { tablas: [...(planos.length ? [] : lado), U.simbologia(b)] }) : []), ...(o ? [Y.lamina(o, H), { nombre: "Tabla de conexionado", sub: propia ? "Lo tendido contra lo que pide el plano" : "Para marcar cada conexión en terreno", flujo: [c.tabla, ...(grande ? [U.simbologia(b)] : [])] }] : [{ nombre: T0.acta.titulo, sub: T0.acta.sub, flujo: [...acta(lab, e), norma(lab)] }])] };
  }

  /* ---------- Manual en PDF ---------- */

  // Dibuja un plano o un unilineal en una figura de la hoja A4, con el mismo lápiz de las láminas
  function lapizA4(doc, k, px, py) {
    const TONO = { TIERRA: "#1E8449", COTAS: "#785A00", COINCIDE: "#1E7A3C", REVISAR: "#B3261E", NEUTRO: "#5A64BF", TABLAS: "#A0A0A0", EQUIPOS: "#5A5A5A" }, x = (v) => px + v * k, y = (v) => py + v * k, lista = (l, f) => l.forEach((p, i) => (i ? doc.lineTo(x(p[0]), y(p[1])) : doc.moveTo(x(p[0]), y(p[1])))) || f; const L = { capa: "SIMBOLOS" }, pon = () => { doc.setDrawColor(TONO[L.capa] || "#202020"); doc.setLineWidth(L.capa === "BARRAS" ? 0.5 : L.capa === "TABLAS" ? 0.1 : 0.22); doc.setLineDashPattern(L.capa === "LIMITE" ? [3, 1] : L.capa === "TIERRA" ? [1.4, 0.7] : [], 0); };
    const letra = (t, a, b, alto = 2.5, lado = "i") => { t = String(t).replace(/Ω/g, "ohm"); doc.setFont("helvetica", "normal"); doc.setFontSize(Math.max(5.2, alto * 2.5)); doc.setTextColor("#303030"); doc.text(t, x(a), y(b), { align: lado === "c" ? "center" : lado === "d" ? "right" : "left" }); };
    return Object.assign(L, { linea(a, b, c, d) { pon(); doc.line(x(a), y(b), x(c), y(d)); }, caja(a, b, w, h) { pon(); doc.rect(x(a - w / 2), y(b - h / 2), w * k, h * k); }, elipse(a, b, w, h) { pon(); doc.ellipse(x(a), y(b), (w * k) / 2, (h * k) / 2); }, disco(a, b, r) { doc.setFillColor("#202020"); doc.circle(x(a), y(b), Math.max(0.35, r * k), "F"); }, contorno(l) { pon(); lista(l); doc.close(); doc.stroke(); }, traza(l) { pon(); lista(l); doc.stroke(); }, lleno(l) { doc.setFillColor("#202020"); lista(l); doc.close(); doc.fill(); }, curva(...p) { pon(); const q = p.map(([a, b]) => [x(a), y(b)]); doc.moveTo(...q[0]); doc.curveTo(...q[1], ...q[2], ...q[3]); doc.stroke(); }, letra, nota: letra, globo(t, a, b, r = 3) { pon(); doc.circle(x(a), y(b), r * k); letra(t, a, b + r * 0.35, 2, "c"); },
      cota(x1, y1, x2, y2, lejos, t) { const g = Math.hypot(x2 - x1, y2 - y1) || 1, u = [(x2 - x1) / g, (y2 - y1) / g], f = (lejos * 0.42) / k, n = [u[1] * f, -u[0] * f], a = [x1 + n[0], y1 + n[1]], b = [x2 + n[0], y2 + n[1]], antes = L.capa; L.capa = "COTAS"; L.linea(...a, ...b); [[x1, y1, a], [x2, y2, b]].forEach(([p, q, z]) => { if (lejos) L.linea(p, q, ...z); doc.line(x(z[0]) - 0.6, y(z[1]) + 0.6, x(z[0]) + 0.6, y(z[1]) - 0.6); }); L.capa = antes; const v = t || `${num(g, 2)} m`, vertical = Math.abs(u[1]) > 0.5; doc.setFontSize(6); doc.setTextColor("#785A00"); doc.text(v, x((a[0] + b[0]) / 2) + (vertical ? 0.8 : 0), y((a[1] + b[1]) / 2) - (vertical ? 0 : 0.7), { align: vertical ? "left" : "center" }); } });
  }
  // Mide un dibujo sin pintarlo
  function mide(f) { const xs = [], ys = [], p = (a, b) => { xs.push(a); ys.push(b); }, L = { capa: "", linea(a, b, c, d) { p(a, b); p(c, d); }, caja(a, b, w, h) { p(a - w / 2, b - h / 2); p(a + w / 2, b + h / 2); }, elipse(a, b, w, h) { L.caja(a, b, w, h); }, disco: p, contorno(l) { l.forEach((z) => p(...z)); }, curva(...l) { l.forEach((z) => p(...z)); }, letra(t, a, b) { p(a, b); }, cota(a, b, c, d) { p(a, b); p(c, d); }, globo(t, a, b) { p(a, b); } }; L.traza = L.lleno = L.contorno; L.nota = L.letra; f(L); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  function figura(d, hoja, pie, tope = 92) { const [a, b, c, z] = hoja.limites || mide(hoja.dibujar), k = Math.min(146 / (c - a), (tope - 12) / (z - b), hoja.escala ? 60 : 0.62), alto = (z - b) * k + 12; d.figura(alto, (doc, x, y, w) => { hoja.dibujar(lapizA4(doc, k, x + w / 2 - ((a + c) / 2) * k, y + 6 - b * k)); doc.setLineDashPattern([], 0); }, pie); }
  const respuesta = (lab) => { const s = E.solucion(lab), l = E.campos(lab).map((c) => [c.t, valor(lab, c, s)]); return l; };
  // En los de falla: lo elegido y lo conectado, tal como se encontró
  function asiEstaba(d, l) {
    const e = E.inicio(l), s = E.medidor(l, e); if (s) d.texto(`Al llegar, el medidor registra ${num(s.registra, 0)} % de lo que se consume.`); d.tabla("Así se encontró", [["Dato", 64], ["Está así", 60], ["Tu corrección", 46]], E.campos(l).map((x) => [x.t, valor(l, x, e), ""])); if (!E.esCaja(l)) return; const o = E.hoja(l), n = conexionado(o, e.cables).hoja.filas.filter((f) => f[8] !== "").sort((a, b) => `${a[1]}${a[2]}`.localeCompare(`${b[1]}${b[2]}`, "es", { numeric: true })); // en ese orden no se delata cuál está mal
   
    d.tabla("Cables, tal como están", [["N°", 10, true], ["Desde", 42], ["Borne", 24], ["Hasta", 42], ["Borne", 24], ["¿Va ahí?", 28]], n.map((f, i) => [i + 1, f[1], f[2], f[3], f[4], ""]));
  }
  function manual({ bajar = true } = {}) {
    const d = Memoria.documento(T0.manual.titulo, T0.manual.bajada); d.texto("Este manual acompaña a los laboratorios en 3D. Sirve para llevarlo a la obra: cada tema trae la norma con su punto, lo que hay que llevar y una lista para marcar en terreno. Las respuestas están al final, para que no se te crucen antes."); d.texto("Cada tema tiene tres laboratorios: en el primero decides, en el segundo montas y en el tercero encuentras la falla que dejó otro."); d.reservarIndice(); const tabla = d.tabla; d.tabla = (t, cols, filas) => tabla(t, cols, filas.map((f) => f.map((x) => String(x).replace(/Ω/g, "ohm")))); // la letra de las tablas no trae omega
    LB.TEMAS.forEach((t, i) => {
      d.capitulo(t.t); d.texto(`${t.d}.`, { gris: 90 }); d.seccion("Lo que pide la norma"); d.tabla(`Exigencias. ${t.t}`, [["Norma", 44], ["Exigencia", 126]], t.norma);
      const g = EJEMPLO[LB.deTema(i)[0].escena]; if (g) { const p = PLANOS[LB.deTema(i)[0].escena](...g)[0]; figura(d, p, `${p.nombre}. Un ejemplo resuelto, distinto de los laboratorios.`); } else { const l = LB.deTema(i)[1], b = unilineal(l, E.solucion(l))[0]; figura(d, { limites: [0, 0, b.w, b.h], dibujar: (L) => b.dibujar(L, 0, 0) }, `Diagrama unilineal del laboratorio ${l.n}.`, 118); }
      d.seccion("Qué llevar"); t.materiales.forEach((m) => d.punto(m)); d.cierre();
      LB.deTema(i).forEach((l) => { d.seccion(`Laboratorio ${l.n}. ${l.t}`); d.texto(`${l.lugar}. ${l.historia}`); d.texto(l.objetivo); const dado = [...lugar(l), ...(l.modo === "falla" ? [] : E.campos(l).filter((x) => (E.esCaja(l) ? l.modo === "monta" : l.inicio && puesto(l.inicio[x.k]))).map((x) => [x.t, valor(l, x, E.inicio(l))]))]; if (dado.length) d.tabla("Lo que se sabe", [["Dato", 74], ["Valor", 96]], dado); d.sub("Paso a paso"); pasos(l).forEach((p) => d.punto(p)); d.cierre(); if (l.modo === "falla" && !l.caso.casos) asiEstaba(d, l); const c = E.campos(l).filter((x) => !(l.inicio && puesto(l.inicio[x.k]) && l.modo !== "falla")); if ((!E.esCaja(l) && l.modo !== "falla") || l.modo === "decide" || l.caso.casos) d.tabla("Anota tu respuesta", [["Dato", 74], ["Tu respuesta", 96]], c.map((x) => [x.t, ""])); if (l.caso.casos) l.caso.casos.forEach((z, j) => d.punto(`${j + 1}. ${z.t}: ${z.ve.join(" ")}`)); });
      d.seccion("Para marcar en terreno"); t.terreno.forEach((x) => d.casilla(x, "", "", false));
    });
    d.capitulo("Respuestas"); LB.LISTA.forEach((l) => { d.seccion(`Laboratorio ${l.n}. ${l.t}`); if (PLANOS[l.escena]) { const p = PLANOS[l.escena](l.caso, E.solucion(l))[0]; figura(d, p, `${p.nombre}. Laboratorio ${l.n}, resuelto.`, 80); } if (l.modo === "falla" && !l.caso.casos) { E.revisar(l, E.inicio(l)).filter((x) => x.tipo !== "falta" || x.clave === "sin-tierra").forEach((x) => d.punto(`${x.t} ${x.pasa} ${x.punto}.`)); d.cierre(); } if (!E.esCaja(l) || l.modo !== "monta") d.tabla("Respuesta", [["Dato", 74], ["Va así", 96]], respuesta(l)); if (E.esCaja(l) && l.modo === "monta") { const o = E.hoja(l), n = conexionado(o, null).hoja; d.tabla("Conexiones", [["Desde", 48], ["Borne", 26], ["Hasta", 48], ["Borne", 26], ["Función", 22]], n.filas.map((f) => [f[1], f[2], f[3], f[4], f[5]])); } d.texto(l.cierre); });
    d.indice((n, t) => !n || (/Laboratorio/.test(t) && !t.startsWith(`${LB.TEMAS.length + 1}.`))); if (bajar) d.bajar(T0.manual.archivo); return d;
  }

  return { pasos, proyecto: (lab, e) => proyecto(lab, e, nodo ? "30-12-2026" : Laminas.hoy()), PLANOS, unilineal, conexionado, cajaDe, lugar, manual, archivoManual: T0.manual.archivo, respuesta };
  }

  return { crear, REVISA, capa, rect, achura, suelo, sec, m2 };
})();
if (typeof module !== "undefined") module.exports = LaminasLaboratorios;
