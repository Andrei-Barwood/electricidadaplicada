/* La placa que ejecuta el sketch: une el programa traducido por traductor-arduino.js con el circuito de banco-electronica.js.
   Lleva el reloj del microcontrolador (R.t, en microsegundos) y solo hace avanzar el circuito cuando el programa toca un pin.
   Un pin de salida son dos interruptores, hacia 5 V y hacia tierra, con 25 Ω, como en la hoja de datos. */
const PlacaArduino = (() => {
  "use strict";
  const { compilar, ErrorSketch, AYUDA } = typeof require === "function" ? require("./traductor-arduino.js") : TraductorArduino, LIB = () => (typeof LibreriasArduino !== "undefined" ? LibreriasArduino.LISTA : typeof require === "function" ? require("./librerias-arduino.js").LISTA : []);

  const MODELOS = {
    uno: { chip: "ATmega328P", volt: 5, digitales: 20, serie: 0, analogicos: { 14: 0, 15: 1, 16: 2, 17: 3, 18: 4, 19: 5 }, pwm: { 3: 490.2, 5: 976.6, 6: 976.6, 9: 490.2, 10: 490.2, 11: 490.2 }, bits: 10, pata: (n) => (n >= 14 ? `A${n - 14}` : String(n)), constantes: { LED_BUILTIN: 13, A0: 14, A1: 15, A2: 16, A3: 17, A4: 18, A5: 19, SDA: 18, SCL: 19, SS: 10, MOSI: 11, MISO: 12, SCK: 13 }, interrupcion: { 2: 0, 3: 1 }, ron: 25, max: 0.04, i2c: ["A4", "A5"] },
  };
  // El mismo integrado, suelto: cada pin de Arduino tiene su pata
  const PATAS28 = [2, 3, 4, 5, 6, 11, 12, 13, 14, 15, 16, 17, 18, 19, 23, 24, 25, 26, 27, 28]; MODELOS.atmega = { ...MODELOS.uno, pata: (n) => String(PATAS28[n]), i2c: ["27", "28"] };
  // Pro Micro: el ATmega32U4 lleva el USB adentro, y por eso puede presentarse como instrumento MIDI
  const PATASPM = { 0: "RX", 1: "TX", 18: "A0", 19: "A1", 20: "A2", 21: "A3" }; MODELOS.promicro = { chip: "ATmega32U4", volt: 5, digitales: 22, serie: 0, a0: 18, analogicos: { 18: 0, 19: 1, 20: 2, 21: 3, 4: 6, 6: 7, 8: 8, 9: 9, 10: 10 }, pwm: { 3: 976.6, 5: 490.2, 6: 490.2, 9: 490.2, 10: 490.2 }, bits: 10, pata: (n) => PATASPM[n] || String(n), constantes: { LED_BUILTIN: 17, A0: 18, A1: 19, A2: 20, A3: 21, SDA: 2, SCL: 3, SS: 17, MOSI: 16, MISO: 14, SCK: 15 }, interrupcion: { 3: 0, 2: 1, 0: 2, 1: 3, 7: 4 }, ron: 25, max: 0.04, i2c: ["2", "3"] };
  const SERIE = { ram: 175, clases: { HardwareSerial: { ram: 0, imprime: true, metodos: { begin: "void", end: "void", available: "int", read: "int", peek: "int", write: "unsigned int", flush: "void*", parseInt: "long*", parseFloat: "float*", readString: "String*", readStringUntil: "String*", setTimeout: "void", availableForWrite: "int" } } }, objetos: { Serial: "HardwareSerial" }, constantes: { SERIAL_8N1: 6 } };

  /* ---------- Registros del temporizador 1, para configurarlo a mano ---------- */

  const bitsDe = (l) => Object.fromEntries(l.flatMap((n) => (Array.isArray(n) ? [n] : [])));
  const AVR = { constantes: bitsDe([["WGM10", 0], ["WGM11", 1], ["COM1B0", 4], ["COM1B1", 5], ["COM1A0", 6], ["COM1A1", 7], ["CS10", 0], ["CS11", 1], ["CS12", 2], ["WGM12", 3], ["WGM13", 4], ["ICES1", 6], ["ICNC1", 7], ["TOIE1", 0], ["OCIE1A", 1], ["OCIE1B", 2], ["ICIE1", 5], ["TOV1", 0], ["ICF1", 5], ["ADEN", 7], ["ADSC", 6], ["ADPS0", 0], ["ADPS1", 1], ["ADPS2", 2], ["ADIE", 3], ["ADIF", 4], ["ADATE", 5], ["ADLAR", 5], ["REFS0", 6], ["REFS1", 7], ["MUX0", 0], ["MUX1", 1], ["MUX2", 2], ["MUX3", 3], ["WGM20", 0], ["WGM21", 1], ["WGM22", 3], ["CS20", 0], ["CS21", 1], ["CS22", 2], ["TOIE2", 0], ["OCIE2A", 1], ["OCIE2B", 2]]), variables: { ADMUX: "byte", ADC: "uint16_t", ADCH: "byte", ADCL: "byte", TCCR2A: "byte", TCCR2B: "byte", OCR2A: "byte", OCR2B: "byte", TCNT2: "byte", TIMSK2: "byte", TCCR1A: "byte", TCCR1B: "byte", ICR1: "uint16_t", OCR1A: "uint16_t", OCR1B: "uint16_t", TCNT1: "uint16_t", TIMSK1: "byte", TIFR1: "byte", ADCSRA: "byte", PORTB: "byte", DDRB: "byte", PINB: "byte", PORTC: "byte", DDRC: "byte", PINC: "byte", PORTD: "byte", DDRD: "byte", PIND: "byte" } };
  const MODO1 = [[65535, 0], [255, 2], [511, 2], [1023, 2], ["A", 0], [255, 1, 1], [511, 1, 1], [1023, 1, 1], ["I", 2], ["A", 2], ["I", 2], ["A", 2], ["I", 0], null, ["I", 1, 1], ["A", 1, 1]], DIVISOR = [0, 1, 8, 64, 256, 1024, 0, 0];
  function registros(m, H) {
    const v = { TCCR1A: 1, TCCR1B: 3, ICR1: 0, OCR1A: 0, OCR1B: 0, TIMSK1: 0, TIFR1: 0, ADCSRA: 135, TCCR2A: 1, TCCR2B: 4, OCR2A: 0, OCR2B: 0, TCNT2: 0, TIMSK2: 0, ADMUX: 64 }, { R } = m; let desde = 0, base = 0, icf = false, tov = 0, s5 = null; const ritmo = 16 * (1 + (m.p.o.deriva || 0)), afuera = () => (v.TCCR1B & 7) > 5, senal = (n) => { const s = m.b.veloz(m.b.dePata(m.p, m.d.pata(n))); return s && !s.lenta ? s : null; }, t1 = () => { const w = (v.TCCR1A & 3) | ((v.TCCR1B >> 1) & 12), q = MODO1[w], n = DIVISOR[v.TCCR1B & 7]; return { w, q, n, tope: q ? (q[0] === "I" ? v.ICR1 : q[0] === "A" ? v.OCR1A : q[0]) : 65535 }; };
    // Con un modo de PWM, los pines 9 y 10 reciben su onda: frecuencia por el tope y el divisor, y ancho por OCR1A y OCR1B
    const aplica = () => { const { q, n, tope } = t1(); [["OCR1A", 7, 9], ["OCR1B", 5, 10]].forEach(([oc, bit, pin]) => { const p = m.pines[pin], pide = (v.TCCR1A >> bit) & 1, alterna = q && !q[1] && (v.TCCR1A >> (bit - 1)) & 1; if (alterna && n && tope && p.modo === 1) { m.ahora(); p.deRegistro = true; const T = (2 * (tope + 1) * n) / 16e6; m.onda(p, T, T / 2); return; } // modo CTC: el pin cambia en cada vuelta de la cuenta
      if (!pide || !q || !q[1] || !n || !tope) { if (p.deRegistro) { m.ahora(); m.callar(p); m.poner(p, 0); p.deRegistro = false; } return; } if (p.modo !== 1) return; m.ahora(); p.deRegistro = true; const T = ((q[1] === 2 ? 2 * tope : tope + 1) * n) / 16e6, a = Math.min(1, q[1] === 2 ? v[oc] / tope : (v[oc] + 1) / (tope + 1)); m.onda(p, T, T * a); }); };
    // Interrupciones periódicas: cada cuánto llama el temporizador a su ISR. TIMER1 y TIMER2 bastan para audio y muestreo
    const T2 = [0, 1, 8, 32, 64, 128, 256, 1024], relojes = () => {
      const l = [], { q, n, tope } = t1(), cap = v.TIMSK1 & 32 && n ? senal(8) : null; s5 = afuera() ? senal(5) : null; if (s5 && v.TIMSK1 & 1) l.push(["TIMER1_OVF_vect", 65536e6 / s5.f, () => (desde + ((65536 - base) * 1e6) / s5.f)]); if (cap) l.push(["TIMER1_CAPT_vect", 1e6 / cap.f, () => { const f = cap.fase - (v.TCCR1B & 64 ? 0 : cap.trabajo); return ((Math.floor((R.t / 1e6) * cap.f + f) + 1 - f) / cap.f) * 1e6; }, captura]);
      if (n && v.TIMSK1) { const T = ((q && q[1] === 2 ? 2 * tope : tope + 1) * n) / 16; if (v.TIMSK1 & 1) l.push(q && q[1] ? ["TIMER1_OVF_vect", T] : ["TIMER1_OVF_vect", (65536 * n) / ritmo, () => desde + ((65536 - base) * n) / ritmo]); if (v.TIMSK1 & 2) l.push(["TIMER1_COMPA_vect", T]); if (v.TIMSK1 & 4) l.push(["TIMER1_COMPB_vect", T]); }
      const w = (v.TCCR2A & 3) | ((v.TCCR2B >> 1) & 4), d = T2[v.TCCR2B & 7], c = w === 2 || w === 5 || w === 7 ? v.OCR2A : 255; if (d && v.TIMSK2) { const T = ((w === 1 || w === 5 ? 2 * c : c + 1) * d) / 16; if (v.TIMSK2 & 1) l.push(["TIMER2_OVF_vect", T]); if (v.TIMSK2 & 2) l.push(["TIMER2_COMPA_vect", T]); if (v.TIMSK2 & 4) l.push(["TIMER2_COMPB_vect", T]); }
      if ((v.ADCSRA & 0xe8) === 0xe8) l.push(["ADC_vect", (13 * Math.max(2, 1 << (v.ADCSRA & 7))) / 16]); // conversión libre
      m.periodicas = l.map(([k, T, justo, antes]) => { const a = m.periodicas.find((x) => x.k === k); let t = a && a.T === T ? a.t : R.t + T; if (justo) { t = justo(); while (t <= R.t - 1e-6) t += T; } return { k, T, t, antes, perdidas: a ? a.perdidas : 0 }; });
      // La entrada de captura (pin 8) y la del contador (pin 5), cuando la señal es lenta y se siguen sus flancos
      const mira = (n, si, oye) => { const w = m.vigila.get(n); if (!si) { if (w && w.reg) m.vigila.delete(n); return; } if (!w) m.vigila.set(n, { reg: true, nivel: m.nivelDe(m.pines[n]), oye }); };
      mira(8, n && v.TCCR1B & 64 | v.TIMSK1 & 32 && !cap, (alto, t) => { if (alto !== ((v.TCCR1B >> 6) & 1)) return; captura(t * 1e6); if (v.TIMSK1 & 32) m.pide("TIMER1_CAPT_vect", () => { icf = false; }); }); mira(5, afuera() && !s5, (alto) => { if (alto === (v.TCCR1B & 1)) base++; });
    };
    // Cuánto lleva la cuenta en un instante: con el reloj de la placa, o con los pulsos que llegan al pin 5
    const cuenta = (t) => { if (afuera()) return base + (s5 ? Math.floor((t / 1e6) * s5.f + s5.fase) - Math.floor((desde / 1e6) * s5.f + s5.fase) : 0); const { n } = t1(); return n ? base + (Math.max(0, t - desde) * ritmo) / n : base; }, vueltas = () => { const { tope } = t1(); return Math.floor(cuenta(R.t) / (tope + 1)); }, fija = () => { const { tope } = t1(), c = cuenta(R.t); tov = vueltas() > tov ? -1 : 0; base = tope ? c % (tope + 1) : 0; desde = R.t; };
    function captura(t) { v.ICR1 = Math.floor(cuenta(t)) & 65535; icf = true; } m.relojes = () => { if (!v.TIMSK1 && !afuera()) return; if (afuera()) fija(); relojes(); };
    Object.keys(v).forEach((k) => Object.defineProperty(H.r, k, { configurable: true, get: () => v[k], set(x) { if (k === "TCCR1B") fija(); v[k] = x; R.t += 0.2; R.e = true; if (/1/.test(k)) aplica(); if (k !== "OCR1B" && (k !== "OCR1A" || v.TIMSK1) && /[12]|ADCSRA/.test(k)) relojes(); if (k === "ADCSRA" && x & 64) m.finADC = R.t + (13 * Math.max(2, 1 << (x & 7))) / 16; } })); m.reg = v; m.timer1 = t1; m.aplicaTimer = aplica;
    // El conversor, a mano: ADSC parte una medida y se apaga solo al terminar; el resultado queda en ADC
    let libre = 0, visto = 0; const T = () => (13 * Math.max(2, 1 << (v.ADCSRA & 7))) / 16, pone = Object.getOwnPropertyDescriptor(H.r, "ADCSRA").set, sola = () => (v.ADCSRA & 0xe0) === 0xe0, hechas = () => (sola() ? Math.floor((R.t - libre) / T()) : 0);
    // Con ADATE convierte sin parar, una medida tras otra. ADIF avisa que hay una nueva, y se borra escribiéndole un 1
    Object.defineProperty(H.r, "ADCSRA", { configurable: true, get() { R.e = true; R.t += 0.12; if (!(v.ADCSRA & 32) && R.t >= (m.finADC || 0)) v.ADCSRA &= ~64; return (v.ADCSRA & ~16) | (hechas() > visto ? 16 : 0); }, set(x) { const antes = sola(), d = v.ADCSRA & 7; if (x & 16) visto = hechas(); pone(x & ~16); if (sola() && (!antes || d !== (x & 7))) { libre = R.t; visto = 0; } } });
    Object.defineProperty(H.r, "ADMUX", { configurable: true, get: () => v.ADMUX, set(x) { v.ADMUX = x; R.t += 0.12; R.e = true; const r = x >> 6; if (r === 3) m.referencia = 1.1; else if (r === 1) m.referencia = m.d.volt; } }); const mide = () => { m.alDia(); const n = hechas(); return m.muestra(14 + (v.ADMUX & 7), n ? libre + (n - 1) * T() + 1.5 * (T() / 13) : R.t); }; Object.defineProperty(H.r, "ADC", { get: () => mide(), set() {} }); Object.defineProperty(H.r, "ADCH", { get: () => (v.ADMUX & 32 ? mide() >> 2 : mide() >> 8), set() {} }); Object.defineProperty(H.r, "ADCL", { get: () => mide() & 255, set() {} });
    Object.defineProperty(H.r, "TCNT1", { get() { R.e = true; return Math.floor(cuenta(R.t)) % (t1().tope + 1); }, set(x) { base = x; desde = R.t; tov = 0; R.e = true; if (v.TIMSK1) relojes(); } });
    // Avisos del temporizador: se apagan escribiendo un 1, o solos cuando se atiende su interrupción
    Object.defineProperty(H.r, "TIFR1", { get() { R.e = true; R.t += 0.06; const o = m.periodicas.find((x) => x.k === "TIMER1_OVF_vect"); return ((o ? o.t <= R.t : vueltas() > tov) ? 1 : 0) | (icf ? 32 : 0); }, set(x) { R.e = true; R.t += 0.06; if (x & 1) { tov = vueltas(); const o = m.periodicas.find((q) => q.k === "TIMER1_OVF_vect"); if (o) while (o.t <= R.t) o.t += o.T; } if (x & 32) icf = false; } });
    // Puertos: ocho pines de una vez. B son del 8 al 13; C, de A0 a A5; D, del 0 al 7
    [["B", 8, 6], ["C", 14, 6], ["D", 0, 8]].forEach(([l, n0, n]) => { const lee = (f) => { let r = 0; for (let i = 0; i < n; i++) if (f(m.pines[n0 + i])) r |= 1 << i; return r; }; Object.defineProperty(H.r, `PORT${l}`, { get: () => lee((q) => q.nivel), set(x) { R.t += 0.13; R.e = true; m.ahora(); for (let i = 0; i < n; i++) { const q = m.pines[n0 + i]; if (!q.onda) m.poner(q, (x >> i) & 1); } } }); Object.defineProperty(H.r, `DDR${l}`, { get: () => lee((q) => q.modo === 1), set(x) { R.e = true; m.ahora(); for (let i = 0; i < n; i++) { const q = m.pines[n0 + i]; q.modo = (x >> i) & 1; m.aplicar(q); } aplica(); } }); Object.defineProperty(H.r, `PIN${l}`, { get() { R.t += 0.13; m.alDia(); return lee((q) => m.nivelDe(q)); }, set() {} }); });
  }

  // tone() cuenta con 8 bits: no alcanza todas las frecuencias, y entrega la más cercana por arriba
  const tonoReal = (f) => { for (const n of [1, 8, 32, 64, 128, 256, 1024]) { const c = Math.trunc(16e6 / f / 2 / n) - 1; if (c <= 255) return 16e6 / (2 * n * (c + 1)); } return 16e6 / (2048 * 256); };

  /* ---------- Puerto serie: uno por placa, y también el de SoftwareSerial ---------- */

  class Puerto {
    constructor(m) { this.m = m; this.baud = 0; this.entra = []; this.libre = 0; this.espera = 1000; this.sale = []; }
    begin(b) { this.baud = b; this.enchufar(); } end() { this.baud = 0; } get us() { return 1e7 / (this.baud || 9600); } setTimeout(v) { this.espera = v; }
    // El búfer es de 64 bytes: si se llena, print() espera a que se vacíe
    print(t) { const { R } = this.m, n = t.length; R.e = true; if (!this.baud) { this.m.avisar("Serial.begin() no se llamó: nada llega al monitor."); return n; } this.libre = Math.max(this.libre, R.t) + n * this.us; R.t += n * 2; const cola = this.libre - R.t - 64 * this.us; if (cola > 0) R.t += cola; this.emitir(t); if (this.cable(1)) this.b.habla((v) => { if (this.m.serie === this) this.m.poner(this.m.pines[1], v); }, this.bytes(t), this.us / 10, (this.libre - n * this.us) / 1e6); return n; }
    get b() { return this.m.b; } cable(n) { const { p, d } = this.m; return Boolean(p.n && p.n[d.pata(n)] !== undefined && d.serie === 0); } bytes(t) { return Array.from(t, (c) => c.charCodeAt(0) & 255); }
    // Con algo conectado en los pines 0 y 1, los bits salen y entran de verdad por ahí
    enchufar() { const { m } = this; if (this.cable(1)) { const q = m.pines[1]; m.ahora(); q.modo = 1; q.nivel = 1; m.aplicar(q); } this.oido = { nivel: () => m.nivelDe(m.pines[0]), get us() { return m.serie.us / 10; }, recibe: (c) => this.llega(c) }; m.oidos = m.oidos.filter((o) => !o.usb).concat(Object.assign(this.oido, { usb: true, sordo: () => !this.cable(0) || !this.baud })); }
    llega(c) { if (this.entra.length >= 64) { this.lleno = true; return; } this.entra.push({ c, t: this.b.t * 1e6 }); }
    emitir(t) { const { monitor } = this.m; monitor.texto += monitor.baud === this.baud ? t.replace(/\r/g, "") : basura(t, this.baud / monitor.baud); if (monitor.texto.length > 60000) monitor.texto = monitor.texto.slice(-40000); monitor.version++; }
    write(v, n) { if (typeof v === "string") return this.print(v); if (v && v.buffer) { const l = n || v.length; this.print(String.fromCharCode(...v.subarray(0, l))); return l; } return this.print(String.fromCharCode(v & 255)); }
    recibir(texto) { let t = Math.max(this.m.b.t * 1e6, this.ultimo || 0); for (const c of texto) { t += this.us; this.entra.push({ c: c.charCodeAt(0) & 255, t }); } this.ultimo = t; }
    available() { const { R } = this.m; let n = 0; while (n < this.entra.length && this.entra[n].t <= R.t) n++; if (n > 64) { this.entra.splice(64, n - 64); n = 64; } return n; }
    peek() { return this.available() ? this.entra[0].c : -1; } read() { this.m.R.e = true; return this.available() ? this.entra.shift().c : -1; } *flush() { const { R } = this.m; R.e = true; R.t = Math.max(R.t, this.libre); while (R.t >= R.h) { yield; if (R.t < R.h) break; } } availableForWrite() { return 63; }
    // Las que leen con espera: terminan con el separador o cuando se acaba el tiempo
    *leerHasta(corta) { const { R } = this.m; let s = "", fin = R.t + this.espera * 1000; for (;;) { if (this.available()) { const c = this.peek(); if (corta(c, s)) return s; this.read(); s += String.fromCharCode(c); fin = R.t + this.espera * 1000; } else { if (R.t >= fin) return s; R.t = Math.min(fin, this.entra.length ? Math.max(R.t + 1, this.entra[0].t) : R.h > R.t ? R.h : R.t + 50); if (R.t >= R.h) yield; } } }
    *readString() { return yield* this.leerHasta(() => false); } *readStringUntil(f) { const s = yield* this.leerHasta((c) => c === f); if (this.peek() === f) this.read(); return s; }
    *parseInt() { yield* this.leerHasta((c) => c === 45 || (c > 47 && c < 58)); const s = yield* this.leerHasta((c, q) => !(c > 47 && c < 58) && !(c === 45 && !q)); return Number(s) | 0; } *parseFloat() { yield* this.leerHasta((c) => c === 45 || (c > 47 && c < 58)); const s = yield* this.leerHasta((c) => !(c > 47 && c < 58) && c !== 46 && c !== 45); return Math.fround(Number(s)) || 0; }
  }
  // Con velocidades distintas llegan símbolos sin sentido
  const basura = (t, r) => { let s = ""; const n = Math.max(1, Math.round(t.length / Math.max(r, 1 / 8))); for (let i = 0; i < Math.min(n, 400); i++) s += String.fromCharCode(161 + ((t.charCodeAt(i % t.length) * 37 + i * 11) % 90)); return s; };

  /* ---------- Microcontrolador ---------- */

  class Micro {
    constructor(p, b) { this.p = p; this.b = b; this.id = p.id; this.d = MODELOS[p.c.micro]; this.monitor = { texto: "", baud: p.o.monitor || 9600, version: 0 }; this.codigo = ""; this.error = null; this.avisos = []; this.pines = Array.from({ length: this.d.digitales }, (_, n) => ({ n, modo: 0, nivel: 0, onda: null, lee: 0, e: null })); this.R = { t: 0, h: 0 }; this.semilla = typeof document === "undefined" ? 1 : 1 + Math.floor(Math.random() * 2e9); }
    cargar(codigo) {
      this.codigo = codigo; this.error = null; this.avisos = []; this.programa = null; try { this.obra = compilar(codigo, { placa: this.d.chip, librerias: LIB(), base: this.d.chip === "ATmega328P" ? [SERIE, AVR] : [SERIE], constantes: this.d.constantes }); this.avisos = this.obra.avisos.slice(); } catch (e) { if (!(e instanceof ErrorSketch)) throw e; this.error = e; this.obra = null; } if (this.p.c.alCargar) this.p.c.alCargar(this.p, this.b); this.reiniciar(); return !this.error;
    }
    avisar(t, l) { if (!this.avisos.some((a) => a.t === t)) this.avisos.push({ t, l }); }
    // Como el botón reset: los pines quedan de entrada y el programa parte de cero
    reiniciar() {
      const { R, b } = this; R.t = b.t * 1e6; R.h = R.t; this.t0 = R.t; this.saltoMs = 0; this.cola = []; this.periodicas = []; this.finISR = 0; R.espera = false; this.vigila = new Map(); this.enISR = false; this.permite = true; this.azar = 1; this.referencia = this.d.volt; this.monitor.texto = ""; this.monitor.version++; this.objetos = []; this.oidos = []; this.i2cLento = false;
      this.pines.forEach((q) => { q.modo = 0; q.nivel = 0; q.sinModo = 0; this.callar(q); this.aplicar(q); }); if (!this.obra) { this.it = null; return; } const H = (this.H = this.hardware()); try { this.programa = this.obra.crear(H, R); } catch (e) { this.caer(e); return; } const { programa } = this, m = this;
      // Si una vuelta de loop() no cambió nada, las siguientes darán lo mismo hasta que avance millis() o haya un evento: se salta hasta ahí
      const { estado } = programa, salta = estado && this.obra.incluye.every((h) => (LIB().find((q) => q.cabecera === h) || {}).pasiva), igual = (a, z) => { for (let i = 0; i < a.length; i++) if (a[i] !== z[i]) return false; return true; };
      this.it = (function* () { R.t += 300; yield* programa.setup(); let antes = salta ? estado() : null; for (;;) { R.e = false; yield* programa.loop(); R.t += 0.8; if (salta && !R.e && !m.vigila.size) { const e = estado(); if (igual(e, antes) && !b.sucio && !b.pendiente) { const ms = m.t0 + (Math.floor((R.t - m.t0) / 1000) + 1) * 1000; R.t = Math.max(R.t, Math.min(R.h, ms, b.proximo * 1e6, m.serie.entra.length ? m.serie.entra[0].t : Infinity, b.C.reactivos.length && !b.C.quieto ? R.t + 40 : Infinity)); } antes = e; } else if (salta) antes = estado(); if (R.t >= R.h) yield; } })();
    }
    caer(e) { if (!(e instanceof ErrorSketch)) { if (!(e instanceof RangeError)) throw e; e = new ErrorSketch(0, "El programa se quedó sin memoria.", "Suele ser una función que se llama a sí misma sin terminar nunca."); } this.error = e; this.it = null; this.pines.forEach((q) => { this.callar(q); }); }
    get viva() { const { p, b } = this; return Boolean(p.e5 && !b.sucio && p.m && p.m.v > this.d.volt * 0.55 && (!p.c.corre || p.c.corre(p, b))); }
    // Ejecuta hasta el instante «hasta», en segundos
    correr(hasta) {
      if (!this.it) return; if (this.viva !== this.encendida) { this.encendida = this.viva; if (this.viva) { this.reiniciar(); if (!this.it) return; } else this.pines.forEach((q) => { q.modo = 0; this.callar(q); this.aplicar(q); }); } const { R } = this; if (!this.encendida) { R.t = hasta * 1e6; return; }
      if (this.relojes && (this.velozDe !== this.b.version || this.velozM !== this.b.marca)) { this.velozDe = this.b.version; this.velozM = this.b.marca; this.relojes(); }
      R.h = this.tope = hasta * 1e6; try { this.atender(); let k = 0; const H = R.h; for (;;) { let q = null; if (this.permite) for (const x of this.periodicas) if (!q || x.t < q.t) q = x; const tq = q ? Math.max(q.t, this.finISR) : Infinity; if (tq < H && tq <= R.t) this.servir(q, tq); else if (R.t < H) { R.h = Math.min(H, tq); this.it.next(); R.h = H; } else break; if (++k > 2e6) break; } } catch (e) { this.caer(e); }
    }

    /* Interrupciones: se anotan cuando cambia el pin y se atienden apenas el programa lo permite */

    vigilar(b) { this.vigila.forEach((v, n) => { const q = this.pines[n], antes = v.nivel, ahora = this.nivelDe(q); if (ahora === antes) return; v.nivel = ahora; const { modo } = v; if (v.oye) v.oye(ahora, this.b.t); if (v.f && (modo === 1 || (modo === 2 && !ahora) || (modo === 3 && ahora)) && !this.cola.some((c) => c.f === v.f)) this.cola.push({ f: v.f }); }); }
    atender() { const { R, b } = this; if (!this.permite || this.enISR) return; while (this.cola.length) { const { f } = this.cola.shift(), antes = R.t, ini = Math.min(R.t, Math.max(b.t * 1e6, this.t0)); this.enISR = true; R.t = ini; const h = R.h; R.h = Infinity; const g = f(); if (g && g.next) { let k = 0; while (!g.next().done && k++ < 1e5); } R.h = h; this.enISR = false; R.t = antes + (R.t - ini) + 3; } }

    // Pide una interrupción desde afuera del reloj, como la captura
    pide(k, antes) { const f = this.programa.isr[k]; if (!f) { this.avisar(`Está encendida la interrupción ${k}, y falta su función ISR(${k}). Una placa real se reinicia.`); return; } this.cola.push({ f: () => { antes(); return f(); } }); }
    // Si hay una captura en curso, el circuito no pasa de largo por un desborde: el orden entre los dos importa
    get corte() { const w = this.vigila.get(8); if (!w || !w.reg) return Infinity; const o = this.periodicas.find((q) => q.k === "TIMER1_OVF_vect"), t = o ? o.t / 1e6 : Infinity; return t > this.b.t + 1e-7 ? t : Infinity; }
    // Una vuelta de la interrupción del temporizador. Al programa le roba ese tiempo, salvo que esté esperando en delay(). Si la
    // función demora más que el período, las que faltaron se pierden, como en el AVR
    servir(q, ini) { const { R } = this, f = this.programa.isr[q.k]; if (!f) { this.avisar(`Está encendida la interrupción ${q.k}, y falta su función ISR(${q.k}). Una placa real se reinicia.`); this.periodicas = []; return; } const antes = R.t; if (q.antes) q.antes(q.t); q.t += q.T; R.t = ini; this.interrumpe(f); const fin = (this.finISR = R.t + 2.6); if (q.t + q.T < fin) { const n = Math.floor((fin - q.t) / q.T); q.t += n * q.T; q.perdidas += n; } R.t = R.espera ? Math.max(antes, fin) : antes + (fin - ini); }
    // Algo de afuera interrumpe al programa y espera a que termine, como un maestro I2C
    interrumpe(f) { const { R } = this, h = R.h, antes = this.enISR; this.enISR = true; R.h = Infinity; const g = f(); if (g && g.next) { let k = 0; while (!g.next().done && k++ < 1e5); } R.h = h; R.e = true; this.enISR = antes; }

    /* Pines */

    nodo(q) { return this.p.n && this.p.n[this.d.pata(q.n)]; }
    aplicar(q) { const { e } = q; if (!e) return; const sale = q.modo === 1; e.sube.on = sale && Boolean(q.nivel); e.baja.on = sale && !q.nivel; e.pull.on = !sale && (q.modo === 2 || Boolean(q.nivel)); if (e.media) { const r = sale && q.onda && q.onda.rapida; e.media.on = Boolean(r); if (r) { e.media.volt = r.trabajo * this.d.volt; e.sube.on = e.baja.on = false; } } this.b.pendiente = true; }
    poner(q, v) { v = v ? 1 : 0; if (q.nivel === v) return; q.nivel = v; this.aplicar(q); }
    // Lleva el circuito hasta t. Si hay interrupciones, por tramos cortos: se atienden aunque el programa esté ocupado en algo largo
    lleva(t) { const { b } = this; if (!this.vigila.size || this.enISR || t - b.t < 2e-4) { b.fisica(t); if (this.cola.length) this.atender(); return; } while (b.t < t - 1e-9) { b.fisica(Math.min(t, b.t + 2e-4)); if (this.cola.length) this.atender(); } }
    // El circuito se pone al día solo si algo puede haber cambiado
    alDia() { const { b, R } = this, t = (b.micros.length > 1 ? Math.min(R.t, this.tope || 0) : R.t) / 1e6; if (t > b.t && !b.reposo(t)) this.lleva(t); if (b.sucio || b.pendiente) b.fisica(b.t); }
    // Antes de escribir, el circuito avanza hasta el instante del programa: el cambio ocurre justo ahí
    // Con varias placas, ninguna empuja el circuito más allá de su turno: las otras aún no llegan a ese instante
    ahora() { const { b, R } = this, t = (b.micros.length > 1 ? Math.min(R.t, this.tope || 0) : R.t) / 1e6; if (t > b.t) this.lleva(t); else if (b.sucio || b.pendiente) b.fisica(b.t); if (this.cola.length) this.atender(); }
    nivelDe(q) { const { b, p } = this, k = this.nodo(q); if (k === undefined) return q.modo === 1 ? q.nivel : q.modo === 2 ? 1 : (Math.sin(b.t * 377 + q.n) > 0.3 ? 1 : 0); const x = b.C.x, g = x[p.n.GND], v = x[k] - g, a = x[p.n["5V"] ?? p.n["3V3"]] - g; if (q.modo !== 1 && !(q.e && q.e.pull.on) && b.alAire(k)) { q.lee = Math.sin(b.t * 377 + q.n) + Math.sin(b.t * 91) > 0.4 ? 1 : 0; q.aire = true; return q.lee; } q.aire = false; if (v > a * 0.6) q.lee = 1; else if (v < a * 0.3) q.lee = 0; return q.lee; }
    callar(q) { if (q.onda) { const r = q.onda.rapida; q.onda.viva = false; q.onda = null; if (r) this.aplicar(q); } }
    // Señal periódica en un pin: PWM, tono o pulsos de servo. Vale para todo lo que el hardware genera solo. cuando dura no es null, se apaga
    onda(q, periodo, alto, { fin = null, ya = false } = {}) {
      // Sobre 5 kHz no se siguen los flancos: el circuito ve el promedio, y quien los necesita pregunta por b.rapida(punto)
      if (periodo < 2e-4 && !this.b.proyecto.flancos) { const t = Math.max(0, Math.min(1, alto / periodo)); if (q.onda && q.onda.rapida && q.onda.periodo === periodo) { if (Math.abs(q.onda.rapida.trabajo - t) < 1e-9) return; q.onda.rapida.trabajo = t; if (q.e && q.e.media && q.e.media.on) { q.e.media.volt = t * this.d.volt; this.b.pendiente = true; } return; } this.callar(q); q.onda = { viva: true, periodo, alto, fin: null, rapida: { f: 1 / periodo, trabajo: t } }; this.aplicar(q); return; }
      if (q.onda && !q.onda.rapida && ya === q.onda.ya && fin === null && q.onda.fin === null) { q.onda.alto = alto; q.onda.periodo = periodo; return; } // cambia sin cortar: vale desde el próximo ciclo
       this.callar(q); const { b } = this, o = (q.onda = { viva: true, periodo, alto, fin, ya }), ini = Math.max(this.R.t / 1e6, b.t); let t = ya ? ini : periodo * Math.floor(ini / periodo); // el PWM va al compás del temporizador; un tono parte de inmediato
      const sube = () => { if (!o.viva) return; if (fin !== null && b.t >= fin - 1e-9) { this.callar(q); this.poner(q, 0); return; } const a = o.alto; if (a > 0) this.poner(q, 1); if (a < o.periodo) b.en(t + a, () => { if (o.viva) this.poner(q, 0); }); t += o.periodo; b.en(t, sube); }; const pasado = ini - t; if (alto > 0 && pasado < alto) { this.poner(q, 1); b.en(t + alto, () => { if (o.viva) this.poner(q, 0); }); } else this.poner(q, 0); t += periodo; b.en(t, sube);
    }

    /* Buses: qué hay conectado de verdad en esas líneas. Un módulo responde si comparte las líneas y tiene alimentación */

    red(pata) { return this.b.red(this.b.dePata(this.p, pata)); }
    comparte(p, pata, pin) { return this.b.red(this.b.dePata(p, pata)) === this.red(typeof pin === "number" ? this.d.pata(pin) : pin); }
    // Qué módulo está de verdad en esas líneas. Los cables se revisan una vez por montaje; la alimentación, siempre
    modulo(tipo, lineas) { const { b, R } = this; R.e = true; if (b.sucio || b.pendiente || R.t / 1e6 - b.t > 1e-3) this.alDia(); if (this.hallados === undefined || this.halladosDe !== b.version) { this.hallados = new Map(); this.halladosDe = b.version; } const k = tipo + Object.values(lineas).join(); let l = this.hallados.get(k); if (!l) { l = b.puestas.filter((p) => p.tipo === tipo).map((p) => { const por = []; return Object.entries(lineas).every(([c, n]) => { if (n < 0 || this.comparte(p, c, n)) return true; const a = this.adaptador(p, c, n); if (a) por.push(a); return Boolean(a); }) ? { p, por } : null; }).filter(Boolean); this.hallados.set(k, l); } const q = l.find(({ p, por }) => !p.dano && p.c.viva(p) && por.every((a) => a.c.viva(a))); return q ? q.p : null; }
    // La línea puede pasar por un adaptador de nivel: un canal une su lado de 5 V con el de 3,3 V
    adaptador(p, pata, pin) { const { b } = this, x = this.red(this.d.pata(pin)), y = b.red(b.dePata(p, pata)); return b.puestas.find((a) => a.tipo === "nivel" && [1, 2, 3, 4].some((k) => { const h = b.red(`${a.id}.H${k}`), l = b.red(`${a.id}.L${k}`); return (h === x && l === y) || (h === y && l === x); })) || null; }
    // ¿Comparte el bus con otra placa? Necesita las dos líneas, la tierra y resistencias que lo suban a tiempo
    bus(o) { const { b, d } = this, red = (m, k) => b.red(b.dePata(m.p, k)); this.i2cLento = false; if (red(this, d.i2c[0]) !== red(o, o.d.i2c[0]) || red(this, d.i2c[1]) !== red(o, o.d.i2c[1]) || red(this, "GND") !== red(o, "GND")) return false; if (b.pendiente) b.fisica(b.t); const n = d.i2c.map((k) => this.p.n[k]); if (n.some((k) => k === undefined || b.C.impedancia(k) > 8e3 || b.C.x[k] - b.C.x[this.p.n.GND] < d.volt * 0.6)) { this.i2cLento = true; return false; } return true; }
    i2c(dir) { return this.i2cs(dir)[0] || null; }
    // Todos los que contestan a esa dirección. Los cables se revisan una vez por montaje
    i2cs(dir) { const { b, d } = this; this.R.e = true; this.alDia(); if (this.enBusDe !== b.version) { this.enBusDe = b.version; this.enBus = b.puestas.filter((p) => p.c.i2c && p !== this.p && this.comparte(p, "SDA", d.i2c[0]) && this.comparte(p, "SCL", d.i2c[1])); } return this.enBus.filter((p) => !p.dano && p.c.i2c.dir(p) === dir && p.c.viva(p)); }

    // Una lectura del conversor. Un micrófono cambia sin parar: se le pregunta su valor en ese mismo instante
    muestra(n, t = this.R.t) { const { b, d, p, R } = this, q = this.pines[n]; const k = this.nodo(q), N = 2 ** d.bits, x = b.C.x; let v = 0; const viva = b.senales && k !== undefined && b.senales.find((s) => s.n.OUT === k); const onda = b.hayOndas && k !== undefined && b.veloz(b.dePata(p, d.pata(n))); if (onda && onda.v) v = onda.v(t / 1e6); else if (viva) v = viva.c.senal(viva, b, R.t / 1e6); else if (k === undefined || b.alAire(k)) v = this.referencia * (0.3 + 0.12 * Math.sin(b.t * 314 + n) + 0.08 * this.ruido()); else v = x[k] - x[p.n.GND]; const ref = this.referencia === d.volt ? x[p.n["5V"]] - x[p.n.GND] : this.referencia, cuenta = Math.floor((v / ref) * N + (v <= 0.002 || v >= ref ? 0 : Math.round(this.ruido() * 1.2))); return Math.max(0, Math.min(N - 1, cuenta)); }

    /* Lo que el sketch puede llamar */

    hardware() {
      const m = this, { R, d, b } = this, pin = (n) => { const q = m.pines[n]; if (!q) throw new ErrorSketch(0, `El pin ${n} no existe en esta placa.`, "En el Uno van de 0 a 13, y de A0 a A5."); return q; }, H = { r: {}, o: {}, m };
      const costo = (us) => { R.t += d.chip === "ESP32" ? us / 20 : us; };
      Object.assign(H, {
        pinMode(n, modo) { R.e = true; const q = pin(n); costo(4); m.ahora(); m.callar(q); q.modo = modo; if (modo === 0) q.nivel = 0; if (modo === 2) q.nivel = 0; m.aplicar(q); if (m.aplicaTimer && (n === 9 || n === 10) && m.reg.TCCR1A > 15) m.aplicaTimer(); },
        digitalWrite(n, v) { const q = pin(n); costo(3.4); if (!q.onda && q.nivel === (v ? 1 : 0)) return; R.e = true; m.ahora(); m.callar(q); if (q.modo === 0 && v && (q.sinModo = (q.sinModo || 0) + 1) > 1) m.avisar(`Al pin ${d.pata(n)} le falta pinMode(${d.pata(n)}, OUTPUT). Sin eso apenas entrega corriente.`); m.poner(q, v); }, digitalRead(n) { const q = pin(n); costo(3.6); m.alDia(); return m.nivelDe(q); },
        analogRead(n) { R.e = true; if (n < 14 && d.analogicos[n] === undefined) n += d.a0 || 14; const q = pin(n); if (d.analogicos[n] === undefined) return 0; m.alDia(); costo(m.reg ? 8 + (13 * Math.max(2, 1 << (m.reg.ADCSRA & 7))) / 16 : 112); return m.muestra(n); },
        analogReference(v) { m.referencia = v === 3 ? 1.1 : d.volt; }, analogWrite(n, v) { R.e = true; const q = pin(n); costo(8); v = Math.max(0, Math.min(255, v)); m.ahora(); if (q.modo !== 1) { q.modo = 1; m.aplicar(q); } const f = d.pwm[n]; if (!f || (m.tono && (n === 3 || n === 11))) { m.avisar(`El pin ${d.pata(n)} no tiene PWM: analogWrite() solo entrega 0 o ${d.volt} V, con el corte en 128. Los que sí tienen llevan ~: ${Object.keys(d.pwm).join(", ")}.`); m.callar(q); m.poner(q, v >= 128); return; } if (v === 0 || v === 255) { m.callar(q); m.poner(q, v); return; } const T = 1 / f; m.onda(q, T, (T * (f > 900 ? (v + 1) / 256 : v / 255))); },
        *delay(ms) { R.t += ms * 1000; R.espera = true; while (R.t >= R.h) { yield; if (R.t < R.h) break; } R.espera = false; }, *delayMicroseconds(us) { R.t += us; if (R.t >= R.h) yield; }, *yield() { if (R.t >= R.h) yield; }, millis: () => Math.floor(((R.t - m.t0) / 1000) * (1 + (m.p.o.deriva || 0)) + m.saltoMs) >>> 0, micros: () => (R.e = true, ((Math.floor(((R.t - m.t0) * (1 + (m.p.o.deriva || 0))) / 4) * 4) + m.saltoMs * 1000) >>> 0),
        random(a, z) { R.e = true; if (z === undefined) { z = a; a = 0; } if (z <= a) return a; m.azar = Math.trunc((m.azar * 16807) % 2147483647); return a + (m.azar % (z - a)); }, randomSeed(s) { if (s) m.azar = (s >>> 0) % 2147483647 || 1; },
        tone(n, f, dur = 0) { R.e = true; const q = pin(n); costo(12); const T = d.chip === "ATmega328P" ? 1 / tonoReal(Math.max(1, f)) : 1 / f; if (m.tono === q && q.onda && q.onda.viva && !dur && q.onda.fin === null) { if (q.onda.periodo === T) return; if (f >= 31) { m.ahora(); m.onda(q, T, T / 2, { ya: true }); return; } } m.ahora(); if (q.modo !== 1) { q.modo = 1; m.aplicar(q); } if (m.tono && m.tono !== q) { m.avisar("tone() usa un solo temporizador: no puede sonar en dos pines a la vez."); return; } if (f < 31) { H.noTone(n); return; } m.tono = q; m.callar(q); m.onda(q, T, T / 2, { ya: true, fin: dur ? R.t / 1e6 + dur / 1000 : null }); if (dur) b.en(R.t / 1e6 + dur / 1000, () => { if (m.tono === q && (!q.onda || !q.onda.viva)) m.tono = null; }); }, noTone(n) { const q = pin(n); m.ahora(); m.callar(q); m.poner(q, 0); m.tono = null; },
        shiftOut(dato, reloj, orden, v) { for (let i = 0; i < 8; i++) { H.digitalWrite(dato, (v >> (orden ? 7 - i : i)) & 1); H.digitalWrite(reloj, 1); H.digitalWrite(reloj, 0); } }, shiftIn(dato, reloj, orden) { let v = 0; for (let i = 0; i < 8; i++) { H.digitalWrite(reloj, 1); v |= H.digitalRead(dato) << (orden ? 7 - i : i); H.digitalWrite(reloj, 0); } return v; },
        // Espera un pulso entero en el pin y devuelve cuánto duró, o 0 si no llegó a tiempo
        *pulseIn(n, v, plazo = 1e6) { const q = pin(n), fin = R.t + plazo, hasta = function* (nivel) { for (;;) { m.alDia(); if (m.nivelDe(q) === nivel) return true; if (R.t >= fin) return false; const e = b.proximo * 1e6; R.t = b.C.reactivos.length && !b.C.quieto ? R.t + (b.finos ? 1.3 : 4) : Math.min(fin, Math.max(R.t + 1, Math.min(e, R.h))); if (R.t >= R.h) yield; } }; if (!(yield* hasta(v ? 0 : 1))) return 0; if (!(yield* hasta(v ? 1 : 0))) return 0; const t = R.t; if (!(yield* hasta(v ? 0 : 1))) return 0; return Math.max(1, Math.round(R.t - t)); },
        digitalPinToInterrupt: (n) => (d.interrupcion[n] === undefined ? -1 : d.interrupcion[n]), attachInterrupt(k, f, modo) { const n = Object.keys(d.interrupcion).find((q) => d.interrupcion[q] === k); if (n === undefined) { m.avisar(`attachInterrupt() solo sirve en los pines ${Object.keys(d.interrupcion).join(" y ")}. Usa digitalPinToInterrupt(pin).`); return; } m.alDia(); m.vigila.set(Number(n), { f, modo, nivel: m.nivelDe(m.pines[n]) }); }, detachInterrupt(k) { m.vigila.delete(Number(Object.keys(d.interrupcion).find((q) => d.interrupcion[q] === k))); }, interrupts() { m.permite = true; m.atender(); }, noInterrupts() { m.permite = false; },
        crea(clase, a) { const lib = LIB().find((q) => q.clases && q.clases[clase]), o = lib.hace[clase](m, ...a); m.objetos.push(o); return o; }, *invoca(f, a) { const g = f(...a); if (g && g.next) yield* g; },
      }); H.sei = H.interrupts; H.cli = H.noInterrupts; if (d.chip === "ATmega328P") registros(m, H); H.o.Serial = m.serie = new Puerto(m); LIB().forEach((q) => { if (q.instala) q.instala(H, m); }); return H;
    }
    ruido() { this.semilla = (this.semilla * 48271) % 2147483647; const a = this.semilla / 2147483647; this.semilla = (this.semilla * 48271) % 2147483647; return a - this.semilla / 2147483647; } // triangular, de −1 a 1
    ver(nombre) { return this.programa && this.programa.ver[nombre] ? this.programa.ver[nombre]() : undefined; }
  }

    // Puerto serie por programa, en dos pines cualquiera. Mientras manda no puede escuchar
  class PuertoSuave extends Puerto {
    constructor(m, rx, tx) { super(m); this.rx = rx; this.tx = tx; }
    enchufar() { const { m } = this, a = m.pines[this.tx], z = m.pines[this.rx]; m.ahora(); a.modo = 1; a.nivel = 1; m.aplicar(a); z.modo = 2; z.nivel = 0; m.aplicar(z); this.listen(); }
    listen() { const { m } = this; m.oidos.forEach((o) => { if (o.suave) o.mudo = true; }); if (!this.oido) { const yo = this; this.oido = { suave: true, nivel: () => m.nivelDe(m.pines[this.rx]), get us() { return yo.us / 10; }, recibe: (c) => this.llega(c), sordo: () => !this.baud || this.oido.mudo || this.b.t * 1e6 < this.libre }; m.oidos.push(this.oido); } this.oido.mudo = false; return true; } isListening() { return Boolean(this.oido && !this.oido.mudo); } overflow() { const v = Boolean(this.lleno); this.lleno = false; return v; }
    *print(t) { const { m, b } = this, { R } = m, n = t.length; R.e = true; if (!this.baud || !n) return n; const { t0 } = m, ini = R.t; this.libre = ini + n * this.us; b.habla((v) => { if (m.t0 === t0) m.poner(m.pines[this.tx], v); }, this.bytes(t), this.us / 10, ini / 1e6); R.t = this.libre; while (R.t >= R.h) { yield; if (R.t < R.h) break; } return n; }
    *write(v, n) { if (typeof v === "string") return yield* this.print(v); if (v && v.buffer) return yield* this.print(String.fromCharCode(...v.subarray(0, n || v.length))); return yield* this.print(String.fromCharCode(v & 255)); }
  }

  return { tonoReal, Micro, Puerto, PuertoSuave, MODELOS, SERIE };
})();
if (typeof module !== "undefined") module.exports = PlacaArduino;
