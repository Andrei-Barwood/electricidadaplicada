/* Página de generación solar. El cálculo está en calculo-solar.js. */
(() => {
  "use strict";

  const S = CalculoSolar, A = CalculoAlimentadores, { numero } = Proyecto, $ = (id) => document.getElementById(id), g = Proyecto.leer();
  const e = { ...S.NUEVO, ...((g.alimentadores || {}).habitual === "THHN" ? { cable: "THHN" } : {}), ...(g.solar || {}) }, d = Memoria.datosSolar(g);
  e.modPropio = { ...S.MODULOS.M550, ...e.modPropio }; e.invPropio = { ...S.INVERSORES.I5, ...e.invPropio }; let r = null;
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), f1 = (x) => x.toFixed(1);

  /* ---------- Bóveda del cielo vista desde arriba: cenit al centro, horizonte en el borde ---------- */
  function cielo() {
    const R = 140, P = ([x, y, z]) => { const q = (R * (90 - (Math.asin(z) * 180) / Math.PI)) / 90, n = Math.hypot(x, y) || 1; return [(q * x) / n, (-q * y) / n]; }, arco = (dia, c) => { const l = []; for (let h = 3; h <= 21; h += 0.1) { const s = S.sol(r.lat, S.declinacion(dia), h); if (s[2] >= 0) l.push(P(s)); } return l.length ? `<path class="${c}" d="M${l.map(([a, b]) => `${f1(a)} ${f1(b)}`).join("L")}"/>` : ""; };
    let s = `<circle class="cielo" r="${R}"/><circle class="aro" r="${(R * 2) / 3}"/><circle class="aro" r="${R / 3}"/><line class="aro" x1="0" x2="0" y1="${-R}" y2="${R}"/><line class="aro" x1="${-R}" x2="${R}" y1="0" y2="0"/>`;
    for (let h = 5; h <= 19; h++) { const l = []; for (let n = 172; n <= 355; n += 6) { const q = S.sol(r.lat, S.declinacion(n), h); if (q[2] >= 0) l.push(P(q)); } if (l.length > 1) s += `<path class="hora" d="M${l.map(([a, b]) => `${f1(a)} ${f1(b)}`).join("L")}"/>`; }
    [201, 232, 293, 324].forEach((n) => { s += arco(n, "mes"); }); s += arco(172, "invierno") + arco(263, "equinoccio") + arco(355, "verano");
    const [x, y] = P(S.normal(+e.inc || 0, +e.az || 0)); s += `<circle class="halo" cx="${f1(x)}" cy="${f1(y)}" r="17"/><rect class="panel" x="-8" y="-8" width="16" height="16" transform="translate(${f1(x)} ${f1(y)}) rotate(${+e.az || 0})"/>`;
    const t = (a, b, m, c = "") => `<text x="${a}" y="${b}" text-anchor="middle"${c}>${m}</text>`, punto = (n) => P(S.sol(r.lat, S.declinacion(n), 12)); s += t(0, -R - 8, "N") + t(0, R + 19, "S") + t(R + 13, 5, "E") + t(-R - 13, 5, "O"); [[172, "Junio"], [355, "Diciembre"]].forEach(([n, m]) => { const [a, b] = punto(n); s += t(f1(a), f1(n === 172 ? b - 5 : b + 15), m, ' class="mes-t"'); }); $("cielo").innerHTML = s;
  }
  function barras() {
    const l = r.meses.map((m) => m.kwh), c = +e.consumo || 0, tope = Math.max(...l, c) * 1.12, H = 150, W = 420, an = W / 12, Y = (v) => H - (H * v) / tope; let s = "";
    l.forEach((v, i) => { s += `<rect class="barra-mes" x="${f1(i * an + 4)}" y="${f1(Y(v))}" width="${f1(an - 8)}" height="${f1(H - Y(v))}" rx="2"/><text x="${f1((i + 0.5) * an)}" y="${f1(Y(v) - 5)}" text-anchor="middle">${numero(v, 0)}</text><text x="${f1((i + 0.5) * an)}" y="${H + 17}" text-anchor="middle">${S.MESES[i]}</text>`; });
    if (c) s += `<line class="consumo" x1="0" x2="${W}" y1="${f1(Y(c))}" y2="${f1(Y(c))}"/>`; $("barras").innerHTML = s; $("n-consumo").hidden = !c;
  }

  const par = (n, v, x = "") => `<div><dt>${n}</dt><dd>${v}</dd>${x ? `<p>${x}</p>` : ""}</div>`;
  function calcular() {
    Proyecto.guardar({ solar: e }); r = S.evaluar(e, d); document.querySelectorAll("[data-si]").forEach((n) => { const [k, v] = n.dataset.si.split("="); n.hidden = e[k] !== v; }); $("bajar").disabled = !r; if (!r) { $("veredicto").textContent = "Faltan datos del equipo"; return; }
    $("energia").textContent = `${numero(r.kwh, 0)} kWh`; $("veredicto").textContent = r.avisos.length ? (r.avisos.length === 1 ? "Hay un punto por resolver" : `Hay ${r.avisos.length} puntos por resolver`) : "El sistema cumple"; $("avisos").innerHTML = r.avisos.map(([t, p]) => `<li>${escapar(t)} <small>${p}</small></li>`).join("");
    $("resumen").innerHTML = par("Potencia", `${numero(r.kwp, 2)} kWp`, `${numero(r.dcac, 2)} veces el inversor`) + par("Por kWp", `${numero(r.especifica, 0)} kWh`, "al año") + par("Orientación", `${numero(r.orientacion * 100, 0)} %`, `del mejor ángulo, ${r.optimo.inc}° al norte`) + par("Superficie", `${numero(r.area)} m²`) + (r.consumo ? par("Del consumo", `${numero((r.kwh / r.consumo) * 100, 0)} %`, r.red ? `${numero(r.auto, 0)} kWh en la casa, ${numero(r.inyectado, 0)} a la red` : "sin inyectar") : "") + (r.ahorro ? par("Ahorro", `$${numero(r.ahorro, 0)}`, "al año") : "");
    const { a, cc, ca } = r, ns = (v) => A.nombreSeccion(e.cable, v), x = [];
    if (a.strings) { x.push(["Arreglo", `${a.strings} ${a.strings === 1 ? "string" : "strings"} de ${a.largo}`, `${numero(a.voc * a.largo, 0)} V en frío, a ${r.tmin} °C, de ${a.tope} V`]); if (cc && !cc.error) x.push(["Cable de continua", `${numero(cc.s)} mm²`, `H1Z2Z2-K, caída de ${numero(cc.pct, 2)} %`]); x.push(["Fusibles gPV", r.fusible === null ? "No requiere" : r.fusible ? `${r.fusible} A por polo` : "Fuera de rango", r.fusible === null ? (a.por > 1 ? "El módulo soporta la corriente de los dos strings" : "Un string por entrada") : "En ambos polos de cada string"]); }
    if (!ca.r.error) x.push(["Cable de alterna", ns(ca.r.s), `${A.CABLES[e.cable].nombre}, caída de ${numero(ca.r.pct || 0, 2)} %`]); x.push(["Termomagnético", `${ca.term} A`, r.inv.tres ? "Tetrapolar" : "Bipolar"], ["Diferencial", `${r.sens} mA, tipo ${e.rcd}`, "Exclusivo del circuito solar"], ["Protección RI", r.inv.kw > 100 ? "Centralizada" : "Integrada", "Con anti-isla activa"]);
    if (!r.red) x.push(["Inyección cero", "Obligatoria", r.inversa ? "Más relé de potencia inversa (32)" : "Exento de potencia inversa"]); if (r.tableroFV) x.push(["Tablero solar", "Junto al inversor", "El tablero queda a más de 30 m"]); $("equipos").innerHTML = x.map((q) => par(...q)).join(""); cielo(); barras();
  }

  const limpio = (v) => { const q = String(v).trim().replace(",", "."), menos = q.startsWith("-"); return q === "" || q === "-" || Number.isNaN(+q) ? "" : menos ? +q : Math.max(0, +q); };
  function poner() { document.querySelectorAll("[data-k]").forEach((n) => { const [a, b] = n.dataset.k.split("."), x = b ? e[a][b] : e[a]; if (n.type === "radio") n.checked = n.value === x; else n.value = n.tagName === "INPUT" ? String(x ?? "").replace(".", ",") : x === true ? "si" : x === false ? "" : x; }); $("inc-v").textContent = `${e.inc}°`; }
  $("ciudad").innerHTML = Object.keys(S.CIUDADES).map((c) => `<option>${c}</option>`).join(""); const lista = (id, t) => { $(id).innerHTML = Object.entries(t).map(([k, m]) => `<option value="${k}">${m.nombre}</option>`).join("") + '<option value="otro">Otro, con su ficha</option>'; }; lista("modulo", S.MODULOS); lista("inversor", S.INVERSORES); $("cable").innerHTML = Object.entries(A.CABLES).map(([k, c]) => `<option value="${k}">${c.nombre}</option>`).join("");
  $("empalme").placeholder = d.empalmeKw ? `${numero(d.empalmeKw)}, de Cargas` : "";
  document.addEventListener("input", (ev) => {
    const n = ev.target; if (!n.dataset.k) return; const [a, b] = n.dataset.k.split("."), x = n.type === "range" ? +n.value : n.tagName === "INPUT" && n.type !== "radio" ? limpio(n.value) : n.value;
    if (b) e[a][b] = x; else { const antes = e[a]; e[a] = x; if (a === "modulo" && x === "otro" && antes !== "otro") e.modPropio = { ...S.MODULOS[antes] }; if (a === "inversor" && x === "otro" && antes !== "otro") e.invPropio = { ...S.INVERSORES[antes] }; if (x === "otro") poner(); }
    if (a === "inc") $("inc-v").textContent = `${x}°`; $("propuesta").hidden = true; calcular();
  });
  $("proponer").addEventListener("click", () => { const p = +e.consumo ? S.proponer(e, d) : null; if (!p) { $("propuesta").textContent = +e.consumo ? "Ningún equipo de la lista entra en este empalme o superficie." : "Escribe primero tu consumo mensual."; $("propuesta").hidden = false; if (!+e.consumo) $("consumo").focus(); return; } e.inversor = p.inversor; e.n = p.n; poner(); calcular(); });
  $("bajar").addEventListener("click", () => Memoria.emitir("solar"));
  poner(); calcular();
})();
