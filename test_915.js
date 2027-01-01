const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

global.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
global.random = () => 0.5;
global.TWO_PI = Math.PI * 2;
global.PI = Math.PI;
global.frameCount = 0;
global.sin = Math.sin;
global.mouseX = 0;
global.mouseY = 0;
global.width = 1000;
global.height = 1000;
global.push = () => {};
global.pop = () => {};
global.stroke = () => {};
global.strokeWeight = () => {};
global.fill = () => {};
global.circle = () => {};
global.noStroke = () => {};
global.textSize = () => {};
global.textAlign = () => {};
global.text = () => {};
global.CENTER = 'center';
global.LEFT = 'left';
global.RIGHT = 'right';
global.noFill = () => {};
global.strokeCap = () => {};
global.ROUND = 'round';
global.bezier = () => {};
global.rectMode = () => {};
global.rect = () => {};
global.line = () => {};
global.arc = () => {};
global.CORNER = 'corner';
global.background = () => {};

global.window = { addEventListener: () => {} };
global.getComputedStyle = () => ({ getPropertyValue: () => '#000' });
const dummyElem = {
  textContent: '',
  style: {},
  classList: { toggle: () => {}, add: () => {}, remove: () => {} },
  dataset: { tier: 'medio', tierLabel: 'Medio', index: '17', blurb: '' },
  setAttribute: () => {},
  addEventListener: () => {},
  closest: () => dummyElem,
  appendChild: () => {},
  selectedOptions: [{ dataset: { tier: 'medio', tierLabel: 'Medio', index: '17' } }],
  options: []
};
global.document = {
  querySelector: () => dummyElem,
  querySelectorAll: () => [dummyElem],
  getElementById: () => dummyElem,
  documentElement: { getAttribute: () => 'night', setAttribute: () => {} },
  createElement: () => dummyElem,
  createTextNode: (t) => ({ textContent: t }),
  addEventListener: () => {}
};

const sketchCode = fs.readFileSync('sketch.js', 'utf8');
vm.runInThisContext(sketchCode);

const sim = window.__sim;

sim.loadLevel("dormitorio-915");

sim.connect("phase", "dbl-c");
sim.connect("dbl-1", "l1-in");
sim.connect("l1-out", "neutral", "neutro");
sim.connect("dbl-2", "l2-in");
sim.connect("l2-out", "neutral", "neutro");

// Se presiona cada tecla a la altura de su propio borne, como con el mouse
const dbl = components.find(c => c.id === "dbl");
const presionar = (tecla) => dbl.onPress(dbl.x, dbl.keys[tecla].node.y);
const estado = () => `${Number(dbl.keys["1"].closed)}${Number(dbl.keys["2"].closed)}`;

assert.strictEqual(estado(), "00", "El 9/15 parte con las dos teclas abiertas");
assert.strictEqual(Boolean(sim.analizarCircuito().complete), false, "Sin presionar teclas la obra no está completa");

presionar("1");
assert.strictEqual(estado(), "10", "La tecla 1 no debe mover la tecla 2");
assert.strictEqual(Boolean(sim.analizarCircuito().complete), false, "Con una sola tecla la obra no está completa");

presionar("2");
assert.strictEqual(estado(), "11", "La tecla 2 no debe mover la tecla 1");
assert.strictEqual(Boolean(sim.analizarCircuito().complete), true, "Con las dos teclas cerradas la obra queda completa");

console.log("✓ Dormitorio 9/15: cada tecla actúa por separado y la obra se completa.");
