/* Página del análisis de cargas: tablas editables, resultado y cuadro en PDF. El cálculo está en calculo-cargas.js. */
(() => {
  "use strict";

  const C = CalculoCargas, { numero } = Proyecto;
  const $ = (id) => document.getElementById(id);
  const FASES = [["L1", "L1"], ["L2", "L2"], ["L3", "L3"], ["3F", "3F"]];
  const w = (v) => numero(v, 0), kw = (v) => numero(v, 1), a = (v) => numero(v, 1);

  /* ---------- Tablas ----------
     Columnas: [clave, título, tipo, extra]. "ver" decide si la columna aplica; "sale" es un resultado. */
  const TABLAS = {
    alumbrado: {
      nuevo: (e) => ({ lugar: "", luces: "", wluz: 100, enchufes: "", otros: "", fase: siguiente(e), cocina: false }),
      cols: [
        ["lugar", "Ubicación", "texto"], ["luces", "Luces", "numero"], ["wluz", "W por luz", "numero"], ["enchufes", "Enchufes", "numero"], ["otros", "Otros, W", "numero"],
        ["cocina", "Cocina o lavadero", "tilde", { ver: (e) => e.consumidor === "casa" }], ["fase", "Fase", "opciones", { ver: (e) => e.sistema === "tri", lista: () => FASES }],
        ["w", "Potencia", "sale", { dar: (r) => `${w(r.w)} W` }], ["i", "Corriente", "sale", { dar: (r) => `${a(r.i)} A` }], ["d", "Protección", "sale", { dar: (r) => (r.disyuntor ? `${r.disyuntor} A` : r.w ? "Dividir" : "") }],
      ],
    },
    fuerza: {
      nuevo: (e) => ({ lugar: "", clase: e.sistema === "tri" ? "motor" : "equipo", kw: "3", rpm: "1500", w: "", cantidad: 1, fase: siguiente(e) }),
      cols: [
        ["lugar", "Equipo y ubicación", "texto"], ["clase", "Tipo", "opciones", { ver: (e) => e.sistema === "tri", lista: () => [["motor", "Motor"], ["equipo", "Equipo"]] }],
        ["kw", "Motor", "opciones", { ver: (e, f) => esMotor(e, f), lista: () => [...C.MOTORES.keys()].map((k) => [String(k), `${numero(k, 2)} kW`]) }],
        ["rpm", "Velocidad", "opciones", { ver: (e, f) => esMotor(e, f), lista: () => C.RPM.map((v) => [String(v), `${w(v)} rpm`]) }],
        ["w", "W por equipo", "numero", { ver: (e, f) => !esMotor(e, f) }], ["cantidad", "Cantidad", "numero"], ["fase", "Fase", "opciones", { ver: (e, f) => e.sistema === "tri" && !esMotor(e, f), lista: () => FASES }],
        ["t", "Potencia", "sale", { dar: (r) => `${w(r.w)} W` }], ["i", "In por unidad", "sale", { dar: (r) => `${a(r.i)} A` }],
      ],
    },
    clima: {
      nuevo: (e) => ({ lugar: "", cantidad: 1, w: "", fase: siguiente(e) }),
      cols: [
        ["lugar", "Artefacto y ubicación", "texto"], ["cantidad", "Cantidad", "numero"], ["w", "W por equipo", "numero"], ["fase", "Fase", "opciones", { ver: (e) => e.sistema === "tri", lista: () => FASES }],
        ["t", "Potencia", "sale", { dar: (r) => `${w(r.w)} W` }], ["i", "Corriente", "sale", { dar: (r) => `${a(r.i)} A` }], ["d", "Protección", "sale", { dar: (r) => (r.disyuntor ? `${r.disyuntor} A` : r.w ? "Dividir" : "") }],
      ],
    },
  };
  const nuevoId = () => Math.random().toString(36).slice(2, 8); // identifica el circuito aunque cambie de lugar
  const esMotor = (e, f) => e.sistema === "tri" && f.clase !== "equipo";
  const siguiente = (e) => `L${((e.alumbrado.length + e.clima.length) % 3) + 1}`;

  const EJEMPLOS = {
    casa: { sistema: "mono", consumidor: "casa", superficie: 70, alumbrado: [
      { lugar: "Luces interiores y patio", luces: 11, wluz: 100 }, { lugar: "Enchufes dormitorios y living", enchufes: 9 }, { lugar: "Enchufes cocina y lavadero", enchufes: 5, cocina: true }], fuerza: [], clima: [] },
    local: { sistema: "tri", consumidor: "comercio", alumbrado: [
      { lugar: "Luces sala de ventas", luces: 24, wluz: 40, fase: "L1" }, { lugar: "Letrero y vitrina", otros: 1200, fase: "L2" }, { lugar: "Enchufes sala", enchufes: 10, fase: "L3" }, { lugar: "Enchufes cajas", enchufes: 6, fase: "L1" }, { lugar: "Bodega", luces: 6, wluz: 100, enchufes: 4, fase: "L2" }], fuerza: [],
    clima: [{ lugar: "Aire acondicionado sala", cantidad: 1, w: 3500, fase: "3F" }] },
    taller: { sistema: "tri", consumidor: "otro", alumbrado: [
      { lugar: "Luces galpón", luces: 12, wluz: 150, fase: "L1" }, { lugar: "Enchufes mesones", enchufes: 8, fase: "L2" }, { lugar: "Oficina", luces: 4, wluz: 40, enchufes: 6, fase: "L3" }],
    fuerza: [{ lugar: "Compresor", clase: "motor", kw: "7.5", rpm: "1500", cantidad: 1 }, { lugar: "Tornos", clase: "motor", kw: "4", rpm: "1500", cantidad: 2 }, { lugar: "Extractor", clase: "motor", kw: "1.5", rpm: "1000", cantidad: 1 }], clima: [] },
  };

  /* ---------- Estado ---------- */

  const guardado = Proyecto.leer(), DE_TIPO = { vivienda: "casa", edificio: "casa", comercio: "comercio" };
  const vacio = () => ({ sistema: "mono", consumidor: DE_TIPO[guardado.tipo] || "otro", viviendas: 1, superficie: "", fp: 0.93, alumbrado: [], fuerza: [], clima: [] });
  let e = { ...vacio(), ...(guardado.cargas || {}) }, r = null;
  if (!C.CONSUMIDORES[e.consumidor]) e.consumidor = "otro";
  if (!e.alumbrado.length && !e.fuerza.length && !e.clima.length) e.alumbrado.push(TABLAS.alumbrado.nuevo(e));
  const identificar = () => Object.keys(TABLAS).forEach((t) => e[t].forEach((c) => { if (!c.id) c.id = nuevoId(); }));

  /* ---------- Dibujo de las tablas ---------- */

  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function celda(t, i, f, [clave, titulo, tipo, x = {}]) {
    if (tipo === "sale") return `<span class="sale" data-sale="${clave}"></span>`;
    const base = `data-t="${t}" data-i="${i}" data-k="${clave}" aria-label="${titulo}, circuito ${i + 1}"`;
    if (tipo === "opciones") return `<select ${base}>${x.lista().map(([v, n]) => `<option value="${v}"${String(f[clave]) === v ? " selected" : ""}>${n}</option>`).join("")}</select>`;
    if (tipo === "tilde") return `<input type="checkbox" ${base}${f[clave] ? " checked" : ""} />`;
    return `<input type="text" ${tipo === "numero" ? 'inputmode="decimal" class="num"' : ""} ${base} value="${escapar(tipo === "numero" ? String(f[clave] ?? "").replace(".", ",") : f[clave])}" autocomplete="off" />`;
  }
  function pintarTabla(t) {
    const def = TABLAS[t], filas = e[t], caja = $(`t-${t}`);
    const cols = def.cols.filter(([, , , x]) => !x || !x.ver || (filas.length ? filas.some((f) => x.ver(e, f)) : false));
    caja.innerHTML = !filas.length ? "" : `<table><thead><tr><th scope="col">N°</th>${cols.map(([k, n, tipo]) => `<th scope="col" class="c-${k} ${tipo}">${n}</th>`).join("")}<th><span class="oculto">Quitar</span></th></tr></thead><tbody>${
      filas.map((f, i) => `<tr data-fila="${i}"><th scope="row">${i + 1}</th>${cols.map((c) => { const va = !c[3] || !c[3].ver || c[3].ver(e, f); return `<td class="c-${c[0]} ${c[2]}${va ? "" : " nada"}" data-titulo="${c[1]}">${va ? celda(t, i, f, c) : ""}</td>`; }).join("")}
        <td class="quitar"><button type="button" data-quitar="${t}" data-i="${i}" aria-label="Quitar circuito ${i + 1}">×</button></td></tr>`).join("")}</tbody></table>`;
  }
  const pintarTablas = () => Object.keys(TABLAS).forEach(pintarTabla);

  function pintarOpciones() {
    $("sistema").querySelectorAll("input").forEach((q) => { q.checked = q.value === e.sistema; });
    $("consumidor").value = e.consumidor; $("fp").value = String(e.fp).replace(".", ","); $("superficie").value = e.superficie || ""; $("viviendas").value = e.viviendas;
    document.querySelectorAll("[data-casa]").forEach((q) => { q.hidden = e.consumidor !== "casa"; });
  }

  /* ---------- Resultado ---------- */

  const potenciaMotor = (f) => esMotor(e, f);
  function figura() {
    // Área del círculo de demanda respecto del de potencia instalada = factor global.
    const R = 132, d = R * Math.sqrt(r.factor || 0);
    let g = `<circle r="${R}" class="instalada"/><circle r="${d.toFixed(1)}" class="demanda"/>`;
    if (e.sistema === "tri" && r.instalada) {
      const max = Math.max(...r.fases) || 1, v = r.fases.map((f, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / 3, q = (R * f) / max; return [q * Math.cos(t), q * Math.sin(t)]; });
      g += `<polygon class="ideal" points="${[0, 1, 2].map((i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / 3; return `${(R * Math.cos(t)).toFixed(1)},${(R * Math.sin(t)).toFixed(1)}`; }).join(" ")}"/><polygon class="fases" points="${v.map((p) => p.map((c) => c.toFixed(1)).join()).join(" ")}"/>`;
      v.forEach(([x, y], i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / 3; g += `<circle class="punta" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6"/><text x="${((R + 17) * Math.cos(t)).toFixed(1)}" y="${((R + 17) * Math.sin(t) + 5).toFixed(1)}">L${i + 1}</text>`; });
    }
    $("figura").innerHTML = g;
  }

  function empalmeEnPalabras() {
    const q = r.empalme, tri = e.sistema === "tri", nombre = (f) => `${tri ? "Trifásico" : "Monofásico"} de ${f[0]} A, ${kw(f[1])} kW`;
    if (!q) return ["Ingresa las cargas", ""];
    if (q.estado === "trifasico") return ["Pasa a trifásico", `Los empalmes monofásicos normalizados llegan a ${kw(q.mayor[1])} kW y ${q.mayor[0]} A.`];
    if (q.estado === "media") return ["Media tensión", `Los empalmes de baja tensión normalizados llegan a ${kw(q.mayor[1])} kW y ${w(q.mayor[0])} A.`];
    if (q.estado === "supera") return ["Ningún normalizado calza", `El menor que cubre la demanda es el de ${q.fila[0]} A, ${kw(q.fila[1])} kW, pero supera los ${kw(r.instalada)} kW que declaras. ${q.tope ? `El mayor permitido es el de ${q.tope[0]} A, ${kw(q.tope[1])} kW` : "Ninguno queda bajo lo declarado"} (RIC N°01, 5.3). Ajusta las cargas o consúltalo con la distribuidora.`];
    return [nombre(q.fila), r.instalada && q.fila[1] > r.instalada ? "Es el mínimo de 25 A que se exige a las viviendas." : "Es el menor normalizado que cubre la demanda sin superar lo declarado."];
  }

  function calcular() {
    identificar();
    r = C.evaluar(e);
    Proyecto.guardar({ cargas: e });
    Object.entries(TABLAS).forEach(([t, def]) => {
      r[t].forEach((res, i) => def.cols.forEach(([k, , tipo, x]) => { if (tipo !== "sale") return; const c = document.querySelector(`#t-${t} [data-fila="${i}"] [data-sale="${k}"]`); if (c) c.textContent = res.w ? x.dar(res) : "0"; }));
      $(`s-${t}`).textContent = `${kw(r[{ alumbrado: "kwA", fuerza: "kwF", clima: "kwC" }[t]])} kW`;
    });
    $("instalada").textContent = `${kw(r.instalada)} kW`;
    $("demanda").textContent = `${kw(r.demanda)} kW`;
    $("corriente").textContent = `${a(r.iMax)} A`;
    $("corriente-nota").textContent = e.sistema === "tri" ? (r.desequilibrio > 0.005 ? "en la fase más cargada" : "por fase") : `a ${220} V`;
    const [titulo, nota] = empalmeEnPalabras();
    $("empalme").textContent = titulo; $("empalme-nota").textContent = nota;
    $("empalme-caja").classList.toggle("ojo", Boolean(r.empalme && r.empalme.estado !== "bien"));
    const partes = [];
    if (r.kwA) partes.push(`Alumbrado: ${kw(r.kwA)} kW${r.viviendas > 1 ? ` por vivienda, ${r.viviendas} viviendas con simultaneidad ${numero(r.fs, 2)}` : ""}, con demanda de ${kw(r.demA)} kW según la tabla 3.1 del RIC N°03 para ${C.CONSUMIDORES[e.consumidor].nombre.toLowerCase()}.`);
    if (r.kwF + r.kwC) partes.push("Fuerza y climatización van completas: un factor menor exige un estudio que lo justifique.");
    $("detalle").replaceChildren(...partes.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
    const tri = e.sistema === "tri";
    $("fases").hidden = !tri || !r.instalada;
    if (tri) $("fases-texto").textContent = `L1 ${kw(r.fases[0] / 1000)} kW, L2 ${kw(r.fases[1] / 1000)} kW, L3 ${kw(r.fases[2] / 1000)} kW. ${r.desequilibrio > 0.005 ? `La más cargada está ${numero(r.desequilibrio * 100, 0)} % sobre el promedio.` : "Fases equilibradas."}`;
    $("avisos").innerHTML = r.avisos.map(([t, p]) => `<li>${t} <small>${p}</small></li>`).join("");
    $("a-documentos").textContent = `Ver qué documentos exige con ${kw(r.instalada)} kW`;
    $("a-alimentadores").classList.toggle("apagado", !r.instalada);
    $("a-documentos").classList.toggle("apagado", !r.instalada); $("bajar").disabled = !r.instalada;
    figura();
  }

  /* ---------- Edición ---------- */

  // "1.250,5" y "1.250" son miles; "1.5" es decimal
  const limpio = (v) => { let q = String(v).trim(); if (q.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(q)) q = q.replace(/\./g, "").replace(",", "."); return q === "" || Number.isNaN(+q) ? "" : Math.max(0, +q); };
  document.addEventListener("input", (ev) => {
    const q = ev.target, { t, i, k } = q.dataset;
    if (t) {
      const tipo = TABLAS[t].cols.find((c) => c[0] === k)[2];
      e[t][i][k] = tipo === "tilde" ? q.checked : tipo === "numero" ? limpio(q.value) : q.value;
      if (k === "clase") { pintarTabla(t); document.querySelector(`[data-t="${t}"][data-i="${i}"][data-k="${k}"]`).focus(); }
    } else if (q.name === "sistema") { e.sistema = q.value; pintarTablas(); }
    else if (q.id === "consumidor") { e.consumidor = q.value; pintarOpciones(); pintarTablas(); }
    else if (["fp", "superficie", "viviendas"].includes(q.id)) e[q.id] = limpio(q.value);
    else return;
    calcular();
  });
  document.addEventListener("click", (ev) => {
    const q = ev.target.closest("button"); if (!q) return;
    if (q.dataset.agregar) {
      const t = q.dataset.agregar; e[t].push(TABLAS[t].nuevo(e)); pintarTabla(t); calcular();
      document.querySelector(`#t-${t} [data-fila="${e[t].length - 1}"] input`).focus();
    } else if (q.dataset.quitar) {
      const t = q.dataset.quitar; e[t].splice(+q.dataset.i, 1); pintarTabla(t); calcular(); document.querySelector(`[data-agregar="${t}"]`).focus();
    } else if (q.dataset.ejemplo) {
      const hay = [...e.alumbrado, ...e.fuerza, ...e.clima].some((c) => c.lugar || c.luces || c.enchufes || c.otros || c.w);
      if (hay && !confirm("El ejemplo reemplaza las cargas que ya ingresaste. ¿Continuar?")) return;
      e = { ...vacio(), ...structuredClone(EJEMPLOS[q.dataset.ejemplo]) }; todo();
    }
  });
  $("equilibrar").addEventListener("click", () => { C.equilibrar(e); pintarTablas(); calcular(); });
  $("limpiar").addEventListener("click", () => { if (!confirm("Se borran todas las cargas de este proyecto. ¿Continuar?")) return; e = vacio(); e.alumbrado.push(TABLAS.alumbrado.nuevo(e)); todo(); });
  $("a-documentos").addEventListener("click", () => {
    const tipo = e.consumidor === "casa" ? (r.viviendas > 1 ? "edificio" : "vivienda") : e.consumidor === "comercio" ? "comercio" : guardado.tipo || "otro";
    Proyecto.guardar({ kw: Math.round(r.instalada * 100) / 100, tipo, tableros: [r.kwA, r.kwF, r.kwC].filter(Boolean).length > 1 || Boolean(guardado.tableros) });
  });

  /* ---------- PDF ---------- */

  $("bajar").addEventListener("click", () => {
    const p = Proyecto.leer(), doc = Proyecto.informe("Análisis de cargas"), tri = e.sistema === "tri";
    if (p.nombre) doc.dato("Proyecto", p.nombre);
    if (p.direccion) doc.dato("Ubicación", p.direccion);
    doc.dato("Sistema", tri ? "Trifásico 380/220 V" : "Monofásico 220 V");
    doc.dato("Consumidor", C.CONSUMIDORES[e.consumidor].nombre + (r.viviendas > 1 ? `, ${r.viviendas} viviendas con un empalme` : ""));
    doc.dato("Potencia instalada", `${kw(r.instalada)} kW`);
    doc.dato("Demanda máxima", `${kw(r.demanda)} kW, ${a(r.iMax)} A`);
    const [t1, t2] = empalmeEnPalabras();
    doc.dato("Empalme", t1); doc.dato("Fecha", new Date().toLocaleDateString("es-CL"));
    doc.titulo("Resultado");
    if (t2) doc.parrafo(t2);
    [...$("detalle").children].forEach((q) => doc.parrafo(q.textContent));
    if (tri) doc.parrafo(`Reparto por fase: ${$("fases-texto").textContent}`);
    r.avisos.forEach(([t, q]) => doc.parrafo(`Por corregir: ${t} (${q})`));
    const con = (l, res) => l.map((c, i) => [c, res[i], i + 1]).filter(([, q]) => q.w > 0), f = (c) => (tri ? c.fase || "L1" : "F");
    const A = con(e.alumbrado, r.alumbrado), F = con(e.fuerza, r.fuerza), K = con(e.clima, r.clima), tot = (l) => l.reduce((s, [, q]) => s + q.w, 0), cen = (l) => l.reduce((s, [, q]) => s + q.centros, 0);
    if (A.length) { doc.titulo("Cuadro de cargas de alumbrado"); doc.tabla([["Cto.", 11], ["Luces", 13, 1], ["Ench.", 13, 1], ["Otros W", 17, 1], ["Centros", 16, 1], ["Potencia W", 21, 1], ["Fase", 12], ["Corriente A", 21, 1], ["Disy. A", 14, 1], ["Ubicación", 32]],
      A.map(([c, q, n]) => [n, c.luces || 0, c.enchufes || 0, w(c.otros || 0), q.centros, w(q.w), f(c), a(q.i), q.disyuntor || "Dividir", c.lugar]), ["Total", "", "", "", cen(A), w(tot(A)), "", "", "", ""]); }
    if (F.length) { doc.titulo("Cuadro de cargas de fuerza"); doc.tabla([["Cto.", 11], ["Tipo", 24], ["kW", 14, 1], ["CV", 13, 1], ["rpm", 15, 1], ["Cant.", 13, 1], ["In A", 15, 1], ["Fase", 12], ["Total kW", 18, 1], ["Ubicación", 35]],
      F.map(([c, q, n]) => { const m = potenciaMotor(c), u = m ? +c.kw : c.w / 1000; return [n, m ? "Motor" : "Equipo", numero(u, 2), m ? numero(C.enCV(c.kw), 1) : "", m ? w(c.rpm) : "", c.cantidad, a(q.i), m ? "3F" : f(c), numero(q.w / 1000, 2), c.lugar]; }), ["Total", "", "", "", "", "", "", "", numero(tot(F) / 1000, 2), ""]); }
    if (K.length) { doc.titulo("Cuadro de cargas de climatización"); doc.tabla([["Cto.", 11], ["Cantidad", 18, 1], ["W c/u", 18, 1], ["Potencia W", 23, 1], ["Fase", 13], ["Corriente A", 23, 1], ["Disy. A", 16, 1], ["Ubicación", 48]],
      K.map(([c, q, n]) => [n, c.cantidad, w(c.w), w(q.w), f(c), a(q.i), q.disyuntor || "Dividir", c.lugar]), ["Total", cen(K), "", w(tot(K)), "", "", "", ""]); }
    if ([A, F, K].filter((l) => l.length).length > 1) { doc.titulo("Cuadro resumen de cargas"); doc.tabla([["Tablero", 60], ["Circuitos o equipos", 50, 1], ["Potencia kW", 60, 1]],
      [["Alumbrado (T.D.A.)", A.length, r.kwA], ["Fuerza (T.D.F.)", F.length, r.kwF], ["Climatización (T.D.C.)", K.length, r.kwC]].filter((q) => q[1]).map(([n, q, v]) => [n, q, numero(v, 2)]), ["Potencia total", "", numero(r.kwA + r.kwF + r.kwC, 2)]); }
    doc.titulo("Criterios");
    doc.parrafo(`Enchufes a 250 W por centro y circuitos cargados hasta el 90 % de su protección (RIC N°10, 5.1.4). Demanda de alumbrado según la tabla 3.1${r.viviendas > 1 ? " y simultaneidad según la tabla 3.2" : ""} del RIC N°03. Corriente de motores según el anexo 7.1 del RIC N°07. Empalmes normalizados del anexo 1.3 del RIC N°01. Factor de potencia de las demás cargas: ${numero(e.fp || 0.93, 2)}.`, 90, 9);
    doc.parrafo("Cuadros según el anexo 18.4 del RIC N°18; conductores, ductos y diferenciales se definen al calcular los circuitos. Apoyo académico: antes de declarar, revisa los pliegos vigentes en sec.cl.", 90, 9);
    doc.bajar(`cargas-${Proyecto.archivo(p.nombre)}.pdf`);
  });

  function todo() { pintarOpciones(); pintarTablas(); calcular(); }
  todo();
})();
