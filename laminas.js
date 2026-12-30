/* Láminas A1 de un proyecto terminado, en PDF y DXF, con el formato del RIC N°18: márgenes (anexo 18.1), rotulación (18.2) y tablas (18.4).
   Un lápiz graba los mismos trazos que se ven en pantalla (dibujarPlano, en plano-equipos.js) y de ahí salen los dos archivos: el PDF con
   jsPDF y el DXF con ezdxf (laminas-motor.js y laminas.py). Desde aquí todo va en milímetros de papel, con Y hacia abajo. */
const Laminas = (() => {
  "use strict";

  const RAIZ = typeof document !== "undefined" && document.currentScript ? new URL(".", document.currentScript.src).href : ""; // Subestaciones lo carga desde su carpeta
  const ANCHO = 841, ALTO = 594, X0 = 30, Y0 = 10, X1 = 831, Y1 = 584, BORDE = 3; // 30 mm a la izquierda para archivar y 10 en los demás lados
  const YF = Y1 - 80, XR = X1 - 110, XT = XR - 110, XC = XT - 80, BANDA = Y0 + 32, XM = X1 - 60, COLUMNA = X1 - 210; // franja de 80 mm: croquis, timbre y rotulación; arriba, el título y las modificaciones
  const JUNTO = [X0 + 5, Y0 + 5, COLUMNA - X0 - 10, YF - Y0 - 10], TODO = [X0 + 5, BANDA + 3, X1 - X0 - 10, YF - BANDA - 8], UTIL = X1 - COLUMNA - 2 * BORDE, TOPE = YF - 6;
  const LETRA = 2.5, CHICA = 1.8, ESCALA = 0.6, ESCALAS = [20, 50, 100, 200, 500, 1000, 2000]; // alturas de mayúscula, mm por unidad del simulador en los casos chicos, y escalas del punto 6.3.11
  const CREDITO = "Autor: Andres Barbudo Rodriguez - Snocomm", AVISO = "Ejercicio de simulador. No reemplaza el proyecto ni la declaración ante la SEC.";
  // Capa: [color, grosor en mm, tipo de línea]. Los conductores los agrega cada simulador
  const CAPAS = {
    MARCO: ["#000000", 0.5], REFERENCIAS: ["#7A7A7A", 0.18], TABLAS: ["#7A7A7A", 0.18], TEXTOS: ["#000000", 0.18], EQUIPOS: ["#5A5A5A", 0.25], SIMBOLOS: ["#000000", 0.35], BORNES: ["#785A00", 0.25], NUMEROS: ["#785A00", 0.18],
    BARRAS: ["#000000", 1], TABLEROS: ["#000000", 0.25], NEUTRO: ["#5A64BF", 0.25, "EJE"], TIERRA: ["#1E8449", 0.35, "TRAZOS"], COTAS: ["#785A00", 0.18], COINCIDE: ["#1E7A3C", 0.18], REVISAR: ["#B3261E", 0.18], EQUIVALE: ["#8A5A00", 0.18],
  };
  CAPAS.LIMITE = ["#000000", 0.25, "LIMITE"];
  const TRAMAS = { TRAZOS: [3, 1.5], EJE: [8, 1.5, 1.5, 1.5], LIMITE: [12, 4] };

  /* ---------- Letra: Arial en el DXF y Helvetica en el PDF, que miden lo mismo ---------- */

  let regla = null;
  const puntos = (alto) => alto / 0.716 / 0.3528, simple = (t) => String(t).replace(/−/g, "-").replace(/Ω/g, "ohm").replace(/Δ/g, "D").replace(/[≤≥]/g, (c) => (c === "≤" ? "<=" : ">="));
  const mide = (t, alto) => { regla.setFont("helvetica", "normal"); regla.setFontSize(puntos(alto)); return regla.getTextWidth(simple(t)); };
  // Lado: i, c o d. Con ancho, el texto que no cabe se angosta
  const texto = (z, capa, t, x, y, alto, lado = "i", ancho = 0) => { t = String(t ?? ""); if (!t) return; const w = ancho ? mide(t, alto) : 0; z.push(["texto", capa, t, x, y, alto, lado, w > ancho ? Math.max(0.5, ancho / w) : 1]); };
  function partir(t, alto, ancho) { const l = []; String(t ?? "").split("\n").forEach((r) => { let nuevo = true; r.split(" ").forEach((p) => { const u = l[l.length - 1]; if (!nuevo && mide(`${u} ${p}`, alto) <= ancho) l[l.length - 1] = `${u} ${p}`; else l.push(p); nuevo = false; }); }); return l; }

  /* ---------- El plano ---------- */

  // Graba en unidades del simulador, o en metros si la lámina va a escala. h.dibujar(lápiz) es dibujarPlano, y h.capa(cable) dice a qué capa va cada
  // conductor. Con lápiz.capa los símbolos van a otra capa; traza() es un conductor sin número; nota(), un texto que parte en ese punto, y letra(),
  // uno con su altura en mm de papel; globo(), un número en un círculo. bloque() es un equipo: en el DXF queda como bloque, con sus datos como atributos
  function grabar(h) {
    const z = [], c = (...a) => z.push(a);
    const L = {
      capa: "SIMBOLOS", traza: (l) => c("traza", L.capa, l), nota: (t, x, y, s) => t && c("nota", "TEXTOS", String(t), x, y, s), letra: (t, x, y, alto, lado = "i", capa = "TEXTOS") => t && c("letra", capa, String(t), x, y, alto, lado),
      linea: (a, b, d, e) => c("linea", L.capa, a, b, d, e), caja: (x, y, w, a) => c("caja", L.capa, x, y, w, a), cuerpo: (x, y, w, a) => c("caja", "EQUIPOS", x, y, w, a), elipse: (x, y, w, a) => c("elipse", L.capa, x, y, w / 2, a / 2), disco: (x, y, r) => c("disco", L.capa, x, y, r), lleno: (l) => c("lleno", L.capa, l), contorno: (l) => c("contorno", L.capa, l),
      curva: (...p) => c("curva", L.capa, ...p), texto: (t, x, y, s, ancho) => t && c("rotulo", "TEXTOS", String(t), x, y, s, ancho), borne: (n) => c("elipse", "BORNES", n.x, n.y, 7, 7), cable: (w, l) => c("camino", h.capa(w), l, w),
      globo: (t, x, y, r = 3, capa = "NUMEROS") => c("globo", capa, String(t), x, y, r), cota: (x1, y1, x2, y2, lejos, t = "") => c("cota", "COTAS", x1, y1, x2, y2, lejos, t), bloque: (nombre, x, y, datos, f) => { const b = grabar({ ...h, dibujar: (l) => { l.capa = L.capa; f(l); } }); c("bloque", "EQUIPOS", nombre, x, y, datos, b); },
    };
    h.dibujar(L); return z;
  }
  // Un nombre largo va en dos líneas, o en tres si no alcanza, sin salir del espacio libre entre el símbolo y los bornes
  function rotulo(z, t, x, y, k, s, ancho) {
    let alto = Math.max(CHICA, s * k * 0.72), l = [t]; const w = ancho ? ancho * k : 0, cabe = (n) => l.length <= n && l.every((q) => mide(q, alto) <= w);
    if (w) { l = partir(t, alto, w); while (!cabe(2) && alto > CHICA) { alto = Math.max(CHICA, alto * 0.94); l = partir(t, alto, w); } if (l.length > 3) l = [l[0], l[1], l.slice(2).join(" ")]; }
    const paso = alto * (l.length > 2 ? 1.25 : 1.45), fin = y + alto / 2 + (l.length > 2 ? paso : l.length > 1 ? alto * 0.55 : 0); l.forEach((q, i) => texto(z, "TEXTOS", q, x, fin - (l.length - 1 - i) * paso, alto, "c", w));
  }
  const limites = (g, dx = 0, dy = 0) => {
    const xs = [], ys = [], entra = (x, y) => { xs.push(x + dx); ys.push(y + dy); };
    g.forEach(([q, , ...t]) => {
      if (q === "caja") { entra(t[0] - t[2] / 2, t[1] - t[3] / 2); entra(t[0] + t[2] / 2, t[1] + t[3] / 2); } else if (q === "elipse") { entra(t[0] - t[2], t[1] - t[3]); entra(t[0] + t[2], t[1] + t[3]); } else if (q === "disco") { entra(t[0] - t[2], t[1] - t[2]); entra(t[0] + t[2], t[1] + t[2]); }
      else if (["camino", "traza", "lleno", "contorno"].includes(q)) t[0].forEach((p) => entra(...p)); else if (q === "linea" || q === "cota") { entra(t[0], t[1]); entra(t[2], t[3]); } else if (q === "curva") t.forEach((p) => entra(...p)); else if (q === "bloque") { const b = limites(t[4], t[1] + dx, t[2] + dy); xs.push(b[0], b[2]); ys.push(b[1], b[3]); } else entra(t[1], t[2]);
    });
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  // Con h.escala la lámina va en metros: "auto" elige la mayor que cabe. Con h.mm, un esquema en sus propias unidades, y mm es lo más que puede medir cada una.
  // h.aire es lo que se deja alrededor, en mm, para cotas y letras. h.limites = [x1, y1, x2, y2] reemplaza a lo que se mide del dibujo
  function plano(h) {
    const g = grabar(h), [a, b, c, d] = h.limites || limites(g), ventana = h.todo ? TODO : JUNTO, [vx, vy, vw, vh] = ventana, aire = h.aire || 0;
    let N = 1, k = Math.min(ESCALA, vw / (c - a), vh / (d - b)); if (h.escala) { const l = h.escalas || ESCALAS; N = h.escala === "auto" ? l.find((n) => ((c - a) * 1000) / n <= vw - 2 * aire && ((d - b) * 1000) / n <= vh - 2 * aire) || l[l.length - 1] : h.escala; k = 1000 / N; } else if (h.mm) k = Math.min(h.mm, (vw - 2 * aire) / (c - a), (vh - 2 * aire) / (d - b));
    const ox = vx + vw / 2, oy = vy + vh / 2, x = (v) => ox + (v - (a + c) / 2) * k, y = (v) => oy + (v - (b + d) / 2) * k, numeros = new Map(); let n = 0;
    const pasa = (l, X, Y) => {
      const z = [], p = ([u, v]) => [X(u), Y(v)];
      l.forEach(([q, capa, ...t]) => {
        if (q === "linea") z.push([q, capa, X(t[0]), Y(t[1]), X(t[2]), Y(t[3])]); else if (q === "elipse") z.push([q, capa, X(t[0]), Y(t[1]), t[2] * k, t[3] * k]); else if (q === "disco") z.push([q, capa, X(t[0]), Y(t[1]), t[2] * k]); else if (q === "curva") z.push([q, capa, ...t.map(p)]); else if (q === "traza") z.push(["camino", capa, t[0].map(p), false]);
        else if (q === "contorno") z.push(["camino", capa, t[0].map(p), true]); else if (q === "lleno") z.push([q, capa, t[0].map(p)]); else if (q === "rotulo") rotulo(z, t[0], X(t[1]), Y(t[2]), k, t[3], t[4]); else if (q === "letra") texto(z, capa, t[0], X(t[1]), Y(t[2]), t[3], t[4]); else if (q === "globo") { z.push(["elipse", capa, X(t[1]), Y(t[2]), t[3], t[3]]); texto(z, capa, t[0], X(t[1]), Y(t[2]) + t[3] * 0.36, t[3] * 0.75, "c", t[3] * 1.7); } else if (q === "nota") { const alto = Math.max(CHICA, t[3] * k * 0.72); texto(z, capa, t[0], X(t[1]), Y(t[2]) + alto / 2, alto); }
        else if (q === "caja") { const [m, r, w, u] = t; z.push(["camino", capa, [[m - w / 2, r - u / 2], [m + w / 2, r - u / 2], [m + w / 2, r + u / 2], [m - w / 2, r + u / 2]].map(p), true]); }
        else if (q === "cota") { const [x1, y1, x2, y2, lejos, s] = t, largo = Math.hypot(x2 - x1, y2 - y1); z.push([q, capa, X(x1), Y(y1), X(x2), Y(y2), lejos, s || largo.toFixed(2).replace(".", ","), Boolean(s)]); } else if (q === "bloque") z.push([q, capa, t[0], X(t[1]), Y(t[2]), t[3], pasa(t[4], (v) => v * k, (v) => v * k)]);
        else { n += 1; const r = t[0].map(p); z.push([q, capa, r, false]); [r, [...r].reverse()].forEach((ruta) => { const [e, s] = ruta; const id = `${e[0].toFixed(1)} ${e[1].toFixed(1)}`; if (!numeros.has(id)) numeros.set(id, { e, s: Math.sign(s[1] - e[1]) || 1, l: [], der: ((ruta.find((v) => Math.abs(v[0] - e[0]) > 0.5) || e)[0] - e[0]) <= 0 }); numeros.get(id).l.push(n); }); }
      });
      return z;
    };
    const z = pasa(g, x, y);
    // El número de cada conductor va junto a sus dos extremos, al lado contrario de donde dobla, y es el mismo de la tabla
    numeros.forEach(({ e, s, l, der }) => { const m = 7 * k + 0.7; l.forEach((v, i) => texto(z, "NUMEROS", v, e[0] + (der ? 0.7 : -0.7), e[1] + s * (m + i * (CHICA + 0.6)) + (s > 0 ? CHICA : 0), CHICA, der ? "i" : "d")); });
    return { z, N, ventana };
  }

  /* ---------- Tablas ---------- */

  // Tabla con rejilla: { titulo, cols: [[nombre, ancho en mm, alineada a la derecha, grupo]], filas, letra, alto }. Una celda es un texto, { t, capa } o { dibujo: (lápiz) => … },
  // con el lápiz en mm y el origen al centro. Una fila { ancha: "texto" } ocupa todo el ancho. Escribe lo que cabe hasta el tope y devuelve lo que falta
  const anchoDe = (t) => t.cols.reduce((x, c) => x + c[1], 0);
  function tabla(z, t, x, y, tope) {
    const alto = t.letra || LETRA, paso = alto * 1.42, minimo = t.alto || 0, w = anchoDe(t), grupos = t.cols.some((c) => c[3]), raya = (a, b, c, d) => z.push(["linea", "TABLAS", a, b, c, d]), xs = t.cols.reduce((l, c) => [...l, l[l.length - 1] + c[1]], [x]);
    const parte = (c, i, centro) => { if (c && c.dibujo) return c; const s = String((c && typeof c === "object" ? c.t : c) ?? ""), an = t.cols[i][1] - 2; return { l: mide(s, alto) * 0.8 <= an && !s.includes("\n") ? [s] : partir(s, alto, an), capa: (c && c.capa) || "TEXTOS", centro }; };
    const altoFila = (l) => Math.max(minimo, ...l.map((c) => (c.l ? c.l.length * paso + 1.3 : minimo || 8)));
    const escribe = (l, y0, h) => l.forEach((c, i) => { const [, an, d] = t.cols[i], u = xs[i]; if (c.dibujo) { const b = grabar({ dibujar: c.dibujo }); z.push(...enPapel(b, u + an / 2, y0 + h / 2)); return; } const y1 = y0 + (h - c.l.length * paso) / 2 + paso - alto * 0.21; c.l.forEach((r, j) => texto(z, c.capa, r, c.centro ? u + an / 2 : d ? u + an - 1 : u + 1, y1 + j * paso, alto, c.centro ? "c" : d ? "d" : "i", an - 2)); });
    const cab = t.cols.map((c, i) => parte(c[0], i, true)), hc = altoFila(cab), hg = grupos ? paso + 1.6 : 0, y0 = y, primera = t.filas[0] && !t.filas[0].ancha ? altoFila(t.filas[0].map((c, i) => parte(c, i))) : paso + 1.3;
    if (y + 7.5 + hg + hc + primera > tope) return { y, resto: t, nada: true };
    texto(z, "TEXTOS", `${t.titulo}${t.sigue ? " (continuación)" : ""}`, x + w / 2, y + 5, 3.2, "c", w - 4); y += 7.5; raya(x, y0, x + w, y0); raya(x, y, x + w, y); const yc = y;
    if (grupos) { for (let i = 0; i < t.cols.length; i++) { const g = t.cols[i][3]; if (!g) continue; let j = i; while (j + 1 < t.cols.length && t.cols[j + 1][3] === g) j++; texto(z, "TEXTOS", g, (xs[i] + xs[j + 1]) / 2, y + paso + 0.4, alto, "c", xs[j + 1] - xs[i] - 2); raya(xs[i], y + hg, xs[j + 1], y + hg); i = j; } }
    cab.forEach((c, i) => { const g = t.cols[i][3]; const l = t.cols.map((_, j) => (j === i ? c : { l: [], capa: "TEXTOS" })); escribe(l, g ? y + hg : y, g ? hc : hg + hc); }); y += hg + hc; raya(x, y, x + w, y);
    const cortes = [], filas = [...t.filas]; // las filas anchas no llevan rayas verticales
    while (filas.length) {
      const f = filas[0]; if (f.ancha) { const l = partir(f.ancha, alto, w - 4), h = l.length * paso + 1.3; if (y + h > tope) break; l.forEach((r, j) => texto(z, f.capa || "TEXTOS", r, x + 1.5, y + 0.65 + paso * (j + 1) - alto * 0.21, alto, "i", w - 3)); cortes.push([y, y + h]); y += h; } else { const l = f.map((c, i) => parte(c, i)), h = altoFila(l); if (y + h > tope) break; escribe(l, y, h); y += h; }
      raya(x, y, x + w, y); filas.shift();
    }
    xs.forEach((u, i) => { const orilla = i === 0 || i === xs.length - 1; let desde = orilla ? y0 : grupos && t.cols[i - 1][3] && t.cols[i - 1][3] === t.cols[i][3] ? yc + hg : yc; if (!orilla) cortes.forEach(([p, q]) => { if (p > desde) raya(u, desde, u, p); desde = q; }); if (y > desde) raya(u, desde, u, y); });
    return { y, resto: filas.length ? { ...t, filas, sigue: true } : null };
  }
  const enPapel = (g, ox, oy) => g.map(([q, capa, ...t]) => { const p = ([u, v]) => [ox + u, oy + v]; return q === "caja" ? ["camino", capa, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => p([t[0] + (i * t[2]) / 2, t[1] + (j * t[3]) / 2])), true] : q === "traza" ? ["camino", capa, t[0].map(p), false] : q === "contorno" ? ["camino", capa, t[0].map(p), true] : q === "lleno" ? [q, capa, t[0].map(p)] : q === "curva" ? [q, capa, ...t.map(p)] : q === "linea" ? [q, capa, ox + t[0], oy + t[1], ox + t[2], oy + t[3]] : q === "letra" ? ["texto", capa, t[0], ox + t[1], oy + t[2], t[3], t[4], 1] : [q, capa, ox + t[0], oy + t[1], ...t.slice(2)]; });
  function columna(z, tablas, x, y, tope) {
    const resto = [...tablas]; while (resto.length) { const r = tabla(z, resto[0], x, y, tope); if (r.resto) { resto[0] = r.resto; return resto; } resto.shift(); y = r.y + 7; } return resto;
  }

  /* ---------- Formato de la lámina: anexos 18.1 y 18.2 ---------- */

  function marco(z, d, h, i, n, N) {
    const raya = (a, b, c, e, capa = "MARCO") => z.push(["linea", capa, a, b, c, e]), pon = (t, x, y, alto = 2, lado = "i", ancho = 0) => texto(z, "TEXTOS", t, x, y, alto, lado, ancho);
    z.push(["camino", "MARCO", [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], true]); raya(X0, YF, X1, YF); [XC, XT, XR].forEach((x) => raya(x, YF, x, Y1));
    // Referencias del borde: números a lo ancho, letras a lo alto, y las marcas de centrado
    for (let j = 0; j < 8; j++) { const w = (X1 - X0) / 8, x = X0 + j * w; [[Y0, -1], [Y1, 1]].forEach(([y, s]) => { if (j) raya(x, y, x, y + s * 5, "REFERENCIAS"); texto(z, "REFERENCIAS", j + 1, x + w / 2, y + s * 2.5 + 1.2, 2.5, "c"); }); }
    for (let j = 0; j < 6; j++) { const a = (Y1 - Y0) / 6, y = Y0 + j * a; [[X0, -1], [X1, 1]].forEach(([x, s]) => { if (j) raya(x, y, x + s * 5, y, "REFERENCIAS"); texto(z, "REFERENCIAS", "ABCDEF"[j], x + s * 2.5, y + a / 2 + 1.2, 2.5, "c"); }); }
    [[(X0 + X1) / 2, Y0, 0, -1], [(X0 + X1) / 2, Y1, 0, 1], [X0, (Y0 + Y1) / 2, -1, 0], [X1, (Y0 + Y1) / 2, 1, 0]].forEach(([x, y, p, q]) => raya(x, y, x + p * 8, y + q * 8));
    // Modificaciones
    raya(XM, Y0, XM, BANDA); raya(XM, BANDA, X1, BANDA); pon("MODIFICACIONES", (XM + X1) / 2, Y0 + 5, 2.5, "c"); [Y0 + 7.5, Y0 + 13.5, Y0 + 19.7, Y0 + 25.9].forEach((y) => raya(XM, y, X1, y, "TABLAS")); [XM + 8, XM + 26].forEach((x) => raya(x, Y0 + 7.5, x, BANDA, "TABLAS")); [["N°", XM + 4], ["FECHA", XM + 17], ["DETALLE", XM + 43]].forEach(([t, x]) => pon(t, x, Y0 + 11.8, 2, "c"));
    // Título de la lámina, junto a las modificaciones
    const xt = h.todo ? X0 + 5 : COLUMNA + BORDE, wt = XM - xt - 4, l = partir(h.nombre, 5, wt).slice(0, 3); let y = Y0 + 9; l.forEach((t) => { pon(t, xt, y, 5, "i", wt); y += 7.2; }); partir(h.sub || "", 2.5, wt).slice(0, l.length > 2 ? 1 : 3).forEach((t) => { pon(t, xt, y - 1.2, 2.5, "i", wt); y += 3.8; });
    if (!h.todo) raya(COLUMNA, Y0, COLUMNA, YF);
    // Franja: espacio para un cuadro, croquis de ubicación, timbre y rotulación
    if (h.franja) tabla(z, h.franja, X0 + 4, YF + 3, Y1 - 8); pon(CREDITO, X0 + 4, Y1 - 2, 2); pon(d.aviso || AVISO, X0 + 78, Y1 - 2, 2, "i", XC - X0 - 82); pon("CROQUIS DE UBICACIÓN", (XC + XT) / 2, YF + 5, 2.5, "c"); pon("TIMBRE DE INSCRIPCIÓN", (XT + XR) / 2, YF + 5, 2.5, "c");
    partir(d.croquis || "Ejercicio sin ubicación real. En un proyecto van aquí las calles que delimitan la manzana, y en la primera lámina, las coordenadas UTM o WGS84.", 2.5, 70).forEach((t, j) => pon(t, (XC + XT) / 2, YF + 30 + j * 4, 2.5, "c"));
    const xm = XR + 55, cara = (x) => x + 3; partir(d.proyecto, 4.5, 102).slice(0, 3).forEach((t, j, q) => pon(t, xm, YF + 14.6 - (q.length - 1) * 3.4 + j * 6.8, 4.5, "c", 104)); raya(XR, YF + 25, X1, YF + 25); raya(xm, YF + 25, xm, Y1); raya(XR, YF + 45, X1, YF + 45);
    pon(`COMUNA: ${d.comuna || ""}`, cara(XR), YF + 30.5, 2.5, "i", 50); pon(`CALLE: ${d.calle || ""}`, cara(XR), YF + 36.5, 2.5, "i", 50); pon(d.destino ? `DESTINO: ${d.destino}` : "", cara(XR), YF + 42.3, 2.5, "i", 50);
    [31.7, 38.4].forEach((v) => raya(xm, YF + v, X1, YF + v)); raya(xm + 27.5, YF + 31.7, xm + 27.5, YF + 38.4); pon(`LÁMINA ${i} DE ${n}`, cara(xm), YF + 29.6, 2.5); pon(`ESCALA: ${N > 1 ? `1:${N}` : "S/E"}`, cara(xm), YF + 36.2, 2.5, "i", 23); pon(`FECHA: ${d.fecha}`, xm + 29, YF + 36.2, 2.5, "i", 25); pon(h.nombre, cara(xm), YF + 43, 2.5, "i", 50);
    pon("ACEPTACIÓN PROPIETARIO", XR + 27.5, YF + 49.5, 2.5, "c"); pon("INSTALADOR", xm + 27.5, YF + 49.5, 2.5, "c"); [XR, xm].forEach((x) => { raya(x + 8, YF + 66, x + 47, YF + 66, "TABLAS"); pon("FIRMA", x + 27.5, YF + 65, 2, "c"); }); pon("RUT:", XR + 8, YF + 70, 2.5); ["LICENCIA O TÍTULO:", "DOMICILIO COMERCIAL:", "TELÉFONO:"].forEach((t, j) => pon(t, xm + 8, YF + 69.6 + j * 3.6, 2));
  }

  // La lista de láminas de un plano a lámina completa va en la franja, en columnas. Si no cabe, se queda en la lista para las últimas láminas
  function enFranja(z, lista) {
    const n = lista[0].filas.length > 34 ? 4 : 3, an = (XC - X0 - 8 - (n - 1) * 5) / n, prueba = []; let t = { ...lista[0], cols: [["N°", 16], ["Contenido", an - 16]], letra: 2 }; for (let c = 0; c < n && t; c++) t = tabla(prueba, t, X0 + 4 + c * (an + 5), YF + 3, Y1 - 6).resto; if (!t) { z.push(...prueba); lista.shift(); }
  }

  // d: { proyecto, destino, comuna, fecha, hojas }. Una hoja es { nombre, sub, dibujar, capa, tablas } con sus tablas al lado; con todo, el plano ocupa la lámina y sus
  // tablas van al final; con flujo, la lámina es de tablas anchas y sigue en las que haga falta. Lo que no cabe va en las últimas láminas
  function componer(d) {
    const planos = d.hojas.map((h) => (h.dibujar ? plano(h) : null)); let donde = [], sigue = [], total = 0, antes, l;
    const pasada = () => {
      const s = [], ahora = [], pendiente = [], indice = d.hojas.length > 1 || total > 1 ? [{ titulo: "Láminas del proyecto", cols: [["N°", 14], ["Contenido", 190]], filas: [...d.hojas.map((h, j) => [donde[j] || "", h.nombre]), ...(sigue.fin ? [[sigue.fin, "Tablas que siguen"]] : [])] }] : [];
      d.hojas.forEach((h, i) => {
        ahora[i] = String(s.length + 1); const lista = i ? [] : [...indice];
        if (h.flujo) { for (let r = [...lista, ...h.flujo], a = s.length; r.length;) { const z = [], w = Math.max(...r.map(anchoDe)), n = Math.max(1, Math.floor((X1 - X0 - 6) / (w + 4))), hueco = (X1 - X0 - n * w) / (n + 1); for (let c = 0; c < n && r.length; c++) r = columna(z, r, X0 + hueco + c * (w + hueco), BANDA + 3, TOPE); s.push({ h: { ...h, todo: true }, papel: z }); if (s.length - a > 1) ahora[i] = `${a + 1} a ${s.length}`; } return; }
        const z = []; if (h.todo && lista.length && !h.franja) enFranja(z, lista);
        const t = [...lista, ...(h.tablas || [])], resto = h.todo ? t : columna(z, t, COLUMNA + BORDE, BANDA + 3, TOPE - 4); if (resto.length) { if (!h.todo) texto(z, "TEXTOS", `Sigue en la lámina ${sigue[i] || ""}`, COLUMNA + BORDE + 1, TOPE, LETRA); resto.forEach((q) => pendiente.push({ ...q, titulo: d.hojas.length > 1 && q !== indice[0] ? `${h.nombre}. ${q.titulo}` : q.titulo, hoja: i })); }
        s.push({ h, papel: z, ...planos[i] });
      });
      const a = s.length, seguidas = []; for (let r = pendiente; r.length;) { const z = [], w = Math.max(UTIL, ...r.map(anchoDe)), n = Math.max(1, Math.floor((X1 - X0 - 6) / (w + 4))), hueco = (X1 - X0 - n * w) / (n + 1); for (let c = 0; c < n && r.length; c++) { r.forEach((t) => { seguidas[t.hoja] = seguidas[t.hoja] || s.length + 1; }); r = columna(z, r, X0 + hueco + c * (w + hueco), BANDA + 3, TOPE); } s.push({ h: { nombre: "Tablas que siguen", todo: true }, papel: z }); }
      if (s.length > a) seguidas.fin = s.length > a + 1 ? `${a + 1} a ${s.length}` : String(a + 1); return [s, ahora, seguidas];
    };
    // Las notas y la lista dicen en qué lámina va cada cosa, y eso se sabe después de repartirlas: se repite hasta que calce
    for (let i = 0; i < 6; i++) { [l, donde, sigue] = pasada(); total = l.length; const clave = `${total}|${donde}|${sigue}|${sigue.fin}`; if (clave === antes) break; antes = clave; }
    return l.map((x, i) => { marco(x.papel, d, x.h, i + 1, l.length, x.N || 1); return { nombre: x.h.nombre, modelo: x.z || null, papel: x.papel, escala: x.N || 1, ventana: x.ventana || null }; });
  }

  /* ---------- PDF ---------- */

  // Una cota en trazos simples: líneas de referencia, línea de cota con tildes y su texto. En el DXF es una cota de verdad
  function cotaEnTrazos([, capa, x1, y1, x2, y2, lejos, t]) {
    const largo = Math.hypot(x2 - x1, y2 - y1) || 1, u = [(x2 - x1) / largo, (y2 - y1) / largo], n = [u[1], -u[0]], a = [x1 + n[0] * lejos, y1 + n[1] * lejos], b = [x2 + n[0] * lejos, y2 + n[1] * lejos], s = Math.sign(lejos) || 1, z = [], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], vertical = Math.abs(u[0]) < 0.5;
    [[x1, y1, a], [x2, y2, b]].forEach(([x, y, p]) => { z.push(["linea", capa, x + n[0] * s, y + n[1] * s, p[0] + n[0] * s * 1.5, p[1] + n[1] * s * 1.5]); z.push(["linea", capa, p[0] - 1, p[1] + 1, p[0] + 1, p[1] - 1]); }); z.push(["linea", capa, ...a, ...b]); z.push(["texto", capa, t, m[0] - (vertical ? 1 : 0), m[1] - (vertical ? 0 : 1), 2.2, "c", 1, vertical ? 90 : 0]); return z;
  }
  function pdf(laminas, capas, d) {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: [ANCHO, ALTO], orientation: "landscape", compress: true }); doc.setProperties({ title: d.proyecto, author: "Andres Barbudo Rodriguez", creator: "Snocomm" }); doc.setFont("helvetica", "normal"); doc.setLineCap("round"); doc.setLineJoin("round");
    const camino = (l, cierra) => { l.forEach((p, i) => (i ? doc.lineTo(...p) : doc.moveTo(...p))); if (cierra) doc.close(); }; let trama = "";
    const trazo = (o, dx = 0, dy = 0) => {
      const [q, capa] = o; let t = o.slice(2); if (q === "cota") { cotaEnTrazos(o).forEach((x) => trazo(x, dx, dy)); return; } if (q === "bloque") { o[6].forEach((x) => trazo(x, dx + o[3], dy + o[4])); return; }
      const [color, grosor, tipo = ""] = capas[capa]; if (dx || dy) t = q === "linea" ? [t[0] + dx, t[1] + dy, t[2] + dx, t[3] + dy] : q === "texto" ? [t[0], t[1] + dx, t[2] + dy, ...t.slice(3)] : q === "camino" || q === "lleno" ? [t[0].map(([x, y]) => [x + dx, y + dy]), t[1]] : q === "curva" ? t.map(([x, y]) => [x + dx, y + dy]) : [t[0] + dx, t[1] + dy, ...t.slice(2)];
      if (q !== "texto") { doc.setDrawColor(color); doc.setLineWidth(grosor); if (trama !== tipo) { doc.setLineDashPattern(TRAMAS[tipo] || [], 0); trama = tipo; } }
      if (q === "linea") doc.line(...t); else if (q === "elipse") doc.ellipse(...t); else if (q === "camino") { camino(t[0], t[1]); doc.stroke(); } else if (q === "disco") { doc.setFillColor(color); doc.circle(t[0], t[1], t[2], "F"); } else if (q === "lleno") { doc.setFillColor(color); camino(t[0], true); doc.fill(); } else if (q === "curva") { doc.moveTo(...t[0]); doc.curveTo(...t[1], ...t[2], ...t[3]); doc.stroke(); }
      else { const [s, x, y, alto, lado, f, giro] = t, v = simple(s); doc.setTextColor(color); doc.setFontSize(puntos(alto)); const w = doc.getTextWidth(v) * f; if (giro) { doc.text(v, x, y + w / 2, { angle: 90 }); return; } const px = lado === "c" ? x - w / 2 : lado === "d" ? x - w : x; if (f < 1) { doc.saveGraphicsState(); doc.text(v, px, y, { horizontalScale: f }); doc.restoreGraphicsState(); } else doc.text(v, px, y); }
    };
    laminas.forEach((l, i) => { if (i) doc.addPage([ANCHO, ALTO], "landscape"); trama = "?"; (l.modelo || []).forEach((x) => trazo(x)); l.papel.forEach((x) => trazo(x)); }); return doc;
  }

  /* ---------- Los dos archivos ---------- */

  const cargarPDF = () => (window.jspdf ? Promise.resolve() : new Promise((si, no) => { const s = document.createElement("script"); s.src = `${RAIZ}vendor/jspdf.umd.min.js`; s.onload = si; s.onerror = () => no(new Error("no se pudo bajar jsPDF")); document.head.append(s); }));
  // ezdxf corre en un hilo aparte para no trabar la página, y se cierra al terminar: así devuelve la memoria. Si el hilo falla, corre aquí mismo
  function motor(...datos) {
    return new Promise((si, no) => {
      const aqui = () => import("./laminas-motor.js").then((m) => m.armar(...datos)).then(si, no); let w; try { w = new Worker(`${RAIZ}laminas-motor.js`, { type: "module" }); } catch (e) { aqui(); return; }
      w.onmessage = ({ data }) => { w.terminate(); if (data.zip) si(data.zip); else { console.warn(data.falla); aqui(); } }; w.onerror = (e) => { e.preventDefault(); w.terminate(); aqui(); }; w.postMessage(datos);
    });
  }
  function bajar(bytes, nombre, tipo) { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([bytes], { type: tipo })); a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
  async function armar(d) {
    await cargarPDF(); regla = regla || new window.jspdf.jsPDF({ unit: "mm" }); const capas = { ...CAPAS, ...d.capas }, laminas = componer(d);
    return { laminas, pdf: new Uint8Array(pdf(laminas, capas, d).output("arraybuffer")), dxf: { ficha: { Proyecto: d.proyecto, Autor: "Andres Barbudo Rodriguez - Snocomm", Fecha: d.fecha }, capas, tramas: TRAMAS, laminas } };
  }
  const plural = (n) => `${n} ${n === 1 ? "lámina" : "láminas"}`;

  // Botón de exportar: caja trae un button y un p de estado, o se dan aparte. datos() devuelve lo que pide componer, más archivo y capas, o { falta } si ya no está bien
  // avance, si viene, entrega { archivo, proyecto, planilla } en cualquier momento del trabajo: con eso se ofrece la tabla de conexionado antes de terminar
  function conectar(caja, datos, b = caja.querySelector("button"), p = caja.querySelector("p"), avance = null) {
    const decir = (t) => { p.textContent = t; }; let tabla = null;
    if (avance) {
      tabla = Object.assign(document.createElement("button"), { type: "button", className: "button", textContent: "Tabla de conexionado (Excel)", hidden: true }); b.after(tabla);
      tabla.addEventListener("click", () => { const d = avance(); if (d.falta) { decir(d.falta); return; } bajar(Planilla.crear(d.planilla, d.proyecto), `${d.archivo}-conexionado.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"); decir(`Listo: ${d.archivo}-conexionado.xlsx muestra qué cables coinciden con el plano y cuáles faltan.`); });
    }
    b.addEventListener("click", async () => {
      if (b.disabled) return; b.disabled = true; decir("Dibujando las láminas."); await new Promise((r) => setTimeout(r, 30)); // que alcance a verse
      try {
        const d = datos(); if (d.falta) { decir(d.falta); return; } const x = await armar(d), nombre = `${d.archivo}-A1`; decir(`${plural(x.laminas.length)} en PDF. Escribiendo el DXF; la primera vez tarda un poco más.`);
        const planilla = d.planilla && typeof Planilla !== "undefined" ? Planilla.crear(d.planilla, d.proyecto) : null;
        try { bajar(await motor(x.dxf, x.pdf, nombre, planilla), `${nombre}.zip`, "application/zip"); decir(`Listo: ${nombre}.zip trae ${plural(x.laminas.length)} A1 en DXF y en PDF${planilla ? ", y la planilla de conexionado para Excel" : ""}.`); }
        catch (e) { console.error(e); bajar(x.pdf, `${nombre}.pdf`, "application/pdf"); decir("El DXF no se pudo armar, así que bajé solo el PDF. Revisa la conexión e inténtalo otra vez."); }
      } catch (e) { decir("No se pudieron armar las láminas. Recarga la página e inténtalo otra vez."); throw e; } finally { b.disabled = false; }
    });
    // si: el trabajo está terminado. hay: ya se puede bajar la tabla de conexionado
    return { mostrar(si, hay = false) { const h = Boolean(tabla && hay); if (tabla) tabla.hidden = !h; if (b.hidden === !si && caja.hidden === !(si || h)) return; b.hidden = !si; caja.hidden = !(si || h); decir(""); }, limpiar: () => decir("") };
  }
  const hoy = () => new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });

  return { conectar, armar, motor, hoy };
})();
if (typeof module !== "undefined") module.exports = Laminas;
