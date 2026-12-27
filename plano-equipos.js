/* Plano 2D de los simuladores de borne a borne (solar, eólico y ejecución): símbolos, recorrido de los cables y trazo en pantalla.
   Trabaja sobre las variables de cada simulador: components, nodes, wires, activeLevel, circuitAnalysis, COLORS y CABLES. */

/* ---------- Símbolos: los mismos trazos sirven para la pantalla (p5), el PDF y las láminas A1 ---------- */

function simbolo(c, L) {
  const { x, y, w, h, tipo } = c, igual = (px, py) => { L.linea(px - 9, py - 3, px + 9, py - 3); L.linea(px - 9, py + 3, px + 9, py + 3); }, onda = (px, py) => L.curva([px - 10, py], [px - 4, py - 13], [px + 4, py + 13], [px + 10, py]);
  if (tipo.startsWith("panel")) { L.caja(x, y + 6, w - 44, h - 62); for (let i = 1; i < 6; i++) L.linea(x - (w - 44) / 2 + (i * (w - 44)) / 6, y + 6 - (h - 62) / 2, x - (w - 44) / 2 + (i * (w - 44)) / 6, y + 6 + (h - 62) / 2); L.linea(x - (w - 44) / 2, y + 6, x + (w - 44) / 2, y + 6); return; }
  if (tipo === "electrodo") { L.linea(x, y - 14, x, y + 2); [[26, 2], [17, 9], [8, 16]].forEach(([m, d]) => L.linea(x - m, y + d, x + m, y + d, 2)); return; }
  if (["seccionador", "llave1", "puerta1", "fusibles", "tm2", "tm3", "tm4", "id2", "id4", "freno", "tm1", "sec4", "corteIT"].includes(tipo)) {
    const xs = c.nodes.filter((n) => n.dy < 0).map((n) => n.x);
    xs.forEach((px) => { L.linea(px, y - h / 2 + 34, px, y - 22); L.linea(px, y + 22, px, y + h / 2 - 52); L.linea(c.closed ? px : px - 13, y - 20, px, y + 22); if (tipo.startsWith("tm") || tipo === "corteIT") { L.linea(px - 4, y - 26, px + 4, y - 18); L.linea(px + 4, y - 26, px - 4, y - 18); } if (tipo === "fusibles") L.caja(px, y, 11, 26); });
    if (tipo === "freno") L.linea(xs[0], y - 30, xs[2], y - 30);
    if (tipo.startsWith("id")) L.elipse((xs[0] + xs[xs.length - 1]) / 2, y + 25, xs[xs.length - 1] - xs[0] + 18, 9); return;
  }
  if (tipo === "dpscc") { L.linea(c.n.p.x, y - h / 2 + 34, x, y - 8); L.linea(c.n.n.x, y - h / 2 + 34, x, y - 8); L.caja(x, y + 6, 18, 28); L.linea(x - 13, y + 18, x + 13, y - 6); L.linea(x, y + 20, x, y + h / 2 - 52); return; }
  if (tipo === "barras") { [-32, -18, -4, 40].forEach((d) => L.linea(x - w / 2 + 16, y + d, x + w / 2 - 16, y + d, 4)); return; }
  if (["repartidor", "tablero"].includes(tipo)) { [-9, 9].forEach((d) => L.linea(x - w / 2 + 16, y + d, x + w / 2 - 16, y + d, 4)); return; }
  if (["inversor", "inversor3", "micro", "aislado", "hibrido", "regulador"].includes(tipo)) { const a = tipo === "micro" ? 34 : 46; L.caja(x, y, a, a); L.linea(x - a / 2, y + a / 2, x + a / 2, y - a / 2); igual(x - a / 5, y - a / 4); if (tipo === "regulador") igual(x + a / 5, y + a / 4); else onda(x + a / 5, y + a / 4); return; }
  if (tipo.startsWith("aero")) { const cy = y - 24, R = 56; L.elipse(x, cy, R * 2, R * 2); [0, 120, 240].forEach((a) => { const q = ((a - 90) * Math.PI) / 180; L.linea(x, cy, x + R * Math.cos(q), cy + R * Math.sin(q), 5); }); L.linea(x, cy, x, y + 46, 3); return; }
  if (["rect", "ctrl", "ctrlhib"].includes(tipo)) { L.caja(x, y - 4, 46, 46); L.linea(x - 23, y + 19, x + 23, y - 27); onda(x - 9, y - 15); igual(x + 9, y + 8); return; }
  if (tipo === "resistencia") { L.caja(x, y + 4, 70, 20); return; }
  if (tipo === "dps3") { c.nodes.filter((n) => n.dy < 0).forEach((n) => L.linea(n.x, y - h / 2 + 34, x, y - 8)); L.caja(x, y + 6, 18, 28); L.linea(x - 13, y + 18, x + 13, y - 6); L.linea(x, y + 20, x, y + h / 2 - 52); return; }
  if (tipo === "bomba") { L.elipse(x, y + 12, 42, 42, c.on); L.texto("M", x, y + 12, 16); return; }
  if (tipo === "bateria") { [-24, 0].forEach((d) => { L.linea(x + d, y - 8, x + d, y + 28); L.linea(x + d + 12, y + 2, x + d + 12, y + 18, 4); }); return; }
  if (tipo === "maquina") { L.elipse(x, y + 6, 40, 40, c.on); L.texto("M", x, y + 6, 15); return; }
  if (tipo === "controlador") { L.caja(x, y - 6, 84, 34); L.texto(c.potencia || "", x, y - 6, 13); return; }
  if (["luz", "luzcc", "foco"].includes(tipo)) { L.elipse(x, y + 6, 34, 34, c.on); L.linea(x - 12, y - 6, x + 12, y + 18); L.linea(x + 12, y - 6, x - 12, y + 18); return; }
  if (["origen", "destino"].includes(tipo)) { const s = tipo === "origen" ? 1 : -1; ["L1", "L2", "L3", "N", "PE"].forEach((k) => { const l = c.nodes.filter((n) => n.papel === k).map((n) => n.x); L.linea(Math.min(...l) - 14, y + s * 14, Math.max(...l) + 14, y + s * 14, 4); l.forEach((px) => L.linea(px, y + s * 14, px, y + s * 28)); }); return; }
  if (tipo === "trafo") { L.elipse(x, y - 14, 34, 34); L.elipse(x, y + 8, 34, 34); return; }
  if (tipo === "vigilante") { L.caja(x, y - 4, 66, 30); L.texto("Ω < 50 k", x, y - 4, 13); return; }
  if (tipo === "alarma") { [[-22, c.verde, "V"], [22, c.amarilla, "A"]].forEach(([d, si, t]) => { L.elipse(x + d, y - 10, 26, 26, si); L.texto(t, x + d, y - 10, 11); }); return; }
  if (tipo === "masa") { L.linea(x, y - 14, x, y); [[18, 0], [12, 6], [6, 12]].forEach(([m, d]) => L.linea(x - m, y + d, x + m, y + d, 2)); return; }
  if (tipo === "generador") { L.elipse(x, y - 14, 52, 52, c.marcha); L.texto("G", x, y - 14, 17); return; }
  if (["ups", "control", "grupo2"].includes(tipo)) { L.caja(x, y, 84, 34); L.texto(tipo === "control" ? "Red / Grupo" : c.potencia || "", x, y, 13); return; }
  if (tipo === "barraE") { [-14, 0, 14].forEach((d) => L.linea(x - w / 2 + 16, y + d - 4, x + w / 2 - 16, y + d - 4, 4)); return; }
  if (["contactor", "contactor4"].includes(tipo)) {
    const v = c.active, polo = (px, cerrado) => { L.linea(px, y - 66, px, y - 26); L.linea(px, y + 10, px, y + 48); L.linea(cerrado ? px : px - 12, y - 26, px, y + 10); }; ["l1", "l2", "l3", "no13"].forEach((k) => polo(c[k].x, v)); polo(c.nc21.x, !v); L.linea(c.nc21.x - 6, y - 28, c.nc21.x + 6, y - 28);
    const bx = c.a1.x; L.linea(bx, y - 66, bx, y - 22); L.linea(bx, y + 6, bx, y + 48); L.caja(bx, y - 8, 30, 28); if (v) L.elipse(bx, y - 8, 9, 9, true); L.linea(bx + 15, y - 8, c.no13.x - 6, y - 8, 1); return;
  }
  if (tipo === "rele") { ["l1", "l2", "l3"].forEach((k, i) => { const px = c[k].x; L.linea(px, y - 52, px, y - 24); L.caja(px, y - 14, 20, 18); L.linea(px, y - 5, px, y + 6); L.linea(px, y + 6, c[`t${i + 1}`].x, y + 18); }); const v = c.tripped; [["nc95", "nc96", !v], ["no97", "no98", v]].forEach(([a, b, si]) => { L.linea(c[a].x, y + 26, c[a].x, y + 14); L.linea(c[b].x, y + 26, c[b].x, y + 14); L.linea(c[a].x, y + 14, si ? c[b].x : c[b].x - 4, si ? y + 14 : y + 2); }); return; }
  if (tipo === "temporizador") { const bx = c.a1.x; L.linea(bx, y - 50, bx, y - 14); L.linea(bx, y + 14, bx, y + 34); L.caja(bx, y, 30, 28); L.linea(bx - 15, y - 14, bx + 15, y + 14); L.linea(bx - 15, y + 14, bx + 15, y - 14); if (c.coilEnergized) L.elipse(bx, y, 9, 9, true); [["nc1", !c.contactsActive], ["no1", c.contactsActive]].forEach(([k, si]) => { const px = c[k].x; L.linea(px, y - 50, px, y - 14); L.linea(px, y + 14, px, y + 34); L.linea(si ? px : px - 12, y - 14, px, y + 14); }); return; }
  if (tipo === "pulsador") { const nc = c.btnType === "NC", d = c.pressed ? 6 : 0; [c.n1, c.n2].forEach((n) => L.linea(n.x, y + 24, n.x, y + 2)); L.linea(c.n1.x, y + (nc ? 2 + d : -6 + (d ? 8 : 0)), c.n2.x, y + (nc ? 2 + d : -6 + (d ? 8 : 0))); L.linea(x, y - 4 + d, x, y - 22 + d); L.linea(x - 9, y - 22 + d, x + 9, y - 22 + d, 3); return; }
  if (tipo === "piloto") { [c.x1, c.x2].forEach((n) => L.linea(n.x, y + 24, n.x, y - 8)); L.linea(c.x1.x, y - 8, x - 14, y - 8); L.linea(c.x2.x, y - 8, x + 14, y - 8); L.elipse(x, y - 8, 28, 28, c.lit); L.linea(x - 10, y - 18, x + 10, y + 2); L.linea(x + 10, y - 18, x - 10, y + 2); return; }
  if (tipo === "motor") { ["u1", "v1", "w1"].forEach((k) => L.linea(c[k].x, y - 76, x + (c[k].x - x) * 0.35, y - 30)); ["u2", "v2", "w2"].forEach((k) => L.linea(c[k].x, y + 58, x + (c[k].x - x) * 0.5, y + 18)); L.elipse(x, y - 10, 66, 66, c.running); L.texto("M 3~", x, y - 10, 15); return; }
  if (tipo === "variador") { L.caja(x, y, 62, 62); L.linea(x - 31, y + 31, x + 31, y - 31); onda(x - 14, y - 14); L.texto(`${Math.round(c.frequency || 0)} Hz`, x + 11, y + 17, 11); return; }
  if (["equipo", "clima", "equipo3"].includes(tipo)) { L.caja(x, y + 6, 74, 34); L.texto(c.potencia, x, y + 6, 14); return; }
  if (["enchufe", "toma", "tomaIT"].includes(tipo)) { L.elipse(x, y + 6, 38, 38, c.on); [-9, 0, 9].forEach((d) => L.elipse(x + d, y + 6, 4, 4)); return; }
  if (tipo === "auto") { L.caja(x, y + 14, 60, 18); L.caja(x - 2, y - 1, 32, 14); [-17, 17].forEach((d) => L.elipse(x + d, y + 25, 12, 12, c.on)); return; }
  if (tipo === "medidor") { L.elipse(x, y - 4, 44, 44); L.texto("kWh", x, y - 4, 12); return; }
  if (tipo === "conmutador") { L.texto(["0", "1  Red", c.o.otra ? "2  Viento" : "2  Sol"][c.q.pos], x, y, 15); return; }
  if (tipo.startsWith("red")) { L.elipse(x, y - 14, 32, 32); onda(x, y - 14); if (!c.closed) L.linea(x - 18, y + 4, x + 18, y - 32, 3); }
}
// Recorrido ortogonal de cada cable, con el mismo trazador del tablero 3D. Se rehace solo si algo cambió.
let trazado = { clave: "", mapa: new Map() }, ruteador = null;
function rutas(ancho = width, alto = height) {
  if (movido && draggingComponent) return new Map(wires.map((w) => [w, [[w.from.x, w.from.y], [w.to.x, w.to.y]]]));
  const clave = `${activeLevel.id}|${components.map((c) => `${Math.round(c.x)},${Math.round(c.y)}`).join(";")}|${wires.map((w) => `${w.from.id}>${w.to.id}`).join(";")}`; if (clave === trazado.clave) return trazado.mapa;
  const { PX } = Aparatos3D, u = (x, y) => [(x - ancho / 2) / PX, (alto / 2 - y) / PX], p = ([x, y]) => [x * PX + ancho / 2, alto / 2 - y * PX], mapa = new Map(), lejos = (w) => Math.hypot(w.from.x - w.to.x, w.from.y - w.to.y);
  ruteador = ruteador || Tablero3D.crearRuteador(); ruteador.preparar(ancho / PX, alto / PX, components.map((c) => [...u(c.x, c.y), c.w / PX + 0.4, c.h / PX + 0.4]));
  const sale = (n) => { const s = n.dy < 0 ? 1 : -1, [x, y] = u(n.x, n.y); return [[x, y + s * 0.8], [0, s]]; };
  [...wires].sort((a, b) => lejos(a) - lejos(b)).forEach((w) => {
    const [a, da] = sale(w.from), [b, db] = sale(w.to), r = ruteador.trazar(a, da, b, db), l = [[w.from.x, w.from.y]]; const pasa = (q) => { const o = l[l.length - 1]; if (Math.abs(o[0] - q[0]) > 0.5 && Math.abs(o[1] - q[1]) > 0.5) l.push([o[0], q[1]]); l.push(q); };
    if (r && r.length > 1) { r.map(p).forEach(pasa); const o = l[l.length - 1]; if (Math.abs(o[0] - w.to.x) > 0.5) l.push([w.to.x, o[1]]); } l.push([w.to.x, w.to.y]); mapa.set(w, l);
  });
  trazado = { clave, mapa }; return mapa;
}
const largo = (l) => l.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - l[i][0], q[1] - l[i][1]), 0);
function enRuta(l, d) { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], t = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= t) return [a[0] + ((b[0] - a[0]) * d) / (t || 1), a[1] + ((b[1] - a[1]) * d) / (t || 1)]; d -= t; } return l[l.length - 1]; }
// ancho y alto, solo si se dibuja una hoja distinta de la que está en pantalla
function dibujarPlano(L, ancho, alto) {
  components.forEach((c) => {
    L.cuerpo(c.x, c.y, c.w, c.h, c.on ? "vivo" : c.interactive && !c.closed ? "abierto" : ""); simbolo(c, L);
    const lados = c.tipo === "tierra" || c.tipo.startsWith("red") ? 0 : 1; L.texto(c.label, c.x, c.tipo.startsWith("panel") || !c.nodes.some((n) => n.dy > 0) ? c.y + c.h / 2 - 11 : c.tipo.startsWith("red") ? c.y - c.h / 2 + 11 : ["pulsador", "piloto", "origen", "generador", "alarma"].includes(c.tipo) ? c.y - c.h / 2 + 12 : c.tipo === "motor" ? c.y + c.h / 2 - 40 : ["contactor", "contactor4", "rele", "temporizador", "variador", "control", "ups", "barraE", "trafo", "vigilante", "controlador"].includes(c.tipo) ? c.y + c.h / 2 - 36 : ["repartidor", "tablero"].includes(c.tipo) ? c.y : c.tipo === "barras" ? c.y + 20 : c.y + c.h / 2 - (lados ? 40 : 24), 11, c.w - 8);
  });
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
