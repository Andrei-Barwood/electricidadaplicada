/* Laboratorio de electrónica, bloque 9: control, potencia y automatización. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica9 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const cerca = (v, meta, e) => Math.abs(v / meta - 1) <= e, fija = (b, c) => { (b.fijas = b.fijas || {})[c] = true; }, fijo = (b, ...l) => l.every((c) => b.fijas && b.fijas[c]);

  const MODOS81 = ["Todo o nada", "P", "PI", "PID", "Escalón", "Relé"], vivo81 = (b) => { const h = b.parte("h1").s; if (h.t === undefined) return b.l81 || []; const l = (b.l81 = b.l81 || []); if (!l.length || b.t / 60 - l[l.length - 1][0] > 0.1) { l.push([b.t / 60, h.t]); if (l.length > 600) l.splice(0, 200); } return l; };
  // Corre el mismo montaje y el mismo programa en una copia fría, en el modo pedido
  function ensayo81(b, modo, seg) { const c = b.copia(), h = c.parte("h1"), l = []; c.partes.forEach((p) => { p.s = {}; p.dano = null; }); h.o.aire = 0; c.rearmar(); c.micros[0].cargar(b.micros[0].codigo); c.avanzar(100); c.micros[0].serie.recibir(String(modo)); for (let t = 0; t <= seg; t += 3) { l.push([t / 60, h.s.t]); c.avanzar(3000); } return l; }
  // Ganancia, retardo y constante de tiempo, con los instantes en que cumple 28,3 % y 63,2 % del salto
  function planta81(l, amb) { const fin = l[l.length - 1][1] - amb, en = (f) => { const k = l.findIndex((x) => x[1] - amb >= f * fin), [a, z] = [l[k - 1], l[k]]; return 60 * (a[0] + ((f * fin + amb - a[1]) / (z[1] - a[1])) * (z[0] - a[0])); }, t1 = en(0.283), t2 = en(0.632), T = 1.5 * (t2 - t1), L = Math.max(1, t2 - T), K = fin / 0.5, kp = (1.2 * T) / (K * L); return { K, T, L, kp, ki: kp / (2 * L), kd: kp * 0.5 * L }; }
  function rele81(l) { const z = l.slice(Math.floor(l.length * 0.5)), v = z.map((x) => x[1]), a = (Math.max(...v) - Math.min(...v)) / 2, m = (Math.max(...v) + Math.min(...v)) / 2, c = []; z.forEach((x, i) => { if (i && z[i - 1][1] < m && x[1] >= m) c.push(x[0] * 60); }); const Tu = c.length > 1 ? (c[c.length - 1] - c[0]) / (c.length - 1) : 60, Ku = (4 * 0.5) / (Math.PI * a), kp = 0.6 * Ku; return { a, Tu, Ku, kp, ki: (2 * kp) / Tu, kd: (kp * Tu) / 8 }; }
  const TERMO = `// Control de temperatura: todo o nada, P, PI y PID
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int CALEFACTOR = 6, SENSOR = A0;
const unsigned long CADA = 1000;            // un cálculo por segundo, y una ventana de potencia por segundo
const float LIMITE = 80;                    // sobre esto el programa apaga, pase lo que pase

float Kp = 0.09, Ki = 0.0016, Kd = 0.9;     // salida de 0 a 1, por °C
float meta = 60, T = 20, salida = 0, integral = 0, antes = NAN, sube = 0;
byte modo = 3;                              // 0 todo o nada, 1 P, 2 PI, 3 PID, 4 escalón, 5 relé
unsigned long reloj = 0;
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);

float leer() {
  long suma = 0;
  for (int i = 0; i < 16; i++) suma += analogRead(SENSOR);
  float n = suma / 16.0, r = 10000 * n / (1023 - n);
  return 1 / (1 / 298.15 + log(r / 10000) / 3950) - 273.15;
}

void controlar() {
  float e = meta - T;
  if (isnan(antes)) antes = T;
  sube = 0.8 * sube + 0.2 * (T - antes);    // °C por segundo, suavizados
  antes = T;
  if (modo == 0) {                          // con 1 °C de margen, para no conmutar a cada rato
    if (e > 0.5) salida = 1;
    if (e < -0.5) salida = 0;
  } else if (modo == 4) {
    salida = 0.5;
  } else if (modo == 5) {
    salida = e > 0 ? 1 : 0;
  } else {
    float u = Kp * e + integral;
    if (modo == 3) u -= Kd * sube;          // derivada de la medida, no del error
    if (modo >= 2) {
      bool llena = (u > 1 && e > 0) || (u < 0 && e < 0);
      if (!llena) integral += Ki * e;
    }
    salida = constrain(u, 0, 1);
  }
  if (T > LIMITE && modo != 4) salida = 0;
}

void mostrar() {
  pantalla.clearDisplay();
  pantalla.setTextSize(2);
  pantalla.setCursor(0, 0);
  pantalla.print(T, 1);
  pantalla.print(" C");
  pantalla.setTextSize(1);
  pantalla.setCursor(0, 24);
  pantalla.print("Meta ");
  pantalla.print(meta, 0);
  pantalla.print("   modo ");
  pantalla.print(modo);
  pantalla.drawRect(0, 40, 128, 12, SSD1306_WHITE);
  pantalla.fillRect(2, 42, salida * 124, 8, SSD1306_WHITE);
  pantalla.display();
}

void setup() {
  Serial.begin(9600);
  pinMode(CALEFACTOR, OUTPUT);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
}

void loop() {
  if (Serial.available()) {                 // un número del 0 al 5 cambia de modo
    int c = Serial.read();
    if (c >= '0' && c <= '5') { modo = c - '0'; integral = 0; }
  }
  unsigned long t = millis();
  if (t - reloj >= CADA) {
    reloj += CADA;
    T = leer();
    controlar();
    mostrar();
  }
  digitalWrite(CALEFACTOR, t - reloj < salida * CADA);                // prendido una fracción de cada segundo
  delay(10);
}
`;

  const VELOCIDAD = `// Velocidad constante: prealimentación más PI, con un lazo cada 10 ms
const int PWM = 9, AIN1 = 7, AIN2 = 8, CANAL_A = 2, CANAL_B = 3;
const float PULSOS = 11 * 34;               // por vuelta de la rueda
const float VOLTS = 12, OHMS = 6;           // fuente, y resistencia del motor
const float VOLT_POR_RPM = 0.0659;          // lo que genera el motor por cada rpm de la rueda
const float I_MAX = 1.2;                    // amperes permitidos
const float Kp = 0.008, Ki = 0.1;           // salida de 0 a 1, por rpm

volatile long cuenta = 0;
volatile unsigned long ultimo = 0;          // cuándo llegó el último pulso, en us
volatile bool toca = false;
float consigna = 0, rpm = 0, porConteo = 0, integral = 0;
long vueltas = 0;

void pulso() {
  ultimo = micros();
  if (digitalRead(CANAL_B)) cuenta--;
  else cuenta++;
}

ISR(TIMER2_COMPA_vect) { toca = true; }     // cada 10 ms

void medir() {
  static long cAntes = 0;
  static unsigned long tAntes = 0;
  noInterrupts();                           // las dos se copian juntas
  long c = cuenta;
  unsigned long t = ultimo;
  interrupts();
  long n = c - cAntes;
  porConteo = n * 6000.0 / PULSOS;
  if (n != 0) {
    rpm = n * 60e6 / PULSOS / (t - tAntes); // tantos pulsos, entre el último de antes y el de ahora
    cAntes = c;
    tAntes = t;
  } else if (micros() - t > 80000) {
    rpm = 0;                                // hace rato que no llega ninguno: está detenido
    tAntes = micros();
  }
}

void setup() {
  pinMode(AIN1, OUTPUT);
  pinMode(AIN2, OUTPUT);
  pinMode(PWM, OUTPUT);
  digitalWrite(AIN1, HIGH);
  digitalWrite(AIN2, LOW);
  attachInterrupt(digitalPinToInterrupt(CANAL_A), pulso, RISING);
  TCCR1A = bit(COM1A1) | bit(WGM11);        // PWM de 20 kHz en el pin 9: no se oye
  TCCR1B = bit(WGM13) | bit(WGM12) | bit(CS10);
  ICR1 = 799;
  OCR1A = 0;
  TCCR2A = bit(WGM21);                      // 16 MHz / 1024 / 156 = 100 por segundo
  TCCR2B = bit(CS22) | bit(CS21) | bit(CS20);
  OCR2A = 155;
  TIMSK2 = bit(OCIE2A);
}

void loop() {
  if (!toca) return;
  toca = false;
  vueltas++;
  consigna = analogRead(A0) * 140.0 / 1023;
  medir();
  float e = consigna - rpm;
  float adelanto = consigna * VOLT_POR_RPM / VOLTS;                   // lo que hace falta sin carga
  float u = adelanto + Kp * e + integral;
  float tope = min(1, (rpm * VOLT_POR_RPM + I_MAX * OHMS) / VOLTS);   // con esto no pasa de I_MAX
  if ((u < tope || e < 0) && (u > 0 || e > 0)) integral += Ki * e * 0.01;
  u = constrain(u, 0, tope);
  if (consigna < 5) { u = 0; integral = 0; }
  OCR1A = u * 799;
}
`;

  const neta83 = (b) => { const { s } = b.parte("k1"); return (s.eSigue * (1 - s.eServo / b.parte("b1").s.mWh)) / s.eFijo - 1; }, traza83 = (b) => { const { s, c } = b.parte("k1"), l = (b.l83 = b.l83 || []), h = c.hora(b); if (s.G !== undefined && (!l.length || h - l[l.length - 1][0] > 0.05) && h < 20) l.push([h, s.G, s.Gf]); return l; };
  const SEGUIDOR = `// Seguidor de dos ejes: LDR con sol, cálculo con nubes, y panel tendido con viento
#include <Wire.h>
#include <Servo.h>
#include <Adafruit_INA219.h>

const float LATITUD = -33.45;               // Santiago
const int DIA = 105;                        // día del año: 15 de abril
const float HORA = 6;                       // hora solar al encender
const int VIENTO = 4;
const int ZONA = 9;                         // diferencia que no vale la pena corregir
const int CON_SOL = 862;                    // brillo que solo se alcanza con sol directo

Servo azimut, elevacion;                    // azimut: 0 este, 90 norte, 180 oeste. elevación: 90 es horizontal
Adafruit_INA219 medidor;
int az = 0, el = 90, brillo = 0, estado = 0;                          // 0 espera, 1 LDR, 2 cálculo, 3 viento
int vert = 0, hori = 0;
float energia = 0;                          // mWh que recibió la batería
unsigned long ajuste = 0, medida = 0;

void soltar() { azimut.detach(); elevacion.detach(); }

void ir(int a, int e, int espera) {
  az = constrain(a, 0, 180);
  el = constrain(e, 5, 90);
  if (!azimut.attached()) { azimut.attach(9); elevacion.attach(10); }
  azimut.write(az);
  elevacion.write(el);
  delay(espera);
}

void mirar() {
  int ai = analogRead(A0), ad = analogRead(A1), bi = analogRead(A2), bd = analogRead(A3);
  brillo = (ai + ad + bi + bd) / 4;
  vert = (ai + ad) / 2 - (bi + bd) / 2;
  hori = (ad + bd) / 2 - (ai + bi) / 2;     // la derecha es hacia donde crece el azimut
}

bool calcular(int &a, int &e) {             // dónde está el sol a esta hora. false si es de noche
  float hora = HORA + millis() / 3600000.0;
  float d = radians(23.45 * sin(radians(360.0 * (284 + DIA) / 365)));
  float f = radians(LATITUD), w = radians((hora - 12) * 15);
  float este = -cos(d) * sin(w);
  float norte = cos(f) * sin(d) - sin(f) * cos(d) * cos(w);
  float arriba = sin(f) * sin(d) + cos(f) * cos(d) * cos(w);
  if (arriba < 0) return false;
  a = degrees(atan2(norte, este));
  e = degrees(asin(arriba));
  if (a < -90) a += 360;
  return true;
}

void ajustar() {
  int a, e;
  if (!calcular(a, e)) {                    // de noche espera mirando al este
    if (estado != 0 || az != 0) ir(0, 45, 900);
    estado = 0;
    soltar();
    return;
  }
  if (abs(a - az) > 6 || abs(e - el) > 6) ir(a, e, 600);              // primero, cerca
  mirar();
  if (brillo > CON_SOL) {                   // hay sol: las LDR afinan
    estado = 1;
    for (int k = 0; k < 30; k++) {
      mirar();
      int da = abs(hori) < ZONA ? 0 : hori > 0 ? 1 : -1;
      int de = abs(vert) < ZONA ? 0 : vert > 0 ? 1 : -1;
      if (!da && !de) break;
      ir(az + da, el + de, 60);
    }
  } else {
    estado = 2;
    ir(a, e, 300);
  }
  soltar();                                 // sin pulsos los servos casi no gastan
}

void setup() {
  Serial.begin(9600);
  pinMode(VIENTO, INPUT_PULLUP);
  medidor.begin();
  ajustar();
}

void loop() {
  unsigned long t = millis();
  float mW = medidor.getBusVoltage_V() * medidor.getCurrent_mA();
  energia += mW * (t - medida) / 3600000.0;
  medida = t;
  if (digitalRead(VIENTO) == LOW) {         // tendido ofrece menos resistencia
    if (estado != 3) { ir(az, 90, 900); soltar(); }
    estado = 3;
    ajuste = t;
  } else if (estado == 3 ? t - ajuste > 30000 : t - ajuste > 120000) {
    ajuste = t;
    if (estado == 3) estado = 2;
    ajustar();
  }
  delay(1000);
}
`;

  const EQUILIBRIO = `// Robot en dos ruedas: MPU6050, filtro complementario y dos lazos
#include <Wire.h>

const int MPU = 0x68, PWM = 9, AIN1 = 7, AIN2 = 8, CANAL_A = 2, CANAL_B = 3;
const unsigned long CADA = 5000;            // us entre vueltas del lazo
const float KP = 45, KD = 2;                // volts por radián, y por radián por segundo
const float KX = 0.3, KV = 0.45;            // cuánto inclinarse por metro corrido, y por m/s
const float BATERIA = 7.4, ZONA = 0.45;     // volts
const float PASO = 2 * PI * 0.033 / (11 * 30);      // metros por pulso del encoder

volatile long cuenta = 0;
float angulo = 0, angAcc = 0, angGiro = 0, kalman = 0, giro = 0;      // grados
float sesgo = 0, x = 0, v = 0;
float kSesgo = 0, P00 = 1, P01 = 0, P10 = 0, P11 = 1;                 // memoria de Kalman
unsigned long reloj = 0;

void pulso() {
  if (digitalRead(CANAL_B)) cuenta--;
  else cuenta++;
}

int dos() { int a = Wire.read() << 8; return a | Wire.read(); }

void leer(float &acc, float &g) {
  Wire.beginTransmission(MPU);
  Wire.write(0x3B);
  Wire.endTransmission(false);
  Wire.requestFrom(MPU, 14);
  float ax = dos();
  dos();
  float az = dos();
  dos();
  dos();
  g = dos() / 131.0;                        // grados por segundo
  dos();
  acc = atan2(-ax, az) * RAD_TO_DEG;        // de dónde viene la gravedad
}

float filtroKalman(float acc, float g, float dt) {
  const float Q_ANG = 0.001, Q_SESGO = 0.003, R = 0.8;                // cuánto se duda de cada cosa
  kalman += dt * (g - kSesgo);              // primero predice con el giróscopo
  P00 += dt * (dt * P11 - P01 - P10 + Q_ANG);
  P01 -= dt * P11;
  P10 -= dt * P11;
  P11 += Q_SESGO * dt;
  float s = P00 + R, k0 = P00 / s, k1 = P10 / s, e = acc - kalman;
  kalman += k0 * e;                         // y corrige con el acelerómetro
  kSesgo += k1 * e;
  float a = P00, b = P01;
  P00 -= k0 * a;
  P01 -= k0 * b;
  P10 -= k1 * a;
  P11 -= k1 * b;
  return kalman;
}

void motores(float volts) {
  if (volts > 0) volts += ZONA * min(1, volts / 0.2);                 // salta la zona muerta sin dar golpes
  else volts -= ZONA * min(1, -volts / 0.2);
  digitalWrite(AIN1, volts > 0);
  digitalWrite(AIN2, volts < 0);
  OCR1A = min(799, fabs(volts) / BATERIA * 799);
}

void setup() {
  pinMode(PWM, OUTPUT);
  pinMode(AIN1, OUTPUT);
  pinMode(AIN2, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(CANAL_A), pulso, RISING);
  TCCR1A = bit(COM1A1) | bit(WGM11);        // 20 kHz en el pin 9
  TCCR1B = bit(WGM13) | bit(WGM12) | bit(CS10);
  ICR1 = 799;
  OCR1A = 0;
  Wire.begin();
  Wire.setClock(400000);
  Wire.beginTransmission(MPU);
  Wire.write(0x6B);                         // despierta: parte dormido
  Wire.write(0);
  Wire.endTransmission();
  delay(50);
  float acc, g, sumaA = 0, sumaG = 0;       // quieto, mide el sesgo del giróscopo
  for (int i = 0; i < 200; i++) { leer(acc, g); sumaA += acc; sumaG += g; delay(4); }
  sesgo = sumaG / 200;
  angulo = angGiro = kalman = sumaA / 200;
  kSesgo = sesgo;
  reloj = micros();
}

void loop() {
  while (micros() - reloj < CADA) {}
  reloj += CADA;
  const float dt = CADA / 1000000.0;
  float g;
  leer(angAcc, g);
  giro = g - sesgo;
  angGiro += giro * dt;                     // solo giróscopo: se va corriendo
  angulo = 0.995 * (angulo + giro * dt) + 0.005 * angAcc;
  filtroKalman(angAcc, g, dt);

  static long antes = 0;
  noInterrupts();
  long c = cuenta;
  interrupts();
  float th = angulo * DEG_TO_RAD;
  x = c * PASO + 0.033 * th;                // el encoder mide respecto del cuerpo, que también gira
  v += 0.12 * ((c - antes) * PASO / dt - v);
  antes = c;

  float pide = constrain(-(KX * x + KV * v), -0.12, 0.12);            // lazo de afuera
  float volts = KP * (th - pide) + KD * giro * DEG_TO_RAD;            // lazo de adentro
  if (fabs(angulo) > 40) volts = 0;         // ya se cayó: no quema los motores
  motores(constrain(volts, -7, 7));
}
`;

  // La conmutación detallada se recalcula solo cuando cambia el punto de trabajo
  function lento85(b) { const p = b.parte("k1"); if (!p.m || !p.s.on || p.m.v < 0.5) return b.len85 || (b.len85 = { k: "", pts: [] }); const k = `${(p.s.D || 0).toFixed(3)}|${p.m.i.toFixed(2)}`; if (!b.len85 || b.len85.k !== k) b.len85 = { k, ...p.c.conmuta(p) }; return b.len85; }
  const formula85 = (b) => { const { s, m, c } = b.parte("k1"); return ((m.vin - m.v) * (s.D - c.MUERTO * c.F)) / (c.L * c.F); };
  const BUCK = `// Fuente de 12 a 5 V: PWM de 62,5 kHz y lazo PI cada milisegundo
#include <Wire.h>
#include <Adafruit_INA219.h>

const int PWM = 9, HABILITA = 8, SALIDA = A0;
const float META = 5.0, ENTRADA = 12.0;
const float SUAVE = 0.06;                   // segundos en llegar a la tensión final
const float KP = 0.012, KI = 7;             // ciclo por volt, y por volt y segundo
const float MAXIMO = 0.85;                  // nunca 100 %: el excitador necesita recargarse

Adafruit_INA219 medidor;
volatile bool toca = false;
float salida = 0, meta = 0, integral = 0, corriente = 0;
int vueltas = 0;

ISR(TIMER2_COMPA_vect) { toca = true; }     // cada 1 ms

void setup() {
  pinMode(PWM, OUTPUT);
  pinMode(HABILITA, OUTPUT);
  digitalWrite(HABILITA, LOW);
  medidor.begin();
  TCCR1A = bit(COM1A1) | bit(WGM11);
  TCCR1B = bit(WGM13) | bit(WGM12) | bit(CS10);
  ICR1 = 255;                               // 16 MHz / 256 = 62,5 kHz
  OCR1A = 0;
  TCCR2A = bit(WGM21);
  TCCR2B = bit(CS22);                       // 16 MHz / 64 / 250 = 1 kHz
  OCR2A = 249;
  TIMSK2 = bit(OCIE2A);
  digitalWrite(HABILITA, HIGH);
}

void loop() {
  if (!toca) return;
  toca = false;
  long suma = 0;
  for (int i = 0; i < 4; i++) suma += analogRead(SALIDA);
  salida = suma / 4.0 * 5 / 1024 * 2;       // el divisor la parte en dos

  meta = min(META, meta + META * 0.001 / SUAVE);
  float e = meta - salida;
  float u = meta / ENTRADA + KP * e + integral;
  if ((u < MAXIMO || e < 0) && (u > 0 || e > 0)) integral += KI * e * 0.001;
  u = constrain(u, 0, MAXIMO);
  OCR1A = u * 256;

  if (++vueltas % 50 == 0) corriente = medidor.getCurrent_mA() / 1000;
}
`;

  const potencia86 = (b) => { const { m } = b.parte("g1"); return m ? m.v * m.i : 0; };
  // Lo más que un buck puede sacar: el panel tiene que quedar sobre la tensión de la batería
  const piso86 = (b) => { const { m } = b.parte("b1"); return ((m ? m.v : 12.5) + 0.3) / 0.918; };
  function alcance86(b) { const p = b.parte("g1"); if (!p.C) return 0; const v0 = piso86(b); return p.c.exacto(p).l.reduce((a, [v, i]) => (v >= v0 ? Math.max(a, v * i) : a), 0); }
  // El día completo, con la curva exacta del panel cada media hora. El controlador PWM deja al panel a la tensión de la batería
  function dia86(b, aire = 15) { const p = b.parte("g1"), { c } = p; let mppt = 0, pwm = 0; for (let h = 7; h <= 18; h += 0.5) { const luz = Math.max(0, Math.sin(((h - 6.5) / 12) * Math.PI)), q = { C: p.C, s: {}, o: { watts: 20, sol: Math.round(950 * luz), temp: aire + 30 * luz, sombra: 0 } }; if (q.o.sol < 20) continue; const e = c.exacto(q), k = e.l.findIndex(([v]) => v >= 13.4); mppt += 0.5 * e.pmp * 0.97 * 0.95; pwm += 0.5 * 13 * (k > 0 ? e.l[k][1] : 0); } return { mppt, pwm }; }
  const MPPT = `// Cargador solar: busca la máxima potencia y carga en tres etapas
#include <Wire.h>
#include <Adafruit_INA219.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int PWM = 9, HABILITA = 8;
const float ABSORCION = 14.4, FLOTACION = 13.6;     // los da el fabricante de la batería
const float COLA = 0.25;                    // amperes: con menos que esto, ya está llena
const float I_MAX = 2.5;                    // amperes hacia la batería
const int PASO = 1;                         // cuentas de 256
const int MINIMO = 160, MAXIMO = 243;       // ciclo: nunca 100 %
const unsigned long BARRE_CADA = 30000;     // ms entre recorridos completos

Adafruit_INA219 panel(0x40), bateria(0x41);
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
int ciclo = 180, sentido = -1;
int etapa = 3;                              // 0 máxima potencia, 1 absorción, 2 flotación, 3 noche
float vPan = 0, iPan = 0, pPan = 0, antes = 0, vBat = 0, iBat = 0, vAntes = 99;
unsigned long barrido = 0, dibujo = 0, llena = 0;

void poner(int c) {
  ciclo = constrain(c, MINIMO, MAXIMO);
  OCR1A = ciclo;
}

void caminar(int hasta) {                   // sin saltos: de golpe, la batería empuja corriente hacia el panel
  while (ciclo != hasta) {
    poner(ciclo + constrain(hasta - ciclo, -2, 2));
    delay(1);
  }
}

void medir() {
  vPan = panel.getBusVoltage_V();
  iPan = panel.getCurrent_mA() / 1000;
  vBat = bateria.getBusVoltage_V();
  iBat = bateria.getCurrent_mA() / 1000;
  pPan = vPan * iPan;
}

void soltar() {                             // desconecta la etapa
  digitalWrite(HABILITA, LOW);
}

void barrer() {                             // recorre todo y se queda en la cima más alta
  float mejor = 0;
  int donde = ciclo;
  caminar(MINIMO);                          // desde abajo: la batería sube de a poco
  for (int c = MINIMO; c <= MAXIMO; c += 3) {
    caminar(c);
    delay(8);
    medir();
    if (vBat > ABSORCION) break;
    if (pPan > mejor) { mejor = pPan; donde = c; }
  }
  caminar(donde);
  delay(12);
  medir();
  antes = pPan;
  barrido = millis();
}

void seguir() {                             // perturbar y observar
  if (pPan < antes) sentido = -sentido;
  antes = pPan;
  poner(ciclo + sentido * PASO);
  if (iBat > I_MAX) poner(ciclo - 2);
}

void sostener(float meta) {                 // tensión constante: el ciclo sube o baja de a uno
  float e = meta - vBat;
  if (e > 0.02) poner(ciclo + 1);
  if (e < -0.02) poner(ciclo - (e < -0.2 ? 3 : 1));
}

void mostrar() {
  const char* NOMBRE[] = {"Maxima", "Absorcion", "Flotacion", "Noche"};
  pantalla.clearDisplay();
  pantalla.setCursor(0, 0);
  pantalla.print(NOMBRE[etapa]);
  pantalla.setCursor(0, 16);
  pantalla.print("Panel  ");
  pantalla.print(vPan, 1);
  pantalla.print(" V ");
  pantalla.print(pPan, 1);
  pantalla.print(" W");
  pantalla.setCursor(0, 30);
  pantalla.print("Bater. ");
  pantalla.print(vBat, 1);
  pantalla.print(" V ");
  pantalla.print(iBat, 2);
  pantalla.print(" A");
  pantalla.drawRect(0, 48, 128, 10, SSD1306_WHITE);
  pantalla.fillRect(2, 50, constrain(pPan / 20 * 124, 0, 124), 6, SSD1306_WHITE);
  pantalla.display();
}

void setup() {
  pinMode(PWM, OUTPUT);
  pinMode(HABILITA, OUTPUT);
  soltar();
  panel.begin();
  bateria.begin();
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  TCCR1A = bit(COM1A1) | bit(WGM11);        // 62,5 kHz en el pin 9
  TCCR1B = bit(WGM13) | bit(WGM12) | bit(CS10);
  ICR1 = 255;
  poner(MINIMO);
}

void loop() {
  medir();
  // Suelto, el panel sube a su tensión abierta. Andando manda la corriente: de noche, los MOSFET sostienen esa tensión desde la batería
  // Y recién suelto, el condensador sigue cargado: si la tensión viene cayendo, no es el sol
  bool haySol = etapa == 3 ? vPan > vBat + 3 && vPan > vAntes - 0.05 : iPan > 0.01;
  vAntes = vPan;
  if (!haySol) {
    if (etapa != 3) { soltar(); etapa = 3; vAntes = 99; }
    if (millis() - dibujo > 1000) { mostrar(); dibujo = millis(); }
    delay(100);
    return;
  }
  if (etapa == 3) {                         // amaneció
    etapa = 0;
    poner(MINIMO);
    digitalWrite(HABILITA, HIGH);
    barrer();
  }
  if (vBat > 15) soltar();                  // protección: algo anda mal
  if (etapa == 0 && vBat >= ABSORCION) etapa = 1;
  if (etapa == 1) {
    if (iBat > COLA || vBat < ABSORCION - 0.3) llena = millis();
    if (millis() - llena > 1500) etapa = 2;                           // la corriente bajó sola
  }
  if (etapa == 2 && vBat < 12.8) etapa = 0;

  if (etapa == 0) {
    if (millis() - barrido > BARRE_CADA) barrer();
    else seguir();
  } else {
    sostener(etapa == 1 ? ABSORCION : FLOTACION);
  }
  if (millis() - dibujo > 500) { mostrar(); dibujo = millis(); }
  delay(12);
}
`;

  const INVERSOR = `// Inversor: una senoide de 50 Hz hecha con pulsos
const int PIN_A = 9, PIN_B = 10, HABILITA = 8;
const int TOPE = 800;                       // sube y baja: 16 MHz / (2 x 800) = 10 kHz
const int PASOS = 200;                      // 10 kHz / 50 Hz
const float INDICE = 0.92;                  // cuánto del máximo se usa

int seno[PASOS];
volatile int paso = 0;
volatile bool unipolar = true;

ISR(TIMER1_OVF_vect) {                      // una vez por pulso, con la cuenta en cero
  if (++paso >= PASOS) paso = 0;
  int x = seno[paso];
  OCR1A = TOPE / 2 + x;
  OCR1B = unipolar ? TOPE / 2 - x : TOPE / 2 + x;
}

void modo(bool uni) {
  unipolar = uni;                           // en bipolar, el pin B es el inverso exacto de A
  TCCR1A = bit(COM1A1) | bit(COM1B1) | bit(WGM11) | (uni ? 0 : bit(COM1B0));
}

void setup() {
  Serial.begin(9600);
  pinMode(PIN_A, OUTPUT);
  pinMode(PIN_B, OUTPUT);
  pinMode(HABILITA, OUTPUT);
  for (int i = 0; i < PASOS; i++) {
    int x = INDICE * TOPE / 2 * sin(2 * PI * i / PASOS);
    seno[i] = constrain(x, -TOPE / 2 + 10, TOPE / 2 - 10);              // el de abajo siempre conduce un poco
  }
  ICR1 = TOPE;
  OCR1A = OCR1B = TOPE / 2;
  modo(true);
  TCCR1B = bit(WGM13) | bit(CS10);          // fase correcta: el pulso queda centrado
  TIMSK1 = bit(TOIE1);
  digitalWrite(HABILITA, HIGH);
  Serial.println("u: unipolar   b: bipolar");
}

void loop() {
  if (!Serial.available()) return;
  char c = Serial.read();
  if (c == 'u') modo(true);
  if (c == 'b') modo(false);
}
`;
  // Análisis de un ciclo completo: el valor medio en cada una de 2048 ranuras, su espectro y la distorsión total
  const N87 = 2048, T87 = 0.02;
  function mira87(b, dt) {
    const t1 = b.t, t0 = t1 - dt, w = T87 / N87, v = [["k1.A", "k1.B"], ["a9", "a14"]].map(([x, y]) => b.v(x, y) ?? 0), a = b.a87 || (b.a87 = { k: Math.floor(t0 / w + 1e-6), v, l: null }), c = b.parte("c1"), k = b.parte("k1");
    for (let t = t0; t < t1 - 1e-12; ) {
      if (!a.l || a.k >= (a.n + 1) * N87) { const uni = micro(b).ver("unipolar"), n = Math.floor(a.k / N87); if (a.l && a.sano && uni === a.uni) b.r87 = { n: a.n, de: a.l.map((x) => cuenta87(x)), modo: uni, i: a.i, cruz: a.cruz }; Object.assign(a, { sano: a.k === n * N87, n, uni, l: [new Float64Array(N87), new Float64Array(N87)], i: 0, cruz: 0 }); }
      const f = Math.min(t1, (a.k + 1) * w), d = f - t, q = a.k - a.n * N87; a.l[0][q] += (v[0] * d) / w; a.l[1][q] += ((a.v[1] + ((v[1] - a.v[1]) * ((t + f) / 2 - t0)) / dt) * d) / w; if (f >= (a.k + 1) * w - 1e-12) a.k++; t = f;
    }
    a.v = v; if (c.m) a.i = Math.max(a.i, Math.abs(c.m.i)); a.cruz = Math.max(a.cruz, k.s.cruz || 0);
  }
  function cuenta87(x) { const re = Float64Array.from(x), im = new Float64Array(N87); fft87(re, im); const h = []; for (let k = 0; k < N87 / 2; k++) { const s = k ? Math.sin((Math.PI * k) / N87) / ((Math.PI * k) / N87) : 1; h.push(((k ? Math.SQRT2 : 1) * Math.hypot(re[k], im[k])) / N87 / s); } let suma = 0; for (let k = 2; k < h.length; k++) suma += h[k] ** 2; return { h, v1: h[1], thd: h[1] > 0.1 ? Math.sqrt(suma) / h[1] : null, cc: h[0], rms: Math.sqrt(suma + h[1] ** 2 + h[0] ** 2) }; }
  function fft87(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let m = n >> 1; for (; j & m; m >>= 1) j ^= m; j ^= m; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const g = (-2 * Math.PI) / l; for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(g * k), s = Math.sin(g * k), u = i + k, w = u + l / 2, x = re[w] * c - im[w] * s, y = re[w] * s + im[w] * c; re[w] = re[u] - x; im[w] = im[u] - y; re[u] += x; im[u] += y; } } }

  function manda88(b, c) { [...`${c}\n`].forEach((x) => micro(b).serie.recibir(x)); }
  // Lo que el programa cree del eje, contra lo que de verdad ocurre
  const error88 = (b) => { const m = micro(b), { s, c } = b.parte("k1"); return s.th === undefined || !m.it ? 0 : ((m.ver("meta") || 0) - (m.ver("angulo") || 0) + ((m.ver("angulo") || 0) - s.th - c.IMAN - 2 * Math.PI * Math.round(((m.ver("angulo") || 0) - s.th - c.IMAN) / (2 * Math.PI)))) * 57.3; };
  function desfase88(b) { const m = micro(b), { s, c } = b.parte("k1"), cero = m.ver("cero"); if (!cero || s.th === undefined) return null; const q = m.ver("sentido"), g = Math.PI * 2, orden = ["U", "V", "W"].map((k) => [1, 2, 3].findIndex((i) => b.red(`h1.OUT${i}`) === b.red(`k1.${k}`))), giro = (orden[1] - orden[0] + 3) % 3 === 1 ? 1 : -1; if (giro !== q || orden.includes(-1)) return 180; const d = q * (7 * c.IMAN + (g / 3) * orden.indexOf(0)) - cero; return ((d - g * Math.round(d / g)) * 180) / Math.PI; }
  function mide88(b, dt) {
    const m = micro(b), k = b.parte("k1"), { s } = k; if (b.ini88 !== m.t0) { b.ini88 = m.t0; b.rizo88 = {}; b.q88 = null; b.g88 = null; b.par88 = {}; } if (!corre(b) || !s.is || !m.ver("antes")) return; const q = m.ver("modo"), modo = typeof q === "number" ? String.fromCharCode(q) : q, seis = m.ver("seisPasos"), fuera = m.ver("corre") || 0, meta = m.ver("meta") || 0, d = desfase88(b); if (d !== null && Math.abs(d) < 8) fija(b, "cero");
    if (modo === "P" && s.dedo === undefined) { const mal = Math.abs(error88(b)) > 1; if (mal) b.mal88 = b.t; if (b.t - (b.mal88 ?? b.t) > 0.3) { fija(b, "quieto"); if (b.g88 && b.t > s.golpe.hasta + 0.1) { fija(b, "vuelve"); b.g88 = null; } } if (s.golpe && b.t < s.golpe.hasta) b.g88 = true; }
    if (s.sujeto && modo === "T" && !seis) { const c = `${meta}|${fuera.toFixed(2)}`; if (b.c88 !== c) { b.c88 = c; b.tc88 = b.t; } if (b.t - b.tc88 > 0.05) { b.par88[Math.abs(fuera) < 0.02 ? "justo" : Math.abs(Math.abs(fuera) - Math.PI / 4) < 0.02 ? "corrido" : "otro"] = [meta, Math.abs(s.par)]; const { justo: a, corrido: z } = b.par88; if (a && z && a[0] === z[0] && a[1] > 0.004 && cerca(z[1] / a[1], Math.SQRT1_2, 0.13)) fija(b, "cuadra"); } } else b.c88 = "";
    const v = `${modo}|${meta}|${seis}|${k.o.freno}|${fuera}`; if (modo !== "V" || Math.abs(meta) < 0.5 || Math.abs(fuera) > 0.02 || s.dedo !== undefined || s.sujeto) { b.q88 = null; return; } if (!b.q88 || b.q88.v !== v) b.q88 = { v, t: b.t, a: 0, a2: 0, n: 0 }; const r = b.q88; if (b.t - r.t < 0.7 || dt <= 0) return; r.n += dt; r.a += s.par * dt; r.a2 += s.par * s.par * dt; if (r.n > 0.9) { const media = r.a / r.n; if (cerca(s.w, meta, 0.25) && Math.abs(media) > 0.004) { b.rizo88[seis ? "seis" : "foc"] = { media: Math.abs(media), rizo: (2 * Math.SQRT2 * Math.sqrt(Math.max(0, r.a2 / r.n - media * media))) / Math.abs(media) }; const { foc, seis: x } = b.rizo88; if (foc && x && foc.rizo < x.rizo * 0.75) fija(b, "rizado"); } b.q88 = { v, t: b.t - 0.7, a: 0, a2: 0, n: 0 }; }
  }
  const VECTORIAL = `// Control vectorial de un motor sin escobillas, con sensor magnético
#include <Wire.h>

const int U = 9, V = 10, W = 11, HABILITA = 8, SENSOR = 0x36;
const int PARES = 7;                        // pares de polos del motor
const float VM = 12, LIMITE = 5;            // volts
const float VUELTA = 2 * PI, SEXTO = PI / 3;

float angulo = 0, velocidad = 0;            // del eje, en radianes y rad/s
float cero = 0;                             // desfase entre el sensor y el imán
int sentido = 1;                            // depende de cómo se conectaron las fases
long vueltas = 0;
int crudo = 0;
char modo = 'P';                            // T torque, V velocidad, P posición, H topes virtuales
float meta = 0, integral = 0, corre = 0;
bool seisPasos = false;
unsigned long antes = 0;

int leerSensor() {
  Wire.beginTransmission(SENSOR);
  Wire.write(0x0E);
  Wire.endTransmission(false);
  Wire.requestFrom(SENSOR, 2);
  int a = Wire.read() << 8;
  return (a | Wire.read()) & 4095;
}

void medir(float dt) {
  int nuevo = leerSensor();
  if (nuevo - crudo > 2048) vueltas--;      // pasó por cero
  if (nuevo - crudo < -2048) vueltas++;
  crudo = nuevo;
  float a = (vueltas + crudo / 4096.0) * VUELTA;
  if (dt > 0) velocidad += dt / (dt + 0.005) * ((a - angulo) / dt - velocidad);
  angulo = a;
}

// Del marco que gira con el imán (d, q) a las tres fases
void campo(float ud, float uq, float el) {
  float s = sin(el), c = cos(el);
  float a = ud * c - uq * s;                // Park al revés: de girar a estar quieto
  float b = ud * s + uq * c;
  float u = a;                              // Clarke al revés: de dos ejes a tres fases
  float v = -0.5 * a + 0.8660 * b;
  float w = -0.5 * a - 0.8660 * b;
  float centro = VM / 2 - (max(u, max(v, w)) + min(u, min(v, w))) / 2;
  analogWrite(U, (u + centro) / VM * 255);
  analogWrite(V, (v + centro) / VM * 255);
  analogWrite(W, (w + centro) / VM * 255);
}

void alinear() {                            // el imán se va detrás del campo: así se sabe dónde está
  campo(3, 0, 0);
  delay(400);
  medir(0);
  float desde = angulo;
  for (int i = 0; i <= 100; i++) { campo(3, 0, VUELTA * i / 100); delay(5); medir(0); }
  delay(300);
  medir(0);
  sentido = angulo > desde ? 1 : -1;
  cero = sentido * PARES * angulo;
}

void atender() {
  if (!Serial.available()) return;
  char c = Serial.read();
  if (c == 'S') { seisPasos = !seisPasos; return; }
  float x = Serial.parseFloat();
  if (c == 'C') { corre = x * DEG_TO_RAD; return; }
  if (c != 'T' && c != 'V' && c != 'P' && c != 'H') return;
  modo = c;
  meta = c == 'P' ? x * DEG_TO_RAD : x;
  integral = 0;
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(5);
  pinMode(HABILITA, OUTPUT);
  TCCR1B = (TCCR1B & 0b11111000) | 1;       // 31 kHz en los pines 9 y 10
  TCCR2B = (TCCR2B & 0b11111000) | 1;       // y en el 11
  Wire.begin();
  Wire.setClock(400000);
  digitalWrite(HABILITA, HIGH);
  alinear();
  meta = angulo;                            // se queda donde está
  antes = micros();
}

void loop() {
  atender();
  unsigned long ya = micros();
  float dt = (ya - antes) * 1e-6;
  antes = ya;
  medir(dt);

  float uq = 0;
  if (modo == 'T') uq = meta;
  if (modo == 'V') {
    float e = meta - velocidad;
    integral = constrain(integral + 1.5 * e * dt, -LIMITE, LIMITE);
    uq = 0.08 * e + integral;
  }
  if (modo == 'P') {
    float e = meta - angulo;
    if (fabs(e) < 0.2) integral = constrain(integral + 150 * e * dt, -LIMITE, LIMITE);
    uq = 18 * e + integral - 0.35 * velocidad;
  }
  if (modo == 'H') {                        // un clic cada 15°, y un tope duro a cada lado
    float g = (angulo * RAD_TO_DEG) - meta;
    float ir = constrain(round(g / 15) * 15, -45, 45);
    float duro = fabs(g) > 52 ? 40 : 14;
    uq = duro * (ir - g) * DEG_TO_RAD - 0.12 * velocidad;
  }
  uq = sentido * constrain(uq, -LIMITE, LIMITE);

  float el = sentido * PARES * angulo - cero;                         // ángulo eléctrico
  if (seisPasos) el = floor(el / SEXTO) * SEXTO + SEXTO / 2;          // el campo salta de a 60°
  campo(0, uq, el + corre);                 // a 90° del imán: todo el esfuerzo es torque
}
`;

  // Los programas en contactos, con el mismo formato de celdas que industrial.js: { type: NO, NC, WIRE, EMPTY o COIL, operand }
  function celdas89(t, filas = 8) { const g = Array.from({ length: filas }, () => Array.from({ length: 6 }, () => ({ type: "WIRE", operand: "" }))); t.split(";").filter(Boolean).forEach((r, i) => { const [a, z] = r.split(">"); a.trim().split(" ").filter(Boolean).forEach((x, j) => { g[i][j] = { type: x[0] === "!" ? "NC" : "NO", operand: x.replace("!", "") }; }); g[i][5] = { type: "COIL", operand: z.trim() }; }); return g; }
  // Un renglón cortado no se cumple nunca, así que no viaja
  const texto89 = (g) => g.filter((r) => r[5].type === "COIL" && !r.slice(0, 5).some((c) => c.type === "EMPTY")).map((r) => `${r.slice(0, 5).filter((c) => c.type === "NO" || c.type === "NC").map((c) => (c.type === "NC" ? "!" : "") + c.operand).join(" ")}>${r[5].operand}`).join(";");
  const LADDER89 = { directo: "I1 I2 I4 I5>Q1;Q1 I2 I4 I5>Q1;!I4>Q4", inversion: "I1 I2 I4 !Q2 !I7>Q1;Q1 I2 I4 !Q2 !I7>Q1;I3 I2 I4 !Q1 !I6>Q2;Q2 I2 I4 !Q1 !I6>Q2;!I4>Q4", estrella: "I1 I2 I4 I5>Q1;Q1 I2 I4 I5>Q1;I6>T1;Q1 !T1 !I7>Q3;Q1 T1 !I8>Q2;!I4>Q4" }; Object.keys(LADDER89).forEach((k) => { LADDER89[k] = celdas89(LADDER89[k]); });
  const MODOS89 = { directo: "arranque directo", inversion: "inversión de giro", estrella: "estrella-triángulo" };
  const manda89 = (b, t) => [...`${t}\n`].forEach((x) => micro(b).serie.recibir(x)), carga89 = (b) => manda89(b, `L${texto89(b.parte("k1").o.ladder)}`);
  function practica89(b, modo, t) { const k = b.parte("k1"); k.o.modo = modo; k.o.ladder = t ? celdas89(t) : JSON.parse(JSON.stringify(LADDER89[modo])); carga89(b); }
  function mide89(b) {
    const m = micro(b), k = b.parte("k1"), { s, o } = k, e = b.e89 || (b.e89 = { on: 0, off: 0 }); if (!corre(b) || !s.k || !k.m || k.dano) return; const im = m.ver("imagen") || 0, [k1, k2, k3] = s.k, vuelta = m.ver("latido") || 0, falla = m.ver("falla"), colgar = m.ver("colgar"); if (vuelta > 10) { e.on |= im & 255; e.off |= ~im & 255; if (e.on === 255 && e.off === 255) fija(b, "entradas"); }
    const v = `${o.modo}|${s.marcha}|${s.parada}|${s.atras}|${s.k}|${s.em}|${s.f1}|${colgar}`; if (e.v !== v) { e.v = v; e.t = b.t; } const q = b.t - e.t, sola = !s.marcha && !s.atras && !s.parada && !s.em && !s.f1 && !colgar;
    if (o.modo === "directo" && !colgar) { if (k1 && sola && q > 0.1) e.dura = true; if (e.dura && s.parada && !k1) fija(b, "retiene"); if (s.f1 && !k1 && e.dura && s.luz) fija(b, "termico"); } else e.dura = false;
    if (o.modo === "inversion") { if (k1 && !k2 && s.atras && q > 0.08) fija(b, "cruce"); if (k2 && !k1 && sola && q > 0.1 && b.fijas && b.fijas.cruce) fija(b, "invierte"); }
    if (o.modo === "estrella") { if (k1 && k3 && !k2) { if (!e.y) e.y = b.t; } else if (k1 && k2 && !k3 && e.y && b.t - e.y > 2.8 && b.t - e.y < 3.6) fija(b, "triangulo"); else if (!k1) e.y = 0; }
    if (s.em && s.tEm && b.t - s.tEm < 0.2 && !k1 && !k2 && !k3 && b.v("k1.24E", "k1.0V") < 1) fija(b, "cable"); const w = b.parte("w1").s; if (vuelta > 100 && (m.ver("atraso") || 0) < 500 && m.ver("peor") > 5 && m.ver("peor") < 2000 && w.r && w.n > 2 && b.t - w.tr < 0.5) fija(b, "barrido");
    if (colgar && falla && !k1 && !k2 && !k3 && e.iba) fija(b, "reposo"); if (!colgar) e.iba = k1;
  }
  const PLC = `// PLC casero: barrido, comunicaciones y vigilancia, cada uno en su tarea
const int ENTRADA[8] = {32, 33, 25, 26, 27, 14, 13, 23}, SALIDA[4] = {18, 19, 21, 22};
const int HABLA = 4;                        // MAX3485: alto para transmitir
const byte DIRECCION = 1;
const unsigned long ESPERA = 3000;          // temporizadores T1 y T2, en ms
const int CUENTA = 3;                       // contadores C1 y C2

// La imagen: un bit por operando. I1 a I8: 0-7. Q1 a Q4: 8-11. T1, T2: 12-13. C1, C2: 14-15. R, que borra las cuentas: 16
struct Peldano { byte n; byte op[5]; byte bobina; };                  // op con el bit 7 en 1: contacto cerrado
Peldano programa[12], nuevo[12];
int peldanos = 0, nuevos = 0;
volatile bool hayNuevo = false, colgar = false, falla = false;
volatile uint32_t imagen = 0, latido = 0;
TaskHandle_t tareaBarrido;
uint32_t bobinasAntes = 0, desde[2];
int cuentas[2];
int dura = 0, peor = 0, atraso = 0, pedidos = 0;

/* ---------- Barrido: leer, resolver, escribir ---------- */

