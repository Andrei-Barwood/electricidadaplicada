/* Librerías del ESP32 para el laboratorio de electrónica: WiFi y todo lo que viaja por él. Mismo formato que librerias-arduino.js.
   La red es la de red-electronica.js: simulada, sin salir del navegador. */
const LibreriasEsp32 = (() => {
  "use strict";
  const { argumentos } = typeof require === "function" ? require("./red-electronica.js") : RedElectronica;
  const SOLO = { solo: "ESP32", pasiva: true };

  // Un char[] del sketch llega como bytes
  const dec = new TextDecoder(), txt = (x) => { if (x && x.buffer) { const n = x.indexOf(0); return dec.decode(new Uint8Array(x.buffer, x.byteOffset, n < 0 ? x.length : n)); } return x === null || x === undefined ? "" : String(x); };

  class IP { constructor(t = "0.0.0.0") { this.t = t; } toString() { return this.t; } listo() { return this.t !== "0.0.0.0"; } }

  /* ---------- WiFi: estados de la conexión y reconexión automática ---------- */

  function wifi(m) {
    if (m.wifi) return m.wifi; const { R, b } = m, red = b.wifi, { t0 } = m, w = { estado: 6, quiere: null, sola: true, host: null, turno: 0 }, viva = () => m.t0 === t0 && m.wifi === w;
    const suelta = () => { if (w.host) { red.quitar(w.host); w.host = null; } };
    const intenta = () => { const mio = ++w.turno; b.en(b.t + 1.1 + red.azar() * 0.4, () => { if (!viva() || w.turno !== mio || !w.quiere) return; const r = red.router, [ssid, clave] = w.quiere; if (!red.activa || r.o.ssid !== ssid) w.estado = 1; else if ((r.o.clave || "") !== (clave || "")) w.estado = 4; else { w.estado = 3; w.host = red.equipo(m.p.o.rotulo || "ESP32", { ip: w.ip, mac: m.mac }); w.ip = w.host.ip; w.abre.forEach((f) => f(w.host)); } }); };
    w.abre = []; w.vigila = () => { if (!viva()) return; if (w.estado === 3 && !red.activa) { w.estado = 5; suelta(); w.turno++; } if (w.estado !== 3 && w.quiere && w.sola && b.t > (w.prox || 0)) { w.prox = b.t + 2.5; if (red.activa) intenta(); } b.en(b.t + 0.25, w.vigila); };
    // Quien atiende un puerto lo abre cada vez que la placa vuelve a tener red
    w.escucha = (puerto, f) => { const pone = (h) => h.puertos.set(puerto, f); w.abre.push(pone); if (w.host) pone(w.host); }; w.suelta = suelta; b.en(b.t + 0.25, w.vigila);
    w.api = { begin(ssid, clave) { R.t += 200; R.e = true; w.quiere = [ssid, clave]; w.estado = 6; w.prox = b.t + 5; suelta(); intenta(); return 6; }, status: () => w.estado, isConnected: () => w.estado === 3, localIP: () => new IP(w.host ? w.host.ip : undefined), gatewayIP: () => new IP(w.host ? "192.168.1.1" : undefined), RSSI: () => (w.estado === 3 ? Math.round((red.router.o.rssi ?? -52) + red.azar() * 2 - 1) : 0), SSID: () => (w.quiere && w.estado === 3 ? w.quiere[0] : ""), macAddress: () => m.mac, channel: () => (red.router ? red.router.o.canal || 6 : 0),
      disconnect() { R.e = true; w.quiere = null; w.turno++; w.estado = 6; suelta(); return true; }, reconnect() { R.e = true; if (w.quiere && w.estado !== 3) intenta(); return true; }, setAutoReconnect(v) { w.sola = Boolean(v); return true; }, mode() { R.t += 80; R.e = true; return true; }, setHostname() { return true; }, setSleep() { return true; } };
    m.wifi = w; return w;
  }

  /* ---------- Servidor web ---------- */

  function Servidor(m, puerto = 80) {
    const { R } = m, rutas = [], cola = []; let q = null, nada = null, cab = {}, abierto = false;
    const responde = (codigo, tipo = "text/plain", cuerpo = "") => { if (!q) return; cuerpo = txt(cuerpo); tipo = txt(tipo); R.t += 700 + cuerpo.length * 0.25; R.e = true; q.responde(codigo, tipo, cuerpo, cab); q.respondido = true; }, args = () => (q ? q.args : {});
    return {
      begin() { R.e = true; if (abierto) return; abierto = true; wifi(m).escucha(puerto, (p, f) => cola.push({ ...p, responde: f })); }, on(ruta, a, f) { rutas.push({ ruta, metodo: f ? a : 0, f: f || a }); }, onNotFound(f) { nada = f; },
      *handleClient() { if (!cola.length) return; R.e = true; R.t += 900; q = cola.shift(); cab = {}; const [camino, busca] = q.ruta.split("?"); q.camino = camino; q.args = { ...argumentos(busca), ...(/^[\w%.+-]+=/.test(q.cuerpo) ? argumentos(q.cuerpo) : q.cuerpo ? { plain: q.cuerpo } : {}) }; const n = { GET: 1, POST: 3, PUT: 4, DELETE: 6 }[q.metodo] || 1, r = rutas.find((x) => x.ruta === camino && (!x.metodo || x.metodo === n)), f = r ? r.f : nada; if (f) { const g = f(); if (g && g.next) yield* g; } if (!q.respondido) responde(404, "text/plain", f ? "" : `Not found: ${camino}`); q = null; },
      send: responde, sendHeader(k, v) { cab[k] = v; }, arg: (k) => (typeof k === "number" ? Object.values(args())[k] ?? "" : args()[k] ?? ""), argName: (i) => Object.keys(args())[i] ?? "", args: () => Object.keys(args()).length, hasArg: (k) => k in args(), uri: () => (q ? q.camino : ""), method: () => (q ? { GET: 1, POST: 3, PUT: 4, DELETE: 6 }[q.metodo] || 1 : 1), header: (k) => (q ? q.cabeceras[k] ?? "" : ""), hasHeader: (k) => Boolean(q && k in q.cabeceras), collectHeaders() {}, clientIP: () => new IP(q ? q.de.ip : undefined),
    };
  }

  const METODOS = { HTTP_ANY: 0, HTTP_GET: 1, HTTP_POST: 3, HTTP_PUT: 4, HTTP_DELETE: 6 };
  const LISTA = [
    { ...SOLO, cabecera: "WiFi.h", ram: 38000, constantes: { WL_IDLE_STATUS: 0, WL_NO_SSID_AVAIL: 1, WL_SCAN_COMPLETED: 2, WL_CONNECTED: 3, WL_CONNECT_FAILED: 4, WL_CONNECTION_LOST: 5, WL_DISCONNECTED: 6, WIFI_OFF: 0, WIFI_STA: 1, WIFI_AP: 2, WIFI_AP_STA: 3 }, clases: { IPAddress: { ram: 4, texto: true, metodos: { toString: "String" } }, WiFiClass: { ram: 0, metodos: { begin: "int", status: "int", isConnected: "bool", localIP: "IPAddress", gatewayIP: "IPAddress", RSSI: "int", SSID: "String", macAddress: "String", channel: "int", disconnect: "bool", reconnect: "bool", setAutoReconnect: "bool", mode: "bool", setHostname: "bool", setSleep: "bool" } } }, objetos: { WiFi: "WiFiClass" }, hace: { IPAddress: (m, a, b, c, d) => new IP(b === undefined ? a : `${a}.${b}.${c}.${d}`) }, instala(H, m) { if (m.wifi) m.wifi.suelta(); m.wifi = null; H.o.WiFi = new Proxy({}, { get: (_, k) => wifi(m).api[k] }); } },
    { ...SOLO, cabecera: "WebServer.h", necesita: ["WiFi.h"], ram: 900, constantes: METODOS, clases: { WebServer: { ram: 180, metodos: { begin: "void", on: "void", onNotFound: "void", handleClient: "void*", send: "void", sendHeader: "void", arg: "String", argName: "String", args: "int", hasArg: "bool", uri: "String", method: "int", header: "String", hasHeader: "bool", collectHeaders: "void", clientIP: "IPAddress" } } }, hace: { WebServer: Servidor } },
  ];
  return { LISTA, IP, wifi };
})();
if (typeof module !== "undefined") module.exports = LibreriasEsp32;
