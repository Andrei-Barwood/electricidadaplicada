/* Documento de las memorias de cálculo: márgenes del RIC N°18, numeración, fórmulas, tablas y crédito de autor.
   Los capítulos están en memoria-capitulos.js. */
const Memoria = (() => {
  "use strict";

  const CREDITO = "Autor: Andres Barbudo Rodriguez - Snocomm"; // va al pie de todos los documentos
  const X = 30, ANCHO = 170, TOPE = 276, CUERPO = 10.5, RENGLON = 4.9;

  function documento(titulo, bajada) {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }), indice = [];
    doc.setProperties({ title: titulo, author: "Andres Barbudo Rodriguez", creator: "Snocomm" });
    Formulas.preparar(doc);
    let y = 24, sitio = 0, cap = 0, sec = 0, sub = 0, nEc = 0, nTab = 0, nFig = 0;
    const helv = (tam, peso = "normal", gris = 48) => { doc.setFont("helvetica", peso); doc.setFontSize(tam); doc.setTextColor(gris); };
    const texto = (tam = CUERPO, gris = 30) => { doc.setFont("formulas", "normal"); doc.setFontSize(tam); doc.setTextColor(gris); };
    const espacio = (alto) => { if (y + alto > TOPE) { doc.addPage(); y = 22; } };

    helv(19, "bold"); doc.text(titulo, X, y); y += 5;
    if (bajada) { helv(11, "normal", 100); y += 1.5; doc.text(doc.splitTextToSize(bajada, ANCHO), X, y); y += 4 + 4.6 * (doc.splitTextToSize(bajada, ANCHO).length - 1); }
    doc.setDrawColor(206, 177, 67); doc.setLineWidth(0.8); doc.line(X, y, X + ANCHO, y); y += 8;

    // Palabras de un texto con fórmulas entre signos $; cada palabra es una lista de cajas pegadas
    function palabras(t, tam) {
      const l = []; let actual = [];
      const cierra = () => { if (actual.length) l.push(actual); actual = []; };
      String(t).split("$").forEach((parte, i) => {
        if (i % 2) { actual.push(Formulas.componer(doc, parte, tam)); return; }
        parte.split(/( +)/).forEach((p) => { if (!p) return; if (/^ +$/.test(p)) { cierra(); return; } texto(tam); const w = doc.getTextWidth(p); actual.push({ w, h: tam * 0.25, d: tam * 0.08, dibujar(px, py) { doc.setFont("formulas", "normal"); doc.setFontSize(tam); doc.text(p, px, py); } }); });
      });
      cierra(); return l.map((c) => ({ c, w: c.reduce((s, k) => s + k.w, 0), h: Math.max(...c.map((k) => k.h)), d: Math.max(...c.map((k) => k.d)) }));
    }
    function renglones(t, ancho, tam) {
      texto(tam); const blanco = tam * 0.3528 * 0.25, l = []; let r = [], w = 0;
      palabras(t, tam).forEach((p) => { if (r.length && w + blanco + p.w > ancho) { l.push({ r, w }); r = []; w = 0; } w += (r.length ? blanco : 0) + p.w; r.push(p); });
      if (r.length) l.push({ r, w }); return { l, blanco };
    }
    function bloque(t, x, ancho, { tam = CUERPO, gris = 30, justo = true, tras = 2.2 } = {}) {
      const { l, blanco } = renglones(t, ancho, tam), paso = (RENGLON * tam) / CUERPO;
      if (l.length > 1) espacio(paso * 2);
      l.forEach(({ r, w }, i) => {
        const alto = Math.max(0, Math.max(...r.map((p) => p.h)) - tam * 0.29), bajo = Math.max(0, Math.max(...r.map((p) => p.d)) - tam * 0.12); espacio(alto + bajo + 1); y += alto;
        const aire = justo && i < l.length - 1 && r.length > 1 ? blanco + Math.min(1.6, (ancho - w) / (r.length - 1)) : blanco; let px = x; doc.setTextColor(gris);
        r.forEach((p) => { p.c.forEach((c) => { c.dibujar(px, y); px += c.w; }); px += aire; }); y += paso + bajo;
      });
      y += tras;
    }
    const corta = (t, px, py, tam) => { let w = 0; renglones(t, 1e4, tam).l.forEach(({ r }) => r.forEach((p) => { p.c.forEach((c) => { c.dibujar(px + w, py); w += c.w; }); w += tam * 0.088; })); return w; };
    const anchoDe = (t, tam) => { const { l, blanco } = renglones(t, 1e4, tam); return l.length ? l[0].w + blanco * 0 : 0; };

    const api = {
      capitulo(t) { doc.addPage(); y = 24; cap += 1; sec = 0; sub = 0; helv(16, "bold", 30); doc.text(`${cap}. ${t}`, X, y); indice.push([0, `${cap}. ${t}`, doc.getNumberOfPages()]); y += 3; doc.setDrawColor(206, 177, 67); doc.setLineWidth(0.6); doc.line(X, y, X + ANCHO, y); y += 7; },
      seccion(t, junto = 36) { espacio(junto); /* junto: lo que tiene que caber con el título, para que no quede solo al pie */ sec += 1; sub = 0; y += 3.5; const n = `${cap ? `${cap}.` : ""}${sec}`; helv(12.5, "bold", 30); doc.text(`${n}${cap ? "" : "."} ${t}`, X, y); indice.push([1, `${n}${cap ? "" : "."} ${t}`, doc.getNumberOfPages()]); y += 2; doc.setDrawColor(173, 186, 209); doc.setLineWidth(0.2); doc.line(X, y, X + ANCHO, y); y += 6; },
      sub(t) { espacio(20); sub += 1; y += 1.5; helv(10.5, "bold", 45); doc.text(`${cap ? `${cap}.` : ""}${sec}.${sub} ${t}`, X, y); y += 5.6; },
      texto(t, o) { bloque(t, X, ANCHO, o); },
      punto(t) { espacio(6); const p = doc.getNumberOfPages(), y0 = y; bloque(t, X + 6, ANCHO - 6, { tras: 1 }); if (doc.getNumberOfPages() === p) { doc.setFillColor(150, 125, 40); doc.circle(X + 2.6, y0 - 1.2, 0.65, "F"); } },
      cierre() { y += 1.5; },
      juntos(alto) { espacio(alto); },
      // izquierda = partes[0] = partes[1]...; las que no caben siguen en la línea de abajo, alineadas en el signo igual
      ecuacion(izquierda, partes, { ok } = {}) {
        const tam = 11.5, sangria = 8, util = ANCHO - sangria - (ok === undefined ? 12 : 24), L = Formulas.componer(doc, izquierda, tam), P = [].concat(partes || []).map((p) => Formulas.componer(doc, /^(\\le|\\ge|\\approx|<|>)/.test(p) ? p : `= ${p}`, tam));
        const filas = [[]]; let w = L.w; P.forEach((c) => { if (filas[filas.length - 1].length && w + c.w > util) { filas.push([]); w = L.w; } w += c.w; filas[filas.length - 1].push(c); });
        const alto = filas.map((f, i) => ({ h: Math.max(i ? 0 : L.h, 3, ...f.map((c) => c.h)), d: Math.max(i ? 0 : L.d, 1, ...f.map((c) => c.d)) }));
        espacio(alto.reduce((s, a) => s + a.h + a.d + 2.4, 0) - 2); y -= 1.2;
        filas.forEach((f, i) => { y += alto[i].h; doc.setTextColor(20); let px = X + sangria; if (!i) L.dibujar(px, y); px += L.w; f.forEach((c) => { c.dibujar(px, y); px += c.w; }); if (i === filas.length - 1) { if (ok === undefined) { nEc += 1; texto(10, 90); doc.text(`(${nEc})`, X + ANCHO, y, { align: "right" }); } else { helv(8.5, "bold"); if (ok) doc.setTextColor(30, 110, 70); else doc.setTextColor(170, 35, 35); doc.text(ok ? "CUMPLE" : "NO CUMPLE", X + ANCHO, y, { align: "right" }); } } y += alto[i].d + 2.4; });
        y += 3.7; return nEc;
      },
      donde(lista) {
        espacio(Math.min(50, lista.length * RENGLON + 9)); bloque("donde:", X, ANCHO, { tras: 0 });
        lista.forEach(([s, t]) => { const c = Formulas.componer(doc, s, CUERPO), { l } = renglones(t, ANCHO - 30, CUERPO); espacio(l.length * RENGLON); doc.setTextColor(30); c.dibujar(X + 8, y); bloque(t, X + 30, ANCHO - 30, { tras: 0, justo: false }); }); y += 2.4;
      },
      // cols: [título, ancho en mm, alineado a la derecha]; los anchos suman 170. Un título con $ lleva fórmula
      tabla(nombre, cols, filas, total) {
        const TAM = 8.5, celda = (c, i) => (/\$/.test(c) ? [String(c)] : doc.splitTextToSize(String(c ?? ""), cols[i][1] - 2.4));
        const fila = (celdas, peso, fondo) => {
          helv(TAM, peso); const t = celdas.map(celda), alto = Math.max(...t.map((k) => k.length)) * 3.6 + 2.6;
          if (y + alto > TOPE) { doc.addPage(); y = 22; if (!fondo) fila(cols.map((c) => c[0]), "bold", true); }
          let x = X; doc.setLineWidth(0.2);
          t.forEach((k, i) => {
            const an = cols[i][1], der = cols[i][2]; doc.setDrawColor(150); if (fondo) { doc.setFillColor(234, 238, 244); doc.rect(x, y, an, alto, "FD"); } else doc.rect(x, y, an, alto);
            if (/\$/.test(k[0])) { doc.setTextColor(40); const w = anchoDe(k[0], 9.2); corta(k[0], der ? x + an - 1.4 - w : x + 1.2, y + 4.2, 9.2); } else { helv(TAM, peso, 40); doc.text(k, der ? x + an - 1.2 : x + 1.2, y + 4.1, der ? { align: "right" } : {}); }
            x += an;
          });
          y += alto;
        };
        nTab += 1; espacio(filas.length < 8 ? (filas.length + (total ? 2 : 1)) * 6.6 + 8 : 26);
        helv(9, "bold", 70); doc.text(`Tabla ${nTab}. ${nombre}`, X, y); y += 2.4; doc.setTextColor(40);
        fila(cols.map((c) => c[0]), "bold", true); filas.forEach((f) => fila(f, "normal")); if (total) fila(total, "bold"); y += 7;
        return nTab;
      },
      figura(alto, fn, pie) { espacio(alto + 8); fn(doc, X, y, ANCHO); y += alto; nFig += 1; helv(9, "bold", 70); const l = doc.splitTextToSize(`Figura ${nFig}. ${pie}`, ANCHO); doc.text(l, X, y + 2); y += 5 + l.length * 4; },
      ficha(lista) { lista.filter(([, v]) => v).forEach(([n, v]) => { helv(10); const l = doc.splitTextToSize(String(v), ANCHO - 52); espacio(l.length * 4.6 + 1); helv(10, "normal", 105); doc.text(n, X, y); helv(10, "bold", 40); doc.text(l, X + 52, y); y += l.length * 4.6 + 1.1; }); y += 1.5; },
      casilla(t, detalle, punto, lista) {
        helv(10, "bold"); const a = doc.splitTextToSize(t, 124); helv(9); const d = detalle ? doc.splitTextToSize(detalle, 124) : []; espacio(a.length * 4.6 + d.length * 4.1 + 2.4);
        doc.setDrawColor(90); doc.setLineWidth(0.3); doc.rect(X, y - 3.2, 3.6, 3.6); if (lista) { doc.setLineWidth(0.6); doc.line(X + 0.7, y - 1.4, X + 1.5, y - 0.5); doc.line(X + 1.5, y - 0.5, X + 3, y - 2.7); }
        helv(10, "bold"); doc.text(a, X + 7, y); helv(9, "normal", 110); doc.text(punto, X + ANCHO, y, { align: "right" }); y += a.length * 4.6; if (d.length) { helv(9, "normal", 90); doc.text(d, X + 7, y - 0.4); y += d.length * 4.1; } y += 2.4;
      },
      firma() { espacio(19); y += 14; doc.setDrawColor(90); doc.setLineWidth(0.25); doc.line(X, y, X + 78, y); doc.line(X + 92, y, X + ANCHO, y); helv(9, "normal", 90); doc.text("Nombre y RUN del instalador autorizado", X, y + 4.5); doc.text("Firma, clase y número de licencia SEC", X + 92, y + 4.5); y += 9; },
      // Marca en la portada el lugar del índice, que se escribe cuando ya se conocen las páginas. va(nivel, título) dice qué entra
      reservarIndice() { sitio = y + 8; },
      indice(va = () => true) {
        doc.setPage(1); let v = sitio; helv(13, "bold", 30); doc.text("Índice", X, v); v += 8; const lista = indice.filter(([n, t]) => va(n, t)), paso = Math.min(5.6, (TOPE - v) / lista.length);
        lista.forEach(([nivel, t, p]) => { helv(nivel ? 9.5 : 10.5, nivel ? "normal" : "bold", nivel ? 70 : 30); doc.text(t, X + nivel * 6, v); doc.text(String(p), X + ANCHO, v, { align: "right" }); v += paso; });
      },
      bajar(archivo) {
        const n = doc.getNumberOfPages();
        for (let i = 1; i <= n; i++) { doc.setPage(i); helv(8.5, "normal", 120); doc.text(CREDITO, X, 288); doc.text(`Página ${i} de ${n}`, X + ANCHO, 288, { align: "right" }); }
        doc.save(archivo);
      },
    };
    return api;
  }

  return { documento };
})();
