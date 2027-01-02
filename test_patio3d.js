/* El patio 3D de subestaciones, usado con el puntero, los dedos y el teclado en un navegador de verdad.
   Necesita playwright, que no viene en el repositorio. node test_patio3d.js corre todo; con nombres, solo esos casos:
   node test_patio3d.js maniobras telefono */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
let fallas = 0, base = "";
const lineas = [], abiertos = [];
const comprobar = (caso, nombre, bien, detalle = "") => { if (!bien) fallas++; lineas.push(`${bien ? "ok " : "MAL"} ${caso}: ${nombre}${bien || !detalle ? "" : ` (${typeof detalle === "string" ? detalle : JSON.stringify(detalle)})`}`); };

// Una página con el simulador abierto y unas manos para usarlo
async function abrir(caso, opciones = {}, { preparar, sin3d } = {}) {
  // Un navegador por página: el dibujo por software usa un solo proceso y varias páginas se estorban
  const navegador = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }); abiertos.push(navegador);
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, ...opciones }), pg = await contexto.newPage(), ok = (...a) => comprobar(caso, ...a);
  pg.setDefaultTimeout(15000);
  pg.on("pageerror", (e) => ok("sin errores en la página", false, e.message.slice(0, 200)));
  pg.on("console", (m) => { if (m.type() === "error" && !sin3d && !/Failed to load resource/.test(m.text())) ok("sin errores en la consola", false, m.text().slice(0, 200)); });
  await pg.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
  if (preparar) await preparar(pg);
  await pg.goto(`${base}/SubstationTopologySim/index.html`);
  await pg.waitForFunction((plano) => window.__substationApp && (plano || window.__substationApp.patio?.datos().equipos > 0), Boolean(sin3d));
  await pg.waitForTimeout(700);
  const en = (f, a) => pg.evaluate(`(${f})(window.__substationApp, ${JSON.stringify(a ?? null)})`);
  // Cuánto trae la topología con que parte: las cuentas de cada caso van sobre esto
  const inicio = await en((a) => ({ equipos: a.networkModel.components.size, ramas: a.networkModel.connections.length }));
  return {
    pg, ok, en, inicio, cerrar: () => navegador.close(), espera: (t = 400) => pg.waitForTimeout(t),
    donde: (id, que) => en((a, [i, q]) => a.patio.donde(i, q || undefined), [id, que]),
    primero: (tipo, n = 0) => en((a, [t, i]) => a.networkModel.getAllComponents().filter((c) => c.type === t)[i].id, [tipo, n]),
    estado: (id) => en((a, i) => a.networkModel.getComponent(i).operationalState, id),
    elegido: () => en((a) => a.selectionManager.getSelectedId()),
    ramas: () => en((a) => a.networkModel.getAllConnections().length),
    datos: () => en((a) => a.patio.datos()),
    acercar: async (id) => { await en((a, i) => a.patio.mostrar(i, 34), id); await pg.waitForTimeout(1300); },
    aviso: () => pg.locator(".t3-aviso").textContent(),
    async arrastrar(a, b) { await pg.mouse.move(...a); await pg.mouse.down(); await pg.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await pg.mouse.move(...b, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(500); }
  };
}
const cerca = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;

