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

  // Con dirección propia, la placa hace de esclavo: otra placa puede escribirle o pedirle datos
  function Wire(m) {
    const { R } = m; let dir = 0, sale = [], entra = [], hz = 100000; const cuesta = (n) => { R.t += ((n * 9 + 2) * 1e6) / hz; R.e = true; };
    // Quién contesta: módulos y otras placas. Si dos comparten dirección, contestan juntos y los datos se mezclan
    const quienes = (d) => { const l = m.i2cs(d).map((p) => ({ recibe: (x) => p.c.i2c.recibe(p, x, m.b, m), entrega: (n) => p.c.i2c.entrega(p, n, m.b, m) })); m.b.micros.forEach((o) => { if (o === m || !o.wire || o.wire.propia !== d || !o.encendida || !m.bus(o)) return; l.push({ recibe: (x) => o.wire.leDan(x), entrega: (n) => o.wire.lePiden(n) }); }); return l; }, anota = (x) => { (m.tramas = m.tramas || []).push({ t: R.t / 1e6, ...x }); if (m.tramas.length > 8) m.tramas.shift(); };
    const w = {
      propia: 0, begin(d) { R.e = true; w.propia = d || 0; m.ahora(); [m.d.constantes.SDA, m.d.constantes.SCL].forEach((n) => { const q = m.pines[n]; q.modo = 0; q.nivel = 1; m.aplicar(q); }); }, setClock(v) { hz = v; m.wireHz = v; }, beginTransmission(d) { dir = d; sale = []; }, write(v, n) { const l = bytesDe(v, n); (w.enPedido ? w.pedido : sale).push(...l); return l.length; },
      // 0: recibido; 2: nadie contestó en esa dirección; 4: el bus no funciona
      endTransmission() { cuesta(1 + sale.length); const l = quienes(dir), ok = l.length > 0; anota({ dir, datos: sale.slice(), ack: ok, varios: l.length > 1 }); if (!ok) return m.i2cLento ? 4 : 2; l.forEach((q) => q.recibe(sale)); return 0; },
      requestFrom(d, n) { cuesta(1 + n); const l = quienes(d); entra = []; if (l.length) { const r = l.map((q) => q.entrega(n)); entra = Array.from({ length: n }, (_, i) => r.reduce((a, x) => a & (x[i] ?? 255), 255)); } anota({ dir: d, lee: true, datos: entra.slice(), ack: l.length > 0, varios: l.length > 1 }); return entra.length; },
      onReceive(f) { w.alRecibir = f; }, onRequest(f) { w.alPedir = f; }, leDan(l) { entra = l.slice(); if (w.alRecibir) m.interrumpe(() => w.alRecibir(l.length)); }, lePiden(n) { w.pedido = []; w.enPedido = true; if (w.alPedir) m.interrumpe(() => w.alPedir()); w.enPedido = false; return w.pedido.slice(0, n); },
      available: () => entra.length, read: () => (entra.length ? entra.shift() : -1), peek: () => (entra.length ? entra[0] : -1), print(t) { return w.write(t); }, end() { w.propia = 0; },
    }; m.wire = w; return w;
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

  const SPIDE = (m) => m.d.spi || { SCK: 13, MOSI: 11, MISO: 12 };
  class Gfx {
    constructor(m, w, h) { Object.assign(this, { m, w, h, x: 0, y: 0, tam: 1, color: 1, fondo: null, corta: true }); }
    cuesta(us) { this.m.R.t += us; this.m.R.e = true; } width() { return this.w; } height() { return this.h; } setCursor(x, y) { this.x = x; this.y = y; } setTextSize(n) { this.tam = Math.max(1, n); } setTextColor(c, f) { this.color = c; this.fondo = f === undefined ? null : f; } setTextWrap(v) { this.corta = Boolean(v); } getCursorX() { return this.x; } getCursorY() { return this.y; } cp437() {}
    drawPixel(x, y, c) { this.cuesta(4); this.pone(Math.trunc(x), Math.trunc(y), c); }
    drawFastHLine(x, y, w, c) { this.cuesta(8 + w); for (let i = 0; i < w; i++) this.pone(x + i, y, c); } drawFastVLine(x, y, h, c) { this.cuesta(8 + h); for (let i = 0; i < h; i++) this.pone(x, y + i, c); }
    drawLine(x0, y0, x1, y1, c) { [x0, y0, x1, y1] = [x0, y0, x1, y1].map(Math.trunc); /* sus argumentos son enteros */ const empinada = Math.abs(y1 - y0) > Math.abs(x1 - x0); if (empinada) { [x0, y0] = [y0, x0]; [x1, y1] = [y1, x1]; } if (x0 > x1) { [x0, x1] = [x1, x0]; [y0, y1] = [y1, y0]; } const dx = x1 - x0, dy = Math.abs(y1 - y0), paso = y0 < y1 ? 1 : -1; let e = Math.trunc(dx / 2); this.cuesta(10 + dx * 5); for (; x0 <= x1; x0++) { if (empinada) this.pone(y0, x0, c); else this.pone(x0, y0, c); e -= dy; if (e < 0) { y0 += paso; e += dx; } } }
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

  // TFT de 240 x 320 en colores: no hay memoria para el cuadro completo, así que cada trazo viaja directo por SPI
  class Tft extends Gfx {
    constructor(m, cs, dc) { super(m, 240, 320); const { SCK, MOSI } = SPIDE(m); this.pines = { CS: cs, DC: dc, SCK, MOSI }; this.gira = 0; this.color = 0xffff; } busca() { const p = this.m.modulo("tft", this.pines); this.px = p && p.s.on ? p.s : null; return p; } cuesta(us) { super.cuesta(us + 26); this.busca(); }
    begin() { super.cuesta(180000); const { H } = this.m; [this.pines.CS, this.pines.DC, this.pines.SCK, this.pines.MOSI].forEach((n) => H.pinMode(n, 1)); const p = this.busca(); if (p) { p.s.on = true; p.s.sucia = true; } } setRotation(r) { this.gira = r & 3; [this.w, this.h] = r & 1 ? [320, 240] : [240, 320]; super.cuesta(20); } color565(r, g, b) { return ((r & 0xf8) << 8) | ((g & 0xfc) << 3) | (b >> 3); } invertDisplay() {}
    pone(x, y, c) { const { px } = this; if (!px || x < 0 || y < 0 || x >= this.w || y >= this.h) return; const g = this.gira, i = g === 1 ? y * 320 + x : g === 3 ? (239 - y) * 320 + 319 - x : g === 0 ? (239 - x) * 320 + y : x * 320 + 319 - y; if (px.px[i] !== c) { px.px[i] = c; px.sucia = true; } }
    fillRect(x, y, w, h, c) { this.cuesta(Math.max(0, w * h) * 2.1); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.pone(x + i, y + j, c); } drawFastVLine(x, y, h, c) { if (h < 0) { y += h + 1; h = -h; } this.fillRect(x, y, 1, h, c); } drawFastHLine(x, y, w, c) { if (w < 0) { x += w + 1; w = -w; } this.fillRect(x, y, w, 1, c); } drawChar(...a) { this.cuesta(480 * a[5]); super.drawChar(...a); }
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
    const { R } = m, yo = {}; let cs = 10; const tarjeta = (us) => { R.t += us; R.e = true; const p = m.modulo("sd", { CS: cs, ...SPIDE(m) }); return p && !p.o.fuera ? p : null; }, activa = (us) => { const p = tarjeta(us); return p && p.s.sesion === yo ? p : null; }, limpio = (n) => { const x = deC(n).replace(/^\//, "").toUpperCase(); if (NOMBRE83.test(x)) return x; m.avisar(`«${x}» no sirve como nombre en la tarjeta: hasta 8 caracteres, un punto y 3 más.`); return null; };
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

  /* ---------- Radio nRF24L01, con las funciones de RF24 ---------- */

  function RF24(m, ce, csn) {
    const { R } = m, chip = (us = 60) => { R.t += us; R.e = true; return m.modulo("nrf24", { CE: ce, CSN: csn, SCK: 13, MOSI: 11, MISO: 12 }); }, cfg = () => { const p = chip(); return p && p.s.cfg ? p.s.cfg : {}; }, dirDe = (d) => (typeof d === "number" ? String(d) : deC(d).slice(0, 5)), espera = function* (us) { R.t += us; while (R.t >= R.h) { yield; if (R.t < R.h) break; } m.ahora(); };
    // Un destello de transmisión: el módulo pide mucha más corriente, y si su tensión cae demasiado, el paquete sale mal
    const emite = function* (p, us) { p.s.vmin = 9; p.tx.on = true; m.b.cambio(); yield* espera(us); const v = p.s.vmin; if (p.tx) { p.tx.on = false; m.b.cambio(); } return v > 2.45; };
    return {
      *begin() { yield* espera(5000); const p = chip(); if (!p) return false; p.s.cfg = { canal: 76, vel: 0, nivel: 3, lee: {}, escribe: "", escucha: false, demora: 5, veces: 15, cola: [] }; p.c.nivel(p); return true; }, isChipConnected: () => Boolean(chip()), setPALevel(v) { cfg().nivel = v; const p = chip(); if (p) p.c.nivel(p); }, setDataRate(v) { cfg().vel = v; return true; }, setChannel(v) { cfg().canal = v; }, setRetries(d, n) { const c = cfg(); c.demora = d; c.veces = n; }, setPayloadSize() {}, enableDynamicPayloads() {},
      openWritingPipe(d) { cfg().escribe = dirDe(d); }, openReadingPipe(n, d) { const c = cfg(); if (c.lee) c.lee[n] = dirDe(d); }, startListening() { cfg().escucha = true; }, stopListening() { cfg().escucha = false; }, flush_rx() { cfg().cola = []; },
      *write(d, n) {
        const p = chip(40), c = p && p.s.cfg; if (!c || c.escucha) return false; if (n > 32) { m.avisar(`Un paquete del nRF24L01 lleva hasta 32 bytes, y este tiene ${n}.`); return false; } const { b } = m, bits = [1e6, 2e6, 250e3][c.vel], aire = 130 + ((n + 9) * 8e6) / bits, id = (p.s.id = (p.s.id || 0) + 1); let bien = false, k = 0;
        for (; k <= c.veces && !bien; k++) {
          const salio = yield* emite(p, aire), q = salio && b.puestas.find((x) => x !== p && x.tipo === "nrf24" && x.s.cfg && x.s.cfg.escucha && x.c.viva(x) && x.s.cfg.canal === c.canal && x.s.cfg.vel === c.vel && Object.values(x.s.cfg.lee).includes(c.escribe));
          if (q && q.c.llega(q, b, p)) { if (q.s.visto !== `${p.id}${id}` && q.s.cfg.cola.length < 3) { q.s.visto = `${p.id}${id}`; q.s.cfg.cola.push({ n, t: d.t, v: AYUDA.copia(d.buffer ? d.subarray(0, n) : d.v) }); } const vuelve = yield* emite(q, 130 + 72e6 / bits); bien = vuelve && p.c.llega(p, b, q); } if (!bien) yield* espera(250 * (c.demora + 1));
        }
        p.c.cuenta(p, bien, k - 1); return bien;
      },
      available() { const { e } = R, p = chip(15), hay = Boolean(p && p.s.cfg && p.s.cfg.cola.length); if (!hay) R.e = e; return hay; }, read(d, n) { const p = chip(50), q = p && p.s.cfg && p.s.cfg.cola.shift(); if (!q) return; if (q.n !== n || (q.t || "") !== (d.t || "")) m.avisar("Lo que se envía y lo que se lee no tienen la misma forma: el struct tiene que ser igual en las dos placas."); if (d.buffer) d.set(q.v.buffer ? q.v.subarray(0, d.length) : []); else if (d.v && typeof d.v === "object") { if (q.v && typeof q.v === "object") Object.keys(d.v).forEach((k) => { if (q.v[k] !== undefined) d.v[k] = q.v[k]; }); } else if (typeof q.v !== "object") d.v = q.v; },
    };
  }

  /* ---------- Radio LoRa SX1278, con las funciones de la librería LoRa ---------- */

  function LoRa(m) {
    const { R } = m; let ss = 10, rst = 9, sale = [], entra = [], ult = { rssi: 0, snr: 0 }; const chip = (us = 80) => { R.t += us; R.e = true; if (m.pines[13].modo !== 1) return null; return m.modulo("sx1278", { NSS: ss, SCK: 13, MOSI: 11, MISO: 12, RST: rst }); }, espera = function* (us) { R.t += us; while (R.t >= R.h) { yield; if (R.t < R.h) break; } m.ahora(); }, cfg = (k, v) => { const p = chip(); if (p && p.s.cfg) p.s.cfg[k] = v; };
    const o = {
      setPins(a, z) { ss = a; rst = z; }, *begin(f) { [ss, rst, 11, 13].forEach((n) => { if (n >= 0) m.H.pinMode(n, 1); }); [ss, rst].forEach((n) => { if (n >= 0) m.H.digitalWrite(n, 1); }); yield* espera(20000); const p = chip(); if (!p) return 0; p.s.cfg = { f, sf: 7, bw: 125e3, cr: 5, crc: false, pw: 17, clave: 0x12 }; p.s.rx = null; return 1; },
      setSpreadingFactor(v) { cfg("sf", Math.max(6, Math.min(12, v))); }, setSignalBandwidth(v) { cfg("bw", v); }, setCodingRate4(v) { cfg("cr", Math.max(5, Math.min(8, v))); }, enableCrc() { cfg("crc", true); }, disableCrc() { cfg("crc", false); }, setTxPower(v) { cfg("pw", v); }, setSyncWord(v) { cfg("clave", v); },
      beginPacket() { sale = []; return 1; }, print(t) { sale.push(...bytesDe(t)); R.t += t.length * 6; return t.length; }, write(v, n) { const l = bytesDe(v, n); sale.push(...l); return l.length; },
      *endPacket() { const p = chip(), c = p && p.s.cfg; if (!c) return 0; const us = p.c.aire(c, sale.length) * 1e6; p.s.aire = us / 1e6; p.s.tx = true; if (p.tx) p.tx.on = true; m.b.cambio(); yield* espera(us); p.s.tx = false; if (p.tx) p.tx.on = false; m.b.cambio(); if (!p.dano) p.c.reparte(p, m.b, sale.slice(0, 255)); return 1; },
      parsePacket() { const { e } = R, p = chip(30); if (!p || !p.s.rx) { R.e = e; return 0; } ult = p.s.rx; entra = p.s.rx.datos.slice(); p.s.rx = null; return entra.length; }, available: () => entra.length, read() { R.t += 10; return entra.length ? entra.shift() : -1; }, peek: () => (entra.length ? entra[0] : -1), packetRssi: () => Math.round(ult.rssi), packetSnr: () => Math.round(ult.snr * 4) / 4,
    }; return o;
  }

  /* ---------- OneWire: un hilo, muchos equipos, cada uno con su número de 64 bits ---------- */

  function OneWire(m, pin) {
    const { R } = m; let elegido = null, orden = 0, cola = [], pide = [], i = 0; const cuesta = (us) => { R.t += us; R.e = true; };
    // El hilo solo sube por su resistencia. Sin ella queda en bajo y nadie contesta
    const vivo = () => { m.alDia(); const k = m.nodo(m.pines[pin]), { C } = m.b; return k !== undefined && !m.b.alAire(k) && C.x[k] - C.x[m.p.n.GND] > 3 && C.impedancia(k) < 12e3; }, equipos = () => { if (m.halladosW !== m.b.version) { m.halladosW = m.b.version; m.enHilo = m.b.puestas.filter((p) => p.c.unHilo && m.comparte(p, "DQ", pin)).sort((a, z) => { for (let k = 0; k < 8; k++) { const d = inv(a.c.rom(a)[k]) - inv(z.c.rom(z)[k]); if (d) return d; } return 0; }); } return m.enHilo.filter((p) => !p.dano && p.c.viva(p)); }, inv = (v) => { let r = 0; for (let k = 0; k < 8; k++) if (v & (1 << k)) r |= 128 >> k; return r; };
    return {
      reset() { cuesta(960); m.H.pinMode(pin, 0); elegido = null; orden = 0; cola = []; pide = []; return vivo() && equipos().length ? 1 : 0; }, reset_search() { i = 0; }, search(d) { cuesta(13500); const l = vivo() ? equipos() : []; if (i >= l.length) { i = 0; return false; } d.set(l[i++].c.rom(l[i - 1]).slice(0, 8)); return true; },
      select(d) { cuesta(4700); const l = vivo() ? equipos() : []; elegido = l.filter((p) => p.c.rom(p).every((v, k) => v === d[k])); }, skip() { cuesta(560); elegido = vivo() ? equipos() : []; },
      write(v) { cuesta(560); const l = elegido || []; if (!orden) { orden = v; if (v === 0x44) l.forEach((p) => p.c.convertir(p, m.b)); if (v === 0xbe) { const b = l.map((p) => p.c.memoria(p, m.b)); cola = b.length ? Array.from({ length: 9 }, (_, k) => b.reduce((a, x) => a & x[k], 255)) : []; } return; } if (orden === 0x4e) { pide.push(v); if (pide.length === 3) l.forEach((p) => p.c.precision(p, pide[2])); } }, read() { cuesta(560); return cola.length ? cola.shift() : 255; }, depower() {},
    };
  }

  /* ---------- MIDI por USB: paquetes de 4 bytes. Salen al llamar a flush() ---------- */

  const Midi = (m) => { let cola = []; return { sendMIDI(e) { m.R.t += 14; m.R.e = true; cola.push([e.header, e.byte1, e.byte2, e.byte3]); }, flush() { m.R.t += 60; m.R.e = true; const l = cola; cola = []; const d = m.b.puestas.find((p) => p.c.midi); if (d) l.forEach((x) => d.c.midi(d, m.b, x, m.R.t / 1e6)); }, read: () => ({ header: 0, byte1: 0, byte2: 0, byte3: 0 }) }; };

  /* ---------- LEDs WS2812B, con las funciones de Adafruit_NeoPixel ---------- */

  function NeoPixel(m, n, pin) {
    const { R } = m, c = new Uint8Array(n * 3), cabe = m.obra.ram + n * 3 < m.obra.total - 40; let brillo = 0; if (!cabe) m.avisar(`${n} LEDs ocupan ${n * 3} bytes, y no queda esa memoria. La tira no va a encender.`); const pone = (i, r, g, b) => { R.t += 3; R.e = true; if (i < 0 || i >= n) return; c[i * 3] = r; c[i * 3 + 1] = g; c[i * 3 + 2] = b; }, color = (r, g, b) => ((r << 16) | (g << 8) | b) >>> 0, gamma = (v) => Math.floor((v / 255) ** 2.6 * 255 + 0.5);
    // La línea de datos puede pasar por su resistencia
    const tira = () => { m.alDia(); const { b } = m, x = m.red(m.d.pata(pin)); return b.puestas.find((p) => { if (p.tipo !== "ws2812" || p.dano || !p.c.viva(p) || b.red(`${p.id}.GND`) !== m.red("GND")) return false; const d = b.red(`${p.id}.DIN`); return d === x || b.puestas.some((r) => r.tipo === "resistencia" && r.agujeros && r.o.ohm <= 1500 && ((b.red(r.agujeros[1]) === x && b.red(r.agujeros[2]) === d) || (b.red(r.agujeros[2]) === x && b.red(r.agujeros[1]) === d))); }); };
    const o = {
      begin() { m.H.pinMode(pin, 1); }, numPixels: () => n, setBrightness(v) { brillo = (v + 1) & 255; R.e = true; }, getBrightness: () => (brillo - 1) & 255, clear() { c.fill(0); R.t += 20; R.e = true; }, setPixelColor(i, r, g, b) { if (g === undefined) pone(i, (r >>> 16) & 255, (r >>> 8) & 255, r & 255); else pone(i, r, g, b); }, getPixelColor: (i) => color(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]), fill(k = 0, a = 0, q = 0) { for (let i = a; i < (q ? a + q : n); i++) o.setPixelColor(i, k); }, Color: color,
      ColorHSV(h, s = 255, v = 255) { h = Math.floor(((h & 65535) * 1530 + 32768) / 65536); let r, g, b; if (h < 510) { b = 0; if (h < 255) { r = 255; g = h; } else { r = 510 - h; g = 255; } } else if (h < 1020) { r = 0; if (h < 765) { g = 255; b = h - 510; } else { g = 1020 - h; b = 255; } } else if (h < 1530) { g = 0; if (h < 1275) { r = h - 1020; b = 255; } else { r = 255; b = 1530 - h; } } else { r = 255; g = b = 0; } const v1 = v + 1, s1 = s + 1, s2 = 255 - s, f = (x) => ((((x * s1) >> 8) + s2) * v1) >> 8; R.t += 6; return color(f(r), f(g), f(b)); }, gamma8: gamma, gamma32: (x) => color(gamma((x >>> 16) & 255), gamma((x >>> 8) & 255), gamma(x & 255)),
      // 30 µs por LED, con las interrupciones detenidas
      show() { const p = cabe && tira(), { permite } = m; m.permite = false; R.t += n * 30 + 300; R.e = true; m.ahora(); m.permite = permite; if (m.cola.length) m.atender(); if (!p) return; const x = p.s.px, k = Math.min(x.length, c.length); for (let i = 0; i < k; i++) x[i] = brillo ? (c[i] * brillo) >> 8 : c[i]; p.s.version++; p.c.carga(p, m.b); }, canShow: () => true,
    }; return o;
  }

  /* ---------- Conversor MCP4725: 12 bits por I2C ---------- */

  const MCP4725 = (m) => { let d = 0x62, hz = 0; return { begin(v = 0x62) { d = v; m.R.t += 200; m.R.e = true; return Boolean(m.i2c(d)); }, setVoltage(v, guarda = false, f = 0) { const { R } = m; if (f) hz = f; R.t += (4 * 9 + 2) * (1e6 / (hz || m.wireHz || 1e5)) + 6; R.e = true; const l = m.i2cs(d); l.forEach((p) => p.c.i2c.recibe(p, [guarda ? 0x60 : 0x40, (v >> 4) & 255, (v & 15) << 4], m.b, m)); return l.length > 0; } }; };

  /* ---------- Medidor INA219 ---------- */

  const INA219 = (m, dir = 0x40) => { const chip = () => { m.R.t += 420; m.R.e = true; return m.i2c(dir); }, mv = (p) => Math.round(p.c.shunt(p) * 1e5) / 100, ma = (p) => { const l = [0.1, 0.04, 0.05][escala]; return Math.round(mv(p) / 0.1 / l) * l; }, bus = (p) => Math.floor(p.c.bus(p) / 0.004) * 0.004; let escala = 0; return { begin: () => Boolean(chip()), setCalibration_32V_2A() { escala = 0; }, setCalibration_32V_1A() { escala = 1; }, setCalibration_16V_400mA() { escala = 2; }, getShuntVoltage_mV() { const p = chip(); return p ? Math.fround(mv(p)) : 0; }, getBusVoltage_V() { const p = chip(); return p ? Math.fround(bus(p)) : 0; }, getCurrent_mA() { const p = chip(); return p ? Math.fround(ma(p)) : 0; }, getPower_mW() { const p = chip(); return p ? Math.fround(Math.round((bus(p) * ma(p)) / 2) * 2) : 0; } }; };

  const COLORES = { BLACK: 0, NAVY: 0x000f, DARKGREEN: 0x03e0, DARKCYAN: 0x03ef, MAROON: 0x7800, PURPLE: 0x780f, OLIVE: 0x7be0, LIGHTGREY: 0xc618, DARKGREY: 0x7bef, BLUE: 0x001f, GREEN: 0x07e0, CYAN: 0x07ff, RED: 0xf800, MAGENTA: 0xf81f, YELLOW: 0xffe0, WHITE: 0xffff, ORANGE: 0xfd20 };

  const LISTA = [
    { cabecera: "Adafruit_ILI9341.h", necesita: ["SPI.h", "Adafruit_GFX.h"], pasiva: true, constantes: Object.fromEntries(Object.entries(COLORES).map(([k, v]) => [`ILI9341_${k}`, v])), clases: { Adafruit_ILI9341: { ram: 60, imprime: true, metodos: { ...GFX, begin: "void", setRotation: "void", color565: "uint16_t", invertDisplay: "void" } } }, hace: { Adafruit_ILI9341: (m, cs, dc) => new Tft(m, cs, dc) } },
    { cabecera: "Adafruit_INA219.h", necesita: ["Wire.h"], pasiva: true, clases: { Adafruit_INA219: { ram: 12, metodos: { begin: "bool", setCalibration_32V_2A: "void", setCalibration_32V_1A: "void", setCalibration_16V_400mA: "void", getShuntVoltage_mV: "float", getBusVoltage_V: "float", getCurrent_mA: "float", getPower_mW: "float" } } }, hace: { Adafruit_INA219: INA219 } },
    { cabecera: "Adafruit_MCP4725.h", necesita: ["Wire.h"], pasiva: true, clases: { Adafruit_MCP4725: { ram: 4, metodos: { begin: "bool", setVoltage: "bool" } } }, hace: { Adafruit_MCP4725: MCP4725 } },
    { cabecera: "Adafruit_NeoPixel.h", pasiva: true, constantes: { NEO_GRB: 82, NEO_RGB: 6, NEO_KHZ800: 0, NEO_KHZ400: 256 }, clases: { Adafruit_NeoPixel: { ram: 20, metodos: { begin: "void", show: "void", numPixels: "unsigned int", setBrightness: "void", getBrightness: "byte", clear: "void", setPixelColor: "void", getPixelColor: "unsigned long", fill: "void", Color: "unsigned long", ColorHSV: "unsigned long", gamma8: "byte", gamma32: "unsigned long", canShow: "bool" } } }, hace: { Adafruit_NeoPixel: NeoPixel } },
    { cabecera: "MIDIUSB.h", solo: "ATmega32U4", pasiva: true, clases: { midiEventPacket_t: { ram: 4, campos: { header: "byte", byte1: "byte", byte2: "byte", byte3: "byte" }, metodos: {} }, MIDI_: { ram: 0, metodos: { sendMIDI: "void", flush: "void", read: "midiEventPacket_t" } } }, objetos: { MidiUSB: "MIDI_" }, hace: { midiEventPacket_t: (m, header = 0, byte1 = 0, byte2 = 0, byte3 = 0) => ({ header, byte1, byte2, byte3 }) }, instala(H, m) { H.o.MidiUSB = Midi(m); } },
    { cabecera: "LoRa.h", necesita: ["SPI.h"], pasiva: true, ram: 30, clases: { LoRaClass: { ram: 0, imprime: true, metodos: { setPins: "void", begin: "int*", setSpreadingFactor: "void", setSignalBandwidth: "void", setCodingRate4: "void", enableCrc: "void", disableCrc: "void", setTxPower: "void", setSyncWord: "void", beginPacket: "int", endPacket: "int*", write: "unsigned int", parsePacket: "int", available: "int", read: "int", peek: "int", packetRssi: "int", packetSnr: "float" } } }, objetos: { LoRa: "LoRaClass" }, instala(H, m) { H.o.LoRa = LoRa(m); } },
    { cabecera: "OneWire.h", pasiva: true, clases: { OneWire: { ram: 13, metodos: { reset: "byte", reset_search: "void", search: "bool", select: "void", skip: "void", write: "void", read: "byte", depower: "void" } } }, hace: { OneWire } },
    { cabecera: "RF24.h", necesita: ["SPI.h"], pasiva: true, constantes: { RF24_PA_MIN: 0, RF24_PA_LOW: 1, RF24_PA_HIGH: 2, RF24_PA_MAX: 3, RF24_1MBPS: 0, RF24_2MBPS: 1, RF24_250KBPS: 2 }, clases: { RF24: { ram: 48, metodos: { begin: "bool*", isChipConnected: "bool", setPALevel: "void", setDataRate: "bool", setChannel: "void", setRetries: "void", setPayloadSize: "void", enableDynamicPayloads: "void", openWritingPipe: "void", openReadingPipe: "void", startListening: "void", stopListening: "void", flush_rx: "void", write: "bool*", available: "bool", read: "void" } } }, hace: { RF24 } },
    { cabecera: "MFRC522.h", necesita: ["SPI.h"], pasiva: true, clases: { Uid: { ram: 0, campos: { size: "byte", uidByte: "byte[10]", sak: "byte" }, metodos: {} }, MFRC522: { ram: 14, campos: { uid: "Uid" }, metodos: { PCD_Init: "void", PICC_IsNewCardPresent: "bool", PICC_ReadCardSerial: "bool", PICC_HaltA: "byte", PCD_StopCrypto1: "void", PCD_DumpVersionToSerial: "void" } } }, hace: { MFRC522, Uid: () => ({ size: 0, uidByte: new Uint8Array(10), sak: 0 }) } },
    { cabecera: "SPI.h", pasiva: true, clases: { SPIClass: { ram: 0, metodos: { begin: "void", end: "void", setClockDivider: "void", transfer: "byte", transfer16: "uint16_t", beginTransaction: "void", endTransaction: "void" } }, SPISettings: { ram: 0, metodos: {} } }, objetos: { SPI: "SPIClass" }, constantes: { SPI_MODE0: 0, SPI_MODE1: 4, SPI_MODE2: 8, SPI_MODE3: 12 }, hace: { SPISettings: () => ({}) }, instala(H, m) {
      // Un byte sale por MOSI mientras entra otro por MISO. Contesta el módulo que tiene su CS en bajo y las tres líneas bien puestas
      const { SCK, MOSI, MISO } = SPIDE(m); let hechos = -1, l = []; const oyen = () => { if (hechos !== m.b.version) { hechos = m.b.version; l = m.b.puestas.filter((p) => p.c.spi && m.comparte(p, "SCK", SCK) && m.comparte(p, "MOSI", MOSI) && m.comparte(p, "MISO", MISO)).map((p) => ({ p, q: m.pines.find((q) => q && m.nodo(q) !== undefined && m.comparte(p, "CS", q.n)) })).filter((x) => x.q); } return l; };
      const byte = (x) => { const { R } = m; R.t += 8; R.e = true; if (m.b.sucio) m.alDia(); let r = 0; for (const { p, q } of oyen()) if (q.modo === 1 && !q.nivel && !p.dano && p.c.viva(p)) r |= p.c.spi(p, m.b, x & 255, q.cambios); return r; };
      H.o.SPI = { begin() { m.R.e = true; (m.d.spi ? [SCK, MOSI] : [10, 11, 13]).forEach((n) => { if (m.pines[n].modo !== 1) H.pinMode(n, 1); }); }, end() {}, setClockDivider() {}, beginTransaction() {}, endTransaction() {}, transfer: byte, transfer16: (x) => (byte(x >> 8) << 8) | byte(x) }; } },
    { cabecera: "SD.h", necesita: ["SPI.h"], pasiva: true, ram: 760, constantes: { FILE_READ: 1, FILE_WRITE: 23, FILE_APPEND: 23 }, clases: { SDClass: { ram: 0, metodos: { begin: "bool", exists: "bool", remove: "bool", open: "File" } }, File: { ram: 27, imprime: true, metodos: { available: "int", read: "int", peek: "int", write: "unsigned int", close: "void", flush: "void", size: "unsigned long", position: "unsigned long", seek: "bool", name: "const char*" } } }, objetos: { SD: "SDClass" }, hace: { File: () => ({ listo: () => false }) }, instala(H, m) { H.o.SD = SD(m); } },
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
