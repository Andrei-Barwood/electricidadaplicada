/* Página de puesta a tierra: sondeo, electrodo y contactos indirectos. El cálculo está en calculo-tierra.js. */
(() => {
  "use strict";

  const T = CalculoTierra, { numero } = Proyecto, INF = Infinity;
  const $ = (id) => document.getElementById(id);
  const guardado = Proyecto.leer(), { cargas } = guardado, g0 = guardado.tierra || {};
  const e = {
    modo: "suelo", terreno: 6, rho: "", metodo: "S", fecha: "", capas: 0, lecturas: [], electrodo: "barras", limite: "20", mt: Boolean(guardado.mt), esquema: "TN", humedo: false, dif: {}, ...g0,
    barras: { n: 3, L: 1.5, d: 16, s: 3, ...g0.barras }, malla: { a: 6, b: 4, nx: 3, ny: 2, h: 0.6, sec: 25, nb: 0, Lb: 1.5, ...g0.malla }, falla: { Ig: "", t: 0.5, rhoS: 3000, hs: 0.1, peso: 50, ...g0.falla },
  };
  const LIMITES = { 20: [20, "6.1"], "80a": [80, "6.2.1"], "80b": [80, "6.2.2"], 5: [5, "6.7.3"] };
  const EJEMPLO = [[1, 0.25, 26.2], [1.5, 0.25, 10.8], [2, 0.25, 5.55], [3, 0.25, 2.02], [4, 0.5, 1.85], [6, 0.5, 0.62], [8, 0.5, 0.295], [10, 1, 0.352], [15, 1, 0.142], [20, 1, 0.082], [30, 2.5, 0.1], [40, 2.5, 0.0615], [50, 2.5, 0.0427]];
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ohm = (v) => `${numero(v, v < 10 ? 2 : 1)} ohm`, rm = (v) => `${numero(v, v < 100 ? 1 : 0)} ohm·m`;
  const volts = (x) => numero(x, x < 1 ? 2 : 1);
  let suelo = null, sondeo = null, q = null, v = null, contactos = [];

  /* ---------- Suelo ---------- */

  // El rango va de la capa que mejor conduce a la que más resiste; con un solo valor, de 10 a 4.000 ohm·m
  function tono(rho) {
    const l = sondeo && sondeo.suelo ? [...sondeo.datos.map((d) => d.rho), ...sondeo.suelo.map((c) => c.rho)] : [], a = Math.min(...l), b = Math.max(...l), ancho = l.length && b / a > 1.5;
    const f = Math.min(1, Math.max(0, ancho ? Math.log(rho / a) / Math.log(b / a) : Math.log10(rho / 10) / 2.6)), m = (a, b) => Math.round(a + (b - a) * f); return [m(20, 206), m(178, 177), m(214, 67)]; // cian conduce, dorado resiste
  }
  const color = (rho) => `rgb(${tono(rho)})`;
  const nombreCapas = (s) => { let z = 0; return s.map((c) => { const t = c.h === INF ? (z ? `Desde ${numero(z, 1)} m` : "Todo el terreno") : `${z ? `${numero(z, 1)} a ` : "Hasta "}${numero(z + c.h, 1)} m`; z += c.h; return [t, c]; }); };
  function escala(d) {
    const s = d.datos.map((x) => x.s), r = d.datos.map((x) => x.rho), lim = (l) => { const a = Math.log10(Math.min(...l)), b = Math.log10(Math.max(...l)), m = Math.max(0.12, (1 - (b - a)) / 2); return [a - m, b + m]; };
    const sx = [Math.log10(Math.min(...s)) - 0.08, Math.log10(Math.max(...s)) + 0.08], sy = lim([...r, ...(d.suelo ? s.map((x) => T.curva(d.suelo, x, e.metodo)) : [])]);
    const marcas = ([a, b]) => [1, 2, 5].flatMap((m) => [-1, 0, 1, 2, 3, 4].map((p) => m * 10 ** p)).filter((m) => Math.log10(m) >= a && Math.log10(m) <= b);
    return { x: (k) => (Math.log10(k) - sx[0]) / (sx[1] - sx[0]), y: (k) => (Math.log10(k) - sy[0]) / (sy[1] - sy[0]), mx: marcas(sx), my: marcas(sy), linea: d.suelo ? Array.from({ length: 61 }, (_, i) => { const k = 10 ** (sx[0] + ((sx[1] - sx[0]) * i) / 60); return [k, T.curva(d.suelo, k, e.metodo)]; }) : [] };
  }
  const EJE = () => (e.metodo === "W" ? "Separación a, m" : "AB/2, m");

  function pintarSondeo() {
    const hay = sondeo && sondeo.datos.length > 1; $("figuras").hidden = !hay; if (!hay) return;
    const d = sondeo.datos, R = (s) => 34 + (116 * Math.log(s / d[0].s)) / Math.log(d[d.length - 1].s / d[0].s || 2); // radio en escala logarítmica
    $("mandala").innerHTML = [...d].reverse().map((x) => `<circle class="anillo" r="${R(x.s).toFixed(1)}" fill="${color(x.rho)}"/>`).join("") + d.map((x, i) => [0, 90, 180, 270].map((a) => { const k = ((a + i * 11) * Math.PI) / 180, r = R(x.s); return `<circle class="estaca" cx="${(r * Math.cos(k)).toFixed(1)}" cy="${(r * Math.sin(k)).toFixed(1)}" r="2.4"/>`; }).join("")).join("") + '<circle class="centro" r="4"/>';
    const c = escala(sondeo), X = (k) => 52 + 380 * c.x(k), Y = (k) => 262 - 240 * c.y(k), f = (n) => n.toFixed(1);
    $("curva").innerHTML = c.mx.map((m) => `<line class="reja" x1="${f(X(m))}" y1="22" x2="${f(X(m))}" y2="262"/><text x="${f(X(m))}" y="280" text-anchor="middle">${numero(m)}</text>`).join("") + c.my.map((m) => `<line class="reja" x1="52" y1="${f(Y(m))}" x2="432" y2="${f(Y(m))}"/><text x="45" y="${f(Y(m) + 4)}" text-anchor="end">${numero(m)}</text>`).join("")
      + `<text x="432" y="300" text-anchor="end">${EJE()}</text><text x="52" y="13">Resistividad aparente, ohm·m</text>${c.linea.length ? `<polyline class="modelo" points="${c.linea.map(([a, b]) => `${f(X(a))},${f(Y(b))}`).join(" ")}"/>` : ""}${d.map((x) => `<circle class="lectura" cx="${f(X(x.s))}" cy="${f(Y(x.rho))}" r="5"/>`).join("")}`;
  }

  function pintarFilas() {
    $("lecturas").innerHTML = e.lecturas.map((l, i) => `<tr><th scope="row">${i + 1}</th>${(e.metodo === "W" ? ["s", "R"] : ["s", "m", "R"]).map((k) => `<td><input type="text" inputmode="decimal" data-i="${i}" data-k="${k}" value="${String(l[k] ?? "").replace(".", ",")}" aria-label="${{ s: EJE(), m: "MN/2, m", R: "Resistencia, ohm" }[k]}, lectura ${i + 1}" autocomplete="off" /></td>`).join("")}<td class="sale" id="rho-${i}"></td><td class="quitar"><button type="button" data-quitar="${i}" aria-label="Quitar la lectura ${i + 1}">×</button></td></tr>`).join("");
    $("col-s").textContent = EJE(); $("col-m").hidden = e.metodo === "W";
  }

  /* ---------- Electrodo ---------- */

  const dMalla = () => Math.sqrt((4 * +e.malla.sec) / Math.PI) / 1000;
  const entradaMalla = () => ({ ...Object.fromEntries(Object.entries(e.malla).map(([k, x]) => [k, +x || 0])), nx: Math.max(1, Math.round(+e.malla.nx || 1)), ny: Math.max(1, Math.round(+e.malla.ny || 1)), d: dMalla() });
  const conFalla = () => e.electrodo === "malla" && e.mt && +e.falla.Ig > 0 && +e.falla.t > 0;
  const paraFalla = () => Object.fromEntries(Object.entries(e.falla).map(([k, x]) => [k, +x || 0]));
  function resolverElectrodo() {
    if (e.electrodo === "barras") { const b = e.barras; return +b.n > 0 && +b.L > 0 && +b.d > 0 && (+b.n < 2 || +b.s > 0) ? T.barras(suelo, { n: Math.round(+b.n), L: +b.L, d: +b.d / 1000, s: +b.s || 1 }) : null; }
    const m = entradaMalla(); return m.a > 0 && m.b > 0 && m.h > 0 ? T.malla(suelo, m) : null;
  }
  const cumple = () => { const m = resolverElectrodo(); if (!m || m.R > LIMITES[e.limite][0]) return false; if (!conFalla()) return true; const t = T.tensiones(m, entradaMalla(), paraFalla()); return t.gpr <= t.contactoMax || (t.malla <= t.contactoMax && t.paso <= t.pasoMax); };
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

  // Corte del terreno con las barras, o planta de la malla
  function trazos() {
    if (e.electrodo === "malla") {
      const m = entradaMalla(), k = Math.min(300 / m.a, 210 / m.b), w = m.a * k, h = m.b * k, x0 = -w / 2, y0 = -h / 2, l = [], p = [];
      for (let i = 0; i <= m.nx; i++) l.push([x0 + (w * i) / m.nx, y0, x0 + (w * i) / m.nx, y0 + h]);
      for (let i = 0; i <= m.ny; i++) l.push([x0, y0 + (h * i) / m.ny, x0 + w, y0 + (h * i) / m.ny]);
      for (let i = 0; i < m.nb; i++) { const u = ((2 * (w + h)) * i) / m.nb; p.push(u < w ? [x0 + u, y0] : u < w + h ? [x0 + w, y0 + u - w] : u < 2 * w + h ? [x0 + w - (u - w - h), y0 + h] : [x0, y0 + h - (u - 2 * w - h)]); }
      return { l, p, bandas: [], y: h / 2 + 24, pie: `Planta: ${numero(m.a, 1)} por ${numero(m.b, 1)} m, a ${numero(m.h, 2)} m de profundidad` };
    }
    const b = e.barras, n = Math.round(+b.n) || 1, ancho = Math.max(+b.L * 2, (n - 1) * +b.s), hondo = +b.L * 1.7, k = Math.min(280 / ancho, 200 / hondo), W = 160, alto = Math.min(200, Math.max(100, hondo * k)), y0 = -alto / 2, l = [], x0 = (-(n - 1) * +b.s * k) / 2;
    for (let i = 0; i < n; i++) l.push([x0 + i * +b.s * k, y0, x0 + i * +b.s * k, y0 + +b.L * k]);
    if (n > 1) l.push([x0, y0, -x0, y0]);
    const f = T.fondos(suelo || []), bandas = (suelo || []).map((c, i) => [Math.min(alto, (i ? f[i - 1] : 0) * k), Math.min(alto, f[i] * k), c.rho]).filter(([a, z]) => z > a).map(([a, z, r]) => [-W, y0 + a, 2 * W, z - a, r]);
    return { l, p: [], bandas, y: alto / 2 + 24, pie: `Corte: ${n === 1 ? "una barra" : `${n} barras`} de ${numero(b.L, 2)} m${n > 1 ? `, cada ${numero(b.s, 2)} m` : ""}` };
  }
  function pintarElectrodo() {
    const t = trazos(), f = (n) => n.toFixed(1);
    $("planta").innerHTML = t.bandas.map(([x, y, w, h, r]) => `<rect class="estrato" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${color(r)}"/>`).join("") + t.l.map(([a, b, c, d]) => `<line class="cobre" x1="${f(a)}" y1="${f(b)}" x2="${f(c)}" y2="${f(d)}"/>`).join("") + t.p.map(([x, y]) => `<circle class="pica" cx="${f(x)}" cy="${f(y)}" r="4.5"/>`).join("") + `<text x="0" y="${f(t.y)}" text-anchor="middle">${t.pie}</text>`;
  }

  /* ---------- Contactos indirectos ---------- */

  const base = cargas ? CalculoAlimentadores.desdeCargas(cargas, CalculoCargas.evaluar(cargas)) : [], tri = cargas && cargas.sistema === "tri", cc = guardado.cortocircuito;
  const fallas = base.length && cc ? CalculoCortocircuito.evaluar(CalculoAlimentadores.arbol(base, { ...CalculoAlimentadores.NUEVO, ...(guardado.alimentadores || {}) }, cargas), cc, cc.curvas || {}, tri) : null;
  const troncal = (t) => t.tipo === "alimentador" || t.tipo === "sub", dif = (t) => e.dif[t.id] || (troncal(t) ? "300" : "30");
  function calcularContactos() {
    contactos = fallas ? fallas.filas.map((f) => {
      const { t } = f.q, d = dif(t), UL = e.humedo ? 24 : 50; if (f.error) return { t, d, falta: f.error };
      const Z = e.esquema === "TT" ? q && q.R : f.iMin === null ? null : CalculoCortocircuito.modulo(f.z.lazoMin), Ia = d === "no" ? f.umbral : +d / 1000;
      if (!Z) return { t, d, falta: e.esquema === "TT" ? "Falta el electrodo." : "Falta el largo." };
      const c = T.contacto(Z, Ia, UL), otro = d === "300" && !troncal(t) ? "En circuitos se pide 30 mA o menos." : "";
      return { t, d, Z, Ia, ...c, ok: c.ok && !otro, otro };
    }) : [];
  }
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
    sondeo = e.modo === "sondeo" ? T.interpretar(e.lecturas.map((l) => ({ s: +l.s, m: +l.m, R: +l.R })), e.metodo, +e.capas) : null;
    const medio = +e.rho || T.SUELOS[e.terreno][1]; suelo = e.modo === "sondeo" ? sondeo.suelo || null : [{ rho: medio, h: INF }];
    q = suelo ? resolverElectrodo() : null; v = q && conFalla() ? T.tensiones(q, entradaMalla(), paraFalla()) : null; calcularContactos(); avisos = revisar();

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

  /* ---------- PDF ---------- */

  $("bajar").addEventListener("click", () => {
    const p = Proyecto.leer(), doc = Proyecto.informe("Sistema de puesta a tierra");
    if (p.nombre) doc.dato("Proyecto", p.nombre);
    if (p.direccion) doc.dato("Ubicación", p.direccion);
    doc.dato("Fecha", new Date().toLocaleDateString("es-CL"));
    doc.titulo("Resultado");
    doc.parrafo(`Resistencia de puesta a tierra calculada: ${ohm(q.R)}. ${$("veredicto").textContent}.`);
    avisos.forEach(([t, n]) => doc.parrafo(`Por corregir: ${t}${n ? ` (${n})` : ""}`));

    doc.titulo("Terreno");
    if (e.modo === "sondeo") {
      doc.dato("Método", e.metodo === "W" ? "Wenner" : "Schlumberger");
      doc.dato("Fecha de la medición", e.fecha ? e.fecha.split("-").reverse().join("-") : "Sin anotar");
      doc.parrafo($("error-ajuste").textContent);
      const modelo = (l) => T.curva(suelo, l.s, e.metodo);
      doc.tabla([[EJE(), 34, 1], ...(e.metodo === "W" ? [] : [["MN/2, m", 34, 1]]), ["Resistencia, ohm", 34, 1], ["Resistividad aparente, ohm·m", 34, 1], ["Modelo, ohm·m", e.metodo === "W" ? 68 : 34, 1]], sondeo.datos.map((l) => [numero(l.s, 2), ...(e.metodo === "W" ? [] : [numero(l.m, 2)]), numero(l.R, 3), numero(l.rho), numero(modelo(l))]));
      doc.tabla([["Estrato", 60], ["Espesor, m", 50, 1], ["Resistividad, ohm·m", 60, 1]], nombreCapas(suelo).map(([t, c]) => [t, c.h === INF ? "Sin límite" : numero(c.h, 2), numero(c.rho)]));
      doc.figura(68, (d, x, y, w) => {
        const c = escala(sondeo), X = (k) => x + 16 + (w - 22) * c.x(k), Y = (k) => y + 59 - 53 * c.y(k);
        d.setDrawColor(215); d.setLineWidth(0.15); d.setFont("helvetica", "normal"); d.setFontSize(8); d.setTextColor(90);
        c.mx.forEach((m) => { d.line(X(m), y + 6, X(m), y + 59); d.text(numero(m), X(m), y + 63, { align: "center" }); });
        c.my.forEach((m) => { d.line(x + 16, Y(m), x + w - 6, Y(m)); d.text(numero(m), x + 14, Y(m) + 1, { align: "right" }); });
        d.text("Resistividad aparente, ohm·m. Puntos: lecturas. Línea: modelo.", x + 16, y + 3); d.text(EJE(), x + w - 6, y + 67, { align: "right" });
        d.setDrawColor(20, 130, 160); d.setLineWidth(0.5); c.linea.slice(1).forEach(([a, b], i) => d.line(X(c.linea[i][0]), Y(c.linea[i][1]), X(a), Y(b)));
        d.setFillColor(206, 177, 67); d.setDrawColor(90); d.setLineWidth(0.15); sondeo.datos.forEach((l) => d.circle(X(l.s), Y(l.rho), 1.1, "FD"));
      });
    } else doc.parrafo(`Resistividad supuesta de ${rm(suelo[0].rho)}${e.rho ? "" : `, por tabla 6.2 del RIC N°06: ${T.SUELOS[e.terreno][0].toLowerCase()}`}. No reemplaza la medición: sobre 20 kW, o con empalme en media tensión, el proyecto lleva el sondeo (RIC N°18, 6.2.3.2.8).`);
    doc.titulo("Electrodo");
    doc.dato("Resistividad equivalente", rm(q.rho));
    const b = e.barras, m = entradaMalla();
    if (e.electrodo === "barras") doc.dato("Barras", `${b.n} de ${numero(b.L, 2)} m y ${numero(b.d)} mm de diámetro${+b.n > 1 ? `, en línea cada ${numero(b.s, 2)} m, unidas con 16 mm² o más` : ""}`);
    else { doc.dato("Malla", `${numero(m.a, 2)} por ${numero(m.b, 2)} m, de ${m.nx} por ${m.ny} cuadros, a ${numero(m.h, 2)} m de profundidad`); doc.dato("Conductor", `${numero(q.Lc)} m de cobre desnudo de ${numero(m.sec)} mm²`); if (m.nb) doc.dato("Barras", `${m.nb} de ${numero(m.Lb, 2)} m en el perímetro`); }
    doc.dato("Límite aplicado", `${LIMITES[e.limite][0]} ohm (RIC N°06, ${LIMITES[e.limite][1]})`);
    doc.dato("Medición", $("medir").textContent.replace("Para medirla por caída de potencial: electrodo", "Electrodo"));
    const dib = trazos();
    doc.figura(dib.y * 0.52 + 6, (d, x, y, w) => {
      const t = dib, k = 0.26, X = (n) => x + w / 2 + n * k, Y = (n) => y + t.y * k - 4 + n * k;
      t.bandas.forEach(([a, c, an, al, r]) => { d.setFillColor(...tono(r).map((n) => Math.round(255 - (255 - n) * 0.35))); d.rect(X(a), Y(c), an * k, al * k, "F"); });
      d.setDrawColor(150, 95, 40); d.setLineWidth(0.6); t.l.forEach(([a, c, f, h]) => d.line(X(a), Y(c), X(f), Y(h)));
      d.setFillColor(150, 95, 40); t.p.forEach(([a, c]) => d.circle(X(a), Y(c), 1.1, "F"));
      d.setFont("helvetica", "normal"); d.setFontSize(8.5); d.setTextColor(90); d.text(t.pie, x + w / 2, Y(t.y), { align: "center" });
    });
    if (v) {
      doc.titulo("Tensiones de paso y de contacto");
      doc.dato("Falla", `${numero(e.falla.Ig, 0)} A durante ${numero(e.falla.t, 2)} s, persona de ${e.falla.peso} kg`);
      doc.dato("Superficie", +e.falla.hs > 0 ? `${numero(e.falla.hs, 2)} m de ${rm(+e.falla.rhoS)}` : "Terreno natural");
      doc.tabla([["Tensión", 70], ["Calculada, V", 50, 1], ["Tolerable, V", 50, 1]], [["Elevación de potencial de la malla", numero(v.gpr, 0), ""], ["Contacto", numero(v.malla, 0), numero(v.contactoMax, 0)], ["Paso", numero(v.paso, 0), numero(v.pasoMax, 0)]]);
    }
    if (contactos.length) {
      doc.titulo("Contactos indirectos");
      doc.parrafo(`Esquema ${e.esquema}, con tensión de seguridad de ${e.humedo ? 24 : 50} V.`);
      doc.tabla([["Tramo", 50], ["Protección", 38], ["Z, ohm", 18, 1], ["Ia, A", 18, 1], ["Z x Ia, V", 20, 1], ["Resultado", 26]], contactos.map((c) => [c.t.nombre, { 30: "Diferencial 30 mA", 300: "Diferencial 300 mA", no: "Solo automático" }[c.d], c.Z ? numero(c.Z, 2) : "", c.Ia ? numero(c.Ia, 2) : "", c.Z ? volts(c.U) : "", c.falta || (c.ok ? "Cumple" : c.otro || "No cumple")]));
    }
    doc.titulo("Criterios");
    doc.parrafo(`${e.modo === "sondeo" ? "Estratos por ajuste de mínimos cuadrados de la curva de resistividad aparente; distintas combinaciones de espesor y resistividad pueden dar curvas casi iguales. " : ""}${e.electrodo === "malla" ? "Resistividad equivalente según Burgsdorf-Yakobs y resistencia de la malla según Sverak (IEEE 80)." : "Resistividad equivalente por tubos de corriente en torno a la barra, que da un valor por exceso en terreno estratificado; resistencia de la barra según Dwight, más la influencia entre barras."}${v ? " Tensiones de malla y de paso según la IEEE 80, con toda la corriente de falla drenada por la malla, y tolerables según el anexo 6.1 del RIC N°06." : ""}`, 90, 9);
    doc.parrafo("Electrodo común para las tierras de servicio y de protección (RIC N°06, 5.5). La resistencia definitiva es la que se mide en terreno al poner en servicio (RIC N°06, 9.2 y 11). No se verifica la tensión de los conductores activos respecto de tierra (RIC N°06, 6.1) ni la separación con las tierras de media tensión (sección 10). Apoyo académico: revisa los pliegos vigentes en sec.cl.", 90, 9);
    doc.bajar(`puesta-a-tierra-${Proyecto.archivo(p.nombre)}.pdf`);
  });

  $("terreno").innerHTML = T.SUELOS.map(([n, r], i) => `<option value="${i}">${n}, ${numero(r)} ohm·m</option>`).join("");
  $("exige").hidden = !(+guardado.kw > 20 || guardado.mt);
  poner(); pintarFilas(); calcular(true);
})();
