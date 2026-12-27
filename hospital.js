/* Aventuras de electricidad hospitalaria. Los casos están en casos-hospital.js y las respuestas salen de calculo-hospital.js. */
(() => {
  "use strict";

  const H = CalculoHospital, { AVENTURAS, TODOS } = CasosHospital, B = BibliotecaHospital, $ = (id) => document.getElementById(id), CLAVE = "ea-hospital", f = (x) => x.toFixed(1);
  let hechos; try { hechos = new Set(JSON.parse(localStorage.getItem(CLAVE)) || []); } catch (e) { hechos = new Set(); } const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify([...hechos])); } catch (e) { /* vale para esta visita */ } };
  const buscar = (id) => TODOS.find((c) => c.id === id), pendiente = (av) => av.casos.find((c) => !hechos.has(c.id)) || av.casos[0]; let caso = buscar(decodeURIComponent(location.hash.slice(1))) || pendiente(AVENTURAS[0]); const aventura = () => AVENTURAS.find((a) => a.id === caso.av);

  // Un anillo por acto y un punto por caso: el anillo se dora cuando el acto está completo. El caso secreto va al centro
  function mandala() {
    const av = aventura(), n = av.actos.length, centro = av.casos.filter((c) => c.acto === n - 1).length === 1, aros = centro ? n - 1 : n; let s = "";
    for (let k = 0; k < n; k++) { const l = av.casos.filter((c) => c.acto === k), solo = l.length === 1, R = solo ? 0 : 52 + ((k + 0) * 112) / (aros - 1); if (!solo) s += `<circle class="aro${l.every((c) => hechos.has(c.id)) ? " v" : ""}" r="${f(R)}"/>`; l.forEach((c, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / l.length + (k % 2 ? Math.PI / l.length : 0), x = f(R * Math.cos(a)), y = f(R * Math.sin(a)); s += `<a href="#${c.id}" data-id="${c.id}" class="${hechos.has(c.id) ? "h" : ""}${c === caso ? " s" : ""}" aria-label="${c.id}, ${c.titulo}${hechos.has(c.id) ? ", resuelto" : ""}"><title>${c.id}. ${c.titulo}</title><circle class="toque" cx="${x}" cy="${y}" r="12"/><circle class="p" cx="${x}" cy="${y}" r="${solo ? 9 : 6.5}"/></a>`; }); }
    const listos = av.casos.filter((c) => hechos.has(c.id)).length; if (!centro) s += `<text y="5">${listos}</text><text class="n" y="21">de ${av.casos.length}</text>`; $("mandala").innerHTML = s; $("avance").textContent = `${listos} de ${av.casos.length} casos resueltos`;
  }
  // Trazo de 400 unidades que se repite: ritmo normal, irregular o sin ritmo
  function ecg(estado) {
    let d = "M0 37"; for (let v = 0; v < 4; v++) { const o = v * 400; if (estado === "riesgo") { for (let x = 0; x <= 400; x += 10) { const g = (x / 400) * 2 * Math.PI; d += `L${o + x} ${f(37 + 13 * Math.sin(9 * g) + 7 * Math.sin(14 * g))}`; } } else (estado === "alarma" ? [0, 74, 190, 292] : [0, 100, 200, 300]).forEach((x) => { const p = o + x; d += `L${p + 20} 37Q${p + 27} 29 ${p + 34} 37L${p + 42} 37L${p + 46} 42L${p + 51} 9L${p + 56} 56L${p + 60} 37L${p + 66} 37`; }); } return `<svg class="ecg ${estado}" viewBox="0 0 800 74" preserveAspectRatio="xMinYMid slice" aria-hidden="true"><path d="${d}L1600 37"/></svg>`;
  }
  function medidor(r) {
    if (r.valor === undefined) return ""; const t = Math.max(r.valor, r.limite) * 1.15 || 1, w = (x) => `${Math.min(100, (x / t) * 100).toFixed(1)}%`, n = (x) => H.num(x, r.dec ?? 1), v = r.unidad === "s" && r.valor > 900 ? "Sin energía" : `${n(r.valor)} ${r.unidad}`; return `<div class="medidor"><i><b style="width:${w(r.valor)}"></b><u style="left:${w(r.limite)}"></u></i><span><span>Resulta <b>${v}</b></span><span>${r.sentido === "max" ? "Máximo" : "Mínimo"} <b>${n(r.limite)} ${r.unidad}</b></span></span></div>`;
  }
  function pintar() {
    const av = aventura(), M = H.MECANICAS[caso.m]; $("aventuras").innerHTML = AVENTURAS.map((a) => `<button type="button" data-av="${a.id}" aria-pressed="${a === av}">${a.nombre}</button>`).join(""); $("bajada-av").textContent = av.bajada;
    $("ir").innerHTML = av.actos.map(([n], k) => `<optgroup label="${n}">${av.casos.filter((c) => c.acto === k).map((c) => `<option value="${c.id}"${c === caso ? " selected" : ""}>${c.id}. ${c.titulo}${hechos.has(c.id) ? ", resuelto" : ""}</option>`).join("")}</optgroup>`).join("");
    $("caso").innerHTML = `<p class="acto">${av.actos[caso.acto][0]}. ${av.actos[caso.acto][1]}</p><h2 tabindex="-1">${caso.titulo}</h2><p class="lugar">${caso.id}. ${caso.lugar}</p><p class="historia">${caso.historia}</p><dl>${M.datos(caso.d).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl><h3>${M.pregunta(caso.d)}</h3><div class="ops">${H.opciones(caso).map((o, i) => `<button type="button" data-op="${i}">${o}</button>`).join("")}</div><div id="res" aria-live="polite"></div>`; mandala();
    exporta.mostrar(hechos.has(caso.id));
  }
  function responder(i) {
    const r = H.evaluar(caso, i), M = H.MECANICAS[caso.m], av = aventura(), k = av.casos.indexOf(caso), otro = av.casos[k + 1]; document.querySelectorAll("[data-op]").forEach((b) => { b.className = +b.dataset.op === i ? (r.ok ? "si" : "no") : ""; }); if (r.ok) { hechos.add(caso.id); guardar(); mandala(); exporta.mostrar(true); }
    const acto = av.casos.filter((c) => c.acto === caso.acto), cierre = r.ok && acto.every((c) => hechos.has(c.id)); $("res").className = r.ok ? "" : "no";
    $("res").innerHTML = `${ecg(r.estado)}<h4>${r.ok ? "El paciente sigue estable" : r.estado === "riesgo" ? "El paciente corre peligro" : "Todavía no cumple"}</h4><p>${r.texto}</p>${medidor(r)}<p><small>${M.nombre}. ${M.punto}</small></p>${r.ok ? `<p class="fuentes">Para leer más: ${B.deCaso(caso).map((q) => `<a href="biblioteca-hospital.html#r${q.n}">${q.cita.split(",")[0]}</a>`).join(", ")}.</p>${cierre ? `<p>Completaste el acto «${av.actos[caso.acto][0]}».</p>` : ""}${otro ? '<div class="acciones"><button type="button" class="boton" id="sigue">Siguiente caso</button></div>' : ""}` : ""}`;
  }
  // La solución de un caso resuelto se exporta como lámina: unilineal, conexiones y tabla de conexionado
  const exporta = Laminas.conectar($("exporta"), () => LaminasHospital.proyecto(caso, Laminas.hoy()));
  function abrir(c, foco) { caso = c; exporta.limpiar(); history.replaceState(null, "", `#${c.id}`); pintar(); if (foco === "mandala") document.querySelector(`#mandala [data-id="${c.id}"]`).focus(); else if (foco) { const h = document.querySelector("#caso h2"); h.focus({ preventScroll: true }); const y = $("caso").getBoundingClientRect().top; if (y < 0 || y > innerHeight * 0.6) $("caso").scrollIntoView({ block: "start" }); } }

  document.addEventListener("click", (ev) => {
    const q = ev.target.closest("[data-id], [data-op], [data-av], #sigue"); if (!q) return; if (q.dataset.id) { ev.preventDefault(); abrir(buscar(q.dataset.id), innerWidth <= 860 ? "caso" : "mandala"); } else if (q.dataset.op) responder(+q.dataset.op); else if (q.dataset.av) { abrir(pendiente(AVENTURAS.find((a) => a.id === q.dataset.av))); document.querySelector(`[data-av="${q.dataset.av}"]`).focus(); } else abrir(aventura().casos[aventura().casos.indexOf(caso) + 1], "caso");
  });
  $("ir").addEventListener("change", (ev) => { abrir(buscar(ev.target.value)); $("ir").focus(); }); addEventListener("hashchange", () => { const c = buscar(decodeURIComponent(location.hash.slice(1))); if (c && c !== caso) abrir(c, "caso"); }); pintar();
})();
