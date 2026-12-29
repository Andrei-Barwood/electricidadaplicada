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
    w.api = { begin(ssid, clave) { R.t += 200; R.e = true; w.quiere = [ssid, clave]; w.estado = 6; w.prox = b.t + 5; suelta(); intenta(); return 6; }, status: () => w.estado, isConnected: () => w.estado === 3, localIP: () => new IP(w.host ? w.host.ip : undefined), gatewayIP: () => new IP(w.host ? "192.168.1.1" : undefined), *scanNetworks() { R.e = true; const p = b.puestas.find((q) => q.c.redes); R.t += 1.6e6; while (R.t >= R.h) yield; w.vistas = p ? p.c.redes(p, b) : []; return w.vistas.length; }, scanDelete() { w.vistas = []; }, encryptionType: (i) => ((w.vistas || [])[i] || { cifrado: 0 }).cifrado, BSSIDstr: (i) => ((w.vistas || [])[i] || { mac: "" }).mac, RSSI: (i) => (i !== undefined ? ((w.vistas || [])[i] || { rssi: 0 }).rssi : w.estado === 3 ? Math.round((red.router.o.rssi ?? -52) + red.azar() * 2 - 1) : 0), SSID: (i) => (i !== undefined ? ((w.vistas || [])[i] || { ssid: "" }).ssid : w.quiere && w.estado === 3 ? w.quiere[0] : ""), macAddress: () => m.mac, channel: (i) => (i !== undefined ? ((w.vistas || [])[i] || { canal: 0 }).canal : red.router ? red.router.o.canal || 6 : 0),
      disconnect() { R.e = true; w.quiere = null; w.turno++; w.estado = 6; suelta(); return true; }, reconnect() { R.e = true; if (w.quiere && w.estado !== 3) intenta(); return true; }, setAutoReconnect(v) { w.sola = Boolean(v); return true; }, mode(q) { R.t += 80; R.e = true; m.radio = q !== 0; return true; }, setHostname() { return true; }, setSleep() { return true; } };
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

  /* ---------- TCP a mano: WiFiClient y WiFiServer, byte por byte ---------- */

  const hexa = (l) => Array.from(l, (x) => x.toString(16).toUpperCase().padStart(2, "0")).join(" "), espera = function* (m, listo) { const { R } = m; while (!listo()) { R.t = Math.max(R.t, R.h); yield; } };
  function Cliente(m, c = null, lado = 1) {
    const { R, b } = m, entra = []; let con = null; const toma = (x, l) => { con = x; lado = l; con.lados[l].recibe = (d) => { for (const q of typeof d === "string" ? bytes.encode(d) : d) entra.push(q); }; }, viva = () => Boolean(con && con.abierta && wifi(m).estado === 3); if (c) toma(c, lado);
    const manda = (d) => { R.e = true; R.t += 150 + d.length * 0.3; if (!viva()) return 0; con.envia(lado, d, hexa(d)); return d.length; };
    return { listo: () => Boolean(con), connected: () => viva() || entra.length > 0, available: () => entra.length, read(d, n) { R.e = true; R.t += 1; if (d === undefined) return entra.length ? entra.shift() : -1; let k = 0; while (k < n && entra.length) d[k++] = entra.shift(); return k; }, write: (d, n) => manda(d && d.buffer ? Uint8Array.from(d.subarray(0, n)) : typeof d === "string" ? bytes.encode(d) : Uint8Array.of(d & 255)), print: (t) => manda(bytes.encode(t)), stop() { R.e = true; if (con) con.cierra(lado); con = null; entra.length = 0; }, flush() {}, remoteIP: () => new IP(con ? con.lados[1 - lado].h.ip : undefined),
      *connect(dir, puerto) { R.e = true; const w = wifi(m); if (!w.host) return false; let r; b.wifi.conectar(w.host, dir && dir.toString ? txt(dir) : dir, puerto, (x) => { r = x; }); yield* espera(m, () => r !== undefined); if (r) toma(r, 0); return Boolean(r); } };
  }
  function ServidorTcp(m, puerto) { const cola = []; let abierto = false; const saca = () => { if (!cola.length) return Cliente(m); m.R.e = true; const c = cola.shift(); return c; }; return { begin() { m.R.e = true; if (abierto) return; abierto = true; wifi(m).escucha(puerto, (c) => { cola.push(Cliente(m, c, 1)); }); }, accept: saca, available: saca, hasClient: () => cola.length > 0 }; }

  /* ---------- MQTT: PubSubClient ---------- */

  function Mqtt(m) {
    const { R, b } = m, bytes = new TextEncoder(); let dir = "", puerto = 1883, alLlegar = null, c = null, ka = 15, estado = -1, oido = 0, dicho = 0, ping = false; const cola = [], seg = () => R.t / 1e6, viva = () => Boolean(c && c.abierta && wifi(m).estado === 3), corta = (e) => { if (c) c.abierta = false; c = null; estado = e; };
    return {
      setServer(d, p) { dir = txt(d); puerto = p; }, setCallback(f) { alLlegar = f; }, setKeepAlive(s) { ka = s; }, setBufferSize: () => true, state: () => estado, connected() { if (c && !viva()) corta(-3); return Boolean(c); },
      *connect(id, ...a) { R.e = true; R.t += 500; const w = wifi(m), q = a.length >= 6 ? { usuario: txt(a[0]), clave: txt(a[1]), v: a.slice(2) } : a.length === 4 ? { v: a } : { usuario: txt(a[0]), clave: txt(a[1]) }; if (w.estado !== 3) { estado = -2; return false; } let r; b.wifi.conectar(w.host, dir, puerto, (x) => { r = x; }); yield* espera(m, () => r !== undefined); if (!r) { estado = -2; return false; } let ok; r.lados[0].recibe = (x) => { oido = b.t; if (x.tipo === "CONNACK") ok = x.codigo; else if (x.tipo === "PINGRESP") ping = false; else if (x.tipo === "PUBLISH") cola.push(x); }; r.lados[0].corta = () => { if (c === r) corta(-3); if (ok === undefined) ok = 3; };
        const v = q.v && { tema: txt(q.v[0]), qos: q.v[1], retenido: Boolean(q.v[2]), valor: txt(q.v[3]) }; r.envia(0, { tipo: "CONNECT", id: txt(id), usuario: q.usuario, clave: q.clave, voluntad: v, ka }, `CONNECT ${txt(id)}${q.usuario ? ` usuario ${q.usuario} clave ${q.clave}` : ""}`); const fin = b.t + 5; yield* espera(m, () => ok !== undefined || b.t > fin); if (ok !== 0) { r.abierta = false; estado = ok || -4; return false; } c = r; estado = 0; ping = false; oido = dicho = seg(); return true; },
      publish(t, v, ret) { R.e = true; R.t += 400; if (!viva()) return false; dicho = seg(); c.envia(0, { tipo: "PUBLISH", tema: txt(t), valor: txt(v), retenido: Boolean(ret) }, `PUBLISH ${txt(t)}  ${txt(v)}`); return true; }, subscribe(t, qos = 0) { R.e = true; if (!viva()) return false; dicho = seg(); c.envia(0, { tipo: "SUBSCRIBE", tema: txt(t), qos }, `SUBSCRIBE ${txt(t)}`); return true; }, unsubscribe: () => true, disconnect() { R.e = true; if (c) { c.envia(0, { tipo: "DISCONNECT" }, "DISCONNECT"); } corta(-1); },
      *loop() { if (!c) return false; if (!viva()) { R.e = true; corta(-3); return false; } while (cola.length) { R.e = true; const x = cola.shift(), d = bytes.encode(x.valor); if (alLlegar) { const g = alLlegar(x.tema, d, d.length); if (g && g.next) yield* g; } } const t = seg(); if (t - Math.max(dicho, oido) > ka || (ping && t - ping > ka)) { R.e = true; if (ping) { corta(-4); return false; } ping = t; dicho = t; c.envia(0, { tipo: "PINGREQ" }, "PINGREQ"); } return true; },
    };
  }

  /* ---------- ESP-NOW ---------- */

  const mac = (l) => Array.from(l, (x) => (x & 255).toString(16).toUpperCase().padStart(2, "0")).join(":"), delMac = (t) => Uint8Array.from(t.split(":"), (x) => parseInt(x, 16));
  function espNow(H, m) {
    const { R, b } = m; let r = null, aEnviar = null, alLlegar = null; const texto = (d) => (d.v && typeof d.v === "object" && !d.v.buffer ? Object.entries(d.v).map(([k, v]) => `${k} ${typeof v === "number" && !Number.isInteger(v) ? v.toFixed(1) : v}`).join(", ") : txt(d.v)), copia = (x) => (x && x.v && typeof x.v === "object" ? { v: { ...x.v }, t: x.t, n: x.n } : x && x.buffer ? { v: x.slice(), t: "", n: x.length } : { v: x.v, t: x.t, n: x.n });
    Object.assign(H, { esp_now_init() { R.t += 3000; R.e = true; if (!m.radio && !(m.wifi && m.wifi.quiere)) { m.avisar("Antes de esp_now_init() va WiFi.mode(WIFI_STA): enciende la radio."); return -1; } r = { m, mac: m.mac, nombre: m.p.o.rotulo || "ESP32", canal: m.canal || 1, pares: new Map(), recibe: (de, d) => { if (!alLlegar) return; m.cola.push({ f: () => alLlegar({ src_addr: delMac(de), des_addr: delMac(m.mac) }, copia(d), d.n) }); } }; b.wifi.radios.set(m.mac, r); return 0; }, esp_now_deinit() { b.wifi.radios.delete(m.mac); return 0; }, esp_now_set_pmk: () => 0, esp_now_register_send_cb(f) { aEnviar = f; return 0; }, esp_now_register_recv_cb(f) { alLlegar = f; return 0; },
      esp_now_add_peer(q) { R.t += 40; R.e = true; if (!r) return -1; r.pares.set(mac(q.peer_addr), { canal: q.channel, llave: q.encrypt ? mac(q.lmk) : null }); return 0; }, esp_now_send(a, d, n) { R.t += 200; R.e = true; const k = mac(a), par = r && r.pares.get(k); if (!par || n > 250) return -1; const c = copia(d); c.n = n; c.texto = texto(c); b.wifi.radia(r, k, c, par.llave, (bien) => { if (aEnviar && !m.duerme) m.cola.push({ f: () => aEnviar(a, bien ? 0 : 1) }); }); return 0; }, esp_wifi_set_channel(c) { m.canal = c; if (r) r.canal = c; return 0; } });
  }

  /* ---------- Hora: NTP y las funciones de time.h ---------- */

  const EPOCA = Date.UTC(2026, 6, 1, 16) / 1000; // la hora del mundo simulado cuando el banco parte
  const partes = (s, o = { }) => { const d = new Date(s * 1000); return Object.assign(o, { tm_year: d.getUTCFullYear() - 1900, tm_mon: d.getUTCMonth(), tm_mday: d.getUTCDate(), tm_hour: d.getUTCHours(), tm_min: d.getUTCMinutes(), tm_sec: d.getUTCSeconds(), tm_wday: d.getUTCDay() }); };
  function reloj(H, m) {
    const { b, R } = m; m.hora = null; const ahora = () => (m.hora ? m.hora.base + (R.t / 1e6 - m.hora.t) : (R.t - m.t0) / 1e6), { t0 } = m;
    H.configTime = (gmt, verano) => { R.e = true; m.zona = gmt + verano; const pide = () => { if (m.t0 !== t0) return; const w = m.wifi; if (w && w.host && !b.wifi.router.o.sinInternet) m.hora = { base: EPOCA + b.t, t: b.t }; else b.en(b.t + 1, pide); }; b.en(b.t + 0.3, pide); };
    H.time = () => Math.floor(ahora()); H.getLocalTime = (o) => { if (!m.hora) return false; partes(ahora() + (m.zona || 0), o); return true; }; H.localtime_r = (s, o) => partes((s.v ? s.v[0] : s) + (m.zona || 0), o); H.strftime = (d, n, f, o) => { const p = (x, k = 2) => String(x).padStart(k, "0"), t = txt(f).replace(/%([YmdHMS])/g, (_, k) => ({ Y: o.tm_year + 1900, m: p(o.tm_mon + 1), d: p(o.tm_mday), H: p(o.tm_hour), M: p(o.tm_min), S: p(o.tm_sec) })[k]), q = bytes.encode(t).subarray(0, n - 1); d.fill(0); d.set(q); return q.length; };
  }
  const bytes = new TextEncoder();

  /* ---------- Preferences: memoria que no se borra al apagar ni al cargar otro programa ---------- */

  const Guarda = (m) => { let n = "x"; const mem = () => { const { s } = m.p; s.nvs = s.nvs || {}; return (s.nvs[n] = s.nvs[n] || {}); }, lee = (k, d) => { m.R.t += 30; m.R.e = true; const v = mem()[txt(k)]; return v === undefined ? d : v; }, pone = (k, v) => { m.R.t += 400; m.R.e = true; mem()[txt(k)] = v; return typeof v === "string" ? v.length : 4; }; return { begin(x) { n = txt(x); return true; }, end() {}, clear() { m.R.e = true; m.p.s.nvs[n] = {}; return true; }, remove(k) { m.R.e = true; delete mem()[txt(k)]; return true; }, isKey: (k) => txt(k) in mem(), getString: (k, d) => txt(lee(k, d ?? "")), putString: (k, v) => pone(k, txt(v)), getUInt: (k, d) => lee(k, d ?? 0) >>> 0, putUInt: pone, getInt: (k, d) => lee(k, d ?? 0) | 0, putInt: pone, getFloat: (k, d) => lee(k, d ?? 0), putFloat: pone }; };

  /* ---------- Pedidos HTTP hacia otros equipos ---------- */

  function Pide(m) {
    const { R, b } = m; let u = null, cab = {}, resp = "", plazo = 5; const abre = (x) => { const q = /^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/.exec(x); return q && { tls: q[1] === "https", dir: q[2], puerto: Number(q[3] || (q[1] === "https" ? 443 : 80)), ruta: q[4] || "/" }; };
    const va = function* (metodo, cuerpo = "") { R.e = true; R.t += 900; resp = ""; const w = wifi(m); if (!u) return -1; if (!w.host) return -1; let r; b.wifi.http(w.host, { ...u, metodo, cuerpo: txt(cuerpo), cabeceras: cab, plazo }, (x) => { r = x; }); yield* espera(m, () => r !== undefined); cab = {}; if (!r) return -11; if (!r.codigo) return -1; resp = r.cuerpo; return r.codigo; };
    return { begin(a, c) { u = abre(txt(c === undefined ? a : c)); cab = {}; if (u && u.tls && !(c !== undefined && a.confia && a.confia())) { m.avisar("Para https falta decir en quién confiar: WiFiClientSecure con setCACert()."); u = null; } return Boolean(u); }, addHeader(k, v) { cab[txt(k)] = txt(v); }, setTimeout(ms) { plazo = ms / 1000; }, setReuse() {}, *POST(t) { return yield* va("POST", t); }, *PUT(t) { return yield* va("PUT", t); }, *GET() { return yield* va("GET"); }, getString: () => resp, end() { u = null; }, getSize: () => resp.length };
  }

  /* ---------- Sensores I2C ---------- */

  const Luz = (m) => ({ begin() { m.R.t += 300; m.R.e = true; return Boolean(m.i2c(0x23)); }, readLightLevel() { m.R.t += 400; m.R.e = true; const p = m.i2c(0x23); return p ? Math.fround(Math.round(Math.min(54612, p.s.lux) * 1.2) / 1.2) : -1; } });

  const Bme = (m) => { let dir = 0x76; const p = () => { m.R.t += 300; m.R.e = true; const q = m.i2c(dir); return q && q.tipo === "bme280" ? q : null; }; return { begin(d = 0x77) { dir = d; const q = p(); if (q) q.s.sigue = true; return Boolean(q); }, setSampling(modo) { const q = p(); if (q) q.s.sigue = modo === 3; }, takeForcedMeasurement() { const q = p(); m.R.t += 9000; return Boolean(q); }, readTemperature: () => { const q = p(); return q ? Math.fround(Math.round(q.s.t * 100) / 100) : NaN; }, readHumidity: () => { const q = p(); return q ? Math.fround(Math.round(q.s.h * 10) / 10) : NaN; }, readPressure: () => { const q = p(); return q ? Math.fround(Math.round(q.c.local(q) * 100)) : NaN; }, seaLevelForAltitude: (h, v) => Math.fround(v / (1 - h / 44330) ** 5.255), readAltitude: (v) => { const q = p(); return q ? Math.fround(44330 * (1 - (q.c.local(q) / v) ** 0.1903)) : NaN; } }; };

  const METODOS = { HTTP_ANY: 0, HTTP_GET: 1, HTTP_POST: 3, HTTP_PUT: 4, HTTP_DELETE: 6 };
  const TM = { tm_sec: "int", tm_min: "int", tm_hour: "int", tm_mday: "int", tm_mon: "int", tm_year: "int", tm_wday: "int" };
  const LISTA = [
    { ...SOLO, cabecera: "time.h", clases: { tm: { ram: 36, campos: TM, metodos: {} } }, funciones: { configTime: "void", time: "long", getLocalTime: "bool", localtime_r: "void", strftime: "int" }, hace: { tm: () => partes(0) }, instala(H, m) { if (m.d.chip === "ESP32") reloj(H, m); } },
    { ...SOLO, cabecera: "PubSubClient.h", necesita: ["WiFi.h"], ram: 260, clases: { PubSubClient: { ram: 60, metodos: { setServer: "void", setCallback: "void", setKeepAlive: "void", setBufferSize: "bool", state: "int", connected: "bool", connect: "bool*", publish: "bool", subscribe: "bool", unsubscribe: "bool", disconnect: "void", loop: "bool*" } } }, hace: { PubSubClient: Mqtt } },
    { ...SOLO, cabecera: "esp_now.h", tambien: ["esp_wifi.h"], necesita: ["WiFi.h"], ram: 2000, tipos: { esp_now_send_status_t: "int", esp_err_t: "int" }, constantes: { ESP_NOW_SEND_SUCCESS: 0, ESP_NOW_SEND_FAIL: 1, WIFI_SECOND_CHAN_NONE: 0 }, clases: { esp_now_peer_info_t: { ram: 32, campos: { peer_addr: "byte[6]", lmk: "byte[16]", channel: "byte", encrypt: "bool", ifidx: "int" }, metodos: {} }, esp_now_recv_info_t: { ram: 12, campos: { src_addr: "byte[6]", des_addr: "byte[6]" }, metodos: {} } }, funciones: Object.fromEntries(["esp_now_init", "esp_now_deinit", "esp_now_add_peer", "esp_now_send", "esp_now_register_send_cb", "esp_now_register_recv_cb", "esp_now_set_pmk", "esp_wifi_set_channel"].map((k) => [k, "int"])), hace: { esp_now_peer_info_t: () => ({ peer_addr: new Uint8Array(6), lmk: new Uint8Array(16), channel: 0, encrypt: false, ifidx: 0 }), esp_now_recv_info_t: () => ({ src_addr: new Uint8Array(6), des_addr: new Uint8Array(6) }) }, instala(H, m) { if (m.d.chip === "ESP32") espNow(H, m); } },
    { ...SOLO, cabecera: "Preferences.h", clases: { Preferences: { ram: 12, metodos: { begin: "bool", end: "void", clear: "bool", remove: "bool", isKey: "bool", getString: "String", putString: "unsigned int", getUInt: "unsigned long", putUInt: "unsigned int", getInt: "int", putInt: "unsigned int", getFloat: "float", putFloat: "unsigned int" } } }, hace: { Preferences: Guarda } },
    { ...SOLO, cabecera: "WiFiClientSecure.h", necesita: ["WiFi.h"], ram: 1200, clases: { WiFiClientSecure: { ram: 60, metodos: { setCACert: "void", setInsecure: "void" } } }, hace: { WiFiClientSecure: (m) => { let q = null; return { setCACert(t) { q = txt(t); }, setInsecure() { q = "cualquiera"; }, confia: () => q }; } } },
    { ...SOLO, cabecera: "HTTPClient.h", necesita: ["WiFi.h"], ram: 700, clases: { HTTPClient: { ram: 60, metodos: { begin: "bool", addHeader: "void", setTimeout: "void", setReuse: "void", POST: "int*", PUT: "int*", GET: "int*", getString: "String", getSize: "int", end: "void" } } }, hace: { HTTPClient: Pide } },
    { cabecera: "BH1750.h", necesita: ["Wire.h"], pasiva: true, clases: { BH1750: { ram: 8, metodos: { begin: "bool", readLightLevel: "float" } } }, hace: { BH1750: Luz } },
    { cabecera: "Adafruit_BME280.h", necesita: ["Wire.h"], pasiva: true, constantes: { "Adafruit_BME280::MODE_SLEEP": 0, "Adafruit_BME280::MODE_FORCED": 1, "Adafruit_BME280::MODE_NORMAL": 3, "Adafruit_BME280::SAMPLING_X1": 1, "Adafruit_BME280::SAMPLING_X16": 5, "Adafruit_BME280::FILTER_OFF": 0 }, clases: { Adafruit_BME280: { ram: 40, metodos: { setSampling: "void", takeForcedMeasurement: "bool", begin: "bool", readTemperature: "float", readHumidity: "float", readPressure: "float", readAltitude: "float", seaLevelForAltitude: "float" } } }, hace: { Adafruit_BME280: Bme } },
    { ...SOLO, cabecera: "WiFi.h", ram: 38000, constantes: { WL_IDLE_STATUS: 0, WL_NO_SSID_AVAIL: 1, WL_SCAN_COMPLETED: 2, WL_CONNECTED: 3, WL_CONNECT_FAILED: 4, WL_CONNECTION_LOST: 5, WL_DISCONNECTED: 6, WIFI_OFF: 0, WIFI_STA: 1, WIFI_AP: 2, WIFI_AP_STA: 3, WIFI_AUTH_OPEN: 0, WIFI_AUTH_WEP: 1, WIFI_AUTH_WPA_PSK: 2, WIFI_AUTH_WPA2_PSK: 3, WIFI_AUTH_WPA3_PSK: 6 }, clases: { IPAddress: { ram: 4, texto: true, metodos: { toString: "String" } }, WiFiClient: { ram: 20, imprime: true, metodos: { connect: "bool*", connected: "bool", available: "int", read: "int", write: "unsigned int", stop: "void", flush: "void", remoteIP: "IPAddress" } }, WiFiServer: { ram: 20, metodos: { begin: "void", accept: "WiFiClient", available: "WiFiClient", hasClient: "bool" } }, WiFiClass: { ram: 0, metodos: { scanNetworks: "int*", scanDelete: "void", encryptionType: "int", BSSIDstr: "String", begin: "int", status: "int", isConnected: "bool", localIP: "IPAddress", gatewayIP: "IPAddress", RSSI: "int", SSID: "String", macAddress: "String", channel: "int", disconnect: "bool", reconnect: "bool", setAutoReconnect: "bool", mode: "bool", setHostname: "bool", setSleep: "bool" } } }, objetos: { WiFi: "WiFiClass" }, hace: { WiFiClient: (m) => Cliente(m), WiFiServer: ServidorTcp, IPAddress: (m, a, b, c, d) => new IP(b === undefined ? a : `${a}.${b}.${c}.${d}`) }, instala(H, m) { if (m.wifi) m.wifi.suelta(); m.wifi = null; H.o.WiFi = new Proxy({}, { get: (_, k) => wifi(m).api[k] }); } },
    { ...SOLO, cabecera: "WebServer.h", necesita: ["WiFi.h"], ram: 900, constantes: METODOS, clases: { WebServer: { ram: 180, metodos: { begin: "void", on: "void", onNotFound: "void", handleClient: "void*", send: "void", sendHeader: "void", arg: "String", argName: "String", args: "int", hasArg: "bool", uri: "String", method: "int", header: "String", hasHeader: "bool", collectHeaders: "void", clientIP: "IPAddress" } } }, hace: { WebServer: Servidor } },
  ];
  return { LISTA, IP, wifi };
})();
if (typeof module !== "undefined") module.exports = LibreriasEsp32;
