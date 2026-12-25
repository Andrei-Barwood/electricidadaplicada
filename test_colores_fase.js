// Prueba los colores de fase del simulador industrial (RIC N°04, 5.32). Uso: node test_colores_fase.js
const assert = require("assert"), fs = require("fs"), vm = require("vm"), leer = (f) => fs.readFileSync(f, "utf8");
const nada = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : k === "forEach" ? () => {} : nada), apply: () => nada, set: () => true });
const c = vm.createContext({ console, document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} }, window: nada, location: { hash: "" }, getComputedStyle: () => nada });
vm.runInContext(leer("industrial.js"), c); const v = (x) => vm.runInContext(x, c), azul = "#6D78DB", negro = "#15151d", rojo = "#ED4329";
v('activeLevel = { id: "arranque-directo" }'); assert.deepStrictEqual(["L1", "L2", "L3"].map((f) => v(`colorFase("${f}")`)), [azul, negro, rojo]);
v('activeLevel = { id: "plc-escuela" }'); assert.strictEqual(v('colorFase("L1")'), rojo); assert.notStrictEqual(v('colorFase("L3")'), rojo); // corriente continua: positivo en rojo
// Los botones y el tablero 3D parten con los mismos tonos
const html = leer("industrial.html"), t3 = leer("tablero3d.js").split("INDUSTRIAL\n")[1].split("\n")[0];
[["L1", azul], ["L2", negro], ["L3", rojo]].forEach(([f, color]) => { assert(new RegExp(`data-wire-type="${f}"[^>]*><i class="swatch" style="background:${color};"`).test(html), `botón ${f}`); assert(t3.includes(`${f}: ["${color}"`), `3D ${f}`); });
console.log("Colores de fase: todo correcto.");
