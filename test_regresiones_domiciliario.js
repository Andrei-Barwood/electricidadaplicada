// Regresiones del simulador domiciliario: interacción real (ratón, botones) y reglas de norma.
// Uso: node test_regresiones_domiciliario.js
const fs = require("fs");

global.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
global.random = () => 0.5;
global.sin = Math.sin;
Object.assign(global, {
  TWO_PI: Math.PI * 2, PI: Math.PI, frameCount: 0, mouseX: 0, mouseY: 0, width: 1340, height: 680,
  CENTER: "center", LEFT: "left", RIGHT: "right", TOP: "top", ROUND: "round", CORNER: "corner",
  BOLD: "bold", NORMAL: "normal", mouseButton: "left",
});
["push", "pop", "stroke", "strokeWeight", "fill", "circle", "noStroke", "textSize", "textAlign", "text", "noFill",
  "strokeCap", "bezier", "rectMode", "rect", "line", "arc", "background", "textStyle", "triangle", "translate",
  "pixelDensity", "textFont"].forEach((name) => { global[name] = () => {}; });
global.resizeCanvas = (w, h) => { global.width = w; global.height = h; };
global.createCanvas = () => ({ parent() {}, elt: { style: {}, setAttribute() {} } });

const handlers = {};
const elements = {};
function element(sel) {
  if (!elements[sel]) {
    elements[sel] = {
      textContent: "", style: {}, dataset: { tier: "basico", tierLabel: "Básico", index: "1", blurb: "" },
      classList: { toggle() {}, add() {}, remove() {} }, options: [], value: "dormitorio-912",
      selectedOptions: [{ dataset: { tier: "basico", tierLabel: "Básico", index: "1" } }],
      setAttribute() {}, appendChild() {}, closest: () => element("card"),
      addEventListener: (type, fn) => { handlers[`${sel}:${type}`] = fn; },
    };
  }
  return elements[sel];
}
global.window = { addEventListener: (type, fn) => { (handlers[`window:${type}`] ||= []).push(fn); } };
global.getComputedStyle = () => ({ getPropertyValue: (name) => name });
global.document = {
  querySelector: element, querySelectorAll: () => [], getElementById: element,
  documentElement: { getAttribute: () => "night", setAttribute() {} },
  createElement: () => element("new"), createTextNode: (t) => t, addEventListener() {},
};

const source = fs.readFileSync("sketch.js", "utf8") + `
window.__t = { setup, mouseReleased, mouseDragged, syncColors, COLORS,
  wires: () => wires, comp: (id) => components.find((c) => c.id === id), node: (id) => nodes.find((n) => n.id === id),
  level: () => activeLevel, tool: (t) => { selectedWireType = t; }, LEVELS };`;
const error = console.error;
console.error = () => {};
eval(source);
const sim = window.__sim;
const t = window.__t;
t.setup();
console.error = error;

let failed = 0;
function check(name, ok) {
  console.log(`${ok ? "✓" : "✗"} ${name}`);
  if (!ok) failed++;
}
function start(id) { sim.loadLevel(id); sim.acceptWelcomeModal(); t.tool("fase"); }
function move(x, y) { global.mouseX = x; global.mouseY = y; }
function down(x, y) { move(x, y); sim.mousePressed(); }
function drag(x, y) { move(x, y); t.mouseDragged(); }
function up() { t.mouseReleased(); }
function cable(a, b) {
  const [from, to] = [t.node(a), t.node(b)];
  down(from.x, from.y); drag(to.x, to.y); up();
}
const undo = () => handlers["#undo-wire:click"]();
const state = () => sim.analizarCircuito();
// Tiende cada conductor con su color, como pide el RIC N°04, 5.32, salvo que la prueba diga otro
const colorDe = (a, b) => { const l = [a, b].join(" "); return /-pe\d?\b/.test(l) ? "tierra" : /neutral|red-n|bar-n|-ni\b|-no\b/.test(l) ? "neutro" : "fase"; };
const une = (a, b, tipo = colorDe(a, b)) => sim.connect(a, b, tipo);

