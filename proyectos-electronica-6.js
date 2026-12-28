/* Laboratorio de electrónica, bloque 6: audio, música y geometría. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica6 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const NOTAS = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"], cent = (f, g) => 1200 * Math.log2(f / g), semitono = (f) => 12 * Math.log2(f / 440) + 69;
  const nombre = (f) => { const n = Math.round(semitono(f)), c = Math.round(100 * (semitono(f) - n)); return `${NOTAS[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}${c ? `, ${c > 0 ? "+" : "−"}${Math.abs(c)} centésimas` : ""}`; };

  const TECLAS51 = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si", "Do alto"], riel830 = (x) => x - 2 - Math.floor((x - 3) / 6);

  return [
    {
      n: 51, id: "teclado", t: "Teclado sintetizador", placa: 830,
      o: "Toca una octava completa con trece teclas y un solo pin analógico.",
      partes: [["u1", "uno", {}], ...TECLAS51.map((t, i) => [`s${i + 1}`, "pulsador", { rotulo: t, rebota: true }]), ...TECLAS51.map((_, i) => [`r${i + 1}`, "resistencia", { ohm: 1000 }]), ["r14", "resistencia", { ohm: 10e3 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.4, rotulo: "Octava" }], ["r15", "resistencia", { ohm: 100 }], ["k1", "parlante", {}]],
      montaje: { ...Object.fromEntries(TECLAS51.map((_, i) => [`s${i + 1}`, `e${3 + 4 * i}`])), r1: "b3 B+1", ...Object.fromEntries(TECLAS51.slice(1).map((_, i) => [`r${i + 2}`, `${i % 2 ? "d" : "c"}${3 + 4 * i} ${i % 2 ? "d" : "c"}${7 + 4 * i}`])), r14: "b55 B-45", p1: "g57", r15: "b58 b62" },
      cables: [["u1.5V", "B+2", "rojo"], ["u1.GND", "B-1", "negro"], ...TECLAS51.map((_, i) => [`j${5 + 4 * i}`, `A+${riel830(5 + 4 * i)}`, "amarillo"]), ["u1.A0", "A+1", "amarillo"], ["A+44", "a55", "amarillo"], ["f57", "B-46", "negro"], ["u1.A1", "f59", "naranjo"], ["f61", "B+49", "rojo"], ["u1.9", "a58", "verde"], ["a62", "k1.+", "verde"], ["k1.-", "B-48", "negro"]],
      repite: { partes: TECLAS51.slice(1).flatMap((_, i) => [`s${i + 2}`, `r${i + 2}`]), cables: TECLAS51.slice(1).map((_, i) => i + 3), texto: "Armada la primera tecla, monta las otras doce" },
      teclado: Object.fromEntries("awsedftgyhujk".split("").map((c, i) => [c, `s${i + 1}`])),
      sketch: `// Trece teclas en un pin: cada una entrega una tensión distinta
const int TECLAS = A0, PERILLA = A1, SALIDA = 9;
const float LA4 = 440;
int antes = -1;

int leerTecla() {                          // 0 a 12, o -1 si no hay ninguna
  int v = analogRead(TECLAS);
  if (v < 200) return -1;
  // la tecla k deja k+1 resistencias de 1k arriba, y 10k abajo
  return round(1024.0 * 10 / v - 10) - 1;
}

void sonar(float f) {                      // temporizador 1: afina mucho mejor que tone()
  OCR1A = round(16000000.0 / (2 * f)) - 1;
  TCCR1B = bit(WGM12) | bit(CS10);         // cuenta hasta OCR1A y vuelve a cero
  TCCR1A = bit(COM1A0);                    // en cada vuelta cambia el pin 9
}

void callar() {
  TCCR1A = 0;
  digitalWrite(SALIDA, LOW);
}

void setup() {
  pinMode(SALIDA, OUTPUT);
  callar();
}

void loop() {
  int tecla = leerTecla();
  delay(4);
  if (tecla != leerTecla()) return;        // estaba cambiando

  int octava = map(analogRead(PERILLA), 0, 1024, 3, 7);        // 3 a 6
  if (tecla >= 0) {
    float semitonos = tecla - 9 + 12 * (octava - 4);           // distancia a La4
    sonar(LA4 * pow(2, semitonos / 12));                       // cada semitono, la misma razón
  } else if (antes >= 0) {
    callar();
  }
  antes = tecla;
}
`,
      dato(b) { const l = TECLAS51.map((_, i) => b.parte(`s${i + 1}`)).map((q, i) => (q.o.apretado ? i : -1)).filter((i) => i >= 0), v = b.v("u1.A0", "u1.GND"), f = b.parte("k1").s.f; return l.length === 1 ? `${TECLAS51[l[0]]}: ${volts(v)} en A0, a ${coma(1000 * Math.abs(50 / (11 + l[0]) - 50 / (12 + l[0])))} mV de la tecla que sigue. Suena ${f ? `${coma(f, 1)} Hz, ${nombre(f)}` : "…"}` : l.length > 1 ? `Dos teclas juntas: ${volts(v)}, como si fuera otra` : "Toca las teclas, o usa A W S E D F T G Y H U J K en el computador"; },
      mide(b) { const l = TECLAS51.map((_, i) => i).filter((i) => b.parte(`s${i + 1}`).o.apretado), k = l.length === 1 ? l[0] : -1, f = b.parte("k1").s.f || 0, q = estable(b, "tecla51", l.join()); if (!corre(b)) return; const oct = Math.min(6, 3 + Math.floor(b.parte("p1").o.pos * 4)), meta = 440 * 2 ** ((k - 9) / 12 + oct - 4); if (k >= 0 && q > 0.03 && f) { const c = Math.abs(cent(f, meta)); if (c < 5) { vio(b, `t${k}`); vio(b, `o${oct}`); b.peor51 = Math.max(b.peor51 || 0, c); } } if (!l.length && q > 0.05 && !f && visto(b, "t0")) vio(b, "calla"); },
      revision: [
        { t: "Las 13 teclas suenan, cada una con su nota y a menos de 5 centésimas", ve: (b) => TECLAS51.every((_, i) => visto(b, `t${i}`)), d: (b) => { const n = TECLAS51.filter((_, i) => visto(b, `t${i}`)).length; return n ? `${n} de 13, error máximo ${coma(b.peor51 || 0, 1)}` : ""; } },
        { t: "Al soltar, se calla", ve: (b) => visto(b, "calla") },
        { t: "La perilla cambia de octava", ve: (b) => [3, 4, 5, 6].filter((o) => visto(b, `o${o}`)).length >= 2 },
      ],
      guion(b) { b.avanzar(60); TECLAS51.forEach((_, i) => { b.mover(`s${i + 1}`, true); b.avanzar(75); b.mover(`s${i + 1}`, false); b.avanzar(60); }); b.mover("p1", 0.9); b.mover("s1", true); b.avanzar(90); b.mover("s1", false); b.avanzar(80); },
      onda: { titulo: "Osciloscopio en el parlante", ventana: 0.012, rango: [0, 5.2], disparo: { nivel: 2.5, flanco: 1, antes: 0.05 }, canales: [{ t: "Pin 9", v: (b) => b.v("u1.9", "u1.GND") }] },
      ideas: [
        "Las trece resistencias están en fila. Mientras más a la derecha la tecla, más resistencia queda arriba y menos tensión llega al pin. Una sola entrada distingue todas.",
        "La octava se divide en doce partes iguales en proporción: cada semitono multiplica la frecuencia por la raíz doceava de 2. Es el temperamento igual, con La4 en 440 Hz.",
        "Una centésima es la centésima parte de un semitono. El oído nota diferencias desde unas 5. Por eso aquí se usa el temporizador de 16 bits y no tone(), que puede errar más de 10.",
        "Con dos teclas a la vez, la corriente toma el camino más corto y el pin ve otra tensión. Para tocar acordes se usa una matriz de filas y columnas, con un diodo por tecla.",
        "Las últimas teclas quedan a solo 100 mV entre sí. Son unas 20 cuentas del conversor: suficiente, pero no caben muchas más.",
      ],
      prueba: [
        { t: "Aprieta Do y Mi a la vez. Suena solo Do.", hace: (b) => { b.avanzar(50); b.mover("s1", true); b.mover("s5", true); } },
        { t: "Cambia el temporizador por tone() y mide el error de cada nota.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  OCR1A = round(16000000.0 / (2 * f)) - 1;\n  TCCR1B = bit(WGM12) | bit(CS10);         // cuenta hasta OCR1A y vuelve a cero\n  TCCR1A = bit(COM1A0);                    // en cada vuelta cambia el pin 9\n", "  tone(SALIDA, f);\n").replace("  TCCR1A = 0;\n  digitalWrite(SALIDA, LOW);", "  noTone(SALIDA);")); b.mover("s6", true); } },
        { t: "Quita la resistencia de 10 kΩ. Sin teclas, el pin queda al aire y suena cualquier cosa.", hace: (b) => { b.quitarParte("r14"); } },
      ],
    },
    {
      n: 52, id: "theremin", t: "Theremin óptico", placa: 400,
      o: "Toca con la sombra de tus manos: una da la altura y la otra el volumen.",
      partes: [["u1", "uno", {}], ["m1", "manos", { a: 0, b: 0 }], ["q1", "ldr", { sombra: ["m1", "a"] }], ["r1", "resistencia", { ohm: 10e3 }], ["q2", "ldr", { sombra: ["m1", "b"] }], ["r2", "resistencia", { ohm: 10e3 }], ["r3", "resistencia", { ohm: 100 }], ["k1", "parlante", {}]],
      montaje: { q1: "d5 d8", r1: "b8 B-6", q2: "d14 d17", r2: "b17 B-14", r3: "c22 c26" }, controles: ["lux"], ambiente: { lux: 300 },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a5", "B+4", "rojo"], ["u1.A0", "a8", "naranjo"], ["a14", "B+11", "rojo"], ["u1.A1", "a17", "azul"], ["u1.9", "a22", "verde"], ["a26", "k1.+", "verde"], ["k1.-", "B-21", "negro"]],
      sketch: `// Theremin con dos sensores de luz
// Por el monitor: 0 libre, 1 mayor, 2 menor natural, 3 pentatónica
const int ALTURA = A0, VOLUMEN = A1, SALIDA = 9;
const float GRAVE = 110, OCTAVAS = 4;

const byte ESCALAS[3][8] = {               // semitonos; 12 cierra la octava
  {0, 2, 4, 5, 7, 9, 11, 12},
  {0, 2, 3, 5, 7, 8, 10, 12},
  {0, 2, 4, 7, 9, 12, 12, 12}
};
int modo = 0;
float minimo[2] = {99, 99}, maximo[2] = {-99, -99};
float nota = 0, fija = -99;                // en semitonos sobre GRAVE
bool calibrado = false;

float luz(int pin) {                       // logaritmo de la resistencia: parejo con la distancia
  int v = constrain(analogRead(pin), 1, 1022);
  return log(1023.0 / v - 1);
}

float posicion(int i, int pin) {           // 0 lejos, 1 tapando
  return constrain((luz(pin) - minimo[i]) / (maximo[i] - minimo[i]), 0, 1);
}

float ajustar(float s) {                   // a la nota más cercana de la escala
  int octava = floor(s / 12);
  float resto = s - 12 * octava, mejor = 0;
  for (int i = 0; i < 8; i++)
    if (fabs(ESCALAS[modo - 1][i] - resto) < fabs(mejor - resto)) mejor = ESCALAS[modo - 1][i];
  float nueva = 12 * octava + mejor;
  if (fabs(s - nueva) + 0.3 < fabs(s - fija)) fija = nueva;   // no salta por un temblor de la mano
  return fija;
}

void sonar(float f, float fuerza) {
  unsigned int tope = round(2000000.0 / f) - 1;      // 16 MHz / 8
  ICR1 = tope;
  OCR1A = tope * (0.5 * fuerza * fuerza);            // pulso angosto, sonido suave
  if (fuerza > 0.05) TCCR1A |= bit(COM1A1);
  else TCCR1A &= ~bit(COM1A1);                       // con OCR1A en 0 queda un pulso mínimo: mejor soltarlo
}

void setup() {
  pinMode(SALIDA, OUTPUT);
  Serial.begin(9600);
  TCCR1A = bit(COM1A1) | bit(WGM11);
  TCCR1B = bit(WGM13) | bit(WGM12) | bit(CS11);      // PWM con tope en ICR1, reloj / 8
  Serial.println("Mueve las dos manos: calibrando 5 s");
}

void loop() {
  if (!calibrado) {                        // aprende la luz de esta pieza
    for (int i = 0; i < 2; i++) {
      float v = luz(i == 0 ? ALTURA : VOLUMEN);
      minimo[i] = min(minimo[i], v);
      maximo[i] = max(maximo[i], v);
    }
    if (millis() > 5000) { calibrado = true; Serial.println("Listo"); }
    return;
  }
  if (Serial.available()) {
    char c = Serial.read();
    if (c >= '0' && c <= '3') { modo = c - '0'; fija = -99; }
  }

  float meta = posicion(0, ALTURA) * 12 * OCTAVAS;   // la misma mano, los mismos semitonos
  if (modo > 0) meta = ajustar(meta);
  nota += (meta - nota) * 0.12;                      // desliza hasta la nota: portamento
  sonar(GRAVE * pow(2, nota / 12), 1 - posicion(1, VOLUMEN));
  delay(8);
}
`,
      acciones: [["Libre", 0], ["Escala mayor", 1], ["Menor natural", 2], ["Pentatónica", 3]].map(([t, k]) => ({ t, dice: `Modo: ${t.toLowerCase()}.`, hace: (b) => { micro(b).serie.recibir(String(k)); } })),
      dato(b) { const { s } = b.parte("k1"), m = micro(b); return !m.ver("calibrado") ? "Calibrando: mueve las dos manos de arriba abajo" : s.f ? `${coma(s.f, 1)} Hz, ${nombre(s.f)}. El pulso ocupa ${coma(s.trabajo * 100)} % del ciclo` : "En silencio"; },
      mide(b) {
        const { s } = b.parte("k1"), m = micro(b), { a, b: v } = b.parte("m1").o, q = estable(b, "mano52", `${a}|${v}|${m.ver("modo")}`); if (!corre(b) || !m.ver("calibrado")) return; const f = s.f || 0, oct = Math.log2(f / 110); if (f && q > 0.5) { if (m.ver("modo") === 0) { if (Math.abs(oct - 4 * a) < 0.07) { if (a < 0.1) vio(b, "g"); if (entre(a, 0.4, 0.6)) vio(b, "m"); if (a > 0.9) vio(b, "a"); } } else { const g = (((oct * 12) % 12) + 12) % 12, e = [[0, 2, 4, 5, 7, 9, 11, 12], [0, 2, 3, 5, 7, 8, 10, 12], [0, 2, 4, 7, 9, 12]][m.ver("modo") - 1]; if (Math.min(...e.map((x) => Math.abs(x - g))) < 0.05 && a > 0.05) vio(b, "escala"); } if (v < 0.1 && s.trabajo > 0.42) vio(b, "fuerte"); if (entre(v, 0.4, 0.6) && s.trabajo < 0.25) vio(b, "suave"); } if (!f && v > 0.9 && q > 0.5) vio(b, "nada");
      },
      revision: [
        { t: "Se calibra con la luz de la pieza en 5 segundos", ve: (b) => corre(b) && Boolean(micro(b).ver("calibrado")) },
        { t: "El mismo gesto recorre siempre la misma cantidad de octavas", ve: (b) => visto(b, "g", "m", "a") },
        { t: "La otra mano va de fuerte a silencio", ve: (b) => visto(b, "fuerte", "suave", "nada") },
        { t: "Con una escala elegida, cae justo en sus notas", ve: (b) => visto(b, "escala") },
      ],
      guion(b) { const g = (k, v) => b.girar("m1", k, v); b.avanzar(300); for (let i = 0; i <= 10; i++) { g("a", i / 10); g("b", i / 10); b.avanzar(220); } for (let i = 10; i >= 0; i--) { g("a", i / 10); g("b", i / 10); b.avanzar(210); } b.avanzar(900); [0.5, 1].forEach((x) => { g("a", x); b.avanzar(900); }); g("a", 0.36); [0.5, 1].forEach((x) => { g("b", x); b.avanzar(800); }); g("b", 0); micro(b).serie.recibir("1"); b.avanzar(1100); },
      ideas: [
        "El oído mide proporciones. De 110 a 220 Hz hay una octava, y de 880 a 1760 también. Por eso la mano mueve un exponente: f = 110 · 2^(4x).",
        "La resistencia del LDR no baja en línea recta con la luz. Su logaritmo sí es parejo con la distancia de la mano. Sin ese paso, abajo costaría afinar y arriba bastaría un milímetro.",
        "Los primeros segundos aprenden el mínimo y el máximo de esta luz. A otra hora del día, el instrumento se adapta solo.",
        "El volumen sale del ancho del pulso. Con la mitad del ciclo en alto suena más fuerte; con un pulso angosto, apenas.",
        "Portamento es deslizarse hasta la nota. Aquí cada vuelta avanza el 12 % de lo que falta.",
      ],
      prueba: [
        { t: "Cambia la luz de la pieza sin reiniciar. El instrumento queda desafinado hasta que se vuelve a calibrar.", hace: (b) => { b.avanzar(20); b.ambientar("lux", 40); } },
        { t: "Usa una recta en Hz: 110 + 1650·x. El grave se hace enorme y el agudo se aprieta.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("GRAVE * pow(2, nota / 12)", "GRAVE + 1650 * nota / 48")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica6;
