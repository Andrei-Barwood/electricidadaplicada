/* Laboratorio de electrónica, bloque 1: protoboard pura, sin Arduino. Cada proyecto es solo datos.

   partes      [id, tipo, opciones]; montaje: dónde va cada una en la solución; cables: [desde, hasta, color]
   revision    lo que se comprueba midiendo: ok(b) mira el estado actual y ve(b) basta con que ocurra una vez
   guion(b)    lo que haría una persona para comprobarlo; lo usan las pruebas
   ideas       párrafos de «Cómo funciona»; prueba: experimentos para hacer en el banco */
const ProyectosElectronica1 = (() => {
  "use strict";
  const { amps, volts } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b;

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
        "Cambia la resistencia a 1 kΩ. La corriente baja a unos 3 mA y el LED sigue encendido: el ojo casi no nota la diferencia.",
        "Prueba con 47 Ω. Pasan más de 60 mA y el LED se quema.",
        "Da vuelta el LED. No enciende, pero tampoco se daña con 5 V.",
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica1;
