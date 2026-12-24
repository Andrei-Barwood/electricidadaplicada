/* Página de alimentadores y circuitos. Las corrientes salen del análisis de cargas; el cálculo, de calculo-alimentadores.js. */
(() => {
  "use strict";

  const A = CalculoAlimentadores, { numero } = Proyecto;
  const $ = (id) => document.getElementById(id);
  const guardado = Proyecto.leer(), cargas = guardado.cargas;
  const base = cargas ? A.desdeCargas(cargas, CalculoCargas.evaluar(cargas)) : [];
  $("sin-cargas").hidden = base.length > 0; $("con-cargas").hidden = base.length === 0;
  if (!base.length) return;

  const tri = cargas.sistema === "tri";
  let e = { temp: 30, neutro: "lineal", reunion: Boolean(guardado.reunion), filas: {}, subs: [], ...(guardado.alimentadores || {}) };
  const LETRAS = { alimentador: "Alimentador", sub: "Subalimentador", iluminacion: "Iluminación", enchufes: "Enchufes", motor: "Motor", clima: "Climatización" };

  const ajuste = (t) => {
    const grueso = t.tipo === "alimentador" || t.tipo === "sub", d = e.reunion ? (grueso ? "RZ1K" : "H07Z1") : grueso ? "RVK" : "H07V";
    return { largo: "", cable: d, metodo: grueso ? "B1" : "A1", circuitos: 1, seccion: "", desde: "general", ...(e.filas[t.id] || {}) };
  };

  /* ---------- Cálculo de todo el árbol ---------- */

  let tramos = [];
  function calcular() {
    const temp = +e.temp || 30, listo = {}, dim = (t, previa) => {
      const f = ajuste(t), metodo = A.CABLES[f.cable].metodos.includes(f.metodo) ? f.metodo : A.CABLES[f.cable].metodos[0];
      const r = A.dimensionar({ ...t, largo: +f.largo || 0, cable: f.cable, metodo, circuitos: +f.circuitos || 1, forzada: f.seccion || null, temp, neutro: e.neutro, reunion: e.reunion, previa });
      return { t, f: { ...f, metodo }, r };
    };
    const general = dim(base[0], 0);
    listo.general = general;
    const circuitos = base.slice(1), padre = (t) => { const d = ajuste(t).desde; return e.subs.some((s) => s.id === d) ? d : "general"; };
    const subs = e.subs.map((s) => {
      const c = A.cargaDe(circuitos.filter((t) => padre(t) === s.id), tri);
      return (listo[s.id] = dim({ id: s.id, nombre: s.nombre, desde: "Tablero general", hasta: s.nombre, tipo: "sub", tres: tri, fase: "3F", fp: +cargas.fp || 0.93, ...c }, general.r.total || 0));
    });
    tramos = [general, ...subs.flatMap((s) => [s, ...circuitos.filter((t) => padre(t) === s.t.id).map((t) => ({ ...dim({ ...t, desde: s.t.nombre }, s.r.total || general.r.total || 0), padre: s.t.id }))]), ...circuitos.filter((t) => padre(t) === "general").map((t) => ({ ...dim(t, general.r.total || 0), padre: "general" }))];
    Proyecto.guardar({ alimentadores: e });
  }

  /* ---------- Fichas ---------- */

  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const lista = (l, v) => l.map(([k, n]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${n}</option>`).join("");
  function ficha({ t, f, r }) {
    const id = t.id, campo = (k, n, c) => `<label class="dato"><span>${n}</span>${c.replace("@", `data-id="${id}" data-k="${k}" `)}</label>`;
    const secciones = [["", r.auto ? `Automática: ${numero(r.auto)}` : "Automática"], ...A.S.filter((s) => s >= 1.5).map((s) => [s, `${numero(s)} mm²`])];
    return `<article class="tramo ${t.tipo}" data-tramo="${id}">
      <header>${t.tipo === "sub" ? `<input type="text" class="nombre" data-sub="${id}" value="${escapar(t.nombre)}" aria-label="Nombre del subalimentador" />` : `<h3>${escapar(t.nombre)}</h3>`}
        <p>${LETRAS[t.tipo]}, ${t.tres ? "trifásico" : "monofásico"}${t.fase && tri && !t.tres ? ` en ${t.fase}` : ""}. ${numero(t.kw, 2)} kW, ${numero(t.i)} A${t.in ? `, protección de ${t.in} A` : ""}</p>
        ${t.tipo === "sub" ? `<button type="button" data-quitar="${id}">Quitar</button>` : ""}</header>
      <div class="datos">
        ${campo("largo", "Largo, m", `<input type="text" inputmode="decimal" @value="${escapar(String(f.largo).replace(".", ","))}" autocomplete="off" />`)}
        ${campo("cable", "Cable", `<select @>${lista(Object.entries(A.CABLES).map(([k, c]) => [k, c.nombre]), f.cable)}</select>`)}
        ${campo("metodo", "Instalación", `<select @>${lista(A.CABLES[f.cable].metodos.map((m) => [m, `${m}. ${A.METODOS[m]}`]), f.metodo)}</select>`)}
        ${campo("circuitos", "Circuitos en el ducto", `<input type="text" inputmode="numeric" @value="${escapar(f.circuitos)}" autocomplete="off" />`)}
        ${campo("seccion", "Sección", `<select @>${lista(secciones, f.seccion)}</select>`)}
        ${t.tipo !== "alimentador" && t.tipo !== "sub" && e.subs.length ? campo("desde", "Sale de", `<select @>${lista([["general", "Tablero general"], ...e.subs.map((s) => [s.id, escapar(s.nombre)])], f.desde)}</select>`) : ""}
      </div>
      <div class="salida" id="sal-${id}"></div>
    </article>`;
  }
  const ductoTexto = (f, r) => (r.ducto ? `Ø ${r.ducto} mm` : r.sinTabla ? "Por área ocupada" : ["A2", "B2"].includes(f.metodo) ? "Según el cable" : f.metodo === "D2" ? "Sin ducto" : f.metodo === "E" || f.metodo === "F" ? "Bandeja" : "Fuera de tabla");
  function salida({ t, f, r }) {
    if (r.error) return `<p class="mal">${r.error}</p>`;
    const porque = { minima: "Es la sección mínima permitida.", caida: "La sección la fija la caída de tensión.", capacidad: "La sección la fija la corriente." }[r.porque];
    const c = [["Fase", `${numero(r.s)} mm²`], ["Neutro", r.neutro ? `${numero(r.neutro)} mm²` : "No lleva"], ["Tierra", `${numero(r.pe)} mm²`], ["Ducto", ductoTexto(f, r)], ["Admite", `${numero(r.capacidad)} A`], ["Caída", r.pct ? `${numero(r.pct, 2)} %` : "Falta el largo"], ...(t.tipo === "alimentador" || !r.pct ? [] : [["Acumulada", `${numero(r.total, 2)} %`]])];
    return `<dl>${c.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join("")}</dl>${!f.seccion ? `<p class="porque">${porque}</p>` : ""}${r.avisos.map(([m, p]) => `<p class="mal">${m} <small>${p}</small></p>`).join("")}`;
  }
  const pintarFichas = () => { $("tramos").innerHTML = tramos.map(ficha).join(""); };

  /* ---------- Árbol radial: el radio es la caída acumulada ---------- */

  function arbol() {
    const R = (p) => Math.min(6, p) * 27, hojas = tramos.filter((q) => q.padre), pos = {}, ang = {};
    hojas.forEach((q, i) => { ang[q.t.id] = -Math.PI / 2 + (i * 2 * Math.PI) / hojas.length; });
    e.subs.forEach((s) => { const h = hojas.filter((q) => q.padre === s.id).map((q) => ang[q.t.id]); if (h.length) ang[s.id] = h.reduce((a, b) => a + b, 0) / h.length; });
    const p = (id, total) => { const r = R(total); return [r * Math.cos(ang[id]), r * Math.sin(ang[id])]; };
    const g0 = tramos[0].r.total || 0;
    let g = [[1], [2], [3, "limite"], [4], [5, "limite"]].map(([n, c]) => `<circle class="aro ${c || ""}" r="${R(n)}"/>${c ? `<text class="marca-aro" x="4" y="${-R(n) - 5}">${n} %</text>` : ""}`).join("");
    g += `<circle class="tronco" r="${Math.max(4, R(g0)).toFixed(1)}"/>`;
    const rama = (id, desde, hasta, mal) => { const [x1, y1] = desde, [x2, y2] = hasta; g += `<line class="${mal ? "mala" : ""}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/><circle class="nodo${mal ? " mala" : ""}" cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="5"/>`; };
    tramos.filter((q) => q.t.tipo === "sub" && ang[q.t.id] !== undefined && q.r.pct).forEach((q) => { pos[q.t.id] = p(q.t.id, q.r.total); rama(q.t.id, p(q.t.id, g0), pos[q.t.id], !q.r.ok); });
    hojas.filter((q) => q.r.pct).forEach((q) => rama(q.t.id, pos[q.padre] || p(q.t.id, g0), p(q.t.id, q.r.total), !q.r.ok));
    $("arbol").innerHTML = g;
  }

  /* ---------- Resumen ---------- */

  function resumen() {
    const faltan = tramos.filter((q) => !q.r.error && !q.r.pct), malos = tramos.filter((q) => q.r.error || !q.r.ok), con = tramos.filter((q) => q.r.pct);
    const peor = con.reduce((a, q) => (!a || q.r.total > a.r.total ? q : a), null);
    $("veredicto").textContent = malos.length ? (malos.length === 1 ? "Un tramo no cumple" : `${malos.length} tramos no cumplen`) : faltan.length === tramos.length ? "Ingresa los largos" : faltan.length ? `Cumplen, y faltan ${faltan.length} largos` : "Todos los tramos cumplen";
    $("veredicto-nota").textContent = peor ? `La mayor caída acumulada es ${numero(peor.r.total, 2)} %, en ${peor.t.nombre}. El límite es 3 % por tramo y 5 % en total.` : "La sección que ves ahora alcanza para la corriente. Con el largo se revisa la caída de tensión.";
    $("avisos").innerHTML = malos.map((q) => `<li>${escapar(q.t.nombre)}: ${q.r.error || q.r.avisos.map((a) => a[0]).join(" ")}</li>`).join("");
  }
  function refrescar() {
    calcular();
    tramos.forEach((q) => {
      const c = $(`sal-${q.t.id}`); if (!c) return;
      c.innerHTML = salida(q);
      const s = document.querySelector(`select[data-id="${q.t.id}"][data-k="seccion"]`); if (s) s.options[0].textContent = q.r.auto ? `Automática: ${numero(q.r.auto)}` : "Automática";
    });
    resumen(); arbol();
  }
  function todo() { calcular(); pintarFichas(); refrescar(); }

  /* ---------- Edición ---------- */

  const limpio = (v) => { const q = String(v).trim().replace(",", "."); return q === "" || Number.isNaN(+q) ? "" : Math.max(0, +q); };
  document.addEventListener("input", (ev) => {
    const q = ev.target, { id, k, sub } = q.dataset;
    if (sub) { e.subs.find((s) => s.id === sub).nombre = q.value; document.querySelectorAll(`[data-k="desde"] option[value="${sub}"]`).forEach((o) => { o.textContent = q.value; }); }
    else if (id) {
      e.filas[id] = { ...(e.filas[id] || {}), [k]: q.tagName === "INPUT" ? limpio(q.value) : q.value };
      if (k === "cable" || k === "desde") { todo(); const n = document.querySelector(`[data-id="${id}"][data-k="${k}"]`); if (n) n.focus(); return; }
    } else if (q.id === "temp") e.temp = limpio(q.value) || 30;
    else if (q.id === "neutro") e.neutro = q.value;
    else if (q.id === "reunion") { e.reunion = q.checked; todo(); return; }
    else return;
    refrescar();
  });
  $("agregar-sub").addEventListener("click", () => {
    const n = e.subs.reduce((m, s) => Math.max(m, +s.id.slice(1)), 0) + 1;
    e.subs.push({ id: `S${n}`, nombre: `Tablero de distribución ${n}` }); todo();
    document.querySelector(`[data-sub="S${n}"]`).select();
  });
  $("tramos").addEventListener("click", (ev) => {
    const id = ev.target.dataset.quitar; if (!id) return;
    e.subs = e.subs.filter((s) => s.id !== id); Object.values(e.filas).forEach((f) => { if (f.desde === id) f.desde = "general"; }); delete e.filas[id]; todo(); $("agregar-sub").focus();
  });

  /* ---------- PDF ---------- */

  $("bajar").addEventListener("click", () => {
    const p = Proyecto.leer(), doc = Proyecto.informe("Alimentadores y conductores");
    if (p.nombre) doc.dato("Proyecto", p.nombre);
    if (p.direccion) doc.dato("Ubicación", p.direccion);
    doc.dato("Sistema", tri ? "Trifásico 380/220 V" : "Monofásico 220 V");
    doc.dato("Temperatura ambiente", `${numero(e.temp)} °C`);
    doc.dato("Fecha", new Date().toLocaleDateString("es-CL"));
    doc.titulo("Resultado");
    doc.parrafo(`${$("veredicto").textContent}. ${$("veredicto-nota").textContent}`);
    [...$("avisos").children].forEach((q) => doc.parrafo(`Por corregir: ${q.textContent}`));
    const v = (q, dar) => (q.r.error ? "" : dar(q)), ducto = (q) => v(q, ({ f, r }) => (r.ducto ? String(r.ducto) : ductoTexto(f, r)));
    const grandes = tramos.filter((q) => !q.padre), finos = tramos.filter((q) => q.padre);
    doc.titulo("Cuadro resumen de alimentadores");
    doc.tabla([["Nombre", 27], ["Desde", 20], ["Hasta", 20], ["Fase mm²", 11, 1], ["N mm²", 11, 1], ["TP mm²", 11, 1], ["Cable", 13], ["Largo m", 12, 1], ["kW", 11, 1], ["Prot. A", 11, 1], ["Vp V", 10, 1], ["Ducto mm", 13]],
      grandes.map((q) => [q.t.nombre, q.t.desde, q.t.hasta, v(q, (x) => numero(x.r.s)), v(q, (x) => (x.r.neutro ? numero(x.r.neutro) : "")), v(q, (x) => numero(x.r.pe)), A.CABLES[q.f.cable].nombre, q.f.largo ? numero(q.f.largo) : "", numero(q.t.kw), q.t.in || "", v(q, (x) => (x.r.volts ? numero(x.r.volts, 2) : "")), ducto(q)]));
    doc.titulo("Conductores de los circuitos");
    doc.tabla([["Circuito", 36], ["Sale de", 22], ["Corr. A", 13, 1], ["Prot. A", 12, 1], ["Fase mm²", 12, 1], ["TP mm²", 12, 1], ["Cable", 15], ["Largo m", 13, 1], ["Vp %", 12, 1], ["Total %", 12, 1], ["Ø mm", 11, 1]],
      finos.map((q) => [q.t.nombre, q.t.desde, numero(q.t.i), q.t.in || "", v(q, (x) => numero(x.r.s)), v(q, (x) => numero(x.r.pe)), A.CABLES[q.f.cable].nombre, q.f.largo ? numero(q.f.largo) : "", v(q, (x) => (x.r.pct ? numero(x.r.pct, 2) : "")), v(q, (x) => (x.r.pct ? numero(x.r.total, 2) : "")), v(q, (x) => x.r.ducto || "")]));
    doc.titulo("Criterios");
    const metodos = [...new Set(tramos.map((q) => q.f.metodo))].map((m) => `${m}, ${A.METODOS[m].toLowerCase()}`).join("; ");
    doc.parrafo(`Capacidad según la tabla 4.4 del RIC N°04, con los factores de las tablas 4.6 y 4.7. Instalación: ${metodos}. Ductos según las tablas 4.17 y 4.19, con todos los conductores a la sección mayor. Motores y climatización a 1,25 veces su corriente (RIC N°07).`, 90, 9);
    doc.parrafo("Caída con la resistencia de la tabla 4.1 llevada a la temperatura de servicio y una reactancia de 0,08 ohm/km. Límites de 3 % por tramo y 5 % en total (RIC N°03, 5.1.3). Conductor de protección según el anexo 6.7 del RIC N°06. Falta verificar la capacidad de cortocircuito. Apoyo académico: antes de declarar, revisa los pliegos vigentes en sec.cl.", 90, 9);
    doc.bajar(`alimentadores-${Proyecto.archivo(p.nombre)}.pdf`);
  });

  $("temp").value = String(e.temp).replace(".", ","); $("neutro").value = e.neutro; $("reunion").checked = e.reunion;
  $("neutro").closest(".campo").hidden = !tri;
  todo();
})();
