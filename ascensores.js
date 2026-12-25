/* Página de ascensores. El cálculo está en calculo-ascensores.js. */
(() => {
  "use strict";

  const S = CalculoAscensores, A = CalculoAlimentadores, { numero } = Proyecto, $ = (id) => document.getElementById(id), p = Proyecto.leer(), e = { ...structuredClone(S.NUEVO), ...(p.ascensores || {}) }, f = (x) => x.toFixed(1); let r = null;
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), coma = (v) => String(v ?? "").replace(".", ","), nuevoId = () => Math.random().toString(36).slice(2, 8), lista = (l) => l.map(([t, q]) => `<li>${escapar(t.replace(/\.?$/, "."))} <small>${q}</small></li>`).join(""), opciones = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${t[0]}</option>`).join("");

  /* ---------- Corte del edificio: cada equipo en su caja, con la cabina, el contrapeso y el bucle del cable viajero ---------- */
  function corte() {
    const l = r.equipos.flatMap((q) => Array.from({ length: q.cantidad }, () => q)).slice(0, 10), n = l.length, H = 250, y0 = -125, w = Math.min(54, 320 / Math.max(1, n) - 10), alto = Math.max(1, ...l.map((q) => S.num(q.recorrido) || 12)); let s = [0, 1, 2, 3, 4, 5].map((k) => `<line class="piso" x1="-175" x2="175" y1="${y0 + (H * k) / 5}" y2="${y0 + (H * k) / 5}"/>`).join("");
    l.forEach((q, i) => {
      const x = (i - (n - 1) / 2) * (w + 10), h = Math.max(70, ((S.num(q.recorrido) || 12) / alto) * H), a = y0 + H - h, sube = 0.18 + 0.55 * ((i * 0.618) % 1), c = a + h * sube, k = Math.min(34, w * 0.72);
      if (!q.caja) { s += `<path class="esc${q.rescate ? " res" : ""}" d="M${f(x - w / 2)} ${f(y0 + H)}L${f(x + w / 2)} ${f(y0 + H - 50)}"/>`; return; }
      s += `<rect class="caja" x="${f(x - w / 2)}" y="${f(a)}" width="${f(w)}" height="${f(h)}"/><line class="tiro" x1="${f(x - w * 0.12)}" x2="${f(x - w * 0.12)}" y1="${f(a)}" y2="${f(c)}"/><line class="tiro" x1="${f(x + w * 0.36)}" x2="${f(x + w * 0.36)}" y1="${f(a)}" y2="${f(a + h - (c - a) - 26)}"/><rect class="peso" x="${f(x + w * 0.3)}" y="${f(a + h - (c - a) - 26)}" width="${f(w * 0.12)}" height="22"/><path class="viajero" d="M${f(x - w * 0.42)} ${f(a + h / 2)}V${f(a + h - 8)}Q${f(x - w * 0.42 + 5)} ${f(a + h + 2)} ${f(x - w * 0.42 + 10)} ${f(a + h - 8)}V${f(c + k)}"/><rect class="cabina${q.rescate ? " res" : ""}${q.avisos.length ? " mal" : ""}" x="${f(x - w * 0.12 - k / 2)}" y="${f(c)}" width="${f(k)}" height="${f(k)}" rx="3"/>`;
    }); $("corte").innerHTML = s + (n ? "" : `<rect class="caja" x="-27" y="${y0}" width="54" height="${H}"/>`);
  }

  function pintar() {
    $("equipos").innerHTML = e.equipos.map((z) => {
      const T = S.TIPOS[z.tipo], campo = (k, t, ph = "") => `<label>${t}<input type="text" inputmode="decimal" data-z="${z.id}|${k}" value="${escapar(coma(z[k]))}" placeholder="${ph}" autocomplete="off" /></label>`, elige = (k, t, o) => `<label class="n">${t}<select data-z="${z.id}|${k}">${opciones(o, z[k])}</select></label>`, marca = (k, t) => `<label class="casilla"><input type="checkbox" data-z="${z.id}|${k}"${z[k] ? " checked" : ""} /><span>${t}</span></label>`;
      return `<li><div class="z"><label class="n">Nombre<input type="text" data-z="${z.id}|nombre" value="${escapar(z.nombre)}" placeholder="${T[0]}" autocomplete="off" /></label>${elige("tipo", "Equipo", S.TIPOS)}${campo("cantidad", "Cuántos iguales")}${T[2] ? `${z.tipo === "montacargas" ? campo("carga", "Carga, kg") : campo("personas", "Personas")}${campo("v", "Velocidad, m/s")}${campo("recorrido", "Recorrido, m")}` : ""}${campo("kw", "Motor, kW", "Calculado")}${campo("In", "Corriente de placa, A", "De tabla")}${campo("Lc", "Tablero a equipo, m")}${T[2] ? elige("maquina", "Máquina", S.MAQUINAS) : ""}${T[1] ? elige("regimen", "Funciona sin parar", S.REGIMEN) : ""}${elige("partida", "Partida", S.PARTIDAS)}</div>${T[2] ? `<div class="marcas">${marca("rescate", "Sirve para rescate de bomberos")}${marca("aire", "Cabina con calefacción o aire")}</div>` : ""}<div id="res-${z.id}"></div><button type="button" class="quitar" data-quita="${z.id}" aria-label="Quitar ${escapar(z.nombre || T[0])}">Quitar</button></li>`; }).join("");
  }
  const par = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;
  function resultado(q) {
    let s = ""; if (q.mecanica) s += par("Para mover la carga", `${numero(q.mecanica, 2)} kW <small>${numero(q.Q, 0)} kg a ${numero(q.v, 2)} m/s</small>`); if (q.In) s += par("Motor", `${numero(q.kw, 2)} kW, ${numero(q.In, 1)} A`) + par("Conductor", `${numero(q.pide, 1)} A o más <small>factor ${numero(q.f, 2)}, ${q.intermitente ? "régimen intermitente" : "régimen permanente"}</small>`); if (q.r && !q.r.error) s += par("Circuito", `RZ1-K de ${A.nombreSeccion("RZ1K", q.r.s)}, protección de ${q.term} A`); if (q.libre) s += par("Cable viajero", `${numero(q.libre, 0)} m libres <small>${q.soporte.toLowerCase()}</small>`);
    return `<dl class="fic">${s}</dl>${q.avisos.map(([x, y]) => `<p class="res no">${escapar(x.slice(q.nombre.length + 2).replace(/^./, (a) => a.toUpperCase()))}. <small>${y}</small></p>`).join("")}`;
  }
  function calcular() {
    Proyecto.guardar({ ascensores: e }); r = S.evaluar(e); const g = r.grupo, mal = r.avisos.length; ["bajar", "a-cargas"].forEach((k) => { $(k).disabled = !g; }); $("a-emergencia").hidden = !r.equipos.some((q) => q.rescate && q.kw); $("con").hidden = !r.hay;
    $("veredicto").textContent = !r.hay ? "Agrega el primer equipo" : mal ? (mal === 1 ? "Un punto no cumple" : `${mal} puntos no cumplen`) : r.falta.length ? "Vas bien, falta completar" : "Cumple el RIC N°11"; $("avisos").innerHTML = lista(r.avisos); $("falta").innerHTML = lista(r.falta);
    $("grupo").innerHTML = g ? par("Corriente del alimentador", `${numero(g.I, 1)} A`) + (g.n > 1 ? par("Factor por cantidad", `${numero(g.fd, 2)} <small>${g.n} ascensores, tabla 11.1</small>`) : "") + par("Protección", g.term ? `${g.term} A` : "Fuera de gama") + (g.r.error ? "" : par("Alimentador", `RZ1-K de ${A.nombreJuego("RZ1K", g.r.s, g.r.par)}${g.r.par > 1 ? " por fase" : ""}`) + (g.r.pct ? par("Caída en marcha", `${numero(g.r.pct, 2)} %`) + par("Caída al partir", `${numero(g.caeParte, 1)} % <small>con ${numero(g.iParte, 0)} A</small>`) : "")) : "";
    r.equipos.forEach((q) => { $(`res-${q.id}`).innerHTML = resultado(q); }); $("circuitos").innerHTML = r.circuitos.map((q) => `<li><span>${q.nombre}</span><b>${q.cant > 1 ? `${q.cant} de ` : ""}${q.In} A</b><small>${q.punto}</small></li>`).join(""); $("items").innerHTML = r.items.map((q) => `<li><label class="casilla"><input type="checkbox" data-item="${q.id}"${q.listo ? " checked" : ""} /><span>${q.t} <small>${q.punto}</small></span></label></li>`).join(""); corte();
  }
  const foco = (s) => { const n = document.querySelector(s); if (n) n.focus(); };

  /* ---------- Entradas ---------- */
  document.querySelectorAll("[data-k]").forEach((n) => { if (n.type === "checkbox") n.checked = e[n.dataset.k] !== false; else n.value = coma(e[n.dataset.k]); });
  document.addEventListener("input", (ev) => {
    const n = ev.target, D = n.dataset, v = n.type === "checkbox" ? n.checked : n.value; if (D.item) { e.items[D.item] = v; calcular(); foco(`[data-item="${D.item}"]`); return; } if (D.k) e[D.k] = v;
    else if (D.z) { const [id, k] = D.z.split("|"), z = e.equipos.find((q) => q.id === id); if (k === "tipo") { Object.assign(z, S.nuevo(v), { nombre: z.nombre, cantidad: z.cantidad, recorrido: z.recorrido }); pintar(); foco(`[data-z="${D.z}"]`); } else z[k] = v; } else return; calcular();
  });
  document.addEventListener("click", (ev) => { const q = ev.target.dataset.quita; if (!q) return; e.equipos = e.equipos.filter((z) => z.id !== q); pintar(); calcular(); $("tipo-nuevo").focus(); });
  $("tipo-nuevo").innerHTML = opciones(S.TIPOS, "ascensor"); $("agregar").addEventListener("click", () => { const z = { id: nuevoId(), ...S.nuevo($("tipo-nuevo").value) }; e.equipos.push(z); pintar(); calcular(); foco(`[data-z="${z.id}|nombre"]`); });
  // Reemplaza lo que ya se había llevado, sin duplicar
  const dicho = (t, k) => { $("llevado").innerHTML = `${t} <a href="${k}.html">Ir a ${{ cargas: "Cargas", emergencia: "Emergencia" }[k]}</a>`; };
  $("a-cargas").addEventListener("click", () => { const g = Proyecto.leer().cargas; if (g && g.sistema === "mono") { $("llevado").textContent = "Tu proyecto es monofásico en Cargas. Cámbialo a trifásico y vuelve a intentarlo."; return; } const base = g || { sistema: "tri", consumidor: "otro", viviendas: 1, superficie: "", fp: 0.93, alumbrado: [], fuerza: [], clima: [] }, l = S.cargas(r); Proyecto.guardar({ cargas: { ...base, fuerza: [...base.fuerza.filter((c) => !String(c.id).startsWith("asc-")), ...l] } }); dicho(`${l.length === 1 ? "Un equipo quedó anotado" : `${l.length} equipos quedaron anotados`} en Fuerza. Si ya los habías puesto a mano, borra los repetidos.`, "cargas"); });
  $("a-emergencia").addEventListener("click", () => { const em = { ...CalculoEmergencia.NUEVO, ...(Proyecto.leer().emergencia || {}) }, l = S.emergencia(r); Proyecto.guardar({ emergencia: { ...em, fuente: em.fuente === "bateria" ? "grupo" : em.fuente, cargas: [...(em.cargas || []).filter((c) => !String(c.id).startsWith("asc-")), ...l] }, respaldo: true }); dicho(`${l.length === 1 ? "El ascensor de rescate quedó" : "Los ascensores de rescate quedaron"} en el grupo 1, con grupo electrógeno.`, "emergencia"); });
  $("bajar").addEventListener("click", () => Memoria.emitir("ascensores")); pintar(); calcular();
})();
