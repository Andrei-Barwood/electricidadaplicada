/* Láminas A1 de un proyecto terminado, en PDF y DXF. Un lápiz graba los mismos trazos que se ven en pantalla (dibujarPlano, en
   plano-equipos.js) y de ahí salen los dos archivos: el PDF con jsPDF y el DXF con ezdxf (laminas-motor.js y laminas.py).
   Desde aquí todo va en milímetros de papel, con Y hacia abajo. */
const Laminas = (() => {
  "use strict";

  const RAIZ = typeof document !== "undefined" && document.currentScript ? new URL(".", document.currentScript.src).href : ""; // Subestaciones lo carga desde su carpeta
  const ANCHO = 841, ALTO = 594, X0 = 20, Y0 = 10, X1 = 831, Y1 = 584, COLUMNA = 621, BORDE = 3; // marco con 20 mm para archivar y columna de 210
  const VENTANA = [X0 + 5, Y0 + 5, COLUMNA - X0 - 10, Y1 - Y0 - 10], UTIL = X1 - COLUMNA - 2 * BORDE, ROTULO = 88, TOPE = Y1 - ROTULO - 4;
  const LETRA = 2.5, CHICA = 1.8, ESCALA = 0.6; // alturas de mayúscula, y mm por unidad del simulador en los casos chicos
  const CREDITO = "Autor: Andres Barbudo Rodriguez - Snocomm", AVISO = "Ejercicio de simulador, esquema sin escala. No reemplaza el proyecto ni la declaración ante la SEC.";
  // Capa: [color, grosor en mm]. Los conductores los agrega cada simulador
  const CAPAS = { MARCO: ["#000000", 0.5], TABLAS: ["#7A7A7A", 0.18], TEXTOS: ["#000000", 0.18], EQUIPOS: ["#5A5A5A", 0.25], SIMBOLOS: ["#000000", 0.35], BORNES: ["#785A00", 0.25], NUMEROS: ["#785A00", 0.18] };

  /* ---------- Letra: Arial en el DXF y Helvetica en el PDF, que miden lo mismo ---------- */

  let regla = null;
  const puntos = (alto) => alto / 0.716 / 0.3528, simple = (t) => String(t).replace(/−/g, "-").replace(/Ω/g, "ohm").replace(/Δ/g, "D").replace(/[≤≥]/g, (c) => (c === "≤" ? "<=" : ">="));
  const mide = (t, alto) => { regla.setFont("helvetica", "normal"); regla.setFontSize(puntos(alto)); return regla.getTextWidth(simple(t)); };
  // Lado: i, c o d. Con ancho, el texto que no cabe se angosta
  const texto = (z, capa, t, x, y, alto, lado = "i", ancho = 0) => { t = String(t ?? ""); if (!t) return; const w = ancho ? mide(t, alto) : 0; z.push(["texto", capa, t, x, y, alto, lado, w > ancho ? Math.max(0.5, ancho / w) : 1]); };
  function partir(t, alto, ancho) { const l = []; String(t ?? "").split(" ").forEach((p) => { const u = l[l.length - 1]; if (l.length && mide(`${u} ${p}`, alto) <= ancho) l[l.length - 1] = `${u} ${p}`; else l.push(p); }); return l; }

  /* ---------- El plano ---------- */

  // Graba en unidades del simulador. h.dibujar(lápiz) es dibujarPlano, y h.capa(cable) dice a qué capa va cada conductor. Con lápiz.capa
  // los símbolos van a otra capa; traza() es un conductor sin número, y nota(), un texto que parte en ese punto
  function grabar(h) {
    const z = [], c = (...a) => z.push(a);
    const L = {
      capa: "SIMBOLOS", traza: (l) => c("traza", L.capa, l), nota: (t, x, y, s) => t && c("nota", "TEXTOS", String(t), x, y, s),
      linea: (a, b, d, e) => c("linea", L.capa, a, b, d, e), caja: (x, y, w, a) => c("caja", L.capa, x, y, w, a), cuerpo: (x, y, w, a) => c("caja", "EQUIPOS", x, y, w, a), elipse: (x, y, w, a) => c("elipse", L.capa, x, y, w / 2, a / 2),
      curva: (...p) => c("curva", L.capa, ...p), texto: (t, x, y, s, ancho) => t && c("rotulo", "TEXTOS", String(t), x, y, s, ancho), borne: (n) => c("elipse", "BORNES", n.x, n.y, 7, 7), cable: (w, l) => c("camino", h.capa(w), l, w),
    };
    h.dibujar(L); return z;
  }
  // Un nombre largo va en dos líneas, o en tres si no alcanza, sin salir del espacio libre entre el símbolo y los bornes
  function rotulo(z, t, x, y, k, s, ancho) {
    let alto = Math.max(CHICA, s * k * 0.72), l = [t]; const w = ancho ? ancho * k : 0, cabe = (n) => l.length <= n && l.every((q) => mide(q, alto) <= w);
    if (w) { l = partir(t, alto, w); while (!cabe(2) && alto > CHICA) { alto = Math.max(CHICA, alto * 0.94); l = partir(t, alto, w); } if (l.length > 3) l = [l[0], l[1], l.slice(2).join(" ")]; }
    const paso = alto * (l.length > 2 ? 1.25 : 1.45), fin = y + alto / 2 + (l.length > 2 ? paso : l.length > 1 ? alto * 0.55 : 0); l.forEach((q, i) => texto(z, "TEXTOS", q, x, fin - (l.length - 1 - i) * paso, alto, "c", w));
  }
  function plano(h) {
    const g = grabar(h), xs = [], ys = [], entra = (x, y) => { xs.push(x); ys.push(y); };
    g.forEach(([q, , ...t]) => { if (q === "caja") { entra(t[0] - t[2] / 2, t[1] - t[3] / 2); entra(t[0] + t[2] / 2, t[1] + t[3] / 2); } else if (q === "elipse") { entra(t[0] - t[2], t[1] - t[3]); entra(t[0] + t[2], t[1] + t[3]); } else if (q === "camino" || q === "traza") t[0].forEach((p) => entra(...p)); else if (q === "linea") { entra(t[0], t[1]); entra(t[2], t[3]); } else if (q === "nota") { entra(t[1], t[2] - t[3]); entra(t[1] + mide(t[0], 1) * t[3] * 0.72, t[2] + t[3] / 2); } });
    const [a, b, c, d] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], [vx, vy, vw, vh] = VENTANA, k = Math.min(h.escala || ESCALA, vw / (c - a), vh / (d - b)), x = (v) => vx + vw / 2 + (v - (a + c) / 2) * k, y = (v) => vy + vh / 2 + (v - (b + d) / 2) * k, p = ([m, n]) => [x(m), y(n)];
    const z = [], numeros = new Map(); let n = 0;
    g.forEach(([q, capa, ...t]) => {
      if (q === "linea") z.push([q, capa, x(t[0]), y(t[1]), x(t[2]), y(t[3])]); else if (q === "elipse") z.push([q, capa, x(t[0]), y(t[1]), t[2] * k, t[3] * k]); else if (q === "curva") z.push([q, capa, ...t.map(p)]); else if (q === "traza") z.push(["camino", capa, t[0].map(p), false]); else if (q === "nota") { const alto = Math.max(CHICA, t[3] * k * 0.72); texto(z, capa, t[0], x(t[1]), y(t[2]) + alto / 2, alto); } else if (q === "rotulo") rotulo(z, t[0], x(t[1]), y(t[2]), k, t[3], t[4]);
      else if (q === "caja") { const [m, r, w, u] = t; z.push(["camino", capa, [[m - w / 2, r - u / 2], [m + w / 2, r - u / 2], [m + w / 2, r + u / 2], [m - w / 2, r + u / 2]].map(p), true]); }
      else { n += 1; const l = t[0].map(p); z.push([q, capa, l, false]); [l, [...l].reverse()].forEach((ruta) => { const [e, s] = ruta; const id = `${e[0].toFixed(1)} ${e[1].toFixed(1)}`; if (!numeros.has(id)) numeros.set(id, { e, s: Math.sign(s[1] - e[1]) || 1, der: ruta.every((v) => v[0] <= e[0] + 0.3 || Math.abs(v[1] - e[1]) > 16 * k + 5), l: [] }); numeros.get(id).l.push(n); }); }
    });
    // El número de cada conductor va junto a sus dos extremos, al lado contrario de donde dobla, y es el mismo de la tabla
    numeros.forEach(({ e, s, l, der }) => { const m = 7 * k + 0.7; l.forEach((v, i) => texto(z, "NUMEROS", v, e[0] + (der ? 0.7 : -0.7), e[1] + s * (m + i * (CHICA + 0.6)) + (s > 0 ? CHICA : 0), CHICA, der ? "i" : "d")); });
    return z;
  }

  /* ---------- Tablas y rótulo ---------- */

  // Tabla: { titulo, cols: [[nombre, ancho en mm, alineada a la derecha]], filas }. Los anchos suman 204. Escribe lo que cabe y devuelve lo que falta
  function columna(z, tablas, x, y) {
    const resto = [...tablas], celdas = (t, f) => f.map((c, i) => { const w = t.cols[i][1] - 2; return mide(c ?? "", LETRA) * 0.8 <= w ? [String(c ?? "")] : partir(c, LETRA, w); });
    while (resto.length) {
      const t = resto[0], fila = (l, capa = "TEXTOS") => { let u = x; l.forEach((q, i) => { const [, w, d] = t.cols[i]; q.forEach((r, j) => texto(z, capa, r, d ? u + w - 1 : u + 1, y + 3.4 + j * 3.7, LETRA, d ? "d" : "i", w - 2)); u += w; }); y += Math.max(...l.map((q) => q.length)) * 3.7 + 0.9; z.push(["linea", "TABLAS", x, y, x + UTIL, y]); };
      if (y + 24 > TOPE && y > Y0 + 10) return resto; texto(z, "TEXTOS", `${t.titulo}${t.sigue ? " (continuación)" : ""}`, x + 1, y + 5, 3.5, "i", UTIL - 2); y += 8; fila(t.cols.map((c) => [c[0]]));
      const filas = [...t.filas]; while (filas.length) { const l = celdas(t, filas[0]); if (y + Math.max(...l.map((q) => q.length)) * 3.7 + 1 > TOPE) break; fila(l); filas.shift(); }
      if (filas.length) { resto[0] = { ...t, filas, sigue: true }; return resto; } resto.shift(); y += 7;
    }
    return resto;
  }
  function marco(z, d, contenido, i, n) {
    const raya = (a, b, c, e) => z.push(["linea", "MARCO", a, b, c, e]), casilla = (nombre, valor, x, y, w, alto = 4.5) => { texto(z, "TEXTOS", nombre, x + BORDE, y + 5, CHICA); texto(z, "TEXTOS", valor, x + BORDE, y + 12.5, alto, "i", w - 2 * BORDE); };
    z.push(["camino", "MARCO", [[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], true]); raya(COLUMNA, Y0, COLUMNA, Y1); let y = Y1 - ROTULO; const w = X1 - COLUMNA;
    raya(COLUMNA, y, X1, y); casilla("PROYECTO", d.proyecto, COLUMNA, y, w); y += 16; raya(COLUMNA, y, X1, y); casilla("CONTENIDO", contenido, COLUMNA, y, w); y += 16; raya(COLUMNA, y, X1, y);
    [["ESCALA", "Sin escala", 50], ["FORMATO", "A1, 841 x 594 mm", 66], ["FECHA", d.fecha, 46], ["LÁMINA", `${i} de ${n}`, 48]].reduce((x, [a, b, q], j) => { if (j) raya(x, y, x, y + 16); casilla(a, b, x, y, q, 3.5); return x + q; }, COLUMNA); y += 16; raya(COLUMNA, y, X1, y);
    [["INSTALADOR AUTORIZADO Y LICENCIA SEC", 116], ["FIRMA", 94]].reduce((x, [a, q], j) => { if (j) raya(x, y, x, y + 28); casilla(a, "", x, y, q); return x + q; }, COLUMNA); y += 28; raya(COLUMNA, y, X1, y);
    texto(z, "TEXTOS", CREDITO, COLUMNA + BORDE, y + 5, CHICA); texto(z, "TEXTOS", AVISO, COLUMNA + BORDE, y + 9, CHICA, "i", UTIL);
  }

  // d: { proyecto, fecha, hojas: [{ nombre, dibujar, capa, tablas }] }. Lo que no cabe junto a cada plano sigue en las últimas láminas
  function componer(d) {
    const planos = d.hojas.map(plano), varias = d.hojas.length > 1; let sigue = [], total = 0, antes;
    const pasada = () => {
      const n = d.hojas.length, final = total > n ? [[total > n + 1 ? `${n + 1} a ${total}` : n + 1, "Tablas que siguen"]] : [], lista = varias ? [{ titulo: "Láminas del proyecto", cols: [["Lámina", 24], ["Contenido", 180]], filas: [...d.hojas.map((h, j) => [j + 1, h.nombre]), ...final] }] : [], pendiente = [], ahora = [];
      const l = d.hojas.map((h, i) => {
        const z = [], resto = columna(z, [...(i ? [] : lista), ...h.tablas], COLUMNA + BORDE, Y0 + 3); if (resto.length) { texto(z, "TEXTOS", `Sigue en la lámina ${sigue[i] || ""}`, COLUMNA + BORDE + 1, TOPE + 3, LETRA); resto.forEach((t) => pendiente.push({ ...t, titulo: varias ? `${h.nombre}. ${t.titulo}` : t.titulo, hoja: i })); }
        return { nombre: h.nombre, modelo: planos[i], papel: z };
      });
      for (let r = pendiente; r.length;) { const z = [], entre = (COLUMNA - X0 - 2 * UTIL) / 3; [X0 + entre, X0 + 2 * entre + UTIL, COLUMNA + BORDE].forEach((x) => { r.forEach((t) => { ahora[t.hoja] = ahora[t.hoja] || l.length + 1; }); r = columna(z, r, x, Y0 + 3); }); l.push({ nombre: "Tablas que siguen", modelo: null, papel: z }); }
      return [l, ahora];
    };
    // Las notas y la lista dicen en qué lámina sigue cada tabla, y eso se sabe después de repartirlas: se repite hasta que calce
    let l; for (let i = 0; i < 5; i++) { [l, sigue] = pasada(); total = l.length; const clave = `${total}|${sigue}`; if (clave === antes) break; antes = clave; }
    l.forEach((x, i) => marco(x.papel, d, x.nombre, i + 1, l.length)); return l;
  }

  /* ---------- PDF ---------- */

  function pdf(laminas, capas, d) {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: [ANCHO, ALTO], orientation: "landscape", compress: true }); doc.setProperties({ title: d.proyecto, author: "Andres Barbudo Rodriguez", creator: "Snocomm" }); doc.setFont("helvetica", "normal"); doc.setLineCap("round"); doc.setLineJoin("round");
    const trazo = ([q, capa, ...t]) => {
      const [color, grosor] = capas[capa]; if (q !== "texto") { doc.setDrawColor(color); doc.setLineWidth(grosor); }
      if (q === "linea") doc.line(...t); else if (q === "elipse") doc.ellipse(...t); else if (q === "camino") { t[0].forEach((p, i) => (i ? doc.lineTo(...p) : doc.moveTo(...p))); if (t[1]) doc.close(); doc.stroke(); } else if (q === "curva") { doc.moveTo(...t[0]); doc.curveTo(...t[1], ...t[2], ...t[3]); doc.stroke(); }
      else { const [s, x, y, alto, lado, f] = t, v = simple(s); doc.setTextColor(color); doc.setFontSize(puntos(alto)); const w = doc.getTextWidth(v) * f, px = lado === "c" ? x - w / 2 : lado === "d" ? x - w : x; if (f < 1) { doc.saveGraphicsState(); doc.text(v, px, y, { horizontalScale: f }); doc.restoreGraphicsState(); } else doc.text(v, px, y); }
    };
    laminas.forEach((l, i) => { if (i) doc.addPage([ANCHO, ALTO], "landscape"); (l.modelo || []).forEach(trazo); l.papel.forEach(trazo); }); return doc;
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
    return { laminas, pdf: new Uint8Array(pdf(laminas, capas, d).output("arraybuffer")), dxf: { ficha: { Proyecto: d.proyecto, Autor: "Andres Barbudo Rodriguez - Snocomm", Fecha: d.fecha }, ventana: VENTANA, capas, laminas } };
  }
  const plural = (n) => `${n} ${n === 1 ? "lámina" : "láminas"}`;

  // Botón de exportar: caja trae un button y un p de estado, o se dan aparte. datos() devuelve lo que pide componer, más archivo y capas, o { falta } si ya no está bien
  function conectar(caja, datos, b = caja.querySelector("button"), p = caja.querySelector("p")) {
    const decir = (t) => { p.textContent = t; };
    b.addEventListener("click", async () => {
      if (b.disabled) return; b.disabled = true; decir("Dibujando las láminas."); await new Promise((r) => setTimeout(r, 30)); // que alcance a verse
      try {
        const d = datos(); if (d.falta) { decir(d.falta); return; } const x = await armar(d), nombre = `${d.archivo}-A1`; decir(`${plural(x.laminas.length)} en PDF. Escribiendo el DXF; la primera vez tarda un poco más.`);
        try { bajar(await motor(x.dxf, x.pdf, nombre), `${nombre}.zip`, "application/zip"); decir(`Listo: ${nombre}.zip trae ${plural(x.laminas.length)} A1 en DXF y en PDF.`); }
        catch (e) { console.error(e); bajar(x.pdf, `${nombre}.pdf`, "application/pdf"); decir("El DXF no se pudo armar, así que bajé solo el PDF. Revisa la conexión e inténtalo otra vez."); }
      } catch (e) { decir("No se pudieron armar las láminas. Recarga la página e inténtalo otra vez."); throw e; } finally { b.disabled = false; }
    });
    return { mostrar(si) { if (caja.hidden === !si) return; caja.hidden = !si; decir(""); }, limpiar: () => decir("") };
  }
  const hoy = () => new Date().toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric" });

  return { conectar, armar, motor, hoy };
})();
if (typeof module !== "undefined") module.exports = Laminas;