void resolver() {
  uint32_t bobinas = 0;
  for (int i = 0; i < peldanos; i++) {
    bool pasa = true;
    for (int j = 0; j < programa[i].n; j++) {
      byte op = programa[i].op[j];
      bool cerrado = (imagen >> (op & 127)) & 1;
      if (op & 128) cerrado = !cerrado;
      pasa = pasa && cerrado;
    }
    if (pasa) bobinas |= 1UL << programa[i].bobina;
  }
  uint32_t sale = bobinas & 0x0F00;                                   // Q1 a Q4
  for (int i = 0; i < 2; i++) {
    if (!(bobinas >> (12 + i) & 1)) desde[i] = millis();              // temporizador a la conexión
    else if (millis() - desde[i] >= ESPERA) sale |= 1UL << (12 + i);
    uint32_t bit1 = 1UL << (14 + i);
    if ((bobinas & bit1) && !(bobinasAntes & bit1)) cuentas[i]++;     // cuenta cada vez que se cierra
    if (bobinas >> 16 & 1) cuentas[i] = 0;
    if (cuentas[i] >= CUENTA) sale |= bit1;
  }
  bobinasAntes = bobinas;
  imagen = (imagen & 0xFF) | sale;
}

void escribir(uint32_t q) {                 // los relés cierran con un cero
  for (int i = 0; i < 4; i++) digitalWrite(SALIDA[i], !(q >> (8 + i) & 1));
}

