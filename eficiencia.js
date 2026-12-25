/* Página de eficiencia energética en edificios. El cálculo está en calculo-eficiencia.js. */
(() => {
  "use strict";

  const F = CalculoEficiencia, A = CalculoAlimentadores, { numero } = Proyecto, $ = (id) => document.getElementById(id), m = Memoria.datos(), p = m.p, e = { ...structuredClone(F.NUEVO), ...(p.eficiencia || {}) }; let r = null;
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), coma = (v) => String(v ?? "").replace(".", ","), opciones = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${Array.isArray(t) ? t[0] : t}</option>`).join(""), nuevoId = () => Math.random().toString(36).slice(2, 8);
  // Lo que el proyecto ya sabe: potencias por uso, tramos con su caída, superficie y destino
  const d = Memoria.datosEficiencia(m);
  if (!p.eficiencia) { e.destino = { vivienda: "residencial", edificio: "residencial", industria: "otro", otro: "otro" }[p.tipo] || ""; e.area = coma((p.explicativa && p.explicativa.superficie) || (p.cargas && p.cargas.superficie) || ""); e.tarifa = coma((p.solar && p.solar.tarifa) || ""); }
  const recintos = () => (m.luz || []).filter((x) => x.q && !e.zonas.some((z) => z.de === x.g.id));

  /* ---------- Semilla de la Vida: el total al centro y los seis consumos alrededor ---------- */
  function semilla() {
    const R = 56, pal = { clima: ["Climatización", "y agua caliente"], interior: ["Iluminación", "interior"], exterior: ["Iluminación", "exterior"], enchufes: ["Enchufes"], sanitario: ["Agua y", "alcantarillado"], ascensores: ["Ascensores"] }, clase = (q) => (q.existe ? `hay${q.mide ? " mide" : ""}` : "no"), kw = (q) => (q.kw > 0 && q.existe ? `${numero(q.kw, 1)} kW` : ""); let s = "", t = "";
    r.usos.slice(1).forEach((q, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 3, x = R * Math.cos(a), y = R * Math.sin(a), l = pal[q.id], k = kw(q), n = l.length + (k ? 1 : 0), lado = Math.abs(Math.cos(a)) > 0.1, X = lado ? Math.sign(x) * 138 : 0, Y = lado ? Math.sign(y) * 62 - ((n - 1) * 14) / 2 + 4 : y < 0 ? -122 - (n - 1) * 14 : 130;
      s += `<circle class="${clase(q)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${R}"/>`; [...l, ...(k ? [k] : [])].forEach((w, j) => { t += `<text class="${k && j === l.length ? "kw" : q.existe ? "" : "no-t"}" x="${X}" y="${(Y + j * 14).toFixed(1)}">${w}</text>`; }); });
    const c = r.usos[0], med = r.activos.filter((q) => q.mide).length; $("semilla").innerHTML = `${s}<circle class="total ${clase(c)}" r="${R}"/>${t}<text class="cx" y="4">${med} de ${r.activos.length}</text><text class="cy" y="20">medidos</text>`;
  }

  /* ---------- Pantalla ---------- */

  const lista = (l) => l.map(([t, q]) => `<li>${escapar(t)} <small>${q}</small></li>`).join("");
  function resultadoZona(z) {
    const n = z.sensores, donde = z.T[2] && z.usa ? `<b>${n} ${n === 1 ? "sensor" : "sensores"}</b>${z.S > 0 ? `, de ${numero(z.cada, 0)} m² cada uno` : ""}, IP${z.ip} o más. ` : ""; return `<p class="res">${z.T[6]}. ${donde}${z.base > 0 ? `Gasta ${numero(z.con, 0)} kWh al año${z.ahorro > 0 ? ` y ahorra <b>${numero(z.ahorro, 0)}</b>` : ""}. ` : ""}<small>${z.T[7]}</small></p>${z.exime ? '<p class="res"><small>Queda fuera de la exigencia: se muestra como referencia.</small></p>' : ""}${!z.obliga && z.minimo && z.T[2] === 200 ? '<p class="res"><small>Sobre 1.000 m² controlados el pliego no fija un máximo por sensor. Se propone mantener 200 m².</small></p>' : ""}${z.avisos.map(([t, q]) => `<p class="res no">${t[0].toUpperCase()}${t.slice(1)}. <small>${q}</small></p>`).join("")}`;
  }
  function pintarZonas() {
    $("zonas").innerHTML = e.zonas.map((z) => { const T = F.ZONAS[z.tipo], campo = (k, t, ph = "") => `<label>${t}<input type="text" inputmode="decimal" data-z="${z.id}|${k}" value="${escapar(coma(z[k]))}" placeholder="${ph}" autocomplete="off" /></label>`, usa = z.tipo !== "recinto" || z.sensor;
      return `<li><div class="z"><label class="n">Zona<input type="text" data-z="${z.id}|nombre" value="${escapar(z.nombre)}" placeholder="${T[0]}" autocomplete="off" /></label><label class="t">Tipo<select data-z="${z.id}|tipo">${opciones(F.ZONAS, z.tipo)}</select></label>${T[2] ? campo("area", "Área, m²") : ""}${campo("w", "Potencia, W")}${campo("horas", "Horas al día", T[4])}${z.tipo === "recinto" ? `<label class="casilla"><input type="checkbox" data-z="${z.id}|sensor"${z.sensor ? " checked" : ""} /><span>Con sensor de presencia</span></label>` : ""}${usa ? `${campo("ausencia", "Actúa, % del tiempo", T[5])}${campo("baja", "Baja la luz, %", T[3] || 100)}` : ""}${T[2] && usa ? `${campo("sensores", "Sensores", "Mínimo")}<label class="l">Lugar<select data-z="${z.id}|lugar">${opciones(F.LUGARES, z.lugar || "paso")}</select></label>` : ""}<button type="button" class="quitar" data-quita="${z.id}" aria-label="Quitar ${escapar(z.nombre || T[0])}">Quitar</button></div><div id="res-${z.id}"></div></li>`; }).join("");
  }
  function pintarUsos() { $("usos").innerHTML = r.usos.map((q) => `<li>${q.id === "total" ? "<span>Energía total</span>" : `<label class="casilla"><input type="checkbox" data-uso="${q.id}"${q.existe ? " checked" : ""} /><span>${q.nombre}</span></label>`}<span class="kw">${q.kw > 0 ? `${numero(q.kw, 1)} kW` : ""}</span><label class="casilla m"${q.existe ? "" : " hidden"}><input type="checkbox" data-mide="${q.id}"${q.mide ? " checked" : ""} aria-label="Medidor propio: ${q.nombre}" /><span>Medidor propio</span></label></li>`).join(""); }
  function calcular() {
    Proyecto.guardar({ eficiencia: e }); r = F.evaluar(e, d, A); const no = r.al.estado === "no", mal = r.avisos.length;
    $("veredicto").textContent = !e.destino ? "Elige el destino del edificio" : no ? "No es obligatorio aquí" : r.al.estado === "falta" ? "Falta la superficie" : mal ? (mal === 1 ? "Un punto no cumple" : `${mal} puntos no cumplen`) : r.falta.length ? "Vas bien, falta completar" : "Cumple el RIC N°14"; $("alcance").innerHTML = e.destino ? `${r.al.motivo[0]}${no ? " Puedes usarlo como guía voluntaria." : ""} <small>${r.al.motivo[1]}</small>` : ""; $("avisos").innerHTML = lista(r.avisos); $("falta").innerHTML = lista(r.falta.filter(([t]) => !/^Elige/.test(t))); $("partes").innerHTML = lista(r.al.partes); $("b-residencial").hidden = e.destino !== "residencial";
    $("lecturas").textContent = r.lecturas ? `Son ${numero(r.lecturas, 0)} lecturas al año por medidor.` : "";
    $("caidas").innerHTML = r.caida.length ? r.caida.map((q) => `<li class="${q.ok === false || q.error ? "no" : ""}"><span>${escapar(q.nombre)}</span><span><small>${q.s ? `${escapar(A.nombreJuego(q.cable, q.s, q.par))}${q.largo ? `, ${numero(q.largo, 0)} m` : ""}` : ""}</small></span><b>${q.pct === null ? "" : `${numero(q.pct, 2)} %`}</b><span class="q">${q.error ? escapar(q.error) : q.pct === null ? "Falta el largo" : q.ok ? `Cumple, máximo ${q.max} %` : `Máximo ${q.max} %. ${q.propone ? `Con ${escapar(A.nombreJuego(q.cable, q.propone, q.par))} cae ${numero(q.con, 2)} %` : "Se necesitan conductores en paralelo"}`}</span></li>`).join("") + '<li><a href="alimentadores.html">Ajustar en Alimentadores</a></li>' : '<li><a href="alimentadores.html">Calcula primero los alimentadores</a></li>';
    r.zonas.forEach((z) => { $(`res-${z.id}`).innerHTML = resultadoZona(z); }); $("traer").hidden = !recintos().length;
    $("ahorro").textContent = r.base > 0 ? `De ${numero(r.base, 0)} a ${numero(r.con, 0)} kWh al año: ${numero(r.pct, 0)} % menos${r.pesos > 0 ? `, unos $${numero(Math.round(r.pesos / 1000) * 1000, 0)}` : ""}.` : "";
    $("items").innerHTML = r.items.map((q) => `<li><label class="casilla"><input type="checkbox" data-item="${q.id}"${q.listo ? " checked" : ""} /><span>${q.t} <small>${q.punto}</small></span></label></li>`).join(""); $("prueba").textContent = r.sensores ? (r.prueba.todos ? `Prueba funcional: ${r.sensores === 1 ? "se prueba el sensor" : `se prueban los ${r.sensores} sensores`}, con un protocolo firmado (5.9.2.1).` : `Prueba funcional: con más de siete sensores se prueba uno por cada combinación de tipo y geometría, al menos ${r.prueba.minimo} aquí, con un protocolo firmado (5.9.2.1).`) : ""; semilla();
  }
  const foco = (s) => { const n = document.querySelector(s); if (n) n.focus(); };

  /* ---------- Entradas ---------- */

  $("destino").innerHTML = `<option value="">Elige</option>${opciones(F.DESTINOS, e.destino)}`; document.querySelectorAll("[data-k]").forEach((n) => { n.value = coma(e[n.dataset.k]); }); $("motores").checked = e.motores === "" ? d.motores : e.motores; $("electro").checked = e.electro;
  document.addEventListener("input", (ev) => {
    const n = ev.target, D = n.dataset; if (D.k) e[D.k] = n.value; else if (n.id === "motores" || n.id === "electro") e[n.id] = n.checked; else if (D.uso) e.usos[D.uso] = n.checked; else if (D.mide) e.mide[D.mide] = n.checked; else if (D.item) e.items[D.item] = n.checked;
    else if (D.z) { const [id, k] = D.z.split("|"), z = e.zonas.find((q) => q.id === id); z[k] = n.type === "checkbox" ? n.checked : n.value; if (k === "tipo") ["horas", "ausencia", "baja", "sensores"].forEach((q) => { z[q] = ""; }); if (k === "tipo" || k === "sensor") { pintarZonas(); foco(`[data-z="${D.z}"]`); } } else return;
    calcular(); if (D.z) pintarUsos(); if (D.uso) { pintarUsos(); foco(`[data-uso="${D.uso}"]`); } if (D.item) foco(`[data-item="${D.item}"]`);
  });
  document.addEventListener("click", (ev) => { const id = ev.target.dataset.quita; if (!id) return; e.zonas = e.zonas.filter((z) => z.id !== id); pintarZonas(); calcular(); pintarUsos(); $("agregar").focus(); });
  $("agregar").addEventListener("click", () => { const z = { id: nuevoId(), nombre: "", tipo: e.zonas.length ? "recinto" : "comun", lugar: "paso" }; e.zonas.push(z); pintarZonas(); calcular(); pintarUsos(); foco(`[data-z="${z.id}|nombre"]`); });
  $("traer").addEventListener("click", () => { recintos().forEach(({ g, act, q }) => { const n = act.nombre, tipo = /stacionamiento/.test(n) ? "estacionamiento" : act.grupo === "Áreas comunes" ? "comun" : "recinto"; e.zonas.push({ id: nuevoId(), de: g.id, nombre: g.nombre || n, tipo, area: coma(+q.S.toFixed(1)), w: coma(Math.round(q.W)), lugar: /baño|vestuario|cocina|lavander/i.test(n) ? "humedo" : /pasillo|escalera|circulaci/i.test(n) || tipo === "estacionamiento" ? "paso" : "cerrado" }); }); pintarZonas(); calcular(); pintarUsos(); });

  /* ---------- Documento ---------- */

  $("bajar").addEventListener("click", () => Memoria.emitir("eficiencia"));
  r = F.evaluar(e, d, A); pintarUsos(); pintarZonas(); calcular();
})();
