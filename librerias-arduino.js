/* Librerías que pueden incluir los sketches del laboratorio. Cada una declara sus clases y funciones para el compilador, y
   hace[Clase](m, ...args) crea el objeto que las cumple sobre la placa m (placa-arduino.js).
   Las que hablan con un módulo comprueban en el circuito su alimentación y sus líneas antes de responder.
   pasiva: entre una llamada y otra no hace nada por su cuenta, así que la placa puede saltar el tiempo muerto. */
const LibreriasArduino = (() => {
  "use strict";
  const { AYUDA } = typeof require === "function" ? require("./traductor-arduino.js") : TraductorArduino, { suave } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const bytesDe = (v, n) => (typeof v === "string" ? [...new TextEncoder().encode(v)] : v && v.buffer ? Array.from(v.subarray(0, n)) : [v & 255]);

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

  const LISTA = [
    { cabecera: "Wire.h", ram: 209, pasiva: true, clases: { TwoWire: { ram: 0, imprime: true, metodos: { begin: "void", setClock: "void", beginTransmission: "void", write: "unsigned int", endTransmission: "byte", requestFrom: "byte", available: "int", read: "int", peek: "int", end: "void", onReceive: "void", onRequest: "void" } } }, objetos: { Wire: "TwoWire" }, instala(H, m) { H.o.Wire = Wire(m); } },
    { cabecera: "LiquidCrystal_I2C.h", necesita: ["Wire.h"], pasiva: true, clases: { LiquidCrystal_I2C: { ram: 15, imprime: true, metodos: { init: "void", begin: "void", backlight: "void", noBacklight: "void", clear: "void", home: "void", setCursor: "void", display: "void", noDisplay: "void", cursor: "void", noCursor: "void", blink: "void", noBlink: "void", scrollDisplayLeft: "void", scrollDisplayRight: "void", createChar: "void", write: "unsigned int" } } }, hace: { LiquidCrystal_I2C: LCD } },
    { cabecera: "DHT.h", pasiva: true, constantes: { DHT22: 22, DHT11: 11, AM2302: 22 }, clases: { DHT: { ram: 26, metodos: { begin: "void", readTemperature: "float", readHumidity: "float", read: "bool", computeHeatIndex: "float" } } }, hace: { DHT } },
  ];
  return { LISTA, AYUDA, suave, bytesDe };
})();
if (typeof module !== "undefined") module.exports = LibreriasArduino;