void barrido(void* p) {
  TickType_t ultimo = xTaskGetTickCount();
  unsigned long antes = 0;
  for (;;) {
    vTaskDelayUntil(&ultimo, pdMS_TO_TICKS(10));
    unsigned long t0 = micros();
    if (antes && latido > 5) atraso = max(atraso, abs((int)(t0 - antes) - 10000));
    antes = t0;
    while (colgar) {}                       // para probar la vigilancia
    if (hayNuevo) {                         // el programa cambia entre dos barridos, nunca al medio
      for (int i = 0; i < nuevos; i++) programa[i] = nuevo[i];
      peldanos = nuevos;
      imagen = bobinasAntes = 0;
      cuentas[0] = cuentas[1] = 0;
      hayNuevo = false;
    }
    uint32_t foto = 0;
    for (int i = 0; i < 8; i++) if (!digitalRead(ENTRADA[i])) foto |= 1UL << i;
    imagen = (imagen & ~0xFFUL) | foto;
    resolver();
    if (!falla) escribir(imagen);
    latido++;
    dura = micros() - t0;
    peor = max(peor, dura);
  }
}

/* ---------- Vigilancia: si el barrido no avanza, todo a reposo ---------- */

void vigilancia(void* p) {
  uint32_t visto = 0;
  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(50));
    if (latido == visto) {
      falla = true;
      vTaskSuspend(tareaBarrido);           // que no siga ocupando el procesador: el Modbus tiene que avisar
      escribir(0);
    }
    visto = latido;
  }
}

/* ---------- Comunicaciones: programa por USB y Modbus RTU por RS-485 ---------- */

int operando(char letra, char cifra) {      // 'Q' y '2' es el 9
  int n = cifra - '1';
  switch (letra) {
    case 'I': return n;
    case 'Q': return 8 + n;
    case 'T': return 12 + n;
    case 'C': return 14 + n;
    case 'R': return 16;
  }
  return -1;
}

void compilar(const char* s, int i) {       // "I1 !Q2>Q1;Q1 !Q2>Q1", desde la letra i
  nuevos = 0;
  Peldano r;
  r.n = 0;
  bool bobina = false, cerrado = false;
  for (; s[i] && nuevos < 12; i++) {
    char c = s[i];
    if (c == ' ') continue;
    if (c == '!') { cerrado = true; continue; }
    if (c == '>') { bobina = true; continue; }
    if (c == ';') { r.n = 0; bobina = false; continue; }
    int op = operando(c, s[i + 1]);
    if (op < 0) return;                     // no se entiende: sigue el programa anterior
    if (bobina) { r.bobina = op; nuevo[nuevos++] = r; }
    else if (r.n < 5) r.op[r.n++] = op | (cerrado ? 128 : 0);
    cerrado = false;
    if (op < 16) i++;                       // ya leyó su número
  }
  hayNuevo = true;
}

uint16_t crc(const byte* d, int n) {
  uint16_t c = 0xFFFF;
  for (int i = 0; i < n; i++) {
    c ^= d[i];
    for (int k = 0; k < 8; k++) c = c & 1 ? (c >> 1) ^ 0xA001 : c >> 1;
  }
  return c;
}

void contestar(const byte* d, int n) {      // función 4: entradas, salidas, barrido y falla
  if (n != 8 || d[0] != DIRECCION || d[1] != 4) return;
  uint16_t c = crc(d, 6);
  if (d[6] != (c & 255) || d[7] != c >> 8) return;
  int desdeR = d[2] << 8 | d[3], cuantos = d[4] << 8 | d[5];
  if (desdeR + cuantos > 4) return;
  uint16_t valor[4] = {imagen & 0xFF, falla ? 0 : (imagen >> 8) & 15, dura, falla};
  byte r[16] = {DIRECCION, 4, cuantos * 2};
  for (int i = 0; i < cuantos; i++) { r[3 + 2 * i] = valor[desdeR + i] >> 8; r[4 + 2 * i] = valor[desdeR + i]; }
  int largo = 3 + 2 * cuantos;
  c = crc(r, largo);
  r[largo] = c;
  r[largo + 1] = c >> 8;
  digitalWrite(HABLA, HIGH);
  vTaskDelay(1);
  Serial2.write(r, largo + 2);
  vTaskDelay((largo + 2) * 11000 / 9600 + 2);                         // que salga el último bit
  digitalWrite(HABLA, LOW);
  pedidos++;
}

void comunicaciones(void* p) {
  static char linea[200];
  static byte d[32];
  int n = 0, k = 0;
  unsigned long ultimo = 0;
  for (;;) {
    vTaskDelay(pdMS_TO_TICKS(2));
    while (Serial.available()) {
      char c = Serial.read();
      if (c != '\\n') { if (n < 199) linea[n++] = c; continue; }
      linea[n] = 0;
      if (linea[0] == 'L') compilar(linea, 1);
      if (linea[0] == 'X') colgar = true;
      n = 0;
    }
    while (Serial2.available()) { byte c = Serial2.read(); if (k < 32) d[k++] = c; ultimo = millis(); }
    if (k && millis() - ultimo >= 5) { contestar(d, k); k = 0; }      // silencio: terminó el pedido
  }
}

void setup() {
  for (int i = 0; i < 4; i++) { digitalWrite(SALIDA[i], HIGH); pinMode(SALIDA[i], OUTPUT); digitalWrite(SALIDA[i], HIGH); }
  for (int i = 0; i < 8; i++) pinMode(ENTRADA[i], INPUT_PULLUP);
  pinMode(HABLA, OUTPUT);
  Serial.begin(115200);
  Serial2.begin(9600, SERIAL_8N1, 16, 17);
  compilar("I1 I2 I4 I5>Q1;Q1 I2 I4 I5>Q1;!I4>Q4", 0);
  xTaskCreatePinnedToCore(vigilancia, "vigila", 4096, NULL, 4, NULL, 1);
  xTaskCreatePinnedToCore(barrido, "barrido", 4096, NULL, 3, &tareaBarrido, 1);
  xTaskCreatePinnedToCore(comunicaciones, "comunica", 4096, NULL, 2, NULL, 1);
}

void loop() { vTaskDelete(NULL); }          // todo vive en las tareas
`;

  const ANALIZADOR = `// Analizador de red trifásico
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <SPI.h>
#include <SD.h>
#include <Wire.h>
#include <RTClib.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>
#include "credenciales.h"                   // certificados y claves: aparte, y fuera del repositorio

const int CS_MEDIDOR = 5, CS_PANTALLA = 14, DC = 27, CS_TARJETA = 13;
const int TENSION[3] = {36, 39, 34}, CORRIENTE[3] = {35, 32, 33};     // todos del ADC1: el ADC2 no anda con WiFi
const int HABLA = 4;                        // MAX3485: alto para transmitir
const byte DIRECCION = 1;
const uint16_t GANANCIA_U = 20200, GANANCIA_I = 27961;                // calibración de estos transformadores y pinzas
const float VOLT = 311 / 1.05, AMPERE = 1 / 0.0085;                   // lo mismo, para el conversor del ESP32
const float HUECO = 190, ELEVACION = 245, DESBALANCE = 2;             // volts, volts y por ciento: los elige quien mide
const int N = 64, ORDEN = 25;               // muestras por ciclo y último armónico

Adafruit_ILI9341 pantalla(CS_PANTALLA, DC);
RTC_DS3231 reloj;
WiFiServer servidor(502);
WiFiClient cliente;
WiFiClientSecure segura;
PubSubClient mqtt(segura);

float u[3], i[3], p[3], q[3], s[3], fp[3];  // lo que entrega el ATM90E32
float neutro, hz, desbalance;
float ihr[3][26], ihi[3][26], ih[3][26], nh[26], thd[3], fase[3];     // lo que calcula el ESP32
float seno[N];
float dato[26];                             // el mapa Modbus: cada número ocupa dos registros
int toca = 0, vueltas = 0, publicados = 0, negados = 0, certificadoMalo = 0, anotados = 0;
bool hayTarjeta = false;
unsigned long tPantalla = 0, tPublica = 0, tIntento = 0;

/* ---------- ATM90E32: 16 bits de dirección y 16 de dato, por SPI ---------- */

uint16_t leer(uint16_t r) {
  digitalWrite(CS_MEDIDOR, LOW);
  SPI.transfer16(0x8000 | r);               // el bit alto pide leer
  uint16_t v = SPI.transfer16(0);
  digitalWrite(CS_MEDIDOR, HIGH);
  return v;
}

void escribir(uint16_t r, uint16_t v) {
  digitalWrite(CS_MEDIDOR, LOW);
  SPI.transfer16(r);
  SPI.transfer16(v);
  digitalWrite(CS_MEDIDOR, HIGH);
}

float potencia(uint16_t r) {                // parte alta en r, parte baja en r + 0x10
  int32_t v = (int32_t)((uint32_t)leer(r) << 16 | leer(r + 0x10));
  return v * 0.00032;
}

uint16_t umbral(float volts) { return volts * 100 * sqrt(2) / (GANANCIA_U / 16384.0); }

bool iniciarMedidor() {
  escribir(0x70, 0x789A);                   // reinicio
  delay(6);
  escribir(0x7F, 0x55AA);                   // abre la configuración
  escribir(0x00, 0x0001);                   // empieza a medir
  escribir(0x33, 0x0087);                   // tres fases, cuatro hilos, 50 Hz
  for (int k = 0; k < 3; k++) {
    escribir(0x61 + 4 * k, GANANCIA_U);
    escribir(0x62 + 4 * k, GANANCIA_I);
  }
  escribir(0x08, umbral(HUECO));
  escribir(0x06, umbral(ELEVACION));
  escribir(0x7F, 0x0000);                   // y la cierra
  return leer(0x00) == 1;
}

void leerMedidor() {
  for (int k = 0; k < 3; k++) {
    u[k] = leer(0xD9 + k) / 100.0;
    i[k] = leer(0xDD + k) / 1000.0;
    p[k] = potencia(0xB1 + k);
    q[k] = potencia(0xB5 + k);
    s[k] = potencia(0xB9 + k);
    fp[k] = (int16_t)leer(0xBD + k) / 1000.0;
  }
  neutro = leer(0xD8) / 1000.0;             // el chip lo calcula sumando las tres
  hz = leer(0xF8) / 100.0;
  float m = (u[0] + u[1] + u[2]) / 3, lejos = 0;
  for (int k = 0; k < 3; k++) lejos = max(lejos, fabs(u[k] - m));
  desbalance = m > 50 ? 100 * lejos / m : 0;
}

/* ---------- Armónicos: 64 muestras por ciclo y una cuenta por cada orden ---------- */

void capturar(int k) {
  static float mu[N], mi[N];
  const float LADO = 20000.0 / N;
  unsigned long t0 = micros();
  t0 += 40000 - t0 % 20000;                 // siempre en el mismo punto del ciclo: así las tres fases se pueden sumar
  delayMicroseconds(t0 - micros());
  for (int n = 0; n < N; n++) {
    long falta = (long)(t0 + n * LADO) - (long)micros();
    if (falta > 0) delayMicroseconds(falta);
    mu[n] = analogReadMilliVolts(TENSION[k]) / 1000.0;                // con la calibración de fábrica del ESP32
    mi[n] = analogReadMilliVolts(CORRIENTE[k]) / 1000.0;
  }
  float ur = 0, ui = 0;
  for (int n = 0; n < N; n++) { ur += mu[n] * seno[n]; ui += mu[n] * seno[(n + N / 4) % N]; }
  fase[k] = atan2(ui, ur);
  float resto = 0;
  for (int h = 1; h <= ORDEN; h++) {
    float a = 0, b = 0;
    for (int n = 0; n < N; n++) {
      int j = h * n % N;
      a += mi[n] * seno[j];
      b += mi[n] * seno[(j + N / 4) % N];
    }
    ihr[k][h] = a * sqrt(2) / N * AMPERE;   // eficaces
    ihi[k][h] = b * sqrt(2) / N * AMPERE;
    ih[k][h] = sqrt(ihr[k][h] * ihr[k][h] + ihi[k][h] * ihi[k][h]);
    if (h > 1) resto += ih[k][h] * ih[k][h];
  }
  thd[k] = ih[k][1] > 0.05 ? 100 * sqrt(resto) / ih[k][1] : 0;
  if (k == 2) {
    for (int h = 1; h <= ORDEN; h++) {      // los múltiplos de 3 llegan juntos, y no se cancelan
      float a = ihr[0][h] + ihr[1][h] + ihr[2][h], b = ihi[0][h] + ihi[1][h] + ihi[2][h];
      nh[h] = sqrt(a * a + b * b);
    }
    vueltas++;
  }
}

/* ---------- Eventos: tres huecos, tres elevaciones, desbalance y secuencia ---------- */

