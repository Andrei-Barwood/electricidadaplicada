/* Electricidad hospitalaria según el RIC N°11, sección 3. Solo cálculo, sin página.
   Cada mecánica recibe los datos de un caso y una respuesta, y dice si cumple, con qué números y por qué.
   La respuesta correcta nunca está escrita en el caso: sale siempre de aquí. */
const CalculoHospital = (() => {
  "use strict";

  const A = typeof module !== "undefined" ? require("./calculo-alimentadores.js") : CalculoAlimentadores;
  const num = (v, d = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d }), P = "RIC N°11", RHO = 0.0178; // ohm·mm²/m, cobre a 20 °C

  // 3.4.4: consumos y recintos por grupo
  const RECINTOS = {
    quirofano: ["Pabellón de cirugía", 2], uci: ["Sala de cuidados intensivos", 2], parto: ["Sala de parto", 2], anestesia: ["Sala de anestesia", 2], coronaria: ["Unidad coronaria", 2], renal: ["Unidad renal", 2], neonatos: ["Sala de neonatos", 2], recuperacion: ["Sala de recuperación", 2], cateterismo: ["Sala de cateterismo cardíaco", 2], angiografia: ["Sala de angiografía", 2], yeso: ["Sala de yeso", 2],
    urgencia: ["Servicio de urgencia", 1], cultivo: ["Cámara de cultivo del laboratorio", 1], vacio: ["Bomba de vacío central", 1], nuclear: ["Unidad de radiación nuclear", 1], llamado: ["Llamado de enfermería", 1], telefonia: ["Planta telefónica", 1], radio: ["Radiocomunicaciones", 1], emergencia: ["Luces de emergencia", 1],
    sangre: ["Refrigerador de sangre y medicamentos", 0], esterilizacion: ["Esterilización rápida", 0], radioscopia: ["Radioscopia", 0], ascensor: ["Ascensores", 0], agua: ["Bombas de agua potable", 0], caldera: ["Calderas de vapor de alta presión", 0], casino: ["Casino", 0], oficinas: ["Oficinas administrativas", 0], exterior: ["Iluminación exterior", 0],
  };
  const TOLERA = [900, 15, 0], CORTE = ["15 minutos", "15 segundos", "ninguna interrupción"]; // RIC N°08, 7.1
  const FUENTES = [["UPS en línea, con grupo electrógeno detrás", 0], ["Grupo electrógeno con transferencia automática", 15], ["Grupo electrógeno con partida manual", 900], ["Sin respaldo", Infinity]];
  const KVA = [0.5, 1, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10]; // potencias usuales; el pliego admite de 0,5 a 10 kVA (3.9.1.6)

  const paralelo = (l) => { const g = l.reduce((s, r) => s + 1 / r, 0); return g ? 1 / g : Infinity; };

  // Expresiones de mando con Y (&), O (|) y NO (!): se leen con un analizador propio, sin ejecutar texto
  function logica(texto, v) {
    const t = texto.replace(/\s/g, ""); let i = 0;
    const o = () => { let a = y(); while (t[i] === "|") { i++; const b = y(); a = a || b; } return a; }, y = () => { let a = n(); while (t[i] === "&") { i++; const b = n(); a = a && b; } return a; };
    const n = () => { if (t[i] === "!") { i++; return !n(); } if (t[i] === "(") { i++; const a = o(); if (t[i++] !== ")") throw new Error(`Falta un paréntesis en ${texto}`); return a; } const k = t[i++]; if (!(k in v)) throw new Error(`No existe ${k} en ${texto}`); return v[k]; };
    const r = o(); if (i !== t.length) throw new Error(`Sobra texto en ${texto}`); return r;
  }
  const estados = (claves) => Array.from({ length: 2 ** claves.length }, (_, k) => Object.fromEntries(claves.map((c, i) => [c, Boolean(k & (1 << i))])));
  const enPalabras = (e) => e.replace(/!/g, "NO ").replace(/&/g, " Y ").replace(/\|/g, " O ");

  /* Cada mecánica: { nombre, punto, pregunta(d), datos(d), opciones(d), prueba(d, i) }.
     prueba devuelve { ok, estado, valor, limite, unidad, sentido, texto }. sentido: "max" si el valor no debe pasar el límite, "min" si no debe bajar. */
  const MECANICAS = {
    falla: {
      nombre: "Primera falla en sistema IT", punto: `${P}, 3.8.3.2`,
      pregunta: () => "El vigilante marca bajo 50 kΩ. ¿Qué haces?", datos: (d) => [["Aislamiento de la sala", `${num(paralelo(d.eq.map((q) => q[1])))} kΩ`], ...d.eq.map(([n, r]) => [n, `${num(r, 0)} kΩ`])],
      opciones: (d) => [...d.eq.map(([n]) => `Desconectar: ${n}`), "Cortar toda la sala"],
      prueba(d, i) {
        if (i === d.eq.length) return { ok: false, estado: "riesgo", texto: "La sala queda sin energía con el paciente conectado. El sistema IT existe justamente para que la primera falla no corte el suministro (3.4.2.1)." };
        const antes = paralelo(d.eq.map((q) => q[1])), r = paralelo(d.eq.filter((_, k) => k !== i).map((q) => q[1])), ok = r >= 50;
        return { ok, estado: ok ? "normal" : "alarma", valor: r, limite: 50, unidad: "kΩ", sentido: "min", texto: ok ? `Las resistencias a tierra están en paralelo, y manda la más baja. Sin ese equipo el aislamiento sube de ${num(antes)} a ${num(r)} kΩ, y la sala siguió con energía todo el tiempo.` : `El aislamiento queda en ${num(r)} kΩ, todavía bajo 50. La falla está en otro equipo.` };
      },
    },
    trafo: {
      nombre: "Transformador de aislación", punto: `${P}, 3.9.1.6 y anexo 11.3.1`,
      pregunta: () => "¿Qué transformador de uso médico pones?", datos: (d) => [...d.cargas.map(([n, s]) => [n, `${num(s, 0)} VA`]), ["Uso simultáneo", `${num(d.k * 100, 0)} %`]],
      opciones: (d) => { const S = MECANICAS.trafo.potencia(d), k = Math.max(0, KVA.findIndex((x) => x >= S)); return KVA.slice(Math.max(0, Math.min(k - 2, KVA.length - 4)), Math.max(0, Math.min(k - 2, KVA.length - 4)) + 4).map((x) => `${num(x, 2)} kVA`); },
      // Fuera del sistema IT van la mesa de operaciones, los rayos X y todo equipo de 5 kVA o más
      potencia: (d) => (d.cargas.filter(([n, s, fuera]) => !fuera && s < 5000).reduce((t, q) => t + q[1], 0) * d.k) / 1000,
      prueba(d, i) {
        const S = MECANICAS.trafo.potencia(d), T = parseFloat(MECANICAS.trafo.opciones(d)[i].replace(",", ".")), ok = T >= S, menor = KVA.find((x) => x >= S), fuera = d.cargas.filter(([, s, f]) => f || s >= 5000).map((q) => q[0].toLowerCase());
        return { ok, estado: ok ? "normal" : "alarma", valor: S, limite: T, unidad: "kVA", sentido: "max", texto: `${fuera.length ? `No entran al sistema IT: ${fuera.join(" y ")}. ` : ""}El resto suma ${num(S, 2)} kVA. ${ok ? (T > menor ? `Cumple, aunque bastaba con ${num(menor, 2)} kVA.` : "Es el menor que cumple.") : "El transformador quedaría sobrecargado, y su alarma de carga y temperatura sonaría en plena cirugía (3.8.3.3)."}` };
      },
    },
    equipotencial: {
      nombre: "Conexión equipotencial", punto: `${P}, 3.8.4.2`,
      pregunta: () => "¿Qué conductor equipotencial usas?", datos: (d) => [["Largo hasta la barra", `${num(d.L)} m`], ["Uniones y terminales", `${num(d.Rc, 0)} mΩ`], ["Fuga del equipo a su carcasa", `${num(d.If, 1)} mA`]], opciones: () => [1.5, 2.5, 4, 6, 10].map((s) => `${num(s)} mm²`), S: [1.5, 2.5, 4, 6, 10],
      prueba(d, i) {
        const S = this.S[i], R = (RHO * d.L) / S + d.Rc / 1000, ok = R <= 0.2 && S >= 4, uA = ((d.If / 1000) * R) / 1000 * 1e6, menor = this.S.find((s) => s >= 4 && (RHO * d.L) / s + d.Rc / 1000 <= 0.2);
        return { ok, estado: ok ? "normal" : R > 0.2 ? "riesgo" : "alarma", valor: R, limite: 0.2, unidad: "Ω", sentido: "max", dec: 3, texto: `${ok ? "" : S < 4 ? "La sección mínima es 4 mm². " : ""}Entre el equipo y la barra hay ${num(R, 3)} Ω. ${R > 0.2 ? "Pasa el máximo de 0,2 Ω. " : ""}Con esa fuga, por un paciente de 1.000 Ω pasarían ${num(uA, 2)} µA.${ok && S > menor ? ` Cumple, aunque bastaban ${num(menor)} mm².` : ""}` };
      },
    },
    respaldo: {
      nombre: "Respaldo de energía", punto: `${P}, 3.4.4, y RIC N°08, 7.1`,
      pregunta: (d) => `¿Con qué respaldas: ${RECINTOS[d.r][0].toLowerCase()}?`, datos: (d) => [["Consumo", RECINTOS[d.r][0]], ["Potencia", `${num(d.kw)} kW`]], opciones: () => FUENTES.map((q) => q[0]),
      prueba(d, i) {
        const g = RECINTOS[d.r][1], t = FUENTES[i][1], ok = t <= TOLERA[g], justa = [...FUENTES].reverse().find((q) => q[1] <= TOLERA[g]);
        return { ok, estado: ok ? "normal" : g === 2 ? "riesgo" : "alarma", valor: t === Infinity ? 1200 : t, limite: TOLERA[g], unidad: "s", sentido: "max", dec: 0, texto: `Es del grupo ${g}: admite ${g === 2 ? CORTE[2] : `hasta ${CORTE[g]} sin energía`}. ${ok ? (FUENTES[i] === justa ? "Esa fuente llega a tiempo." : `Llega a tiempo, aunque bastaba con: ${justa[0].toLowerCase()}. Reserva la UPS para lo vital.`) : t === Infinity ? "Sin respaldo no hay continuidad, y los tres grupos deben tenerlo (3.4.8)." : `Esa fuente demora ${t === 15 ? "hasta 15 segundos" : "hasta 15 minutos"}, y es demasiado.`}` };
      },
    },
    autonomia: {
      nombre: "Autonomía de baterías", punto: "RIC N°08, 8.11.2, 8.7.1 y 6.11",
      pregunta: (d) => `Se necesitan ${num(d.min, 0)} minutos. ¿Cuántas ramas de baterías dejas?`, datos: (d) => [["Carga", `${num(d.kw)} kW`], ["Cada rama", `${num(d.V, 0)} V, ${num(d.Ah, 0)} Ah`], ["Dice la tarjeta de red", "100 %"], ["Capacidad medida con carga", `${num(d.salud * 100, 0)} %`]], opciones: () => ["1 rama", "2 ramas", "3 ramas", "4 ramas"],
      minutos: (d, n) => ((d.V * d.Ah * d.salud * 0.9 * n) / (d.kw * 1000)) * 60,
      prueba(d, i) { const t = this.minutos(d, i + 1), ok = t >= d.min, m = [1, 2, 3, 4].find((n) => this.minutos(d, n) >= d.min); return { ok, estado: ok ? "normal" : "riesgo", valor: t, limite: d.min, unidad: "min", sentido: "min", dec: 0, texto: `Con la capacidad medida, y 90 % de rendimiento, duran ${num(t, 0)} minutos. ${ok ? (i + 1 > m ? `Cumple, aunque bastaba con ${m}.` : "Alcanza.") + " Una UPS dura hasta que entra otra fuente a plena carga (8.11.2). Un banco que es la única emergencia, 60 minutos como mínimo (8.7.1)." : "No alcanza, aunque la pantalla diga 100 %. Vale lo que marca el instrumento."}` }; },
    },
    diferencial: {
      nombre: "Protección diferencial", punto: `${P}, 3.8.1`,
      pregunta: () => "¿En cuántos circuitos repartes estos equipos, cada uno con diferencial tipo A de 30 mA?", datos: (d) => d.eq.map(([n, i]) => [n, `${num(i)} mA de fuga normal`]), opciones: () => ["1 circuito", "2 circuitos", "3 circuitos", "4 circuitos"],
      // Reparto de mayor a menor en el circuito menos cargado
      reparto(d, n) { const c = Array(n).fill(0); [...d.eq].sort((a, b) => b[1] - a[1]).forEach(([, i]) => { c[c.indexOf(Math.min(...c))] += i; }); return Math.max(...c); },
      prueba(d, i) { const f = this.reparto(d, i + 1), ok = f <= 9, m = [1, 2, 3, 4].find((n) => this.reparto(d, n) <= 9); return { ok, estado: ok ? "normal" : "alarma", valor: f, limite: 9, unidad: "mA", sentido: "max", texto: `El circuito más cargado queda con ${num(f)} mA de fuga permanente. ${ok ? `Está bajo 9 mA, el 30 % de la sensibilidad que aconseja la práctica IEC.${i + 1 > m ? ` Bastaba con ${m}.` : ""}` : "Pasa los 9 mA que aconseja la práctica IEC, y el diferencial puede abrir sin que haya falla (3.8.1.2)."}` }; },
    },
    selectividad: {
      nombre: "Selectividad", punto: `${P}, 3.4.2.6`,
      pregunta: () => "¿Qué protección pones aguas arriba?", datos: (d) => [["Protección del circuito final", `${d.abajo} A`], ["El cable aguas arriba soporta", `${d.iz} A`]], opciones: (d) => d.op.map((x) => `${x} A`),
      prueba(d, i) { const U = d.op[i], z = U / d.abajo, ok = z >= 1.6 && U <= d.iz; return { ok, estado: ok ? "normal" : U > d.iz ? "riesgo" : "alarma", valor: z, limite: 1.6, unidad: "veces", sentido: "min", dec: 2, texto: U > d.iz ? `Es selectiva, pero ${U} A no protege un cable de ${d.iz} A: se quemaría antes de que abra.` : ok ? `La razón es ${num(z, 2)}. Una falla en el circuito final abre solo ese circuito, y el resto de la sala sigue con energía.` : `La razón es ${num(z, 2)}, menor que 1,6. Una falla en un circuito puede apagar todo el tablero.` }; },
    },
    distancia: {
      nombre: "Ubicación del transformador", punto: `${P}, 3.9.1.3 y 3.9.1.4`,
      pregunta: () => "¿Dónde instalas el armario del transformador?", datos: (d) => d.lugares.map(([n, m]) => [n, `${num(m, 0)} m de cable al equipo más lejano`]), opciones: (d) => d.lugares.map((q) => q[0]),
      prueba(d, i) { const [, m, abierto] = d.lugares[i], ok = m <= 25 && !abierto; return { ok, estado: ok ? "normal" : "alarma", valor: m, limite: 25, unidad: "m", sentido: "max", dec: 0, texto: ok ? "Queda a 25 m o menos, fuera del recinto y sin acceso del público." : m > 25 ? "Pasa los 25 m entre los terminales del transformador y los equipos. Un cable largo suma fuga capacitiva a tierra." : "La distancia sirve, pero cualquiera podría abrir ese armario, y debe estar protegido contra personas no autorizadas." }; },
    },
    caida: {
      nombre: "Alimentador y caída de tensión", punto: "RIC N°03, 5.1.3, y RIC N°04, 5.5",
      pregunta: () => "¿Qué sección de RZ1-K, libre de halógenos, pones?", datos: (d) => [["Corriente", `${num(d.i)} A, ${d.tres ? "trifásica" : "monofásica"}`], ["Largo", `${num(d.L, 0)} m`], ["Factor de potencia", num(d.fp, 2)]],
      evaluar(d, S) { const k = A.S.indexOf(S), t = { i: d.i, largo: d.L, tres: d.tres, fp: d.fp, cable: "RZ1K", k }; return { pct: A.caida(t).pct, iz: A.CAPACIDAD[90].B1[k] }; },
      serie(d) { const m = A.S.findIndex((s) => { const q = MECANICAS.caida.evaluar(d, s); return q.pct <= 3 && q.iz >= d.i; }), a = Math.max(0, m - 2); return A.S.slice(a, a + 4); }, opciones: (d) => MECANICAS.caida.serie(d).map((s) => `${num(s)} mm²`),
      prueba(d, i) { const s = this.serie(d), q = this.evaluar(d, s[i]), ok = q.pct <= 3 && q.iz >= d.i, m = s.find((x) => { const z = this.evaluar(d, x); return z.pct <= 3 && z.iz >= d.i; }); return { ok, estado: ok ? "normal" : q.iz < d.i ? "riesgo" : "alarma", valor: q.pct, limite: 3, unidad: "%", sentido: "max", dec: 2, texto: `Cae ${num(q.pct, 2)} % y soporta ${num(q.iz, 0)} A. ${q.iz < d.i ? "No aguanta la corriente." : ok ? (s[i] > m ? `Cumple, aunque bastaban ${num(m)} mm².` : "Es la menor que cumple.") : "Pasa el 3 % por tramo."}` }; },
    },
    campo: {
      nombre: "Interferencia magnética", punto: "Ley de Biot y Savart, para una línea de ida y vuelta",
      pregunta: () => "¿A qué distancia pasas el alimentador?", datos: (d) => [["Corriente del alimentador", `${num(d.I, 0)} A`], ["Separación entre conductores", `${num(d.s, 0)} cm`], ["Máximo que admite el equipo", `${num(d.lim, 2)} µT`]], opciones: (d) => d.ds.map((x) => `${num(x)} m`),
      B: (d, x) => (0.2 * d.I * (d.s / 100)) / (x * x),
      prueba(d, i) { const B = this.B(d, d.ds[i]), ok = B <= d.lim, m = d.ds.find((x) => this.B(d, x) <= d.lim); return { ok, estado: ok ? "normal" : "alarma", valor: B, limite: d.lim, unidad: "µT", sentido: "max", dec: 2, texto: `El campo llega con ${num(B, 2)} µT. ${ok ? (d.ds[i] > m ? `Cumple, aunque bastaban ${num(m)} m.` : "El equipo lee bien.") : "El trazado saldría con ruido, y podría leerse como una arritmia que no existe."} Al doblar la distancia, el campo baja a la cuarta parte.` }; },
    },
    logica: {
      nombre: "Enclavamiento", punto: `${P}, 3.4.6, y buena práctica de mando`,
      pregunta: (d) => `¿Qué lógica cumple esto? ${d.pide}`, datos: (d) => Object.entries(d.v), opciones: (d) => d.op.map(enPalabras),
      prueba(d, i) { const k = Object.keys(d.v), mal = estados(k).filter((v) => logica(d.op[i], v) !== logica(d.debe, v)); return { ok: !mal.length, estado: mal.length ? "riesgo" : "normal", valor: 2 ** k.length - mal.length, limite: 2 ** k.length, unidad: "estados correctos", sentido: "min", dec: 0, texto: mal.length ? `Falla en ${mal.length} de ${2 ** k.length} estados. Por ejemplo, cuando ${k.map((c) => `${c} está ${mal[0][c] ? "activo" : "inactivo"}`).join(" y ")}, ${logica(d.op[i], mal[0]) ? "actúa y no debía" : "no actúa y debía"}.` : `Responde bien en los ${2 ** k.length} estados posibles.` }; },
    },
    enchufes: {
      nombre: "Enchufes por paciente", punto: `${P}, 3.9.5.1`,
      pregunta: () => "¿Cuántos enchufes dejas en esta cama?", datos: (d) => [["Área", d.critica ? "Paciente crítico" : "Paciente general"], ["Equipos que funcionan a la vez", String(d.n)]], opciones: () => ["3", "4", "6", "8", "10"], N: [3, 4, 6, 8, 10],
      prueba(d, i) { const n = this.N[i], min = d.critica ? 6 : 4, pide = Math.max(min, d.n), ok = n >= pide, m = this.N.find((x) => x >= pide); return { ok, estado: ok ? "normal" : "alarma", valor: n, limite: pide, unidad: "enchufes", sentido: "min", dec: 0, texto: `El mínimo es ${min} en ${d.critica ? "áreas críticas" : "áreas generales"}, y deben alcanzar para todos los equipos a la vez. ${ok ? (n > m ? `Cumple, aunque bastaban ${m}.` : "Alcanzan.") : "Alguien terminaría poniendo una extensión, y en áreas críticas están prohibidas (3.9.5.5)."}` }; },
    },
    grupo: {
      nombre: "Clasificación del recinto", punto: `${P}, 3.4.4`,
      pregunta: (d) => `¿De qué grupo es: ${RECINTOS[d.r][0].toLowerCase()}?`, datos: (d) => [["Consumo o recinto", RECINTOS[d.r][0]], ["Qué se hace", d.uso]], opciones: () => ["Grupo 0", "Grupo 1", "Grupo 2"],
      prueba(d, i) { const g = RECINTOS[d.r][1], ok = i === g; return { ok, estado: ok ? "normal" : i < g ? "riesgo" : "alarma", texto: ok ? [`Es del grupo 0: si falla, el paciente no lo nota de inmediato, y tolera hasta 15 minutos.`, `Es del grupo 1: hay tratamiento, pero la vida no depende de él. Tolera hasta 15 segundos, con diferenciales tipo A de 30 mA.`, `Es del grupo 2: la vida depende de los equipos. Lleva sistema IT con vigilante de aislamiento, y no admite interrupción.`][g] : i < g ? "Lo dejaste con menos protección de la que necesita. Mira qué le pasa al paciente si se corta la energía." : "Lo protegiste de más. Un sistema IT o una UPS donde no hacen falta quitan recursos a lo vital." }; },
    },
  };

  const evaluar = (caso, i) => MECANICAS[caso.m].prueba(caso.d, i), opciones = (caso) => MECANICAS[caso.m].opciones(caso.d);
  return { RECINTOS, FUENTES, KVA, MECANICAS, paralelo, logica, evaluar, opciones, num };
})();
if (typeof module !== "undefined") module.exports = CalculoHospital;
