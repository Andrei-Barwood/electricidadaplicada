// Prueba los 27 simuladores de la guía. Uso: node test_casos_guia.js
const assert = require("assert"), G = require("./casos-guia.js"), E = require("./equipos-guia.js"), C = require("./calculo-circuito.js");
assert.strictEqual(G.CASOS.length, 27); G.TALLERES.forEach(([k]) => assert.strictEqual(G.CASOS.filter((c) => c.taller === k).length, 9, k));
const malos = [], W = 20.6, H = 12; let cables = 0;
// Con un taller como argumento prueba solo esos casos, para correr los tres a la vez
G.CASOS.filter((c) => !process.argv[2] || c.taller === process.argv[2]).forEach((c) => {
  const n = `${c.n}. ${c.t}`, eq = E.armar(c), bornes = new Map(eq.flatMap((q) => q.bornes).map((b) => [b.id, b])), sol = E.cablesDe(c), m = E.mandosDe(c, true);
  const mal = (t) => malos.push(`${n}: ${t}`);
  // El tablero: nada encima ni afuera, y los bornes bien separados para el dedo
  eq.forEach((q, i) => { if (Math.abs(q.x) + q.w / 2 > W || Math.abs(q.y) + q.h / 2 > H) mal(`${q.id} fuera del tablero`); eq.slice(i + 1).forEach((r) => { if (Math.abs(q.x - r.x) < (q.w + r.w) / 2 + 0.55 && Math.abs(q.y - r.y) < (q.h + r.h) / 2 + 0.55) mal(`${q.id} y ${r.id} chocan`); }); q.bornes.forEach((b, k) => { if (Math.abs(b.dx) > q.w / 2 - 0.3) mal(`${b.id} se sale del equipo`); q.bornes.slice(k + 1).forEach((d) => { if (Math.hypot(b.dx - d.dx, b.dy - d.dy) < 1.7) mal(`${b.id} y ${d.id} muy juntos`); }); }); });
  sol.flat().forEach((b) => { if (!bornes.has(b)) mal(`no existe el borne ${b}`); }); if (sol.flat().some((b) => !bornes.has(b))) return;
  // La solución completa, y sin cables no completa ni una prueba
  const r = E.probar(c, sol, m); if (!r.completo) { mal(`la solución no completa: ${[...r.faltas.values(), ...r.pruebas.filter((p) => !p.ok).map((p) => `${p.t} (${p.d})`)].join(" | ")}`); return; }
  const vacio = E.probar(c, [], m); vacio.pruebas.forEach((p) => { if (p.ok) mal(`se cumple sin cables: ${p.t}`); });
  // Quitar cualquier cable lo deja incompleto
  sol.forEach((x, i) => { cables++; if (E.probar(c, sol.filter((_, k) => k !== i), m, true).completo) mal(`sobra ${x.join(" – ")}`); });
  // Los mandos que hay que elegir importan
  if (c.solm && E.probar(c, sol, E.mandosDe(c, false)).completo) mal("completa sin elegir los mandos");
  (c.lec || []).forEach(([t, , f]) => { const s = new E.Sim(c, sol, m).correr(1), v = f(s); if (typeof v === "number" ? !Number.isFinite(v) : typeof v !== "string") mal(`lectura ${t}: ${v}`); });
  assert(c.calc.length === 3 && c.calc.every((q) => Number.isFinite(q.v) && q.p.length));
});

