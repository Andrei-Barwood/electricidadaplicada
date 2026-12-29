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
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica8;
