/* Laboratorio de electrónica, bloque 8: IoT, redes y seguridad. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica8 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const cerca = (v, meta, e) => Math.abs(v / meta - 1) <= e, pantalla = (b, id = "l1") => b.parte(id).c.texto(b.parte(id)), json = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };

  const CLAVE71 = "luz-4721", LUCES = `// Cuatro luces desde cualquier navegador de la red
#include <WiFi.h>
#include <WebServer.h>

const char* RED = "Laboratorio";
const char* CLAVE_RED = "arduino123";
const char* CLAVE = "luz-4721";             // la que pide la página para mandar
const int LEDS[4] = {16, 17, 18, 19};
const int BOTON = 23;

WebServer servidor(80);
bool encendido[4] = {false, false, false, false};
bool antes = false;

const char PAGINA[] PROGMEM = R"html(<!DOCTYPE html>
<html lang="es">
<meta name="viewport" content="width=device-width">
<style>
  body { font: 16px sans-serif; margin: 1rem; color: #23232e; }
  #b { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
  button { padding: 1rem; font: inherit; border: 1px solid #999; border-radius: 12px; background: #eee; }
  button.on { background: #ffcf2e; }
  input { font: inherit; width: 8rem; }
</style>
<h1>Luces</h1>
<div id="b"></div>
<p><label>Clave <input id="c" type="password"></label></p>
<p id="m"></p>
<script>
  const b = document.getElementById("b"), c = document.getElementById("c"), m = document.getElementById("m");
  for (let n = 0; n < 4; n++) {
    const x = document.createElement("button");
    x.textContent = "Luz " + (n + 1);
    x.onclick = () => manda(n);
    b.append(x);
  }
  async function pinta(r) {
    const e = await r.json();
    [...b.children].forEach((x, n) => x.classList.toggle("on", e.leds[n] == 1));
  }
  async function manda(n) {
    const r = await fetch("/cambia", { method: "POST", body: new URLSearchParams({ led: n, clave: c.value }) });
    m.textContent = r.ok ? "" : "Esa no es la clave";
    if (r.ok) pinta(r);
  }
  setInterval(() => fetch("/estado").then(pinta).catch(() => { m.textContent = "La placa no contesta"; }), 1000);
</script>
</html>)html";

void cambiar(int n) {
  encendido[n] = !encendido[n];
  digitalWrite(LEDS[n], encendido[n]);
}

void estado() {                             // {"leds":[0,1,0,0]}
  String t = "{\\"leds\\":[";
  for (int i = 0; i < 4; i++) {
    if (i) t += ",";
    t += encendido[i] ? "1" : "0";
  }
  servidor.send(200, "application/json", t + "]}");
}

void pagina() { servidor.send(200, "text/html", PAGINA); }

void cambia() {
  if (servidor.arg("clave") != CLAVE) { servidor.send(403, "text/plain", "Clave incorrecta"); return; }
  int n = servidor.arg("led").toInt();
  if (n < 0 || n > 3) { servidor.send(400, "text/plain", "Ese LED no existe"); return; }
  cambiar(n);
  estado();
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 4; i++) pinMode(LEDS[i], OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
  WiFi.begin(RED, CLAVE_RED);
  while (WiFi.status() != WL_CONNECTED) delay(200);
  Serial.println(WiFi.localIP());
  servidor.on("/", pagina);
  servidor.on("/estado", estado);
  servidor.on("/cambia", HTTP_POST, cambia);
  servidor.begin();
}

void loop() {
  servidor.handleClient();
  bool ahora = digitalRead(BOTON) == LOW;   // el pulsador cambia la primera luz
  if (ahora && !antes) cambiar(0);
  antes = ahora;
  delay(5);
}
`;

  const ESTACION = `// Estación meteorológica que publica por MQTT
#include <WiFi.h>
#include <PubSubClient.h>
#include <Wire.h>
#include <Adafruit_BME280.h>
#include <time.h>

const char* RED = "Laboratorio";
const char* CLAVE_RED = "arduino123";
const char* BROKER = "broker.local";
const String BASE = "patio/estacion1/";     // lugar y equipo; después va la magnitud
const float ALTURA = 520;                   // metros sobre el mar
const int LED = 16;

WiFiClient red;
PubSubClient mqtt(red);
Adafruit_BME280 sensor;
unsigned long ultimo = 0, proximo = 0;
unsigned long espera = 1000;                // entre intentos: 1, 2, 4, 8... hasta 60 s

void publicar(const char* magnitud, float valor, int decimales, const char* unidad) {
  struct tm t;
  char hora[24] = "";
  if (getLocalTime(&t)) strftime(hora, sizeof(hora), "%Y-%m-%dT%H:%M:%S", &t);
  String m = "{\\"valor\\":" + String(valor, decimales) + ",\\"unidad\\":\\"" + unidad + "\\",\\"hora\\":\\"" + hora + "\\"}";
  mqtt.publish((BASE + magnitud).c_str(), m.c_str(), true);           // true: queda retenido
}

void alLlegar(char* tema, byte* dato, unsigned int n) {
  String v;
  for (unsigned int i = 0; i < n; i++) v += (char)dato[i];
  digitalWrite(LED, v == "on");
  mqtt.publish((BASE + "luz").c_str(), v == "on" ? "on" : "off", true);
}

void conectar() {                           // un intento, y si falla espera el doble
  if (WiFi.status() != WL_CONNECTED || millis() < proximo) return;
  if (mqtt.connect("estacion1", (BASE + "estado").c_str(), 1, true, "desconectada")) {
    mqtt.publish((BASE + "estado").c_str(), "conectada", true);
    mqtt.subscribe((BASE + "luz/manda").c_str(), 1);
    espera = 1000;
  } else {
    proximo = millis() + espera + random(500);
    espera = min(espera * 2, 60000UL);
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  Wire.begin();
  if (!sensor.begin(0x76)) Serial.println("No encuentro el BME280");
  WiFi.begin(RED, CLAVE_RED);
  configTime(-4 * 3600, 0, "pool.ntp.org");
  mqtt.setServer(BROKER, 1883);
  mqtt.setCallback(alLlegar);
  mqtt.setKeepAlive(5);                     // el broker la da por perdida a los 7,5 s
}

void loop() {
  if (!mqtt.connected()) conectar();
  mqtt.loop();
  if (mqtt.connected() && millis() - ultimo >= 3000) {
    ultimo = millis();
    float local = sensor.readPressure() / 100;                        // hPa en el lugar
    publicar("temperatura", sensor.readTemperature(), 1, "°C");
    publicar("humedad", sensor.readHumidity(), 0, "%");
    publicar("presion", sensor.seaLevelForAltitude(ALTURA, local), 1, "hPa");
  }
}
`;

  const EPOCA73 = Date.UTC(2026, 6, 1, 16) / 1000, serie73 = (b) => b.parte("k1").c.ventanas(b.parte("k1"), b.ver73 || "temperatura", b.w73 || 60).map(([t, v]) => [12 + (t - EPOCA73) / 3600, v]);
  const REGISTRO = `// Registro de clima que no pierde medidas
#include <WiFi.h>
#include <HTTPClient.h>
#include <Wire.h>
#include <Adafruit_BME280.h>
#include <BH1750.h>
#include <time.h>

const char* RED = "Laboratorio";
const char* CLAVE_RED = "arduino123";
const char* BASE = "http://influx.local:8086/api/v2/write?org=casa&bucket=clima&precision=s";
const char* FICHA = "solo-escritura-patio"; // en un equipo real va en un archivo aparte
const int CADA = 30;                        // segundos entre medidas
const int CABEN = 2880;                     // un día completo sin red
const int LOTE = 60;

struct Medida { unsigned long hora; float t, h, p, l; };
Medida cola[CABEN];
int primera = 0, hay = 0;
unsigned long ultima = 0, intento = 0;
Adafruit_BME280 clima;
BH1750 luz;

void medir(unsigned long ahora) {
  Medida m;
  m.hora = ahora;                           // la hora en que se midió, no en la que se manda
  m.t = clima.readTemperature();
  m.h = clima.readHumidity();
  m.p = clima.readPressure() / 100;
  m.l = luz.readLightLevel();
  if (hay == CABEN) { primera = (primera + 1) % CABEN; hay--; }       // llena: se pierde la más vieja
  cola[(primera + hay) % CABEN] = m;
  hay++;
}

bool mandar() {
  int n = min(hay, LOTE);
  String cuerpo;
  for (int k = 0; k < n; k++) {
    Medida m = cola[(primera + k) % CABEN];
    cuerpo += "clima,lugar=patio temperatura=" + String(m.t, 2) + ",humedad=" + String(m.h, 0);
    cuerpo += ",presion=" + String(m.p, 1) + ",luz=" + String(m.l, 0) + " " + String(m.hora) + "\\n";
  }
  HTTPClient http;
  http.begin(BASE);
  http.addHeader("Authorization", String("Token ") + FICHA);
  int r = http.POST(cuerpo);
  http.end();
  if (r != 204) return false;               // sin confirmación no se borra nada
  primera = (primera + n) % CABEN;
  hay -= n;
  return true;
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  clima.begin(0x76);
  luz.begin();
  WiFi.begin(RED, CLAVE_RED);
  configTime(0, 0, "pool.ntp.org");         // en UTC: sin cambios de horario
}

void loop() {
  unsigned long ahora = time(nullptr);
  if (ahora > 1700000000UL && ahora - ultima >= CADA) {               // ya tiene la hora de verdad
    ultima = ahora;
    medir(ahora);
  }
  if (hay >= 4 && WiFi.status() == WL_CONNECTED && millis() - intento > 2000) {
    intento = millis();
    if (!mandar()) Serial.println("La base no confirmó");
  }
  delay(250);
}
`, COMPOSE = `# InfluxDB y Grafana para guardar y mirar las series.
# Las claves no van aquí. Crea al lado un archivo .env con estas líneas, y no lo subas a ningún repositorio:
#   INFLUX_USER=...
#   INFLUX_PASSWORD=...
#   INFLUX_TOKEN=...
#   GRAFANA_PASSWORD=...
# Después: docker compose up -d
services:
  influxdb:
    image: influxdb:2.7
    restart: unless-stopped
    ports:
      - "8086:8086"
    environment:
      DOCKER_INFLUXDB_INIT_MODE: setup
      DOCKER_INFLUXDB_INIT_USERNAME: \${INFLUX_USER:?falta en .env}
      DOCKER_INFLUXDB_INIT_PASSWORD: \${INFLUX_PASSWORD:?falta en .env}
      DOCKER_INFLUXDB_INIT_ADMIN_TOKEN: \${INFLUX_TOKEN:?falta en .env}
      DOCKER_INFLUXDB_INIT_ORG: casa
      DOCKER_INFLUXDB_INIT_BUCKET: clima
      DOCKER_INFLUXDB_INIT_RETENTION: 30d
    volumes:
      - influx-datos:/var/lib/influxdb2
      - influx-config:/etc/influxdb2
  grafana:
    image: grafana/grafana:11.2.0
    restart: unless-stopped
    depends_on:
      - influxdb
    ports:
      - "127.0.0.1:3000:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: \${GRAFANA_PASSWORD:?falta en .env}
      GF_USERS_ALLOW_SIGN_UP: "false"
    volumes:
      - grafana-datos:/var/lib/grafana
volumes:
  influx-datos:
  influx-config:
  grafana-datos:
`;

  // Notas que duran aunque cambien los cables o el programa: aquí la gracia es provocar fallas
  const fija = (b, c) => { (b.fijas = b.fijas || {})[c] = true; }, fijo = (b, ...l) => l.every((c) => b.fijas && b.fijas[c]);
  const hexa = (l) => Array.from(l, (x) => x.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  function conversa(b) {
    const m = micro(b), p = m.ver("pedido"), r = m.ver("r"), n = m.ver("llegaron"), v = m.ver("ultimoValor"); if (!p || !m.ver("vueltas")) return []; const l = [["Pregunta", hexa(p), `equipo ${p[0]}, función ${p[1]}, registro 0x${hexa([p[2], p[3]]).replace(" ", "")}, ${p[5]} registros, CRC`]]; if (!n) l.push(["Respuesta", "—", "nadie contestó en 0,3 s"]); else l.push(["Respuesta", hexa(Array.from(r).slice(0, n)), r[1] & 0x80 ? `equipo ${r[0]}, excepción ${r[2]}, CRC` : `equipo ${r[0]}, función ${r[1]}, ${r[2]} bytes = ${coma(v, 2)}, CRC`]); return l;
  }
  // Un equipo ajeno se conecta al puerto 502 y manda escribir 0 en el registro de marcha del variador
  function intruso(b) {
    const w = b.micros[0].wifi, z = w && w.host; if (!z) return; const h = (b.h75 = b.h75 || b.wifi.equipo("Desconocido")), i = (b.i75 = { t: b.t, exc: null, antes: b.parte("k2").s.escritas || 0 }); b.wifi.conectar(h, z.ip, 502, (c) => { if (!c) return; c.lados[0].recibe = (d) => { i.exc = d[7] & 0x80 ? d[8] : 0; c.cierra(0); }; const d = Uint8Array.from([0x13, 0x37, 0, 0, 0, 6, 2, 6, 0, 1, 0, 0]); c.envia(0, d, hexa(d)); });
  }
  const GATEWAY = `// Gateway: Modbus TCP por la red, Modbus RTU por dos hilos
#include <WiFi.h>

const char* RED = "Laboratorio";
const char* CLAVE_RED = "arduino123";
const int RX = 16, TX = 17, HABLA = 4;
const long BAUDIOS = 9600;
const bool SOLO_LECTURA = true;             // ninguna escritura pasa al bus
const int CLIENTES = 4;

WiFiServer servidor(502);
WiFiClient cliente[CLIENTES];
int turno = 0, atendidos = 0, negados = 0, mudos = 0;

uint16_t crc(const byte* d, int n) {
  uint16_t c = 0xFFFF;
  for (int i = 0; i < n; i++) {
    c ^= d[i];
    for (int k = 0; k < 8; k++) c = c & 1 ? (c >> 1) ^ 0xA001 : c >> 1;
  }
  return c;
}

// Lleva un pedido al bus y trae la respuesta, sin su CRC. Devuelve 0 si nadie contestó bien
int porElBus(byte* d, int n, byte* r) {
  uint16_t c = crc(d, n);
  while (Serial2.available()) Serial2.read();
  digitalWrite(HABLA, HIGH);
  delay(1);
  Serial2.write(d, n);
  Serial2.write((byte)(c & 0xFF));
  Serial2.write((byte)(c >> 8));
  Serial2.flush();
  digitalWrite(HABLA, LOW);
  int k = 0;
  unsigned long t = millis();
  while (millis() - t < (k ? 6 : 200) && k < 60) {
    if (Serial2.available()) { r[k++] = Serial2.read(); t = millis(); }
    else delay(1);
  }
  if (k < 5 || r[0] != d[0] || crc(r, k - 2) != (r[k - 2] | (r[k - 1] << 8))) return 0;
  return k - 2;
}

void atender(WiFiClient &c) {
  byte t[64], r[64], sale[70];
  if (c.available() < 8) return;
  c.read(t, 7);                             // transacción 2, protocolo 2, largo 2, equipo 1
  int n = ((t[4] << 8) | t[5]) - 1;
  if (t[2] || t[3] || n < 1 || n > 56) { c.stop(); return; }          // no es Modbus
  c.read(t + 7, n);
  byte funcion = t[7];
  bool escribe = funcion == 5 || funcion == 6 || funcion == 15 || funcion == 16;
  int m;
  if (SOLO_LECTURA && escribe) {
    r[0] = t[6]; r[1] = funcion | 0x80; r[2] = 0x01;                  // función no permitida
    m = 3;
    negados++;
  } else {
    m = porElBus(t + 6, n + 1, r);          // desde el equipo en adelante es igual en los dos lados
    if (m == 0) {
      r[0] = t[6]; r[1] = funcion | 0x80; r[2] = 0x0B;                // el equipo no contestó
      m = 3;
      mudos++;
    }
  }
  memcpy(sale, t, 4);                       // la misma transacción que mandó el cliente
  sale[4] = m >> 8;
  sale[5] = m & 0xFF;
  memcpy(sale + 6, r, m);
  c.write(sale, m + 6);
  atendidos++;
}

void setup() {
  Serial.begin(115200);
  pinMode(HABLA, OUTPUT);
  Serial2.begin(BAUDIOS, SERIAL_8N1, RX, TX);
  WiFi.begin(RED, CLAVE_RED);
  while (WiFi.status() != WL_CONNECTED) delay(200);
  Serial.println(WiFi.localIP());
  servidor.begin();
}

void loop() {
  WiFiClient nuevo = servidor.accept();
  if (nuevo) {
    for (int i = 0; i < CLIENTES; i++) {
      if (!cliente[i].connected()) { cliente[i] = nuevo; break; }
    }
  }
  atender(cliente[turno]);                  // uno por vuelta: nadie se queda con el bus
  turno = (turno + 1) % CLIENTES;
  delay(1);
}
`;
  const LECTOR = `// Lector de un medidor de energía por Modbus RTU
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int RX = 16, TX = 17, HABLA = 4;      // HABLA manda DE y RE juntos
const byte EQUIPO = 1;
const long BAUDIOS = 2400;
const int N = 5;
const uint16_t REGISTRO[N] = {0x0000, 0x0006, 0x000C, 0x0048, 0x0046};
const char* UNIDAD[N] = {"V", "A", "W", "kWh", "Hz"};

Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
float valor[N] = {0, 0, 0, 0, 0};
float ultimoValor = 0;
byte pedido[8], r[16];
int llegaron = 0, vueltas = 0;
int falla = 0;                              // 0 bien, 1 nadie contesta, 2 CRC malo, 10 + código de excepción

uint16_t crc(const byte* d, int n) {
  uint16_t c = 0xFFFF;
  for (int i = 0; i < n; i++) {
    c ^= d[i];
    for (int k = 0; k < 8; k++) c = c & 1 ? (c >> 1) ^ 0xA001 : c >> 1;
  }
  return c;
}

float juntar(byte a, byte b, byte c, byte d) {       // cuatro bytes son un float
  uint32_t x = ((uint32_t)a << 24) | ((uint32_t)b << 16) | ((uint32_t)c << 8) | d;
  float f;
  memcpy(&f, &x, 4);
  return f;
}

int leer(uint16_t registro, float &sale) {
  pedido[0] = EQUIPO;
  pedido[1] = 4;                            // función 4: registros de medida
  pedido[2] = registro >> 8;
  pedido[3] = registro & 0xFF;
  pedido[4] = 0;
  pedido[5] = 2;                            // un float son dos registros
  uint16_t c = crc(pedido, 6);
  pedido[6] = c & 0xFF;                     // el byte bajo del CRC va primero
  pedido[7] = c >> 8;
  while (Serial2.available()) Serial2.read();

  digitalWrite(HABLA, HIGH);
  delay(2);
  Serial2.write(pedido, 8);
  Serial2.flush();                          // hasta que salga el último bit
  digitalWrite(HABLA, LOW);                 // y a escuchar

  llegaron = 0;
  unsigned long t = millis();
  while (millis() - t < (llegaron ? 25 : 300) && llegaron < 16) {     // 25 ms de silencio cierran la trama
    if (Serial2.available()) { r[llegaron++] = Serial2.read(); t = millis(); }
    else delay(1);
  }
  if (llegaron < 5 || r[0] != EQUIPO) { llegaron = 0; return 1; }
  uint16_t suyo = r[llegaron - 2] | (r[llegaron - 1] << 8);
  if (crc(r, llegaron - 2) != suyo) return 2;
  if (r[1] & 0x80) return 10 + r[2];        // el equipo contestó que no puede
  sale = ultimoValor = juntar(r[3], r[4], r[5], r[6]);
  return 0;
}

void mostrar() {
  pantalla.clearDisplay();
  pantalla.setCursor(0, 0);
  for (int i = 0; i < N; i++) {
    pantalla.print(valor[i], i == 2 ? 0 : 2);
    pantalla.print(" ");
    pantalla.println(UNIDAD[i]);
  }
  pantalla.println();
  if (falla == 0) pantalla.print("Bien");
  else if (falla == 1) pantalla.print("Nadie contesta");
  else if (falla == 2) pantalla.print("CRC malo");
  else { pantalla.print("Excepcion "); pantalla.print(falla - 10); }
  pantalla.display();
}

void setup() {
  Serial.begin(115200);
  pinMode(HABLA, OUTPUT);
  Serial2.begin(BAUDIOS, SERIAL_8N1, RX, TX);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
}

void loop() {
  int peor = 0;
  for (int i = 0; i < N; i++) {
    int e = leer(REGISTRO[i], valor[i]);
    if (e) { peor = e; valor[i] = 0; break; }
    delay(60);
  }
  falla = peor;
  vueltas++;
  mostrar();
  delay(400);
}
`;

  const mA = (x) => (x < 1 ? `${coma(x * 1000)} µA` : `${coma(x, 1)} mA`), dura76 = (h) => (h > 8760 * 1.5 ? `${coma(h / 8760, 1)} años` : h > 1440 ? `${coma(h / 720)} meses` : `${coma(h / 24)} días`);
  const NODO = (n) => `// Nodo ${n}: despierta, mide, manda y vuelve a dormir
#include <WiFi.h>
#include <esp_now.h>
#include <Wire.h>
#include <Adafruit_BME280.h>

const int DUERME = 300;                     // segundos
const byte NODO = ${n};
const byte CANAL = 1;                       // todos en el mismo
uint8_t CENTRAL[6] = {0x24, 0x6F, 0x28, 0xAA, 0x00, 0x03};
const char* LLAVE = "clave-del-patio${n}";     // 16 letras, distinta para cada nodo

struct Dato { byte nodo; uint32_t cuenta; float t; float h; };        // igual en la central

RTC_DATA_ATTR uint32_t cuenta = 0;          // no se borra al dormir
Adafruit_BME280 sensor;
volatile bool enviado = false;

void alEnviar(const uint8_t* mac, esp_now_send_status_t estado) { enviado = true; }

void setup() {
  Wire.begin();
  sensor.begin(0x76);
  sensor.setSampling(Adafruit_BME280::MODE_FORCED, Adafruit_BME280::SAMPLING_X1,
                     Adafruit_BME280::SAMPLING_X1, Adafruit_BME280::SAMPLING_X1);
  sensor.takeForcedMeasurement();           // mide una vez y el sensor también se duerme
  Dato d;
  d.nodo = NODO;
  d.cuenta = ++cuenta;
  d.t = sensor.readTemperature();
  d.h = sensor.readHumidity();

  WiFi.mode(WIFI_STA);                      // recién ahora se enciende la radio
  esp_now_init();
  esp_now_register_send_cb(alEnviar);
  esp_now_peer_info_t par = {};
  memcpy(par.peer_addr, CENTRAL, 6);
  memcpy(par.lmk, LLAVE, 16);
  par.channel = CANAL;
  par.encrypt = true;
  esp_now_add_peer(&par);
  esp_now_send(CENTRAL, (uint8_t*)&d, sizeof(d));

  unsigned long t = millis();
  while (!enviado && millis() - t < 50) delay(1);
  esp_sleep_enable_timer_wakeup(DUERME * 1000000UL);
  esp_deep_sleep_start();
}

void loop() {}                              // nunca llega aquí
`;
  const CENTRAL = `// Central: recibe de los nodos y descarta lo repetido
#include <WiFi.h>
#include <esp_now.h>

const byte CANAL = 1;
struct Dato { byte nodo; uint32_t cuenta; float t; float h; };

uint8_t NODOS[2][6] = {{0x24, 0x6F, 0x28, 0xAA, 0x00, 0x01}, {0x24, 0x6F, 0x28, 0xAA, 0x00, 0x02}};
const char* LLAVES[2] = {"clave-del-patio1", "clave-del-patio2"};
float temp[3] = {0, 0, 0}, hum[3] = {0, 0, 0};
uint32_t cuentas[3] = {0, 0, 0};
int repetidos = 0;

void alLlegar(const esp_now_recv_info_t* info, const uint8_t* datos, int n) {
  Dato d;
  if (n != sizeof(d)) return;
  memcpy(&d, datos, n);
  if (d.nodo < 1 || d.nodo > 2) return;
  if (d.cuenta <= cuentas[d.nodo]) {        // ya pasó por ese número
    repetidos++;
    Serial.printf("Repetido del nodo %d\\n", d.nodo);
    return;
  }
  cuentas[d.nodo] = d.cuenta;
  temp[d.nodo] = d.t;
  hum[d.nodo] = d.h;
  Serial.printf("Nodo %d, mensaje %d: %.1f C, %.0f %%\\n", d.nodo, d.cuenta, d.t, d.h);
}

void setup() {
  Serial.begin(115200);
  WiFi.mode(WIFI_STA);
  esp_now_init();
  esp_now_register_recv_cb(alLlegar);
  for (int i = 0; i < 2; i++) {
    esp_now_peer_info_t par = {};
    memcpy(par.peer_addr, NODOS[i], 6);
    memcpy(par.lmk, LLAVES[i], 16);
    par.channel = CANAL;
    par.encrypt = true;
    esp_now_add_peer(&par);
  }
}

void loop() { delay(1000); }
`;

  const { CATALOGO: PARTES } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, ROM = (n) => PARTES.ds18b20.numero(n).map((v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`).join(", "), TOKEN77 = "7213094455:ejemplo-del-simulador";
  const VIGIA = `// Vigía de un tablero: compara los bornes entre sí y con el aire
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <Preferences.h>
#include <OneWire.h>

const char* RED = "Laboratorio";
const char* CLAVE_RED = "arduino123";
const char* AUTORIDAD = "certificado raíz de api.telegram.org";        // en un equipo real, el texto completo
const char* CHAT = "55501234";
const int LED = 26, BUZZER = 25;

const float LIM_FASES = 15;                 // °C sobre la fase más fría
const float LIM_AIRE = 45;                  // °C sobre el aire
const float VUELVE = 5;                     // tiene que bajar esto para dar por terminado el evento

OneWire bus(4);
const byte SONDA[4][8] = {                  // bornes R, S, T, y el aire
  {${ROM(11)}},
  {${ROM(12)}},
  {${ROM(13)}},
  {${ROM(14)}}
};
const char* FASE[3] = {"R", "S", "T"};
float T[4] = {NAN, NAN, NAN, NAN};
Preferences memoria;
String token;
bool hayToken = false, alarma = false, reconocida = false, pendiente = false;
String aviso;
long siguiente = 0;                         // próximo mensaje por leer
unsigned long pedido = 0, intento = 0, consulta = 0;

bool leer(const byte* id, float &t) {
  byte d[9];
  bus.reset();
  bus.select(id);
  bus.write(0xBE);
  for (int i = 0; i < 9; i++) d[i] = bus.read();
  if (d[4] != 0x7F || d[5] != 0xFF) return false;                     // no contestó una sonda sana
  t = (int16_t)(d[1] << 8 | d[0]) / 16.0;
  return true;
}

int telegram(const String& ruta, String& respuesta) {
  WiFiClientSecure segura;
  segura.setCACert(AUTORIDAD);              // solo habla con el Telegram verdadero
  HTTPClient http;
  http.begin(segura, "https://api.telegram.org/bot" + token + ruta);
  int r = http.GET();
  respuesta = http.getString();
  http.end();
  return r;
}

void revisar() {
  int cual = 0;
  float frio = min(T[0], min(T[1], T[2]));
  for (int i = 1; i < 3; i++) if (T[i] > T[cual]) cual = i;
  float peor = T[cual];
  bool mal = peor - frio > LIM_FASES || peor - T[3] > LIM_AIRE;
  if (mal && !alarma) {                     // empieza un evento: un solo aviso
    alarma = true;
    reconocida = false;
    aviso = String("Borne ") + FASE[cual] + " a " + String(peor, 0) + " °C, " + String(peor - frio, 0) + " más que las otras fases. Revisa su apriete sin tensión.";
    pendiente = true;
  }
  if (alarma && peor - frio < LIM_FASES - VUELVE && peor - T[3] < LIM_AIRE - VUELVE) alarma = false;
}

void escucharMonitor() {                    // «token 123:abc» lo guarda para siempre
  if (!Serial.available()) return;
  String linea = Serial.readStringUntil('\\n');
  linea.trim();
  if (!linea.startsWith("token ")) return;
  token = linea.substring(6);
  memoria.putString("token", token);
  hayToken = true;
  Serial.println("Token guardado");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  memoria.begin("bot", false);
  token = memoria.getString("token", "");
  hayToken = token.length() > 0;
  if (!hayToken) Serial.println("Escribe: token y el que te dio BotFather");
  WiFi.begin(RED, CLAVE_RED);
}

void loop() {
  escucharMonitor();
  if (millis() - pedido >= 2000) {          // recoge lo que midieron y pide de nuevo
    float t;
    int buenas = 0;
    for (int i = 0; i < 4; i++) if (leer(SONDA[i], t)) { T[i] = t; buenas++; }
    if (pedido && buenas == 4) revisar();
    bus.reset();
    bus.skip();
    bus.write(0x44);
    pedido = millis();
  }
  bool red = WiFi.status() == WL_CONNECTED && hayToken;
  String r;
  if (pendiente && red && millis() - intento > 3000) {
    intento = millis();
    String t = aviso;
    t.replace(" ", "+");
    if (telegram(String("/sendMessage?chat_id=") + CHAT + "&text=" + t, r) == 200) pendiente = false;
  }
  if (alarma && !reconocida && !pendiente && red && millis() - consulta > 3000) {
    consulta = millis();
    if (telegram(String("/getUpdates?offset=") + String(siguiente), r) == 200) {
      int p = r.lastIndexOf("update_id");
      if (p > 0) siguiente = r.substring(p + 11).toInt() + 1;
      if (r.indexOf("recibido") > 0) reconocida = true;
    }
  }
  digitalWrite(LED, alarma);
  digitalWrite(BUZZER, alarma && !reconocida && millis() / 400 % 2);
  delay(100);
}
`;

  const CIFRADO = { 0: "abierta", 2: "WPA, antiguo", 3: "WPA2", 6: "WPA3" };
  const CANALES = `// Analizador de canales de 2,4 GHz
#include <WiFi.h>
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int BOTON = 27, CABEN = 20;
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
int canal[CABEN], fuerza[CABEN];            // de la más fuerte a la más débil
int hay = 0, mejor = 0, vueltas = 0;
float limpio = 0;                           // interferencia del mejor, en dBm
volatile bool lista = false;
volatile unsigned long toque = 0;

void IRAM_ATTR alApretar() {
  if (millis() - toque > 200) { lista = !lista; toque = millis(); }
}

void elegir() {
  float menor = 1e9;
  for (int c = 1; c <= 11; c += 5) {        // 1, 6 y 11: los únicos que no se pisan
    float suma = 1e-10;
    for (int i = 0; i < hay; i++) {
      float encima = 1 - abs(canal[i] - c) / 4.0;                     // 1 si es el mismo, 0 a cuatro canales
      if (encima > 0) suma += encima * pow(10, fuerza[i] / 10.0);     // de dBm a miliwatts
    }
    if (suma < menor) { menor = suma; mejor = c; }
  }
  limpio = 10 * log10(menor);
}

void barras() {
  for (int i = hay - 1; i >= 0; i--) {      // cada red ocupa el ancho de cuatro canales
    int x = 8 + canal[i] * 8, alto = constrain(map(fuerza[i], -95, -35, 1, 40), 1, 40);
    pantalla.drawLine(x - 16, 54, x - 12, 54 - alto, SSD1306_WHITE);
    pantalla.drawFastHLine(x - 12, 54 - alto, 25, SSD1306_WHITE);
    pantalla.drawLine(x + 12, 54 - alto, x + 16, 54, SSD1306_WHITE);
  }
  pantalla.drawFastHLine(0, 54, 128, SSD1306_WHITE);
  for (int c = 1; c <= 13; c += c == 11 ? 2 : 5) {
    pantalla.setCursor(8 + c * 8 - (c > 9 ? 6 : 3), 56);
    pantalla.print(c);
  }
}

void nombres() {
  for (int i = 0; i < min(hay, 6); i++) {
    pantalla.setCursor(0, 10 + i * 9);
    pantalla.print(WiFi.SSID(i).substring(0, 11));
    pantalla.setCursor(70, 10 + i * 9);
    pantalla.print(canal[i]);
    pantalla.setCursor(88, 10 + i * 9);
    pantalla.print(fuerza[i]);
    if (WiFi.encryptionType(i) == WIFI_AUTH_OPEN) pantalla.print(" *");        // red abierta
  }
}

void setup() {
  Serial.begin(115200);
  pinMode(BOTON, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(BOTON), alApretar, FALLING);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  WiFi.mode(WIFI_STA);
}

void loop() {
  hay = min(WiFi.scanNetworks(), CABEN);    // escucha los anuncios, canal por canal
  for (int i = 0; i < hay; i++) {
    canal[i] = WiFi.channel(i);
    fuerza[i] = WiFi.RSSI(i);
  }
  elegir();
  vueltas++;
  pantalla.clearDisplay();
  pantalla.setCursor(0, 0);
  pantalla.print("Usa el canal ");
  pantalla.print(mejor);
  if (lista) nombres();
  else barras();
  pantalla.display();
  delay(300);
}
`;
  const hexas = (l) => Array.from(l, (x) => x.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  function pasos79(b) {
    const m = micro(b), t = m.ver("ahora"), h = m.ver("huella"), c = m.ver("contador"), d = m.ver("desde"), n = m.ver("numero"); if (!t || !h) return []; return [["Hora, en segundos desde 1970", String(t)], ["Dividida en tramos de 30", String(Math.floor(t / 30))], ["Contador, en 8 bytes", hexas(c)], ["HMAC-SHA1 con la clave, 20 bytes", hexas(h)], [`El último termina en ${d.toString(16).toUpperCase()}: desde el byte ${d}`, hexas(Array.from(h).slice(d, d + 4))], ["Como número, sin el bit de signo", String(n)], ["Las seis últimas cifras", m.ver("visible") ? String(m.ver("codigo")).padStart(6, "0") : "aprieta el pulsador"]];
  }
  const LLAVE = `// Llave de segundo factor: TOTP, RFC 6238
#include <Wire.h>
#include <RTClib.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const char* CLAVE = "JBSWY3DPEHPK3PXP";     // en Base32. Es un ejemplo público: no pongas aquí una real
const int BOTON = 27;

RTC_DS3231 reloj;
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
byte clave[32], contador[8], huella[20];
int largo = 0, desde = 0, buenos = 0;
uint32_t numero = 0, codigo = 0, ahora = 0;
bool visible = false;
unsigned long hasta = 0;

uint32_t gira(uint32_t x, int n) { return (x << n) | (x >> (32 - n)); }

void sha1(const byte* d, int n, byte* sale) {
  uint32_t h[5] = {0x67452301, 0xEFCDAB89, 0x98BADCFE, 0x10325476, 0xC3D2E1F0};
  byte m[192];
  int total = ((n + 8) / 64 + 1) * 64;      // se rellena hasta completar bloques de 64
  memset(m, 0, sizeof(m));
  memcpy(m, d, n);
  m[n] = 0x80;
  for (int i = 0; i < 4; i++) m[total - 1 - i] = (uint32_t)(n * 8) >> (8 * i);
  for (int b = 0; b < total; b += 64) {
    uint32_t w[80];
    for (int i = 0; i < 16; i++) w[i] = ((uint32_t)m[b + i * 4] << 24) | ((uint32_t)m[b + i * 4 + 1] << 16) | ((uint32_t)m[b + i * 4 + 2] << 8) | m[b + i * 4 + 3];
    for (int i = 16; i < 80; i++) w[i] = gira(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    uint32_t a = h[0], q = h[1], c = h[2], e = h[3], f = h[4];
    for (int i = 0; i < 80; i++) {
      uint32_t t = gira(a, 5) + f + w[i];
      if (i < 20) t += ((q & c) | (~q & e)) + 0x5A827999;
      else if (i < 40) t += (q ^ c ^ e) + 0x6ED9EBA1;
      else if (i < 60) t += ((q & c) | (q & e) | (c & e)) + 0x8F1BBCDC;
      else t += (q ^ c ^ e) + 0xCA62C1D6;
      f = e; e = c; c = gira(q, 30); q = a; a = t;
    }
    h[0] += a; h[1] += q; h[2] += c; h[3] += e; h[4] += f;
  }
  for (int i = 0; i < 20; i++) sale[i] = h[i / 4] >> (24 - 8 * (i % 4));
}

void hmac(const byte* k, int nk, const byte* d, int n, byte* sale) {
  byte x[128], medio[20];
  memset(x, 0, 64);
  memcpy(x, k, nk);
  for (int i = 0; i < 64; i++) x[i] ^= 0x36;
  memcpy(x + 64, d, n);
  sha1(x, 64 + n, medio);
  for (int i = 0; i < 64; i++) x[i] ^= 0x36 ^ 0x5C;
  memcpy(x + 64, medio, 20);
  sha1(x, 84, sale);
}

uint32_t totp(const byte* k, int nk, uint32_t tramo, uint32_t cifras) {
  for (int i = 0; i < 8; i++) contador[i] = i < 4 ? 0 : tramo >> (8 * (7 - i));
  hmac(k, nk, contador, 8, huella);
  desde = huella[19] & 0x0F;                // el último byte dice de dónde cortar
  numero = ((uint32_t)(huella[desde] & 0x7F) << 24) | ((uint32_t)huella[desde + 1] << 16) | ((uint32_t)huella[desde + 2] << 8) | huella[desde + 3];
  return numero % cifras;
}

int base32(const char* t, byte* sale) {     // cada letra son 5 bits
  uint32_t v = 0;
  int bits = 0, n = 0;
  for (int i = 0; t[i]; i++) {
    int c = t[i] >= 'A' ? t[i] - 'A' : t[i] - '2' + 26;
    v = (v << 5) | c;
    bits += 5;
    if (bits >= 8) { bits -= 8; sale[n++] = (v >> bits) & 0xFF; }
  }
  return n;
}

void comprobar() {                          // los seis casos con SHA-1 del RFC 6238
  const byte K[] = "12345678901234567890";
  const uint32_t TRAMO[6] = {1, 37037036, 37037037, 41152263, 66666666, 666666666};
  const uint32_t ESPERA[6] = {94287082, 7081804, 14050471, 89005924, 69279037, 65353130};
  for (int i = 0; i < 6; i++) if (totp(K, 20, TRAMO[i], 100000000) == ESPERA[i]) buenos++;
}

void setup() {
  Serial.begin(115200);
  pinMode(BOTON, INPUT_PULLUP);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
  if (!reloj.begin()) Serial.println("No encuentro el reloj");
  comprobar();
  Serial.printf("Vectores del RFC: %d de 6\\n", buenos);
  largo = base32(CLAVE, clave);
}

void loop() {
  ahora = reloj.now().unixtime();           // en UTC
  codigo = totp(clave, largo, ahora / 30, 1000000);
  if (digitalRead(BOTON) == LOW) hasta = millis() + 15000;            // se muestra 15 segundos
  visible = hasta > millis();
  pantalla.clearDisplay();
  pantalla.setTextSize(1);
  pantalla.setCursor(0, 0);
  pantalla.print(visible ? "Tu codigo" : "Aprieta para verlo");
  if (visible) {
    char t[8];
    sprintf(t, "%06lu", codigo);            // con sus ceros adelante
    pantalla.setTextSize(3);
    pantalla.setCursor(10, 18);
    pantalla.print(t);
  }
  pantalla.drawRect(0, 54, 128, 8, SSD1306_WHITE);
  pantalla.fillRect(2, 56, (30 - ahora % 30) * 124 / 30, 4, SSD1306_WHITE);
  pantalla.display();
  delay(100);
}
`;

  const SEGURO = `// Nodo IoT con sus defensas
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <WebServer.h>
#include <Preferences.h>
#include <Wire.h>
#include <Adafruit_BME280.h>
#include <mbedtls/md.h>
#include <mbedtls/pk.h>
#include "credenciales.h"                   // certificados y claves de este equipo: aparte, y fuera del repositorio

const bool VERIFICA_SERVIDOR = true;        // ¿de verdad es el servidor?
const bool EXIGE_FIRMA = true;              // ¿el firmware es del fabricante, y más nuevo?
const bool EXIGE_CUENTA = true;             // ¿esta orden ya se usó?
const int VERSION = 3, LED = 16;

WebServer servidor(80);
Preferences memoria;
Adafruit_BME280 sensor;
int instalada = VERSION;
int certificadoMalo = 0, firmasMalas = 0, viejas = 0, sellosMalos = 0, repetidas = 0;
uint32_t ultimaCuenta = 0;
unsigned long tMedida = 0, tFirmware = 0;

String hexa(const byte* d, int n) {
  String s;
  char t[3];
  for (int i = 0; i < n; i++) { sprintf(t, "%02x", d[i]); s += t; }
  return s;
}

int cifra(char c) { return c <= '9' ? c - '0' : c - 'a' + 10; }

int deHexa(const String& s, byte* d) {
  int n = s.length() / 2;
  for (int i = 0; i < n; i++) d[i] = cifra(s.charAt(2 * i)) * 16 + cifra(s.charAt(2 * i + 1));
  return n;
}

int pedir(const char* url, const String& cuerpo, String& respuesta) {
  WiFiClientSecure segura;
  if (VERIFICA_SERVIDOR) segura.setCACert(CERT_AUTORIDAD);            // solo cree en lo que firmó mi autoridad
  else segura.setInsecure();
  segura.setCertificate(CERT_EQUIPO);       // y el servidor comprueba quién soy
  segura.setPrivateKey(LLAVE_EQUIPO);
  HTTPClient http;
  http.begin(segura, url);
  int r = cuerpo.length() ? http.POST(cuerpo) : http.GET();
  respuesta = http.getString();
  http.end();
  if (r == -1 && WiFi.status() == WL_CONNECTED) certificadoMalo++;
  return r;
}

bool firmaValida(const String& datos, const String& firma) {
  byte resumen[32], f[80];
  mbedtls_md(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), (const byte*)datos.c_str(), datos.length(), resumen);
  mbedtls_pk_context llave;
  mbedtls_pk_init(&llave);
  mbedtls_pk_parse_public_key(&llave, (const byte*)LLAVE_FABRICANTE, strlen(LLAVE_FABRICANTE) + 1);
  int n = deHexa(firma, f);
  bool bien = mbedtls_pk_verify(&llave, MBEDTLS_MD_SHA256, resumen, 32, f, n) == 0;
  mbedtls_pk_free(&llave);
  return bien;
}

void actualizar() {                         // version=4;codigo=...|firma
  String r;
  if (pedir("https://casa.local/firmware", "", r) != 200) return;
  int p = r.lastIndexOf('|');
  String datos = r.substring(0, p), firma = r.substring(p + 1);
  int version = datos.substring(8).toInt();
  if (version == instalada) return;
  if (EXIGE_FIRMA) {
    if (!firmaValida(datos, firma)) { firmasMalas++; Serial.println("Firma mala: no se instala"); return; }
    if (version < instalada) { viejas++; Serial.println("Es más vieja: no se instala"); return; }
  }
  instalada = version;
  Serial.printf("Instalada la version %d\\n", version);
}

void orden() {                              // luz=1&cuenta=17&sello=...
  String luz = servidor.arg("luz"), cuenta = servidor.arg("cuenta");
  String texto = "luz=" + luz + ";cuenta=" + cuenta;
  byte sello[32];
  mbedtls_md_hmac(mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), (const byte*)CLAVE_ORDENES, strlen(CLAVE_ORDENES),
                  (const byte*)texto.c_str(), texto.length(), sello);
  if (hexa(sello, 32) != servidor.arg("sello")) { sellosMalos++; servidor.send(403, "text/plain", "sello malo"); return; }
  uint32_t n = cuenta.toInt();
  if (EXIGE_CUENTA && n <= ultimaCuenta) { repetidas++; servidor.send(409, "text/plain", "orden repetida"); return; }
  ultimaCuenta = n;
  memoria.putUInt("cuenta", n);             // si se reinicia, la recuerda
  digitalWrite(LED, luz == "1");
  servidor.send(200, "text/plain", "hecho");
}

void setup() {
  Serial.begin(115200);
  pinMode(LED, OUTPUT);
  Wire.begin();
  sensor.begin(0x76);
  memoria.begin("nodo", false);
  ultimaCuenta = memoria.getUInt("cuenta", 0);
  WiFi.begin("Laboratorio", CLAVE_WIFI);
  while (WiFi.status() != WL_CONNECTED) delay(200);
  servidor.on("/orden", HTTP_POST, orden);
  servidor.begin();
}

void loop() {
  servidor.handleClient();
  String r;
  if (millis() - tMedida >= 3000) {
    tMedida = millis();
    pedir("https://casa.local/medidas", "{\\"t\\":" + String(sensor.readTemperature(), 1) + "}", r);
  }
  if (millis() - tFirmware >= 4000) {
    tFirmware = millis();
    actualizar();
  }
  delay(5);
}
`;

  return [
    {
      n: 71, id: "servidor-web", t: "Servidor web", placa: 400, trafico: true,
      o: "Enciende cuatro LEDs desde el navegador del celular y del computador.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["w1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["n1", "navegador", { rotulo: "Celular", sondea: "/estado" }], ["n2", "navegador", { rotulo: "Computador", forma: "computador", sondea: "/estado" }], ...[1, 2, 3, 4].flatMap((k) => [[`r${k}`, "resistencia", { ohm: 100 }], [`d${k}`, "led", { color: ["rojo", "amarillo", "verde", "rojo"][k - 1] }]]), ["s1", "pulsador", { rotulo: "Botón" }]],
      montaje: Object.fromEntries([...[1, 2, 3, 4].flatMap((k) => { const x = 3 + (k - 1) * 6; return [[`r${k}`, `c${x} c${x + 4}`], [`d${k}`, `e${x + 4} e${x + 5}`]]; }), ["s1", "e28"]]), ritmos: [1],
      cables: [["u1.GND", "B-1", "negro"], ...[16, 17, 18, 19].flatMap((g, k) => [[`u1.${g}`, `a${3 + k * 6}`, ["rojo", "amarillo", "verde", "violeta"][k]], [`a${8 + k * 6}`, `B-${[6, 11, 16, 21][k]}`, "negro"]]), ["u1.23", "a28", "blanco"], ["a30", "B-25", "negro"]],
      sketch: LUCES,
      acciones: [{ t: "Un desconocido intenta mandar", dice: "Alguien conectado a la misma red mandó un pedido. Mira qué le contestó la placa.", hace: (b) => { const m = micro(b), z = m.wifi && m.wifi.host; if (!z) return; const h = (b.h71 = b.h71 || b.wifi.equipo("Desconocido")), antes = b.leds71 && b.leds71.join(); b.wifi.http(h, { dir: z.ip, metodo: "POST", ruta: "/cambia", cuerpo: "led=2&clave=1234" }, (r) => { b.r71 = r ? r.codigo : 0; b.en(b.t + 0.1, () => { if (r && r.codigo === 403 && b.leds71.join() === antes) vio(b, "intruso"); }); }); } }],
      dato(b) { const m = micro(b), h = m.wifi && m.wifi.host; return h ? `La placa contesta en http://${h.ip}. La clave de la página es ${CLAVE71}` : "La placa todavía no entra a la red"; },
      mide(b) {
        const l = (b.leds71 = [1, 2, 3, 4].map((k) => (b.parte(`d${k}`).m && b.parte(`d${k}`).m.i > 0.003 ? 1 : 0))), c = l.join(), n = ["n1", "n2"].map((id) => b.parte(id).s); if (!corre(b)) return; if (b.c71 !== c) { b.c71 = c; b.t71 = b.t; b.b71 = b.parte("s1").o.apretado || b.t - (b.s71 ?? -9) < 0.4; } if (b.parte("s1").o.apretado) b.s71 = b.t;
        n.forEach((s, i) => { const p = b.pide71 && b.pide71[i]; if (p && b.t - p.t < 0.3 && l[p.k] !== p.antes) vio(b, `n${i}${p.k}`); }); if (b.t - b.t71 > 1.5 && n.every((s) => s.json && b.t - s.tJson < 1.6 && s.json.leds.map(Number).join() === c)) { b.ig71 = (b.ig71 || 0) + 1; if (visto(b, "n00") || visto(b, "n10")) vio(b, "iguales"); if (b.b71) vio(b, "boton"); }
      },
      revision: [
        { t: "Los cuatro LEDs cambian desde los dos navegadores", ve: (b) => [0, 1].every((i) => [0, 1, 2, 3].every((k) => visto(b, `n${i}${k}`))), d: (b) => { const n = [0, 1].flatMap((i) => [0, 1, 2, 3].map((k) => visto(b, `n${i}${k}`))).filter(Boolean).length; return n ? `${n} de 8` : ""; } },
        { t: "Los dos navegadores muestran siempre lo mismo que los LEDs", ve: (b) => visto(b, "iguales") },
        { t: "El pulsador también manda, y los navegadores se enteran", ve: (b) => visto(b, "boton") },
        { t: "Quien no tiene la clave no puede mandar", ve: (b) => visto(b, "intruso"), d: (b) => (b.r71 ? `contestó ${b.r71}` : "") },
      ],
      alPedir(b, id, o) { const k = /led=(\d)/.exec(o.cuerpo); if (k && o.metodo === "POST") { b.pide71 = b.pide71 || []; b.pide71[id === "n1" ? 0 : 1] = { k: Number(k[1]), t: b.t, antes: (b.leds71 || [])[Number(k[1])] }; } },
      guion(b) { b.avanzar(3500); ["n1", "n2"].forEach((id) => [0, 1, 2, 3].forEach((k) => { const p = b.parte(id); p.c.pide(p, b, { metodo: "POST", ruta: "/cambia", cuerpo: `led=${k}&clave=${CLAVE71}` }, () => {}); b.avanzar(350); })); b.avanzar(2600); b.mover("s1", true); b.avanzar(200); b.mover("s1", false); b.avanzar(3200); this.acciones[0].hace(b); b.avanzar(700); },
      ideas: [
        "El ESP32 trae el WiFi adentro. Entra a la red como un celular, recibe una dirección, y contesta en ella los pedidos que le llegan al puerto 80.",
        "El navegador pide la página una sola vez. Después pregunta el estado cada segundo, en JSON: así se entera de lo que cambió otro, o el pulsador.",
        "El estado vive en la placa, no en la página. Si cada navegador guardara el suyo, terminarían mostrando cosas distintas.",
        "Trabaja con 3,3 V: 5 V en un pin lo dañan. Un LED azul pide 3,1 V, y con 3,3 apenas alumbra. Los pines 34 al 39 solo son entradas. El 0, el 2, el 12 y el 15 deciden cómo arranca: mejor dejarlos libres.",
        "Cualquiera conectado a esa red puede mandarle pedidos. La clave lo frena, pero viaja sin cifrar: mírala en el registro de la red. Quien escuche la puede copiar.",
      ],
      prueba: [
        { t: "Quita la revisión de la clave, y que un desconocido apague tus luces.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("servidor.arg(\"clave\") != CLAVE", "false")); } },
        { t: "Lleva el pulsador al pin 12, con el otro lado a 3,3 V, y reinicia la placa con él apretado.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("BOTON = 23", "BOTON = 12").replace("INPUT_PULLUP", "INPUT_PULLDOWN").replace("digitalRead(BOTON) == LOW", "digitalRead(BOTON) == HIGH")); ["u1.23", "a30"].forEach((k) => b.quitarCable(b.cables.find((w) => w.a === k))); return b.unir("u1.12", "a28", "blanco") || b.unir("u1.3V3", "a30", "rojo"); } },
      ],
    },
    {
      n: 72, id: "mqtt", t: "Estación meteorológica MQTT", placa: 400, trafico: true, controles: ["temp", "hum", "pres"], ambiente: { temp: 21, hum: 55, pres: 1016 },
      o: "Publica temperatura, humedad y presión para quien quiera leerlas.",
      partes: [["u1", "esp32", { monitor: 115200, rotulo: "Estación" }], ["w1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["k1", "broker", { botones: [{ t: "Encender la luz", tema: "patio/estacion1/luz/manda", valor: "on" }, { t: "Apagar la luz", tema: "patio/estacion1/luz/manda", valor: "off" }] }], ["m1", "bme280", { altura: 520 }], ["r1", "resistencia", { ohm: 100 }], ["d1", "led", { color: "verde" }]],
      montaje: { m1: "c5", r1: "c14 c18", d1: "e18 e19" }, ritmos: [1, 5],
      cables: [["u1.3V3", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a5", "B+4", "rojo"], ["a6", "B-5", "negro"], ["u1.22", "a7", "amarillo"], ["u1.21", "a8", "verde"], ["u1.16", "a14", "azul"], ["a19", "B-15", "negro"]],
      sketch: ESTACION,
      tabla: { titulo: "Lo que guarda el broker", columnas: ["Tema", "Último mensaje", "Retenido", "Hace"], vacia: "Nadie ha publicado todavía.", filas: (b) => [...(b.parte("k1").s.temas || new Map())].map(([t, v]) => [t, v.valor, v.retenido ? "sí" : "no", `${Math.round(b.t - v.t)} s`]) },
      dato(b) { const k = b.parte("k1").s, e = k.temas && k.temas.get("patio/estacion1/estado"); return b.parte("w1").o.apagado || b.parte("k1").o.apagado ? `Sin comunicación. El broker cree que la estación está ${e ? e.valor : "sin estado"}` : e ? `La estación está ${e.valor}` : "Conectando…"; },
      mide(b) {
        const k = b.parte("k1").s, { temp, hum, pres } = b.ambiente, base = "patio/estacion1/", v = (m) => { const x = k.temas && k.temas.get(base + m); return x ? { ...x, j: json(x.valor) } : null; }; if (!k.temas) return; const e = v("estado"); if (e && e.valor === "desconectada" && e.de === "última voluntad") { vio(b, "voluntad"); b.cayo72 = true; } if (e && e.valor === "conectada" && b.cayo72) vio(b, "vuelve"); if (!corre(b)) return;
        const l = [["temperatura", temp, 0.4, "°C"], ["humedad", hum, 1.5, "%"], ["presion", pres, 0.6, "hPa"]].map(([m, real, d, u]) => { const x = v(m); return Boolean(x && x.j && b.t - x.t < 6 && x.retenido && x.j.unidad === u && /^\d{4}-\d\d-\d\dT/.test(x.j.hora || "") && Math.abs(x.j.valor - real) < d); }); if (l[0] && l[1]) vio(b, "datos"); if (l[2]) vio(b, "mar"); const i = b.i("d1") > 0.003, luz = v("luz"), man = v("luz/manda"); if (man && luz && b.t - man.t < 2 && luz.t >= man.t && (man.valor === "on") === i && luz.valor === man.valor) vio(b, man.valor);
      },
      revision: [
        { t: "Publica temperatura y humedad, con unidad y hora", ve: (b) => visto(b, "datos") },
        { t: "Publica la presión llevada al nivel del mar", ve: (b) => visto(b, "mar") },
        { t: "El LED obedece al tema de mando y publica su estado", ve: (b) => visto(b, "on", "off") },
        { t: "Si se corta, el broker avisa con la última voluntad", ve: (b) => visto(b, "voluntad") },
        { t: "Después del corte vuelve sola", ve: (b) => visto(b, "vuelve") },
      ],
      guion(b) { const k = b.parte("k1"), toca = (id) => { k.c.tecla(k, b, id, true); b.avanzar(1500); }; b.avanzar(6500); toca("0"); toca("1"); b.mover("w1", true); b.avanzar(11000); b.mover("w1", false); b.avanzar(12000); },
      ideas: [
        "En MQTT nadie le habla directo a nadie. Cada uno publica en un tema, y el broker lo entrega a los que se suscribieron. Se puede agregar un lector sin tocar la estación.",
        "Los temas van de lo general a lo particular: lugar, equipo y magnitud. Así alguien puede pedir patio/#, y recibir todo el patio.",
        "Un mensaje retenido queda guardado. Quien se suscribe después recibe el último valor de inmediato, sin esperar.",
        "Al conectarse, la estación deja su última voluntad. Si se corta sin despedirse, el broker la publica por ella. Se da cuenta porque dejó de recibir sus avisos.",
        "Cuando falla, no insiste a cada rato: espera 1 segundo, después 2, 4, 8. Si mil equipos vuelven juntos tras un corte de luz, así no botan al broker.",
        "El sensor mide la presión del lugar. A 520 m hay unos 60 hPa menos que en la costa. Los mapas del tiempo la llevan al nivel del mar para poder comparar.",
      ],
      prueba: [
        { t: "Quita la última voluntad y apaga el WiFi. El broker sigue creyendo que está conectada.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace('mqtt.connect("estacion1", (BASE + "estado").c_str(), 1, true, "desconectada")', 'mqtt.connect("estacion1")')); b.avanzar(5000); b.mover("w1", true); } },
        { t: "Bota el broker, espera, y vuelve a levantarlo.", hace: (b) => { b.avanzar(20); b.mover("k1", true); } },
      ],
    },
    {
      n: 73, id: "tablero-datos", t: "Tablero de datos", placa: 400, largo: 0.5, trafico: true,
      o: "Guarda el clima de cada minuto, y no pierdas nada aunque se corte la red.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["w1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["k1", "influx", { ficha: "solo-escritura-patio", limite: 28, dias: 1 }], ["a1", "dia", { calor: 0 }], ["m1", "bme280", { altura: 520 }], ["m2", "bh1750", {}]],
      montaje: { m1: "c5", m2: "c14" }, ritmos: [1, 60, 600], ritmo: 60,
      cables: [["u1.3V3", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a5", "B+4", "rojo"], ["a6", "B-5", "negro"], ["u1.22", "a7", "amarillo"], ["u1.21", "a8", "verde"], ["b7", "b16", "amarillo"], ["b8", "a17", "verde"], ["a14", "B+11", "rojo"], ["a15", "B-12", "negro"]],
      sketch: REGISTRO,
      acciones: [{ t: "Ver otra magnitud", dice: "Cambió la serie del gráfico.", hace: (b) => { const l = ["temperatura", "humedad", "presion", "luz"]; b.ver73 = l[(l.indexOf(b.ver73 || "temperatura") + 1) % 4]; } }, { t: "Cambiar la ventana de promedio", dice: "Cada punto del gráfico promedia más o menos tiempo.", hace: (b) => { const l = [60, 300, 900, 3600]; b.w73 = l[(l.indexOf(b.w73 || 60) + 1) % 4]; } }, { t: "Bajar docker-compose.yml", dice: "Con ese archivo montas InfluxDB y Grafana de verdad. Lee sus primeras líneas.", hace: () => ({ archivo: "docker-compose.yml", texto: COMPOSE }) }],
      tabla: { titulo: "Tablero", columnas: ["Serie", "Último", "Mínimo", "Máximo", "Promedio"], vacia: "Esperando el primer lote.", filas: (b) => { const k = b.parte("k1"), u = { temperatura: "°C", humedad: "%", presion: "hPa", luz: "lux" }, n = (x) => x.toLocaleString("es-CL", { maximumFractionDigits: 1 }); return [...(k.s.crudo || new Map())].map(([q, l]) => { const v = l.map((x) => x[1]); return [`${q}, ${u[q] || ""}`, n(v[v.length - 1]), n(Math.min(...v)), n(Math.max(...v)), n(v.reduce((a, x) => a + x, 0) / v.length)]; }); } },
      dato(b) { const m = micro(b), k = b.parte("k1").s, n = m.ver("hay"); return k.alerta ? `Alerta: más de ${b.parte("k1").o.limite} °C por cinco minutos` : b.parte("w1").o.apagado ? `Sin red. La placa guarda ${n} medidas en su memoria` : k.lotes ? `${k.lotes} lotes recibidos. El último traía ${k.ultimoLote} medidas` : "Esperando la hora y el primer lote"; },
      mide(b) {
        const k = b.parte("k1").s, T = k.crudo && k.crudo.get("temperatura"), cortado = b.parte("w1").o.apagado; if (cortado) b.off73 = b.off73 ?? b.t; else if (b.off73 !== undefined) { b.corte73 = [b.off73, b.t]; b.off73 = undefined; } if (!T || k.version === b.v73) return; b.v73 = k.version;
        if (["temperatura", "humedad", "presion", "luz"].every((s) => (k.crudo.get(s) || []).length > 4) && k.ultimoLote > 1 && Math.abs(T[T.length - 1][1] - b.ambiente.temp) < 1.5 && cerca(k.crudo.get("luz").at(-1)[1] + 50, b.ambiente.lux + 50, 0.3)) vio(b, "lotes"); if (k.alerta) vio(b, "alerta"); const c = b.corte73; if (c && c[1] - c[0] >= 7200) { const a = EPOCA73 + c[0] - 120, z = EPOCA73 + c[1], l = T.filter(([t]) => t >= a && t <= z + 60).map(([t]) => t); if (l.length > 10 && l[l.length - 1] >= z - 40 && l.every((t, i) => !i || t - l[i - 1] <= 45)) vio(b, "huecos"); }
      },
      revision: [
        { t: "Las cuatro series llegan por lotes, cada medida con su hora", ve: (b) => visto(b, "lotes") },
        { t: "Un corte de dos horas no deja huecos", ve: (b) => visto(b, "huecos"), d: (b) => (b.off73 !== undefined ? `${coma((b.t - b.off73) / 60)} min cortada` : "") },
        { t: "Avisa cuando la temperatura pasa el límite por cinco minutos", ve: (b) => visto(b, "alerta") },
      ],
      guion(b) { b.avanzar(400e3); b.mover("w1", true); b.avanzar(7300e3); b.mover("w1", false); b.avanzar(400e3); b.girar("a1", "calor", 15); b.avanzar(700e3); },
      curva: { titulo: "Serie en el tiempo", x: (b) => { const l = serie73(b), z = l.length ? l[l.length - 1][0] : 12, a = l.length ? l[0][0] : 11; return { t: "Hora del día", min: Math.floor(a * 4) / 4, max: Math.max(Math.floor(a * 4) / 4 + 0.5, z) }; }, y: (b) => { const v = serie73(b).map((x) => x[1]), k = b.ver73 || "temperatura", a = Math.min(...v, Infinity), z = Math.max(...v, -Infinity), m = Math.max({ temperatura: 2, humedad: 5, presion: 2, luz: 500 }[k], (z - a) * 0.1); return { t: { temperatura: "Temperatura, °C", humedad: "Humedad, %", presion: "Presión, hPa", luz: "Luz, lux" }[k], min: v.length ? Math.floor(a - m) : 0, max: v.length ? Math.ceil(z + m) : 1 }; }, clave: (b) => `${b.parte("k1").s.version}|${b.ver73}|${b.w73}`, series: (b) => { const l = serie73(b); return l.length ? [{ t: `Promedio cada ${(b.w73 || 60) / 60} min`, pts: l }] : []; }, punto: () => null, pie: (b) => { const k = b.parte("k1").s, n = k.crudo && k.crudo.get("temperatura"), h = k.hora && k.hora.get("temperatura"); return n ? `Detalle: ${n.length} medidas, que se guardan un día. Promedios por hora: ${h ? h.size : 0}, que no se borran` : "Espera el primer lote"; } },
      ideas: [
        "Cada medida lleva su propia hora, tomada de internet por NTP. Así no importa cuándo llegue: la base la pone en su lugar.",
        "Si no hay red, la placa las guarda en una cola circular. Al volver manda lo pendiente, de a 60 por vez. Solo borra lo que la base confirmó.",
        "El formato se llama line protocol: el nombre, las etiquetas, los valores y la hora. Las etiquetas dicen de dónde viene, y sirven para buscar.",
        "Mandar de a varias juntas gasta mucho menos que abrir una conexión por cada medida.",
        "Un promedio por ventana limpia el ruido, pero esconde los extremos. Para una alerta conviene mirar el detalle, y exigir que dure unos minutos.",
        "Guardar cada medio minuto por años no sirve a nadie. Se conserva el detalle por unos días, y promedios por hora para la historia.",
      ],
      prueba: [
        { t: "Manda cada medida con la hora en que sale, no con la hora en que se tomó. Corta la red media hora y mira el gráfico.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace('String(m.hora)', 'String((unsigned long)time(nullptr))')); b.avanzar(300e3); b.mover("w1", true); } },
        { t: "Usa una ficha equivocada. La base contesta 401 y no guarda nada.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("solo-escritura-patio", "adivina")); } },
      ],
    },
    {
      n: 74, id: "modbus-rtu", t: "Lectura de un medidor Modbus RTU", placa: 400, opcionales: ["r1"],
      o: "Pregúntale a un medidor de tablero cuánto consume la carga.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["x1", "max485", { v3: true }], ["k1", "medidor", { dir: 1, baud: 2400, par: 0, que: "hervidor" }], ["w1", "oled", { dir: 0x3c }], ["r1", "resistencia", { ohm: 120 }]],
      montaje: { w1: "f22", r1: "c4 c9" }, ritmos: [1],
      cables: [["u1.3V3", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["x1.VCC", "A+2", "rojo"], ["x1.GND", "A-2", "negro"], ["u1.17", "x1.DI", "verde"], ["u1.16", "x1.RO", "azul"], ["u1.4", "j2", "violeta"], ["i2", "x1.DE", "violeta"], ["h2", "x1.RE", "violeta"], ["x1.A", "a4", "amarillo"], ["x1.B", "a9", "blanco"], ["b4", "k1.A", "amarillo"], ["b9", "k1.B", "blanco"], ["A-4", "k1.GND", "negro"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.22", "j24", "amarillo"], ["u1.21", "j25", "verde"]],
      sketch: LECTOR,
      acciones: [{ t: "Cruzar A con B", dice: "Los dos hilos del medidor quedaron cambiados.", hace: (b) => { ["b4", "b9"].forEach((h) => b.quitarCable(b.cables.find((w) => w.a === h && /^k1/.test(w.b)))); return b.unir("b4", "k1.B", "blanco") || b.unir("b9", "k1.A", "amarillo"); } }, { t: "Cambiar la dirección del medidor a 7", dice: "El programa sigue preguntándole al 1.", hace: (b) => { b.parte("k1").o.dir = 7; } }, { t: "Medidor a 9600 baudios", dice: "El programa sigue a 2400.", hace: (b) => { b.parte("k1").o.baud = 9600; } }, { t: "Medidor con paridad par", dice: "El programa manda sin paridad.", hace: (b) => { b.parte("k1").o.par = 2; } }, { t: "Pedir un registro que no existe", dice: "Ahora pide el registro 0x0300.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("{0x0000,", "{0x0300,")); } }, { t: "Dejar todo como estaba", dice: "Medidor en la dirección 1, a 2400 baudios y sin paridad.", hace: (b) => { Object.assign(b.parte("k1").o, { dir: 1, baud: 2400, par: 0 }); const w = b.cables.filter((q) => /^k1\.[AB]$/.test(q.b)); if (w.length === 2 && w.some((q) => q.a === "b4" && q.b === "k1.B")) { w.forEach((q) => b.quitarCable(q)); b.unir("b4", "k1.A", "amarillo"); b.unir("b9", "k1.B", "blanco"); } micro(b).cargar(b.sketch("u1")); } }],
      tabla: { titulo: "La última conversación, byte por byte", columnas: ["", "Bytes", "Qué dicen"], filas: (b) => conversa(b) },
      dato(b) { const m = micro(b), f = m.ver("falla"); return f === undefined || !m.ver("vueltas") ? "" : f === 0 ? `El medidor contesta: ${coma(m.ver("valor")[0], 1)} V, ${coma(m.ver("valor")[1], 2)} A y ${coma(m.ver("valor")[2])} W` : f === 1 ? "Sin respuesta. Puede ser el cableado, la dirección, la velocidad o la paridad" : f === 2 ? "Llegó una respuesta con el CRC malo" : `El medidor contesta con la excepción ${f - 10}`; },
      mide(b) {
        const m = micro(b), k = b.parte("k1"), r = k.c.mide(k), v = m.ver("valor"), f = m.ver("falla"), n = m.ver("vueltas"), q = estable(b, "m74", `${k.o.que}|${k.o.dir}|${k.o.baud}|${k.o.par}|${b.version}|${m.t0}`); if (!corre(b) || !b.parte("w1").s.on || q < 3 || !n || !v) return; const recto = b.red("k1.A") === b.red("x1.A") && b.red("k1.B") === b.red("x1.B"), bien = recto && k.o.dir === 1 && k.o.baud === 2400 && !k.o.par;
        if (f === 0 && bien && Math.abs(v[0] - r.V) < 1.5 && Math.abs(v[1] - r.I) < 0.03 * r.I + 0.02 && Math.abs(v[2] - r.P) < 0.03 * r.P + 1 && Math.abs(v[3] - r.kWh) < 0.02 && Math.abs(v[4] - r.Hz) < 0.05) fija(b, `c${k.o.que}`); if (f === 1) { if (!recto) fija(b, "cruzado"); else if (k.o.dir !== 1) fija(b, "direccion"); else if (k.o.baud !== 2400) fija(b, "velocidad"); else if (k.o.par) fija(b, "paridad"); } if (f === 12 && bien) fija(b, "excepcion");
      },
      revision: [
        { t: "Las cinco lecturas coinciden con el medidor, con dos cargas distintas", queda: true, ve: (b) => ["hervidor", "motor", "fluor", "fuente", "nada"].filter((k) => fijo(b, `c${k}`)).length >= 2, d: (b) => { const n = ["hervidor", "motor", "fluor", "fuente", "nada"].filter((k) => fijo(b, `c${k}`)).length; return n ? `${n} ${n === 1 ? "carga" : "cargas"}` : ""; } },
        { t: "Con A y B cruzados, u otra dirección, velocidad o paridad, avisa que nadie contesta", queda: true, ve: (b) => fijo(b, "cruzado", "direccion", "velocidad", "paridad"), d: (b) => { const n = ["cruzado", "direccion", "velocidad", "paridad"].filter((k) => fijo(b, k)).length; return n ? `${n} de 4 fallas` : ""; } },
        { t: "Con un registro que no existe, muestra la excepción 2", queda: true, ve: (b) => fijo(b, "excepcion") },
      ],
      guion(b) { const k = b.parte("k1"), a = this.acciones, haz = (i, ms) => { a[i].hace(b); b.avanzar(ms); }; b.avanzar(4600); k.c.tecla(k, b, "motor", true); b.avanzar(4600); for (const i of [0, 1, 2, 3, 4]) { haz(i, 5200); haz(5, 300); } },
      ideas: [
        "En Modbus uno pregunta y los demás solo contestan. El pedido lleva la dirección del equipo, la función, el primer registro, cuántos se piden, y dos bytes de control.",
        "Cada registro tiene 16 bits. Un número con decimales ocupa 32, así que va repartido en dos. Algunos fabricantes mandan primero la mitad alta y otros la baja: si el valor sale absurdo, prueba al revés.",
        "El CRC se calcula con todos los bytes. Si uno solo cambió en el camino, no calza y la trama se bota.",
        "El silencio también informa. Si nadie contesta, el problema está en el cable, la dirección, la velocidad o la paridad. Si llega una excepción, la comunicación está bien y lo malo es el pedido.",
        "El chip es un MAX3485, de 3,3 V. Un MAX485 común entrega 5 V, y daña al ESP32.",
        "A 2400 baudios y pocos metros, los 120 Ω casi no se notan. En líneas largas o rápidas son obligatorios: lo viste en el bus RS-485.",
        "Este mapa se parece al del SDM120. Antes de usarlo en terreno, confirma los registros en el manual de tu equipo.",
        "El medidor va en el tablero, en riel DIN y con su protección. A la protoboard solo llegan los hilos de comunicación.",
      ],
      prueba: [
        { t: "Cruza A con B. No se quema nada, y nadie contesta.", hace(b) { return b.proyecto.acciones[0].hace(b); } },
        { t: "Junta las dos mitades del número en el orden contrario.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("r[3], r[4], r[5], r[6]", "r[5], r[6], r[3], r[4]")); } },
      ],
    },
    {
      n: 75, id: "gateway-modbus", t: "Gateway Modbus RTU a TCP", placa: 400, trafico: true, opcionales: ["r1", "r2"],
      o: "Deja que tres computadores de la red lean un bus de dos hilos.",
      partes: [["u1", "esp32", { monitor: 115200, rotulo: "Gateway" }], ["x1", "max485", { v3: true }], ["k1", "medidor", { dir: 1, baud: 9600, par: 0, que: "motor" }], ["k2", "variador", { dir: 2, baud: 9600, par: 0 }], ["w1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["t1", "scada", { rotulo: "SCADA bodega", unidad: 1, f: 4, reg: 0, n: 2, u: "V", ms: 400 }], ["t2", "scada", { rotulo: "SCADA energía", unidad: 1, f: 4, reg: 12, n: 2, u: "W", ms: 400 }], ["t3", "scada", { rotulo: "SCADA motores", unidad: 2, f: 4, reg: 0, n: 1, u: "rpm", ms: 400 }], ["r1", "resistencia", { ohm: 120 }], ["r2", "resistencia", { ohm: 120 }]],
      montaje: { r1: "c4 c9", r2: "c20 c25" }, ritmos: [1],
      cables: [["u1.3V3", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["x1.VCC", "A+2", "rojo"], ["x1.GND", "A-2", "negro"], ["u1.17", "x1.DI", "verde"], ["u1.16", "x1.RO", "azul"], ["u1.4", "j2", "violeta"], ["i2", "x1.DE", "violeta"], ["h2", "x1.RE", "violeta"], ["x1.A", "a4", "amarillo"], ["x1.B", "a9", "blanco"], ["b4", "b20", "amarillo"], ["b9", "b25", "blanco"], ["e4", "k1.A", "amarillo"], ["e9", "k1.B", "blanco"], ["A-4", "k1.GND", "negro"], ["a20", "k2.A", "amarillo"], ["a25", "k2.B", "blanco"], ["A-20", "k2.GND", "negro"]],
      sketch: GATEWAY,
      acciones: [{ t: "Un desconocido manda detener el motor", dice: "Un equipo cualquiera de la red mandó escribir en el variador. Nadie le pidió una clave: Modbus no tiene.", hace: (b) => intruso(b) }],
      tabla: { titulo: "Los tres clientes", columnas: ["Cliente", "Pregunta por", "Último valor", "Respuestas", "Errores"], filas: (b) => ["t1", "t2", "t3"].map((id) => { const { s, o } = b.parte(id); return [o.rotulo, `equipo ${o.unidad}, registro ${o.reg}`, s.error ? s.error : s.valor === undefined ? "—" : `${coma(s.valor, 1)} ${o.u}`, String(s.bien || 0), String(s.malas || 0)]; }) },
      dato(b) { const m = micro(b); return m.wifi && m.wifi.host ? `Gateway en ${m.wifi.host.ip}, puerto 502. Atendió ${m.ver("atendidos")} pedidos y rechazó ${m.ver("negados")} escrituras` : "El gateway todavía no entra a la red"; },
      mide(b) {
        if (!corre(b)) return; const s = ["t1", "t2", "t3"].map((id) => b.parte(id).s), k = b.parte("k1"), v = b.parte("k2"), r = k.c.mide(k); if (b.ini75 !== b.micros[0].t0) { b.ini75 = b.micros[0].t0; b.cta75 = s.map((x) => [x.bien || 0, x.malas || 0]); } const c = b.cta75, listos = s.every((x, i) => x.bien - c[i][0] >= 5 && x.malas === c[i][1] && b.t - x.tv < 1.5);
        if (listos && Math.abs(s[0].valor - r.V) < 3 && cerca(s[1].valor, r.P, 0.03) && Math.abs(s[2].valor - v.s.rpm) < 300 && !v.o.mudo) fija(b, "tres"); if (v.o.mudo && s[2].exc === 11 && s[0].bien - c[0][0] > 2) fija(b, "mudo"); if (b.i75 && b.t - b.i75.t > 0.5 && b.t - b.i75.t < 3 && b.i75.exc === 1 && (v.s.escritas || 0) === b.i75.antes) fija(b, "defensa");
      },
      revision: [
        { t: "Los tres clientes reciben cada uno su respuesta", queda: true, ve: (b) => fijo(b, "tres"), d: (b) => { const n = ["t1", "t2", "t3"].reduce((a, id) => a + (b.parte(id).s.bien || 0), 0); return n ? `${n} respuestas` : ""; } },
        { t: "Si el variador no contesta, responde la excepción 0x0B, y los demás siguen", queda: true, ve: (b) => fijo(b, "mudo") },
        { t: "En solo lectura, la orden de un desconocido no llega al bus", queda: true, ve: (b) => fijo(b, "defensa") },
      ],
      guion(b) { b.avanzar(7000); b.mover("k2", true); b.avanzar(4500); b.mover("k2", false); b.avanzar(1500); this.acciones[0].hace(b); b.avanzar(1500); },
      ideas: [
        "El contenido es el mismo en los dos lados: equipo, función y datos. Por cable de dos hilos va con un CRC al final. Por la red va con una cabecera de 7 bytes adelante, porque TCP ya se encarga de que llegue sano.",
        "La cabecera lleva un número de transacción. El gateway lo devuelve igual, y así cada cliente reconoce su respuesta.",
        "En la red pueden preguntar varios a la vez, pero en el bus habla uno solo. El gateway los pone en fila y atiende uno por turno.",
        "Si el equipo no contesta, el cliente no puede quedar esperando. La excepción 0x0B dice justo eso: el gateway está bien, y el equipo de atrás no respondió.",
        "Modbus nació en 1979 para un cable adentro de una fábrica: no tiene clave ni cifrado. En una red, cualquiera que llegue al puerto 502 puede escribir en un variador.",
        "Las defensas van afuera del protocolo: una red separada para los equipos, una lista de quién puede conectarse, y un gateway que solo deja leer. Nunca se publica el puerto 502 en internet.",
      ],
      prueba: [
        { t: "Desactiva el modo solo lectura, y que el desconocido detenga el motor.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("SOLO_LECTURA = true", "SOLO_LECTURA = false")); } },
        { t: "Contesta siempre con el número de transacción cero. Los clientes ya no reconocen lo suyo.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("memcpy(sale, t, 4);", "memset(sale, 0, 4);")); } },
      ],
    },
    {
      n: 76, id: "esp-now", t: "Sensores ESP-NOW de bajo consumo", placa: 400, aLado: ["b1", "u2", "u3"], trafico: true, largo: 0.5, controles: ["temp", "hum"],
      o: "Haz que un sensor a pila funcione por años.",
      partes: [["u1", "esp32", { rotulo: "Nodo a pila", usb: false, modulo: true, monitor: 115200, mac: "24:6F:28:AA:00:01" }], ["u2", "esp32", { rotulo: "Nodo con USB", monitor: 115200, mac: "24:6F:28:AA:00:02" }], ["u3", "esp32", { rotulo: "Central", monitor: 115200, mac: "24:6F:28:AA:00:03" }], ["b1", "celda18650", {}], ["v1", "ldo", {}], ["m1", "bme280", {}], ["m2", "bme280", {}]],
      montaje: { v1: "c3", m1: "c9", m2: "c18" }, ritmos: [1, 10, 60, 300], ritmo: 60,
      cables: [["b1.+", "a4", "rojo"], ["b1.-", "B-1", "negro"], ["a3", "B-2", "negro"], ["a5", "B+4", "rojo"], ["u1.3V3", "B+1", "rojo"], ["u1.GND", "B-3", "negro"], ["a9", "B+7", "rojo"], ["a10", "B-8", "negro"], ["u1.22", "a11", "amarillo"], ["u1.21", "a12", "verde"], ["u2.3V3", "a18", "rojo"], ["u2.GND", "a19", "negro"], ["u2.22", "a20", "amarillo"], ["u2.21", "a21", "verde"]],
      sketches: { u1: NODO(1), u2: NODO(2), u3: CENTRAL },
      acciones: [{ t: "Repetir el último mensaje", dice: "Alguien grabó un mensaje del aire y lo mandó otra vez, sin entenderlo.", hace: (b) => { b.r76 = { t: b.t, n: micro(b, "u3").ver("repetidos") }; b.wifi.repite(); } }, { t: "Cambiar el nodo por una placa de desarrollo", dice: "Mismo programa, con el regulador, el LED y el chip USB de la placa. Mira cuánto gasta dormida.", hace: (b) => { const o = b.parte("u1").o; o.modulo = !o.modulo; b.cambio(); return { dice: o.modulo ? "Otra vez el módulo solo." : "Ahora es una placa de desarrollo. Mira cuánto gasta dormida." }; } }],
      tabla: { titulo: "Lo que gasta el nodo a pila", columnas: ["", "Corriente"], vacia: "Hacen falta dos despertares para medir un ciclo.", filas: (b) => { const p = b.parte("b1"), c = p.c.ciclo(p); return c ? [["Dormido", mA(c.dormido)], ["Al transmitir", mA(c.pico)], [`Promedio de un ciclo de ${coma(c.T)} s`, mA(c.sumada)], ["Lo que pierde la celda sola", mA(60 / 720)], ["Duración con una celda de 3000 mAh", dura76(p.c.horas(p, c.sumada))]] : []; } },
      dato(b) { const p = b.parte("b1"), c = p.c.ciclo(p); return c ? `Promedio: ${mA(c.sumada)}. La celda duraría ${dura76(p.c.horas(p, c.sumada))}` : "Midiendo el primer ciclo"; },
      mide(b) {
        const m = micro(b, "u3"), t = m.ver("temp"), n = m.ver("cuentas"), { temp } = b.ambiente; if (!t || !corre(b, "u3")) return; if ([1, 2].every((k) => n[k] > 1 && Math.abs(t[k] - temp) < 1)) fija(b, "llegan"); const p = b.parte("b1"), v = p.s.version; if (v !== b.v76) { b.v76 = v; const c = p.c.ciclo(p); if (c && c.T > 20) { b.c76 = c; if (cerca(c.sumada, c.media, 0.03)) { if (c.sumada < 0.1) fija(b, "poco"); if (p.c.horas(p, c.sumada) > 8760) fija(b, "dura"); } } }
        if (b.r76 && b.t - b.r76.t > 0.02 && b.t - b.r76.t < 5 && m.ver("repetidos") === b.r76.n + 1) fija(b, "repetido");
      },
      revision: [
        { t: "Las medidas de los dos nodos llegan a la central, sin router", queda: true, ve: (b) => fijo(b, "llegan"), d: (b) => { const n = micro(b, "u3").ver("cuentas"); return n ? `${n[1] + n[2]} mensajes` : ""; } },
        { t: "El nodo a pila gasta menos de 0,1 mA en promedio", queda: true, ve: (b) => fijo(b, "poco"), d: (b) => (b.c76 ? mA(b.c76.sumada) : "") },
        { t: "Con una celda dura más de un año", queda: true, ve: (b) => fijo(b, "dura"), d: (b) => (b.c76 ? dura76(b.parte("b1").c.horas(b.parte("b1"), b.c76.sumada)) : "") },
        { t: "La central descarta un mensaje repetido", queda: true, ve: (b) => fijo(b, "repetido") },
      ],
      guion(b) { b.avanzar(620e3); this.acciones[0].hace(b); b.avanzar(3000); },
      curva: { titulo: "Un despertar del nodo a pila", x: { t: "Milisegundos desde que despierta", min: 0, max: 400 }, y: { t: "Corriente, mA", min: 0, max: 220 }, clave: (b) => String(b.parte("b1").s.version), series: (b) => { const p = b.parte("b1"), c = p.c.ciclo(p); if (!c) return []; const pts = []; let u = 0; c.l.forEach(([t, i]) => { const x = (t - c.desde) * 1000; if (x < -5 || x > 400) return; pts.push([Math.max(0, x), u], [Math.max(0, x), i]); u = i; }); if (pts.length) pts.push([400, u]); return [{ t: "Corriente de la celda", pts }]; }, punto: () => null, pie: (b) => (b.c76 ? `Está despierto menos de medio segundo de cada ${coma(b.c76.T)}` : "Espera dos despertares") },
      ideas: [
        "Con WiFi, solo entrar a la red toma más de un segundo a 100 mA. ESP-NOW no se conecta a nada: manda un mensaje corto a la dirección MAC del otro, y listo.",
        "En sueño profundo se apaga todo menos un reloj. Al despertar, el programa parte de cero en setup(). Por eso loop() queda vacío.",
        "Lo que tiene que recordarse va en la memoria RTC, la única que no se apaga. Ahí vive la cuenta de mensajes.",
        "Aunque transmitir pide cerca de 200 mA, dura un par de milisegundos. Lo que más pesa es el arranque. La energía es corriente por tiempo: mira el área, no la altura.",
        "Dormido, el módulo pide unos 12 µA. Una placa de desarrollo pide casi 10 mA por su regulador, su LED y el chip del USB: la celda duraría dos semanas en vez de años.",
        "Con tan poco gasto, la celda pierde más por sí sola que lo que usa el nodo.",
        "El sensor también cuenta. Como viene, mide sin parar y pide 0,66 mA: diez veces más que todo lo demás. Por eso se le pide una sola medida, y se duerme.",
        "Los mensajes van cifrados entre pares que comparten una llave. Aun así, alguien puede grabar uno y repetirlo sin entenderlo. La cuenta lo delata: la central solo acepta números mayores al último.",
      ],
      prueba: [
        { t: "Despierta cada 10 segundos en vez de cada 5 minutos, y compara la duración.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("DUERME = 300", "DUERME = 10")); } },
        { t: "Quita el sueño profundo: el nodo espera con delay().", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  esp_deep_sleep_start();", "  delay(DUERME * 1000);\\n  ESP.restart();")); } },
      ],
    },
    {
      n: 77, id: "monitor-tablero", t: "Monitor de temperatura para tableros", placa: 400, largo: 0.5, controles: ["temp"], trafico: true,
      o: "Descubre un borne flojo por su calor, antes de que falle.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["w1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["k1", "tablero", { amp: 30, flojo: 0 }], ["c1", "chat", { token: TOKEN77 }], ["q1", "ds18b20", { n: 11, t: 20, sitio: "R", rotulo: "Borne R" }], ["q2", "ds18b20", { n: 12, t: 20, sitio: "S", rotulo: "Borne S" }], ["q3", "ds18b20", { n: 13, t: 20, sitio: "T", rotulo: "Borne T" }], ["q4", "ds18b20", { n: 14, t: 20, sitio: "amb", rotulo: "Aire" }], ["r1", "resistencia", { ohm: 4.7e3 }], ["r2", "resistencia", { ohm: 100 }], ["d1", "led", { color: "rojo" }], ["z1", "buzzer", { activo: true }]],
      montaje: { q1: "c2", q2: "c6", q3: "c10", q4: "c14", r1: "b15 b20", r2: "c22 c26", d1: "e26 e27", z1: "h5 h9" }, ritmos: [1, 10, 60], ritmo: 10,
      cables: [["u1.3V3", "B+2", "rojo"], ["u1.GND", "B-2", "negro"], ["a2", "B-1", "negro"], ["a4", "B+3", "rojo"], ["a6", "B-5", "negro"], ["a8", "B+6", "rojo"], ["a10", "B-8", "negro"], ["a12", "B+10", "rojo"], ["a14", "B-11", "negro"], ["a16", "B+13", "rojo"], ["u1.4", "b3", "verde"], ["a3", "a7", "verde"], ["b7", "b11", "verde"], ["a11", "a15", "verde"], ["a20", "B+16", "rojo"], ["u1.26", "a22", "azul"], ["a27", "B-22", "negro"], ["u1.25", "j5", "violeta"], ["j9", "A-7", "negro"], ["B-25", "A-25", "negro"]],
      sketch: VIGIA,
      acciones: [{ t: "Escribir el token por el monitor", dice: "La placa lo guardó en su memoria. No quedó en el programa.", hace: (b) => { micro(b).serie.recibir(`token ${TOKEN77}\n`); } }],
      dato(b) { const m = micro(b), T = b.parte("k1").s.T; return !T ? "" : !m.ver("hayToken") ? "Falta el token del bot. Escríbelo por el monitor, o toca el botón" : m.ver("alarma") ? `Alarma: el borne S está a ${coma(T.S)} °C${m.ver("reconocida") ? ". Ya la reconociste" : ""}` : `Bornes a ${coma(T.R)}, ${coma(T.S)} y ${coma(T.T)} °C, con el aire a ${coma(b.ambiente.temp)}`; },
      mide(b) {
        const m = micro(b), k = b.parte("k1"), c = b.parte("c1").s, T = k.s.T; if (!T || !c.l) return; if (b.t - (b.r77 ?? -9) >= 5) { b.r77 = b.t; const l = (b.l77 = b.l77 || []); l.push([b.t / 60, T.R, T.S, T.T, b.ambiente.temp]); if (l.length > 600) l.shift(); } if (!corre(b)) return; const n = c.l.filter((x) => x.bot && /^Borne/.test(x.texto)).length, flojo = k.o.flojo > 0;
        if (b.f77 !== flojo) { b.f77 = flojo; b.tf77 = b.t; b.nf77 = n; b.calma77 = undefined; } const zumba = b.parte("z1").m && b.parte("z1").m.v > 2; if (zumba) b.zu77 = b.t; const van = n - b.nf77; if (flojo && van === 1 && !fijo(b, "aviso") && T.S < 70 && T.S > T.R + 8) fija(b, "aviso"); if (flojo && van === 1 && b.t - b.tf77 > 400 && fijo(b, "aviso")) fija(b, "uno"); if (flojo && m.ver("reconocida") && b.zu77 > b.tf77 && b.t - b.zu77 > 5 && b.i("d1") > 0.003) fija(b, "calla");
        if (!flojo && k.o.amp >= 55 && T.S - b.ambiente.temp > 12 && van === 0) { b.calma77 = b.calma77 ?? b.t; if (b.t - b.calma77 > 200) fija(b, "parejo"); } else b.calma77 = undefined; if (m.ver("hayToken") && !m.codigo.includes(TOKEN77.slice(0, 10)) && n) fija(b, "token");
      },
      revision: [
        { t: "Avisa al teléfono por un borne flojo antes de los 70 °C", queda: true, ve: (b) => fijo(b, "aviso"), d: (b) => (b.parte("k1").s.T ? `borne S a ${coma(b.parte("k1").s.T.S)} °C` : "") },
        { t: "Manda un solo aviso por evento, no uno cada vez que mide", queda: true, ve: (b) => fijo(b, "uno") },
        { t: "Al contestar «recibido» se calla el buzzer, y el LED sigue", queda: true, ve: (b) => fijo(b, "calla") },
        { t: "Con las tres fases a plena carga y bien apretadas, no da falsa alarma", queda: true, ve: (b) => fijo(b, "parejo") },
        { t: "El token no está escrito en el programa", queda: true, ve: (b) => fijo(b, "token") },
      ],
      guion(b) { b.avanzar(3000); this.acciones[0].hace(b); b.avanzar(1000); b.girar("k1", "amp", 60); b.avanzar(620e3); b.girar("k1", "amp", 40); b.girar("k1", "flojo", 0.9); b.avanzar(420e3); const c = b.parte("c1"); c.c.tecla(c, b, "recibido", true); b.avanzar(30e3); },
      curva: { titulo: "Temperatura de los bornes", x: (b) => { const l = b.l77 || [], z = l.length ? l[l.length - 1][0] : 1; return { t: "Minutos", min: Math.max(0, z - 30), max: Math.max(5, z) }; }, y: (b) => ({ t: "°C", min: 10, max: Math.max(50, ...(b.l77 || []).slice(-360).map((x) => Math.max(...x.slice(1)) + 5)) }), clave: (b) => String((b.l77 || []).length && b.r77), series: (b) => { const l = (b.l77 || []).slice(-360); return l.length > 1 ? ["Borne R", "Borne S", "Borne T", "Aire"].map((t, i) => ({ t, pts: l.map((x) => [x[0], x[i + 1]]) })) : []; }, punto: () => null, pie: "Con más corriente suben las tres fases juntas. Un borne flojo se separa de las otras dos" },
      ideas: [
        "Un borne flojo tiene más resistencia, y calienta con el cuadrado de la corriente: al doble de amperes, cuatro veces más calor. El calor lo suelta más, y así avanza hasta que falla.",
        "Mirar solo la temperatura engaña. A plena carga y en verano, un borne sano puede estar a 50 °C. Lo que delata la falla es la diferencia con las otras fases, que llevan la misma corriente.",
        "Los límites los fijas tú, con los datos del fabricante y las medidas de tu propio tablero cuando está sano.",
        "Un aviso por evento. Si llega uno por minuto, a la semana nadie los lee. Para volver a avisar, primero tiene que enfriarse unos grados.",
        "El token es la llave del bot: quien lo tenga habla por él. Si queda en el código, termina en un respaldo o en internet. Aquí se escribe una sola vez por el monitor, y vive en la memoria de la placa.",
        "Las sondas van aisladas, pegadas al borne. Se instalan con el tablero sin tensión, bloqueado y verificado. El apriete se hace con torquímetro.",
      ],
      prueba: [
        { t: "Vigila solo la temperatura absoluta, con límite de 70 °C. Mira cuánto más tarde avisa.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("peor - frio > LIM_FASES || peor - T[3] > LIM_AIRE", "peor > 70")); b.avanzar(50); b.girar("k1", "amp", 40); b.girar("k1", "flojo", 0.9); } },
        { t: "Quita la memoria del evento: avisa cada vez que mide.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (mal && !alarma) {", "if (mal) {")); b.avanzar(50); b.girar("k1", "amp", 40); b.girar("k1", "flojo", 0.9); } },
      ],
    },
    {
      n: 78, id: "wifi-canales", t: "Analizador de canales WiFi", placa: 400,
      o: "Mira qué redes hay cerca y elige el canal más limpio.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["k1", "planta", { lugar: "casa" }], ["w1", "oled", { dir: 0x3c }], ["s1", "pulsador", { rotulo: "Ver" }]],
      montaje: { w1: "f22", s1: "e8" }, ritmos: [1],
      cables: [["u1.3V3", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.22", "j24", "amarillo"], ["u1.21", "j25", "verde"], ["u1.27", "a8", "azul"], ["a10", "B-8", "negro"], ["A-25", "B-25", "negro"]],
      sketch: CANALES,
      tabla: { titulo: "Redes a la vista", columnas: ["Red", "Canal", "Señal", "Muros", "Cifrado"], filas: (b) => { const p = b.parte("k1"); return p.c.todas(p).filter((r) => r.rssi > -94).sort((a, z) => z.rssi - a.rssi).map((r) => [r.ssid, String(r.canal), `${Math.round(r.rssi)} dBm`, String(p.c.muros(p, r.x, r.y)), CIFRADO[r.cifrado]]); } },
      dato(b) { const m = micro(b), n = m.ver("vueltas"); return n ? `Vio ${m.ver("hay")} redes. Recomienda el canal ${m.ver("mejor")}` : "Escuchando los 13 canales"; },
      mide(b) { const m = micro(b), p = b.parte("k1"), k = `${p.o.lugar}|${p.o.x}|${p.o.y}`, n = m.ver("vueltas"); if (!corre(b) || !b.parte("w1").s.on) return; if (b.k78 !== k) { b.k78 = k; b.n78 = n; } if (n < b.n78 + 2) return; const [x] = p.c.carga(p); if (m.ver("mejor") === x[0]) fija(b, p.c.cual(p)); const f = m.ver("fuerza"); if (f && f[0] > -48) fija(b, "cerca"); if (f && f[0] < -65) fija(b, "lejos"); fija(b, m.ver("lista") ? "lista" : "barras"); },
      revision: [
        { t: "En los cinco lugares recomienda el canal con menos interferencia", queda: true, ve: (b) => fijo(b, "casa", "edificio", "oficina", "feria", "bodega"), d: (b) => { const n = ["casa", "edificio", "oficina", "feria", "bodega"].filter((k) => fijo(b, k)).length; return n ? `${n} de 5` : ""; } },
        { t: "El pulsador cambia entre las barras y la lista", queda: true, ve: (b) => fijo(b, "lista", "barras") },
        { t: "Lleva el equipo junto a un router, y después lejos y detrás de un muro", queda: true, ve: (b) => fijo(b, "cerca", "lejos"), d: (b) => { const f = micro(b).ver("fuerza"); return f && f[0] < 0 ? `la más fuerte, ${f[0]} dBm` : ""; } },
      ],
      guion(b) { const p = b.parte("k1"); b.avanzar(6500); b.mover("s1", true); b.avanzar(2500); b.mover("s1", false); b.avanzar(3000); ["edificio", "oficina", "feria", "bodega"].forEach((k) => { p.c.tecla(p, b, k, true); b.avanzar(6500); }); p.c.arrastra(p, b, 10, 6); b.avanzar(6500); p.c.arrastra(p, b, 38, 22); b.avanzar(6500); },
      curva: { titulo: "Quién ocupa cada canal", x: { t: "Canal de 2,4 GHz", min: -1, max: 15 }, y: { t: "Señal, dBm", min: -95, max: -30 }, clave: (b) => { const p = b.parte("k1"); return `${p.o.lugar}|${p.s.version}`; }, series: (b) => { const p = b.parte("k1"); return p.c.todas(p).filter((r) => r.rssi > -94).sort((a, z) => z.rssi - a.rssi).slice(0, 6).map((r) => ({ t: `${r.ssid}, canal ${r.canal}`, pts: [[-2, 0], [-1.7, 1], [1.7, 1], [2, 0]].map(([x, y]) => [r.canal + x, y ? Math.max(-95, r.rssi) : -95]) })); }, punto: () => null, pie: (b) => { const p = b.parte("k1"), l = p.c.carga(p); return `Cada red ocupa unos 4 canales de ancho. El más limpio de 1, 6 y 11 es el ${l[0][0]}`; } },
      ideas: [
        "En 2,4 GHz hay 13 canales, pero cada red ocupa el ancho de cuatro. Solo 1, 6 y 11 caben sin tocarse.",
        "Una red en el canal 3 molesta al 1 y al 6 a la vez. Es peor que compartir: las que están en el mismo canal se escuchan y se turnan, y las que se pisan a medias solo se hacen ruido.",
        "La señal se mide en dBm, y es una escala de potencias. Con 3 dB menos llega la mitad; con 10 menos, la décima parte. −50 es muy buena, y bajo −80 casi no sirve.",
        "Al alejarte baja rápido, y cada muro le quita otro poco. Un muro de concreto con fierro quita más que uno de tabique.",
        "Para comparar canales se suma la potencia de cada red, en miliwatts y no en dBm, según cuánto se encima.",
        "Esto solo escucha lo que las redes anuncian a cualquiera: nombre, canal y tipo de cifrado. No lee el tráfico de nadie ni desconecta equipos.",
      ],
      prueba: [
        { t: "Cuenta redes en vez de sumar potencias. En la feria se equivoca: elige el canal con menos redes, y son las que tienes al lado.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("pow(10, fuerza[i] / 10.0)", "1")); b.avanzar(20); const p = b.parte("k1"); p.c.tecla(p, b, "feria", true); } },
        { t: "Deja que elija cualquiera de los 13 canales, y mira a quién le pega.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("c += 5", "c++")); } },
      ],
    },
    {
      n: 79, id: "totp", t: "Llave TOTP", placa: 400,
      o: "Fabrica tu propio segundo factor, y mira de dónde salen los seis números.",
      partes: [["u1", "esp32", { monitor: 115200 }], ["r1", "ds3231", { fecha: "2026-07-01T16:00:00Z" }], ["k1", "acceso", { clave: "JBSWY3DPEHPK3PXP", ventana: 1 }], ["w1", "oled", { dir: 0x3c }], ["s1", "pulsador", { rotulo: "Mostrar" }]],
      montaje: { w1: "f22", s1: "e8" }, ritmos: [1, 5],
      cables: [["u1.3V3", "A+1", "rojo"], ["u1.GND", "A-1", "negro"], ["r1.VCC", "A+2", "rojo"], ["r1.GND", "A-2", "negro"], ["r1.SDA", "i25", "verde"], ["r1.SCL", "i24", "amarillo"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.22", "j24", "amarillo"], ["u1.21", "j25", "verde"], ["u1.27", "a8", "azul"], ["a10", "B-8", "negro"], ["A-25", "B-25", "negro"]],
      sketch: LLAVE,
      acciones: [{ t: "Adelantar el reloj 2 minutos", dice: "El DS3231 quedó 2 minutos adelantado.", hace: (b) => { b.parte("r1").s.base += 120; b.corrido79 = true; } }, { t: "Poner el reloj a la hora", dice: "El DS3231 volvió a la hora exacta.", hace: (b) => { const r = b.parte("r1"); r.c.poner(r, b, b.parte("k1").c.hora(b), true); b.corrido79 = false; } }],
      tabla: { titulo: "De la hora al código, paso por paso", columnas: ["Paso", "Resultado"], filas: (b) => pasos79(b) },
      dato(b) { const m = micro(b), n = m.ver("buenos"); return n === undefined ? "" : m.ver("visible") ? `Código ${String(m.ver("codigo")).padStart(6, "0")}, vale ${30 - (Math.floor(m.ver("ahora")) % 30)} segundos más` : `Pasa ${n} de 6 vectores del RFC 6238. Aprieta el pulsador para ver el código`; },
      mide(b) { const m = micro(b), k = b.parte("k1").s; if (!corre(b)) return; if (m.ver("buenos") === 6) fija(b, "vectores"); if (k.version !== b.v79) { b.v79 = k.version; if (k.puesto && k.t === b.t || k.ok !== null) { if (k.ok && !b.corrido79 && b.parte("w1").s.on) fija(b, "entra"); if (k.ok === false && b.corrido79 && k.dice === "Código incorrecto") fija(b, "corrido"); } } },
      revision: [
        { t: "Pasa los seis vectores SHA-1 del RFC 6238", queda: true, ve: (b) => fijo(b, "vectores"), d: (b) => (micro(b).ver("buenos") === undefined ? "" : `${micro(b).ver("buenos")} de 6`) },
        { t: "El servidor acepta el código de la pantalla", queda: true, ve: (b) => fijo(b, "entra") },
        { t: "Con el reloj 2 minutos adelantado, lo rechaza", queda: true, ve: (b) => fijo(b, "corrido") },
      ],
      guion(b) { const k = b.parte("k1"), envia = () => { b.mover("s1", true); b.avanzar(250); b.mover("s1", false); b.avanzar(900); k.c.tecla(k, b, "envia", true); b.avanzar(200); }; b.avanzar(2500); envia(); this.acciones[0].hace(b); b.avanzar(1500); envia(); },
      ideas: [
        "Los dos lados comparten una clave secreta y la hora. La hora se divide en tramos de 30 segundos, y ese número entra a la cuenta.",
        "HMAC mezcla la clave con el número del tramo usando SHA-1, y salen 20 bytes. Quien vea el resultado no puede volver hacia la clave.",
        "De los 20 bytes se toman 4. El último dice desde dónde. Con esos 4 se forma un número, y se dejan sus seis últimas cifras.",
        "El código no viaja hacia la llave: los dos lo calculan por separado. Por eso funciona sin internet, y por eso falla si el reloj se corre.",
        "El servidor tolera un tramo antes y uno después. Más ventana es más cómodo, y le da más tiempo a quien lo copie. Además, un código usado no vale otra vez.",
        "La clave de este ejemplo es pública. No escribas una real aquí. En un ESP32 común, cualquiera con un cable puede leer la memoria: para guardar claves de verdad hay que activar el cifrado de la memoria.",
      ],
      prueba: [
        { t: "Olvida poner en cero el bit de signo. Uno de los vectores falla, y a veces el código también.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("& 0x7F", "& 0xFF")); } },
        { t: "Sube la tolerancia a 150 segundos y adelanta el reloj 2 minutos: ahora entra. ¿Conviene?", hace: (b) => { b.girar("k1", "ventana", 5); b.avanzar(20); b.proyecto.acciones[0].hace(b); } },
      ],
    },
    {
      n: 80, id: "iot-seguro", t: "Nodo IoT endurecido", placa: 400, trafico: true, controles: ["temp"],
      o: "Defiende tu nodo de cuatro ataques, y descubre qué detiene cada defensa.",
      partes: [["u1", "esp32", { monitor: 115200, rotulo: "Nodo" }], ["w1", "router", { ssid: "Laboratorio", clave: "arduino123" }], ["k1", "central", {}], ["a1", "atacante", {}], ["m1", "bme280", {}], ["r1", "resistencia", { ohm: 100 }], ["d1", "led", { color: "verde" }]],
      montaje: { m1: "c5", r1: "c14 c18", d1: "e18 e19" }, ritmos: [1, 5],
      cables: [["u1.3V3", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a5", "B+4", "rojo"], ["a6", "B-5", "negro"], ["u1.22", "a7", "amarillo"], ["u1.21", "a8", "verde"], ["u1.16", "a14", "azul"], ["a19", "B-15", "negro"]],
      sketch: SEGURO,
      acciones: [["Sin verificar al servidor", "VERIFICA_SERVIDOR"], ["Sin exigir firma", "EXIGE_FIRMA"], ["Sin llevar la cuenta", "EXIGE_CUENTA"]].map(([t, k]) => ({ t, dice: "Se cargó el programa sin esa defensa. Prueba los ataques.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(`${k} = true`, `${k} = false`)); } })).concat([{ t: "Con las tres defensas", dice: "El programa quedó con todas sus defensas.", hace: (b) => { micro(b).cargar(b.sketch("u1")); } }, ...[["memoria", "Grabar eFuse: cifrar la memoria", "la memoria"], ["arranque", "Grabar eFuse: arranque seguro", "el arranque"]].map(([k, t, q]) => ({ t, hace: (b) => { const { s } = b.parte("u1"); s.efuse = s.efuse || {}; if (s.efuse[k]) return { dice: "Ese eFuse ya está grabado." }; if (b.duda80 !== k) { b.duda80 = k; return { dice: `Un eFuse es un fusible dentro del chip: se quema una sola vez y no se puede deshacer. Si pierdes la llave, pierdes la placa. Toca otra vez para grabar ${q}.` }; } b.duda80 = null; s.efuse[k] = true; return { dice: "Grabado para siempre en esta placa." }; } })), { t: "Cambiar por una placa nueva", dice: "Placa nueva, con sus eFuses sin grabar.", hace: (b) => { b.parte("u1").s.efuse = {}; b.duda80 = null; } }]),
      tabla: { titulo: "Los cuatro ataques", columnas: ["Ataque", "Resultado", "Por qué"], filas: (b) => { const { s, c } = b.parte("a1"); return Object.entries(c.NOMBRES).map(([k, t]) => { const r = s.r && s.r[k]; return [t, s.va && s.va.id === k ? "en curso" : !r ? "sin probar" : r.nada ? "no se pudo probar" : r.pasa ? "pasó" : "detenido", r ? r.por : ""]; }); } },
      dato(b) { const m = micro(b), e = b.parte("u1").s.efuse || {}; return `Versión ${m.ver("instalada") ?? "—"} instalada, ${b.parte("k1").s.medidas || 0} medidas entregadas. eFuses: memoria ${e.memoria ? "cifrada" : "sin cifrar"}, arranque ${e.arranque ? "seguro" : "libre"}`; },
      mide(b) {
        const m = micro(b), k = b.parte("k1").s, { s } = b.parte("a1"), r = s.r || {}, f = (x) => r[x] && !r[x].nada; if (!corre(b)) return; const t0 = m.t0 / 1e6; if (k.medidas > 1 && k.dato && Math.abs((json(k.dato) || {}).t - b.ambiente.temp) < 1 && b.i("d1") !== undefined) fija(b, "entrega"); if (k.contesta === 200 && /luz=1/.test(k.ultima || "") && b.i("d1") > 0.003) fija(b, "obedece"); if (m.ver("instalada") === 4) fija(b, "buena");
        ["medio", "firmware", "repite", "memoria"].forEach((x) => { if (f(x) && r[x].pasa) fija(b, `pasa ${x}`); }); if (["medio", "firmware", "repite", "memoria"].every((x) => f(x) && !r[x].pasa && r[x].t > t0 && r[x].por !== "el nodo no contestó")) fija(b, "todo");
      },
      revision: [
        { t: "Entrega sus medidas con certificado en los dos lados, y obedece una orden sellada", queda: true, ve: (b) => fijo(b, "entrega", "obedece") },
        { t: "Instala una actualización bien firmada", queda: true, ve: (b) => fijo(b, "buena") },
        { t: "Con todas las defensas, los cuatro ataques fallan", queda: true, ve: (b) => fijo(b, "todo") },
        { t: "Cada ataque pasa cuando falta su defensa", queda: true, ve: (b) => fijo(b, "pasa medio", "pasa firmware", "pasa repite", "pasa memoria"), d: (b) => { const n = ["medio", "firmware", "repite", "memoria"].filter((x) => fijo(b, `pasa ${x}`)).length; return n ? `${n} de 4` : ""; } },
      ],
      guion(b) {
        const k = b.parte("k1"), a = b.parte("a1"), A = this.acciones, toca = (id, ms = 700) => { k.c.tecla(k, b, id, true); b.avanzar(ms); }, ataca = (id, ms) => { a.c.tecla(a, b, id, true); b.avanzar(ms); }; b.avanzar(10e3); toca("on"); toca("v4", 9e3); k.s.ofrece = null; ataca("memoria", 1200); [4, 4, 5, 5].forEach((i) => A[i].hace(b)); A[3].hace(b); b.avanzar(8e3); toca("on"); ataca("medio", 9e3); ataca("firmware", 26e3); ataca("repite", 900); ataca("memoria", 1200);
        A[0].hace(b); b.avanzar(7e3); ataca("medio", 9e3); A[1].hace(b); b.avanzar(7e3); ataca("firmware", 12e3); A[2].hace(b); b.avanzar(7e3); toca("on"); ataca("repite", 900);
      },
      ideas: [
        "TLS hace dos cosas: cifra, y comprueba con quién hablas. Sin comprobar el certificado, cifras muy bien tus datos para el que se puso al medio.",
        "Aquí hay autoridad propia, y certificados en los dos lados: el nodo reconoce al servidor, y el servidor sabe qué nodo le habla. Las llaves se hicieron en tu navegador al abrir el proyecto.",
        "Un firmware se firma con una llave que nunca sale de la oficina. El nodo solo tiene la pública, que sirve para comprobar y no para firmar. También rechaza versiones viejas: pueden traer fallas que ya se conocen.",
        "Una orden sellada no se puede inventar, pero sí grabar y repetir. Por eso lleva una cuenta que solo avanza, guardada en la memoria.",
        "Quien tiene la placa en la mano puede leer su memoria con un cable, o cargarle otro programa. Eso lo cierran la memoria cifrada y el arranque seguro. Se activan quemando eFuses, y no hay vuelta atrás.",
        "Para un equipo real, revisa: claves distintas en cada equipo, nada escrito en el código, certificados con fecha de vencimiento y plan de recambio, actualizaciones firmadas, puertos cerrados, red separada, registro de intentos, y qué hacer si se pierde uno.",
      ],
      prueba: [
        { t: "Quita la verificación del servidor y lanza el ataque del intermediario.", hace: (b) => { b.proyecto.acciones[0].hace(b); } },
        { t: "Deja que la revisión de versiones vaya sola, sin firma, y ofrécele la versión 99.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (!firmaValida(datos, firma))", "if (false)")); b.avanzar(50); b.parte("k1").s.ofrece = "alterada"; } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica8;