// --- Interacción ---
start("dormitorio-912");
let sw = t.comp("sw");
down(sw.x, sw.y); drag(sw.x + 60, sw.y + 40); up();
check("Arrastrar un mando no lo conmuta", sw.closed === false && sw.x > 440);
down(sw.x, sw.y); up();
check("Un clic en el mando sí lo conmuta", sw.closed === true);
down(sw.x, sw.y); drag(5000, 5000); up();
check("Un componente no puede salir del lienzo", sw.x <= width && sw.y <= height);
const tm = t.level().tm;
down(tm.x, tm.y); drag(900, 600); up();
check("Las protecciones no salen del tablero", tm.x < 180);

start("dormitorio-912");
let n = t.wires().length;
cable("phase", "sw-a"); cable("phase", "sw-a"); cable("sw-a", "phase");
check("Repetir un cable no lo duplica", t.wires().length === n + 1);
for (let i = 0; i < 10; i++) undo();
check("Deshacer no desarma el cableado del tablero", t.wires().length === n);
cable("phase", "sw-a"); t.tool("eraser");
let a = t.node("sw-a"); down(a.x, a.y); up();
check("El borrador quita el cable", t.wires().length === n);
undo();
check("Deshacer recupera un cable borrado", t.wires().length === n + 1);
handlers["#clear-wires:click"](); undo();
check("Deshacer recupera lo quitado con Limpiar todo", t.wires().length === n + 1);
t.tool("eraser"); a = t.node("tda-tm-in"); down(a.x, a.y); up();
handlers["#clear-wires:click"]();
check("Limpiar todo repone el cableado interno del tablero", t.wires().length === n);

start("dormitorio-912");
sim.connect("phase", "lamp-out");
let gaps = 0;
const w = t.wires().at(-1);
for (let k = 0.1; k < 0.9; k += 0.005) {
  const dx = w.to.x - w.from.x, dy = w.to.y - w.from.y, d = Math.hypot(dx, dy);
  let nx = -dy / d, ny = dx / d; if (ny < 0) { nx = -nx; ny = -ny; }
  const sag = Math.max(20, Math.min(60, d * 0.12 + w.hash * 6)), u = 1 - k;
  const bx = (p0, p1, p2, p3) => u ** 3 * p0 + 3 * u * u * k * p1 + 3 * u * k * k * p2 + k ** 3 * p3;
  const x = bx(w.from.x, w.from.x + dx * .3 + nx * sag, w.from.x + dx * .7 + nx * sag, w.to.x);
  const y = bx(w.from.y, w.from.y + dy * .3 + ny * sag, w.from.y + dy * .7 + ny * sag, w.to.y);
  if (!w.isHovered(x, y)) gaps++;
}
check("El borrador detecta un cable largo en todo su trazo", gaps === 0);

start("enchufe-10");
const n1 = t.node("phase");
t.tool("eraser"); t.tool("fase");
n = t.wires().length;
down(n1.x, n1.y - 13); { const s = t.node("sock-in"); drag(s.x, s.y); } up();
check("El cable nace del borne más cercano al clic", t.wires().at(-1).from.id === "phase");

start("dormitorio-912");
sw = t.comp("sw"); global.mouseButton = "right"; down(sw.x, sw.y); up(); global.mouseButton = "left";
check("El botón derecho no acciona mandos", sw.closed === false);

// --- Botones del tablero ---
start("dormitorio-912");
handlers["#toggle-load-table:click"]();
check("Cuadro de Cargas puede ocultarse", !sim.dockedLoadTable() && !sim.showWelcomeModal());
handlers["#toggle-load-table:click"]();
check("Cuadro de Cargas vuelve a mostrarse", sim.dockedLoadTable() && !sim.showWelcomeModal());

start("dormitorio-912");
une("phase", "neutral");
sim.autoWireBoard(true);
check("Cablear Tablero resuelve aunque hubiera un corto previo", state().complete && !state().short);

