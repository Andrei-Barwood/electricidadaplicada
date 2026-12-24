/* Página de iluminación: recintos, luminarias y su distribución. El cálculo está en calculo-iluminacion.js. */
(() => {
  "use strict";

  const I = CalculoIluminacion, { numero } = Proyecto, $ = (id) => document.getElementById(id);
  const guardado = Proyecto.leer(), nuevoId = () => Math.random().toString(36).slice(2, 8);
  const e = guardado.iluminacion && guardado.iluminacion.recintos ? guardado.iluminacion : { recintos: [] };
  const crear = (x = {}) => ({ id: nuevoId(), ...I.NUEVO, ...x });
  if (!e.recintos.length) e.recintos.push(crear(guardado.tipo === "vivienda" ? { act: "Vivienda, nivel sugerido/Living, comedor o estar", ...I.deLuminaria(4) } : {}));
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nombre = (g) => g.nombre || g.act.split("/")[1], coma = (v) => String(v ?? "").replace(".", ",");

  function ficha(g) {
    const campo = (k, n, clase = "", x = "") => `<label class="dato ${clase}"><span>${n}</span><input type="text" inputmode="decimal" data-id="${g.id}" data-k="${k}" value="${coma(g[k])}" autocomplete="off" ${x}/></label>`;
    const opciones = Object.entries(I.ACTIVIDADES).map(([grupo, l]) => `<optgroup label="${grupo}">${l.map(([n]) => `<option value="${grupo}/${n}"${`${grupo}/${n}` === g.act ? " selected" : ""}>${n}</option>`).join("")}</optgroup>`).join("");
    return `<article class="recinto" id="rec-${g.id}">
      <header><input type="text" class="nombre" data-id="${g.id}" data-k="nombre" value="${escapar(g.nombre)}" placeholder="Nombre del recinto" aria-label="Nombre del recinto" autocomplete="off" />
        <label class="dato act"><span>Actividad</span><select data-id="${g.id}" data-k="act">${opciones}</select></label><button type="button" class="quitar-rec" data-quitar="${g.id}" aria-label="Quitar ${escapar(nombre(g))}">Quitar</button></header>
      <div class="cuerpo"><div>
        <div class="datos">${campo("a", "Largo, m")}${campo("b", "Ancho, m")}${campo("alto", "Alto, m")}${campo("em", "Nivel buscado, lux", "viv", `placeholder="${I.actividad(g.act).em}"`)}
          <label class="dato doble"><span>Luminaria</span><select data-id="${g.id}" data-k="lum">${I.LUMINARIAS.map(([n], i) => `<option value="${i}"${i === +g.lum ? " selected" : ""}>${n}</option>`).join("")}<option value="otra"${g.lum === "otra" ? " selected" : ""}>Otra, con su ficha</option></select></label></div>
        <details><summary>Ficha de la luminaria, superficies y disposición</summary><div class="datos">${campo("lm", "Flujo, lm")}${campo("w", "Potencia, W")}${campo("angulo", "Apertura, °")}${campo("area", "Área luminosa, m²")}${campo("ra", "Ra")}${campo("cuelga", "Cuelga, m")}${campo("plano", "Plano de trabajo, m", "", `placeholder="${I.actividad(g.act).suelo ? "0" : "0,8"}"`)}${campo("fm", "Mantenimiento")}${campo("rt", "Reflexión techo")}${campo("rp", "Reflexión muros")}${campo("rs", "Reflexión piso")}${campo("nx", "Filas a lo largo", "", 'placeholder="Auto"')}${campo("ny", "Filas a lo ancho", "", 'placeholder="Auto"')}</div></details>
        <div class="salida" id="sal-${g.id}" aria-live="polite"></div></div>
        <svg viewBox="-170 -130 340 262" aria-hidden="true"><g id="plano-${g.id}"></g></svg></div></article>`;
  }
  function salida(x) {
    const { q, act, em } = x, c = (n, v, pide, mal) => `<div${mal ? ' class="no"' : ""}><dt>${n}</dt><dd>${v}</dd>${pide ? `<p>${pide}</p>` : ""}</div>`; let t = "";
    if (q) t = `<p class="cuantas"><b>${q.N}</b> ${q.N === 1 ? "luminaria" : "luminarias"}${q.N > 1 ? `, ${q.nx} por ${q.ny}, cada ${numero(q.sx, 2)} y ${numero(q.sy, 2)} m` : ""}</p><dl>${c("Iluminancia media", `${numero(q.em, 0)} lux`, act.vivienda ? `Se buscan ${em}` : `Se exigen ${em}`, q.em < em * 0.995)}${c("Uniformidad", numero(q.u0, 2), act.u0 ? `Mínimo ${numero(act.u0, 2)}` : "", act.u0 && q.u0 < act.u0 - 0.005)}${c("UGR estimado", q.ugr === null ? "No aplica" : numero(q.ugr, 1), act.ugr ? `Máximo ${act.ugr}` : "", act.ugr && q.ugr > act.ugr + 0.05)}${c("Potencia", `${numero(q.W, 0)} W`, `${numero(q.wm2, 1)} W/m²`)}${c("VEEI", numero(q.veei, 2), "W/m² por 100 lux")}</dl>`;
    return t + x.avisos.map(([m, p]) => `<p class="mal">${m} <small>${p}</small></p>`).join("");
  }
  // Planta: cada cuadro según su iluminancia y, sobre ella, el círculo que cubre el haz de cada luminaria
  function plano(x) {
    const { q, r } = x; if (!q) return ""; const k = Math.min(310 / r.a, 215 / r.b), W = r.a * k, H = r.b * k, cx = Math.min(36, Math.max(8, Math.round(W / 11))), cy = Math.min(26, Math.max(6, Math.round(H / 11))), m = I.mapa(r, q, cx, cy), mx = Math.max(...m), f = (n) => n.toFixed(1), rad = Math.min(q.h * Math.tan((Math.min(150, r.angulo) * Math.PI) / 360), Math.hypot(r.a, r.b)) * k, id = `rec${Math.random().toString(36).slice(2, 7)}`;
    let g = `<clipPath id="${id}"><rect x="${f(-W / 2)}" y="${f(-H / 2)}" width="${f(W)}" height="${f(H)}"/></clipPath><g clip-path="url(#${id})">`;
    m.forEach((v, i) => { g += `<rect class="luz" x="${f(-W / 2 + ((i % cx) * W) / cx)}" y="${f(-H / 2 + (Math.floor(i / cx) * H) / cy)}" width="${f(W / cx + 0.4)}" height="${f(H / cy + 0.4)}" fill-opacity="${(0.06 + 0.62 * (v / mx) ** 1.6).toFixed(2)}"/>`; });
    const l = I.lugares(W, H, q.nx, q.ny).map(([a, b]) => [a - W / 2, b - H / 2]); l.forEach(([a, b]) => { g += `<circle class="petalo" cx="${f(a)}" cy="${f(b)}" r="${f(rad)}"/>`; });
    return `${g}</g><rect class="muro" x="${f(-W / 2)}" y="${f(-H / 2)}" width="${f(W)}" height="${f(H)}"/>${l.map(([a, b]) => `<circle class="lampara" cx="${f(a)}" cy="${f(b)}" r="4"/>`).join("")}<text x="0" y="${f(H / 2 + 17)}" text-anchor="middle">${numero(r.a, 2)} por ${numero(r.b, 2)} m</text>`;
  }

  let res = [];
  function calcular() {
    Proyecto.guardar({ iluminacion: e }); res = e.recintos.map((g) => ({ g, ...I.resolver(g) }));
    res.forEach((x) => { $(`sal-${x.g.id}`).innerHTML = salida(x); $(`plano-${x.g.id}`).innerHTML = plano(x); $(`rec-${x.g.id}`).classList.toggle("vivienda", x.act.vivienda); });
    const bien = res.filter((x) => x.q), malos = res.filter((x) => x.avisos.length), W = bien.reduce((s, x) => s + x.q.W, 0), N = bien.reduce((s, x) => s + x.q.N, 0);
    $("total").textContent = bien.length ? `${N} ${N === 1 ? "luminaria" : "luminarias"}, ${numero(W, 0)} W` : ""; $("veredicto").textContent = malos.length ? (malos.length === 1 ? `Revisa ${nombre(malos[0].g)}` : `Hay ${malos.length} recintos por revisar`) : res.length === 1 ? "El recinto cumple" : `Los ${res.length} recintos cumplen`;
    $("bajar").disabled = $("pasar").disabled = !bien.length; $("pasado").hidden = true;
  }
  const pintar = () => { $("recintos").innerHTML = e.recintos.map(ficha).join(""); calcular(); };
  const limpio = (v) => { const q = String(v).trim().replace(",", "."); return q === "" || Number.isNaN(+q) ? "" : Math.max(0, +q); };

  document.addEventListener("input", (ev) => {
    const n = ev.target, { id, k } = n.dataset; if (!id || !k) return; const g = e.recintos.find((x) => x.id === id);
    if (k === "nombre" || k === "act") g[k] = n.value; else if (k === "lum") { if (n.value === "otra") g.lum = "otra"; else Object.assign(g, I.deLuminaria(+n.value)); } else { g[k] = limpio(n.value); if (["lm", "w", "angulo", "area", "ra"].includes(k)) { g.lum = "otra"; document.querySelector(`[data-id="${id}"][data-k="lum"]`).value = "otra"; } }
    if (k === "act") { g.em = ""; } if (k === "act" || k === "lum") { const c = $(`rec-${id}`), abierto = c.querySelector("details").open || n.value === "otra"; c.outerHTML = ficha(g); $(`rec-${id}`).querySelector("details").open = abierto; document.querySelector(`[data-id="${id}"][data-k="${k}"]`).focus(); }
    calcular();
  });
  $("agregar").addEventListener("click", () => { const u = e.recintos[e.recintos.length - 1]; e.recintos.push(crear(u ? { ...u, id: nuevoId(), nombre: "", nx: "", ny: "" } : {})); pintar(); const n = document.querySelector(".recinto:last-child .nombre"); n.focus(); n.scrollIntoView({ block: "center" }); });
  $("recintos").addEventListener("click", (ev) => { const id = ev.target.dataset.quitar; if (!id) return; e.recintos = e.recintos.filter((x) => x.id !== id); if (!e.recintos.length) e.recintos.push(crear()); pintar(); $("agregar").focus(); });
  $("bajar").addEventListener("click", () => Memoria.emitir("luz"));

  // Cada recinto queda como circuito de alumbrado en el análisis de cargas; si ya estaba, se actualiza
  $("pasar").addEventListener("click", () => {
    const c = Proyecto.leer().cargas || { sistema: "mono", consumidor: { vivienda: "casa", edificio: "casa", comercio: "comercio" }[guardado.tipo] || "otro", viviendas: 1, superficie: "", fp: 0.93, alumbrado: [], fuerza: [], clima: [] };
    c.alumbrado = c.alumbrado.filter((f) => f.lugar || +f.luces || +f.enchufes || +f.otros); const listos = res.filter((x) => x.q);
    listos.forEach((x) => { const id = `luz-${x.g.id}`, f = c.alumbrado.find((y) => y.id === id), d = { luces: x.q.N, wluz: x.r.w }; if (f) Object.assign(f, d); else c.alumbrado.push({ id, lugar: `Luces ${nombre(x.g).toLowerCase()}`, enchufes: "", otros: "", cocina: false, fase: `L${((c.alumbrado.length + c.clima.length) % 3) + 1}`, ...d }); });
    Proyecto.guardar({ cargas: c }); $("pasado").innerHTML = `${listos.length === 1 ? "Un circuito quedó anotado" : `${listos.length} circuitos quedaron anotados`} en Cargas. Si ya habías puesto esas luces a mano, borra las repetidas. <a href="cargas.html">Ir a Cargas</a>`; $("pasado").hidden = false;
  });
  pintar();
})();
