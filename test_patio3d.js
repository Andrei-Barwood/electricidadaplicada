/* El simulador de subestaciones, usado con el puntero, los dedos y el teclado en un navegador de verdad: el patio 3D en modo libre y el montaje guiado.
   Necesita playwright, que no viene en el repositorio. node test_patio3d.js corre todo; con nombres, solo esos casos:
   node test_patio3d.js maniobras telefono */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
let fallas = 0, base = "";
const lineas = [], abiertos = [];
const comprobar = (caso, nombre, bien, detalle = "") => { if (!bien) fallas++; lineas.push(`${bien ? "ok " : "MAL"} ${caso}: ${nombre}${bien || !detalle ? "" : ` (${typeof detalle === "string" ? detalle : JSON.stringify(detalle)})`}`); };

// Una página con el simulador abierto y unas manos para usarlo
async function abrir(caso, opciones = {}, { preparar, sin3d, en: lugar = "#libre/SINGLE_BUS" } = {}) {
  // Un navegador por página: el dibujo por software usa un solo proceso y varias páginas se estorban
  const navegador = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }); abiertos.push(navegador);
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, ...opciones }), pg = await contexto.newPage(), ok = (...a) => comprobar(caso, ...a);
  pg.setDefaultTimeout(15000);
  pg.on("pageerror", (e) => ok("sin errores en la página", false, e.message.slice(0, 200)));
  pg.on("console", (m) => { if (m.type() === "error" && !sin3d && !/Failed to load resource/.test(m.text())) ok("sin errores en la consola", false, m.text().slice(0, 200)); });
  await pg.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
  if (preparar) await preparar(pg);
  await pg.goto(`${base}/SubstationTopologySim/index.html${lugar}`);
  await pg.waitForFunction((plano) => window.__substationApp && (plano || window.__substationApp.guia?.g || window.__substationApp.patio?.datos().equipos > 0), Boolean(sin3d));
  await pg.waitForTimeout(700);
  // Con el equipo cargado la cámara tarda más en llegar: se espera a que se detenga, no un tiempo fijo
  const quieta = async () => { await pg.waitForTimeout(150); await pg.waitForFunction(() => { const p = window.__substationApp.patio; return !p || !p.activa || p.quieta(); }); await pg.waitForTimeout(100); };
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
    quieta, acercar: async (id, d = 34) => { await en((a, [i, k]) => a.patio.mostrar(i, k), [id, d]); await quieta(); },
    aviso: () => pg.locator(".t3-aviso").textContent(),
    async arrastrar(a, b) { await pg.mouse.move(...a); await pg.mouse.down(); await pg.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await pg.mouse.move(...b, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(500); }
  };
}
const cerca = (a, b, d) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
// El montaje guiado: la misma página, con lo que se usa en él. Con movimiento reducido la cámara llega de inmediato; «guía» lo prueba con las animaciones
async function guiado(caso, lugar = "", opciones = {}, extra = {}) {
  const m = await abrir(caso, { viewport: { width: 1220, height: 680 }, reducedMotion: "reduce", ...opciones }, { ...extra, en: lugar && `#guiado/${lugar}` }), { pg, en } = m, uno = pg.locator(".gt-uno"), dos = pg.locator(".gt-dos"), enlace = pg.locator(".gt-enlace");
  return Object.assign(m, {
    uno, dos, enlace, atras: pg.locator(".gt-atras"), titulo: () => pg.locator(".guia-tarjeta h2").textContent(), texto: () => pg.locator(".gt-texto").textContent(),
    paso: () => en((a) => { const { g } = a.guia; return { n: g.n, tipo: g.paso.tipo, id: g.paso.id, omitidas: [...g.omitidas], puestos: a.networkModel.components.size }; }),
    ir: async (tipo, id) => { await en((a, [t, i]) => { const { g } = a.guia; a.guia.irA(g.pasos.findIndex((q) => q.tipo === t && (!i || q.id === i))); }, [tipo, id]); await m.quieta(); },
    fantasma: (id) => en((a, i) => a.patio.fantasma(i), id)
  });
}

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
    await m.arrastrar(suelo, [suelo[0] + 140, suelo[1] - 40]); await m.espera(600); await m.quieta(); ok("arrastrar el fondo gira", !cerca(await m.donde(id), inicio, 20)); await pg.locator('[data-zoom="0"]').click(); await m.quieta(); ok("Centrar vuelve", cerca(await m.donde(id), inicio, 4));
    await pg.locator('[data-modo="mover"]').click(); await m.arrastrar(suelo, [suelo[0] + 100, suelo[1]]); await m.quieta(); const movido = await m.donde(id); ok("Mover lleva el patio con el puntero", Math.abs(movido[0] - inicio[0] - 95) < 40, [inicio, movido]); await pg.mouse.move(...movido); await pg.mouse.wheel(0, -400); await m.quieta(); ok("la rueda acerca hacia el puntero", cerca(await m.donde(id), movido, 40));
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
  async guia() {
    const m = await guiado("guía", "", { reducedMotion: "no-preference" }), { pg, ok, uno, dos, enlace } = m, lienzo = await pg.locator(".t3-lienzo").boundingBox();
    ok("la primera vez abre guiada, con la barra simple", await pg.locator(".gp-titulo").textContent() === "Barra Simple" && await pg.evaluate(() => location.hash) === "#guiado/SINGLE_BUS"); ok("el patio parte vacío, sin inspector ni biblioteca", (await m.datos()).equipos === 0 && !(await pg.locator("#panel-der").isVisible()) && !(await pg.locator(".palette-item").first().isVisible()));
    await uno.click(); await m.espera(900); let d = await m.datos(); ok("después de la malla se ven las fundaciones, y la barra translúcida", d.cimentado && d.fantasmas.join() === "BB-1" && d.equipos === 0, d);
    await uno.click(); await m.espera(900); d = await m.datos(); ok("ponerla la deja en el patio y ofrece la siguiente", d.equipos === 1 && d.fantasmas.join() === "DS-SRC", d); ok("dice para qué sirve, qué pasa si falta y dónde está escrito", /Para qué.*Si falta.*RPTD N°10, 5\.1\.4/s.test(await m.texto()), await m.texto());
    const antes = await m.fantasma("DS-SRC"); await m.arrastrar(antes, [antes[0] - 120, antes[1] + 30]); await m.quieta(); ok("arrastrar sobre ella mueve la cámara, no la pone", (await m.paso()).puestos === 1 && !cerca(await m.fantasma("DS-SRC"), antes, 30)); await pg.locator('[data-zoom="0"]').click(); await m.quieta();
    await pg.mouse.click(...await m.fantasma("DS-SRC")); await m.quieta(); ok("un clic en la pieza translúcida la pone", (await m.paso()).puestos === 2 && await m.estado("DS-SRC") === "OPEN", await m.paso());
    await pg.mouse.click(...await m.donde("DS-SRC")); await m.espera(300); ok("tocar una ya puesta dice para qué sirve, sin moverla", await m.titulo() === "Seccionador de barra" && await uno.textContent() === "Volver al paso"); await uno.click(); ok("y se vuelve al paso", await m.titulo() === "Interruptor");
    await pg.keyboard.press("Delete"); ok("Suprimir no borra nada", (await m.paso()).puestos === 2); await m.atras.click(); await m.espera(300); ok("Atrás la saca", (await m.paso()).puestos === 1); await enlace.click(); await m.espera(1200); ok("se puede completar la etapa de una vez", (await m.paso()).puestos === 9 && await m.titulo() === "Seccionador de barra", await m.paso());
    await m.ir("equipo", "DS-OUT2"); d = await m.datos(); ok("un paño repetido se muestra completo", await m.titulo() === "Salida al trafo 2" && d.fantasmas.length === 6, d); await dos.click(); await m.espera(300); ok("o pieza por pieza", (await m.datos()).fantasmas.join() === "DS-OUT2"); await m.atras.click(); await m.ir("equipo", "DS-OUT3"); await uno.click(); await m.espera(1000);
    let p = await m.paso(); ok("con todo puesto sigue la puesta en servicio", p.tipo === "opera" && p.puestos === 29, p); ok("y el patio está sin tensión", /Patio sin tensión/.test(await pg.locator("#status-topology-summary").textContent())); ok("las láminas salen recién ahora", await m.en((a) => a.guia.g.paso.tipo !== "equipo"));
    await uno.click(); await uno.click(); await uno.click(); await m.espera(900); p = await m.paso(); ok("toca el interruptor de la llegada", p.id === "CB-SRC", p); await m.acercar("DS-OUT1", 30); await pg.mouse.click(...await m.donde("DS-OUT1", "mando")); await m.espera(300); ok("tocar otro mando no lo opera, y dice cuál va", await m.estado("DS-OUT1") === "OPEN" && /Ese todavía no\. Ahora va «Interruptor llegada»/.test(await m.texto()), await m.texto());
    await m.acercar("CB-SRC", 30); await pg.mouse.click(...await m.donde("CB-SRC", "mando")); await m.espera(500); ok("el mando que toca sí, y la barra toma tensión", await m.estado("CB-SRC") === "CLOSED" && await m.en((a) => a.networkModel.lastTopologyAnalysis.energizedComponentIds.has("BB-1")));
    await m.ir("maniobra"); await uno.click(); await m.espera(300); ok("la maniobra cuenta quién se quedó sin servicio", /Se quedó sin servicio «Carga industrial 66 kV»/.test(await m.texto()), await m.texto()); await uno.click(); await uno.click(); await m.espera(700); ok("al final dice si resultó, con los números de lo armado", await m.titulo() === "La maniobra resultó" && /\d+ de 26.*MWh\/año.*US\$/s.test(await m.texto()), await m.texto());
    await dos.click(); await m.espera(900); ok("Ver los números abre confiabilidad y costos", await pg.locator("#reliability-panel-container").isVisible() && await m.estado("CB-OUT1") === "CLOSED"); await dos.click(); await m.espera(300); ok("y se pueden ocultar", !(await pg.locator("#panel-der").isVisible()) && await m.estado("CB-OUT1") === "OUT_OF_SERVICE"); await uno.click(); await m.espera(900); ok("y sigue la próxima topología", await pg.locator(".gp-titulo").textContent() === "Barra Principal y Transferencia" && await pg.evaluate(() => location.hash) === "#guiado/MAIN_TRANSFER" && !(await pg.locator("#panel-der").isVisible())); ok("la terminada lleva su visto en la lista", (await pg.locator('#quick-preset-select option[value="SINGLE_BUS"]').textContent()).startsWith("✓ "));
    await uno.click(); await uno.click(); await m.espera(300); await pg.goto(`${base}/SubstationTopologySim/index.html`); await pg.reload(); await pg.waitForFunction(() => window.__substationApp?.guia?.g); await m.espera(900); p = await m.paso(); ok("al volver sigue donde iba", p.n === 2 && p.puestos === 1 && (await m.datos()).equipos === 1 && lienzo.width > 800, p);
    await m.cerrar();
  },
  async guiaOmite() {
    const m = await guiado("guía, omitir", "MAIN_TRANSFER"), { pg, ok, uno, dos } = m; await m.ir("equipo", "DS-OUT1-L"); ok("se ofrece probar sin él", await dos.textContent() === "Probar sin él"); await dos.click(); await m.espera(300); ok("sigue con la próxima pieza", (await m.paso()).omitidas.join() === "DS-OUT1-L" && await m.titulo() === "Seccionador de transferencia");
    await m.ir("falta"); ok("antes de energizar muestra qué provoca", await m.titulo() === "Sin «Secc. salida 1»" && /un borne tiene tensión/.test(await m.texto()) && /Un borne vivo/.test(await pg.locator(".t3-rotulos .siguiente:not([hidden])").textContent()), await m.texto()); ok("con el patio en servicio", await m.en((a) => a.networkModel.lastTopologyAnalysis.unsuppliedLoads.length) === 0);
    await dos.click(); await m.espera(300); ok("se puede seguir así", (await m.paso()).tipo === "opera"); await m.ir("maniobra"); for (let i = 0; i < 4; i++) await uno.click(); await m.espera(300); ok("la maniobra se topa con lo que falta", /dejaste fuera «Secc\. salida 1»/.test(await m.texto()) && await uno.textContent() === "Ponerlo ahora", await m.texto());
    await dos.click(); await uno.click(); await m.espera(500); ok("y no resulta", await m.titulo() === "La maniobra no resultó" && /sigue con tensión por un lado/.test(await m.texto()), await m.texto()); await uno.click(); await m.espera(500); ok("se pone lo que falta y se repite", (await m.paso()).omitidas.length === 0 && (await m.paso()).tipo === "maniobra"); for (let i = 0; i < 6; i++) await uno.click(); await m.espera(300); ok("y ahora sí", await m.titulo() === "La maniobra resultó");
    await m.ir("equipo", "CB-OUT1"); await dos.click(); await m.ir("falta"); ok("sin interruptor no se puede seguir", await uno.textContent() === "Ponerlo ahora" && !(await dos.isVisible())); await uno.click(); await m.espera(300); ok("hay que ponerlo", (await m.paso()).omitidas.length === 0 && (await m.paso()).tipo === "opera");
    // De guiado a libre y de vuelta
    await pg.locator('[data-modo-ir="libre"]').click(); await m.espera(900); let d = await m.datos(); ok("en modo libre llega completa, con su biblioteca", d.equipos === 31 && await pg.locator(".palette-item").first().isVisible() && await pg.locator("#panel-der").isVisible() && await pg.evaluate(() => location.hash) === "#libre/MAIN_TRANSFER", d); await pg.locator('[data-modo-ir="guiado"]').click(); await m.espera(900); ok("y al volver el montaje sigue donde iba", (await m.paso()).tipo === "opera");
    await m.ir("equipo", "PR-OUT1"); await dos.click(); await m.ir("falta"); await dos.click(); await m.ir("maniobra"); for (let i = 0; i < 6; i++) await uno.click(); await m.espera(300); await m.enlace.click(); await m.espera(900); d = await m.datos(); ok("lo armado se puede abrir en modo libre, con lo que se dejó fuera", d.equipos === 30 && !(await m.en((a) => a.networkModel.components.has("PR-OUT1"))) && await m.estado("CB-OUT1") === "CLOSED", d);
    await pg.evaluate(() => { location.hash = "#guiado/GIS_COMPACT"; }); await m.espera(900); ok("la dirección lleva a una topología", await pg.locator(".gp-titulo").textContent() === "Subestación Encapsulada GIS (SF6)", await pg.locator(".gp-titulo").textContent());
    await m.cerrar();
  },
  async guardado() {
    // Quien ya tenía un proyecto guardado abre ahora en modo guiado: tiene que encontrarlo igual
    const m = await abrir("guardado"), { pg, ok } = m, avisos = []; pg.on("dialog", (d) => { avisos.push(d.message()); d.accept(); }); await m.en((a) => a.networkModel.removeComponent("LD-3")); await pg.locator("#btn-save-project").click(); await m.espera(200); ok("se guarda", avisos.length === 1 && /guardado/.test(avisos[0]), avisos);
    await pg.locator('[data-modo-ir="guiado"]').click(); await m.espera(400); ok("con un proyecto guardado, Cargar se ve también en la guía", await pg.locator("#btn-load-project").isVisible() && !(await pg.locator("#btn-save-project").isVisible())); await pg.locator("#btn-load-project").click(); await m.quieta();
    const d = await m.datos(); ok("y lo abre en modo libre, como se dejó", d.equipos === m.inicio.equipos - 1 && await pg.evaluate(() => location.hash) === "#libre/SINGLE_BUS" && await pg.locator("#panel-der").isVisible() && /cargado/.test(avisos[1]), [d, avisos]);
    await pg.evaluate(() => localStorage.removeItem("substation_sim_project")); await pg.locator('[data-modo-ir="guiado"]').click(); await m.espera(300); ok("sin nada guardado, no se ofrece", !(await pg.locator("#btn-load-project").isVisible())); await m.cerrar();
  },
  async guiaTeclado() {
    const m = await guiado("guía, teclado", "DUAL_RADIAL"), { pg, ok, uno } = m; await uno.focus(); await pg.keyboard.press("Enter"); await m.espera(200); ok("el botón conserva el foco entre pasos", await uno.evaluate((b) => b === document.activeElement)); for (let i = 0; i < 3; i++) await pg.keyboard.press("Enter"); await m.espera(300); ok("y con Enter se avanza", (await m.paso()).n === 4, await m.paso());
    await pg.locator(".t3-lienzo").focus(); await pg.keyboard.press("Enter"); await m.espera(300); ok("desde el patio, Enter hace el paso", (await m.paso()).n === 5); await pg.keyboard.press("ArrowRight"); ok("las flechas recorren lo que ya está puesto", Boolean(await m.elegido())); ok("el patio dice qué se puede hacer", /Enter haces el paso que sigue/.test(await pg.locator(".t3-lienzo").getAttribute("aria-label")));
    ok("la etapa en curso está marcada para el lector", await pg.locator('.gp-etapas [aria-current="step"]').count() === 1 && await pg.locator(".gp-barra").getAttribute("aria-valuenow") === "5"); ok("el texto del paso se anuncia", await pg.locator(".gt-texto").getAttribute("aria-live") === "polite"); await pg.locator(".gp-etapas button").first().click(); await m.espera(300); ok("una etapa lleva a su comienzo", (await m.paso()).n === 0); await m.cerrar();
  },
  async guiaPlano() {
    const m = await guiado("guía, plano 2D", "RING_BUS", {}, { preparar: (pg) => pg.addInitScript(() => localStorage.setItem("ea-vista", "2d")) }), { pg, ok, uno } = m, medio = async (s) => { const r = await pg.locator(s).first().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    await uno.click(); await m.espera(300); ok("la pieza que sigue se ve tenue en su lugar", await pg.locator(".fantasma").getAttribute("data-component-id") === "NODE-N" || await pg.locator(".fantasma").count() === 1); await pg.mouse.click(...await medio(".fantasma .component-selection-bbox")); await m.espera(300); ok("un clic la pone", (await m.paso()).puestos === 1, await m.paso()); await m.ir("opera"); const p = await m.paso(), en = () => m.en((a) => a.stateStore.viewport.x), x = await en(); ok("el equipo que toca está señalado", await pg.locator(".substation-component.siguiente").getAttribute("data-component-id") === p.id);
    await pg.mouse.dblclick(...await medio('[data-component-id="CB-RING-3"] .symbol-body')); await m.espera(200); ok("el doble clic no opera otro", await m.estado("CB-RING-3") === "OPEN"); const q = await medio('[data-component-id="CB-RING-1"] .symbol-body'); await m.arrastrar(q, [q[0] + 60, q[1] + 20]); ok("arrastrar mueve el plano, no el equipo", Math.abs(await en() - x - 60) < 3, [x, await en()]); await pg.keyboard.press("Delete"); ok("ni Suprimir borra", (await m.paso()).puestos === 38); await m.cerrar();
  },
  async guiaTelefono() {
    const m = await guiado("guía, teléfono", "SINGLE_BUS", { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }), { pg, ok, uno } = m, caja = (s) => pg.locator(s).boundingBox(); await uno.tap(); await m.espera(700);
    for (const [tipo, id] of [["equipo", "BB-1"], ["equipo", "PR-OUT1"], ["equipo", "DS-OUT2"], ["opera"], ["maniobra"], ["fin"]]) { await m.ir(tipo, id); const t = await caja(".guia-tarjeta"), l = await caja(".t3-lienzo"), b = await pg.locator(".guia-tarjeta button").evaluateAll((q) => q.filter((o) => o.offsetWidth).map((o) => { const r = o.getBoundingClientRect(); return [o.textContent, r.top, r.bottom, r.left, r.right]; })); ok(`${tipo} ${id || ""}: la tarjeta va bajo el patio y todo cabe`, l.y + l.height <= t.y + 1 && l.height > 200 && b.every(([, y0, y1, x0, x1]) => y1 <= 800 && x0 >= 0 && x1 <= 390 && y1 - y0 >= 30) && await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { t, l, b }); }
    await m.ir("equipo", "CB-SRC"); await pg.touchscreen.tap(...await m.fantasma("CB-SRC")); await m.espera(700); ok("un toque en la pieza la pone", Boolean(await m.en((a) => a.networkModel.components.has("CB-SRC")))); await pg.locator("#btn-panel-izq").tap(); await m.espera(400); ok("Etapas abre el recorrido", await pg.locator(".gp-etapas").isVisible() && await pg.locator("#btn-panel-izq").textContent() === "Etapas"); await pg.locator(".gp-etapas button").nth(3).tap(); await m.espera(500); ok("elegir una lleva ahí y cierra el panel", !(await pg.locator("#panel-izq").isVisible()) && (await m.paso()).id === "DS-OUT1", await m.paso()); await m.cerrar();
  },
  async sin3d() {
    const sinWebGL = (pg) => pg.addInitScript(() => { const pedir = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : pedir.call(this, t, ...r); }; }), aMedias = (pg) => pg.addInitScript(() => { WebGL2RenderingContext.prototype.getShaderPrecisionFormat = () => null; }), sola = (pg) => pg.route((u) => !u.pathname.startsWith("/SubstationTopologySim/"), (r) => r.abort());
    for (const [nombre, preparar] of [["sin WebGL", sinWebGL], ["WebGL a medias", aMedias], ["carpeta sola", sola]]) { const m = await abrir(nombre, {}, { preparar, sin3d: true }), { pg, ok } = m; ok("queda el plano 2D y no se ofrece el patio", await pg.locator(".canvas-viewport").isVisible() && !(await pg.locator("#btn-vista").isVisible()) && !(await pg.locator(".patio3d").count())); const n = await m.en((a) => a.networkModel.components.size); await pg.locator('.palette-item[data-component-type="FEEDER_LOAD"]').click(); ok("se puede seguir armando", await m.en((a) => a.networkModel.components.size) === n + 1);
      await pg.locator('[data-modo-ir="guiado"]').click(); await m.espera(300); for (let i = 0; i < 3; i++) await pg.locator(".gt-uno").click(); await m.espera(200); ok("y la guía funciona en el plano", await m.en((a) => a.networkModel.components.size) === 2 && await pg.locator(".fantasma").count() === 1); await m.cerrar(); }
  },
  async topologias() {
    const m = await abrir("topologías"), { pg, ok } = m, claves = await pg.locator("#quick-preset-select option").evaluateAll((l) => l.map((o) => o.value)); let mas = 0; ok("son 18", claves.length === 18);
    for (const k of claves) { await m.en((a, c) => a.presetsPanel.selectAndLoadPreset(c), k); await m.espera(); const d = await m.en((a) => { const r = document.querySelector(".t3-lienzo").getBoundingClientRect(), l = a.networkModel.getAllComponents(); return { ...a.patio.datos(), e: l.length, c: a.networkModel.getAllConnections().length, fuera: l.filter((q) => { const [x, y] = a.patio.donde(q.id); return x < r.left - 5 || x > r.right + 5 || y < r.top || y > r.bottom; }).map((q) => q.id) }; }); mas = Math.max(mas, d.llamadas); ok(k, d.equipos === d.e && d.ramas === d.c && !d.fuera.length && d.letreros > 0, d); }
    ok("ninguna pasa de 300 llamadas de dibujo", mas <= 300, mas);
    await m.cerrar();
  }
};