// --- Timbres ---
start("timbre");
une("phase", "btn-a"); une("btn-b", "bell-in"); une("bell-out", "neutral");
check("Timbre bien cableado: conforme", state().complete);
check("Timbre no suena sin pulsar", t.comp("bell").on === false);
const btn = t.comp("btn");
down(btn.x, btn.y);
check("Timbre suena al pulsar", t.comp("bell").on === true);
up();
check("Timbre calla al soltar", t.comp("bell").on === false);
start("timbre"); sim.autoWireBoard(true);
check("Cablear Tablero no deja el pulsador pegado", t.comp("btn").closed === false && state().complete);
check("Los pulsadores muestran su rótulo", (start("basico-timbre-doble"), t.comp("p1").label === "P1" && t.comp("p2").label === "P2"));
check("Los cruces muestran su rótulo", (start("avanzado-tres-accesos-2"), t.comp("c").label === "E2"));

// --- Norma ---
start("dormitorio-912");
une("tda-red-l", "sw-a"); une("sw-b", "lamp-in"); une("lamp-out", "neutral"); sim.setClosed("sw", true);
check("Tomar fase antes del automático no es conforme", !state().complete);
start("dormitorio-912");
une("phase", "sw-a"); une("sw-b", "lamp-in"); une("lamp-out", "tda-red-n"); sim.setClosed("sw", true);
check("Neutro tomado antes del diferencial no es conforme", !state().complete);
start("timbre");
une("tda-red-l", "btn-a"); une("btn-b", "bell-in"); une("bell-out", "neutral");
check("Timbre sin automático no es conforme", !state().complete);

start("enchufe-10");
une("neutral", "sock-in"); une("phase", "sock-out"); une("tda-bar-pe1", "sock-pe", "tierra");
check("Enchufe con polaridad invertida no es conforme", !state().complete && /polaridad/i.test(state().help));

for (const id of ["lavadora", "bano-bipolar"]) {
  start(id);
  const load = t.level().rules[0].ref;
  une("phase", load.input.id); une(load.output.id, "neutral");
  if (load.earth) une("tda-bar-pe1", load.earth.id, "tierra");
  check(`${id}: saltarse el bipolar no es conforme`, !state().complete);
  sim.setClosed("bip", true);
  check(`${id}: ni con el bipolar cerrado y suelto`, !state().complete);
}
start("cocina");
sim.autoWireBoard(true);
check("cocina: el enchufe directo sigue permitido", state().complete);

start("pieza");
une("phase", "sock-in"); une("sock-out", "neutral");
une("tda-bar-pe1", "sw-a", "tierra"); une("sw-b", "sock-pe", "tierra"); sim.setClosed("sw", true);
check("La tierra PE no puede pasar por un interruptor", !state().loads[1].ok);

const before = failed;
for (const level of t.LEVELS) {
  sim.loadLevel(level.id);
  // Un enchufe de 10 A no puede ir tras un automático de 16 A (RIC N°10, 5.1.2.9)
  const sockets = t.level().rules.filter((r) => r.ref.kind === "socket"), diez = /enchufes? 10 A/i.test(`${level.parts} ${sockets.map((r) => r.ref.label)}`);
  if (t.level().tm.rating !== (sockets.length && !diez ? "16A" : "10A")) check(`${level.id}: automático del TDA acorde a las cargas`, false);
  if (sockets.length && !sim.calcCuadroCargas().circuits.at(-1).breaker.includes(t.level().tm.rating)) check(`${level.id}: el cuadro dice el mismo automático que el tablero`, false);
  sim.autoWireBoard(true);
  if (!state().complete) check(`${level.id}: solución automática conforme`, false);
}
check("Los 72 niveles: automático acorde y solución conforme", failed === before && t.LEVELS.length === 72);

