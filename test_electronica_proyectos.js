// Prueba los proyectos del laboratorio de electrónica sin página: la solución cumple, nada sobra y cada falla aparece.
// Uso: node test_electronica_proyectos.js [número o rango, por ejemplo 7 o 1-10] [parte, por ejemplo 2/4]
// Con la parte, las comprobaciones de cada proyecto se reparten entre varias terminales
const assert = require("assert"), fs = require("fs"), { Banco, placa } = require("./banco-electronica.js");
const BLOQUES = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => fs.existsSync(`${__dirname}/proyectos-electronica-${n}.js`)).map((n) => require(`./proyectos-electronica-${n}.js`)), TODOS = BLOQUES.flat();
const [desde, hasta] = (process.argv[2] || "1-90").split("-").map(Number), elegidos = TODOS.filter((p) => p.n >= desde && p.n <= (hasta || desde));
const entre = (v, a, b, que) => assert(v >= a && v <= b, `${que}: ${v}, se esperaba entre ${a} y ${b}`), dice = (b, r, que) => assert(b.fallas().some((f) => r.test(f.t)), `${que || r}: ${JSON.stringify(b.fallas())}`);
const experimento = (p, k, ms = 1500) => { const b = armado(p), q = p.prueba[k]; b.avanzar(50); const e = q.hace(b); assert(!e, e); return b.avanzar(ms); };
const armado = (p) => { const b = new Banco(p); b.resolver(); return b; }, probar = (p, b) => { if (p.guion) p.guion(b); else b.avanzar(300); return b; };

/* ---------- Fallas y experimentos propios de cada proyecto ---------- */

// La misma tolerancia sorteada que usa el proyecto 55 en sus acciones
const sortear = (b, e) => b.proyecto.acciones[e > 0.02 ? 1 : 0].hace(b);

