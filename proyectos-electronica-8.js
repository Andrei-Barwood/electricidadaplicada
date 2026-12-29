/* Laboratorio de electrónica, bloque 8: IoT, redes y seguridad. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica8 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const pantalla = (b, id = "l1") => b.parte(id).c.texto(b.parte(id)), json = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };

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
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica8;