struct Evento { bool activo; unsigned long desde; float extremo; int veces; };
Evento evento[8];
const char* NOMBRE[8] = {"hueco", "hueco", "hueco", "elevacion", "elevacion", "elevacion", "desbalance", "secuencia"};
const char* DONDE[8] = {"L1", "L2", "L3", "L1", "L2", "L3", "todas", "todas"};

void anotar(int n) {
  DateTime f = reloj.now();
  char linea[80];
  sprintf(linea, "%04d-%02d-%02d %02d:%02d:%02d;%s;%s;%d;%lu", f.year(), f.month(), f.day(), f.hour(), f.minute(), f.second(),
          NOMBRE[n], DONDE[n], (int)round(evento[n].extremo * 10), millis() - evento[n].desde);
  File a = SD.open("/EVENTOS.CSV", FILE_APPEND);
  if (!a) return;
  a.println(linea);                         // fecha; tipo; fase; extremo por diez; milisegundos
  a.close();
  anotados++;
}

void vigilar() {
  uint16_t e0 = leer(0x71), e1 = leer(0x72);
  bool sana = !(e0 & 0x1C00) && !(e1 & 0x7000);
  for (int n = 0; n < 8; n++) {
    bool ahora;
    float v;
    if (n < 3) { ahora = e1 >> (14 - n) & 1; v = leer(0xD9 + n) / 100.0; }
    else if (n < 6) { ahora = e0 >> (15 - n) & 1; v = leer(0xD9 + n - 3) / 100.0; }
    else if (n == 6) { evento[6].veces = sana && desbalance > DESBALANCE ? evento[6].veces + 1 : 0; ahora = evento[6].veces > 5; v = desbalance; }
    else { ahora = e0 >> 9 & 1; v = 0; }    // la secuencia la detecta el chip
    if (ahora && !evento[n].activo) { evento[n].activo = true; evento[n].desde = millis(); evento[n].extremo = v; }
    if (ahora) evento[n].extremo = n < 3 ? min(evento[n].extremo, v) : max(evento[n].extremo, v);
    if (!ahora && evento[n].activo) { evento[n].activo = false; anotar(n); }
  }
}

/* ---------- Modbus: el mismo mapa por la red y por RS-485, solo de lectura ---------- */

uint16_t registro(int r) {
  uint32_t b;
  memcpy(&b, &dato[r / 2], 4);
  return r & 1 ? b & 0xFFFF : b >> 16;
}

int responder(const byte* d, int n, byte* r) {                        // desde la función en adelante
  int desde = d[1] << 8 | d[2], cuantos = d[3] << 8 | d[4];
  r[0] = d[0] | 0x80;
  if (d[0] != 3 && d[0] != 4) { r[1] = 1; negados++; return 2; }      // nadie escribe aquí
  if (n < 5 || cuantos < 1 || cuantos > 24 || desde + cuantos > 52) { r[1] = 2; return 2; }
  r[0] = d[0];
  r[1] = 2 * cuantos;
  for (int k = 0; k < cuantos; k++) { uint16_t v = registro(desde + k); r[2 + 2 * k] = v >> 8; r[3 + 2 * k] = v & 255; }
  return 2 + 2 * cuantos;
}

void porRed() {
  WiFiClient nuevo = servidor.accept();
  if (nuevo) cliente = nuevo;
  if (cliente.available() < 12) return;
  byte t[64], r[64];
  cliente.read(t, 7);
  int n = (t[4] << 8 | t[5]) - 1;
  if (t[2] || t[3] || n < 1 || n > 50) { cliente.stop(); return; }    // no es Modbus
  cliente.read(t + 7, n);
  memcpy(r, t, 7);
  int m = responder(t + 7, n, r + 7);
  r[4] = 0;
  r[5] = m + 1;
  cliente.write(r, m + 7);
}

uint16_t crc(const byte* d, int n) {
  uint16_t c = 0xFFFF;
  for (int k = 0; k < n; k++) {
    c ^= d[k];
    for (int j = 0; j < 8; j++) c = c & 1 ? (c >> 1) ^ 0xA001 : c >> 1;
  }
  return c;
}

void porCable() {
  if (Serial2.available() < 8) return;
  byte d[16], r[64];
  int n = 0;
  while (Serial2.available() && n < 16) d[n++] = Serial2.read();
  if (n != 8 || d[0] != DIRECCION || crc(d, 6) != (d[6] | d[7] << 8)) return;
  r[0] = DIRECCION;
  int m = 1 + responder(d + 1, 5, r + 1);
  uint16_t c = crc(r, m);
  r[m] = c & 255;
  r[m + 1] = c >> 8;
  digitalWrite(HABLA, HIGH);
  delay(1);
  Serial2.write(r, m + 2);
  Serial2.flush();
  digitalWrite(HABLA, LOW);
}

/* ---------- MQTT con TLS: el broker prueba quién es, y el equipo también ---------- */

void publicar() {
  if (!mqtt.connected()) {
    if (WiFi.status() != WL_CONNECTED || millis() - tIntento < 4000) return;
    tIntento = millis();
    if (!mqtt.connect("analizador")) { certificadoMalo++; return; }
  }
  mqtt.loop();
  if (millis() - tPublica < 2000 || vueltas < 1) return;
  tPublica = millis();
  char t[160];
  snprintf(t, 160, "{\\"kW\\":%.2f,\\"kvar\\":%.2f,\\"IN\\":%.2f,\\"THD\\":%.1f,\\"Hz\\":%.2f}",
           dato[18] / 1000, (q[0] + q[1] + q[2]) / 1000, neutro, thd[0], hz);
  if (mqtt.publish("obra/tablero", t)) publicados++;
}

/* ---------- Pantalla ---------- */

const uint16_t COLOR[3] = {0xFA25, 0x3BDF, 0x2CEA};

void fila(int y, const char* t, const float* v, int dec, float por) {
  pantalla.setCursor(4, y);
  pantalla.setTextColor(0xAD55, 0);
  pantalla.print(t);
  for (int k = 0; k < 3; k++) {
    char x[10];
    dtostrf(v[k] * por, 9, dec, x);
    pantalla.setCursor(50 + 66 * k, y);
    pantalla.setTextColor(COLOR[k], 0);
    pantalla.print(x);
  }
}

void dibujar() {
  fila(18, "V", u, 1, 1);
  fila(30, "A", i, 2, 1);
  fila(42, "kW", p, 2, 0.001);
  fila(54, "kVAr", q, 2, 0.001);
  fila(66, "FP", fp, 3, 1);
  fila(78, "THD %", thd, 1, 1);
  pantalla.setTextColor(0xFFFF, 0);
  pantalla.setCursor(4, 94);
  pantalla.printf("Total %.2f kW   Neutro %.2f A    ", dato[18] / 1000, neutro);

  float mayor = 0.5;
  for (int h = 3; h <= ORDEN; h += 2) mayor = max(mayor, max(ih[0][h], nh[h]));
  for (int h = 3; h <= ORDEN; h += 2) {     // del 3 al 25: L1 a la izquierda y el neutro a la derecha
    int x = 6 + (h - 3) / 2 * 15, a = 100 * ih[0][h] / mayor, b = 100 * nh[h] / mayor;
    pantalla.fillRect(x, 120, 11, 100 - max(a, b), 0);
    pantalla.fillRect(x, 220 - max(a, b), 5, max(a, b) - a, 0);
    pantalla.fillRect(x + 6, 220 - max(a, b), 5, max(a, b) - b, 0);
    pantalla.fillRect(x, 220 - a, 5, a, COLOR[0]);
    pantalla.fillRect(x + 6, 220 - b, 5, b, 0xFFFF);
  }
  pantalla.fillCircle(256, 170, 50, 0);     // fasores: con L1 hacia arriba
  pantalla.drawCircle(256, 170, 50, 0x528A);
  for (int k = 0; k < 3; k++) {
    float a = fase[k] - fase[0], g = atan2(ihi[k][1], ihr[k][1]) - fase[0], l = 45 * i[k] / max(1, max(i[0], max(i[1], i[2])));
    pantalla.drawLine(256, 170, 256 - 48 * sin(a), 170 - 48 * cos(a), COLOR[k]);
    pantalla.drawLine(255, 170, 255 - l * sin(g), 170 - l * cos(g), COLOR[k]);
    pantalla.drawLine(257, 170, 257 - l * sin(g), 170 - l * cos(g), COLOR[k]);
  }
  int cual = -1;
  for (int n = 0; n < 8; n++) if (evento[n].activo) cual = n;
  pantalla.setCursor(4, 228);
  pantalla.setTextColor(cual < 0 ? 0x07E0 : 0xF800, 0);
  if (cual < 0) pantalla.printf("Red normal. %d eventos en la tarjeta ", anotados);
  else pantalla.printf("%s en %s                      ", NOMBRE[cual], DONDE[cual]);
}

void setup() {
  Serial.begin(115200);
  const int SALIDAS[4] = {CS_MEDIDOR, CS_PANTALLA, CS_TARJETA, HABLA};
  for (int k = 0; k < 4; k++) { pinMode(SALIDAS[k], OUTPUT); digitalWrite(SALIDAS[k], k < 3); }
  for (int n = 0; n < N; n++) seno[n] = sin(2 * PI * n / N);
  SPI.begin();
  pantalla.begin();
  pantalla.setRotation(1);
  pantalla.fillScreen(0);
  pantalla.setCursor(4, 4);
  pantalla.print("ANALIZADOR TRIFASICO        L1         L2         L3");
  if (!iniciarMedidor()) Serial.println("El ATM90E32 no contesta");
  hayTarjeta = SD.begin(CS_TARJETA);
  if (!hayTarjeta) Serial.println("Sin tarjeta: los eventos no se guardan");
  Wire.begin();
  reloj.begin();
  Serial2.begin(9600, SERIAL_8N1, 16, 17);
  segura.setCACert(CERT_AUTORIDAD);         // solo cree en lo que firmó mi autoridad
  segura.setCertificate(CERT_EQUIPO);       // y el broker comprueba quién soy
  segura.setPrivateKey(LLAVE_EQUIPO);
  mqtt.setServer("broker.local", 8883);
  WiFi.begin("Laboratorio", CLAVE_WIFI);
  servidor.begin();
}