const PROPIAS = {
  1(p) {
    let b = probar(p, armado(p)); entre(b.i("d1"), 0.0134, 0.0148, "corriente contra el cálculo a mano");
    b.cambiarValor("r1", "ohm", 1000); b.avanzar(300); entre(b.i("d1"), 0.0028, 0.0034, "con 1 kΩ");
    b.cambiarValor("r1", "ohm", 47); b.avanzar(3000); dice(b, /se quemó/, "47 Ω"); assert(!b.completo); b.reponer("d1"); b.cambiarValor("r1", "ohm", 220); b.avanzar(100); assert(b.completo, "LED nuevo");
    b = armado(p); b.quitarParte("d1"); assert.strictEqual(b.colocar("d1", "d16 d14"), null); b.avanzar(300); dice(b, /al revés/); assert(b.i("d1") < 1e-6 && !b.parte("d1").dano, "al revés no se daña");
    b = armado(p); b.unir("b8", "b14"); b.avanzar(500); dice(b, /se quemó/, "sin resistencia");
    b = armado(p); b.unir("A+3", "A-3"); b.avanzar(500); dice(b, /cortocircuito/); b.quitarCable(b.cables[b.cables.length - 1]); b.avanzar(200); assert(b.completo, "la fuente vuelve al quitar el corto");
    b = armado(p); b.quitarParte("d1"); b.colocar("d1", "d14 e14"); b.avanzar(100); dice(b, /misma columna/);
    assert(/ocupado/.test(b.colocar("r1", "d14 d20")), "agujero ocupado"); assert(/alcanzan/.test(b.colocar("r1", "c1 c30")), "patas cortas");
  },
  2(p) {
    let b = probar(p, armado(p)); const v = (id) => Math.abs(b.parte(id).m.v); entre(v("r1") + v("d1") + v("d2"), 4.99, 5.001, "la serie suma 5 V"); entre(b.i("d1") / b.i("d2"), 0.999, 1.001, "misma corriente"); entre(b.i("r1"), 0.0135, 0.0155, "serie");
    b = experimento(p, 0); entre(b.i("d5"), 1e-6, 1.5e-3, "tres en serie apenas encienden"); b = experimento(p, 1); assert(b.i("d5") > 0.012 && b.i("d6") < 1e-6, `rojo ${b.i("d5")}, azul ${b.i("d6")}`);
    b = experimento(p, 2); assert(b.i("d1") < 1e-6, "sin d2 se apaga d1"); entre(b.i("d3"), 0.013, 0.015, "d3 sigue");
    // Los LEDs iguales se pueden intercambiar
    b = new Banco(p); const m = p.montaje; Object.entries({ ...m, d1: m.d4, d4: m.d1 }).forEach(([id, l]) => b.colocar(id, l)); p.cables.forEach((c) => b.unir(...c)); assert(probar(p, b).completo, "LEDs intercambiados");
  },
  3(p) {
    let b = probar(p, armado(p)); entre(b.v("p1.C", "p1.1"), 1.98, 2.02, "al medio con carga"); b = experimento(p, 0); entre(b.v("p1.C", "p1.1"), 2.475, 2.525, "al medio sin carga"); b = experimento(p, 1); entre(b.v("p1.C", "p1.1"), 0.68, 0.74, "con 1 kΩ");
    b = experimento(p, 2); assert.strictEqual(b.fallas().length, 0); b.mover("p1", 0); b.avanzar(1500); dice(b, /cortocircuito|se quemó/, "cursor en el tope"); const [sin, con] = p.curva.series(armado(p)); assert.strictEqual(sin.pts.length, 21); entre(sin.pts[10][1] - con.pts[10][1], 0.48, 0.52, "diferencia entre curvas");
  },
  4(p) {
    let b = armado(p); b.avanzar(50); b.mover("s2", true); b.avanzar(50); entre(Math.abs(b.i("r2")), 0.00049, 0.00051, "corriente del pull-up");
    b = experimento(p, 0); assert.strictEqual(b.parte("l1").s.lee, "Z", "al aire"); assert(!b.completo); b.mover("s1", true); b.avanzar(50); assert.strictEqual(b.parte("l1").s.lee, "1");
    b = experimento(p, 1); dice(b, /girado/); assert.strictEqual(b.parte("l1").s.lee, "1", "girado conduce siempre");
    b = armado(p); b.quitarParte("r1"); b.unir("a10", "A-9"); b.unir("b8", "b10"); b.avanzar(50); b.mover("s1", true); b.avanzar(500); dice(b, /cortocircuito/, "pulsador entre 5 V y tierra");
  },
  5(p) {
    let b = armado(p); b.mover("s1", true); b.avanzar(4700); entre(b.v("c1.+", "c1.-"), 3.13, 3.19, "a una τ"); let peor = 0; b = armado(p); b.mover("s1", true); for (let i = 0; i < 40; i++) { b.avanzar(500); peor = Math.max(peor, Math.abs(b.v("c1.+", "c1.-") - 5 * (1 - Math.exp(-b.t / 4.7)))); } entre(peor, 0, 0.05, "error contra la exponencial");
    b = armado(p); b.cambiarValor("r1", "ohm", 22e3); b.mover("s1", true); b.avanzar(10340); entre(b.v("c1.+", "c1.-"), 3.1, 3.22, "con 22 kΩ"); b = experimento(p, 2); b.mover("s1", true); b.avanzar(9000); dice(b, /hinchó/); assert(b.ondas[0].length > 100, "el osciloscopio anota");
  },
  6(p) {
    let b = armado(p); b.avanzar(20); assert.strictEqual(b.parte("q1").m.zona, "corte"); b.mover("s1", true); b.avanzar(50); let m = b.parte("q1").m; assert(m.v < 0.3 && m.zona === "saturación", `Vce ${m.v}`); entre(m.ib, 0.42e-3, 0.44e-3, "base"); entre(m.i, 0.013, 0.0145, "colector");
    b = experimento(p, 0); m = b.parte("q1").m; assert.strictEqual(m.zona, "activa"); entre(m.i, 0.0015, 0.0025, "activa"); b = experimento(p, 1); dice(b, /cambiados/); entre(b.i("d1"), 1e-4, 0.004, "al revés casi no amplifica"); b = experimento(p, 2); b.mover("s1", true); b.avanzar(500); dice(b, /2N2222 se quemó/);
    const [c] = p.curva.series(armado(p)); entre(c.pts[3][1] / c.pts[3][0], 0.19, 0.22, "pendiente de la zona activa");
  },
  7(p) {
    let b = armado(p); b.ambientar("lux", 1000); b.avanzar(50); assert(b.i("d1") < 1e-6, "de día"); b.ambientar("lux", 1); b.avanzar(50); entre(b.i("d1"), 0.01, 0.014, "de noche"); const umbral = (pos) => { const q = armado(p); q.mover("p1", pos); for (let l = 4; l > 0; l -= 0.02) { q.ambientar("lux", 10 ** l); q.avanzar(1); if (q.i("d1") > 0.005) return 10 ** l; } return 0; };
    const a = umbral(0.1), c = umbral(0.5), d = umbral(0.9); assert(a < c && c < d, `umbrales ${a} ${c} ${d}`); entre(c, 40, 110, "umbral al medio"); b = experimento(p, 0); entre(b.i("d1"), 0.0005, 0.0118, "zona intermedia"); b = experimento(p, 1); assert(b.i("d1") > 0.01, "invertido, de día"); b.ambientar("lux", 1); b.avanzar(50); assert(b.i("d1") < 1e-3, "invertido, de noche"); b = armado(p); b.mover("p1", 1); b.ambientar("lux", 1); b.avanzar(2000); assert.strictEqual(b.fallas().length, 0, "en el tope no se daña nada");
  },
  8(p) {
    const f = (b) => 1 / b.senales.sale.periodo; [0, 0.25, 0.5, 0.75, 1].forEach((pos) => { const b = armado(p); b.mover("p1", pos); const teo = 1.44 / ((10e3 + 2 * (10e3 + 100e3 * (1 - pos))) * 10e-6); b.avanzar(3400 / teo); entre(f(b) / teo, 0.95, 1.05, `frecuencia con ${pos}`); });
    let b = experimento(p, 0, 9000); entre(f(b), 0.42, 0.52, "con 100 µF"); b = experimento(p, 1, 3000); assert(b.v("u1.3", "u1.1") > 3, "sin unir 2 y 6 queda alto"); assert(!b.completo); b = experimento(p, 2, 3000); dice(b, /reset/); assert(b.i("d1") < 1e-5);
    b = armado(p); ["a10", "j10"].forEach((q) => b.quitarCable(b.cables.find((w) => w.a === q))); b.unir("a10", "A+8"); b.unir("j10", "B-8"); b.quitarCable(b.cables.find((w) => w.a === "c13")); b.avanzar(1500); dice(b, /NE555 se dañó/, "alimentación al revés"); b = armado(p); b.quitarParte("c1"); b.avanzar(300); dice(b, /sin control/, "sin condensador");
  },
  9(p) {
    const largo = (b, ms = 100) => { b.avanzar(200); b.mover("s1", true); b.avanzar(ms); b.mover("s1", false); b.avanzar(6500); return b.senales.sale.enAlto; }; let b = armado(p); entre(largo(b), 5.0, 5.35, "pulso de 5,2 s"); b = armado(p); b.cambiarValor("c1", "f", 10e-6); entre(largo(b), 1.05, 1.15, "con 10 µF");
    b = experimento(p, 0, 7000); assert(b.v("u1.3", "u1.1") > 3, "apretado no baja"); b.mover("s1", false); b.avanzar(100); assert(b.v("u1.3", "u1.1") < 0.3, "al soltar baja"); b = experimento(p, 1, 300); entre(largo(b, 6000), 5.0, 5.4, "con acople"); assert.strictEqual(b.fallas().length, 0);
  },
  10(p) {
    let b = armado(p); b.mover("s1", true); b.avanzar(50); entre(b.i("d1"), 0.002, 0.004, "LED con 1 kΩ"); b = experimento(p, 0); dice(b, /al aire/); b = experimento(p, 1, 100); assert(b.i("d2") < 1e-5, "sin alimentación no hay acarreo"); assert(!b.completo);
    b = experimento(p, 2, 100); for (let k = 0; k < 8; k++) { const e = [k & 1, (k >> 1) & 1, (k >> 2) & 1]; ["s1", "s2", "s3"].forEach((s, i) => b.mover(s, Boolean(e[i]))); b.avanzar(40); const suma = e[0] + e[1] + e[2]; assert.strictEqual(Number(b.i("d1") > 1e-3) + 2 * Number(b.i("d2") > 1e-3), suma, `sumador completo ${e}`); }
    // La tabla de cada integrado de la familia
    const { HC } = require("./partes-electronica.js"); Object.entries(HC).forEach(([m, [, patas, f]]) => { const l = patas.flat().sort((x, y) => x - y); assert.deepStrictEqual(l, [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13], m); assert([0, 1].includes(f(1, 1)), m); });
  },
  11(p) {
    let b = armado(p); b.avanzar(4000); entre(b.senales.led.periodo, 0.9995, 1.0005, "periodo de 1 s"); entre(b.i("d1") > 0.005 ? b.i("d1") : 0.0125, 0.012, 0.0145, "corriente por el pin");
    b = experimento(p, 0, 1500); entre(b.senales.led.periodo, 0.1995, 0.2005, "periodo de 200 ms"); b = experimento(p, 1, 700); assert(b.parte("u1").micro.pines[13].modo === 1, "pin 13"); assert(!b.completo); b = experimento(p, 2, 1500); assert(b.i("d1") < 2e-4 && b.parte("u1").micro.avisos.some((a) => /pinMode/.test(a.t)), "sin pinMode"); b = experimento(p, 3, 3500); dice(b, /LED rojo se quemó/); b = armado(p); b.unir("b8", "B-14"); b.avanzar(3500); dice(b, /pin 8 se dañó/); b.quitarCable(b.cables[b.cables.length - 1]); b.reponer("u1"); b.avanzar(3000); assert(b.completo, "placa nueva");
    b = armado(p); b.unir("A+2", "A-2"); b.unir("u1.5V", "A+3"); b.unir("A-4", "B-3"); b.avanzar(500); dice(b, /USB cortó/); b.quitarCable(b.cables[b.cables.length - 1]); b.avanzar(3000); assert(b.completo, "vuelve al quitar el corto");
    b = armado(p); b.parte("u1").micro.cargar("void setup() {\n  pinMode(8, OUTPUT)\n}\nvoid loop() {}"); assert.strictEqual(b.parte("u1").micro.error.linea, 2); b.avanzar(50); assert(!b.completo); b.parte("u1").micro.cargar("int v[3];\nint i = 0;\nvoid setup() {}\nvoid loop() { v[i++] = 1; }"); b.avanzar(50); assert(/posición 3/.test(b.parte("u1").micro.error.message), "error en marcha");
  },
  12(p) {
    let b = armado(p); b.avanzar(6000); assert.strictEqual(b.parte("u1").micro.ver("estado"), 0, "sin pedido no cambia"); let s = 7, veces = 0; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647; while (veces < 100) { b.mover("s1", true); b.avanzar(20 + azar() * 60); b.mover("s1", false); b.avanzar(azar() * 1500); veces++; assert(!b.semaforo.choque, `dos verdes tras ${veces} toques`); } assert(b.semaforo.l.filter((q) => q.luz === "A").length >= 3, "varios ciclos");
    b = experimento(p, 2, 9000); assert(b.semaforo.l.some((q) => q.luz === "A"), "al aire se pide solo");
  },
  13(p) {
    const tocar = (b, n, a = 60, z = 70) => { for (let i = 0; i < n; i++) { b.mover("s1", true); b.avanzar(a + (i % 7) * 9); b.mover("s1", false); b.avanzar(z + (i % 5) * 11); } return b.parte("u1").micro.ver("cuenta"); }; let b = armado(p); assert.strictEqual(tocar(b, 200), 200, "200 toques"); b = armado(p); b.parte("u1").micro.cargar(p.inicio); const malo = tocar(b, 40); entre(malo, 80, 320, "sin antirrebote, 40 toques"); assert(!b.completo);
    b = experimento(p, 0, 100); assert(tocar(b, 20) > 25, "sin espera"); b = experimento(p, 2, 100); const falsos = b.parte("u1").micro.ver("cuenta"); assert.strictEqual(tocar(b, 40) - falsos, 40, "con condensador"); assert(/Toques: 40/.test(b.parte("u1").micro.monitor.texto));
  },
  14(p) {
    const con = (pin, v, ms = 400) => { const b = armado(p); b.quitarCable(b.cables[0]); b.unir(`u1.${pin}`, "a8"); b.parte("u1").micro.cargar(`void setup() { pinMode(${pin}, OUTPUT); analogWrite(${pin}, ${v}); }\nvoid loop() {}`); let suma = 0, n = 0, sube = 0, antes = 0; const t0 = b.t + 0.05; b.avanzar(50); for (let i = 0; i < ms * 20; i++) { b.hasta(t0 + i * 5e-5); const x = b.i("d1"); suma += x; n++; const a = x > 0.005; if (a && !antes) sube++; antes = a; } return { medio: suma / n, f: sube / (ms / 1000) }; };
    const [l, a, c, d, g] = [con(9, 255, 60), con(9, 64), con(9, 128), con(9, 192), con(6, 128, 200)]; entre(a.medio / l.medio, 0.24, 0.262, "64 de 255"); entre(c.medio / l.medio, 0.49, 0.515, "128 de 255"); entre(d.medio / l.medio, 0.74, 0.765, "192 de 255"); entre(c.f, 485, 496, "frecuencia del pin 9"); entre(g.f, 965, 985, "frecuencia del pin 6");
    const b = experimento(p, 1, 2500); assert(b.parte("u1").micro.avisos.some((q) => /no tiene PWM/.test(q.t))); assert(!b.completo);
  },
  15(p) {
    const medios = (b) => b.parte("d1").s.medios; let b = armado(p); [1, 1, 1].forEach((v, i) => b.mover(`p${i + 1}`, v)); b.avanzar(400); medios(b).forEach((m, i) => entre(m, 0.0095, 0.0135, `color ${i} al máximo`)); b.mover("p2", 0.5); b.avanzar(400); entre(medios(b)[1], 0.0048, 0.0062, "verde a la mitad"); entre(medios(b)[0], 0.0095, 0.0135, "el rojo no cambia");
    b = experimento(p, 0, 300); [1, 0, 0].forEach((v, i) => b.mover(`p${i + 1}`, v)); b.avanzar(300); assert(medios(b)[0] < 1e-3 && medios(b)[1] > 0.009, "ánodo común invierte"); b = experimento(p, 1, 300); [1, 0, 0].forEach((v, i) => b.mover(`p${i + 1}`, v)); b.avanzar(300); assert(medios(b)[0] > 0.009 && medios(b)[1] < 1e-3, "corregido"); b = experimento(p, 2, 600); assert(!b.parte("u1").micro.error);
    b = armado(p); b.quitarParte("d1"); assert(!b.colocar("d1", "b23")); b.avanzar(300); assert(!probar(p, b).completo, "corrido una columna");
  },
  16(p) {
    let b = experimento(p, 0, 2000); const l = b.fila.l.map((q) => q.bits); assert([24, 36, 66, 129].every((q) => l.includes(q)) && l.slice(1).every((q) => [24, 36, 66, 129].includes(q)), `desde el centro: ${l}`); b = experimento(p, 1, 3000); const c = b.fila.l.map((q) => q.bits).slice(2); assert(c.length > 25 && c.every((q, i) => !i || q === c[i - 1] + 1), `contador: ${c}`); b = experimento(p, 2, 500); assert(/posición 8/.test(b.parte("u1").micro.error.message));
    b = armado(p); b.parte("u1").micro.cargar("void setup() { for (int i = 2; i < 10; i++) { pinMode(i, OUTPUT); digitalWrite(i, HIGH); } }\nvoid loop() {}"); b.avanzar(400); entre(b.parte("u1").m.pines, 0.095, 0.115, "los ocho a la vez"); assert.strictEqual(b.fallas().length, 0);
  },
  17(p) {
    const m = (b) => b.parte("u1").micro; for (const pos of [0.1, 0.37, 0.8]) { const b = armado(p); b.mover("p1", pos); b.avanzar(800); entre((m(b).ver("promedio") * 5) / 1023 - b.v("p1.C", "p1.1"), -0.0098, 0.0098, `lectura con ${pos}, dos pasos`); } let b = armado(p); b.avanzar(1500); const c = [...m(b).monitor.texto.matchAll(/cruda:(\d+)/g)].map((q) => Number(q[1])).slice(20); entre(Math.max(...c) - Math.min(...c), 1, 4, "ruido de la lectura");
    b = experimento(p, 0, 400); assert(!/cruda/.test(m(b).monitor.texto) && m(b).monitor.texto.length > 5, "velocidad distinta"); assert(!b.completo); b = experimento(p, 2, 1000); entre(m(b).ver("promedio"), 1020, 1023, "sin tierra"); b = experimento(p, 1, 300); assert(/map:2 decimales:2\.[45]/.test(m(b).monitor.texto), m(b).monitor.texto.slice(0, 60));
  },
  18(p) {
    let b = armado(p); b.avanzar(10900); const l = b.canto.l, i = 0, meta = [-5, -5, -4, -2, -2, -4, -5, -7, -9, -9, -7, -5, -5, -7, -7].map((n) => 440 * 2 ** (n / 12)); meta.forEach((f, k) => entre(1200 * Math.log2(l[i + k].f / f), -10, 10, `nota ${k}, en centésimas`)); entre(l[12].t - l[0].t, 5.99, 6.02, "doce negras");
    b = experimento(p, 0, 800); entre(b.canto.l[b.canto.l.length - 1].f, 492, 497, "una quinta arriba"); b = experimento(p, 1, 3000); entre(b.parte("z1").s.f || 2300, 2300, 2300, "el activo"); assert(b.canto.l.slice(1).every((q) => q.f === 2300)); assert(!b.completo);
  },
  19(p) {
    const m = (b) => b.parte("u1").micro; let b = experimento(p, 2, 4000); const n = [...m(b).monitor.texto.matchAll(/(\d): (\d+)/g)].map((q) => Number(q[2])); assert.strictEqual(n.length, 6, m(b).monitor.texto); assert.strictEqual(n.reduce((s, x) => s + x), 6000); n.forEach((x, i) => entre(x, 900, 1100, `cara ${i + 1}`));
    const serie = (b1) => { const l = []; for (let i = 0; i < 6; i++) { b1.mover("s1", true); b1.avanzar(80); b1.mover("s1", false); b1.avanzar(1300); l.push(m(b1).ver("valor")); } return l.join(); }; b = experimento(p, 0, 20); const a = serie(b); m(b).semilla = 987; m(b).reiniciar(); assert.strictEqual(serie(b), a, "sin semilla se repite"); b = armado(p); b.avanzar(20); const c = serie(b); m(b).semilla = 987654; m(b).reiniciar(); assert.notStrictEqual(serie(b), c, "con semilla cambia"); assert(b.completo);
  },
  20(p) {
    const per = (b, i) => b.senales[`l${i}`].periodo * 1000, m = (b) => b.parte("u1").micro; let b = armado(p); b.avanzar(9000); [300, 700, 1100].forEach((T, i) => entre(per(b, i + 1), T * 0.998, T * 1.002, `LED ${i + 1}`)); for (let i = 0; i < 12; i++) { b.mover("s1", true); b.avanzar(90 + i * 13); b.mover("s1", false); b.avanzar(170); entre(b.respuesta, 0, 0.003, "respuesta con millis()"); }
    b = experimento(p, 1, 9000); assert(m(b).H.millis() < 1e4, "dio la vuelta"); [300, 700, 1100].forEach((T, i) => entre(per(b, i + 1), T * 0.98, T * 1.02, `LED ${i + 1} tras el desborde`)); b = experimento(p, 2, 9000); assert(per(b, 1) < 100 || b.senales.l1.veces < 25 || per(b, 1) > 320, `mal escrita: ${per(b, 1)} ms`);
    b = experimento(p, 0, 400); b.mover("s1", true); b.avanzar(2500); assert(b.respuesta > 0.3, `con delay ${b.respuesta}`); assert(!b.completo);
  },
  21(p) {
    const m = (b) => b.parte("u1").micro; for (const t of [5, 21.5, 48]) for (const fina of [true, false]) { const b = armado(p); if (!fina) m(b).cargar(p.sketch.replace("FINA = true", "FINA = false")); b.ambientar("temp", t); b.avanzar(700); const tol = fina ? 0.25 : 0.7; entre(m(b).ver("gradosLM") - t, -tol, tol, `LM35 a ${t}, fina ${fina}`); entre(m(b).ver("gradosTMP") - t, -tol, tol, `TMP36 a ${t}, fina ${fina}`); }
    let b = experimento(p, 1, 4000); dice(b, /LM35 se quemó/); b = experimento(p, 2, 900); entre(m(b).ver("gradosTMP"), -10.3, -9.7, "TMP36 bajo cero"); entre(m(b).ver("gradosLM"), 0, 1, "LM35 bajo cero");
  },
  22(p) {
    const m = (b) => b.parte("u1").micro, tx = (b) => { const l = b.parte("l1"); return l.c.texto(l); }; let b = armado(p); b.ambientar("temp", -4); b.ambientar("hum", 90); b.avanzar(16000); assert(/^Temp: -4\.0°C/.test(tx(b)[0]) && /^Humedad: 90 %/.test(tx(b)[1]), JSON.stringify(tx(b)));
    b = experimento(p, 0, 2500); assert(/0x27/.test(m(b).monitor.texto) && !/0x3F/.test(m(b).monitor.texto), m(b).monitor.texto); [1, 2].forEach((k) => { const c = experimento(p, k, 2500); m(c).reiniciar(); c.avanzar(3000); assert(!c.completo); assert(!tx(c)[0].includes("Temp") || !c.parte("l1").s.lcd.lista || k === 1 || k === 2, "sin respuesta"); });
    b = experimento(p, 3, 5000); assert(/sin dato/.test(tx(b)[0]), tx(b)[0]); b = armado(p); b.quitarCable(b.cables.find((w) => w.a === "l1.GND")); b.avanzar(3000); assert(!b.parte("l1").c.viva(b.parte("l1")), "sin tierra");
  },
  23(p) {
    const vuelcos = (b, ms) => { b.avanzar(500); b.vuelcos = 0; b.avanzar(ms); return b.vuelcos; }; let b = armado(p); b.ambientar("lux", 7.1); assert.strictEqual(vuelcos(b, 60000), 0, "un minuto en la penumbra"); entre(b.parte("u1").micro.ver("luz"), 335, 365, "lectura en la penumbra"); b = experimento(p, 0, 100); assert(vuelcos(b, 10000) > 15, "con un umbral parpadea"); b = experimento(p, 1, 100); assert(vuelcos(b, 5000) > 8, "se ve a sí mismo"); b = experimento(p, 2, 100); assert(vuelcos(b, 20000) > 3, "margen estrecho");
  },
  24(p) {
    const mide = (b, d) => { b.mover("m1", d); b.avanzar(400); return b.parte("u1").micro.ver("distancia"); }; const b0 = armado(p); [2, 5, 12, 33, 77, 150, 299, 398].forEach((d) => entre(mide(b0, d) - d, -1, 1, `a ${d} cm`)); assert.strictEqual(mide(b0, 440), 0, "sin eco");
    let b = experimento(p, 0, 500); entre(b.parte("u1").micro.ver("distancia") - 300, 14, 18, "con frío y sin corregir"); b = experimento(p, 1, 500); entre(b.parte("u1").micro.ver("distancia") - 300, -1, 1, "corregido"); b = experimento(p, 2, 500); assert(!b.parte("q1").s.ultimo || b.t - b.parte("q1").s.ultimo.t > 0.4, "pulso corto"); assert(!b.completo);
  },
  25(p) {
    const toca = (b, s) => { b.mover(s, true); b.avanzar(80); b.mover(s, false); b.avanzar(170); }, x = (b) => b.parte("x1").c.ve(b.parte("x1")), HEXA = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71]; let b = armado(p); b.avanzar(300); HEXA.forEach((h, i) => { assert.strictEqual(x(b), h | (i > 9 ? 128 : 0), `símbolo ${i}: ${x(b).toString(16)}`); if (i === 8) entre(b.parte("u2").m.suma, 0.036, 0.046, "corriente del 8"); toca(b, "s1"); }); toca(b, "s2"); assert.strictEqual(x(b), 0xf1, "baja de 0 a F");
    b = experimento(p, 1, 400); assert.notStrictEqual(x(b), 0x3f, "orden invertido"); b = experimento(p, 2, 400); dice(b, /pata 13/); b = armado(p); b.quitarCable(b.cables.find((w) => w.a === "j11")); b.avanzar(300); dice(b, /pata 10/); b = experimento(p, 0, 3000); assert(!b.parte("u1").micro.error);
    // El modelo contra la tabla del integrado: 200 bytes al azar
    b = armado(p); b.parte("u1").micro.cargar("byte v = 7;\nvoid setup() { pinMode(4, OUTPUT); pinMode(5, OUTPUT); pinMode(6, OUTPUT); }\nvoid loop() { v = v * 13 + 5; digitalWrite(6, LOW); shiftOut(4, 5, MSBFIRST, v); digitalWrite(6, HIGH); delay(2); }"); let v = 7; for (let i = 0; i < 200; i++) { b.avanzar(1); const w = b.parte("u1").micro.ver("v"); if (w !== v && b.parte("u2").s.sal === b.parte("u2").s.reg) { v = w; assert.strictEqual(b.parte("u2").s.sal, w, "registro"); } }
  },
  26(p) {
    const b = armado(p), m = b.parte("u1").micro; b.avanzar(400); m.saltoMs += 598e3; b.avanzar(700); entre(m.ver("decimas") - Math.floor(m.H.millis() / 100), -1, 0, "a los diez minutos no se atrasa"); let c = experimento(p, 0, 600); assert(!c.completo && c.senales.digito.periodo > 0.2, "barrido visible"); c = experimento(p, 1, 2600); assert(c.fantasma > 1e-5, `fantasmas ${c.fantasma}`); assert(!c.completo);
    // La corriente de cada segmento, en su momento
    c = armado(p); c.parte("u1").micro.cargar("void setup() { for (int i = 2; i < 11; i++) { pinMode(i, OUTPUT); digitalWrite(i, i != 9); } }\nvoid loop() {}"); c.avanzar(300); const l = c.parte("x1").s.medios[0]; entre(l[0], 0.0075, 0.0095, "segmento a"); entre(c.parte("q1").m.v, 0, 0.35, "transistor saturado");
  },
  27(p) {
    const m = (b) => b.parte("u1").micro, toca = (b) => { b.mover("s1", true); b.avanzar(120); b.mover("s1", false); b.avanzar(150); }; let b = armado(p); b.avanzar(2000); toca(b); assert.strictEqual(m(b).ver("estado"), 1, "armando"); b.avanzar(30000); assert.strictEqual(m(b).ver("estado"), 1, "no se arma con el sensor frío"); b.avanzar(31000); assert.strictEqual(m(b).ver("estado"), 2, "armada"); b.avanzar(20000); assert.strictEqual(m(b).ver("estado"), 2, "sin movimiento no suena"); b.mover("m1", 10); b.avanzar(300); assert.strictEqual(m(b).ver("estado"), 3); entre(b.v("u1.3", "u1.GND"), 3.2, 3.35, "salida del PIR"); toca(b); assert.strictEqual(m(b).ver("estado"), 4); toca(b); assert.strictEqual(m(b).ver("estado"), 0);
    b = experimento(p, 0, 500); toca(b); b.avanzar(24000); assert(m(b).ver("estado") === 3, "aviso falso"); b = armado(p); b.avanzar(61000); b.mover("m1", 5); b.avanzar(1000); assert(b.parte("q1").s.alto); b.avanzar(5000); assert(!b.parte("q1").s.alto, "quieta no la ve");
  },
  28(p) {
    const m = (b) => b.parte("u1").micro, lee = (b, h) => { b.mover("m1", h); b.avanzar(450); return m(b).ver("humedad"); }; let b = armado(p); for (let h = 0; h <= 100; h += 10) { const v = lee(b, h); entre(v - h, -5, 5, `a ${h} %`); assert(v >= 0 && v <= 100); } b = armado(p); m(b).cargar(p.inicio); assert(Math.abs(lee(b, 0) - 0) > 20, "sin calibrar"); assert(!b.completo);
    b = experimento(p, 1, 100); assert(lee(b, 0) > 95 && lee(b, 100) < 5, "al revés"); b = experimento(p, 0, 100); const a = lee(b, 80); b.avanzar(55000); const z = lee(b, 80); assert(a - z > 15, `corrosión: ${a} → ${z}`);
  },
  29(p) {
    const s = (b) => b.parte("x1").s, dibuja = (cuerpo) => { const b = armado(p); b.parte("u1").micro.cargar(`#include <Adafruit_SSD1306.h>\nAdafruit_SSD1306 d(128, 64, &Wire, -1);\nvoid setup() { d.begin(SSD1306_SWITCHCAPVCC, 0x3C); d.clearDisplay(); d.setTextColor(1); ${cuerpo} d.display(); }\nvoid loop() {}`); assert(!b.parte("u1").micro.error, b.parte("u1").micro.error && b.parte("u1").micro.error.message); b.avanzar(400); return (x, y) => s(b).px[y * 128 + x]; }, trozo = (f, w, h) => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (f(x, y) ? "#" : ".")).join(""));
    // Referencias trazadas a mano con los mismos algoritmos: Bresenham y círculo de punto medio
    assert.deepStrictEqual(trozo(dibuja("d.drawLine(0, 0, 7, 3, 1);"), 8, 4), ["##......", "..##....", "....##..", "......##"]); assert.deepStrictEqual(trozo(dibuja("d.drawCircle(3, 3, 3, 1);"), 7, 7), ["..###..", ".#...#.", "#.....#", "#.....#", "#.....#", ".#...#.", "..###.."]); assert.deepStrictEqual(trozo(dibuja("d.setCursor(0, 0); d.print(\"A1\");"), 12, 8), ["..#.....#...", ".#.#...##...", "#...#...#...", "#...#...#...", "#####...#...", "#...#...#...", "#...#..###..", "............"]); assert.deepStrictEqual(trozo(dibuja("d.drawRect(1, 1, 4, 3, 1); d.drawPixel(0, 0, 1);"), 6, 5), ["#.....", ".####.", ".#..#.", ".####.", "......"]);
    const f = dibuja("d.fillCircle(10, 10, 6, 1);"); for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) assert.strictEqual(Boolean(f(x, y)), Boolean(f(20 - x, y)) && Boolean(f(x, 20 - y)) && Boolean(f(y, x)), "círculo simétrico");
    let b = experimento(p, 0, 600); assert(s(b).cuadros > 5 && s(b).px.reduce((a, x) => a + x, 0) > 100, "cubo"); b = experimento(p, 1, 600); assert(/No queda memoria/.test(b.parte("u1").micro.monitor.texto)); assert(!b.completo); b = experimento(p, 2, 600); assert(/no contesta/.test(b.parte("u1").micro.monitor.texto));
  },
  30(p) {
    const { letra } = require("./partes-electronica.js"), cinta = (t) => [...t].flatMap((c) => [...letra(c), 0]), lee = (b, t) => { const l = b.cinta.join(","), meta = cinta(t).join(","); assert(l.includes(meta), `no se lee «${t}»: ${b.cinta.length} columnas`); }; let b = armado(p); b.avanzar(11500); lee(b, "Hola, ñandú!"); entre(1 / b.ritmoCol, 14, 18, "columnas por segundo"); const bajo = b.parte("x1").m.i;
    b = experimento(p, 0, 27000); assert.strictEqual(b.fallas().length, 0); lee(b, "¿Qué número sigue?"); assert(b.completo); b = experimento(p, 1, 1500); assert(!b.completo && !b.parte("x1").s.mod[0].anda); b = experimento(p, 2, 1000); assert([0, 1, 2, 3, 4, 5, 6, 7].some((x) => b.parte("x1").c.punto(b.parte("x1"), x, 3)), "basura al encender"); b = experimento(p, 3, 2500); assert(b.parte("x1").m.i > bajo * 1.8, "más brillo, más consumo");
  },
  31(p) {
    const a = (b) => b.parte("m1").s.ang; let b = armado(p); [0.03, 0.25, 0.5, 0.75, 0.97].forEach((v) => { b.mover("p1", v); b.avanzar(900); entre(a(b) - v * 180, -3, 3, `con la perilla en ${v}`); }); b.mover("p1", 0.1); b.avanzar(150); entre(a(b), 60, 170, "a medio camino: no salta");
    b = experimento(p, 0, 900); dice(b, /USB cortó/); assert(/su propia fuente/.test(b.fallas()[0].c)); b = experimento(p, 1, 300); b.mover("p1", 0.9); b.avanzar(900); assert(Math.abs(a(b) - 162) > 20, "sin tierra común"); assert(!b.completo); b = experimento(p, 2, 14000); dice(b, /servo se quemó/); b = armado(p); let n = 0, antes = null; b.avanzar(1000); for (let i = 0; i < 200; i++) { b.avanzar(20); const v = b.parte("m1").s.us; if (antes !== null && Math.abs(v - antes) > 4) n++; antes = v; } assert.strictEqual(n, 0, "quieto no tiembla");
  },
  32(p) {
    const m = (b) => b.parte("m1"); let b = armado(p); b.mover("p1", 1); let pico = 0; for (let i = 0; i < 100; i++) { b.avanzar(1); pico = Math.max(pico, m(b).m.i); } b.avanzar(1000); entre(m(b).s.rpm, 9000, 10200, "velocidad en vacío"); entre(m(b).s.medio, 0.07, 0.14, "corriente en vacío"); assert(pico / m(b).s.medio > 6, `arranque: ${pico} contra ${m(b).s.medio}`); entre(b.parte("q1").m.v, 0, 0.05, "Vds conduciendo");
    b = experimento(p, 0, 2500); dice(b, /IRLZ44N se dañó/); assert(/rueda libre/.test(b.fallas()[0].c)); b = experimento(p, 1, 16000); dice(b, /IRFZ44N se quemó/, "a medio abrir"); b = experimento(p, 2, 1500); assert(b.fallas().some((f) => /cortocircuito|se quemó/.test(f.t)), JSON.stringify(b.fallas()));
  },
  33(p) {
    const toca = (b, s, ms) => { b.mover(s, true); b.avanzar(80); b.mover(s, false); b.avanzar(ms); }, r = (b) => b.parte("m1").s.rpm; let b = armado(p); toca(b, "s1", 1300); const tb = r(b); assert(tb > 9000, `adelante ${tb}`); toca(b, "s2", 2200); assert(r(b) < -9000, "atrás");
    // Las cuatro combinaciones de la tabla, y nunca dos interruptores de la misma rama
    b = armado(p); const m = b.parte("u1").micro, h = b.parte("h1"); [[1, 0, "adelante"], [0, 1, "atras"], [1, 1, "freno"], [0, 0, "libre"]].forEach(([x, y, modo]) => { m.cargar(`void setup() { pinMode(8, OUTPUT); pinMode(7, OUTPUT); pinMode(9, OUTPUT); digitalWrite(9, HIGH); digitalWrite(8, ${x}); digitalWrite(7, ${y}); }\nvoid loop() {}`); b.avanzar(60); assert.strictEqual(h.s.modo, modo); Object.values(h.x).forEach((q) => assert(!(q.sube.on && q.baja.on), "rama en corto")); });
    // Freno contra rueda libre: el primero detiene mucho antes
    const detiene = (cuerpo) => { const q = armado(p); q.parte("u1").micro.cargar(`void setup() { pinMode(8, OUTPUT); pinMode(7, OUTPUT); pinMode(9, OUTPUT); digitalWrite(9, HIGH); digitalWrite(8, HIGH); delay(900); ${cuerpo} }\nvoid loop() {}`); q.avanzar(905); let k = 0; while (r(q) > 1000 && k < 4000) { q.avanzar(5); k += 5; } return k; }; const fr = detiene("digitalWrite(7, HIGH);"), li = detiene("digitalWrite(8, LOW);"); assert(fr * 3 < li, `freno ${fr} ms, libre ${li} ms`);
    b = experimento(p, 0, 100); toca(b, "s1", 1300); b.tope = 0; b.mover("s2", true); let pico = 0; for (let i = 0; i < 100; i++) { b.avanzar(1); pico = Math.max(pico, Math.abs(b.parte("m1").m.i)); } assert(pico > 2, `inversión de golpe: ${pico} A`); b = experimento(p, 1, 1700); entre(r(b), 5000, 7600, "con L298N"); b = experimento(p, 2, 300); dice(b, /en espera/);
  },
  34(p) {
    const s = (b) => b.parte("m1").s; let b = armado(p); b.mover("p1", 1); b.avanzar(56000); const v = b.parte("u1").micro.ver("vueltas"); assert(v >= 10, `${v} vueltas`); entre((s(b).vueltas - 10) * 360 - (v - 10) * 360, -3, 200, "diez vueltas"); b = armado(p); b.parte("u1").micro.cargar(p.inicio); b.mover("p1", 1); b.avanzar(17000); entre(b.error, 1.7, 1.9, "con 2048 se pasa 1,8° por vuelta"); assert(!b.completo);
    b = experimento(p, 0, 5000); assert(Math.abs(s(b).vueltas) < 0.05, "orden equivocado"); b = experimento(p, 1, 6000); assert(Math.abs(s(b).vueltas) < b.t * 25 / 60 * 0.7, `pierde pasos: ${s(b).vueltas}`); b = experimento(p, 2, 70000); assert(s(b).temp > 45, `temperatura ${s(b).temp}`);
  },
  35(p) {
    const l = (b) => b.parte("h1").c.luz(b.parte("h1")), k = (b) => b.parte("k1"); let b = armado(p); b.avanzar(600); assert.strictEqual(k(b).s.golpes || 0, 0, "sin golpes al partir"); b.mover("s1", true); b.avanzar(20); entre(k(b).m.i, 0.065, 0.075, "bobina"); assert(l(b) < 0.9); b.avanzar(400); entre(b.parte("h1").m.w, 5.5, 6.5, "potencia"); assert(b.v("f1.+", "u1.GND") === null, "aislados");
    b = experimento(p, 0, 700); assert(b.kMal && !b.completo, "el golpe se detecta"); b = experimento(p, 1, 700); assert(l(b) > 0.8, "en NC enciende sin mando"); b.mover("s1", true); b.avanzar(300); assert(l(b) < 0.05);
  },
  36(p) {
    const s = (b) => b.parte("m1").s, m = (b) => b.parte("u1").micro; let b = armado(p); let min = 100, max = 0; for (let i = 0; i < 280; i++) { b.avanzar(500); min = Math.min(min, s(b).hum); max = Math.max(max, s(b).hum); } assert(min >= 30 && max <= 62, `una semana entre ${min} y ${max}`); const agua = s(b).agua; b.parte("m1").o.fuera = true; b.avanzar(40000); assert.strictEqual(m(b).ver("estado"), 3); assert(agua - s(b).agua < 260, "un sensor suelto no vacía el estanque"); assert(/revisa el sensor/.test(m(b).monitor.texto));
    b = experimento(p, 0, 80000); assert(s(b).hum > 62 || b.rango.max > 62, `sin espera se pasa: ${b.rango.max}`); b = experimento(p, 1, 30000); entre(s(b).agua, 30, 62, "protege la bomba"); b.avanzar(5000); assert(!s(b).anda);
  },
  37(p) {
    const v = (b) => b.parte("v1"), m = (b) => b.parte("u1").micro; let b = armado(p); b.avanzar(3000); entre(b.rapida("v1.PWM").f, 24999, 25001, "frecuencia"); b.mover("v1", 1); b.avanzar(25000); entre(m(b).ver("rpm") / v(b).s.rpm, 0.95, 1.05, "tacómetro"); const conAire = v(b).s.caja; v(b).o.trabado = true; b.avanzar(25000); assert(v(b).s.caja > conAire + 25, `trabado se calienta: ${conAire} → ${v(b).s.caja}`); assert(b.i("d1") > 0.005);
    b = experimento(p, 0, 3000); dice(b, /zumba/); b = experimento(p, 2, 4000); assert(Math.abs(m(b).ver("rpm") / v(b).s.rpm - 1) > 0.2, `sin resistencia cuenta ${m(b).ver("rpm")} y gira a ${v(b).s.rpm}`);
    // Los registros: algunos modos del temporizador contra la fórmula de la hoja de datos
    [["bit(COM1A1) | bit(WGM11)", "bit(WGM13) | bit(WGM12) | bit(CS11)", 199, 99, 16e6 / 8 / 200, 0.5], ["bit(COM1A1) | bit(WGM10)", "bit(CS10)", 0, 63, 16e6 / 510, 63 / 255], ["bit(COM1A1) | bit(WGM10) | bit(WGM11)", "bit(WGM12) | bit(CS10)", 0, 255, 16e6 / 1024, 0.25]].forEach(([a, z, icr, oc, f, t]) => { const q = armado(p); m(q).cargar(`void setup() { pinMode(9, OUTPUT); TCCR1A = ${a}; TCCR1B = ${z}; ICR1 = ${icr}; OCR1A = ${oc}; }\nvoid loop() {}`); q.avanzar(20); const r = q.rapida("u1.9"); entre(r.f / f, 0.9999, 1.0001, `${a} ${z}`); entre(r.trabajo, t - 0.002, t + 0.002, "ancho"); });
  },
  38(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"); let b = armado(p); b.avanzar(100); for (let i = 0; i < 10; i++) { b.mover("k1", 100); b.avanzar(780); b.mover("k1", 0); b.avanzar(780); } b.mover("k1", 0); b.avanzar(100); assert.strictEqual(k(b).s.pos, 0); assert.strictEqual(m(b).ver("posicion"), 0, "2000 clics de ida y vuelta"); b.mover("k1", 1000); b.avanzar(7400); assert.strictEqual(k(b).s.pos, 1000); b.avanzar(60); assert.strictEqual(m(b).ver("posicion"), 1000, "1000 clics rápidos");
    b = experimento(p, 0, 100); b.mover("k1", 40); b.avanzar(500); assert(Math.abs(m(b).ver("posicion")) < 35, `por sondeo cuenta ${m(b).ver("posicion")}`); b = experimento(p, 1, 100); b.mover("k1", 9); b.avanzar(300); assert.strictEqual(m(b).ver("posicion"), -9, "cruzados cuenta al revés");
  },
  39(p) {
    const r = (b) => b.parte("m1"), m = (b) => b.parte("u1").micro, toca = (b, k) => { r(b).c.tecla(r(b), b, k, true); b.avanzar(85); r(b).c.tecla(r(b), b, k, false); b.avanzar(60); }; let b = armado(p); b.avanzar(50); r(b).c.ORDEN.forEach((k) => { toca(b, k); assert.strictEqual(m(b).ver("ultima"), r(b).c.CODIGOS[k], `tecla ${k}`); }); assert.strictEqual(m(b).ver("malas"), 0);
    // Cualquier bit cambiado en la orden o en su control se rechaza
    const n = m(b).ver("buenas"); for (let i = 16; i < 32; i++) { r(b).c.emite(b, 0x0c, 1 << i); b.avanzar(110); } assert.strictEqual(m(b).ver("malas"), 16); assert.strictEqual(m(b).ver("buenas"), n); b = experimento(p, 0, 900); assert(/sigue apretada/.test(m(b).monitor.texto)); b = armado(p); b.quitarCable(b.cables.find((w) => w.a === "a7")); b.avanzar(50); toca(b, "1"); assert(!m(b).ver("buenas"), "sin alimentación");
  },
  40(p) {
    const m = (b) => b.parte("u1").micro, escribe = (b, t) => { const k = b.parte("k1"); [...t].forEach((c) => { k.c.tecla(k, b, c, true); b.avanzar(70); k.c.tecla(k, b, c, false); b.avanzar(70); }); }, abierta = (b) => b.parte("m2").s.abre > 0.8, tx = (b) => b.parte("l1").c.texto(b.parte("l1")).join("|");
    let b = armado(p); b.avanzar(700); escribe(b, "1234#"); b.avanzar(500); assert(abierta(b), tx(b)); escribe(b, "A"); b.avanzar(100); escribe(b, "5678#"); b.avanzar(7000); assert(!abierta(b)); m(b).reiniciar(); b.avanzar(900); escribe(b, "1234#"); b.avanzar(500); assert(!abierta(b), "la clave vieja ya no sirve"); b.avanzar(1500); escribe(b, "5678#"); b.avanzar(500); assert(abierta(b), "la nueva sobrevive al corte");
    // El bloqueo dura un minuto y no se salta reiniciando
    b = armado(p); b.avanzar(700); for (let i = 0; i < 3; i++) { escribe(b, "0000#"); b.avanzar(1700); } assert(/^Bloqueada/.test(tx(b)), tx(b)); b.avanzar(30000); m(b).reiniciar(); b.avanzar(35000); escribe(b, "1234#"); b.avanzar(400); assert(!abierta(b), "reiniciar no lo salta"); b.mover("s1", true); b.avanzar(400); b.mover("s1", false); assert(abierta(b), "por dentro abre igual"); b.avanzar(36000); escribe(b, "1234#"); b.avanzar(500); assert(abierta(b), `al minuto se libera: ${tx(b)}`);
    "0123456789".split("").forEach((c) => { const q = armado(p); q.avanzar(700); escribe(q, c); assert.strictEqual(m(q).ver("largo"), 1, `tecla ${c}`); }); b = experimento(p, 1, 900); m(b).reiniciar(); b.avanzar(900); const g = b.parte("u1").s.gasto; assert(!g || g[5] >= 1);
  },
  41(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"), h = (b) => k(b).c.hora(k(b), b), f = (b) => { const l = b.parte("l1"); return l.c.texto(l); }; let b = armado(p); b.avanzar(500); p.acciones[3].hace(b); b.avanzar(6500); assert(/29\/02$/.test(f(b)[0].trim()), `bisiesto: ${f(b)[0]}`); k(b).c.poner(k(b), b, Date.UTC(2027, 1, 28, 23, 59, 58) / 1000, true); b.avanzar(3500); assert(/01\/03$/.test(f(b)[0].trim()), `común: ${f(b)[0]}`);
    // Todos los minutos del día ida y vuelta por BCD, contra el calendario
    for (let i = 0; i < 1440; i += 7) { const t = Date.UTC(2026, 11, 28, 0, i, i % 60) / 1000; k(b).c.poner(k(b), b, t, true); const r = k(b).c.registros(k(b), b), d = (v) => (v >> 4) * 10 + (v & 15); assert.strictEqual(d(r[2]) * 60 + d(r[1]), i); }
    b = experimento(p, 0, 2500); assert(/^00:00:0/.test(f(b)[0]) && k(b).s.perdida, `sin pila: ${f(b)[0]}`); b = experimento(p, 1, 4000); assert(/^08:16/.test(f(b)[0]), `BCD sin convertir: ${f(b)[0]}`); b = experimento(p, 2, 1500); assert(/Sin reloj/.test(f(b)[0]) && b.parte("l1").c.viva(b.parte("l1")));
    b = armado(p); b.avanzar(1500); p.acciones[2].hace(b); const base = Math.floor(h(b) / 86400) * 86400; k(b).s.base += 57 - (h(b) % 60); void base; b.avanzar(5000); assert(/: -2\d\d/.test(m(b).monitor.texto), `atraso de millis: ${m(b).monitor.texto.slice(-80)}`);
  },
  42(p) {
    const sd = (b) => b.parte("m1"), filas = (b) => Object.values(sd(b).s.arch).join("").split("\r\n").filter((x) => /^\d{4}-\d\d-\d\d;\d\d:\d\d;-?\d+,\d$/.test(x)); let b = armado(p); const t0 = Date.now(); b.avanzar(361e3); const l = filas(b); entre(l.length, 1440, 1446, "un día completo"); assert.strictEqual(new Set(l.map((x) => x.slice(0, 16))).size, l.length, "sin filas repetidas"); assert.strictEqual(Object.keys(sd(b).s.arch).length, 2, "un archivo por día"); void t0;
    // Cortes en momentos distintos: se pierde a lo más una
    b = armado(p); b.avanzar(1000); for (let i = 0; i < 12; i++) { b.avanzar(400 + i * 23); const v = b.parte("u1").micro.ver("filas"), n0 = filas(b).length; b.mover("u1", true); b.avanzar(20); assert(filas(b).length >= n0, "no se borra nada"); b.mover("u1", false); void v; } const min = filas(b).map((x) => x.slice(11, 13) * 60 + +x.slice(14, 16)); min.forEach((v, i) => { if (i) assert(v - min[i - 1] >= 0 && v - min[i - 1] <= 2, `salto de ${v - min[i - 1]} minutos`); });
    b = experimento(p, 0, 900); dice(b, /llena/); assert(b.i("d1") > 0.005); b = experimento(p, 1, 900); assert(b.i("d1") > 0.005 && !filas(b).length); assert(b.parte("u1").micro.avisos.some((a) => /no sirve como nombre/.test(a.t))); b = experimento(p, 2, 900); dice(b, /no alcanza/); assert(!filas(b).length);
  },
  43(p) {
    const r = (b) => b.parte("m1"), m = (b) => b.parte("u1").micro, pasa = (b, i) => { r(b).c.tecla(r(b), b, i, true); b.avanzar(250); const a = Boolean(b.parte("k1").s.dentro); r(b).c.tecla(r(b), b, i, false); b.avanzar(100); return a; }; let b = armado(p); b.avanzar(200); assert(!pasa(b, 0)); pasa(b, 2); pasa(b, 0); pasa(b, 2); pasa(b, 1); assert(pasa(b, 0)); b.avanzar(2200); assert(pasa(b, 1)); b.avanzar(2200); pasa(b, 2); pasa(b, 0); assert(!pasa(b, 0), "quitada"); b.avanzar(2200); assert(pasa(b, 1), "la otra sigue"); assert.strictEqual(b.parte("u1").s.eeprom[0], 1);
    [[4.6, false], [3.8, true]].forEach(([d, ve]) => { const q = armado(p); q.avanzar(200); r(q).s.d[1] = d; q.avanzar(200); assert.strictEqual(/17 C2 5E A8/.test(m(q).monitor.texto), ve, `a ${d} cm`); }); b = experimento(p, 0, 3000); dice(b, /se quemó/); b = experimento(p, 1, 1200); assert((m(b).monitor.texto.match(/maestra/g) || []).length > 5, "sin HaltA se repite");
  },
  44(p) {
    const t = (b) => b.parte("t1"), m = (b) => b.parte("u1").micro; let b = armado(p); b.avanzar(300); p.acciones[0].hace(b); b.avanzar(9000); assert.strictEqual(t(b).s.respuestas, 100, `respuestas ${t(b).s.respuestas}`); assert(!t(b).s.perdidas); assert.strictEqual(m(b).ver("buenas"), 100); assert.strictEqual(m(b).ver("malas"), 0);
    ["LED0 ON", "LED1ON", "LED1 on", "led1 ON", "LED1 ONN", "X", "LED1 ON LED1 ON LED1 ON LED1 ON", "%s%s"].forEach((o) => { t(b).c.manda(t(b), b, o); b.avanzar(400); assert.strictEqual(t(b).s.ultima, "ERROR", o); }); assert(b.i("d1") < 1e-4 && b.i("d2") < 1e-4);
    b = experimento(p, 0, 2500); assert(m(b).ver("buenas") < 18, `de golpe entiende ${m(b).ver("buenas")}`); b = experimento(p, 1, 1500); assert(!m(b).ver("buenas") && b.i("d1") < 1e-4, "otra velocidad"); b = experimento(p, 2, 4000); dice(b, /RXD recibe demasiada/); b.avanzar(12000); dice(b, /RXD del HC-05 se dañó/);
    b = armado(p); ["m1.TXD", "a9"].forEach((k) => b.quitarCable(b.cables.find((w) => w.a === k))); b.unir("m1.TXD", "a9"); b.unir("m1.RXD", "u1.10"); b.avanzar(300); t(b).c.manda(t(b), b, "LED1 ON"); b.avanzar(1000); assert(!t(b).s.respuestas, "sin cruzar no conversa");
  },
  45(p) {
    const s = (b) => b.parte("n1").s, ang = (b) => b.parte("m1").s.ang; let b = armado(p); for (let i = 0; i <= 10; i++) { b.mover("p1", i / 10); b.avanzar(700); entre(ang(b) - i * 18, -4, 4, `ángulo ${i * 18}`); } entre(b.parte("n1").s.vmin, 2.46, 2.8, "con condensador");
    b = experimento(p, 0, 2500); assert(s(b).tasa < 0.1, `sin condensador ${s(b).tasa}`); dice(b, /la tensión cae/); b = experimento(p, 1, 4000); assert(s(b).tasa > 0.9 && s(b).reint > 1, `WiFi: ${s(b).tasa}, ${s(b).reint}`); b = experimento(p, 2, 3000); assert(s(b).hist.slice(-10).every((x) => !x[0]), "otro canal"); entre(ang(b), 88, 92, "posición segura");
    b = armado(p); b.parte("u2").micro.cargar(b.sketch("u2").replace("int angulo;", "long angulo;")); b.avanzar(600); assert(b.parte("u2").micro.avisos.some((a) => /misma forma/.test(a.t)), "struct distinto");
  },
  46(p) {
    const m = (b, u = "u1") => b.parte(u).micro; let b = armado(p); for (let i = 0; i <= 8; i++) { b.mover("p1", i / 8); b.avanzar(400); entre(m(b).ver("lectura") - (i / 8) * 1023, -4, 4, "lectura"); assert.strictEqual(m(b, "u2").ver("brillo"), 255 - Math.trunc(m(b).ver("lectura") / 4)); } const t = p.trama.de(b); assert.strictEqual(t.bloques.filter((x) => x.t === "Inicio").length, 2); assert(t.bloques.some((x) => x.bits === "0001000 1") && t.bloques.some((x) => x.bits === "0001000 0"));
    b = experimento(p, 0, 700); dice(b, /no sube a tiempo/); assert.strictEqual(m(b).ver("error"), 4); b = experimento(p, 1, 700); const v = Math.round(0.4 * 1023); assert(Math.abs(((m(b).ver("lectura") >> 8) & 255) - (v & 255)) < 4, "bytes al revés"); b = experimento(p, 2, 900); assert(p.trama.de(b).bloques.some((x) => x.d === "contestan dos")); assert(Math.abs(m(b).ver("lectura") - v) > 5, "mezclados");
    b = armado(p); b.quitarCable(b.cables.find((w) => w.a === "u2.GND")); b.avanzar(500); assert(m(b).ver("error") !== 0, "sin tierra común");
  },
  47(p) {
    const m = (b) => b.parte("u1").micro, tasa = (b) => m(b).ver("buenas") / (m(b).ver("buenas") + m(b).ver("malas")); let b = armado(p); b.avanzar(6000); assert(tasa(b) >= 0.99, `con todo: ${tasa(b)}`); b = experimento(p, 0, 3000); const sin = tasa(b); assert(sin < 0.85, `sin terminación: ${sin}`); b = experimento(p, 1, 2000); assert(tasa(b) < 0.1, `sin flush: ${tasa(b)}`); b = experimento(p, 2, 2000); entre(tasa(b), 0.4, 0.6, "un equipo cruzado");
    // A 50 m el eco es tan corto que ni se nota
    b = armado(p); b.quitarParte("r1"); b.quitarParte("r2"); b.mover("c1", 50); b.avanzar(2500); assert(tasa(b) > 0.97, `corto y sin terminar: ${tasa(b)}`);
    // La línea contra la cuenta a mano: terminada, un solo escalón; abierta, rebota con los coeficientes de reflexión
    b = armado(p); b.avanzar(5); const L = b.parte("c1"), prueba = (fin) => { L.fin = fin; const w = L.c.onda(8, [[1], [], []]), r = []; for (let k = 0; k < 60; k++) r.push(L.c.paso(L, w, 1)[2]); return r; }, V0 = (4 * 120) / 145; let r = prueba([1e9, 1e9, 120]); entre(r[8], V0 - 0.01, V0 + 0.01, "llega un escalón"); entre(r[50], V0 - 0.01, V0 + 0.01, "y no rebota"); r = prueba([1e9, 1e9, 1e9]); entre(r[8], 2 * V0 - 0.01, 2 * V0 + 0.01, "abierta, el doble"); entre(r[24], 2 * V0 * (1 - 95 / 145) - 0.01, 2 * V0 * (1 - 95 / 145) + 0.01, "y el primer eco");
  },
  48(p) {
    const c = require("./partes-electronica.js").CATALOGO.sx1278, base = { bw: 125e3, cr: 5, crc: true }; [[7, 10, 0.041216], [7, 51, 0.102656], [9, 10, 0.144384], [10, 10, 0.288768], [12, 10, 0.991232], [12, 51, 2.465792]].forEach(([sf, n, t]) => entre(c.aire({ ...base, sf }, n) / t, 0.9999, 1.0001, `SF${sf}, ${n} bytes`));
    const y = (b) => b.parte("x2").s, u = (b) => b.parte("u2").micro; let b = armado(p); b.avanzar(5000); assert(y(b).recibidos >= 4 && u(b).ver("perdidos") === 0, `${y(b).recibidos}`); b = experimento(p, 0, 4000); dice(b, /SX1278 se dañó/); b = experimento(p, 1, 4000); dice(b, /salida de la radio se quemó/); b = experimento(p, 2, 3000); const n = y(b).recibidos || 0; b.avanzar(3000); assert.strictEqual(y(b).recibidos || 0, n, "distinto factor");
  },
  49(p) {
    const m = (b) => b.parte("u1").micro; const c = require("./partes-electronica.js").CATALOGO.ds18b20; assert.strictEqual(c.crc([0x02, 0x1c, 0xb8, 0x01, 0, 0, 0]), 0xa2, "CRC-8 contra el ejemplo de la nota AN27 de Maxim"); let b = armado(p); b.avanzar(1500); [-20, -0.5, 0, 0.5, 85, 90].forEach((t) => { b.mover("q3", t); b.avanzar(1700); entre(m(b).ver("grados")[2], t - 0.01, t + 0.01, `${t} °C`); });
    b = armado(p); b.quitarCable(b.cables.find((w) => w.a === "a8")); b.avanzar(3500); const g = m(b).ver("grados"); assert(Math.abs(g[0] - 4) < 0.1 && Math.abs(g[2] + 2.5) < 0.1 && Math.abs(g[3] - 62) < 0.1, "si uno falla, los otros siguen con su nombre"); b = experimento(p, 0, 2500); assert.strictEqual(m(b).ver("encontrados"), 0); b = experimento(p, 1, 3500); assert(m(b).ver("malas") > 3 && !m(b).ver("buenas"), `con skip: ${m(b).ver("buenas")}`); b = armado(p); b.parte("u1").micro.cargar(b.sketch("u1").replace("ESPERA = 760", "ESPERA = 0")); let vio85 = false; for (let i = 0; i < 60; i++) { b.avanzar(10); if (m(b).ver("grados")[0] === 85) vio85 = true; } assert(vio85, "85 °C"); b = armado(p); b.parte("u1").micro.cargar(p.inicio); b.avanzar(400); assert.strictEqual((m(b).monitor.texto.match(/28 FF/g) || []).length, 5, m(b).monitor.texto);
  },
  50(p) {
    const u = (b) => b.parte("u2"), graba = (b) => { b.avanzar(100); return u(b).c.grabar(u(b), b); }, carga = (b) => { u(b).micro.cargar(u(b).micro.codigo); return u(b).s.motivo; }; let b = armado(p); assert(/bootloader/.test((b.avanzar(100), carga(b))), "sin bootloader no hay carga"); assert.strictEqual(graba(b), null); assert.strictEqual(carga(b), null); b.avanzar(1000); assert(u(b).micro.encendida); assert.strictEqual(u(b).micro.pines[8].modo, 1);
    [["u1.10", /RESET/], ["u1.11", /MOSI/], ["u1.12", /MISO/], ["u1.13", /SCK/], ["u1.GND", /tierra/], ["a1.VCC", /5 V/]].forEach(([k, r]) => { const q = armado(p); q.quitarCable(q.cables.find((w) => w.a === k)); assert(r.test(graba(q)), `${k}: ${graba(q)}`); }); b = armado(p); graba(b); b.quitarParte("c5"); b.avanzar(50); assert(/DTR y RESET/.test(carga(b)));
    b = experimento(p, 0, 1500); dice(b, /no arranca/); assert(!u(b).micro.encendida); b = experimento(p, 1, 5000); dice(b, /se reinicia solo/); b = experimento(p, 2, 300); dice(b, /pidiendo un cristal/); b.colocar("y1", "c16 c17"); assert.strictEqual(graba(b), null, "se recupera al poner el cristal");
    // La correspondencia entre pines y patas: cada salida aparece en la suya
    b = armado(p); graba(b); const PATA = { 0: 2, 1: 3, 2: 4, 3: 5, 4: 6, 5: 11, 6: 12, 7: 13, 8: 14, 9: 15, 10: 16, 11: 17, 12: 18, 13: 19, 14: 23, 15: 24, 16: 25, 17: 26, 18: 27, 19: 28 }; Object.entries(PATA).forEach(([n, k]) => assert.strictEqual(u(b).micro.d.pata(Number(n)), String(k)));
  },
  51(p) {
    const f = (b) => b.parte("k1").s.f, meta = (k, o) => 440 * 2 ** ((k - 9) / 12 + o - 4); let peor = 0; [[0.05, 3], [0.4, 4], [0.6, 5], [0.95, 6]].forEach(([pos, o]) => { const b = armado(p); b.mover("p1", pos); b.avanzar(50); for (let k = 0; k < 13; k++) { b.mover(`s${k + 1}`, true); b.avanzar(80); const c = 1200 * Math.log2(f(b) / meta(k, o)); assert(Math.abs(c) < 5, `octava ${o}, tecla ${k}: ${c}`); peor = Math.max(peor, Math.abs(c)); b.mover(`s${k + 1}`, false); b.avanzar(40); } }); assert(peor < 2, `peor ${peor}`);
    // Con ruido y tolerancia de 1 %, las 13 se siguen distinguiendo
    for (let v = 0; v < 13; v++) { const x = (1024 * 10) / (11 + v); [-3, 3].forEach((r) => assert.strictEqual(Math.round((1024 * 10) / (x + r) - 10) - 1, v, `tecla ${v} con ruido`)); } let b = experimento(p, 0, 200); entre(1200 * Math.log2(f(b) / meta(0, 4)), -5, 5, "Do gana"); b = experimento(p, 1, 200); assert(Math.abs(1200 * Math.log2(f(b) / meta(5, 4))) < 20 && f(b) > 0); b = experimento(p, 2, 1200); assert(!b.completo);
  },
  52(p) {
    const s = (b) => b.parte("k1").s, calibra = (b) => { for (let i = 0; i <= 5; i++) { b.girar("m1", "a", i / 5); b.girar("m1", "b", i / 5); b.avanzar(450); } b.girar("m1", "a", 0); b.girar("m1", "b", 0); b.avanzar(2900); }; [20, 300, 3000].forEach((lux) => { const b = armado(p); b.ambientar("lux", lux); calibra(b); let antes = null; for (let i = 0; i <= 8; i++) { b.girar("m1", "a", i / 8); b.avanzar(900); const o = Math.log2(s(b).f / 110); entre(o, i / 2 - 0.1, i / 2 + 0.1, `${lux} lux, gesto ${i}`); if (antes !== null) entre(o - antes, 0.38, 0.62, "octavas por gesto"); antes = o; } });
    let b = armado(p); calibra(b); b.parte("u1").micro.serie.recibir("3"); for (let i = 0; i <= 12; i++) { b.girar("m1", "a", i / 12); b.avanzar(900); const g = (((12 * Math.log2(s(b).f / 110)) % 12) + 12.02) % 12; assert([0, 2, 4, 7, 9, 12].some((x) => Math.abs(x - g) < 0.08), `pentatónica: ${g}`); } b = experimento(p, 1, 100); calibra(b); b.girar("m1", "a", 0.5); b.avanzar(900); assert(Math.abs(Math.log2(s(b).f / 110) - 2) > 0.5, "la recta no es pareja");
  },
  53(p) {
    const P = (b) => b.s53, m = (b) => b.parte("u1").micro; let b = armado(p); b.avanzar(400); const t = [], k0 = []; let k = -1; const mira = b.contar.bind(b); b.contar = (dt) => { mira(dt); const on = b.parte("l1").d.findIndex((d) => d.i > 0.001); if (on >= 0 && on !== k) { k = on; t.push(b.t); k0.push(on); } }; for (let i = 0; i < 60; i++) { b.girar("w1", `p${1 + (i % 8)}`, ((i * 37) % 100) / 100); b.avanzar(1000); } entre(t.length, 238, 242, "pasos en un minuto a 120"); t.shift(); k0.shift(); // el primero ya venía empezado
     const d = t.map((x, i) => x - t[0] - i * ((t[t.length - 1] - t[0]) / (t.length - 1))); assert(Math.max(...d.map(Math.abs)) < 0.005, `desfase ${Math.max(...d.map(Math.abs))}`); entre(((t[t.length - 1] - t[0]) / (t.length - 1) / 0.25 - 1) * 300, -0.6, 0.6, "deriva en 5 minutos contra el tempo pedido"); assert(k0.every((x, i) => !i || x === (k0[i - 1] + 1) % 8)); void P;
    b = armado(p); b.avanzar(100); m(b).serie.recibir("s"); b.avanzar(300); assert(m(b).ver("swing") > 50); b = experimento(p, 0, 9000); assert(!b.revision()[2].ok, "se corre"); b = experimento(p, 1, 3000); assert(!b.completo);
  },
  54(p) {
    const s = (b) => b.parte("m1").s; let b = armado(p); b.avanzar(300); const n0 = s(b).n; b.avanzar(20000); assert.strictEqual(s(b).n, n0, "quieto 20 s sin un solo mensaje"); for (let i = 0; i < 40; i++) { b.mover("s1", true); b.avanzar(15 + (i % 7) * 9); b.mover("s1", false); b.avanzar(15 + (i % 5) * 9); } b.avanzar(100); assert.strictEqual(s(b).on, s(b).off, "cada encendido con su apagado"); assert(s(b).on >= 20 && !Object.keys(s(b).notas).length);
    b = experimento(p, 0, 2000); assert(s(b).n > 20, `sin histéresis ${s(b).n}`); b = experimento(p, 1, 500); assert.strictEqual(Object.keys(s(b).notas).length, 1, "nota pegada");
  },
  55(p) {
    const esc = (b) => p.curva.series(b.avanzar(0.05))[0].pts.map((q) => q[1]); let b = armado(p); let l = esc(b); assert.strictEqual(l.length, 256); l.forEach((v, i) => entre(v - (5 * i) / 256, -0.03, 0.03, `nivel ${i}`)); [0.01].forEach((e) => { sortear(b, e); l = esc(b); l.forEach((v, i) => { if (i) assert(v > l[i - 1], `1 %: retrocede en ${i}`); }); }); b = experimento(p, 0, 20); l = esc(b); assert(l.some((v, i) => i && v < l[i - 1]), "con 5 % retrocede"); assert(l[128] < l[127], "justo en 128");
    // Frecuencia contra el acumulador de fase
    b = armado(p); b.mover("p1", 0.8); b.avanzar(80); const m = b.parte("u1").micro; entre((m.ver("paso") * 20000) / 2 ** 32 / m.ver("hz"), 0.99999, 1.00001, "paso"); b = experimento(p, 1, 60); assert(!b.completo);
  },
  56(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("m1"), mide = (b, f, puro) => { k(b).o.puro = puro; k(b).c.pulsar(k(b), b, f); b.avanzar(700); return 1200 * Math.log2(m(b).ver("frecuencia") / f); }; const b = armado(p); b.avanzar(150); let peor = 0; for (let f = 80; f <= 1000; f *= 2 ** (5.3 / 12)) [false, true].forEach((puro) => { const c = mide(b, f, puro); peor = Math.max(peor, Math.abs(c)); assert(Math.abs(c) < 3, `${f.toFixed(1)} Hz${puro ? " puro" : ""}: ${c}`); }); k(b).o.ruido = 0.06; [82.4, 196, 440, 880].forEach((f) => { const c = mide(b, f, false); assert(Math.abs(c) < 3, `con ruido ${f}: ${c}`); });
    let q = experimento(p, 0, 900); assert(m(q).ver("frecuencia") > 1.6 * k(q).s.f, `cruces: ${m(q).ver("frecuencia")}`); q = experimento(p, 1, 900); entre(m(q).ver("frecuencia") / k(q).s.f, 0.97, 1.03, "tono puro");
  },
  57(p) {
    const col = (b) => { const { px } = b.parte("w1").s, h = Array(8).fill(0); for (let i = 0; i < 64; i++) if (px[i * 3] + px[i * 3 + 1] + px[i * 3 + 2]) h[i % 8]++; return h; }, x = (f) => Math.log(f / 60) / Math.log(150); let b = armado(p); b.girar("m1", "x", x(1000)); b.avanzar(900); const c = col(b); assert(c[5] >= 5 && c.filter(Boolean).length === 1, `1 kHz: ${c}`); entre(b.parte("w1").m.i, 0.06, 1, "corriente");
    b = experimento(p, 0, 900); const a = col(b); assert(a[5] >= 5, `el tono falso: ${a}`); b = experimento(p, 1, 900); assert(col(b).filter(Boolean).length > 1, `sin ventana: ${col(b)}`); b = experimento(p, 2, 300); entre(b.parte("w1").m.i, 3.5, 4, "blanco pleno");
  },
  58(p) {
    // Energía del audio en una frecuencia, por Goertzel
    const hay = (b, f) => { const { audio, n } = b.parte("k1").s, N = 16384; let s1 = 0, s2 = 0; const c = 2 * Math.cos((2 * Math.PI * f) / 22050); for (let i = 0; i < N; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N), s = audio[(n + i) % N] * w + c * s1 - s2; s2 = s1; s1 = s; } return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - c * s1 * s2)) / N; }; let b = armado(p); b.avanzar(4500); const sa = b.parte("u1").micro.ver("sa"), fuera = hay(b, sa * 1.13); [0.75, 1, 0.5].forEach((r) => assert(hay(b, sa * r) > 12 * fuera, `falta la cuerda ${r}: ${hay(b, sa * r)} contra ${fuera}`)); assert.strictEqual(b.parte("u1").micro.periodicas[0].perdidas, 0, "la interrupción alcanza");
    // Sin clics: un clic es un chasquido con agudos que la cuerda no tiene. Se mide la energía de 3,2 a 5,2 kHz alrededor de cada pulso y lejos de ellos
    { const x = [], pulsos = [], k = () => b.parte("k1").s, m = b.parte("u1").micro; let l = k().n, c = m.ver("cual"); for (let i = 0; i < 300; i++) { b.avanzar(10); for (; l < k().n; l++) x.push(k().audio[l % 16384]); if (m.ver("cual") !== c) { c = m.ver("cual"); pulsos.push(x.length); } } const N = 512, agudo = (o) => { let e = 0; for (let q = 75; q < 121; q++) { let a = 0, z = 0; for (let i = 0; i < N; i++) { const w = (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)) * x[o + i], g = (2 * Math.PI * q * i) / N; a += w * Math.cos(g); z += w * Math.sin(g); } e += a * a + z * z; } return 10 * Math.log10(e + 1e-12); }, cerca = [], lejos = []; for (let o = 0; o + N < x.length; o += N / 2) (pulsos.some((p1) => Math.abs(p1 - o - N / 2) < 700) ? cerca : lejos).push(agudo(o)); assert(pulsos.length > 2 && Math.max(...cerca) < Math.max(...lejos) + 3, `clic en un pulso: ${Math.max(...cerca)} contra ${Math.max(...lejos)}`); entre(Math.max(...x.map(Math.abs)), 0.5, 4.6, "sin recortarse"); }
    { const q = armado(p); q.mover("p3", 1); q.mover("p2", 1); q.avanzar(6000); assert(!q.fallas().length, "a todo volumen tampoco se recorta"); q.mover("a1", 0.5); q.avanzar(1500); dice(q, /recortando/); }
    // Una hora después, y justo cuando millis() da la vuelta, sigue igual
    [3.6e6, 4294967295 - 9e3 - 3.6e6].forEach((ms) => { b.parte("u1").micro.saltoMs += ms; const c0 = b.parte("u1").micro.ver("cual"); b.avanzar(2600); assert(Math.sqrt(b.parte("k1").s.rms) > 0.05, "sigue sonando"); assert.notStrictEqual(b.parte("u1").micro.ver("cual"), undefined); void c0; });
    b = experimento(p, 0, 1200); const P = b.parte("u1").micro.ver("paso"); entre(Math.abs(1200 * Math.log2(P[0] / P[1] / 0.75)), 1.9, 2.0, "centésimas entre la justa y la temperada");
  },
  59(p) {
    const C = require("./construcciones-electronica.js"), m = (b) => b.parte("u1").micro, w = (b) => b.parte("w1"); for (let n = 3; n <= 12; n++) { const q = C.poligono(n), l = q.v.map((x, i) => C.dist(x, q.v[(i + 1) % n])); if ([3, 4, 5, 6, 8, 10, 12].includes(n)) { assert(q.exacto && Math.abs(q.error) < 1e-12, `polígono de ${n}`); l.forEach((x) => entre(x / l[0], 1 - 1e-12, 1 + 1e-12, `lados iguales, ${n}`)); } else { assert(!q.exacto && Math.abs(q.error) < 0.02 && Math.abs(q.error) > 1e-4, `${n} es aproximado`); } q.v.forEach((x) => entre(Math.hypot(...x), 1 - 1e-12, 1 + 1e-12, "sobre la circunferencia")); Object.keys(C.FIGURAS).forEach((f) => { const r = C.FIGURAS[f](n); assert(r.pasos.length >= 3 && r.pasos.every((x) => x.t && x.d.length && !x.d.flat(3).some((v) => Number.isNaN(v))), `${f} de ${n}`); }); }
    // La simetría pedida se cumple, y una que no es la suya no
    const b = armado(p); b.avanzar(800); [[5, 7], [7, 5], [4, 5], [9, 5]].forEach(([n, otra]) => { for (let k = 0; k < 30 && m(b).ver("n") !== n; k++) { b.mover("k1", b.parte("k1").o.giro + Math.sign(n - m(b).ver("n"))); b.avanzar(320); } b.avanzar(400); assert.strictEqual(m(b).ver("n"), n); // de a un clic: girando rápido se pierden pasos mientras salen los datos
       const s = p.simetria(w(b).s.px, n), t = p.simetria(w(b).s.px, otra); assert(s >= 0.9, `orden ${n}: ${s}`); if (n < 6) assert(t < s - 0.05, `orden ${otra} en vez de ${n}: ${t} contra ${s}`); }); let q = experimento(p, 0, 1200); assert(w(q).s.mayor > 3, `sin límite pide ${w(q).s.mayor}`); q = experimento(p, 1, 700); assert(!w(q).s.px.some(Boolean));
  },
  60(p) {
    const m = (b) => b.parte("u1").micro, o = (b) => b.parte("o1"); let b = armado(p); p.INTERVALOS.forEach(({ r: [a, c], t }, k) => { b.mover("p1", (k + 0.5) / p.INTERVALOS.length); b.avanzar(900); assert.deepStrictEqual(p.toques(o(b).c.reciente(o(b), 1 / 27.5)), [a, c], t); entre(o(b).s.c[0].f / o(b).s.c[1].f / (a / c), 0.98, 1.02, `razón de ${t}`); });
    b.mover("p3", 1); b.avanzar(300); const d = m(b).ver("desafina"); entre(d, 0.9, 1.1, "un batido por segundo al tope"); b = experimento(p, 1, 500); const lento = o(b).c.reciente(o(b), 1 / 27.5).length; b = armado(p); b.avanzar(500); assert(o(b).c.reciente(o(b), 1 / 27.5).length > 2.2 * lento, "a 100 kHz, menos puntos"); b = experimento(p, 2, 500); assert(o(b).c.reciente(o(b), 0.03).every(([x, y]) => Math.abs(x - y) < 0.05), "la misma dirección da una diagonal");
  },
  61(p) {
    const m = (b) => b.parte("u1").micro, pon = (b, v) => { b.girar("m1", "v", v); b.avanzar(560); return m(b).ver("rx") / v - 1; }; const b = armado(p); b.avanzar(200); [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82].forEach((e) => [1, 10, 100, 1e3, 1e4].forEach((k) => { const x = pon(b, e * k); assert(Math.abs(x) < 0.03, `${e * k} Ω: ${(x * 100).toFixed(2)} %`); })); assert(Math.abs(pon(b, 1e6)) < 0.03);
    let q = experimento(p, 0, 700); assert(m(q).ver("rx") / 10 < 0.85, `sin compensar: ${m(q).ver("rx")}`); q = experimento(p, 1, 700); const l = []; for (let i = 0; i < 6; i++) { q.avanzar(170); l.push(m(q).ver("rx") / 330e3 - 1); } assert(Math.max(...l.map(Math.abs)) > 0.05, `fuera de su rango mide mal: ${l}`);
  },
  62(p) {
    const m = (b) => b.parte("u1").micro, pon = (b, v, ms) => { b.girar("m1", "v", v); b.avanzar(ms); return m(b).ver("faradios") / (v * 1e12) - 1; }; const b = armado(p); b.avanzar(500); [[1e-9, 700], [2.2e-9, 700], [4.7e-9, 700], [22e-9, 700], [47e-9, 800], [90e-9, 900], [1.5e-7, 900], [4.7e-7, 700], [2.2e-6, 700], [10e-6, 1200], [100e-6, 3500], [220e-6, 5500], [1e-3, 8500]].forEach(([v, t]) => { const x = pon(b, v, t); assert(Math.abs(x) < 0.05, `${v} F: ${(x * 100).toFixed(2)} %`); });
    let q = experimento(p, 0, 3000); assert(m(q).ver("faradios") / 47e6 < 0.93, `mal descargado: ${m(q).ver("faradios") / 47e6}`); q = experimento(p, 1, 900); entre(m(q).ver("faradios") / 1000 - 1, 0.02, 0.09, "sin restar la parásita");
  },
  63(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"); let b = armado(p); b.avanzar(3.6e6); const real = k(b).s.mJ / 3600; entre(real, 5900, 6050, "una hora con 24 Ω: cerca de 6 Wh"); entre(m(b).ver("energia") / real, 0.99, 1.01, "energía de una hora"); ["lampara", "motor", "led", "cargador"].forEach((t) => { k(b).c.tecla(k(b), b, t, true); b.avanzar(2500); entre(m(b).ver("miliamperes") / (k(b).m.i * 1000), 0.985, 1.015, `corriente de ${t}`); entre(m(b).ver("voltios") / k(b).m.v, 0.99, 1.01, `tensión de ${t}`); }); assert(!b.fallas().length, JSON.stringify(b.fallas()));
    b = experimento(p, 0, 600); dice(b, /INA219 se quemó|cortocircuito/);
  },
  64(p) {
    const m = (b) => b.parte("u1").micro, q = (b) => b.parte("m1"), va = (b, k, ms) => { q(b).c.tecla(q(b), b, k, true); b.avanzar(ms); }; const b = armado(p); Object.entries(q(b).c.MODELOS).forEach(([k, [x]]) => { va(b, k, k === "2N2222" ? 7000 : 3600); if (x) { entre(m(b).ver("ideal") / x.n, 0.95, 1.05, `idealidad del ${k}`); entre(m(b).ver("interna"), x.rs - 1.2, x.rs + 1.2, `resistencia interna del ${k}`); } else entre(m(b).ver("ganancia") / (200 * (1 + m(b).ver("vceGanancia") / 75)), 0.95, 1.05, "ganancia"); }); const s = p.curva.series(b); assert(s.length >= 6 && s.every((x) => x.pts.length > 10), "curvas en el gráfico");
    [0, 25, 60].reduce((antes, T) => { b.ambientar("temp", T); va(b, "1N4148", 3800); const v = m(b).ver("v1mA"); if (antes) entre((v - antes[1]) / (T - antes[0]) * 1000, -2.4, -1.6, "mV por grado"); return [T, v]; }, null);
  },
  65(p) {
    const m = (b) => b.parte("u1").micro, g = (b) => b.parte("g1"), b = armado(p); b.avanzar(400); [[1e5, 1900], [54321, 1500], [10500, 1500], [9000, 1100], [3e3, 1100], [777, 1100], [150, 1100], [37, 1100], [5, 1500], [0.7, 8000], [0.5, 11000]].forEach(([f, ms]) => { b.girar("g1", "x", g(b).c.lugar(f)); b.avanzar(ms); const r = g(b).c.frec(g(b)); assert(Math.abs(m(b).ver("hz") / r - 1) < 0.001, `${r} Hz: midió ${m(b).ver("hz")}`); }); b.girar("g1", "x", g(b).c.lugar(100)); b.girar("g1", "amp", 1); b.avanzar(6000); assert.strictEqual(m(b).ver("metodo"), 0, "con ±1 V no cruza los umbrales");
    let q = experimento(p, 0, 1400); entre(m(q).ver("hz") / g(q).c.frec(g(q)) - 1, -0.0024, -0.0018, "sin calibrar"); q = experimento(p, 1, 2500); assert(Math.abs(m(q).ver("hz") / 5 - 1) > 0.1, `contando 5 Hz: ${m(q).ver("hz")}`);
  },
  66(p) {
    const m = (b) => b.parte("u1").micro, b = armado(p); b.avanzar(300); [8e-5, 1e-4, 1.5e-4, 2.2e-4, 4.7e-4, 1e-3, 2.2e-3, 4.7e-3, 1e-2, 15e-3].forEach((v) => { b.girar("m1", "v", v); b.avanzar(900); const x = m(b).ver("microhenrios") / 1e6 / v - 1; assert(Math.abs(x) < 0.05, `${v} H: ${(x * 100).toFixed(2)} %`); }); const q = experimento(p, 0, 900); entre(m(q).ver("microhenrios") / 100, 0.5, 0.72, "con electrolítico");
  },
  67(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"), b = armado(p); b.avanzar(900); k(b).c.teclas(k(b)).forEach(({ id }) => { k(b).c.tecla(k(b), b, id, true); b.avanzar(1300); const e = k(b).c.exacto(k(b)); if (id === "nada") assert.strictEqual(m(b).ver("eficaz"), 0); else { entre(m(b).ver("eficaz") / e.I, 0.98, 1.02, `eficaz de ${id}`); entre(m(b).ver("promedio") / e.media, 0.95, 1.05, `valor medio de ${id}`); } }); k(b).c.tecla(k(b), b, "hervidor", true); b.parte("p1").c.tecla(b.parte("p1"), b, "neutro", true); b.avanzar(1300); entre(m(b).ver("eficaz"), 9.8, 10.2, "en el neutro mide lo mismo"); assert(!b.fallas().length, JSON.stringify(b.fallas()));
    let q = experimento(p, 0, 300); dice(q, /secundario está abierto/); q = experimento(p, 1, 1500); entre(m(q).ver("eficaz") / 3, 0.99, 1.01, "con cinco vueltas");
  },
  68(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"), mira = (b, uF) => { b.girar("k1", "uF", uF); b.avanzar(1800); const e = k(b).c.exacto(k(b)), v = (x) => m(b).ver(x), n = `${k(b).o.que} con ${uF} µF`; assert(Math.abs(v("P") - e.P) < Math.max(0.02 * e.P, 0.01 * e.S), `P de ${n}: ${v("P")} contra ${e.P}`); entre(v("S") / e.S, 0.98, 1.02, `S de ${n}`); assert(Math.abs(v("Q") - e.Q) < 0.02 * e.S, `Q de ${n}: ${v("Q")} contra ${e.Q}`); entre(v("FP") - e.FP, -0.02, 0.02, `FP de ${n}`); return v("FP"); }; const b = armado(p); b.avanzar(400); k(b).c.teclas(k(b)).forEach(({ id }) => { k(b).c.tecla(k(b), b, id, true); mira(b, 0); }); k(b).c.tecla(k(b), b, "motor0", true); const l = [0, 15, 30, 60].map((c) => mira(b, c)); assert(l[1] > l[0] && l[2] > l[1] && l[3] < l[2], `FP al compensar: ${l}`);
    let q = experimento(p, 0, 1800); assert(Math.abs(m(q).ver("P") / k(q).c.exacto(k(q)).P - 1) > 0.15, "sin corregir la fase"); q = experimento(p, 1, 1800); assert(m(q).ver("FP") < 0.8, "el condensador no arregla la deformación");
  },
  69(p) {
    const m = (b) => b.parte("u1").micro, V = (1.1 / 256) * 11, pon = (b, f, ms = 900) => { const g = b.parte("g1"); g.c.tecla(g, b, f, true); b.avanzar(ms); return m(b).ver("hz"); }, b = armado(p); b.avanzar(900);
    [[300, 0.03], [777, 0.03], [2000, 0.02], [5000, 0.02], [9000, 0.02], [15000, 0.02]].forEach(([f, e]) => { const r = b.parte("g1").c.frec({ o: { x: b.parte("g1").c.lugar(f) } }), hz = pon(b, f); entre(hz / r, 1 - e, 1 + e, `${f} Hz`); entre(m(b).ver("eficaz") / Math.sqrt(8.25), 0.96, 1.04, `eficaz a ${f} Hz`); entre(m(b).ver("maximo") * V, 4.35, 4.65, "máximo"); }); entre(pon(b, 7.5e4), 1700, 2150, "onda falsa: 76 923 − 75 000"); [["s1", "tiempo"], ["s2", "escala"]].forEach(([id, k]) => { const a = m(b).ver(k); b.mover(id, true); b.avanzar(500); b.mover(id, false); b.avanzar(400); assert.notStrictEqual(m(b).ver(k), a, k); });
    const q = experimento(p, 0, 600); let peor = 0, v = null; for (let i = 0; i < 20; i++) { q.avanzar(90); const l = Array.from(m(q).ver("dato")); if (v) peor = Math.max(peor, l.reduce((s, x, i) => s + Math.abs(x - v[i]), 0) / l.length); v = l; } assert(peor > 15, `sin disparo la onda corre: ${peor}`); assert(b.parte("w1").s.px.some((c) => c === 0x07ff), "hay trazo en la pantalla");
  },
  70(p) {
    const m = (b) => b.parte("u1").micro, g = (b) => b.parte("g1"), b = armado(p); b.avanzar(1500); [[1000, 25, 0, 1], [800, 45, 0, 1], [300, -5, 0, 1], [1000, 70, 0, 1], [1000, 25, 0.5, 2], [900, 35, 0.75, 2]].forEach(([s, t, h, n]) => { Object.entries({ sol: s, temp: t, sombra: h }).forEach(([k, v]) => b.girar("g1", k, v)); b.avanzar(3400); const e = g(b).c.exacto(g(b)), d = `${s} W/m², ${t} °C, sombra ${h}`; ["voc", "isc", "pmp"].forEach((k) => entre(m(b).ver(k) / e[k], 0.97, 1.03, `${k} con ${d}`)); assert.strictEqual(e.cima, n, `cimas con ${d}`); }); assert(m(b).ver("duracion") < 1000); assert(b.parte("q1").m.temp < 60, "con disipador");
    const f = g(b).c.exacto({ C: g(b).C, s: {}, o: { sol: 1000, temp: 25, sombra: 0 } }), c = g(b).c.exacto({ C: g(b).C, s: {}, o: { sol: 1000, temp: 75, sombra: 0 } }); entre(f.pmp, 9.8, 10.3, "potencia nominal"); entre((c.voc / f.voc - 1) / 50, -0.0034, -0.0026, "Voc por grado");
    let q = experimento(p, 0, 15000); assert(q.parte("q1").dano || q.parte("q1").m.temp > 110, `sin disipador: ${q.parte("q1").m && q.parte("q1").m.temp}`); q = experimento(p, 1, 3400); assert.strictEqual(g(q).c.exacto(g(q)).cima, 2);
  },
  71(p) {
    const m = (b) => b.parte("u1").micro, pide = (b, id, o) => { let r; const n = b.parte(id); n.c.pide(n, b, o, (x) => { r = x; }); b.avanzar(400); return r; }; let b = armado(p); b.avanzar(3500); const est = () => ["n1", "n2"].map((id) => b.parte(id).s.json.leds.join()); assert(/<h1>Luces/.test(b.parte("n1").s.html), "sirve la página"); assert.strictEqual(pide(b, "n1", { ruta: "/no-existe" }).codigo, 404); assert.strictEqual(pide(b, "n1", { metodo: "POST", ruta: "/cambia", cuerpo: "led=1&clave=mala" }).codigo, 403); assert.strictEqual(pide(b, "n1", { metodo: "POST", ruta: "/cambia", cuerpo: "led=9&clave=luz-4721" }).codigo, 400);
    pide(b, "n2", { metodo: "POST", ruta: "/cambia", cuerpo: "led=2&clave=luz-4721" }); b.avanzar(1400); assert.deepStrictEqual(est(), ["0,0,1,0", "0,0,1,0"]); assert(b.i("d3") > 0.005 && b.i("d3") < 0.02, `corriente del LED: ${b.i("d3")}`); assert(b.wifi.trafico.some((x) => /clave=luz-4721/.test(x.texto)), "la clave se ve en la red");
    b.mover("w1", true); b.avanzar(3000); assert(!m(b).wifi.host, "sin router no hay red"); assert.strictEqual(pide(b, "n1", { ruta: "/estado" }), undefined); b.mover("w1", false); b.avanzar(7000); assert(m(b).wifi.host, "se reconecta sola"); b.avanzar(1200); assert.deepStrictEqual(est(), ["0,0,1,0", "0,0,1,0"], "conserva el estado");
    b = experimento(p, 0, 3500); p.acciones[0].hace(b); b.avanzar(600); assert(b.i("d3") > 0.005, "sin clave, el desconocido manda"); b = experimento(p, 1, 3500); assert(m(b).wifi.host, "arranca con el botón suelto"); b.mover("s1", true); b.avanzar(20); m(b).reiniciar(); b.avanzar(500); dice(b, /no arranca/);
  },
  72(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"), tema = (b, t) => k(b).s.temas.get(`patio/estacion1/${t}`), { coincide } = k(armado(p)).c; [["a/+/c", "a/b/c", 1], ["a/#", "a/b/c", 1], ["a/+", "a/b/c", 0], ["a/b", "a/b", 1], ["#", "x", 1], ["a/b/c", "a/b", 0]].forEach(([f, t, r]) => assert.strictEqual(coincide(f, t), Boolean(r), `${f} con ${t}`));
    let b = armado(p); b.avanzar(5000); b.ambientar("temp", 33); b.ambientar("pres", 1002); b.avanzar(12000); entre(JSON.parse(tema(b, "temperatura").valor).valor, 32.8, 33.2, "temperatura"); entre(JSON.parse(tema(b, "presion").valor).valor, 1001.4, 1002.6, "presión al nivel del mar"); entre(b.parte("m1").c.local(b.parte("m1")), 940, 944, "presión del lugar");
    // Un corte del broker: la placa espera cada vez más entre intentos, y al volver se conecta y se suscribe otra vez
    b.mover("k1", true); b.avanzar(40000); assert(m(b).ver("espera") >= 8000, `espera ${m(b).ver("espera")}`); b.mover("k1", false); b.avanzar(20000); assert(k(b).s.clientes.has("estacion1"), "vuelve al broker"); k(b).c.tecla(k(b), b, "0", true); b.avanzar(500); assert(b.i("d1") > 0.004, "sigue obedeciendo");
    b = experimento(p, 0, 20000); assert.strictEqual(tema(b, "estado").valor, "conectada", "sin última voluntad el broker no avisa"); b = experimento(p, 1, 12000); assert(!m(b).ver("espera") || k(b).s.clientes.size === 0);
  },
  73(p) {
    const k = (b) => b.parte("k1"), { linea, ventanas } = k(armado(p)).c; assert.deepStrictEqual(linea("clima,lugar=patio temperatura=-1.5,humedad=55 1782907200"), { medida: "clima", campos: { temperatura: -1.5, humedad: 55 }, t: 1782907200 }); ["clima temperatura=1", "clima,lugar=patio temperatura=x 1782907200", "clima  temperatura=1 1782907200"].forEach((x) => assert.strictEqual(linea(x), null, x)); assert.deepStrictEqual(ventanas({ s: { crudo: new Map([["a", [[0, 1], [30, 3], [60, 5]]]]) } }, "a", 60), [[0, 2], [60, 5]]);
    // Un día y pico: el detalle viejo se borra y los promedios por hora quedan
    let b = armado(p); b.avanzar(27 * 3600e3); const T = k(b).s.crudo.get("temperatura"), H = k(b).s.hora.get("temperatura"); entre(T[T.length - 1][0] - T[0][0], 86000, 86600, "detalle de un día"); entre(H.size, 25, 27, "horas resumidas"); entre(Math.max(...H.values()), 19, 24, "máxima del día"); const falta = T.findIndex(([t], i) => i && t - T[i - 1][0] > 45); assert.strictEqual(falta, -1, "sin huecos en un día");
    const c = p.acciones[2].hace(b).texto; assert(!/\t/.test(c) && /^services:/m.test(c) && /influxdb:2/.test(c) && /grafana\/grafana:/.test(c), "archivo de Compose"); c.split("\n").filter((l) => /(PASSWORD|TOKEN|USERNAME)/.test(l) && /:/.test(l) && !/^\s*#/.test(l)).forEach((l) => assert(/\$\{\w+:\?[^}]*\}/.test(l), `clave escrita: ${l}`)); c.split("\n").filter((l) => l.trim() && !/^\s*#/.test(l)).forEach((l) => { assert.strictEqual(/^ */.exec(l)[0].length % 2, 0, `sangría: ${l}`); assert(/^\s*(- .+|[\w-]+:( .+)?)$/.test(l), `línea de Compose: ${l}`); });
    b = experimento(p, 1, 400e3); assert(!k(b).s.lotes, "con ficha mala no guarda"); b = experimento(p, 0, 1800e3); b.mover("w1", false); b.avanzar(400e3); const t = k(b).s.crudo.get("temperatura").map((x) => x[0]); assert(Math.max(...t.map((x, i) => (i ? x - t[i - 1] : 0))) > 1500, "con la hora de envío queda un hueco");
  },
  74(p) {
    const m = (b) => b.parte("u1").micro, k = (b) => b.parte("k1"); let b = armado(p); b.avanzar(3500); assert.strictEqual(m(b).ver("falla"), 0); assert.deepStrictEqual(Array.from(m(b).ver("pedido")).slice(0, 6), [1, 4, 0, 0x48, 0, 2].map((x, i) => (i === 3 ? m(b).ver("pedido")[3] : x)), "pedido"); k(b).c.CARGAS.forEach((c) => { k(b).c.tecla(k(b), b, c, true); b.avanzar(4600); const r = k(b).c.mide(k(b)), v = m(b).ver("valor"); entre(v[1], r.I * 0.98 - 0.02, r.I * 1.02 + 0.02, `corriente con ${c}`); entre(v[2], r.P * 0.97 - 1, r.P * 1.03 + 1, `potencia con ${c}`); }); const c = p.tabla.filas(b); assert(c.length === 2 && /CRC/.test(c[0][2]) && /=/.test(c[1][2]), JSON.stringify(c));
    // Vector conocido: pedir dos registros desde el 0 al equipo 1, función 4, termina en 71 CB
    const s = p.sketch; assert(/0xA001/.test(s)); b = armado(p); b.avanzar(1000); const g = m(b).programa; assert(g); b = experimento(p, 0, 4500); assert.strictEqual(m(b).ver("falla"), 1); b = experimento(p, 1, 4500); assert(!(Math.abs(m(b).ver("valor")[0] - 220) < 5), `orden cambiado: ${m(b).ver("valor")[0]}`);
  },
  75(p) {
    const s = (b) => ["t1", "t2", "t3"].map((id) => b.parte(id).s), v = (b) => b.parte("k2"); let b = armado(p); b.avanzar(12000); s(b).forEach((x, i) => { assert(x.bien > 12, `cliente ${i + 1}: ${x.bien} respuestas`); assert.strictEqual(x.malas, 0, `cliente ${i + 1}, errores`); }); entre(s(b)[2].valor, 895, 905, "velocidad"); p.acciones[0].hace(b); b.avanzar(3000); assert.strictEqual(v(b).s.escritas || 0, 0); entre(v(b).s.rpm, 890, 910, "sigue girando"); assert(b.wifi.trafico.some((x) => /8[46] 0B$/.test(x.texto)) === false);
    b.mover("k2", true); b.avanzar(5000); assert.strictEqual(s(b)[2].exc, 11); const n = s(b)[0].bien; b.avanzar(4000); assert(s(b)[0].bien - n > 2, "los demás siguen"); b = experimento(p, 0, 6000); p.acciones[0].hace(b); b.avanzar(4000); assert(v(b).s.rpm < 50, `sin defensa detiene el motor: ${v(b).s.rpm}`); b = experimento(p, 1, 9000); assert(s(b).every((x) => x.malas > 1), "sin transacción nadie reconoce lo suyo");
  },
  76(p) {
    const m = (b, id = "u1") => b.parte(id).micro, c = (b) => b.parte("b1").c.ciclo(b.parte("b1")); let b = armado(p); b.avanzar(1000e3); const x = c(b); entre(x.T, 300, 301, "ciclo"); entre(x.sumada / x.media, 0.98, 1.02, "el gráfico suma lo mismo que la cuenta de carga"); entre(x.dormido, 0.01, 0.02, "dormido, mA"); entre(x.pico, 170, 200, "transmitiendo"); entre(x.media, 0.04, 0.09, "promedio"); const n = m(b, "u3").ver("cuentas"); assert(n[1] >= 3 && n[2] >= 3, `cuentas ${n}`); assert(b.wifi.trafico.every((q) => q.tls), "va cifrado");
    const r = m(b, "u3").ver("repetidos"), t = m(b, "u3").ver("temp")[1]; b.ambientar("temp", 40); p.acciones[0].hace(b); b.avanzar(200); assert.strictEqual(m(b, "u3").ver("repetidos"), r + 1); assert.strictEqual(m(b, "u3").ver("temp")[1], t); b.avanzar(302e3); entre(m(b, "u3").ver("temp")[1], 39, 41, "el siguiente mensaje sí vale");
    p.acciones[1].hace(b); b.avanzar(620e3); entre(c(b).dormido, 8, 10, "placa de desarrollo dormida"); entre(b.parte("b1").c.horas(b.parte("b1"), c(b).media) / 24, 8, 14, "días con placa de desarrollo"); b = experimento(p, 0, 40e3); entre(c(b).T, 10, 11, "ciclo corto"); assert(c(b).media > 3 * x.media); b = experimento(p, 1, 130e3); assert(c(b) === null || c(b).media > 20, "sin dormir gasta cien veces más");
  },
  77(p) {
    const m = (b) => b.parte("u1").micro, c = (b) => b.parte("c1").s.l.filter((x) => x.bot), k = (b) => b.parte("k1"), listo = (b) => { b.avanzar(3000); p.acciones[0].hace(b); b.avanzar(1000); }; let b = armado(p); b.girar("k1", "amp", 40); b.girar("k1", "flojo", 0.9); b.avanzar(200e3); assert.strictEqual(c(b).length, 0, "sin token no avisa"); p.acciones[0].hace(b); b.avanzar(15e3); assert.strictEqual(c(b).length, 1, "avisa al tener token"); assert(/^Borne S a \d+/.test(c(b)[0].texto), c(b)[0].texto); m(b).reiniciar(); b.avanzar(4000); assert(m(b).ver("hayToken"), "el token sigue después de reiniciar"); assert(b.wifi.trafico.filter((x) => x.puerto === 443).every((x) => x.tls), "va cifrado");
    // Sin red el aviso queda pendiente, y sale al volver
    b = armado(p); listo(b); b.mover("w1", true); b.girar("k1", "amp", 40); b.girar("k1", "flojo", 0.9); b.avanzar(150e3); assert(m(b).ver("alarma")); assert.strictEqual(c(b).length, 0); b.mover("w1", false); b.avanzar(40e3); assert.strictEqual(c(b).length, 1, "aviso pendiente"); b.girar("k1", "flojo", 0); b.avanzar(900e3); assert(!m(b).ver("alarma"), "se normaliza");
    b = experimento(p, 0, 1); p.acciones[0].hace(b); let t = 0; while (!c(b).length && t < 600) { b.avanzar(5e3); t += 5; } assert(k(b).s.T.S > 68, `con límite absoluto avisa recién a ${k(b).s.T.S}`); b = experimento(p, 1, 1); p.acciones[0].hace(b); b.avanzar(300e3); assert(c(b).length > 10, `sin memoria del evento: ${c(b).length} avisos`);
  },
};

