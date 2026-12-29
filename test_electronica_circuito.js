// Prueba el motor de circuitos contra cálculos a mano. Uso: node test_electronica_circuito.js
const assert = require("assert"), { Circuito, zona } = require("./calculo-circuito.js");
const cerca = (v, meta, tol, que) => assert(Math.abs(v - meta) <= Math.abs(meta) * tol + 1e-9, `${que}: ${v} y se esperaba ${meta}`);
let n = 0; const caso = (t, f) => { f(); n++; };
const ROJO = { is: 0.0141 / Math.exp((1.9 - 0.0141 * 5) / (2 * 0.02585)), n: 2, rs: 5 };

caso("divisor con y sin carga", () => { let c = new Circuito(3); c.V(1, 0, 5, 0.001); c.R(1, 2, 5e3); c.R(2, 0, 5e3); c.resolver(); cerca(c.x[2], 2.5, 1e-4, "sin carga"); c.R(2, 0, 10e3); c.resolver(); cerca(c.x[2], 2, 1e-4, "con carga"); });
caso("puente de Wheatstone", () => { const c = new Circuito(4); c.V(1, 0, 10, 0.001); c.R(1, 2, 100); c.R(2, 0, 200); c.R(1, 3, 300); c.R(3, 0, 600); const g = c.R(2, 3, 50); c.resolver(); assert(Math.abs(g.i) < 1e-9, "equilibrado"); });
caso("corrientes de Kirchhoff", () => { const c = new Circuito(3), f = c.V(1, 0, 9, 0.5), a = c.R(1, 2, 330), b = c.R(2, 0, 470), d = c.R(2, 0, 680); c.resolver(); cerca(a.i, b.i + d.i, 1e-6, "nodo"); cerca(-f.i, a.i, 1e-6, "fuente"); });
caso("LED rojo con 220 Ω", () => { const c = new Circuito(3); c.V(1, 0, 5); c.R(1, 2, 220); const d = c.D(2, 0, ROJO); c.resolver(); assert(c.converge); cerca(d.i, 0.0141, 0.02, "corriente"); cerca(d.v, 1.9, 0.02, "caída"); });
caso("LED sin resistencia y al revés", () => { const c = new Circuito(2); c.V(1, 0, 5); const d = c.D(1, 0, ROJO); c.resolver(); assert(c.converge && d.i > 0.3, `sin resistencia ${d.i}`); const r = new Circuito(3); r.V(1, 0, 5); r.R(1, 2, 220); const q = r.D(0, 2, ROJO); r.resolver(); assert(r.converge && Math.abs(q.i) < 1e-9); });
caso("Zener", () => { const c = new Circuito(3); c.V(1, 0, 12); c.R(1, 2, 470); c.D(0, 2, { vz: 5.1 }); c.resolver(); assert(c.converge); cerca(c.x[2], 5.1, 0.03, "regulación"); });
caso("NPN: corte, activa y saturación", () => {
  const arma = (rb) => { const c = new Circuito(5); c.V(1, 0, 5); if (rb) c.R(1, 2, rb); c.R(1, 3, 220); c.D(3, 4, ROJO); const q = c.Q(4, 2, 0); c.resolver(); assert(c.converge, `rb ${rb}`); return q; };
  const s = arma(10e3); assert(s.vce < 0.3 && zona(s) === "saturación", `vce ${s.vce}`); cerca(s.ib, 0.43e-3, 0.03, "base"); cerca(s.ic, 0.0138, 0.03, "colector");
  const a = arma(470e3); assert(zona(a) === "activa" && a.vce > 1, `activa ${a.vce}`); cerca(a.ic / a.ib, 200, 0.05, "ganancia"); assert(zona(arma(0)) === "corte");
});
caso("PNP", () => { const c = new Circuito(4); c.V(1, 0, 5); c.R(2, 0, 10e3); c.R(3, 0, 220); const q = c.Q(3, 2, 1, { s: -1 }); c.resolver(); assert(c.converge); assert(c.x[3] > 4.7, `carga a ${c.x[3]}`); });
caso("MOSFET: interruptor y zona activa", () => {
  const arma = (vg, o) => { const c = new Circuito(4); c.V(1, 0, 6); c.V(3, 0, vg); c.R(1, 2, 10); const m = c.M(2, 3, 0, o); c.resolver(); assert(c.converge, `Vg ${vg}`); return m; }; const s = arma(5); cerca(s.i, 0.5974, 0.02, "cerrado"); assert(s.vds < 0.03, `Vds ${s.vds}`); assert(Math.abs(arma(1).i) < 1e-7, "abierto"); const a = arma(5, { vt: 4, kp: 0.6 }); cerca(a.i, 0.3 * 1 * (1 + 0.01 * (a.vds - 1)), 0.03, "saturado"); assert(a.vds > 2);
});
caso("carga RC contra la exponencial", () => {
  const c = new Circuito(3); c.V(1, 0, 5, 0.001); c.R(1, 2, 10e3); c.C(2, 0, 470e-6); let peor = 0, pasos = 0; while (c.t < 25) { c.paso(0.05); pasos++; peor = Math.max(peor, Math.abs(c.x[2] - 5 * (1 - Math.exp(-c.t / 4.7)))); }
  assert(peor < 0.05, `error ${peor}`); assert(pasos < 5000, `pasos ${pasos}`);
});
caso("RC rápido con paso variable", () => { const c = new Circuito(3); c.V(1, 0, 5, 1); c.R(1, 2, 1e3); c.C(2, 0, 100e-9); while (c.t < 1e-4) c.paso(1e-4 - c.t); cerca(c.x[2], 5 * (1 - Math.exp(-1e-4 / 1.001e-4)), 0.02, "τ de 100 µs"); });
caso("RL y RLC", () => {
  const c = new Circuito(2); c.V(1, 0, 10, 1); const l = c.L(1, 0, 0.1, { r: 9, escala: 1 }); while (c.t < 0.01) c.paso(Math.min(1e-4, 0.01 - c.t)); cerca(l.i, 1 - Math.exp(-1), 0.02, "RL en τ");
  const r = new Circuito(2); r.C(1, 0, 1e-6, { v0: 5 }); r.L(1, 0, 1e-3, { r: 0.5 }); let cruces = 0, antes = 5, ini = 0, fin = 0; while (r.t < 2e-3) { r.paso(5e-7); if (antes > 0 && r.x[1] <= 0) { cruces++; if (cruces === 1) ini = r.t; fin = r.t; } antes = r.x[1]; } cerca((cruces - 1) / (fin - ini), 1 / (2 * Math.PI * Math.sqrt(1e-9)), 0.01, "resonancia");
});
caso("converge en cualquier salto", () => { // un transistor con un LED en el colector, de cualquier punto a cualquier otro
  const c = new Circuito(7); c.V(1, 0, 5); const a = c.R(1, 2, 26e3), l = c.R(2, 0, 1e3), r = c.R(1, 3, 150); c.D(3, 4, { ...ROJO, is: ROJO.is * 1e-10 }); const q = c.Q(4, 2, 0); c.R(5, 6, 1); let malos = 0; const v = [80, 600, 2e3, 3.4e3, 3.8e3, 4.2e3, 5e3, 9e3, 3e4, 1e6]; [1e3, 11e3, 26e3, 5e4].forEach((ra) => v.forEach((x) => v.forEach((y) => { a.ohm = ra; l.ohm = x; c.resolver(); l.ohm = y; c.resolver(); if (!c.converge || Math.abs(q.ic + q.ib - q.ib - r.i) > 1e-6) malos++; }))); assert.strictEqual(malos, 0, `${malos} sin converger`);
});
caso("la memoria de estados da lo mismo que resolver", () => {
  const arma = () => { const c = new Circuito(12); c.V(1, 0, 5); const l = []; for (let i = 0; i < 5; i++) { l.push(c.S(1, 2 + i, false, 25)); c.R(2 + i, 7 + i, 220 + 40 * i); c.D(7 + i, 0, ROJO); } return [c, l]; }, [a, sa] = arma(), [b, sb] = arma(); let k = 7;
  for (let i = 0; i < 400; i++) { k = (k * 16807) % 2147483647; const j = k % 5, on = k % 3 > 0; sa[j].on = sb[j].on = on; if (i === 200) a.lineales[2].ohm = b.lineales[2].ohm = 1000; a.estatico(); b.resolver(); for (let n = 1; n < 12; n++) assert(Math.abs(a.x[n] - b.x[n]) < 1e-6, `nodo ${n} en ${i}`); if (i % 50 === 0) assert(Math.abs(a.impedancia(3) / b.impedancia(3) - 1) < 1e-3); } assert(a.memoria.size <= 32);
});
caso("amplificador operacional", () => { // seguidor, inversor, saturación y comparador, contra la cuenta ideal
  const c = new Circuito(8); c.V(1, 0, 5); const v = c.V(2, 0, 0); c.A(3, 2, 3, 1, 0); const s = c.R(3, 0, 1e4); for (let i = 0; i <= 50; i++) { v.volt = i / 10; c.resolver(); assert(c.converge, `seguidor en ${i / 10}`); assert(Math.abs(c.x[3] - Math.min(4.96, Math.max(0.0, v.volt))) < 0.05, `sigue ${v.volt}: ${c.x[3]}`); if (i > 1 && i < 48) assert(Math.abs(c.x[3] - v.volt) < 0.004); } void s;
  const d = new Circuito(7); d.V(1, 0, 5); d.V(2, 0, 2.5); const w = d.V(3, 0, 2.5); d.R(3, 4, 1e4); d.R(4, 5, 1e5); d.A(5, 2, 4, 1, 0); [2.3, 2.4, 2.45, 2.5, 2.6, 2.7].forEach((x) => { w.volt = x; d.resolver(); assert(d.converge); assert(Math.abs(d.x[5] - (2.5 - 10 * (x - 2.5))) < 0.02, `inversor en ${x}: ${d.x[5]}`); }); w.volt = 1; d.resolver(); assert(d.converge && d.x[5] > 4.9, "satura arriba"); w.volt = 4; d.resolver(); assert(d.converge && d.x[5] < 0.1, "satura abajo");
  const e = new Circuito(5); e.V(1, 0, 5); e.V(2, 0, 2.5); const y = e.V(3, 0, 0); e.A(4, 3, 2, 1, 0); e.R(4, 0, 1e4); [0, 5, 2.4, 2.6, 1, 4].forEach((q) => { y.volt = q; e.resolver(); assert(e.converge && (q > 2.5 ? e.x[4] > 4.9 : e.x[4] < 0.1), `comparador ${q}: ${e.x[4]}`); });
});
caso("rama conmutada en promedio", () => { // contra la misma rama conmutando de verdad a 62,5 kHz, con bobina y condensador
  const c = new Circuito(4); c.V(1, 0, 12, 0.01); const k = c.K(1, 2, 0, 0.42, 0.06); c.R(2, 3, 0.05); c.R(3, 0, 5); c.resolver(); const i = c.x[3] / 5; cerca(c.x[3], (0.42 * 12 * 5) / (5 + 0.05 + 0.06 + 0.42 ** 2 * 0.01), 1e-3, "salida"); cerca(k.i, i, 1e-6, "corriente"); cerca(-c.elementos[0].i, 0.42 * i, 1e-4, "la entrada toma d veces la corriente");
  const f = (promedio) => { const q = new Circuito(4), T = 16e-6; q.V(1, 0, 12, 0.01); let a, z; if (promedio) q.K(1, 2, 0, 0.42, 0.06); else { a = q.S(1, 2, true, 0.06); z = q.S(2, 0, false, 0.06); } q.L(2, 3, 1e-4, { r: 0.05, fino: true }); q.C(3, 0, 2.2e-4, { esr: 0.03, fino: true }); q.R(3, 0, 5); let suma = 0, n = 0; for (let t = 0; t < 0.012 - 1e-9; ) { const u = (t % T) / T, on = u < 0.42 - 1e-6; if (a) { if (a.on !== on) { a.on = on; z.on = !on; q.salto = true; } } const h = q.paso(promedio ? 2e-5 : Math.max(1e-9, Math.min(8e-7, ((on ? 0.42 : 1) - u) * T))); t += h; if (t > 0.01) { suma += q.x[3] * h; n += h; } } return suma / n; }; cerca(f(false), f(true), 0.02, "conmutando y en promedio dan lo mismo");
});
caso("nodo al aire", () => { const c = new Circuito(4); c.V(1, 0, 5); c.R(1, 2, 10e3); c.S(3, 0); c.resolver(); assert(c.impedancia(2) < 2e4); assert(c.impedancia(3) > 1e8); });
caso("velocidad", () => { const c = new Circuito(30); c.V(1, 0, 5); for (let i = 2; i < 30; i += 2) { c.R(1, i, 220); if (i + 1 < 30) { c.D(i, i + 1, ROJO); c.S(i + 1, 0, true); } } const t = process.hrtime.bigint(); for (let i = 0; i < 1000; i++) { c.elementos[3].on = i % 2 === 0; c.resolver(); } const ms = Number(process.hrtime.bigint() - t) / 1e6; assert(ms < 1500, `${ms} ms`); console.log(`  1000 soluciones de 30 nodos: ${ms.toFixed(0)} ms`); });
console.log(`Motor de circuitos: ${n} casos correctos.`);
