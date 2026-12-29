/* Laboratorio de electrónica, bloque 6: audio, música y geometría. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica6 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const NOTAS = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"], cent = (f, g) => 1200 * Math.log2(f / g), semitono = (f) => 12 * Math.log2(f / 440) + 69;
  const nombre = (f) => { const n = Math.round(semitono(f)), c = Math.round(100 * (semitono(f) - n)); return `${NOTAS[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}${c ? `, ${c > 0 ? "+" : "−"}${Math.abs(c)} centésimas` : ""}`; };

  const TECLAS51 = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si", "Do alto"], riel830 = (x) => x - 2 - Math.floor((x - 3) / 6);

  const MODOS53 = [[0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 2, 3, 5, 7, 9, 10], [0, 1, 3, 5, 7, 8, 10], [0, 2, 4, 6, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10]];
  const SECUENCIADOR = `// Secuenciador de 8 pasos con pulso firme
// Por el monitor: m cambia el modo, s cambia el swing
#include <EEPROM.h>

const int ELIGE[] = {2, 3, 4};             // A, B y C del CD4051
const int BOTON = 5, DATO = 6, RETEN = 7, RELOJ = 8, SALIDA = 9;
const float DO4 = 261.63;
const byte MODOS[6][7] = {                 // semitonos desde la tónica
  {0, 2, 4, 5, 7, 9, 11},                  // mayor
  {0, 2, 3, 5, 7, 8, 10},                  // menor
  {0, 2, 3, 5, 7, 9, 10},                  // dórico
  {0, 1, 3, 5, 7, 8, 10},                  // frigio
  {0, 2, 4, 6, 7, 9, 11},                  // lidio
  {0, 2, 4, 5, 7, 9, 10}                   // mixolidio
};

int patron[8], perilla[8];                 // lo que suena, y dónde quedó cada perilla
int modo = 0, swing = 50, paso = 7, cual = 0, tempo = -99;
float bpm = 120;
bool andando = true, larga = false, antes = HIGH;
unsigned long proximo = 0, corte = 0, apretado = 0;
int porGuardar = -1;                       // byte que toca escribir en la EEPROM

void sonar(float f) {
  OCR1A = round(16000000.0 / (2 * f)) - 1;
  TCCR1B = bit(WGM12) | bit(CS10);
  TCCR1A = bit(COM1A0);
}

void callar() {
  TCCR1A = 0;
  digitalWrite(SALIDA, LOW);
}

int leerPerilla(int k) {
  for (int i = 0; i < 3; i++) digitalWrite(ELIGE[i], bitRead(k, i));
  delayMicroseconds(10);                   // que la tensión se asiente
  return analogRead(A0);
}

void leerPerillas() {                      // una cada 4 ms: el pulso no espera
  static unsigned long leido = 0;
  if (millis() - leido < 4) return;
  leido = millis();
  int v = leerPerilla(cual);
  if (abs(v - perilla[cual]) > 8) {        // solo si la movieron
    perilla[cual] = v;
    patron[cual] = v;
  }
  cual = (cual + 1) % 8;
  int t = analogRead(A1);
  if (abs(t - tempo) > 3) {
    tempo = t;
    bpm = 40 + t * 200.0 / 1023;
  }
}

void tocar() {
  int v = patron[paso];
  if (v > 963) return;                     // ligadura: sigue la nota anterior
  if (v < 60) { callar(); return; }        // silencio
  int grado = (v - 60) * 15L / 903;        // dos octavas del modo
  sonar(DO4 * pow(2, (MODOS[modo][grado % 7] + 12 * (grado / 7)) / 12.0));
}

void avanzar() {
  paso = (paso + 1) % 8;
  digitalWrite(RETEN, LOW);
  shiftOut(DATO, RELOJ, MSBFIRST, 1 << paso);
  digitalWrite(RETEN, HIGH);
  tocar();
  float par = 60000000.0 / bpm;            // dos corcheas, en microsegundos
  unsigned long largo = paso % 2 == 0 ? par * swing / 100 : par * (100 - swing) / 100;
  corte = proximo + largo * 7 / 8;
  proximo += largo;                        // desde el anterior, no desde ahora: no se corre
}

void boton() {
  bool ahora = digitalRead(BOTON);
  if (ahora == LOW && antes == HIGH) { apretado = millis(); larga = false; }
  if (ahora == LOW && !larga && millis() - apretado > 1000) { larga = true; porGuardar = 0; }
  if (ahora == HIGH && antes == LOW && !larga && millis() - apretado > 30) {
    andando = !andando;
    if (andando) proximo = micros();
    else callar();
  }
  antes = ahora;
}

void guardar() {                           // de a un byte: cada uno demora 3,3 ms
  if (porGuardar < 0) return;
  int i = porGuardar / 2;
  if (porGuardar == 16) { EEPROM.update(0, 0x53); porGuardar = -1; return; }
  EEPROM.update(1 + porGuardar, porGuardar % 2 == 0 ? highByte(patron[i]) : lowByte(patron[i]));
  porGuardar++;
}

void setup() {
  for (int i = 0; i < 3; i++) pinMode(ELIGE[i], OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(DATO, OUTPUT);
  pinMode(RETEN, OUTPUT);
  pinMode(RELOJ, OUTPUT);
  pinMode(SALIDA, OUTPUT);
  Serial.begin(9600);
  bool guardado = EEPROM.read(0) == 0x53;
  for (int i = 0; i < 8; i++) {
    perilla[i] = leerPerilla(i);
    patron[i] = guardado ? EEPROM.read(1 + 2 * i) << 8 | EEPROM.read(2 + 2 * i) : perilla[i];
  }
  leerPerillas();
  proximo = micros();
}

void loop() {
  if (andando && (long)(micros() - proximo) >= 0) avanzar();
  bool sigueLigada = patron[(paso + 1) % 8] > 963;
  if (andando && !sigueLigada && (long)(micros() - corte) >= 0) callar();   // respira entre notas
  leerPerillas();
  boton();
  guardar();
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 'm') modo = (modo + 1) % 6;
    if (c == 's') swing = swing >= 75 ? 50 : swing + 5;
  }
}
`, MIDI54 = `// Controlador MIDI: tres pads, cuatro perillas y un botón de pánico
#include <MIDIUSB.h>

const int PADS[] = {2, 3, 4}, PANICO = 5;
const byte NOTAS[] = {60, 64, 67};           // Do, Mi y Sol
const int PERILLAS[] = {A0, A1, A2, A3};
const byte CONTROLES[] = {7, 10, 74, 91};    // volumen, paneo, filtro y reverberación
bool apretado[4];
int previo[4] = {-99, -99, -99, -99};
byte enviado[4] = {255, 255, 255, 255};

void mandar(byte estado, byte a, byte b) {   // el encabezado USB repite el tipo
  midiEventPacket_t e = {(byte)(estado >> 4), estado, a, b};
  MidiUSB.sendMIDI(e);
  MidiUSB.flush();
}

void setup() {
  for (int i = 0; i < 3; i++) pinMode(PADS[i], INPUT_PULLUP);
  pinMode(PANICO, INPUT_PULLUP);
}

void loop() {
  for (int i = 0; i < 3; i++) {
    bool ahora = digitalRead(PADS[i]) == LOW;
    if (ahora == apretado[i]) continue;
    apretado[i] = ahora;
    if (ahora) mandar(0x90, NOTAS[i], 100);   // nota encendida, canal 1
    else mandar(0x80, NOTAS[i], 0);           // y siempre su apagado
  }

  bool panico = digitalRead(PANICO) == LOW;
  if (panico && !apretado[3]) {
    for (int n = 0; n < 128; n++) mandar(0x80, n, 0);   // una por una
    mandar(0xB0, 123, 0);                     // y el mensaje para apagar todo
  }
  apretado[3] = panico;

  for (int i = 0; i < 4; i++) {
    int v = analogRead(PERILLAS[i]);
    byte valor = v >> 3;                      // de 0-1023 a 0-127
    if (abs(v - previo[i]) >= 6 && valor != enviado[i]) {   // histéresis: un temblor no cuenta
      previo[i] = v;
      enviado[i] = valor;
      mandar(0xB0, CONTROLES[i], valor);
    }
  }
  delay(8);                                   // también filtra los rebotes
}
`;

  // Sortea cuánto se aparta cada resistencia de la escalera, siempre igual para la misma tolerancia
  const sortear = (b, e) => { let k = 20260; const azar = () => { k = (k * 48271) % 2147483647; return (k / 2147483647 - 0.5) * 2; }; for (let i = 1; i <= 9; i++) b.parte(`r${i}`).o.error = e * (e > 0.02 && i === 8 ? 0.95 : azar() * (e > 0.02 ? 1 : 0.6)); for (let i = 1; i <= 7; i++) b.parte(`s${i}`).o.error = e * azar() * (e > 0.02 ? 1 : 0.6); b.rearmar(); };
  // La curva completa del convertidor, medida en una copia del banco. Se repite solo si cambia el montaje
  const escalera = (b) => {
    if (!b.parte("u2").puesta || b.sucio) return null; if (b.esc55 && b.esc55.v === b.version) return b.esc55; const c = b.copia(), m = c.micros[0]; m.cargar("void setup() { DDRD = 0xFF; }\nvoid loop() { delay(1000); }"); c.avanzar(3); if (!m.H || !m.encendida) return null; const l = []; for (let i = 0; i < 256; i++) { m.H.r.PORTD = i; c.fisica(c.t + 1e-6); c.C.resolver(); l.push(c.v("u2.3", "u2.4") ?? 0); }
    return (b.esc55 = { v: b.version, l, atras: l.map((v, i) => i).filter((i) => i < 255 && l[i + 1] <= l[i]) });
  };
  const AFINADOR = `// Afinador cromático por autocorrelación
// Por el monitor: escribe la frecuencia del La4, de 415 a 446
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int N = 256;
const float MUESTREO = 16000000.0 / 128 / 13;   // 9615 por segundo
const char* NOTAS[] = {"Do", "Do#", "Re", "Re#", "Mi", "Fa", "Fa#", "Sol", "Sol#", "La", "La#", "Si"};

Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
volatile char datos[N];
volatile int lleva = N;
float la4 = 440, frecuencia = 0, centesimas = 0;
int cuenta = 0;

ISR(ADC_vect) {                              // el conversor avisa en cada medida
  int v = ADC;
  if (lleva < N) datos[lleva++] = (v >> 2) - 128;
}

float parecido(int t) {                      // 1: idénticos; 0: nada que ver
  long cruz = 0, suma = 0;
  for (int i = 0; i < N - t; i++) {
    int a = datos[i], b = datos[i + t];
    cruz += a * b;
    suma += a * a + b * b;
  }
  return suma == 0 ? 0 : 2.0 * cruz / suma;
}

float cima(int t) {                          // parábola por tres puntos
  float a = parecido(t - 1), b = parecido(t), c = parecido(t + 1);
  float d = a - 2 * b + c;
  return d == 0 ? t : t + 0.5 * (a - c) / d;
}

float medir() {
  int minimo = 127, maximo = -128;
  for (int i = 0; i < N; i++) { minimo = min(minimo, datos[i]); maximo = max(maximo, datos[i]); }
  if (maximo - minimo < 12) return 0;        // casi silencio
  int centro = (minimo + maximo) / 2;
  long suma = 0;
  for (int i = 0; i < N; i++) suma += datos[i];
  centro = suma / N;
  for (int i = 0; i < N; i++) datos[i] = datos[i] - centro;

  // primera cima alta, después de haber bajado
  int periodo = 0;
  float mejor = 0, antes = 1;
  bool bajo = false, sube = false;
  for (int t = 6; t < 130; t++) {
    float p = parecido(t);
    if (p < 0.3) bajo = true;
    if (bajo && p > antes) sube = true;
    if (sube && p < antes && antes > 0.82) { periodo = t - 1; break; }
    if (p < antes) sube = false;
    antes = p;
  }
  if (periodo == 0) return 0;

  // varios períodos juntos reparten el error
  float exacto = cima(periodo);
  for (int k = 2; k * exacto < 128; k++) {
    int t = round(k * exacto);
    if (parecido(t) < 0.7) break;
    exacto = cima(t) / k;
  }
  return MUESTREO / exacto;
}

float cruces() {                             // el método fácil, que se equivoca
  long suma = 0;
  for (int i = 0; i < N; i++) suma += datos[i];
  int centro = suma / N, n = 0, primero = 0, ultimo = 0;
  for (int i = 1; i < N; i++) {
    if (datos[i - 1] >= centro || datos[i] < centro) continue;
    if (n++ == 0) primero = i;
    ultimo = i;
  }
  return n < 2 ? 0 : (n - 1) * MUESTREO / (ultimo - primero);
}

void mostrar() {
  pantalla.clearDisplay();
  if (frecuencia > 0) {
    float s = 12 * log(frecuencia / la4) / log(2) + 69;   // número MIDI
    int nota = round(s);
    centesimas = 100 * (s - nota);
    pantalla.setTextSize(3);
    pantalla.setCursor(0, 0);
    pantalla.print(NOTAS[nota % 12]);
    pantalla.print(nota / 12 - 1);
    pantalla.setTextSize(1);
    pantalla.setCursor(0, 30);
    pantalla.print(frecuencia, 1);
    pantalla.print(" Hz  La4=");
    pantalla.print((int)la4);
    int x = 64 + constrain(centesimas, -50, 50) * 1.2;    // la aguja
    pantalla.drawFastHLine(4, 60, 121, SSD1306_WHITE);
    pantalla.drawFastVLine(64, 46, 14, SSD1306_WHITE);
    pantalla.fillTriangle(x - 4, 44, x + 4, 44, x, 58, SSD1306_WHITE);
  } else {
    pantalla.setTextSize(1);
    pantalla.setCursor(16, 28);
    pantalla.print("Toca una cuerda");
  }
  pantalla.display();
}

void setup() {
  Serial.begin(9600);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  ADMUX = bit(REFS0);                        // pin A0, contra los 5 V
  ADCSRA = bit(ADEN) | bit(ADSC) | bit(ADATE) | bit(ADIE) | 7;   // mide sin parar
}

void loop() {
  if (Serial.available()) {
    int v = Serial.parseInt();
    if (v >= 415 && v <= 446) la4 = v;
  }
  lleva = 0;
  while (lleva < N) delay(1);                // 27 ms de sonido
  frecuencia = medir();
  mostrar();
  cuenta++;
}
`;

  const ESPECTRO = `// Analizador de espectro: FFT de 128 puntos en 8 columnas de LEDs
#include <Adafruit_NeoPixel.h>

const int N = 128;
const int BRILLO = 40;                       // de 255: con esto, bajo 1 A
Adafruit_NeoPixel matriz(64, 6, NEO_GRB + NEO_KHZ800);

float re[N], im[N];
volatile int lleva = N;
float altura[8];
const byte HASTA[] = {1, 2, 4, 7, 11, 19, 33, 63};     // última casilla de cada columna

ISR(ADC_vect) {
  int v = ADC;
  if (lleva < N) re[lleva++] = v - 512;
}

void fft() {
  for (int i = 1, j = 0; i < N; i++) {                // ordena con los bits al revés
    int b = N / 2;
    for (; j & b; b >>= 1) j ^= b;
    j ^= b;
    if (i < j) { float t = re[i]; re[i] = re[j]; re[j] = t; }
  }
  for (int largo = 2; largo <= N; largo *= 2) {       // y combina de a pares
    float ang = -2 * PI / largo, wr = cos(ang), wi = sin(ang), cr = 1, ci = 0;
    for (int k = 0; k < largo / 2; k++) {
      for (int i = k; i < N; i += largo) {
        int j = i + largo / 2;
        float xr = re[j] * cr - im[j] * ci, xi = re[j] * ci + im[j] * cr;
        re[j] = re[i] - xr;
        im[j] = im[i] - xi;
        re[i] += xr;
        im[i] += xi;
      }
      float t = cr * wr - ci * wi;
      ci = cr * wi + ci * wr;
      cr = t;
    }
  }
}

void setup() {
  matriz.begin();
  matriz.setBrightness(BRILLO);
  matriz.show();
  ADMUX = bit(REFS0);
  ADCSRA = bit(ADEN) | bit(ADSC) | bit(ADATE) | bit(ADIE) | 7;   // 9615 muestras por segundo
}

void loop() {
  lleva = 0;
  while (lleva < N) delay(1);                         // 13 ms de sonido

  float media = 0;
  for (int i = 0; i < N; i++) media += re[i] / N;
  for (int i = 0; i < N; i++) {
    re[i] = (re[i] - media) * (0.5 - 0.5 * cos(2 * PI * i / N));   // ventana de Hann
    im[i] = 0;
  }
  fft();

  int k = 1;
  matriz.clear();
  for (int c = 0; c < 8; c++) {
    float mayor = 0;
    for (; k <= HASTA[c]; k++) mayor = max(mayor, sqrt(re[k] * re[k] + im[k] * im[k]));
    float db = 20 * log10(mayor / 10000 + 0.00001);   // 0 dB: el máximo que cabe
    float leds = constrain((db + 32) / 4, 0, 8);      // un LED cada 4 dB
    altura[c] = max(leds, altura[c] - 0.9);           // sube de golpe, cae suave
    for (int y = 0; y < (int)altura[c]; y++)
      matriz.setPixelColor((7 - y) * 8 + c, matriz.ColorHSV(21845 - y * 3000));   // de verde a rojo
  }
  matriz.show();
}
`, TANPURA = `// Tanpura electrónica: cuatro cuerdas en afinación justa
// Botón corto: Pa, Ma o Ni. Mantenido: pausa. Con el botón apretado, la perilla de Sa afina fino
const int SA = A0, TEMPO = A1, VOLUMEN = A2, BOTON = 2, SALIDA = 9;
const float MUESTREO = 16000000.0 / 488 / 2;           // 16 393 por segundo
const float DO3 = 130.8128;
const float PRIMERA[] = {3.0 / 4, 2.0 / 3, 15.0 / 16};  // Pa, Ma y Ni, en la octava de abajo

char dulce[256], brillante[256];                       // un ciclo de cada timbre
volatile unsigned long fase[4], paso[4];
volatile byte suave[4], brillo[4];                     // cuánto lleva cada cuerda de cada timbre
float fuerza[4], abre[4];
float sa = 0, volumen = 0, maestro = 0, fino = 0;
int primera = 0, cual = 3, saAntes = -99;
bool sonando = true, antes = HIGH, largo = false;
unsigned long pulso = 0, tic = 0, apretado = 0;

ISR(TIMER1_OVF_vect) {                                 // 32 787 veces por segundo
  static bool par = false;
  par = !par;
  if (par) return;                                     // una muestra cada dos
  int suma = 0;
  for (byte i = 0; i < 4; i++) {
    fase[i] += paso[i];
    byte k = fase[i] >> 24;
    suma += (dulce[k] * suave[i] + brillante[k] * brillo[i]) >> 8;
  }
  OCR1A = constrain(244 + suma, 1, 486);
}

void afinar() {
  float f[] = {sa * PRIMERA[primera], sa, sa, sa / 2};
  for (int i = 0; i < 4; i++) {
    unsigned long p = f[i] * 4294967296.0 / MUESTREO;
    noInterrupts();
    paso[i] = p;
    interrupts();
  }
  noInterrupts();                                      // razones exactas, sin redondeo de float
  unsigned long base = paso[1] / 48 * 48;
  paso[1] = paso[2] = base;
  paso[3] = base / 2;
  if (primera == 0) paso[0] = base / 4 * 3;
  if (primera == 1) paso[0] = base / 3 * 2;
  if (primera == 2) paso[0] = base / 16 * 15;
  interrupts();
}

void leerBoton() {
  bool ahora = digitalRead(BOTON);
  if (ahora == LOW && antes == HIGH) { apretado = millis(); largo = false; }
  if (ahora == LOW && !largo && millis() - apretado > 900) { largo = true; sonando = !sonando; }
  if (ahora == HIGH && antes == LOW && !largo && millis() - apretado > 30) { primera = (primera + 1) % 3; afinar(); }
  antes = ahora;
}

void leerPerillas() {
  int v = analogRead(SA);
  if (abs(v - saAntes) > 5) {
    saAntes = v;
    if (antes == LOW) { fino = map(v, 0, 1023, -50, 50); largo = true; }   // centésimas
    int nota = constrain(v * 12L / 1024, 0, 11);
    if (antes == HIGH || sa == 0) sa = DO3 * pow(2, nota / 12.0);
    sa = DO3 * pow(2, (round(12 * log(sa / DO3) / log(2)) + fino / 100) / 12.0);
    afinar();
  }
  volumen = analogRead(VOLUMEN) / 1023.0;
}

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(SALIDA, OUTPUT);
  for (int i = 0; i < 256; i++) {                      // timbres por suma de armónicos
    float x = 2 * PI * i / 256, a = 0, b = 0;
    for (int k = 1; k <= 3; k++) a += sin(k * x) / (k * k);
    for (int k = 2; k <= 11; k++) b += sin(k * x + k) / sqrt(k);
    dulce[i] = 82 * a;
    brillante[i] = 26 * b;
  }
  leerPerillas();
  noInterrupts();
  TCCR1A = bit(COM1A1) | bit(WGM11);                   // PWM rápido con tope en ICR1
  TCCR1B = bit(WGM13) | bit(WGM12) | bit(CS10);
  ICR1 = 487;
  OCR1A = 244;
  TIMSK1 = bit(TOIE1);
  interrupts();
}

void loop() {
  if (millis() - tic < 8) return;                      // 125 veces por segundo
  tic = millis();
  leerBoton();
  leerPerillas();

  unsigned long entre = map(analogRead(TEMPO), 0, 1023, 1400, 400);
  if (sonando && millis() - pulso >= entre) {          // pulsa la que sigue
    pulso = millis();
    cual = (cual + 1) % 4;
    fuerza[cual] = 1;
    abre[cual] = 0;
  }
  float meta = sonando ? volumen * volumen : 0;
  maestro += (meta - maestro) * 0.03;                  // parte y termina suave

  for (int i = 0; i < 4; i++) {
    fuerza[i] *= 0.9965;                               // la cuerda se apaga en unos segundos
    abre[i] += (1 - abre[i]) * 0.02;                   // y sus armónicos se abren: el jawari
    float d = maestro * fuerza[i] * 110, b = maestro * fuerza[i] * abre[i] * 140;
    suave[i] += constrain(d - suave[i], -6, 6);        // sin escalones: así no hay clics
    brillo[i] += constrain(b - brillo[i], -6, 6);
  }
}
`;

  const CONS = typeof require === "function" ? require("./construcciones-electronica.js") : ConstruccionesElectronica, luzDe = (px, i) => Math.max(px[i * 3], px[i * 3 + 1], px[i * 3 + 2]), encendidos = (px) => { let k = 0; for (let i = 0; i < 256; i++) if (luzDe(px, i) > 6) k++; return k; };
  // Qué parte de los LEDs encendidos, girados 360/n grados, cae sobre otro encendido. Tolera un LED, porque la matriz es cuadrada
  const simetria = (px, n) => { const l = []; for (let i = 0; i < 256; i++) if (luzDe(px, i) > 6) l.push([(i % 16) - 7.5, 7.5 - (i >> 4)]); const g = (2 * Math.PI) / n, c = Math.cos(g), s = Math.sin(g); let bien = 0, van = 0; l.forEach(([x, y]) => { if (Math.hypot(x, y) > 7.6) return; van++; const u = x * c - y * s, v = x * s + y * c; if (l.some(([p, q]) => Math.hypot(p - u, q - v) < 0.85)) bien++; }); return van ? bien / van : 0; };
  const MANDALA = `// Mandala: cada LED en coordenadas polares, y una simetría de orden n
#include <Adafruit_NeoPixel.h>

const int DATOS = 6, CLK_ = 2, DT = 3, BOTON = 4;
const int LADO = 16, LEDS = 256;
const int BRILLO = 60;                     // de 255
const long LIMITE_MA = 2000;               // lo que se le permite pedir a la fuente
Adafruit_NeoPixel matriz(LEDS, DATOS, NEO_GRB + NEO_KHZ800);

byte radio[LEDS], angulo[LEDS];            // r en tercios de LED; 256 partes por vuelta
const int RADIOS = 25, PARTES = 16;
byte mapa[RADIOS][PARTES];                 // la figura, en medio sector: 0 apagado
int n = 6, figura = 0;                     // polígono, estrella, semilla y roseta
unsigned int giro = 0;                     // 65536 es una vuelta
bool cambio = true;
volatile int cuartos = 0;
volatile byte previo = 3;
int leido = 0;
bool antes = HIGH;
const int8_t TABLA[] = {0, -1, 1, 0, 1, 0, 0, -1, -1, 0, 0, 1, 0, 1, -1, 0};

void girar() {                             // la perilla, como en el proyecto 38
  previo = ((previo << 2) | (digitalRead(CLK_) << 1) | digitalRead(DT)) & 15;
  cuartos += TABLA[previo];
}

// Calcula la figura una sola vez. Basta medio sector: el resto sale por giro y por reflejo
void calcular() {
  const float A = 7.4, R = 3.6, paso = 2 * PI / n;
  for (int k = 0; k < PARTES; k++) {
    float f = k * paso / 2 / (PARTES - 1);              // 0 en una punta, paso/2 en el valle
    float b = A * 0.42, borde = A;
    if (figura == 0) borde = A * cos(paso / 2) / cos(paso / 2 - f);                      // lado recto
    if (figura == 1) borde = A * b * sin(paso / 2) / (A * sin(f) + b * sin(paso / 2 - f));   // de punta a valle
    if (figura == 3) borde = A * cos(n * f / 2);                                          // pétalo
    float c0 = cos(f), c1 = cos(paso - f), c2 = cos(paso + f);
    for (int i = 0; i < RADIOS; i++) {
      float r = i / 3.0, d;
      if (figura == 0) d = min(fabs(r - borde), min(fabs(r - borde * 0.62), fabs(r - borde * 0.28)));
      else if (figura == 2) {                            // n circunferencias que pasan por el centro
        d = fabs(r - R);
        d = min(d, fabs(sqrt(r * r + R * R - 2 * r * R * c0) - R));
        d = min(d, fabs(sqrt(r * r + R * R - 2 * r * R * c1) - R));
        d = min(d, fabs(sqrt(r * r + R * R - 2 * r * R * c2) - R));
      }
      else d = r < borde ? 0 : r - borde;                // estrella y roseta van llenas
      mapa[i][k] = d < 0.62 ? 255 : 0;
    }
  }
  cambio = false;
}

void dibujar() {
  const unsigned int SECTOR = 65536UL / n, MEDIO = SECTOR / 2;
  long suma = 0;
  matriz.clear();
  for (int i = 0; i < LEDS; i++) {
    byte r = radio[i];
    if (r >= RADIOS) continue;                           // las esquinas quedan fuera del círculo
    unsigned int t = (unsigned int)(angulo[i] * 256) - giro;
    t %= SECTOR;                                         // la simetría entera está en esta línea
    if (t > MEDIO) t = SECTOR - t;                       // y el reflejo en esta
    if (mapa[r][(t * (long)(PARTES - 1) + MEDIO / 2) / MEDIO] == 0) continue;
    unsigned long c = matriz.ColorHSV(r * 1700 + figura * 9000, 220, 255);
    matriz.setPixelColor(i, c);
    suma += (c >> 16 & 255) + (c >> 8 & 255) + (c & 255);
  }
  long mA = suma * 20 / 255 * BRILLO / 256 + LEDS;       // 20 mA por color, y 1 por LED
  matriz.setBrightness(mA > LIMITE_MA ? BRILLO * LIMITE_MA / mA : BRILLO);
  matriz.show();
}

void setup() {
  pinMode(CLK_, INPUT);
  pinMode(DT, INPUT);
  pinMode(BOTON, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(CLK_), girar, CHANGE);
  attachInterrupt(digitalPinToInterrupt(DT), girar, CHANGE);
  matriz.begin();
  for (int i = 0; i < LEDS; i++) {         // una sola vez: de cuadrícula a polares
    float x = i % LADO - 7.5, y = 7.5 - i / LADO;
    radio[i] = round(3 * sqrt(x * x + y * y));
    float t = atan2(y, x);
    angulo[i] = round((t < 0 ? t + 2 * PI : t) * 256 / (2 * PI));
  }
}

void loop() {
  noInterrupts();
  int c = cuartos;
  interrupts();
  int clics = (c + (c >= 0 ? 2 : -2)) / 4;
  if (clics != leido) {
    n = constrain(n + clics - leido, 3, 12);
    leido = clics;
    cambio = true;
  }
  bool ahora = digitalRead(BOTON);
  if (ahora == LOW && antes == HIGH) { figura = (figura + 1) % 4; cambio = true; }
  antes = ahora;
  if (cambio) calcular();
  giro += 120;                              // cerca de una vuelta cada 15 segundos
  dibujar();
}
`;
  const INTERVALOS = [{ t: "Unísono", r: [1, 1] }, { t: "Octava", r: [2, 1] }, { t: "Quinta", r: [3, 2] }, { t: "Cuarta", r: [4, 3] }, { t: "Tercera mayor", r: [5, 4] }, { t: "Sexta mayor", r: [5, 3] }, { t: "Tercera menor", r: [6, 5] }, { t: "Duodécima", r: [3, 1] }];
  // Cuenta en un ciclo completo cuántas veces la curva llega al lado derecho y al de arriba de su rectángulo
  const toques = (l) => { if (l.length < 40) return null; return [0, 1].map((e) => { const v = l.map((p) => p[e]), a = Math.max(...v), z = Math.min(...v), m = (a + z) / 2, h = (a - z) * 0.25; let alto = v[0] > m, k = 0; v.forEach((x) => { if (!alto && x > m + h) { alto = true; k++; } else if (alto && x < m - h) alto = false; }); if (v[0] > m && !(v[v.length - 1] > m + h)) k++; else if (v[0] > m && k && v[v.length - 1] > m) { /* el mismo toque, partido en dos por el corte */ } return k; }); };
  const LISSAJOUS = `// Dos tonos en X e Y: la razón entre ellos dibuja la curva
#include <Wire.h>
#include <Adafruit_MCP4725.h>

const float BASE = 27.5;                   // La0: la figura completa se repite 27,5 veces por segundo
const byte RAZON[8][2] = {{1, 1}, {2, 1}, {3, 2}, {4, 3}, {5, 4}, {5, 3}, {6, 5}, {3, 1}};
Adafruit_MCP4725 ejeX, ejeY;
int seno[256];
int intervalo = 0;
float desafina = 0;                        // Hz
unsigned long desfase = 0, leido = 0;

int onda(unsigned long fase) {             // tabla, y una recta entre dos valores
  byte i = fase >> 24;
  long resto = fase >> 16 & 255;
  int a = seno[i], b = seno[(byte)(i + 1)];
  return a + ((b - a) * resto >> 8);
}

void leerPerillas() {
  intervalo = analogRead(A0) * 8L / 1024;
  desfase = (unsigned long)analogRead(A1) << 22;        // toda la perilla, una vuelta
  int d = analogRead(A2);
  desafina = d < 12 ? 0 : d / 1023.0;
}

void setup() {
  for (int i = 0; i < 256; i++) seno[i] = 2048 + 1900 * sin(2 * PI * i / 256);
  Wire.begin();
  ejeX.begin(0x60);
  ejeY.begin(0x61);
  Wire.setClock(400000);
}

void loop() {
  if (millis() - leido > 50) { leido = millis(); leerPerillas(); }
  unsigned long t = micros();
  unsigned long ciclo = t * (unsigned long)(BASE * 4294.967296);          // la vuelta completa vale 2^32
  unsigned long corre = t * (unsigned long)(desafina * 4294.967296);
  ejeX.setVoltage(onda(ciclo * RAZON[intervalo][0] + corre), false);
  ejeY.setVoltage(onda(ciclo * RAZON[intervalo][1] + desfase), false);
}
`;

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
    {
      n: 53, id: "secuenciador", t: "Secuenciador de 8 pasos", placa: 830,
      o: "Haz un secuenciador con pulso firme, que lea ocho perillas por un solo pin.",
      partes: [["u1", "uno", {}], ["w1", "panel8", { rotulo: "Paso", p1: 0.3, p2: 0.55, p3: 0.02, p4: 0.62, p5: 0.99, p6: 0.45, p7: 0.75, p8: 0.2 }], ["l1", "barra8", {}], ["k1", "parlante", {}], ["u2", "cd4051", {}], ["u3", "hc595", {}], ["p9", "potenciometro", { ohm: 10e3, pos: 0.4, rotulo: "Tempo" }], ["s1", "pulsador", { rotulo: "Marcha. Mantener guarda", rebota: true }], ["r1", "resistencia", { ohm: 100 }]],
      montaje: { u2: "e4", u3: "e16", p9: "c30", s1: "e40", r1: "c46 c49" }, ritmos: [1, 5],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["B+50", "A+50", "rojo"], ["B-50", "A-50", "negro"], ["j4", "A+2", "rojo"], ["a11", "B-8", "negro"], ["a10", "B-7", "negro"], ["a9", "B-6", "negro"], ["u1.2", "j9", "azul"], ["u1.3", "j10", "azul"], ["u1.4", "j11", "azul"], ["a6", "u1.A0", "naranjo"], ["w1.+", "B+2", "rojo"], ["w1.-", "B-2", "negro"], ["w1.W1", "j7", "amarillo"], ["w1.W2", "j6", "amarillo"], ["w1.W3", "j5", "amarillo"], ["w1.W4", "j8", "amarillo"], ["w1.W5", "a4", "amarillo"], ["w1.W6", "a8", "amarillo"], ["w1.W7", "a5", "amarillo"], ["w1.W8", "a7", "amarillo"], ["j16", "A+12", "rojo"], ["a23", "B-18", "negro"], ["j22", "A+17", "rojo"], ["j19", "A-15", "negro"], ["u1.6", "j18", "verde"], ["u1.7", "j20", "blanco"], ["u1.8", "j21", "violeta"], ["j17", "l1.1", "verde"], ["a16", "l1.2", "verde"], ["a17", "l1.3", "verde"], ["a18", "l1.4", "verde"], ["a19", "l1.5", "verde"], ["a20", "l1.6", "verde"], ["a21", "l1.7", "verde"], ["a22", "l1.8", "verde"], ["l1.GND", "B-3", "negro"], ["a30", "B-24", "negro"], ["u1.A1", "a32", "naranjo"], ["a34", "B+27", "rojo"], ["u1.5", "a40", "blanco"], ["a42", "B-34", "negro"], ["u1.9", "a46", "verde"], ["a49", "k1.+", "verde"], ["k1.-", "B-4", "negro"]],
      sketch: SECUENCIADOR,
      acciones: [{ t: "Cambiar de modo", dice: "Pasó al modo que sigue.", hace: (b) => { micro(b).serie.recibir("m"); } }, { t: "Más swing", dice: "Cambió el swing.", hace: (b) => { micro(b).serie.recibir("s"); } }],
      dato(b) { const m = micro(b), k = m.ver("paso"); return k === undefined ? "" : `Paso ${k + 1} de 8, modo ${["mayor", "menor", "dórico", "frigio", "lidio", "mixolidio"][m.ver("modo")]}, ${coma(m.ver("bpm") || 0)} BPM, swing ${m.ver("swing")} %. ${b.parte("k1").s.f ? nombre(b.parte("k1").s.f) : "Silencio"}`; },
      mide(b) {
        const m = micro(b), l = b.parte("l1").s.luz, w = b.parte("w1").o, f = b.parte("k1").s.f || 0; if (!corre(b) || !l) return; const S = b.s53 && b.s53.v === b.version && b.s53.t0 === m.t0 ? b.s53 : (b.s53 = { v: b.version, t0: m.t0, l: [], k: -1 }), on = b.parte("l1").d.findIndex((d) => d.i > 0.001), pul = 30 / (40 + 200 * b.parte("p9").o.pos);
        if (on >= 0 && on !== S.k) { if (S.k >= 0 && on !== (S.k + 1) % 8) S.l = []; S.k = on; S.desde = b.t; S.l.push(b.t); if (S.l.length > 17) S.l.shift(); if (S.l.length === 17 && m.ver("swing") === 50) { const d = S.l.map((t, i) => t - S.l[0] - i * pul); if (Math.max(...d.map(Math.abs)) < 0.006) vio(b, "pulso"); } }
        if (on < 0 || b.t - S.desde < pul * 0.4 || S.hecho === S.desde) return; S.hecho = S.desde; S.bien = S.bien || Array(8).fill(0); // una medida por paso, y tiene que repetirse
        const v = w[`p${on + 1}`] * 1023, tocada = estable(b, `w53${on}`, v) > 0.5, E = MODOS53[m.ver("modo")], g = Math.floor(((v - 60) * 15) / 903), meta = 261.63 * 2 ** ((E[g % 7] + 12 * Math.floor(g / 7)) / 12); if (!tocada) return;
        if (v < 55 && !f) vio(b, "silencio"); if (v > 970 && f && b.f53 && Math.abs(cent(f, b.f53)) < 5) vio(b, "liga"); if (v > 70 && v < 955) { if (f && Math.abs(cent(f, meta)) < 8) { if (++S.bien[on] >= 2) vio(b, `p${on}`); b.f53 = f; } else S.bien[on] = 0; }
        const e = b.parte("u1").s.eeprom; if (e && e[0] === 0x53) { const x = e[1] * 256 + e[2]; if (Math.abs(x - 818) < 12 && w.p1 < 0.2 && on === 0) { const h = Math.floor(((x - 60) * 15) / 903), q = 261.63 * 2 ** ((E[h % 7] + 12 * Math.floor(h / 7)) / 12); if (b.arr53 !== undefined && b.arr53 !== m.t0 && f && Math.abs(cent(f, q)) < 8) anota(b, "guarda"); } } if (b.arr53 === undefined) b.arr53 = m.t0;
      },
      revision: [
        { t: "Cada paso toca la nota de su perilla, dentro del modo elegido", ve: (b) => [0, 1, 3, 5, 6, 7].every((k) => visto(b, `p${k}`)) },
        { t: "La perilla abajo es silencio, y arriba liga con la nota anterior", ve: (b) => visto(b, "silencio", "liga") },
        { t: "En 16 pasos seguidos, ninguno se corre más de 6 ms", ve: (b) => visto(b, "pulso") },
        { t: "Manteniendo el botón guarda el patrón, y sigue ahí al reiniciar", ve: (b) => anotado(b, "guarda") },
      ],
      guion(b) { b.avanzar(3000); b.girar("w1", "p1", 0.8); b.avanzar(2600); b.mover("s1", true); b.avanzar(1300); b.mover("s1", false); b.avanzar(300); b.girar("w1", "p1", 0.12); b.avanzar(100); micro(b).reiniciar(); b.avanzar(2300); },
      ideas: [
        "El CD4051 es una llave de ocho posiciones que se elige con tres bits. Así, ocho perillas entran por un solo pin. Después de cambiar, espera unos microsegundos a que la tensión se asiente.",
        "El 74HC595 hace lo contrario: con tres pines enciende ocho LEDs.",
        "Si cada paso se cuenta desde «ahora», los atrasos se suman. Aquí se cuenta desde el paso anterior: un atraso corrige al siguiente y el pulso no se corre nunca.",
        "Con swing, el primero de cada par dura más que el segundo. Al 66 % se siente en tresillo.",
        "Cada modo es la misma escala mayor empezada en otra nota: dórico desde Re, frigio desde Mi, lidio desde Fa, mixolidio desde Sol, menor desde La.",
        "Escribir en la EEPROM demora 3,3 ms por byte. Por eso el patrón se guarda de a un byte por vuelta: así no tropieza el pulso.",
      ],
      prueba: [
        { t: "Cuenta cada paso desde ahora: proximo = micros() + largo. El desfase se acumula.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("proximo += largo;", "proximo = micros() + largo;").replace("  leerPerillas();", "  leerPerillas();\n  delay(3);")); } },
        { t: "Suelta INH del CD4051. Al aire, a veces desconecta todo.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "a9")); } },
      ],
    },
    {
      n: 54, id: "midi", t: "Controlador MIDI USB", placa: 830,
      o: "Haz un controlador que cualquier programa de música reconoce al enchufarlo.",
      partes: [["u1", "promicro", {}], ["m1", "daw", {}], ...[1, 2, 3, 4].map((k) => [`p${k}`, "potenciometro", { ohm: 10e3, pos: [0.8, 0.2, 0.5, 0.35][k - 1], rotulo: ["Volumen", "Paneo", "Filtro", "Efecto"][k - 1] }]), ...[1, 2, 3, 4].map((k) => [`s${k}`, "pulsador", { rotulo: k < 4 ? `Pad ${k}` : "Pánico", rebota: true }])],
      montaje: { u1: "c3", p1: "c18", p2: "c24", p3: "c30", p4: "c36", s1: "e44", s2: "e47", s3: "e51", s4: "e55" },
      cables: [["a5", "B-3", "negro"], ["j6", "A+4", "rojo"], ["A+50", "B+50", "rojo"], ["a18", "B-14", "negro"], ["a22", "B+17", "rojo"], ["a24", "B-19", "negro"], ["a28", "B+22", "rojo"], ["a30", "B-24", "negro"], ["a34", "B+27", "rojo"], ["a36", "B-29", "negro"], ["a40", "B+32", "rojo"], ["j10", "a20", "naranjo"], ["j9", "a26", "naranjo"], ["j8", "a32", "naranjo"], ["j7", "a38", "naranjo"], ["a7", "a44", "blanco"], ["a46", "B-37", "negro"], ["a8", "a47", "azul"], ["a49", "B-40", "negro"], ["a9", "a51", "violeta"], ["a53", "B-43", "negro"], ["a10", "a55", "rojo"], ["a57", "B-46", "negro"]],
      sketch: MIDI54,
      teclado: { a: "s1", s: "s2", d: "s3", p: "s4" },
      trama: { titulo: "Últimos mensajes MIDI", de(b) { const { s } = b.parte("m1"), l = (s.log || []).slice(-3); if (!l.length) return null; const x = (v) => v.toString(2).padStart(8, "0"); return { bloques: l.flatMap(({ b: [st, a, v] }) => { const k = st >> 4; return [{ t: `0x${st.toString(16).toUpperCase()}`, d: `${{ 8: "nota apagada", 9: v ? "nota encendida" : "nota apagada", 11: "control" }[k]}, canal ${(st & 15) + 1}`, k: k === 11 ? "marca" : k === 9 ? "ack" : "dir", bits: x(st) }, { t: String(a), d: k === 11 ? { 7: "volumen", 10: "paneo", 74: "filtro", 91: "reverberación", 123: "apagar todo" }[a] || "control" : nombre(440 * 2 ** ((a - 69) / 12)), bits: x(a) }, { t: String(v), d: k === 11 ? "valor" : "fuerza", bits: x(v) }]; }), nota: `${s.n} mensajes en total. El primer byte siempre parte con 1, y los datos con 0` }; } },
      dato: (b) => { const { s } = b.parte("m1"); return `Notas encendidas: ${Object.keys(s.notas || {}).map((n) => nombre(440 * 2 ** ((n - 69) / 12))).join(", ") || "ninguna"}. Mensajes: ${s.n || 0}`; },
      mide(b) { const { s } = b.parte("m1"), n = Object.keys(s.notas || {}).length; if (!corre(b)) return; if (s.n !== b.n54) { b.n54 = s.n; b.t54 = b.t; const u = s.log[s.log.length - 1]; if (u) { const [st, a, v] = u.b; if (st >> 4 === 9 && v) vio(b, `on${a}`); if (st >> 4 === 8 && visto(b, `on${a}`)) vio(b, `off${a}`); if (st >> 4 === 11 && a !== 123) { const c = [7, 10, 74, 91].indexOf(a); if (c >= 0 && Math.abs(v - b.parte(`p${c + 1}`).o.pos * 127) < 2) vio(b, `cc${a}`); if (v === 0) vio(b, "cero"); if (v === 127) vio(b, "tope"); } if (a === 123) vio(b, "panico"); } } if (visto(b, "panico") && !n) vio(b, "calla"); if (s.n > 3 && b.t - b.t54 > 1.5) vio(b, "quieto"); },
      revision: [
        { t: "Cada pad manda su nota al apretar, y la apaga al soltar", ve: (b) => visto(b, "on60", "off60", "on64", "off64", "on67", "off67") },
        { t: "Las perillas mandan su control, de 0 a 127", ve: (b) => visto(b, "cc7", "cc10", "cc74", "cc91", "cero", "tope") },
        { t: "Con todo quieto no sale ningún mensaje", ve: (b) => visto(b, "quieto") },
        { t: "El pánico apaga todas las notas", ve: (b) => visto(b, "calla") },
      ],
      guion(b) { b.avanzar(200); [1, 2, 3].forEach((k) => { b.mover(`s${k}`, true); b.avanzar(60); b.mover(`s${k}`, false); b.avanzar(60); }); [["p1", 1], ["p2", 0], ["p3", 0.9], ["p4", 0.7]].forEach(([k, v]) => { b.mover(k, v); b.avanzar(60); }); b.mover("s1", true); b.avanzar(60); b.mover("s4", true); b.avanzar(80); b.mover("s4", false); b.mover("s1", false); b.avanzar(1800); },
      ideas: [
        "El ATmega32U4 del Pro Micro trae el USB adentro y puede decirle al computador «soy un instrumento». En el Uno, el USB lo maneja otro integrado, y el ATmega328P no puede hacerlo solo.",
        "Un mensaje MIDI son tres bytes. El primero dice qué es y en qué canal; los otros dos, cuál nota y con qué fuerza. Do central es la 60.",
        "Cada nota encendida necesita su apagado. Si se pierde uno, la nota queda sonando: para eso existe el botón de pánico.",
        "Una perilla quieta siempre tiembla un poco. La histéresis exige un cambio claro antes de mandar algo, y el DAW no se llena de mensajes repetidos.",
        "Con «Conectar con mi DAW», los mensajes salen de esta página a tu programa de música. El navegador te pide permiso antes.",
      ],
      prueba: [
        { t: "Quita la histéresis. Aun quieto, el controlador manda mensajes sin parar.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("abs(v - previo[i]) >= 6 && ", "")); b.mover("p1", 0.5005); } },
        { t: "Borra el apagado de las notas y toca los pads.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("    else mandar(0x80, NOTAS[i], 0);           // y siempre su apagado\n", "")); b.avanzar(100); b.mover("s1", true); b.avanzar(60); b.mover("s1", false); } },
      ],
    },
    {
      n: 55, id: "r2r", t: "Generador de funciones R-2R", placa: 830,
      o: "Convierte números en tensión con dieciséis resistencias, y dibuja cuatro ondas.",
      partes: [["u1", "uno", {}], ...Array.from({ length: 9 }, (_, i) => [`r${i + 1}`, "resistencia", { ohm: 20e3 }]), ...Array.from({ length: 7 }, (_, i) => [`s${i + 1}`, "resistencia", { ohm: 10e3 }]), ["u2", "mcp6002", {}], ["f1", "resistencia", { ohm: 1000 }], ["c1", "ceramico", { f: 10e-9, escala: 0.015 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.67, rotulo: "Frecuencia" }], ["b1", "pulsador", { rotulo: "Forma", rebota: true }]],
      montaje: { r9: "b3 B-1", ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`r${i + 1}`, `e${3 + 3 * i} f${3 + 3 * i}`])), ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`s${i + 1}`, `${i % 2 ? "d" : "c"}${3 + 3 * i} ${i % 2 ? "d" : "c"}${6 + 3 * i}`])), u2: "e28", f1: "c28 c33", c1: "a33 B-26", p1: "c40", b1: "e48" }, ritmos: [1, 0.1, 0.02], ritmo: 0.1,
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-2", "negro"], ...Array.from({ length: 8 }, (_, i) => [`u1.${i}`, `j${3 + 3 * i}`, ["azul", "verde", "amarillo", "naranjo"][i % 4]]), ["a24", "a30", "violeta"], ["b28", "b29", "blanco"], ["a31", "B-25", "negro"], ["B+50", "A+50", "rojo"], ["A+22", "j28", "rojo"], ["a40", "B-32", "negro"], ["u1.A0", "a42", "naranjo"], ["a44", "B+35", "rojo"], ["u1.8", "a48", "blanco"], ["a50", "B-40", "negro"]],
      repite: { partes: Array.from({ length: 7 }, (_, i) => [`r${i + 2}`, `s${i + 1}`]).flat(), cables: Array.from({ length: 7 }, (_, i) => i + 3), texto: "Armado el primer peldaño, monta los otros siete" },
      sketch: `// Generador de funciones: 8 bits en el puerto D hacia una escalera R-2R
// Los pines 0 y 1 también son del USB: desconéctalos al cargar el programa
const int PERILLA = A0, BOTON = 8;
const float MUESTREO = 20000;              // muestras por segundo

byte seno[256];
volatile unsigned long fase = 0, paso = 0;
volatile byte forma = 0;                   // 0 seno, 1 triángulo, 2 sierra, 3 cuadrada
float hz = 0;
bool antes = HIGH;

ISR(TIMER1_COMPA_vect) {
  fase += paso;                            // acumulador de fase: 32 bits que dan la vuelta solos
  byte i = fase >> 24;                     // los 8 de arriba dicen en qué parte del ciclo va
  byte v;
  switch (forma) {
    case 0: v = seno[i]; break;
    case 1: v = i < 128 ? i * 2 : 255 - (i - 128) * 2; break;
    case 2: v = i; break;
    default: v = i < 128 ? 0 : 255;
  }
  PORTD = v;                               // los ocho pines cambian juntos
}

void setup() {
  for (int i = 0; i < 256; i++) seno[i] = round(127.5 + 127.5 * sin(2 * PI * i / 256));
  DDRD = 0xFF;
  pinMode(BOTON, INPUT_PULLUP);
  noInterrupts();
  TCCR1A = 0;
  TCCR1B = bit(WGM12) | bit(CS10);         // cuenta hasta OCR1A y avisa
  OCR1A = 16000000 / MUESTREO - 1;
  TIMSK1 = bit(OCIE1A);
  interrupts();
}

void loop() {
  hz = 20 * pow(100, analogRead(PERILLA) / 1023.0);     // 20 a 2000 Hz
  unsigned long nuevo = hz * 4294967296.0 / MUESTREO;
  noInterrupts();                          // paso tiene 4 bytes: que nadie lo lea a medias
  paso = nuevo;
  interrupts();

  bool ahora = digitalRead(BOTON);
  if (ahora == LOW && antes == HIGH) forma = (forma + 1) % 4;
  antes = ahora;
  delay(20);
}
`,
      acciones: [["Resistencias de 1 %", 0.01], ["Resistencias de 5 %", 0.05]].map(([t, e]) => ({ t, dice: `Todas las de la escalera se apartan hasta ${coma(e * 100)} % de su valor.`, hace: (b) => sortear(b, e) })),
      dato(b) { const m = micro(b), c = escalera(b); return `${["Seno", "Triángulo", "Diente de sierra", "Cuadrada"][m.ver("forma") || 0]} de ${coma(m.ver("hz") || 0, 1)} Hz, a 20.000 muestras por segundo. ${c ? (c.atras.length ? `La escalera retrocede en ${c.atras.length} ${c.atras.length === 1 ? "lugar: de" : "lugares, como de"} ${c.atras[0]} a ${c.atras[0] + 1}` : "Los 256 niveles suben sin retroceder") : ""}`; },
      mide(b) {
        const m = micro(b), y = b.v("u2.1", "u2.4"), w = b.v("u2.3", "u2.4"); if (!corre(b) || y === null || w === null) return; const S = b.s55 && b.s55.v === b.version ? b.s55 : (b.s55 = { v: b.version, l: [] }), k = m.ver("forma"); if (S.k !== k) Object.assign(S, { k, l: [], n: 0, q: 0, x: 0, t: b.t }); const dt = b.t - (S.a ?? b.t), pos = b.parte("p1").o.pos; if (estable(b, "p55", pos) > 0.024 && Math.abs(m.ver("hz") / (20 * 100 ** pos) - 1) < 0.03) vio(b, pos < 0.05 ? "bajo" : pos > 0.95 ? "alto" : "medio"); S.a = b.t; S.n += dt; S.q += y * y * dt; S.x += y * dt;
        if (Math.abs(y - w) < 0.03) S.sigue = (S.sigue || 0) + dt; else S.sigue = 0; if (S.sigue > 0.01 && b.nodo("u2.1") !== b.nodo("u2.3")) vio(b, "sigue"); const alto = S.alto ? y > 2.3 : y > 2.7; if (alto && !S.alto) { S.l.push(b.t); if (S.l.length > 9) S.l.shift(); if (S.l.length === 9) { const f = 8 / (S.l[8] - S.l[0]); if (Math.abs(f / m.ver("hz") - 1) < 0.004) vio(b, "f"); } } S.alto = alto; if (S.n > 0.02 && b.t - S.t > 0.02) { const r = Math.sqrt(Math.max(0, S.q / S.n - (S.x / S.n) ** 2)) / 5, e = [0.3535, 0.2887, 0.2887, 0.5][k]; if (Math.abs(r / e - 1) < 0.06) vio(b, `o${k}`); if (S.n > 0.06) Object.assign(S, { n: 0, q: 0, x: 0 }); }
      },
      revision: [
        { t: "Los 256 niveles suben sin retroceder, de 0 a casi 5 V", ok: (b) => { const c = escalera(b); return Boolean(c && !c.atras.length && c.l[255] > 4.8 && c.l[0] < 0.1); }, d: (b) => { const c = escalera(b); return c ? `cada paso, ${coma((c.l[255] - c.l[0]) / 0.255, 1)} mV` : ""; } },
        { t: "La frecuencia es la que pide el programa, con menos de 0,4 % de error", ve: (b) => visto(b, "f"), d: (b) => (micro(b).ver("hz") ? `${coma(micro(b).ver("hz"), 1)} Hz` : "") },
        { t: "La perilla va de 20 a 2000 Hz", ve: (b) => visto(b, "bajo", "alto") },
        { t: "El botón pasa por las cuatro ondas", ve: (b) => visto(b, "o0", "o1", "o2", "o3") },
        { t: "El operacional repite la señal de la escalera sin cargarla", ve: (b) => visto(b, "sigue") },
        { t: "Un filtro de 1 kΩ y 10 nF redondea los escalones", ok: (b) => { const y = b.nodo("u2.1"), g = b.nodo("u2.4"), f = [b.nodo("f1.1"), b.nodo("f1.2")], x = f.find((k) => k !== y), c = [b.nodo("c1.1"), b.nodo("c1.2")]; return y !== undefined && f.includes(y) && x !== undefined && c.includes(x) && c.includes(g); } },
      ],
      guion(b) { b.avanzar(78); for (let i = 0; i < 3; i++) { b.mover("b1", true); b.avanzar(25); b.mover("b1", false); b.avanzar(30); } [0, 1].forEach((x) => { b.mover("p1", x); b.avanzar(27); }); },
      onda: { titulo: "Osciloscopio: escalones y salida filtrada", ventana: 0.005, rango: [0, 5.2], u: "V", carriles: true, disparo: { nivel: 2.5, flanco: 1, antes: 0.05 }, canales: [{ t: "Salida del operacional", v: (b) => b.v("u2.1", "u2.4") }, { t: "Después del filtro", v: (b) => { const n = b.parte("f1").agujeros; return n && b.v(n[2], "u2.4"); } }] },
      curva: { titulo: "Tensión para cada número de 0 a 255", x: { t: "Número en el puerto D", min: 0, max: 255 }, y: { t: "Salida, V", min: 0, max: 5 }, clave: (b) => Array.from({ length: 9 }, (_, i) => b.parte(`r${i + 1}`).o.error || 0).join(), series: (b) => { const c = escalera(b); return c ? [{ t: "Medida en la escalera", pts: c.l.map((v, i) => [i, v]) }] : []; }, punto: (b) => { const v = micro(b).H ? micro(b).H.r.PORTD : 0; const c = escalera(b); return c ? [v, c.l[v]] : null; }, pie: "Con resistencias de 5 % aparecen saltos hacia atrás cerca de 128" },
      ideas: [
        "Cada pin aporta la mitad que el siguiente. Las resistencias de 10 y 20 kΩ hacen que, vista desde cualquier peldaño, la escalera parezca siempre igual. De ahí salen los pesos 1/2, 1/4, 1/8…",
        "Con 8 bits hay 256 niveles, de unos 19,5 mV cada uno.",
        "De 127 a 128 cambian los ocho bits a la vez: se apagan siete y se enciende el mayor. Si el mayor pesa un poco menos de lo debido, la salida baja en vez de subir. Con 5 % de tolerancia pasa casi siempre; con 1 %, solo con mala suerte.",
        "El acumulador de fase suma un paso en cada muestra y da la vuelta solo. Frecuencia = paso · 20 000 / 2³². Se afina en milésimas de Hz.",
        "La escalera tiene 10 kΩ de salida: cualquier carga la deforma. El operacional copia la tensión sin pedirle corriente. Eso es un seguidor.",
      ],
      prueba: [
        { t: "Pon resistencias de 5 % y mira la curva: retrocede en el cambio de 127 a 128.", hace: (b) => { sortear(b, 0.05); } },
        { t: "Saca el operacional: une la escalera directo al filtro. La onda se achica y se redondea.", hace: (b) => { b.quitarParte("u2"); b.quitarCable(b.cables.find((w) => w.a === "a24")); return b.unir("a24", "a28", "violeta"); } },
      ],
    },
    {
      n: 56, id: "afinador", t: "Afinador cromático", placa: 400,
      o: "Encuentra la frecuencia de una cuerda y muestra cuánto le falta.",
      partes: [["u1", "uno", {}], ["m1", "cuerda", { inst: "guitarra", cents: 0 }], ["q1", "max4466", {}], ["w1", "oled", { dir: 0x3c }]],
      montaje: { q1: "d6", w1: "f19" }, ritmos: [1],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a6", "B+5", "rojo"], ["a7", "B-5", "negro"], ["u1.A0", "a8", "naranjo"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["A-15", "j19", "negro"], ["A+16", "j20", "rojo"], ["u1.SCL", "j21", "amarillo"], ["u1.SDA", "j22", "verde"]],
      sketch: AFINADOR,
      acciones: [...[415, 440, 442].map((f) => ({ t: `La4 en ${f} Hz`, dice: `Ahora el La4 vale ${f} Hz.`, hace: (b) => { micro(b).serie.recibir(`${f}\n`); } })), { t: "Tono puro o cuerda", dice: "Cambió el timbre.", hace: (b) => { const { o } = b.parte("m1"); o.puro = !o.puro; } }, { t: "Usar mi micrófono", hace: (b) => { if (typeof Laboratorio !== "undefined") Laboratorio.escuchar(b.parte("m1")); } }],
      dato(b) { const m = micro(b), f = m.ver("frecuencia"), { s } = b.parte("m1"); return s.f ? `Suenan ${coma(s.f, 2)} Hz y la placa calcula ${f ? `${coma(f, 2)}: ${coma(cent(f, s.f), 1)} centésimas de error` : "…"}` : "Toca una cuerda en el dibujo"; },
      mide(b) { const m = micro(b), f = m.ver("frecuencia"), { s, o } = b.parte("m1"), px = b.parte("w1").s; if (!corre(b) || !s.f || o.real) return; if (m.ver("cuenta") === b.c56) return; b.c56 = m.ver("cuenta"); const ok = f > 0 && b.t - s.t0 > 0.25 && Math.abs(cent(f, s.f)) < 3; if (ok && px.on && px.px.some(Boolean)) { b.r56 = (b.k56 === s.version ? b.r56 : 0) + 1; b.k56 = s.version; if (b.r56 >= 2) { vio(b, `c${s.cual}`); if (Math.abs(o.cents) > 15 && Math.abs(m.ver("centesimas") - o.cents) < 3.5) vio(b, "aguja"); } } if (m.ver("la4") === 442 && ok) vio(b, "la4"); },
      revision: [
        { t: "Reconoce las seis cuerdas con menos de 3 centésimas de error", ve: (b) => [0, 1, 2, 3, 4, 5].every((k) => visto(b, `c${k}`)) },
        { t: "La aguja marca cuánto está desafinada", ve: (b) => visto(b, "aguja"), d: (b) => { const m = micro(b); return m.ver("frecuencia") ? `${coma(m.ver("centesimas"), 1)} centésimas` : ""; } },
        { t: "El La4 se puede cambiar", ve: (b) => visto(b, "la4") },
      ],
      guion(b) { const p = b.parte("m1"); b.avanzar(150); for (let i = 0; i < 6; i++) { p.c.tecla(p, b, String(i), true); b.avanzar(850); } b.girar("m1", "cents", 30); p.c.tecla(p, b, "2", true); b.avanzar(900); micro(b).serie.recibir("442\n"); b.avanzar(700); },
      ideas: [
        "La autocorrelación compara el sonido consigo mismo, corrido un poco. Cuando el corrimiento calza con un período, los dos coinciden. Ese corrimiento es la nota.",
        "Contar cruces por cero parece más fácil, pero una cuerda tiene armónicos fuertes. La onda cruza varias veces por ciclo, y el resultado sale al doble o al triple.",
        "El período casi nunca es un número entero de muestras. Con una parábola por los tres puntos de la cima se encuentra el lugar exacto entre ellos.",
        "En las notas agudas, el período dura solo unas pocas muestras. Midiendo varios períodos juntos, el error se reparte.",
        "El conversor trabaja solo, a 9615 muestras por segundo. Son 256 bytes: más no caben, porque la pantalla ya ocupa la mitad de la memoria.",
        "Si usas tu micrófono, el sonido se procesa en esta página y no sale de tu equipo.",
      ],
      prueba: [
        { t: "Cambia la autocorrelación por contar cruces por cero, y toca la cuerda más grave.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("frecuencia = medir();", "frecuencia = cruces();")); b.avanzar(100); const p = b.parte("m1"); p.c.tecla(p, b, "0", true); } },
        { t: "Con el tono puro, contar cruces sí funciona. Prueba con el mismo programa.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("frecuencia = medir();", "frecuencia = cruces();")); b.avanzar(100); const p = b.parte("m1"); p.o.puro = true; p.c.tecla(p, b, "0", true); } },
      ],
    },
    {
      n: 57, id: "espectro", t: "Analizador de espectro", placa: 400,
      o: "Mira de qué frecuencias está hecho un sonido, en una matriz de 64 LEDs.",
      partes: [["u1", "uno", {}], ["m1", "tono", { x: 0.561, vol: 0.7 }], ["w1", "ws2812", { lado: 8 }], ["f1", "fuente", { volt: 5, max: 4 }], ["q1", "max4466", {}], ["r1", "resistencia", { ohm: 330 }], ["c1", "electrolitico", { f: 1000e-6 }]],
      montaje: { r1: "c4 c8", q1: "d16", c1: "A+11 A-11" }, ritmos: [1],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["w1.5V", "A+3", "rojo"], ["w1.GND", "A-3", "negro"], ["u1.GND", "A-5", "negro"], ["u1.6", "a4", "verde"], ["a8", "w1.DIN", "verde"], ["u1.5V", "a16", "rojo"], ["u1.GND2", "a17", "negro"], ["u1.A0", "a18", "naranjo"]],
      sketch: ESPECTRO,
      acciones: [{ t: "Tono o acorde", dice: "Cambió el sonido.", hace: (b) => { const { o } = b.parte("m1"); o.acorde = !o.acorde; } }],
      dato(b) { const p = b.parte("m1"), f = p.c.frec(p), fs = 9615.4, a = Math.abs(f - fs * Math.round(f / fs)); return `Suenan ${coma(f)} Hz. ${f > fs / 2 ? `Está sobre la mitad del muestreo, y aparece como si fueran ${coma(a)} Hz. ` : ""}La matriz pide ${amps(b.parte("w1").m ? b.parte("w1").m.i : 0)}`; },
      mide(b) { const p = b.parte("m1"), w = b.parte("w1"), f = p.c.frec(p), q = estable(b, "tono57", `${p.o.x}|${p.o.vol}|${p.o.acorde}`); if (!corre(b) || !w.s.px || q < 0.45 || p.o.acorde || w.s.version === b.v57) return; b.v57 = w.s.version; const h = Array(8).fill(0); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (w.s.px[(y * 8 + x) * 3] + w.s.px[(y * 8 + x) * 3 + 1] + w.s.px[(y * 8 + x) * 3 + 2]) h[x]++; const l = h.map((v, i) => (v ? i : -1)).filter((i) => i >= 0), k = f / 75.12, meta = [1.5, 2.5, 4.5, 7.5, 11.5, 19.5, 33.5, 64].findIndex((x) => k < x); if (f < 4800 && h.every((v, i) => i === meta || v < h[meta])) vio(b, `b${meta}`); if (l.length === 1 && l[0] === 5 && Math.abs(f - 1000) < 30) vio(b, "mil"); if (visto(b, "b5") && w.s.mayor < 1) vio(b, "corriente"); },
      revision: [
        { t: "Un tono de 1000 Hz enciende su columna, y ninguna otra", ve: (b) => visto(b, "mil") },
        { t: "Al subir el tono, la columna más alta recorre las ocho en orden", ve: (b) => [0, 1, 2, 3, 4, 5, 6, 7].every((k) => visto(b, `b${k}`)), d: (b) => { const n = [0, 1, 2, 3, 4, 5, 6, 7].filter((k) => visto(b, `b${k}`)).length; return n ? `${n} de 8` : ""; } },
        { t: "La matriz nunca pide más de 1 A", ve: (b) => visto(b, "corriente"), d: (b) => (b.parte("w1").s.mayor ? amps(b.parte("w1").s.mayor) : "") },
        { t: "330 Ω en la línea de datos y 1000 µF en la alimentación", ok: (b) => { const w = [b.nodo("w1.5V"), b.nodo("w1.GND")], c = [b.nodo("c1.+"), b.nodo("c1.-")], r = [b.nodo("r1.1"), b.nodo("r1.2")]; return b.parte("c1").o.f >= 4.7e-4 && c[0] !== undefined && c[0] === w[0] && c[1] === w[1] && r.includes(b.nodo("u1.6")) && r.includes(b.nodo("w1.DIN")) && b.nodo("u1.6") !== b.nodo("w1.DIN"); } },
      ],
      guion(b) { [75, 150, 275, 450, 720, 1000, 2000, 3600].forEach((f) => { b.girar("m1", "x", Math.log(f / 60) / Math.log(150)); b.avanzar(720); }); },
      onda: { titulo: "Lo que entra al micrófono", ventana: 0.013, rango: [0, 5.2], u: "V", canales: [{ t: "Salida del micrófono", v: (b) => { const q = b.parte("q1"); return q.i ? q.c.senal(q, b, b.t) : 0; } }] },
      ideas: [
        "La transformada de Fourier pregunta cuánto se parece el sonido a cada tono puro. La versión rápida, FFT, hace en 448 cuentas dobles lo que a mano pediría 16 384.",
        "Con 128 muestras a 9615 por segundo, cada casilla cubre 75 Hz.",
        "El trozo de sonido se corta en cualquier parte, y ese corte parece un ruido que no existe. La ventana de Hann apaga los bordes, y el tono queda en su lugar.",
        "El oído agrupa por octavas. Por eso las columnas de la derecha juntan muchas más casillas.",
        "Sobre la mitad del muestreo, el conversor se confunde: un tono de 8600 Hz se ve igual que uno de 1000. Se evita con un filtro antes del conversor.",
        "64 LEDs en blanco pleno piden cerca de 3,8 A. Por eso llevan su propia fuente, y el programa limita el brillo.",
      ],
      prueba: [
        { t: "Sube el tono a 8600 Hz. Se enciende la columna de los 1000.", hace: (b) => { b.avanzar(50); b.girar("m1", "x", Math.log(8615 / 60) / Math.log(150)); } },
        { t: "Quita la ventana de Hann, con un tono entre dos casillas. Se ensucian las columnas vecinas.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("0.5 - 0.5 * cos(2 * PI * i / N)", "0.5")); b.girar("m1", "x", Math.log(1015 / 60) / Math.log(150)); b.girar("m1", "vol", 1); } },
        { t: "Pon todo en blanco, con el brillo al máximo, y mira la corriente.", hace: (b) => { micro(b).cargar(`#include <Adafruit_NeoPixel.h>\nAdafruit_NeoPixel matriz(64, 6, NEO_GRB + NEO_KHZ800);\n\nvoid setup() {\n  matriz.begin();\n  matriz.fill(matriz.Color(255, 255, 255));\n  matriz.show();\n}\n\nvoid loop() {\n}\n`); } },
      ],
    },
    {
      n: 58, id: "tanpura", t: "Tanpura electrónica", placa: 400,
      o: "Sostén un bordón en afinación justa, para cantar o meditar sobre él.",
      partes: [["u1", "uno", {}], ["a1", "pam8403", { vol: 0.2, rotulo: "Perilla del amplificador" }], ["k1", "parlante", { watts: 3, gana: 0.35 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.04, rotulo: "Sa" }], ["p2", "potenciometro", { ohm: 10e3, pos: 0.5, rotulo: "Tempo" }], ["p3", "potenciometro", { ohm: 10e3, pos: 0.7, rotulo: "Volumen" }], ["s1", "pulsador", { rotulo: "Pa, Ma o Ni. Mantener: pausa", rebota: true }], ["r1", "resistencia", { ohm: 270 }], ["c1", "ceramico", { f: 100e-9, escala: 0.02 }]],
      montaje: { p1: "c3", p2: "c9", p3: "c15", s1: "e22", r1: "g5 g9", c1: "h9 h12" }, ritmos: [1],
      cables: [["u1.5V", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["A+25", "B+25", "rojo"], ["A-25", "B-25", "negro"], ["u1.9", "j5", "verde"], ["j12", "A-10", "negro"], ["a1.IN", "j9", "verde"], ["a1.GND", "A-2", "negro"], ["a1.5V", "A+2", "rojo"], ["a1.OUT+", "k1.+", "rojo"], ["a1.OUT-", "k1.-", "negro"], ["a3", "B-2", "negro"], ["u1.A0", "a5", "naranjo"], ["a7", "B+5", "rojo"], ["a9", "B-7", "negro"], ["u1.A1", "a11", "naranjo"], ["a13", "B+11", "rojo"], ["a15", "B-12", "negro"], ["u1.A2", "a17", "naranjo"], ["a19", "B+16", "rojo"], ["u1.2", "a22", "blanco"], ["a24", "B-19", "negro"]],
      sketch: TANPURA,
      dato(b) { const m = micro(b), s = m.ver("sa"); return s ? `Sa en ${coma(s, 2)} Hz, ${nombre(s)}. Primera cuerda: ${["Pa, 3:2", "Ma, 4:3", "Ni, 15:8"][m.ver("primera")]}, ${coma(s * [3 / 4, 2 / 3, 15 / 16][m.ver("primera")], 2)} Hz. ${m.ver("sonando") ? "Sonando" : "En pausa"}` : ""; },
      mide(b) {
        const m = micro(b), k = b.parte("k1").s, P = m.ver("paso"), ps = [1, 2, 3].map((i) => b.parte(`p${i}`).o.pos), q = estable(b, "p58", ps.join()); if (!corre(b) || !P) return; const S = b.s58 && b.s58.v === b.version && b.s58.t0 === m.t0 ? b.s58 : (b.s58 = { v: b.version, t0: m.t0, orden: [] }), c = m.ver("cual"), rms = Math.sqrt(k.rms || 0);
        if (c !== S.c) { S.c = c; S.orden.push([c, b.t]); if (S.orden.length > 6) S.orden.shift(); } const r = [0, 2, 3].map((i) => P[i] / P[1]), prim = [3 / 4, 2 / 3, 15 / 16][m.ver("primera")], justas = Math.abs(r[0] / prim - 1) < 1e-6 && Math.abs(r[1] - 1) < 1e-6 && Math.abs(r[2] - 0.5) < 1e-6; if (rms > 0.05 && q > 0.3) { if (justas && S.orden.length > 4 && S.orden.every((x, i) => !i || x[0] === (S.orden[i - 1][0] + 1) % 4)) vio(b, "cuerdas"); if (justas) vio(b, `f${m.ver("primera")}`); if (Math.abs(cent(m.ver("sa"), 130.8128 * 2 ** (Math.min(11, Math.floor(ps[0] * 12)) / 12))) < 1) vio(b, ps[0] < 0.3 ? "grave" : ps[0] > 0.6 ? "aguda" : "media"); }
        { const pide = 1.4 - Math.floor(ps[1] * 1023) / 1023, l = S.orden.filter((x) => b.t - x[1] < q).slice(-3); if (l.length === 3 && l.every((x, i) => !i || Math.abs(x[1] - l[i - 1][1] - pide) < 0.02)) vio(b, ps[1] < 0.4 ? "lento" : "rapido"); } S.techo = Math.max(S.techo || 0, rms); if (m.ver("sonando") === false && S.techo > 0.03 && rms < 0.004) vio(b, "fin"); if (visto(b, "cuerdas") && ps[2] < 0.05 && q > 0.8 && rms < 0.01) vio(b, "vol");
      },
      revision: [
        { t: "Las cuatro cuerdas suenan en orden, con razones exactas: 3:2 y 2:1", ve: (b) => visto(b, "cuerdas") },
        { t: "El botón cambia la primera cuerda: Pa, Ma o Ni", ve: (b) => visto(b, "f0", "f1", "f2") },
        { t: "La perilla de Sa recorre de Do a Si", ve: (b) => visto(b, "grave", "aguda") },
        { t: "El tempo y el volumen responden", ve: (b) => visto(b, "lento", "rapido", "vol") },
        { t: "Un filtro de 270 Ω y 100 nF separa el audio del PWM", ok: (b) => Boolean(b.parte("a1").filtro) && unidos(b, "r1", "u1.9", "a1.IN") },
        { t: "Al mantener el botón se apaga de a poco, hasta el silencio", ve: (b) => visto(b, "fin") },
      ],
      guion(b) { b.mover("p2", 0.95); b.avanzar(2600); [0, 1].forEach(() => { b.mover("s1", true); b.avanzar(70); b.mover("s1", false); b.avanzar(420); }); b.mover("p1", 0.8); b.mover("p2", 0.38); b.avanzar(3400); b.mover("p3", 0); b.avanzar(1300); b.mover("p3", 0.7); b.avanzar(300); b.mover("s1", true); b.avanzar(1000); b.mover("s1", false); b.avanzar(1700); },
      onda: { titulo: "Lo que recibe el parlante", ventana: 0.05, rango: [-3, 3], u: "V", canales: [{ t: "Entre OUT+ y OUT−", v: (b) => b.v("k1.+", "k1.-") ?? 0 }] },
      ideas: [
        "La tanpura no toca melodía: sostiene la tónica, Sa, para que la voz tenga dónde apoyarse. Se pulsa en el orden Pa, Sa, Sa y Sa grave, sin detenerse.",
        "La quinta justa es 3:2 exacta. La del piano, con temperamento igual, queda 2 centésimas más baja. Suena parecida, pero contra el Sa bate lento, como si respirara.",
        "Algunos ragas no usan Pa. Entonces la primera cuerda se afina en Ma, 4:3, o en Ni, 15:8.",
        "El zumbido vivo sale del puente, el jawari: la cuerda lo roza y los armónicos agudos se abren después del pulso. Aquí cada cuerda mezcla dos timbres, y el brillante crece mientras el dulce se apaga.",
        "El sonido se arma 16 393 veces por segundo dentro de una interrupción. El pin 9 entrega un PWM de 32 kHz, y el filtro de 270 Ω y 100 nF deja pasar solo el audio.",
        "El amplificador multiplica por 16. Conviene mandarle una señal grande desde el Arduino y bajar su perilla: así el soplido del PWM queda abajo. Si te pasas, recorta los picos y ensucia el sonido.",
        "Cada cuerda lleva un contador de 32 bits que da la vuelta solo. No hay nada que se llene ni se corte: puede sonar mientras dure la práctica.",
      ],
      prueba: [
        { t: "Afina la quinta temperada: cambia base / 4 * 3 por base * pow(2, -5 / 12.0). Escucha el batido lento.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("base / 4 * 3", "base * pow(2, -5 / 12.0)")); } },
        { t: "Saca el condensador de 100 nF. Vuelve el silbido del PWM.", hace: (b) => { b.quitarParte("c1"); } },
      ],
    },
    {
      n: 59, id: "mandala", t: "Mandala LED", placa: 400,
      o: "Lleva polígonos, estrellas y la semilla de la vida a una matriz de 256 LEDs.",
      partes: [["u1", "uno", {}], ["w1", "ws2812", { lado: 16 }], ["f1", "fuente", { volt: 5, max: 10 }], ["k1", "encoder", { giro: 0, rotulo: "Lados" }], ["r1", "resistencia", { ohm: 330 }], ["c1", "electrolitico", { f: 1000e-6 }]],
      montaje: { r1: "c4 c8", k1: "e14", c1: "A+5 A-5" }, ritmos: [1],
      cables: [["f1.+", "A+1", "rojo"], ["f1.-", "A-1", "negro"], ["w1.5V", "A+3", "rojo"], ["w1.GND", "A-3", "negro"], ["u1.GND", "A-4", "negro"], ["u1.6", "a4", "verde"], ["a8", "w1.DIN", "verde"], ["u1.2", "a14", "verde"], ["u1.3", "a15", "azul"], ["u1.4", "a16", "blanco"], ["u1.5V", "a17", "rojo"], ["u1.GND2", "a18", "negro"]],
      sketch: MANDALA, simetria,
      acciones: [{ t: "Apretar la perilla", dice: "Pasó a la figura que sigue.", hace: (b) => { const p = b.parte("k1"); p.o.apretado = true; if (b.sucio) return; p.c.ajustar(p, b); b.en(b.t + 0.15, () => { p.o.apretado = false; if (p.w) { p.w.on = false; b.cambio(); } }); } }],
      construccion: { titulo: "Con regla y compás", de(b) { const m = micro(b), n = m.ver("n"), f = ["poligono", "estrella", "semilla", "roseta"][m.ver("figura")]; if (!n || !f) return null; const r = CONS.FIGURAS[f](n); return { clave: `${f}${n}`, titulo: r.titulo, pasos: r.pasos, nota: r.exacto ? (f === "roseta" ? "" : "Construcción exacta") : `Construcción aproximada: el lado queda ${coma(r.error * 100, 2)} % más largo que el ideal` }; } },
      dato(b) { const m = micro(b), w = b.parte("w1"); return m.ver("n") ? `${["Polígono", "Estrella", "Semilla", "Roseta"][m.ver("figura")]} con simetría de orden ${m.ver("n")}: se repite cada ${coma(360 / m.ver("n"), 1)}°. La matriz pide ${amps(w.m ? w.m.i : 0)}` : ""; },
      mide(b) { const m = micro(b), w = b.parte("w1"), n = m.ver("n"), f = m.ver("figura"); if (!corre(b) || !w.s.px || !n) return; if (w.s.version === b.v59) return; b.v59 = w.s.version; const q = estable(b, "f59", `${n}|${f}`); if (q < 0.12) return; const s = simetria(w.s.px, n), L = encendidos(w.s.px); b.sim59 = s; if (s >= 0.9 && s - simetria(w.s.px, n === 12 ? 11 : n + 1) > 0.06) vio(b, "propia"); if (L > 15 && s >= 0.9) { vio(b, `f${f}`); vio(b, `n${n}`); } if (L > 15 && w.s.mayor < 2.1) vio(b, "corriente"); },
      revision: [
        { t: "Las cuatro figuras aparecen en la matriz", ve: (b) => visto(b, "f0", "f1", "f2", "f3") },
        { t: "La perilla cambia el orden de la simetría, de 3 a 12", ve: (b) => visto(b, "n3", "n12") && [4, 5, 6, 7, 8, 9, 10, 11].filter((k) => visto(b, `n${k}`)).length >= 2, d: (b) => (micro(b).ver("n") ? `orden ${micro(b).ver("n")}` : "") },
        { t: "Girada 360/n grados, la figura coincide consigo misma", ve: (b) => visto(b, "propia"), d: (b) => (b.sim59 !== undefined ? `${coma(b.sim59 * 100)} % de los LEDs` : "") },
        { t: "La corriente queda bajo 2 A", ve: (b) => visto(b, "corriente"), d: (b) => (b.parte("w1").s.mayor ? amps(b.parte("w1").s.mayor) : "") },
        { t: "330 Ω en la línea de datos y 1000 µF en la alimentación", ok: (b) => { const w = [b.nodo("w1.5V"), b.nodo("w1.GND")], c = [b.nodo("c1.+"), b.nodo("c1.-")], r = [b.nodo("r1.1"), b.nodo("r1.2")]; return b.parte("c1").o.f >= 4.7e-4 && c[0] !== undefined && c[0] === w[0] && c[1] === w[1] && r.includes(b.nodo("u1.6")) && r.includes(b.nodo("w1.DIN")) && b.nodo("u1.6") !== b.nodo("w1.DIN"); } },
      ],
      guion(b) { b.avanzar(900); for (let i = 0; i < 3; i++) { this.acciones[0].hace(b); b.avanzar(500); } [0, 0, 0, 0].forEach(() => { b.mover("k1", (b.parte("k1").o.giro || 0) - 1); b.avanzar(330); }); for (let i = 0; i < 14; i++) { b.mover("k1", b.parte("k1").o.giro + 1); b.avanzar(330); } },
      ideas: [
        "Cada LED se ubica por su distancia al centro, r, y su ángulo, θ. Así, girar o repetir una figura es solo sumar o doblar un ángulo.",
        "La simetría sale de una operación: el ángulo se toma en módulo 360/n. Lo que se dibuja en un sector aparece en todos.",
        "El borde de un polígono regular, visto desde el centro, es r(θ) = a·cos(π/n) / cos(θ − π/n). El numerador es la apotema.",
        "Gauss demostró, a los 19 años, qué polígonos se construyen exactos con regla y compás. Con 7, 9 y 11 lados no se puede: solo aproximarse.",
        "En la semilla de la vida, seis circunferencias iguales rodean a una séptima, y cada una pasa por el centro de sus vecinas. El radio cabe seis veces justas en la circunferencia.",
        "256 LEDs ocupan 768 bytes, más de un tercio de la memoria del Uno. El programa suma lo que va a pedir el cuadro y baja el brillo si se pasa de 2 A.",
        "Mientras manda los datos, la placa detiene las interrupciones por 8 ms. Si giras muy rápido, la perilla puede perder un paso.",
      ],
      prueba: [
        { t: "Quita el límite de corriente y sube el brillo al máximo. Mira cuánto pide la matriz.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("const int BRILLO = 60", "const int BRILLO = 255").replace("LIMITE_MA = 2000", "LIMITE_MA = 20000").replace("int figura = 0", "int figura = 3")); } },
        { t: "Desconecta la tierra del Arduino. Los datos quedan sin referencia y la matriz no se entera.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "u1.GND")); } },
      ],
    },
    {
      n: 60, id: "lissajous", t: "Figuras de Lissajous", placa: 400,
      o: "Mira los intervalos musicales como curvas, y el batido como un giro.",
      partes: [["u1", "uno", {}], ["x1", "mcp4725", { dir: 0x60 }], ["x2", "mcp4725", { dir: 0x61 }], ["o1", "osciloxy", {}], ["r1", "resistencia", { ohm: 4700 }], ["r2", "resistencia", { ohm: 4700 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.32, rotulo: "Intervalo" }], ["p2", "potenciometro", { ohm: 10e3, pos: 0.02, rotulo: "Fase" }], ["p3", "potenciometro", { ohm: 10e3, pos: 0, rotulo: "Desafinar" }]],
      montaje: { r1: "b10 B+8", r2: "b15 B+12", p1: "c18", p2: "c24", p3: "g20" }, ritmos: [1, 0.1],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["u1.A4", "a10", "verde"], ["u1.A5", "a15", "amarillo"], ["x1.VCC", "B+2", "rojo"], ["x1.GND", "B-2", "negro"], ["x1.SDA", "c10", "verde"], ["x1.SCL", "c15", "amarillo"], ["x2.VCC", "B+3", "rojo"], ["x2.GND", "B-3", "negro"], ["x2.SDA", "d10", "verde"], ["x2.SCL", "d15", "amarillo"], ["x1.OUT", "o1.CH1", "azul"], ["x2.OUT", "o1.CH2", "violeta"], ["o1.GND", "B-4", "negro"], ["a18", "B-15", "negro"], ["u1.A0", "a20", "naranjo"], ["a22", "B+18", "rojo"], ["a24", "B-20", "negro"], ["u1.A1", "a26", "naranjo"], ["a28", "B+23", "rojo"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["f20", "A-16", "negro"], ["u1.A2", "f22", "naranjo"], ["f24", "A+20", "rojo"]],
      sketch: LISSAJOUS, INTERVALOS, toques,
      xy: { titulo: "Osciloscopio XY", rango: [0, 5], puntos: (b) => { const p = b.parte("o1"); return p.s.l ? p.c.reciente(p, 1.15 / 27.5) : []; }, pie(b) { const [a, c] = micro(b).ver("intervalo") !== undefined ? INTERVALOS[micro(b).ver("intervalo")].r : [0, 0]; return a ? `${INTERVALOS[micro(b).ver("intervalo")].t}, ${a}:${c}. Toca ${a} ${a === 1 ? "vez" : "veces"} cada lado vertical y ${c} cada horizontal` : ""; } },
      dato(b) { const { c } = b.parte("o1").s, m = micro(b); return c && c[0].f && c[1].f ? `Canal 1 en ${coma(c[0].f, 1)} Hz y canal 2 en ${coma(c[1].f, 1)} Hz. ${Math.abs(m.ver("desafina") || 0) > 0.001 ? `Desafinado ${coma(m.ver("desafina"), 2)} Hz: la figura da una vuelta cada ${coma(1 / Math.abs(m.ver("desafina")), 1)} s` : "Afinado: la figura está quieta"}` : ""; },
      mide(b) { const m = micro(b), p = b.parte("o1"), k = m.ver("intervalo"), ps = [1, 2, 3].map((i) => b.parte(`p${i}`).o.pos); if (!corre(b) || k === undefined || !p.s.l) return; if (b.t < (b.sig60 || 0)) return; b.sig60 = b.t + 0.02; const q = estable(b, "p60", ps.join()); if (q < 0.16) return; const r = toques(p.c.reciente(p, 1 / 27.5)), [a, c] = INTERVALOS[k].r, des = Math.abs(m.ver("desafina")); if (des < 1e-6 && r && r[0] === a && r[1] === c) { vio(b, `i${k}`); if (Math.abs(m.ver("desfase") / 2 ** 32 - ps[1]) < 0.01) vio(b, ps[1] < 0.3 ? "fase1" : "fase2"); } const { c: C } = p.s; if (ps[2] > 0.3 && Math.abs(des - ps[2]) < 0.02 && C[0].f && C[1].f) vio(b, "gira"); },
      revision: [
        { t: "Cada intervalo dibuja su curva: contando los toques sale su razón", ve: (b) => INTERVALOS.every((_, k) => visto(b, `i${k}`)), d: (b) => { const n = INTERVALOS.filter((_, k) => visto(b, `i${k}`)).length; return n ? `${n} de ${INTERVALOS.length}` : ""; } },
        { t: "La perilla de fase cambia la forma sin cambiar la razón", ve: (b) => visto(b, "fase1", "fase2") },
        { t: "Al desafinar uno, la figura gira", ve: (b) => visto(b, "gira") },
        { t: "El bus lleva sus dos resistencias a 5 V", ok: (b) => ["A4", "A5"].every((k) => ["r1", "r2"].some((r) => unidos(b, r, `u1.${k}`, "u1.5V"))) },
      ],
      guion(b) { INTERVALOS.forEach((_, i) => { b.mover("p1", (i + 0.5) / INTERVALOS.length); b.avanzar(240); }); b.mover("p2", 0.55); b.avanzar(240); b.mover("p3", 0.8); b.avanzar(400); },
      onda: { titulo: "Las dos señales en el tiempo", ventana: 0.04, rango: [0, 5.2], u: "V", carriles: true, disparo: { nivel: 2.5, flanco: 1, antes: 0.05 }, canales: [{ t: "Canal 1, eje X", v: (b) => b.v("o1.CH1", "o1.GND") ?? 0 }, { t: "Canal 2, eje Y", v: (b) => b.v("o1.CH2", "o1.GND") ?? 0 }] },
      ideas: [
        "Una señal mueve el haz de lado y la otra de arriba abajo. Si las frecuencias están en una razón simple, el haz vuelve al mismo punto y la curva se cierra.",
        "Mientras más simple la razón, más consonante el intervalo y más simple la figura: octava 2:1, quinta 3:2, cuarta 4:3. Pitágoras lo oyó en las cuerdas; aquí se ve.",
        "Encierra la curva en un rectángulo. Las veces que toca un lado vertical y uno horizontal dan la razón.",
        "Si una señal se desafina apenas, la fase cambia de a poco y la figura parece girar. Da una vuelta por cada batido que se oye.",
        "Los conversores van en el mismo bus, con direcciones 0x60 y 0x61. A 400 kHz, cada dato demora unos 100 µs. Cambian por turno, y por eso el haz avanza en escalones.",
        "Según la fase, la misma razón se abre en lazos o se pliega sobre sí misma. Los toques se cuentan mejor con la figura abierta.",
        "Lo que se escucha está dos octavas más arriba que lo que se dibuja, para que un parlante chico lo alcance.",
      ],
      prueba: [
        { t: "Desafina un poco la octava y cuenta cuánto demora en dar una vuelta.", hace: (b) => { b.avanzar(50); b.mover("p1", 0.15); b.mover("p3", 0.6); } },
        { t: "Baja el bus a 100 kHz. Caben cuatro veces menos puntos y la curva se vuelve angulosa.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("Wire.setClock(400000)", "Wire.setClock(100000)")); } },
        { t: "Pon los dos conversores en la misma dirección. Reciben lo mismo y queda una diagonal.", hace: (b) => { b.cambiarValor("x2", "dir", 0x60); micro(b).cargar(b.sketch("u1").replace("ejeY.begin(0x61)", "ejeY.begin(0x60)")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica6;
