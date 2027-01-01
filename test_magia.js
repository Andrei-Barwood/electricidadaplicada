// La sección Magia: los 56 tutoriales y el taller abren sin errores, cada medidor parte de lo que marca su control, y los números
// de los juegos cumplen lo que enseña su texto. Corre con un p5 de mentira que anota lo que se escribe. Necesita jsdom. Uso: node test_magia.js
const assert = require("assert"), fs = require("fs"), { JSDOM } = require("jsdom");
const pagina = (q) => {
  const w = new JSDOM('<!doctype html><div id="panel-magia"><div id="mg-view"></div></div>', { url: `http://localhost/?mg=${q}`, runScripts: "outside-only" }).window, dicho = []; let p = null;
  const cadena = new Proxy(() => cadena, { get: () => cadena }), tinta = new Proxy({}, { get: () => () => cadena, set: () => true }); // lo que se dibuja no importa
  w.p5 = function (f) { p = this.p = new Proxy({ mouseX: 0, mouseY: 0, drawingContext: tinta, text: (s) => { dicho.push(String(s)); }, textWidth: (s) => String(s).length * 6, random: (a = 1, b) => (b === undefined ? a / 2 : (a + b) / 2) }, { get: (o, k) => (k in o ? o[k] : /^[A-Z_0-9]+$/.test(String(k)) ? k : () => cadena), set: (o, k, v) => { o[k] = v; return true; } }); f(p); p.setup(); this.loop = this.noLoop = this.remove = () => {}; };
  ["magia/floors.js", "magia/magia.js"].forEach((a) => w.eval(fs.readFileSync(`${__dirname}/${a}`, "utf8"))); w.EA_MAGIA.show(); const $ = (s) => w.document.querySelector(s);
  const mira = (n = 2) => { for (let i = 0; i < n; i++) { dicho.length = 0; p.draw(); } return [...new Set(dicho)]; }, sigue = (n = 1) => { for (let i = 0; i < n; i++) $("#mg-next").click(); };
  const num = (r, l = mira()) => { const t = l.find((x) => r.test(x)); assert(t, `${q}: no se lee ${r} en ${JSON.stringify(l)}`); return Number(t.match(/(-?[\d.]+)$/)[1]); };
  // Toca un punto del lienzo, o lleva un control a un valor: el control está a la altura de su letrero
  const toca = (x, y) => { p.mouseX = x; p.mouseY = y; p.mousePressed(); p.mouseReleased(); };
  return { w, $, mira, sigue, num, toca };
};
const cerca = (a, b, t, que) => assert(Math.abs(a - b) <= t, `${que}: ${a}, se esperaba ${b}`);

// Todo abre, en cada fase, con su pregunta al final
let fases = 0; const T = pagina("1").w, PISOS = T.MAGIA_FLOORS; assert.strictEqual(PISOS.length, 14);
[...PISOS.flatMap((f) => f.tuts.map((t, i) => [`${f.n}.${i + 1}`, t])), ["v", T.MAGIA_VAELITHOR_TUTS[0]]].forEach(([q, t]) => {
  const j = pagina(q); t.say.forEach((s, i) => { assert.strictEqual(j.$("#mg-say").textContent, s, `${q}, fase ${i + 1}`); const l = j.mira(3); assert(!l.some((x) => /NaN|undefined|Infinity/.test(x)), `${q}, fase ${i + 1}: ${l}`); fases++; j.sigue(); });
  assert.strictEqual(j.$("#mg-qtext").textContent, t.q.text, `${q}: falta la pregunta`); assert(t.q.opts[t.q.ok] && new Set(t.q.opts).size === t.q.opts.length, `${q}: opciones`); j.$(`[data-opt="${t.q.ok}"]`).click(); assert.strictEqual(j.$("#mg-fb").textContent, t.q.good);
});

// Al abrir, el cálculo usa lo que marcan los controles
let j = pagina("4.2"); assert.strictEqual(j.num(/^Potencia P/), 2.25, "1,5 V por 1,5 A"); j = pagina("8.3"); assert.strictEqual(j.num(/^Corriente neta/), 2.5, "4 A menos 1,5 A"); j = pagina("5.3"); cerca(j.num(/^Tajada/), 5 / 9, 0.01, "divisor 1, 3 y 5"); j = pagina("7.3"); assert.strictEqual(j.num(/^Voltaje en el grifo/), 0.5);
j = pagina("3.4"); j.sigue(3); assert(j.mira().includes("varistor vigilando (cerrado)"), "con tensión normal el varistor no conduce"); j.toca(400 + 480 * 0.9, 180); assert(j.mira().some((x) => /BOCA ABIERTA/.test(x)), "sobre el umbral conduce");
j = pagina("14.4"); assert(j.mira().some((x) => x === "Z = 127 + j127 (180∠45°)"), j.mira().join()); j = pagina("11.4"); assert.strictEqual(j.num(/^Magnetismo guardado/), 0, "sin imantar");

// R = ρ·L/A: R y 1/R son inversos, y el doble de largo cansa el doble
j = pagina("3.1"); const R0 = j.num(/Resistencia R\)/); cerca(R0 * j.num(/^Facilidad/), 1, 0.02, "R por 1/R"); j.toca(80 + 220, 80); cerca(j.num(/Resistencia R\)/), 2 * R0, 0.02, "el doble de largo"); cerca(j.num(/Resistencia R\)/) * j.num(/^Facilidad/), 1, 0.02, "R por 1/R");
// Calibre AWG: cada tres números, la mitad del área; el 10 tiene 5,26 mm²
j = pagina("3.2"); const arco = (i) => { j.toca(640 + 32 + i * 24 - 8, 370); j.mira(1); const l = j.mira(1); return [j.num(/^Número AWG/, l), j.num(/^Hueco del túnel/, l)]; }, grueso = arco(7), fino = arco(4); assert.deepStrictEqual([grueso[0], fino[0]], [10, 13]); cerca(grueso[1], 5.26, 0.01, "AWG 10"); cerca(grueso[1] / fino[1], 2, 0.02, "tres números más, la mitad");
// Puente de Wheatstone: en equilibrio, R1 · R4 = R2 · R3
const puente = (f) => { const k = pagina("8.4"); k.sigue(f); const l = k.mira(), r = [1, 2, 3, 4].map((i) => Number(l.find((x) => x.startsWith(`R${i} = `)).split(" ")[2])); return { igual: r[0] * r[3] === r[1] * r[2], I: k.num(/^Corriente por el puente/, l) }; }; assert.deepStrictEqual(puente(0), { igual: false, I: 0.8 }); [1, 2, 3].forEach((f) => assert.deepStrictEqual(puente(f), { igual: true, I: 0 }, `puente, fase ${f + 1}`));
// Quién adelanta: en el ovillo, la tensión; en el cubo, la corriente
const dice = (id) => PISOS.flatMap((f) => f.tuts).find((t) => t.id === id).say.join(" "); assert(/desfile adelanta al empujón, el cubo/.test(dice("13.2")) && /retrasa: el ovillo/.test(dice("13.2")) && /Ovillo\. El empujón adelanta/.test(dice("14.2")) && /Cubo\. El desfile adelanta/.test(dice("14.2")));
console.log(`Magia: ${PISOS.length} pisos, ${fases} fases abiertas y los números de sus juegos, correctos.`);
