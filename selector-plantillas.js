/* Selector de plantillas: una espiral por familia, con sus obras de menor a mayor potencia. Los datos están en plantillas.js y plantillas-salud.js. */
(() => {
  "use strict";

  const P = Plantillas, A = CalculoAlimentadores, { numero } = Proyecto, $ = (id) => document.getElementById(id), K = { C: CalculoCargas, A, K: CalculoCortocircuito, T: CalculoTierra, I: CalculoIluminacion, E: CalculoEmergencia, R: CalculoRecintos, S: CalculoAscensores, W: CalculoPiscinas, V: CalculoRecarga };
  const FAMILIAS = { obras: ["Obras comunes", () => P.LISTA], salud: ["Salud", () => PlantillasSalud.LISTA] }, armadas = {};
  // Cada familia se calcula la primera vez que se abre
  const familia = (k) => (armadas[k] = armadas[k] || FAMILIAS[k][1]().map((t) => { const p = P.armar(t, K), r = K.C.evaluar(p.cargas), tramos = A.arbol(A.desdeCargas(p.cargas, r), p.alimentadores, p.cargas); return { t, r, tramos, p, kw: r.instalada }; }).sort((a, b) => a.kw - b.kw));
  const pide = decodeURIComponent(location.hash.slice(1)); let fam = pide === "salud" || PlantillasSalud.BASE.some((t) => t.id === pide) ? "salud" : "obras", obras = familia(fam);
  const kW = (v) => `${numero(v, v < 20 ? 1 : 0)} kW`, radio = (kw) => 26 + (138 * Math.log(kw / 2.5)) / Math.log(500 / 2.5); let sel = obras.find((q) => q.t.id === pide) || obras[1];

  function espiral() {
    const f = (x) => x.toFixed(1); // dos vueltas; el radio crece con el logaritmo de la potencia
    const n = obras.length - 1, lugar = obras.map((q, i) => { const a = (i * Math.PI * 4) / n - Math.PI / 2, R = radio(q.kw); return [R * Math.cos(a), R * Math.sin(a)]; });
    // Cada rótulo va en la parte de su aro más despejada de puntos
    const libre = (R) => { let mejor = [0, -1]; for (let g = 0; g < 360; g += 5) { const a = (g * Math.PI) / 180, d = Math.min(...lugar.map(([x, y]) => Math.hypot(x - R * Math.cos(a), (y - R * Math.sin(a)) * 1.4))); if (d > mejor[1]) mejor = [a, d]; } return [R * Math.cos(mejor[0]), R * Math.sin(mejor[0])]; };
    const aros = [10, 50, 150, 500].map((k) => { const [x, y] = libre(radio(k)); return [`<circle class="aro" r="${f(radio(k))}"/>`, `<text class="aro-t" x="${f(x)}" y="${f(y + 4)}">${k} kW</text>`]; }); let s = aros.map((q) => q[0]).join(""), hilo = "";
    for (let i = 0; i <= 400; i++) { const x = (i / 400) * n, j = Math.min(n - 1, Math.floor(x)), kw = Math.exp(Math.log(obras[j].kw) + (x - j) * Math.log(obras[j + 1].kw / obras[j].kw)), a = (x * Math.PI * 2 * 2) / n - Math.PI / 2, R = radio(kw); hilo += `${i ? "L" : "M"}${f(R * Math.cos(a))} ${f(R * Math.sin(a))}`; }
    s += `<path class="hilo" d="${hilo}"/>${aros.map((q) => q[1]).join("")}`; obras.forEach((q, i) => { const R = radio(q.kw), [x, y] = lugar[i].map(f); s += `<a href="#${q.t.id}" data-id="${q.t.id}" class="${q === sel ? "sel" : ""}" aria-label="${q.t.nombre}, ${kW(q.kw)}"><title>${q.t.nombre}, ${kW(q.kw)}</title><circle class="toque" cx="${x}" cy="${y}" r="13"/><circle class="p" cx="${x}" cy="${y}" r="${f(4.5 + (R / 164) * 4)}"/></a>`; }); $("espiral").innerHTML = s;
  }
  function recintos(p) { const m = K.R.evaluar(p.medicos), n = m.recintos.reduce((s, q) => s + q.cantidad, 0); return `${n} recintos, ${m.enchufes} enchufes de paciente${m.trafos ? ` y ${m.trafos === 1 ? "un transformador de aislación" : `${m.trafos} transformadores de aislación`}` : ""}`; }
  function respaldo(p) { const x = K.E.evaluar(p.emergencia, { tri: p.cargas.sistema === "tri", iNormal: 0 }); return x.gen && x.gen.S ? `Grupo electrógeno de ${numero(x.gen.S, 1)} kVA${x.ups && x.ups.kva ? ` y UPS de ${numero(x.ups.kva, 0)} kVA` : ""}` : "Baterías"; }
  function ficha() {
    const { t, r, tramos, p } = sel, g = tramos[0], par = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`, n = tramos.length - 1 - p.alimentadores.subs.length;
    $("ficha").innerHTML = `<p class="kw">${kW(r.instalada)}</p><h2>${t.nombre}</h2><p>${t.comuna}. ${t.texto}</p><dl>${par("Empalme", `${r.empalme.fila ? `${p.cargas.sistema === "tri" ? "Trifásico" : "Monofásico"} de ${r.empalme.fila[0]} A` : "Por definir"} <small>demanda ${kW(r.demanda)}</small>`)}${par("Alimentador", `${A.CABLES[g.f.cable].nombre} de ${A.nombreJuego(g.f.cable, g.r.s, g.r.par)}${g.r.par > 1 ? " por fase" : ""} <small>${numero(g.f.largo, 0)} m, protección de ${g.t.in} A</small>`)}${par("Circuitos", `${n}${p.alimentadores.subs.length ? ` en ${p.alimentadores.subs.length + 1} tableros` : ""}`)}${p.medicos ? par("Recintos", recintos(p)) : ""}${p.medicos && p.emergencia ? par("Respaldo", respaldo(p)) : ""}${par("Red supuesta", `Transformador de ${t.red[0]} kVA <small>confírmalo con la distribuidora</small>`)}${t.fd ? par("Demanda", `Factor ${numero(t.fd, 2)} en fuerza y clima <small>${t.estudio}</small>`) : ""}${par("Papeles", r.instalada > 20 ? "Memoria con todos los estudios" : r.instalada > 10 || p.reunion || t.tipo === "edificio" ? "Memoria explicativa" : "Sin memoria obligatoria")}${t.nota ? par("Además", t.nota) : ""}</dl><div class="acciones"><button type="button" class="boton" id="usar">Usar esta plantilla</button>${CalculoEjecucion.OBRAS.includes(t.id) ? `<a class="boton segundo" href="ejecucion.html#${t.id}">Practicar esta obra</a>` : ""}</div>`;
  }
  function lista() {
    let desde = 0; $("obras").innerHTML = P.GRUPOS.map(([n, hasta]) => { const l = obras.filter((q) => q.kw > desde && q.kw <= hasta + 0.5); desde = hasta + 0.5; return `<section><h2>${n}</h2><ul>${l.map((q) => `<li><button type="button" data-id="${q.t.id}" aria-pressed="${q === sel}"><span>${q.t.nombre}</span><b>${kW(q.kw)}</b><small>${q.t.comuna}</small></button></li>`).join("")}</ul></section>`; }).join("");
  }
  function elegir(id, mover) { sel = obras.find((q) => q.t.id === id) || sel; history.replaceState(null, "", `#${sel.t.id}`); espiral(); ficha(); document.querySelectorAll("#obras button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === sel.t.id))); if (mover) $("ficha").scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }

  document.addEventListener("click", (ev) => {
    const q = ev.target.closest("[data-id]"); if (q) { ev.preventDefault(); const enEspiral = Boolean(q.closest("svg")); elegir(q.dataset.id, !enEspiral); if (enEspiral) document.querySelector(`#espiral [data-id="${q.dataset.id}"]`).focus(); return; }
    const f = ev.target.closest("[data-fam]"); if (f) { fam = f.dataset.fam; obras = familia(fam); sel = obras[1]; history.replaceState(null, "", `#${sel.t.id}`); todo(); document.querySelector(`[data-fam="${fam}"]`).focus(); return; }
    if (ev.target.id === "usar") ArchivoProyecto.usar((propio) => P.armar(sel.t, K, propio), sel.t.nombre, "cargas.html");
  });
  function todo() { $("familias").innerHTML = Object.entries(FAMILIAS).map(([k, [n]]) => `<button type="button" data-fam="${k}" aria-pressed="${k === fam}">${n}</button>`).join(""); $("nota-salud").hidden = fam !== "salud"; espiral(); ficha(); lista(); }
  todo();
})();
