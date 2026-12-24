/* Página de cortocircuito. Los tramos salen de alimentadores; el cálculo, de calculo-cortocircuito.js. */
(() => {
  "use strict";

  const K = CalculoCortocircuito, A = CalculoAlimentadores, { numero } = Proyecto;
  const $ = (id) => document.getElementById(id);
  const guardado = Proyecto.leer(), cargas = guardado.cargas;
  const base = cargas ? A.desdeCargas(cargas, CalculoCargas.evaluar(cargas)) : [];
  $("sin-cargas").hidden = base.length > 0; $("con-cargas").hidden = base.length === 0;
  if (!base.length) return;

  const tri = cargas.sistema === "tri", tramos = A.arbol(base, { ...A.NUEVO, ...(guardado.alimentadores || {}) }, cargas);
  const e = { tipo: "trafo", kva: 150, ucc: 4, largo: 40, seccion: 50, material: "al", ka: "", curvas: {}, ...(guardado.cortocircuito || {}) };
  let r = null;

  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const amperes = (i) => (i >= 1000 ? `${numero(i / 1000, 2)} kA` : `${numero(i, 0)} A`);
  const energia = (v) => `${numero(v, 0)} A²s`;

  /* ---------- Fichas ---------- */

  function pintar() {
    $("tramos").innerHTML = tramos.map(({ t }) => `<article class="tramo ${t.tipo}">
      <header><h3>${escapar(t.nombre)}</h3><p id="res-${t.id}"></p>
        <label class="curva"><span>Protección</span><select data-id="${t.id}">${Object.entries(K.CURVAS).map(([k, [n]]) => `<option value="${k}"${(e.curvas[t.id] || K.HABITUAL[t.tipo]) === k ? " selected" : ""}>${n}</option>`).join("")}</select></label></header>
      <div class="salida" id="sal-${t.id}"></div></article>`).join("");
  }
  const termico = (f) => (f.termico === "bien" ? ["Cumple", `Aguanta la falla mayor ${f.aguanta >= 5 ? "5 s o más" : `${numero(f.aguanta, 2)} s`}.`, "si"] : ["Ver ficha", `La protección debe dejar pasar menos de ${energia(f.energia)}.`, "ojo"]);
  const disparo = (f) => (f.dispara === null ? ["Falta el largo", "Sin el largo no se puede calcular la falla al final.", "ojo"] : f.dispara ? ["Cumple", `Al final hay ${amperes(f.iMin)} y abre con ${amperes(f.umbral)}.`, "si"] : ["No cumple", `Al final hay ${amperes(f.iMin)} y necesita ${amperes(f.umbral)}.`, "no"]);
  function salida(f) {
    if (f.error) return `<p class="mal">${f.error}</p>`;
    const t = termico(f), d = disparo(f), corte = f.poder ? [`${numero(f.poder)} kA`, `La falla mayor en su tablero es de ${amperes(f.iMax)}${f.q.t.tipo === "alimentador" ? ", y en el empalme se exige 1,2 veces" : ""}.`, "si"] : ["Fuera de lista", f.avisos[0], "no"];
    return `<dl>${[["Poder de corte", corte], ["Esfuerzo térmico", t], ["Disparo al final", d]].map(([n, [v, x, c]]) => `<div class="${c}"><dt>${n}</dt><dd>${v}</dd><p>${x}</p></div>`).join("")}</dl>`;
  }

  /* ---------- Plano de impedancias ----------
     Cada punto es la impedancia vista desde la red: resistencia hacia la derecha, reactancia hacia arriba.
     Un arco reúne las impedancias que dan la misma corriente, así que alejarse del origen es bajar la falla. Radio en escala logarítmica. */
  function plano() {
    const V = tri ? (1.05 * 380) / Math.sqrt(3) : 1.05 * 220, L = 330, H = 300;
    const de = (z) => (tri ? z.fase : z.lazo), filas = r.filas.filter((f) => !f.error), todas = [de(r.z0), ...filas.map((f) => de(f.z))].map(K.modulo);
    const z1 = Math.min(...todas) / 1.7, z2 = Math.max(...todas) * 1.15, radio = (m) => (Math.log(m / z1) / Math.log(z2 / z1)) * L;
    const p = (z) => { const m = K.modulo(z), q = radio(m); return [(q * z.r) / m, (-q * z.x) / m]; };
    let g = `<line class="eje" x1="0" y1="0" x2="${L + 12}" y2="0"/><line class="eje" x1="0" y1="0" x2="0" y2="${-H}"/><text class="eje-t" x="${L + 12}" y="18" text-anchor="end">Resistencia</text><text class="eje-t" x="6" y="${-H + 4}">Reactancia</text>`;
    [50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100].forEach((i) => { const q = radio(V / i); if (q > 26 && q < L - 6) g += `<path class="arco" d="M0 ${-Math.min(q, 1e4)}A${q} ${q} 0 0 1 ${q} 0"/><text class="arco-t" x="${(q * 0.79).toFixed(1)}" y="${(-q * 0.62).toFixed(1)}">${i >= 1000 ? `${i / 1000} kA` : `${i} A`}</text>`; });
    const o = p(de(r.z0));
    filas.forEach((f) => { const [x1, y1] = p(de(f.ini)), [x2, y2] = p(de(f.z)), c = f.dispara === false || !f.poder ? "mala" : f.q.padre ? "" : "gruesa"; if (Math.hypot(x2 - x1, y2 - y1) > 0.5) g += `<line class="via ${c}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/><circle class="nodo ${c}" cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${f.q.padre ? 4.5 : 6.5}"/>`; });
    g += `<line class="via red" x1="0" y1="0" x2="${o[0].toFixed(1)}" y2="${o[1].toFixed(1)}"/><circle class="nodo red" cx="${o[0].toFixed(1)}" cy="${o[1].toFixed(1)}" r="7"/>`;
    $("plano").innerHTML = g;
  }

  /* ---------- Resultado ---------- */

  function calcular() {
    Proyecto.guardar({ cortocircuito: e });
    r = K.evaluar(tramos, e, e.curvas, tri);
    document.querySelectorAll("[data-fuente]").forEach((q) => { q.hidden = q.dataset.fuente !== e.tipo; });
    $("resultado").hidden = !r; $("falta").hidden = Boolean(r); $("bajar").disabled = !r;
    if (!r) return;
    const malos = r.filas.filter((f) => f.error || f.avisos.length), fichas = r.filas.filter((f) => f.termico === "ficha"), sinLargo = r.filas.filter((f) => !f.error && f.dispara === null);
    $("icc").textContent = amperes(r.iEmpalme);
    $("veredicto").textContent = malos.length ? (malos.length === 1 ? "Un tramo no cumple" : `${malos.length} tramos no cumplen`) : sinLargo.length ? "Faltan largos por ingresar" : "Las protecciones responden";
    const notas = [];
    if (sinLargo.length) notas.push(`Hay ${sinLargo.length} ${sinLargo.length === 1 ? "tramo" : "tramos"} sin largo: ingrésalo en alimentadores.`);
    if (fichas.length) notas.push(`En ${fichas.length === 1 ? "un tramo" : `${fichas.length} tramos`} hay que revisar la energía que deja pasar la protección, en la ficha del fabricante.`);
    $("notas").replaceChildren(...notas.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
    $("avisos").innerHTML = malos.map((f) => `<li>${escapar(f.q.t.nombre)}: ${f.error || f.avisos.join(" ")}</li>`).join("");
    r.filas.forEach((f) => { const { t } = f.q; $(`sal-${t.id}`).innerHTML = salida(f); $(`res-${t.id}`).textContent = f.error ? "" : `${numero(f.q.r.s)} mm²${f.q.f.largo ? `, ${numero(f.q.f.largo)} m` : ""}${t.in ? `, protección de ${t.in} A` : t.tipo === "motor" ? `, motor de ${numero(t.i)} A` : ""}`; });
    plano();
  }

  const limpio = (v) => { const q = String(v).trim().replace(",", "."); return q === "" || Number.isNaN(+q) ? "" : Math.max(0, +q); };
  document.addEventListener("input", (ev) => {
    const q = ev.target;
    if (q.dataset.id) e.curvas[q.dataset.id] = q.value;
    else if (q.name === "tipo") e.tipo = q.value;
    else if (q.id === "material") e.material = q.value;
    else if (["kva", "ucc", "largo", "seccion", "ka"].includes(q.id)) e[q.id] = limpio(q.value);
    else return;
    calcular();
  });

  /* ---------- PDF ---------- */

  $("bajar").addEventListener("click", () => {
    const p = Proyecto.leer(), doc = Proyecto.informe("Corrientes de cortocircuito");
    if (p.nombre) doc.dato("Proyecto", p.nombre);
    if (p.direccion) doc.dato("Ubicación", p.direccion);
    doc.dato("Sistema", tri ? "Trifásico 380/220 V" : "Monofásico 220 V");
    doc.dato("Red", e.tipo === "dato" ? `${numero(e.ka, 2)} kA en el empalme, informados por la distribuidora` : `Transformador de ${numero(e.kva)} kVA, Ucc ${numero(e.ucc, 2)} %${+e.largo ? `, y ${numero(e.largo)} m de ${numero(e.seccion, 1)} mm² de ${e.material === "al" ? "aluminio" : "cobre"}` : ""}`);
    doc.dato("Cortocircuito en el empalme", `${amperes(r.iEmpalme)}, ${tri ? "trifásico" : "fase a neutro"}`);
    doc.dato("Fecha", new Date().toLocaleDateString("es-CL"));
    doc.titulo("Resultado");
    doc.parrafo(`${$("veredicto").textContent}.`);
    [...$("notas").children].forEach((q) => doc.parrafo(q.textContent));
    [...$("avisos").children].forEach((q) => doc.parrafo(`Por corregir: ${q.textContent}`));
    doc.titulo("Corrientes y protecciones");
    doc.tabla([["Tramo", 30], ["Fase mm²", 11, 1], ["Largo m", 12, 1], ["Prot. A", 11, 1], ["Tipo", 21], ["Icc máx. kA", 15, 1], ["Corte kA", 12, 1], ["Aguanta s", 15, 1], ["Icc mín. A", 14, 1], ["Dispara A", 14, 1], ["Cumple", 15]],
      r.filas.map((f) => (f.error ? [f.q.t.nombre, "", "", "", f.error, "", "", "", "", "", "No"] : [f.q.t.nombre, numero(f.q.r.s), f.q.f.largo ? numero(f.q.f.largo) : "", f.q.t.in || numero(f.q.t.i), K.CURVAS[f.curva][0], numero(f.iMax / 1000, 2), f.poder ? numero(f.poder) : "", f.termico === "bien" ? (f.aguanta >= 5 ? "5 o más" : numero(f.aguanta, 2)) : "Ver ficha", f.iMin ? numero(f.iMin, 0) : "", numero(f.umbral, 0), f.avisos.length ? "No" : f.dispara === null ? "Falta" : "Sí"])));
    const fichas = r.filas.filter((f) => f.termico === "ficha");
    if (fichas.length) { doc.titulo("Energía máxima que puede dejar pasar la protección"); doc.tabla([["Tramo", 80], ["Icc máxima kA", 40, 1], ["I²t máximo A²s", 50, 1]], fichas.map((f) => [f.q.t.nombre, numero(f.iMax / 1000, 2), numero(f.energia, 0)])); }
    doc.titulo("Criterios");
    doc.parrafo("Método de las impedancias, con factores de tensión 1,05 y 0,95 (IEC 60909). Icc máxima al comienzo del tramo, con el conductor a 20 °C; Icc mínima al final, fase a tierra o a neutro, a la temperatura de servicio. Red con resistencia de 0,2 veces su impedancia. Conductores según la tabla 4.1 del RIC N°04.", 90, 9);
    doc.parrafo("Poder de corte de 1,2 veces en el empalme (RIC N°01, 8.2). Esfuerzo térmico con k = 115 en cables de 70 °C y 143 en XLPE; si el conductor aguanta menos de 0,1 s se compara con el I²t del fabricante. Disparo magnético: 5, 10 y 20 veces la nominal en curvas B, C y D, y 13 en guardamotor. Los niveles informados por la distribuidora prevalecen (RIC N°18, 6.2.3.2.7). Apoyo académico: revisa los pliegos vigentes en sec.cl.", 90, 9);
    doc.bajar(`cortocircuito-${Proyecto.archivo(p.nombre)}.pdf`);
  });

  document.querySelectorAll('[name="tipo"]').forEach((q) => { q.checked = q.value === e.tipo; });
  ["kva", "ucc", "largo", "seccion", "ka"].forEach((k) => { $(k).value = String(e[k]).replace(".", ","); });
  $("material").value = e.material;
  $("ka-nota").textContent = tri ? "Cortocircuito trifásico en el empalme." : "Cortocircuito de fase a neutro en el empalme.";
  pintar(); calcular();
})();