// --- Conmutadas y cortos latentes ---
for (const [name, id, list] of [
  ["Conmutada con un solo viajero no es conforme", "escalera-924", [["phase", "s1-c"], ["s1-a", "s2-a"], ["s2-c", "lamp-in"], ["lamp-out", "neutral"]]],
  ["Corto en otra posición no es conforme", "escalera-924", [["phase", "s1-c"], ["s1-a", "s2-a"], ["s1-b", "s2-b"], ["s2-c", "lamp-in"], ["lamp-out", "neutral"], ["s1-b", "neutral"]]],
]) {
  start(id);
  list.forEach((pair) => une(...pair));
  check(name, !state().complete);
}
check("El corto latente se informa como tal", state().title === "Cortocircuito Latente");

// --- Ejercicios de diagnóstico: falla puesta, sin conforme, y reparable con el cambio mínimo ---
const repairs = {
  "basico-diag-912": { cut: [["phase", "l1-in"]], close: ["sw"] },
  "basico-diag-corto": { cut: [["phase", "s1-out"]] },
  "medio-diag-915": { cut: [["dbl-2", "dbl-1"]], keys: ["1", "2"] },
  "medio-falso-cont": { add: [["l2-out", "neutral"]], keys: ["1", "2"] },
  "avanzado-diag-924": { cut: [["s1-b", "neutral"]] },
  "avanzado-diag-924-falso": { add: [["s1-b", "s2-b"]] },
  "avanzado-diag-cruce": { cut: [["s1-a", "c1-b1"]] },
  "taller-diag-corto": { cut: [["bg-b", "e1-out"]], close: ["bg"] },
  "taller-diag-retorno": { cut: [["c1-a", "c2-c"], ["c2-a", "l1-in"]], add: [["c1-a", "c2-a"], ["c2-c", "l1-in"]], close: ["bg"] },
};
check("Todo «Diagnóstico» trae falla", t.LEVELS.every((l) => l.headline.startsWith("Diagnóstico") === Boolean(l.fault)
  && Boolean(l.fault) === Boolean(repairs[l.id])));
for (const [id, fix] of Object.entries(repairs)) {
  sim.loadLevel(id);
  check(`${id}: abre con la ventana de bienvenida`, sim.showWelcomeModal() && !sim.dockedLoadTable());
  start(id);
  const level = t.LEVELS.find((l) => l.id === id);
  const operate = () => {
    (fix.close || []).forEach((c) => sim.setClosed(c, true));
    (fix.keys || []).forEach((k) => sim.setKey("dbl", k, true));
    sim.setClosed("tda-tm", true);
  };
  const initial = state();
  check(`${id}: carga con falla, sin corto a la vista y con el síntoma`,
    t.wires().length === 5 + level.fault.wires.length && !initial.short && !initial.complete && initial.help === level.fault.symptom);
  undo();
  check(`${id}: Deshacer no quita la falla`, t.wires().length === 5 + level.fault.wires.length);
  operate();
  check(`${id}: sin reparar no es conforme`, !state().complete && (!level.fault.tripped || state().short));
  start(id);
  (fix.cut || []).forEach(([x, y]) => {
    const i = t.wires().findIndex((wire) => wire.from.id === x && wire.to.id === y);
    t.wires().splice(i, 1);
  });
  (fix.add || []).forEach((pair) => une(...pair));
  operate();
  check(`${id}: reparado es conforme`, state().complete);
}

// --- Aspecto ---
t.syncColors();
check("Los mandos usan el color de mando, no el del panel", t.COLORS.switch === "--cyan");
check("El neutro sigue al tema (visible de día)", t.COLORS.neutro === "--white-wire");

// Solo se anima el cable que de verdad tiene fase
start("dos-dormitorios");
une("phase", "sw1-a"); une("sw1-b", "l1-in"); une("l1-out", "neutral"); une("sw2-b", "l2-in");
sim.setClosed("sw1", true);
{
  const proto = Object.getPrototypeOf(t.wires()[0]);
  const original = proto.draw;
  const seen = {};
  proto.draw = function (live) { seen[this.from.id] = live; };
  sim.draw();
  proto.draw = original;
  check("No se anima un retorno sin tensión", seen["sw1-b"] === true && seen["sw2-b"] === false);
}

console.log(failed ? `\n${failed} regresiones` : "\n>>> Sin regresiones");
process.exit(failed ? 1 : 0);