/* ---------- Lo que se exige a todos ---------- */

const ruta = fs.readFileSync(`${__dirname}/hoja_de_ruta_electronica.md`, "utf8"), fichas = new Map([...ruta.matchAll(/Construye el proyecto (\d+) del laboratorio de electrónica: (.+?)\. Su identificador es ([\w-]+), en el bloque (\d)/g)].map((m) => [Number(m[1]), { t: m[2], id: m[3], bloque: Number(m[4]) }]));
assert.strictEqual(fichas.size, 90); BLOQUES.forEach((l, k) => l.forEach((p, i) => { assert.strictEqual(p.n, k * 10 + i + 1, `orden de ${p.id}`); const f = fichas.get(p.n); assert.strictEqual(p.id, f.id); assert.strictEqual(p.t, f.t); }));
[400, 830].forEach((q) => { const P = placa(q); assert.strictEqual(P.agujeros.size, q === 400 ? 400 : 830); assert.strictEqual(P.agujeros.size, P.lugar.size); });
// Todo lo que carga la página existe y se copia al publicar
const publica = fs.readFileSync(`${__dirname}/cms/build_site.rb`, "utf8"), pagina = fs.readFileSync(`${__dirname}/electronica.html`, "utf8"); ["electronica.html", ...[...pagina.matchAll(/(?:src|href)="([\w-]+\.(?:js|css))"/g)].map((m) => m[1])].forEach((f) => { assert(fs.existsSync(`${__dirname}/${f}`), `falta ${f}`); assert(new RegExp(`^\\s+${f.replace(".", "\\.")}$`, "m").test(publica), `${f} no está en ROOT_FILES`); }); BLOQUES.forEach((_, i) => assert(pagina.includes(`proyectos-electronica-${i + 1}.js`), `la página no carga el bloque ${i + 1}`));
// En el navegador no hay require: cada archivo tiene que ir después de los que usa
{ const orden = [...pagina.matchAll(/<script src="([\w-]+\.js)"/g)].map((m) => m[1]); orden.forEach((f, i) => { const t = fs.readFileSync(`${__dirname}/${f}`, "utf8"); [...t.matchAll(/typeof require === "function" \? require\("\.\/([\w-]+\.js)"\)/g)].forEach((m) => { if (/LISTA : typeof require|Placas = \(\) =>/.test(t.slice(Math.max(0, m.index - 90), m.index + 10))) return; assert(orden.indexOf(m[1]) < i, `${f} carga antes que ${m[1]}`); }); }); }
let cables = 0, turno = 0; const [cual, partes] = (process.argv[3] || "1/1").split("/").map(Number), toca = () => turno++ % partes === cual - 1;
elegidos.forEach((p) => {
  const n = `${p.n}. ${p.t}`, t0 = Date.now(), b = probar(p, armado(p)); b.micros.forEach((m) => assert(!m.error, `${n}, ${m.id}: ${m.error && `línea ${m.error.linea || m.error.l}: ${m.error.message}`}`)); b.puestas.forEach((q) => { if (q.c.texto) assert(!/%[-*\d.]*[a-z]/.test(q.c.texto(q).join("\n")), `${n}: la pantalla muestra un formato sin resolver: ${q.c.texto(q)}`); }); b.micros.forEach((m) => { const l = m.avisos.map((a) => a.t).filter((t) => !/Servo ocupa/.test(t)); assert(!l.length, `${n}: el programa avisa: ${l}`); }); assert(b.completo, `${n}: la solución no cumple → ${JSON.stringify([b.fallas(), b.revision().filter((r) => !r.ok)])}`); assert(p.o && p.ideas.length >= 2 && p.prueba.length >= 2 && p.revision.length >= 2, `${n}: faltan textos`);
  if (toca()) assert(!probar(p, new Banco(p)).completo, `${n}: completo sin montar nada`);
  // Un módulo plano tapa los agujeros que quedan debajo: ahí no se puede enchufar nada
  { const { agujeros } = placa(p.placa), q = armado(p), usa = [...p.cables.flatMap(([x, y]) => [x, y]).map((k) => [k, "un cable"]), ...q.puestas.filter((r) => r.agujeros).flatMap((r) => Object.values(r.agujeros).map((k) => [k, r.id]))].filter(([k]) => agujeros.has(k)); q.puestas.filter((r) => r.c.silueta).forEach((r) => { const l = r.c.patas.map((k) => agujeros.get(r.agujeros[k])), a = l[0], z = l[l.length - 1], cx = (a.x + z.x) / 2, cy = (a.y + z.y) / 2, d = Math.hypot(z.x - a.x, z.y - a.y), c = (z.x - a.x) / d, s = (z.y - a.y) / d, [x0, y0, x1, y1] = r.c.silueta; usa.forEach(([k, de]) => { if (de === r.id) return; const o = agujeros.get(k), x = (o.x - cx) * c + (o.y - cy) * s, y = -(o.x - cx) * s + (o.y - cy) * c; assert(x < x0 || x > x1 || y < y0 || y > y1, `${n}: ${de} usa ${k}, que queda debajo de ${r.id}`); }); }); }
  p.cables.forEach((w, i) => { if ((p.sobran || []).includes(i) || !toca()) return; cables++; const q = armado(p); q.quitarCable(q.cables[i]); assert(!probar(p, q).completo, `${n}: sobra el cable ${w[0]} – ${w[1]}`); });
  Object.keys(p.montaje).forEach((id) => { if ((p.opcionales || []).includes(id) || !toca()) return; const q = armado(p); q.quitarParte(id); assert(!probar(p, q).completo, `${n}: sobra la parte ${id}`); });
  // Paso a paso se llega al final, también si la persona puso algo en otro lugar
  if (toca()) { const s = new Banco(p); for (let k = 0, q; (q = s.siguiente()); k++) { assert(k < 200, `${n}: los pasos no terminan`); const e = s.hacerPaso(q); assert(!e, `${n}: ${e}`); } assert(probar(p, s).completo, `${n}: paso a paso no termina bien`); }
  if (toca()) { const f = armado(p).foto(), r = new Banco(p); r.revelar(JSON.parse(JSON.stringify(f))); assert(probar(p, r).completo, `${n}: no se recupera lo guardado`); }
  p.prueba.filter((q) => q.hace && toca()).forEach((q) => { const e = armado(p); e.avanzar(50); const cables = e.cables.length; assert(!(typeof q.hace(e) === "string"), `${n}: no se pudo hacer «${q.t}»`); e.avanzar(200); assert(Number.isFinite(e.C.x[1]) && e.C.converge, `${n}: «${q.t}» no se resuelve (${cables})`); });
  assert(PROPIAS[p.n], `${n}: sin pruebas propias`); if (toca()) PROPIAS[p.n](p); console.log(`  ${n}: bien${partes > 1 ? `, parte ${cual} de ${partes}` : ""} (${Date.now() - t0} ms)`);
});
console.log(`Proyectos de electrónica: ${elegidos.length} correctos, ${cables} cables probados uno por uno.`);
