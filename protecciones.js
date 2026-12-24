/* Página de coordinación de protecciones. El cálculo está en calculo-protecciones.js. */
(() => {
  "use strict";

  const P = CalculoProtecciones, A = CalculoAlimentadores, K = CalculoCortocircuito, { numero } = Proyecto, $ = (id) => document.getElementById(id);
  const g = Proyecto.leer(), { cargas } = g, base = cargas ? A.desdeCargas(cargas, CalculoCargas.evaluar(cargas)) : [], listo = base.length > 1 && Boolean(g.cortocircuito);
  $("sin-datos").hidden = listo; $("con-datos").hidden = !listo; if (!listo) return;

  const tri = cargas.sistema === "tri", al = { ...A.NUEVO, ...(g.alimentadores || {}) }, cc = g.cortocircuito, ti = g.tierra || {}; cc.curvas = cc.curvas || {}; al.filas = al.filas || {};
  const e = { ...P.NUEVO, ...(ti.dif && ti.dif.general === "no" ? { general: "no" } : {}), ...(g.protecciones || {}) };
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), amp = (i) => (i >= 1000 ? `${numero(i / 1000, 2)} kA` : `${numero(i, 0)} A`);
  let fallas = null, r = null, visto = null;

  const TEXTO = { segura: ["Segura", "si"], razon: ["Por razón", "si"], no: ["No hay", "no"], total: ["Total", "si"], parcial: ["Parcial", "ojo"], limitada: ["Se traslapan", "no"] };
  const alias = (p) => `${K.CURVAS[p.tipo][0]}, ${numero(p.In, 1)} A`;

  function filaTabla(f) {
    const { t, r: c } = f.q, x = r.filas.find((k) => k.D.id === t.id), motor = t.tipo === "motor" && !t.in, prop = t.propuesta || t.in, opciones = A.PROTECCIONES.filter((q) => q >= 6 && q <= Math.max(250, prop * 2));
    return `<tr data-ver="${t.id}"${visto === t.id ? ' class="vista"' : ""}><th scope="row">${x ? `<button type="button" data-ver="${t.id}">${escapar(t.nombre)}</button>` : escapar(t.nombre)}<small>${A.nombreSeccion(f.q.f.cable, c.s)}${x ? `, sale de ${escapar(x.U.nombre.toLowerCase())}` : ""}</small></th>
      <td data-titulo="Curva"><select data-curva="${t.id}" aria-label="Curva de ${escapar(t.nombre)}">${Object.entries(K.CURVAS).map(([k, [n]]) => `<option value="${k}"${k === f.curva ? " selected" : ""}>${n}</option>`).join("")}</select></td>
      <td data-titulo="Nominal">${motor ? `<span class="fijo">Ajuste ${numero(t.i, 1)} A</span>` : `<select data-in="${t.id}" aria-label="Corriente nominal de ${escapar(t.nombre)}"><option value="">${prop} A, calculada</option>${opciones.map((q) => `<option value="${q}"${+((al.filas[t.id] || {}).in) === q ? " selected" : ""}>${q} A</option>`).join("")}</select>`}</td>
      ${x ? `<td data-titulo="Razón" class="num">${numero(x.razon, 2)}</td><td data-titulo="Sobrecarga" class="${TEXTO[x.sobrecarga][1]}">${TEXTO[x.sobrecarga][0]}</td><td data-titulo="Cortocircuito" class="${TEXTO[x.corto][1]}">${TEXTO[x.corto][0]}${x.corto === "total" ? "" : ` hasta ${amp(x.Is)}`}</td>` : '<td class="num"></td><td></td><td></td>'}</tr>`;
  }

  /* ---------- Curvas: corriente hacia la derecha y tiempo hacia arriba, ambos en escala logarítmica ---------- */
  function curvas() {
    const x = r.filas.find((k) => k.D.id === visto) || r.filas[0]; if (!x) { $("curvas").innerHTML = ""; return; } visto = x.D.id;
    const a = x.D.In * 0.8, b = Math.max(x.ik * 1.6, x.U.In * 25), T0 = 0.01, T1 = 7200, W = 470, H = 380, X = (i) => 46 + (W * Math.log(i / a)) / Math.log(b / a), Y = (t) => 12 + (H * Math.log(T1 / Math.min(T1, Math.max(T0, t)))) / Math.log(T1 / T0), f = (n) => n.toFixed(1); let s = "";
    [[0.01, "0,01 s"], [0.1, "0,1 s"], [1, "1 s"], [10, "10 s"], [60, "1 min"], [600, "10 min"], [3600, "1 h"]].forEach(([t, n]) => { s += `<line class="reja" x1="46" x2="${46 + W}" y1="${f(Y(t))}" y2="${f(Y(t))}"/><text x="41" y="${f(Y(t) + 4)}" text-anchor="end">${n}</text>`; });
    for (let p = 0; p < 6; p++) [1, 2, 5].forEach((m) => { const i = m * 10 ** p; if (i > a && i < b) s += `<line class="reja" x1="${f(X(i))}" x2="${f(X(i))}" y1="12" y2="${12 + H}"/><text x="${f(X(i))}" y="${H + 28}" text-anchor="middle">${i >= 1000 ? `${i / 1000}k` : i}</text>`; });
    s += `<text x="${46 + W}" y="${H + 45}" text-anchor="end">Corriente, A</text>`;
    [[x.U, "arriba"], [x.D, "abajo"]].forEach(([p, c]) => { const l = P.serie(p, a, b, 260).filter((q) => q.min !== Infinity || q.max !== Infinity); s += `<path class="banda ${c}" d="M${l.map((q) => `${f(X(q.I))} ${f(Y(q.max))}`).join("L")}L${l.reverse().map((q) => `${f(X(q.I))} ${f(Y(q.min))}`).join("L")}Z"/>`; });
    const vertical = (i, c, n, y) => { if (i > a && i < b) s += `<line class="${c}" x1="${f(X(i))}" x2="${f(X(i))}" y1="12" y2="${12 + H}"/><text class="${c}-t" x="${f(X(i) - 6)}" y="${y}" text-anchor="end">${n}</text>`; }; vertical(x.Is, "limite", `Límite ${amp(x.Is)}`, 28); vertical(x.ik, "falla", `Falla máxima ${amp(x.ik)}`, Math.abs(X(x.ik) - X(x.Is)) < 165 ? 46 : 28);
    const m = r.motores.find((k) => k.t.id === visto); if (m) s += `<path class="partida" d="M${f(X(m.Ia))} ${f(Y(T0))}V${f(Y(+e.tp || 2))}H${f(X(m.t.i))}V12"/><circle class="partida-p" cx="${f(X(m.Ia))}" cy="${f(Y(+e.tp || 2))}" r="4"/>`;
    $("curvas").innerHTML = s; $("n-arriba").textContent = `${x.U.nombre}. ${alias(x.U)}`; $("n-abajo").textContent = `${x.D.nombre}. ${alias(x.D)}`; $("n-partida").hidden = !m;
    const l = [x.sobrecarga === "segura" ? "En sobrecarga las bandas no se tocan: abre primero la de abajo." : x.sobrecarga === "razon" ? `En sobrecarga la razón es ${numero(x.razon, 2)}, sobre 1,6. Las bandas de la norma se rozan entre ${amp(x.cruce[0])} y ${amp(x.cruce[1])}, así que confirma ese tramo con las curvas del fabricante.` : `En sobrecarga pueden abrir las dos: la razón es ${numero(x.razon, 2)} y se necesita 1,6.`, x.corto === "total" ? "En cortocircuito la selectividad es total: la falla mayor no alcanza a la de arriba." : `Sobre ${amp(x.Is)} la de arriba también puede abrir al instante, y la falla llega a ${amp(x.ik)}. En ese rango decide la tabla de selectividad del fabricante.`];
    if (m) l.push(m.okPropia && m.okCabecera ? `La partida, ${amp(m.Ia)} durante ${numero(+e.tp, 1)} s, no abre ninguna.` : "La partida puede abrir una protección."); $("lectura").replaceChildren(...l.map((t) => Object.assign(document.createElement("p"), { textContent: t })));
  }

  function calcular() {
    Proyecto.guardar({ alimentadores: al, cortocircuito: cc, protecciones: e }); fallas = K.evaluar(A.arbol(base, al, cargas), cc, cc.curvas, tri); if (!fallas) { $("sin-datos").hidden = false; $("con-datos").hidden = true; return; }
    r = P.evaluar(fallas, e, ti.dif || {}, al.neutro); const parciales = r.filas.filter((x) => x.corto === "parcial").length;
    $("tabla").innerHTML = fallas.filas.filter((f) => !f.error).map(filaTabla).join("");
    $("veredicto").textContent = r.avisos.length ? (r.avisos.length === 1 ? "Hay un punto por resolver" : `Hay ${r.avisos.length} puntos por resolver`) : parciales ? "Coordinadas, con selectividad parcial" : "Coordinadas y selectivas";
    $("avisos").innerHTML = r.avisos.map(([t, p]) => `<li>${escapar(t)} <small>${p}</small></li>`).join("");
    const tg = fallas.filas[0].q.t, s = r.general && (tg.in < tg.idis - 0.05 || r.filas.some((x) => x.sobrecarga === "no" && x.U.id === "general")) ? P.cabecera(r.filas, "general", A.PROTECCIONES, tg.idis) : null; $("subir").hidden = !(s && s > r.general.In); if (s) $("subir").textContent = `Subir la general a ${s} A`; $("subir").dataset.valor = s || "";
    $("grupos").innerHTML = r.grupos.map((q) => `<li><b>${q.nombre}</b> <span>${q.In ? `${q.In} A` : "Fuera de gama"}, ${q.polos} polos, ${q.sens} mA, clase ${r.clase}</span><small>${q.circuitos.map((c) => escapar(c.nombre)).join(", ")}</small></li>`).join("") || "<li>No hay circuitos con diferencial.</li>";
    $("general-nota").textContent = r.vertical ? (r.vertical.ok ? "El tipo S espera más de lo que tardan en abrir los de 30 mA, así que una fuga en un circuito no deja sin servicio al resto." : "Sin retardo, una fuga en un circuito puede abrir también el general.") : ""; $("partidas").hidden = !r.motores.length; $("clase-nota").hidden = r.clase !== "A"; curvas();
  }

  const limpio = (v) => { const q = String(v).trim().replace(",", "."); return q === "" || Number.isNaN(+q) ? "" : Math.max(0, +q); };
  document.addEventListener("input", (ev) => {
    const n = ev.target, { curva, k } = n.dataset, id = n.dataset.in; if (curva) { cc.curvas[curva] = n.value; visto = curva === "general" ? visto : curva; } else if (id) { const f = { ...(al.filas[id] || {}) }; if (n.value) f.in = +n.value; else delete f.in; al.filas[id] = f; if (id !== "general") visto = id; } else if (k) e[k] = n.tagName === "SELECT" ? n.value : limpio(n.value); else return;
    calcular(); const s = curva ? `[data-curva="${curva}"]` : id ? `[data-in="${id}"]` : null; if (s) document.querySelector(s).focus();
  });
  $("tabla").addEventListener("click", (ev) => { if (ev.target.closest("select")) return; const f = ev.target.closest("[data-ver]"); if (!f || !r.filas.some((x) => x.D.id === f.dataset.ver)) return; visto = f.dataset.ver; calcular(); const b = document.querySelector(`button[data-ver="${visto}"]`); if (b) b.focus({ preventScroll: true }); if (matchMedia("(max-width: 760px)").matches) $("curvas").closest("section").scrollIntoView({ block: "start" }); });
  $("subir").addEventListener("click", () => { al.filas.general = { ...(al.filas.general || {}), in: +$("subir").dataset.valor }; calcular(); });
  $("bajar").addEventListener("click", () => Memoria.emitir("protecciones"));
  document.querySelectorAll("[data-k]").forEach((n) => { n.value = String(e[n.dataset.k]).replace(".", ","); });
  if ($("servicio").selectedIndex < 0) $("servicio").value = "1.15"; $("servicio").value = String(e.servicio);
  calcular();
})();
