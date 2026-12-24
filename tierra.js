/* Página de puesta a tierra: sondeo, electrodo y contactos indirectos. El cálculo está en calculo-tierra.js. */
(() => {
  "use strict";

  const T = CalculoTierra, { LIMITES } = T, { numero } = Proyecto, INF = Infinity;
  const $ = (id) => document.getElementById(id);
  const guardado = Proyecto.leer(), { cargas } = guardado, g0 = guardado.tierra || {};
  const e = {
    modo: "suelo", terreno: 6, rho: "", metodo: "S", fecha: "", capas: 0, lecturas: [], electrodo: "barras", limite: "20", mt: Boolean(guardado.mt), esquema: "TN", humedo: false, dif: {}, ...g0,
    barras: { n: 3, L: 1.5, d: 16, s: 3, ...g0.barras }, malla: { a: 6, b: 4, nx: 3, ny: 2, h: 0.6, sec: 25, nb: 0, Lb: 1.5, ...g0.malla }, falla: { Ig: "", t: 0.5, rhoS: 3000, hs: 0.1, peso: 50, ...g0.falla },
  };
  const EJEMPLO = [[1, 0.25, 26.2], [1.5, 0.25, 10.8], [2, 0.25, 5.55], [3, 0.25, 2.02], [4, 0.5, 1.85], [6, 0.5, 0.62], [8, 0.5, 0.295], [10, 1, 0.352], [15, 1, 0.142], [20, 1, 0.082], [30, 2.5, 0.1], [40, 2.5, 0.0615], [50, 2.5, 0.0427]];
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ohm = (v) => `${numero(v, v < 10 ? 2 : 1)} ohm`, rm = (v) => `${numero(v, v < 100 ? 1 : 0)} ohm·m`;
  const volts = (x) => numero(x, x < 1 ? 2 : 1);
  let suelo = null, sondeo = null, q = null, v = null, contactos = [];

  /* ---------- Suelo ---------- */

  const color = (rho) => `rgb(${T.tono(sondeo, rho)})`;
  const nombreCapas = (s) => { let z = 0; return s.map((c) => { const t = c.h === INF ? (z ? `Desde ${numero(z, 1)} m` : "Todo el terreno") : `${z ? `${numero(z, 1)} a ` : "Hasta "}${numero(z + c.h, 1)} m`; z += c.h; return [t, c]; }); };
  const EJE = () => (e.metodo === "W" ? "Separación a, m" : "AB/2, m");

  function pintarSondeo() {
    const hay = sondeo && sondeo.datos.length > 1; $("figuras").hidden = !hay; if (!hay) return;
    const d = sondeo.datos, R = (s) => 34 + (116 * Math.log(s / d[0].s)) / Math.log(d[d.length - 1].s / d[0].s || 2); // radio en escala logarítmica
    $("mandala").innerHTML = [...d].reverse().map((x) => `<circle class="anillo" r="${R(x.s).toFixed(1)}" fill="${color(x.rho)}"/>`).join("") + d.map((x, i) => [0, 90, 180, 270].map((a) => { const k = ((a + i * 11) * Math.PI) / 180, r = R(x.s); return `<circle class="estaca" cx="${(r * Math.cos(k)).toFixed(1)}" cy="${(r * Math.sin(k)).toFixed(1)}" r="2.4"/>`; }).join("")).join("") + '<circle class="centro" r="4"/>';
    const c = T.escala(sondeo, e.metodo), X = (k) => 52 + 380 * c.x(k), Y = (k) => 262 - 240 * c.y(k), f = (n) => n.toFixed(1);
    $("curva").innerHTML = c.mx.map((m) => `<line class="reja" x1="${f(X(m))}" y1="22" x2="${f(X(m))}" y2="262"/><text x="${f(X(m))}" y="280" text-anchor="middle">${numero(m)}</text>`).join("") + c.my.map((m) => `<line class="reja" x1="52" y1="${f(Y(m))}" x2="432" y2="${f(Y(m))}"/><text x="45" y="${f(Y(m) + 4)}" text-anchor="end">${numero(m)}</text>`).join("")
      + `<text x="432" y="300" text-anchor="end">${EJE()}</text><text x="52" y="13">Resistividad aparente, ohm·m</text>${c.linea.length ? `<polyline class="modelo" points="${c.linea.map(([a, b]) => `${f(X(a))},${f(Y(b))}`).join(" ")}"/>` : ""}${d.map((x) => `<circle class="lectura" cx="${f(X(x.s))}" cy="${f(Y(x.rho))}" r="5"/>`).join("")}`;
  }

  function pintarFilas() {
    $("lecturas").innerHTML = e.lecturas.map((l, i) => `<tr><th scope="row">${i + 1}</th>${(e.metodo === "W" ? ["s", "R"] : ["s", "m", "R"]).map((k) => `<td><input type="text" inputmode="decimal" data-i="${i}" data-k="${k}" value="${String(l[k] ?? "").replace(".", ",")}" aria-label="${{ s: EJE(), m: "MN/2, m", R: "Resistencia, ohm" }[k]}, lectura ${i + 1}" autocomplete="off" /></td>`).join("")}<td class="sale" id="rho-${i}"></td><td class="quitar"><button type="button" data-quitar="${i}" aria-label="Quitar la lectura ${i + 1}">×</button></td></tr>`).join("");
    $("col-s").textContent = EJE(); $("col-m").hidden = e.metodo === "W";
  }

  /* ---------- Electrodo ---------- */

  const conFalla = () => T.conFalla(e), entradaMalla = () => T.entradaMalla(e);
  const cumple = () => { const m = T.electrodo(e, suelo); if (!m || m.R > LIMITES[e.limite][0]) return false; if (!conFalla()) return true; const t = T.tensiones(m, entradaMalla(), T.falla(e)); return t.gpr <= t.contactoMax || (t.malla <= t.contactoMax && t.paso <= t.pasoMax); };
  function proponer() {
    if (!suelo) return;
    if (e.electrodo === "barras") {
      const antes = { ...e.barras }; e.barras.s = Math.max(+antes.s || 0, 2 * (+antes.L || 1.5));
      for (let n = 1; n <= 12; n++) { e.barras.n = n; if (cumple()) return aviso(""); }
      e.barras = antes; return aviso("Con 12 barras no se alcanza el límite en este terreno. Prueba con barras más largas o con una malla.");
    }
    const antes = { ...e.malla }, m = entradaMalla(), largo = Math.max(m.a, m.b), corto = Math.min(m.a, m.b);
    for (let n = 1; n <= 24; n++) { const k = Math.max(1, Math.round((n * corto) / largo)); [e.malla.nx, e.malla.ny] = m.a >= m.b ? [n, k] : [k, n]; if (largo / n < 0.4) break; if (cumple()) return aviso(""); }
    e.malla = antes; aviso("Con esa superficie no se alcanza, aunque la malla sea más tupida. Hay que ampliar el área o mejorar el terreno.");
  }
  const aviso = (t) => { $("propuesta").textContent = t; $("propuesta").hidden = !t; };

  function pintarElectrodo() {
    const t = T.trazos(e, suelo), f = (n) => n.toFixed(1);
    $("planta").innerHTML = t.bandas.map(([x, y, w, h, r]) => `<rect class="estrato" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${color(r)}"/>`).join("") + t.l.map(([a, b, c, d]) => `<line class="cobre" x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}"/>`).join("") + t.p.map(([x, y]) => `<circle class="pica" cx="${f(x)}" cy="${f(y)}" r="4.5"/>`).join("") + `<text x="0" y="${f(t.y)}" text-anchor="middle">${t.pie}</text>`;
  }

  /* ---------- Contactos indirectos ---------- */

  const base = cargas ? CalculoAlimentadores.desdeCargas(cargas, CalculoCargas.evaluar(cargas)) : [], tri = cargas && cargas.sistema === "tri", cc = guardado.cortocircuito;
  const fallas = base.length && cc ? CalculoCortocircuito.evaluar(CalculoAlimentadores.arbol(base, { ...CalculoAlimentadores.NUEVO, ...(guardado.alimentadores || {}) }, cargas), cc, cc.curvas || {}, tri) : null;
    const calcularContactos = () => { contactos = T.contactos(fallas, e, q); };
  function pintarContactos(armar) {
    $("sin-fallas").hidden = Boolean(fallas); $("con-fallas").hidden = !fallas; if (!fallas) return;
    if (armar) $("contactos").innerHTML = contactos.map(({ t, d }) => `<tr><th scope="row">${escapar(t.nombre)}</th><td><select data-dif="${t.id}" aria-label="Protección de ${escapar(t.nombre)}">${[["30", "Diferencial 30 mA"], ["300", "Diferencial 300 mA"], ["no", "Solo automático"]].map(([k, n]) => `<option value="${k}"${k === d ? " selected" : ""}>${n}</option>`).join("")}</select></td><td class="sale" data-titulo="Impedancia, ohm" id="z-${t.id}"></td><td class="sale" data-titulo="Tensión, V" id="u-${t.id}"></td><td class="fallo" id="c-${t.id}"></td></tr>`).join("");
    contactos.forEach((c) => { const p = (k, x) => { $(`${k}-${c.t.id}`).textContent = x; }; p("z", c.Z ? numero(c.Z, 2) : ""); p("u", c.Z ? volts(c.U) : ""); p("c", c.falta || (c.ok ? "Cumple" : c.otro || "No cumple")); $(`c-${c.t.id}`).classList.toggle("mal", !c.falta && !c.ok); });
  }

  /* ---------- Todo junto ---------- */

  function revisar() {
    const m = [], [lim] = LIMITES[e.limite];
    if (!q) return e.electrodo === "malla" && suelo ? [["Completa las medidas de la malla: debe ser más ancha que su profundidad.", ""]] : m;
    if (q.R > lim) m.push([`La resistencia calculada es de ${ohm(q.R)} y el límite elegido es de ${lim} ohm.`, `RIC N°06, ${LIMITES[e.limite][1]}`]);
    if (e.limite === "80a" && +guardado.kw > 10) m.push([`El límite de 80 ohm con diferenciales es hasta 10 kW, y el proyecto declara ${numero(guardado.kw)} kW.`, "RIC N°06, 6.2.1"]);
    if (e.electrodo === "barras" && +e.barras.n > 1 && +e.barras.s < 2 * +e.barras.L - 1e-9) m.push([`Entre barras debe haber al menos ${numero(2 * +e.barras.L, 2)} m, el doble de su largo.`, "RIC N°06, 8.3.2"]);
    if (e.electrodo === "malla" && +e.malla.h < 0.5) m.push(["La malla va a 0,5 m de profundidad como mínimo.", "RIC N°06, 8.11"]);
    if (e.mt && e.electrodo === "barras") m.push(["Con subestación propia hay que verificar las tensiones de paso y de contacto: calcula una malla.", "RIC N°06, anexo 6.1"]);
    if (e.mt && e.electrodo === "malla" && !conFalla()) m.push(["Falta la corriente de falla a tierra en media tensión, que informa la distribuidora.", "RIC N°06, anexo 6.1"]);
    if (v) {
      if (v.gpr > v.contactoMax && v.malla > v.contactoMax) m.push([`La tensión de contacto llega a ${numero(v.malla, 0)} V y se toleran ${numero(v.contactoMax, 0)} V.`, "RIC N°06, anexo 6.1"]);
      if (v.gpr > v.contactoMax && v.paso > v.pasoMax) m.push([`La tensión de paso llega a ${numero(v.paso, 0)} V y se toleran ${numero(v.pasoMax, 0)} V.`, "RIC N°06, anexo 6.1"]);
      if (+e.falla.t > 0.5) m.push(["El conductor no puede quedar expuesto a la falla más de 0,5 s.", "RIC N°06, 8.8"]);
      if (T.seccion(+e.falla.Ig, +e.falla.t) > +e.malla.sec) m.push([`Para esa falla el conductor necesita ${numero(T.seccion(+e.falla.Ig, +e.falla.t), 0)} mm².`, "IEEE 80"]);
    }
    const malos = contactos.filter((c) => !c.falta && !c.ok);
    if (malos.length) m.push([`${malos.length === 1 ? "Un tramo no despeja" : `${malos.length} tramos no despejan`} la falla a masa dentro de la tensión de seguridad: ${malos.map((c) => c.t.nombre).join(", ")}.`, `RIC N°05, ${e.esquema === "TN" ? "8.7.6.2" : "8.7.7.3"}`]);
    return m;
  }
  let avisos = [];
  function calcular(armar) {
    Proyecto.guardar({ tierra: e });
    ({ sondeo, suelo, q, v } = T.resolver(e)); calcularContactos(); avisos = revisar();

    document.querySelectorAll("[data-si]").forEach((n) => { n.hidden = !n.dataset.si.split(" ").every((c) => (c === "mt" ? e.mt : c === "malla" || c === "barras" ? e.electrodo === c : e.modo === c)); });
    if (sondeo) {
      e.lecturas.forEach((l, i) => { const x = T.aparente(e.metodo, { s: +l.s, m: +l.m, R: +l.R }); $(`rho-${i}`).textContent = +l.s > 0 && +l.R > 0 && (e.metodo === "W" || (+l.m > 0 && +l.m < +l.s)) ? numero(x, x < 100 ? 1 : 0) : ""; });
      $("falta-sondeo").textContent = sondeo.falta || ""; $("falta-sondeo").hidden = !sondeo.falta;
      $("error-ajuste").textContent = sondeo.suelo ? `${sondeo.suelo.length === 1 ? "Suelo uniforme" : `${sondeo.suelo.length} capas${sondeo.tipo ? `, curva tipo ${sondeo.tipo}` : ""}`}. El modelo se aparta ${numero(sondeo.error * 100, 1)} % de las lecturas.${sondeo.error > 0.1 ? " Es bastante: revisa si alguna lectura quedó fuera de la curva." : ""}` : "";
    }
    $("estratos").innerHTML = suelo && e.modo === "sondeo" ? nombreCapas(suelo).map(([t, c]) => `<div><dt><i style="background:${color(c.rho)}"></i>${t}</dt><dd>${rm(c.rho)}</dd></div>`).join("") : "";
    pintarSondeo(); pintarElectrodo(); pintarContactos(armar);

    $("resistencia").textContent = q ? ohm(q.R) : "";
    $("veredicto").textContent = !suelo ? "Faltan lecturas del terreno" : !q ? "Faltan medidas del electrodo" : avisos.length ? (avisos.length === 1 ? "Hay un punto por resolver" : `Hay ${avisos.length} puntos por resolver`) : `Cumple el límite de ${LIMITES[e.limite][0]} ohm`;
    $("nota").textContent = q ? `El terreno equivale a ${rm(q.rho)} para este electrodo. ${e.modo === "suelo" ? "Es una primera aproximación, sin medir el terreno." : ""}` : "";
    $("medir").textContent = q ? `Para medirla por caída de potencial: electrodo de corriente a ${numero(Math.ceil(6 * q.diagonal), 0)} m o más, y el de potencial al 62 % de esa distancia.` : "";
    $("avisos").innerHTML = avisos.map(([t, p]) => `<li>${escapar(t)} <small>${p}</small></li>`).join("");
    $("tensiones").innerHTML = v ? [["Elevación de potencial", v.gpr, null], ["Contacto", v.malla, v.contactoMax], ["Paso", v.paso, v.pasoMax]].map(([n, x, t]) => `<div><dt>${n}</dt><dd>${numero(x, 0)} V</dd>${t ? `<p>Se toleran ${numero(t, 0)} V</p>` : ""}</div>`).join("") : "";
    $("bajar").disabled = !q;
  }

  /* ---------- Edición ---------- */

  const limpio = (x) => { const k = String(x).trim().replace(",", "."); return k === "" || Number.isNaN(+k) ? "" : Math.max(0, +k); };
  const poner = () => {
    document.querySelectorAll("[data-c]").forEach((n) => { const [a, b] = n.dataset.c.split("."), x = b ? e[a][b] : e[a]; if (n.type === "radio") n.checked = n.value === String(x); else if (n.type === "checkbox") n.checked = Boolean(x); else n.value = n.tagName === "INPUT" && n.type !== "date" ? String(x).replace(".", ",") : x; });
  };
  document.addEventListener("input", (ev) => {
    const n = ev.target;
    if (n.dataset.c) {
      const [a, b] = n.dataset.c.split("."), x = n.type === "checkbox" ? n.checked : n.type === "text" ? limpio(n.value) : n.value;
      if (b) e[a][b] = x; else e[a] = x;
      if (a === "terreno") { e.rho = ""; poner(); } if (a === "metodo") pintarFilas(); if (a === "modo" && x === "sondeo" && !e.lecturas.length) { e.lecturas = Array.from({ length: 6 }, () => ({ s: "", m: "", R: "" })); pintarFilas(); }
      aviso("");
    } else if (n.dataset.k) e.lecturas[+n.dataset.i][n.dataset.k] = limpio(n.value);
    else if (n.dataset.dif) e.dif[n.dataset.dif] = n.value;
    else return;
    calcular();
  });
  $("mas").addEventListener("click", () => { const u = e.lecturas[e.lecturas.length - 1]; e.lecturas.push({ s: "", m: u ? u.m : "", R: "" }); pintarFilas(); calcular(); document.querySelector(`[data-i="${e.lecturas.length - 1}"]`).focus(); });
  $("lecturas").addEventListener("click", (ev) => { const i = ev.target.dataset.quitar; if (i === undefined) return; e.lecturas.splice(+i, 1); pintarFilas(); calcular(); $("mas").focus(); });
  $("ejemplo").addEventListener("click", () => {
    if (e.lecturas.some((l) => +l.R > 0) && !window.confirm("El ejemplo reemplaza las lecturas que tienes. ¿Continuar?")) return;
    e.metodo = "S"; e.capas = 0; e.lecturas = EJEMPLO.map(([s, m, R]) => ({ s, m, R })); poner(); pintarFilas(); calcular();
  });
  $("proponer").addEventListener("click", () => { proponer(); poner(); calcular(); });

  $("bajar").addEventListener("click", () => Memoria.emitir("tierra"));

  $("terreno").innerHTML = T.SUELOS.map(([n, r], i) => `<option value="${i}">${n}, ${numero(r)} ohm·m</option>`).join("");
  $("exige").hidden = !(+guardado.kw > 20 || guardado.mt);
  poner(); pintarFilas(); calcular(true);
})();