void loop() {
  leerMedidor();
  vigilar();
  capturar(toca);
  toca = (toca + 1) % 3;
  for (int k = 0; k < 3; k++) {
    dato[k] = u[k]; dato[3 + k] = i[k]; dato[6 + k] = p[k]; dato[9 + k] = q[k]; dato[12 + k] = s[k]; dato[15 + k] = fp[k]; dato[20 + k] = thd[k];
  }
  dato[18] = p[0] + p[1] + p[2];
  dato[19] = neutro;
  dato[23] = desbalance;
  dato[24] = hz;
  dato[25] = anotados;
  porRed();
  porCable();
  publicar();
  if (millis() - tPantalla > 1000 && vueltas > 0) { tPantalla = millis(); dibujar(); }
}
`;
  // Lo que midió el equipo contra el valor exacto de la caja. Devuelve el error mayor, en veces
  const caja90 = (b) => { const p = b.parte("k1"); return p.c.fasores(p, b); };
  function filas90(b) { const m = micro(b), f = caja90(b), t = (l) => l.reduce((a, v) => a + v, 0); if (!m.ver("vueltas")) return []; const S3 = f.s.map((x) => x); return [["Tensión, V", m.ver("u"), f.u, 1], ["Corriente, A", m.ver("i"), f.i, 2], ["Activa, W", m.ver("p"), f.p, 0], ["Reactiva, VAr", m.ver("q"), f.q, 0], ["Aparente, VA", m.ver("s"), S3, 0], ["Factor de potencia", m.ver("fp"), f.fp, 3], ["Neutro, A", [m.ver("neutro")], [f.in], 2]].map(([n, x, y, d]) => ({ n, x: Array.from(x), y, d, t })); }
  function calza90(b) { const f = caja90(b), S = f.s; return filas90(b).every(({ n, x, y }) => y.every((v, k) => Math.abs(x[k] - v) <= 0.01 * Math.max(Math.abs(v), n.startsWith("React") ? S[k] : n.startsWith("Neutro") ? Math.max(...f.i) : 0.05))); }
  const peorArm90 = (b) => { const m = micro(b), f = caja90(b), ih = m.ver("ih"); let e = 0; for (let k = 0; k < 3; k++) for (let h = 1; h < 26; h++) e = Math.max(e, Math.abs(ih[k][h] - f.ih[k][h]) / Math.max(1, f.ih[k][1])); return e; };
  // Un ajeno manda escribir por Modbus TCP
  function ajeno90(b) { const w = b.micros[0].wifi, z = w && w.host; if (!z) return; const h = (b.h90 = b.h90 || b.wifi.equipo("Desconocido")), i = (b.i90 = { t: b.t, exc: null }); b.wifi.conectar(h, z.ip, 502, (c) => { if (!c) return; c.lados[0].recibe = (d) => { i.exc = d[7] & 0x80 ? d[8] : 0; c.cierra(0); }; c.envia(0, Uint8Array.from([0x13, 0x37, 0, 0, 0, 6, 1, 6, 0, 0, 0, 0]), "escribir 0 en el registro 0"); }); }
  // Un equipo se hace pasar por el broker, con un certificado que firmó otra autoridad
  function impostor90(b, si) { const { s } = b.parte("t2"); if (!si) { b.wifi.desvios.delete("broker.local"); return; } if (!b.x90) { b.x90 = b.wifi.equipo("Intermediario"); b.x90.cert = () => { const m = CriptoElec().material(); return m && m.cert.brokerfalso; }; b.x90.puertos.set(8883, (c) => { c.lados[1].recibe = (m) => { b.robo90 = m; if (m.tipo === "CONNECT") c.envia(1, { tipo: "CONNACK", codigo: 0 }, "CONNACK"); }; }); } b.wifi.desvios.set("broker.local", b.x90); s.clientes.forEach((x) => { x.c.abierta = false; }); s.clientes.clear(); }
  const CriptoElec = () => (typeof require === "function" ? require("./cripto-electronica.js") : CriptoElectronica);
  const evento90 = (b, que, k, seg) => { const p = b.parte("k1"); p.c.evento(p, b, que, k, seg); if (seg || !p.c.vigente(p, b, que)) return; };
  function lineas90(b) { return ((b.parte("m1").s.arch || {})["EVENTOS.CSV"] || "").split("\n").map((x) => x.trim()).filter(Boolean).map((x) => x.split(";")); }
  function mide90(b) {
    const m = micro(b), k = b.parte("k1"); if (b.ini90 !== m.t0) { b.ini90 = m.t0; b.v90 = b.t; b.n90 = lineas90(b).length; } if (!corre(b) || !m.it || !k.s.on || !m.ver("vueltas")) return; const f = caja90(b); if (b.key90 !== f.key) { b.key90 = f.key; b.v90 = b.t; b.w90 = m.ver("vueltas"); } const v = m.ver("vueltas"); if (b.m90 === v) return; b.m90 = v; const quieto = v - b.w90 >= 2 && b.t - b.v90 > 0.4;
    if (quieto) { const e = peorArm90(b), th = m.ver("thd"); b.e90 = e; const w = b.parte("w1").s, a = m.ver("fase"), g = (x) => Math.abs(x - 2 * Math.PI * Math.round(x / (2 * Math.PI))) * 57.3, derecho = f.U.every((z, j) => g(a[j] - Math.atan2(z[1][1], z[1][0])) < 3); if (calza90(b) && Math.max(...f.i) > 5 && w.on && w.luz) fija(b, "calza"); b.der90 = derecho ? b.der90 ?? b.t : undefined; if (derecho && b.t - b.der90 > 1.5 && e < 0.01 && f.thd.every((x, j) => f.ih[j][1] < 1 || Math.abs(th[j] - 100 * x) < 1) && Math.max(...f.thd) > 0.05) fija(b, "armonicos"); const n3 = m.ver("nh")[3], suma = f.ih.reduce((a, z) => a + z[3], 0); if (n3 > 1.5 && n3 > 0.95 * suma && n3 > 2 * Math.max(...f.ih.map((z) => z[3])) && cerca(m.ver("neutro"), f.in, 0.01)) fija(b, "neutro"); }
    const l = lineas90(b); if (l.length > b.n90) { l.slice(b.n90).forEach(([fecha, que]) => { const c = b.parte("c1"), seg = Date.parse(`${fecha.replace(" ", "T")}Z`) / 1000; if (c.m && Math.abs(seg - c.c.hora(c, b)) < 60) fija(b, `ev ${que}`); }); }
    const t = b.parte("t1").s, h = b.parte("h1").s, q = b.parte("t2").s.temas.get("obra/tablero"), P = f.p.reduce((a, x) => a + x, 0); if (t.valor && quieto && cerca(t.valor, P, 0.02)) fija(b, "tcp"); if (h.v && quieto && b.t - h.tr < 0.6 && cerca(h.v[0], P, 0.02)) fija(b, "rtu"); if (q && b.t - q.t < 3 && /"kW":/.test(q.valor)) fija(b, "mqtt"); if (b.i90 && b.i90.exc === 1) fija(b, "niega"); if (b.wifi.desvios.has("broker.local") && m.ver("certificadoMalo") > 0 && !b.robo90) fija(b, "impostor");
  }

  return [
    {
      n: 81, id: "pid-temperatura", t: "Control PID de temperatura", placa: 400, largo: 0.5,
      o: "Lleva un bloque a 60 °C y mantenlo ahí, aunque le llegue viento.",
      partes: [["u1", "uno", { monitor: 9600 }], ["h1", "horno", { aire: 0 }], ["f1", "fuente", { volt: 12, max: 2 }], ["q1", "mosfet", { modelo: "IRLZ44N" }], ["r1", "resistencia", { ohm: 220 }], ["r2", "resistencia", { ohm: 10e3 }], ["w1", "oled", { dir: 0x3c }]],
      montaje: { q1: "c15", r1: "d11 d15", r2: "c2 c6", w1: "f22" }, ritmos: [1, 10, 60], ritmo: 10,
      cables: [["u1.5V", "B+2", "rojo"], ["u1.GND", "B-1", "negro"], ["a2", "B+1", "rojo"], ["a6", "u1.A0", "naranjo"], ["b6", "h1.N1", "naranjo"], ["h1.N2", "B-3", "negro"], ["f1.+", "h1.C1", "rojo"], ["h1.C2", "h1.H+", "rojo"], ["h1.H-", "a16", "azul"], ["a17", "B-14", "negro"], ["f1.-", "B-10", "negro"], ["u1.6", "a11", "verde"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.SCL", "j24", "amarillo"], ["u1.SDA", "j25", "verde"]],
      sketch: TERMO,
      acciones: [{ t: "Comparar los cuatro controles", dice: "Cada curva parte en frío, en una copia del banco.", hace: (b) => { b.res81 = [0, 1, 2, 3].map((m) => ({ t: MODOS81[m], pts: ensayo81(b, m, 900) })); b.dib81 = (b.dib81 || 0) + 1; } }, { t: "Ensayo en lazo abierto", dice: "Se le dio la mitad de la potencia, sin control. De esa curva salen los tres números de la planta.", hace: (b) => { b.res81 = [{ t: "Escalón de 50 %", pts: ensayo81(b, 4, 900) }]; b.planta81 = planta81(b.res81[0].pts, b.ambiente.temp); b.dib81 = (b.dib81 || 0) + 1; } }, { t: "Ensayo por relé", dice: "Con todo o nada alrededor de la consigna, la planta oscila sola. De esa oscilación sale la sintonía.", hace: (b) => { b.res81 = [{ t: "Todo o nada, sin margen", pts: ensayo81(b, 5, 900) }]; b.rele81 = rele81(b.res81[0].pts); b.dib81 = (b.dib81 || 0) + 1; } }, { t: "MOSFET pegado", dice: "El transistor quedó conduciendo siempre. El programa ya no puede hacer nada. Después cámbialo por uno nuevo.", hace: (b) => { b.parte("q1").dano = { t: "El MOSFET quedó en corto.", c: "Conduce siempre, y el programa no puede cortar. Por eso el corte por temperatura va aparte, en serie con el calefactor." }; b.rearmar(); } }],
      tabla: { titulo: "Lo que dicen los ensayos", columnas: ["", "Valor"], vacia: "Haz el ensayo en lazo abierto, o el de relé.", filas: (b) => { const p = b.planta81, r = b.rele81, n = (x, d) => coma(x, d); return [...(p ? [["Ganancia, por 100 % de potencia", `${n(p.K)} °C`], ["Retardo aparente", `${n(p.L, 1)} s`], ["Constante de tiempo", `${n(p.T)} s`], ["Ziegler-Nichols por curva", `Kp ${n(p.kp, 3)}, Ki ${n(p.ki, 4)}, Kd ${n(p.kd, 2)}`]] : []), ...(r ? [["Oscilación por relé", `cada ${n(r.Tu)} s, ±${n(r.a, 1)} °C`], ["Ziegler-Nichols por relé", `Kp ${n(r.kp, 3)}, Ki ${n(r.ki, 4)}, Kd ${n(r.kd, 2)}`]] : [])]; } },
      dato(b) { const m = micro(b), h = b.parte("h1").s; return m.ver("T") === undefined ? "" : `Va en ${coma(m.ver("T"), 1)} °C, con ${coma(m.ver("salida") * 100)} % de potencia. ${h.abierto ? "El corte bimetálico está abierto" : `Lo más que se pasó: ${coma(Math.max(0, (b.alto81 || 0) - m.ver("meta")), 1)} °C`}`; },
      mide(b) {
        const m = micro(b), h = b.parte("h1"), { t } = h.s, meta = m.ver("meta"); if (b.ini81 !== m.t0) { b.ini81 = m.t0; b.t81 = t; b.alto81 = t; b.q81 = null; } b.alto81 = Math.max(b.alto81, t); if (h.s.cortes && b.parte("q1").dano && t < 97) fija(b, "corte"); if (!corre(b) || !meta || !b.parte("w1").s.on) return; if (m.ver("modo") !== 3) return;
        const bien = Math.abs(t - meta) < 0.5, aire = h.o.aire || 0; if (b.a81 !== aire) { b.a81 = aire; b.ta81 = b.t; b.q81 = null; } if (!bien) b.q81 = null; else b.q81 = b.q81 ?? b.t; if (b.q81 !== null && b.t - b.q81 > 60) { if (b.t81 < meta - 25 && b.alto81 - meta <= 0.1 * (meta - b.t81)) fija(b, "queda"); if (aire >= 0.5 && fijo(b, "queda") && b.t - b.ta81 < 320) fija(b, "aire"); } if (b.res81 && b.res81.length === 4) fija(b, "compara");
      },
      revision: [
        { t: "Llega a 60 °C y se queda a menos de 0,5 °C, sin pasarse más de 10 %", queda: true, ve: (b) => fijo(b, "queda"), d: (b) => (b.parte("h1").s.t ? `${coma(b.parte("h1").s.t, 1)} °C` : "") },
        { t: "Con una corriente de aire, vuelve solo", queda: true, ve: (b) => fijo(b, "aire") },
        { t: "Compara los cuatro controles en un mismo gráfico", queda: true, ve: (b) => fijo(b, "compara") },
        { t: "Con el MOSFET pegado, el corte independiente apaga antes de 97 °C", queda: true, ve: (b) => fijo(b, "corte") },
      ],
      guion(b) { b.avanzar(620e3); b.girar("h1", "aire", 0.6); b.avanzar(330e3); this.acciones[0].hace(b); b.girar("h1", "aire", 0); b.avanzar(100); this.acciones[3].hace(b); b.avanzar(400e3); b.reponer("q1"); b.avanzar(3000); },
      curva: { titulo: "Temperatura en el tiempo", x: (b) => (b.res81 ? { t: "Minutos", min: 0, max: 15 } : { t: "Minutos", min: 0, max: Math.max(5, ...(vivo81(b).slice(-1).map((x) => x[0]))) }), y: { t: "°C", min: 15, max: 85 }, clave: (b) => `${b.dib81}|${vivo81(b).length}`, series: (b) => b.res81 || (vivo81(b).length > 1 ? [{ t: "Medida", pts: vivo81(b) }] : []), punto: () => null, marcas: (b) => [{ y: micro(b).ver("meta") || 60, t: "consigna" }], pie: "Todo o nada oscila siempre. P se queda corto. PI llega, y PID llega sin pasarse tanto" },
      ideas: [
        "El calor demora en llegar al sensor. Cuando el termistor marca 60, el bloque ya tiene más calor adentro, y la temperatura sigue subiendo.",
        "P empuja según lo que falta. Al acercarse empuja menos, y se queda corto: para sostener 60 °C necesita un error que lo mantenga empujando.",
        "I suma ese error que no se va, hasta que desaparece. Si suma mientras la salida está al tope, después se pasa de largo: por eso aquí deja de sumar cuando está saturado.",
        "D mira qué tan rápido sube, y frena antes de llegar. Se calcula sobre la medida y no sobre el error: así un cambio de consigna no le da un tirón.",
        "Ziegler y Nichols dieron reglas para partir, desde el escalón o desde la oscilación. Son más bravas: aquí se pasan un poco más, y se recuperan del viento bastante antes. La sintonía del programa es más tranquila. No hay una mejor: depende de qué molesta más en tu proceso.",
        "Un bloque pesado no necesita PWM rápido: basta con prender una fracción de cada segundo.",
        "El programa puede fallar, y el MOSFET suele fallar en corto. El corte bimetálico no depende de ninguno de los dos.",
      ],
      prueba: [
        { t: "Deja que la integral sume siempre, aunque esté saturada. Mira cuánto se pasa.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (!llena) integral += Ki * e;", "integral += Ki * e;")); } },
        { t: "Usa los números de Ziegler-Nichols tal como salen, y después dale viento. Compara cuánto se pasa y cuánto demora en volver.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/float Kp = [^;]+;/, "float Kp = 0.13, Ki = 0.0052, Kd = 0.85;")); } },
      ],
    },
    {
      n: 82, id: "pid-velocidad", t: "Control PID de velocidad", placa: 400, sobran: [9], // AIN2 trae adentro su resistencia a tierra: sin el cable también queda en bajo
      o: "Mantén las vueltas de un motor aunque lo frenes con el dedo.",
      partes: [["u1", "uno", {}], ["f1", "fuente", { volt: 12, max: 4 }], ["h1", "puente", { modelo: "TB6612" }], ["m1", "motoreductor", { carga: 0.3 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.6, rotulo: "Consigna" }]],
      montaje: { p1: "c10" }, ritmos: [1, 0.1],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["f1.-", "B-2", "negro"], ["f1.+", "h1.VM", "rojo"], ["h1.VCC", "B+2", "rojo"], ["h1.STBY", "B+3", "rojo"], ["h1.GND", "B-3", "negro"], ["u1.9", "h1.PWMA", "verde"], ["u1.7", "h1.AIN1", "azul"], ["u1.8", "h1.AIN2", "violeta"], ["h1.AO1", "m1.M1", "naranjo"], ["h1.AO2", "m1.M2", "blanco"], ["m1.VCC", "B+4", "rojo"], ["m1.GND", "B-4", "negro"], ["m1.A", "u1.2", "amarillo"], ["m1.B", "u1.3", "amarillo"], ["a10", "B-8", "negro"], ["a12", "u1.A0", "naranjo"], ["a14", "B+11", "rojo"]],
      sketch: VELOCIDAD,
      acciones: [{ t: "Salto de carga de 50 %", dice: "La carga cambió de golpe. Mira la curva.", hace: (b) => { const p = b.parte("m1"); b.girar("m1", "carga", p.o.carga > 0.55 ? 0.3 : 0.8); } }, { t: "Salto de consigna", dice: "Cambió la velocidad pedida.", hace: (b) => { b.mover("p1", b.parte("p1").o.pos > 0.5 ? 0.3 : 0.8); } }],
      onda: { titulo: "Consigna y velocidad medida", ventana: 2, rango: [0, 160], u: "rpm", canales: [{ t: "Consigna", v: (b) => micro(b).ver("consigna") || 0 }, { t: "Velocidad medida", v: (b) => micro(b).ver("rpm") || 0 }] },
      tabla: { titulo: "Dos maneras de medir la velocidad", columnas: ["Método", "Marca", "Lo menos que distingue"], filas: (b) => { const m = micro(b), r = m.ver("rpm") || 0; return [["Contar pulsos en 10 ms", `${coma(m.ver("porConteo") || 0, 1)} rpm`, `${coma(60 / (11 * 34 * 0.01), 0)} rpm`], ["Medir el tiempo entre pulsos", `${coma(r, 1)} rpm`, r > 1 ? `${coma((r * r * 11 * 34 * 4e-6) / 60, 2)} rpm` : "—"]]; } },
      dato(b) { const m = micro(b), s = b.parte("m1").s; return m.ver("consigna") === undefined ? "" : `Pide ${coma(m.ver("consigna"))} rpm y gira a ${coma(s.rpm || 0, 1)}. La mayor corriente fue ${amps(s.pico || 0)}`; },
      mide(b) {
        const m = micro(b), p = b.parte("m1"), { s } = p; if (!corre(b)) return; const c = m.ver("consigna"), r = s.rpm || 0, k = `${Math.round(c / 3)}`; if (b.c82 !== k) { b.c82 = k; b.tc82 = b.t; } const bien = c > 15 && Math.abs(r - c) < 0.03 * c;
        const carga = (p.o.carga || 0) + (s.dedo || 0); if (b.k82 !== carga) { if (b.k82 !== undefined && Math.abs(carga - b.k82) >= 0.45 && b.t - b.tc82 > 1 && b.bien82) { b.salto82 = { t: b.t, ult: b.t, cruces: 0, lado: 0 }; } b.k82 = carga; } b.bien82 = bien; if (bien && b.t - b.tc82 > 1.5 && !b.salto82) { (b.vel82 = b.vel82 || new Set()).add(Math.round(c / 25)); if (b.vel82.size >= 3) fija(b, "sigue"); }
        const j = b.salto82; if (j) { if (!bien) j.ult = b.t; const lado = r > c * 1.03 ? 1 : r < c * 0.97 ? -1 : 0; if (lado && lado !== j.lado) { j.cruces++; j.lado = lado; } if (b.t - j.t > 1.5) { b.salto82 = null; b.rec82 = j.ult - j.t; if (b.rec82 < 0.5 && b.rec82 > 0.01 && j.cruces <= 2) fija(b, "carga"); } }
        const v = m.ver("vueltas"); if (b.v82 && b.t - b.v82[0] >= 1) { const f = (v - b.v82[1]) / (b.t - b.v82[0]); b.f82 = f; b.v82 = f > 98.5 && f < 101.5 ? (fija(b, "ritmo"), [b.t, v]) : [b.t, v]; } else if (!b.v82 || v < b.v82[1]) b.v82 = [b.t, v]; if (r > 60 && (s.pico || 0) < 1.3) fija(b, "suave");
      },
      revision: [
        { t: "Sigue la consigna con menos de 3 % de error, en tres velocidades", queda: true, ve: (b) => fijo(b, "sigue"), d: (b) => (b.vel82 ? `${Math.min(3, b.vel82.size)} de 3` : "") },
        { t: "Con un salto de 50 % en la carga, vuelve en menos de 0,5 s y sin oscilar", queda: true, ve: (b) => fijo(b, "carga"), d: (b) => (b.rec82 ? `${coma(b.rec82, 2)} s` : "") },
        { t: "El lazo corre 100 veces por segundo, marcado por un temporizador", queda: true, ve: (b) => fijo(b, "ritmo"), d: (b) => (b.f82 ? `${coma(b.f82, 1)} por segundo` : "") },
        { t: "Al arrancar no pide más de 1,3 A", queda: true, ve: (b) => fijo(b, "suave"), d: (b) => (b.parte("m1").s.pico ? amps(b.parte("m1").s.pico) : "") },
      ],
      guion(b) { b.avanzar(3500); this.acciones[0].hace(b); b.avanzar(1800); this.acciones[0].hace(b); b.avanzar(1800); [0.3, 0.9].forEach((x) => { b.mover("p1", x); b.avanzar(3200); }); },
      ideas: [
        "El encoder da 11 pulsos por vuelta en el eje rápido, antes del reductor. En la rueda son 374.",
        "Contar pulsos cada 10 ms es sencillo, pero caen pocos: distingue de a 16 rpm. Medir el tiempo entre el primer pulso y el último da una lectura fina. A muy baja velocidad los dos demoran, porque casi no llegan pulsos.",
        "La prealimentación adelanta trabajo: para girar a tantas rpm hace falta cerca de tanta tensión. El PI solo corrige lo que falta, que es poco.",
        "Con más carga la velocidad cae y el integrador empieza a sumar hasta compensarla. Con más Ki vuelve antes, y pasado cierto punto oscila.",
        "El lazo necesita un ritmo parejo. Un temporizador avisa cada 10 ms, haga lo que haga el resto del programa. Con delay() el tiempo se estira según lo demás.",
        "Detenido, un motor es solo su resistencia: 12 V sobre 6 Ω son 2 A. Como el programa conoce la velocidad, calcula cuánta tensión puede dar sin pasar de 1,2 A.",
      ],
      prueba: [
        { t: "Quita la parte integral y salta la carga: ya no vuelve a la consigna.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/Ki = [\d.]+/, "Ki = 0")); } },
        { t: "Multiplica las ganancias por doce.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/Kp = ([\d.]+), Ki = ([\d.]+)/, (t, p, i) => `Kp = ${p * 12}, Ki = ${i * 12}`)); } },
        { t: "Quita el límite de corriente y arranca desde detenido.", hace: (b) => { Object.assign(b.parte("m1").s, { w: 0, pico: 0, rapida: 0 }); micro(b).cargar(b.sketch("u1").replace("u = constrain(u, 0, tope);", "u = constrain(u, 0, 1);")); } },
      ],
    },
    {
      n: 83, id: "seguidor-solar", t: "Seguidor solar de dos ejes", placa: 400, largo: 1,
      o: "Orienta un panel hacia el sol todo el día, y mide cuánto se gana de verdad.",
      partes: [["u1", "uno", { monitor: 9600 }], ["k1", "seguidor", { ciudad: "Santiago", mes: 3, nubes: 0, viento: 0 }], ["i1", "ina219", {}], ["b1", "acumulador", {}], ["f1", "fuente", { volt: 5, max: 3 }], ...[1, 2, 3, 4].map((k) => [`r${k}`, "resistencia", { ohm: 10e3 }])],
      montaje: { r1: "c3 B-3", r2: "c8 B-6", r3: "c14 B-11", r4: "c20 B-16" }, ritmos: [1, 60, 600, 1800], ritmo: 600,
      cables: [["u1.5V", "A+1", "rojo"], ["u1.GND", "B-1", "negro"], ["i1.VCC", "A+2", "rojo"], ["i1.GND", "B-2", "negro"], ["i1.SDA", "u1.A4", "verde"], ["i1.SCL", "u1.A5", "amarillo"], ["f1.-", "B-4", "negro"], ["f1.+", "k1.V+", "rojo"], ["k1.GND", "B-20", "negro"], ["k1.COM", "A+20", "rojo"], ["k1.AI", "a3", "naranjo"], ["b3", "u1.A0", "naranjo"], ["k1.AD", "a8", "azul"], ["b8", "u1.A1", "azul"], ["k1.BI", "a14", "verde"], ["b14", "u1.A2", "verde"], ["k1.BD", "a20", "violeta"], ["b20", "u1.A3", "violeta"], ["u1.9", "k1.AZ", "amarillo"], ["u1.10", "k1.EL", "blanco"], ["u1.4", "k1.VIENTO", "azul"], ["k1.P+", "i1.VIN+", "rojo"], ["i1.VIN-", "b1.+", "rojo"], ["k1.P-", "B-22", "negro"], ["b1.-", "B-21", "negro"]],
      sketch: SEGUIDOR,
      tabla: { titulo: "Energía del día, por metro cuadrado de panel", columnas: ["", "Energía"], filas: (b) => { const { s, c } = b.parte("k1"), f = c.fijo(b.parte("k1")), n = (x) => `${coma(x, 2)} kWh/m²`; return [["Con seguidor", n(s.eSigue || 0)], [`Panel fijo al norte, a ${f.inc}°`, n(s.eFijo || 0)], ["Lo que gastaron los servos", `${coma(s.eServo || 0)} mWh, de ${coma(b.parte("b1").s.mWh || 0)} que dio el panel`], ["Ganancia, ya descontados los servos", s.eFijo > 0.05 && b.parte("b1").s.mWh > 1 ? `${coma(neta83(b) * 100, 1)} %` : "—"]]; } },
      dato(b) { const { s, c } = b.parte("k1"), h = c.hora(b), m = micro(b); return `Son las ${Math.floor(h) % 24}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}, hora solar. ${s.error === null || s.error === undefined ? "Es de noche" : `El panel mira a ${coma(s.error, 1)}° del sol`}. ${["Espera", "Busca con las LDR", "Va por cálculo", "Se protege del viento"][m.ver("estado") ?? 0]}`; },
      mide(b) {
        const p = b.parte("k1"), { s } = p, m = micro(b); if (!s.sol || !corre(b)) return; const alto = Math.asin(s.sol[2]) * 57.3, h = p.c.hora(b), nubes = p.o.nubes || 0, sopla = (p.o.viento || 0) > 50, q = `${nubes}|${sopla}|${p.o.mes}|${p.o.ciudad}`; if (b.q83 !== q) { b.q83 = q; b.t83 = b.t; b.mal83 = b.t; } if (b.t - b.t83 < 120 || alto < 10) { b.mal83 = b.t; }
        if (!sopla && alto > 10 && s.error > (nubes > 0.8 ? 7 : 5)) b.mal83 = b.t; const bien = b.t - (b.mal83 ?? b.t); if (!sopla && !nubes && m.ver("estado") === 1) { if (bien > 3 * 3600) fija(b, "sigue"); } if (!sopla && nubes > 0.8 && m.ver("estado") === 2 && bien > 1500) fija(b, "calcula"); if (sopla && b.t - b.t83 > 90 && s.el > 86) fija(b, "viento"); if (alto < -3 && h > 13 && s.az < 45 && m.ver("estado") === 0) fija(b, "noche");
        if (h > 12 && alto < -2 && s.eFijo > 1 && !b.gana83) { b.gana83 = s.eSigue / s.eFijo - 1; const e = m.ver("energia"); if (e > 0 && cerca(e, (b.parte("b1").s.mWh || 0), 0.05)) fija(b, "gana"); }
      },
      revision: [
        { t: "Con cielo despejado sigue al sol a menos de 5° por tres horas", queda: true, ve: (b) => fijo(b, "sigue"), d: (b) => (b.parte("k1").s.error ? `${coma(b.parte("k1").s.error, 1)}°` : "") },
        { t: "Si se nubla, va a la posición calculada con la hora", queda: true, ve: (b) => fijo(b, "calcula") },
        { t: "Con viento fuerte se pone horizontal, y de noche vuelve al este", queda: true, ve: (b) => fijo(b, "viento", "noche") },
        { t: "Al terminar el día, mide la energía que entregó el panel", queda: true, ve: (b) => fijo(b, "gana"), d: (b) => (b.gana83 ? `ganó ${coma(b.gana83 * 100)} %` : "") },
      ],
      guion(b) { b.avanzar(6.2 * 3600e3); b.girar("k1", "nubes", 1); b.avanzar(2400e3); b.girar("k1", "nubes", 0); b.avanzar(600e3); b.girar("k1", "viento", 70); b.avanzar(400e3); b.girar("k1", "viento", 0); b.avanzar(6.6 * 3600e3); },
      curva: { titulo: "Radiación que recibe el panel", x: { t: "Hora solar", min: 6, max: 20 }, y: { t: "W/m²", min: 0, max: 1100 }, clave: (b) => String(traza83(b).length), series: (b) => { const l = traza83(b); return l.length > 1 ? [{ t: "Con seguidor", pts: l.map((x) => [x[0], x[1]]) }, { t: "Panel fijo", pts: l.map((x) => [x[0], x[2]]) }] : []; }, punto: () => null, pie: (b) => { const { s } = b.parte("k1"); return s.eFijo > 0.05 ? `Hasta ahora el seguidor lleva ${coma((s.eSigue / s.eFijo - 1) * 100, 1)} % más` : "La ganancia está en la mañana y en la tarde"; } },
      ideas: [
        "Una cruz separa las cuatro LDR. Si el sol no está justo al frente, la cruz le hace sombra a unas más que a otras. El programa mueve cada eje hasta emparejarlas.",
        "Las LDR van detrás de un filtro oscuro. A pleno sol sin filtro se saturan, y las cuatro marcan lo mismo.",
        "La zona muerta evita que tiemble persiguiendo diferencias mínimas. Y entre un ajuste y otro los servos se sueltan: sostenerlos gasta todo el día.",
        "Con nubes la luz llega de todas partes y las LDR no encuentran nada. Entonces manda la geometría: con la latitud, el día y la hora se sabe dónde está el sol.",
        "Al mediodía un panel fijo recibe casi lo mismo. La ganancia está en las puntas del día. En un cielo nublado, casi desaparece.",
        "La hora solar no es la del reloj. En Chile va atrasada, según la longitud y el horario de verano.",
        "En una planta grande el seguidor suele ser de un eje: gana casi lo mismo, con la mitad de las piezas que fallan. En el simulador solar del sitio puedes comparar inclinaciones.",
      ],
      prueba: [
        { t: "Quítale el cálculo, deja solo las LDR, y nubla el día. Se queda mirando donde estaba.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("brillo > CON_SOL", "true").replace("abs(a - az) > 6 || abs(e - el) > 6", "false")); b.girar("k1", "nubes", 1); } },
        { t: "Llévalo a Punta Arenas en junio y mira cuánto dura el día.", hace: (b) => { const p = b.parte("k1"); p.c.tecla(p, b, "Punta Arenas", true); b.girar("k1", "mes", 5); micro(b).cargar(b.sketch("u1").replace("LATITUD = -33.45", "LATITUD = -53.16").replace("DIA = 105", "DIA = 162")); } },
      ],
    },
    {
      n: 84, id: "autobalanceado", t: "Robot autobalanceado", placa: 400,
      o: "Equilibra un robot en dos ruedas, y empújalo a ver si se cae.",
      partes: [["u1", "uno", {}], ["k1", "robot", {}], ["h1", "puente", { modelo: "TB6612" }], ["f1", "acumulador", { volt: 7.4 }]],
      montaje: {}, ritmos: [1, 0.1],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["f1.+", "h1.VM", "rojo"], ["f1.-", "B-2", "negro"], ["h1.VCC", "B+2", "rojo"], ["h1.STBY", "B+3", "rojo"], ["h1.GND", "B-3", "negro"], ["u1.9", "h1.PWMA", "verde"], ["u1.7", "h1.AIN1", "azul"], ["u1.8", "h1.AIN2", "violeta"], ["h1.AO1", "k1.M1", "naranjo"], ["h1.AO2", "k1.M2", "blanco"], ["k1.VCC", "B+5", "rojo"], ["k1.GND", "B-5", "negro"], ["k1.SCL", "u1.A5", "amarillo"], ["k1.SDA", "u1.A4", "verde"], ["k1.A", "u1.2", "amarillo"], ["k1.B", "u1.3", "blanco"]],
      sketch: EQUILIBRIO,
      onda: { titulo: "Ángulo: el real y el que calcula cada método", ventana: 3, rango: [-14, 14], u: "°", canales: [{ t: "Real", v: (b) => (b.parte("k1").s.th || 0) * 57.3 }, { t: "Solo acelerómetro", v: (b) => micro(b).ver("angAcc") || 0 }, { t: "Filtro complementario", v: (b) => micro(b).ver("angulo") || 0 }] },
      tabla: { titulo: "Cuánto se equivoca cada método", columnas: ["Método", "Marca", "Error habitual"], filas: (b) => { const m = micro(b), e = b.e84 || {}; return [["Solo acelerómetro", "angAcc"], ["Solo giróscopo", "angGiro"], ["Complementario", "angulo"], ["Kalman", "kalman"]].map(([t, k]) => [t, `${coma(m.ver(k) || 0, 1)}°`, e[k] === undefined ? "—" : `${coma(Math.sqrt(e[k]), 2)}°`]); } },
      dato(b) { const { s } = b.parte("k1"); return s.caido ? "Se cayó. Toca «Pararlo de nuevo»" : !s.libre ? "Lo tienes tomado mientras el sensor se calibra" : `Lleva ${coma(b.t - (b.pie84 ?? b.t))} s de pie. Inclinado ${coma(s.th * 57.3, 1)}°, a ${coma(s.x * 100, 1)} cm de donde partió`; },
      mide(b, dt) {
        const { s } = b.parte("k1"), m = micro(b); if (!corre(b) || !s.libre || s.caido) { b.pie84 = b.t; b.e84 = undefined; b.g84 = null; return; } const real = s.th * 57.3, e = (b.e84 = b.e84 || {}); ["angAcc", "angGiro", "angulo", "kalman"].forEach((k) => { const d = ((m.ver(k) ?? 0) - real) ** 2; e[k] = (e[k] ?? d) + (d - (e[k] ?? d)) * Math.min(1, (dt || 0) / 4); }); const pie = b.t - b.pie84; if (pie > 60) { fija(b, "minuto"); if (Math.abs(s.x) < 0.12) fija(b, "lugar"); } if (pie > 20 && e.angulo < 1 && e.angAcc > 4 * e.angulo && e.kalman < 1 && e.angGiro > 4 * e.angulo) fija(b, "filtro");
        if (s.tGolpe && b.t - s.tGolpe < 0.3 && b.g84 === null) b.g84 = { t: s.tGolpe, max: 0, mal: b.t }; const g = b.g84; if (g) { g.max = Math.max(g.max, Math.abs(real)); if (Math.abs(real) > 1.8) g.mal = b.t; if (b.t - g.t > 2.5) { b.g84 = null; s.tGolpe = null; if (g.max >= 4.5 && g.mal - g.t < 2) fija(b, "empujon"); b.max84 = g.max; } }
      },
      revision: [
        { t: "Se mantiene de pie un minuto", queda: true, ve: (b) => fijo(b, "minuto"), d: (b) => (b.pie84 !== undefined ? `${coma(b.t - b.pie84)} s` : "") },
        { t: "Se recupera de un empujón que lo inclina unos 5°", queda: true, ve: (b) => fijo(b, "empujon"), d: (b) => (b.max84 ? `llegó a ${coma(b.max84, 1)}°` : "") },
        { t: "Después de un minuto sigue en su lugar", queda: true, ve: (b) => fijo(b, "lugar"), d: (b) => `${coma((b.parte("k1").s.x || 0) * 100, 1)} cm` },
        { t: "El ángulo filtrado se equivoca menos que cada sensor por separado", queda: true, ve: (b) => fijo(b, "filtro") },
      ],
      guion(b) { const k = b.parte("k1"); b.avanzar(26e3); k.c.tecla(k, b, "empuja", true); b.avanzar(37e3); },
      ideas: [
        "Es un palo de escoba en la palma de la mano. Si se va hacia adelante, las ruedas corren hacia adelante para volver a quedar debajo. Solo, siempre se cae: el equilibrio lo hace el programa, 200 veces por segundo.",
        "El acelerómetro sabe dónde está el suelo, pero tiembla con cada movimiento. El giróscopo es suave, pero suma un error chico que crece sin parar.",
        "El filtro complementario le cree al giróscopo en lo rápido y al acelerómetro en lo lento. Kalman hace lo mismo, y además calcula cuánto creerle a cada uno y estima el sesgo.",
        "Hay dos lazos. El de adentro mantiene un ángulo. El de afuera elige ese ángulo: si el robot se corrió, pide inclinarse un poco hacia el lado contrario para volver.",
        "Los motores no se mueven con poca tensión. El programa le suma medio volt a cada orden para saltarse esa zona muerta.",
        "El tiempo es crítico. Con un lazo cada 40 ms ya se tambalea. Cada 60, cuando llega la corrección el robot está en otra parte, y cae.",
        "Los dos motores van juntos al mismo canal: este robot avanza y retrocede. Para girar, cada uno necesita el suyo.",
      ],
      prueba: [
        { t: "Haz el lazo cada 60 ms en vez de cada 5.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("CADA = 5000", "CADA = 60000")); } },
        { t: "Quita el lazo de afuera: se equilibra, pero se va.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("KX = 0.3, KV = 0.45", "KX = 0, KV = 0")); } },
        { t: "Usa solo el acelerómetro.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("float th = angulo * DEG_TO_RAD;", "float th = angAcc * DEG_TO_RAD;")); } },
      ],
    },
    {
      n: 85, id: "buck", t: "Convertidor buck en lazo cerrado", placa: 400,
      o: "Baja 12 V a 5 sin convertir la diferencia en calor.",
      partes: [["u1", "uno", {}], ["k1", "buck", {}], ["f1", "fuente", { volt: 12, max: 3 }], ["i1", "ina219", {}], ["c1", "reostato", { amp: 0.5 }], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 10e3 }]],
      montaje: { r1: "c3 c7", r2: "d7 d11" }, ritmos: [1, 0.1, 0.02],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["f1.+", "k1.VIN", "rojo"], ["f1.-", "B-2", "negro"], ["k1.GND", "B-3", "negro"], ["u1.9", "k1.IN", "verde"], ["u1.8", "k1.SD", "azul"], ["k1.VOUT", "i1.VIN+", "rojo"], ["i1.VIN-", "a3", "rojo"], ["b3", "c1.1", "rojo"], ["c1.2", "B-10", "negro"], ["a7", "u1.A0", "naranjo"], ["a11", "B-9", "negro"], ["i1.VCC", "B+3", "rojo"], ["i1.GND", "B-5", "negro"], ["i1.SDA", "u1.A4", "verde"], ["i1.SCL", "u1.A5", "amarillo"]],
      sketch: BUCK,
      onda: { titulo: "Tensión de salida", ventana: 0.2, rango: [0, 6], u: "V", canales: [{ t: "Salida", v: (b) => b.v("a3", "u1.GND") ?? 0 }], marcas: [{ y: 5, t: "5 V" }] },
      curvas: [{ titulo: "Cámara lenta: el nodo donde se juntan los MOSFET", x: { t: "Microsegundos", min: 0, max: 48 }, y: { t: "Tensión, V", min: -2, max: 14 }, clave: (b) => lento85(b).k, series: (b) => [{ t: "Nodo de conmutación", pts: lento85(b).pts.map((x) => [x[0], x[1]]) }], pie: (b) => `Conmuta 62 500 veces por segundo, con ${coma((b.parte("k1").s.D || 0) * 100, 1)} % de ciclo` },
        { titulo: "Cámara lenta: corriente de la bobina", x: { t: "Microsegundos", min: 0, max: 48 }, y: (b) => { const l = lento85(b).pts.map((x) => x[2]); return { t: "Corriente, A", min: Math.min(0, Math.floor(Math.min(0, ...l) * 5) / 5), max: Math.ceil(Math.max(0.6, ...l) * 5) / 5 }; }, clave: (b) => lento85(b).k, series: (b) => [{ t: "Corriente de la bobina", pts: lento85(b).pts.map((x) => [x[0], x[2]]) }], marcas: (b) => (b.parte("k1").m ? [{ y: b.parte("k1").m.i, t: "promedio" }] : []), pie: (b) => { const q = lento85(b); return q.di ? `Sube y baja ${coma(q.di * 1000)} mA. La fórmula dice ${coma(formula85(b) * 1000)}. La salida tiembla ${coma(q.dv * 1000, 1)} mV` : "Esperando"; } }],
      dato(b) { const m = micro(b), p = b.parte("k1"); return p.m ? `Salen ${volts(b.v("a3", "u1.GND") ?? 0)} con ${amps(b.parte("c1").m ? b.parte("c1").m.i : 0)}. La placa mide ${coma(m.ver("salida") || 0, 2)} V. Al partir llegó a ${volts(p.s.voMax || 0)}` : ""; },
      mide(b) {
        const m = micro(b), p = b.parte("k1"), c = b.parte("c1"), v = b.v("a3", "u1.GND"); if (b.ini85 !== m.t0) { b.ini85 = m.t0; if (p.s) p.s.voMax = p.s.ilMax = 0; } if (!corre(b) || v === null || !p.m || !c.m) return; const bien = Math.abs(v - 5) < 0.1; if (!bien) b.mal85 = b.t; const q = b.t - (b.mal85 ?? b.t), k = `${c.o.amp}`; if (b.k85 !== k) { b.k85 = k; b.tk85 = b.t; } const mA = (m.ver("corriente") || 0);
        if (q > 0.25 && b.t - b.tk85 > 0.25 && Math.abs(mA - c.m.i) < 0.02) { if (c.o.amp <= 0.35) fija(b, "poca"); if (c.o.amp >= 0.95) fija(b, "mucha"); if (p.s.voMax < 5.25 && p.s.ilMax < 2.5) fija(b, "suave"); if (!b.r85 || b.r85 !== k) { b.r85 = k; const z = p.c.conmuta(p); if (cerca(z.di, formula85(b), 0.1)) fija(b, "rizado"); b.di85 = z.di; } }
        const s = c.s.tSalto; if (s && b.t - s > 0.12 && b.sal85 !== s) { b.sal85 = s; b.rec85 = Math.max(0, (b.mal85 ?? 0) - s); if (b.rec85 < 0.05 && bien) fija(b, "salto"); }
      },
      revision: [
        { t: "La salida queda en 5 V ±2 %, con 0,3 y con 1 A", queda: true, ve: (b) => fijo(b, "poca", "mucha"), d: (b) => { const v = b.v("a3", "u1.GND"); return v === null ? "" : volts(v); } },
        { t: "Parte de a poco, sin pasarse de 5,25 V", queda: true, ve: (b) => fijo(b, "suave"), d: (b) => (b.parte("k1").s.voMax ? `llegó a ${volts(b.parte("k1").s.voMax)}` : "") },
        { t: "Tras un salto de carga vuelve en menos de 50 ms", queda: true, ve: (b) => fijo(b, "salto"), d: (b) => (b.rec85 !== undefined ? `${coma(b.rec85 * 1000)} ms` : "") },
        { t: "El rizado de la bobina coincide con la fórmula", queda: true, ve: (b) => fijo(b, "rizado"), d: (b) => (b.di85 ? `${coma(b.di85 * 1000)} mA` : "") },
      ],
      guion(b) { const c = b.parte("c1"); b.avanzar(900); c.c.tecla(c, b, "salto", true); b.avanzar(700); c.c.tecla(c, b, "salto", true); b.avanzar(700); },
      ideas: [
        "Un regulador lineal bota como calor los 7 V que sobran. Aquí un interruptor conecta y corta 62 500 veces por segundo, y la bobina y el condensador alisan el resultado. La salida es la entrada por la fracción de tiempo conectado.",
        "Mientras conduce el MOSFET de arriba, la corriente de la bobina sube. Cuando conduce el de abajo, baja. El vaivén es (Vin − Vout)·D / (L·f): cerca de 0,47 A.",
        "Con menos de 0,23 A de carga, la corriente llega a invertirse en cada ciclo. Con un diodo abajo, en vez de un MOSFET, ahí quedaría cortada.",
        "Los dos MOSFET jamás conducen juntos: el IR2104 deja medio microsegundo entre uno y otro. Ese tiempo muerto le quita un poco a cada pulso, y el lazo lo compensa solo.",
        "Con más carga cae más tensión en las resistencias. El integrador sube el ciclo hasta volver a 5 V.",
        "Partir de golpe pediría una corriente enorme para cargar el condensador. La consigna sube en 60 ms.",
        "La potencia va en su propia placa, con el camino de la corriente bien corto. A esta velocidad, unos centímetros de cable de protoboard ya son una bobina, y levantan picos que matan al MOSFET.",
      ],
      prueba: [
        { t: "Deja el ciclo fijo, sin lazo, y salta la carga.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("OCR1A = u * 256;", "OCR1A = 0.455 * 256;")); } },
        { t: "Quita el arranque suave.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("meta = min(META, meta + META * 0.001 / SUAVE);", "meta = META;")); } },
        { t: "Pide 100 % de ciclo. El MOSFET de arriba se queda sin alimentación.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("OCR1A = u * 256;", "OCR1A = 255;")); } },
      ],
    },
    {
      n: 86, id: "mppt", t: "Cargador solar MPPT", placa: 400,
      o: "Sácale a un panel toda la potencia que tiene, y carga una batería sin dañarla.",
      partes: [["u1", "uno", {}], ["g1", "panel", { watts: 20, sol: 900, temp: 35, sombra: 0, noche: true }], ["d1", "diodo", { modelo: "1N5819" }], ["i1", "ina219", { dir: 0x40 }], ["k1", "buck", {}], ["i2", "ina219", { dir: 0x41 }], ["b1", "bateria", { carga: 0.5, rapida: 120 }], ["w1", "oled", { dir: 0x3c }]],
      montaje: { d1: "c3 c8", w1: "f22" }, ritmos: [1, 10, 0.1],
      cables: [["u1.5V", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["g1.+", "a3", "rojo"], ["a8", "i1.VIN+", "rojo"], ["i1.VIN-", "k1.VIN", "rojo"], ["k1.VOUT", "i2.VIN+", "rojo"], ["i2.VIN-", "b1.+", "rojo"], ["g1.-", "A-2", "negro"], ["k1.GND", "A-3", "negro"], ["b1.-", "A-4", "negro"], ["u1.9", "k1.IN", "verde"], ["u1.8", "k1.SD", "azul"], ["i1.VCC", "A+2", "rojo"], ["i1.GND", "A-5", "negro"], ["i1.SDA", "u1.A4", "verde"], ["i1.SCL", "u1.A5", "amarillo"], ["i2.VCC", "A+3", "rojo"], ["i2.GND", "A-6", "negro"], ["i2.SDA", "i25", "verde"], ["i2.SCL", "i24", "amarillo"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.SCL", "j24", "amarillo"], ["u1.SDA", "j25", "verde"]],
      sketch: MPPT,
      acciones: [{ t: "Pasar una nube", dice: "Pasa una nube: en un segundo tapa dos tercios del sol, y luego se va.", hace: (b) => { b.nube86 = { t: b.t, sol: b.parte("g1").o.sol, saca: 0, da: 0 }; } }, { t: "Comparar un día completo", dice: "Se sumó el día entero, cada media hora, con los dos tipos de controlador.", hace: (b) => { b.dia86 = dia86(b); b.frio86 = dia86(b, -5); } }],
      onda: { titulo: "Potencia que entrega el panel", ventana: 6, rango: [0, 24], u: "W", canales: [{ t: "La que se saca", v: (b) => potencia86(b) }, { t: "La mayor que se alcanza", v: (b) => alcance86(b) }] },
      curvas: [{ titulo: "Dónde está trabajando", x: { t: "Tensión del panel, V", min: 0, max: 24 }, y: { t: "Potencia, W", min: 0, max: 22 }, clave: (b) => { const { o } = b.parte("g1"); return `${o.sol}|${o.temp}|${o.sombra}`; }, series: (b) => { const p = b.parte("g1"); return p.C ? [{ t: "Curva del panel", pts: p.c.exacto(p).l.map(([v, i]) => [v, v * i]) }] : []; }, punto: (b) => { const { m } = b.parte("g1"); return m ? [m.v, m.v * m.i] : null; }, marcas: (b) => [{ x: piso86(b), t: "desde aquí llega el buck" }], pie: "El punto se mueve buscando la cima. Con sombra aparecen dos" }],
      tabla: { titulo: "Un día despejado", columnas: ["Controlador", "Aire a 15 °C", "Aire a −5 °C"], vacia: "Toca «Comparar un día completo».", filas: (b) => (b.dia86 ? [["PWM: el panel queda a la tensión de la batería", `${coma(b.dia86.pwm)} Wh`, `${coma(b.frio86.pwm)} Wh`], ["MPPT: el panel trabaja en su cima", `${coma(b.dia86.mppt)} Wh`, `${coma(b.frio86.mppt)} Wh`], ["Diferencia", `${coma((b.dia86.mppt / b.dia86.pwm - 1) * 100)} % más`, `${coma((b.frio86.mppt / b.frio86.pwm - 1) * 100)} % más`]] : []) },
      dato(b) { const m = micro(b), p = b.parte("g1"), q = b.parte("b1"); return !p.m || !q.m ? "" : `${["Buscando la máxima potencia", "Absorción, a 14,4 V", "Flotación, a 13,6 V", "De noche, desconectado"][m.ver("etapa") ?? 0]}. Entran ${coma(q.m.v * q.m.i, 1)} W a la batería, que va en ${Math.round(q.s.q * 100)} %. Seguimiento: ${b.ef86 ? `${coma(b.ef86 * 100, 1)} %` : "—"}${b.ef86n ? `. Durante la nube aprovechó ${coma(b.ef86n * 100, 1)} %` : ""}`; },
      mide(b, dt) {
        const m = micro(b), p = b.parte("g1"), q = b.parte("b1"); if (!corre(b) || !p.m || !q.m || !p.C || !b.parte("w1").s.on) return; const tope = alcance86(b), et = m.ver("etapa"), k = `${p.o.sol}|${p.o.temp}|${p.o.sombra}|${et}`; if (b.k86 !== k) { b.k86 = k; b.tk86 = b.t; b.ef86 = null; } const x = tope > 0.5 ? (p.m.v * p.m.i) / tope : 0; b.ef86 = b.ef86 === null || b.ef86 === undefined ? x : b.ef86 + (x - b.ef86) * Math.min(1, (dt || 0) / 0.8); const s = b.t - b.tk86;
        if (et === 0 && s > 3 && b.ef86 > 0.97 && p.o.sol >= 200) fija(b, p.o.sombra >= 0.2 && p.c.exacto(p).cima >= 2 ? "sombra" : "sigue"); const z = b.nube86; if (z) { const t = b.t - z.t, luz = t < 1 ? 1 - 0.67 * t : t < 2 ? 0.33 : t < 3 ? 0.33 + 0.67 * (t - 2) : 1, sol = Math.round((z.sol * luz) / 10) * 10; z.saca += p.m.v * p.m.i * (dt || 0); z.da += tope * (dt || 0); if (p.o.sol !== sol) b.girar("g1", "sol", sol); if (t > 3.2) { b.nube86 = null; b.ef86n = z.saca / z.da; } } if (et === 1 && s > 0.6 && Math.abs(q.m.v - 14.4) < 0.15) fija(b, "absorcion"); if (et === 2 && s > 1.5 && Math.abs(q.m.v - 13.6) < 0.15) fija(b, "flota"); if (p.o.sol === 0 && s > 1 && Math.abs(q.m.i) < 2e-3 && et === 3) fija(b, "noche");
      },
      revision: [
        { t: "Con sol estable aprovecha más de 97 % de lo que el panel puede dar", queda: true, ve: (b) => fijo(b, "sigue"), d: (b) => (b.ef86 ? `${coma(b.ef86 * 100, 1)} %` : "") },
        { t: "Absorbe a 14,4 V y después flota a 13,6 V", queda: true, ve: (b) => fijo(b, "absorcion", "flota"), d: (b) => (b.parte("b1").m ? volts(b.parte("b1").m.v) : "") },
        { t: "Con parte del panel en sombra, toma la cima más alta que alcanza", queda: true, ve: (b) => fijo(b, "sombra") },
        { t: "De noche la batería no se descarga hacia el panel", queda: true, ve: (b) => fijo(b, "noche"), d: (b) => (b.parte("b1").m ? amps(b.parte("b1").m.i) : "") },
      ],
      guion(b) { b.avanzar(7500); b.girar("g1", "sombra", 0.6); b.avanzar(14000); b.girar("g1", "sombra", 0); b.girar("b1", "carga", 0.94); b.avanzar(26000); b.girar("g1", "sol", 0); b.avanzar(2500); },
      ideas: [
        "Si conectas un panel directo a la batería, trabaja a 13 V y no a los 18 de su cima. Entrega casi la misma corriente a menos tensión, y la diferencia se pierde. Con frío el panel sube su tensión, y se pierde más.",
        "El buck hace de caja de cambios: deja al panel en su mejor tensión y le entrega a la batería menos volts con más amperes.",
        "Perturbar y observar es buscar una cima con los ojos cerrados: da un paso, y si subió, sigue por ahí. Si bajó, se devuelve. Por eso siempre baila un poco alrededor.",
        "Con paso grande llega antes y baila más. Con paso chico es al revés. De a 1 cuenta aprovecha casi todo; de a 24, un 94 %. Con nubes rápidas se puede confundir: cree que subió por su paso, y era el sol.",
        "Con sombra parcial hay dos cimas. La de la izquierda queda cerca de 8 V, y un buck solo baja tensión: con una batería de 12 V nunca llega ahí, aunque sea la más alta. Con dos paneles en serie sí llegaría, y entonces hay que recorrer todo para no quedarse en la cima falsa.",
        "Llena de golpe hasta 14,4 V. Ahí se queda y deja que la corriente baje sola. Después baja a 13,6 y la mantiene. Los valores exactos los da el fabricante, y cambian con la temperatura.",
        "De noche el panel queda como una carga. El diodo Schottky le cierra el paso, y el programa suelta la etapa. De día también hay que cuidarse: si el ciclo baja de golpe, los mismos MOSFET empujan corriente desde la batería hacia atrás. Por eso el programa lo mueve de a poco.",
      ],
      prueba: [
        { t: "Usa un paso 24 veces más grande, y mira cuánto baila el punto.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PASO = 1", "PASO = 24")); } },
        { t: "Quita el recorrido. Parte donde el panel no entrega nada, ningún paso mejora, y ahí se queda.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/\n( *)barrer\(\);/g, "").replace("barrer();\n    else", "seguir();\n    else").replace("> BARRE_CADA) barrer()", "> BARRE_CADA) seguir()")); } },
        { t: "Olvida las etapas: siempre a máxima potencia. La batería pasa de largo.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (etapa == 0 && vBat >= ABSORCION)", "if (false)").replace("if (vBat > 15) soltar();", "")); b.girar("b1", "carga", 0.95); } },
      ],
    },
    {
      n: 87, id: "spwm", t: "Inversor SPWM", placa: 400, flancos: true,
      o: "Convierte 12 V de continua en una senoide de 50 Hz, a puros interruptores.",
      partes: [["u1", "uno", { monitor: 9600 }], ["k1", "inversor", {}], ["f1", "fuente", { volt: 12, max: 3 }], ["l1", "toroide", { h: 1e-3 }], ["l2", "toroide", { h: 1e-3 }], ["x1", "pelicula", { f: 1e-5 }], ["c1", "reostato", { amp: 1, volt: 8 }]],
      montaje: { l1: "c3 c9", l2: "c14 c20", x1: "e9 e14" }, ritmos: [0.05, 0.01, 0.002],
      cables: [["f1.+", "k1.VIN", "rojo"], ["f1.-", "B-2", "negro"], ["k1.GND", "B-3", "negro"], ["u1.GND", "B-1", "negro"], ["u1.9", "k1.IN1", "verde"], ["u1.10", "k1.IN2", "amarillo"], ["u1.8", "k1.SD", "azul"], ["k1.A", "a3", "naranjo"], ["k1.B", "a20", "violeta"], ["a9", "c1.1", "naranjo"], ["a14", "c1.2", "violeta"]],
      sketch: INVERSOR,
      acciones: [{ t: "Modo unipolar", dice: "Se le mandó una u por el monitor serie.", hace: (b) => { micro(b).serie.recibir("u"); } }, { t: "Modo bipolar", dice: "Se le mandó una b por el monitor serie.", hace: (b) => { micro(b).serie.recibir("b"); } }],
      onda: { titulo: "Antes y después del filtro", ventana: 0.02, rango: [-14, 14], u: "V", disparo: { nivel: 0, canal: 1, antes: 0.02 }, canales: [{ t: "Puente", v: (b) => b.v("k1.A", "k1.B") ?? 0 }, { t: "Salida", v: (b) => b.v("a9", "a14") ?? 0 }] },
      curvas: [{ titulo: "Espectro: qué frecuencias hay", x: { t: "Frecuencia, kHz", min: 0, max: 25 }, y: { t: "Volts eficaces", min: 0, max: 9 }, clave: (b) => (b.r87 ? b.r87.n : ""), series: (b) => (b.r87 ? [["Puente", 0], ["Salida", 1]].map(([t, i]) => ({ t, pts: b.r87.de[i].h.slice(0, 501).flatMap((v, k) => (v > 0.02 ? [[k * 0.05 - 1e-3, 0], [k * 0.05, v], [k * 0.05 + 1e-3, 0]] : [])) })) : []), pie: "En unipolar, lo que sobra aparece al doble de frecuencia y es más fácil de filtrar" }],
      tabla: { titulo: "Último ciclo completo", columnas: ["", "50 Hz", "Eficaz total", "Distorsión total"], vacia: "Espera un ciclo completo.", filas: (b) => (b.r87 ? [["Puente", 0], ["Salida", 1]].map(([t, i]) => { const q = b.r87.de[i]; return [t, volts(q.v1), volts(q.rms), q.thd === null ? "—" : `${coma(q.thd * 100, 1)} %`]; }) : []) },
      dato(b) { const r = b.r87; return !r ? "Espera un ciclo completo" : `Salida: ${volts(r.de[1].v1)} eficaces de 50 Hz con ${coma((r.de[1].thd || 0) * 100, 1)} % de distorsión, en modo ${r.modo ? "unipolar" : "bipolar"}. El reloj de la simulación va lento para que veas los pulsos`; },
      mide(b, dt) { if (!b.C || !b.parte("k1").m) return; if (dt > 0) mira87(b, dt); const r = b.r87; if (!r || r.n === b.v87 || !corre(b)) return; b.v87 = r.n; const [p, s] = r.de; if (s.v1 > 7 && s.v1 < 8.5 && s.thd < 0.05 && r.i > 1.2) { fija(b, r.modo ? "uni" : "bi"); if (p.thd > 0.4) fija(b, "filtro"); if (r.cruz < 0.5) fija(b, "muerto"); } },
      revision: [
        { t: "Entrega entre 7 y 8,5 V eficaces de 50 Hz con 1 A", queda: true, ve: (b) => Boolean(b.fijas && (b.fijas.uni || b.fijas.bi)), d: (b) => (b.r87 ? volts(b.r87.de[1].v1) : "") },
        { t: "La distorsión total queda bajo 5 %, en unipolar y en bipolar", queda: true, ve: (b) => fijo(b, "uni", "bi"), d: (b) => (b.r87 && b.r87.de[1].thd !== null ? `${coma(b.r87.de[1].thd * 100, 1)} %` : "") },
        { t: "El puente entrega pulsos y el filtro deja la senoide", queda: true, ve: (b) => fijo(b, "filtro") },
        { t: "Los dos MOSFET de una rama nunca conducen juntos", queda: true, ve: (b) => fijo(b, "muerto") },
      ],
      guion(b) { b.avanzar(62); micro(b).serie.recibir("b"); b.avanzar(62); },
      ideas: [
        "Los MOSFET solo saben estar abiertos o cerrados. Si el ancho de los pulsos sigue a un seno, su promedio también. La bobina y el condensador hacen ese promedio.",
        "En bipolar, la salida salta entre +12 y −12. En unipolar, cada rama lleva su propio seno y la salida pasa por cero: los saltos son de la mitad, y ocurren el doble de veces.",
        "El filtro corta cerca de 1,1 kHz: deja intactos los 50 Hz y casi borra los 10 kHz.",
        "Al cambiar, primero se apaga un MOSFET, se espera medio microsegundo y recién se prende el otro. Sin esa espera, los dos quedan de puente entre 12 V y tierra.",
        "El máximo de la senoide es la tensión de entrada: 12 V de máximo son 8,5 V eficaces. Un inversor comercial primero sube la continua a más de 311 V, o usa un transformador a la salida. Además aísla, regula y se protege.",
        "Esta salida no se conecta a la red eléctrica. Para eso hay que estar en fase con ella y cortar en el acto si se va la luz, para no electrocutar a quien trabaja en la línea. Lo hace un equipo certificado, con autorización de la distribuidora.",
      ],
      prueba: [
        { t: "Maneja las compuertas sin los IR2104.", hace: (b) => { const k = b.parte("k1"); k.c.tecla(k, b, "directo", true); } },
        { t: "Baja los pulsos a 1 kHz. El filtro ya no alcanza.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("TOPE = 800", "TOPE = 8000").replace("PASOS = 200", "PASOS = 20")); } },
        { t: "Pide un índice de 1,3. La senoide se aplasta arriba.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("INDICE = 0.92", "INDICE = 1.3")); } },
      ],
    },
    {
      n: 88, id: "foc", t: "Control vectorial de un motor brushless", placa: 400,
      o: "Controla el torque de un motor sin escobillas, y siéntelo con el dedo.",
      partes: [["u1", "uno", { monitor: 115200 }], ["k1", "gimbal", { freno: 0 }], ["h1", "drv8313", {}], ["f1", "fuente", { volt: 12, max: 3 }]],
      montaje: {}, ritmos: [1, 0.1, 0.02],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["f1.+", "h1.VM", "rojo"], ["f1.-", "B-2", "negro"], ["h1.GND", "B-3", "negro"], ["u1.9", "h1.IN1", "verde"], ["u1.10", "h1.IN2", "amarillo"], ["u1.11", "h1.IN3", "blanco"], ["u1.8", "h1.EN", "violeta"], ["h1.OUT1", "k1.U", "rojo"], ["h1.OUT2", "k1.V", "azul"], ["h1.OUT3", "k1.W", "verde"], ["k1.VCC", "B+5", "rojo"], ["k1.GND", "B-5", "negro"], ["k1.SCL", "u1.A5", "amarillo"], ["k1.SDA", "u1.A4", "verde"]],
      sketch: VECTORIAL,
      acciones: [["Ir a 90°", "P90"], ["Ir a 200°", "P200"], ["Girar a 4 rad/s", "V4"], ["Torque parejo", "T1.5"], ["Topes virtuales", "H60"], ["Vectorial o seis pasos", "S"], ["Correr el ángulo 45°", "C45"], ["Volver a 90° justos", "C0"]].map(([t, c]) => ({ t, dice: `Se mandó ${c} por el monitor serie.`, hace: (b) => manda88(b, c) })),
      onda: { titulo: "Las tres corrientes, y las mismas vistas desde el imán", ventana: 1.5, rango: [-1.1, 1.1], u: "A", canales: [["Fase U", (s) => s.is[0]], ["Fase V", (s) => s.is[1]], ["Fase W", (s) => s.is[2]], ["d, a lo largo del imán", (s) => s.id], ["q, a 90° del imán", (s) => s.iq]].map(([t, f]) => ({ t, v: (b) => { const { s } = b.parte("k1"); return s.is ? f(s) : 0; } })) },
      curvas: [{ titulo: "Torque según el ángulo entre la corriente y el imán", x: { t: "Grados", min: 0, max: 180 }, y: { t: "Del máximo, %", min: 0, max: 110 }, clave: () => "seno", series: () => [{ t: "Seno del ángulo", pts: Array.from({ length: 91 }, (_, i) => [i * 2, 100 * Math.sin((i * Math.PI) / 90)]) }], punto: (b) => { const { s } = b.parte("k1"), m = Math.hypot(s.iq || 0, s.id || 0); return m > 0.03 ? [Math.abs(Math.atan2(s.iq, s.id)) * 57.3, (100 * Math.abs(s.iq)) / m] : null; }, pie: "A 90° todo empuja. Lo demás solo calienta el cobre" }],
      tabla: { titulo: "Rizado de torque girando a velocidad pareja", columnas: ["Conmutación", "Torque medio", "Rizado"], vacia: "Gira a 4 rad/s con el freno puesto, y prueba los dos modos.", filas: (b) => [["Vectorial", "foc"], ["Seis pasos", "seis"]].filter(([, k]) => b.rizo88 && b.rizo88[k]).map(([t, k]) => { const r = b.rizo88[k]; return [t, `${coma(r.media * 1000, 1)} mN·m`, `${coma(r.rizo * 100)} %`]; }) },
      dato(b) { const m = micro(b), { s } = b.parte("k1"); if (!s.is) return ""; const q = m.ver("modo"), c = typeof q === "number" ? String.fromCharCode(q) : q; return `${{ T: "Torque parejo", V: `Velocidad: pide ${coma(m.ver("meta") || 0, 1)} rad/s y va a ${coma(s.w, 1)}`, P: `Posición: se corre ${coma(Math.abs(error88(b)), 2)}°`, H: "Topes virtuales: gira el eje con el dedo" }[c] || "Alineando el sensor"}. ${m.ver("seisPasos") ? "Conmuta en seis pasos" : "Control vectorial"}. Hace ${coma(s.par * 1000, 1)} mN·m`; },
      mide(b, dt) { mide88(b, dt || 0); },
      revision: [
        { t: "Encuentra el desfase entre el sensor y el imán", queda: true, ve: (b) => fijo(b, "cero"), d: (b) => { const e = desfase88(b); return e === null ? "" : `se equivoca en ${coma(Math.abs(e), 1)}° eléctricos`; } },
        { t: "Mantiene una posición con menos de 1° de error, y vuelve si la empujan", queda: true, ve: (b) => fijo(b, "quieto", "vuelve"), d: (b) => `${coma(Math.abs(error88(b)), 2)}°` },
        { t: "Con la corriente corrida 45°, el torque baja cerca de un 30 %", queda: true, ve: (b) => fijo(b, "cuadra") },
        { t: "El rizado de torque es menor que en seis pasos", queda: true, ve: (b) => fijo(b, "rizado"), d: (b) => (b.rizo88 && b.rizo88.foc && b.rizo88.seis ? `${coma(b.rizo88.foc.rizo * 100)} % contra ${coma(b.rizo88.seis.rizo * 100)} %` : "") },
      ],
      guion(b) { const k = b.parte("k1"), m = (c, ms) => { manda88(b, c); b.avanzar(ms); }; b.avanzar(1700); m("P200", 900); k.c.tecla(k, b, "empuja", true); b.avanzar(1200); k.c.tecla(k, b, "sujeta", true); m("T1.5", 200); m("C45", 200); m("C0", 50); k.c.tecla(k, b, "libre", true); b.girar("k1", "freno", 8); m("V4", 1800); m("S", 1800); m("S", 100); },
      ideas: [
        "El motor tiene 7 pares de polos: por cada vuelta del eje, las corrientes dan siete. Ángulo eléctrico = 7 × ángulo del eje, menos el desfase con que quedó pegado el imán del sensor.",
        "Al partir, el programa manda la corriente hacia un ángulo conocido y el imán se alinea solo. Lo que marca el sensor en ese momento es el desfase. El roce lo deja unos grados corrido: se nota poco, porque cerca de los 90° el torque casi no cambia.",
        "Las tres corrientes son senoides que se persiguen. Clarke las resume en una flecha, y Park mira esa flecha parado sobre el imán: desde ahí ya no gira. Controlar algo quieto es fácil.",
        "La parte d va a lo largo del imán y no empuja nada. La parte q va a 90° y es puro torque. Por eso se pide d = 0.",
        "En seis pasos el campo salta de a 60°. El ángulo con el imán se mueve entre 60 y 120°, y el torque sube y baja con él: cerca de un 15 %.",
        "Los topes virtuales no existen: el motor empuja hacia el clic más cercano. Con el dedo se sienten como de metal.",
        "Aquí se controla la tensión y se supone la corriente. Un controlador completo la mide en cada fase y corrige miles de veces por segundo. Tampoco está el tirón de los dientes del estator, que en un motor real también se siente.",
      ],
      prueba: [
        { t: "Olvida el desfase: pon el cero en cualquier parte.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("cero = sentido * PARES * angulo;", "cero = sentido * PARES * angulo + 1.6;")); } },
        { t: "Dile que el motor tiene 6 pares de polos. Cerca de donde alineó parece andar bien; media vuelta más allá pierde el control.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PARES = 7", "PARES = 6")); } },
        { t: "Cruza dos fases. El programa se da cuenta y gira al revés.", hace: (b) => { b.cables.filter((w) => [w.a, w.b].some((x) => x === "k1.V" || x === "k1.W")).forEach((w) => b.quitarCable(w)); b.unir("h1.OUT2", "k1.W", "verde"); b.unir("h1.OUT3", "k1.V", "azul"); micro(b).reiniciar(); } },
      ],
    },
    {
      n: 89, id: "plc", t: "PLC casero", placa: 400,
      o: "Construye el controlador que manda un tablero, y prográmalo con contactos.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["e1", "entradas8", {}], ["r1", "reles4", {}], ["k1", "fuerza", { modo: "directo", ladder: LADDER89.directo }], ["f1", "fuente", { volt: 24, max: 3 }], ["x1", "max485", { v3: true }], ["w1", "hmi", { dir: 1, baud: 9600 }]],
      montaje: {}, ritmos: [1, 0.1], aLado: ["k1", "e1"],
      cables: [["u1.3V3", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["f1.+", "k1.24V", "rojo"], ["f1.-", "k1.0V", "negro"], ["k1.0V2", "e1.0V", "negro"], ["k1.S1", "e1.E1", "verde"], ["k1.S2", "e1.E2", "rojo"], ["k1.S3", "e1.E3", "blanco"], ["k1.F1", "e1.E4", "amarillo"], ["k1.EM", "e1.E5", "naranjo"], ["k1.KA1", "e1.E6", "azul"], ["k1.KA2", "e1.E7", "azul"], ["k1.KA3", "e1.E8", "azul"], ["e1.GND", "A-2", "negro"], ...[32, 33, 25, 26, 27, 14, 13, 23].map((n, i) => [`e1.S${i + 1}`, `u1.${n}`, ["verde", "rojo", "blanco", "amarillo", "naranjo", "azul", "azul", "azul"][i]]), ["r1.VCC", "A+3", "rojo"], ["r1.JD", "u1.VIN", "rojo"], ["r1.GND", "A-3", "negro"], ...[18, 19, 21, 22].map((n, i) => [`u1.${n}`, `r1.IN${i + 1}`, "violeta"]), ["k1.24E", "r1.COM", "rojo"], ["r1.NA1", "k1.KM1", "naranjo"], ["r1.NA2", "k1.KM2", "naranjo"], ["r1.NA3", "k1.KM3", "naranjo"], ["r1.NA4", "k1.HL", "naranjo"], ["x1.VCC", "A+5", "rojo"], ["x1.GND", "A-5", "negro"], ["u1.17", "x1.DI", "verde"], ["u1.16", "x1.RO", "azul"], ["u1.4", "j12", "violeta"], ["i12", "x1.DE", "violeta"], ["h12", "x1.RE", "violeta"], ["x1.A", "w1.A", "amarillo"], ["x1.B", "w1.B", "blanco"], ["w1.GND", "A-7", "negro"]],
      sketch: PLC,
      ladder: { titulo: "Programa en contactos", de: (b) => b.parte("k1").o.ladder, pone: (b, g) => { b.parte("k1").o.ladder = g; }, imagen: (b) => (micro(b).it ? micro(b).ver("imagen") || 0 : 0), carga: (b) => carga89(b) },
      acciones: [["Marcha y parada", "directo"], ["Inversión de giro", "inversion"], ["Estrella-triángulo", "estrella"]].map(([t, k]) => ({ t, dice: `Quedó cargado el programa de ${MODOS89[k]}, y el tablero de fuerza con esa conexión.`, hace: (b) => practica89(b, k) })).concat([{ t: "Colgar la tarea del barrido", dice: "El barrido quedó en un ciclo sin fin. Mira qué hace la vigilancia.", hace: (b) => manda89(b, "X") }]),
      onda: { titulo: "Entradas y contactores en el tiempo", ventana: 6, rango: [0, 1.15], carriles: true, canales: [["Marcha", (s) => s.marcha], ["K1", (s) => s.k && s.k[0]], ["K2", (s) => s.k && s.k[1]], ["K3", (s) => s.k && s.k[2]]].map(([t, f]) => ({ t, v: (b) => (f(b.parte("k1").s) ? 1 : 0) })) },
      tabla: { titulo: "Las tareas del ESP32", columnas: ["Tarea", "Prioridad", "Cada", "Qué hace"], filas: (b) => { const m = micro(b); return [["Vigilancia", "4", "50 ms", m.ver("falla") ? "Llevó las salidas a reposo" : "Revisa que el barrido siga vivo"], ["Barrido", "3", "10 ms", m.ver("colgar") ? "Colgado" : `Demora ${m.ver("dura") || 0} µs, y a lo más ${m.ver("peor") || 0}. Se atrasó ${m.ver("atraso") || 0} µs`], ["Comunicaciones", "2", "2 ms", `Contestó ${m.ver("pedidos") || 0} pedidos Modbus`]]; } },
      dato(b) { const m = micro(b), { s, o } = b.parte("k1"); return !s.k ? "" : `Conexión: ${MODOS89[o.modo]}. ${s.em ? "Emergencia apretada: no hay 24 V para los contactores" : m.ver("falla") ? "El barrido se colgó y las salidas quedaron en reposo. Reinicia la placa" : `Motor al ${coma(Math.abs(s.w) * 100)} %${s.w < -0.02 ? ", hacia atrás" : ""}`}`; },
      mide(b) { mide89(b); },
      revision: [
        { t: "Marcha y parada: arranca, se retiene y para", queda: true, ve: (b) => fijo(b, "retiene") },
        { t: "Inversión: no pasa de adelante a atrás sin parar", queda: true, ve: (b) => fijo(b, "cruce", "invierte") },
        { t: "Estrella-triángulo: cambia a los 3 s y nunca junta K2 con K3", queda: true, ve: (b) => fijo(b, "triangulo") },
        { t: "Las 8 entradas responden, y el térmico para el motor y enciende la luz de falla", queda: true, ve: (b) => fijo(b, "entradas", "termico") },
        { t: "Barre cada 10 ms, y el panel lo lee por Modbus", queda: true, ve: (b) => fijo(b, "barrido"), d: (b) => (micro(b).ver("peor") ? `${micro(b).ver("peor")} µs de trabajo` : "") },
        { t: "La emergencia corta por cableado, aunque el programa siga mandando", queda: true, ve: (b) => fijo(b, "cable") },
        { t: "Con el barrido colgado, las salidas quedan en reposo", queda: true, ve: (b) => fijo(b, "reposo") },
        { t: "El campo y la lógica no comparten tierra", ok: (b) => Boolean(b.parte("k1").m) && b.red("k1.0V") !== b.red("u1.GND") && b.red("k1.0V") === b.red("e1.0V") },
      ],
      guion(b) {
        const k = b.parte("k1"), a = (id, ms = 120) => { k.c.tecla(k, b, id, true); b.avanzar(ms); k.c.tecla(k, b, id, false); b.avanzar(ms); }; b.avanzar(900); practica89(b, "directo"); b.avanzar(150); a("marcha"); b.avanzar(300); a("parada"); a("marcha"); a("termico", 100); a("termico", 60);
        practica89(b, "inversion"); b.avanzar(150); a("marcha"); a("atras"); a("parada"); a("atras"); b.avanzar(200); a("parada"); practica89(b, "estrella"); b.avanzar(150); a("marcha"); b.avanzar(3300); k.c.tecla(k, b, "emergencia", true); b.avanzar(120); k.c.tecla(k, b, "emergencia", true); b.avanzar(100); practica89(b, "directo"); b.avanzar(150); a("marcha"); manda89(b, "X"); b.avanzar(300);
      },
      ideas: [
        "Cada entrada pide (24 − 1,2) / 2200 = 10 mA, y su resistencia disipa 0,24 W. Por eso es de ½ W. Entre el campo y el ESP32 solo pasa luz: un cable de 24 V mal puesto no llega a la lógica.",
        "Un PLC repite siempre lo mismo: toma una foto de las entradas, resuelve los renglones de arriba a abajo y recién ahí mueve las salidas. Todos los renglones ven la misma foto.",
        "Este programa usa los mismos contactos y bobinas que el editor del simulador industrial del sitio, con sus temporizadores de 3 s. Si dos renglones terminan en la misma bobina, basta que uno se cumpla.",
        "La parada va con un contacto cerrado. Si se corta su cable, el motor para solo. Con uno abierto, el mismo corte te dejaría sin parada y sin aviso.",
        "La vigilancia tiene más prioridad que el barrido. Por eso puede quitarle el turno, aunque se haya quedado pegado, y soltar las salidas.",
        "La emergencia corta los 24 V de los contactores con su propio contacto. Además avisa al programa, pero no depende de él.",
        "Es un modelo para aprender. En una máquina de verdad, la emergencia lleva un relé de seguridad, y los contactores se enclavan entre ellos con sus auxiliares.",
      ],
      prueba: [
        { t: "Dale a la vigilancia menos prioridad que al barrido, parte el motor y cuelga el barrido.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("4096, NULL, 4, NULL, 1);", "4096, NULL, 1, NULL, 1);")); b.avanzar(700); const k = b.parte("k1"); practica89(b, "directo"); b.avanzar(200); k.c.tecla(k, b, "marcha", true); b.avanzar(150); k.c.tecla(k, b, "marcha", false); b.avanzar(150); manda89(b, "X"); } },
        { t: "Carga una inversión sin enclavamiento y aprieta los dos sentidos. Se nota.", hace: (b) => { const k = b.parte("k1"); practica89(b, "inversion", "I1 I2>Q1;Q1 I2>Q1;I3 I2>Q2;Q2 I2>Q2"); b.avanzar(200); ["marcha", "atras"].forEach((t) => { k.c.tecla(k, b, t, true); b.avanzar(120); k.c.tecla(k, b, t, false); }); } },
        { t: "Cambia las resistencias de entrada por otras de 220 Ω.", hace: (b) => { b.parte("e1").o.r = 220; b.rearmar(); } },
      ],
    },
    {
      n: 90, id: "analizador-trifasico", t: "Analizador de red trifásico", placa: 400, trafico: true,
      o: "Reúne todo: mide una obra completa, encuentra sus armónicos y guarda lo que le pasa a la red.",
      partes: [["u1", "esp32", { monitor: 115200, rotulo: "Analizador" }], ["a1", "atm90e32", {}], ["k1", "obra", { obra: 0 }], ["w1", "tft", {}], ["m1", "sd", { rotulo: "Tarjeta" }], ["c1", "ds3231", { fecha: "2026-12-30T09:00:00Z" }], ["x1", "max485", { v3: true }], ["h1", "hmi", { dir: 1, baud: 9600, reg: 36, n: 6, campos: [["Potencia", "W", 0], ["Neutro", "A", 2], ["THD L1", "%", 1]] }], ["r1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["t1", "scada", { rotulo: "SCADA de la obra", unidad: 1, f: 4, reg: 36, n: 2, u: "W", ms: 500 }], ["t2", "broker", { tls: true }]],
      montaje: {}, ritmos: [1, 0.2], aLado: ["k1", "h1", "a1"], fila: 88,
      cables: [["u1.3V3", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["a1.VCC", "A+2", "rojo"], ["a1.GND", "A-2", "negro"], ["k1.VA", "a1.UA", "rojo"], ["k1.VB", "a1.UB", "azul"], ["k1.VC", "a1.UC", "verde"], ["k1.IA", "a1.IA", "rojo"], ["k1.IB", "a1.IB", "azul"], ["k1.IC", "a1.IC", "verde"], ["k1.COM", "a1.REF", "negro"], ["a1.AU1", "u1.36", "rojo"], ["a1.AU2", "u1.39", "azul"], ["a1.AU3", "u1.34", "verde"], ["a1.AI1", "u1.35", "rojo"], ["a1.AI2", "u1.32", "azul"], ["a1.AI3", "u1.33", "verde"], ["u1.18", "a3", "amarillo"], ["u1.23", "a5", "blanco"], ["u1.19", "a8", "violeta"], ["b3", "a1.SCK", "amarillo"], ["b5", "a1.MOSI", "blanco"], ["b8", "a1.MISO", "violeta"], ["c3", "w1.SCK", "amarillo"], ["c5", "w1.MOSI", "blanco"], ["d3", "m1.SCK", "amarillo"], ["d5", "m1.MOSI", "blanco"], ["c8", "m1.MISO", "violeta"], ["u1.5", "a1.CS", "naranjo"], ["u1.14", "w1.CS", "naranjo"], ["u1.27", "w1.DC", "azul"], ["u1.13", "m1.CS", "naranjo"], ["w1.VCC", "A+4", "rojo"], ["w1.RST", "A+5", "rojo"], ["w1.LED", "A+6", "rojo"], ["w1.GND", "A-4", "negro"], ["m1.VCC", "u1.VIN", "rojo"], ["m1.GND", "A-5", "negro"], ["c1.VCC", "A+8", "rojo"], ["c1.GND", "A-8", "negro"], ["c1.SDA", "u1.21", "verde"], ["c1.SCL", "u1.22", "amarillo"], ["x1.VCC", "A+10", "rojo"], ["x1.GND", "A-10", "negro"], ["u1.17", "x1.DI", "verde"], ["u1.16", "x1.RO", "azul"], ["u1.4", "j14", "violeta"], ["i14", "x1.DE", "violeta"], ["h14", "x1.RE", "violeta"], ["x1.A", "h1.A", "amarillo"], ["x1.B", "h1.B", "blanco"], ["h1.GND", "A-12", "negro"]],
      sketch: ANALIZADOR,
      acciones: [{ t: "Hueco en L2", dice: "L2 baja a 60 % durante 0,4 s, como cuando parte un motor grande en la línea.", hace: (b) => evento90(b, "hueco", 1, 0.4) }, { t: "Elevación en L1", dice: "L1 sube 18 % durante 0,5 s.", hace: (b) => evento90(b, "elevacion", 0, 0.5) }, { t: "Desbalance, poner o quitar", dice: "L3 cambia 7 % respecto de las otras.", hace: (b) => evento90(b, "desbalance", 2) }, { t: "Cruzar dos fases, poner o quitar", dice: "L2 y L3 cambian de lugar en la acometida. Los motores girarían al revés.", hace: (b) => evento90(b, "secuencia", 0) },
        { t: "Dejar solo lo electrónico", dice: "Quedan las luces y los enchufes. Mira el neutro.", hace: (b) => { const p = b.parte("k1"); p.c.deja(p, b, (c) => c.forma === "fuente" || c.forma === "mixta"); } }, { t: "Conectar todo", dice: "Toda la obra está andando.", hace: (b) => { const p = b.parte("k1"); p.c.deja(p, b, () => true); } }, { t: "Un desconocido manda escribir por Modbus", dice: "Mira qué le contesta.", hace: (b) => ajeno90(b) }, { t: "Un falso broker, poner o quitar", hace: (b) => { const si = !b.wifi.desvios.has("broker.local"); impostor90(b, si); return { dice: si ? "Un equipo ajeno contesta por el nombre del broker, con otro certificado." : "Volvió el broker verdadero." }; } }],
      curvas: [{ titulo: "Las corrientes de la obra en un ciclo", x: { t: "Milisegundos", min: 0, max: 20 }, y: (b) => { const f = caja90(b), m = Math.max(5, ...f.i, f.in) * 1.9; return { t: "A", min: -Math.ceil(m / 5) * 5, max: Math.ceil(m / 5) * 5 }; }, clave: (b) => caja90(b).key, series: (b) => { const p = b.parte("k1"), f = caja90(b); return [["L1", (t) => p.c.onda(p, b, "I", 0, t)], ["L2", (t) => p.c.onda(p, b, "I", 1, t)], ["L3", (t) => p.c.onda(p, b, "I", 2, t)], ["Neutro", (t) => { let v = 0; for (let h = 1; h < 26; h++) v += f.N[h][0] * Math.sin(h * p.c.W * t) + f.N[h][1] * Math.cos(h * p.c.W * t); return v * Math.SQRT2; }]].map(([t, g]) => ({ t, pts: Array.from({ length: 201 }, (_, i) => [i / 10, g(i / 1e4)]) })); }, pie: "Tres corrientes corridas 120° se cancelan en el neutro. Sus terceros armónicos, no" },
        { titulo: "Armónicos medidos por el ESP32", x: { t: "Orden", min: 0, max: 26 }, y: (b) => { const m = micro(b).ver("nh"), f = caja90(b), x = Math.max(1, ...f.ih.map((z) => Math.max(...z.slice(2))), ...(m ? Array.from(m).slice(2) : [])); return { t: "A eficaces, desde el orden 2", min: 0, max: Math.ceil(x * 11) / 10 }; }, clave: (b) => micro(b).ver("vueltas") || 0, series: (b) => { const m = micro(b), ih = m.ver("ih"), nh = m.ver("nh"); return ih && nh ? [["L1", ih[0], -0.24], ["L2", ih[1], -0.08], ["L3", ih[2], 0.08], ["Neutro", nh, 0.24]].map(([t, z, d]) => ({ t, pts: Array.from({ length: 24 }, (_, i) => i + 2).flatMap((h) => [[h + d - 1e-3, 0], [h + d, z[h]], [h + d + 1e-3, 0]]) })) : []; }, pie: "Los órdenes 3, 9, 15 y 21 se suman en el neutro" }],
      tabla: { titulo: "Lo que mide, contra el valor exacto", columnas: ["", "L1", "L2", "L3", "Error mayor"], vacia: "Todavía parte.", filas: (b) => { const f = caja90(b); return filas90(b).map(({ n, x, y, d }) => { const base = (k) => Math.max(Math.abs(y[k]), n.startsWith("React") ? f.s[k] : n.startsWith("Neutro") ? Math.max(...f.i) : 0.05); return [n, ...[0, 1, 2].map((k) => (k < x.length ? coma(x[k], d) : "")), `${coma(100 * Math.max(...y.map((v, k) => Math.abs(x[k] - v) / base(k))), 2)} %`]; }).concat([["Distorsión, %, y error en los armónicos", ...Array.from(micro(b).ver("thd") || []).map((v) => coma(v, 1)), b.e90 === undefined ? "—" : `${coma(100 * b.e90, 2)} %`]].filter((l) => l.length === 5)); } },
      dato(b) { const l = lineas90(b), u = l[l.length - 1], m = micro(b); return `${b.parte("k1").c.NOMBRES[b.parte("k1").o.obra || 0]}. ${u ? `Último evento: ${u[1]} en ${u[2]}, ${u[1] === "secuencia" ? "" : `${coma(Number(u[3]) / 10, 1)} ${u[1] === "desbalance" ? "%" : "V"}, `}${coma(Number(u[4]))} ms, a las ${u[0].slice(11)}` : "Sin eventos en la tarjeta"}. Publicó ${m.ver("publicados") || 0} mensajes`; },
      mide(b) { mide90(b); },
      revision: [
        { t: "Tensiones, corrientes, potencias, factor y neutro, a menos de 1 % del valor exacto", queda: true, ve: (b) => fijo(b, "calza") },
        { t: "Armónicos hasta el 25 y distorsión total, iguales al cálculo", queda: true, ve: (b) => fijo(b, "armonicos"), d: (b) => (b.e90 === undefined ? "" : `se aparta ${coma(100 * b.e90, 2)} %`) },
        { t: "Con cargas electrónicas, los terceros armónicos se suman en el neutro", queda: true, ve: (b) => fijo(b, "neutro") },
        { t: "La tarjeta guarda los cuatro tipos de evento, con fecha y duración", queda: true, ve: (b) => fijo(b, "ev hueco", "ev elevacion", "ev desbalance", "ev secuencia"), d: (b) => { const n = ["hueco", "elevacion", "desbalance", "secuencia"].filter((x) => fijo(b, `ev ${x}`)).length; return `${n} de 4`; } },
        { t: "Entrega sus datos por Modbus TCP, por RS-485 y por MQTT con TLS", queda: true, ve: (b) => fijo(b, "tcp", "rtu", "mqtt") },
        { t: "Rechaza una escritura ajena y un broker falso", queda: true, ve: (b) => fijo(b, "niega", "impostor") },
      ],
      guion(b) { const A = this.acciones; b.avanzar(4500); A[0].hace(b); b.avanzar(900); A[1].hace(b); b.avanzar(1000); A[2].hace(b); b.avanzar(1500); A[2].hace(b); b.avanzar(700); A[3].hace(b); b.avanzar(600); A[3].hace(b); b.avanzar(600); A[4].hace(b); b.avanzar(1200); A[5].hace(b); A[6].hace(b); b.avanzar(1500); A[7].hace(b); b.avanzar(5500); A[7].hace(b); },
      ideas: [
        "El ATM90E32 mide las tres fases a la vez, y entrega tensiones, corrientes, potencias, factor y neutro ya calculados. También avisa huecos, elevaciones y fases cruzadas con un bit cada uno.",
        "Los armónicos los calcula el ESP32: toma 64 muestras de un ciclo y pregunta cuánto se parecen a un seno de 50 Hz, a uno de 100, y así hasta 1250 Hz. No encontré registros de armónicos ni de distorsión en el controlador de ESPHome, y no pude abrir la hoja de datos para confirmarlo.",
        "Tres corrientes iguales y corridas 120° suman cero en el neutro. El tercer armónico corre 3 × 120 = 360°: llega igual en las tres, y se suma. Por eso un edificio lleno de computadores puede cargar su neutro más que sus fases.",
        "Un fasor que se adelanta es capacitivo, y uno que se atrasa es inductivo. En los motores la corriente viene atrasada.",
        "Los umbrales de hueco, elevación y desbalance los eliges tú aquí. En un informe de verdad salen de la norma que corresponda.",
        "Nadie puede escribir por Modbus, y por MQTT cada lado muestra su certificado. Son las defensas de los proyectos 75 y 80, ahora en un instrumento.",
        "Las cargas son las de una plantilla del sitio, con las corrientes que calcula el módulo de cargas. Trabajan todas a plena carga, y la caja no genera nada sobre el armónico 25.",
        "El conversor del ESP32 real tiene ruido y no es parejo en sus extremos. Para armónicos de verdad conviene uno externo.",
        "El lado de red va en una caja cerrada, con fusibles y aislación, y lo instala solo una persona con licencia, sin tensión. Un secundario de pinza jamás se deja abierto.",
      ],
      prueba: [
        { t: "Cruza dos pinzas. Las corrientes se ven bien, y las potencias salen mal.", hace: (b) => { b.cables.filter((w) => [w.a, w.b].some((x) => x === "a1.IA" || x === "a1.IB")).forEach((w) => b.quitarCable(w)); b.unir("k1.IA", "a1.IB", "rojo"); b.unir("k1.IB", "a1.IA", "azul"); } },
        { t: "Olvida la calibración: deja las ganancias que trae el chip.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("GANANCIA_U = 20200, GANANCIA_I = 27961", "GANANCIA_U = 32768, GANANCIA_I = 32768")); } },
        { t: "Mide con 16 muestras por ciclo. Los armónicos altos se disfrazan de bajos.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("N = 64, ORDEN = 25", "N = 16, ORDEN = 25")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica9;
