/* Laboratorio de electrónica, bloque 4: actuadores y control básico. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica4 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;

  return [
    {
      n: 31, id: "servo", t: "Servo con potenciómetro", placa: 400,
      o: "Haz que el brazo de un servo siga la posición de una perilla.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 5, max: 2 }], ["m1", "servo", {}], ["p1", "potenciometro", { ohm: 10e3, pos: 0.5, rotulo: "Posición" }], ["c1", "electrolitico", { f: 470e-6 }]],
      montaje: { p1: "c5", c1: "A+14 A-14" }, sondas: ["m1.-", "m1.+"],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a5", "B-4", "negro"], ["a9", "B+7", "rojo"], ["u1.A0", "a7", "naranjo"], ["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["A-25", "B-25", "negro"], ["m1.+", "A+9", "rojo"], ["m1.-", "A-9", "negro"], ["m1.S", "u1.9", "amarillo"]],
      sketch: `// Un servo que sigue a un potenciómetro, sin temblar
#include <Servo.h>

const int PERILLA = A0;
const int ZONA = 2;          // grados que se ignoran: el ruido no lo mueve
Servo servo;
int angulo = 90;

void setup() {
  servo.attach(9);           // pulsos de 544 a 2400 microsegundos
}

void loop() {
  int pedido = map(analogRead(PERILLA), 0, 1023, 0, 180);
  if (abs(pedido - angulo) >= ZONA) {
    angulo = pedido;
    servo.write(angulo);
  }
  delay(15);
}
`,
      dato: (b) => { const s = b.parte("m1").s; return s.us ? `Pulso de ${coma(s.us)} µs cada 20 ms: el brazo va en ${coma(s.ang)}°` : "El servo no recibe pulsos"; },
      mide(b) { const pos = b.parte("p1").o.pos, { s, m } = b.parte("m1"); if (estable(b, "pos", pos) < 0.6 || !corre(b) || !m || !s.us) return; const bien = Math.abs(s.ang - pos * 180) <= 3; ["bajo", "medio", "alto"].forEach((k, i) => sostiene(b, k, bien && entre(pos, [0.05, 0.4, 0.8][i], [0.2, 0.6, 0.95][i]), 0.2)); },
      revision: [
        { t: "El brazo sigue a la perilla cerca de un extremo, al medio y cerca del otro", ve: (b) => visto(b, "bajo", "medio", "alto"), d: (b) => (b.parte("m1").s.ang !== undefined ? `${coma(b.parte("m1").s.ang)}°` : "") },
        { t: "El servo se alimenta de su propia fuente, no de la placa", ok: (b) => b.nodo("m1.+") !== undefined && b.nodo("m1.+") === b.nodo("f1.+") && b.nodo("m1.+") !== b.nodo("u1.5V") },
        { t: "Las dos fuentes comparten la tierra", ok: (b) => b.nodo("f1.-") !== undefined && b.nodo("f1.-") === b.nodo("u1.GND") },
        { t: "Un condensador de 470 µF amortigua los golpes de corriente", ok: (b) => b.nodo("c1.+") !== undefined && b.nodo("c1.+") === b.nodo("m1.+") && b.nodo("c1.-") === b.nodo("m1.-") },
      ],
      guion(b) { [0.12, 0.5, 0.88].forEach((v) => { b.mover("p1", v); b.avanzar(1000); }); },
      onda: { titulo: "Osciloscopio: la señal del servo", ventana: 0.05, rango: [0, 5.2], disparo: { nivel: 2.5, antes: 0.03 }, canales: [{ t: "Pin 9", v: (b) => b.v("u1.9", "u1.GND") }] },
      ideas: [
        "Un servo lleva adentro un motor, engranajes y un circuito que compara dónde está con dónde le piden estar. El pedido llega como el ancho de un pulso, repetido 50 veces por segundo.",
        "Con la librería Servo, 544 µs son 0° y 2400 µs son 180°. En el medio, 1472 µs.",
        "Al partir pide cerca de 1 A por un instante. El USB no alcanza, y la placa se apaga. Por eso lleva su propia fuente y un condensador grande al lado.",
        "La señal se mide contra tierra. Si las dos fuentes no la comparten, el servo no entiende nada aunque el cable de señal esté bien.",
      ],
      prueba: [
        { t: "Alimenta el servo desde los 5 V de la placa y mueve la perilla de golpe.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "m1.+")); b.quitarParte("c1"); const e = b.unir("m1.+", "B+10", "rojo"); b.mover("p1", 0.05); return e; } },
        { t: "Corta la tierra común. El brazo deja de responder.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "A-25")); } },
        { t: "Pídele 2700 µs, más allá de su tope. Queda empujando hasta quemarse.", hace: (b) => { micro(b).cargar("#include <Servo.h>\nServo servo;\n\nvoid setup() {\n  servo.attach(9);\n  servo.writeMicroseconds(2700);   // el tope está cerca de 2400\n}\n\nvoid loop() {\n}\n"); } },
        { t: "Pon ZONA en 0. El ruido de la perilla lo mantiene temblando y gastando corriente.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("ZONA = 2", "ZONA = 0")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica4;
