/* Símbolos normalizados de los aparatos y recorrido de los cables, sin nada de la página. Los usan el plano 2D de Solar, Eólico y Ejecución
   (plano-equipos.js), y las láminas A1 de todos los simuladores. L es el lápiz: el mismo trazo va a la pantalla (p5), al PDF o al DXF. */
const Simbolos = (() => {
  "use strict";

  function simbolo(c, L) {
    const { x, y, w, h, tipo } = c, igual = (px, py) => { L.linea(px - 9, py - 3, px + 9, py - 3); L.linea(px - 9, py + 3, px + 9, py + 3); }, onda = (px, py) => L.curva([px - 10, py], [px - 4, py - 13], [px + 4, py + 13], [px + 10, py]);
    if (tipo.startsWith("panel")) { L.caja(x, y + 6, w - 44, h - 62); for (let i = 1; i < 6; i++) L.linea(x - (w - 44) / 2 + (i * (w - 44)) / 6, y + 6 - (h - 62) / 2, x - (w - 44) / 2 + (i * (w - 44)) / 6, y + 6 + (h - 62) / 2); L.linea(x - (w - 44) / 2, y + 6, x + (w - 44) / 2, y + 6); return; }
    if (tipo === "electrodo") { L.linea(x, y - 14, x, y + 2); [[26, 2], [17, 9], [8, 16]].forEach(([m, d]) => L.linea(x - m, y + d, x + m, y + d, 2)); return; }
    if (["seccionador", "llave1", "puerta1", "fusibles", "tm2", "tm3", "tm4", "id2", "id4", "freno", "tm1", "sec4", "sec3", "fusibles3", "corteIT"].includes(tipo)) {
      const xs = c.nodes.filter((n) => n.dy < 0).map((n) => n.x);
      xs.forEach((px) => { L.linea(px, y - h / 2 + 34, px, y - 22); L.linea(px, y + 22, px, y + h / 2 - 52); L.linea(c.closed ? px : px - 13, y - 20, px, y + 22); if (tipo.startsWith("tm") || tipo === "corteIT") { L.linea(px - 4, y - 26, px + 4, y - 18); L.linea(px + 4, y - 26, px - 4, y - 18); } if (tipo.startsWith("fusibles")) L.caja(px, y, 11, 26); });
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
    if (tipo === "save") { L.caja(x, y + 4, 74, 46); L.linea(x - 37, y - 6, x + 37, y - 6); L.linea(x - 37, y + 14, x + 37, y + 14); L.texto("SAVE", x, y + 4, 14); return; }
    if (["equipo", "clima", "equipo3"].includes(tipo)) { L.caja(x, y + 6, 74, 34); L.texto(c.potencia, x, y + 6, 14); return; }
    if (["enchufe", "toma", "tomaIT"].includes(tipo)) { L.elipse(x, y + 6, 38, 38, c.on); [-9, 0, 9].forEach((d) => L.elipse(x + d, y + 6, 4, 4)); return; }
    if (tipo === "auto") { L.caja(x, y + 14, 60, 18); L.caja(x - 2, y - 1, 32, 14); [-17, 17].forEach((d) => L.elipse(x + d, y + 25, 12, 12, c.on)); return; }
    if (tipo === "medidor") { L.elipse(x, y - 4, 44, 44); L.texto("kWh", x, y - 4, 12); return; }
    if (tipo === "conmutador") { L.texto(["0", "1  Red", c.o.otra ? "2  Viento" : "2  Sol"][c.q.pos], x, y, 15); return; }
    // Hogar: el borne común arriba y las salidas abajo
    const alto = y - h / 2 + 34, bajo = y + h / 2 - 52;
    if (tipo === "int1") { L.linea(x, alto, x, y - 20); L.linea(x - 14, y - 18, x, y + 16); L.linea(x, y + 16, x, bajo); L.linea(x - 7, y - 1, x - 26, y - 1, 1); L.linea(x - 26, y - 7, x - 26, y + 5); return; }
    if (tipo === "llaves") { const xs = c.sale.map((n) => n.x); L.linea(x, alto, x, y - 24); L.linea(Math.min(x, ...xs), y - 24, Math.max(x, ...xs), y - 24); xs.forEach((px) => { L.linea(px, y - 24, px, y - 14); L.linea(px - 13, y - 12, px, y + 16); L.linea(px, y + 16, px, bajo); }); return; }
    if (tipo === "conmuta") { const [a, b] = [c.a.x, c.b.x]; L.linea(x, alto, x, y - 20); L.linea(x, y - 20, a + 3, y + 12); [a, b].forEach((px) => { L.elipse(px, y + 14, 6, 6); L.linea(px, y + 17, px, bajo); }); return; }
    if (tipo === "cruce") { const [a, b] = [c.a1.x, c.a2.x]; [a, b].forEach((px) => { L.linea(px, alto, px, y - 20); L.linea(px, y - 20, px, y + 16); L.linea(px, y + 16, px, bajo); }); L.linea(a, y - 20, b, y + 16, 1); L.linea(b, y - 20, a, y + 16, 1); return; }
    if (tipo === "timbre") { L.curva([x - 18, y + 14], [x - 18, y - 12], [x + 18, y - 12], [x + 18, y + 14]); L.linea(x - 18, y + 14, x + 18, y + 14); [c.L.x, c.N.x].forEach((px) => { L.linea(px, y - h / 2 + 30, px, y + 22); L.linea(px, y + 22, x + Math.sign(px - x) * 8, y + 22); L.linea(x + Math.sign(px - x) * 8, y + 22, x + Math.sign(px - x) * 8, y + 14); }); return; }
    // Industrial: barras de varios polos, con cada borne unido a la suya, y PLC con sus salidas por relé
    if (tipo === "polos") { const n = c.barras.length, py = (i) => y + (i - (n - 1) / 2) * 15; c.barras.forEach((l, i) => { L.linea(x - w / 2 + 14, py(i), x + w / 2 - 14 - (c.libre || 0), py(i), 3); l.forEach((q) => { L.linea(q.x, q.dy < 0 ? y - h / 2 + 30 : y + h / 2 - 30, q.x, py(i), 1); L.elipse(q.x, py(i), 5, 5); }); }); return; }
    if (tipo === "plc") { L.caja(x, y - 8, 120, 34); L.texto("PLC", x, y - 8, 15); c.reles.forEach(([a, b]) => { L.linea(a.x, y + h / 2 - 30, a.x, y + h / 2 - 44); L.linea(b.x, y + h / 2 - 30, b.x, y + h / 2 - 44); L.linea(a.x, y + h / 2 - 44, b.x - 3, y + h / 2 - 54); }); return; }
    // Laboratorios de tableros
    if (tipo === "peine") { L.linea(x - w / 2 + 16, y, x + w / 2 - 16, y, 4); c.nodes.forEach((n) => L.linea(n.x, n.dy < 0 ? y - h / 2 + 30 : y + h / 2 - 30, n.x, y, 2)); return; }
    if (tipo === "punto") { L.elipse(x, y + 12, 30, 30, c.on); L.linea(x - 10, y + 2, x + 10, y + 22); L.linea(x + 10, y + 2, x - 10, y + 22); return; }
    if (tipo === "grupo") { [-60, -36, -12, 12, 36, 60].forEach((d) => L.caja(x + d, y + 8, 16, 26)); return; }
    if (tipo === "pilotos") { c.nodes.filter((n) => n.papel !== "N").forEach((n) => { L.elipse(n.x + 12, y + 10, 24, 24, c.on); L.linea(n.x + 4, y + 2, n.x + 20, y + 18); L.linea(n.x + 20, y + 2, n.x + 4, y + 18); }); return; }
    if (tipo === "central") { [["V", -50], ["A", 50]].forEach(([t, d]) => { L.elipse(x + d, y - 26, 62, 62); L.texto(t, x + d, y - 26, 20); }); return; }
    if (tipo === "conmuta4") { L.elipse(x, y - 6, 8, 8); L.linea(x, y - 6, x - 34, y - 34, 3); [-40, 40].forEach((d) => L.elipse(x + d, y - 40, 7, 7)); L.linea(x, y - 6, x, y + 24, 2); L.texto("1", x - 58, y - 38, 13); L.texto("0", x, y - 40, 13); L.texto("2", x + 58, y - 38, 13); return; }
    if (tipo === "seta") { const [a, b] = c.nodes; [a, b].forEach((n) => L.linea(n.x, y + 26, n.x, y)); L.linea(a.x - 4, y, b.x + 4, y, 3); L.linea(x, y, x, y - 20); L.curva([x - 16, y - 20], [x - 16, y - 34], [x + 16, y - 34], [x + 16, y - 20]); L.linea(x - 16, y - 20, x + 16, y - 20); return; }
    if (tipo === "cordon") { L.linea(x, y - h / 2 + 6, x, y - 10, 4); c.nodes.forEach((n) => L.linea(x, y - 10, n.x, y + h / 2 - 32)); return; }
    // Cajas de empalme
    if (["acom1", "acom3"].includes(tipo)) { L.linea(x, y - h / 2 + 6, x, y - 12, 4); c.nodes.forEach((n) => L.linea(x, y - 12, n.x, y + h / 2 - 32)); return; }
    if (/^med[13I]$/.test(tipo)) { L.elipse(x, y - 26, 70, 70); L.texto("kWh", x, y - 26, 17); return; }
    if (tipo === "tc") { L.linea(c.n.P1.x, y - h / 2 + 32, x, y + 8, 3); L.linea(x, y + 8, c.n.P2.x, y + h / 2 - 32, 3); L.elipse(x, y - 14, 34, 34); L.linea(x + 17, y - 14, c.n.S2.x, y - 14); L.linea(c.n.S2.x, y - 14, c.n.S2.x, y + h / 2 - 32); L.linea(x + 14, y - 4, c.n.S1.x, y - 4); L.linea(c.n.S1.x, y - 4, c.n.S1.x, y + h / 2 - 32); return; }
    if (tipo === "regleta") { c.nodes.filter((n) => n.dy < 0).forEach((n) => { L.linea(n.x, y - 24, n.x, y + 24); L.caja(n.x, y, 10, 18); }); return; }
    if (tipo === "tornillo") { L.linea(x, y - 18, x, y - 4); [[18, -4], [12, 2], [6, 8]].forEach(([m, d]) => L.linea(x - m, y + d, x + m, y + d, 2)); return; }
    if (tipo === "camarilla") { L.elipse(x, y + 4, 34, 34); L.elipse(x, y + 4, 9, 9); c.nodes.forEach((n) => L.linea(n.x, y - h / 2 + 32, x, y + 4)); return; }
    if (tipo === "pletina") { L.linea(x - w / 2 + 14, y, x + w / 2 - 14, y, 5); c.nodes.forEach((n) => L.linea(n.x, n.dy < 0 ? y - h / 2 + 30 : y + h / 2 - 30, n.x, y, 1)); return; }
    if (["sal1", "sal3"].includes(tipo)) { L.linea(x, y - 6, x, y + 14, 4); L.linea(x - 8, y + 6, x, y + 15, 2); L.linea(x + 8, y + 6, x, y + 15, 2); return; }
    if (tipo === "emp") { L.elipse(x, y + 6, 30, 30); L.texto("kWh", x, y + 6, 9); return; }
    if (tipo.startsWith("red")) { L.elipse(x, y - 14, 32, 32); onda(x, y - 14); if (!c.closed) L.linea(x - 18, y + 4, x + 18, y - 32, 3); }
  }

  // El cuerpo, su símbolo y su nombre
  function equipo(c, L) {
    L.cuerpo(c.x, c.y, c.w, c.h, c.on ? "vivo" : c.interactive && !c.closed ? "abierto" : ""); simbolo(c, L);
    if (c.rotulo) { const [dx, dy, ancho] = c.rotulo; L.texto(c.label, c.x + dx, c.y + dy, 11, ancho); return; }
    const lados = c.tipo === "tierra" || c.tipo.startsWith("red") ? 0 : 1; L.texto(c.label, c.x, c.tipo.startsWith("panel") || !c.nodes.some((n) => n.dy > 0) ? c.y + c.h / 2 - 11 : c.tipo.startsWith("red") ? c.y - c.h / 2 + 11 : ["pulsador", "piloto", "origen", "generador", "alarma"].includes(c.tipo) ? c.y - c.h / 2 + 12 : c.tipo === "motor" ? c.y + c.h / 2 - 40 : ["contactor", "contactor4", "rele", "temporizador", "variador", "control", "ups", "barraE", "trafo", "vigilante", "controlador"].includes(c.tipo) ? c.y + c.h / 2 - 36 : ["repartidor", "tablero"].includes(c.tipo) ? c.y : c.tipo === "barras" ? c.y + 20 : c.y + c.h / 2 - (lados ? 40 : 24), 11, c.w - 8);
  }

  // Recorrido ortogonal de cada cable, con el mismo trazador del tablero 3D
  let ruteador = null;
  function trazar(aparatos, cables, ancho, alto) {
    const { PX } = Ruteador, u = (x, y) => [(x - ancho / 2) / PX, (alto / 2 - y) / PX], p = ([x, y]) => [x * PX + ancho / 2, alto / 2 - y * PX], mapa = new Map(), lejos = (w) => Math.hypot(w.from.x - w.to.x, w.from.y - w.to.y);
    ruteador = ruteador || Ruteador.crear(); ruteador.preparar(ancho / PX, alto / PX, aparatos.map((c) => [...u(c.x, c.y), c.w / PX + 0.4, c.h / PX + 0.4]));
    const sale = (n) => { const s = n.dy < 0 ? 1 : -1, [x, y] = u(n.x, n.y); return [[x, y + s * 0.8], [0, s]]; };
    [...cables].sort((a, b) => lejos(a) - lejos(b)).forEach((w) => {
      const [a, da] = sale(w.from), [b, db] = sale(w.to), r = ruteador.trazar(a, da, b, db), l = [[w.from.x, w.from.y]]; const pasa = (q) => { const o = l[l.length - 1]; if (Math.abs(o[0] - q[0]) > 0.5 && Math.abs(o[1] - q[1]) > 0.5) l.push([o[0], q[1]]); l.push(q); };
      if (r && r.length > 1) { r.map(p).forEach(pasa); const o = l[l.length - 1]; if (Math.abs(o[0] - w.to.x) > 0.5) l.push([w.to.x, o[1]]); } l.push([w.to.x, w.to.y]); mapa.set(w, l);
    });
    return mapa;
  }

  // Lámina de conexiones de una hoja de calculo-hojas.js, con todos sus cables puestos. H es ese motor
  function lamina(o, H, nombre = `Conexiones. ${o.nombre}`) {
    const lista = o.comps.map((c) => { const z = { ...c, label: c.nombre, on: false, closed: c.tipo.startsWith("red"), o: {} }; z.nodes = c.bornes.map((n) => ({ ...n, label: n.letrero, x: c.x + n.dx, y: c.y + n.dy, dueno: z })); z.n = Object.fromEntries(z.nodes.map((n) => [n.clave, n])); z.nodes.forEach((n) => { if (!(n.clave in z)) z[n.clave] = n; }); return z; }), porId = new Map(lista.flatMap((z) => z.nodes.map((n) => [n.id, n]))), cables = o.sol.map((w) => ({ from: porId.get(w.a), to: porId.get(w.b), type: H.material(o, w).k }));
    return { nombre, sub: "De borne a borne", todo: true, capa: (w) => `COND_${w.type.toUpperCase()}`, dibujar: (L) => { lista.forEach((z) => equipo(z, L)); const t = trazar(lista, cables, o.ancho, o.alto); cables.forEach((w) => L.cable(w, t.get(w))); lista.forEach((z) => z.nodes.forEach((n) => { L.borne(n); if (n.label) L.texto(n.label, n.x, n.y + (n.dy < 0 ? 20 : -20), 10); })); } };
  }

  return { simbolo, equipo, trazar, lamina };
})();
if (typeof module !== "undefined") module.exports = Simbolos;
