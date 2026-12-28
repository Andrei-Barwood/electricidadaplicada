/* Laboratorio de electrónica, bloque 5: tiempo, memoria y comunicaciones. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica5 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const DOS = (n) => String(n).padStart(2, "0"), hms = (s) => { const d = new Date(s * 1000); return `${DOS(d.getUTCHours())}:${DOS(d.getUTCMinutes())}:${DOS(d.getUTCSeconds())}`; }, pantalla = (b, id = "l1") => b.parte(id).c.texto(b.parte(id)), reloj = (b, id = "k1") => { const p = b.parte(id); return p.s.base === undefined ? 0 : p.c.hora(p, b); };
  // Lleva el reloj a una hora del día, sin cambiar la fecha
  const poner = (b, h, m, s, id = "k1") => { const p = b.parte(id); if (b.sucio) b.avanzar(1); const dia = Math.floor(p.c.hora(p, b) / 86400) * 86400; p.c.poner(p, b, dia + h * 3600 + m * 60 + s, true); }, toca = (b, id, ms = 70) => { b.mover(id, true); b.avanzar(ms); b.mover(id, false); b.avanzar(ms); };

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
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica5;
