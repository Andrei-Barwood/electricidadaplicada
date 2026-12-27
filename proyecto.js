/* Lo que comparten las páginas de proyecto eléctrico: tema, menú y datos guardados.
   Los datos quedan solo en este navegador, y cada paso retoma lo que se ingresó en el anterior. */
const Proyecto = (() => {
  "use strict";

  const CLAVE = "ea-proyecto";

  function leer() {
    try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { return {}; }
  }
  function guardar(cambios) {
    const datos = { ...leer(), ...cambios };
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* sin almacenamiento: vale para esta visita */ }
    avisar.forEach((f) => f());
    return datos;
  }
  const avisar = [], alGuardar = (f) => avisar.push(f); // quien quiera saber que algo cambió

  /* Fotos de la verificación, en la base del navegador. Sin ella, por ejemplo en navegación privada, responde null.
     fn recibe el almacén y devuelve una petición; el resultado llega cuando la transacción termina completa. */
  let base = null;
  const abrirBase = () => (base = base || new Promise((si) => { try { const p = indexedDB.open("ea-verificacion", 1); p.onupgradeneeded = () => p.result.createObjectStore("fotos", { keyPath: "id" }); p.onsuccess = () => si(p.result); p.onerror = () => si(null); } catch (e) { si(null); } }));
  async function fotos(modo, fn) { const b = await abrirBase(); if (!b) return null; return new Promise((si) => { let q; const t = b.transaction("fotos", modo); t.oncomplete = () => si(q && q.result !== undefined ? q.result : true); t.onerror = t.onabort = () => si(null); q = fn(t.objectStore("fotos")); }); }
  // Borra solo lo de un paso: los demás conservan lo suyo
  function borrar(claves) {
    const datos = leer();
    claves.forEach((k) => delete datos[k]);
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); } catch (e) { /* nada que borrar */ }
  }
  const archivo = (nombre) => (nombre || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "proyecto";

  // Etapas del proyecto y sus pasos, en orden. El menú de cada página sale de aquí.
  const ETAPAS = [
    ["Proyecto", [["documentos", "Documentos"], ["cargas", "Cargas"], ["alimentadores", "Alimentadores"], ["iluminacion", "Iluminación"]]],
    ["Seguridad", [["cortocircuito", "Cortocircuito"], ["tierra", "Tierra"], ["protecciones", "Protecciones"], ["emergencia", "Emergencia"]]],
    ["Energía", [["solar", "Solar"], ["eolica", "Eólica"], ["eficiencia", "Eficiencia"]]],
    ["Especial", [["recintos", "Médicos"], ["ascensores", "Ascensores"], ["piscinas", "Piscinas"], ["recarga", "Vehículos"]]],
    ["Entrega", [["verificacion", "Verificación"], ["explicativa", "Memoria"], ["mantenimiento", "Mantenimiento"]]],
  ];
  const menu = document.getElementById("pasos"), actual = location.pathname.split("/").pop().replace(".html", ""), mia = Math.max(0, ETAPAS.findIndex(([, l]) => l.some(([f]) => f === actual)));
  menu.innerHTML = `<div class="etapas">${ETAPAS.map(([n], i) => `<button type="button" aria-controls="etapa-${i}">${n}</button>`).join("")}</div>${ETAPAS.map(([, l], i) => `<div class="pasos" id="etapa-${i}">${l.map(([f, n]) => `<a href="${f}.html"${f === actual ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</div>`).join("")}`;
  const botones = [...menu.querySelectorAll("button")], filas = [...menu.querySelectorAll(".pasos")];
  const abrirEtapa = (k) => { botones.forEach((b, i) => b.setAttribute("aria-expanded", String(i === k))); filas.forEach((f, i) => { f.hidden = i !== k; }); };
  botones.forEach((b, i) => b.addEventListener("click", () => abrirEtapa(i))); abrirEtapa(mia);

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

  return { leer, guardar, borrar, archivo, numero, alGuardar, fotos };
})();