const CASOS = {
  async maniobras() {
    const m = await abrir("maniobras"), { pg, ok } = m, ds = await m.primero("DISCONNECTOR", 1), tr = await m.primero("TRANSFORMER"), cb = await m.en((a, d) => a.interlockingEngine.findSeriesBreakers(a.networkModel.getComponent(d), a.networkModel).find((c) => c.operationalState === "CLOSED").id, ds);
    await pg.mouse.click(...await m.donde(tr)); await m.espera(300); ok("un clic selecciona", await m.elegido() === tr);
    await m.acercar(ds); await pg.mouse.click(...await m.donde(ds, "mando")); await m.espera(); ok("el seccionador con carga no abre", await m.estado(ds) === "CLOSED"); ok("el aviso dice qué interruptor abrir", /Abre primero «.+»/.test(await m.aviso()), await m.aviso());
    await m.acercar(cb); await pg.mouse.click(...await m.donde(cb, "mando")); await m.espera(); ok("el mando abre el interruptor", await m.estado(cb) === "OPEN"); ok("queda en la secuencia de eventos", await m.en((a) => a.soe.events.length) >= 2);
    const boton = pg.locator("[data-maniobra]"); ok("el botón dice Cerrar", await boton.textContent() === "Cerrar"); await boton.click(); ok("y cierra", await m.estado(cb) === "CLOSED"); await boton.click();
    await m.acercar(ds); await pg.mouse.click(...await m.donde(ds, "mando")); await m.espera(); ok("sin carga, el seccionador abre", await m.estado(ds) === "OPEN");
    await pg.mouse.click(...await m.donde(ds, "mando")); await m.en((a, i) => a.interlockingEngine.toggleComponent(i, a.networkModel), cb); await m.en((a) => a.interlockingEngine.setInterlockingEnabled(false)); await m.espera(); await pg.mouse.click(...await m.donde(ds, "mando")); await m.espera(); ok("en bypass abre con arco", await m.estado(ds) === "OPEN" && /Arco/.test(await m.aviso()), await m.aviso());
    await m.cerrar();
  },
  async teclado() {
    const m = await abrir("teclado"), { pg, ok } = m, cb = await m.primero("CIRCUIT_BREAKER"); await pg.locator(".t3-lienzo").focus();
    await pg.keyboard.press("ArrowRight"); const uno = await m.elegido(); await pg.keyboard.press("ArrowRight"); const dos = await m.elegido(); ok("las flechas recorren los equipos", uno && dos && uno !== dos); ok("y dicen nombre, tensión y estado", /, .+ kV, .*con tensión/.test(await m.aviso()), await m.aviso());
    await m.en((a, i) => a.selectionManager.select(i), cb); await pg.keyboard.press("Enter"); await m.espera(200); ok("Enter opera", await m.estado(cb) === "OPEN"); const n = (await m.datos()).equipos; await pg.keyboard.press("Delete"); await m.espera(); ok("Suprimir borra", (await m.datos()).equipos === n - 1);
    await pg.keyboard.press("ArrowRight"); await pg.keyboard.press("Escape"); ok("Escape suelta la selección", !(await m.elegido()));
    await m.cerrar();
  },
  async armar() {
    const m = await abrir("armar"), { pg, ok } = m, carga = await m.primero("FEEDER_LOAD"), lugar = () => m.en((a, i) => a.networkModel.getComponent(i).position, carga), antes = await lugar(), p = await m.donde(carga), n = (await m.datos()).equipos;
    await m.arrastrar(p, [p[0] - 90, p[1] + 30]); const luego = await lugar(); ok("arrastrar mueve, ajustado a la cuadrícula", luego.x < antes.x - 40 && (luego.x - antes.x) % 20 === 0, [antes, luego]); ok("las ramas lo siguen", (await m.datos()).ramas === m.inicio.ramas);
    await pg.locator('.palette-item[data-component-type="FEEDER_LOAD"]').click(); await m.espera(); const nueva = await m.elegido(), r = await pg.locator(".t3-lienzo").boundingBox(); ok("un clic en la biblioteca agrega", (await m.datos()).equipos === n + 1 && nueva !== carga); ok("en el centro de la vista", cerca(await m.donde(nueva), [r.x + r.width / 2, r.y + r.height / 2], 260)); ok("y se rotula sin servicio", (await pg.locator(".t3-rotulos .elegido").textContent()).includes("Sin servicio"));
    const q = { x: 160, y: r.height * 0.7 }; await pg.locator('.palette-item[data-component-type="CIRCUIT_BREAKER"]').dragTo(pg.locator(".t3-lienzo"), { targetPosition: q }); await m.espera(); const cb = await m.elegido(); ok("soltar lo deja donde se suelta", cb !== nueva && cerca(await m.donde(cb), [r.x + q.x, r.y + q.y], 60));
    const terminal = (id, k) => m.en((a, [i, j]) => a.networkModel.getComponent(i).terminals[j].id, [id, k]), punta = async (id, k) => m.donde(id, await terminal(id, k)); await m.arrastrar(await punta(cb, 1), await punta(nueva, 0)); ok("arrastrar entre terminales los une", await m.ramas() === m.inicio.ramas + 1);
    const barra = await m.primero("BUSBAR"), libre = await m.en((a, i) => { const usados = a.networkModel.getAllConnections().flatMap((q) => [q.fromTerminalId, q.toTerminalId]), l = a.networkModel.getComponent(i).terminals; return (l.find((t) => !usados.includes(t.id)) || l[0]).id; }, barra); await pg.mouse.click(...await punta(cb, 0)); await m.espera(150); await pg.mouse.click(...await m.donde(barra, libre)); await m.espera(); ok("dos clics unen con la barra", await m.ramas() === m.inicio.ramas + 2, await m.aviso()); ok("la carga nueva queda con servicio", await m.en((a, i) => a.networkModel.lastTopologyAnalysis.energizedComponentIds.has(i), nueva));
    const rama = await m.en((a) => a.networkModel.getAllConnections().at(-2).id); await m.espera(); await pg.mouse.click(...await m.en((a, i) => a.patio.rama(i), rama)); await m.espera(300); ok("un clic selecciona la rama", await m.en((a) => a.svgEditor.connectionManager.selectedConnectionId) === rama); await pg.keyboard.press("Delete"); ok("y Suprimir la quita", await m.ramas() === m.inicio.ramas + 1);
    await m.en((a, i) => a.selectionManager.select(i), cb); await pg.locator("#btn-duplicate-selected").click(); await m.espera(); ok("duplicar", (await m.datos()).equipos === n + 3); await pg.locator("#btn-delete-selected").click(); await m.espera(); ok("borrar", (await m.datos()).equipos === n + 2);
    await m.cerrar();
  },
  async vista() {
    const m = await abrir("vista"), { pg, ok } = m, r = await pg.locator(".t3-lienzo").boundingBox(), id = await m.primero("TRANSFORMER"), suelo = [r.x + 60, r.y + r.height - 120], inicio = await m.donde(id);
    await m.arrastrar(suelo, [suelo[0] + 140, suelo[1] - 40]); await m.espera(600); ok("arrastrar el fondo gira", !cerca(await m.donde(id), inicio, 20)); await pg.locator('[data-zoom="0"]').click(); await m.espera(1200); ok("Centrar vuelve", cerca(await m.donde(id), inicio, 4));
    await pg.locator('[data-modo="mover"]').click(); await m.arrastrar(suelo, [suelo[0] + 100, suelo[1]]); await m.espera(600); const movido = await m.donde(id); ok("Mover lleva el patio con el puntero", Math.abs(movido[0] - inicio[0] - 95) < 40, [inicio, movido]); await pg.mouse.move(...movido); await pg.mouse.wheel(0, -400); await m.espera(900); ok("la rueda acerca hacia el puntero", cerca(await m.donde(id), movido, 40));
    await pg.locator("#btn-vista").click(); ok("el botón muestra el plano 2D", await pg.locator(".canvas-viewport").isVisible() && !(await pg.locator(".patio3d").isVisible()) && await pg.locator("#btn-zoom-in").isVisible()); await pg.reload(); await pg.waitForFunction(() => window.__substationApp?.patio); ok("y recuerda la elección", await pg.locator("#btn-vista").textContent() === "Ver en 3D"); await pg.locator("#btn-vista").click(); await m.espera(700); ok("vuelve al patio", (await m.datos()).equipos === m.inicio.equipos);
    await pg.locator("#quick-btn-toggle-theme").click(); await pg.selectOption("#quick-preset-select", "GIS_COMPACT"); await m.espera(700); ok("la barra de arriba cambia la topología", (await m.datos()).ramas !== m.inicio.ramas && (await m.datos()).ramas === await m.ramas());
    await m.cerrar();
  },
  async fallas() {
    const m = await abrir("fallas"), { pg, ok } = m, barra = await m.primero("BUSBAR"), criticos = pg.locator("[data-criticos]"), fallar = async (id) => { await m.en((a, i) => a.reliabilityPanel.toggleFaultSimulation(i), id); await m.espera(600); };
    await criticos.click(); await m.espera(); ok("cuenta los equipos críticos", /equipos dejan carga sin servicio/.test(await m.aviso()), await m.aviso()); await criticos.click();
    await fallar(barra); ok("la falla dice qué se pierde", /quedan sin servicio/.test(await m.aviso()), await m.aviso()); ok("y apaga las ramas", (await m.datos()).vivas < m.inicio.ramas); ok("el panel conserva el N-1 de la red sana", !(await pg.locator("#reliability-panel-container").textContent()).toUpperCase().includes("CUMPLE CRITERIO N-1") || (await pg.locator("#reliability-panel-container").textContent()).toUpperCase().includes("NO CUMPLE")); await fallar(barra); ok("reponer devuelve la tensión", (await m.datos()).vivas === m.inicio.ramas);
    await m.en((a) => a.presetsPanel.selectAndLoadPreset("MAIN_TRANSFER")); const reserva = await m.en((a) => a.networkModel.getAllComponents().find((c) => c.type === "DISCONNECTOR" && c.operationalState === "OPEN").id); await fallar(reserva); await fallar(reserva); ok("un equipo de reserva vuelve a quedar abierto", await m.estado(reserva) === "OPEN");
    await m.cerrar();
  },
  async telefono() {
    const m = await abrir("teléfono", { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" }), { pg, ok } = m, tr = await m.primero("TRANSFORMER"), cdp = await pg.context().newCDPSession(pg), dedos = (type, ...p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
    const cajas = () => pg.evaluate(() => [...document.querySelectorAll(".app-header .btn, .canvas-top-navbar .btn, .canvas-top-navbar select, .t3-mandos button, .canvas-floating-controls .btn")].filter((o) => o.offsetWidth).map((o) => { const r = o.getBoundingClientRect(); return [o.id || o.textContent.trim(), r.left, r.top, r.right, r.bottom]; })), l = await cajas();
    ok("todo cabe y se puede tocar", l.every(([, x0, y0, x1, y1]) => x0 >= 0 && x1 <= 390.5 && y1 - y0 >= 35) && await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), l.filter(([, x0, y0, x1, y1]) => x0 < 0 || x1 > 390.5 || y1 - y0 < 35)); ok("ningún botón tapa a otro", l.every((a, i) => l.slice(i + 1).every((b) => a[3] <= b[1] + 1 || b[3] <= a[1] + 1 || a[4] <= b[2] + 1 || b[4] <= a[2] + 1)));
    ok("los paneles parten cerrados", !(await pg.locator("#panel-izq").isVisible()) && !(await pg.locator("#panel-der").isVisible())); await pg.touchscreen.tap(...await m.donde(tr)); await m.espera(300); ok("un toque selecciona", await m.elegido() === tr);
    await pg.locator("#btn-panel-der").tap(); await m.espera(300); ok("Datos abre el inspector", await pg.locator("#panel-der").isVisible()); await pg.locator("#btn-panel-izq").tap(); await m.espera(300); ok("uno a la vez", !(await pg.locator("#panel-der").isVisible()) && await pg.locator("#panel-izq").isVisible()); await pg.locator('.palette-item[data-component-type="DISCONNECTOR"]').tap(); await m.espera(); ok("agregar vuelve al patio", (await m.datos()).equipos === m.inicio.equipos + 1 && !(await pg.locator("#panel-izq").isVisible()));
    const r = await pg.locator(".t3-lienzo").boundingBox(), [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2], red = await m.primero("SOURCE"), largo = async () => { const a = await m.donde(tr), b = await m.donde(red); return Math.hypot(a[0] - b[0], a[1] - b[1]); }, antes = await largo(); await dedos("touchStart", [cx - 40, cy], [cx + 40, cy]); for (let i = 1; i <= 6; i++) await dedos("touchMove", [cx - 40 - i * 10, cy], [cx + 40 + i * 10, cy]); await dedos("touchEnd"); await m.espera(); ok("separar dos dedos acerca", await largo() > antes * 1.4);
    const cb = await m.primero("CIRCUIT_BREAKER"); await m.acercar(cb); await pg.touchscreen.tap(...await m.donde(cb, "mando")); await m.espera(300); ok("tocar el mando opera", await m.estado(cb) === "OPEN");
    await m.espera(3500); const cuadros = await pg.evaluate(async () => { let n = 0; const pedir = window.requestAnimationFrame; window.requestAnimationFrame = (f) => { n++; return pedir(f); }; await new Promise((s) => setTimeout(s, 700)); return n; }); ok("con movimiento reducido el dibujo se detiene", cuadros <= 1, cuadros);
    await m.cerrar();
  },
  async sin3d() {
    const sinWebGL = (pg) => pg.addInitScript(() => { const pedir = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : pedir.call(this, t, ...r); }; }), aMedias = (pg) => pg.addInitScript(() => { WebGL2RenderingContext.prototype.getShaderPrecisionFormat = () => null; }), sola = (pg) => pg.route((u) => !u.pathname.startsWith("/SubstationTopologySim/"), (r) => r.abort());
    for (const [nombre, preparar] of [["sin WebGL", sinWebGL], ["WebGL a medias", aMedias], ["carpeta sola", sola]]) { const m = await abrir(nombre, {}, { preparar, sin3d: true }), { pg, ok } = m; ok("queda el plano 2D y no se ofrece el patio", await pg.locator(".canvas-viewport").isVisible() && !(await pg.locator("#btn-vista").isVisible()) && !(await pg.locator(".patio3d").count())); const n = await m.en((a) => a.networkModel.components.size); await pg.locator('.palette-item[data-component-type="FEEDER_LOAD"]').click(); ok("se puede seguir armando", await m.en((a) => a.networkModel.components.size) === n + 1); await m.cerrar(); }
  },
  async topologias() {
    const m = await abrir("topologías"), { pg, ok } = m, claves = await pg.locator("#quick-preset-select option").evaluateAll((l) => l.map((o) => o.value)); let mas = 0; ok("son 18", claves.length === 18);
    for (const k of claves) { await m.en((a, c) => a.presetsPanel.selectAndLoadPreset(c), k); await m.espera(); const d = await m.en((a) => { const r = document.querySelector(".t3-lienzo").getBoundingClientRect(), l = a.networkModel.getAllComponents(); return { ...a.patio.datos(), e: l.length, c: a.networkModel.getAllConnections().length, fuera: l.filter((q) => { const [x, y] = a.patio.donde(q.id); return x < r.left - 5 || x > r.right + 5 || y < r.top || y > r.bottom; }).map((q) => q.id) }; }); mas = Math.max(mas, d.llamadas); ok(k, d.equipos === d.e && d.ramas === d.c && !d.fuera.length && d.letreros > 0, d); }
    ok("ninguna pasa de 300 llamadas de dibujo", mas <= 300, mas);
    await m.cerrar();
  }
};

(async () => {
  const servidor = http.createServer((q, r) => { const f = path.join(__dirname, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(__dirname + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  await new Promise((s) => servidor.listen(0, "127.0.0.1", s)); base = `http://127.0.0.1:${servidor.address().port}`;
  const pedidos = process.argv.slice(2), cola = Object.keys(CASOS).filter((k) => !pedidos.length || pedidos.includes(k));
  await Promise.all([0, 1, 2, 3].map(async () => { while (cola.length) { const k = cola.shift(); try { await CASOS[k](); } catch (e) { comprobar(k, "termina", false, e.message.split("\n")[0]); } } }));
  servidor.close();
  await Promise.all(abiertos.map((b) => b.close()));
  console.log(lineas.sort().join("\n")); console.log(fallas ? `\n${fallas} con problemas` : `\n${lineas.length} comprobaciones, todo bien`); process.exit(fallas ? 1 : 0);
})();
