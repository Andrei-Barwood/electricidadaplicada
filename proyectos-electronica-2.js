/* Laboratorio de electrónica, bloque 2: primeros pasos con Arduino. El formato está explicado en proyectos-electronica-1.js.
   Además, sketch es el programa de la placa. Compila igual en el IDE de Arduino. */
const ProyectosElectronica2 = (() => {
  "use strict";
  const { amps, volts } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b, micro = (b) => b.parte("u1").micro, coma = (v, d = 0) => v.toLocaleString("es-CL", { maximumFractionDigits: d });

  return [
    {
      n: 11, id: "blink", t: "Blink", placa: 400,
      o: "Carga tu primer programa y haz parpadear un LED desde el pin 8.",
      partes: [["u1", "uno", {}], ["r1", "resistencia", { ohm: 220 }], ["d1", "led", { color: "rojo" }]],
      montaje: { r1: "c8 c14", d1: "d14 d16" },
      cables: [["u1.8", "a8", "amarillo"], ["u1.GND", "B-12", "negro"], ["a16", "B-13", "negro"]],
      sketch: `// Blink: enciende y apaga un LED
const int LED = 8;

void setup() {
  pinMode(LED, OUTPUT);      // el pin 8 entrega corriente
}

void loop() {
  digitalWrite(LED, HIGH);   // 5 V: enciende
  delay(500);                // espera medio segundo
  digitalWrite(LED, LOW);    // 0 V: apaga
  delay(500);
}
`,
      mide(b) { b.pulsos("led", b.i("d1"), 0.005); },
      revision: [
        { t: "El programa está cargado y corre", ok: (b) => Boolean(micro(b).it) && !micro(b).error && micro(b).encendida, d: (b) => (micro(b).error ? "Con error" : "") },
        { t: "El LED enciende con 10 a 20 mA", ve: (b) => entre(b.i("d1"), 0.01, 0.02), d: (b) => amps(b.i("d1")) },
        { t: "El LED parpadea", ve: (b) => { const s = b.senales.led; return s.veces >= 2 && s.periodo > 0.06; }, d: (b) => (b.senales && b.senales.led.periodo ? `cada ${coma(b.senales.led.periodo * 1000)} ms` : "") },
      ],
      guion(b) { b.avanzar(3400); },
      onda: { titulo: "Osciloscopio: pin 8", ventana: 3, rango: [0, 5.2], canales: [{ t: "Pin 8", v: (b) => b.v("u1.8", "u1.GND") }] },
      ideas: [
        "setup() corre una sola vez, al encender. loop() se repite sin parar.",
        "digitalWrite() conecta el pin por dentro a 5 V o a tierra. delay() espera sin hacer nada más; el pin mantiene su nivel.",
        "Un pin del Uno entrega hasta 40 mA como máximo, y conviene no pasar de 20. Por eso el LED sigue llevando su resistencia.",
        "El LED marcado con L, en la placa, está unido al pin 13. Si cambias el número del pin en el código, parpadea ese.",
      ],
      prueba: [
        { t: "Cambia los dos delay(500) por delay(100) y carga: parpadea cinco veces más rápido.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/500/g, "100")); } },
        { t: "Usa el pin 13: el LED de la propia placa hace lo mismo, sin cables.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("LED = 8", "LED = 13")); } },
        { t: "Borra el pinMode. El pin queda de entrada y el LED apenas se nota.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("pinMode(LED, OUTPUT);", "")); } },
        { t: "Quita la resistencia y une el pin directo al LED. Pasan unos 100 mA: el LED se quema, y el pin trabajó a más del doble de su máximo.", hace: (b) => { b.quitarParte("r1"); return b.unir("b8", "b14", "naranjo"); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica2;
