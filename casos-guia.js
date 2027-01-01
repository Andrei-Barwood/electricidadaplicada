/* Los 27 simuladores de la guía de 288 ejercicios: uno por cada uno de sus 24 bloques y un integrador por taller, cada cual en un contexto distinto.
   Cada caso trae sus equipos (eq), la solución de borne a borne (sol), los mandos, la física del lugar (mundo), la puesta en marcha (pruebas),
   lo que se puede leer (lec) y ejercicios de la guía con los números del caso (calc). Sin nada de la página. */
const CasosGuia = (() => {
  "use strict";
  const E = typeof EquiposGuia !== "undefined" ? EquiposGuia : require("./equipos-guia.js"), C = typeof Circuito !== "undefined" ? Circuito : require("./circuito-guia.js");
  const { num, clamp } = E;
  const va = (a, b, k) => a + (b - a) * Math.min(1, k); // acercarse de a poco
  const cerca = (a, b, t) => Math.abs(a - b) <= t;
  const maximo = (o, G, Tc) => { // máxima potencia que puede dar un panel en estas condiciones
    const dT = Tc - 25, voc = o.voc * (1 - 0.0027 * dT), e = { voc, vmp: Math.min(o.vmp * (1 - 0.004 * dT), voc * 0.93), isc: (o.isc * G) / 1000, imp: (o.imp * G) / 1000 };
    if (G < 1) return { p: 0, v: 0, e }; let p = 0, v = 0; for (let k = 1; k < 200; k++) { const x = (voc * k) / 200, q = x * C.corrientePanel(e, x); if (q > p) { p = q; v = x; } } return { p, v, e };
  };
  const si = (id, t, v = false) => ({ id, t, tipo: "si", v }), rango = (id, t, min, max, paso, v, u) => ({ id, t, tipo: "rango", min, max, paso, v, u }), lista = (id, t, op, v) => ({ id, t, tipo: "lista", op, v });
  const NOTAS = ["do", "do♯", "re", "re♯", "mi", "fa", "fa♯", "sol", "sol♯", "la", "la♯", "si"];
  const nota = (f) => { if (f < 20) return "—"; const n = Math.round(69 + 12 * Math.log2(f / 440)); return `${NOTAS[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`; };

  const TALLERES = [
    ["sensores", "Sensores", "Taller 2 de la guía: un sensor detecta, un relé obedece y un contactor mueve la potencia."],
    ["solar", "Fotovoltaico", "Taller 3 de la guía: paneles, controlador MPPT, baterías e inversor."],
    ["lazo", "Lazo 4 a 20 mA", "Taller 4 de la guía: el transmisor, su lazo de corriente y el PLC que lo lee."],
  ];

  const CASOS = [
    /* ================= Taller 2: sensores ================= */
    {
      id: "faros", taller: "sensores", b: "2.1", tema: "Ley de Ohm y potencia", sector: "Automotriz", t: "Faros auxiliares de una camioneta",
      ctx: "Los faros piden 6 A y el interruptor del tablero es para señales. Por eso se usa un relé: el interruptor maneja 75 mA y el contacto maneja los faros.",
      obj: "Alimenta la bobina (86 y 85) desde el interruptor y los faros por el contacto 30-87. Todo sale del fusible y vuelve por el chasis.",
      eq: [["bat", "bateria", -15, -6.5, { nombre: "Batería de 12 V", v: 12.6 }], ["fus", "fusible", -15, 5, { nombre: "Fusible de 15 A", a: 15 }], ["sw", "interruptor", -8, 5, { nombre: "Interruptor del tablero", m: "sw" }], ["rel", "rele", 0, 4.4, { nombre: "Relé automotriz, 160 Ω", auto: true, r: 160, v: 12, ic: 30 }], ["fI", "carga", 9, 5, { nombre: "Faro izquierdo, 36 W", v: 12, p: 36, icono: "luz" }], ["fD", "carga", 15.5, 5, { nombre: "Faro derecho, 36 W", v: 12, p: 36, icono: "luz" }], ["mas", "barra", 5, -7, { nombre: "Chasis (masa)", n: 5, papel: "neg" }]],
      sol: "bat.+ fus.1, fus.2 rel.30, fus.2 sw.1, sw.2 rel.86, rel.85 mas.2, rel.87 fI.+, rel.87 fD.+, fI.- mas.3, fD.- mas.4, bat.- mas.1",
      mandos: [si("sw", "Interruptor del tablero")],
      mundo(s, m, dt, z) { z.prendio = z.prendio || s.d.fI.on; },
      pruebas: [
        { t: "Con el interruptor cerrado encienden los dos faros", m: { sw: true }, ok: (s) => s.d.fI.on && s.d.fD.on },
        { t: "Al abrirlo se apagan", m: { sw: true }, luego: { sw: false }, ok: (s) => s.z.prendio && !s.d.fI.on && !s.d.fD.on },
        { t: "El interruptor maneja solo la bobina", m: { sw: true }, ok: (s) => s.d.rel.on && s.d.sw.i > 0.04 && s.d.sw.i < 0.3, d: (s) => `${num(s.d.sw.i * 1000, 0)} mA` },
        { t: "Los faros quedan protegidos por el fusible", m: { sw: true }, ok: (s) => s.d.fus.i > 5.5, d: (s) => `${num(s.d.fus.i)} A` },
      ],
      lec: [["Corriente de la bobina", "mA", (s) => s.d.rel.i * 1000, 0], ["Corriente de los faros", "A", (s) => s.d.fI.i + s.d.fD.i, 2], ["Tensión en la batería", "V", (s) => s.d.bat.v, 2]],
      calc: [
        { q: "La bobina tiene 160 Ω y recibe 12 V. ¿Qué corriente circula?", u: "mA", v: 75, p: ["I = V / R", "12 ÷ 160 = 0,075 A = 75 mA"] },
        { q: "¿Qué corriente toman los dos faros de 36 W a 12 V?", u: "A", v: 6, p: ["I = P / V", "(2 × 36) ÷ 12 = 6 A"] },
        { q: "Sin energía, ¿qué resistencia lees en un faro de 12 V y 36 W?", u: "Ω", v: 4, p: ["R = V² / P", "12² ÷ 36 = 4 Ω", "Compruébalo sin energía, con un solo faro conectado: con los dos en paralelo, el multímetro marca 2 Ω."] },
      ],
    },
    {
      id: "latas", taller: "sensores", b: "2.2", tema: "Distancia de detección", sector: "Reciclaje", t: "Separador de latas",
      ctx: "Por la cinta pasan latas de acero y de aluminio. El sensor de 8 mm ve el acero a 8 mm, pero el aluminio recién a 3,2 mm. Un soplido las desvía.",
      obj: "El sensor PNP acciona el relé, y el relé, la electroválvula. La válvula pide 240 mA: directa al sensor lo sobrecarga.",
      eq: [["f", "fuente", -15, 0, { nombre: "Fuente de 24 V", np: 2, nn: 3, lim: 3 }], ["sen", "sensor", -3, 6.5, { nombre: "Sensor inductivo M18, 8 mm" }], ["rel", "rele", 6, 4.6, { nombre: "Relé de interfaz, 480 Ω", r: 480, l: 1.2, diodo: true }], ["val", "carga", 14.5, 5, { nombre: "Electroválvula, 100 Ω", v: 24, p: 5.76, libre: true, icono: "aire" }]],
      sol: "f.+ sen.+, f.- sen.-, sen.s rel.A1, rel.A2 f.-2, f.+2 rel.11, rel.14 val.+, val.- f.-3",
      mandos: [lista("mat", "Material de la lata", [[1, "Acero"], [0.7, "Acero inoxidable"], [0.45, "Latón"], [0.4, "Aluminio"], [0, "Plástico"]], 0.4), rango("dis", "Distancia al sensor", 1, 9, 0.1, 2.5, "mm")],
      ini(s) { Object.assign(s.z, { x: -1, sale: 0, dv: {}, pasan: 0 }); },
      mundo(s, m, dt, z) {
        z.x += dt * 1.1; if (z.x > 1.4) { z.x = -1.4; z.sale = 0; z.pasan++; }
        const sn = 8 * m.mat, frente = Math.abs(z.x) < 0.28; s.d.sen.act = frente && (s.d.sen.act ? m.dis < sn * 1.1 : m.dis <= sn);
        if (s.d.val.on && z.x > -0.3 && z.x < 0.6 && !z.sale) { z.sale = 0.01; z.dv[m.mat] = (z.dv[m.mat] || 0) + 1; } if (z.sale) z.sale += dt;
      },
      pruebas: [
        { t: "Una lata de aluminio a 2,5 mm sale desviada", m: { mat: 0.4, dis: 2.5 }, seg: 3, ok: (s) => s.z.dv[0.4] > 0 },
        { t: "A 5 mm el aluminio pasa de largo y el acero no", m: { mat: 0.4, dis: 5 }, seg: 3, luego: { mat: 1 }, seg2: 3, ok: (s) => !s.z.dv[0.4] && s.z.dv[1] > 0 },
        { t: "El sensor entrega menos de 200 mA", m: { mat: 1, dis: 2 }, seg: 1.1, ok: (s) => s.d.rel.on && s.d.sen.i < 0.2, d: (s) => `${num(s.d.sen.i * 1000)} mA` },
      ],
      lec: [["Alcance para este material", "mm", (s) => 8 * s.m.mat, 2], ["Alcance asegurado", "mm", (s) => 8 * s.m.mat * 0.81, 2], ["Corriente de salida del sensor", "mA", (s) => s.d.sen.i * 1000, 1], ["Latas desviadas", "", (s) => Object.values(s.z.dv).reduce((a, b) => a + b, 0), 0]],
      calc: [
        { q: "Sensor de 8 mm y pieza de aluminio (factor 0,4). ¿Cuál es la distancia asegurada?", u: "mm", v: 2.592, p: ["S = 0,81 × Sn × factor", "0,81 × 8 × 0,4 = 2,592 mm"] },
        { q: "El sensor alimenta el relé de 480 Ω con 24 V y pierde 2 V por dentro. ¿Qué corriente entrega?", u: "mA", v: 45.83, p: ["I = (24 − 2) / R", "22 ÷ 480 = 0,04583 A = 45,83 mA"] },
        { q: "Hay que ver aluminio a 2 mm con seguridad. ¿Qué alcance nominal mínimo se necesita?", u: "mm", v: 6.173, p: ["Sn = S / (0,81 × factor)", "2 ÷ (0,81 × 0,4) = 6,173 mm", "Se elige el siguiente comercial: 8 mm."] },
      ],
    },
    {
      id: "arco", taller: "sensores", b: "2.3", tema: "Bobina y oscilador", sector: "Ciberseguridad", t: "Arco detector de la sala de servidores",
      ctx: "Nadie entra con un pendrive ni sale con un disco sin que suene. Dos osciladores parten iguales; el metal baja la inductancia del arco y la diferencia entre ambos se vuelve un tono audible.",
      obj: "Alimenta los tres módulos con 12 V, conecta la bobina al oscilador de búsqueda y lleva las dos señales al mezclador.",
      eq: [["bob", "bobina", -16, 7.6, { nombre: "Bobina del arco, 100 µH" }], ["o1", "oscilador", -7, 6, { nombre: "Oscilador de búsqueda", ext: "bobina", l: 100e-6, c: 1e-9 }], ["o2", "oscilador", 2, 6, { nombre: "Oscilador fijo", l: 100e-6, c: 1e-9 }], ["f", "fuente", -12, -5.4, { nombre: "Fuente de 12 V", v: 12, np: 3, nn: 3, lim: 1 }], ["mez", "mezclador", 6, -5.4, { nombre: "Mezclador y amplificador" }], ["par", "altavoz", 15.5, -5, { nombre: "Parlante de alarma" }]],
      sol: "bob.1 o1.L1, bob.2 o1.L2, f.+ o1.+, f.- o1.-, f.+2 o2.+, f.-2 o2.-, f.+3 mez.+, f.-3 mez.-, o1.OUT mez.A, o2.OUT mez.B, mez.S+ par.+, mez.S- par.-",
      mandos: [lista("obj", "Qué lleva la persona", [[0, "Nada metálico"], [0.004, "Llaves"], [0.012, "Pendrive"], [0.03, "Notebook"]], 0.012), rango("dis", "Distancia al arco", 5, 80, 1, 20, "cm")],
      mundo(s, m) { s.d.bob.l = 100e-6 * (1 - m.obj * Math.exp(-(m.dis - 5) / 22)); },
      pruebas: [
        { t: "Los dos osciladores trabajan cerca de 503 kHz", m: { obj: 0 }, ok: (s) => cerca(s.d.o1.f, 503300, 200) && cerca(s.d.o2.f, 503300, 200) },
        { t: "Sin metal, el arco queda en silencio", m: { obj: 0 }, ok: (s) => s.d.mez.salida && s.d.mez.fa && s.d.mez.fb && !s.d.mez.on },
        { t: "Un pendrive a 10 cm hace sonar la alarma", m: { obj: 0.012, dis: 10 }, ok: (s) => s.d.mez.on, d: (s) => `${num(s.d.mez.bat, 0)} Hz` },
      ],
      lec: [["Inductancia de la bobina", "µH", (s) => s.d.bob.l * 1e6, 2], ["Oscilador de búsqueda", "kHz", (s) => s.d.o1.f / 1000, 2], ["Oscilador fijo", "kHz", (s) => s.d.o2.f / 1000, 2], ["Tono en el parlante", "Hz", (s) => (s.d.mez.on ? s.d.mez.bat : 0), 0]],
      son: (s) => (s.d.mez.on ? { f: s.d.mez.bat, v: 0.12, tipo: "square" } : null),
      calc: [
        { q: "L = 100 µH y C = 1 nF. ¿A qué frecuencia oscila?", u: "kHz", v: 503.3, p: ["f = 1 / (2π·√(L·C))", "√(100×10⁻⁶ × 1×10⁻⁹) = 3,162×10⁻⁷", "1 ÷ (2π × 3,162×10⁻⁷) = 503 300 Hz"] },
        { q: "Una placa baja la inductancia un 8 %. ¿Cuál es la nueva frecuencia, si partía en 500 kHz?", u: "kHz", v: 521.3, p: ["f′ = f / √(1 − 0,08)", "500 ÷ √0,92 = 521,3 kHz"] },
        { q: "La bobina de 100 µH tiene 6 Ω de pérdidas a 500 kHz. ¿Cuánto vale su factor Q?", u: "", v: 52.36, p: ["X = 2π·f·L = 314,2 Ω", "Q = X / R = 314,2 ÷ 6 = 52,36"] },
      ],
    },
    {
      id: "theremin", taller: "sensores", b: "2.4", tema: "Sensor capacitivo", sector: "Sonido", t: "Theremín: tocar sin tocar",
      ctx: "La mano y la antena son las dos placas de un condensador. Al acercarla sube la capacidad, baja la frecuencia del oscilador y sube la nota. Es un sensor capacitivo que se afina.",
      obj: "Conecta la antena al oscilador de tono y compara su señal con la del oscilador fijo en el mezclador.",
      eq: [["ant", "antena", -16.5, 7.4, { nombre: "Antena de tono" }], ["o1", "oscilador", -8.5, 6, { nombre: "Oscilador de tono", ext: "antena", l: 1e-3, c: 100e-12 }], ["o2", "oscilador", 1, 6, { nombre: "Oscilador fijo", l: 1e-3, c: 100.177e-12 }], ["f", "fuente", -12, -5.4, { nombre: "Fuente de 12 V", v: 12, np: 3, nn: 3, lim: 1 }], ["mez", "mezclador", 6, -5.4, { nombre: "Mezclador y amplificador" }], ["par", "altavoz", 15.5, -5, { nombre: "Parlante" }]],
      sol: "ant.1 o1.ANT, f.+ o1.+, f.- o1.-, f.+2 o2.+, f.-2 o2.-, f.+3 mez.+, f.-3 mez.-, o1.OUT mez.A, o2.OUT mez.B, mez.S+ par.+, mez.S- par.-",
      mandos: [rango("dis", "Distancia de la mano", 5, 60, 0.5, 30, "cm")],
      mundo(s, m, dt, z) { z.d = va(z.d ?? m.dis, m.dis, dt * 9); s.d.ant.c = (8.854e-12 * 0.012) / (z.d / 100); },
      pruebas: [
        { t: "Con la mano lejos, silencio", m: { dis: 60 }, ok: (s) => s.d.o1.ant && s.d.mez.salida && s.d.mez.fa && s.d.mez.fb && !s.d.mez.on },
        { t: "A 30 cm suena cerca de un la de 440 Hz", m: { dis: 30 }, ok: (s) => s.d.mez.on && cerca(s.d.mez.bat, 440, 20), d: (s) => `${num(s.d.mez.bat, 0)} Hz` },
        { t: "Al acercarla a 12 cm, la nota sube más de una octava", m: { dis: 12 }, ok: (s) => s.d.mez.on && s.d.mez.bat > 900, d: (s) => nota(s.d.mez.bat) },
      ],
      lec: [["Capacidad de la mano", "pF", (s) => s.d.ant.c * 1e12, 3], ["Oscilador de tono", "kHz", (s) => s.d.o1.f / 1000, 2], ["Tono", "Hz", (s) => (s.d.mez.on ? s.d.mez.bat : 0), 0], ["Nota más cercana", "", (s) => nota(s.d.mez.on ? s.d.mez.bat : 0)]],
      son: (s) => (s.d.mez.on ? { f: s.d.mez.bat, v: 0.16, tipo: "sine" } : null),
      calc: [
        { q: "La mano (120 cm²) queda a 30 cm de la antena, en aire. ¿Qué capacidad forman? Usa placas paralelas.", u: "pF", v: 0.3542, p: ["C = ε₀·A / d", "8,854×10⁻¹² × 0,012 ÷ 0,3 = 3,542×10⁻¹³ F = 0,3542 pF"] },
        { q: "Un electrodo de 20 pF trabaja a 500 kHz. ¿Cuál es su reactancia?", u: "kΩ", v: 15.92, p: ["Xc = 1 / (2π·f·C)", "1 ÷ (2π × 500 000 × 20×10⁻¹²) = 15 920 Ω"] },
        { q: "La cara de un sensor equivale a placas de 4 cm² a 2 mm, con vidrio entre ellas (εr = 6). ¿Qué capacidad presenta?", u: "pF", v: 10.62, p: ["C = ε₀·εr·A / d", "8,854×10⁻¹² × 6 × 4×10⁻⁴ ÷ 0,002 = 1,062×10⁻¹¹ F"] },
      ],
    },
    {
      id: "esclusa", taller: "sensores", b: "2.5", tema: "Salida del sensor y carga", sector: "Ciberseguridad", t: "Esclusa del centro de datos",
      ctx: "La puerta interior solo se abre si las dos están cerradas y la credencial es válida. Los sensores de dos hilos dejan pasar 2,5 mA aunque estén apagados: en la entrada quedan 11,75 V y el controlador puede creer que la puerta está cerrada.",
      obj: "Pon los dos sensores en serie hacia I1 y agrega la resistencia de drenaje entre I1 y 0 V, para que una puerta abierta se lea como abierta.",
      eq: [["sA", "sensor2h", -15.5, 7.4, { nombre: "Sensor de la puerta A", fuga: 0.0025 }], ["sB", "sensor2h", -8, 7.4, { nombre: "Sensor de la puerta B", fuga: 0.0025 }], ["plc", "plc", 4, 6, { nombre: "Controlador de acceso", di: 1, q: 1 }], ["dre", "resistencia", -5.4, 1, { nombre: "Drenaje de 1,5 kΩ, 1/2 W", r: 1500, w: 0.5 }], ["f", "fuente", -10, -6, { nombre: "Fuente de 24 V", np: 3, nn: 3, lim: 3 }], ["ima", "carga", 14.5, 5, { nombre: "Cerradura de la puerta B", v: 24, p: 12, libre: true, icono: "llave" }]],
      sol: "f.+ sA.1, sA.2 sB.1, sB.2 plc.I1, dre.1 plc.I1, dre.2 f.-, f.+2 plc.+, f.-2 plc.-, f.+3 plc.C1, plc.Q1 ima.+, ima.- f.-3",
      mandos: [si("pA", "Puerta A cerrada", true), si("pB", "Puerta B cerrada", true), si("tar", "Credencial válida", true)],
      mundo(s, m, dt, z) { s.d.sA.act = m.pA; s.d.sB.act = m.pB; s.d.plc.Q = [s.d.plc.DI[0] && m.tar]; z.abre = va(z.abre || 0, s.d.ima.on ? 1 : 0, dt * 4); },
      pruebas: [
        { t: "Con las dos puertas cerradas y credencial, la cerradura abre", m: { pA: true, pB: true, tar: true }, ok: (s) => s.d.ima.on },
        { t: "Con la puerta A abierta, I1 queda bajo 5 V", m: { pA: false, pB: true, tar: true }, ok: (s) => s.d.plc.vivo && s.d.plc.vdi > 0.5 && s.d.plc.vdi < 5 && !s.d.ima.on, d: (s) => `${num(s.d.plc.vdi, 2)} V` },
        { t: "Con la puerta B abierta, tampoco abre", m: { pA: true, pB: false, tar: true }, ok: (s) => s.d.plc.vivo && s.d.plc.vdi > 0.5 && s.d.plc.vdi < 5 && !s.d.ima.on },
        { t: "Sin credencial, la puerta sigue trabada", m: { pA: true, pB: true, tar: false }, ok: (s) => s.d.plc.DI[0] && !s.d.ima.on },
      ],
      lec: [["Tensión en I1", "V", (s) => s.d.plc.vdi || 0, 2], ["Corriente de los sensores", "mA", (s) => s.d.sA.i * 1000, 2], ["Potencia en el drenaje", "W", (s) => s.d.dre.p || 0, 3]],
      calc: [
        { q: "Sin drenaje, los 2,5 mA de fuga pasan por los 4,7 kΩ de la entrada. ¿Qué tensión queda?", u: "V", v: 11.75, p: ["V = I·R", "0,0025 × 4700 = 11,75 V, muy sobre los 5 V de apagado"] },
        { q: "¿Qué resistencia en paralelo baja esa tensión a 3 V?", u: "kΩ", v: 1.611, p: ["R total = 3 ÷ 0,0025 = 1200 Ω", "1/R = 1/1200 − 1/4700", "R = 1611 Ω. Se usa 1,5 kΩ, el comercial inferior."] },
        { q: "Dos sensores en serie pierden 1,8 V cada uno a 24 V. ¿Qué tensión llega a la entrada?", u: "V", v: 20.4, p: ["24 − 2 × 1,8 = 20,4 V"] },
      ],
    },
    {
      id: "estudio", taller: "sensores", b: "2.6", tema: "Relé y contactor", sector: "Sonido", t: "Encendido de un estudio de grabación",
      ctx: "Los amplificadores se encienden al final y se apagan primero, para que no golpeen los monitores. Una llave de 24 V manda un relé, el relé manda un contactor y el contactor alimenta el rack.",
      obj: "Arma la cadena completa y protege la llave con el diodo en antiparalelo: la franja del cátodo va a A1, el positivo.",
      eq: [["f", "fuente", -15.5, 6.5, { nombre: "Fuente de 24 V", lim: 2 }], ["sw", "interruptor", -9.5, 6.5, { nombre: "Llave maestra", m: "sw" }], ["dio", "diodo", -2, 9.6, { nombre: "Diodo 1N4007" }], ["rel", "rele", -2, 4.6, { nombre: "Relé de 24 V, 480 Ω", r: 480, l: 1.2, papel: "L" }], ["red", "red", -15, -6, { nombre: "Red de 220 V", nn: 2 }], ["dis", "disyuntor", -8, -6, { nombre: "Disyuntor C16", a: 16 }], ["con", "contactor", 6, 4.6, { nombre: "Contactor de 9 A", in: 9, ret: 7, lla: 60 }], ["rac", "carga", 14.5, 5.4, { nombre: "Rack de amplificadores, 1200 W", ca: true, p: 1200, fp: 0.95, arr: 2.4, icono: "sonido" }]],
      sol: "f.+ sw.1, sw.2 rel.A1, rel.A2 f.-, dio.k rel.A1, dio.a rel.A2, red.L dis.1, dis.2 rel.11, rel.14 con.A1, con.A2 red.N, dis.2 con.1, con.2 rac.L, rac.N red.N2",
      mandos: [si("sw", "Llave maestra")],
      mundo(s, m, dt, z) { z.prendio = z.prendio || s.d.rac.on; z.vu = va(z.vu || 0, s.d.rac.on ? 1 : 0, dt * 3); },
      pruebas: [
        { t: "La llave enciende el rack", m: { sw: true }, ok: (s) => s.d.rac.on, d: (s) => `${num(s.d.rac.i)} A` },
        { t: "El relé maneja solo la bobina del contactor", m: { sw: true }, ok: (s) => s.d.con.on && s.d.rel.ic > 0.01 && s.d.rel.ic < 0.4, d: (s) => `${num(s.d.rel.ic * 1000, 0)} mA` },
        { t: "Al cortar no hay pico de tensión en la bobina", m: { sw: true }, luego: { sw: false }, ok: (s) => s.z.prendio && !s.d.rac.on && s.d.rel.pico < 40, d: (s) => (s.d.rel.pico ? `${num(s.d.rel.pico, 0)} V` : "") },
      ],
      lec: [["Bobina del relé", "mA", (s) => s.d.rel.i * 1000, 1], ["Bobina del contactor", "mA", (s) => s.d.con.ib * 1000, 0], ["Corriente del rack", "A", (s) => s.d.rac.i, 2], ["Último pico al cortar", "V", (s) => s.d.rel.pico || 0, 0]],
      son: (s) => (s.z.vu > 0.5 ? { golpe: true, v: 0.1, ritmo: 0.62, f: 82 } : null),
      calc: [
        { q: "Bobina de 1,2 H con 50 mA. ¿Cuánta energía guarda?", u: "mJ", v: 1.5, p: ["E = ½·L·I²", "0,5 × 1,2 × 0,05² = 0,0015 J"] },
        { q: "Sin diodo, esa energía carga 2 nF de capacidad parásita. ¿Qué pico teórico aparece?", u: "V", v: 1225, p: ["V = I·√(L / C)", "0,05 × √(1,2 ÷ 2×10⁻⁹) = 1225 V", "Quita el diodo, corta la llave y míralo en las lecturas."] },
        { q: "La bobina del contactor toma 60 VA al cerrar, a 220 V. ¿Qué corriente es?", u: "A", v: 0.2727, p: ["I = S / V", "60 ÷ 220 = 0,2727 A. Al quedar retenido baja a 31,8 mA."] },
      ],
    },
    {
      id: "abs", taller: "sensores", b: "2.7", tema: "Conteo y velocidad", sector: "Automotriz", t: "Sensor de rueda del ABS",
      ctx: "Una corona de 48 dientes gira con la rueda. El sensor de efecto Hall entrega un pulso por diente, y con esa frecuencia la computadora sabe si la rueda se está bloqueando.",
      obj: "Alimenta la computadora por su fusible y el sensor con 5 V. La salida es NPN, de colector abierto: sin la resistencia a 5 V nunca sube.",
      eq: [["bat", "bateria", -15, -6.2, { nombre: "Batería de 12 V", v: 12.6 }], ["fus", "fusible", -14, 5, { nombre: "Fusible de 5 A", a: 5 }], ["ecu", "ecu", -4, 5, { nombre: "Computadora del ABS" }], ["pul", "resistencia", 8, 1.6, { nombre: "Resistencia de 4,7 kΩ", r: 4700, w: 0.25 }], ["sen", "sensor", 12, -6, { nombre: "Sensor Hall NPN, 5 V", npn: true, vmin: 4, vmax: 6 }]],
      sol: "bat.+ fus.1, fus.2 ecu.+, bat.- ecu.-, ecu.5V sen.+, ecu.GND sen.-, sen.s ecu.IN, pul.1 ecu.IN, pul.2 ecu.5V",
      mandos: [rango("v", "Velocidad del auto", 0, 120, 1, 60, "km/h"), si("freno", "Freno a fondo")],
      ini(s) { Object.assign(s.z, { w: 60, alto: 0, bajo: 9, ang: 0 }); s.z.w = s.m.v; },
      mundo(s, m, dt, z) {
        const ecu = s.d.ecu; if (z.diente) z.bajo = ecu.vin ?? 9; else z.alto = ecu.vin ?? 0;
        z.f = (z.w / 3.6 / (2 * Math.PI * 0.3)) * 48; z.lee = Boolean(ecu.vivo && z.alto > 3.5 && z.bajo < 1.5); z.leida = z.lee ? z.w : 0;
        z.abs = Boolean(m.freno && z.lee && m.v > 5); if (z.abs) { z.suelta = z.w < m.v * 0.78 ? true : z.w > m.v * 0.93 ? false : z.suelta; }
        const meta = m.freno ? (z.abs && z.suelta ? m.v : 0) : m.v; z.w += clamp(meta - z.w, -m.v * dt * (m.freno ? 4 : 3), 120 * dt * 3); z.bloqueada = m.freno && m.v > 5 && z.w < 2;
        z.ang += (z.w / 3.6 / 0.3) * dt; if (z.f > 1) z.diente = !z.diente; s.d.sen.act = Boolean(z.diente);
      },
      pruebas: [
        { t: "La señal sube a 5 V y baja a cero con cada diente", m: { v: 60 }, ok: (s) => s.z.alto > 4 && s.z.bajo < 1, d: (s) => (s.z.bajo < 9 ? `${num(s.z.bajo)} a ${num(s.z.alto)} V` : "") },
        { t: "A 60 km/h la computadora marca 60", m: { v: 60 }, ok: (s) => cerca(s.z.leida, 60, 1), d: (s) => `${num(s.z.f, 0)} Hz` },
        { t: "Con el freno a fondo la rueda no se bloquea", m: { v: 80, freno: true }, seg: 4, ok: (s) => s.z.abs && s.z.w > 40 },
      ],
      lec: [["Frecuencia de pulsos", "Hz", (s) => s.z.f, 0], ["Giro de la rueda", "rpm", (s) => (s.z.f / 48) * 60, 0], ["Velocidad que lee la computadora", "km/h", (s) => s.z.leida, 0], ["Señal alta y baja", "V", (s) => `${num(s.z.alto)} / ${num(s.z.bajo > 8 ? 0 : s.z.bajo)}`]],
      calc: [
        { q: "La corona de 48 dientes entrega 424 Hz. ¿A cuántas rpm gira la rueda?", u: "rpm", v: 530, p: ["rpm = f × 60 / dientes", "424 × 60 ÷ 48 = 530 rpm"] },
        { q: "La rueda tiene 0,3 m de radio. ¿Qué frecuencia recibe la computadora a 90 km/h?", u: "Hz", v: 636.6, p: ["v = 90 ÷ 3,6 = 25 m/s", "vueltas = 25 ÷ (2π × 0,3) = 13,26 por segundo", "13,26 × 48 = 636,6 Hz"] },
        { q: "Un engranaje de 12 dientes gira a 1500 rpm. ¿Qué frecuencia entrega?", u: "Hz", v: 300, p: ["f = rpm × dientes / 60", "1500 × 12 ÷ 60 = 300 Hz: el 60 % de un sensor de 500 Hz"] },
      ],
    },
    {
      id: "escenario", taller: "sensores", b: "2.8", tema: "Conductores y mediciones", sector: "Sonido", t: "Escenario a 60 metros del tablero",
      ctx: "El empalme está en la sede y el escenario, al otro lado de la plaza. Con 10 A y 60 m, un cable delgado deja a los amplificadores sin tensión justo en el golpe de bombo.",
      obj: "Pasa por el diferencial y el disyuntor, lleva fase, neutro y tierra por la extensión y elige una sección que pierda menos de 3 %.",
      eq: [["red", "red", -15, 6, { nombre: "Tablero de la sede, 220 V", pe: true }], ["dif", "diferencial", -7.4, -4, { nombre: "Diferencial de 30 mA" }], ["dis", "disyuntor", -1.6, 6, { nombre: "Disyuntor C16", a: 16 }], ["tra", "tramo", 6, 5.8, { nombre: "Extensión de 60 m", l: 60, s: "sec", pe: true, adm: { 1.5: 15, 2.5: 21, 4: 28, 6: 36 } }], ["pa", "carga", 14.5, -5, { nombre: "Amplificadores, 10 A", ca: true, pe: true, p: 2090, fp: 0.95, icono: "sonido" }]],
      sol: "red.L dif.L1, red.N dif.N1, dif.L2 dis.1, dis.2 tra.a1, dif.N2 tra.b1, red.PE tra.c1, tra.a2 pa.L, tra.b2 pa.N, tra.c2 pa.PE",
      mandos: [lista("sec", "Sección de la extensión", [[1.5, "1,5 mm²"], [2.5, "2,5 mm²"], [4, "4 mm²"], [6, "6 mm²"]], 2.5), lista("bor", "Borne del enchufe", [[0, "Bien apretado"], [1, "Flojo"]], 0), si("fuga", "Falla: la fase toca el chasis")], solm: { sec: 4 },
      mundo(s, m, dt, z) { s.d.pa.fuga = m.fuga ? 0.12 : 0; const i = s.d.pa.i || 0; z.tb = va(z.tb || 22, 22 + i * i * (m.bor ? 1.19 : 0.12), dt * 0.9); z.caida = i > 1 ? s.v("tra.a1", "tra.b1") - s.d.pa.v : 0; },
      pruebas: [
        { t: "Los amplificadores encienden", ok: (s) => s.d.pa.on, d: (s) => `${num(s.d.pa.i || 0)} A` },
        { t: "La caída de tensión queda bajo 3 %", ok: (s) => s.d.pa.on && s.z.caida / 220 < 0.03, d: (s) => (s.z.caida ? `${num((s.z.caida / 220) * 100, 2)} %` : "") },
        { t: "Si la fase toca el chasis, el diferencial corta", m: { fuga: true }, ok: (s) => s.d.dif.disparo, d: (s) => (s.d.dif.disparo ? "30 mA" : "") },
      ],
      lec: [["Tensión en el escenario", "V", (s) => Math.abs(s.d.pa.v || 0), 1], ["Caída en el recorrido", "%", (s) => (s.z.caida / 220) * 100, 2], ["Temperatura del borne", "°C", (s) => s.z.tb, 0], ["Corriente que falta en el retorno", "mA", (s) => (s.d.dif.resta || 0) * 1000, 0]],
      son: (s) => (s.d.pa.on ? { golpe: true, v: 0.12, ritmo: 0.55, f: 62 } : null),
      calc: [
        { q: "10 A a 60 m con cobre de 2,5 mm². ¿Cuánta tensión se pierde?", u: "V", v: 8.544, p: ["ΔV = 2·ρ·L·I / S", "2 × 0,0178 × 60 × 10 ÷ 2,5 = 8,544 V, un 3,88 %"] },
        { q: "¿Qué sección mínima deja la caída en 3 % de 220 V?", u: "mm²", v: 3.236, p: ["ΔV = 0,03 × 220 = 6,6 V", "S = 2 × 0,0178 × 60 × 10 ÷ 6,6 = 3,236 mm²", "Se instala 4 mm²."] },
        { q: "Un borne marca 41 °C con 4 A y ambiente de 22 °C. ¿Qué temperatura tendrá con 8 A?", u: "°C", v: 98, p: ["El calentamiento crece con I²", "22 + (41 − 22) × (8 ÷ 4)² = 98 °C, sobre los 70 °C del conductor"] },
      ],
    },
    {
      id: "lavado", taller: "sensores", b: "Integrador", tema: "Toda la cadena del taller 2", sector: "Automotriz", t: "Lavado automático de autos",
      ctx: "El auto entra, un sensor ve la carrocería, y parten los cepillos y la luz. Es la cadena completa del taller: 24 V para detectar y 220 V para trabajar, sin mezclarse nunca.",
      obj: "Desde el disyuntor alimenta la fuente. El sensor acciona el relé, el relé acciona el contactor, y el contactor, el motor y las luminarias.",
      eq: [["red", "red", -14.4, 7.4, { nombre: "Red de 220 V", nn: 4 }], ["dis", "disyuntor", -7, 7.4, { nombre: "Disyuntor C16", a: 16 }], ["fte", "fuente", -14, -5.5, { nombre: "Fuente de 24 V", ca: true, nn: 2, lim: 2 }], ["sen", "sensor", -4.8, -6.6, { nombre: "Sensor inductivo de presencia" }], ["rel", "rele", 1.2, 6.4, { nombre: "Relé de 24 V, 480 Ω", r: 480, l: 1.2, diodo: true, papel: "L" }], ["con", "contactor", 7.6, 6, { nombre: "Contactor de 9 A", in: 9 }], ["mot", "carga", 8, -6, { nombre: "Motor de cepillos, 1,1 kW", ca: true, p: 1100, fp: 0.8, arr: 5, tau: 0.6, icono: "motor" }], ["luz", "carga", 14.6, -6, { nombre: "Seis luminarias de 9 W", ca: true, p: 54, fp: 0.6, icono: "luz" }]],
      sol: "red.L dis.1, dis.2 fte.L, fte.N red.N, fte.+ sen.+, fte.- sen.-, sen.s rel.A1, rel.A2 fte.-2, dis.2 rel.11, rel.14 con.A1, con.A2 red.N2, dis.2 con.1, con.2 mot.L, mot.N red.N3, con.2 luz.L, luz.N red.N4",
      mandos: [si("auto", "Auto en el túnel", true)],
      ini(s) { s.z.x = 0; s.z.giro = 0; },
      mundo(s, m, dt, z) { z.x += clamp((m.auto ? 1 : 0) - z.x, -dt * 0.6, dt * 0.6); s.d.sen.act = z.x > 0.55; z.w = va(z.w || 0, s.d.mot.on ? 1 : 0, dt * 2); z.giro += z.w * dt * 9; z.lavo = z.lavo || s.d.mot.on; },
      pruebas: [
        { t: "La fuente entrega 24 V", m: { auto: false }, ok: (s) => s.d.fte.vivo && s.d.sen.vivo },
        { t: "Entra el auto y parten los cepillos y la luz", m: { auto: true }, seg: 3, ok: (s) => s.d.mot.on && s.d.luz.on, d: (s) => (s.d.mot.on ? `${num(s.d.mot.i)} A` : "") },
        { t: "El motor pasa por el contactor, no por el relé", m: { auto: true }, seg: 3, ok: (s) => s.d.con.i > 5 && s.d.rel.ic < 0.5 && s.d.rel.on },
        { t: "Sale el auto y todo se detiene", m: { auto: true }, seg: 3, luego: { auto: false }, seg2: 3, ok: (s) => s.z.lavo && !s.d.mot.on && !s.d.luz.on },
      ],
      lec: [["Carga de la fuente", "mA", (s) => (s.d.fte.i || 0) * 1000, 0], ["Bobina del contactor", "mA", (s) => (s.d.con.ib || 0) * 1000, 0], ["Corriente del motor", "A", (s) => s.d.mot.i || 0, 2], ["Corriente de las luminarias", "A", (s) => s.d.luz.i || 0, 3]],
      calc: [
        { q: "El sensor consume 15 mA y entrega 45,83 mA al relé. Con 25 % de reserva, ¿de cuánto debe ser la fuente?", u: "mA", v: 76.04, p: ["(15 + 45,83) × 1,25 = 76,04 mA"] },
        { q: "Seis luminarias de 9 W a 220 V, con cos φ 0,6. ¿Qué corriente toman?", u: "A", v: 0.4091, p: ["I = P / (V·cos φ)", "54 ÷ (220 × 0,6) = 0,4091 A"] },
        { q: "Un motor trifásico de 4 kW, 380 V, cos φ 0,83 y rendimiento 0,86. ¿Qué corriente toma?", u: "A", v: 8.514, p: ["I = P / (√3·V·cos φ·η)", "4000 ÷ (1,732 × 380 × 0,83 × 0,86) = 8,514 A", "Contactor de 9 A en AC-3, o de 12 A con holgura."] },
      ],
    },

    /* ================= Taller 3: fotovoltaico ================= */
    {
      id: "velero", taller: "solar", b: "3.1", tema: "Variables que se miden", sector: "Náutica", t: "Monitor de batería de un velero",
      ctx: "En altamar no hay enchufe: hay que saber cuánto entra y cuánto sale. El shunt convierte 50 A en 75 mV, y el monitor lee esos milivolts con signo.",
      obj: "Todo el negativo de las cargas vuelve por el shunt. Lleva S1 (lado batería) y S2 (lado cargas) al monitor sin cruzarlos.",
      eq: [["bat", "bateria", -15.6, -6.5, { nombre: "Batería de 12 V, 100 Ah", cap: 100, soc: 0.7 }], ["fus", "fusible", -16, 5.6, { nombre: "Fusible de 40 A", a: 40 }], ["mon", "monitor", -9, 6, { nombre: "Monitor de batería" }], ["sh", "shunt", -5, -6.6, { nombre: "Shunt de 50 A / 75 mV" }], ["bp", "barra", 6.5, 0.6, { nombre: "Barra positiva", n: 6, papel: "pos" }], ["bn", "barra", 9, -8, { nombre: "Barra negativa", n: 5, papel: "neg" }], ["nev", "carga", -2, 7, { nombre: "Refrigerador, 45 W", v: 12, p: 45, m: "nev", icono: "frio" }], ["plo", "carga", 4, 7, { nombre: "Radar y plóter, 60 W", v: 12, p: 60, m: "plo", icono: "red" }], ["luz", "carga", 10, 7, { nombre: "Luces, 24 W", v: 12, p: 24, m: "luz", icono: "luz" }], ["reg", "cargador", 16, 7, { nombre: "Regulador solar", m: "sol" }]],
      sol: "bat.+ fus.1, fus.2 bp.1, bat.- sh.B, sh.C bn.1, mon.+ bp.2, mon.S1 sh.s1, mon.S2 sh.s2, nev.+ bp.3, nev.- bn.2, plo.+ bp.4, plo.- bn.3, luz.+ bp.5, luz.- bn.4, reg.+ bp.6, reg.- bn.5",
      mandos: [rango("sol", "Corriente del regulador solar", 0, 25, 0.5, 6, "A"), si("nev", "Refrigerador", true), si("plo", "Radar y plóter", true), si("luz", "Luces de navegación", true)],
      pruebas: [
        { t: "De noche, el monitor marca descarga con signo menos", m: { sol: 0, nev: true, plo: true, luz: true }, ok: (s) => s.d.bat.i > 9 && cerca(s.d.mon.i, -s.d.bat.i, 0.4), d: (s) => `${num(s.d.mon.i || 0)} A` },
        { t: "Con sol, marca carga con signo más", m: { sol: 25, nev: true, plo: false, luz: false }, ok: (s) => s.d.bat.i < -15 && cerca(s.d.mon.i, -s.d.bat.i, 0.5), d: (s) => `${num(s.d.mon.i || 0)} A` },
        { t: "Los tres consumos funcionan", m: { sol: 0, nev: true, plo: true, luz: true }, ok: (s) => s.d.nev.on && s.d.plo.on && s.d.luz.on },
      ],
      lec: [["Tensión en el shunt", "mV", (s) => (s.d.mon.vivo ? s.d.mon.mv : 0), 1], ["Corriente según el monitor", "A", (s) => s.d.mon.i || 0, 1], ["Potencia en la batería", "W", (s) => (s.d.mon.i || 0) * (s.d.bat.v || 0), 0], ["Estado de carga", "%", (s) => s.d.bat.soc * 100, 1]],
      calc: [
        { q: "El shunt de 50 A / 75 mV marca 31,2 mV. ¿Qué corriente circula?", u: "A", v: 20.8, p: ["R = 0,075 ÷ 50 = 0,0015 Ω", "I = 0,0312 ÷ 0,0015 = 20,8 A"] },
        { q: "Los consumos suman 1500 Wh al día en 12 V. ¿Cuántos Ah salen de la batería?", u: "Ah", v: 125, p: ["Ah = Wh / V", "1500 ÷ 12 = 125 Ah"] },
        { q: "Entran 36,2 V y 6,1 A, y salen 13,6 V y 15,5 A. ¿Qué eficiencia tiene el controlador?", u: "%", v: 95.47, p: ["Entrada: 36,2 × 6,1 = 220,8 W", "Salida: 13,6 × 15,5 = 210,8 W", "210,8 ÷ 220,8 = 95,47 %"] },
      ],
    },
    {
      id: "volcan", taller: "solar", b: "3.2", tema: "Irradiancia y temperatura", sector: "Geofísica", t: "Estación sísmica en un volcán",
      ctx: "A 2000 m hay sol fuerte, frío y nieve. El frío sube la tensión del panel, el sol sube su corriente y la nieve lo apaga. La estación no puede dejar de transmitir.",
      obj: "Conecta la batería por su fusible, luego el controlador y al final el panel. La estación cuelga de las barras.",
      eq: [["pan", "panel", -16, 5.4, { nombre: "Panel de 100 W", voc: 22.3, isc: 5.86, vmp: 18.2, imp: 5.5 }], ["mp", "mppt", -7, 5.6, { nombre: "Controlador MPPT 75/15", v: 75, i: 15, vb: 12 }], ["bat", "bateria", -15, -6.6, { nombre: "Batería de 12 V, 100 Ah", cap: 100, soc: 0.6 }], ["fus", "fusible", -8.4, -6.4, { nombre: "Fusible de 20 A", a: 20 }], ["bp", "barra", 1.6, -2, { nombre: "Barra positiva", n: 3, papel: "pos" }], ["bn", "barra", 1.6, -8, { nombre: "Barra negativa", n: 3, papel: "neg" }], ["est", "carga", 12, 4, { nombre: "Sismómetro y radio, 8 W", v: 12, p: 8, icono: "red" }]],
      sol: "bat.+ fus.1, fus.2 bp.1, bat.- bn.1, bp.2 mp.B+, bn.2 mp.B-, pan.+ mp.P+, pan.- mp.P-, bp.3 est.+, bn.3 est.-",
      mandos: [rango("G", "Irradiancia", 0, 1200, 10, 800, "W/m²"), rango("T", "Temperatura del aire", -20, 30, 1, 0, "°C"), rango("nie", "Nieve sobre el panel", 0, 100, 5, 0, "%")],
      mundo(s, m, dt, z) { z.G = m.G * (1 - m.nie / 100); s.amb = { G: z.G, T: m.T + 0.03125 * z.G }; const k = maximo(s.d.pan.o, z.G, s.amb.T); z.pmax = k.p; z.voc = k.e.voc; },
      pruebas: [
        { t: "Con sol, la batería se carga", m: { G: 800, T: 0, nie: 0 }, seg: 5, ok: (s) => s.d.mp.io > 4 && s.d.bat.i < -3, d: (s) => `${num(s.d.mp.io || 0)} A` },
        { t: "De noche, la estación sigue con la batería", m: { G: 0, T: -10, nie: 0 }, ok: (s) => s.d.est.on && s.d.bat.i > 0.3 },
        { t: "Al amanecer a −20 °C, el controlador resiste la tensión", m: { G: 150, T: -20, nie: 0 }, ok: (s) => s.d.mp.bat && s.d.mp.v0 > 23 && !s.d.mp.quemado, d: (s) => (s.d.mp.v0 ? `${num(s.d.mp.v0)} V` : "") },
      ],
      lec: [["Temperatura de la celda", "°C", (s) => s.amb.T, 1], ["Tensión en vacío del panel", "V", (s) => s.z.voc, 2], ["Potencia del panel", "W", (s) => s.d.mp.pp || 0, 1], ["Corriente hacia la batería", "A", (s) => -(s.d.bat.i || 0), 2]],
      grafico: { panel: "pan", mppt: "mp" },
      calc: [
        { q: "Con 25 °C de aire, 800 W/m² y NOCT de 45 °C, ¿a qué temperatura queda la celda?", u: "°C", v: 50, p: ["Tc = Ta + (NOCT − 20) / 800 × G", "25 + 25 ÷ 800 × 800 = 50 °C"] },
        { q: "El panel de 100 W tiene Voc de 22,3 V y −0,27 %/°C. ¿Qué tensión da con la celda a −5 °C?", u: "V", v: 24.11, p: ["ΔT = −5 − 25 = −30 °C", "22,3 × (1 + 0,0027 × 30) = 24,11 V"] },
        { q: "Isc es 5,86 A en condiciones estándar. ¿Cuánto da con 650 W/m²?", u: "A", v: 3.809, p: ["5,86 × 650 ÷ 1000 = 3,809 A"] },
      ],
    },
    {
      id: "electrolinera", taller: "solar", b: "3.3", tema: "Arreglo serie-paralelo", sector: "Automotriz", t: "Electrolinera de scooters",
      ctx: "Seis paneles, un controlador de 150 V y una mañana de −10 °C. Tres en serie darían 162 V en frío y quemarían la entrada. Dos en serie quedan en 108 V.",
      obj: "Arma tres cadenas de dos paneles en serie, llévalas a la caja con fusibles y de ahí al controlador.",
      eq: [...[-17.2, -11.8, -5.6, -0.2, 6, 11.4].map((x, i) => [`p${i + 1}`, "panel", x, 7.2, { nombre: `Panel ${i + 1}`, voc: 49.5, isc: 11.4, vmp: 41.7, imp: 10.8 }]), ["cj", "combinador", -11.6, -5.8, { nombre: "Caja de cadenas, 20 A" }], ["mp", "mppt", 0.6, -6, { nombre: "Controlador MPPT 150/60", v: 150, i: 60, vb: 48 }], ["fus", "fusible", 7, -6, { nombre: "Fusible de 80 A", a: 80 }], ["bat", "bateria", 13.4, -6.6, { nombre: "Banco de 48 V", v: 51.4, ri: 0.012 }], ["car", "carga", 17.4, 7, { nombre: "Cargador de scooters", v: 48, p: 900, icono: "auto" }]],
      sol: "p1.- p2.+, p3.- p4.+, p5.- p6.+, p1.+ cj.p1, p3.+ cj.p2, p5.+ cj.p3, p2.- cj.n1, p4.- cj.n2, p6.- cj.n3, bat.+ fus.1, fus.2 mp.B+, bat.- mp.B-, cj.+ mp.P+, cj.- mp.P-, fus.2 car.+, car.- bat.-",
      mandos: [rango("G", "Irradiancia", 0, 1100, 10, 900, "W/m²"), rango("T", "Temperatura del aire", -10, 40, 1, 20, "°C"), rango("som", "Sombra sobre el panel 1", 0, 100, 5, 0, "%")],
      mundo(s, m, dt, z) { s.amb = { G: m.G, T: m.T + 0.03125 * m.G }; s.d.p1.sombra = m.som / 100; z.pmax = maximo(s.d.p1.o, m.G, s.amb.T).p * 6; },
      pruebas: [
        { t: "En una mañana de −10 °C, el arreglo queda bajo 150 V", m: { G: 100, T: -10, som: 0 }, ok: (s) => s.d.mp.v0 > 95 && s.d.mp.v0 < 150 && !s.d.mp.quemado, d: (s) => (s.d.mp.v0 ? `${num(s.d.mp.v0)} V` : "") },
        { t: "A pleno sol, entrega más del 92 % de lo posible", m: { G: 1000, T: 20, som: 0 }, seg: 5, ok: (s) => s.d.mp.pp > s.z.pmax * 0.92, d: (s) => `${num(s.d.mp.pp || 0, 0)} W` },
        { t: "Las tres cadenas aportan lo mismo", m: { G: 1000, T: 20, som: 0 }, seg: 5, ok: (s) => s.d.p1.i > 8 && cerca(s.d.p1.i, s.d.p3.i, 0.3) && cerca(s.d.p1.i, s.d.p5.i, 0.3) },
        { t: "El cargador de scooters recibe energía", m: { G: 600 }, ok: (s) => s.d.car.on },
      ],
      lec: [["Tensión del arreglo", "V", (s) => s.d.mp.vp || 0, 1], ["Corriente del arreglo", "A", (s) => s.d.mp.ip || 0, 1], ["Potencia del arreglo", "W", (s) => s.d.mp.pp || 0, 0], ["Corriente de carga", "A", (s) => s.d.mp.io || 0, 1]],
      calc: [
        { q: "Voc es 49,5 V con −0,27 %/°C. ¿Cuánto da cada panel con la celda a −5 °C?", u: "V", v: 53.51, p: ["49,5 × (1 + 0,0027 × 30) = 53,51 V"] },
        { q: "El controlador admite 150 V. ¿Cuántos de esos paneles se pueden poner en serie?", u: "paneles", v: 2, p: ["150 ÷ 53,51 = 2,8", "Se redondea hacia abajo: 2. Con 3 serían 160,5 V."] },
        { q: "Son tres cadenas con Isc de 11,4 A. ¿Qué corriente inversa puede recibir una cadena en falla?", u: "A", v: 22.8, p: ["(3 − 1) × 11,4 = 22,8 A", "Supera los 20 A de la placa: hacen falta fusibles de cadena."] },
      ],
    },
    {
      id: "soc", taller: "solar", b: "3.4", tema: "Baterías y autonomía", sector: "Ciberseguridad", t: "Respaldo del centro de operaciones de seguridad",
      ctx: "Disponibilidad también es seguridad: si se corta la luz, quien vigila la red no puede quedar a ciegas. Ocho baterías de 12 V y 100 Ah sostienen los servidores.",
      obj: "Arma dos ramas de cuatro baterías en serie (48 V) y ponlas en paralelo (200 Ah). Una rama mal puesta es un cortocircuito. Saca el positivo de una rama y el negativo de la otra: así las dos entregan lo mismo.",
      eq: [...["a1", "a2", "a3", "a4"].map((id, i) => [id, "bateria", -16 + i * 7.6, 8.4, { nombre: `Batería A${i + 1}`, cap: 100, soc: 0.95 }]), ...["b1", "b2", "b3", "b4"].map((id, i) => [id, "bateria", -16 + i * 7.6, 1, { nombre: `Batería B${i + 1}`, cap: 100, soc: 0.95 }]), ["fus", "fusible", -14, -7, { nombre: "Fusible de 100 A", a: 100 }], ["inv", "inversor", -2, -7, { nombre: "Inversor de 48 V, 3 kW", vb: 48, p: 3000, pk: 5000, eta: 0.93, vacio: 20 }], ["srv", "carga", 11, -7, { nombre: "Servidores y consolas", ca: true, p: 1000, fp: 1, icono: "red" }]],
      sol: "a1.- a2.+, a2.- a3.+, a3.- a4.+, b1.- b2.+, b2.- b3.+, b3.- b4.+, b1.+ a1.+, b4.- a4.-, a1.+ fus.1, fus.2 inv.+, b4.- inv.-, inv.L srv.L, inv.N srv.N",
      mandos: [rango("w", "Carga de la sala", 200, 2400, 50, 1000, "W"), lista("vel", "Tiempo", [[1, "Real"], [600, "1 s = 10 min"], [3600, "1 s = 1 h"]], 600)],
      mundo(s, m, dt, z) { s.acel = m.vel; s.d.srv.f = m.w / 1000; if (s.d.srv.on) z.h = (z.h || 0) + (dt * m.vel) / 3600; },
      pruebas: [
        { t: "El inversor recibe 48 V y enciende la sala", m: { w: 1000, vel: 1 }, ok: (s) => s.d.srv.on && cerca(s.d.inv.v, 48, 3), d: (s) => (s.d.inv.v ? `${num(s.d.inv.v)} V` : "") },
        { t: "Las dos ramas se reparten la corriente", m: { w: 1000, vel: 1 }, ok: (s) => s.d.a1.i > 5 && cerca(s.d.a1.i, s.d.b1.i, s.d.a1.i * 0.1), d: (s) => `${num(s.d.a1.i || 0)} y ${num(s.d.b1.i || 0)} A` },
        { t: "Aguanta tres horas con 1000 W sin bajar de 50 %", m: { w: 1000, vel: 3600 }, seg: 3.4, ok: (s) => s.z.h >= 3 && Math.min(s.d.a1.soc, s.d.b1.soc) > 0.5, d: (s) => `${num(s.d.a1.soc * 100, 0)} %` },
      ],
      lec: [["Tensión del banco", "V", (s) => s.d.inv.v || 0, 1], ["Corriente de cada rama", "A", (s) => `${num(s.d.a1.i || 0)} / ${num(s.d.b1.i || 0)}`], ["Estado de carga", "%", (s) => s.d.a1.soc * 100, 1], ["Horas con batería", "h", (s) => s.z.h || 0, 2]],
      calc: [
        { q: "Ocho baterías de 12 V y 100 Ah, en dos ramas de cuatro. ¿Qué energía guarda el banco?", u: "Wh", v: 9600, p: ["48 V y 2 × 100 = 200 Ah", "48 × 200 = 9600 Wh"] },
        { q: "Con descarga máxima de 0,5 e inversor de 0,93, ¿cuántas horas alimenta 1000 W?", u: "h", v: 4.464, p: ["9600 × 0,5 × 0,93 = 4464 Wh", "4464 ÷ 1000 = 4,464 h"] },
        { q: "Batería de 200 Ah en 20 h, exponente de Peukert 1,2. ¿Cuánto dura entregando 25 A?", u: "h", v: 6.66, p: ["t = 20 × (200 / (25 × 20))^1,2", "20 × 0,4^1,2 = 6,66 h, no las 8 h de la cuenta simple"] },
      ],
    },
    {
      id: "carrera", taller: "solar", b: "3.5", tema: "Control MPPT", sector: "Automotriz", t: "Auto solar de carrera",
      ctx: "En una carrera solar por el desierto cada watt es ventaja. Prueba a buscar tú el punto de máxima potencia y compáralo con el algoritmo que perturba y observa, y con un controlador PWM.",
      obj: "Conecta batería, controlador y paneles, y alimenta el motor por el interruptor de emergencia.",
      eq: [["pan", "panel", -16, 5.4, { nombre: "Paneles del techo, 575 W", voc: 88, isc: 8.45, vmp: 72.8, imp: 7.9 }], ["mp", "mppt", -7, 5.6, { nombre: "Controlador MPPT 100/30", v: 100, i: 30, vb: 24, eta: 0.965, modo: "modo", vm: "vm" }], ["bat", "bateria", -14, -6.6, { nombre: "Batería de 24 V, 60 Ah", vn: 24, v: 26.8, cap: 60, soc: 0.7 }], ["fus", "fusible", -4.6, -6.4, { nombre: "Fusible de 80 A", a: 80 }], ["sos", "interruptor", 4, 5, { nombre: "Interruptor de emergencia", m: "sos" }], ["mot", "carga", 13, 5, { nombre: "Motor de la rueda, 1,2 kW", v: 24, p: 1200, vmin: 0.5, icono: "motor" }]],
      sol: "bat.+ fus.1, fus.2 mp.B+, bat.- mp.B-, pan.+ mp.P+, pan.- mp.P-, fus.2 sos.1, sos.2 mot.+, mot.- bat.-",
      mandos: [rango("G", "Irradiancia", 0, 1100, 10, 1000, "W/m²"), lista("modo", "Controlador", [["auto", "Perturbar y observar"], ["manual", "Lo busco yo"], ["pwm", "PWM"]], "auto"), rango("vm", "Tensión de los paneles (a mano)", 28, 88, 0.5, 50, "V"), rango("ped", "Acelerador", 0, 100, 1, 40, "%"), si("sos", "Interruptor de emergencia cerrado", true)],
      mundo(s, m, dt, z) { s.amb = { G: m.G, T: 25 }; const k = maximo(s.d.pan.o, m.G, 25); z.pmax = k.p; s.d.mot.f = m.ped / 100; const emp = s.d.mot.on ? s.d.mot.pw / 1200 : 0; z.v = (z.v || 0) + (emp * 26 - ((z.v || 0) / 95) ** 2 * 26) * dt; z.x = (z.x || 0) + z.v * dt; },
      pruebas: [
        { t: "El algoritmo llega al 97 % de la potencia posible", m: { modo: "auto", G: 1000 }, seg: 6, ok: (s) => s.d.mp.pp > 0.97 * s.z.pmax, d: (s) => `${num(s.d.mp.pp || 0, 0)} W` },
        { t: "Pasa una nube y lo vuelve a encontrar", m: { modo: "auto", G: 1000 }, seg: 4, luego: { G: 350 }, seg2: 6, ok: (s) => s.d.mp.pp > 0.95 * s.z.pmax, d: (s) => `${num(s.d.mp.pp || 0, 0)} W` },
        { t: "El motor recibe corriente y el auto avanza", m: { ped: 60 }, seg: 3, ok: (s) => s.d.mot.on && s.z.v > 10 },
        { t: "El interruptor de emergencia corta el motor", m: { ped: 60, sos: true }, seg: 2, luego: { sos: false }, ok: (s) => s.z.v > 3 && !s.d.mot.on },
      ],
      lec: [["Potencia de los paneles", "W", (s) => s.d.mp.pp || 0, 0], ["Potencia máxima posible", "W", (s) => s.z.pmax, 0], ["Corriente hacia la batería", "A", (s) => s.d.mp.io || 0, 1], ["Velocidad", "km/h", (s) => s.z.v || 0, 0]],
      grafico: { panel: "pan", mppt: "mp" },
      calc: [
        { q: "Los paneles trabajan a 72,8 V y la batería a 27,2 V. ¿Qué ciclo de trabajo usa el convertidor reductor?", u: "", v: 0.3736, p: ["D = Vsal / Vent", "27,2 ÷ 72,8 = 0,3736"] },
        { q: "Entran 580 W a un controlador de 0,97 y la batería está a 27,2 V. ¿Qué corriente recibe?", u: "A", v: 20.68, p: ["580 × 0,97 ÷ 27,2 = 20,68 A"] },
        { q: "El MPPT mide 70 V y 8 A; después, 71 V y 7,95 A. ¿Cuánto varió la potencia?", u: "W", v: 4.45, p: ["70 × 8 = 560 W; 71 × 7,95 = 564,45 W", "Subió 4,45 W: conviene seguir subiendo la tensión."] },
      ],
    },
    {
      id: "foodtruck", taller: "solar", b: "3.6", tema: "Cargas e inversor", sector: "Gastronomía", t: "Carro de comida sin enchufe",
      ctx: "El refrigerador gasta 180 W, pero al partir pide cinco veces más. El inversor debe aguantar ese golpe con la licuadora y las luces ya encendidas.",
      obj: "Alimenta el inversor por su fusible, pasa la salida por el diferencial y reparte a los tres equipos. Elige el fusible según el cálculo.",
      eq: [["bat", "bateria", -14.6, -6.6, { nombre: "Banco de 24 V, 200 Ah", vn: 24, cap: 200, soc: 0.8 }], ["fus", "fusible", -14, 5.4, { nombre: "Fusible de batería", ma: "fus", a: 63 }], ["inv", "inversor", -5.6, 5.4, { nombre: "Inversor de 800 VA", vb: 24, p: 800, pk: 1600, eta: 0.9, vacio: 11 }], ["dif", "diferencial", 2.6, -5.6, { nombre: "Diferencial de 30 mA" }], ["ref", "carga", 5, 5.8, { nombre: "Refrigerador, 180 W", ca: true, p: 180, fp: 0.9, arr: 5, tau: 0.5, m: "ref", icono: "frio" }], ["luz", "carga", 11, 5.8, { nombre: "Luces, 100 W", ca: true, p: 100, fp: 0.9, m: "luz", icono: "luz" }], ["lic", "carga", 17, 5.8, { nombre: "Licuadora, 250 W", ca: true, p: 250, fp: 0.9, m: "lic", icono: "motor" }]],
      sol: "bat.+ fus.1, fus.2 inv.+, bat.- inv.-, inv.L dif.L1, inv.N dif.N1, dif.L2 ref.L, dif.N2 ref.N, dif.L2 luz.L, dif.N2 luz.N, dif.L2 lic.L, dif.N2 lic.N",
      mandos: [lista("fus", "Fusible de batería", [[25, "25 A"], [40, "40 A"], [63, "63 A"], [125, "125 A"]], 40), si("luz", "Luces", true), si("lic", "Licuadora"), si("ref", "Refrigerador", true)], solm: { fus: 63 },
      ini(s) { s.z.giro = 0; },
      mundo(s, m, dt, z) { z.giro += (s.d.lic.on ? 1 : 0) * dt * 14; z.pico = Math.max(z.pico || 0, s.d.inv.sac || 0); },
      pruebas: [
        { t: "Parte el refrigerador con todo encendido y el inversor aguanta", m: { luz: true, lic: true, ref: true }, seg: 2, ok: (s) => s.d.ref.on && s.d.luz.on && s.d.lic.on && s.d.inv.vivo, d: (s) => (s.z.pico ? `pico de ${num(s.z.pico, 0)} VA` : "") },
        { t: "El fusible cubre la corriente máxima con 25 % de reserva", ok: (s) => s.d.inv.vivo && s.d.fus.i > 0 && s.m.fus >= 52.9 && s.m.fus <= 80, d: (s) => `${num(s.m.fus)} A` },
        { t: "Los tres equipos pasan por el diferencial", m: { luz: true, lic: true, ref: true }, luego: {}, seg: 1.5, ok(s) { const antes = s.d.luz.on && s.d.lic.on && s.d.ref.on; s.tocar("dif"); s.correr(0.6); return antes && !s.d.luz.on && !s.d.lic.on && !s.d.ref.on; } },
      ],
      lec: [["Potencia aparente", "VA", (s) => s.d.inv.sac || 0, 0], ["Pico desde que partió", "VA", (s) => s.z.pico || 0, 0], ["Corriente de batería", "A", (s) => s.d.inv.i || 0, 1], ["Tensión de batería", "V", (s) => s.d.inv.v || 0, 2]],
      calc: [
        { q: "Hay 350 W encendidos y parte un motor de 180 W que pide 5 veces su potencia. ¿Cuál es el pico?", u: "W", v: 1250, p: ["350 + 180 × 5 = 1250 W", "Bajo los 1600 W del inversor: aguanta."] },
        { q: "800 W por un inversor de 0,92 desde 24 V. ¿Qué corriente pide a la batería?", u: "A", v: 36.23, p: ["I = P / (η·V)", "800 ÷ (0,92 × 24) = 36,23 A"] },
        { q: "El inversor de 800 W y rendimiento 0,9 se apaga a 21 V. ¿Cuál es la corriente de diseño del fusible, con 25 % extra?", u: "A", v: 52.91, p: ["800 ÷ (0,9 × 21) = 42,33 A", "42,33 × 1,25 = 52,91 A", "Fusible comercial de 63 A."] },
      ],
    },
    {
      id: "repetidor", taller: "solar", b: "3.7", tema: "Dimensionamiento aislado", sector: "Redes", t: "Repetidor de radioenlace en un cerro",
      ctx: "El router y la antena consumen 36 W todo el día, todos los días. En junio hay 1,8 horas de sol pico, y a veces tres días seguidos de temporal.",
      obj: "Cablea la energía y la red (router, inyector PoE y antena). Después elige cuántos paneles y qué banco resisten el invierno.",
      eq: [["arr", "panel", -16.4, 5.4, { nombre: "Paneles de 450 W", voc: 49.5, isc: 11.4, vmp: 41.7, imp: 10.8 }], ["mp", "mppt", -8, 5.6, { nombre: "Controlador MPPT 100/70", v: 100, i: 70, vb: 24 }], ["bat", "bateria", -15.4, -6.8, { nombre: "Banco de 24 V", vn: 24, cap: 250, soc: 0.95 }], ["fus", "fusible", -9, -6.6, { nombre: "Fusible de 80 A", a: 80 }], ["bp", "barra", 0.6, -2, { nombre: "Barra positiva", n: 4, papel: "pos" }], ["bn", "barra", 0.6, -8, { nombre: "Barra negativa", n: 4, papel: "neg" }], ["rou", "router", 5, 7, { nombre: "Router, 6 W" }], ["poe", "poe", 13.6, 7, { nombre: "Inyector PoE, 30 W" }], ["enl", "enlace", 14.6, -6, { nombre: "Antena del enlace" }]],
      sol: "bat.+ fus.1, fus.2 bp.1, bat.- bn.1, bp.2 mp.B+, bn.2 mp.B-, arr.+ mp.P+, arr.- mp.P-, bp.3 rou.+, bn.3 rou.-, bp.4 poe.+, bn.4 poe.-, rou.LAN poe.LAN, poe.POE enl.ETH",
      mandos: [lista("pan", "Paneles", [[1, "1 panel"], [2, "2 paneles"], [3, "3 paneles"], [4, "4 paneles"]], 1), lista("cap", "Banco de baterías", [[100, "100 Ah"], [150, "150 Ah"], [250, "250 Ah"], [400, "400 Ah"]], 100), rango("nub", "Días de temporal seguidos", 0, 4, 1, 3, "días")], solm: { pan: 2, cap: 250 }, acel: 7200,
      ini(s) { Object.assign(s.z, { h: 0, min: 1, dia: 0 }); },
      mundo(s, m, dt, z) {
        z.h += (dt * s.acel) / 3600; z.dia = Math.floor(z.h / 24); const h = z.h % 24, luz = h > 7.5 && h < 16.5 ? Math.sin((Math.PI * (h - 7.5)) / 9) : 0; z.temporal = z.dia % 7 >= 1 && z.dia % 7 <= m.nub; z.G = 314 * luz * (z.temporal ? 0.1 : 1);
        s.amb = { G: z.G, T: 8 }; s.d.arr.cant = m.pan; s.d.bat.o.cap = m.cap; if (z.h > 1) z.min = Math.min(z.min, s.d.bat.soc);
      },
      pruebas: [
        { t: "El enlace queda en línea", ok: (s) => s.d.enl.on },
        { t: "Un día normal de junio repone lo que se gasta", tras: true, m: { nub: 0 }, seg: 12, dt: 0.25, ok: (s) => s.d.enl.on && s.d.bat.soc > 0.95, d: (s) => `${num(s.d.bat.soc * 100, 0)} %` },
        { t: "Tres días de temporal dejan el banco sobre 50 %", tras: true, m: { nub: 3 }, seg: 48, dt: 0.25, ok: (s) => s.d.enl.on && s.z.min > 0.5, d: (s) => `mínimo ${num(s.z.min * 100, 0)} %` },
      ],
      lec: [["Día y hora", "", (s) => `${s.z.dia + 1}, ${String(Math.floor(s.z.h % 24)).padStart(2, "0")}:00`], ["Irradiancia", "W/m²", (s) => s.z.G || 0, 0], ["Potencia de los paneles", "W", (s) => s.d.mp.pp || 0, 0], ["Estado de carga", "%", (s) => s.d.bat.soc * 100, 1], ["Mínimo alcanzado", "%", (s) => s.z.min * 100, 0]],
      calc: [
        { q: "La carga gasta 864 Wh al día, con 1,8 horas de sol pico y PR de 0,7. ¿Qué potencia de paneles hace falta?", u: "W", v: 685.7, p: ["P = E / (HSP·PR)", "864 ÷ (1,8 × 0,7) = 685,7 W", "Dos paneles de 450 W."] },
        { q: "Hay que resistir 3 días sin sol en 24 V, con descarga máxima de 0,5. ¿Qué capacidad necesita el banco?", u: "Ah", v: 216, p: ["864 × 3 ÷ 0,5 = 5184 Wh", "5184 ÷ 24 = 216 Ah. Comercial: 250 Ah."] },
        { q: "Paneles de 2,1 m a 40°, en latitud 39,8° sur. ¿Qué separación libre evita sombra a mediodía del solsticio de invierno?", u: "m", v: 2.678, p: ["Altura del sol: 90 − 39,8 − 23,45 = 26,75°", "Alto del panel: 2,1 × sen 40° = 1,35 m", "1,35 ÷ tan 26,75° = 2,678 m"] },
      ],
    },
    {
      id: "caraudio", taller: "solar", b: "3.8", tema: "Conductores y protecciones en CC", sector: "Sonido", t: "Amplificador de 800 W en un auto",
      ctx: "A 12 V, 800 W son más de 70 A. Con un cable delgado el subwoofer se queda sin golpe, y con el fusible equivocado el cable arde antes que él.",
      obj: "Pon el fusible junto a la batería, lleva el positivo hasta el maletero y toma la masa en el chasis. Elige sección y fusible para que el fusible proteja al cable.",
      eq: [["bat", "bateria", -15, -6.6, { nombre: "Batería de 12 V", v: 12.6, ri: 0.004, icc: 700 }], ["fus", "fusible", -15.6, 5.4, { nombre: "Fusible junto a la batería", ma: "fus", a: 125 }], ["rad", "radio", -7.6, 6.6, { nombre: "Radio" }], ["tra", "tramo", 0.6, 5.8, { nombre: "Cable de 5 m", solo: true, l: 5, s: "sec", adm: { 6: 45, 10: 65, 16: 90, 25: 120, 35: 150, 50: 190 } }], ["mas", "barra", -3, -8, { nombre: "Chasis (masa)", n: 4, papel: "neg" }], ["amp", "amplificador", 11, 5.4, { nombre: "Amplificador de 800 W", p: 800, eta: 0.88 }], ["sub", "altavoz", 13, -6, { nombre: "Subwoofer" }]],
      sol: "bat.+ fus.1, bat.- mas.1, fus.2 tra.a1, tra.a2 amp.+, amp.- mas.4, fus.2 rad.+, rad.- mas.2, rad.REM amp.REM, rad.RCA amp.RCA, amp.S+ sub.+, amp.S- sub.-",
      mandos: [rango("vol", "Volumen", 0, 100, 1, 40, "%"), lista("sec", "Sección del cable", [[6, "6 mm²"], [10, "10 mm²"], [16, "16 mm²"], [25, "25 mm²"], [35, "35 mm²"], [50, "50 mm²"]], 16), lista("fus", "Fusible", [[60, "60 A"], [80, "80 A"], [100, "100 A"], [125, "125 A"], [200, "200 A"]], 80)], solm: { sec: 35, fus: 125 },
      mundo(s, m, dt, z) { s.d.amp.vol = m.vol / 100; z.gol = ((z.gol || 0) + dt / 0.5) % 1; z.caida = s.d.amp.i > 1 ? s.v("fus.2", "amp.+") : 0; },
      pruebas: [
        { t: "El subwoofer suena a todo volumen", m: { vol: 100 }, seg: 2, ok: (s) => s.d.amp.senal && s.d.amp.i > 50, d: (s) => `${num(s.d.amp.i || 0, 0)} A` },
        { t: "El cable pierde menos de 3 %", m: { vol: 100 }, seg: 1, ok: (s) => s.d.amp.senal && s.z.caida / 12 < 0.03, d: (s) => (s.z.caida ? `${num((s.z.caida / 12) * 100)} %` : "") },
        { t: "El fusible cubre 105 A y protege al cable", ok: (s) => s.d.amp.on && s.m.fus >= 105 && s.m.fus <= s.d.tra.o.adm[s.m.sec], d: (s) => `${num(s.m.fus)} A, cable de ${s.d.tra.o.adm[s.m.sec]} A` },
      ],
      lec: [["Corriente del amplificador", "A", (s) => s.d.amp.i || 0, 1], ["Tensión en el amplificador", "V", (s) => s.d.amp.v || 0, 2], ["Caída en el cable", "V", (s) => s.z.caida || 0, 3], ["Calor en el cable", "W", (s) => (s.d.tra.i || 0) ** 2 * (s.d.tra.r || 0), 1]],
      son: (s) => (s.d.amp.senal && s.d.amp.vol > 0.02 ? { golpe: true, v: 0.05 + s.d.amp.vol * 0.4, ritmo: 0.5, f: 48 } : null),
      calc: [
        { q: "800 W con rendimiento 0,88 y la batería en 10,8 V. ¿Cuál es la corriente máxima?", u: "A", v: 84.18, p: ["800 ÷ (0,88 × 10,8) = 84,18 A"] },
        { q: "Con 25 % de reserva, ¿para qué corriente se elige el fusible?", u: "A", v: 105.2, p: ["84,18 × 1,25 = 105,2 A", "Fusible de 125 A, con un cable que admita más que eso."] },
        { q: "Son 5 m de positivo y 84,18 A, con la masa por el chasis. ¿Qué sección mínima pierde 0,36 V?", u: "mm²", v: 20.81, p: ["S = ρ·L·I / ΔV", "0,0178 × 5 × 84,18 ÷ 0,36 = 20,81 mm²", "El fusible obliga a subir hasta 35 mm²."] },
      ],
    },
    {
      id: "camper", taller: "solar", b: "Integrador", tema: "Todo el taller 3", sector: "Automotriz", t: "Furgón camper autónomo",
      ctx: "Dos paneles en el techo, un banco de 200 Ah, un monitor que cuenta cada ampere y un inversor para cocinar. Es el sistema completo del taller, dentro de un furgón.",
      obj: "Pon los paneles en serie, protege el banco con su fusible y haz pasar todo el negativo por el shunt.",
      eq: [["p1", "panel", -17.4, 7.2, { nombre: "Panel 1, 100 W", voc: 22.3, isc: 5.86, vmp: 18.2, imp: 5.5 }], ["p2", "panel", -12, 7.2, { nombre: "Panel 2, 100 W", voc: 22.3, isc: 5.86, vmp: 18.2, imp: 5.5 }], ["mp", "mppt", -4.6, 7.4, { nombre: "Controlador MPPT 100/20", v: 100, i: 20, vb: 12 }], ["mon", "monitor", 3.6, 7.8, { nombre: "Monitor de batería", a: 100, mv: 75 }], ["luz", "carga", 10.4, 8, { nombre: "Luces, 30 W", v: 12, p: 30, m: "luz", icono: "luz" }], ["coc", "carga", 16.6, 8, { nombre: "Cocinilla, 600 W", ca: true, p: 600, fp: 1, m: "coc", icono: "calor" }], ["bat", "bateria", -16, -8, { nombre: "Banco de 12 V, 200 Ah", cap: 200, soc: 0.7, ri: 0.004, icc: 500 }], ["fus", "fusible", -16, -1, { nombre: "Fusible de 100 A", a: 100 }], ["bp", "barra", -5.6, -1.2, { nombre: "Barra positiva", n: 5, papel: "pos" }], ["sh", "shunt", -5.6, -8.4, { nombre: "Shunt de 100 A / 75 mV", a: 100, mv: 75 }], ["bn", "barra", 5.4, -5.4, { nombre: "Barra negativa", n: 4, papel: "neg" }], ["inv", "inversor", 15.2, -4.4, { nombre: "Inversor de 1000 W", vb: 12, p: 1000, pk: 2000, eta: 0.9, vacio: 8 }]],
      sol: "bat.+ fus.1, fus.2 bp.1, bat.- sh.B, sh.C bn.1, bp.2 mp.B+, bn.2 mp.B-, p1.- p2.+, p1.+ mp.P+, p2.- mp.P-, bp.3 mon.+, sh.s1 mon.S1, sh.s2 mon.S2, bp.4 luz.+, bn.3 luz.-, bp.5 inv.+, bn.4 inv.-, inv.L coc.L, inv.N coc.N",
      mandos: [rango("G", "Irradiancia", 0, 1100, 10, 850, "W/m²"), si("luz", "Luces", true), si("coc", "Cocinilla")],
      mundo(s, m, dt, z) { s.amb = { G: m.G, T: 20 + 0.03125 * m.G }; z.pmax = maximo(s.d.p1.o, m.G, s.amb.T).p * 2; },
      pruebas: [
        { t: "Con sol, los paneles en serie cargan el banco", m: { G: 1000, luz: false, coc: false }, seg: 5, ok: (s) => s.d.mp.vp > 28 && s.d.mp.pp > 0.9 * s.z.pmax && s.d.bat.i < -8, d: (s) => `${num(s.d.mp.pp || 0, 0)} W` },
        { t: "El monitor marca la carga con signo más", m: { G: 1000, luz: false, coc: false }, seg: 4, ok: (s) => s.d.mon.i > 8 && cerca(s.d.mon.i, -s.d.bat.i, 0.6), d: (s) => `${num(s.d.mon.i || 0)} A` },
        { t: "De noche se cocina con el banco", m: { G: 0, luz: true, coc: true }, seg: 2, ok: (s) => s.d.coc.on && s.d.luz.on, d: (s) => (s.d.bat.i > 1 ? `${num(s.d.bat.i, 0)} A` : "") },
        { t: "Todo el consumo pasa por el shunt", m: { G: 0, luz: true, coc: true }, seg: 2, ok: (s) => s.d.mon.i < -40 && cerca(s.d.mon.i, -s.d.bat.i, 1) },
      ],
      lec: [["Potencia de los paneles", "W", (s) => s.d.mp.pp || 0, 0], ["Corriente según el monitor", "A", (s) => s.d.mon.i || 0, 1], ["Corriente del inversor", "A", (s) => s.d.inv.i || 0, 1], ["Estado de carga", "%", (s) => s.d.bat.soc * 100, 1]],
      calc: [
        { q: "Se gastan 1100 Wh al día, con rendimiento de equipos de 0,8. ¿Cuánta energía debe entregar el arreglo?", u: "Wh", v: 1375, p: ["1100 ÷ 0,8 = 1375 Wh"] },
        { q: "Con 2 horas de sol pico y PR de 0,85, ¿qué potencia de paneles se necesita?", u: "W", v: 808.8, p: ["1375 ÷ (2 × 0,85) = 808,8 W", "Dos paneles de 450 W."] },
        { q: "La cocinilla de 600 W usa un inversor de 0,9 desde 12 V. ¿Qué corriente pide al banco?", u: "A", v: 55.56, p: ["600 ÷ (0,9 × 12) = 55,56 A"] },
      ],
    },

    /* ================= Taller 4: lazo de 4 a 20 mA ================= */
    {
      id: "servidores", taller: "lazo", b: "4.1", tema: "La señal de 4 a 20 mA", sector: "Ciberseguridad", t: "Temperatura de la sala de servidores",
      ctx: "Si alguien corta el cable del sensor, una señal de 0 a 20 mA diría «0 °C, todo bien». Con 4 a 20 mA, el cero son 4 mA: menos que eso es un cable cortado, y suena la alarma.",
      obj: "Arma el lazo en serie: fuente, transmisor, multímetro y 250 Ω. El PLC mide la tensión sobre la resistencia y maneja la sirena.",
      eq: [["tx", "tx", -15.5, 6, { nombre: "Transmisor de 0 a 50 °C" }], ["ma", "amper", -8, 5.6, { nombre: "Multímetro en mA" }], ["r", "resistencia", 0.4, 6.6, { nombre: "Resistencia de 250 Ω", r: 250, w: 0.25 }], ["plc", "plc", 11, 5.8, { nombre: "PLC", ai: 1, q: 1 }], ["f", "fuente", -9.4, -6, { nombre: "Fuente de 24 V", np: 3, nn: 3, lim: 2 }], ["sir", "carga", 13.6, -6, { nombre: "Sirena de 24 V", v: 24, p: 6, icono: "alarma" }]],
      sol: "f.+ tx.+, tx.- ma.mA, ma.COM r.1, r.2 f.-, r.1 plc.AI1, f.+2 plc.+, f.-2 plc.-, f.+3 plc.C1, plc.Q1 sir.+, sir.- f.-3",
      mandos: [rango("T", "Temperatura de la sala", 10, 50, 0.5, 25, "°C"), si("corte", "Sabotaje: cortar el cable del sensor")],
      mundo(s, m, dt, z) { s.d.tx.pct = m.T / 50; s.d.tx.cortado = m.corte; const i = s.d.plc.AI[0] || 0; z.lee = ((i - 4) / 16) * 50; z.falla = s.d.plc.vivo && i < 3.6; z.caliente = s.d.plc.vivo && i >= 3.6 && z.lee > 32; s.d.plc.Q = [z.falla || z.caliente]; s.d.plc.txt = !s.d.plc.vivo ? "" : z.falla ? "CABLE CORTADO" : `${num(z.lee)} °C`; },
      pruebas: [
        { t: "A 25 °C circulan 12 mA y se miden 3 V", m: { T: 25 }, ok: (s) => cerca(s.d.tx.i, 12, 0.05) && cerca(Math.abs(s.d.r.v), 3, 0.02) && cerca(s.d.ma.i, 12, 0.05), d: (s) => `${num(s.d.tx.i || 0, 2)} mA` },
        { t: "El PLC muestra la temperatura correcta y no hay alarma", m: { T: 25 }, ok: (s) => s.d.plc.vivo && cerca(s.z.lee, 25, 0.3) && !s.d.sir.on },
        { t: "Sobre 32 °C suena la sirena", m: { T: 40 }, ok: (s) => s.z.caliente && s.d.sir.on },
        { t: "Al cortar el cable, avisa la falla en vez de marcar frío", m: { T: 25 }, luego: { corte: true }, ok: (s) => s.z.falla && s.d.sir.on && s.unidos("tx.-", "ma.mA") },
      ],
      lec: [["Corriente del lazo", "mA", (s) => s.d.tx.i || 0, 2], ["Tensión en 250 Ω", "V", (s) => s.d.r.v || 0, 3], ["Lectura del PLC", "°C", (s) => s.z.lee || 0, 1], ["Tensión en el transmisor", "V", (s) => s.d.tx.v || 0, 1]],
      son: (s) => (s.d.sir.on ? { f: 880, v: 0.08, tipo: "square", trino: true } : null),
      calc: [
        { q: "El transmisor está al 62 % de su rango. ¿Qué corriente circula?", u: "mA", v: 13.92, p: ["I = 4 + 16 × %/100", "4 + 16 × 0,62 = 13,92 mA"] },
        { q: "Se miden 3,2 V sobre 250 Ω. ¿A qué porcentaje del rango corresponde?", u: "%", v: 55, p: ["3,2 ÷ 250 = 12,8 mA", "(12,8 − 4) ÷ 16 = 55 %"] },
        { q: "El rango es de 0 a 50 °C y el lazo lleva 13,6 mA. ¿Qué temperatura hay?", u: "°C", v: 30, p: ["(13,6 − 4) ÷ 16 × 50 = 30 °C"] },
      ],
    },
    {
      id: "compresor", taller: "lazo", b: "4.2", tema: "Escalado a unidades", sector: "Automotriz", t: "Compresor de un taller mecánico",
      ctx: "La pistola de impacto consume aire y el PLC repone. El transmisor habla en miliampères, el manómetro de la pared en psi y la consigna está en bar: hay que escalar sin equivocarse.",
      obj: "Arma el lazo de presión y deja que el PLC maneje el contactor del compresor.",
      eq: [["f", "fuente", -14.6, 6, { nombre: "Fuente de 24 V", np: 2, nn: 2, lim: 2 }], ["tx", "tx", -6, 6, { nombre: "Transmisor de 0 a 10 bar" }], ["r", "resistencia", 1, 7.4, { nombre: "Resistencia de 250 Ω", r: 250, w: 0.25 }], ["plc", "plc", 11, 6, { nombre: "PLC", ai: 1, q: 1, papel: "L" }], ["red", "red", -13, -6, { nombre: "Red de 220 V", nl: 2, nn: 2 }], ["con", "contactor", 1, -5.6, { nombre: "Contactor de 18 A", in: 18 }], ["mot", "carga", 11.6, -6, { nombre: "Compresor, 1,5 kW", ca: true, p: 1500, fp: 0.8, arr: 4, tau: 0.5, icono: "motor" }]],
      sol: "f.+ tx.+, tx.- r.1, r.2 f.-, r.1 plc.AI1, f.+2 plc.+, f.-2 plc.-, red.L plc.C1, plc.Q1 con.A1, con.A2 red.N, red.L2 con.1, con.2 mot.L, mot.N red.N2",
      mandos: [rango("con", "Consigna de presión", 4, 9, 0.5, 8, "bar"), rango("uso", "Consumo de la pistola", 0, 100, 5, 20, "%")],
      ini(s) { s.z.p = 2; s.z.giro = 0; },
      mundo(s, m, dt, z) {
        z.marcha = s.d.mot.on; z.p = clamp(z.p + ((z.marcha ? 0.9 : 0) - (z.p > 0.3 ? m.uso / 100 : 0) * 0.55 - 0.004) * dt, 0, 11); z.max = Math.max(z.max || 0, z.p); z.giro += (z.marcha ? 1 : 0) * dt * 16;
        s.d.tx.pct = z.p / 10; const i = s.d.plc.AI[0] || 0; z.lee = ((i - 4) / 16) * 10; const ok = s.d.plc.vivo && i > 3.7; z.pide = ok && (z.pide ? z.lee < m.con : z.lee < m.con - 0.8); s.d.plc.Q = [z.pide]; s.d.plc.txt = s.d.plc.vivo ? (ok ? `${num(z.lee)} bar` : "SIN SEÑAL") : "";
      },
      pruebas: [
        { t: "El PLC lee la presión real del estanque", m: { con: 8, uso: 0 }, seg: 3, dt: 0.1, ok: (s) => s.d.plc.vivo && cerca(s.z.lee, s.z.p, 0.15), d: (s) => `${num(s.d.tx.i || 0)} mA` },
        { t: "Llena hasta la consigna y se detiene", m: { con: 8, uso: 0 }, seg: 14, dt: 0.1, ok: (s) => s.z.p > 7.4 && s.z.p < 8.4 && !s.d.mot.on, d: (s) => `${num(s.z.p)} bar` },
        { t: "Con consumo, repone sin pasarse", m: { con: 6, uso: 50 }, seg: 30, dt: 0.1, ok: (s) => s.z.p > 4.8 && s.z.max < 6.6 },
      ],
      lec: [["Presión del estanque", "bar", (s) => s.z.p, 2], ["En el manómetro de la pared", "psi", (s) => s.z.p * 14.504, 0], ["Corriente del lazo", "mA", (s) => s.d.tx.i || 0, 2], ["Lectura del PLC", "bar", (s) => (s.d.plc.vivo ? s.z.lee : 0), 2]],
      calc: [
        { q: "Un transmisor de 0 a 10 bar mide 6,5 bar. ¿Qué corriente entrega?", u: "mA", v: 14.4, p: ["4 + 16 × 6,5 ÷ 10 = 14,4 mA"] },
        { q: "El manómetro marca 65 psi y el transmisor va de 0 a 10 bar. ¿Qué corriente se espera?", u: "mA", v: 11.17, p: ["65 × 0,06895 = 4,482 bar", "4 + 16 × 4,482 ÷ 10 = 11,17 mA"] },
        { q: "Sobre 250 Ω se miden 2,75 V, con rango de 0 a 10 bar. ¿Qué presión hay?", u: "bar", v: 4.375, p: ["2,75 ÷ 250 = 11 mA", "(11 − 4) ÷ 16 × 10 = 4,375 bar"] },
      ],
    },
    {
      id: "mina", taller: "lazo", b: "4.3", tema: "¿Alcanza la tensión?", sector: "Minería", t: "Detector de gas a 1200 metros",
      ctx: "Donde puede haber metano, el lazo pasa por una barrera de seguridad que agrega 340 Ω. Sumada al cable y a la carga, con 24 V el sensor funciona… hasta que hay mucho gas, justo cuando importa.",
      obj: "Pasa el lazo por la barrera y por el cable de 1200 m. Elige la fuente para que el transmisor reciba 12 V aun con 20 mA.",
      eq: [["f", "fuente", -13, -6, { nombre: "Fuente ajustable", v: "vf", np: 3, nn: 3, lim: 6 }], ["bar", "barrera", -16, 5.6, { nombre: "Barrera de 340 Ω", r: 340 }], ["tra", "tramo", -7.4, 5.4, { nombre: "Cable de 1200 m", l: 1200, s: "sec", p1: "pos", p2: "sen" }], ["tx", "tx", 0.6, 6, { nombre: "Transmisor de metano, 0 a 5 %", vm: 12 }], ["r", "resistencia", 1.4, -5, { nombre: "Resistencia de 250 Ω", r: 250, w: 0.25 }], ["plc", "plc", 12, 6, { nombre: "PLC de superficie", ai: 1, q: 1 }], ["ven", "carga", 13.4, -6, { nombre: "Partida del ventilador", v: 24, p: 24, icono: "aire" }]],
      sol: "f.+ bar.S+, bar.H+ tra.a1, tra.a2 tx.+, tx.- tra.b2, tra.b1 bar.H-, bar.S- r.1, r.2 f.-, r.1 plc.AI1, f.+2 plc.+, f.-2 plc.-, f.+3 plc.C1, plc.Q1 ven.+, ven.- f.-3",
      mandos: [rango("gas", "Metano en la galería", 0, 5, 0.1, 0.8, "%"), lista("vf", "Fuente del lazo", [[18, "18 V"], [24, "24 V"], [28, "28 V"]], 24), lista("sec", "Sección del cable", [[0.5, "0,5 mm²"], [0.75, "0,75 mm²"], [1.5, "1,5 mm²"]], 0.5)], solm: { vf: 28 },
      ini(s) { s.z.giro = 0; },
      mundo(s, m, dt, z) { s.d.tx.pct = m.gas / 5; const i = s.d.plc.AI[0] || 0; z.lee = ((i - 4) / 16) * 5; s.d.plc.Q = [i < 3.6 || z.lee > 1.5]; s.d.plc.txt = s.d.plc.vivo ? (i < 3.6 ? "SIN SEÑAL" : `CH4 ${num(Math.max(0, z.lee))} %`) : ""; z.w = va(z.w || 0, s.d.ven.on ? 1 : 0, dt); z.giro += z.w * dt * 14; },
      pruebas: [
        { t: "Con 5 % de metano, el lazo llega a 20 mA", m: { gas: 5 }, ok: (s) => cerca(s.d.tx.i, 20, 0.1), d: (s) => `${num(s.d.tx.i || 0, 2)} mA` },
        { t: "El transmisor conserva sus 12 V en el peor caso", m: { gas: 5 }, ok: (s) => s.d.tx.on && s.d.tx.v >= 12, d: (s) => `${num(s.d.tx.v || 0)} V` },
        { t: "Con aire limpio, el ventilador descansa", m: { gas: 0.4 }, ok: (s) => s.d.plc.vivo && cerca(s.z.lee, 0.4, 0.06) && !s.d.ven.on },
        { t: "Sobre 1,5 % parte la ventilación", m: { gas: 2.5 }, ok: (s) => s.d.ven.on && s.z.lee > 2 },
      ],
      lec: [["Corriente del lazo", "mA", (s) => s.d.tx.i || 0, 2], ["Corriente que pide el sensor", "mA", (s) => s.d.tx.pide || 0, 2], ["Tensión en el transmisor", "V", (s) => s.d.tx.v || 0, 2], ["Resistencia del cable", "Ω", (s) => 2 * (s.d.tra.r || 0), 1]],
      calc: [
        { q: "24 V de fuente y 12 V mínimos en el transmisor. ¿Qué resistencia total soporta el lazo?", u: "Ω", v: 600, p: ["R = (24 − 12) / 0,02 = 600 Ω", "Aquí hay 250 + 340 + 85 = 675 Ω: no alcanza."] },
        { q: "¿Qué resistencia tienen 1200 m de cable de ida y vuelta, en 0,5 mm²?", u: "Ω", v: 85.44, p: ["2 × 0,0178 × 1200 ÷ 0,5 = 85,44 Ω"] },
        { q: "Con 250, 340 y 85,44 Ω en serie, ¿qué tensión mínima debe dar la fuente?", u: "V", v: 25.51, p: ["12 + 0,02 × 675,44 = 25,51 V", "La siguiente disponible es la de 28 V."] },
      ],
    },
    {
      id: "oxigeno", taller: "lazo", b: "4.4", tema: "Calibración", sector: "Medicina", t: "Central de oxígeno de un hospital",
      ctx: "De este transmisor depende el aviso de baja presión de un hospital. Una vez al año se compara contra un patrón en cinco puntos, subiendo y bajando, y se anota el error.",
      obj: "Intercala el calibrador en el lazo y conecta la alarma local. Después recorre 0, 2,5, 5, 7,5 y 10 bar y anota cada lectura en la bitácora.",
      eq: [["tx", "tx", -15, 5.8, { nombre: "Transmisor de 0 a 10 bar" }], ["cal", "amper", -7, 5.4, { nombre: "Calibrador de lazo", r: 10 }], ["ind", "indicador", 2.6, 6, { nombre: "Indicador con alarma, 50 Ω", r: 50 }], ["f", "fuente", -8, -6, { nombre: "Fuente de 24 V", np: 2, nn: 2, lim: 2 }], ["sir", "carga", 13, 5, { nombre: "Alarma de enfermería", v: 24, p: 6, icono: "alarma" }]],
      sol: "f.+ tx.+, tx.- cal.mA, cal.COM ind.1, ind.2 f.-, f.+2 ind.C, ind.NA sir.+, sir.- f.-2",
      mandos: [rango("p", "Presión del patrón", 0, 10, 0.1, 5, "bar")],
      mundo(s, m, dt, z) { if (z.pa !== undefined && m.p !== z.pa) z.sube = m.p > z.pa; z.pa = m.p; const x = m.p / 10; s.d.tx.pct = x; s.d.tx.b = 0.03 + 0.045 * Math.sin(Math.PI * x) + (x > 0.02 && x < 0.98 ? (z.sube === false ? 0.03 : 0) : 0); const i = s.d.ind.i || 0; z.lee = ((i - 4) / 16) * 10; s.d.ind.al = i > 3.6 && z.lee < 4; z.ideal = 4 + 1.6 * m.p; z.err = i > 3 ? ((s.d.cal.i - z.ideal) / 16) * 100 : 0; },
      pruebas: [
        { t: "A 5 bar el calibrador marca cerca de 12 mA", m: { p: 5 }, ok: (s) => cerca(s.d.cal.i, 12, 0.12), d: (s) => `${num(s.d.cal.i || 0, 3)} mA` },
        { t: "El indicador lee la misma presión", m: { p: 7.5 }, ok: (s) => cerca(s.z.lee, 7.5, 0.1) && !s.d.sir.on, d: (s) => (s.z.lee > 0 ? `${num(s.z.lee, 2)} bar` : "") },
        { t: "Bajo 4 bar suena la alarma de enfermería", m: { p: 3 }, ok: (s) => s.d.sir.on },
      ],
      lec: [["Presión del patrón", "bar", (s) => s.m.p, 1], ["Corriente ideal", "mA", (s) => s.z.ideal, 3], ["Corriente leída", "mA", (s) => s.d.cal.i || 0, 3], ["Error del span", "%", (s) => s.z.err, 3]],
      son: (s) => (s.d.sir.on ? { f: 660, v: 0.07, tipo: "triangle", trino: true } : null),
      calc: [
        { q: "En el punto de 12 mA el transmisor entrega 12,05 mA. ¿Cuál es el error en % del span?", u: "%", v: 0.3125, p: ["(12,05 − 12) ÷ 16 × 100 = 0,3125 %", "Pasa: la tolerancia es ±0,5 %."] },
        { q: "El patrón aplica 2,5 bar de 10 y se leen 8,06 mA. ¿A cuántos bar equivale el error?", u: "bar", v: 0.0375, p: ["Ideal: 4 + 16 × 0,25 = 8 mA", "0,06 ÷ 16 × 10 = 0,0375 bar"] },
        { q: "A 50 % se leen 11,96 mA subiendo y 12,04 mA bajando. ¿Cuánta histéresis hay, en % del span?", u: "%", v: 0.5, p: ["(12,04 − 11,96) ÷ 16 × 100 = 0,5 %"] },
      ],
    },
    {
      id: "cerveceria", taller: "lazo", b: "4.5", tema: "Ajuste de cero y span", sector: "Cervecería", t: "Olla de maceración",
      ctx: "Entre 65 y 69 °C se decide el cuerpo de la cerveza. El transmisor está corrido: marca 4,12 mA a 0 °C y 20,28 mA a 120 °C. Primero se corrige el cero, después el span.",
      obj: "Cablea el lazo y la resistencia de la olla. Pon el sensor en el baño de 0 °C y ajusta el cero; en el de 120 °C, ajusta el span; y vuelve al proceso.",
      eq: [["tx", "tx", -15.4, 6, { nombre: "Transmisor de 0 a 120 °C" }], ["ma", "amper", -8, 5.6, { nombre: "Multímetro en mA" }], ["r", "resistencia", 0.2, 6.8, { nombre: "Resistencia de 250 Ω", r: 250, w: 0.25 }], ["plc", "plc", 11, 6, { nombre: "Control de temperatura", ai: 1, q: 1, papel: "L" }], ["f", "fuente", -11, -6, { nombre: "Fuente de 24 V", np: 2, nn: 2, lim: 2 }], ["red", "red", 0.6, -6, { nombre: "Red de 220 V" }], ["cal", "carga", 11.6, -6, { nombre: "Resistencia de olla, 1,8 kW", ca: true, p: 1800, fp: 1, icono: "calor" }]],
      sol: "f.+ tx.+, tx.- ma.mA, ma.COM r.1, r.2 f.-, r.1 plc.AI1, f.+2 plc.+, f.-2 plc.-, red.L plc.C1, plc.Q1 cal.L, cal.N red.N",
      mandos: [lista("pto", "Dónde está el sensor", [["olla", "En la olla"], ["cero", "Baño de 0 °C"], ["medio", "Baño de 60 °C"], ["alto", "Baño de 120 °C"]], "olla"), rango("cero", "Tornillo de cero", -0.3, 0.3, 0.01, 0, "mA"), rango("span", "Tornillo de span", 0.97, 1.03, 0.001, 1, "×")], solm: { cero: -0.12, span: 0.99 },
      ini(s) { s.z.T = 20; },
      mundo(s, m, dt, z) {
        z.T += ((s.d.cal.on ? 5 : 0) - (z.T - 18) * 0.02) * dt; z.sensor = { olla: z.T, cero: 0, medio: 60, alto: 120 }[m.pto]; s.d.tx.pct = z.sensor / 120; s.d.tx.m = 1.01 * m.span; s.d.tx.b = 4 + (0.08 + m.cero - 4) * m.span;
        const i = s.d.plc.AI[0] || 0; z.lee = ((i - 4) / 16) * 120; const ok = s.d.plc.vivo && i > 3.6; s.d.plc.Q = [ok && m.pto === "olla" && z.lee < (s.d.plc.Q[0] ? 67.3 : 66.7)]; s.d.plc.txt = s.d.plc.vivo ? (ok ? `${num(z.lee)} °C` : "SIN SEÑAL") : ""; z.ideal = 4 + (16 * z.sensor) / 120; z.err = i > 3 ? ((s.d.tx.i - z.ideal) / 16) * 100 : 0;
      },
      pruebas: [
        { t: "A 0 °C entrega 4,00 mA", m: { pto: "cero" }, ok: (s) => cerca(s.d.ma.i, 4, 0.03), d: (s) => `${num(s.d.ma.i || 0, 2)} mA` },
        { t: "A 120 °C entrega 20,00 mA", m: { pto: "alto" }, ok: (s) => cerca(s.d.ma.i, 20, 0.05), d: (s) => `${num(s.d.ma.i || 0, 2)} mA` },
        { t: "La olla se mantiene en 67 °C, medio grado más o menos", m: { pto: "olla" }, seg: 30, dt: 0.1, ok: (s) => cerca(s.z.T, 67, 0.75), d: (s) => `${num(s.z.T)} °C` },
      ],
      lec: [["Temperatura real del sensor", "°C", (s) => s.z.sensor ?? 0, 1], ["Corriente ideal", "mA", (s) => s.z.ideal || 0, 2], ["Corriente leída", "mA", (s) => s.d.ma.i || 0, 2], ["Error del span", "%", (s) => s.z.err || 0, 2], ["Lectura del control", "°C", (s) => (s.d.plc.vivo ? s.z.lee : 0), 1]],
      calc: [
        { q: "Se miden 4,12 mA a 0 % y 20,28 mA a 100 %. Al corregir el cero, ¿qué lectura queda a 100 %?", u: "mA", v: 20.16, p: ["El cero desplaza toda la recta: 20,28 − 0,12 = 20,16 mA"] },
        { q: "¿Por qué factor hay que ajustar el span después?", u: "", v: 0.9901, p: ["(20 − 4) ÷ (20,16 − 4) = 16 ÷ 16,16 = 0,9901"] },
        { q: "Sin ajustar, la recta es m = 1,01 y b = 0,08 mA. Se leen 13 mA: ¿qué corriente real corresponde?", u: "mA", v: 12.79, p: ["(13 − 0,08) ÷ 1,01 = 12,79 mA"] },
      ],
    },
    {
      id: "agua", taller: "lazo", b: "4.6", tema: "Del lazo al PLC", sector: "Ciberseguridad", t: "Planta de agua: cuando la pantalla miente",
      ctx: "Alguien entró al PLC y congeló el nivel en 40 %. En la pantalla todo está normal mientras la bomba rebalsa el estanque. El lazo de corriente no pasa por la red: el indicador local dice la verdad, y un flotador cableado corta la bomba.",
      obj: "Pon el indicador en serie con el lazo y el flotador en serie con la bobina del contactor. Lo físico defiende cuando falla lo lógico.",
      eq: [["f", "fuente", -14.8, 6.4, { nombre: "Fuente de 24 V", np: 2, nn: 2, lim: 2 }], ["tx", "tx", -7.4, 6.6, { nombre: "Transmisor de nivel, 0 a 5 m" }], ["ind", "indicador", 0, 7, { nombre: "Indicador local, 50 Ω", r: 50 }], ["r", "resistencia", 7.8, 9, { nombre: "Resistencia de 250 Ω", r: 250, w: 0.25 }], ["plc", "plc", 14, 4, { nombre: "PLC en red", ai: 1, q: 1, papel: "L" }], ["red", "red", -14.4, -6, { nombre: "Red de 220 V", nl: 2, nn: 2 }], ["flo", "flotador", -5, -6, { nombre: "Flotador de máximo" }], ["con", "contactor", 3.4, -5.6, { nombre: "Contactor de 9 A", in: 9 }], ["bom", "carga", 13, -6, { nombre: "Bomba, 750 W", ca: true, p: 750, fp: 0.8, arr: 4, tau: 0.5, icono: "agua" }]],
      sol: "f.+ tx.+, tx.- ind.1, ind.2 r.1, r.2 f.-, r.1 plc.AI1, f.+2 plc.+, f.-2 plc.-, red.L flo.1, flo.2 plc.C1, plc.Q1 con.A1, con.A2 red.N, red.L2 con.1, con.2 bom.L, bom.N red.N2",
      mandos: [rango("uso", "Consumo del pueblo", 0, 100, 5, 30, "%"), si("ataque", "Ataque: congelar la lectura del PLC")],
      ini(s) { s.z.h = 2.4; s.z.max = 0; },
      mundo(s, m, dt, z) {
        z.h = clamp(z.h + ((s.d.bom.on ? 0.34 : 0) - (z.h > 0.05 ? m.uso / 100 : 0) * 0.3) * dt, 0, 5.2); z.max = Math.max(z.max, z.h); z.rebalsa = z.h > 5; s.d.flo.on = s.d.flo.on ? z.h < 4.6 : z.h < 4.4; s.d.tx.pct = z.h / 5;
        const i = s.d.plc.AI[0] || 0; z.lee = m.ataque ? 1.5 : ((i - 4) / 16) * 5; const ok = s.d.plc.vivo && (i > 3.6 || m.ataque); z.pide = ok && (z.pide ? z.lee < 4 : z.lee < 2); s.d.plc.Q = [z.pide]; s.d.plc.txt = s.d.plc.vivo ? (ok ? `NIVEL ${num(z.lee * 20, 0)} %` : "SIN SEÑAL") : ""; z.local = s.d.ind.vivo ? ((s.d.ind.i - 4) / 16) * 5 : null; z.difiere = z.local !== null && s.d.plc.vivo && Math.abs(z.local - z.lee) > 0.5; s.d.ind.al = z.local > 4.2;
      },
      pruebas: [
        { t: "En operación normal, el nivel se mantiene entre 2 y 4 m", m: { uso: 40, ataque: false }, seg: 40, dt: 0.1, ok: (s) => s.z.h > 1.6 && s.z.max < 4.3 && s.z.max > 3.5, d: (s) => `${num(s.z.h)} m` },
        { t: "El indicador local muestra el nivel real", m: { uso: 0 }, ok: (s) => s.z.local !== null && cerca(s.z.local, s.z.h, 0.08) },
        { t: "Bajo ataque, el flotador evita el rebalse", m: { uso: 20, ataque: true }, seg: 30, dt: 0.1, ok: (s) => s.z.max > 4.3 && s.z.max < 4.9, d: (s) => `máximo ${num(s.z.max)} m` },
        { t: "La diferencia entre las dos lecturas delata el ataque", m: { uso: 20, ataque: true }, seg: 14, dt: 0.1, ok: (s) => s.z.difiere },
      ],
      lec: [["Nivel real", "m", (s) => s.z.h, 2], ["Indicador local", "m", (s) => s.z.local ?? 0, 2], ["Lo que dice la pantalla", "m", (s) => (s.d.plc.vivo ? s.z.lee : 0), 2], ["Corriente del lazo", "mA", (s) => s.d.tx.i || 0, 2]],
      calc: [
        { q: "Entrada de 0 a 20 mA con 12 bits y rango de 0 a 10 bar. ¿Cuál es el menor cambio que distingue, en bar?", u: "bar", v: 0.003052, p: ["20 ÷ 4096 = 0,004883 mA", "0,004883 ÷ 16 × 10 = 0,003052 bar"] },
        { q: "Un filtro usa 1 kΩ y 1 µF. ¿Cuál es su frecuencia de corte?", u: "Hz", v: 159.2, p: ["fc = 1 / (2π·R·C)", "1 ÷ (2π × 1000 × 10⁻⁶) = 159,2 Hz", "Deja pasar el 95 % del ruido de 50 Hz: es muy débil."] },
        { q: "Un PLC lee 20 736 de 27 648 en un transmisor de 0 a 5 m. ¿Qué nivel hay?", u: "m", v: 3.75, p: ["20 736 ÷ 27 648 = 0,75", "0,75 × 5 = 3,75 m"] },
      ],
    },
    {
      id: "recital", taller: "lazo", b: "4.7", tema: "Incertidumbre", sector: "Sonido", t: "Límite de ruido en un recital",
      ctx: "La ordenanza corta el sonido sobre 100 dB. Una resistencia de 1 % o una entrada de 10 kΩ mueven la lectura en más de un decibel: el show se corta sin razón, o sigue cuando no debe.",
      obj: "Lleva el micrófono de medición al limitador y haz que el relé corte la alimentación de los amplificadores. Elige los componentes para un error menor que 0,5 % del span.",
      eq: [["tx", "tx", -15.6, 6, { nombre: "Sonómetro de 40 a 120 dB" }], ["r", "resistencia", -7.4, 7, { nombre: "Resistencia de carga", r: "rr", w: 0.25 }], ["plc", "plc", 2.6, 6, { nombre: "Limitador", ai: 1, q: 1, rai: "rin" }], ["rel", "rele", 12.4, 5.6, { nombre: "Relé de corte, 480 Ω", r: 480, l: 1.2, diodo: true, papel: "L" }], ["f", "fuente", -10.4, -6, { nombre: "Fuente de 24 V", np: 3, nn: 3, lim: 2 }], ["red", "red", 3, -6, { nombre: "Red de 220 V" }], ["pa", "carga", 13, -6, { nombre: "Amplificadores, 900 W", ca: true, p: 900, fp: 0.95, icono: "sonido" }]],
      sol: "f.+ tx.+, tx.- r.1, r.2 f.-, r.1 plc.AI1, f.+2 plc.+, f.-2 plc.-, f.+3 plc.C1, plc.Q1 rel.A1, rel.A2 f.-3, red.L rel.11, rel.14 pa.L, pa.N red.N",
      mandos: [rango("mix", "Nivel de la mezcla", 70, 118, 0.5, 92, "dB"), lista("rr", "Resistencia instalada", [[252.5, "250 Ω, 1 % (mide 252,5)"], [250.1, "250 Ω, 0,1 % (mide 250,1)"]], 252.5), lista("rin", "Entrada del limitador", [[10000, "10 kΩ"], [1000000, "1 MΩ"]], 10000)], solm: { rr: 250.1, rin: 1000000 },
      mundo(s, m, dt, z) { z.db = va(z.db || 60, s.d.pa.on ? m.mix : 58, dt * 6); s.d.tx.pct = (z.db - 40) / 80; const i = s.d.plc.AI[0] || 0; z.lee = 40 + ((i - 4) / 16) * 80; if (s.d.plc.vivo && i > 3.6) { z.sobre = z.lee > 100 ? (z.sobre || 0) + dt : 0; if (z.sobre > 0.8) z.cortado = 4; } z.cortado = Math.max(0, (z.cortado || 0) - dt); if (z.cortado) z.corto = true; s.d.plc.Q = [i > 3.6 && !z.cortado]; s.d.plc.txt = s.d.plc.vivo ? (i < 3.6 ? "SIN SEÑAL" : z.cortado ? "CORTE" : `${num(z.lee)} dB`) : ""; z.err = i > 3.6 ? ((z.lee - z.db) / 80) * 100 : 0; },
      pruebas: [
        { t: "A 92 dB el recital suena", m: { mix: 92 }, seg: 3, ok: (s) => s.d.pa.on && !s.z.corto },
        { t: "La lectura tiene menos de 0,5 % de error del span", m: { mix: 92 }, seg: 3, ok: (s) => s.d.pa.on && Math.abs(s.z.err) < 0.5, d: (s) => `${num(s.z.err || 0, 2)} %` },
        { t: "Sobre 100 dB, corta los amplificadores", m: { mix: 108 }, seg: 4, ok: (s) => s.z.corto && !s.d.pa.on },
      ],
      lec: [["Nivel real", "dB", (s) => s.z.db || 0, 1], ["Lectura del limitador", "dB", (s) => (s.d.plc.vivo ? s.z.lee : 0), 1], ["Error del span", "%", (s) => s.z.err || 0, 2], ["Corriente del lazo", "mA", (s) => s.d.tx.i || 0, 2]],
      son: (s) => (s.d.pa.on ? { golpe: true, v: clamp((s.m.mix - 70) / 48) * 0.3, ritmo: 0.48, f: 58 } : null),
      calc: [
        { q: "Una entrada de 10 kΩ queda en paralelo con los 250 Ω. ¿Cuál es la resistencia efectiva?", u: "Ω", v: 243.9, p: ["250 × 10 000 ÷ 10 250 = 243,9 Ω", "Un error de −2,44 % en la tensión."] },
        { q: "La resistencia mide 252,5 Ω y pasan 12 mA, en rango de 0 a 10 bar. ¿Qué muestra un PLC que supone 250 Ω?", u: "bar", v: 5.075, p: ["12 × 252,5 ÷ 250 = 12,12 mA", "(12,12 − 4) ÷ 16 × 10 = 5,075 bar"] },
        { q: "Errores de 0,1, 0,25 y 0,1 % del span, independientes. ¿Cuánto vale el error combinado?", u: "%", v: 0.2872, p: ["√(0,1² + 0,25² + 0,1²) = 0,2872 %"] },
      ],
    },
    {
      id: "piscicultura", taller: "lazo", b: "4.8", tema: "Variables de proceso", sector: "Acuicultura", t: "Estanque de alevines",
      ctx: "Miles de alevines dependen de dos números: el nivel, que se mide como presión de la columna de agua, y la temperatura. Con más de 16 °C el agua pierde oxígeno y parte el aireador.",
      obj: "Arma dos lazos independientes, cada uno con su resistencia, hacia AI1 y AI2. El PLC maneja la válvula de agua y el aireador.",
      eq: [["f", "fuente", -16, 7, { nombre: "Fuente de 24 V", lim: 3 }], ["tn", "tx", -9, 6.8, { nombre: "Nivel, 0 a 50 kPa" }], ["tt", "tx", -2.6, 6.8, { nombre: "Temperatura, 0 a 25 °C" }], ["r1", "resistencia", 3.8, 8.6, { nombre: "250 Ω, lazo de nivel", r: 250, w: 0.25 }], ["r2", "resistencia", 3.8, 4.6, { nombre: "250 Ω, lazo de temperatura", r: 250, w: 0.25 }], ["plc", "plc", 13.6, 6.4, { nombre: "PLC", ai: 2, q: 2 }], ["bp", "barra", -10, -3.6, { nombre: "+24 V", n: 6, papel: "pos" }], ["bn", "barra", -7.6, -8.4, { nombre: "0 V", n: 6, papel: "neg" }], ["val", "carga", 6.6, -6.4, { nombre: "Válvula de agua", v: 24, p: 8, libre: true, icono: "agua" }], ["air", "carga", 13.6, -6.4, { nombre: "Aireador", v: 24, p: 24, icono: "aire" }]],
      sol: "f.+ bp.1, f.- bn.1, bp.2 tn.+, tn.- r1.1, r1.2 bn.2, bp.3 tt.+, tt.- r2.1, r2.2 bn.3, r1.1 plc.AI1, r2.1 plc.AI2, bp.4 plc.+, bn.4 plc.-, bp.5 plc.C1, plc.Q1 val.+, val.- bn.5, bp.6 plc.C2, plc.Q2 air.+, air.- bn.6",
      mandos: [rango("T", "Temperatura del agua", 4, 24, 0.5, 12, "°C"), rango("fuga", "Recambio de agua", 0, 100, 5, 30, "%"), lista("rho", "Agua", [[1000, "Dulce, 1000 kg/m³"], [1025, "De mar, 1025 kg/m³"]], 1000)],
      ini(s) { s.z.h = 2.2; },
      mundo(s, m, dt, z) {
        z.h = clamp(z.h + ((s.d.val.on ? 0.3 : 0) - (m.fuga / 100) * 0.24) * dt, 0, 4); z.kpa = (m.rho * 9.81 * z.h) / 1000; s.d.tn.pct = z.kpa / 50; s.d.tt.pct = m.T / 25; const [a = 0, b = 0] = s.d.plc.AI; z.ln = (((a - 4) / 16) * 50 * 1000) / 9810; z.lt = ((b - 4) / 16) * 25; const oa = a > 3.6, ob = b > 3.6;
        z.llena = oa && (z.llena ? z.ln < 3.2 : z.ln < 2.8); z.aire = ob && (z.aire ? z.lt > 15 : z.lt > 16); s.d.plc.Q = [z.llena, z.aire]; s.d.plc.txt = s.d.plc.vivo ? (oa && ob ? `${num(z.ln)} m  ${num(z.lt)} °C` : "SIN SEÑAL") : ""; z.burb = va(z.burb || 0, s.d.air.on ? 1 : 0, dt);
      },
      pruebas: [
        { t: "El PLC lee el nivel por la presión del agua", m: { fuga: 0, rho: 1000 }, seg: 0.6, ok: (s) => s.d.plc.vivo && cerca(s.z.ln, s.z.h, 0.06), d: (s) => (s.z.kpa ? `${num(s.z.kpa)} kPa` : "") },
        { t: "Llena hasta 3,2 m y cierra la válvula", m: { fuga: 0, rho: 1000 }, seg: 8, dt: 0.1, ok: (s) => cerca(s.z.h, 3.2, 0.12) && !s.d.val.on, d: (s) => `${num(s.z.h, 2)} m` },
        { t: "A 12 °C el aireador descansa y a 18 °C parte", m: { T: 12 }, seg: 1, medio: (s) => s.d.plc.vivo && !s.d.air.on, luego: { T: 18 }, ok: (s) => cerca(s.z.lt, 18, 0.2) && s.d.air.on },
      ],
      lec: [["Nivel real", "m", (s) => s.z.h, 2], ["Presión en el fondo", "kPa", (s) => s.z.kpa || 0, 2], ["Lazo de nivel", "mA", (s) => s.d.tn.i || 0, 2], ["Lazo de temperatura", "mA", (s) => s.d.tt.i || 0, 2], ["Nivel según el PLC", "m", (s) => (s.d.plc.vivo ? s.z.ln : 0), 2]],
      calc: [
        { q: "3,2 m de agua dulce sobre un transmisor de 0 a 50 kPa. ¿Qué corriente entrega?", u: "mA", v: 14.04, p: ["P = 1000 × 9,81 × 3,2 = 31,39 kPa", "4 + 16 × 31,39 ÷ 50 = 14,04 mA"] },
        { q: "Una Pt100 está a 80 °C. ¿Qué resistencia tiene?", u: "Ω", v: 130.8, p: ["100 + 0,385 × 80 = 130,8 Ω"] },
        { q: "Un caudal por presión diferencial entrega 8 mA y el máximo es 120 m³/h. ¿Qué caudal circula?", u: "m³/h", v: 60, p: ["ΔP: (8 − 4) ÷ 16 = 25 %", "El caudal va con la raíz: √0,25 × 120 = 60 m³/h"] },
      ],
    },
    {
      id: "apr", taller: "lazo", b: "Integrador", tema: "Los tres talleres juntos", sector: "Agua rural", t: "Estación de agua potable rural",
      ctx: "Un pozo, un estanque y ninguna línea eléctrica cerca. El sol carga el banco, un lazo de 4 a 20 mA mide el nivel, y un relé parte la bomba. Aquí se juntan los tres talleres de la guía.",
      obj: "Energía primero: batería, controlador y panel. Después el lazo de nivel hacia el PLC, y al final el relé con la bomba.",
      eq: [["pan", "panel", -17.4, 6.8, { nombre: "Paneles, 450 W", voc: 49.5, isc: 11.4, vmp: 41.7, imp: 10.8 }], ["mp", "mppt", -10.4, 7, { nombre: "Controlador MPPT 100/20", v: 100, i: 20, vb: 24 }], ["tx", "tx", -3.4, 7.2, { nombre: "Nivel, 0 a 40 kPa" }], ["r", "resistencia", 3.2, 8.8, { nombre: "Resistencia de 250 Ω", r: 250, w: 0.25 }], ["plc", "plc", 11.4, 7, { nombre: "PLC", ai: 1, q: 1 }], ["bat", "bateria", -16.2, -7.6, { nombre: "Banco de 24 V, 100 Ah", vn: 24, cap: 100, soc: 0.7 }], ["fus", "fusible", -10.6, -7.4, { nombre: "Fusible de 40 A", a: 40 }], ["bp", "barra", -2.2, -2.6, { nombre: "Barra positiva", n: 6, papel: "pos" }], ["bn", "barra", -2.2, -8.6, { nombre: "Barra negativa", n: 6, papel: "neg" }], ["rel", "rele", 8.6, -5.8, { nombre: "Relé de 24 V, 480 Ω", r: 480, l: 1.2, ic: 16, diodo: true }], ["bom", "carga", 16.6, -6, { nombre: "Bomba solar, 240 W", v: 24, p: 240, arr: 1.6, icono: "agua" }]],
      sol: "bat.+ fus.1, fus.2 bp.1, bat.- bn.1, bp.2 mp.B+, bn.2 mp.B-, pan.+ mp.P+, pan.- mp.P-, bp.3 tx.+, tx.- r.1, r.2 bn.3, r.1 plc.AI1, bp.4 plc.+, bn.4 plc.-, bp.5 plc.C1, plc.Q1 rel.A1, rel.A2 bn.5, bp.6 rel.11, rel.14 bom.+, bom.- bn.6",
      mandos: [rango("G", "Irradiancia", 0, 1100, 10, 800, "W/m²"), rango("uso", "Consumo de las casas", 0, 100, 5, 30, "%")],
      ini(s) { s.z.h = 1.4; },
      mundo(s, m, dt, z) {
        s.amb = { G: m.G, T: 15 + 0.03125 * m.G }; z.h = clamp(z.h + ((s.d.bom.on ? 0.22 : 0) - (z.h > 0.05 ? m.uso / 100 : 0) * 0.16) * dt, 0, 4); z.max = Math.max(z.max || 0, z.h); s.d.tx.pct = (9.81 * z.h) / 40;
        const i = s.d.plc.AI[0] || 0, ok = s.d.plc.vivo && i > 3.6; z.lee = (((i - 4) / 16) * 40) / 9.81; z.pide = ok && (z.pide ? z.lee < 3.4 : z.lee < 1.8); s.d.plc.Q = [z.pide]; s.d.plc.txt = s.d.plc.vivo ? (ok ? `${num(z.lee, 2)} m` : "SIN SEÑAL") : ""; z.cuentas = Math.round(((i * 0.25) / 5) * 4095);
      },
      pruebas: [
        { t: "El sol carga el banco", m: { G: 900, uso: 0 }, seg: 1, luego: { G: 900 }, seg2: 14, dt: 0.1, ok: (s) => s.d.mp.io > 8 && s.d.bat.i < 0, d: (s) => `${num(s.d.mp.io || 0)} A` },
        { t: "El lazo le dice el nivel al PLC", m: { uso: 0 }, ok: (s) => s.d.plc.vivo && cerca(s.z.lee, s.z.h, 0.06), d: (s) => `${num(s.d.tx.i || 0)} mA` },
        { t: "La bomba llena hasta 3,4 m y se detiene", m: { uso: 0 }, seg: 14, dt: 0.1, ok: (s) => cerca(s.z.h, 3.4, 0.12) && !s.d.bom.on, d: (s) => `${num(s.z.h)} m` },
        { t: "De noche bombea con el banco", m: { G: 0, uso: 0 }, seg: 2, ok: (s) => s.d.bom.on && s.d.bat.i > 7, d: (s) => (s.d.bat.i > 0 ? `${num(s.d.bat.i)} A` : "") },
      ],
      lec: [["Nivel del estanque", "m", (s) => s.z.h, 2], ["Corriente del lazo", "mA", (s) => s.d.tx.i || 0, 2], ["Número que lee la tarjeta", "", (s) => (s.d.plc.vivo ? s.z.cuentas : 0), 0], ["Potencia de los paneles", "W", (s) => s.d.mp.pp || 0, 0], ["Corriente de batería", "A", (s) => -(s.d.bat.i || 0), 1]],
      calc: [
        { q: "Hay 2,6 m de agua y el transmisor va de 0 a 40 kPa. ¿Qué corriente entrega?", u: "mA", v: 14.2, p: ["P = 9,81 × 2,6 = 25,51 kPa", "4 + 16 × 25,51 ÷ 40 = 14,2 mA"] },
        { q: "Esos 14,2 mA pasan por 250 Ω a una tarjeta de 12 bits con referencia de 5 V. ¿Qué número lee?", u: "", v: 2907, p: ["0,0142 × 250 = 3,55 V", "3,55 ÷ 5 × 4095 = 2907"] },
        { q: "La bomba de 240 W se alimenta con 24 V, a 12 m, en 6 mm². ¿Cuánta tensión se pierde?", u: "V", v: 0.712, p: ["I = 240 ÷ 24 = 10 A", "2 × 0,0178 × 12 × 10 ÷ 6 = 0,712 V, un 3 %"] },
      ],
    },
  ];
  CASOS.forEach((c, i) => { c.n = i + 1; });

  const SECTORES = [...new Set(CASOS.map((c) => c.sector))];
  return { TALLERES, CASOS, SECTORES, maximo };
})();
if (typeof module !== "undefined") module.exports = CasosGuia;
