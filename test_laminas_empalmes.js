// Láminas y manual de los laboratorios de empalmes. Uso: node test_laminas_empalmes.js
const assert = require("assert"), fs = require("fs"), { laminas } = require("./prueba-laboratorios.js"), E = require("./calculo-empalmes.js"), LB = require("./laboratorios-empalmes.js"), LE = require("./laminas-empalmes.js");
(async () => {
  const n = await laminas(E, LB, LE, { sinDiagramas: ["dia-de-conectar"] }), u = (id) => LE.unilineal(LB.porId(id), E.solucion(LB.porId(id)))[0].usados; assert(u("secadora-paillaco").has("tc") && u("secadora-paillaco").has("medidor") && u("caja-los-lagos").has("medidor"));
  // El interruptor del empalme va rotulado con la curva más lenta (RIC N°01, 8.1), también en las obras y en la recarga
  ["unilineal-obra.js", "laminas-recarga.js"].forEach((f) => assert(!/Interruptor \$\{[^`]*curva C/.test(fs.readFileSync(f, "utf8")), `${f}: el empalme va con curva D`));
  console.log(`Láminas de empalmes: 27 laboratorios, ${n.laminas} láminas, ${n.planos} a escala, ${n.filas} conexiones y un manual de ${n.paginas} páginas.`);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
