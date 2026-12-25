/* Plano 2D con el dedo, para los simuladores de hogar e industrial. En pantallas chicas o táctiles el plano se ve a
   tamaño legible y se desliza; los cables se tienden tocando un borne y después el otro, o arrastrando.
   Con mouse y pantalla ancha no cambia nada: sigue mandando sketch.js o industrial.js. */
const Plano2D = (() => {
  "use strict";

  const LEGIBLE = 0.85, LETRA = 9.5, CASI = 0.75, DEDO = 22, ANGOSTO = 900; // escala, letra mínima, escala que no vale la pena deslizar y radio de toque en px de pantalla
  const lejos = (a, b, c, d) => Math.hypot(a - c, b - d);

  // Borne que se quiso tocar. Dentro de un aparato el margen es menor y su centro manda, para poder accionarlo.
  function borneEn(x, y, escala, bornes, aparato) {
    const cerca = bornes.map((n) => [lejos(x, y, n.x, n.y), n]).sort((a, b) => a[0] - b[0])[0]; if (!cerca) return null;
    const [d, n] = cerca; if (aparato && lejos(x, y, aparato.x, aparato.y) < d) return null; return n.isHovered(x, y) || d <= (aparato ? 15 : DEDO) / escala ? n : null;
  }
  if (typeof document === "undefined") return { borneEn, LEGIBLE };

  const caja = document.getElementById("simulator-canvas"), boton3d = document.getElementById("ver-3d"), verCuadro = document.getElementById("toggle-load-table"), tactil = matchMedia("(pointer: coarse)"), hogar = typeof calcCuadroCargas === "function";
  let lienzo = null, activo = false, completo = false, escala = 1, anchoNormal = 0, elegido = null, gesto = null, dedo = null;
  const en3d = () => typeof Tablero3D !== "undefined" && Tablero3D.estado.activo;

  /* ---------- Lo que se agrega a la página ---------- */

  const ayuda = document.createElement("p"), cuadro = document.createElement("div"), lupa = document.createElement("button");
  ayuda.className = "plano-ayuda"; ayuda.setAttribute("role", "status"); cuadro.className = "plano-cuadro"; lupa.type = "button"; lupa.className = "button secondary"; ayuda.hidden = cuadro.hidden = lupa.hidden = true;
  caja.after(ayuda, cuadro); boton3d.after(lupa);
  const enDx = () => typeof dx !== "undefined" && Boolean(dx), decir = () => { const t = elegido ? `Elegiste ${elegido.label || "un borne"}. Toca el otro borne${enDx() ? "" : " para unirlos"}.` : selectedWireType === "eraser" ? `Toca un borne${hogar || typeof cableBajo === "function" ? " o un cable" : ""} para quitar sus conexiones.` : (enDx() ? "Elige con qué medir y toca dos bornes." : "Toca un borne y después el otro para unirlos.") + " Desliza para mover el plano."; if (ayuda.textContent !== t) ayuda.textContent = t; };
  function escribirCuadro() {
    const t = calcCuadroCargas(activeLevel), fila = (a, b) => `<div><dt>${a}</dt><dd>${b}</dd></div>`;
    cuadro.innerHTML = `<h3>Cuadro de cargas TDA-01</h3>${t.circuits.map((c) => `<h4>${c.id} ${c.name}</h4><dl>${fila("Puntos", `${c.points}, ${c.location}`)}${fila("Potencia", `${c.powerW} W`)}${fila("Corriente", `${String(c.currentA).replace(".", ",")} A`)}${fila("Automático", c.breaker)}${fila("Diferencial", c.diff)}${fila("Conductor", c.wire)}${fila("Ducto", c.conduit)}</dl>`).join("")}<p>Demanda: ${t.demandPowerW} W, ${String(t.totalCurrentA).replace(".", ",")} A. ${t.empalme}.</p><button type="button" class="button secondary">Cerrar</button>`;
    cuadro.querySelector("button").addEventListener("click", () => { cuadro.hidden = true; verCuadro.focus(); });
  }

  /* ---------- Tamaño ---------- */

  // En pantalla chica el cuadro va fuera del lienzo, así que el plano se recorta a lo que ocupan los aparatos.
  function recortar() {
    const w = Math.ceil(Math.max(...components.map((c) => c.x + c.w / 2), ...nodes.map((n) => n.x + n.radius)) + 34);
    if (width !== w) { if (!anchoNormal || width > w) anchoNormal = Math.max(anchoNormal, width); resizeCanvas(w, height); }
  }
  function vestir() {
    const cabe = caja.clientWidth / width; escala = completo ? Math.min(1, cabe) : Math.min(1, cabe >= CASI ? cabe : LEGIBLE);
    const s = lienzo.style; s.setProperty("width", `${Math.round(width * escala)}px`, "important"); s.setProperty("max-width", "none", "important"); s.setProperty("height", "auto", "important"); s.setProperty("aspect-ratio", `${width} / ${height}`);
    lupa.hidden = cabe >= CASI; lupa.textContent = completo ? "Acercar plano" : "Ver plano completo";
  }
  function acomodar() {
    if (!lienzo) return; const antes = activo, plano = !en3d(); activo = plano && (tactil.matches || caja.clientWidth < ANGOSTO); caja.classList.toggle("plano-movil", activo); ayuda.hidden = !activo;
    if (activo) { recortar(); vestir(); decir(); return; }
    lupa.hidden = cuadro.hidden = true; elegido = gesto = null; if (!antes) return;
    if (anchoNormal) { resizeCanvas(anchoNormal, height); anchoNormal = 0; } ["width", "max-width", "height"].forEach((k) => lienzo.style.removeProperty(k)); lienzo.style.setProperty("aspect-ratio", `${width} / ${height}`); if (hogar) { updateCanvasResponsiveStyle(); if (plano) dockedLoadTable = true; }
  }

  /* ---------- Cambios sobre el simulador, solo mientras el plano móvil está activo ---------- */

  const envolver = (nombre, f) => { const original = window[nombre]; if (typeof original === "function") window[nombre] = function (...a) { return f(original.bind(this), ...a); }; };
  envolver("setup", (o) => { envolver("textSize", (t, ...a) => (activo && a.length ? t(Math.max(a[0], LETRA / Math.max(escala, LEGIBLE))) : t(...a))); o(); lienzo = document.getElementById("defaultCanvas0"); acomodar(); });
  envolver("loadLevel", (o, ...a) => { const r = o(...a); elegido = gesto = null; if (activo) { acomodar(); if (!cuadro.hidden) escribirCuadro(); } return r; });
  envolver("windowResized", (o) => { if (!activo) o(); acomodar(); }); if (!window.windowResized) window.windowResized = acomodar;
  ["inTableroResizeHandle", "inCanvasResizeHandle", "drawCanvasResizeHandle", "drawHud"].forEach((k) => envolver(k, (o, ...a) => (activo ? false : o(...a))));
  const esquina = Component.prototype.inResizeHandle; if (esquina) Component.prototype.inResizeHandle = function (x, y) { return activo ? false : esquina.call(this, x, y); };
  envolver("draw", (o) => {
    if (!activo) return o(); if (hogar) showWelcomeModal = dockedLoadTable = false; if (elegido && !nodes.includes(elegido)) elegido = null; orilla(); o(); decir(); if (!elegido) return;
    push(); noFill(); stroke(COLORS.cyan || COLORS.switch); strokeWeight(3); circle(elegido.x, elegido.y, elegido.radius * 2 + 16 + Math.sin(frameCount * 0.12) * 4); pop();
  });
  new MutationObserver(() => { if (caja.classList.contains("en-3d") === activo) acomodar(); }).observe(caja, { attributes: true, attributeFilter: ["class"] });
  tactil.addEventListener("change", acomodar);
  lupa.addEventListener("click", () => { const medio = (caja.scrollLeft + caja.clientWidth / 2) / escala; completo = !completo; vestir(); caja.scrollLeft = medio * escala - caja.clientWidth / 2; });
  if (hogar && verCuadro) document.addEventListener("click", (e) => { if (!activo || !verCuadro.contains(e.target)) return; e.stopPropagation(); cuadro.hidden = !cuadro.hidden; if (!cuadro.hidden) { escribirCuadro(); cuadro.scrollIntoView({ block: "nearest" }); } }, true);

  /* ---------- El dedo ---------- */

  const lugar = (t) => { const r = lienzo.getBoundingClientRect(); return [((t.clientX - r.left) * width) / r.width, ((t.clientY - r.top) * height) / r.height]; };
  const apuntar = (x, y) => { window.mouseX = x; window.mouseY = y; pointer = { x, y }; };
  const aparatoEn = (x, y) => componentAt(x, y) || null, borne = (x, y) => borneEn(x, y, escala, nodes, aparatoEn(x, y));
  const momentaneo = (c) => Boolean(c.momentaneo) || (typeof Push !== "undefined" && c instanceof Push) || (typeof Pushbutton !== "undefined" && c instanceof Pushbutton && !c.isToggle);
  function unir(a, b) { if (typeof midiendo === "function" && midiendo()) { medirEntre(a, b); return; } if (typeof dx !== "undefined" && dx) { draggingFrom = a; tender(b); return; } if (!a || !b || a === b || wires.some((w) => (w.from === a && w.to === b) || (w.from === b && w.to === a))) return; if (typeof rememberWires === "function") rememberWires(); wires.push(new Wire(a, b, selectedWireType)); analizarCircuito(); }
  function borrar(x, y) {
    const n = borne(x, y); if (n) { apuntar(n.x, n.y); mousePressed(); return; } if (typeof cableBajo === "function") { apuntar(x, y); mousePressed(); return; } if (!hogar) return;
    const w = wires.map((q) => [q.distanceTo(x, y), q]).sort((a, b) => a[0] - b[0])[0]; if (w && w[0] <= Math.max(14, 16 / escala)) { rememberWires(); wires = wires.filter((q) => q !== w[1]); analizarCircuito(); }
  }
  // Al llevar un cable hasta el borde, el plano avanza solo.
  function orilla() { if (!gesto || gesto.tipo !== "borne" || !dedo || !gesto.movido) return; const r = caja.getBoundingClientRect(), paso = dedo.clientX > r.right - 36 ? 7 : dedo.clientX < r.left + 36 ? -7 : 0; if (paso) { caja.scrollLeft += paso; apuntar(...lugar(dedo)); } }
  const soltar = () => { if (gesto && gesto.tipo === "pulsador") mouseReleased(); draggingFrom = gesto = dedo = null; window.mouseX = window.mouseY = -999; };

  // Se detiene la propagación: así p5 no procesa el mismo toque por su cuenta.
  const oir = (tipo, f) => caja.addEventListener(tipo, (e) => { if (!activo || e.target !== lienzo) return; e.stopPropagation(); f(e); }, { passive: false });
  oir("touchstart", (e) => {
    if (e.touches.length > 1) { soltar(); return; } // dos dedos: acercar la página
    const t = e.touches[0], [x, y] = lugar(t), n = selectedWireType === "eraser" ? null : borne(x, y), c = n || selectedWireType === "eraser" ? null : aparatoEn(x, y); gesto = { tipo: "toque", x: t.clientX, y: t.clientY, c, movido: false }; dedo = t;
    if (n) { e.preventDefault(); gesto.tipo = "borne"; gesto.n = draggingFrom = n; apuntar(x, y); } else if (c && momentaneo(c)) { e.preventDefault(); gesto.tipo = "pulsador"; apuntar(x, y); mousePressed(); }
  });
  oir("touchmove", (e) => { if (!gesto) return; dedo = e.touches[0]; if (lejos(dedo.clientX, dedo.clientY, gesto.x, gesto.y) > 10) gesto.movido = true; if (gesto.tipo === "toque") return; e.preventDefault(); if (gesto.tipo === "borne") apuntar(...lugar(dedo)); });
  oir("touchend", (e) => {
    if (!gesto) return; if (e.cancelable) e.preventDefault(); const g = gesto, [x, y] = lugar(e.changedTouches[0]);
    if (g.tipo === "borne") { draggingFrom = null; if (g.movido) { unir(g.n, borne(x, y)); elegido = null; } else if (elegido && elegido !== g.n) { unir(elegido, g.n); elegido = null; } else elegido = elegido ? null : g.n; }
    else if (g.tipo === "toque" && !g.movido) { if (selectedWireType === "eraser") borrar(x, y); else if (g.c) { apuntar(x, y); mousePressed(); mouseReleased(); } } soltar();
  });
  oir("touchcancel", soltar);

  return { borneEn, LEGIBLE, get activo() { return activo; }, get escala() { return escala; }, get elegido() { return elegido; } };
})();
if (typeof module !== "undefined") module.exports = Plano2D;
