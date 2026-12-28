/* Librerías que pueden incluir los sketches del laboratorio. Cada una declara sus clases y funciones para el compilador, y
   hace[Clase](m, ...args) crea el objeto que las cumple sobre la placa m (placa-arduino.js).
   Las que hablan con un módulo comprueban en el circuito su alimentación y sus líneas antes de responder.
   pasiva: entre una llamada y otra no hace nada por su cuenta, así que la placa puede saltar el tiempo muerto. */
const LibreriasArduino = (() => {
  "use strict";
  const { AYUDA } = typeof require === "function" ? require("./traductor-arduino.js") : TraductorArduino, { suave, letra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const bytesDe = (v, n) => (typeof v === "string" ? [...new TextEncoder().encode(v)] : v && v.buffer ? Array.from(v.subarray(0, n)) : [v & 255]);

  // Un texto de C llega como arreglo terminado en cero
  const deC = (v) => { if (!v || !v.buffer) return String(v); let s = ""; for (const c of v) { if (!c) break; s += String.fromCharCode(c & 255); } return s; };

  /* ---------- Wire: el bus I2C, byte por byte ---------- */

  function Wire(m) {
    const { R } = m; let dir = 0, sale = [], entra = [], hz = 100000; const cuesta = (n) => { R.t += ((n * 9 + 2) * 1e6) / hz; R.e = true; }, w = {
      begin() { R.e = true; }, setClock(v) { hz = v; }, beginTransmission(d) { dir = d; sale = []; }, write(v, n) { const l = bytesDe(v, n); sale.push(...l); return l.length; },
      // 0: recibido; 2: nadie contestó en esa dirección
      endTransmission() { cuesta(1 + sale.length); const p = m.i2c(dir); w.anotar && w.anotar({ dir, sale: sale.slice(), ok: Boolean(p) }); if (!p) return 2; p.c.i2c.recibe(p, sale, m.b, m); return 0; }, requestFrom(d, n) { cuesta(1 + n); const p = m.i2c(d); entra = p ? p.c.i2c.entrega(p, n, m.b, m) : []; w.anotar && w.anotar({ dir: d, entra: entra.slice(), ok: Boolean(p) }); return entra.length; },
      available: () => entra.length, read: () => (entra.length ? entra.shift() : -1), peek: () => (entra.length ? entra[0] : -1), print(t) { return w.write(t); }, end() {},
    }; return w;
  }

  /* ---------- Pantalla LCD con adaptador I2C ---------- */

  // El mapa de memoria del controlador: 40 lugares por fila, de los que se ven 16
  function LCD(m, dir, cols, filas) {
    const { R } = m, manda = (us, f) => { R.t += us; R.e = true; const p = m.i2c(dir); if (p) f(p.s.lcd, p); }, nueva = (l) => { l.texto = [Array(40).fill(32), Array(40).fill(32)]; l.x = l.y = l.corre = 0; };
    const o = {
      init() { manda(60000, (l) => { nueva(l); l.lista = true; l.on = true; l.version++; }); }, begin() { o.init(); }, backlight() { manda(200, (l) => { l.luz = true; l.version++; }); }, noBacklight() { manda(200, (l) => { l.luz = false; l.version++; }); }, clear() { manda(2300, (l) => { nueva(l); l.version++; }); }, home() { manda(2300, (l) => { l.x = l.y = l.corre = 0; l.version++; }); }, setCursor(x, y) { manda(700, (l) => { l.x = x; l.y = Math.min(y, filas - 1); }); },
      display() { manda(700, (l) => { l.on = true; l.version++; }); }, noDisplay() { manda(700, (l) => { l.on = false; l.version++; }); }, cursor() {}, noCursor() {}, blink() {}, noBlink() {}, scrollDisplayLeft() { manda(700, (l) => { l.corre++; l.version++; }); }, scrollDisplayRight() { manda(700, (l) => { l.corre--; l.version++; }); }, createChar(n, d) { manda(6000, (l) => { l.propios[n & 7] = Array.from(d).slice(0, 8); l.version++; }); },
      write(v) { bytesDe(v).forEach((c) => manda(700, (l) => { if (!l.lista) return; if (l.texto[l.y][l.x] !== c) { l.texto[l.y][l.x] = c; l.version++; } l.x++; if (l.x >= 40) { l.x = 0; l.y = 1 - l.y; } })); return 1; }, print(t) { for (const c of bytesDe(t)) o.write(c); return t.length; },
    }; return o;
  }

  /* ---------- DHT11 y DHT22 ---------- */

  function DHT(m, pin, tipo) {
    const { R } = m; let ultima = -1e12, t = NaN, h = NaN; const leer = () => { R.e = true; if (R.t - ultima < 2e6) return; ultima = R.t; R.t += 5000; const p = m.b.puestas.find((q) => q.tipo === "dht22" && m.comparte(q, "DATA", pin) && q.c.viva(q) && !q.dano); if (!p || tipo !== 22) { t = h = NaN; return; } t = Math.round(p.s.t * 10) / 10; h = Math.round(p.s.h * 10) / 10; };
    return { begin() { R.e = true; }, readTemperature(f) { leer(); return Math.fround(f ? t * 1.8 + 32 : t); }, readHumidity() { leer(); return Math.fround(h); }, read() { leer(); return !Number.isNaN(t); }, computeHeatIndex: (a, b) => a + 0.05 * b };
  }

  /* ---------- Gráficos: los mismos trazos que Adafruit_GFX, punto por punto ---------- */

  class Gfx {
    constructor(m, w, h) { Object.assign(this, { m, w, h, x: 0, y: 0, tam: 1, color: 1, fondo: null, corta: true }); }
    cuesta(us) { this.m.R.t += us; this.m.R.e = true; } width() { return this.w; } height() { return this.h; } setCursor(x, y) { this.x = x; this.y = y; } setTextSize(n) { this.tam = Math.max(1, n); } setTextColor(c, f) { this.color = c; this.fondo = f === undefined ? null : f; } setTextWrap(v) { this.corta = Boolean(v); } getCursorX() { return this.x; } getCursorY() { return this.y; } cp437() {}
    drawPixel(x, y, c) { this.cuesta(4); this.pone(Math.trunc(x), Math.trunc(y), c); }
    drawFastHLine(x, y, w, c) { this.cuesta(8 + w); for (let i = 0; i < w; i++) this.pone(x + i, y, c); } drawFastVLine(x, y, h, c) { this.cuesta(8 + h); for (let i = 0; i < h; i++) this.pone(x, y + i, c); }
    drawLine(x0, y0, x1, y1, c) { const empinada = Math.abs(y1 - y0) > Math.abs(x1 - x0); if (empinada) { [x0, y0] = [y0, x0]; [x1, y1] = [y1, x1]; } if (x0 > x1) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; } const dx = x1 - x0, dy = Math.abs(y1 - y0), paso = y0 < y1 ? 1 : -1; let e = Math.trunc(dx / 2); this.cuesta(10 + dx * 5); for (; x0 <= x1; x0++) { if (empinada) this.pone(y0, x0, c); else this.pone(x0, y0, c); e -= dy; if (e < 0) { y0 += paso; e += dx; } } }
    drawRect(x, y, w, h, c) { this.drawFastHLine(x, y, w, c); this.drawFastHLine(x, y + h - 1, w, c); this.drawFastVLine(x, y, h, c); this.drawFastVLine(x + w - 1, y, h, c); } fillRect(x, y, w, h, c) { for (let i = 0; i < w; i++) this.drawFastVLine(x + i, y, h, c); }
    fillScreen(c) { this.fillRect(0, 0, this.w, this.h, c); }
    arco(x0, y0, r, f) { let e = 1 - r, dx = 1, dy = -2 * r, x = 0, y = r; while (x < y) { if (e >= 0) { y--; dy += 2; e += dy; } x++; dx += 2; e += dx; f(x, y); } }
    drawCircle(a, b, r, c) { this.cuesta(20 + r * 20); this.pone(a, b + r, c); this.pone(a, b - r, c); this.pone(a + r, b, c); this.pone(a - r, b, c); this.arco(a, b, r, (x, y) => [[x, y], [-x, y], [x, -y], [-x, -y], [y, x], [-y, x], [y, -x], [-y, -x]].forEach(([p, q]) => this.pone(a + p, b + q, c))); }
    fillCircle(a, b, r, c) { this.drawFastVLine(a, b - r, 2 * r + 1, c); let px = 0, py = r; this.arco(a, b, r, (x, y) => { if (x < y + 1) [a + x, a - x].forEach((k) => this.drawFastVLine(k, b - y, 2 * y + 1, c)); if (y !== py) { [a + py, a - py].forEach((k) => this.drawFastVLine(k, b - px, 2 * px + 1, c)); py = y; } px = x; }); }
    drawTriangle(a, b, c, d, e, f, k) { this.drawLine(a, b, c, d, k); this.drawLine(c, d, e, f, k); this.drawLine(e, f, a, b, k); }
    fillTriangle(a, b, c, d, e, f, k) { const p = [[a, b], [c, d], [e, f]].sort((q, r) => q[1] - r[1]), [[x0, y0], [x1, y1], [x2, y2]] = p, en = (x, y, z, w, v) => (w === y ? x : x + Math.trunc(((z - x) * (v - y)) / (w - y))); for (let y = y0; y <= y2; y++) { const u = en(x0, y0, x2, y2, y), v = y < y1 || y1 === y2 ? en(x0, y0, x1, y1, y) : en(x1, y1, x2, y2, y), i = Math.min(u, v); this.drawFastHLine(i, y, Math.abs(u - v) + 1, k); } }
    drawRoundRect(x, y, w, h, r, c) { this.drawFastHLine(x + r, y, w - 2 * r, c); this.drawFastHLine(x + r, y + h - 1, w - 2 * r, c); this.drawFastVLine(x, y + r, h - 2 * r, c); this.drawFastVLine(x + w - 1, y + r, h - 2 * r, c); this.arco(0, 0, r, (p, q) => { [[p, q], [q, p]].forEach(([i, j]) => { this.pone(x + w - r - 1 + i, y + r - j, c); this.pone(x + r - i, y + r - j, c); this.pone(x + w - r - 1 + i, y + h - r - 1 + j, c); this.pone(x + r - i, y + h - r - 1 + j, c); }); }); } fillRoundRect(x, y, w, h, r, c) { this.fillRect(x + r, y, w - 2 * r, h, c); for (let i = 0; i < r; i++) { const d = Math.round(Math.sqrt(r * r - (r - i - 0.5) ** 2)); this.drawFastVLine(x + i, y + r - d, h - 2 * (r - d), c); this.drawFastVLine(x + w - 1 - i, y + r - d, h - 2 * (r - d), c); } }
    drawBitmap(x, y, datos, w, h, c, f) { this.cuesta(w * h * 3); const fila = Math.ceil(w / 8); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((datos[j * fila + (i >> 3)] >> (7 - (i & 7))) & 1) this.pone(x + i, y + j, c); else if (f !== undefined) this.pone(x + i, y + j, f); }
    drawChar(x, y, cod, c, f, t) { this.cuesta(60 * t); const l = letra(cod === 247 || cod === 248 ? "°" : cod === 218 || cod === 219 ? "█" : String.fromCharCode(cod)); for (let i = 0; i < 6; i++) for (let j = 0; j < 8; j++) { const on = i < 5 && (l[i] >> j) & 1, k = on ? c : f; if (k === null) continue; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.pone(x + i * t + a, y + j * t + b, k); } }
    write(v) { bytesDe(v).forEach((c) => { if (c === 10) { this.x = 0; this.y += 8 * this.tam; return; } if (c === 13) return; if (this.corta && this.x + 6 * this.tam > this.w) { this.x = 0; this.y += 8 * this.tam; } this.drawChar(this.x, this.y, c, this.color, this.fondo, this.tam); this.x += 6 * this.tam; }); return 1; } print(t) { this.write(t); return t.length; }
  }
  const GFX = { width: "int", height: "int", setCursor: "void", setTextSize: "void", setTextColor: "void", setTextWrap: "void", getCursorX: "int", getCursorY: "int", cp437: "void", drawPixel: "void", drawFastHLine: "void", drawFastVLine: "void", drawLine: "void", drawRect: "void", fillRect: "void", fillScreen: "void", drawCircle: "void", fillCircle: "void", drawTriangle: "void", fillTriangle: "void", drawRoundRect: "void", fillRoundRect: "void", drawBitmap: "void", drawChar: "void", write: "unsigned int" };

  // OLED de un color: se dibuja en la memoria de la placa, y display() la manda completa
  class Oled extends Gfx {
    constructor(m, w = 128, h = 64) { super(m, w, h); this.mem = null; this.gira = 0; } setRotation() {}
    // Falla solo si no hay memoria para el cuadro, igual que la original: no revisa si la pantalla está
    begin(modo, dir = 0x3c) { this.dir = dir; this.cuesta(3000); const o = this.m.obra; if (o.ram > o.total - 60) return false; this.mem = new Uint8Array(this.w * this.h); return true; }
    pone(x, y, c) { if (!this.mem || x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; this.mem[i] = c === 2 ? 1 - this.mem[i] : c ? 1 : 0; } clearDisplay() { this.cuesta(400); if (this.mem) this.mem.fill(0); } getPixel(x, y) { return Boolean(this.mem && this.mem[y * this.w + x]); }
    display() { this.cuesta((this.w * this.h) / 8 * 26); const p = this.mem && this.m.i2c(this.dir); if (!p || !p.s.px) return; p.s.px.set(this.mem); p.s.on = true; p.s.version++; p.s.cuadros = (p.s.cuadros || 0) + 1; }
    invertDisplay(v) { const p = this.m.i2c(this.dir); if (p) { p.s.inverso = Boolean(v); p.s.version++; } } dim() {} ssd1306_command() {}
  }

  /* ---------- Servo: un pulso cada 20 ms, y su ancho es el ángulo ---------- */

  function Servo(m) {
    let q = null, min = 544, max = 2400, us = 1500; const pone = () => { if (q) { m.ahora(); if (q.modo !== 1) { q.modo = 1; m.aplicar(q); } m.onda(q, 0.02, us / 1e6); } m.R.t += 6; m.R.e = true; };
    return { attach(n, a, z) { q = m.pines[n]; if (a !== undefined) { min = a; max = z; } if (n === 9 || n === 10) m.avisar("La librería Servo ocupa el temporizador 1: analogWrite() deja de servir en los pines 9 y 10."); pone(); return 0; }, detach() { if (q) { m.ahora(); m.callar(q); m.poner(q, 0); } q = null; m.R.e = true; }, write(v) { us = v < 200 ? Math.trunc(min + ((max - min) * Math.max(0, Math.min(180, v))) / 180) : Math.max(min, Math.min(max, v)); pone(); }, writeMicroseconds(v) { us = v; pone(); }, read: () => Math.round(((us - min) * 180) / (max - min)), readMicroseconds: () => us, attached: () => Boolean(q) };
  }

  /* ---------- Stepper: secuencia de cuatro pasos, como la librería del IDE ---------- */

  function Stepper(m, vuelta, a, b, c, d) {
    const pines = [a, b, c, d], { R } = m; let us = 1000, n = 0, antes = 0, listo = false; const SEC = [[1, 0, 1, 0], [0, 1, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1]], prepara = () => { if (!listo) { pines.forEach((q) => m.H.pinMode(q, 1)); listo = true; } };
    return { setSpeed(rpm) { us = 60e6 / vuelta / rpm; }, *step(k) { prepara(); let faltan = Math.abs(k); while (faltan > 0) { const falta = antes + us - R.t; if (falta > 0) { R.t += falta; if (R.t >= R.h) yield; } antes = R.t; n = (n + (k > 0 ? 1 : vuelta - 1)) % vuelta; SEC[n % 4].forEach((v, i) => m.H.digitalWrite(pines[i], v)); faltan--; R.e = true; } } };
  }

  /* ---------- EEPROM: sobrevive a un corte. Cada celda aguanta unas cien mil escrituras ---------- */

  function Eeprom(m) { const mem = () => { const { s } = m.p; if (!s.eeprom) { s.eeprom = new Uint8Array(1024).fill(255); s.gasto = new Uint32Array(1024); } return s; }, w = { read(i) { m.R.t += 1; m.R.e = true; return mem().eeprom[i & 1023]; }, write(i, v) { const s = mem(); s.eeprom[i & 1023] = v; s.gasto[i & 1023]++; m.R.t += 3300; m.R.e = true; }, update(i, v) { if (w.read(i) !== (v & 255)) w.write(i, v); }, length: () => 1024 }; return w; }

  /* ---------- Hora: DateTime y el DS3231, con las funciones de RTClib ---------- */

  const UTC = (s) => new Date(s * 1000), DOS = (n) => String(n).padStart(2, "0");
  class Fecha {
    constructor(m, a = 2000, me = 1, d = 1, h = 0, mi = 0, s = 0) { this.s = Date.UTC(a < 100 ? 2000 + a : a, me - 1, d, h, mi, s) / 1000; } static de(s) { const f = new Fecha(null); f.s = s; return f; }
    year() { return UTC(this.s).getUTCFullYear(); } month() { return UTC(this.s).getUTCMonth() + 1; } day() { return UTC(this.s).getUTCDate(); } hour() { return UTC(this.s).getUTCHours(); } minute() { return UTC(this.s).getUTCMinutes(); } second() { return UTC(this.s).getUTCSeconds(); } dayOfTheWeek() { return UTC(this.s).getUTCDay(); } unixtime() { return this.s; } secondstime() { return this.s - 946684800; } isValid() { return true; }
  }
  function RTC(m) { const { R } = m, chip = (n) => { R.t += n * 100; R.e = true; return m.i2c(0x68); }; return { begin: () => Boolean(chip(2)), now() { const p = chip(11); return Fecha.de(p ? Math.floor(p.c.hora(p, m.b)) : 946684800); }, adjust(f) { const p = chip(9); if (p) p.c.poner(p, m.b, f.s); }, lostPower() { const p = chip(4); return p ? Boolean(p.s.perdida) : true; }, getTemperature() { const p = chip(5); return p ? Math.round(m.b.ambiente.temp * 4) / 4 : 0; } }; }

  /* ---------- Tarjeta SD: archivos con nombre de 8 más 3. Lo escrito queda al cerrar ---------- */

  const NOMBRE83 = /^[A-Z0-9_~!#$%&'()@^`{}-]{1,8}(\.[A-Z0-9_~!#$%&'()@^`{}-]{0,3})?$/;
  function SD(m) {
    const { R } = m, yo = {}; let cs = 10; const tarjeta = (us) => { R.t += us; R.e = true; const p = m.modulo("sd", { CS: cs, SCK: 13, MOSI: 11, MISO: 12 }); return p && !p.o.fuera ? p : null; }, activa = (us) => { const p = tarjeta(us); return p && p.s.sesion === yo ? p : null; }, limpio = (n) => { const x = deC(n).replace(/^\//, "").toUpperCase(); if (NOMBRE83.test(x)) return x; m.avisar(`«${x}» no sirve como nombre en la tarjeta: hasta 8 caracteres, un punto y 3 más.`); return null; };
    class Archivo {
      constructor(p, n, escribe) { this.p = p; this.n = n; this.escribe = escribe; this.pend = ""; this.pos = 0; this.abierto = Boolean(p); } listo() { return this.abierto; } vale() { return this.abierto && activa(1) === this.p; } name() { return this.n || ""; } size() { return this.abierto ? this.p.s.arch[this.n].length + this.pend.length : 0; } position() { return this.pos; } seek(k) { this.pos = k; return true; }
      print(t) { if (!this.escribe || !this.vale() || this.p.s.llena) return 0; R.t += t.length * 9; this.pend += t; this.p.s.ocupada = m.b.t + 0.05; return t.length; } write(v, n) { return this.print(String.fromCharCode(...bytesDe(v, n))); } flush() { if (!this.vale()) return; R.t += 9000; this.p.s.arch[this.n] += this.pend; this.pend = ""; this.p.s.version++; } close() { if (this.escribe) this.flush(); this.abierto = false; }
      available() { return this.vale() ? Math.min(32767, this.p.s.arch[this.n].length - this.pos) : 0; } read() { R.t += 6; return this.available() ? this.p.s.arch[this.n].charCodeAt(this.pos++) : -1; } peek() { return this.available() ? this.p.s.arch[this.n].charCodeAt(this.pos) : -1; }
    }
    return { begin(n = 10) { cs = n; const p = tarjeta(60000); if (!p) return false; p.s.sesion = yo; return true; }, exists(n) { const p = activa(1500), x = limpio(n); return Boolean(p && x && p.s.arch[x] !== undefined); }, remove(n) { const p = activa(8000), x = limpio(n); if (!p || !x || p.s.arch[x] === undefined) return false; delete p.s.arch[x]; p.s.version++; return true; }, open(n, modo = 1) { const p = activa(2500), x = limpio(n); if (!p || !x || (modo === 1 && p.s.arch[x] === undefined)) return new Archivo(null); if (p.s.arch[x] === undefined) { p.s.arch[x] = ""; p.s.version++; } return new Archivo(p, x, modo !== 1); } };
  }

  /* ---------- Lector RFID MFRC522 ---------- */

  function MFRC522(m, ss, rst) {
    const { R } = m, uid = { size: 0, uidByte: new Uint8Array(10), sak: 0 }, chip = (us) => { R.t += us; R.e = true; if (m.pines[13].modo !== 1) return null; const p = m.modulo("rfid", { SDA: ss, SCK: 13, MOSI: 11, MISO: 12, RST: rst }); return p && m.pines[rst].nivel ? p : null; };
    return { uid, PCD_Init() { m.H.pinMode(ss, 1); m.H.digitalWrite(ss, 1); m.H.pinMode(rst, 1); m.H.digitalWrite(rst, 1); chip(50000); }, PICC_IsNewCardPresent() { const p = chip(2600); if (!p) return false; const c = p.c.cerca(p); return c >= 0 && p.s.dormida !== c; }, PICC_ReadCardSerial() { const p = chip(3000), c = p ? p.c.cerca(p) : -1; if (c < 0) return false; uid.size = 4; uid.sak = 8; uid.uidByte.set(p.c.TARJETAS[c].id); return true; }, PICC_HaltA() { const p = chip(1200); if (p) p.s.dormida = p.c.cerca(p); return 0; }, PCD_StopCrypto1() {}, PCD_DumpVersionToSerial() { m.H.o.Serial.print(chip(500) ? "Firmware Version: 0x92 = v2.0\r\n" : "Firmware Version: 0x0 = (unknown)\r\n"); } };
  }

  const LISTA = [
    { cabecera: "MFRC522.h", necesita: ["SPI.h"], pasiva: true, clases: { Uid: { ram: 0, campos: { size: "byte", uidByte: "byte[10]", sak: "byte" }, metodos: {} }, MFRC522: { ram: 14, campos: { uid: "Uid" }, metodos: { PCD_Init: "void", PICC_IsNewCardPresent: "bool", PICC_ReadCardSerial: "bool", PICC_HaltA: "byte", PCD_StopCrypto1: "void", PCD_DumpVersionToSerial: "void" } } }, hace: { MFRC522, Uid: () => ({ size: 0, uidByte: new Uint8Array(10), sak: 0 }) } },
    { cabecera: "SPI.h", pasiva: true, clases: { SPIClass: { ram: 0, metodos: { begin: "void", end: "void", setClockDivider: "void", transfer: "byte" } } }, objetos: { SPI: "SPIClass" }, instala(H, m) { H.o.SPI = { begin() { m.R.e = true; [10, 11, 13].forEach((n) => { if (m.pines[n].modo !== 1) H.pinMode(n, 1); }); }, end() {}, setClockDivider() {}, transfer: () => 0 }; } },
    { cabecera: "SD.h", necesita: ["SPI.h"], pasiva: true, ram: 760, constantes: { FILE_READ: 1, FILE_WRITE: 23 }, clases: { SDClass: { ram: 0, metodos: { begin: "bool", exists: "bool", remove: "bool", open: "File" } }, File: { ram: 27, imprime: true, metodos: { available: "int", read: "int", peek: "int", write: "unsigned int", close: "void", flush: "void", size: "unsigned long", position: "unsigned long", seek: "bool", name: "const char*" } } }, objetos: { SD: "SDClass" }, hace: { File: () => ({ listo: () => false }) }, instala(H, m) { H.o.SD = SD(m); } },
    { cabecera: "RTClib.h", necesita: ["Wire.h"], pasiva: true, clases: { DateTime: { ram: 6, metodos: { year: "unsigned int", month: "byte", day: "byte", hour: "byte", minute: "byte", second: "byte", dayOfTheWeek: "byte", unixtime: "unsigned long", secondstime: "long", isValid: "bool" } }, RTC_DS3231: { ram: 1, metodos: { begin: "bool", now: "DateTime", adjust: "void", lostPower: "bool", getTemperature: "float" } } }, hace: { DateTime: (m, ...a) => new Fecha(m, ...a), RTC_DS3231: RTC } },
    { cabecera: "SoftwareSerial.h", pasiva: true, ram: 100, clases: { SoftwareSerial: { ram: 35, imprime: true, espera: true, metodos: { begin: "void", end: "void", available: "int", read: "int", peek: "int", write: "unsigned int*", flush: "void*", listen: "bool", isListening: "bool", overflow: "bool", parseInt: "long*", parseFloat: "float*", readString: "String*", readStringUntil: "String*", setTimeout: "void" } } }, hace: { SoftwareSerial: (m, rx, tx) => new ((typeof PlacaArduino !== "undefined" ? PlacaArduino : require("./placa-arduino.js")).PuertoSuave)(m, rx, tx) } },
    { cabecera: "EEPROM.h", pasiva: true, clases: { EEPROMClass: { ram: 0, metodos: { read: "byte", write: "void", update: "void", length: "unsigned int" } } }, objetos: { EEPROM: "EEPROMClass" }, instala(H, m) { H.o.EEPROM = Eeprom(m); } },
    { cabecera: "Stepper.h", pasiva: true, clases: { Stepper: { ram: 28, metodos: { setSpeed: "void", step: "void*" } } }, hace: { Stepper } },
    { cabecera: "Servo.h", pasiva: true, ram: 51, clases: { Servo: { ram: 3, metodos: { attach: "byte", detach: "void", write: "void", writeMicroseconds: "void", read: "int", readMicroseconds: "int", attached: "bool" } } }, hace: { Servo } },
    { cabecera: "Adafruit_GFX.h", pasiva: true, ram: 0 },
    { cabecera: "Adafruit_SSD1306.h", necesita: ["Wire.h", "Adafruit_GFX.h"], pasiva: true, ram: 1024, constantes: { SSD1306_SWITCHCAPVCC: 2, SSD1306_EXTERNALVCC: 1, SSD1306_WHITE: 1, SSD1306_BLACK: 0, SSD1306_INVERSE: 2, WHITE: 1, BLACK: 0, INVERSE: 2 }, clases: { Adafruit_SSD1306: { ram: 52, imprime: true, metodos: { ...GFX, begin: "bool", clearDisplay: "void", display: "void", invertDisplay: "void", dim: "void", getPixel: "bool", setRotation: "void", ssd1306_command: "void" } } }, hace: { Adafruit_SSD1306: (m, w, h) => new Oled(m, w, h) } },
    { cabecera: "Wire.h", ram: 209, pasiva: true, clases: { TwoWire: { ram: 0, imprime: true, metodos: { begin: "void", setClock: "void", beginTransmission: "void", write: "unsigned int", endTransmission: "byte", requestFrom: "byte", available: "int", read: "int", peek: "int", end: "void", onReceive: "void", onRequest: "void" } } }, objetos: { Wire: "TwoWire" }, instala(H, m) { H.o.Wire = Wire(m); } },
    { cabecera: "LiquidCrystal_I2C.h", necesita: ["Wire.h"], pasiva: true, clases: { LiquidCrystal_I2C: { ram: 15, imprime: true, metodos: { init: "void", begin: "void", backlight: "void", noBacklight: "void", clear: "void", home: "void", setCursor: "void", display: "void", noDisplay: "void", cursor: "void", noCursor: "void", blink: "void", noBlink: "void", scrollDisplayLeft: "void", scrollDisplayRight: "void", createChar: "void", write: "unsigned int" } } }, hace: { LiquidCrystal_I2C: LCD } },
    { cabecera: "DHT.h", pasiva: true, constantes: { DHT22: 22, DHT11: 11, AM2302: 22 }, clases: { DHT: { ram: 26, metodos: { begin: "void", readTemperature: "float", readHumidity: "float", read: "bool", computeHeatIndex: "float" } } }, hace: { DHT } },
  ];
  return { LISTA, AYUDA, Gfx, GFX, bytesDe };
})();
if (typeof module !== "undefined") module.exports = LibreriasArduino;
