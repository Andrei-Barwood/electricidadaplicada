// Láminas y manual de los laboratorios de tableros, RIC N°02. Uso: node test_laminas_ric02.js
const assert = require("assert"), { laminas } = require("./prueba-laboratorios.js"), E = require("./calculo-ric02.js"), LB = require("./laboratorios-ric02.js"), LE = require("./laminas-ric02.js");
(async () => {
  const n = await laminas(E, LB, LE, { sinDiagramas: ["dia-de-entrega"], paginas: [45, 80] }), u = (id) => LE.unilineal(LB.porId(id), E.solucion(LB.porId(id)))[0].usados; [["planta-la-union", ["tc", "instrumento", "indicador"]], ["posta-futrono", ["conmutador", "generador"]], ["tablero-movil", ["contactor", "id2", "enchufe"]], ["fusibles-panguipulli", ["sec", "fusibles"]], ["tablero-mafil", ["id2", "luz"]], ["molino-paillaco", ["indicador", "tm4"]]].forEach(([id, l]) => l.forEach((s) => assert(u(id).has(s), `${id}: al unilineal le falta ${s}`)));
  // El protocolo trae las siete mediciones de aislación, con la tensión y el mínimo de la tabla 19.1
  const l = LB.porId("ensayo-valdivia"), p = LE.proyecto(l, E.solucion(l)).hojas.find((h) => /Protocolo/.test(h.nombre)).flujo[0].filas.filter(([k]) => k === "4.3"); assert.strictEqual(p.length, 7); p.forEach((f) => assert(/^500 V CC durante 60 s\. 0,5 megaohm/.test(f[2])));
  console.log(`Láminas de tableros, RIC N°02: 27 laboratorios, ${n.laminas} láminas, ${n.planos} a escala, ${n.filas} conexiones y un manual de ${n.paginas} páginas.`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
