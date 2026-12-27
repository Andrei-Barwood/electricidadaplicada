// Láminas A1 de Hogar e Industrial: cablea cada plantilla con su autocompletado y comprueba que salga entera. Uso: node test_laminas_tableros.js  (necesita jsdom)
const assert = require("assert"), fs = require("fs"), vm = require("vm"), { JSDOM } = require("jsdom"), jspdf = require("./vendor/jspdf.umd.min.js"), lee = (f) => fs.readFileSync(f, "utf8");
function pagina(html, simulador) {
  const dom = new JSDOM(lee(html).replace(/<script[\s\S]*?<\/script>/g, ""), { runScripts: "outside-only", url: "http://localhost/" }), w = dom.window, nada = () => {}, lienzo = { parent: () => lienzo, elt: w.document.createElement("canvas"), style: nada, attribute: nada };
  Object.assign(w, { jspdf, dist: (a, b, c, d) => Math.hypot(c - a, d - b), random: () => 0.5, TWO_PI: 2 * Math.PI, frameCount: 0, mouseX: 0, mouseY: 0, width: 1340, height: 680, createCanvas: () => lienzo, resizeCanvas: nada, matchMedia: () => ({ matches: false, addEventListener: nada }), alert: nada });
  ["pixelDensity", "textFont", "loop", "noLoop", "redraw"].forEach((k) => { w[k] = nada; });
  // Cada archivo corre como un script de la página, en el mismo orden. Del tablero 3D se usa solo el trazador de cables
  const corre = (codigo, filename) => new vm.Script(codigo, { filename }).runInContext(dom.getInternalVMContext()); w.module = undefined;
  ["vendor/three.min.js", simulador, "visor3d.js", "aparatos3d.js", "ruteador.js", "tablero3d.js", "simbolos.js", "laminas.js", "conexionado.js", "planilla.js", "unilineal.js", "laminas-tableros.js"].forEach((f) => corre(lee(f), f));
  corre("window.estado = () => ({ nodes, wires, components, activeLevel, circuitAnalysis }); window.Laminas = Laminas;", "prueba"); return w;
}
async function revisa(w, id) {
  const e = w.estado(), d = w.proyectoA1(); assert(!d.falta, `${id}: ${d.falta}`); const { laminas } = await w.Laminas.armar(d), todos = (l) => [...(l.modelo || []), ...l.papel], k = d.hojas.findIndex((x) => x.nombre === "Diagrama de conexiones"), P = d.planilla[0], textos = (l) => todos(l).filter(([q]) => q === "texto").map((t) => t[2]);
  // Toda plantilla trae su unilineal, su diagrama de conexiones y la tabla que los correlaciona. Recién resuelta, todo coincide
  assert.strictEqual(k, 1, `${id}: sin unilineal`); assert.strictEqual(d.hojas[0].nombre, "Diagrama unilineal"); assert(P.filas.length && P.filas.every((f) => ["Coincide", "Equivale"].includes(f[9])), `${id}: ${P.nota}`); assert.strictEqual(P.filas.filter((f) => f[8]).length, e.wires.length, `${id}: conductores`);
  const uni = textos(laminas[0]).join("\n").replace(/\s+/g, " "), cargas = e.components.filter((c) => ["Load", "Motor3Phase", "Turbina"].includes(c.constructor.name)); cargas.forEach((c) => assert(uni.includes(c.label.replace(/(\d)(m?A)\b/g, "$1 $2").split(" ")[0]), `${id}: falta ${c.label} en el unilineal`));
  assert(e.components.some((c) => c.constructor.name === "PanelSolar") || /EMPRESA DISTRIBUIDORA/.test(uni) && /EMPALME/.test(uni) && /LÍMITE DE PROPIEDAD/.test(uni), `${id}: cabeza del unilineal`);
  assert.strictEqual(d.hojas[k].tablas.find((t) => t.titulo === "Aparatos").filas.length, e.components.length + (w.calcCuadroCargas ? 2 : 0), `${id}: aparatos`);
  assert.strictEqual(laminas[k].modelo.filter(([q, c]) => q === "camino" && c.startsWith("COND_")).length, e.wires.length, `${id}: cables dibujados`); assert.strictEqual(laminas[k].modelo.filter(([q, c]) => q === "elipse" && c === "BORNES").length, e.nodes.length, `${id}: bornes`);
  laminas.forEach((l) => todos(l).filter(([q, c]) => q === "texto" && c !== "REFERENCIAS").forEach(([, , t, x, y, alto, , f]) => assert(!/undefined|NaN|null/.test(t) && x > 20 && x < 831 && y > 10 && y < 584 && alto >= 1.8 && f > 0.55, `${id}: «${t}» en ${x}, ${y}`))); return laminas.length;
}
const plantillas = (html) => [...lee(html).match(/<select id="level-select"[\s\S]*?<\/select>/)[0].matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);

