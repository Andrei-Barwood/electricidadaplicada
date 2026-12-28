/* Laboratorio de electrónica, bloque 4: actuadores y control básico. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica4 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;

  const r21 = (b) => b.parte("m1").c.ORDEN;
  // En la cerradura lo visto sobrevive a un reinicio de la placa, que es parte de la prueba; se borra si cambia el montaje o el programa
  const libroC = (b) => { const k = b.version + micro(b).codigo.length; return b.cerr && b.cerr.k === k ? b.cerr : (b.cerr = { k }); }, vioDe = (b, c) => { libroC(b)[c] = true; }, deCerradura = (b, ...l) => l.every((c) => libroC(b)[c]);
  const CERRADURA = `// Cerradura con clave en EEPROM
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <Servo.h>
#include <EEPROM.h>

const int FILAS[] = {2, 3, 4, 5}, COLUMNAS[] = {6, 7, 8, 11};
const char TECLAS[4][5] = {"123A", "456B", "789C", "*0#D"};
const int SERVO = 9, BUZZER = 10, INTERIOR = A0;
const int CERRADO = 10, ABIERTO = 90;
const unsigned long CASTIGO = 60000;          // un minuto

// EEPROM: 0 marca de iniciada, 1 a 4 la clave, 5 bloqueo
LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo cerrojo;
char escrito[5];
int largo = 0, fallas = 0;
bool cambiando = false;

char leerTecla() {                            // barre las filas de a una
  char hallada = 0;
  for (int f = 0; f < 4; f++) {
    digitalWrite(FILAS[f], LOW);
    for (int c = 0; c < 4; c++)
      if (digitalRead(COLUMNAS[c]) == LOW) hallada = TECLAS[f][c];
    digitalWrite(FILAS[f], HIGH);
  }
  return hallada;
}

char tecla() {                                // una sola vez por toque
  static char antes = 0;
  delay(5);                                   // 200 barridos por segundo sobran
  char t = leerTecla();
  if (t == antes) return 0;
  delay(15);
  if (leerTecla() != t) return 0;             // era un rebote
  antes = t;
  if (t) tone(BUZZER, 1500, 30);
  return t;
}

void mensaje(const char* a, const char* b) {
  lcd.clear();
  lcd.print(a);
  lcd.setCursor(0, 1);
  lcd.print(b);
}

void pedir() {
  largo = 0;
  mensaje(cambiando ? "Clave nueva y #" : "Clave y #", "");
}

bool correcta() {
  byte mal = 0;
  for (int i = 0; i < 4; i++) mal |= escrito[i] ^ EEPROM.read(1 + i);   // siempre las cuatro
  return mal == 0 && largo == 4;
}

void abrir() {
  mensaje("Abierto", "A: cambiar clave");
  cerrojo.write(ABIERTO);
  unsigned long desde = millis();
  while (millis() - desde < 5000) {
    if (tecla() == 'A') { cambiando = true; break; }
  }
  if (!cambiando) cerrojo.write(CERRADO);
  pedir();
}

void bloquear() {                             // la marca queda en EEPROM: reiniciar no la borra
  EEPROM.update(5, 1);
  mensaje("Bloqueada", "Espera un minuto");
  unsigned long desde = millis();
  while (millis() - desde < CASTIGO) {
    if (digitalRead(INTERIOR) == LOW) { abrir(); mensaje("Bloqueada", "Espera un minuto"); }
    delay(20);
  }
  EEPROM.update(5, 0);
  fallas = 0;
  pedir();
}

void setup() {
  for (int i = 0; i < 4; i++) {
    pinMode(FILAS[i], OUTPUT);
    digitalWrite(FILAS[i], HIGH);
    pinMode(COLUMNAS[i], INPUT_PULLUP);
  }
  pinMode(INTERIOR, INPUT_PULLUP);
  pinMode(BUZZER, OUTPUT);
  cerrojo.attach(SERVO);
  cerrojo.write(CERRADO);
  lcd.init();
  lcd.backlight();
  if (EEPROM.read(0) != 0x5A) {               // primera vez: clave de fábrica
    for (int i = 0; i < 4; i++) EEPROM.update(1 + i, '1' + i);
    EEPROM.update(5, 0);
    EEPROM.update(0, 0x5A);
  }
  if (EEPROM.read(5) == 1) bloquear();
  pedir();
}

void loop() {
  if (digitalRead(INTERIOR) == LOW) { abrir(); return; }
  char t = tecla();
  if (t == 0) return;
  if (t == '*') { pedir(); return; }
  if (t >= '0' && t <= '9' && largo < 4) {
    escrito[largo++] = t;
    lcd.setCursor(largo - 1, 1);
    lcd.print('*');
  }
  if (t != '#') return;

  if (cambiando) {
    if (largo == 4) {
      for (int i = 0; i < 4; i++) EEPROM.update(1 + i, escrito[i]);
      cambiando = false;
      cerrojo.write(CERRADO);
      mensaje("Clave guardada", "");
      delay(1000);
    }
    pedir();
  } else if (correcta()) {
    fallas = 0;
    abrir();
  } else if (++fallas >= 3) {
    bloquear();
  } else {
    mensaje("Clave mala", "");
    tone(BUZZER, 300, 400);
    delay(1200);
    pedir();
  }
}
`;
  const PASOS = (n) => `// Vueltas exactas con un motor paso a paso
#include <Stepper.h>

const int PERILLA = A0;
const int VUELTA = ${n};                    // pasos de una vuelta del eje
Stepper motor(VUELTA, 8, 10, 9, 11);       // orden: IN1, IN3, IN2, IN4
int vueltas = 0;
int rpm = 0;

void soltar() {                            // quieto y suelto no se calienta
  for (int pin = 8; pin <= 11; pin++) digitalWrite(pin, LOW);
}

void setup() {
}

void loop() {
  rpm = map(analogRead(PERILLA), 0, 1023, 4, 14);       // sobre 15 pierde pasos
  motor.setSpeed(rpm);
  motor.step(VUELTA);
  vueltas++;
  delay(100);
  soltar();
  delay(1000);
}
`;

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
    {
      n: 32, id: "motor-mosfet", t: "Motor DC con MOSFET", placa: 400,
      o: "Regula la velocidad de un motor que pide mucho más de lo que da un pin.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 6, max: 3 }], ["m1", "motor", {}], ["q1", "mosfet", { modelo: "IRLZ44N" }], ["d1", "diodo", { modelo: "1N5819" }], ["r1", "resistencia", { ohm: 220 }], ["r2", "resistencia", { ohm: 10e3 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0, rotulo: "Velocidad" }]],
      montaje: { q1: "d15", d1: "c16 c22", r1: "c8 c14", r2: "b15 B-12", p1: "c25" },
      cables: [["f1.+", "B+1", "rojo"], ["f1.-", "B-1", "negro"], ["u1.GND", "B-2", "negro"], ["u1.9", "a8", "amarillo"], ["a14", "a15", "amarillo"], ["a17", "B-14", "negro"], ["m1.1", "B+3", "rojo"], ["m1.2", "a16", "azul"], ["a22", "B+18", "rojo"], ["a25", "B-21", "negro"], ["u1.A0", "a27", "naranjo"], ["u1.5V", "a29", "rojo"]],
      sketch: `// Velocidad de un motor con PWM
const int PERILLA = A0, MOTOR = 9;
const int MINIMO = 40;       // con menos no alcanza a partir

void setup() {
  pinMode(MOTOR, OUTPUT);
}

void loop() {
  int valor = analogRead(PERILLA) / 4;
  if (valor < MINIMO) valor = 0;
  analogWrite(MOTOR, valor);
  delay(20);
}
`,
      dato: (b) => { const s = b.parte("m1").s, q = b.parte("q1"); return `${coma(Math.abs(s.rpm || 0))} rpm, ${amps(s.medio || 0)} en promedio${q.puesta && q.s.vMax ? `. Pico en el MOSFET: ${coma(q.s.vMax, 1)} V` : ""}`; },
      mide(b) { const pos = b.parte("p1").o.pos, r = Math.abs(b.parte("m1").s.rpm || 0), q = b.parte("q1"); if (!corre(b) || estable(b, "pos", pos) < 0.5 || !q.m) return; sostiene(b, "quieto", pos < 0.05 && r < 20, 0.05); sostiene(b, "medio", entre(pos, 0.35, 0.65) && entre(r, 2500, 7500), 0.05); sostiene(b, "lleno", pos > 0.95 && r > 8500, 0.05); if (pos > 0.35 && pos < 0.65 && r > 2000) { b.picoV = q.s.vMax; sostiene(b, "sinpico", q.s.vMax < 9, 0.3); } },
      revision: [
        { t: "Con la perilla en cero el motor está quieto", ve: (b) => visto(b, "quieto") },
        { t: "A media perilla gira a media velocidad", ve: (b) => visto(b, "medio"), d: (b) => `${coma(Math.abs(b.parte("m1").s.rpm || 0))} rpm` },
        { t: "Al máximo pasa de 8500 rpm", ve: (b) => visto(b, "lleno") },
        { t: "Al cortar no hay picos: el diodo recibe la corriente del motor", ve: (b) => visto(b, "sinpico"), d: (b) => (b.picoV ? `${coma(b.picoV, 1)} V` : "") },
        { t: "Una resistencia de 10 kΩ deja la compuerta en cero mientras la placa enciende", ok: (b) => unidos(b, "r2", "q1.G", "q1.S") },
      ],
      guion(b) { [[0, 700], [0.5, 1100], [1, 1000]].forEach(([v, ms]) => { b.mover("p1", v); b.avanzar(ms); }); },
      onda: { titulo: "Osciloscopio: el MOSFET al cortar", ventana: 0.006, rango: [0, 12], disparo: { nivel: 3, antes: 0.1 }, canales: [{ t: "Drenador", v: (b) => b.v("q1.D", "q1.S") }, { t: "Compuerta", v: (b) => b.v("q1.G", "q1.S") }] },
      ideas: [
        "Un pin entrega 20 mA cómodos y el motor pide 90 en vacío y más de 1 A al partir. El MOSFET hace de interruptor: la compuerta casi no consume y deja pasar varios amperes.",
        "El motor es una bobina. Al cortar de golpe, la corriente sigue empujando y levanta la tensión hasta encontrar salida. El diodo en paralelo se la da, y por eso se llama de rueda libre.",
        "La L de IRLZ44N significa nivel lógico: conduce del todo con 5 V. Su hermano IRFZ44N necesita 10 V, y con 5 queda a medio abrir y se calienta.",
        "En marcha, el motor genera una tensión contraria proporcional a su velocidad. Al partir no la tiene, y por eso el arranque pide muchas veces la corriente de régimen.",
      ],
      prueba: [
        { t: "Saca el diodo y deja la perilla al medio. Mira el pico en el osciloscopio: el MOSFET no dura.", hace: (b) => { b.quitarParte("d1"); b.mover("p1", 0.5); } },
        { t: "Cambia el MOSFET por un IRFZ44N, frena el motor y mira su temperatura.", hace: (b) => { b.cambiarValor("q1", "modelo", "IRFZ44N"); b.cambiarValor("m1", "freno", 1); b.mover("p1", 1); } },
        { t: "Conecta el diodo al revés. Con el motor en marcha es un cortocircuito.", hace: (b) => { const e = b.colocar("d1", "c22 c16"); b.mover("p1", 0.8); return e; } },
      ],
    },
    {
      n: 33, id: "puente-h", t: "Inversión de giro con puente H", placa: 400,
      o: "Haz girar un motor en los dos sentidos, frénalo y déjalo libre.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 6, max: 3 }], ["h1", "puente", { modelo: "TB6612" }], ["m1", "motor", {}], ["s1", "pulsador", { rotulo: "Adelante" }], ["s2", "pulsador", { rotulo: "Atrás" }], ["s3", "pulsador", { rotulo: "Parar" }]],
      montaje: { s1: "e10", s2: "e16", s3: "e22" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["f1.+", "h1.VM", "rojo"], ["f1.-", "B-2", "negro"], ["h1.VCC", "B+2", "rojo"], ["h1.GND", "B-3", "negro"], ["h1.STBY", "B+4", "rojo"], ["h1.AO1", "m1.1", "azul"], ["h1.AO2", "m1.2", "violeta"], ["u1.9", "h1.PWMA", "amarillo"], ["u1.8", "h1.AIN1", "verde"], ["u1.7", "h1.AIN2", "naranjo"], ["u1.2", "a10", "blanco"], ["a12", "B-10", "negro"], ["u1.3", "a16", "blanco"], ["a18", "B-15", "negro"], ["u1.4", "a22", "blanco"], ["a24", "B-20", "negro"]],
      sketch: `// Giro en ambos sentidos, con rampa para cuidar el motor
const int PWM = 9, IN1 = 8, IN2 = 7;
const int ADELANTE = 2, ATRAS = 3, PARAR = 4;
const int PASO = 5;          // cuánto cambia por vuelta: la rampa

int meta = 0;                // de -255 a 255
int actual = 0;

void mover(int v) {
  digitalWrite(IN1, v > 0);
  digitalWrite(IN2, v < 0);  // con los dos en LOW queda en rueda libre
  analogWrite(PWM, abs(v));
}

void setup() {
  pinMode(IN1, OUTPUT);
  pinMode(IN2, OUTPUT);
  pinMode(ADELANTE, INPUT_PULLUP);
  pinMode(ATRAS, INPUT_PULLUP);
  pinMode(PARAR, INPUT_PULLUP);
}

void loop() {
  if (digitalRead(ADELANTE) == LOW) meta = 255;
  if (digitalRead(ATRAS) == LOW) meta = -255;
  if (digitalRead(PARAR) == LOW) meta = 0;

  if (actual < meta) actual += PASO;   // pasa por cero antes de invertir
  if (actual > meta) actual -= PASO;
  mover(actual);
  delay(10);
}
`,
      dato: (b) => { const { s } = b.parte("m1"), h = b.parte("h1").s; return `${s.rpm > 30 ? "Gira hacia adelante" : s.rpm < -30 ? "Gira hacia atrás" : "Detenido"}: ${coma(Math.abs(s.rpm || 0))} rpm. Corriente máxima, ${amps(b.tope || h.medio || 0)}`; },
      mide(b) { const { s } = b.parte("m1"), i = Math.abs(b.parte("m1").m ? b.parte("m1").m.i : 0); if (!corre(b)) return; b.tope = Math.max((b.tope || 0) * Math.exp(-0.002), i); if (s.rpm > 8000) vio(b, "ade"); if (visto(b, "ade") && s.rpm < -8000) vio(b, "atr"); if (visto(b, "ade") && Math.abs(s.rpm) < 30 && micro(b).ver("actual") === 0) vio(b, "para"); if (i > 1.2) b.golpe = b.version + micro(b).t0; if (visto(b, "ade", "atr") && b.golpe !== b.version + micro(b).t0) vio(b, "suave"); },
      revision: [
        { t: "Con un botón gira hacia adelante, a más de 8000 rpm", ve: (b) => visto(b, "ade"), d: (b) => `${coma(b.parte("m1").s.rpm || 0)} rpm` },
        { t: "Con otro invierte el giro", ve: (b) => visto(b, "atr") },
        { t: "La inversión es suave: nunca pasa de 1,2 A", ve: (b) => visto(b, "suave"), d: (b) => (b.tope ? amps(b.tope) : "") },
        { t: "El tercero lo detiene", ve: (b) => visto(b, "para") },
      ],
      guion(b) { [["s1", 1300], ["s2", 2200], ["s3", 1600]].forEach(([s, ms]) => { b.mover(s, true); b.avanzar(80); b.mover(s, false); b.avanzar(ms); }); },
      ideas: [
        "Cuatro interruptores forman una H con el motor en la barra del medio. Cerrando una diagonal la corriente va hacia un lado; cerrando la otra, hacia el otro.",
        "Dos interruptores de la misma columna cerrados a la vez unirían el positivo con tierra. La lógica del integrado lo impide. En un tablero trifásico ese mismo cuidado lo hace el enclavamiento entre contactores.",
        "Freno no es lo mismo que rueda libre. Con las dos salidas a tierra, el motor en movimiento queda en cortocircuito consigo mismo y se detiene de inmediato.",
        "La rampa evita invertir de golpe. Sin ella, la tensión del motor se suma a la de la fuente y la corriente llega al doble de la de arranque.",
      ],
      prueba: [
        { t: "Pon PASO en 255: invierte de golpe. Mira la corriente máxima.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PASO = 5", "PASO = 255")); } },
        { t: "Cambia el puente por un L298N. Pierde cerca de 2 V en sus transistores y el motor va más lento.", hace: (b) => { b.cambiarValor("h1", "modelo", "L298N"); b.mover("s1", true); } },
        { t: "Desconecta STBY. El puente queda en espera.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "h1.STBY")); } },
      ],
    },
    {
      n: 34, id: "paso-a-paso", t: "Motor paso a paso", placa: 400,
      o: "Gira vueltas exactas sin ningún sensor, solo contando pasos.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 5, max: 1 }], ["m1", "pasos", {}], ["p1", "potenciometro", { ohm: 10e3, pos: 0.8, rotulo: "Velocidad" }]],
      montaje: { p1: "c10" }, ritmos: [1, 5],
      cables: [["u1.5V", "a14", "rojo"], ["u1.GND", "B-1", "negro"], ["a10", "B-8", "negro"], ["u1.A0", "a12", "naranjo"], ["f1.+", "m1.+", "rojo"], ["f1.-", "B-2", "negro"], ["m1.-", "B-3", "negro"], ["u1.8", "m1.IN1", "azul"], ["u1.9", "m1.IN2", "violeta"], ["u1.10", "m1.IN3", "amarillo"], ["u1.11", "m1.IN4", "naranjo"]],
      inicio: PASOS(2048), sketch: PASOS(2038),
      dato: (b) => { const s = b.parte("m1").s, v = micro(b).ver("vueltas") || 0; return `El programa lleva ${v} ${v === 1 ? "vuelta" : "vueltas"}. El eje, ${coma(s.vueltas || 0, 3)}`; },
      mide(b) { const m = micro(b), s = b.parte("m1").s, v = m.ver("vueltas"); estable(b, "pos", b.parte("p1").o.pos); if (b.ejeT0 !== m.t0) { b.ejeT0 = m.t0; b.eje0 = s.vueltas || 0; b.vAntes = 0; } if (!corre(b)) return; if (v !== b.vAntes) { b.vAntes = v; b.vDesde = b.t; } if (v >= 1 && b.t - b.vDesde > 0.3 && b.t - b.vDesde < 0.9) { const pos = b.parte("p1").o.pos, r = m.ver("rpm"); if (pos > 0.7 && r > 10) vio(b, "rapida"); if (pos < 0.3 && r > 3 && r < 8 && estable(b, "pos", pos) > 6) vio(b, "lenta"); b.error = ((s.vueltas - b.eje0 - v) * 360) / v; if (Math.abs(s.vueltas - b.eje0) > 0.9 * v) vio(b, "gira"); if (v >= 2 && Math.abs(b.error) < 0.3) vio(b, "exacta"); if (b.parte("m1").m.i < 0.02) vio(b, "descansa"); } },
      revision: [
        { t: "El motor da vueltas completas, sin quedarse vibrando", ve: (b) => visto(b, "gira"), d: (b) => `${coma(b.parte("m1").s.vueltas || 0, 2)} vueltas` },
        { t: "Cada vuelta termina donde empezó, con menos de 0,3° de error", ve: (b) => visto(b, "exacta"), d: (b) => (b.error !== undefined ? `${coma(b.error, 2)}° por vuelta` : "") },
        { t: "En reposo no gasta corriente ni se calienta", ve: (b) => visto(b, "descansa"), d: (b) => (b.parte("m1").m ? amps(b.parte("m1").m.i) : "") },
        { t: "La perilla regula la velocidad, de rápida a lenta", ve: (b) => visto(b, "rapida", "lenta"), d: (b) => (micro(b).ver("rpm") ? `${micro(b).ver("rpm")} rpm` : "") },
      ],
      guion(b) { b.mover("p1", 0.9); b.avanzar(14000); b.mover("p1", 0.25); b.avanzar(16000); },
      ideas: [
        "El motor tiene cuatro bobinas. Al encenderlas en orden, el rotor salta de una a la siguiente. Contando los saltos se sabe dónde está, sin medir nada.",
        "Los datos del fabricante dicen que la caja reduce 64 a 1, y saldrían 2048 pasos por vuelta. La relación verdadera es 63,68 a 1: son 2038. Con 2048 el eje se pasa 1,8° en cada vuelta.",
        "La librería Stepper pide las bobinas en el orden IN1, IN3, IN2, IN4. En otro orden los saltos se contradicen, y el motor zumba sin girar.",
        "Quieto y energizado gasta igual que en marcha, y todo se va en calor. Si nada lo empuja, conviene soltarlo.",
      ],
      prueba: [
        { t: "Declara los pines en el orden natural: IN1, IN2, IN3, IN4. Vibra y no avanza.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("motor(VUELTA, 8, 10, 9, 11)", "motor(VUELTA, 8, 9, 10, 11)")); } },
        { t: "Pídele 25 rpm. El rotor no alcanza a seguir las bobinas y pierde pasos.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("map(analogRead(PERILLA), 0, 1023, 4, 14)", "25")); } },
        { t: "Quita la llamada a soltar() y mira cómo sube la temperatura en las pausas.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  soltar();\n", "").replace("delay(1000)", "delay(60000)")); } },
      ],
    },
    {
      n: 35, id: "rele", t: "Relé con carga de 12 V", placa: 400,
      o: "Manda una lámpara de 12 V desde la placa, sin que los dos circuitos se toquen.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 12, max: 6 }], ["k1", "rele", {}], ["h1", "lampara", {}], ["s1", "pulsador", { rotulo: "Lámpara", rebota: true }]],
      montaje: { s1: "e14" },
      cables: [["u1.5V", "k1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["k1.GND", "B-2", "negro"], ["u1.7", "k1.IN", "amarillo"], ["f1.+", "k1.COM", "rojo"], ["k1.NA", "h1.1", "rojo"], ["h1.2", "f1.-", "negro"], ["u1.2", "a14", "blanco"], ["a16", "B-13", "negro"]],
      inicio: `// Una lámpara con un botón. ¿Qué hace al encender la placa?
const int RELE = 7, BOTON = 2;
bool prendida = false;

void setup() {
  pinMode(RELE, OUTPUT);          // el pin parte en LOW... y LOW activa el módulo
  pinMode(BOTON, INPUT_PULLUP);
  delay(300);                     // como si aquí se prepararan otras cosas
  digitalWrite(RELE, HIGH);       // apagado
}

void loop() {
  if (digitalRead(BOTON) == LOW) {
    prendida = !prendida;
    digitalWrite(RELE, prendida ? LOW : HIGH);
    delay(50);
    while (digitalRead(BOTON) == LOW) delay(5);
    delay(50);
  }
}
`,
      sketch: `// Una lámpara con un botón, sin golpe al encender la placa
const int RELE = 7, BOTON = 2;
bool prendida = false;

void setup() {
  digitalWrite(RELE, HIGH);       // primero el nivel que lo deja apagado...
  pinMode(RELE, OUTPUT);          // ...y recién después lo vuelve salida
  pinMode(BOTON, INPUT_PULLUP);
  delay(300);
}

void loop() {
  if (digitalRead(BOTON) == LOW) {
    prendida = !prendida;
    digitalWrite(RELE, prendida ? LOW : HIGH);   // el módulo se activa con LOW
    delay(50);
    while (digitalRead(BOTON) == LOW) delay(5);
    delay(50);
  }
}
`,
      mide(b) { const m = micro(b), k = b.parte("k1").s, l = b.parte("h1"), luz = l.c.luz(l), on = m.ver("prendida"); if (b.kT0 !== m.t0) { b.kT0 = m.t0; b.k0 = k.golpes || 0; b.kMal = false; } if (!corre(b) || !b.parte("k1").m || b.parte("k1").b.v < 4) return; const edad = m.R.t - m.t0; if (edad < 4e5 && (k.golpes || 0) > b.k0) b.kMal = true; if (edad > 4e5 && !b.kMal) vio(b, "limpio"); if (on && luz > 0.8) vio(b, "prende"); if (visto(b, "prende") && !on && luz < 0.02) vio(b, "apaga"); },
      revision: [
        { t: "Un toque enciende la lámpara", ve: (b) => visto(b, "prende"), d: (b) => { const m = b.parte("h1").m; return m ? cifra(m.w, "W", 2) : ""; } },
        { t: "Otro toque la apaga", ve: (b) => visto(b, "apaga") },
        { t: "Al encender la placa, el relé no da ningún golpe", ve: (b) => visto(b, "limpio"), d: (b) => (b.kMal ? "Hubo un golpe" : "") },
        { t: "La lámpara va en el contacto normalmente abierto", ok: (b) => b.nodo("k1.NA") !== undefined && [b.nodo("h1.1"), b.nodo("h1.2")].includes(b.nodo("k1.NA")) },
        { t: "Los 12 V no se juntan con el circuito de la placa", ok: (b) => b.nodo("f1.-") !== undefined && b.nodo("f1.-") !== b.nodo("u1.GND") && b.nodo("f1.+") !== b.nodo("u1.5V") && b.v("f1.+", "u1.GND") === null },
      ],
      guion(b) { b.avanzar(700); [0, 1].forEach(() => { b.mover("s1", true); b.avanzar(120); b.mover("s1", false); b.avanzar(500); }); },
      ideas: [
        "Un relé es un interruptor movido por un electroimán. La bobina va en un circuito y el contacto en otro: entre ambos no hay ninguna conexión eléctrica.",
        "La bobina pide 70 mA, más de lo que da un pin. El módulo trae un transistor que la mueve, un diodo que recibe su pico al cortar y un optoacoplador que separa la señal.",
        "Muchos módulos se activan con nivel bajo. Un pin recién declarado como salida parte en LOW, y el relé da un golpe al encender. Si fuera un motor o un portón, sería peligroso.",
        "El contacto normalmente abierto deja la carga apagada si falta el mando. Es la misma lógica del 13-14 de un contactor.",
        "Aquí se conmutan 12 V. Para 220 V, el lado de los contactos va en caja, con su protección y aislación, y nunca en la protoboard.",
      ],
      prueba: [
        { t: "Vuelve al primer programa y reinicia: la lámpara destella sola.", hace: (b) => { micro(b).cargar(b.inicial("u1")); } },
        { t: "Pasa la lámpara al contacto NC. Funciona al revés: encendida sin mando.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "k1.NA")); return b.unir("k1.NC", "h1.1", "rojo"); } },
      ],
    },
    {
      n: 36, id: "riego", t: "Riego automático", placa: 400,
      o: "Mantén la humedad de una maceta por una semana, sin inundarla ni secar el estanque.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 5, max: 2 }], ["m1", "jardin", { hum: 42 }], ["q1", "mosfet", { modelo: "IRLZ44N" }], ["d1", "diodo", { modelo: "1N4007" }], ["r1", "resistencia", { ohm: 220 }], ["r2", "resistencia", { ohm: 10e3 }]],
      montaje: { q1: "d15", d1: "c16 c22", r1: "c8 c14", r2: "b15 B-12" }, ritmos: [1, 5, 10],
      cables: [["u1.5V", "m1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["m1.GND", "B-2", "negro"], ["m1.AOUT", "u1.A0", "amarillo"], ["f1.+", "B+1", "rojo"], ["f1.-", "B-3", "negro"], ["m1.B+", "B+8", "rojo"], ["m1.B-", "a16", "azul"], ["a22", "B+18", "rojo"], ["a17", "B-14", "negro"], ["a14", "a15", "amarillo"], ["u1.8", "a8", "amarillo"], ["m1.N1", "u1.7", "verde"], ["m1.N2", "B-19", "negro"]],
      sketch: `// Riego automático con pulsos, espera y protecciones
const int SENSOR = A0, BOMBA = 8, NIVEL = 7;
const int EN_SECO = 583, EN_AGUA = 247;      // calibración del proyecto 28
const int RIEGA = 35, BASTA = 55;            // porcentajes
const unsigned long PULSO = 3000;            // ms de bomba
const unsigned long ESPERA = 6000;           // el agua demora en bajar al sensor

enum Estado { VIGILA, BOMBEA, ABSORBE, FALLA };
Estado estado = VIGILA;
unsigned long desde = 0;
bool regando = false;
int humedad = 0, antes = 0;
int sinCambio = 0;                           // pulsos seguidos que no se notaron

void pasarA(Estado nuevo) { estado = nuevo; desde = millis(); }

void setup() {
  pinMode(BOMBA, OUTPUT);
  pinMode(NIVEL, INPUT_PULLUP);              // LOW: hay agua en el estanque
  Serial.begin(9600);
}

void loop() {
  humedad = constrain(map(analogRead(SENSOR), EN_SECO, EN_AGUA, 0, 100), 0, 100);
  bool hayAgua = digitalRead(NIVEL) == LOW;
  unsigned long lleva = millis() - desde;

  switch (estado) {
    case VIGILA:
      if (humedad < RIEGA) regando = true;
      if (humedad > BASTA) regando = false;
      if (regando && hayAgua) { antes = humedad; pasarA(BOMBEA); }
      break;
    case BOMBEA:
      if (lleva >= PULSO || !hayAgua) pasarA(ABSORBE);
      break;
    case ABSORBE:
      if (lleva >= ESPERA) {
        sinCambio = (humedad < antes + 2) ? sinCambio + 1 : 0;
        if (sinCambio >= 3) { Serial.println("Riega y no se nota: revisa el sensor"); pasarA(FALLA); }
        else pasarA(VIGILA);
      }
      break;
    case FALLA:                              // se queda detenido hasta que lo reinicien
      break;
  }
  digitalWrite(BOMBA, estado == BOMBEA);
  delay(100);
}
`,
      acciones: [{ t: "Sacar o poner el sensor", dice: "Cambiaste el lugar del sensor.", hace: (b) => { const { o } = b.parte("m1"); o.fuera = !o.fuera; } }, { t: "Llenar el estanque", dice: "Estanque lleno: 2 litros.", hace: (b) => { b.parte("m1").s.agua = 2000; } }],
      dato: (b) => { const { s } = b.parte("m1"), e = ["vigilando", "regando", "esperando que el agua baje", "detenido por falla"][micro(b).ver("estado")]; return s.hum !== undefined ? `Día ${Math.floor((micro(b).R.t - micro(b).t0) / 2e7) + 1}. Humedad ${coma(s.hum)} %, estanque ${coma(s.agua)} ml. Programa: ${e || ""}` : ""; },
      mide(b) { const m = micro(b), { s } = b.parte("m1"), e = m.ver("estado"), edad = (m.R.t - m.t0) / 1e6; if (!corre(b) || s.hum === undefined) { b.rango = null; return; } const k = b.version + m.t0; if (!b.rango || b.rango.k !== k || edad < 1) b.rango = { k, min: s.hum, max: s.hum, dado: s.dado || 0 }; b.rango.min = Math.min(b.rango.min, s.hum); b.rango.max = Math.max(b.rango.max, s.hum); if (e === 1 && s.anda) vio(b, "bomba"); if (e === 3 && !s.anda && b.parte("m1").o.fuera && s.agua > 200) vio(b, "protege"); if (edad > 100 && b.rango.min > 30 && b.rango.max < 62 && s.dado - b.rango.dado > 100) vio(b, "semana"); },
      revision: [
        { t: "Cuando baja de 35 % la bomba riega", ve: (b) => visto(b, "bomba"), d: (b) => (b.parte("m1").s.hum !== undefined ? `${coma(b.parte("m1").s.hum)} %` : "") },
        { t: "Cinco días seguidos entre 30 y 62 % de humedad", ve: (b) => visto(b, "semana"), d: (b) => (b.rango ? `entre ${coma(b.rango.min)} y ${coma(b.rango.max)} %` : "") },
        { t: "Si el sensor se suelta, deja de regar antes de vaciar el estanque", ve: (b) => visto(b, "protege") },
        { t: "La bomba lleva su diodo, con el cátodo hacia el positivo", ok: (b) => b.nodo("d1.K") !== undefined && b.nodo("d1.K") === b.nodo("m1.B+") && b.nodo("d1.A") === b.nodo("m1.B-") },
        { t: "La compuerta queda en cero si la placa no manda", ok: (b) => unidos(b, "r2", "q1.G", "q1.S") },
      ],
      guion(b) { b.avanzar(101000); b.parte("m1").o.fuera = true; b.avanzar(40000); },
      onda: { titulo: "Humedad de la tierra", ventana: 140, u: "%", rango: [0, 100], canales: [{ t: "Humedad", v: (b) => Math.round((b.parte("m1").s.hum ?? 0) * 2) / 2 }], marcas: [{ y: 35, t: "riega" }, { y: 55, t: "basta" }] },
      ideas: [
        "El agua demora en llegar hasta el sensor. Si se riega hasta que marque 55 %, ya hay de más arriba y la maceta se inunda. Por eso riega de a poco, espera y vuelve a medir.",
        "Dos umbrales evitan que la bomba parta y pare a cada rato: empieza bajo 35 % y no termina hasta pasar de 55 %.",
        "Todo control automático tiene que desconfiar de su sensor. Aquí, si regó tres veces y nada cambió, se detiene y avisa.",
        "El interruptor de nivel protege la bomba: sin agua gira en seco y se funde.",
        "En este simulador un día dura 20 segundos. En tu casa las esperas serían de minutos y los umbrales, los mismos.",
      ],
      prueba: [
        { t: "Riega de una vez: PULSO en 15 segundos y ESPERA en 200 ms. Cuando el sensor se entera, la maceta ya va muy pasada.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PULSO = 3000", "PULSO = 15000").replace("ESPERA = 6000", "ESPERA = 200").replace("humedad < antes + 2", "false")); } },
        { t: "Deja el estanque con 150 ml y mira qué hace al terminarse.", hace: (b) => { b.avanzar(10); b.parte("m1").s.agua = 150; b.parte("m1").s.hum = 33; } },
      ],
    },
    {
      n: 37, id: "ventilador", t: "Ventilador según temperatura", placa: 400,
      o: "Configura a mano un temporizador para mandar un ventilador de computador, y mide su giro.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 12, max: 2 }], ["v1", "ventilador", { carga: 0.5, rotulo: "Calor del equipo" }], ["q1", "termo", { modelo: "TMP36", ve: "v1" }], ["r1", "resistencia", { ohm: 10e3 }], ["d1", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }]],
      montaje: { q1: "d8", r1: "c15 c19", d1: "d24 d25", r2: "b25 B-21" }, controles: ["temp"], ambiente: { temp: 20 }, ritmos: [1, 5],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["f1.+", "v1.12V", "rojo"], ["f1.-", "B-2", "negro"], ["v1.GND", "B-3", "negro"], ["a8", "B+6", "rojo"], ["a10", "B-8", "negro"], ["u1.A0", "a9", "naranjo"], ["v1.PWM", "u1.9", "azul"], ["v1.TACO", "a15", "verde"], ["u1.2", "b15", "verde"], ["a19", "B+15", "rojo"], ["u1.7", "b24", "amarillo"]],
      sketch: `// Ventilador de 4 cables con PWM de 25 kHz, hecho con los registros
const int SENSOR = A0, TACO = 2, ALARMA = 7;
const int TOPE = 320;                 // 16 MHz / (2 x 320) = 25 kHz
const float FRIO = 25, CALOR = 45;    // grados

volatile unsigned int pulsos = 0;
unsigned long antes = 0;
float grados = 0;
int rpm = 0, potencia = 0;

void contar() { pulsos++; }           // dos por vuelta

void velocidad(int porciento) {
  OCR1A = (long)TOPE * porciento / 100;
}

void setup() {
  pinMode(9, OUTPUT);
  pinMode(TACO, INPUT);
  pinMode(ALARMA, OUTPUT);
  Serial.begin(9600);

  TCCR1A = bit(COM1A1) | bit(WGM11);  // salida en el pin 9
  TCCR1B = bit(WGM13) | bit(CS10);    // fase correcta, tope en ICR1, sin divisor
  ICR1 = TOPE;
  velocidad(30);

  attachInterrupt(digitalPinToInterrupt(TACO), contar, FALLING);
}

void loop() {
  if (millis() - antes < 1000) return;   // una vez por segundo
  antes += 1000;

  noInterrupts();
  unsigned int n = pulsos;
  pulsos = 0;
  interrupts();
  rpm = n * 30;                          // n / 2 vueltas en 1 s, por 60

  grados = (analogRead(SENSOR) * 5.0 / 1024 - 0.5) * 100;
  potencia = constrain(map(grados * 10, FRIO * 10, CALOR * 10, 25, 100), 25, 100);
  velocidad(potencia);
  digitalWrite(ALARMA, rpm < 150);       // le piden girar y no gira

  Serial.print("grados:");
  Serial.print(grados, 1);
  Serial.print(" potencia:");
  Serial.println(potencia);
}
`,
      acciones: [{ t: "Trabar o soltar el ventilador", dice: "Cambiaste el estado de las aspas.", hace: (b) => { const { o } = b.parte("v1"); o.trabado = !o.trabado; } }],
      dato: (b) => { const { s } = b.parte("v1"), q = b.rapida("v1.PWM"), m = micro(b); return `${q ? `PWM de ${coma(q.f / 1000, 1)} kHz al ${coma(q.trabajo * 100)} %. ` : ""}Gira a ${coma(s.rpm || 0)} rpm y la placa cuenta ${m.ver("rpm") || 0}`; },
      mide(b) { const { s, o } = b.parte("v1"), q = b.rapida("v1.PWM"), m = micro(b), g = m.ver("grados"), r = m.ver("rpm"); if (!corre(b) || !q) return; if (entre(q.f, 24e3, 26e3)) vio(b, "khz"); sostiene(b, "cuenta", s.rpm > 300 && Math.abs(r / s.rpm - 1) < 0.12, 0.6); if (o.carga < 0.2) sostiene(b, "suave", s.caja < 32 && q.trabajo < 0.4 && Math.abs(g - s.caja) < 2 && s.rpm > 250, 0.5); if (o.carga > 0.9) sostiene(b, "fuerte", q.trabajo > 0.5 && s.rpm > 850 && Math.abs(g - s.caja) < 2, 0.5); if (o.trabado) sostiene(b, "alarma", b.i("d1") > 0.005, 0.3); },
      revision: [
        { t: "El pin 9 entrega PWM de 25 kHz", ve: (b) => visto(b, "khz"), d: (b) => { const q = b.rapida("v1.PWM"); return q ? `${coma(q.f / 1000, 2)} kHz` : ""; } },
        { t: "La placa cuenta bien las vueltas con el tacómetro", ve: (b) => visto(b, "cuenta"), d: (b) => `${micro(b).ver("rpm") || 0} rpm` },
        { t: "Con poco calor gira despacio", ve: (b) => visto(b, "suave") },
        { t: "Con mucho calor acelera", ve: (b) => visto(b, "fuerte") },
        { t: "Si se traba, enciende la alarma", ve: (b) => visto(b, "alarma") },
      ],
      guion(b) { b.mover("v1", 0.1); b.avanzar(16000); b.mover("v1", 1); b.avanzar(20000); b.parte("v1").o.trabado = true; b.avanzar(4000); },
      onda: { titulo: "Temperatura y potencia", ventana: 60, u: "°C y %", rango: [0, 110], canales: [{ t: "Dentro de la caja, °C", v: (b) => Math.round((b.parte("v1").s.caja ?? 20) * 2) / 2 }, { t: "Potencia pedida, %", v: (b) => micro(b).ver("potencia") ?? 0 }] },
      ideas: [
        "Los ventiladores de 4 cables llevan su propia electrónica. El cuarto cable espera una señal de 25 kHz, más arriba de lo que se oye. Con los 490 Hz de analogWrite() zumba y responde mal.",
        "El temporizador 1 cuenta de 0 a TOPE y vuelve a 0. En ese vaivén demora 2 · TOPE ciclos: 16 MHz / (2 · 320) = 25 kHz. OCR1A marca en qué punto cambia el pin.",
        "TCCR1A y TCCR1B son bytes donde cada bit elige algo: el modo, qué pin sale y a qué velocidad cuenta. bit(CS10) pone en 1 solo ese bit.",
        "El tacómetro une su cable a tierra dos veces por vuelta y lo suelta. Como no entrega tensión, necesita una resistencia a 5 V.",
      ],
      prueba: [
        { t: "Usa analogWrite(9, 128) en vez de los registros. Son 490 Hz: el ventilador zumba.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  TCCR1A = bit(COM1A1) | bit(WGM11);  // salida en el pin 9\n  TCCR1B = bit(WGM13) | bit(CS10);    // fase correcta, tope en ICR1, sin divisor\n  ICR1 = TOPE;\n", "").replace("  OCR1A = (long)TOPE * porciento / 100;", "  analogWrite(9, 255L * porciento / 100);")); } },
        { t: "Traba las aspas con el equipo caliente. La cuenta cae a cero y enciende la alarma.", hace: (b) => { b.mover("v1", 0.8); b.parte("v1").o.trabado = true; } },
        { t: "Quita la resistencia de 10 kΩ. El tacómetro solo sabe unir a tierra: al soltar, el cable queda al aire y la cuenta pierde el sentido.", hace: (b) => { b.quitarParte("r1"); } },
      ],
    },
    {
      n: 38, id: "encoder", t: "Encoder rotatorio", placa: 400,
      o: "Lee una perilla sin fin por interrupciones y úsala para moverte por un menú.",
      partes: [["u1", "uno", {}], ["k1", "encoder", { giro: 0, rotulo: "Girar la perilla" }], ["x1", "oled", { dir: 0x3c }]],
      montaje: { k1: "e5", x1: "f19" },
      cables: [["u1.2", "a5", "verde"], ["u1.3", "a6", "azul"], ["u1.4", "a7", "blanco"], ["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a8", "B+6", "rojo"], ["a9", "B-7", "negro"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["A-15", "j19", "negro"], ["A+16", "j20", "rojo"], ["u1.SCL", "j21", "amarillo"], ["u1.SDA", "j22", "verde"]],
      sketch: `// Perilla sin fin leída por interrupciones, con un menú en pantalla
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int CLK_ = 2, DT = 3, BOTON = 4;
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);

// Fila: estado anterior. Columna: estado nuevo. Lo imposible vale 0
const int8_t TABLA[] = {0, -1, 1, 0,
                        1, 0, 0, -1,
                        -1, 0, 0, 1,
                        0, 1, -1, 0};
volatile long cuartos = 0;       // cuatro por clic
volatile byte previo = 3;

const char* NOMBRES[] = {"Brillo", "Volumen", "Tono"};
int valores[] = {50, 20, 70};
int elegido = 0;
bool editando = false;
long posicion = 0;
bool antesBoton = HIGH;

void girar() {                   // se llama en cada cambio de CLK o de DT
  previo = ((previo << 2) | (digitalRead(CLK_) << 1) | digitalRead(DT)) & 15;
  cuartos += TABLA[previo];
}

long leer() {                    // un long son 4 bytes: que nadie lo cambie a medias
  noInterrupts();
  long c = cuartos;
  interrupts();
  return (c + (c >= 0 ? 2 : -2)) / 4;
}

void dibujar() {
  pantalla.clearDisplay();
  for (int i = 0; i < 3; i++) {
    int y = 6 + i * 20;
    if (i == elegido) pantalla.drawRect(0, y - 5, 128, 18, SSD1306_WHITE);
    pantalla.setCursor(8, y);
    pantalla.print(NOMBRES[i]);
    pantalla.setCursor(84, y);
    pantalla.print(valores[i]);
    if (i == elegido && editando) pantalla.print(" <");
  }
  pantalla.display();
}

void setup() {
  pinMode(CLK_, INPUT);
  pinMode(DT, INPUT);
  pinMode(BOTON, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(CLK_), girar, CHANGE);
  attachInterrupt(digitalPinToInterrupt(DT), girar, CHANGE);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  dibujar();
}

void loop() {
  long ahora = leer();
  int pasos = ahora - posicion;
  posicion = ahora;
  bool boton = digitalRead(BOTON);
  bool toque = boton == LOW && antesBoton == HIGH;
  antesBoton = boton;

  if (toque) editando = !editando;
  if (pasos != 0) {
    if (editando) valores[elegido] = constrain(valores[elegido] + pasos, 0, 100);
    else elegido = constrain(elegido + pasos, 0, 2);
  }
  if (pasos != 0 || toque) dibujar();
  delay(20);
}
`,
      acciones: [{ t: "Apretar la perilla", dice: "Apretaste la perilla.", hace: (b) => { const p = b.parte("k1"); p.o.apretado = true; if (b.sucio) return; p.c.ajustar(p, b); b.en(b.t + 0.15, () => { p.o.apretado = false; if (p.w) { p.w.on = false; b.cambio(); } }); } }],
      dato: (b) => { const m = micro(b), s = b.parte("k1").s; return `La perilla va en el clic ${s.pos ?? 0}. El programa cuenta ${m.ver("posicion") ?? 0} y tiene elegido ${["Brillo", "Volumen", "Tono"][m.ver("elegido") || 0]}${m.ver("editando") ? ", editando" : ""}`; },
      mide(b) { const m = micro(b), { s } = b.parte("k1"); if (b.perT0 !== m.t0) { b.perT0 = m.t0; b.per0 = s.pos || 0; b.perAlto = 0; } if (!corre(b) || s.pos === undefined) return; if (!s.anda) sostiene(b, "cuenta", s.pos !== b.per0 && m.ver("posicion") === s.pos - b.per0, 0.1); else b.desde && (b.desde.cuenta = null); if (s.pos - b.per0 >= 5 && m.ver("posicion") === s.pos - b.per0) vio(b, "ida"); if (visto(b, "ida") && s.pos - b.per0 <= 2 && m.ver("posicion") === s.pos - b.per0) vio(b, "vuelta"); if (m.ver("editando") && b.parte("x1").s.on && b.parte("x1").s.px.some(Boolean)) vio(b, "entra"); },
      revision: [
        { t: "Cada clic de la perilla cuenta uno, aunque los contactos reboten", ve: (b) => visto(b, "cuenta"), d: (b) => `clic ${b.parte("k1").s.pos ?? 0}, cuenta ${micro(b).ver("posicion") ?? 0}` },
        { t: "También hacia atrás", ve: (b) => visto(b, "ida", "vuelta") },
        { t: "Al apretar, el menú entra a cambiar el valor elegido", ve: (b) => visto(b, "entra") },
      ],
      guion(b) { b.avanzar(120); b.mover("k1", 8); b.avanzar(300); b.mover("k1", 1); b.avanzar(300); if (b.parte("k1").puesta) this.acciones[0].hace(b); b.avanzar(400); },
      onda: { titulo: "Las dos señales, desfasadas un cuarto de vuelta", ventana: 0.06, rango: [0, 5.2], carriles: true, disparo: { nivel: 2.5, flanco: -1, antes: 0.1 }, canales: [{ t: "CLK", v: (b) => b.v("u1.2", "u1.GND") }, { t: "DT", v: (b) => b.v("u1.3", "u1.GND") }] },
      ideas: [
        "Dentro de la perilla hay dos contactos corridos un cuarto de paso. Según cuál cambia primero, se sabe hacia dónde gira.",
        "Leídos juntos dan cuatro estados. Solo se puede pasar de uno a su vecino. La tabla suma 1 o resta 1 en los cambios posibles y 0 en los demás.",
        "Un rebote va y vuelve entre dos estados vecinos: suma uno y resta uno. Se anula solo, sin esperar nada.",
        "Una interrupción detiene el programa apenas cambia el pin, atiende y vuelve. Las variables que comparten llevan volatile, para que se lean siempre de la memoria.",
        "El Uno copia un long de a un byte. Si la interrupción llegara a la mitad, se leería un número mezclado. Por eso leer() las detiene un instante. Ese caso es raro y aquí se explica, pero el simulador no lo reproduce.",
      ],
      prueba: [
        { t: "Lee la perilla por sondeo, mirándola una vez por vuelta de loop(). Gira rápido: se pierden clics.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  attachInterrupt(digitalPinToInterrupt(CLK_), girar, CHANGE);\n  attachInterrupt(digitalPinToInterrupt(DT), girar, CHANGE);\n", "").replace("void loop() {\n", "void loop() {\n  girar();\n")); } },
        { t: "Cruza CLK y DT. Cuenta igual, pero al revés.", hace: (b) => { ["u1.2", "u1.3"].forEach((q) => b.quitarCable(b.cables.find((w) => w.a === q))); return b.unir("u1.2", "a6", "verde") || b.unir("u1.3", "a5", "azul"); } },
      ],
    },
    {
      n: 39, id: "infrarrojo", t: "Mando infrarrojo", placa: 400,
      o: "Entiende lo que dice un control remoto, bit por bit, y úsalo para mandar luces.",
      partes: [["u1", "uno", {}], ["m1", "remoto", {}], ["q1", "irx", {}], ["d1", "led", { color: "rojo" }], ["r1", "resistencia", { ohm: 220 }], ["d2", "led", { color: "amarillo" }], ["r2", "resistencia", { ohm: 220 }], ["d3", "led", { color: "verde" }], ["r3", "resistencia", { ohm: 220 }]],
      montaje: { q1: "d5", d1: "d13 d14", r1: "a14 B-11", d2: "d19 d20", r2: "a20 B-16", d3: "d25 d26", r3: "a26 B-21" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["u1.2", "a5", "blanco"], ["a6", "B-5", "negro"], ["a7", "B+6", "rojo"], ["u1.5", "b13", "naranjo"], ["u1.6", "b19", "amarillo"], ["u1.7", "b25", "azul"]],
      sketch: `// Receptor del protocolo NEC, hecho a mano
const int RECEPTOR = 2;
const int LEDS[] = {5, 6, 7};

volatile unsigned long antes = 0;
volatile unsigned long trama = 0;
volatile int bits = 0;
volatile bool lista = false, repite = false;
byte ultima = 0;                    // última orden recibida
int buenas = 0, malas = 0;

// Cada bajada del receptor es el inicio de un destello. El tiempo entre dos dice todo
void destello() {
  unsigned long ahora = micros();
  unsigned long us = ahora - antes;
  antes = ahora;
  if (us > 12500 && us < 14500) { trama = 0; bits = 0; }        // 9 + 4,5 ms: comienza
  else if (us > 10500 && us < 12000) repite = true;             // 9 + 2,25 ms: sigue apretada
  else if (bits < 32 && us > 900 && us < 2600) {
    if (us > 1700) trama |= 1UL << bits;                        // pausa larga: un 1
    if (++bits == 32) lista = true;
  }
}

void mandar(byte orden) {
  if (orden == 0x0C) digitalWrite(LEDS[0], !digitalRead(LEDS[0]));   // tecla 1
  if (orden == 0x18) digitalWrite(LEDS[1], !digitalRead(LEDS[1]));   // tecla 2
  if (orden == 0x5E) digitalWrite(LEDS[2], !digitalRead(LEDS[2]));   // tecla 3
  if (orden == 0x16) for (int i = 0; i < 3; i++) digitalWrite(LEDS[i], LOW);   // tecla 0
}

void setup() {
  Serial.begin(9600);
  pinMode(RECEPTOR, INPUT);
  for (int i = 0; i < 3; i++) pinMode(LEDS[i], OUTPUT);
  attachInterrupt(digitalPinToInterrupt(RECEPTOR), destello, FALLING);
}

void loop() {
  if (repite) { repite = false; Serial.println("  ...sigue apretada"); }
  if (!lista) return;
  lista = false;
  byte orden = trama >> 16;
  byte control = trama >> 24;       // la misma orden, con los bits al revés
  if ((orden ^ control) != 0xFF) {
    malas++;
    Serial.println("Trama con error: se descarta");
    return;
  }
  buenas++;
  ultima = orden;
  Serial.print("Orden 0x");
  Serial.println(orden, HEX);
  mandar(orden);
}
`,
      acciones: [{ t: "Mandar una trama con un bit cambiado", dice: "Salió la tecla 1 con un bit dañado.", hace: (b) => { const r = b.parte("m1"); r.s.version = (r.s.version || 0) + 1; r.c.emite(b, 0x0c, 1 << 18); } }],
      dato: (b) => { const r = b.parte("m1"), u = micro(b).ver("ultima"); return r.s.ultima ? `Tecla ${r.s.ultima}, código 0x${r.c.CODIGOS[r.s.ultima].toString(16).toUpperCase().padStart(2, "0")}. La placa entendió 0x${(u || 0).toString(16).toUpperCase().padStart(2, "0")}` : ""; },
      mide(b) { const m = micro(b), r = b.parte("m1"), n = m.ver("buenas") || 0, id = r.s.ultima, on = ["d1", "d2", "d3"].map((q) => b.i(q) > 0.005); if (!corre(b)) return; if (n !== b.irAntes) { if (n > (b.irAntes || 0) && id !== undefined && m.ver("ultima") === r.c.CODIGOS[id]) vio(b, `k${id}`); b.irAntes = n; } on.forEach((v, i) => { if (v && visto(b, `k${i + 1}`)) vio(b, `luz${i}`); }); if (/sigue apretada/.test(m.monitor.texto)) vio(b, "repite"); if (m.ver("malas") > 0) vio(b, "error"); },
      revision: [
        { t: "La placa reconoce la tecla que aprietas", ve: (b) => r21(b).some((k) => visto(b, `k${k}`)), d: (b) => `${r21(b).filter((k) => visto(b, `k${k}`)).length} de 21 probadas` },
        { t: "Las teclas 1, 2 y 3 mandan cada una su LED", ve: (b) => visto(b, "luz0", "luz1", "luz2") },
        { t: "Al mantener una tecla, llega el código de repetición", ve: (b) => visto(b, "repite") },
        { t: "Una trama dañada se descarta", ve: (b) => visto(b, "error") },
      ],
      guion(b) { const m = b.parte("m1"), toca = (k, ms = 90) => { m.c.tecla(m, b, k, true); b.avanzar(ms); m.c.tecla(m, b, k, false); b.avanzar(130); }; b.avanzar(60); toca("1"); toca("2"); toca("3", 260); this.acciones[0].hace(b); b.avanzar(200); },
      onda: { titulo: "Osciloscopio: la trama en el receptor", ventana: 0.075, rango: [0, 5.2], disparo: { nivel: 2.5, flanco: -1, antes: 0.05 }, canales: [{ t: "Salida del receptor", v: (b) => b.v("u1.2", "u1.GND") }] },
      ideas: [
        "El control parpadea 38 000 veces por segundo mientras emite. El receptor solo ve esa frecuencia, y así no lo confunden el sol ni las lámparas. Su salida está invertida: baja cuando hay luz.",
        "En el protocolo NEC cada bit es un destello de 562 µs y una pausa. Si la pausa es corta es un 0; si dura el triple, es un 1.",
        "Una trama trae la dirección, la dirección al revés, la orden y la orden al revés. Si la orden y su inverso no calzan, algo se dañó en el camino y se descarta.",
        "Midiendo solo el tiempo entre una bajada y la siguiente se distinguen el inicio, los ceros, los unos y la repetición.",
      ],
      prueba: [
        { t: "Mantén apretada la tecla + y mira el monitor: después de la orden solo llega la señal de repetición.", hace: (b) => { const m = b.parte("m1"); b.avanzar(30); m.c.tecla(m, b, "+", true); b.en(b.t + 0.7, () => m.c.tecla(m, b, "+", false)); } },
        { t: "Quita la revisión del error. Una trama dañada puede mandar cualquier cosa.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if ((orden ^ control) != 0xFF)", "if (false)")); } },
      ],
    },
    {
      n: 40, id: "cerradura", t: "Cerradura con teclado y clave", placa: 400,
      o: "Haz una cerradura que recuerde su clave, se bloquee si fallas y nunca deje a nadie encerrado.",
      partes: [["u1", "uno", {}], ["k1", "teclado", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["f1", "fuente", { volt: 5, max: 2 }], ["m1", "servo", {}], ["m2", "puerta", { servo: "m1" }], ["r1", "resistencia", { ohm: 100 }], ["z1", "buzzer", {}], ["s1", "pulsador", { rotulo: "Abrir por dentro" }]],
      montaje: { r1: "c6 c10", z1: "d10 d14", s1: "e20" },
      cables: [["u1.5V", "l1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["f1.+", "m1.+", "rojo"], ["f1.-", "B-3", "negro"], ["m1.-", "B-4", "negro"], ["m1.S", "u1.9", "amarillo"], ["u1.10", "a6", "naranjo"], ["a14", "B-11", "negro"], ["u1.A0", "a20", "blanco"], ["a22", "B-18", "negro"], ["k1.F1", "u1.2", "azul"], ["k1.F2", "u1.3", "azul"], ["k1.F3", "u1.4", "azul"], ["k1.F4", "u1.5", "azul"], ["k1.C1", "u1.6", "violeta"], ["k1.C2", "u1.7", "violeta"], ["k1.C3", "u1.8", "violeta"], ["k1.C4", "u1.11", "violeta"]],
      sketch: CERRADURA,
      dato: (b) => { const { s } = b.parte("u1"), g = s.gasto ? Math.max(...s.gasto) : 0; return `Clave de fábrica: 1234 y #. Con la puerta abierta, A cambia la clave. Celda más escrita: ${g} de 100.000`; },
      mide(b) { const m = micro(b), abre = b.parte("m2").s.abre > 0.8, t = b.parte("l1").c.texto(b.parte("l1")).join("|"), { s } = b.parte("u1"); if (!corre(b)) return; const luz = b.parte("l1").s.lcd.luz; if (abre && !b.abria) { if (/^Abierto/.test(t)) (b.tocoBoton && b.t - b.tocoBoton < 1.5 ? vioDe(b, "boton") : vioDe(b, "clave")); } b.abria = abre; if (b.parte("s1").o.apretado) b.tocoBoton = b.t; if (/^Clave mala/.test(t) && luz && b.parte("z1").s.f > 200 && m.ver("largo") === 4) vioDe(b, "mala"); if (/^Bloqueada/.test(t)) { vioDe(b, "bloqueo"); if (b.bloqT0 !== undefined && b.bloqT0 !== m.t0) vioDe(b, "persiste"); b.bloqT0 = m.t0; } if (/^Clave nueva/.test(t)) vioDe(b, "nueva"); if (/^Clave guardada/.test(t) && s.eeprom && s.eeprom[1] === (m.ver("escrito") || [])[0]) vioDe(b, "guarda"); },
      revision: [
        { t: "Con la clave correcta el cerrojo abre", ve: (b) => deCerradura(b, "clave") },
        { t: "Con una mala no abre, y avisa en la pantalla y con sonido", ve: (b) => deCerradura(b, "mala") },
        { t: "Tres fallas seguidas la bloquean, y el bloqueo sigue después de reiniciar la placa", ve: (b) => deCerradura(b, "bloqueo", "persiste") },
        { t: "El botón interior abre siempre, también bloqueada", ve: (b) => deCerradura(b, "boton") },
        { t: "Con la puerta abierta, A cambia la clave y queda guardada en la EEPROM", ve: (b) => deCerradura(b, "nueva", "guarda") },
      ],
      guion(b) { const k = b.parte("k1"), escribe = (t) => [...t].forEach((c) => { k.c.tecla(k, b, c, true); b.avanzar(70); k.c.tecla(k, b, c, false); b.avanzar(70); }); b.avanzar(700); escribe("1234#"); b.avanzar(700); escribe("A"); b.avanzar(100); escribe("5678#"); b.avanzar(1400); for (let i = 0; i < 3; i++) { escribe("9999#"); b.avanzar(1600); } b.avanzar(500); micro(b).reiniciar(); b.avanzar(900); b.mover("s1", true); b.avanzar(200); b.mover("s1", false); b.avanzar(900); },
      ideas: [
        "El teclado une una fila con una columna. El programa baja las filas de a una y mira qué columna baja también: así lee 16 teclas con 8 pines.",
        "La EEPROM guarda la clave aunque se corte la luz. Cada celda aguanta unas 100 000 escrituras, y por eso update() escribe solo si el valor cambió.",
        "Si el bloqueo viviera en una variable, bastaría reiniciar para saltárselo. Guardado en la EEPROM, la espera parte de nuevo al encender.",
        "La comparación recorre siempre los cuatro dígitos. Si se detuviera en el primero malo, el tiempo de respuesta iría diciendo cuántos van bien.",
        "Una puerta tiene que poder abrirse desde adentro sin clave y sin luz. Aquí el botón manda sobre todo; en una puerta real, además, el cerrojo lleva una manilla mecánica.",
      ],
      prueba: [
        { t: "Abre con 1234, aprieta A y escribe una clave nueva terminada en #. Reinicia la placa y pruébala.", hace: (b) => { b.avanzar(700); const k = b.parte("k1"); [..."1234#"].forEach((c) => { k.c.tecla(k, b, c, true); b.avanzar(70); k.c.tecla(k, b, c, false); b.avanzar(70); }); } },
        { t: "Cambia update() por write() y mira crecer el desgaste con cada encendido.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/EEPROM\.update/g, "EEPROM.write")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica4;
