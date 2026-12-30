/* Página de recarga de vehículos eléctricos. El cálculo está en calculo-recarga.js y las láminas, en laminas-recarga.js. */
(() => {
  "use strict";

  const S = CalculoRecarga, A = CalculoAlimentadores, C = CalculoCargas, { numero } = Proyecto, $ = (id) => document.getElementById(id), p = Proyecto.leer(), e = { ...structuredClone(S.NUEVO), ...(p.recarga || {}) }, f = (x) => +x.toFixed(2); let r = null;
  const escapar = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), coma = (v) => String(v ?? "").replace(".", ","), nuevoId = () => Math.random().toString(36).slice(2, 8), lista = (l) => l.map(([t, q]) => `<li>${escapar(t.replace(/\.?$/, "."))} <small>${escapar(q)}</small></li>`).join(""), opciones = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${Array.isArray(t) ? t[0] : t}</option>`).join(""), par = (n, v) => `<div><dt>${n}</dt><dd>${v}</dd></div>`;

  // Lo que ya se ingresó en Cargas sirve de partida: sistema, potencia y empalme. Las filas que salieron de aquí no cuentan
  const deCargas = () => { const g = p.cargas; if (!g) return null; const sin = { ...g, fuerza: (g.fuerza || []).filter((c) => !String(c.id).startsWith("ve-")) }, x = C.evaluar(sin); return x.instalada ? { sistema: g.sistema === "tri" ? "tri" : "mono", kw: Math.round(x.instalada * 100) / 100, emp: x.empalme && x.empalme.fila ? x.empalme.fila[0] : "" } : null; };
  const cargas = deCargas(); if (!p.recarga && cargas) Object.assign(e, { sistema: cargas.sistema, otras: String(cargas.kw), emp: cargas.emp });

  /* ---------- El unilineal en pantalla: un lápiz que escribe SVG con los mismos trazos de la lámina ---------- */
  function lapiz() {
    const s = [], k = () => ` class="${L.capa}"`, l = (q) => q.map((x) => x.map(f).join(" ")).join(" "), L = {
      capa: "SIMBOLOS", linea: (a, b, c, d) => s.push(`<path${k()} d="M${f(a)} ${f(b)}L${f(c)} ${f(d)}"/>`), caja: (x, y, w, h) => s.push(`<rect${k()} x="${f(x - w / 2)}" y="${f(y - h / 2)}" width="${f(w)}" height="${f(h)}"/>`), elipse: (x, y, w, h) => s.push(`<ellipse${k()} cx="${f(x)}" cy="${f(y)}" rx="${f(w / 2)}" ry="${f(h / 2)}"/>`), disco: (x, y, q) => s.push(`<ellipse class="lleno" cx="${f(x)}" cy="${f(y)}" rx="${f(q)}" ry="${f(q)}"/>`),
      curva: (a, b, c, d) => s.push(`<path${k()} d="M${l([a])}C${l([b, c, d])}"/>`), traza: (q) => s.push(`<polyline${k()} points="${l(q)}"/>`), contorno: (q) => s.push(`<polygon${k()} points="${l(q)}"/>`), lleno: (q) => s.push(`<polygon class="lleno" points="${l(q)}"/>`),
      letra: (t, x, y, alto, lado = "i") => { if (t) s.push(`<text x="${f(x)}" y="${f(y)}" font-size="${f(alto / 0.7)}" text-anchor="${{ i: "start", c: "middle", d: "end" }[lado]}">${escapar(t)}</text>`); }, globo: (t, x, y, q) => { L.elipse(x, y, 2 * q, 2 * q); L.letra(t, x, y + 1, 2.2, "c"); },
    }; return { L, svg: () => s.join("") };
  }
  function dibujar() {
    const v = $("svg"); v.toggleAttribute("hidden", !r.hay); if (!r.hay) { v.innerHTML = ""; return; }
    const { L, svg } = lapiz(), b = LaminasRecarga.bloques(r), suma = (k) => b.reduce((s, x) => s + x[k] + 14, -14), juntos = suma("w") < 460, W = juntos ? suma("w") : Math.max(...b.map((x) => x.w)), H = juntos ? Math.max(...b.map((x) => x.h)) : suma("h"); let en = 0;
    b.forEach((x) => { if (juntos) x.dibujar(L, en, 0); else x.dibujar(L, (W - x.w) / 2, en); en += x[juntos ? "w" : "h"] + 14; }); v.parentElement.classList.toggle("ancha", W > 230); v.setAttribute("viewBox", `-2 -2 ${f(W + 4)} ${f(H + 4)}`); v.innerHTML = svg();
  }

  /* ---------- Página ---------- */
  const deModo = (modo) => Object.fromEntries(Object.entries(S.CONECTORES).filter(([, c]) => c[1] === +modo)), redes = { 220: "Monofásico, 220 V", 380: "Trifásico, 380 V" };
  function pintar() {
    $("equipos").innerHTML = e.puntos.map((z) => {
      const campo = (k, t) => `<label>${t}<input type="text" inputmode="decimal" data-z="${z.id}|${k}" value="${escapar(coma(z[k]))}" autocomplete="off" /></label>`, elige = (k, t, o, c = "") => `<label class="${c}">${t}<select data-z="${z.id}|${k}">${opciones(o, z[k])}</select></label>`, m = +z.modo;
      return `<li><div class="z"><label class="n">Nombre<input type="text" data-z="${z.id}|nombre" value="${escapar(z.nombre)}" placeholder="${{ 1: "Enchufe de bicicletas", 2: "Enchufe de recarga", 3: "Cargador", 4: "Cargador rápido" }[m]}" autocomplete="off" /></label>${elige("modo", "Tipo", S.MODOS, "n")}${m === 1 ? "" : elige("red", "Alimentación", redes, "n")}${m === 2 ? elige("pcs", "Enchufe", S.ENCHUFES, "n") : ""}${m > 2 ? `${campo("kw", "Potencia, kW")}${campo("amp", "Corriente, A")}${elige("conector", "Conector", deModo(m), "n")}${campo("tomas", "Autos a la vez")}` : ""}${m === 3 ? elige("dif", "Diferencial", S.DIF, "n") : ""}${campo("cantidad", "Cuántos")}${campo("L", "Largo del circuito, m")}${elige("cable", "Conductor", S.CABLES, "n")}${elige("metodo", "Canalización", Object.fromEntries(A.CABLES[z.cable].metodos.map((q) => [q, A.METODOS[q]])), "n")}${campo("circuitos", "Circuitos en el ducto")}</div><div id="res-${z.id}"></div><button type="button" class="quitar" data-quita="${z.id}">Quitar</button></li>`;
    }).join("");
  }
  function resultado(q) {
    if (!q.In) return ""; const l = q.linea, polos = q.polos === 4 ? "tetrapolar" : "bipolar", s = par("Protección", `${q.term} A, ${polos}, curva ${q.curva} <small>${q.save ? `1,10 × ${numero(q.In, 1)} A = ${numero(q.pide, 1)} A` : `enchufe de ${numero(q.In, 0)} A`}</small>`) + par("Diferencial", `${q.dif.In} A, ${q.dif.mA} mA, tipo ${q.dif.tipo}${q.dif.extra ? ` <small>más un equipo que corta con 6 mA de fuga en continua</small>` : ""}`) + (l.error ? "" : par("Conductor", `${A.nombreSeccion(q.cable, l.s)} de ${A.CABLES[q.cable].nombre}${l.ducto ? `, ducto de ${l.ducto} mm` : ""} <small>soporta ${numero(l.capacidad, 0)} A</small>`) + (q.L > 0 ? par("Caída de tensión", `${numero(l.pct, 2)} % <small>${numero(l.total, 2)} % desde el empalme</small>`) : ""));
    return `<dl class="fic">${s}</dl>${q.avisos.map(([t, x]) => `<p class="res no">${escapar(t.slice(q.nombre.length + 2).replace(/^./, (a) => a.toUpperCase()))} <small>${escapar(x)}</small></p>`).join("")}`;
  }
  function calcular() {
    Proyecto.guardar({ recarga: e }); r = S.evaluar(e); const mal = r.avisos.length, visible = { bajo: r.bajoTablero, edificio: e.servicio === "edificio", publico: r.publico, privado: !r.publico, sgc: e.sgc, alim: e.conexion !== "tablero", sub: r.conSub, nuevo: e.conexion === "nuevo", tablero: e.conexion === "tablero", tramo: e.conexion !== "tablero" || r.conSub };
    document.querySelectorAll("[data-si]").forEach((n) => { n.hidden = !visible[n.dataset.si]; }); $("bajar").disabled = $("a-cargas").disabled = !r.hay || !r.irve; $("con").hidden = $("tramite").hidden = !r.hay;
    $("veredicto").textContent = !r.hay ? "Agrega el primer cargador" : mal ? (mal === 1 ? "Un punto no cumple" : `${mal} puntos no cumplen`) : r.falta.length ? "Vas bien, falta completar" : "Cumple el RIC N°15"; $("avisos").innerHTML = lista(r.avisos); $("falta").innerHTML = lista([...r.falta, ...r.notas]);
    const emp = r.empalme, sis = r.tri ? "trifásico" : "monofásico"; $("medidas").innerHTML = !r.hay ? "" : par("Potencia de recarga", `${numero(r.instalada, 1)} kW${r.sgc ? ` <small>de ${numero(r.irve, 1)} kW, limitados por el SGC</small>` : ""}`) + (r.bajoTablero ? par("Con las otras cargas", `${numero(r.total, 1)} kW`) : "") + (emp ? par("Empalme", `${emp[0]} A, ${numero(emp[1], 1)} kW <small>${r.actual && r.alcanza ? "el que tienes alcanza" : sis}</small>`) : "") + r.alims.filter((q) => !q.r.error).map((q) => par(q.nombre, `${A.nombreJuego(q.cable, q.r.s, q.r.par)} <small>corte de ${q.in} A</small>`)).join("") + (r.nivel ? par("Edificio", `${r.nivel} <small>${numero(r.cobertura * 100, 0)} % de los estacionamientos</small>`) : "") + par("Medida por cargador", r.medida ? "Obligatoria" : "Opcional") + (r.licencia ? par("Licencia del instalador", `Clase ${r.licencia} <small>por el modo 4</small>`) : "");
    const hayC = r.bajoTablero && cargas && S.num(e.otras) === cargas.kw; $("de-cargas").hidden = !hayC; $("de-cargas").innerHTML = hayC ? `Esa potencia viene de <a href="cargas.html">Cargas</a>.` : "";
    $("limite").placeholder = r.kwSAVE ? coma(numero(r.minimo, 1)) : ""; $("sgc-dice").textContent = !r.kwSAVE ? "" : e.sgc ? `Los cargadores suman ${numero(r.kwSAVE, 1)} kW y quedan en ${numero(r.limite, 1)}. ${r.conSub || r.bajoTablero ? "El conductor hasta los cargadores se calcula igual con toda la potencia." : `La tabla 15.1 permite calcular el alimentador con ${numero(r.minimo, 1)} kW o más.`}` : `Los cargadores suman ${numero(r.kwSAVE, 1)} kW.${!r.bajoTablero && r.minimo < r.kwSAVE - 0.05 ? ` Con SGC, el alimentador se podría calcular con ${numero(r.minimo, 1)} kW.` : ""}`;
    r.puntos.forEach((q) => { $(`res-${q.id}`).innerHTML = resultado(q); }); $("items").innerHTML = r.items.map((q) => `<li><label class="casilla"><input type="checkbox" data-item="${q.id}"${q.listo ? " checked" : ""} /><span>${escapar(q.t)} <small>${q.punto}</small></span></label></li>`).join(""); $("te-dice").textContent = `Toda instalación de recarga nueva se comunica a la SEC con el trámite TE6. Con ${numero(r.instalada, 1)} kW${r.publico ? " y abierta al público" : ""} lleva:`; $("te6").innerHTML = lista(r.te6);
    exporta.mostrar(r.hay && r.irve > 0); dibujar();
  }
  const foco = (s) => { const n = document.querySelector(s); if (n) n.focus(); }, exporta = Laminas.conectar($("exporta"), () => LaminasRecarga.proyecto(r, { nombre: p.nombre, comuna: p.comuna, calle: p.direccion }, Laminas.hoy()));

  /* ---------- Entradas ---------- */
  const empalmes = () => { $("emp").innerHTML = `<option value="">Elegir</option>${C.EMPALMES[e.sistema === "tri" ? "tri" : "mono"].map(([a, kw]) => `<option value="${a}"${String(a) === String(e.emp) ? " selected" : ""}>${a} A, ${numero(kw, 1)} kW</option>`).join("")}`; if (!$("emp").value) e.emp = ""; };
  $("servicio").innerHTML = opciones(S.SERVICIOS, e.servicio); $("conexion").innerHTML = opciones(S.CONEXIONES, e.conexion); $("metodo").innerHTML = opciones(Object.fromEntries(A.CABLES.RZ1K.metodos.map((q) => [q, A.METODOS[q]])), e.metodo); $("modo-nuevo").innerHTML = opciones(S.MODOS, "3"); empalmes(); document.querySelectorAll("[data-k]").forEach((n) => { if (n.type === "checkbox") n.checked = Boolean(e[n.dataset.k]); else n.value = coma(e[n.dataset.k]); });
  document.addEventListener("input", (ev) => {
    const n = ev.target, D = n.dataset, v = n.type === "checkbox" ? n.checked : n.value; if (D.item) { e.items[D.item] = v; calcular(); foco(`[data-item="${D.item}"]`); return; } if (D.k) { e[D.k] = v; if (D.k === "sistema") empalmes(); }
    else if (D.z) {
      const [id, k] = D.z.split("|"), z = e.puntos.find((q) => q.id === id); if (k === "modo") Object.assign(z, S.TIPICO[v], { modo: v }); else z[k] = v;
      if (k === "red") { if (+z.modo === 3) Object.assign(z, v === "380" ? { kw: 22, amp: 32, conector: z.conector === "t1" ? "t2" : z.conector } : { kw: 7, amp: 32 }); if (+z.modo === 2 && v === "380" && !S.ENCHUFES[z.pcs][2].includes("380")) z.pcs = "I16"; if (v === "380" && /^H07/.test(z.cable)) z.cable = "RZ1K"; } if (k === "kw") { z.amp = ""; const a = document.querySelector(`[data-z="${id}|amp"]`); if (a) a.value = ""; } if (k === "cable" && !A.CABLES[v].metodos.includes(z.metodo)) z.metodo = A.CABLES[v].metodos[0];
      if (["modo", "red", "cable"].includes(k)) { pintar(); calcular(); foco(`[data-z="${D.z}"]`); return; }
    } else return; calcular();
  });
  document.addEventListener("click", (ev) => { const q = ev.target.dataset.quita; if (!q) return; e.puntos = e.puntos.filter((z) => z.id !== q); pintar(); calcular(); $("modo-nuevo").focus(); });
  $("agregar").addEventListener("click", () => { const z = { id: nuevoId(), ...S.nuevo($("modo-nuevo").value) }; if (z.modo === "4" && e.sistema !== "tri") { e.sistema = $("sistema").value = "tri"; empalmes(); } e.puntos.push(z); pintar(); calcular(); foco(`[data-z="${z.id}|nombre"]`); });
  $("a-cargas").addEventListener("click", () => {
    const g = p.cargas || Proyecto.leer().cargas || { sistema: e.sistema, consumidor: p.tipo === "vivienda" ? "casa" : "otro", viviendas: 1, superficie: "", fp: 0.93, alumbrado: [], fuerza: [], clima: [] }; if (g.sistema !== "tri" && r.puntos.some((q) => q.tres)) { $("llevado").textContent = "Hay cargadores trifásicos y en Cargas el sistema es monofásico. Cámbialo allá primero."; return; }
    const l = S.cargas(r).map((c) => (g.sistema === "tri" ? c : { ...c, fase: "L1" })); g.fuerza = [...(g.fuerza || []).filter((c) => !String(c.id).startsWith("ve-")), ...l]; p.cargas = g; Proyecto.guardar({ cargas: g }); $("llevado").innerHTML = `Listo. ${l.length === 1 ? "Quedó" : "Quedaron"} en la fuerza de <a href="cargas.html">Cargas</a>${r.sgc ? ", con la potencia que deja pasar el SGC" : ""}.`;
  });
  $("bajar").addEventListener("click", () => Memoria.emitir("recarga")); pintar(); calcular();
})();
