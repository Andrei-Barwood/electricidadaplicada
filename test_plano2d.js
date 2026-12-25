// Prueba qué borne se elige al tocar el plano 2D con el dedo. Uso: node test_plano2d.js
const assert = require("assert"), { borneEn, LEGIBLE } = require("./plano2d.js"), b = (x, y, id, m = 24) => ({ x, y, id, radius: 13, isHovered: (p, q) => Math.hypot(p - x, q - y) <= m }), id = (r) => r && r.id, l = [b(100, 100, "a"), b(136, 100, "b")];
assert.strictEqual(id(borneEn(100, 100, 1, l, false)), "a"); assert.strictEqual(id(borneEn(120, 100, 1, l, false)), "b"); // gana el más cercano
assert.strictEqual(id(borneEn(76, 100, 1, l, false)), "a"); assert.strictEqual(borneEn(75, 100, 1, l, false), null); // a escala 1, el margen de siempre
// A escala chica el toque mantiene 22 px de pantalla: 22 / 0,4 = 55 del plano
assert.strictEqual(id(borneEn(46, 100, 0.4, l, false)), "a"); assert.strictEqual(borneEn(44, 100, 0.4, l, false), null);
// Sobre un aparato el margen baja a 15 px, y queda libre para accionarlo
assert.strictEqual(borneEn(60, 100, 0.4, l, { x: 0, y: 100 }), null); assert.strictEqual(id(borneEn(64, 100, 0.4, l, { x: 0, y: 100 })), "a");
// Pulsador industrial: bornes a 20 del centro. El botón se presiona y los bornes se siguen eligiendo
{ const c = { x: 0, y: 0 }, p = [b(-20, 0, "1", 19), b(20, 0, "2", 19)]; [0.33, 0.85, 1].forEach((s) => { assert.strictEqual(borneEn(2, 1, s, p, c), null); assert.strictEqual(id(borneEn(18, 1, s, p, c)), "2"); }); }
assert.strictEqual(borneEn(0, 0, 1, [], false), null); assert(LEGIBLE * 13 * 2 >= 22); console.log("Plano 2D: todo correcto.");
