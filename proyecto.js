/* Lo que comparten las páginas de proyecto eléctrico: tema, datos guardados e informe en PDF.
   Los datos quedan solo en este navegador, y cada paso retoma lo que se ingresó en el anterior. */
const Proyecto = (() => {
  "use strict";

  const CLAVE = "ea-proyecto";
  const CREDITO = "Autor: Andres Barbudo Rodriguez - Snocomm"; // va al pie de todos los documentos

  function leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
  }
  function guardar(cambios) {
    const datos = { ...leer(), ...cambios };
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* sin almacenamiento: vale para esta visita */ }
    return datos;
  }
  // Borra solo lo de un paso: los demás conservan lo suyo
  function borrar(claves) {
    const datos = leer();
    claves.forEach((k) => delete datos[k]);
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* nada que borrar */ }
  }
  const archivo = (nombre) => (nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "proyecto";

  // Pasos del proyecto, en orden. El menú de cada página sale de aquí.
  const PASOS = [["documentos", "Documentos"], ["cargas", "Cargas"], ["alimentadores", "Alimentadores"], ["cortocircuito", "Cortocircuito"], ["tierra", "Tierra"]];
  const menu = document.getElementById("pasos"), actual = location.pathname.split("/").pop().replace(".html", "");
  menu.innerHTML = PASOS.map(([f, n]) => `<a href="${f}.html"${f === actual ? ' aria-current="page"' : ""}>${n}</a>`).join("");
  const aqui = menu.querySelector("[aria-current]");
  const centrar = () => { if (aqui) menu.scrollLeft = aqui.offsetLeft - menu.clientWidth / 2 + aqui.offsetWidth / 2; }; // en teléfono el menú se desliza
  centrar(); document.fonts.ready.then(centrar); addEventListener("load", centrar); addEventListener("resize", centrar);

  // Número como se escribe en Chile: 12,5
  const numero = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec });

  const dia = document.getElementById("theme-day"), noche = document.getElementById("theme-night");
  function ponerTema(t, recordar) {
    document.documentElement.setAttribute("data-theme", t);
    dia.setAttribute("aria-pressed", String(t === "day"));
    noche.setAttribute("aria-pressed", String(t === "night"));
    if (recordar) try { localStorage.setItem("ea-theme", t); } catch (e) { /* sin almacenamiento */ }
  }
  dia.addEventListener("click", () => ponerTema("day", true));
  noche.addEventListener("click", () => ponerTema("night", true));
  ponerTema(document.documentElement.getAttribute("data-theme") === "day" ? "day" : "night", false);

  /* Informe A4 con los márgenes del RIC N°18 (tabla 18.1.1): 30 mm a la izquierda y 10 en los demás lados.
     Las fuentes incluidas en jsPDF cubren el español, pero no símbolos como ≥ o Δ. */
  function informe(titulo) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    doc.setProperties({ title: titulo, author: "Andres Barbudo Rodriguez", creator: "Snocomm" });
    const X = 30, ANCHO = 170, TOPE = 277;
    let y = 24;
    const letra = (tam, peso = "normal", gris = 48) => { doc.setFont("helvetica", peso); doc.setFontSize(tam); doc.setTextColor(gris); };
    const espacio = (alto) => { if (y + alto > TOPE) { doc.addPage(); y = 20; } };

    letra(18, "bold"); doc.text(titulo, X, y); y += 4;
    doc.setDrawColor(206, 177, 67); doc.setLineWidth(0.8); doc.line(X, y, X + ANCHO, y); y += 8;

    const api = {
      dato(nombre, valor) {
        letra(10); const l = doc.splitTextToSize(String(valor), ANCHO - 48);
        espacio(l.length * 4.6 + 1);
        letra(10, "normal", 110); doc.text(nombre, X, y); letra(10, "bold"); doc.text(l, X + 48, y); y += l.length * 4.6 + 1;
      },
      titulo(texto) { espacio(28); y += 5; letra(12.5, "bold"); doc.text(texto, X, y); y += 2; doc.setDrawColor(173, 186, 209); doc.setLineWidth(0.2); doc.line(X, y, X + ANCHO, y); y += 5.5; },
      parrafo(texto, gris = 48, tam = 10) { letra(tam, "normal", gris); const l = doc.splitTextToSize(texto, ANCHO), alto = l.length * tam * 0.46; espacio(alto - 2); doc.text(l, X, y); y += alto + 1.5; },
      casilla(texto, detalle, punto, lista) {
        letra(10, "bold"); const t = doc.splitTextToSize(texto, 124);
        letra(9); const d = detalle ? doc.splitTextToSize(detalle, 124) : [];
        const alto = t.length * 4.6 + d.length * 4.1 + 2.4;
        espacio(alto);
        doc.setDrawColor(90); doc.setLineWidth(0.3); doc.rect(X, y - 3.2, 3.6, 3.6);
        if (lista) { doc.setLineWidth(0.6); doc.line(X + 0.7, y - 1.4, X + 1.5, y - 0.5); doc.line(X + 1.5, y - 0.5, X + 3, y - 2.7); }
        letra(10, "bold"); doc.text(t, X + 7, y);
        letra(9, "normal", 110); doc.text(punto, X + ANCHO, y, { align: "right" });
        y += t.length * 4.6;
        if (d.length) { letra(9, "normal", 90); doc.text(d, X + 7, y - 0.4); y += d.length * 4.1; }
        y += 2.4;
      },
      // cols: [título, ancho en mm, alineado a la derecha]; los anchos suman 170
      tabla(cols, filas, total) {
        const fila = (celdas, peso, fondo) => {
          letra(8.5, peso);
          const textos = celdas.map((c, i) => doc.splitTextToSize(String(c ?? ""), cols[i][1] - 2.4)), alto = Math.max(...textos.map((t) => t.length)) * 3.6 + 2.6;
          if (y + alto > TOPE) { doc.addPage(); y = 20; if (peso !== "bold") fila(cols.map((c) => c[0]), "bold", true); letra(8.5, peso); }
          let x = X;
          doc.setDrawColor(150); doc.setLineWidth(0.2);
          textos.forEach((t, i) => {
            const an = cols[i][1];
            if (fondo) { doc.setFillColor(234, 238, 244); doc.rect(x, y, an, alto, "FD"); } else doc.rect(x, y, an, alto);
            doc.text(t, cols[i][2] ? x + an - 1.2 : x + 1.2, y + 4.1, cols[i][2] ? { align: "right" } : {}); x += an;
          });
          y += alto;
        };
        y -= 2;
        if (filas.length < 7) espacio((filas.length + 1) * 7); // una tabla corta no se parte entre páginas
        fila(cols.map((c) => c[0]), "bold", true); filas.forEach((f) => fila(f, "normal")); if (total) fila(total, "bold");
        y += 3;
      },
      // Dibujo de alto fijo: fn recibe el documento, la esquina y el ancho disponible
      figura(alto, fn) { espacio(alto); fn(doc, X, y, ANCHO); y += alto; },
      bajar(archivo) {
        const n = doc.getNumberOfPages();
        for (let i = 1; i <= n; i++) { doc.setPage(i); letra(8.5, "normal", 120); doc.text(CREDITO, X, 287); doc.text(`Página ${i} de ${n}`, X + ANCHO, 287, { align: "right" }); }
        doc.save(archivo);
      },
    };
    return api;
  }

  return { leer, guardar, borrar, archivo, numero, informe };
})();