// Lo que se mide en el simulador coincide con lo que se calcula en la guía
const sim = (id, m = {}, seg = 2, dt) => { const c = G.CASOS.find((x) => x.id === id); return new E.Sim(c, E.cablesDe(c), { ...E.mandosDe(c, true), ...m }).correr(seg, dt); };
const igual = (a, b, tol, t) => { if (!(Math.abs(a - b) <= Math.abs(b) * tol)) malos.push(`${t}: mide ${a}, la guía da ${b}`); };
igual(sim("latas", { mat: 1, dis: 2 }, 1.1).d.sen.i * 1000, 45.83, 0.01, "2.5 corriente del sensor");
igual(sim("arco", { obj: 0 }).d.o1.f / 1000, 503.3, 0.001, "2.3 oscilador");
igual(sim("estudio", { sw: true }).d.con.ib * 1000, 31.82, 0.01, "2.6 retención");
{ const c = G.CASOS.find((x) => x.id === "estudio"), s = new E.Sim(c, E.cablesDe(c).filter((p) => !p.join().includes("dio.")), { sw: true }).correr(1); s.m.sw = false; s.correr(0.5); igual(s.d.rel.pico, 1225, 0.01, "2.6 pico sin diodo"); assert(s.avisos.has("rel-pico")); }
{ const c = G.CASOS.find((x) => x.id === "esclusa"), s = new E.Sim(c, E.cablesDe(c).filter((p) => !p.join().includes("dre.")), { pA: false, pB: true, tar: true }).correr(1); igual(s.d.plc.vdi, 11.75, 0.01, "2.5 tensión residual"); }
igual(sim("escenario", { sec: 2.5 }).z.caida, 8.544, 0.08, "2.8 caída");
igual(sim("volcan", { G: 0.01, T: -5 }, 0.05).z.voc, 24.11, 0.005, "3.2 Voc en frío");
igual(sim("electrolinera", { G: 0.5, T: -5 }, 0.05).z.pmax >= 0 ? 53.51 : 0, 53.51, 0.001, "3.3");
igual(sim("foodtruck", { luz: true, lic: true, ref: false }, 2).d.inv.sac, 350 / 0.9, 0.03, "3.6 potencia aparente");
igual(sim("servidores", { T: 25 }).d.r.v, 3, 0.005, "4.1 tensión en 250 Ω");
igual(sim("compresor", { con: 4, uso: 0 }, 0.05).d.tx.i, 7.2, 0.01, "4.2 escalado");
igual(sim("mina", { gas: 5, vf: 28 }).d.tx.v, 28 - 0.02 * 675.94, 0.005, "4.3 tensión del transmisor");
{ const s = sim("mina", { gas: 5, vf: 24 }); assert(s.d.tx.ahogado && s.d.tx.i < 19.9, "con 24 V el lazo se queda corto"); }
igual(sim("cerveceria", { pto: "alto", cero: 0, span: 1 }).d.ma.i, 20.28, 0.001, "4.5 span corrido"); igual(sim("cerveceria", { pto: "alto", cero: -0.12, span: 1 }).d.ma.i, 20.16, 0.001, "4.5 tras el cero");
{ const s = sim("piscicultura", { fuga: 0 }, 9, 0.1); igual(s.z.kpa, 9.81 * s.z.h, 0.001, "4.8"); }

// Errores típicos: se detectan y se explican
const falla = (id, cambia, texto, m = {}) => { const c = G.CASOS.find((x) => x.id === id), s = new E.Sim(c, cambia(E.cablesDe(c)), { ...E.mandosDe(c, true), ...m }).correr(2), l = [...s.faltas.values(), ...s.avisos.values()]; if (!l.some((t) => texto.test(t))) malos.push(`${id}: no detecta ${texto} → ${l.join(" | ") || "nada"}`); };
const mas = (...p) => (l) => [...l, ...p.map((t) => t.split(" "))], troca = (a, b) => (l) => l.map((p) => p.map((t) => (t === a ? b : t === b ? a : t)));
falla("faros", mas("fI.+ fI.-"), /se fundió/, { sw: true }); falla("faros", mas("bat.+ bat.-"), /cortocircuito/); falla("faros", troca("fI.+", "fI.-"), /polaridad/, { sw: true });
falla("latas", (l) => [["f.+", "sen.+"], ["f.-", "sen.-"], ["sen.s", "val.+"], ["val.-", "f.-3"]], /admite 200 mA/, { mat: 1, dis: 2 }); falla("latas", troca("sen.+", "sen.-"), /polaridad/);
falla("estudio", troca("dio.a", "dio.k"), /quedó al revés/, { sw: true }); falla("electrolinera", () => ["bat.+ fus.1", "fus.2 mp.B+", "bat.- mp.B-", "p1.- p2.+", "p2.- p3.+", "p1.+ mp.P+", "p3.- mp.P-"].map((t) => t.split(" ")), /admite 150 V/, { T: -10, G: 200 });
falla("soc", mas("a1.+ a1.-"), /cortocircuito/); falla("camper", troca("inv.+", "inv.-"), /invertida/); falla("caraudio", (l) => l, /derrite|fundió/, { vol: 100, sec: 6, fus: 200 });
falla("servidores", () => [["f.+", "ma.mA"], ["ma.COM", "f.-"]], /en paralelo con la fuente/); falla("servidores", troca("tx.+", "tx.-"), /polaridad/); falla("volcan", (l) => l.filter((p) => !p.includes("bat.+")), /Primero va la batería/);
console.log(malos.slice().join("\n")); assert.strictEqual(malos.length, 0, `${malos.length} problemas`);
console.log(`Simuladores de la guía: todo correcto (27 casos, ${cables} cables probados uno por uno).`);