// Las 18 guiadas, de la malla a la maniobra, con los botones. En cada paso lo que sigue tiene que estar a la vista. Van en cuatro partes, una por navegador
const GUIAS = ["SINGLE_BUS", "MAIN_TRANSFER", "SECTIONALIZED_BUS", "DOUBLE_BUS_SINGLE_BREAKER", "DOUBLE_BUS_TRANSFER", "RING_BUS", "RING_BUS_6CB", "BREAKER_AND_A_HALF", "DOUBLE_BUS_DOUBLE_BREAKER", "H_SCHEME_BRIDGE", "LINE_BRIDGE", "DUAL_RADIAL", "OPEN_RING_DISTRIBUTION", "GIS_COMPACT", "SOLAR_PV_COLLECTOR", "WIND_FARM_EVACUATION", "HEAVY_INDUSTRIAL", "MISSION_CRITICAL_DATA_CENTER"];
[1, 2, 3, 4].forEach((parte) => { CASOS[`guias${parte}`] = async () => {
  const claves = GUIAS.filter((_, i) => i % 4 === parte - 1), m = await guiado("guías", claves[0], { viewport: { width: 1220, height: 600 } });
  for (const k of claves) {
    const r = await m.en(async (a, clave) => {
      a.cambiarModo("guiado", clave); const { g } = a.guia, b = document.querySelector(".gt-uno"), t = document.querySelector(".guia-tarjeta"), l = document.querySelector(".t3-lienzo").getBoundingClientRect(), cuadro = () => new Promise((s) => requestAnimationFrame(() => requestAnimationFrame(s))), fuera = []; let n = 0, llamadas = 0;
      while (!g.terminado && n++ < 200) {
        const antes = g.n; if (b.dataset.hace === "todo") document.querySelector(".gt-dos").click(); b.click(); await cuadro(); if (g.n === antes) return { traba: g.paso };
        llamadas = Math.max(llamadas, a.patio.datos().llamadas); const q = g.paso; if (!q.id || g.equipo(q.id).type === "BUSBAR") continue; // de una barra larga se ve solo el tramo del paño
        const [x, y] = q.tipo === "equipo" ? a.patio.fantasma(q.id) : a.patio.donde(q.id); if (x < l.left || x > t.getBoundingClientRect().left || y < l.top || y > l.bottom) fuera.push(q.id);
      }
      return { titulo: document.querySelector(".guia-tarjeta h2").textContent, fuera, llamadas, pasos: g.total };
    }, k);
    m.ok(`${k} se monta, todo a la vista, y su maniobra resulta`, r.titulo === "La maniobra resultó" && !r.fuera.length && r.llamadas <= 300, r);
  }
  m.ok(`son 18 (parte ${parte})`, await m.pg.locator("#quick-preset-select option").count() === GUIAS.length); await m.cerrar();
}; });

(async () => {
  const servidor = http.createServer((q, r) => { const f = path.join(__dirname, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(__dirname + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
  await new Promise((s) => servidor.listen(0, "127.0.0.1", s)); base = `http://127.0.0.1:${servidor.address().port}`;
  const pedidos = process.argv.slice(2), cola = Object.keys(CASOS).filter((k) => !pedidos.length || pedidos.includes(k));
  await Promise.all([0, 1, 2, 3].map(async () => { while (cola.length) { const k = cola.shift(); try { await CASOS[k](); } catch (e) { comprobar(k, "termina", false, e.message.split("\n")[0]); } } }));
  servidor.close();
  await Promise.all(abiertos.map((b) => b.close()));
  console.log(lineas.sort().join("\n")); console.log(fallas ? `\n${fallas} con problemas` : `\n${lineas.length} comprobaciones, todo bien`); process.exit(fallas ? 1 : 0);
})();
