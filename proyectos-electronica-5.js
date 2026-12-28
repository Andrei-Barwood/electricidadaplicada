/* Laboratorio de electrónica, bloque 5: tiempo, memoria y comunicaciones. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica5 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const DOS = (n) => String(n).padStart(2, "0"), hms = (s) => { const d = new Date(s * 1000); return `${DOS(d.getUTCHours())}:${DOS(d.getUTCMinutes())}:${DOS(d.getUTCSeconds())}`; }, pantalla = (b, id = "l1") => b.parte(id).c.texto(b.parte(id)), reloj = (b, id = "k1") => { const p = b.parte(id); return p.s.base === undefined ? 0 : p.c.hora(p, b); };
  // Lleva el reloj a una hora del día, sin cambiar la fecha
  const poner = (b, h, m, s, id = "k1") => { const p = b.parte(id); if (b.sucio) b.avanzar(1); const dia = Math.floor(p.c.hora(p, b) / 86400) * 86400; p.c.poner(p, b, dia + h * 3600 + m * 60 + s, true); }, toca = (b, id, ms = 70) => { b.mover(id, true); b.avanzar(ms); b.mover(id, false); b.avanzar(ms); };

  // Lo que comparten el maestro y los equipos del bus RS-485
  const RS485_COMUN = `
byte suma(const char* t, int n) {
  byte s = 0;
  for (int i = 0; i < n; i++) s += t[i];
  return s;
}

void mandar(char dir, char orden, char dato) {
  char t[8];
  sprintf(t, ":%c%c%c", dir, orden, dato);
  sprintf(t + 4, "%02X\\n", suma(t, 4));
  digitalWrite(DE, HIGH);        // toma el bus
  Serial.print(t);
  Serial.flush();                // espera a que salga el último bit
  digitalWrite(DE, LOW);         // y lo suelta
}

bool recibir(char* t, unsigned long plazo) {   // arma una trama y revisa su suma
  byte n = 0;
  unsigned long desde = millis();
  while (millis() - desde < plazo) {
    if (!Serial.available()) continue;
    char c = Serial.read();
    if (c == ':') n = 0;                       // siempre parte de nuevo en el inicio
    if (n < 7) t[n++] = c;
    if (c == '\\n') {
      if (n != 7 || t[0] != ':') return false;
      t[7] = 0;
      char s[3];
      sprintf(s, "%02X", suma(t, 4));
      return s[0] == t[4] && s[1] == t[5];
    }
  }
  return false;
}
`, RS485_ESCLAVO = (n) => `// Equipo ${n}: obedece solo las tramas que llevan su dirección
const int DE = 2, LED = 7;
const char YO = '${n}';
char t[8];
${RS485_COMUN}
void setup() {
  pinMode(DE, OUTPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(57600);
}

void loop() {
  if (!recibir(t, 50)) return;
  if (t[1] != YO || t[2] != 'L') return;       // no es para mí
  digitalWrite(LED, t[3] == '1');
  delayMicroseconds(300);                      // deja que el maestro suelte el bus
  mandar('0', YO, t[3]);
}
`;

  // Cambia el factor de dispersión en las dos placas a la vez
  const factor = (b, n) => ["u1", "u2"].forEach((u) => { const m = micro(b, u); m.cargar(m.codigo.replace(/FACTOR = \d+/, `FACTOR = ${n}`)); });
  const LORA_ESTACION = `// Estación: manda su temperatura una vez por segundo
#include <SPI.h>
#include <LoRa.h>

const int FACTOR = 7;                    // 7 rápido, 12 lejos. Igual en las dos placas
unsigned int numero = 0;

void setup() {
  Serial.begin(9600);
  LoRa.setPins(10, 9);                   // selección y reinicio
  if (!LoRa.begin(433E6)) { Serial.println("No encuentro la radio"); while (true) delay(100); }
  LoRa.setSpreadingFactor(FACTOR);
  LoRa.enableCrc();                      // el receptor descarta lo que llegue dañado
}

void loop() {
  float grados = (analogRead(A0) * 5.0 / 1024 - 0.5) * 100;
  numero++;
  LoRa.beginPacket();
  LoRa.print("E1;");                     // quién soy
  LoRa.print(numero);                    // para saber cuántos se pierden
  LoRa.print(";");
  LoRa.print(grados, 1);
  LoRa.endPacket();                      // espera a que termine de salir
  delay(700);
}
`, LORA_BASE = `// Base: muestra lo que llega, con la calidad del enlace
#include <SPI.h>
#include <LoRa.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int FACTOR = 7;                    // igual en las dos placas
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
unsigned int ultimo = 0, perdidos = 0;
float grados = 0;

void mostrar() {
  pantalla.clearDisplay();
  pantalla.setTextSize(2);
  pantalla.setCursor(0, 0);
  pantalla.print(grados, 1);
  pantalla.print(" C");
  pantalla.setTextSize(1);
  pantalla.setCursor(0, 26);
  pantalla.print("Mensaje ");
  pantalla.print(ultimo);
  pantalla.setCursor(0, 38);
  pantalla.print("Perdidos ");
  pantalla.print(perdidos);
  pantalla.setCursor(0, 50);
  pantalla.print(LoRa.packetRssi());
  pantalla.print(" dBm  ");
  pantalla.print(LoRa.packetSnr(), 1);
  pantalla.print(" dB");
  pantalla.display();
}

void setup() {
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  pantalla.display();
  LoRa.setPins(10, 9);
  if (!LoRa.begin(433E6)) { pantalla.print("Sin radio"); pantalla.display(); while (true) delay(100); }
  LoRa.setSpreadingFactor(FACTOR);
  LoRa.enableCrc();
}

void loop() {
  int largo = LoRa.parsePacket();
  if (largo == 0) return;

  char t[24];
  byte n = 0;
  while (LoRa.available() && n < sizeof(t) - 1) t[n++] = LoRa.read();
  t[n] = 0;
  if (strncmp(t, "E1;", 3) != 0) return;         // no es de mi estación

  unsigned int numero = atoi(t + 3);
  int p = 3;
  while (t[p] != 0 && t[p] != ';') p++;
  if (t[p] == 0) return;                         // mensaje incompleto
  grados = atof(t + p + 1);
  if (ultimo != 0 && numero > ultimo) perdidos += numero - ultimo - 1;
  ultimo = numero;
  mostrar();
}
`;
  const { CATALOGO: PARTES } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, ROM = (n) => PARTES.ds18b20.numero(n).map((v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`).join(", ");
  const CRC8 = `
byte crc8(const byte* datos, int n) {    // polinomio de Maxim: x8 + x5 + x4 + 1
  byte crc = 0;
  for (int i = 0; i < n; i++) {
    byte v = datos[i];
    for (int j = 0; j < 8; j++) {
      byte mezcla = (crc ^ v) & 1;
      crc >>= 1;
      if (mezcla) crc ^= 0x8C;
      v >>= 1;
    }
  }
  return crc;
}
`, UNHILO_LISTA = `// ¿Quién está en el hilo? Lista el número de cada sensor
#include <OneWire.h>

OneWire bus(2);

void setup() {
  Serial.begin(9600);
  byte id[8];
  while (bus.search(id)) {
    for (int i = 0; i < 8; i++) {
      if (id[i] < 0x10) Serial.print("0");
      Serial.print(id[i], HEX);
      Serial.print(" ");
    }
    Serial.println();
  }
}

void loop() {
}
`, UNHILO = `// Cuatro termómetros con nombre propio en un solo hilo
#include <OneWire.h>

OneWire bus(2);

struct Punto {
  const char* nombre;
  byte id[8];
};
const Punto PUNTOS[] = {                 // el nombre va con el número, no con el orden
  {"Nevera", {${ROM(1)}}},
  {"Pieza", {${ROM(2)}}},
  {"Patio", {${ROM(3)}}},
  {"Tablero", {${ROM(4)}}}
};
const int N = 4;
const unsigned long ESPERA = 760;        // ms que tarda medir con 12 bits

float grados[N];
int encontrados = 0, buenas = 0, malas = 0;
int leyendo = -1;                        // -1: midiendo; 0 a 3: a cuál le toca
unsigned long pedido = 0, parpadeo = 0;
CRC8
bool leer(const byte* id, float& t) {
  byte d[9];
  bus.reset();
  bus.select(id);
  bus.write(0xBE);                       // dame tu memoria
  for (int i = 0; i < 9; i++) d[i] = bus.read();
  if (crc8(d, 8) != d[8]) return false;
  t = (int)(d[1] << 8 | d[0]) / 16.0;    // cada unidad es 1/16 de grado
  return true;
}

void pedir() {
  bus.reset();
  bus.skip();                            // a todos
  bus.write(0x44);                       // midan
  pedido = millis();
  leyendo = -1;
}

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
  Serial.begin(9600);
  for (int i = 0; i < N; i++) grados[i] = NAN;
  byte id[8];
  while (bus.search(id)) {
    encontrados++;
    const char* nombre = "desconocido";
    for (int i = 0; i < N; i++) if (memcmp(id, PUNTOS[i].id, 8) == 0) nombre = PUNTOS[i].nombre;
    Serial.println(nombre);
  }
  pedir();
}

void loop() {
  if (millis() - parpadeo >= 250) {      // esto nunca espera a los sensores
    parpadeo += 250;
    digitalWrite(LED_BUILTIN, !digitalRead(LED_BUILTIN));
  }
  if (leyendo < 0) {
    if (millis() - pedido >= ESPERA) leyendo = 0;
    return;
  }
  float t;
  if (leer(PUNTOS[leyendo].id, t)) { grados[leyendo] = t; buenas++; }
  else malas++;
  if (++leyendo == N) pedir();           // uno por vuelta, y a medir de nuevo
}
`.replace("CRC8", CRC8.trim());

  return [
    {
      n: 41, id: "reloj", t: "Reloj con alarma", placa: 400,
      o: "Haz un reloj que no pierda la hora con un corte de luz, con alarma y repetición.",
      partes: [["u1", "uno", { deriva: 0.003 }], ["k1", "ds3231", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["s1", "pulsador", { rotulo: "Ajuste", rebota: true }], ["s2", "pulsador", { rotulo: "Más", rebota: true }], ["s3", "pulsador", { rotulo: "Callar", rebota: true }], ["r1", "resistencia", { ohm: 100 }], ["z1", "buzzer", {}]],
      montaje: { s1: "e4", s2: "e9", s3: "e14", r1: "c19 c22", z1: "d22 d26" }, ritmos: [1, 10],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["k1.VCC", "B+2", "rojo"], ["k1.GND", "B-2", "negro"], ["k1.SDA", "u1.A4", "verde"], ["k1.SCL", "u1.A5", "amarillo"], ["l1.VCC", "B+3", "rojo"], ["l1.GND", "B-3", "negro"], ["l1.SDA", "u1.SDA", "verde"], ["l1.SCL", "u1.SCL", "amarillo"], ["u1.2", "a4", "blanco"], ["a6", "B-5", "negro"], ["u1.3", "a9", "azul"], ["a11", "B-9", "negro"], ["u1.4", "a14", "violeta"], ["a16", "B-13", "negro"], ["u1.8", "a19", "naranjo"], ["a26", "B-21", "negro"]],
      sketch: `// Reloj con alarma. La hora vive en el DS3231, que se lee registro por registro
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <EEPROM.h>

const byte RELOJ = 0x68;                    // y la pantalla en 0x27: dos equipos en el mismo bus
const int AJUSTE = 2, MAS = 3, CALLAR = 4, BUZZER = 8;
const int PINES[] = {AJUSTE, MAS, CALLAR};
LiquidCrystal_I2C lcd(0x27, 16, 2);

int hora, minuto, segundo, dia, mes;
int alarmaHora = 7, alarmaMinuto = 30;
bool activa = true, sonando = false;
int campo = 0;                              // 0 mira; 1 y 2 la hora; 3 y 4 la alarma; 5 encendida
int repite = -1;                            // minuto del día en que vuelve a sonar
int minutoAntes = -1, segundoAntes = -1;
bool antes[] = {HIGH, HIGH, HIGH};
long arranque = -1;                         // para comparar con millis()
unsigned long msArranque = 0;

byte aBCD(byte v) { return (v / 10) << 4 | (v % 10); }      // 47 se guarda como 0x47
byte deBCD(byte v) { return (v >> 4) * 10 + (v & 0x0F); }

bool leerReloj() {
  Wire.beginTransmission(RELOJ);
  Wire.write(0);                            // desde el registro 0
  if (Wire.endTransmission() != 0) return false;
  Wire.requestFrom(RELOJ, 7);
  segundo = deBCD(Wire.read());
  minuto = deBCD(Wire.read());
  hora = deBCD(Wire.read() & 0x3F);
  Wire.read();                              // día de la semana
  dia = deBCD(Wire.read());
  mes = deBCD(Wire.read() & 0x1F);
  Wire.read();                              // año
  return true;
}

void escribirHora(byte h, byte m) {
  Wire.beginTransmission(RELOJ);
  Wire.write(0);
  Wire.write(0);                            // segundos en cero
  Wire.write(aBCD(m));
  Wire.write(aBCD(h));
  Wire.endTransmission();
  arranque = -1;
}

bool toque(int i) {                         // una vez por apretón
  bool ahora = digitalRead(PINES[i]);
  bool baja = ahora == LOW && antes[i] == HIGH;
  antes[i] = ahora;
  return baja;
}

void sumar() {
  if (campo == 1) escribirHora((hora + 1) % 24, minuto);
  if (campo == 2) escribirHora(hora, (minuto + 1) % 60);
  if (campo == 3) alarmaHora = (alarmaHora + 1) % 24;
  if (campo == 4) alarmaMinuto = (alarmaMinuto + 1) % 60;
  if (campo == 5) activa = !activa;
  EEPROM.update(0, alarmaHora);
  EEPROM.update(1, alarmaMinuto);
  EEPROM.update(2, activa);
}

void dibujar() {
  const char* NOMBRES[] = {"", "Ajusta hora", "Ajusta minuto", "Alarma: hora", "Alarma: minuto", "Alarma: si/no"};
  char fila[17];
  sprintf(fila, "%02d:%02d:%02d   %02d/%02d", hora, minuto, segundo, dia, mes);
  lcd.setCursor(0, 0);
  lcd.print(fila);
  if (campo == 0 || campo > 2) sprintf(fila, "Alarma %02d:%02d %s ", alarmaHora, alarmaMinuto, activa ? "si" : "no");
  else sprintf(fila, "%-16s", NOMBRES[campo]);
  if (campo > 2) fila[15] = '<';
  lcd.setCursor(0, 1);
  lcd.print(fila);
}

void setup() {
  for (int i = 0; i < 3; i++) pinMode(PINES[i], INPUT_PULLUP);
  Serial.begin(9600);
  Wire.begin();
  lcd.init();
  lcd.backlight();
  if (EEPROM.read(0) < 24) {                // una EEPROM nueva trae 255
    alarmaHora = EEPROM.read(0);
    alarmaMinuto = EEPROM.read(1);
    activa = EEPROM.read(2);
  }
}

void loop() {
  bool cambio = false;
  if (!leerReloj()) { lcd.setCursor(0, 0); lcd.print("Sin reloj       "); delay(500); return; }

  if (toque(0)) { campo = (campo + 1) % 6; cambio = true; }
  if (toque(1)) { sumar(); cambio = true; leerReloj(); }
  if (toque(2)) {
    if (sonando) { sonando = false; repite = (hora * 60 + minuto + 5) % 1440; }   // cinco minutos más
    else repite = -1;                                                             // no vuelve a sonar hoy
  }

  int ahora = hora * 60 + minuto;
  if (ahora != minutoAntes) {               // solo al cambiar el minuto
    minutoAntes = ahora;
    if (activa && campo == 0 && (ahora == alarmaHora * 60 + alarmaMinuto || ahora == repite)) { sonando = true; repite = -1; }
    long deDia = ahora * 60L + segundo;
    if (arranque < 0) { arranque = deDia; msArranque = millis(); }
    Serial.print("Atraso de millis(), s: ");
    Serial.println((deDia - arranque) - (long)((millis() - msArranque) / 1000) % 86400L);
  }

  if (sonando && (millis() / 300) % 2 == 0) tone(BUZZER, 2000);
  else noTone(BUZZER);

  if (cambio || segundo != segundoAntes) { segundoAntes = segundo; dibujar(); }
  delay(15);
}
`,
      acciones: [
        { t: "Ir a justo antes de la alarma", dice: "Faltan 3 segundos para la alarma.", hace: (b) => { const m = micro(b), v = ((m.ver("alarmaHora") ?? 7) * 60 + (m.ver("alarmaMinuto") ?? 30)) * 60 + 86397; poner(b, Math.floor(v / 3600) % 24, Math.floor(v / 60) % 60, v % 60); } },
        { t: "Adelantar 4 min 57 s", dice: "Pasaron casi cinco minutos.", hace: (b) => { const p = b.parte("k1"); if (p.s.base === undefined) return; p.s.base += 297; micro(b).saltoMs += 297e3 * 1.003; } },
        { t: "Adelantar un día", dice: "Pasó un día completo. Mira el atraso en el monitor, al cambiar el minuto.", hace: (b) => { const p = b.parte("k1"); if (p.s.base === undefined) return; p.s.base += 86400; micro(b).saltoMs += 86400e3 * 1.003; } },
        { t: "Ir al 28 de febrero de 2028, casi medianoche", dice: "Año bisiesto: ¿qué día viene?", hace: (b) => { const p = b.parte("k1"); if (b.sucio) b.avanzar(1); p.c.poner(p, b, Date.UTC(2028, 1, 28, 23, 59, 55) / 1000, true); } },
      ],
      dato(b) { const p = b.parte("k1"); if (p.s.base === undefined || !p.m) return ""; const r = p.c.registros(p, b), x = (v) => v.toString(2).padStart(8, "0"); return `El reloj marca ${hms(reloj(b))}. En el registro de minutos hay ${x(r[1]).slice(0, 4)} ${x(r[1]).slice(4)}: un ${r[1] >> 4} y un ${r[1] & 15}`; },
      mide(b) {
        const m = micro(b), p = b.parte("k1"), z = b.parte("z1").s; if (p.s.base === undefined) return; const t = reloj(b), viva = p.m && p.c.viva(p); p.s.visto = t; if (!viva) { b.corte = { t: b.t, e: p.s.escritas || 0 }; return; } if (!corre(b)) return; const f = pantalla(b)[0], ok = !p.s.perdida && (f.startsWith(hms(t)) || f.startsWith(hms(t - 1))), min = Math.floor(t / 60) % 1440, al = m.ver("alarmaHora") * 60 + m.ver("alarmaMinuto"), suena = z.f > 500;
        sostiene(b, "hora", ok, 1.2); if ((p.s.escritas || 0) > (b.escAntes || 0) && b.parte("s2").o.apretado) anota(b, "ajusta"); b.escAntes = p.s.escritas || 0; if (b.corte && ok && b.t - b.corte.t > 0.5 && b.corte.e > 0 && (p.s.escritas || 0) === b.corte.e) anota(b, "corte"); if (suena && min === al) anota(b, "alarma"); if (suena && min === (al + 5) % 1440 && anotado(b, "alarma")) anota(b, "repite"); if (anotado(b, "repite")) sostiene(b, "calla", !suena && !m.ver("sonando"), 1);
      },
      revision: [
        { t: "La pantalla muestra la hora del DS3231", ve: (b) => visto(b, "hora"), d: (b) => (b.parte("k1").s.base === undefined ? "" : pantalla(b)[0].trim()) },
        { t: "La hora se ajusta con los botones", ve: (b) => anotado(b, "ajusta") },
        { t: "Después de un corte de energía sigue en hora", ve: (b) => anotado(b, "corte") },
        { t: "La alarma suena en su minuto", ve: (b) => anotado(b, "alarma") },
        { t: "Al callarla, vuelve a los 5 minutos y se puede apagar", ve: (b) => anotado(b, "repite") && visto(b, "calla") },
      ],
      guion(b) { b.avanzar(1500); toca(b, "s1"); toca(b, "s2"); toca(b, "s2"); for (let i = 0; i < 5; i++) toca(b, "s1"); b.avanzar(1500); b.mover("u1", true); b.avanzar(3000); b.mover("u1", false); b.avanzar(1500); this.acciones[0].hace(b); b.avanzar(4500); toca(b, "s3"); this.acciones[1].hace(b); b.avanzar(4500); toca(b, "s3"); b.avanzar(1500); },
      ideas: [
        "El DS3231 lleva su cristal dentro y corrige su marcha según la temperatura. Se equivoca cerca de un minuto por año. Un Uno con resonador cerámico puede correrse varios minutos en un solo día.",
        "Guarda cada cifra en cuatro bits. Se llama BCD: 47 minutos se escriben 0100 0111, un 4 y un 7. En hexadecimal se lee igual, 0x47, pero vale 71 si no lo conviertes.",
        "La pila CR2032 mantiene solo el reloj. Al volver la luz, el programa parte de cero, pero la hora nunca se detuvo.",
        "El reloj y la pantalla comparten los mismos dos cables. Cada uno responde a su dirección: 0x68 y 0x27.",
        "La alarma se guarda en la EEPROM de la placa. Así, un corte tampoco la borra.",
      ],
      prueba: [
        { t: "Saca la pila y corta la energía un momento. El reloj vuelve a las 00:00 del año 2000.", hace: (b) => { b.avanzar(20); b.cambiarValor("k1", "sinPila", true); b.avanzar(300); const p = b.parte("k1"); p.c.poner(p, b, Date.UTC(2027, 4, 3, 10, 20) / 1000); b.mover("u1", true); b.en(b.t + 1, () => b.mover("u1", false)); } },
        { t: "Muestra el minuto sin convertirlo de BCD. Después de las 09 salta a 16.", hace: (b) => { b.avanzar(20); poner(b, 8, 9, 58); micro(b).cargar(b.sketch("u1").replace("minuto = deBCD(Wire.read());", "minuto = Wire.read();")); } },
        { t: "Desconecta SDA del reloj. La pantalla sigue viva, porque su dirección es otra.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "k1.SDA")); } },
      ],
    },
    {
      n: 42, id: "datalogger", t: "Datalogger en tarjeta SD", placa: 400,
      o: "Registra la temperatura de un día completo en un archivo que se abre en Excel.",
      partes: [["u1", "uno", {}], ["m1", "sd", { rotulo: "Tarjeta" }], ["k1", "ds3231", { fecha: "2026-12-28T06:00:30Z", rapido: 240 }], ["q1", "termo", { modelo: "TMP36" }], ["d1", "led", { color: "rojo" }], ["r1", "resistencia", { ohm: 220 }]],
      montaje: { q1: "d8", d1: "d19 d20", r1: "a20 B-16" }, ritmos: [1, 5, 20], ambiente: { temp: 14 },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["m1.VCC", "B+2", "rojo"], ["m1.GND", "B-2", "negro"], ["k1.VCC", "B+3", "rojo"], ["k1.GND", "B-3", "negro"], ["m1.CS", "u1.10", "blanco"], ["m1.MOSI", "u1.11", "azul"], ["m1.MISO", "u1.12", "violeta"], ["m1.SCK", "u1.13", "amarillo"], ["k1.SDA", "u1.A4", "verde"], ["k1.SCL", "u1.A5", "amarillo"], ["a8", "B+6", "rojo"], ["a10", "B-8", "negro"], ["u1.A0", "a9", "naranjo"], ["u1.7", "a19", "rojo"]],
      sketch: `// Datalogger: una fila por minuto en la tarjeta, un archivo por día
#include <SPI.h>
#include <SD.h>
#include <Wire.h>
#include <RTClib.h>

const int CS = 10, SENSOR = A0, AVISO = 7;
RTC_DS3231 reloj;
bool lista = false;
int ultimo = -1;                             // último minuto guardado
unsigned int filas = 0;

int leerDecimas() {                          // décimas de grado, con promedio
  long suma = 0;
  for (int i = 0; i < 16; i++) suma += analogRead(SENSOR);
  float voltios = suma / 16.0 * 5.0 / 1024;
  return round((voltios - 0.5) * 1000);      // TMP36: 0,5 V a 0 °C y 10 mV por grado
}

bool guardar(DateTime t, int d) {
  char nombre[13], fila[36];
  sprintf(nombre, "%02d%02d%02d.CSV", t.year() % 100, t.month(), t.day());   // 8 + 3 caracteres
  bool nuevo = !SD.exists(nombre);
  File archivo = SD.open(nombre, FILE_WRITE);        // agrega al final
  if (!archivo) return false;
  if (nuevo) archivo.println("fecha;hora;temperatura");
  sprintf(fila, "%04d-%02d-%02d;%02d:%02d;%s%d,%d", t.year(), t.month(), t.day(), t.hour(), t.minute(), d < 0 ? "-" : "", abs(d) / 10, abs(d) % 10);
  bool bien = archivo.println(fila) > 0;             // 0 si no pudo
  archivo.close();                                   // recién aquí queda en la tarjeta
  return bien;
}

void setup() {
  pinMode(AVISO, OUTPUT);
  Serial.begin(9600);
  reloj.begin();
  lista = SD.begin(CS);
}

void loop() {
  DateTime ahora = reloj.now();
  if (ahora.minute() == ultimo) { delay(5); return; }

  if (!lista) lista = SD.begin(CS);                  // la tarjeta pudo volver
  if (lista && guardar(ahora, leerDecimas())) {
    ultimo = ahora.minute();
    filas++;
    digitalWrite(AVISO, LOW);
  } else {
    lista = false;
    digitalWrite(AVISO, HIGH);                       // algo impide guardar
    delay(50);
  }
}
`,
      acciones: [
        { t: "Bajar el archivo de hoy", hace: (b) => { const l = Object.entries(b.parte("m1").s.arch || {}); return l.length ? { archivo: l[l.length - 1][0], texto: `\uFEFF${l[l.length - 1][1]}`, dice: `Se bajó ${l[l.length - 1][0]}.` } : { dice: "La tarjeta todavía está vacía." }; } },
        { t: "Llenar o vaciar la tarjeta", dice: "Cambió el espacio libre.", hace: (b) => { const { s } = b.parte("m1"); s.llena = !s.llena; } },
      ],
      dato(b) { const p = b.parte("m1"), t = Object.values(p.s.arch || {}).join("").trim().split("\r\n"); return b.parte("k1").s.base === undefined ? "" : `Son las ${hms(reloj(b)).slice(0, 5)} y hay ${coma(b.ambiente.temp, 1)} °C. Última fila: ${t[t.length - 1] || "ninguna"}. Aquí un día pasa en 6 minutos`; },
      mide(b) {
        const p = b.parte("k1"), sd = b.parte("m1"), { s } = sd; if (p.s.base === undefined || !s.arch) return; const t = reloj(b); p.s.visto = t; s.ocupa = b.t < (s.ocupada || 0); const h = (t / 3600) % 24, T = Math.round((16 + 7 * Math.sin(((h - 9) / 24) * 2 * Math.PI)) * 5) / 5; if (T !== b.ambiente.temp) b.ambientar("temp", T);
        if (s.version !== b.sdV) { b.sdV = s.version; b.filas = Object.values(s.arch).join("").split("\r\n").filter((x) => /^\d{4}-/.test(x)); const l = b.filas.slice(-6), min = l.map((x) => { const q = /^\d{4}-\d\d-\d\d;(\d\d):(\d\d);-?\d+,\d$/.exec(x); return q ? q[1] * 60 + +q[2] : NaN; }); if (l.length === 6 && min.every((v, i) => !i || (v - min[i - 1] + 1440) % 1440 === 1)) anota(b, "filas"); const u = l[l.length - 1]; if (u && Math.abs(Number(u.split(";")[2].replace(",", ".")) - b.ambiente.temp) < 0.8) b.cerca = (b.cerca || 0) + 1; else b.cerca = 0; if (b.cerca >= 4) anota(b, "calza"); if (b.antesDe && b.filas.length > b.antesDe) anota(b, "sigue"); if (b.sinSd && b.filas.length > b.sinSd) anota(b, "vuelve"); }
        const on = b.parte("u1").m && b.parte("u1").micro.encendida; if (b.estaba && !on && b.filas) { b.antesDe = b.filas.length; b.pedidas = micro(b).ver("filas"); } b.estaba = on; if (sd.o.fuera && b.i("d1") > 0.005 && b.filas) { anota(b, "avisa"); b.sinSd = b.filas.length; }
      },
      revision: [
        { t: "Queda una fila por minuto, con fecha, hora y temperatura", ve: (b) => anotado(b, "filas"), d: (b) => (b.filas ? `${coma(b.filas.length)} filas` : "") },
        { t: "La temperatura guardada es la de la pieza", ve: (b) => anotado(b, "calza") },
        { t: "Después de un corte sigue en el mismo archivo", ve: (b) => anotado(b, "sigue") },
        { t: "Sin tarjeta enciende el aviso, y al ponerla de nuevo continúa", ve: (b) => anotado(b, "avisa", "vuelve") },
      ],
      guion(b) { b.avanzar(3200); b.mover("u1", true); b.avanzar(400); b.mover("u1", false); b.avanzar(1500); b.mover("m1", true); b.avanzar(800); b.mover("m1", false); b.avanzar(1500); },
      onda: { titulo: "Temperatura guardada en la tarjeta", ventana: 360, u: "°C", rango: [5, 25], canales: [{ t: "Última fila", v: (b) => { const l = b.filas && b.filas[b.filas.length - 1]; return l ? Number(l.split(";")[2].replace(",", ".")) : 0; } }] },
      ideas: [
        "Lo que escribes queda primero en la memoria de la placa. Pasa a la tarjeta al cerrar el archivo. Si se corta la luz antes, se pierde.",
        "Abrir y cerrar en cada fila es más lento, pero un corte cuesta a lo más una fila. Con una muestra por minuto, el tiempo sobra.",
        "La tarjeta trabaja a 3,3 V. El módulo trae un regulador y un adaptador de nivel para conversar con los 5 V del Uno. Una tarjeta directa a los pines se daña.",
        "El bus SPI usa cuatro líneas: reloj, un dato de ida, uno de vuelta y la selección, CS. Cada equipo del bus lleva su propio CS.",
        "Un Excel en español separa columnas con punto y coma, y decimales con coma. Escrito así, el archivo se abre directo.",
      ],
      prueba: [
        { t: "Llena la tarjeta. println() devuelve 0, y el LED avisa que ya no se guarda.", hace: (b) => { b.avanzar(500); b.parte("m1").s.llena = true; } },
        { t: "Llama al archivo TEMPERATURA.CSV. El nombre tiene más de 8 letras y no se puede abrir.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace('sprintf(nombre, "%02d%02d%02d.CSV", t.year() % 100, t.month(), t.day());', 'strcpy(nombre, "TEMPERATURA.CSV");').replace("char nombre[13]", "char nombre[20]")); } },
        { t: "Alimenta el lector con 3,3 V. Su regulador no alcanza y no responde.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "m1.VCC")); return b.unir("m1.VCC", "u1.3V3", "naranjo"); } },
      ],
    },
    {
      n: 43, id: "rfid", t: "Control de acceso RFID", placa: 400,
      o: "Abre con las tarjetas autorizadas, y administra la lista con una tarjeta maestra.",
      partes: [["u1", "uno", {}], ["m1", "rfid", {}], ["k1", "rele", {}], ["d1", "led", { color: "verde" }], ["r1", "resistencia", { ohm: 220 }], ["d2", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }], ["r3", "resistencia", { ohm: 100 }], ["z1", "buzzer", {}]],
      montaje: { d1: "d4 d5", r1: "a5 B-4", d2: "d9 d10", r2: "a10 B-8", r3: "c13 c16", z1: "d16 d20" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["u1.3V3", "m1.3V3", "naranjo"], ["m1.GND", "B-2", "negro"], ["m1.SDA", "u1.10", "blanco"], ["m1.SCK", "u1.13", "amarillo"], ["m1.MOSI", "u1.11", "azul"], ["m1.MISO", "u1.12", "violeta"], ["m1.RST", "u1.9", "verde"], ["k1.VCC", "B+3", "rojo"], ["k1.GND", "B-3", "negro"], ["k1.IN", "u1.7", "amarillo"], ["u1.5", "a4", "verde"], ["u1.6", "a9", "rojo"], ["u1.8", "a13", "naranjo"], ["a20", "B-16", "negro"]],
      sketch: `// Control de acceso con tarjetas RFID. La maestra agrega y quita
#include <SPI.h>
#include <MFRC522.h>
#include <EEPROM.h>

const int SELECCION = 10, REINICIO = 9, RELE = 7, VERDE = 5, ROJO = 6, BUZZER = 8;
const byte MAESTRA[4] = {0x6D, 0x08, 0xF3, 0x92};
const int CUPO = 20;                        // EEPROM: 0 cuántas hay; después, 4 bytes por tarjeta
const unsigned long ABIERTA = 2000;

MFRC522 lector(SELECCION, REINICIO);
bool aprende = false;                       // la próxima tarjeta se agrega o se quita
unsigned long hasta = 0;

int cuantas() {
  byte n = EEPROM.read(0);
  return n > CUPO ? 0 : n;                  // una EEPROM nueva trae 255
}

int buscar(const byte* id) {
  for (int i = 0; i < cuantas(); i++) {
    bool igual = true;
    for (int j = 0; j < 4; j++) if (EEPROM.read(1 + i * 4 + j) != id[j]) igual = false;
    if (igual) return i;
  }
  return -1;
}

void cambiarLista(const byte* id) {
  int n = cuantas(), i = buscar(id);
  if (i >= 0) {                             // estaba: la última ocupa su lugar
    for (int j = 0; j < 4; j++) EEPROM.update(1 + i * 4 + j, EEPROM.read(1 + (n - 1) * 4 + j));
    EEPROM.update(0, n - 1);
    Serial.println("  se quitó de la lista");
  } else if (n < CUPO) {
    for (int j = 0; j < 4; j++) EEPROM.update(1 + n * 4 + j, id[j]);
    EEPROM.update(0, n + 1);
    Serial.println("  se agregó a la lista");
  }
}

void anotar(const byte* id) {               // registro de accesos
  Serial.print(millis() / 1000);
  Serial.print(" s ");
  for (int i = 0; i < 4; i++) {
    if (id[i] < 0x10) Serial.print("0");
    Serial.print(id[i], HEX);
    Serial.print(" ");
  }
}

void setup() {
  Serial.begin(9600);
  digitalWrite(RELE, HIGH);                 // el relé se activa con LOW: parte en reposo
  pinMode(RELE, OUTPUT);
  pinMode(VERDE, OUTPUT);
  pinMode(ROJO, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  SPI.begin();
  lector.PCD_Init();
}

void loop() {
  if (hasta != 0 && millis() > hasta) {     // se acabó el tiempo
    digitalWrite(RELE, HIGH);
    digitalWrite(VERDE, LOW);
    digitalWrite(ROJO, LOW);
    hasta = 0;
  }
  if (!lector.PICC_IsNewCardPresent() || !lector.PICC_ReadCardSerial()) { delay(20); return; }

  byte* id = lector.uid.uidByte;
  bool maestra = true;
  for (int i = 0; i < 4; i++) if (id[i] != MAESTRA[i]) maestra = false;
  anotar(id);

  if (maestra) {
    aprende = !aprende;
    Serial.println(aprende ? "maestra: acerca la tarjeta que cambia" : "maestra: sin cambios");
    digitalWrite(VERDE, aprende);           // los dos encendidos: espera una tarjeta
    digitalWrite(ROJO, aprende);
    hasta = 0;
    tone(BUZZER, 1200, 80);
  } else if (aprende) {
    cambiarLista(id);
    aprende = false;
    digitalWrite(VERDE, LOW);
    digitalWrite(ROJO, LOW);
    tone(BUZZER, 1500, 200);
  } else if (buscar(id) >= 0) {
    Serial.println("permitida");
    digitalWrite(RELE, LOW);
    digitalWrite(VERDE, HIGH);
    digitalWrite(ROJO, LOW);
    tone(BUZZER, 1800, 150);
    hasta = millis() + ABIERTA;
  } else {
    Serial.println("rechazada");
    digitalWrite(ROJO, HIGH);
    tone(BUZZER, 300, 400);
    hasta = millis() + ABIERTA;
  }
  lector.PICC_HaltA();                      // no la vuelve a leer hasta que se aleje
}
`,
      dato(b) { const e = b.parte("u1").s.eeprom, n = e && e[0] <= 20 ? e[0] : 0, x = e ? Array.from({ length: n }, (_, i) => Array.from(e.slice(1 + i * 4, 5 + i * 4), (v) => v.toString(16).toUpperCase().padStart(2, "0")).join(" ")) : []; return `${n ? `En la lista: ${x.join(", ")}` : "La lista está vacía"}. ${b.parte("k1").s.dentro ? "Puerta abierta" : "Puerta cerrada"}`; },
      mide(b) { const p = b.parte("m1"), m = micro(b); if (!p.s.d || !corre(b)) return; const c = p.c.cerca(p), abre = b.parte("k1").s.dentro, v = b.i("d1") > 0.003, r = b.i("d2") > 0.003, f = b.parte("z1").s.f || 0; if (abre && v && !r && f > 1000 && (c === 0 || c === 1)) { anota(b, `abre${c}`); if (b.abreT0 !== undefined && b.abreT0 !== m.t0) anota(b, "persiste"); b.abreT0 = m.t0; } if (r && !v && !abre && f > 200 && f < 500 && (c === 0 || c === 1)) { anota(b, "rechaza"); if (anotado(b, `abre${c}`)) anota(b, "quita"); } },
      revision: [
        { t: "Una tarjeta desconocida se rechaza, con luz roja y tono grave", ve: (b) => anotado(b, "rechaza") },
        { t: "La maestra la agrega, y después abre con luz verde", ve: (b) => anotado(b, "abre0") || anotado(b, "abre1") },
        { t: "La lista sigue después de reiniciar la placa", ve: (b) => anotado(b, "persiste") },
        { t: "La maestra también la puede quitar", ve: (b) => anotado(b, "quita") },
      ],
      guion(b) { const p = b.parte("m1"), pasa = (i) => { p.c.tecla(p, b, i, true); b.avanzar(300); p.c.tecla(p, b, i, false); b.avanzar(120); }; b.avanzar(200); pasa(0); pasa(2); pasa(0); pasa(0); b.avanzar(2100); micro(b).reiniciar(); b.avanzar(200); pasa(0); b.avanzar(2100); pasa(2); pasa(0); pasa(0); },
      ideas: [
        "La tarjeta no lleva pila. El lector crea un campo magnético de 13,56 MHz, y la bobina de la tarjeta saca de ahí la energía para responder. Por eso alcanza solo unos centímetros.",
        "El RC522 trabaja a 3,3 V. Con 5 V en su alimentación se quema.",
        "Leer el identificador no es seguridad: viaja sin protección y hay tarjetas vírgenes que lo copian. Sirve para una bodega de herramientas de práctica, no para una puerta que importe.",
        "Una puerta real usa tarjetas que responden un desafío con una clave que nunca se transmite, como DESFire. Y siempre se puede salir desde adentro sin tarjeta.",
        "HaltA() duerme la tarjeta hasta que se aleja. Sin eso, la misma tarjeta se leería una y otra vez.",
      ],
      prueba: [
        { t: "Conecta el lector a 5 V. Se quema en segundos.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "u1.3V3")); return b.unir("B+6", "m1.3V3", "rojo"); } },
        { t: "Quita HaltA(). Con la maestra quieta sobre el lector, el modo cambia a cada rato.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  lector.PICC_HaltA();                      // no la vuelve a leer hasta que se aleje\n", "")); b.avanzar(100); const p = b.parte("m1"); p.s.d[2] = 1; } },
        { t: "Acerca una tarjeta de a poco y fíjate a qué distancia la reconoce.", hace: (b) => { b.avanzar(50); b.parte("m1").s.d[0] = 4.5; } },
      ],
    },
    {
      n: 44, id: "bluetooth", t: "Control por Bluetooth", placa: 400,
      o: "Manda luces desde el teléfono, con órdenes de texto y sus respuestas.",
      partes: [["u1", "uno", {}], ["m1", "hc05", { baud: 9600 }], ["t1", "telefono", { botones: ["LED1 ON", "LED1 OFF", "LED2 ON", "LED2 OFF", "ESTADO", "LED3 ON"] }], ["r1", "resistencia", { ohm: 1000 }], ["r2", "resistencia", { ohm: 2000 }], ["d1", "led", { color: "verde" }], ["r3", "resistencia", { ohm: 220 }], ["d2", "led", { color: "amarillo" }], ["r4", "resistencia", { ohm: 220 }]],
      montaje: { r1: "c5 c9", r2: "b9 B-7", d1: "d15 d16", r3: "a16 B-13", d2: "d21 d22", r4: "a22 B-18" },
      cables: [["u1.5V", "m1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["m1.GND", "B-2", "negro"], ["m1.TXD", "u1.10", "azul"], ["u1.11", "a5", "violeta"], ["a9", "m1.RXD", "violeta"], ["u1.5", "a15", "verde"], ["u1.6", "a21", "amarillo"]],
      sketch: `// Órdenes por Bluetooth: LED1 ON, LED1 OFF, LED2 ON, LED2 OFF, ESTADO
#include <SoftwareSerial.h>

SoftwareSerial bt(10, 11);                  // recibe por el 10, transmite por el 11
const int LEDS[] = {5, 6};
char orden[20];
byte largo = 0;
int buenas = 0, malas = 0;

bool cumplir() {                            // devuelve false si no entendió
  if (strcmp(orden, "ESTADO") == 0) return true;
  if (strncmp(orden, "LED", 3) != 0) return false;
  int cual = orden[3] - '1';
  if (cual < 0 || cual > 1 || orden[4] != ' ') return false;
  if (strcmp(orden + 5, "ON") == 0) digitalWrite(LEDS[cual], HIGH);
  else if (strcmp(orden + 5, "OFF") == 0) digitalWrite(LEDS[cual], LOW);
  else return false;
  return true;
}

void responder() {
  if (cumplir()) {
    buenas++;
    bt.print("OK ");
    bt.print(digitalRead(LEDS[0]));
    bt.println(digitalRead(LEDS[1]));
  } else {
    malas++;
    bt.println("ERROR");
  }
}

void setup() {
  for (int i = 0; i < 2; i++) pinMode(LEDS[i], OUTPUT);
  Serial.begin(9600);                       // el USB queda libre para mirar
  bt.begin(9600);
}

void loop() {
  while (bt.available()) {
    char c = bt.read();
    if (c == '\\r') continue;
    if (c == '\\n') {                        // la orden termina con el salto de línea
      orden[largo] = 0;
      Serial.println(orden);
      if (largo > 0) responder();
      largo = 0;
    } else if (largo < sizeof(orden) - 1) {
      orden[largo++] = c;                   // nunca escribe fuera del arreglo
    }
  }
}
`,
      acciones: [{ t: "Mandar 100 órdenes seguidas", dice: "Van 100 órdenes, cada una después de su respuesta.", hace: (b) => { const t = b.parte("t1"); if (b.sucio) b.avanzar(1); for (let i = 0; i < 100; i++) t.c.manda(t, b, ["LED1 ON", "LED2 ON", "LED1 OFF", "LED2 OFF"][i % 4]); } }],
      dato: (b) => { const { s } = b.parte("t1"); return s.mandadas ? `El teléfono mandó ${s.mandadas} y recibió ${s.respuestas || 0} respuestas. Última: ${(s.ultima || "ninguna").replace(/</g, "&lt;")}` : ""; },
      mide(b) { const t = b.parte("t1").s, m = b.parte("m1").m, on = [b.i("d1") > 0.004, b.i("d2") > 0.004]; if (!corre(b) || !m) return; if (t.respuestas !== b.btR) { b.btR = t.respuestas; const o = t.pedida, r = t.ultima || ""; if (r === `OK ${+on[0]}${+on[1]}`) { if (o === "LED1 ON" && on[0]) vio(b, "uno"); if (o === "LED2 ON" && on[1]) vio(b, "dos"); if (/OFF$/.test(o || "") && visto(b, "uno")) vio(b, "apaga"); } if (r === "ERROR" && b.btOn === on.join() && o && !/^(LED[12] (ON|OFF)|ESTADO)$/.test(o)) vio(b, "error"); b.btOn = on.join(); } sostiene(b, "nivel", entre(m.rx, 2.7, 3.7), 0.4); },
      revision: [
        { t: "El teléfono enciende y apaga cada LED, y recibe la respuesta", ve: (b) => visto(b, "uno", "dos", "apaga") },
        { t: "Una orden mal escrita responde ERROR y no cambia nada", ve: (b) => visto(b, "error") },
        { t: "La entrada RXD del módulo recibe cerca de 3,3 V", ve: (b) => visto(b, "nivel"), d: (b) => (b.parte("m1").m ? volts(b.parte("m1").m.rx) : "") },
      ],
      guion(b) { const t = b.parte("t1"); b.avanzar(500); ["LED1 ON", "LED2 ON", "LED3 ON", "LED1 OFF"].forEach((o) => t.c.manda(t, b, o)); b.avanzar(2600); },
      onda: { titulo: "Osciloscopio: los bits en el cable", ventana: 0.012, rango: [0, 5.2], carriles: true, disparo: { nivel: 2, flanco: -1, antes: 0.05 }, canales: [{ t: "Desde el teléfono (TXD)", v: (b) => b.v("m1.TXD", "m1.GND") }, { t: "Hacia el teléfono (RXD)", v: (b) => b.v("m1.RXD", "m1.GND") }] },
      ideas: [
        "El HC-05 reemplaza un cable: lo que entra por RXD sale en el teléfono, y al revés. Para el programa es un puerto serie cualquiera.",
        "Los cables se cruzan. El que transmite en un lado llega al que recibe en el otro.",
        "El divisor de 1 kΩ y 2 kΩ deja pasar dos tercios de la tensión: 5 V bajan a 3,3 V. En el otro sentido no hace falta, porque el Uno ya lee 3,3 V como nivel alto.",
        "SoftwareSerial arma los bits con el programa. No puede escuchar mientras transmite: por eso el teléfono espera cada respuesta antes de mandar la siguiente orden.",
        "Un texto que llega de afuera puede traer cualquier cosa. Revisa el largo y el contenido antes de obedecer.",
      ],
      prueba: [
        { t: "Manda 20 órdenes de golpe, sin esperar respuesta. Se pierden varias.", hace: (b) => { const t = b.parte("t1"); b.avanzar(300); for (let i = 0; i < 20; i++) t.c.manda(t, b, i % 2 ? "LED1 OFF" : "LED1 ON", true); } },
        { t: "Pon el módulo a 38.400 baudios. Llegan símbolos sin sentido.", hace: (b) => { b.cambiarValor("m1", "baud", 38400); b.avanzar(300); const t = b.parte("t1"); t.c.manda(t, b, "LED1 ON"); } },
        { t: "Conecta el pin 11 directo a RXD, sin divisor.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "a9")); b.quitarCable(b.cables.find((w) => w.a === "u1.11")); return b.unir("u1.11", "m1.RXD", "violeta"); } },
      ],
    },
    {
      n: 45, id: "nrf24", t: "Enlace nRF24L01", placa: 400,
      o: "Une dos placas por radio, y decide qué pasa cuando se corta el enlace.",
      partes: [["u1", "uno", { rotulo: "Emisor", r3: 15 }], ["u2", "uno", { rotulo: "Receptor", r3: 15 }], ["n1", "nrf24", {}], ["n2", "nrf24", {}], ["f1", "fuente", { volt: 5, max: 2 }], ["m1", "servo", {}], ["a1", "aire", { dist: 5 }], ["c1", "electrolitico", { f: 47e-6 }], ["c2", "electrolitico", { f: 47e-6 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.3, rotulo: "Ángulo" }]],
      montaje: { c1: "d3 d4", c2: "d22 d23", p1: "c10" },
      cables: [["u1.3V3", "a3", "naranjo"], ["u1.GND", "a4", "negro"], ["n1.VCC", "b3", "naranjo"], ["n1.GND", "b4", "negro"], ["n1.CE", "u1.9", "blanco"], ["n1.CSN", "u1.10", "verde"], ["n1.SCK", "u1.13", "amarillo"], ["n1.MOSI", "u1.11", "azul"], ["n1.MISO", "u1.12", "violeta"], ["u1.GND2", "a10", "negro"], ["u1.A0", "a12", "naranjo"], ["u1.5V", "a14", "rojo"], ["u2.3V3", "a22", "naranjo"], ["u2.GND", "a23", "negro"], ["n2.VCC", "b22", "naranjo"], ["n2.GND", "b23", "negro"], ["n2.CE", "u2.9", "blanco"], ["n2.CSN", "u2.10", "verde"], ["n2.SCK", "u2.13", "amarillo"], ["n2.MOSI", "u2.11", "azul"], ["n2.MISO", "u2.12", "violeta"], ["f1.+", "m1.+", "rojo"], ["f1.-", "u2.GND2", "negro"], ["m1.-", "u2.GND3", "negro"], ["m1.S", "u2.6", "amarillo"]],
      sketches: {
        u1: `// Emisor: manda el ángulo del potenciómetro, 25 veces por segundo
#include <SPI.h>
#include <RF24.h>

struct Paquete {                   // igual en las dos placas
  int angulo;
  unsigned long numero;
};

RF24 radio(9, 10);                 // CE y CSN
const byte DIRECCION[6] = "NODO1";
Paquete datos;
unsigned int buenos = 0, malos = 0;

void setup() {
  radio.begin();
  radio.setChannel(76);
  radio.setDataRate(RF24_250KBPS); // más lento, pero llega más lejos
  radio.setPALevel(RF24_PA_MAX);
  radio.setRetries(3, 10);         // insiste hasta 10 veces
  radio.openWritingPipe(DIRECCION);
  radio.stopListening();
}

void loop() {
  datos.angulo = map(analogRead(A0), 0, 1023, 0, 180);
  datos.numero++;
  if (radio.write(&datos, sizeof(datos))) buenos++;   // true: el otro confirmó
  else malos++;
  delay(40);
}
`,
        u2: `// Receptor: mueve el servo, y si pierde el enlace lo lleva a una posición segura
#include <SPI.h>
#include <RF24.h>
#include <Servo.h>

struct Paquete {                   // igual en las dos placas
  int angulo;
  unsigned long numero;
};

RF24 radio(9, 10);
const byte DIRECCION[6] = "NODO1";
const int SEGURA = 90;             // aquí se queda si nadie le habla
const unsigned long PLAZO = 500;
Servo servo;
unsigned long ultimo = 0;
bool enlace = false;

void setup() {
  servo.attach(6);
  servo.write(SEGURA);
  radio.begin();
  radio.setChannel(76);
  radio.setDataRate(RF24_250KBPS);
  radio.setPALevel(RF24_PA_MAX);
  radio.openReadingPipe(1, DIRECCION);
  radio.startListening();
}

void loop() {
  if (radio.available()) {
    Paquete datos;
    radio.read(&datos, sizeof(datos));
    servo.write(constrain(datos.angulo, 0, 180));   // nunca confíes en lo que llega
    ultimo = millis();
    enlace = true;
  }
  if (enlace && millis() - ultimo > PLAZO) {
    servo.write(SEGURA);
    enlace = false;
  }
}
`,
      },
      acciones: [{ t: "Encender o apagar un WiFi vecino", dice: "Cambió la interferencia en el canal 76.", hace: (b) => { const { o } = b.parte("a1"); o.wifi = !o.wifi; } }],
      dato(b) { const { s } = b.parte("n1"), e = micro(b, "u2").ver("enlace"); return s.hist ? `Se confirma el ${coma(s.tasa * 100)} % de los paquetes, con ${coma(s.reint, 1)} reintentos cada uno. El receptor ${e ? "sigue al potenciómetro" : "está en posición segura"}` : ""; },
      mide(b) { const { s } = b.parte("n1"), pos = b.parte("p1").o.pos, meta = pos * 180, ang = b.parte("m1").s.ang, d = b.parte("a1").o.dist, cerca = Math.abs(ang - meta) < 7, h = estable(b, "ang", Math.round(ang)) > 0.15; if (!corre(b) || !corre(b, "u2") || !s.hist) return; if (cerca && h && pos < 0.35) vio(b, "baja"); if (cerca && h && pos > 0.65) vio(b, "alta"); if (s.hist.length >= 25 && s.tasa >= 0.95) vio(b, "conf"); if (d >= 100 && Math.abs(ang - 90) < 3 && Math.abs(meta - 90) > 20 && h) vio(b, "segura"); if (visto(b, "segura") && d < 30 && cerca && h) vio(b, "vuelve"); },
      revision: [
        { t: "El servo sigue al potenciómetro de la otra placa", ve: (b) => visto(b, "baja", "alta") },
        { t: "Se confirma el 95 % de los paquetes, o más", ve: (b) => visto(b, "conf"), d: (b) => (b.parte("n1").s.hist ? `${coma(b.parte("n1").s.tasa * 100)} %` : "") },
        { t: "Al alejarla se pierde el enlace, y el servo va a la posición segura", ve: (b) => visto(b, "segura") },
        { t: "Al volver, retoma solo", ve: (b) => visto(b, "vuelve") },
      ],
      guion(b) { b.mover("p1", 0.2); b.avanzar(1100); b.mover("p1", 0.9); b.avanzar(1100); b.mover("a1", 160); b.avanzar(1300); b.mover("a1", 5); b.avanzar(900); },
      onda: { titulo: "Alimentación de la radio al transmitir", ventana: 0.008, rango: [2, 3.6], u: "V", disparo: { nivel: 2.95, flanco: -1, antes: 0.15 }, canales: [{ t: "VCC del emisor", v: (b) => (b.v("n1.VCC", "n1.GND") ?? 0) }], marcas: [{ y: 2.45, t: "mínimo para que salga bien" }] },
      ideas: [
        "La radio confirma cada paquete sola. Si no llega la confirmación, insiste. write() devuelve false recién cuando se le acaban los intentos.",
        "Al transmitir a máxima potencia, la corriente sube de golpe durante medio milisegundo. El condensador la entrega de cerca. Sin él, la tensión cae y el paquete sale dañado.",
        "Las dos placas tienen que coincidir en canal, velocidad y dirección. Con una sola diferencia no se oyen, y no aparece ningún error.",
        "Más lento llega más lejos. A 250 kbps el receptor entiende señales diez veces más débiles que a 2 Mbps.",
        "Decide siempre qué hace el equipo cuando nadie le habla. Un portón o un auto que sigue con la última orden es un peligro.",
        "Qué canales y qué potencia se pueden usar en Chile se confirma en la norma vigente de SUBTEL.",
      ],
      prueba: [
        { t: "Quita el condensador del emisor y mira la caída de tensión en el osciloscopio.", hace: (b) => { b.quitarParte("c1"); } },
        { t: "Enciende un WiFi en el mismo canal. Suben los reintentos, pero casi todo llega igual.", hace: (b) => { b.parte("a1").o.wifi = true; } },
        { t: "Cambia el canal solo en el emisor. Quedan incomunicados.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("setChannel(76)", "setChannel(40)")); } },
      ],
    },
    {
      n: 46, id: "i2c-dos", t: "Dos Arduinos por I2C", placa: 400,
      o: "Haz que un Arduino le pida datos a otro, y mira cada bit de la conversación.",
      partes: [["u1", "uno", { rotulo: "Maestro" }], ["u2", "uno", { rotulo: "Esclavo" }], ["k1", "ds3231", { fecha: "2026-12-28T10:00:00Z" }], ["r1", "resistencia", { ohm: 4700 }], ["r2", "resistencia", { ohm: 4700 }], ["p1", "potenciometro", { ohm: 10e3, pos: 0.4, rotulo: "Sensor del esclavo" }], ["d1", "led", { color: "azul" }], ["r3", "resistencia", { ohm: 220 }]],
      montaje: { r1: "b10 B+8", r2: "b15 B+12", p1: "c20", d1: "d27 d28", r3: "a28 B-23" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["u2.GND", "B-2", "negro"], ["u1.A4", "a10", "verde"], ["u2.A4", "c10", "verde"], ["u1.A5", "a15", "amarillo"], ["u2.A5", "c15", "amarillo"], ["a20", "B-16", "negro"], ["u2.A0", "a22", "naranjo"], ["u2.5V", "a24", "rojo"], ["u2.9", "a27", "azul"]],
      sketches: {
        u1: `// Maestro: pide la lectura del esclavo 8 y le manda el brillo de su LED
#include <Wire.h>

const byte ESCLAVO = 8;
int lectura = 0;
byte error = 0;

void setup() {
  Wire.begin();                          // sin dirección: maestro
  Serial.begin(9600);
  delay(100);                            // el esclavo también está partiendo
}

void loop() {
  if (Wire.requestFrom(ESCLAVO, 2) == 2) {   // un int viaja en dos bytes
    byte alto = Wire.read();
    byte bajo = Wire.read();
    lectura = alto << 8 | bajo;
  }

  Wire.beginTransmission(ESCLAVO);
  Wire.write(255 - lectura / 4);         // al revés: más lectura, menos luz
  error = Wire.endTransmission();
  if (error == 2) Serial.println("Nadie contesta en esa dirección");
  else if (error != 0) Serial.println("El bus no responde");
  delay(100);
}
`,
        u2: `// Esclavo en la dirección 8: entrega una lectura y recibe el brillo
#include <Wire.h>

const int LED = 9;
volatile int lectura = 0;
volatile byte brillo = 0;

void alPedir() {                         // el maestro quiere datos
  Wire.write(highByte(lectura));         // primero el alto, como acordaron
  Wire.write(lowByte(lectura));
}

void alRecibir(int cuantos) {            // el maestro mandó algo
  if (Wire.available()) brillo = Wire.read();
}

void setup() {
  pinMode(LED, OUTPUT);
  Wire.begin(8);                         // con dirección: esclavo
  Wire.onRequest(alPedir);
  Wire.onReceive(alRecibir);
}

void loop() {
  int v = analogRead(A0);
  noInterrupts();                        // que nadie lea el int a medio cambiar
  lectura = v;
  interrupts();
  analogWrite(LED, brillo);
  delay(5);
}
`,
      },
      trama: {
        titulo: "Lo que viaja por SDA",
        de(b) {
          const l = (micro(b).tramas || []).slice(-2); if (!l.length) return null; const bits = (v, n = 8) => v.toString(2).padStart(n, "0"), x = (v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`; l.sort((p, q) => Number(Boolean(q.lee)) - Number(Boolean(p.lee)));
          return { bloques: l.flatMap((q) => [{ t: "Inicio", d: "SDA baja con SCL alto", k: "marca" }, { t: x(q.dir), d: `dirección, ${q.lee ? "leer" : "escribir"}`, k: "dir", bits: `${bits(q.dir, 7)} ${q.lee ? 1 : 0}` }, q.ack ? { t: "ACK", d: q.varios ? "contestan dos" : "el esclavo contesta", k: q.varios ? "error" : "ack", bits: "0" } : { t: "NACK", d: "nadie contesta", k: "error", bits: "1" }, ...(q.ack ? q.datos.flatMap((v, i) => [{ t: x(v), d: q.lee ? (i ? "byte bajo" : "byte alto") : "brillo", bits: bits(v) }, { t: q.lee && i === q.datos.length - 1 ? "NACK" : "ACK", d: q.lee ? (i === q.datos.length - 1 ? "el maestro: no más" : "el maestro recibió") : "el esclavo recibió", k: "ack", bits: q.lee && i === q.datos.length - 1 ? "1" : "0" }]) : []), { t: "Parada", d: "SDA sube con SCL alto", k: "marca" }]), nota: l[0].lee && l[0].ack && l[0].datos.length === 2 ? `${x(l[0].datos[0])} · 256 + ${x(l[0].datos[1])} = ${l[0].datos[0] * 256 + l[0].datos[1]}` : "" };
        },
      },
      dato: (b) => `El esclavo mide ${coma(b.parte("p1").o.pos * 1023)} y el maestro tiene ${micro(b).ver("lectura") ?? 0}. Último resultado: ${["bien", "", "nadie contestó", "", "el bus no funciona"][micro(b).ver("error") || 0]}`,
      mide(b) { const m = micro(b), pos = b.parte("p1").o.pos, l = m.ver("lectura"), i = b.parte("d1").s.medio || 0, on = corre(b, "u2"); if (!corre(b)) return; if (on && Math.abs(l - pos * 1023) < 5 && m.ver("error") === 0) { if (pos < 0.2 && l > 40 && i > 0.005) anota(b, "baja"); if (pos > 0.8 && i < 0.003) anota(b, "alta"); if (anotado(b, "ausente")) anota(b, "vuelve"); } if (!on && m.ver("error") === 2) anota(b, "ausente"); },
      revision: [
        { t: "El maestro recibe entera la lectura del esclavo, un int de dos bytes", ve: (b) => anotado(b, "baja", "alta"), d: (b) => String(micro(b).ver("lectura") ?? "") },
        { t: "El LED del esclavo obedece el brillo que manda el maestro", ve: (b) => anotado(b, "baja", "alta") },
        { t: "Si el esclavo se apaga, el maestro lo sabe: error 2", ve: (b) => anotado(b, "ausente") },
        { t: "Al volver, siguen conversando", ve: (b) => anotado(b, "vuelve") },
      ],
      guion(b) { b.mover("p1", 0.08); b.avanzar(900); b.mover("p1", 0.95); b.avanzar(900); b.mover("u2", true); b.avanzar(500); b.mover("u2", false); b.avanzar(800); },
      ideas: [
        "En el bus manda el maestro. Pone el reloj, dice a quién le habla y si quiere leer o escribir. El esclavo solo contesta.",
        "Nadie empuja las líneas hacia arriba: las placas solo las bajan. Subirlas es tarea de las resistencias de 4,7 kΩ. Por eso puede haber muchos equipos en los mismos dos cables.",
        "Después de cada byte, quien recibe baja SDA un instante. Es el ACK. Si nadie la baja, no hay nadie en esa dirección.",
        "Un int tiene dos bytes y el bus lleva de a uno. Las dos placas deben acordar cuál va primero; si no, 300 se lee como 11265.",
        "Las tierras van unidas. Sin esa referencia común, un nivel bajo de una placa no es bajo para la otra.",
      ],
      prueba: [
        { t: "Quita las dos resistencias de 4,7 kΩ. Las líneas suben muy lento y el bus falla.", hace: (b) => { b.quitarParte("r1"); b.quitarParte("r2"); } },
        { t: "Cambia el orden de los bytes en el esclavo. El número llega, pero sin sentido.", hace: (b) => { micro(b, "u2").cargar(b.sketch("u2").replace("Wire.write(highByte(lectura));         // primero el alto, como acordaron\n  Wire.write(lowByte(lectura));", "Wire.write(lowByte(lectura));\n  Wire.write(highByte(lectura));")); } },
        { t: "Pon al esclavo en 0x68 y conecta también el reloj, que usa esa dirección. Contestan los dos y los datos se mezclan.", hace: (b) => { [["k1.VCC", "B+3", "rojo"], ["k1.GND", "B-3", "negro"], ["k1.SDA", "d10", "verde"], ["k1.SCL", "d15", "amarillo"]].forEach((w) => b.unir(...w)); micro(b).cargar(b.sketch("u1").replace("ESCLAVO = 8", "ESCLAVO = 0x68")); micro(b, "u2").cargar(b.sketch("u2").replace("Wire.begin(8)", "Wire.begin(0x68)")); } },
      ],
    },
    {
      n: 47, id: "rs485", t: "Bus RS-485", placa: 400,
      o: "Comunica tres equipos por medio kilómetro de cable, con un motor metiendo ruido al lado.",
      partes: [["u1", "uno", { rotulo: "Maestro" }], ["u2", "uno", { rotulo: "Equipo 1" }], ["u3", "uno", { rotulo: "Equipo 2" }], ["x1", "max485", {}], ["x2", "max485", {}], ["x3", "max485", {}], ["c1", "linea", { largo: 500, ruido: true }], ["r1", "resistencia", { ohm: 120 }], ["r2", "resistencia", { ohm: 120 }], ["d1", "led", { color: "verde" }], ["r3", "resistencia", { ohm: 220 }], ["d2", "led", { color: "amarillo" }], ["r4", "resistencia", { ohm: 220 }]],
      montaje: { r1: "g3 g7", r2: "g24 g28", d1: "d13 d14", r3: "a14 B-11", d2: "d19 d20", r4: "a20 B-16" },
      cables: [
        ...[["u1", "x1"], ["u2", "x2"], ["u3", "x3"]].flatMap(([u, x], i) => [[`${u}.5V`, `${x}.VCC`, "rojo"], [`${u}.GND`, `${x}.GND`, "negro"], [`${x}.RO`, `${u}.0`, "verde"], [`${x}.DI`, `${u}.1`, "azul"], [`${x}.DE`, `${u}.2`, "amarillo"], [`${x}.RE`, `${x}.DE`, "amarillo"], [`${x}.A`, `c1.A${i + 1}`, "amarillo"], [`${x}.B`, `c1.B${i + 1}`, "violeta"], [`${u}.GND2`, `B-${i + 1}`, "negro"]]),
        ["c1.A1", "j3", "amarillo"], ["c1.B1", "j7", "violeta"], ["c1.A3", "j24", "amarillo"], ["c1.B3", "j28", "violeta"], ["u2.7", "a13", "verde"], ["u3.7", "a19", "naranjo"],
      ],
      sketches: { u1: `// Maestro: manda una orden a cada equipo y espera su respuesta
// Trama: dos puntos, dirección, orden, dato, suma en hexadecimal y salto de línea
const int DE = 2;                        // alto: habla; bajo: escucha
char recibida[8], ultima[8];
unsigned int buenas = 0, malas = 0;
byte vuelta = 0;
${RS485_COMUN}
void setup() {
  pinMode(DE, OUTPUT);
  Serial.begin(57600);
}

void loop() {
  char dir = vuelta % 2 ? '2' : '1';
  char dato = (vuelta / 8) % 2 ? '1' : '0';    // cambia cada tanto
  mandar(dir, 'L', dato);
  bool bien = recibir(recibida, 15) && recibida[1] == '0' && recibida[2] == dir && recibida[3] == dato;
  if (bien) { buenas++; strcpy(ultima, recibida); }
  else malas++;
  vuelta++;
  delay(60);
}
`, u2: RS485_ESCLAVO(1), u3: RS485_ESCLAVO(2) },
      acciones: [{ t: "Encender o apagar el motor vecino", dice: "Cambió el ruido junto al cable.", hace: (b) => { const { o } = b.parte("c1"); o.ruido = !o.ruido; } }],
      trama: { titulo: "Última respuesta que llegó bien al maestro", de(b) { const t = micro(b).ver("ultima"); if (!t || !t[0]) return null; const c = Array.from(t, (v) => String.fromCharCode(v)), x = (v) => (v & 255).toString(2).padStart(8, "0"), s = (t[0] + t[1] + t[2] + t[3]) & 255; return { bloques: [{ t: ":", d: "inicio", k: "marca", bits: x(t[0]) }, { t: c[1], d: "para el maestro", k: "dir", bits: x(t[1]) }, { t: c[2], d: "la manda el equipo", bits: x(t[2]) }, { t: c[3], d: "dato", bits: x(t[3]) }, { t: c[4] + c[5], d: "suma", k: "ack", bits: `${x(t[4])} ${x(t[5])}` }, { t: "\\n", d: "fin", k: "marca", bits: x(t[6]) }], nota: `${t[0]} + ${t[1]} + ${t[2]} + ${t[3]} = ${t[0] + t[1] + t[2] + t[3]}, que en 8 bits es 0x${s.toString(16).toUpperCase().padStart(2, "0")}` }; } },
      dato(b) { const m = micro(b), a = m.ver("buenas") || 0, z = m.ver("malas") || 0; return a + z ? `Llegaron bien ${coma(a)} de ${coma(a + z)} respuestas. En las últimas, ${coma((b.tasa485 ?? 0) * 100)} %` : ""; },
      mide(b) { const m = micro(b), n = (m.ver("buenas") || 0) + (m.ver("malas") || 0), c = b.parte("c1"), on = [b.i("d1") > 0.004, b.i("d2") > 0.004]; if (!corre(b)) return; if (b.n485T !== m.t0 + b.version) { b.n485T = m.t0 + b.version; b.h485 = []; b.n485 = n; b.g485 = m.ver("buenas") || 0; b.lista485 = [0, 0]; } if (n !== b.n485) { b.h485.push(m.ver("buenas") - b.g485); b.g485 = m.ver("buenas"); b.n485 = n; if (b.h485.length > 40) b.h485.shift(); b.tasa485 = b.h485.reduce((x, y) => x + y, 0) / b.h485.length; if (b.h485.length >= 36 && b.tasa485 >= 0.97 && c.o.ruido && c.o.largo >= 500) vio(b, "tasa"); } on.forEach((v, i) => { if (v) vio(b, `si${i}`); else if (visto(b, `si${i}`)) vio(b, `no${i}`); }); if (n > 20 && b.t - (c.s.choque || -9) > 0.8) vio(b, "orden"); },
      revision: [
        { t: "El LED de cada equipo obedece al maestro", ve: (b) => visto(b, "si0", "no0", "si1", "no1") },
        { t: "Con 500 m y el motor encendido, llega bien el 97 % o más", ve: (b) => visto(b, "tasa"), d: (b) => (b.tasa485 !== undefined ? `${coma(b.tasa485 * 100)} %` : "") },
        { t: "Hay 120 Ω en cada extremo, y nada al medio", ok: (b) => { const f = b.parte("c1").fin; return Boolean(f && entre(f[0], 100, 140) && entre(f[2], 100, 140) && f[1] > 1e4); } },
        { t: "Nunca hablan dos equipos a la vez", ve: (b) => visto(b, "orden") },
      ],
      guion(b) { b.avanzar(3200); },
      onda: { titulo: "Osciloscopio en el extremo lejano", ventana: 0.0004, rango: [-4, 9], u: "V", disparo: { nivel: 1.5, flanco: -1, canal: 2, antes: 0.08 }, canales: [{ t: "Hilo A", v: (b) => { const c = b.parte("c1"); return c.c.hilo(c, b, 2, 1); } }, { t: "Hilo B", v: (b) => { const c = b.parte("c1"); return c.c.hilo(c, b, 2, -1); } }, { t: "A − B", v: (b) => { const c = b.parte("c1"); return c.c.hilo(c, b, 2, 1) - c.c.hilo(c, b, 2, -1); } }], marcas: [{ y: 0.2, t: "sobre 0,2 V es un 1" }] },
      ideas: [
        "Los dos hilos van trenzados, así que el motor les mete casi el mismo ruido. El receptor resta A menos B, y lo que es igual en los dos desaparece.",
        "Un pulso viaja por el cable a unos 5 ns por metro. En una punta abierta rebota y vuelve. Con 500 m, ese eco llega justo cuando el receptor mira el bit. La resistencia de 120 Ω, igual a la del cable, absorbe la onda.",
        "Van solo dos, una en cada extremo. Una tercera carga de más al transmisor y baja la señal.",
        "El bus es una línea que pasa por cada equipo. En estrella, cada brazo es una punta abierta con su propio eco.",
        "Solo uno habla a la vez. DE toma el bus y lo suelta; hay que soltarlo cuando salió el último bit, no antes. Eso hace flush().",
        "La suma de verificación permite descartar una trama dañada. En la industria, Modbus RTU usa la misma idea con un CRC de 16 bits.",
        "Con el bus libre, un MAX485 real necesita además resistencias de polarización para no leer basura. Aquí se suponen puestas.",
      ],
      prueba: [
        { t: "Quita las dos resistencias de 120 Ω. Aparecen errores.", hace: (b) => { b.quitarParte("r1"); b.quitarParte("r2"); } },
        { t: "Borra Serial.flush() en los equipos. Sueltan el bus antes de tiempo y cortan la respuesta.", hace: (b) => { ["u2", "u3"].forEach((u) => micro(b, u).cargar(b.sketch(u).replace("  Serial.flush();                // espera a que salga el último bit\n", ""))); } },
        { t: "Cruza A y B en el equipo 2. Lee todo al revés y no entiende nada.", hace: (b) => { ["x3.A", "x3.B"].forEach((k) => b.quitarCable(b.cables.find((w) => w.a === k))); return b.unir("x3.A", "c1.B3", "violeta") || b.unir("x3.B", "c1.A3", "amarillo"); } },
      ],
    },
    {
      n: 48, id: "lora", t: "Telemetría LoRa", placa: 400,
      o: "Manda una temperatura a varios kilómetros, y cambia velocidad por alcance.",
      partes: [["u1", "uno", { rotulo: "Estación" }], ["u2", "uno", { rotulo: "Base" }], ["g1", "mapa", { dist: 5 }], ["n1", "nivel", {}], ["n2", "nivel", {}], ["x1", "sx1278", { rotulo: "Antena de la estación" }], ["x2", "sx1278", { fija: true }], ["q1", "termo", { modelo: "TMP36" }], ["w1", "oled", { dir: 0x3c }]],
      montaje: { q1: "d6", w1: "f19" }, controles: ["temp"], ambiente: { temp: 12 }, ritmos: [1, 4],
      cables: [
        ...[["u1", "n1", "x1", 1], ["u2", "n2", "x2", 2]].flatMap(([u, n, x]) => [[`${u}.5V`, `${n}.HV`, "rojo"], [`${u}.3V3`, `${n}.LV`, "naranjo"], [`${u}.GND`, `${n}.GND`, "negro"], [`${n}.LV`, `${x}.VCC`, "naranjo"], [`${u}.GND2`, `${x}.GND`, "negro"], [`${u}.10`, `${n}.H1`, "blanco"], [`${u}.13`, `${n}.H2`, "amarillo"], [`${u}.11`, `${n}.H3`, "azul"], [`${u}.9`, `${n}.H4`, "verde"], [`${n}.L1`, `${x}.NSS`, "blanco"], [`${n}.L2`, `${x}.SCK`, "amarillo"], [`${n}.L3`, `${x}.MOSI`, "azul"], [`${n}.L4`, `${x}.RST`, "verde"], [`${x}.MISO`, `${u}.12`, "violeta"]]),
        ["n1.HV", "a6", "rojo"], ["u1.A0", "a7", "naranjo"], ["u1.GND3", "a8", "negro"], ["u2.GND3", "j19", "negro"], ["n2.HV", "j20", "rojo"], ["u2.SCL", "j21", "amarillo"], ["u2.SDA", "j22", "verde"],
      ],
      sketches: { u1: LORA_ESTACION, u2: LORA_BASE },
      acciones: [
        { t: "Subir el factor de dispersión en las dos placas", hace: (b) => { const f = Number((/FACTOR = (\d+)/.exec(micro(b).codigo) || [])[1]) || 7, n = f >= 12 ? 7 : f + 1; factor(b, n); return { dice: `Las dos placas usan ahora el factor ${n}.` }; } },
        { t: "Poner o quitar un cerro entre medio", dice: "Cambió el camino de la señal.", hace: (b) => { const { o } = b.parte("g1"); o.cerro = !o.cerro; } },
      ],
      dato(b) { const p = b.parte("x1"), c = p.s.cfg; if (!c) return ""; const e = p.c.enlace(p, b), m = e.snr - p.c.MINIMA[c.sf]; return `Factor ${c.sf}: cada mensaje pasa ${p.s.aire ? cifra(p.s.aire, "s", 3) : "—"} en el aire. A ${coma(b.parte("g1").o.dist, 1)} km ${m > 0 ? `sobran ${coma(m, 1)} dB` : `faltan ${coma(-m, 1)} dB`}. Perdidos: ${micro(b, "u2").ver("perdidos") ?? 0}`; },
      mide(b) {
        const u = micro(b, "u2"), x = b.parte("x1"), y = b.parte("x2"), g = b.parte("g1").o, s = b.parte("w1").s, c = y.s.cfg; if (!x.m || !y.m) return; if (!b.lora || b.lora.v !== b.version) b.lora = { v: b.version }; const L = b.lora, llega = y.s.ultimo !== undefined && b.t - y.s.ultimo < 0.3;
        sostiene(b, "nivel", x.m.alta > 2.8 && x.m.alta < 3.8 && y.m.alta > 2.8 && y.m.alta < 3.8, 0.5); if (llega && Math.abs(u.ver("grados") - b.ambiente.temp) < 0.9 && s.on && s.px.some(Boolean)) L.llega = true; if (u.ver("perdidos") > 0 && llega) L.perdidos = true; const lejos = g.dist >= 12 && g.cerro; if (lejos && c && c.sf <= 8 && x.s.mandados > (L.n ?? 1e9) + 1 && !llega) L.sin = true; if (!lejos || llega) L.n = x.s.mandados; if (L.sin && lejos && llega && c.sf >= 9) L.vuelve = true;
      },
      revision: [
        { t: "La temperatura de la estación aparece en la pantalla de la base", ve: (b) => Boolean(b.lora && b.lora.llega), d: (b) => { const v = micro(b, "u2").ver("grados"); return v ? `${coma(v, 1)} °C` : ""; } },
        { t: "Las entradas de las dos radios reciben 3,3 V, no 5", ve: (b) => visto(b, "nivel"), d: (b) => (b.parte("x1").m ? volts(b.parte("x1").m.alta || 0) : "") },
        { t: "El contador muestra los mensajes perdidos", ve: (b) => Boolean(b.lora && b.lora.perdidos) },
        { t: "A más de 12 km y con un cerro, subir el factor recupera el enlace", ve: (b) => Boolean(b.lora && b.lora.vuelve) },
      ],
      guion(b) { const g = b.parte("g1").o; b.avanzar(1500); g.dist = 15; g.cerro = true; b.avanzar(2600); g.dist = 5; g.cerro = false; b.avanzar(1500); g.dist = 15; g.cerro = true; b.avanzar(3300); factor(b, 10); b.avanzar(2600); },
      ideas: [
        "LoRa no manda ceros y unos con una portadora fija: cada símbolo es un barrido de frecuencia. El receptor lo reconoce aunque llegue por debajo del ruido.",
        "El factor de dispersión va de 7 a 12. Cada punto más dobla el largo del símbolo: aguanta unos 2,5 dB más de pérdida y demora casi el doble en el aire.",
        "Más tiempo en el aire gasta más batería y ocupa el canal. Por eso los mensajes son cortos: quién soy, qué número de mensaje es, y el dato.",
        "El número de mensaje permite saber cuántos se perdieron, sin que nadie tenga que contestar.",
        "El SX1278 trabaja a 3,3 V y no tolera 5 V en sus entradas. Va un adaptador de nivel en cada línea que sale del Uno.",
        "Nunca transmitas sin antena. La potencia rebota y quema la salida.",
        "La banda, la potencia y el tiempo de uso permitidos en Chile se confirman en la norma vigente de SUBTEL. Aquí no se citan.",
      ],
      prueba: [
        { t: "Conecta NSS directo al pin 10, sin adaptador. La radio se daña.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "n1.L1")); return b.unir("u1.10", "x1.NSS", "blanco"); } },
        { t: "Quita la antena de la estación y deja que transmita.", hace: (b) => { b.parte("x1").o.sinAntena = true; } },
        { t: "Sube el factor en una sola placa. Dejan de oírse.", hace: (b) => { b.avanzar(100); micro(b).cargar(micro(b).codigo.replace(/FACTOR = \d+/, "FACTOR = 9")); } },
      ],
    },
    {
      n: 49, id: "one-wire", t: "Red 1-Wire", placa: 400,
      o: "Lee varios termómetros por un solo hilo, sin detener el programa.",
      partes: [["u1", "uno", {}], ["q1", "ds18b20", { n: 1, t: 4, rotulo: "Nevera" }], ["q2", "ds18b20", { n: 2, t: 21, rotulo: "Pieza" }], ["q3", "ds18b20", { n: 3, t: -2.5, rotulo: "Patio" }], ["q4", "ds18b20", { n: 4, t: 62, rotulo: "Tablero" }], ["q5", "ds18b20", { n: 5, t: 35, rotulo: "Uno nuevo" }], ["r1", "resistencia", { ohm: 4700 }]],
      montaje: { q1: "d3", q2: "d8", q3: "d14", q4: "d20", q5: "d26", r1: "h9 h15" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a3", "B-2", "negro"], ["a5", "B+4", "rojo"], ["a8", "B-6", "negro"], ["a10", "B+8", "rojo"], ["a14", "B-11", "negro"], ["a16", "B+13", "rojo"], ["a20", "B-16", "negro"], ["a22", "B+18", "rojo"], ["a26", "B-21", "negro"], ["a28", "B+23", "rojo"], ["u1.2", "b4", "amarillo"], ["c4", "b9", "amarillo"], ["c9", "b15", "amarillo"], ["c15", "b21", "amarillo"], ["c21", "b27", "amarillo"], ["e9", "f9", "amarillo"], ["B+25", "j15", "rojo"]],
      inicio: UNHILO_LISTA, sketch: UNHILO,
      dato(b) { const g = micro(b).ver("grados"); return g ? `Encontrados: ${micro(b).ver("encontrados") ?? 0}. ${["Nevera", "Pieza", "Patio", "Tablero"].map((n, i) => `${n} ${Number.isNaN(g[i]) ? "—" : `${coma(g[i], 1)} °C`}`).join(", ")}` : ""; },
      mide(b) { const m = micro(b), g = m.ver("grados"), q = ["q1", "q2", "q3", "q4"].map((k) => b.parte(k)), led = m.pines[13].nivel; if (!corre(b)) return; if (led !== b.ledOW) { b.ledOW = led; const d = b.t - (b.ledT || 0); b.ledT = b.t; b.ledN = d < 0.29 ? (b.ledN || 0) + 1 : 0; } if (b.t - (b.ledT || 0) > 0.29) b.ledN = 0; if (!g) return; sostiene(b, "cuatro", q.every((p, i) => Math.abs(g[i] - p.o.t) < 0.1), 0.3); if (b.ledN > 8) vio(b, "sigue"); if (m.ver("encontrados") === 5 && /desconocido/.test(m.monitor.texto) && visto(b, "cuatro")) vio(b, "nuevo"); if ((m.ver("malas") || 0) === 0 && (m.ver("buenas") || 0) >= 8) vio(b, "crc"); },
      revision: [
        { t: "Los cuatro sensores dan su temperatura, cada uno con su nombre", ve: (b) => visto(b, "cuatro") },
        { t: "El LED de la placa parpadea parejo: el programa nunca se detiene", ve: (b) => visto(b, "sigue") },
        { t: "Todas las lecturas pasan la verificación CRC", ve: (b) => visto(b, "crc"), d: (b) => (micro(b).ver("buenas") !== undefined ? `${micro(b).ver("buenas")} buenas, ${micro(b).ver("malas")} malas` : "") },
        { t: "Un quinto sensor aparece como desconocido, y no cambia los otros nombres", ve: (b) => visto(b, "nuevo") },
      ],
      guion(b) { b.avanzar(3600); },
      ideas: [
        "Cada DS18B20 sale de fábrica con un número único de 64 bits. El Arduino llama por número, y contesta solo ese.",
        "El orden en que aparecen depende de los números, no de dónde los pusiste. Si le pones nombre al «primero» y agregas otro sensor, los nombres se corren. Por eso el nombre va con el número.",
        "El hilo descansa en alto gracias a una sola resistencia de 4,7 kΩ. Todos hablan bajándolo por turnos. Sin ella no contesta ninguno.",
        "Medir con 12 bits demora 750 ms. Se pide la medición a todos juntos, el programa sigue en lo suyo, y vuelve después a buscar los datos.",
        "Recién encendido, el sensor guarda 85 °C. Si ves un 85 exacto, leíste antes de medir.",
        "El último byte es una verificación, el CRC. Con cables largos y ruido, permite descartar una lectura dañada.",
      ],
      prueba: [
        { t: "Quita la resistencia de 4,7 kΩ. No aparece ningún sensor.", hace: (b) => { b.quitarParte("r1"); micro(b).reiniciar(); } },
        { t: "Lee sin elegir a uno, con skip(). Contestan todos juntos y el CRC no calza.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  bus.select(id);\n", "  bus.skip();\n")); } },
        { t: "Lee de inmediato, sin esperar los 750 ms. La primera lectura es 85 °C.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("ESPERA = 760", "ESPERA = 0")); } },
      ],
    },
    {
      n: 50, id: "atmega-solo", t: "ATmega328P en protoboard", placa: 400,
      o: "Arma tu propio Arduino: el integrado solo, con su cristal y su bootloader.",
      partes: [["u1", "uno", { rotulo: "Uno programador" }], ["a1", "usbserie", {}], ["u2", "atmega", { rotulo: "Tu integrado" }], ["y1", "cristal", {}], ["c1", "ceramico", { f: 22e-12 }], ["c2", "ceramico", { f: 22e-12 }], ["c3", "ceramico", { f: 100e-9 }], ["c4", "ceramico", { f: 100e-9 }], ["c5", "ceramico", { f: 100e-9 }], ["r1", "resistencia", { ohm: 10e3 }], ["d1", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }]],
      montaje: { u2: "e8", c3: "d14 d15", y1: "c16 c17", c1: "a16 B-13", c2: "a17 B-14", c4: "h14 h16", r1: "b8 B+6", c5: "c4 c8", d1: "d25 d26", r2: "b26 B-21" },
      cables: [["a1.VCC", "B+1", "rojo"], ["a1.GND", "B-1", "negro"], ["a14", "B+11", "rojo"], ["a15", "B-12", "negro"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["A+13", "j16", "rojo"], ["A-11", "j14", "negro"], ["a1.DTR", "a4", "blanco"], ["a1.TXD", "a9", "verde"], ["a1.RXD", "a10", "azul"], ["b21", "a25", "amarillo"], ["u1.GND", "B-2", "negro"], ["u1.10", "a8", "blanco"], ["u1.11", "j19", "azul"], ["u1.12", "j18", "violeta"], ["u1.13", "j17", "amarillo"]],
      sketches: {
        u1: `// El Uno hace de programador. En el IDE se carga desde
// Archivo > Ejemplos > 11.ArduinoISP, tal como viene.
// Aquí basta con esta versión corta: el simulador pone el resto.
bool programador = true;

void setup() {
  Serial.begin(19200);            // habla con el computador
}

void loop() {
}
`,
        u2: `// Blink, ahora en tu propio integrado: el pin 8 es la pata 14
const int LED = 8;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  digitalWrite(LED, HIGH);
  delay(500);
  digitalWrite(LED, LOW);
  delay(500);
}
`,
      },
      acciones: [
        { t: "Grabar el bootloader con el Uno", hace: (b) => { const p = b.parte("u2"); if (b.sucio) b.avanzar(20); const m = p.c.grabar(p, b); return { dice: m || "Listo: fusibles para cristal de 16 MHz y bootloader grabados." }; } },
        { t: "Cargar el programa por el adaptador", hace: (b) => { const p = b.parte("u2"); if (b.sucio) b.avanzar(20); p.micro.cargar(p.micro.codigo); return { dice: p.s.motivo || (p.micro.error ? "El programa tiene un error." : "Programa cargado en el integrado.") }; } },
      ],
      dato(b) { const p = b.parte("u2"); if (!p.m) return "El integrado viene de fábrica: sin programa, y con su reloj interno a 1 MHz"; return p.o.cargado ? `${p.micro.encendida ? "El integrado corre tu programa" : "El integrado está detenido"}. RESET tiene ${volts(b.v("u2.1", "u2.8") ?? 0)}` : p.o.boot ? "Tiene bootloader. Falta cargarle el programa" : "Sin bootloader todavía"; },
      mide(b) { const p = b.parte("u2"), on = b.i("d1") > 0.004; if (!p.m) return; if (on !== b.onAt) { b.onAt = on; const d = b.t - (b.atT || 0); b.atT = b.t; b.atN = p.o.cargado && entre(d, 0.49, 0.51) ? (b.atN || 0) + 1 : 0; if (b.atN >= 3 && b.micros[0].pines.every((q) => q.modo !== 1)) vio(b, "blink"); } },
      revision: [
        { t: "Alimentación completa: VCC, AVCC y las dos patas de tierra", ok: (b) => { const p = b.parte("u2"), r = (k) => b.red(b.dePata(p, k)); return Boolean(p.puesta && p.m && p.m.v > 4.5 && r("7") === r("20") && r("8") === r("22")); }, d: (b) => (b.parte("u2").m ? volts(b.parte("u2").m.v) : "") },
        { t: "100 nF junto a cada alimentación, y 22 pF en cada pata del cristal", ok: (b) => { const p = b.parte("u2"), { c } = p, c100 = (o) => o.f > 5e-8, c22 = (o) => o.f < 1e-10; return p.puesta && c.entre(b, p, "ceramico", "7", "8", c100) && c.entre(b, p, "ceramico", "20", "22", c100) && c.entre(b, p, "ceramico", "9", "8", c22) && c.entre(b, p, "ceramico", "10", "8", c22) && b.parte("c3").agujeros && b.parte("c4").agujeros && ["c3", "c4"].every((k) => b.parte(k).o.f > 5e-8); } },
        { t: "Bootloader grabado, usando el Uno como programador", ok: (b) => Boolean(b.parte("u2").o.boot) },
        { t: "Programa cargado por el adaptador, sin apretar nada", ok: (b) => Boolean(b.parte("u2").o.cargado) },
        { t: "El LED parpadea cada medio segundo, y lo mueve el integrado solo", ve: (b) => visto(b, "blink") },
      ],
      guion(b) { b.avanzar(100); this.acciones[0].hace(b); this.acciones[1].hace(b); b.avanzar(2700); },
      ideas: [
        "Un Arduino Uno es este integrado, con un cristal, una alimentación y un adaptador USB. Aquí armas lo mismo por partes.",
        "Los fusibles son ajustes que se graban aparte del programa. Eligen de dónde sale el reloj y si parte en el bootloader. Mal puestos, el integrado queda pidiendo un reloj que no existe.",
        "El bootloader es un programa chico que espera otro programa por el puerto serie. Se graba una sola vez, con un programador.",
        "Al abrir el puerto, DTR baja. El condensador de 100 nF convierte ese cambio en un pulso corto en RESET, y el integrado se reinicia justo para recibir el programa.",
        "Las patas no se llaman como los pines: el pin 8 de Arduino es la pata 14, y la pata 8 es tierra. Toca una pata del dibujo para ver su nombre.",
        "Cada alimentación lleva su condensador de 100 nF bien cerca. Entrega los golpes de corriente que el integrado pide en cada ciclo.",
      ],
      prueba: [
        { t: "Con todo andando, saca el cristal. El LED se detiene y el integrado no arranca.", hace: (b) => { b.avanzar(100); const p = b.parte("u2"); p.c.grabar(p, b); p.micro.cargar(p.micro.codigo); b.avanzar(300); b.quitarParte("y1"); } },
        { t: "Saca la resistencia de 10 kΩ de RESET. Se reinicia solo a cada rato.", hace: (b) => { b.avanzar(100); const p = b.parte("u2"); p.c.grabar(p, b); p.micro.cargar(p.micro.codigo); b.avanzar(300); b.quitarParte("r1"); } },
        { t: "Graba los fusibles sin haber puesto el cristal. El integrado deja de contestar hasta que lo pongas.", hace: (b) => { b.quitarParte("y1"); b.avanzar(100); const p = b.parte("u2"); p.c.grabar(p, b); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica5;
