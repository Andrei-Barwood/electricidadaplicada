/* Laboratorio de electrónica, bloque 7: medición eléctrica. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica7 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const pantalla = (b, id = "l1") => b.parte(id).c.texto(b.parte(id)), cerca = (v, meta, e) => Math.abs(v / meta - 1) <= e, E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

  const TRAZADOR = `// Trazador de curvas: barre la tensión y mide la corriente en 100 ohm
#include <Wire.h>
#include <Adafruit_MCP4725.h>

const float R_MEDIDA = 100, R_BASE = 100000;
const float VT = 0.02585;                   // tensión térmica a 27 °C
Adafruit_MCP4725 tension, base;             // 0x60 barre; 0x61 alimenta la base

float v = 0, mA = 0;                        // último punto
float ideal = 0, interna = 0, v1mA = 0;     // resultados del diodo
float ganancia = 0, microBase = 0, vceGanancia = 0;   // y del transistor
int barridos = 0;

float leer(int pin) {
  long suma = 0;
  for (int i = 0; i < 8; i++) suma += analogRead(pin);
  return (suma / 8.0 + 0.5) * 5 / 1024;
}

void punto(float voltios) {                 // aplica una tensión y mide
  tension.setVoltage(constrain(voltios / 5 * 4096, 0, 4095), false);
  delay(1);
  float arriba = leer(A0);
  v = leer(A1);
  mA = max(0, (arriba - v) / R_MEDIDA * 1000);
}

void mandar(float escalon) {                // escalón de base; tensión; corriente
  Serial.print(escalon, 0);
  Serial.print(";");
  Serial.print(v, 3);
  Serial.print(";");
  Serial.println(mA, 3);
}

// En un diodo, V = n·VT·ln(I) + I·Ri + c. Con cientos de puntos y mínimos cuadrados
// se despejan n, Ri y c: los saltos de 5 mV del conversor se compensan entre todos
void diodo() {
  float N = 0, L = 0, I = 0, V = 0, LL = 0, II = 0, LI = 0, LV = 0, IV = 0;
  float ultima = -1;
  for (float x = 0; x < 5; x += mA > 0.2 && mA < 5 ? 0.004 : 0.04) {    // pasos finos en la rodilla
    punto(x);
    if (x - ultima > 0.1) { mandar(0); ultima = x; }
    if (mA < 0.5) continue;                 // más abajo, un salto pesa demasiado
    float l = log(mA);
    N++;
    L += l; I += mA; V += v;
    LL += l * l; II += mA * mA; LI += l * mA;
    LV += l * v; IV += mA * v;
  }
  if (N < 20) return;
  float a = LL - L * L / N, b = LI - L * I / N, d = II - I * I / N;
  float p = LV - L * V / N, q = IV - I * V / N, det = a * d - b * b;
  float porLn = (p * d - q * b) / det, porMa = (a * q - b * p) / det;
  ideal = porLn / VT;
  interna = porMa * 1000;
  v1mA = (V - porLn * L - porMa * I) / N + porMa;      // con 1 mA el logaritmo vale cero
}

void transistor() {
  for (int uA = 5; uA <= 25; uA += 5) {
    base.setVoltage((uA * R_BASE / 1e6 + 0.65) / 5 * 4096, false);     // Ib = (V - 0,65) / 100 k
    for (float x = 0; x <= 5; x += 0.3) { punto(x); mandar(uA); }
    if (uA == 20) {
      punto(4);
      ganancia = mA * 1000 / uA;
      microBase = uA;
      vceGanancia = v;
    }
  }
  base.setVoltage(0, false);
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  tension.begin(0x60);
  base.begin(0x61);
  base.setVoltage(0, false);
}

void loop() {
  punto(5);                                 // sin corriente de base, un transistor no conduce
  bool esTransistor = mA < 0.1;
  Serial.println("inicio");
  if (esTransistor) transistor();
  else diodo();
  Serial.println("fin");
  Serial.flush();
  barridos++;
  delay(200);
}
`;

  return [
    {
      n: 61, id: "ohmetro", t: "Óhmetro autorrango", placa: 400,
      o: "Mide desde 10 Ω hasta 1 MΩ, eligiendo solo la escala que mejor sirve.",
      partes: [["u1", "uno", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ...[100, 1e3, 1e4, 1e5, 1e6].map((ohm, i) => [`r${i + 1}`, "resistencia", { ohm }]), ["m1", "muestra", { tipo: "r", v: 4700, lista: [["10 Ω", 10], ["220 Ω", 220], ["1 kΩ", 1000], ["4,7 kΩ", 4700], ["47 kΩ", 47e3], ["330 kΩ", 330e3], ["1 MΩ", 1e6], ["Abiertas", 1e8], ["En corto", 0.05]] }]],
      montaje: { r1: "h4 A+3", r2: "h9 A+7", r3: "h15 A+12", r4: "h21 A+17", r5: "h27 A+22", m1: "c10 c16" }, ritmos: [1],
      cables: [["u1.5V", "l1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["u1.2", "j4", "azul"], ["u1.3", "j9", "azul"], ["u1.4", "j15", "azul"], ["u1.5", "j21", "azul"], ["u1.6", "j27", "azul"], ["u1.A0", "A+1", "naranjo"], ["A+8", "a10", "naranjo"], ["a16", "B-13", "negro"]],
      sketch: `// Óhmetro que elige su rango
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int N = 5;
const int PINES[N] = {2, 3, 4, 5, 6};
const float REFERENCIA[N] = {100, 1000, 10000, 100000, 1000000};
const float PIN_OHMS = 25;                  // lo que resiste la salida del pin

LiquidCrystal_I2C lcd(0x27, 16, 2);
float rx = 0, cuenta = 0;
int rango = 0, estado = 0;                  // 0 bien, 1 abierto, 2 en corto

float medir(int k) {                        // la referencia k empuja; las otras no molestan
  pinMode(PINES[k], OUTPUT);
  digitalWrite(PINES[k], HIGH);
  delay(k == N - 1 ? 8 : 2);                // con 1 M el pin se demora más en asentarse
  long suma = 0;
  for (int i = 0; i < 32; i++) suma += analogRead(A0);
  digitalWrite(PINES[k], LOW);
  pinMode(PINES[k], INPUT);
  return suma / 32.0;
}

void mostrar() {
  lcd.setCursor(0, 0);
  if (estado == 1) { lcd.print("Puntas abiertas "); lcd.setCursor(0, 1); lcd.print("                "); return; }
  if (estado == 2) { lcd.print("En corto        "); lcd.setCursor(0, 1); lcd.print("                "); return; }
  char numero[10], fila[17];
  float v = rx;
  const char* unidad = "ohm";
  if (v >= 1e6) { v /= 1e6; unidad = "Mohm"; }
  else if (v >= 1000) { v /= 1000; unidad = "kohm"; }
  dtostrf(v, 1, v < 10 ? 2 : v < 100 ? 1 : 0, numero);
  sprintf(fila, "%s %s", numero, unidad);
  while (strlen(fila) < 16) strcat(fila, " ");
  lcd.print(fila);
  lcd.setCursor(0, 1);
  sprintf(fila, "R%d  lectura %4d", rango + 1, (int)cuenta);
  lcd.print(fila);
}

void setup() {
  for (int i = 0; i < N; i++) pinMode(PINES[i], INPUT);
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  float mejor = 9999, primera = 0, ultima = 0;
  for (int k = 0; k < N; k++) {
    float n = medir(k);
    if (k == 0) primera = n;
    if (k == N - 1) ultima = n;
    if (fabs(n - 512) < mejor) {            // la más cercana a la mitad es la más exacta
      mejor = fabs(n - 512);
      rango = k;
      cuenta = n;
    }
  }
  estado = ultima > 1000 ? 1 : primera < 6 ? 2 : 0;
  rx = (REFERENCIA[rango] + PIN_OHMS) * cuenta / (1023 - cuenta);
  mostrar();
  delay(60);
}
`,
      acciones: [{ t: "Resistencia sorpresa", dice: "Léela primero por sus colores. Después mira la pantalla.", hace: (b) => { const p = b.parte("m1"), k = Math.floor(((b.t * 7919) % 1) * 60); p.c.sorpresa(p, b, E12[k % 12] * 10 ** Math.floor(k / 12)); } }],
      dato(b) { const p = b.parte("m1"), m = micro(b), rx = m.ver("rx"); return !rx ? "" : p.s.oculto ? `La pantalla marca ${pantalla(b)[0].trim()}. ¿Es lo que leíste en los colores?` : `Hay ${p.c.dice(p)}${m.ver("estado") ? "" : `. Error de la medida: ${coma((rx / p.o.v - 1) * 100, 1)} %`}`; },
      mide(b) { const m = micro(b), p = b.parte("m1"), { v } = p.o, q = estable(b, "m61", v), f = pantalla(b)[0]; if (!corre(b) || q < 0.42) return; const e = m.ver("estado"), rx = m.ver("rx"); if (v > 5e7) { if (e === 1 && /abiertas/.test(f)) vio(b, "abierto"); } else if (v < 0.5) { if (e === 2 && /corto/.test(f)) vio(b, "corto"); } else if (!e && cerca(rx, v, 0.03) && /ohm/.test(f)) { vio(b, `d${Math.floor(Math.log10(v) + 1e-9)}`); if (entre(m.ver("cuenta"), 280, 740)) vio(b, `r${m.ver("rango")}`); } },
      revision: [
        { t: "De 10 Ω a 1 MΩ, el error es menor que 3 %", ve: (b) => visto(b, "d1", "d2", "d3", "d4", "d5", "d6"), d: (b) => { const n = [1, 2, 3, 4, 5, 6].filter((k) => visto(b, `d${k}`)).length; return n ? `${n} de 6 décadas` : ""; } },
        { t: "Usa las cinco escalas, cada una con la lectura cerca de la mitad", ve: (b) => visto(b, "r0", "r1", "r2", "r3", "r4"), d: (b) => (micro(b).ver("cuenta") ? `lectura ${coma(micro(b).ver("cuenta"))}` : "") },
        { t: "Con las puntas abiertas o en corto, lo dice", ve: (b) => visto(b, "abierto", "corto") },
      ],
      guion(b) { [10, 220, 1000, 4700, 47e3, 330e3, 1e6, 1e8, 0.05].forEach((v) => { b.girar("m1", "v", v); b.avanzar(560); }); },
      curva: { titulo: "Cuánto pesa una sola cuenta de error", x: { t: "Lectura del conversor", min: 0, max: 1023 }, y: { t: "Error, %", min: 0, max: 4 }, series: () => [{ t: "Error por cada cuenta", pts: Array.from({ length: 200 }, (_, i) => { const n = 26 + (i * 971) / 199; return [n, Math.min(4, (102300) / (n * (1023 - n)))]; }) }], punto: (b) => { const n = micro(b).ver("cuenta"); return n > 26 && n < 997 ? [n, 102300 / (n * (1023 - n))] : null; }, pie: "En la mitad, una cuenta cambia el resultado 0,4 %. En los extremos, mucho más" },
      ideas: [
        "Dos resistencias en serie se reparten la tensión en proporción. Conociendo una y midiendo el punto medio, se conoce la otra.",
        "Si la referencia y la incógnita son muy distintas, el punto medio queda pegado a un extremo, y una sola cuenta de error pesa mucho. Por eso hay cinco referencias y se elige la que deja la lectura cerca de la mitad.",
        "Un pin puesto como entrada casi no conduce: es como desconectar su resistencia. Así, cinco escalas caben sin relés ni interruptores.",
        "La salida del pin resiste unos 25 Ω. En la escala de 100 Ω eso es un cuarto del total: hay que sumarlo.",
        "El conversor compara contra los mismos 5 V que alimentan el divisor. Si la fuente baja un poco, los dos bajan juntos y la medida no cambia.",
      ],
      prueba: [
        { t: "Olvida los 25 Ω del pin y mide 10 Ω. El error salta a 20 %.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PIN_OHMS = 25", "PIN_OHMS = 0")); b.avanzar(20); b.girar("m1", "v", 10); } },
        { t: "Usa siempre la referencia de 100 Ω, y mide 330 kΩ. La lectura queda pegada al tope y el valor baila.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (fabs(n - 512) < mejor) {", "if (k == 0) {")); b.avanzar(20); b.girar("m1", "v", 330e3); } },
      ],
    },
    {
      n: 62, id: "capacimetro", t: "Capacímetro", placa: 400,
      o: "Mide condensadores de 1 nF a 1000 µF, contando cuánto demoran en cargarse.",
      partes: [["u1", "uno", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 1e6 }], ["r3", "resistencia", { ohm: 220 }], ["m1", "muestra", { tipo: "c", v: 1e-12, lista: [["Vacío", 1e-12], ["1 nF", 1e-9], ["10 nF", 1e-8], ["100 nF", 1e-7], ["1 µF", 1e-6], ["47 µF", 47e-6], ["470 µF", 470e-6], ["1000 µF", 1e-3]] }]],
      montaje: { r1: "h4 A+3", r2: "h9 A+7", r3: "h15 A+12", m1: "c10 c16" }, ritmos: [1, 5],
      cables: [["u1.5V", "l1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["u1.8", "j4", "azul"], ["u1.7", "j9", "violeta"], ["u1.6", "j15", "negro"], ["u1.A0", "A+1", "naranjo"], ["A+8", "a10", "naranjo"], ["a16", "B-13", "negro"]],
      sketch: `// Capacímetro por constante de tiempo
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int CARGA_10K = 8, CARGA_1M = 7, DESCARGA = 6;
const float R10K = 10000, R1M = 1000000;
const int META = 647;                       // 63,2 % de 1023: pasó una constante de tiempo

LiquidCrystal_I2C lcd(0x27, 16, 2);
float faradios = 0, parasita = 0;           // en picofaradios
bool hay = false;

void descargar() {                          // por 220 ohm, hasta llegar de verdad a cero
  pinMode(CARGA_10K, INPUT);
  pinMode(CARGA_1M, INPUT);
  digitalWrite(DESCARGA, LOW);
  pinMode(DESCARGA, OUTPUT);
  while (analogRead(A0) > 1) delay(1);
  delay(5);
  pinMode(DESCARGA, INPUT);
}

// Carga por un pin y devuelve la capacidad en pF, o -1 si fue demasiado rápido
float medir(int pin, float ohms) {
  descargar();
  digitalWrite(pin, LOW);
  pinMode(pin, OUTPUT);
  unsigned long t0 = micros(), t = 0;
  digitalWrite(pin, HIGH);
  int n = 0;
  while (n < META && t < 3000000UL) {       // los muy grandes no se esperan completos
    n = analogRead(A0);
    t = micros() - t0 - 100;                // la muestra se toma al comienzo de la conversión
  }
  digitalWrite(pin, LOW);
  pinMode(pin, INPUT);
  if (t < 1000 && ohms < R1M) return -1;    // muy pocas lecturas: conviene la otra resistencia
  // En la meta, el logaritmo vale 1 y queda C = t / R. Así sirve cualquier punto de la curva
  return t / (ohms * -log(1 - (n + 0.5) / 1024)) * 1e6;
}

void mostrar() {
  char numero[10], fila[17];
  lcd.setCursor(0, 0);
  if (!hay) { lcd.print("Pon el condensad"); lcd.setCursor(0, 1); lcd.print("or por medir    "); return; }
  float v = faradios;
  const char* unidad = "pF";
  if (v >= 1e6) { v /= 1e6; unidad = "uF"; }
  else if (v >= 1000) { v /= 1000; unidad = "nF"; }
  dtostrf(v, 1, v < 10 ? 2 : v < 100 ? 1 : 0, numero);
  sprintf(fila, "%s %s", numero, unidad);
  while (strlen(fila) < 16) strcat(fila, " ");
  lcd.print(fila);
  lcd.setCursor(0, 1);
  if (faradios < 900000) {                  // código de tres cifras: 104 son 10 y cuatro ceros
    long pf = faradios + 0.5;
    int ceros = 0;
    while (pf >= 100) { pf = (pf + 5) / 10; ceros++; }
    sprintf(fila, "Codigo %d%d       ", (int)pf, ceros);
    lcd.print(fila);
  } else {
    lcd.print("Electrolitico   ");
  }
}

void setup() {
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  float c = medir(CARGA_10K, R10K);
  if (c < 0) c = medir(CARGA_1M, R1M);
  hay = c > 300;
  if (!hay) parasita = c;                   // sin nada puesto queda lo de la placa y el pin
  else faradios = c - parasita;
  mostrar();
  delay(150);
}
`,
      dato(b) { const p = b.parte("m1"), m = micro(b), c = m.ver("faradios"); return m.ver("hay") && p.o.v > 1e-11 ? `Hay ${p.c.dice(p)}. Error de la medida: ${coma((c / (p.o.v * 1e12) - 1) * 100, 1)} %` : m.ver("parasita") ? `Sin condensador, la protoboard y el pin suman ${coma(m.ver("parasita"))} pF` : ""; },
      mide(b) { const m = micro(b), { v } = b.parte("m1").o, q = estable(b, "m62", v), c = m.ver("faradios"), f = pantalla(b); if (!corre(b)) return; if (v < 1e-11) { if (entre(m.ver("parasita"), 20, 90) && /^Pon/.test(f[0])) vio(b, "vacio"); return; } if (q > 0.5 && m.ver("hay") && cerca(c / 1e12, v, 0.05) && /^\d/.test(f[0])) { vio(b, `d${Math.round(Math.log10(v))}`); if (v === 1e-7 && /104/.test(f[1])) vio(b, "codigo"); } },
      revision: [
        { t: "De 1 nF a 1000 µF, el error es menor que 5 %", ve: (b) => visto(b, "d-9", "d-8", "d-7", "d-6", "d-4", "d-3"), d: (b) => { const n = [-9, -8, -7, -6, -4, -3].filter((k) => visto(b, `d${k}`)).length; return n ? `${n} de 6 tamaños` : ""; } },
        { t: "Sin condensador mide lo que aporta la protoboard, y después lo resta", ve: (b) => visto(b, "vacio"), d: (b) => (micro(b).ver("parasita") ? `${coma(micro(b).ver("parasita"))} pF` : "") },
        { t: "Muestra el código de los cerámicos: 100 nF es 104", ve: (b) => visto(b, "codigo") },
      ],
      guion(b) { b.avanzar(500); [[1e-9, 700], [1e-8, 700], [1e-7, 900], [1e-6, 700], [47e-6, 1900], [1e-3, 8500]].forEach(([v, ms]) => { b.girar("m1", "v", v); b.avanzar(ms); }); },
      onda: { titulo: "Osciloscopio: carga y descarga", ventana: 0.05, rango: [0, 5.2], u: "V", disparo: { nivel: 0.3, flanco: 1, antes: 0.1 }, canales: [{ t: "Tensión en el condensador", v: (b) => b.v("u1.A0", "u1.GND") ?? 0 }], marcas: [{ y: 3.16, t: "63,2 %" }] },
      ideas: [
        "Un condensador se carga rápido al principio y cada vez más lento. En un tiempo R·C llega siempre al 63,2 %, sin importar la tensión. Midiendo ese tiempo se conoce C.",
        "Con 10 kΩ, un condensador de 1 nF se carga en 10 µs: demasiado rápido para verlo. Con 1 MΩ demora 1 ms. El programa elige.",
        "Antes de medir hay que descargarlo de verdad, y comprobarlo. Si parte con algo de carga, llega antes y parece más chico.",
        "Dos tiras vecinas de la protoboard ya son un condensador, de unas decenas de pF. Se mide sin nada puesto, y se resta.",
        "En los cerámicos, 104 significa 10 seguido de cuatro ceros, en picofaradios: 100 000 pF, que son 100 nF.",
      ],
      prueba: [
        { t: "No esperes la descarga completa. La medida sale más chica.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("while (analogRead(A0) > 1) delay(1);\n  delay(5);", "delay(1);")); b.avanzar(400); b.girar("m1", "v", 47e-6); } },
        { t: "No restes la capacidad parásita, y mide 1 nF.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("c - parasita", "c")); b.avanzar(400); b.girar("m1", "v", 1e-9); } },
      ],
    },
    {
      n: 63, id: "ina219", t: "Voltímetro y amperímetro DC", placa: 400,
      o: "Mide tensión, corriente, potencia y energía de cualquier carga de 12 V.",
      partes: [["u1", "uno", {}], ["m1", "ina219", {}], ["f1", "fuente", { volt: 12, max: 4 }], ["k1", "carga", { que: "resistencia" }], ["w1", "oled", { dir: 0x3c }]],
      montaje: { w1: "f19" }, ritmos: [1, 10, 60],
      cables: [["u1.5V", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["m1.VCC", "A+2", "rojo"], ["m1.GND", "A-2", "negro"], ["m1.SDA", "u1.A4", "verde"], ["m1.SCL", "u1.A5", "amarillo"], ["f1.+", "m1.VIN+", "rojo"], ["m1.VIN-", "k1.1", "rojo"], ["k1.2", "f1.-", "negro"], ["f1.-", "A-4", "negro"], ["A-15", "j19", "negro"], ["A+16", "j20", "rojo"], ["u1.SCL", "j21", "amarillo"], ["u1.SDA", "j22", "verde"]],
      sketch: `// Medidor de tensión, corriente, potencia y energía
#include <Wire.h>
#include <Adafruit_INA219.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_INA219 medidor;                    // dirección 0x40
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
float voltios = 0, miliamperes = 0, maximo = 0;
float energia = 0;                          // mWh
float resto = 0;                            // mJ que todavía no suman a la energía
unsigned long antes = 0, dibujo = 0;

void linea(int y, float valor, int decimales, const char* unidad) {
  pantalla.setCursor(0, y);
  pantalla.print(valor, decimales);
  pantalla.print(" ");
  pantalla.print(unidad);
}

void setup() {
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  medidor.begin();
  medidor.setCalibration_32V_2A();
  antes = micros();
}

void loop() {
  voltios = medidor.getBusVoltage_V();      // en la carga, después de la resistencia
  miliamperes = medidor.getCurrent_mA();
  maximo = max(maximo, miliamperes);

  unsigned long ahora = micros();
  resto += voltios * miliamperes * (ahora - antes) / 1000000.0;   // mW por segundos: mJ
  antes = ahora;
  if (resto > 36) {                         // sumar de a poco a un número grande pierde decimales
    energia += resto / 3600;
    resto = 0;
  }

  if (millis() - dibujo >= 500) {
    dibujo = millis();
    pantalla.clearDisplay();
    linea(0, voltios, 2, "V");
    linea(13, miliamperes, 1, "mA");
    linea(26, voltios * miliamperes, 0, "mW");
    linea(39, energia, 3, "mWh");
    linea(52, maximo, 0, "mA max");
    pantalla.display();
  }
  delay(8);
}
`,
      dato(b) { const m = micro(b), p = b.parte("k1"), real = ((p.s.mJ || 0) - (b.e63 || 0)) / 3600; return p.m && m.ver("voltios") !== undefined ? `La placa mide ${volts(m.ver("voltios"))} y ${coma(m.ver("miliamperes"), 1)} mA. Lleva ${coma(m.ver("energia"), 3)} mWh, y la carga recibió ${coma(real, 3)}` : ""; },
      mide(b) { const m = micro(b), p = b.parte("k1"), w = b.parte("w1").s; if (b.t63 !== m.t0) { b.t63 = m.t0; b.e63 = p.s.mJ || 0; } if (!corre(b) || !p.m) return; const q = estable(b, "m63", p.o.que), i = p.m.i * 1000, e = ((p.s.mJ || 0) - b.e63) / 3600; if (q > 1.2 && i > 20 && cerca(m.ver("voltios"), p.m.v, 0.01) && cerca(m.ver("miliamperes"), i, 0.012) && w.on) vio(b, `c${p.o.que}`); if ((m.R.t - m.t0) / 1e6 > 9 && e > 5 && cerca(m.ver("energia"), e, 0.01)) vio(b, "energia"); if (p.o.que === "lampara" && q > 1 && m.ver("maximo") > 2.5 * i) vio(b, "pico"); },
      revision: [
        { t: "Tensión y corriente con menos de 1 % de error, en tres cargas distintas", ve: (b) => ["resistencia", "lampara", "motor", "led", "cargador"].filter((k) => visto(b, `c${k}`)).length >= 3, d: (b) => { const n = ["resistencia", "lampara", "motor", "led", "cargador"].filter((k) => visto(b, `c${k}`)).length; return n ? `${n} cargas` : ""; } },
        { t: "La energía acumulada coincide con la que recibió la carga, dentro del 1 %", ve: (b) => visto(b, "energia"), d: (b) => (micro(b).ver("energia") ? `${coma(micro(b).ver("energia"), 2)} mWh` : "") },
        { t: "Atrapa la corriente de arranque de la lámpara", ve: (b) => visto(b, "pico"), d: (b) => (micro(b).ver("maximo") ? `${coma(micro(b).ver("maximo"))} mA` : "") },
      ],
      guion(b) { const p = b.parte("k1"); b.avanzar(2200); ["lampara", "motor", "cargador"].forEach((k) => { p.c.tecla(p, b, k, true); b.avanzar(2600); }); },
      ideas: [
        "Un amperímetro va en serie: toda la corriente pasa por él. Adentro tiene una resistencia muy chica, de 0,1 Ω. Con 1 A cae 0,1 V, y de esa caída sale la medida.",
        "Conectado en paralelo con la fuente, esos 0,1 Ω son un cortocircuito. Es el error más caro con un amperímetro.",
        "Va en el lado positivo. En el lado de tierra también se puede medir, pero la carga deja de estar en 0 V, y todo lo que comparte esa tierra se corre.",
        "La energía es potencia por tiempo, sumada a cada rato. 1 mWh son 3,6 J.",
        "El filamento frío de una lámpara resiste diez veces menos que caliente. Por eso el arranque pide varias veces la corriente normal: en un tablero, eso decide la curva de la protección.",
      ],
      prueba: [
        { t: "Conecta el medidor en paralelo con la fuente. Mira qué pasa.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "m1.VIN-")); return b.unir("m1.VIN-", "f1.-", "negro"); } },
        { t: "Pon el cargador de teléfono y observa: pide siempre la misma potencia, no la misma corriente.", hace: (b) => { const p = b.parte("k1"); b.avanzar(50); p.c.tecla(p, b, "cargador", true); } },
      ],
    },
    {
      n: 64, id: "trazador", t: "Trazador de curvas I-V", placa: 400,
      o: "Dibuja la curva de un diodo o de un transistor, y saca de ella sus parámetros.",
      partes: [["u1", "uno", { monitor: 115200 }], ["x1", "mcp4725", { dir: 0x60, pull: true }], ["x2", "mcp4725", { dir: 0x61 }], ["u2", "mcp6002", {}], ["r1", "resistencia", { ohm: 100 }], ["r2", "resistencia", { ohm: 100e3 }], ["m1", "ensayo", { que: "1N4148" }]],
      montaje: { u2: "e6", r1: "c6 c12", r2: "g7 g13", m1: "d16" }, controles: ["temp"], ambiente: { temp: 25 }, ritmos: [1, 4],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["x1.VCC", "B+2", "rojo"], ["x1.GND", "B-2", "negro"], ["x1.SDA", "u1.A4", "verde"], ["x1.SCL", "u1.A5", "amarillo"], ["x2.VCC", "B+3", "rojo"], ["x2.GND", "B-3", "negro"], ["x2.SDA", "u1.SDA", "verde"], ["x2.SCL", "u1.SCL", "amarillo"], ["B+25", "A+25", "rojo"], ["A+5", "j6", "rojo"], ["a9", "B-7", "negro"], ["x1.OUT", "a8", "azul"], ["a6", "a7", "blanco"], ["x2.OUT", "j9", "violeta"], ["j7", "j8", "blanco"], ["u1.A0", "b6", "naranjo"], ["u1.A1", "b12", "naranjo"], ["a12", "a16", "azul"], ["h13", "a17", "violeta"], ["a18", "B-15", "negro"]],
      sketch: TRAZADOR,
      acciones: [{ t: "Escala lineal o logarítmica", dice: "Cambió la escala de la corriente.", hace: (b) => { b.log64 = !b.log64; } }, { t: "Borrar las curvas", dice: "Gráfico limpio.", hace: (b) => { b.trazos = {}; b.n64 = -1; } }],
      dato(b) { const m = micro(b), q = b.parte("m1"), k = q.c.cual(q); return k === "2N2222" ? (m.ver("ganancia") ? `Ganancia medida: ${coma(m.ver("ganancia"))}, con ${coma(m.ver("microBase"), 1)} µA en la base` : "Midiendo el transistor…") : m.ver("ideal") ? `Factor de idealidad: ${coma(m.ver("ideal"), 2)}. Resistencia interna: ${coma(m.ver("interna"), 1)} Ω. Con 1 mA caen ${coma(m.ver("v1mA") * 1000)} mV` : "Barriendo la tensión…"; },
      mide(b) {
        const m = micro(b), q = b.parte("m1"), k = q.c.cual(q), n = m.ver("barridos"), T = b.ambiente.temp, l = estable(b, "m64", `${k}|${T}`); b.trazos = b.trazos || {}; if (!corre(b)) return; if (b.ini64 !== `${k}|${T}`) { b.ini64 = `${k}|${T}`; b.n64 = n; } if (n === b.n64 || l < 0.5) return; b.n64 = n; b.vez64 = (b.vez64 || 0) + 1; if (b.de64 !== b.ini64) { b.de64 = b.ini64; return; } // el primer barrido pudo empezar con el anterior
        const f = m.monitor.texto.split("\n"), fin = f.lastIndexOf("fin"), ini = f.lastIndexOf("inicio", fin); if (fin < 0 || ini < 0) return; const c = {}; f.slice(ini + 1, fin).forEach((x) => { const [e, v, i] = x.split(";").map(Number); if (Number.isFinite(i)) (c[e] = c[e] || []).push([v, i]); }); Object.keys(b.trazos).forEach((x) => { if (x.startsWith(k)) delete b.trazos[x]; }); Object.entries(c).forEach(([e, pts]) => { b.trazos[k === "2N2222" ? `${k}, ${e} µA` : k] = pts; }); b.dib64 = (b.dib64 || 0) + 1;
        if (k !== "2N2222") { if (cerca(m.ver("ideal"), q.c.MODELOS[k][0].n, 0.05)) { vio(b, `n${k}`); (b.v64 = b.v64 || {})[`${k}${T}`] = m.ver("v1mA"); const o = Object.entries(b.v64).filter(([x]) => x.startsWith(k)).map(([x, v]) => [Number(x.slice(k.length)), v]); if (o.length > 1) { const d = ((o[1][1] - o[0][1]) / (o[1][0] - o[0][0])) * 1000; b.pend64 = d; if (entre(d, -2.6, -1.5) && Math.abs(o[1][0] - o[0][0]) >= 15) vio(b, "temp"); } } } else if (Object.keys(c).length >= 4 && cerca(m.ver("ganancia"), 200 * (1 + m.ver("vceGanancia") / 75), 0.05)) vio(b, "beta");
      },
      revision: [
        { t: "El factor de idealidad de tres diodos sale con menos de 5 % de error", ve: (b) => ["1N4148", "1N5819", "LED rojo", "LED verde", "LED azul"].filter((k) => visto(b, `n${k}`)).length >= 3, d: (b) => { const n = ["1N4148", "1N5819", "LED rojo", "LED verde", "LED azul"].filter((k) => visto(b, `n${k}`)).length; return n ? `${n} listos` : ""; } },
        { t: "La ganancia del 2N2222 sale con menos de 5 % de error", ve: (b) => visto(b, "beta"), d: (b) => (micro(b).ver("ganancia") ? coma(micro(b).ver("ganancia")) : "") },
        { t: "Con más temperatura, la caída del diodo baja cerca de 2 mV por grado", ve: (b) => visto(b, "temp"), d: (b) => (b.pend64 ? `${coma(b.pend64, 2)} mV/°C` : "") },
      ],
      guion(b) { const p = b.parte("m1"), va = (k, ms) => { p.c.tecla(p, b, k, true); b.avanzar(ms); }; b.avanzar(3400); b.ambientar("temp", 60); b.avanzar(3400); b.ambientar("temp", 25); va("1N5819", 3400); va("LED azul", 3400); va("2N2222", 6500); },
      curva: { titulo: "Curvas medidas", x: { t: "Tensión, V", min: 0, max: 5 }, y: (b) => (b.log64 ? { t: "Corriente: 0 es 1 mA, y cada unidad la multiplica por 10", min: -2, max: 2 } : { t: "Corriente, mA", min: 0, max: 25 }), clave: (b) => `${b.dib64}|${b.log64}`, series: (b) => Object.entries(b.trazos || {}).slice(-6).map(([t, pts]) => ({ t, pts: b.log64 ? pts.filter((x) => x[1] > 0.01).map(([v, i]) => [v, Math.log10(i)]) : pts })), punto: () => null, pie: (b) => (Object.keys(b.trazos || {}).length ? (b.log64 ? "En escala logarítmica, la parte exponencial es una recta" : "Cambia de componente: las curvas se van sumando") : "Espera el primer barrido completo") },
      ideas: [
        "El primer conversor sube la tensión de a poco. La corriente se conoce por la caída en los 100 Ω: 1 mA son 0,1 V.",
        "En un diodo, cada vez que la tensión sube una misma cantidad, la corriente se multiplica por un mismo número. Por eso en escala logarítmica se ve una recta. De su pendiente sale el factor de idealidad: 1 en un diodo perfecto, cerca de 2 en un LED.",
        "Arriba la recta se dobla: es la resistencia interna, que con más corriente se empieza a notar. El programa ajusta la fórmula a cientos de puntos y separa las dos cosas. Así también se compensan los saltos de 5 mV del conversor.",
        "En el transistor, unos pocos microamperes en la base mandan miliamperes en el colector. Cada escalón de base dibuja una curva, y la razón entre las dos corrientes es la ganancia.",
        "Con el calor, la misma corriente pasa con menos tensión: unos 2 mV menos por grado. Es un termómetro barato, y también la razón de que dos LEDs en paralelo no se repartan bien.",
        "Los operacionales copian la tensión de los conversores, que por sí solos no entregan corriente suficiente.",
      ],
      prueba: [
        { t: "Pon el LED azul y después el 1N5819, y compara dónde empieza a conducir cada uno.", hace: (b) => { const p = b.parte("m1"); b.avanzar(20); p.c.tecla(p, b, "LED azul", true); } },
        { t: "Saca el operacional y une el conversor directo a la resistencia de 100 Ω.", hace: (b) => { b.quitarParte("u2"); b.quitarCable(b.cables.find((w) => w.a === "x1.OUT")); return b.unir("x1.OUT", "d6", "azul"); } },
      ],
    },
    {
      n: 65, id: "frecuencimetro", t: "Frecuencímetro", placa: 400,
      o: "Mide de 0,5 Hz a 100 kHz con el temporizador de la placa.",
      partes: [["u1", "uno", { deriva: 0.0021 }], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["g1", "generador", { x: 0.6227, amp: 8, lista: [0.5, 5, 100, 1e3, 5e3, 2e4, 1e5] }], ["u2", "compuerta", { modelo: "74HC14", diodos: true }], ["r1", "resistencia", { ohm: 10e3 }], ["d1", "diodo", { modelo: "1N4148" }], ["d2", "diodo", { modelo: "1N4148" }]],
      montaje: { u2: "e10", r1: "c4 c10", d1: "b10 B+6", d2: "B-10 a10" }, ritmos: [1, 5],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.VCC", "B+2", "rojo"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["g1.OUT", "a4", "naranjo"], ["g1.GND", "B-3", "negro"], ["B+25", "A+25", "rojo"], ["A+8", "j10", "rojo"], ["a16", "B-13", "negro"], ["b11", "u1.8", "azul"], ["c11", "u1.5", "violeta"]],
      sketch: `// Frecuencímetro: mide el periodo en baja frecuencia y cuenta pulsos en alta
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

// La señal llega a dos pines: el 8 captura el instante de cada flanco, y el 5 cuenta pulsos
const float RELOJ = 16033600;               // hercios de ESTA placa, medidos contra un patrón
LiquidCrystal_I2C lcd(0x27, 16, 2);

volatile unsigned long vueltas = 0;         // desbordes: cada uno son 65536 cuentas
volatile unsigned long primero = 0, ultimo = 0;
volatile long flancos = 0;
float hz = 0;
int metodo = 0;                             // 0 sin señal, 1 periodo, 2 pulsos

ISR(TIMER1_OVF_vect) { vueltas++; }

ISR(TIMER1_CAPT_vect) {                     // el valor de ICR1 lo guardó el hardware, en el flanco
  unsigned int cuenta = ICR1;
  unsigned long v = vueltas;
  if ((TIFR1 & bit(TOV1)) && cuenta < 32768) v++;    // desborde que aún no se atiende
  ultimo = (v << 16) | cuenta;
  if (flancos++ == 0) primero = ultimo;
}

unsigned long contar(unsigned long us) {    // pulsos en el pin 5 durante un tiempo fijo
  TCCR1A = 0;
  TCCR1B = 0;
  TCNT1 = 0;
  vueltas = 0;
  TIFR1 = bit(TOV1);
  TIMSK1 = bit(TOIE1);
  unsigned long t0 = micros();
  TCCR1B = bit(CS12) | bit(CS11) | bit(CS10);        // el reloj es la señal de afuera
  while (micros() - t0 < us) {}
  TCCR1B = 0;
  TIMSK1 = 0;
  return (vueltas << 16) + TCNT1;
}

float porPeriodo() {                        // tiempo entre el primer flanco y el último
  TCCR1A = 0;
  TCCR1B = 0;
  TCNT1 = 0;
  vueltas = 0;
  flancos = 0;
  TIFR1 = bit(TOV1) | bit(ICF1);
  TCCR1B = bit(ICES1) | bit(CS10);          // 16 MHz: cada cuenta son 62,5 ns
  TIMSK1 = bit(ICIE1) | bit(TOIE1);
  unsigned long t0 = millis();
  while (millis() - t0 < 4500) {            // en baja espera dos flancos; si no, 0,3 s
    if (flancos > 1 && millis() - t0 > 300) break;
  }
  TIMSK1 = 0;
  if (flancos < 2) return 0;
  return (flancos - 1) * RELOJ / (ultimo - primero);
}

void mostrar() {
  char numero[12], fila[17];
  dtostrf(hz, 1, hz < 100 ? 3 : hz < 10000 ? 2 : 0, numero);
  if (metodo) sprintf(fila, "%s Hz", numero);
  else sprintf(fila, "Sin senal");
  while (strlen(fila) < 16) strcat(fila, " ");
  lcd.setCursor(0, 0);
  lcd.print(fila);
  lcd.setCursor(0, 1);
  lcd.print(metodo == 1 ? "por periodo     " : metodo == 2 ? "por pulsos      " : "                ");
}

void setup() {
  pinMode(8, INPUT);
  pinMode(5, INPUT);
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  if (contar(20000) > 200) {                // un vistazo: sobre 10 kHz conviene contar
    hz = contar(500000) * 2.0 * RELOJ / 16000000;
    metodo = 2;
  } else {
    hz = porPeriodo();
    metodo = hz > 0 ? 1 : 0;
  }
  mostrar();
}
`,
      dato(b) { const m = micro(b), g = b.parte("g1"), f = g.c.frec(g), hz = m.ver("hz"); return hz ? `Error de la medida: ${coma((hz / f - 1) * 100, 3)} %` : m.ver("metodo") === 0 ? "Esperando pulsos en el pin 8" : ""; },
      mide(b) { const m = micro(b), g = b.parte("g1"), f = g.c.frec(g), q = estable(b, "m65", `${f}|${g.o.amp}`), hz = m.ver("hz"), d = ["d1", "d2"].map((k) => b.parte(k)); if (g.c.amp(g) >= 5 && b.parte("u2").m) d.forEach((x, i) => { if (x.m && x.m.i > 2e-4 && x.m.i < 0.02) vio(b, `d${i}`); }); if (!corre(b) || q < 0.6 || !cerca(hz, f, 0.001) || !/Hz/.test(pantalla(b)[0])) return; if (f <= 1) vio(b, "baja"); else if (f >= 300 && f <= 5000 && m.ver("metodo") === 1) vio(b, "media"); else if (f >= 9e4 && m.ver("metodo") === 2) vio(b, "alta"); },
      revision: [
        { t: "Menos de 0,1 % de error con 0,5 Hz, cerca de 1 kHz y con 100 kHz", ve: (b) => visto(b, "baja", "media", "alta"), d: (b) => { const l = [["baja", "baja"], ["media", "media"], ["alta", "alta"]].filter(([k]) => visto(b, k)).map(([, t]) => t); return l.length ? `lista: ${l.join(", ")}` : ""; } },
        { t: "Los dos diodos recortan lo que pasa de 5 V y lo que baja de 0 V", ve: (b) => visto(b, "d0", "d1"), d: (b) => { const v = b.v("u2.1", "u1.GND"); return v === null ? "" : `entrada en ${volts(v)}`; } },
      ],
      guion(b) { const g = b.parte("g1"), va = (f, ms) => { g.c.tecla(g, b, f, true); b.avanzar(ms); }; b.avanzar(1500); va(100, 900); va(1e5, 2200); va(1e3, 1500); va(0.5, 11000); },
      curva: { titulo: "Error de cada método", x: { t: "Frecuencia: 0 es 1 Hz, y cada unidad la multiplica por 10", min: -0.3, max: 5 }, y: { t: "Error en %: 0 es 1 %", min: -6, max: 3 }, series: () => [{ t: "Medir el periodo", pts: Array.from({ length: 60 }, (_, i) => { const x = -0.3 + (i / 59) * 5, f = 10 ** x; return [x, Math.log10((100 * 62.5e-9) / Math.max(0.3, 1 / f))]; }) }, { t: "Contar pulsos por 0,5 s", pts: Array.from({ length: 60 }, (_, i) => { const x = -0.3 + (i / 59) * 5.3; return [x, Math.min(3, Math.log10(100 / (0.5 * 10 ** x)))]; }) }], punto: () => null, pie: "Por periodo siempre se ve mejor, mientras la placa alcance a atender cada flanco. Con 50 kHz ya no le queda tiempo para nada más" },
      ideas: [
        "Contar pulsos durante medio segundo falla en uno. Con 100 000 pulsos no importa; con 5, es un error de 20 %.",
        "Medir el periodo es al revés: se cuentan los tictacs del reloj entre dos flancos. El temporizador anota el instante exacto en ICR1, sin esperar al programa.",
        "Si se promedian muchos periodos seguidos, el error de un tictac se reparte entre todos.",
        "El contador llega a 65535 y vuelve a cero cada 4 ms. Hay que sumar esas vueltas, y cuidar el caso en que el flanco cae justo en el cambio.",
        "Los umbrales separados del 74HC14 convierten una onda lenta en flancos limpios. Los 10 kΩ y los diodos dejan entrar ±10 V sin daño.",
        "El reloj del Uno es un resonador cerámico, que puede apartarse 0,5 %. Un cristal se aparta unas 50 partes por millón. Aquí se comparó una vez con un patrón, y se anotó su frecuencia real en RELOJ.",
      ],
      prueba: [
        { t: "Confía en que el reloj es de 16 MHz justos.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("16033600", "16000000")); } },
        { t: "Usa solo el conteo de pulsos, y mide 5 Hz.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("contar(20000) > 200", "true")); b.avanzar(20); const g = b.parte("g1"); g.c.tecla(g, b, 5, true); } },
      ],
    },
    {
      n: 66, id: "inductometro", t: "Inductómetro por resonancia", placa: 400,
      o: "Golpea una bobina con un pulso y mide a qué frecuencia suena.",
      partes: [["u1", "uno", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["u2", "lm393", {}], ["c1", "pelicula", { f: 2.2e-6 }], ["d1", "diodo", { modelo: "1N4148" }], ["r1", "resistencia", { ohm: 150 }], ["r2", "resistencia", { ohm: 10e3 }], ["r3", "resistencia", { ohm: 10e3 }], ["m1", "muestra", { tipo: "l", v: 1e-4, nucleo: 0, lista: [["80 µH", 8e-5], ["100 µH", 1e-4], ["470 µH", 4.7e-4], ["2,2 mH", 2.2e-3], ["15 mH", 15e-3]] }]],
      montaje: { u2: "e15", r1: "b3 b8", d1: "c8 c12", r2: "b10 b15", r3: "d12 d17", c1: "c22 c26", m1: "e22 e26" }, ritmos: [1, 0.05, 0.005],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.VCC", "B+2", "rojo"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["u1.7", "a3", "azul"], ["a10", "B+8", "rojo"], ["a15", "u1.11", "violeta"], ["a12", "a22", "naranjo"], ["a16", "B-13", "negro"], ["a18", "B-15", "negro"], ["a26", "B-21", "negro"], ["B+25", "A+25", "rojo"], ["j15", "A+12", "rojo"]],
      sketch: `// Inductómetro: un pulso deja oscilando la bobina con un condensador conocido
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int PULSO = 7, ENTRADA = 11;
const float C = 2.2e-6;                     // condensador de película, medido antes
const int GOLPES = 10;

LiquidCrystal_I2C lcd(0x27, 16, 2);
float microhenrios = 0, hz = 0;

// Medio ciclo en microsegundos, promedio de varios golpes. 0 si no hay oscilación
float medioCiclo() {
  unsigned long suma = 0;
  int buenos = 0;
  for (int i = 0; i < GOLPES; i++) {
    pinMode(PULSO, OUTPUT);
    digitalWrite(PULSO, HIGH);              // la bobina se carga de corriente
    delay(2);
    digitalWrite(PULSO, LOW);
    pinMode(PULSO, INPUT);                  // y se suelta: queda sonando sola
    unsigned long t = pulseIn(ENTRADA, HIGH, 3000);
    if (t > 0) { suma += t; buenos++; }
    delay(6);
  }
  return buenos < GOLPES - 1 ? 0 : (float)suma / buenos;
}

void mostrar() {
  char numero[10], fila[17];
  lcd.setCursor(0, 0);
  if (hz == 0) { lcd.print("Pon una bobina  "); lcd.setCursor(0, 1); lcd.print("                "); return; }
  bool mili = microhenrios >= 1000;
  float v = mili ? microhenrios / 1000 : microhenrios;
  dtostrf(v, 1, v < 10 ? 2 : 1, numero);
  sprintf(fila, "%s %s", numero, mili ? "mH" : "uH");
  while (strlen(fila) < 16) strcat(fila, " ");
  lcd.print(fila);
  lcd.setCursor(0, 1);
  dtostrf(hz / 1000, 1, 2, numero);
  sprintf(fila, "%s kHz", numero);
  while (strlen(fila) < 16) strcat(fila, " ");
  lcd.print(fila);
}

void setup() {
  pinMode(ENTRADA, INPUT);
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  float t = medioCiclo();
  hz = t > 0 ? 500000 / t : 0;
  microhenrios = hz > 0 ? 1e6 / (4 * PI * PI * hz * hz * C) : 0;
  mostrar();
  delay(200);
}
`,
      onda: { titulo: "Osciloscopio: la bobina suena y se apaga", ventana: 0.0012, rango: [-3, 5.2], u: "V", disparo: { nivel: -0.03, flanco: -1, antes: 0.1 }, canales: [{ t: "Bobina y condensador", v: (b) => b.v("a22", "u1.GND") ?? 0 }, { t: "Salida del comparador", v: (b) => b.v("a15", "u1.GND") ?? 0 }] },
      dato(b) { const m = micro(b), p = b.parte("m1"), l = m.ver("microhenrios"); return l ? `La bobina tiene ${cifra(p.c.valor(p), "H")}. Error: ${coma((l / 1e6 / p.c.valor(p) - 1) * 100, 1)} %` : ""; },
      mide(b) { const m = micro(b), p = b.parte("m1"), v = p.c.valor(p), q = estable(b, "m66", String(v)), l = m.ver("microhenrios") / 1e6; if (!corre(b) || q < 0.7 || !cerca(l, v, 0.05) || !/[um]H/.test(pantalla(b)[0])) return; if (p.o.v < 9e-5) vio(b, "chica"); if (p.o.v > 1e-4 && p.o.v < 5e-3) vio(b, "media"); if (p.o.v > 0.01) vio(b, "grande"); if (!p.o.nucleo) b.sin66 = [p.o.v, l]; else if (b.sin66 && b.sin66[0] === p.o.v && l > 2 * b.sin66[1]) vio(b, "nucleo"); },
      revision: [
        { t: "Menos de 5 % de error, de 80 µH a 15 mH", ve: (b) => visto(b, "chica", "media", "grande"), d: (b) => { const n = ["chica", "media", "grande"].filter((k) => visto(b, k)).length; return n ? `${n} de 3 tamaños` : ""; } },
        { t: "Al meter el núcleo, la inductancia sube a más del doble", ve: (b) => visto(b, "nucleo"), d: (b) => (micro(b).ver("hz") ? `${coma(micro(b).ver("hz") / 1000, 2)} kHz` : "") },
      ],
      guion(b) { b.avanzar(900); [8e-5, 4.7e-4, 15e-3].forEach((v) => { b.girar("m1", "v", v); b.avanzar(1300); }); b.girar("m1", "nucleo", 0.9); b.avanzar(1300); },
      ideas: [
        "La bobina guarda energía como corriente, y el condensador, como tensión. Al soltarlos se la pasan de uno a otro, como un péndulo. Mientras más grande la bobina, más lento el vaivén.",
        "La frecuencia sale de los dos: f = 1 / (2π·√(L·C)). Si C se conoce, midiendo f queda L.",
        "La resistencia del alambre gasta un poco de energía en cada vaivén, y por eso se apaga. Casi no cambia la frecuencia.",
        "El comparador convierte la oscilación en una cuadrada. Su salida solo sabe bajar: los 10 kΩ la suben.",
        "La oscilación baja de 0 V. Los otros 10 kΩ, en serie con la entrada, evitan que esa parte negativa dañe al LM393.",
        "El condensador tiene que ser de película. Uno electrolítico pierde capacidad a 10 kHz, y la cuenta sale mal.",
        "Un núcleo de hierro concentra el campo y sube la inductancia. Así funcionan los sensores de posición por bobina, y también un detector de metales.",
      ],
      prueba: [
        { t: "Cambia el condensador de película por uno electrolítico del mismo valor.", hace: (b) => { b.cambiarValor("c1", "barato", true); } },
        { t: "Mete y saca el núcleo de la bobina de 470 µH, y mira la onda.", hace: (b) => { b.girar("m1", "v", 4.7e-4); b.girar("m1", "nucleo", 0.8); } },
      ],
    },
    {
      n: 67, id: "rms", t: "Corriente AC en valor eficaz verdadero", placa: 400,
      o: "Mide la corriente de una carga de 220 V sin cortar el cable.",
      partes: [["u1", "uno", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["k1", "red220", { que: "hervidor", lista: ["nada", "hervidor", "motor", "fuente", "dimmer"] }], ["p1", "pinza", { que: "fase", vueltas: 1 }], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 10e3 }], ["r3", "resistencia", { ohm: 33 }], ["c1", "electrolitico", { f: 10e-6 }]],
      montaje: { r1: "c2 c5", r2: "d5 d8", r3: "b5 b12", c1: "e5 f5" }, ritmos: [1, 0.1, 0.02],
      cables: [["u1.5V", "B+2", "rojo"], ["u1.GND", "B-2", "negro"], ["l1.VCC", "B+3", "rojo"], ["l1.GND", "B-3", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["B+1", "a2", "rojo"], ["a8", "B-6", "negro"], ["B-25", "A-25", "negro"], ["A-4", "j5", "negro"], ["p1.2", "a5", "blanco"], ["p1.1", "a12", "naranjo"], ["c12", "u1.A0", "naranjo"]],
      sketch: `// Amperímetro de alterna: valor eficaz verdadero
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const float VUELTAS = 1;                    // cuántas veces pasa el cable por la pinza
const float AMPS_POR_VOLT = 2000 / 33.0;    // 2000 a 1, sobre 33 ohm
const float VOLT = 5 / 1024.0;

LiquidCrystal_I2C lcd(0x27, 16, 2);
float eficaz = 0, promedio = 0;

void medir() {                              // 10 ciclos justos de 50 Hz
  static float centro = 512;                // la mitad de la alimentación, medida en la vuelta anterior
  unsigned long t0 = micros(), n = 0;
  long suma = 0, cuadrados = 0;
  float absolutos = 0;
  while (micros() - t0 < 200000UL) {
    int x = analogRead(A0) - 512;
    suma += x;
    cuadrados += (long)x * x;
    absolutos += fabs(x + 512 - centro);
    n++;
  }
  float media = (float)suma / n;
  centro = 512 + media;
  float rms = sqrt((float)cuadrados / n - media * media);      // sin la parte continua
  float escala = VOLT * AMPS_POR_VOLT / VUELTAS;
  eficaz = rms * escala;
  promedio = absolutos / n * 1.1107 * escala;                  // lo que marca un tester de valor medio
  if (eficaz * VUELTAS < 0.35) eficaz = promedio = 0;          // más abajo solo hay ruido
}

void fila(int y, const char* nombre, float amperes) {
  char numero[8], texto[17];
  dtostrf(amperes, 5, 2, numero);
  sprintf(texto, "%-8s%s A  ", nombre, numero);
  lcd.setCursor(0, y);
  lcd.print(texto);
}

void setup() {
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  medir();
  fila(0, "Eficaz", eficaz);
  fila(1, "Medio", promedio);
}
`,
      onda: { titulo: "Osciloscopio: corriente en el cable", ventana: 0.04, rango: [-16, 16], u: "A", disparo: { nivel: 0.1, flanco: 1, antes: 0.1 }, canales: [{ t: "Corriente real", v: (b) => { const k = b.parte("k1"); return k.c.corriente(k, b.t); } }] },
      dato(b) { const k = b.parte("k1"), e = k.c.exacto(k), m = micro(b), v = m.ver("eficaz"); return v === undefined ? "" : `Pasan ${amps(e.I)} eficaces, con ${amps(e.pico)} de pico. La placa mide ${coma(v, 2)} A; un tester de valor medio marcaría ${coma(e.media, 2)} A`; },
      mide(b) { const k = b.parte("k1"), c = k.c.cual(k), e = k.c.exacto(k), m = micro(b), p = b.parte("p1").o, q = estable(b, "m67", `${c}|${p.que}|${p.vueltas}`); if (!corre(b) || q < 0.75) return; const v = m.ver("eficaz"); if (c === "nada" && v === 0 && /Eficaz +0,?\.?00 A/.test(pantalla(b)[0])) vio(b, "cero"); if (p.que === "ambos") { if (v < 0.3 && e.I > 5) vio(b, "ambos"); return; } if (e.I > 0.5 && cerca(v, e.I, 0.02) && Math.abs(parseFloat(pantalla(b)[0].slice(8)) - e.I) < 0.1 + 0.02 * e.I) { vio(b, { hervidor: "seno", motor: "seno", dimmer: "recorte", fuente: "pulso" }[c]); if (c === "fuente" && m.ver("promedio") < 0.85 * e.I) vio(b, "medio"); } },
      revision: [
        { t: "Con seno, onda recortada y onda pulsante, el error es menor que 2 %", ve: (b) => visto(b, "seno", "recorte", "pulso"), d: (b) => { const n = ["seno", "recorte", "pulso"].filter((k) => visto(b, k)).length; return n ? `${n} de 3 ondas` : ""; } },
        { t: "Con la fuente conmutada, el valor medio marca de menos", ve: (b) => visto(b, "medio"), d: (b) => (micro(b).ver("promedio") ? `${coma(micro(b).ver("promedio"), 2)} A` : "") },
        { t: "Sin nada enchufado, marca cero", ve: (b) => visto(b, "cero") },
        { t: "Con fase y neutro juntos en la pinza, marca cero", ve: (b) => visto(b, "ambos") },
      ],
      guion(b) { const k = b.parte("k1"), p = b.parte("p1"); b.avanzar(1500); ["nada", "dimmer", "fuente", "hervidor"].forEach((c) => { k.c.tecla(k, b, c, true); b.avanzar(1300); }); p.c.tecla(p, b, "ambos", true); b.avanzar(1300); },
      ideas: [
        "La pinza es un transformador: el cable que abraza es su primario, de una sola vuelta. Con 100 A en el cable salen 50 mA, y los 33 Ω los vuelven tensión.",
        "La alterna baja de cero y el conversor no lee negativos. Dos resistencias de 10 kΩ la centran en 2,5 V. El condensador mantiene firme ese centro: sin él, el cable de 220 V le contagia algo de su tensión, y la placa ve corriente donde no la hay.",
        "El valor eficaz es la raíz del promedio de los cuadrados: la corriente continua que calentaría lo mismo. Se calcula sobre ciclos completos, o el resultado baila.",
        "Un tester barato mide el promedio y lo multiplica por 1,11, que solo vale para una senoide. Con una fuente conmutada marca mucho menos de lo que de verdad calienta el cable.",
        "La pinza va en un solo conductor. Lo que va por la fase vuelve por el neutro: juntos se anulan. Si no se anulan, hay una fuga a tierra. Así trabaja un diferencial.",
        "El secundario de un transformador de corriente nunca queda abierto con corriente en el primario. Sin camino, su tensión sube hasta ser peligrosa. Este modelo trae protección interna; los de tablero, no.",
      ],
      prueba: [
        { t: "Saca la resistencia de 33 Ω. Mira la tensión que aparece.", hace: (b) => b.quitarParte("r3") },
        { t: "Pasa el cable 5 veces por la pinza y corrige el programa. Con corrientes chicas se ve mucho mejor.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("VUELTAS = 1;", "VUELTAS = 5;")); b.avanzar(20); b.girar("p1", "vueltas", 5); const k = b.parte("k1"); k.c.tecla(k, b, "motor", true); } },
      ],
    },
    {
      n: 68, id: "potencia-ac", t: "Potencia y factor de potencia", placa: 400,
      o: "Mide cuánta corriente trabaja, cuánta solo va y vuelve, y cuánta deforma la onda.",
      partes: [["u1", "uno", {}], ["w1", "oled", { dir: 0x3c }], ["p1", "pinza", { que: "fase", vueltas: 5 }], ["v1", "zmpt", {}], ["k1", "red220", { que: "hervidor", conCap: true, uF: 0, lista: ["hervidor", "motor0", "motor", "fluor", "fuente"] }], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 10e3 }], ["r3", "resistencia", { ohm: 33 }], ["c1", "electrolitico", { f: 10e-6 }]],
      montaje: { r1: "c2 c5", r2: "d5 d8", r3: "b5 b12", c1: "e5 f5", w1: "f22" }, ritmos: [1, 0.1, 0.02],
      cables: [["u1.5V", "B+2", "rojo"], ["u1.GND", "B-2", "negro"], ["v1.VCC", "B+3", "rojo"], ["v1.GND", "B-3", "negro"], ["v1.OUT", "u1.A1", "azul"], ["B+1", "a2", "rojo"], ["a8", "B-6", "negro"], ["B-25", "A-25", "negro"], ["B+25", "A+25", "rojo"], ["A-4", "j5", "negro"], ["p1.2", "a5", "blanco"], ["p1.1", "a12", "naranjo"], ["c12", "u1.A0", "naranjo"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.SCL", "j24", "amarillo"], ["u1.SDA", "j25", "verde"]],
      sketch: `// Medidor de potencia: activa, reactiva, aparente y factor de potencia
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const float VOLTS = 5 / 1024.0 * 311.1 / 1.5;               // el sensor da 1,5 V por cada 311 V
const float AMPERES = 5 / 1024.0 * 2000 / 33.0 / 5;         // el cable pasa 5 veces por la pinza
const float DESFASE = 4.42;     // grados: se ajusta hasta que un hervidor dé 0 VAR
const int POR_CICLO = 32, CICLOS = 25;

Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
float V = 0, I = 0, P = 0, Q = 0, S = 0, FP = 0, coseno = 0;
float centroV = 512, centroI = 512;
float ga = 1, gb = 0;           // giran la tensión esos grados, usando dos muestras seguidas

void medir() {
  float antes = 0, cuarto[8];               // la tensión de hace un cuarto de ciclo
  float vv = 0, ii = 0, vi = 0, qi = 0, sv = 0, si = 0;
  const int N = POR_CICLO * CICLOS;
  for (int k = 0; k < 8; k++) cuarto[k] = 0;
  unsigned long t0 = micros();
  for (int k = -9; k < N; k++) {            // 9 muestras antes, para llenar la memoria
    while (micros() - t0 < (unsigned long)(k + 9) * 625) {}             // una cada 625 us
    float v = analogRead(A1) - centroV;
    float i = analogRead(A0) - centroI;     // se lee 112 us después
    float junta = ga * v + gb * antes;      // la tensión, llevada al instante de la corriente
    antes = v;
    int c = (k + 16) & 7;
    if (k >= 0) {
      vv += v * v;
      ii += i * i;
      vi += junta * i;
      qi += cuarto[c] * i;                  // tensión atrasada 90 grados
      sv += v;
      si += i;
    }
    cuarto[c] = junta;
  }
  centroV += sv / N;
  centroI += si / N;
  V = sqrt(vv / N) * VOLTS;
  I = sqrt(ii / N) * AMPERES;
  P = vi / N * VOLTS * AMPERES;
  Q = qi / N * VOLTS * AMPERES;
  S = V * I;
  FP = S > 5 ? P / S : 1;
  coseno = S > 5 ? P / sqrt(P * P + Q * Q) : 1;     // solo el desfase, sin la deformación
}

void dato(int y, const char* nombre, float valor, int decimales, const char* unidad) {
  pantalla.setCursor(0, y);
  pantalla.print(nombre);
  pantalla.setCursor(54, y);
  pantalla.print(valor, decimales);
  pantalla.print(" ");
  pantalla.print(unidad);
}

void setup() {
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  float paso = 2 * PI / POR_CICLO, d = DESFASE * PI / 180;
  ga = sin(paso + d) / sin(paso);
  gb = -sin(d) / sin(paso);
}

void loop() {
  medir();
  pantalla.clearDisplay();
  dato(0, "V", V, 0, "V");
  dato(9, "I", I, 2, "A");
  dato(18, "Activa", P, 0, "W");
  dato(27, "Reactiva", Q, 0, "VAR");
  dato(36, "Aparente", S, 0, "VA");
  dato(45, "FP", FP, 2, "");
  dato(54, "cos fi", coseno, 2, "");
  pantalla.display();
}
`,
      onda: { titulo: "Osciloscopio: tensión y corriente", ventana: 0.04, rango: [-16, 16], u: "A", disparo: { nivel: 0.1, flanco: 1, antes: 0.1 }, canales: [{ t: "Tensión, dividida por 22", v: (b) => b.parte("k1").c.tension(b.t) / 22 }, { t: "Corriente", v: (b) => { const k = b.parte("k1"); return k.c.corriente(k, b.t); } }] },
      dato(b) { const k = b.parte("k1"), e = k.c.exacto(k), m = micro(b); return m.ver("S") ? `Factor de potencia ${coma(m.ver("FP"), 2)}, y el exacto es ${coma(e.FP, 2)}. ${e.FP > 0.97 ? "Casi toda la corriente trabaja" : Math.abs(e.cos - e.FP) > 0.05 ? "Lo baja la forma de la onda" : "Lo baja el desfase"}` : ""; },
      mide(b) { const k = b.parte("k1"), c = k.c.cual(k), e = k.c.exacto(k), m = micro(b), q = estable(b, "m68", `${c}|${k.o.uF}|${b.parte("p1").o.vueltas}|${b.parte("p1").o.que}`); if (!corre(b) || q < 1 || !b.parte("w1").s.on) return; const { P, Q, S, FP } = Object.fromEntries(["P", "Q", "S", "FP"].map((x) => [x, m.ver(x)])), bien = cerca(P, e.P, 0.02) && cerca(S, e.S, 0.02) && Math.abs(Q - e.Q) < 0.02 * e.S && Math.abs(FP - e.FP) < 0.02; if (!bien) return; if (!k.o.uF) vio(b, c); if (c === "motor0" && k.o.uF && FP > 0.92) vio(b, "corregido"); if (c === "fuente" && !k.o.uF && m.ver("coseno") > 0.97 && FP < 0.8) vio(b, "forma"); },
      revision: [
        { t: "Activa, reactiva, aparente y factor de potencia, a menos de 2 %, en las cinco cargas", ve: (b) => visto(b, "hervidor", "motor0", "motor", "fluor", "fuente"), d: (b) => { const n = ["hervidor", "motor0", "motor", "fluor", "fuente"].filter((k) => visto(b, k)).length; return n ? `${n} de 5 cargas` : ""; } },
        { t: "En la fuente conmutada, el coseno de φ es casi 1 y el factor de potencia no", ve: (b) => visto(b, "forma"), d: (b) => (micro(b).ver("coseno") ? `cos φ ${coma(micro(b).ver("coseno"), 2)}` : "") },
        { t: "Un condensador lleva el motor en vacío sobre 0,92", ve: (b) => visto(b, "corregido"), d: (b) => (micro(b).ver("FP") ? coma(micro(b).ver("FP"), 2) : "") },
      ],
      guion(b) { const k = b.parte("k1"); b.avanzar(2000); ["motor", "fluor", "fuente", "motor0"].forEach((c) => { k.c.tecla(k, b, c, true); b.avanzar(1700); }); b.girar("k1", "uF", 30); b.avanzar(1700); },
      ideas: [
        "La potencia activa es el promedio de tensión por corriente, instante a instante. Es la que calienta, mueve y se cobra.",
        "La aparente es el producto de los dos valores eficaces: lo que el cable y el transformador tienen que soportar. El factor de potencia es la primera dividida por la segunda.",
        "En un motor, parte de la corriente solo arma y desarma el campo magnético: es la reactiva, atrasada un cuarto de ciclo. Aquí se mide multiplicando por la tensión de hace 5 ms.",
        "Una fuente conmutada no se atrasa: toma toda su corriente en la cresta. Su coseno de φ es casi 1, y aun así su factor de potencia es malo. Lo baja la deformación, y un condensador no lo arregla.",
        "El condensador entrega la reactiva ahí mismo, y el cable deja de llevarla. Con demasiado, el motor pasa a verse capacitivo.",
        "La placa lee un canal después del otro, y cada sensor tiene su desfase. Con el hervidor la reactiva tiene que dar cero: con él se ajusta DESFASE.",
        "El lado de 220 V va en una caja cerrada, con fusible. A la protoboard solo llega la señal aislada.",
      ],
      prueba: [
        { t: "Quita la corrección de fase y mide el motor en vacío.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("DESFASE = 4.42", "DESFASE = 0")); b.avanzar(20); const k = b.parte("k1"); k.c.tecla(k, b, "motor0", true); } },
        { t: "Ponle el condensador a la fuente conmutada. Su factor de potencia no mejora.", hace: (b) => { b.avanzar(20); const k = b.parte("k1"); k.c.tecla(k, b, "fuente", true); b.girar("k1", "uF", 12); } },
      ],
    },
    {
      n: 69, id: "osciloscopio", t: "Osciloscopio básico", placa: 400,
      o: "Dibuja una señal en la pantalla, quieta, y mide su frecuencia y sus tensiones.",
      partes: [["u1", "uno", {}], ["g1", "generador", { x: 0.6227, amp: 2, centro: 2.5, ampMax: 2.5, lista: [50, 1e3, 5e3, 1e4, 7.5e4] }], ["n1", "nivel", { modelo: "TXS0108E" }], ["w1", "tft", {}], ["r1", "resistencia", { ohm: 1e6 }], ["r2", "resistencia", { ohm: 100e3 }], ["d1", "diodo", { modelo: "1N4148" }], ["d2", "diodo", { modelo: "1N4148" }], ["s1", "pulsador", { rotulo: "Tiempo" }], ["s2", "pulsador", { rotulo: "Escala" }], ["s3", "pulsador", { rotulo: "Flanco" }]],
      montaje: { r1: "c3 c8", r2: "d8 d12", d1: "b8 B+5", d2: "B-8 a8", s1: "e15", s2: "e20", s3: "e25" }, opcionales: ["d1", "d2"], ritmos: [1, 0.2],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["g1.GND", "B-2", "negro"], ["g1.OUT", "a3", "naranjo"], ["a12", "B-10", "negro"], ["e8", "u1.A0", "naranjo"], ["u1.3V3", "A+1", "blanco"], ["n1.HV", "B+2", "rojo"], ["n1.LV", "A+2", "blanco"], ["n1.GND", "B-3", "negro"], ["w1.VCC", "B+3", "rojo"], ["w1.GND", "B-4", "negro"], ["w1.RST", "A+3", "blanco"], ["w1.LED", "A+4", "blanco"], ["u1.10", "n1.H1", "azul"], ["n1.L1", "w1.CS", "azul"], ["u1.9", "n1.H2", "violeta"], ["n1.L2", "w1.DC", "violeta"], ["u1.11", "n1.H3", "verde"], ["n1.L3", "w1.MOSI", "verde"], ["u1.13", "n1.H4", "amarillo"], ["n1.L4", "w1.SCK", "amarillo"], ["u1.2", "a15", "azul"], ["a17", "B-14", "negro"], ["u1.3", "a20", "violeta"], ["a22", "B-18", "negro"], ["u1.4", "a25", "verde"], ["a27", "B-22", "negro"]],
      sketch: `// Osciloscopio de un canal
#include <SPI.h>
#include <Adafruit_GFX.h>
#include <Adafruit_ILI9341.h>

const int TFT_CS = 10, TFT_DC = 9;
const int BOTON_TIEMPO = 2, BOTON_ESCALA = 3, BOTON_FLANCO = 4;
const float VOLT = 1.1 / 256 * 11;          // referencia de 1,1 V, 8 bits, y divisor de 11
const float MUESTRA = 13;                   // microsegundos por conversión
const int N = 300, X0 = 10, ABAJO = 210, ALTO = 200;
const byte SALTOS[6] = {1, 2, 5, 10, 25, 60};       // conversiones por cada punto
const float PLENO[3] = {12, 6, 3};                  // volts a pantalla completa

Adafruit_ILI9341 tft(TFT_CS, TFT_DC);
byte dato[N];                               // lo que se midió
byte linea[N];                              // la altura dibujada, para borrarla
byte tiempo = 1, escala = 1;
bool sube = true, quieta = false;
byte nivel = 50, maximo = 0, minimo = 0;
float hz = 0, eficaz = 0;
int cuadros = 0;

byte nueva() {                              // espera la próxima conversión
  while (!(ADCSRA & bit(ADIF))) {}
  ADCSRA |= bit(ADIF);
  return ADCH;
}

void capturar() {
  byte salto = SALTOS[tiempo];
  bool lista = false;
  unsigned long t0 = millis();
  unsigned int k = 0;
  quieta = false;
  while (!quieta) {                         // disparo: cruzar el nivel, viniendo desde el otro lado
    byte v = nueva();
    if (sube ? v + 3 < nivel : v > nivel + 3) lista = true;
    if (lista && (sube ? v >= nivel : v <= nivel)) quieta = true;
    if ((++k & 511) == 0 && millis() - t0 > 80) break;      // sin disparo, muestra igual
  }
  for (int i = 0; i < N; i++) {
    byte v = 0;
    for (byte s = 0; s < salto; s++) v = nueva();
    dato[i] = v;
  }
}

void medir() {
  maximo = 0;
  minimo = 255;
  for (int i = 0; i < N; i++) {
    maximo = max(maximo, dato[i]);
    minimo = min(minimo, dato[i]);
  }
  nivel = (maximo + minimo) / 2;            // el disparo se pone al medio
  byte margen = (maximo - minimo) / 8 + 1;
  float primero = -1, ultimo = -1;
  int ciclos = -1;
  bool abajo = false;
  for (int i = 1; i < N; i++) {             // cruces hacia arriba, afinados entre dos muestras
    if (dato[i] + margen < nivel) abajo = true;
    if (abajo && dato[i] >= nivel) {
      float x = i - (float)(dato[i] - nivel) / max(1, dato[i] - dato[i - 1]);
      if (primero < 0) primero = x;
      ultimo = x;
      ciclos++;
      abajo = false;
    }
  }
  hz = ciclos > 0 && maximo - minimo > 6 ? ciclos * 1e6 / ((ultimo - primero) * SALTOS[tiempo] * MUESTRA) : 0;
  int a = ciclos > 0 ? primero : 0, b = ciclos > 0 ? ultimo : N;      // solo ciclos completos
  float suma = 0;
  for (int i = a; i < b; i++) suma += (float)dato[i] * dato[i];
  eficaz = sqrt(suma / (b - a)) * VOLT;
}

void trazo(int i, int y0, int y1, uint16_t color) {
  tft.drawFastVLine(X0 + i, min(y0, y1), abs(y1 - y0) + 1, color);
}

void dibujar() {
  float porCuenta = VOLT / PLENO[escala] * ALTO;
  byte antes = linea[0], nuevoAntes = ABAJO - min(ALTO, (int)(dato[0] * porCuenta));
  linea[0] = nuevoAntes;
  for (int i = 1; i < N; i++) {             // columna por columna: borra la vieja y dibuja la nueva, sin parpadeo
    byte vieja = linea[i], y = ABAJO - min(ALTO, (int)(dato[i] * porCuenta));
    trazo(i, antes, vieja, ILI9341_BLACK);
    if (i % 30 == 0)
      for (int q = 0; q <= ALTO; q += 25) tft.drawPixel(X0 + i, ABAJO - q, ILI9341_LIGHTGREY);
    trazo(i, nuevoAntes, y, ILI9341_CYAN);
    antes = vieja;
    nuevoAntes = y;
    linea[i] = y;
  }
  tft.setTextColor(ILI9341_WHITE, ILI9341_BLACK);
  tft.setCursor(4, 216);
  tft.print(hz, hz < 1000 ? 1 : 0);
  tft.print(" Hz   max ");
  tft.print(maximo * VOLT, 2);
  tft.print("  min ");
  tft.print(minimo * VOLT, 2);
  tft.print("  eficaz ");
  tft.print(eficaz, 2);
  tft.print(" V   ");
  tft.setCursor(4, 228);
  tft.print(30 * MUESTRA * SALTOS[tiempo] / 1000, 2);
  tft.print(" ms y ");
  tft.print(PLENO[escala] / 8, 2);
  tft.print(" V por cuadro  ");
  tft.print(sube ? "sube" : "baja");
  tft.print(quieta ? "              " : "  sin disparo ");
}

void botones() {
  static bool antes[3] = {false, false, false};
  for (int i = 0; i < 3; i++) {
    bool ahora = digitalRead(BOTON_TIEMPO + i) == LOW;
    if (ahora && !antes[i]) {
      if (i == 0) tiempo = (tiempo + 1) % 6;
      if (i == 1) escala = (escala + 1) % 3;
      if (i == 2) sube = !sube;
    }
    antes[i] = ahora;
  }
}

void setup() {
  for (int i = 0; i < 3; i++) pinMode(BOTON_TIEMPO + i, INPUT_PULLUP);
  tft.begin();
  tft.setRotation(1);
  tft.fillScreen(ILI9341_BLACK);
  for (int i = 0; i < N; i++) linea[i] = ABAJO;
  ADMUX = bit(REFS1) | bit(REFS0) | bit(ADLAR);             // entrada A0, referencia interna, 8 bits
  ADCSRA = bit(ADEN) | bit(ADSC) | bit(ADATE) | bit(ADPS2);  // divisor 16: una conversión cada 13 us
}

void loop() {
  botones();
  capturar();
  medir();
  dibujar();
  cuadros++;
}
`,
      dato(b) { const m = micro(b), g = b.parte("g1"), f = g.c.frec(g), hz = m.ver("hz"); return f > 38461 ? `Entran ${cifra(f, "Hz")}, y la pantalla muestra ${hz ? cifra(Math.round(hz), "Hz") : "otra cosa"}. Es una onda falsa` : hz ? `La señal es de ${cifra(f, "Hz")}. Error: ${coma((hz / f - 1) * 100, 1)} %` : ""; },
      mide(b) {
        const m = micro(b), g = b.parte("g1"), f = g.c.frec(g), a = g.c.amp(g), w = b.parte("w1").s, q = estable(b, "m69", `${f}|${a}|${m.ver("tiempo")}|${m.ver("escala")}|${m.ver("sube")}`), n = m.ver("cuadros"); if (!corre(b) || !w.on || !w.luz || n === b.n69) return; b.n69 = n; const l = Array.from(m.ver("dato") || []), v = b.v69; b.v69 = l; if (m.ver("tiempo") !== 1) vio(b, "tiempo"); if (m.ver("escala") !== 1) vio(b, "escala"); if (m.ver("sube") === false) vio(b, "flanco"); if (q < 0.5 || !v || l.length !== v.length) { b.q69 = 0; return; }
        const V = (1.1 / 256) * 11, hz = m.ver("hz"), alto = m.ver("maximo") * V, bajo = m.ver("minimo") * V, dif = l.reduce((s, x, i) => s + Math.abs(x - v[i]), 0) / l.length; b.q69 = m.ver("quieta") && dif < (2 * a) / V / 14 ? (b.q69 || 0) + 1 : 0; if (b.q69 >= 5 && f < 2e4) vio(b, "quieta"); const e = Math.sqrt(2.5 ** 2 + a ** 2 / 2); if (f < 2e4 && cerca(hz, f, 0.03) && Math.abs(alto - 2.5 - a) < 0.13 && Math.abs(bajo - 2.5 + a) < 0.13 && cerca(m.ver("eficaz"), e, 0.05)) vio(b, "mide"); if (f > 4e4 && hz > 0 && hz < 0.6 * f) vio(b, "falsa");
      },
      revision: [
        { t: "La onda queda quieta con el disparo", ve: (b) => visto(b, "quieta"), d: (b) => (b.q69 ? `${Math.min(5, b.q69)} cuadros iguales` : "") },
        { t: "Frecuencia, máximo, mínimo y valor eficaz a menos de 5 %", ve: (b) => visto(b, "mide"), d: (b) => (micro(b).ver("hz") ? cifra(Math.round(micro(b).ver("hz")), "Hz") : "") },
        { t: "Los tres pulsadores cambian el tiempo, la escala y el flanco", ve: (b) => visto(b, "tiempo", "escala", "flanco"), d: (b) => { const n = ["tiempo", "escala", "flanco"].filter((k) => visto(b, k)).length; return n ? `${n} de 3` : ""; } },
        { t: "Pasa el límite: con 75 kHz dibuja una onda que no existe", ve: (b) => visto(b, "falsa") },
      ],
      guion(b) { const g = b.parte("g1"), aprieta = (id) => { b.mover(id, true); b.avanzar(420); b.mover(id, false); b.avanzar(420); }; b.avanzar(3200); g.c.tecla(g, b, 7.5e4, true); b.avanzar(1500); ["s1", "s2", "s3"].forEach(aprieta); },
      ideas: [
        "El conversor puede ir más rápido que con analogRead(): con divisor 16 entrega una medida cada 13 µs, casi 77 000 por segundo. Pierde algo de precisión, y por eso se usan 8 bits.",
        "Sin disparo, cada captura empieza en un punto cualquiera y la onda corre por la pantalla. El disparo espera a que cruce un nivel, siempre en la misma dirección: así todas las capturas caen una sobre otra.",
        "Se necesitan más de dos muestras por ciclo. Con menos, los puntos calzan con una onda más lenta que no existe. A 75 kHz se ve una de unos 2 kHz, perfecta y falsa.",
        "El divisor de 1 MΩ y 100 kΩ deja entrar hasta 12 V y casi no carga al circuito. Los dos diodos protegen el pin si llega más.",
        "El GND del osciloscopio es el del circuito que se mide. Con un Arduino conectado al computador, esa tierra es la del enchufe: jamás se conecta a un circuito con 220 V.",
        "La pantalla trabaja con 3,3 V. El adaptador tiene que ser de los rápidos: aquí los datos van a 8 millones de bits por segundo.",
      ],
      prueba: [
        { t: "Quita el disparo. La onda ya no se queda quieta.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("while (!quieta) {", "while (false) {")); } },
        { t: "Sube de 10 kHz a 75 kHz, y compara la frecuencia que marca.", hace: (b) => { b.avanzar(20); const g = b.parte("g1"); g.c.tecla(g, b, 7.5e4, true); } },
      ],
    },
    {
      n: 70, id: "curva-panel", t: "Curva I-V de un panel", placa: 400,
      o: "Recorre todas las tensiones de un panel y encuentra dónde entrega más.",
      partes: [["u1", "uno", { monitor: 115200 }], ["g1", "panel", { sol: 1000, temp: 25, sombra: 0 }], ["i1", "ina219", {}], ["x1", "mcp4725", { dir: 0x60 }], ["u2", "mcp6002", {}], ["q1", "mosfet", { modelo: "IRLZ44N", disipador: true }], ["r1", "resistencia", { ohm: 100e3 }], ["r2", "resistencia", { ohm: 22e3 }]],
      montaje: { u2: "e6", q1: "c15", r1: "d16 d21", r2: "c21 c26" }, ritmos: [1, 5],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["i1.VCC", "B+3", "rojo"], ["i1.GND", "B-3", "negro"], ["i1.SDA", "u1.A4", "verde"], ["i1.SCL", "u1.A5", "amarillo"], ["x1.VCC", "B+4", "rojo"], ["x1.GND", "B-4", "negro"], ["x1.SDA", "u1.SDA", "verde"], ["x1.SCL", "u1.SCL", "amarillo"], ["B+25", "A+25", "rojo"], ["A+5", "j6", "rojo"], ["a9", "B-7", "negro"], ["x1.OUT", "a7", "azul"], ["a8", "a21", "violeta"], ["a6", "a15", "blanco"], ["a17", "B-14", "negro"], ["a26", "B-21", "negro"], ["g1.+", "i1.VIN+", "rojo"], ["i1.VIN-", "a16", "naranjo"], ["g1.-", "B-10", "negro"]],
      sketch: `// Trazador de la curva de un panel solar
#include <Wire.h>
#include <Adafruit_INA219.h>
#include <Adafruit_MCP4725.h>

const float DIVISOR = (100.0 + 22.0) / 22.0;
const int PUNTOS = 90;

Adafruit_INA219 medidor;
Adafruit_MCP4725 pedido;                    // tensión que tiene que tener el panel, dividida
float v = 0, i = 0;                         // último punto, en volts y amperes
float voc = 0, isc = 0, vmp = 0, imp = 0, pmp = 0, forma = 0;
int barridos = 0, duracion = 0;

void punto(float volts) {
  pedido.setVoltage(constrain(volts / DIVISOR / 5 * 4096, 0, 4095), false);
  delay(2);                                 // el INA219 promedia por un milisegundo
  i = medidor.getCurrent_mA() / 1000;
  v = medidor.getBusVoltage_V() + i * 0.1;  // más lo que cae en su propia resistencia
}

void setup() {
  Serial.begin(115200);
  medidor.begin();
  medidor.setCalibration_32V_1A();
  pedido.begin(0x60);
  pedido.setVoltage(4095, false);           // el MOSFET parte cortado
}

void loop() {
  unsigned long t0 = millis();
  punto(27);                                // pide más de lo que puede dar: queda abierto
  voc = v;
  punto(0);                                 // y ahora en cortocircuito
  isc = i;
  float mejor = 0, mejorV = 0, mejorI = 0;
  Serial.println("inicio");
  for (int k = 0; k <= PUNTOS; k++) {
    punto(voc * k / PUNTOS);
    if (v * i > mejor) { mejor = v * i; mejorV = v; mejorI = i; }
    Serial.print(v, 2);
    Serial.print(";");
    Serial.println(i, 4);
  }
  pedido.setVoltage(4095, false);           // descansa: el MOSFET se enfría
  duracion = millis() - t0;
  pmp = mejor;
  vmp = mejorV;
  imp = mejorI;
  forma = pmp / (voc * isc);
  Serial.println("fin");
  Serial.print("Pmax ");
  Serial.print(pmp, 2);
  Serial.print(" W en ");
  Serial.print(vmp, 1);
  Serial.println(" V");
  Serial.flush();
  barridos++;
  delay(1200);
}
`,
      acciones: [{ t: "Descansar en el punto máximo", dice: "Ahora la carga queda fija ahí. Mira la temperatura del MOSFET.", hace: (b) => { const m = micro(b); m.cargar(b.sketch("u1").replace("pedido.setVoltage(4095, false);           // descansa: el MOSFET se enfría", "punto(17.4);")); } }],
      dato(b) { const m = micro(b), e = b.parte("g1").c.exacto(b.parte("g1")), q = b.parte("q1").m; return m.ver("pmp") ? `Voc ${volts(m.ver("voc"))}, Isc ${amps(m.ver("isc"))}. Punto máximo: ${coma(m.ver("pmp"), 2)} W a ${coma(m.ver("vmp"), 1)} V, y el modelo dice ${coma(e.pmp, 2)} W${q ? `. MOSFET a ${coma(q.temp)} °C` : ""}` : "Primer barrido…"; },
      mide(b) {
        const m = micro(b), g = b.parte("g1"), k = `${g.o.sol}|${g.o.temp}|${g.o.sombra}`, n = m.ver("barridos"); if (!corre(b)) return; if (b.de70 !== k) { b.de70 = k; b.n70 = n + 1; } if (n <= (b.n70 ?? 0) || n === b.ya70) return; b.ya70 = n; const f = m.monitor.texto.split("\n"), fin = f.lastIndexOf("fin"), ini = f.lastIndexOf("inicio", fin); if (fin < 0 || ini < 0) return; b.l70 = f.slice(ini + 1, fin).map((x) => x.split(";").map(Number)).filter((x) => Number.isFinite(x[1])); b.dib70 = (b.dib70 || 0) + 1; const e = g.c.exacto(g);
        if (["voc", "isc", "pmp"].every((x) => cerca(m.ver(x), e[x], 0.03))) { const l = (b.c70 = b.c70 || new Set()); l.add(k); if (l.size >= 3) vio(b, "tres"); if (e.cima >= 2) vio(b, "sombra"); if (m.ver("duracion") < 1000) vio(b, "rapido"); const t = b.parte("q1").m; if (n > 2 && t && t.temp < 100 && m.ver("pmp") > 7) vio(b, "frio"); }
      },
      revision: [
        { t: "Voc, Isc y potencia máxima a menos de 3 %, en tres condiciones", ve: (b) => visto(b, "tres"), d: (b) => (b.c70 ? `${Math.min(3, b.c70.size)} de 3` : "") },
        { t: "Recorre la curva completa en menos de un segundo", ve: (b) => visto(b, "rapido"), d: (b) => (micro(b).ver("duracion") ? `${micro(b).ver("duracion")} ms` : "") },
        { t: "Con sombra parcial hay dos cimas, y encuentra la más alta", ve: (b) => visto(b, "sombra") },
        { t: "El MOSFET se mantiene bajo 100 °C", ve: (b) => visto(b, "frio"), d: (b) => { const q = b.parte("q1").m; return q ? `${coma(q.temp)} °C` : ""; } },
      ],
      guion(b) { b.avanzar(5600); b.girar("g1", "sol", 500); b.avanzar(3400); b.girar("g1", "temp", 60); b.avanzar(3400); b.girar("g1", "sol", 1000); b.girar("g1", "sombra", 0.5); b.avanzar(3400); },
      curva: { titulo: "Corriente y potencia del panel", x: { t: "Tensión, V", min: 0, max: 24 }, y: { t: "% de su máximo", min: 0, max: 105 }, clave: (b) => String(b.dib70), series: (b) => { const l = b.l70 || [], im = Math.max(1e-6, ...l.map((x) => x[1])), pm = Math.max(1e-6, ...l.map((x) => x[0] * x[1])); return l.length ? [{ t: "Corriente", pts: l.map(([v, i]) => [v, (100 * i) / im]) }, { t: "Potencia", pts: l.map(([v, i]) => [v, (100 * v * i) / pm]) }] : []; }, punto: (b) => (b.l70 && micro(b).ver("vmp") ? [micro(b).ver("vmp"), 100] : null), pie: (b) => { const m = micro(b); return m.ver("pmp") ? `100 % son ${amps(m.ver("isc"))} y ${coma(m.ver("pmp"), 1)} W. Factor de forma: ${coma(m.ver("forma"), 2)}` : "Espera el primer barrido"; } },
      ideas: [
        "Un panel no es una fuente de tensión ni de corriente: es las dos, según cuánto se le pida. En cortocircuito entrega su corriente máxima y cero watts. Abierto, su tensión máxima y cero watts. En el codo está lo mejor.",
        "El operacional compara la tensión del panel con la pedida, y abre o cierra el MOSFET hasta igualarlas. El programa solo va subiendo el pedido.",
        "La corriente sigue a la luz: con la mitad del sol, la mitad de los amperes. La tensión casi no se entera, pero baja con el calor: cerca de 0,3 % por grado. Por eso un panel rinde más un día frío y despejado.",
        "Con media superficie en sombra, los diodos de paso dejan a esa mitad fuera del camino. La curva queda con dos cimas, y un seguidor que solo mira a los lados puede quedarse en la más baja.",
        "El factor de forma dice cuán cuadrada es la curva: potencia máxima dividida por Voc por Isc. Un panel sano pasa de 0,7. Si baja con los años, creció alguna resistencia.",
        "Todo lo que el panel entrega termina como calor en el MOSFET. Sin disipador no aguanta 10 W.",
        "En el simulador solar de este sitio, el inversor busca este mismo punto. Con Voc en frío se elige cuántos paneles van en serie.",
      ],
      prueba: [
        { t: "Sácale el disipador al MOSFET y espera unos barridos.", hace: (b) => { b.cambiarValor("q1", "disipador", false); } },
        { t: "Tapa media superficie con 70 % de sombra, y busca las dos cimas en la curva.", hace: (b) => { b.girar("g1", "sombra", 0.7); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica7;