(async () => {
  const h = pagina("simulador.html", "sketch.js"), casa = plantillas("simulador.html"); let n = 0; assert.strictEqual(casa.length, 72);
  const botones = (w) => { const caja = w.document.getElementById("exporta"); return [...caja.querySelectorAll("button")].map((b) => !caja.hidden && !b.hidden); };
  for (const id of casa) { h.loadLevel(id); assert(!botones(h)[0], `${id}: se ofrece sin cablear`); h.autoWireBoard(true); assert(botones(h)[0], `${id}: no se ofrece`); n += await revisa(h, id); }
  h.clearWires(); assert(!botones(h)[0] && h.proyectoA1().falta, "Al borrar el cableado deja de ofrecerse");

  // A medio cablear se ofrece la tabla, y dice cuántas conexiones faltan. Mirarla no cambia el tablero
  h.loadLevel(casa[0]); h.autoWireBoard(true); const total = h.estado().wires.length; h.estado().wires.pop(); h.analizarCircuito(); assert.deepStrictEqual(botones(h), [false, true]); const foto = JSON.stringify(h.estado().components.map((c) => [c.id, c.closed, c.selected])), av = h.avanceA1(); assert.strictEqual(h.estado().wires.length, total - 1); assert.strictEqual(av.planilla[0].filas.filter((f) => f[9] === "Falta").length, 1, av.planilla[0].nota); assert.strictEqual(JSON.stringify(h.estado().components.map((c) => [c.id, c.closed, c.selected])), foto);

  const g = pagina("industrial.html", "industrial.js"), fabrica = plantillas("industrial.html"), con = (k) => g.estado().components.filter((c) => c.constructor.name === k); let sin = []; assert.strictEqual(fabrica.length, 38);
  for (const id of fabrica) {
    g.loadLevel(id); g.autocompleteCurrentLevel();
    const p = con("Pushbutton"), caja = g.document.querySelector("#exporta button"); for (let m = 0; m < 1 << p.length && caja.hidden; m++) { p.forEach((x, i) => { x.pressed = Boolean(m & (1 << i)); }); g.analizarCircuito(); if (caja.hidden) { p.forEach((x) => { x.pressed = false; }); g.analizarCircuito(); } }
    if (caja.hidden) { sin.push(id); continue; } p.forEach((x) => { x.pressed = false; }); g.analizarCircuito(); assert(!caja.hidden, `${id}: se deja de ofrecer al soltar los pulsadores`); n += await revisa(g, id);
    if (["plc-3", "plc-11", "plc-12"].includes(id)) { // el paro NC corta la retención, y al soltarlo no vuelve a partir solo
      const paro = p.find((x) => x.btnType === "NC"), k1 = con("Contactor")[0]; assert(k1.active, `${id}: queda en marcha`); paro.pressed = true; g.analizarCircuito(); assert(!k1.active, `${id}: el paro detiene`); paro.pressed = false; g.analizarCircuito(); assert(!k1.active, `${id}: no parte solo`);
      const marcha = p.find((x) => x.btnType === "NO"); marcha.pressed = true; g.analizarCircuito(); marcha.pressed = false; g.analizarCircuito(); assert(k1.active, `${id}: vuelve a partir`);
    }
    const plc = con("PLCLogo").find((c) => c.ladderGrid); assert.strictEqual(g.proyectoA1().hojas.length, plc ? 4 : 3, `${id}: programa del PLC`);
    if (id === "control-fuerza-5") { // el temporizador pasa de estrella a triángulo sin corto
      const [k2, k3] = ["k2", "k3"].map((x) => g.estado().components.find((c) => c.id === x)), kt = con("Timer")[0]; assert(!k2.active && k3.active); kt.contactsActive = true; g.analizarCircuito(); assert(k2.active && !k3.active && !g.estado().circuitAnalysis.short, "estrella-triángulo"); assert(con("Motor3Phase")[0].forward);
    }
  }
  console.log(`Láminas de tableros: ${casa.length + fabrica.length - sin.length} plantillas, ${n} láminas.${sin.length ? ` Con temporizador, se prueban en el navegador: ${sin.join(", ")}.` : ""}`); process.exit(0); // quedan temporizadores del simulador andando
})().catch((e) => { console.error(e.message || e); process.exit(1); });
