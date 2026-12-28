/* Laboratorio de electrónica, bloque 1: protoboard pura, sin Arduino. Cada proyecto es solo datos.

   partes      [id, tipo, opciones]; montaje: dónde va cada una en la solución; cables: [desde, hasta, color]
   revision    lo que se comprueba midiendo: ok(b) mira el estado actual y ve(b) basta con que ocurra una vez
   guion(b)    lo que haría una persona para comprobarlo; lo usan las pruebas
   ideas       párrafos de «Cómo funciona»
   prueba      experimentos; hace(b) los monta a partir de la solución, y extras son las partes que solo se usan ahí */
const ProyectosElectronica1 = (() => {
  "use strict";
  const { amps, volts } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b, tension = (b, id) => Math.abs(b.parte(id).m?.v || 0), leeSonda = (b, l) => ({ 0: "0", 1: "1", Z: "Al aire", "?": "Entre medio" }[b.parte(l).s.lee] || ""), salidaPot = (b) => b.v("p1.C", "p1.1"), encendidos = (b) => b.puestas.filter((p) => p.tipo === "led" && b.i(p.id) > 1e-3).length;

  const tensionC = (b) => b.v("c1.+", "c1.-");
  // Desde que se aprieta «Cargar», cuánto demora en completar el 63,2 % de lo que faltaba
  function medirTau(b) {
    const v = tensionC(b), on = b.parte("s1").o.apretado; if (v === null || !on) { b.carga = null; return b.tau || 0; } if (!b.carga) { b.carga = { t: b.t, v }; b.tau = 0; }
    if (!b.tau && b.carga.v < 4.5 && v >= b.carga.v + 0.632 * (5 - b.carga.v)) b.tau = b.t - b.carga.t; return b.tau;
  }

  // Anota con cuánta luz enciende en cada posición del potenciómetro; basta con dos posiciones que den puntos distintos
  function puntoDeEncendido(b) {
    const on = b.i("d1") > 0.004, pos = b.parte("p1").o.pos; if (b.encendioV !== b.version) { b.encendio = []; b.encendioV = b.version; b.antes = on; } if (on && !b.antes && b.ultimaPos === pos) b.encendio.push([pos, b.ambiente.lux]); b.antes = on; b.ultimaPos = pos;
    return b.encendio.some(([p, l]) => b.encendio.some(([q, m]) => Math.abs(p - q) > 0.15 && Math.max(l, m) / Math.min(l, m) > 1.3));
  }

  const hz = (f) => `${f.toLocaleString("es-CL", { maximumFractionDigits: 2 })} Hz`, unidos = (b, parte, x, y) => { const [i, j] = b.parte(parte).c.patas.map((k) => b.nodo(`${parte}.${k}`)), [u, v] = [b.nodo(x), b.nodo(y)]; return i !== undefined && u !== undefined && u !== v && ((i === u && j === v) || (i === v && j === u)); };
  const encendida = (b, id) => b.i(id) > 1e-3;
  const pulso555 = (b) => { const s = b.senales && b.senales.sale; return s && s.version === b.version && !s.alto && s.enAlto > 0.02 ? s : null; };
  // Frecuencia del astable según sus valores, y la medida cuando ya pasó un ciclo completo sin mover la perilla
  const formula555 = (b) => 1.44 / ((b.parte("r1").o.ohm + 2 * (b.parte("r2").o.ohm + b.parte("p1").o.ohm * (1 - b.parte("p1").o.pos))) * b.parte("c1").o.f), estable555 = (b) => { const s = b.senales && b.senales.sale; return s && s.version === b.version && s.veces > s.fija ? s : null; };

  return [
    {
      n: 1, id: "led-resistencia", t: "LED con resistencia limitadora", placa: 400,
      o: "Enciende un LED rojo desde 5 V con una corriente segura.",
      partes: [["f1", "fuente", { volt: 5 }], ["r1", "resistencia", { ohm: 220 }], ["d1", "led", { color: "rojo" }]],
      montaje: { r1: "c8 c14", d1: "d14 d16" },
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-2", "negro"], ["A+6", "a8", "rojo"], ["A-14", "a16", "negro"]],
      revision: [
        { t: "La fuente entrega corriente", ok: (b) => b.i("f1") > 1e-4, d: (b) => amps(b.i("f1")) },
        { t: "El LED enciende con 10 a 20 mA", ok: (b) => entre(b.i("d1"), 0.01, 0.02), d: (b) => amps(b.i("d1")) },
        { t: "La resistencia toma lo que sobra de los 5 V", ok: (b) => b.i("d1") > 1e-3 && entre(Math.abs(b.parte("r1").m?.v || 0), 2.5, 3.5), d: (b) => (b.parte("r1").m ? volts(Math.abs(b.parte("r1").m.v)) : "") },
      ],
      ideas: [
        "Un LED rojo se queda con unos 1,9 V, pase la corriente que pase. No limita nada por sí solo: sobre esa tensión, la corriente sube sin control.",
        "La resistencia se queda con el resto, 5 − 1,9 = 3,1 V, y fija la corriente: I = 3,1 V / 220 Ω ≈ 14 mA.",
        "Da lo mismo si va antes o después del LED. En serie, la corriente es una sola.",
      ],
      prueba: [
        { t: "Cambia la resistencia a 1 kΩ. La corriente baja a unos 3 mA y el LED sigue encendido: el ojo casi no nota la diferencia.", hace: (b) => b.cambiarValor("r1", "ohm", 1000) },
        { t: "Prueba con 47 Ω. Pasan cerca de 60 mA y el LED se quema.", hace: (b) => b.cambiarValor("r1", "ohm", 47) },
        { t: "Da vuelta el LED. No enciende, pero tampoco se daña con 5 V.", hace: (b) => b.colocar("d1", "d16 d14") },
      ],
    },
    {
      n: 2, id: "led-serie-paralelo", t: "LEDs en serie y en paralelo", placa: 400,
      o: "Arma dos LEDs en serie y dos en paralelo, y compara cómo se reparten la tensión y la corriente.",
      partes: [["f1", "fuente", { volt: 5 }], ["r1", "resistencia", { ohm: 82 }], ["d1", "led", { color: "rojo" }], ["d2", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }], ["d3", "led", { color: "rojo" }], ["r3", "resistencia", { ohm: 220 }], ["d4", "led", { color: "rojo" }], ["d5", "led", { color: "rojo" }], ["d6", "led", { color: "azul" }], ["r4", "resistencia", { ohm: 220 }]],
      extras: ["d5", "d6", "r4"],
      montaje: { r1: "c3 c7", d1: "d7 d9", d2: "e9 e11", r2: "c14 c18", d3: "d18 d20", r3: "c23 c27", d4: "d27 d29" },
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A+2", "a3", "rojo"], ["A-9", "a11", "negro"], ["A+11", "a14", "rojo"], ["A-16", "a20", "negro"], ["A+19", "a23", "rojo"], ["A-24", "a29", "negro"]],
      revision: [
        { t: "Serie: una sola corriente pasa por los dos LEDs", ok: (b) => entre(Math.abs(b.i("r1")), 0.011, 0.018), d: (b) => amps(Math.abs(b.i("r1"))) },
        { t: "Serie: los dos LEDs se llevan unos 3,8 V, y la resistencia el resto", ok: (b) => entre(tension(b, "r1"), 0.9, 1.5), d: (b) => volts(tension(b, "r1")) },
        { t: "Paralelo: cada LED con su propia corriente", ok: (b) => ["r2", "r3"].every((r) => entre(tension(b, r), 2.9, 3.3)), d: (b) => amps(Math.abs(b.i("r2")) + Math.abs(b.i("r3"))) },
        { t: "La fuente entrega la suma de las tres ramas", ok: (b) => encendidos(b) >= 4 && Math.abs(b.i("f1") - ["r1", "r2", "r3"].reduce((s, r) => s + Math.abs(b.i(r)), 0)) < 2e-4, d: (b) => amps(b.i("f1")) },
      ],
      ideas: [
        "En serie la corriente es una sola, y las tensiones se suman: 1,9 + 1,9 + lo de la resistencia = 5 V. Por eso la resistencia es más chica, de 82 Ω: solo le quedan 1,2 V.",
        "En paralelo la tensión es la misma para todos y las corrientes se suman. Cada LED lleva su propia resistencia.",
        "La serie gasta menos, porque la misma corriente enciende dos LEDs. El paralelo es más firme: si uno falla, el otro sigue.",
      ],
      prueba: [
        { t: "Agrega un tercer LED a la serie. Necesitan 5,7 V entre los tres y solo hay 5: apenas se nota que encienden.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.b === "a11")); return b.colocar("d5", "d11 d13") || b.unir("A-10", "a13", "negro"); } },
        { t: "Un LED rojo y uno azul comparten una sola resistencia. El rojo fija la tensión en 1,9 V y al azul no le alcanza.", hace: (b) => b.colocar("r4", "h3 h7") || b.colocar("d5", "g7 g9") || b.colocar("d6", "j7 j9") || b.unir("A+3", "j3", "rojo") || b.unir("A-7", "f9", "negro") },
        { t: "Saca un LED de la serie: se apaga la rama entera. Saca uno del paralelo: el otro sigue igual.", hace: (b) => { b.quitarParte("d2"); b.quitarParte("d4"); } },
      ],
    },
    {
      n: 3, id: "divisor", t: "Divisor de tensión con potenciómetro", placa: 400,
      o: "Obtén una tensión entre 0 y 5 V, y mira qué le pasa al conectar una carga.",
      partes: [["f1", "fuente", { volt: 5 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.5 }], ["r1", "resistencia", { ohm: 10e3 }]],
      montaje: { p1: "c6", r1: "c16 c21" }, sondas: ["p1.1", "p1.C"],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A-5", "a6", "negro"], ["A+8", "a10", "rojo"], ["a8", "a16", "amarillo"], ["A-17", "a21", "negro"]],
      revision: [
        { t: "La perilla recorre desde 0 hasta 5 V", ve: (b) => { const v = salidaPot(b); if (v !== null) { if (v < 0.1) b.abajo = b.version; if (v > 4.9) b.arriba = b.version; } return b.abajo === b.version && b.arriba === b.version; }, d: (b) => (salidaPot(b) === null ? "" : volts(salidaPot(b))) },
        { t: "Con la carga y la perilla al medio, bajo 2,1 V", ve: (b) => entre(b.parte("p1").o.pos, 0.49, 0.51) && entre(tension(b, "r1"), 1.95, 2.1) },
        { t: "La carga queda entre la salida y el negativo", ok: (b) => { const v = salidaPot(b); return v !== null && (v < 0.05 ? b.nodo("r1.1") !== b.nodo("r1.2") && [b.nodo("r1.1"), b.nodo("r1.2")].includes(b.nodo("p1.C")) : Math.abs(tension(b, "r1") - v) < 0.01); } },
      ],
      guion(b) { if (!b.parte("p1").puesta) return; [0, 1, 0.5].forEach((v) => { b.mover("p1", v); b.avanzar(50); }); },
      curva: {
        titulo: "Salida según el giro", x: { t: "Giro", u: "%", min: 0, max: 100 }, y: { t: "Salida", u: "V", min: 0, max: 5 }, pie: "Con carga la línea se hunde: al medio falta medio volt.",
        series(b) { const p = b.parte("p1"); if (!p.puesta) return []; const pos = Array.from({ length: 21 }, (_, i) => i / 20), linea = (q) => q.barrer("p1", pos, salidaPot).filter(([, v]) => v !== null).map(([x, v]) => [x * 100, v]), con = b.copia(), sin = b.copia(); sin.quitarParte("r1"); return [{ t: "Sin carga", pts: linea(sin), guiones: [6, 5] }, { t: "Como está montado", pts: linea(con) }]; },
        punto: (b) => { const v = b.parte("p1").puesta ? salidaPot(b) : null; return [b.parte("p1").o.pos * 100, v]; },
      },
      ideas: [
        "Dos resistencias en serie se reparten la tensión en proporción a su valor. El potenciómetro son esas dos en una sola pista, y el cursor elige dónde se corta.",
        "Sin carga, al medio hay 5 kΩ a cada lado y salen 2,5 V.",
        "Al conectar 10 kΩ, los 5 kΩ de abajo quedan en paralelo con la carga y pasan a ser 3,33 kΩ. La salida baja a 5 · 3,33 / 8,33 = 2,0 V.",
        "Por eso un divisor sirve para dar una referencia o una señal, no para alimentar algo.",
      ],
      prueba: [
        { t: "Saca el cable de la carga con la perilla al medio: la salida vuelve a 2,5 V. Mídela con el multímetro.", hace: (b) => { b.mover("p1", 0.5); b.quitarCable(b.cables.find((w) => w.a === "a8")); } },
        { t: "Cambia la carga a 1 kΩ. Al medio quedan 0,7 V.", hace: (b) => { b.mover("p1", 0.5); b.cambiarValor("r1", "ohm", 1000); } },
        { t: "Une el cursor con el borne de 5 V y gira hacia 0 %. En el tope no queda resistencia entre 5 V y tierra.", hace: (b) => { b.mover("p1", 0.5); return b.unir("b8", "b10", "naranjo"); } },
      ],
    },
    {
      n: 4, id: "pull-up-down", t: "Pulsador con pull-up y pull-down", placa: 400,
      o: "Consigue que cada pulsador dé siempre un 0 o un 1 claro, también cuando nadie lo toca.",
      partes: [["f1", "fuente", { volt: 5 }], ["l1", "sonda", { rotulo: "Sonda A" }], ["l2", "sonda", { rotulo: "Sonda B" }], ["s1", "pulsador", { rotulo: "Pulsador A" }], ["r1", "resistencia", { ohm: 10e3 }], ["s2", "pulsador", { rotulo: "Pulsador B" }], ["r2", "resistencia", { ohm: 10e3 }]],
      montaje: { s1: "e6", r1: "c8 c12", s2: "e20", r2: "c22 c26" }, sondas: ["l1.-", "l1.punta"],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A+5", "j6", "rojo"], ["A-11", "a12", "negro"], ["A-16", "j20", "negro"], ["A+22", "a26", "rojo"], ["l1.punta", "a8", "amarillo"], ["l1.+", "A+2", "rojo"], ["l1.-", "A-2", "negro"], ["l2.punta", "a22", "azul"], ["l2.+", "A+4", "rojo"], ["l2.-", "A-4", "negro"]],
      revision: [
        { t: "Pull-down, suelto: la sonda A lee 0", ve: (b) => !b.parte("s1").o.apretado && b.parte("l1").s.lee === "0", d: (b) => leeSonda(b, "l1") },
        { t: "Pull-down, apretado: la sonda A lee 1", ve: (b) => b.parte("s1").o.apretado && b.parte("l1").s.lee === "1" },
        { t: "Pull-up, suelto: la sonda B lee 1", ve: (b) => !b.parte("s2").o.apretado && b.parte("l2").s.lee === "1", d: (b) => leeSonda(b, "l2") },
        { t: "Pull-up, apretado: la sonda B lee 0", ve: (b) => b.parte("s2").o.apretado && b.parte("l2").s.lee === "0" },
        { t: "Ninguna entrada queda al aire", ok: (b) => ["l1", "l2"].every((l) => ["0", "1"].includes(b.parte(l).s.lee)) },
      ],
      guion(b) { b.avanzar(50); ["s1", "s2"].forEach((s) => { b.mover(s, true); b.avanzar(50); b.mover(s, false); b.avanzar(50); }); },
      ideas: [
        "Una entrada lógica casi no consume corriente. Si nada la conecta, queda al aire y toma cualquier valor, según el ruido que haya cerca.",
        "Pull-down: una resistencia de 10 kΩ la lleva a 0 V, y el pulsador la sube a 5 V. Pull-up: la resistencia la lleva a 5 V, y el pulsador la baja a 0 V.",
        "Al apretar, por la resistencia pasan 5 V / 10 kΩ = 0,5 mA. Es poco, y basta para fijar el nivel.",
        "El pulsador tiene cuatro patas unidas de a pares. Puesto a través del canal del centro, cada par queda en una columna.",
      ],
      prueba: [
        { t: "Saca la resistencia del pulsador A. Suelto, la sonda marca Z: la entrada queda al aire.", hace: (b) => { b.quitarParte("r1"); } },
        { t: "Gira el pulsador A en 90°. Queda cerrado siempre y la sonda no cambia más de 1.", hace: (b) => { b.limpiar(); return b.colocar("s1", "d5 r1") || b.colocar("r1", "c8 c12") || b.unir("f1.+", "A+1") || b.unir("f1.-", "A-1") || b.unir("A+4", "a5", "rojo") || b.unir("A-11", "a12", "negro") || b.unir("l1.punta", "a8", "amarillo") || b.unir("l1.+", "A+6") || b.unir("l1.-", "A-6"); } },
        { t: "Cambia las resistencias por 1 MΩ y por 1 kΩ. El nivel no cambia, pero sí la corriente al apretar: de 5 µA a 5 mA.", hace: (b) => { b.cambiarValor("r1", "ohm", 1e6); b.cambiarValor("r2", "ohm", 1000); } },
      ],
    },
    {
      n: 5, id: "rc", t: "Carga y descarga RC", placa: 400,
      o: "Carga un condensador por una resistencia, descárgalo en un LED y mide su constante de tiempo.",
      partes: [["f1", "fuente", { volt: 5 }], ["s1", "pulsador", { rotulo: "Cargar" }], ["r1", "resistencia", { ohm: 10e3 }], ["c1", "electrolitico", { f: 470e-6 }], ["s2", "pulsador", { rotulo: "Descargar" }], ["r2", "resistencia", { ohm: 1000 }], ["d1", "led", { color: "rojo" }]],
      montaje: { s1: "e4", r1: "c6 c10", c1: "d10 d12", s2: "e15", r2: "c17 c21", d1: "d21 d23" }, sondas: ["c1.-", "c1.+"], ritmos: [1, 4],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A+3", "j4", "rojo"], ["A-10", "a12", "negro"], ["a10", "a15", "amarillo"], ["A-19", "a23", "negro"]],
      revision: [
        { t: "En una constante de tiempo se completa el 63 % de lo que falta", ve: (b) => entre(medirTau(b), 4.2, 5.2), d: (b) => (b.tau ? `${b.tau.toLocaleString("es-CL", { maximumFractionDigits: 1 })} s` : "") },
        { t: "Tras 3 constantes de tiempo supera los 4,7 V", ve: (b) => tensionC(b) > 4.7, d: (b) => (tensionC(b) === null ? "" : volts(tensionC(b))) },
        { t: "Al descargar, el LED enciende con unos 3 mA y se apaga de a poco", ve: (b) => { const i = b.i("d1"); if (i > 0.0024) b.pico = b.version; return b.pico === b.version && i < 0.0008 && i > 1e-5; }, d: (b) => amps(b.i("d1")) },
      ],
      guion(b) { b.mover("s1", true); b.avanzar(16000); b.mover("s1", false); b.avanzar(100); b.mover("s2", true); b.avanzar(2500); b.mover("s2", false); b.avanzar(50); },
      onda: { titulo: "Osciloscopio: tensión del condensador", ventana: 20, rango: [0, 5.2], canales: [{ t: "Condensador", v: (b) => tensionC(b) }], marcas: [{ y: 3.16, t: "63 %, una τ" }, { y: 4.75, t: "95 %, tres τ" }] },
      ideas: [
        "Al principio el condensador está vacío y toda la tensión cae en la resistencia: la corriente es máxima. A medida que se llena, queda menos tensión para empujar y la carga va cada vez más lento.",
        "La constante de tiempo es τ = R · C = 10 kΩ · 470 µF = 4,7 s. En una τ llega al 63 % (3,16 V), en tres al 95 % y en cinco al 99 %.",
        "La descarga pasa por 1 kΩ y el LED. Es más rápida, y termina cerca de 1,7 V: con menos que eso el LED ya no conduce.",
      ],
      prueba: [
        { t: "Cambia R1 por 22 kΩ. La constante de tiempo pasa a 10 s.", hace: (b) => b.cambiarValor("r1", "ohm", 22e3) },
        { t: "Cambia el condensador por uno de 100 µF: carga en 1 s y el LED apenas alcanza a brillar.", hace: (b) => b.cambiarValor("c1", "f", 100e-6) },
        { t: "Pon el condensador al revés y cárgalo. A los pocos segundos se hincha.", hace: (b) => b.colocar("c1", "d12 d10") },
      ],
    },
    {
      n: 6, id: "npn-interruptor", t: "Transistor NPN como interruptor", placa: 400,
      o: "Manda un LED con un transistor y reconoce sus tres zonas de trabajo.",
      partes: [["f1", "fuente", { volt: 5 }], ["s1", "pulsador", {}], ["r1", "resistencia", { ohm: 10e3, rotulo: "Resistencia de base" }], ["q1", "npn", {}], ["d1", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }]],
      montaje: { s1: "e6", r1: "c8 c15", q1: "d14", d1: "d21 d19", r2: "c25 c21" }, sondas: ["q1.E", "q1.C"],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A+5", "j6", "rojo"], ["A-11", "a14", "negro"], ["A+20", "a25", "rojo"], ["a19", "a16", "azul"]],
      revision: [
        { t: "Suelto: corte. No pasa corriente por el LED", ve: (b) => { const m = b.parte("q1").m; return !b.parte("s1").o.apretado && m && m.zona === "corte" && m.v > 2.5; }, d: (b) => (b.parte("q1").m ? `Vce ${volts(b.parte("q1").m.v)}` : "") },
        { t: "Apretado: saturación, con Vce bajo 0,3 V", ve: (b) => { const m = b.parte("q1").m; return b.parte("s1").o.apretado && m && m.zona === "saturación" && m.v < 0.3 && m.v > 0; } },
        { t: "Una base de menos de 1 mA manda al menos 10 mA", ve: (b) => { const m = b.parte("q1").m; return m && m.ib > 1e-4 && m.ib < 1e-3 && b.i("d1") > 0.01; }, d: (b) => (b.parte("q1").m && b.parte("q1").m.ib > 1e-6 ? `${amps(b.parte("q1").m.ib)} mandan ${amps(b.parte("q1").m.i)}` : "") },
      ],
      guion(b) { b.avanzar(50); b.mover("s1", true); b.avanzar(100); b.mover("s1", false); b.avanzar(50); },
      curva: {
        titulo: "Corriente del LED según la corriente de base", x: { t: "Base", u: "µA", min: 0, max: 500 }, y: { t: "Colector", u: "mA", min: 0, max: 16 }, pie: "La recta de la izquierda es la zona activa. Donde se aplana, el transistor satura y ya manda la resistencia del LED.",
        series(b) { if (["r1", "q1", "d1", "r2"].some((q) => !b.parte(q).puesta)) return []; const q = b.copia(), l = [[0, 0]]; q.mover("s1", true); [2e6, 1e6, 47e4, 22e4, 15e4, 1e5, 82e3, 68e3, 56e3, 47e3, 33e3, 22e3, 15e3, 1e4, 8.6e3].forEach((ohm) => { q.cambiarValor("r1", "ohm", ohm); q.mover("s1", true); q.avanzar(2); const { m } = q.parte("q1"); l.push([m.ib * 1e6, m.i * 1e3]); }); return [{ t: "Corriente de colector", pts: l }]; },
        punto: (b) => { const m = b.parte("q1").m; return [m ? m.ib * 1e6 : 0, m && m.ib * 1e6 < 500 ? m.i * 1e3 : null]; },
      },
      ideas: [
        "La base y el emisor forman un diodo: con unos 0,7 V empieza a conducir. Por 10 kΩ entran (5 − 0,7) / 10 kΩ = 0,43 mA.",
        "En zona activa, el colector deja pasar unas 200 veces la corriente de base. Con 0,43 mA permitiría 86 mA, pero el LED con 220 Ω no pide más de 14.",
        "Como sobra base, el transistor se cierra por completo: eso es saturación. Vce queda bajo 0,3 V y casi no se calienta. Para usarlo de interruptor se busca siempre esta zona.",
      ],
      prueba: [
        { t: "Cambia la resistencia de base por 470 kΩ y mantén apretado. Entran 9 µA, el colector entrega unos 2 mA y sobra tensión en el transistor: zona activa.", hace: (b) => { b.cambiarValor("r1", "ohm", 470e3); b.mover("s1", true); } },
        { t: "Pon el transistor girado, con emisor y colector cambiados. Apretado, el LED apenas enciende.", hace: (b) => { const e = b.colocar("q1", "d16 r2"); b.mover("s1", true); return e; } },
        { t: "Reemplaza la resistencia de base por un cable y aprieta. La base recibe toda la corriente y el transistor se quema.", hace: (b) => { b.quitarParte("r1"); return b.unir("a8", "a15", "naranjo"); } },
      ],
    },
    {
      n: 7, id: "crepuscular", t: "Interruptor crepuscular", placa: 400,
      o: "Haz que un LED encienda solo cuando oscurece, y regula en qué momento.",
      partes: [["f1", "fuente", { volt: 5 }], ["p1", "potenciometro", { ohm: 50e3, pos: 0.5, rotulo: "Ajuste de encendido" }], ["r1", "resistencia", { ohm: 1000 }], ["ldr", "ldr", {}], ["q1", "npn", {}], ["d1", "led", { color: "blanco" }], ["r2", "resistencia", { ohm: 150 }]],
      montaje: { p1: "c4", r1: "b6 b12", q1: "d11", ldr: "c12 c15", d1: "d19 d17", r2: "c23 c19" }, sondas: ["q1.E", "q1.B"], controles: ["lux"], ambiente: { lux: 1000 },
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A+6", "a8", "rojo"], ["A-9", "a11", "negro"], ["A-12", "a15", "negro"], ["a13", "a17", "azul"], ["A+19", "a23", "rojo"]],
      revision: [
        { t: "A pleno día, sobre 1000 lux, queda apagado", ve: (b) => b.ambiente.lux >= 1000 && b.i("d1") < 1e-5 && b.v("d1.A", "q1.E") > 1, d: (b) => amps(b.i("d1")) },
        { t: "De noche, bajo 5 lux, enciende con 8 a 20 mA", ve: (b) => b.ambiente.lux <= 5 && entre(b.i("d1"), 0.008, 0.02) },
        { t: "Al girar el potenciómetro cambia la luz con que enciende", ve: (b) => puntoDeEncendido(b), d: (b) => (b.encendio && b.encendio.length ? `${Math.round(b.encendio[b.encendio.length - 1][1])} lux` : "") },
      ],
      guion(b) { [0.5, 0.1].forEach((pos) => { b.mover("p1", pos); for (let l = 3.2; l >= 0; l -= 0.05) { b.ambientar("lux", 10 ** l); b.avanzar(4); } }); },
      curva: {
        titulo: "Corriente del LED según la luz", x: { t: "Luz, en potencias de 10 lux", u: "", min: 0, max: 4 }, y: { t: "LED", u: "mA", min: 0, max: 15 }, clave: (b) => Math.round(b.parte("p1").o.pos * 20), pie: "Entre apagado y encendido hay una zona intermedia. En ella el LED queda a medio brillo.",
        series(b) { const q = b.copia(), l = []; for (let e = 0; e <= 4.01; e += 0.08) { q.ambientar("lux", 10 ** e); q.avanzar(1); l.push([e, q.i("d1") * 1e3]); } return [{ t: "LED", pts: l }]; },
        punto: (b) => [Math.log10(b.ambiente.lux), b.i("d1") * 1e3],
      },
      ideas: [
        "La LDR baja su resistencia con la luz: de unos 600 Ω a pleno día a más de 70 kΩ de noche.",
        "El potenciómetro empuja corriente hacia la base. De día la LDR la desvía a tierra y la base no llega a 0,6 V. De noche ya no la desvía, y el transistor conduce.",
        "La resistencia de 1 kΩ protege la base cuando el potenciómetro queda en el tope.",
        "El cambio es gradual: hay un rango de luz en que el LED queda a medio brillo. Para que encienda de golpe hace falta histéresis, y eso viene en el proyecto 23.",
      ],
      prueba: [
        { t: "Deja la luz cerca del punto de encendido y muévela apenas: el LED queda a medio brillo.", hace: (b) => { b.ambientar("lux", 55); } },
        { t: "Intercambia la LDR y el potenciómetro: ahora enciende de día y se apaga de noche.", hace: (b) => { b.quitarParte("ldr"); b.quitarParte("p1"); b.mover("p1", 0.15); return b.colocar("ldr", "c8 c12") || b.colocar("p1", "e12") || b.unir("b14", "b15", "negro"); } },
        { t: "Saca la LDR. Sin nada que desvíe la corriente, el LED queda siempre encendido.", hace: (b) => { b.quitarParte("ldr"); } },
      ],
    },
    {
      n: 8, id: "555-astable", t: "555 astable", placa: 400,
      o: "Haz parpadear un LED con un NE555 y calcula a qué frecuencia lo hará.",
      partes: [["f1", "fuente", { volt: 5 }], ["u1", "ne555", {}], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 10e3 }], ["p1", "potenciometro", { ohm: 100e3, pos: 0.7, rotulo: "Velocidad" }], ["c1", "electrolitico", { f: 10e-6 }], ["c2", "ceramico", { f: 10e-9 }], ["r3", "resistencia", { ohm: 330 }], ["d1", "led", { color: "rojo" }]],
      montaje: { u1: "e10", r1: "i8 i11", r2: "j11 j18", p1: "h22 r2", c1: "c16 c18", c2: "g13 g16", r3: "c7 c3", d1: "e3 e1" }, sondas: ["u1.1", "u1.3"],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "B-1", "negro"], ["B-25", "A-25", "negro"], ["a10", "B-8", "negro"], ["j10", "A+8", "rojo"], ["c13", "h10", "rojo"], ["c11", "h12", "verde"], ["j8", "A+6", "rojo"], ["h16", "A-13", "negro"], ["i20", "i12", "verde"], ["a11", "a16", "verde"], ["a18", "B-15", "negro"], ["d12", "d7", "amarillo"], ["a1", "B-2", "negro"]],
      mide(b) { const s = b.pulsos("sale", b.v("u1.3", "u1.1"), 1.8), pos = b.parte("p1").o.pos, v = b.v("c1.+", "c1.-"); if (s.pos !== pos) { s.pos = pos; s.fija = s.veces + 1; } if (v !== null) { if (s.alto !== s.lado) { s.lado = s.alto; if (s.alto) { s.min = s.vmin; s.max = s.vmax; s.vmin = s.vmax = v; } } s.vmin = Math.min(s.vmin ?? v, v); s.vmax = Math.max(s.vmax ?? v, v); } },
      revision: [
        { t: "La salida oscila a la frecuencia de la fórmula", ve: (b) => { const s = estable555(b); return s && Math.abs(1 / s.periodo / formula555(b) - 1) < 0.05; }, d: (b) => { const s = estable555(b); return s ? `${hz(1 / s.periodo)}; fórmula, ${hz(formula555(b))}` : ""; } },
        { t: "El condensador va y viene entre 1/3 y 2/3 de la alimentación", ve: (b) => { const s = estable555(b); return s && entre(s.min, 1.55, 1.8) && entre(s.max, 3.2, 3.5); }, d: (b) => { const s = estable555(b); return s && s.min ? `${volts(s.min)} a ${volts(s.max)}` : ""; } },
        { t: "El LED parpadea con 3 a 10 mA", ve: (b) => entre(b.i("d1"), 0.003, 0.01) && Boolean(estable555(b)) },
        { t: "Girar el potenciómetro cambia la frecuencia", ve: (b) => { const s = estable555(b); if (!s) return false; const k = 1 / s.periodo; s.lenta = Math.min(s.lenta || k, k); s.rapida = Math.max(s.rapida || k, k); return s.rapida / s.lenta > 1.4; } },
        { t: "La pata 4 va al positivo, y la 5 lleva su condensador a tierra", ok: (b) => b.nodo("u1.4") !== undefined && b.nodo("u1.4") === b.nodo("u1.8") && unidos(b, "c2", "u1.5", "u1.1") },
      ],
      guion(b) { [0.95, 0.7].forEach((v) => { b.mover("p1", v); b.avanzar(v > 0.9 ? 1300 : 2600); }); },
      onda: { titulo: "Osciloscopio", ventana: 4, rango: [0, 5], carriles: true, canales: [{ t: "Salida, pata 3", v: (b) => b.v("u1.3", "u1.1") }, { t: "Condensador, patas 2 y 6", v: (b) => b.v("c1.+", "c1.-") }], marcas: [{ y: 5 / 3, carril: 1, t: "1/3" }, { y: 10 / 3, carril: 1, t: "2/3" }] },
      ideas: [
        "Por dentro, tres resistencias iguales de 5 kΩ dividen la alimentación en tercios. Un comparador avisa cuando el condensador baja de 1/3 y otro cuando sube de 2/3.",
        "Mientras la salida está alta, el condensador se carga por R1 y R2. Al llegar a 2/3, la salida baja y la pata 7 lo descarga, solo por R2. Al llegar a 1/3 empieza de nuevo.",
        "f = 1,44 / ((R1 + 2·R2) · C). Aquí R2 es la resistencia de 10 kΩ más lo que quede del potenciómetro: entre 0,6 y 4,8 Hz.",
        "Como carga por las dos resistencias y descarga por una, pasa más tiempo en alto que en bajo. Con R2 mucho mayor que R1, los tiempos casi se igualan.",
        "La pata 5 lleva 10 nF a tierra para que el ruido de la alimentación no mueva los umbrales.",
      ],
      prueba: [
        { t: "Cambia el condensador por uno de 100 µF. Todo va diez veces más lento.", hace: (b) => { b.mover("p1", 1); b.cambiarValor("c1", "f", 100e-6); } },
        { t: "Quita el cable que une las patas 2 y 6. Nadie detecta los 2/3 y el LED queda encendido.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "c11")); } },
        { t: "Lleva la pata 4 a tierra en vez de al positivo. El reset detiene todo.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "c13")); return b.unir("a13", "B-10", "negro"); } },
      ],
    },
    {
      n: 9, id: "555-monoestable", t: "555 monoestable", placa: 400,
      o: "Con un toque, enciende un LED durante cinco segundos exactos.",
      partes: [["f1", "fuente", { volt: 5 }], ["u1", "ne555", {}], ["r1", "resistencia", { ohm: 100e3 }], ["c1", "electrolitico", { f: 47e-6 }], ["c2", "ceramico", { f: 10e-9 }], ["s1", "pulsador", { rotulo: "Disparo" }], ["r2", "resistencia", { ohm: 10e3 }], ["r3", "resistencia", { ohm: 330 }], ["d1", "led", { color: "verde" }], ["c3", "ceramico", { f: 100e-9 }], ["r4", "resistencia", { ohm: 10e3 }]],
      extras: ["c3", "r4"], ritmos: [1, 4],
      montaje: { u1: "e10", r1: "i8 i11", c1: "i12 i15", c2: "g13 g16", s1: "e19", r2: "g19 g23", r3: "c7 c3", d1: "e3 e1" }, sondas: ["u1.1", "u1.3"],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "B-1", "negro"], ["B-25", "A-25", "negro"], ["a10", "B-8", "negro"], ["j10", "A+8", "rojo"], ["c13", "h10", "rojo"], ["h11", "h12", "verde"], ["j8", "A+6", "rojo"], ["j15", "A-12", "negro"], ["h16", "A-13", "negro"], ["a11", "a19", "azul"], ["a21", "B-17", "negro"], ["j23", "A+19", "rojo"], ["d12", "d7", "amarillo"], ["a1", "B-2", "negro"]],
      mide(b) { const s = b.pulsos("sale", b.v("u1.3", "u1.1"), 1.8), on = b.parte("s1").o.apretado; if (s.sube !== s.desde) { s.desde = s.sube; s.toques = 0; } if (on && !s.on && s.alto) s.toques++; s.on = on; },
      revision: [
        { t: "En reposo la salida está en cero", ve: (b) => { const v = b.v("u1.3", "u1.1"); return v !== null && v < 0.3 && b.parte("u1").m?.v > 4 && !b.parte("s1").o.apretado; } },
        { t: "El pulso dura 1,1 · R · C, dentro del 5 %", ve: (b) => { const s = pulso555(b); return s && Math.abs(s.enAlto / (1.1 * b.parte("r1").o.ohm * b.parte("c1").o.f) - 1) < 0.05; }, d: (b) => { const s = pulso555(b); return `${s ? `${s.enAlto.toLocaleString("es-CL", { maximumFractionDigits: 2 })} s; fórmula, ` : ""}${(1.1 * b.parte("r1").o.ohm * b.parte("c1").o.f).toLocaleString("es-CL", { maximumFractionDigits: 2 })} s`; } },
        { t: "Durante el pulso el LED enciende con 3 a 10 mA", ve: (b) => entre(b.i("d1"), 0.003, 0.01) },
        { t: "Un segundo toque a medio pulso no lo alarga", ve: (b) => { const s = pulso555(b); return s && s.toques >= 1 && Math.abs(s.enAlto / (1.1 * b.parte("r1").o.ohm * b.parte("c1").o.f) - 1) < 0.05; } },
        { t: "La pata 4 va al positivo, y la 5 lleva su condensador a tierra", ok: (b) => b.nodo("u1.4") !== undefined && b.nodo("u1.4") === b.nodo("u1.8") && unidos(b, "c2", "u1.5", "u1.1") },
      ],
      guion(b) { b.avanzar(200); b.mover("s1", true); b.avanzar(100); b.mover("s1", false); b.avanzar(2000); b.mover("s1", true); b.avanzar(100); b.mover("s1", false); b.avanzar(3600); },
      onda: { titulo: "Osciloscopio", ventana: 10, rango: [0, 5.2], carriles: true, canales: [{ t: "Disparo, pata 2", v: (b) => b.v("u1.2", "u1.1") }, { t: "Condensador, patas 6 y 7", v: (b) => b.v("c1.+", "c1.-") }, { t: "Salida, pata 3", v: (b) => b.v("u1.3", "u1.1") }], marcas: [{ y: 5 / 3, carril: 0, t: "1/3: dispara" }, { y: 10 / 3, carril: 1, t: "2/3: termina" }] },
      ideas: [
        "En reposo la pata 7 mantiene el condensador en cero. Al apretar, la pata 2 baja de 1/3 de la alimentación: la salida sube y el condensador queda libre para cargarse por R1.",
        "Cuando llega a 2/3, la salida baja y el condensador se vacía. Demora t = 1,1 · R · C = 1,1 · 100 kΩ · 47 µF ≈ 5,2 s.",
        "La resistencia de 10 kΩ mantiene la pata 2 en alto mientras nadie aprieta. Sin ella, cualquier ruido dispararía el pulso.",
        "Si el pulsador sigue apretado al terminar el tiempo, la salida no baja: el disparo manda sobre el umbral. Se arregla poniendo un condensador en serie con el pulsador, que solo deja pasar el instante del toque.",
      ],
      prueba: [
        { t: "Mantén apretado más de 6 segundos: el LED no se apaga hasta que sueltas.", hace: (b) => { b.mover("s1", true); } },
        { t: "Acopla el pulsador con un condensador de 100 nF. Ahora, aunque lo mantengas apretado, el pulso termina a los 5 segundos.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "a11")); return b.colocar("c3", "a11 a15") || b.colocar("r4", "b11 b17") || b.unir("d15", "d19", "azul") || b.unir("a17", "A+14", "rojo"); } },
        { t: "Cambia el condensador grande por uno de 10 µF. El pulso baja a 1,1 s.", hace: (b) => b.cambiarValor("c1", "f", 10e-6) },
      ],
    },
    {
      n: 10, id: "semisumador", t: "Semisumador con compuertas", placa: 830,
      o: "Suma dos números de un bit con una compuerta XOR y una AND.",
      partes: [["f1", "fuente", { volt: 5 }], ["u1", "compuerta", { modelo: "74HC86" }], ["u2", "compuerta", { modelo: "74HC08" }], ["s1", "interruptor", { rotulo: "Entrada A" }], ["s2", "interruptor", { rotulo: "Entrada B" }], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 10e3 }], ["r3", "resistencia", { ohm: 1000 }], ["d1", "led", { color: "verde" }], ["r4", "resistencia", { ohm: 1000 }], ["d2", "led", { color: "amarillo" }], ["c1", "ceramico", { f: 100e-9 }], ["c2", "ceramico", { f: 100e-9 }], ["u3", "compuerta", { modelo: "74HC32" }], ["s3", "interruptor", { rotulo: "Acarreo de entrada" }], ["r5", "resistencia", { ohm: 10e3 }]],
      extras: ["u3", "s3", "r5"],
      montaje: { u1: "e15", u2: "e27", c1: "A+12 A-12", c2: "A+22 A-22", s1: "c3", r1: "a4 B-2", s2: "c9", r2: "a10 B-7", r3: "c37 c41", d1: "d41 d43", r4: "c47 c51", d2: "d51 d53" },
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A+50", "B+50", "rojo"], ["A-49", "B-49", "negro"], ["j15", "A+11", "rojo"], ["a21", "B-16", "negro"], ["j27", "A+21", "rojo"], ["a33", "B-26", "negro"], ["a3", "B+1", "rojo"], ["a9", "B+6", "rojo"], ["e4", "d15", "azul"], ["d10", "c16", "amarillo"], ["b15", "c27", "azul"], ["b16", "b28", "amarillo"], ["d17", "d37", "verde"], ["a43", "B-35", "negro"], ["a29", "a47", "naranjo"], ["a53", "B-43", "negro"]],
      revision: [
        ...[[0, 0], [0, 1], [1, 0], [1, 1]].map(([x, y]) => ({ t: `${x} + ${y} = ${x & y}${x ^ y}${x & y ? ", que en binario es dos" : ""}`, ve: (b) => Number(Boolean(b.parte("s1").o.on)) === x && Number(Boolean(b.parte("s2").o.on)) === y && encendida(b, "d1") === Boolean(x ^ y) && encendida(b, "d2") === Boolean(x & y) && ["u1", "u2"].every((u) => b.parte(u).m?.v > 4.5 && !b.parte(u).aire.some((k) => k < 3)) })),
        { t: "Cada integrado lleva 100 nF junto a su alimentación", ok: (b) => ["c1", "c2"].every((c) => unidos(b, c, "u1.14", "u1.7")) },
      ],
      guion(b) { [[0, 0], [0, 1], [1, 1], [1, 0]].forEach(([x, y]) => { b.mover("s1", Boolean(x)); b.mover("s2", Boolean(y)); b.avanzar(60); }); },
      ideas: [
        "Suma y acarreo salen de la misma tabla. La suma vale 1 cuando las entradas son distintas: eso es XOR. El acarreo vale 1 solo si ambas son 1: eso es AND.",
        "Los integrados 74HC llevan la alimentación en las patas 14 y 7. No aparece en el símbolo de la compuerta, pero sin ella no hay lógica.",
        "Cada cambio de una salida toma un golpe corto de corriente. El condensador de 100 nF, puesto al lado, lo entrega sin que baje la tensión de los demás.",
        "Las compuertas que no se usan también tienen entradas. En un montaje definitivo se llevan a tierra: al aire oscilan y gastan corriente.",
      ],
      prueba: [
        { t: "Saca el cable de la entrada B. La pata queda al aire y el resultado baila.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "d10")); } },
        { t: "Quita la alimentación del 74HC08. La suma sigue bien y el acarreo desaparece.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "j27")); b.mover("s1", true); b.mover("s2", true); } },
        { t: "Agrega el acarreo de entrada: otro semisumador con las compuertas libres y una OR. Ya es un sumador completo.", hace: (b) => { ["d17", "a29"].forEach((q) => b.quitarCable(b.cables.find((w) => w.a === q))); const e = [["u3", "e55"], ["s3", "c23"], ["r5", "a24 B-18"]].map(([id, l]) => b.colocar(id, l)).find(Boolean); return e || [["j55", "A+45", "rojo"], ["a61", "B-50", "negro"], ["a23", "B+18", "rojo"], ["b17", "b18", "verde"], ["e24", "b19", "violeta"], ["d20", "d37", "verde"], ["a17", "c30", "verde"], ["d24", "c31", "violeta"], ["b29", "b55", "naranjo"], ["b32", "c56", "naranjo"], ["a57", "a47", "naranjo"]].map((w) => b.unir(...w)).find(Boolean); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica1;
