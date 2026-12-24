/* Página de generación eólica. El cálculo está en calculo-eolica.js. */
(() => {
  "use strict";

  const E = CalculoEolica, A = CalculoAlimentadores, { numero } = Proyecto, $ = (id) => document.getElementById(id), g = Proyecto.leer(), d = Memoria.datosEolica(g);
  const e = { ...E.NUEVO, ...(!g.eolica && g.solar && g.solar.ciudad ? { ciudad: g.solar.ciudad, consumo: g.solar.consumo || "" } : {}), ...(g.eolica || {}) }; e.propia = { ...E.TURBINAS.T2, aep: "", ...e.propia }; if (!d.solar) e.conSolar = ""; let r = null;
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), f1 = (x) => x.toFixed(1), MES = E.MESES;

  /* ---------- La torre a escala: rotor, obstáculo y viento que crece con la altura ---------- */
  function torre() {
    const alto = Math.max(r.cima + 2, (+e.obstaculo || 0) + 12, 12), k = 300 / alto, Y = (h) => 150 - h * k, cx = 66, R = (r.t.d / 2) * k, tope = E.perfil(r.v, r.h, alto, r.a), an = (h) => (h > 0 ? (E.perfil(r.v, r.h, h, r.a) / tope) * 96 : 0); let s = `<line class="suelo" x1="-168" x2="168" y1="150" y2="150"/>`;
    const paso = alto > 30 ? 10 : 5; for (let h = paso; h <= alto; h += paso) s += `<line class="nivel" x1="-140" x2="168" y1="${f1(Y(h))}" y2="${f1(Y(h))}"/><text class="suave-t" x="-146" y="${f1(Y(h) + 4)}" text-anchor="end">${h}</text>`;
    const pts = []; for (let i = 0; i <= 40; i++) { const h = (alto * i) / 40; pts.push(`${f1(-136 + an(h))} ${f1(Y(h))}`); } s += `<path class="perfil" d="M-136 150L${pts.join("L")}L-136 ${f1(Y(alto))}Z"/>`;
    for (let i = 1; i <= 7; i++) { const h = (alto * i) / 7.4, x = -136 + an(h), y = f1(Y(h)); s += `<path class="flecha" d="M-136 ${y}H${f1(x)}m-6 -4l6 4l-6 4"/>`; }
    if (+e.obstaculo > 0) { const o = +e.obstaculo; s += `<path class="obst" d="M-24 150V${f1(Y(o * 0.65))}L-3 ${f1(Y(o))}L18 ${f1(Y(o * 0.65))}V150Z"/>`; if (e.distancia === "" || +e.distancia < 150) s += `<line class="libre" x1="-30" x2="168" y1="${f1(Y(o + 9))}" y2="${f1(Y(o + 9))}"/>`; }
    s += `<path class="mastil" d="M${cx - 3} 150L${cx - 1.4} ${f1(Y(r.h))}h2.8L${cx + 3} 150Z"/><circle class="barrido" cx="${cx}" cy="${f1(Y(r.h))}" r="${f1(R)}"/><g transform="translate(${cx} ${f1(Y(r.h))})"><g class="rotor">`;
    [0, 120, 240].forEach((a) => { s += `<path class="pala" transform="rotate(${a})" d="M-1.6 0Q${f1(-R * 0.13)} ${f1(-R * 0.3)} -0.6 ${f1(-R)}L0.8 ${f1(-R)}L1.6 0Z"/>`; }); const T = [0, 120, 240].map((a) => { const q = ((a - 90) * Math.PI) / 180; return `${f1(R * Math.cos(q))} ${f1(R * Math.sin(q))}`; });
    s += `<path class="triangulo" d="M${T.join("L")}Z"/></g><circle class="buje" r="3.4"/></g><text x="${f1(-130 + an(r.h))}" y="${f1(Y(r.h) + 5)}">${numero(r.v)} m/s</text>`; $("torre-g").innerHTML = s;
  }
  function barras() {
    const l = r.meses.map((m) => m.kwh), so = r.sol ? r.sol.meses : l.map(() => 0), c = +e.consumo || 0, tope = Math.max(...l.map((v, i) => v + so[i]), c, 1) * 1.12, H = 150, W = 420, an = W / 12, Y = (v) => H - (H * v) / tope; let s = "";
    l.forEach((v, i) => { const x = f1(i * an + 4), w = f1(an - 8), t = v + so[i]; if (so[i]) s += `<rect class="b-sol" x="${x}" y="${f1(Y(t))}" width="${w}" height="${f1(Math.max(0, Y(v) - Y(t) - 1.5))}" rx="2"/>`; s += `<rect class="b-viento" x="${x}" y="${f1(Y(v))}" width="${w}" height="${f1(H - Y(v))}" rx="2"/><text x="${f1((i + 0.5) * an)}" y="${f1(Y(t) - 5)}" text-anchor="middle">${numero(t, 0)}</text><text x="${f1((i + 0.5) * an)}" y="${H + 17}" text-anchor="middle">${MES[i]}</text>`; });
    if (c) s += `<line class="consumo" x1="0" x2="${W}" y1="${f1(Y(c))}" y2="${f1(Y(c))}"/>`; $("barras").innerHTML = s; $("n-consumo").hidden = !c; $("n-solar").hidden = !r.sol;
  }
  // Dos figuras con el mismo eje: lo que da la turbina a cada viento, y cuántas horas sopla ese viento
  function curva() {
    const W = Math.round(Math.min(640, Math.max(320, $("curva").ownerSVGElement.clientWidth || 640))), X = (v) => 46 + (v * (W - 56)) / 25, H = E.horas(r), my = Math.max(...H.map((q) => q.h)), P = (p) => 118 - (p / r.t.kw) * 92, h = (q) => 262 - (q / my) * 100, pts = []; for (let v = 0; v <= 25; v += 0.25) pts.push(`${f1(X(v))} ${f1(P(E.potencia(r.t, v, r.rho)))}`);
    let s = `<text x="0" y="12">Potencia, kW</text><line class="eje" x1="46" x2="${W - 10}" y1="118" y2="118"/><line class="nivel" x1="46" x2="${W - 10}" y1="${P(r.t.kw)}" y2="${P(r.t.kw)}"/><text x="40" y="${P(r.t.kw) + 4}" text-anchor="end">${numero(r.t.kw)}</text><path class="p-curva" d="M${pts.join("L")}"/><text x="0" y="150">Horas al año</text><line class="eje" x1="46" x2="${W - 10}" y1="262" y2="262"/><text x="40" y="${f1(h(my) + 4)}" text-anchor="end">${numero(my, 0)}</text>`;
    H.forEach((q) => { s += `<rect class="b-viento" x="${f1(X(q.v) + 1.5)}" y="${f1(h(q.h))}" width="${f1(X(1) - X(0) - 3)}" height="${f1(262 - h(q.h))}" rx="1.5"/>`; }); for (let v = 0; v <= 25; v += 5) s += `<text x="${f1(X(v))}" y="280" text-anchor="middle">${v}</text>`; s += `<line class="consumo" x1="${f1(X(r.v))}" x2="${f1(X(r.v))}" y1="20" y2="262"/><text class="fuerte" x="${f1(X(r.v) + 6)}" y="30">media, ${numero(r.v)} m/s</text><text x="${W - 10}" y="298" text-anchor="end">Viento en el buje, m/s</text>`; $("curva").innerHTML = s; $("curva").ownerSVGElement.setAttribute("viewBox", `0 0 ${W} 304`);
  }

  const par = (n, v, x = "") => `<div><dt>${n}</dt><dd>${v}</dd>${x ? `<p>${x}</p>` : ""}</div>`;
  function calcular() {
    Proyecto.guardar({ eolica: e }); r = E.evaluar(e, d); document.querySelectorAll("[data-si]").forEach((n) => { const [k, v] = n.dataset.si.split("="); n.hidden = e[k] !== v; }); $("bajar").disabled = !r; if (!r) { $("veredicto").textContent = "Faltan datos del equipo"; return; }
    $("energia").textContent = `${numero(r.kwh, 0)} kWh`; $("veredicto").textContent = r.avisos.length ? (r.avisos.length === 1 ? "Hay un punto por resolver" : `Hay ${r.avisos.length} puntos por resolver`) : "El sistema cumple"; $("avisos").innerHTML = r.avisos.map(([t, p]) => `<li>${escapar(t)} <small>${p}</small></li>`).join("");
    $("resumen").innerHTML = par("Viento en el buje", `${numero(r.v)} m/s`, `a ${numero(r.h)} m de altura`) + par("En paneles", `${numero(r.modulos)} módulos`, `de 550 W darían lo mismo en ${escapar(e.ciudad)}`) + par("Factor de planta", `${numero(r.factor * 100, 0)} %`, `de ${numero(r.t.kw)} kW todo el año`) + par("Área barrida", `${numero(r.area)} m²`, `toma el ${numero(r.cp * 100, 0)} % del viento; Betz permite 59 %`) + (r.consumo ? par("Del consumo", `${numero((r.kwh / r.consumo) * 100, 0)} %`) : "");
    const { tb, ca } = r, x = []; x.push(["Generador a controlador", tb.error ? "Sin solución" : `${numero(tb.s)} mm²`, tb.error ? tb.error : `Trifásico, ${numero(tb.imax)} A a ${numero(r.t.vg, 0)} V, caída de ${numero(tb.pct, 2)} %`], ["Termomagnético de la turbina", `${tb.term} A`, "Tripolar, después del freno"], ["Dentro de la torre", "H07RN-F", "Cordón para las partes que giran"]);
    if (!ca.r.error) x.push(["Inversor a tablero", A.nombreSeccion(e.cable, ca.r.s), `${A.CABLES[e.cable].nombre}, caída de ${numero(ca.r.pct || 0, 2)} %`]); x.push(["Termomagnético", `${ca.term} A`, r.inv.tres ? "Tetrapolar" : "Bipolar"], ["Diferencial", `${r.sens} mA, tipo ${e.rcd}`, "En el lado de alterna"], ["Protección RI", r.total > 100 ? "Centralizada" : "Integrada", "Con anti-isla activa"], ["Descargadores", "Tipo 2", "IEC 61643-11, en ambos lados"], ["Tierra de la torre", tb.error ? "4 mm² o más" : `${numero(tb.pe)} mm² o más`, "Torre, tirantes y equipos"], ["Freno y parada", r.parada ? "Botón a nivel del suelo" : "Procedimiento escrito", r.parada ? "Rotor de 40 m² o más" : "Rotor de menos de 40 m²"], ["Empuje en operación", `${numero(r.empuje / 1000, 1)} kN`, `${numero(r.momento / 1000, 0)} kN·m en la base, sin temporal`]);
    if (!r.red) x.push(["Inyección cero", "Obligatoria", r.inversa ? "Más relé de potencia inversa (32)" : "Exento de potencia inversa"]); $("equipos").innerHTML = x.map((q) => par(...q)).join(""); torre(); barras(); curva();
  }

  const limpio = (v) => { const q = String(v).trim().replace(",", "."); return q === "" || Number.isNaN(+q) ? "" : Math.max(0, +q); };
  function poner() { document.querySelectorAll("[data-k]").forEach((n) => { const [a, b] = n.dataset.k.split("."), x = b ? e[a][b] : e[a]; if (n.type === "radio") n.checked = n.value === x; else if (n.type === "checkbox") n.checked = x === "si"; else n.value = n.tagName === "INPUT" ? String(x ?? "").replace(".", ",") : x === true ? "si" : x === false ? "" : x; }); $("torre-v").textContent = `${numero(+e.torre)} m`; }
  $("ciudad").innerHTML = Object.keys(E.VIENTO).map((c) => `<option>${c}</option>`).join(""); $("terreno").innerHTML = Object.entries(E.TERRENO).map(([k, [n]]) => `<option value="${k}">${n}</option>`).join(""); $("turbina").innerHTML = Object.entries(E.TURBINAS).map(([k, t]) => `<option value="${k}">${t.nombre}</option>`).join("") + '<option value="otro">Otra, con su ficha</option>'; $("cable").innerHTML = E.CABLES.map((k) => `<option value="${k}">${A.CABLES[k].nombre}</option>`).join("");
  $("empalme").placeholder = d.empalmeKw ? `${numero(d.empalmeKw)}, de Cargas` : ""; $("con-solar").hidden = !d.solar; if (d.solar) $("solar-kw").textContent = `Suma los ${numero(d.solar.kw)} kW solares del proyecto, en ${d.solar.ciudad}`;
  document.addEventListener("input", (ev) => {
    const n = ev.target; if (!n.dataset.k) return; const [a, b] = n.dataset.k.split("."), x = n.type === "checkbox" ? (n.checked ? "si" : "") : n.type === "range" ? +n.value : n.tagName === "INPUT" && n.type !== "radio" ? limpio(n.value) : n.value;
    if (b) e[a][b] = b === "tres" ? x === "si" : x; else { const antes = e[a]; e[a] = x; if (a === "turbina" && x === "otro" && antes !== "otro") { e.propia = { ...E.TURBINAS[antes], aep: "" }; poner(); } }
    if (a === "torre") $("torre-v").textContent = `${numero(x)} m`; calcular();
  });
  $("bajar").addEventListener("click", () => Memoria.emitir("eolica"));
  addEventListener("resize", () => { if (r) curva(); });
  poner(); calcular();
})();
