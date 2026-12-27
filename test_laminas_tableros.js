// Láminas A1 de Hogar e Industrial: cablea cada plantilla con su autocompletado y comprueba que salga entera. Uso: node test_laminas_tableros.js  (necesita jsdom)
const assert = require("assert"), fs = require("fs"), vm = require("vm"), { JSDOM } = require("jsdom"), jspdf = require("./vendor/jspdf.umd.min.js"), lee = (f) => fs.readFileSync(f, "utf8");
function pagina(html, simulador) {
  const dom = new JSDOM(lee(html).replace(/<script[\s\S]*?<\/script>/g, ""), { runScripts: "outside-only", url: "http://localhost/" }), w = dom.window, nada = () => {}, lienzo = { parent: () => lienzo, elt: w.document.createElement("canvas"), style: nada, attribute: nada };
  Object.assign(w, { jspdf, dist: (a, b, c, d) => Math.hypot(c - a, d - b), random: () => 0.5, TWO_PI: 2 * Math.PI, frameCount: 0, mouseX: 0, mouseY: 0, width: 1340, height: 680, createCanvas: () => lienzo, resizeCanvas: nada, matchMedia: () => ({ matches: false, addEventListener: nada }), alert: nada });
  ["pixelDensity", "textFont", "loop", "noLoop", "redraw"].forEach((k) => { w[k] = nada; });
  // Cada archivo corre como un script de la página, en el mismo orden. Del tablero 3D se usa solo el trazador de cables
  const corre = (codigo, filename) => new vm.Script(codigo, { filename }).runInContext(dom.getInternalVMContext()); w.module = undefined;
  ["vendor/three.min.js", simulador, "visor3d.js", "aparatos3d.js", "tablero3d.js", "simbolos.js", "laminas.js", "laminas-tableros.js"].forEach((f) => corre(lee(f), f));
  corre("window.estado = () => ({ nodes, wires, components, activeLevel, circuitAnalysis }); window.Laminas = Laminas;", "prueba"); return w;
}
async function revisa(w, id) {
  const e = w.estado(), d = w.proyectoA1(); assert(!d.falta, `${id}: ${d.falta}`); const { laminas } = await w.Laminas.armar(d), todos = (l) => [...(l.modelo || []), ...l.papel], filas = d.hojas[0].tablas.find((t) => t.titulo.startsWith("Conductores")).filas;
  assert.strictEqual(filas.length, e.wires.length, `${id}: conductores`); assert.strictEqual(d.hojas[0].tablas.find((t) => t.titulo === "Aparatos").filas.length, e.components.length + (w.calcCuadroCargas ? 2 : 0), `${id}: aparatos`);
  assert.strictEqual(laminas[0].modelo.filter(([q, c]) => q === "camino" && c.startsWith("COND_")).length, e.wires.length, `${id}: cables dibujados`); assert.strictEqual(laminas[0].modelo.filter(([q, c]) => q === "elipse" && c === "BORNES").length, e.nodes.length, `${id}: bornes`);
  laminas.forEach((l) => todos(l).filter(([q]) => q === "texto").forEach(([, , t, x, y, alto, , f]) => assert(!/undefined|NaN|null/.test(t) && x > 20 && x < 831 && y > 10 && y < 584 && alto >= 1.8 && f > 0.55, `${id}: «${t}» en ${x}, ${y}`))); return laminas.length;
}
const plantillas = (html) => [...lee(html).match(/<select id="level-select"[\s\S]*?<\/select>/)[0].matchAll(/<option value="([^"]+)"/g)].map((m) => m[1]);

(async () => {
  const h = pagina("simulador.html", "sketch.js"), casa = plantillas("simulador.html"); let n = 0; assert.strictEqual(casa.length, 72);
  for (const id of casa) { h.loadLevel(id); assert(h.document.getElementById("exporta").hidden, `${id}: se ofrece sin cablear`); h.autoWireBoard(true); assert(!h.document.getElementById("exporta").hidden, `${id}: no se ofrece`); n += await revisa(h, id); }
  h.clearWires(); assert(h.document.getElementById("exporta").hidden && h.proyectoA1().falta, "Al borrar el cableado deja de ofrecerse");

  const g = pagina("industrial.html", "industrial.js"), fabrica = plantillas("industrial.html"), con = (k) => g.estado().components.filter((c) => c.constructor.name === k); let sin = []; assert.strictEqual(fabrica.length, 38);
  for (const id of fabrica) {
    g.loadLevel(id); g.autocompleteCurrentLevel();
    const p = con("Pushbutton"), caja = g.document.getElementById("exporta"); for (let m = 0; m < 1 << p.length && caja.hidden; m++) { p.forEach((x, i) => { x.pressed = Boolean(m & (1 << i)); }); g.analizarCircuito(); if (caja.hidden) { p.forEach((x) => { x.pressed = false; }); g.analizarCircuito(); } }
    if (caja.hidden) { sin.push(id); continue; } p.forEach((x) => { x.pressed = false; }); g.analizarCircuito(); assert(!caja.hidden, `${id}: se deja de ofrecer al soltar los pulsadores`); n += await revisa(g, id);
    if (["plc-3", "plc-11", "plc-12"].includes(id)) { // el paro NC corta la retención, y al soltarlo no vuelve a partir solo
      const paro = p.find((x) => x.btnType === "NC"), k1 = con("Contactor")[0]; assert(k1.active, `${id}: queda en marcha`); paro.pressed = true; g.analizarCircuito(); assert(!k1.active, `${id}: el paro detiene`); paro.pressed = false; g.analizarCircuito(); assert(!k1.active, `${id}: no parte solo`);
      const marcha = p.find((x) => x.btnType === "NO"); marcha.pressed = true; g.analizarCircuito(); marcha.pressed = false; g.analizarCircuito(); assert(k1.active, `${id}: vuelve a partir`);
    }
    const plc = con("PLCLogo").find((c) => c.ladderGrid); assert.strictEqual(g.proyectoA1().hojas.length, plc ? 2 : 1, `${id}: programa del PLC`);
  }
  console.log(`Láminas de tableros: ${casa.length + fabrica.length - sin.length} plantillas, ${n} láminas.${sin.length ? ` Con temporizador, se prueban en el navegador: ${sin.join(", ")}.` : ""}`); process.exit(0); // quedan temporizadores del simulador andando
})().catch((e) => { console.error(e.message || e); process.exit(1); });
