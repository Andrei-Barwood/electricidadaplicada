/* Plano 2D de los simuladores de borne a borne (solar, eólico y ejecución): trazo en pantalla. Los símbolos y el recorrido de los cables, en simbolos.js.
   Trabaja sobre las variables de cada simulador: components, nodes, wires, activeLevel, circuitAnalysis, COLORS y CABLES. */

// El recorrido se rehace solo si algo cambió. ancho y alto, solo si se dibuja una hoja distinta de la que está en pantalla
let trazado = { clave: "", mapa: new Map() };
function rutas(ancho = width, alto = height) {
  if (movido && draggingComponent) return new Map(wires.map((w) => [w, [[w.from.x, w.from.y], [w.to.x, w.to.y]]]));
  const clave = `${activeLevel.id}|${components.map((c) => `${Math.round(c.x)},${Math.round(c.y)}`).join(";")}|${wires.map((w) => `${w.from.id}>${w.to.id}`).join(";")}`; if (clave === trazado.clave) return trazado.mapa;
  trazado = { clave, mapa: Simbolos.trazar(components, wires, ancho, alto) }; return trazado.mapa;
}
const largo = (l) => l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
function enRuta(l, d) { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], t = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= t) return [a[0] + ((b[0] - a[0]) * d) / (t || 1), a[1] + ((b[1] - a[1]) * d) / (t || 1)]; d -= t; } return l[l.length - 1]; }
function dibujarPlano(L, ancho, alto) {
  components.forEach((c) => Simbolos.equipo(c, L));
  const r = rutas(ancho, alto); wires.forEach((w) => L.cable(w, r.get(w)));
  nodes.forEach((n) => { L.borne(n); if (n.q.letrero) L.texto(n.label, n.x, n.y + (n.dy < 0 ? 20 : -20), 10); });
}

const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const LAPIZ = {
  trazo(g = 1.5) { stroke(COLORS.text); strokeWeight(g); noFill(); },
  linea(a, b, c, d, g) { this.trazo(g); line(a, b, c, d); },
  caja(x, y, w, h) { this.trazo(); rectMode(CENTER); rect(x, y, w, h, 2); },
  elipse(x, y, w, h, lleno) { this.trazo(); if (lleno) fill(COLORS.amber); ellipse(x, y, w, h); },
  curva(a, b, c, d) { this.trazo(); bezier(...a, ...b, ...c, ...d); },
  texto(t, x, y, s, ancho) { noStroke(); fill(COLORS.text); textAlign(CENTER, CENTER); textSize(s); if (ancho && textWidth(t) > ancho) {
    // En una obra los nombres son largos y los automáticos angostos: se parten en líneas, hacia arriba
    if (typeof CalculoEjecucion !== "undefined" && t.includes(" ")) { const l = []; t.split(" ").forEach((p) => { const u = l[l.length - 1]; if (u && textWidth(`${u} ${p}`) <= ancho) l[l.length - 1] = `${u} ${p}`; else l.push(p); }); const alto = textSize() * 1.05; l.forEach((q, i) => text(q, x, y + 5 - (l.length - 1 - i) * alto)); return; }
    textSize((s * ancho) / textWidth(t)); } text(t, x, y); },
  cuerpo(x, y, w, h, modo) { stroke(modo === "vivo" ? COLORS.green : modo === "abierto" ? COLORS.red : COLORS.line); strokeWeight(modo ? 2.5 : 1.5); fill(COLORS.panel); rectMode(CENTER); rect(x, y, w, h, 8); },
  cable(w, l) {
    const pasa = (c, g) => { noFill(); stroke(c); strokeWeight(g); strokeJoin(ROUND); beginShape(); l.forEach((q) => vertex(...q)); endShape(); };
    if (w === circuitAnalysis.culpable) pasa(COLORS.amber, 10); pasa(COLORS.muted, 5); pasa(CABLES[w.type], 3.2);
    if (circuitAnalysis.vivos.has(w)) { noStroke(); fill(COLORS.cyan); const t = largo(l); for (let d = (quieto.matches ? 0 : frameCount * 1.2) % 90; d < t; d += 90) circle(...enRuta(l, d), 6); }
  },
  borne(n) { const s = n.isHovered(mouseX, mouseY) || n === draggingFrom; stroke(s ? COLORS.cyan : COLORS.muted); strokeWeight(s ? 4 : 2); fill(CABLES[n.papel]); circle(n.x, n.y, 18); },
};
function cableBajo(x, y) { const r = rutas(); return [...wires].reverse().find((w) => { const l = r.get(w), t = largo(l); for (let d = 0; d <= t; d += 5) if (dist(x, y, ...enRuta(l, d)) < 9) return true; return false; }); }
