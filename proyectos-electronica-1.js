/* Laboratorio de electrónica, bloque 1: protoboard pura, sin Arduino. Cada proyecto es solo datos.

   partes      [id, tipo, opciones]; montaje: dónde va cada una en la solución; cables: [desde, hasta, color]
   revision    lo que se comprueba midiendo: ok(b) mira el estado actual y ve(b) basta con que ocurra una vez
   guion(b)    lo que haría una persona para comprobarlo; lo usan las pruebas
   ideas       párrafos de «Cómo funciona»
   prueba      experimentos; hace(b) los monta a partir de la solución, y extras son las partes que solo se usan ahí */
const ProyectosElectronica1 = (() => {
  "use strict";
  const { amps, volts } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b, tension = (b, id) => Math.abs(b.parte(id).m?.v || 0), encendidos = (b) => b.puestas.filter((p) => p.tipo === "led" && b.i(p.id) > 1e-3).length;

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
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica1;
