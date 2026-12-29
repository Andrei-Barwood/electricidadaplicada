/* Catálogo de partes del laboratorio de electrónica: patas, huella en la protoboard, modelo eléctrico, daño y mandos.
   No dibuja: eso lo hacen dibujos-electronica.js en 2D y electronica3d.js en 3D.

   Cada tipo tiene:
     nombre(o)      texto que ve la persona; o son las opciones de la parte (valor, color)
     patas          nombres de sus patas, en orden
     flexible       [mínimo, máximo] de columnas entre sus dos patas, si son alambres que se doblan
     huella         [[dx, dy]] de cada pata respecto de la primera, en pasos de 2,54 mm (y hacia abajo), si es rígida
     mesa           [ancho, alto] y bornes [[x, y]], si va fuera de la protoboard
     armar(p,n,C,b) crea sus elementos en el circuito C; n[pata] es el número de nodo; p.s guarda lo que sobrevive a un cambio
     tras(p,dt,b)   después de cada paso: mide en p.m, calienta y daña
     evaluar(p,b)   partes lógicas: revisa sus entradas y devuelve true si cambió una salida
     cruce(p)       fracción del paso en que una entrada cruzó su umbral
     ajustar(p,b)   aplica un cambio de mando sin rearmar el circuito
     mando          qué mueve la persona; valores(o): alternativas que se pueden elegir; lecturas(p): qué se mide */
const PartesElectronica = (() => {
  "use strict";
  const { zona } = typeof require === "function" ? require("./calculo-circuito.js") : CalculoCircuito;

  /* ---------- Cifras ---------- */

  const PREF = [[1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"]];
  function cifra(v, unidad, digitos = 3) {
    const a = Math.abs(v); if (!Number.isFinite(v)) return "—"; if (a < 1e-12) return `0 ${unidad}`;
    const [k, p] = PREF.find(([q]) => a >= q * 0.9995) || PREF[PREF.length - 1], x = v / k, d = Math.max(0, digitos - 1 - Math.floor(Math.log10(Math.abs(x)) + 1e-9));
    return `${x.toLocaleString("es-CL", { maximumFractionDigits: d })} ${p}${unidad}`;
  }
  // «la resistencia», «el LED»: para armar frases con el nombre de una parte
  const conArticulo = (n) => `${/^(resistencia|fuente|pantalla|lámpara|bomba|batería|matriz|tarjeta|sonda|LDR|bobina|placa|tira|celda|antena|pinza|carga|perilla|compuerta)/.test(n) ? "la" : "el"} ${n}`;
  const volts = (v) => `${(Math.abs(v) < 0.005 ? 0 : v).toLocaleString("es-CL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} V`;
  const amps = (i) => (Math.abs(i) < 5e-8 ? "0 mA" : cifra(i, "A"));

  /* ---------- Resistencias: código de colores ---------- */

  const COLOR_BANDA = ["#1a1a1a", "#7a4a25", "#d8362a", "#e8862a", "#e8c92a", "#3e9b4f", "#3a62c4", "#8a4fb0", "#8a8f98", "#f4f4f0"], NOMBRE_BANDA = ["negro", "café", "rojo", "naranjo", "amarillo", "verde", "azul", "violeta", "gris", "blanco"];
  // Dos cifras, multiplicador y tolerancia. El dorado es 5 %; en el multiplicador, 0,1.
  function bandas(ohm) { let e = Math.floor(Math.log10(ohm)) - 1, m = Math.round(ohm / 10 ** e); if (m >= 100) { m = Math.round(m / 10); e++; } return [Math.floor(m / 10), m % 10, e, "oro"]; }
  const colorBanda = (b) => (b === "oro" || b === -1 ? "#c9a227" : b === -2 ? "#b8bcc4" : COLOR_BANDA[b]), nombreBanda = (b) => (b === "oro" || b === -1 ? "dorado" : b === -2 ? "plateado" : NOMBRE_BANDA[b]);

  // Condensadores: 104 son 10 seguido de 4 ceros, en picofaradios
  function codigoCeramico(f) { const p = Math.round(f * 1e12); if (p < 100) return String(p); const e = Math.floor(Math.log10(p)) - 1; return `${Math.round(p / 10 ** e)}${e}`; }

  /* ---------- LEDs ---------- */

  // Caída a 14 mA, tono apagado, tono encendido
  const LEDS = { rojo: [1.9, "#8c1f16", "#ff3b25"], amarillo: [2.0, "#8a6a10", "#ffcf2e"], verde: [2.1, "#1f6b2c", "#4dff6a"], azul: [3.1, "#1c2f7a", "#3f7bff"], blanco: [3.1, "#b9bec8", "#f6f9ff"] };
  const NV = 2 * 0.02585, RS_LED = 5, I_LED = 0.0141, curvaLed = (vf) => ({ is: I_LED / Math.exp((vf - I_LED * RS_LED) / NV), n: 2, rs: RS_LED });
  const LED_MAX = 0.03;

  /* ---------- Letras de 5 x 7 puntos, para las pantallas ---------- */

  // Una letra son cinco columnas, con el bit 0 arriba. Del espacio a la tilde de la ñ, en el orden de ASCII
  const LETRAS = "000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500005030000001C2241000041221C002A1C7F1C2A08083E080800503000000808080808006060000020100804023E5149453E00427F400072494949462141494D331814127F1027454545393C4A49493141211109073649494936464949291E0000140000004034000000081422411414141414004122140802015909063E415D594E7C1211127C7F494949363E414141227F4141413E7F494949417F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43007F4141410204081020004141417F04020102044040404040000307080020545478407F284444383844444428384444287F385454541800087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C440008364100000077000000413608000201020402", OTRAS = { "°": [0, 6, 9, 9, 6], "ñ": [0x7c, 0x0a, 5, 6, 0x79], "Ñ": [0x7e, 9, 0x12, 0x21, 0x7e], "á": [0x20, 0x54, 0x56, 0x79, 0x40], "é": [0x38, 0x54, 0x56, 0x55, 0x18], "í": [0, 0x44, 0x7e, 0x41, 0], "ó": [0x38, 0x44, 0x46, 0x45, 0x38], "ú": [0x3c, 0x40, 0x42, 0x21, 0x7c], "¿": [0x30, 0x48, 0x4d, 0x40, 0x20], "¡": [0, 0, 0x7d, 0, 0], "█": [127, 127, 127, 127, 127] };
  const letra = (c) => { if (OTRAS[c]) return OTRAS[c]; const k = c.charCodeAt(0) - 32; if (k < 0 || k > 94) return [0, 0, 0, 0, 0]; return [0, 1, 2, 3, 4].map((i) => parseInt(LETRAS.substr(k * 10 + i * 2, 2), 16)); };

  /* ---------- Ayudas ---------- */

  const suave = (viejo, nuevo, dt, tau) => nuevo + (viejo - nuevo) * Math.exp(-dt / tau);
  // Se calienta mientras se pasa del máximo y se enfría si no. Al llegar a 1, se daña. El texto se arma solo entonces
  function castigo(p, exceso, dt, tau, dano) { const s = p.s; s.calor = Math.max(0, (s.calor || 0) + (exceso > 1 ? ((exceso * exceso - 1) * dt) / tau : -dt / 2)); if (s.calor >= 1 && !p.dano) { p.dano = dano(); return true; } return false; }

  // Salida lógica CMOS: un interruptor hacia la alimentación y otro hacia tierra
  function salida(C, nodo, vcc, gnd, ron = 50) { return { sube: C.S(vcc, nodo, false, ron), baja: C.S(nodo, gnd, false, ron), nivel: null }; }
  function poner(q, nivel) { if (q.nivel === nivel) return false; q.nivel = nivel; q.sube.on = nivel === 1; q.baja.on = nivel === 0; return true; }
  // Lee una entrada respecto de su tierra. Al aire, la lectura baila.
  function leer(b, nodo, gnd, vcc) {
    const { C } = b, v = C.x[nodo] - C.x[gnd], flota = b.alAire(nodo); if (flota) b.aire = true; if (flota) return { v, flota, nivel: Math.sin(b.t * 377 + nodo * 1.7) + Math.sin(b.t * 91) > 0.4 ? 1 : 0 };
    return { v, flota, nivel: v > (C.x[vcc] - C.x[gnd]) / 2 ? 1 : 0 };
  }

  // ¿Esa pata está unida a algo más que a sí misma?
  const conectada = (b, p, pata) => { const r = b.red(b.dePata(p, pata)); return b.puestas.some((q) => q.c.patas.some((k) => (q !== p || k !== String(pata)) && b.red(b.dePata(q, k)) === r)); };
  // Par RS-485 corto, sin línea de transmisión: cada equipo oye al que empuja, y al revés si le cruzaron A con B. En reposo se lee un 1
  function bus485(b) { const l = b.puestas.filter((q) => q.c.rs485), red = (q, k) => b.red(b.dePata(q, k)); l.forEach((q) => { const a = red(q, "A"), z = red(q, "B"); let v = 0, n = 0, lejos = false; l.forEach((x) => { if (!x.s.manda) return; if (red(x, "GND") !== red(q, "GND")) lejos = true; const s = red(x, "A") === a && red(x, "B") === z ? 1 : red(x, "A") === z && red(x, "B") === a ? -1 : 0; if (s) { v += s * x.s.manda; n++; } }); const ro = n ? (lejos ? (Math.sin(b.t * 91731) > 0 ? 1 : 0) : v > 0 ? 1 : v < 0 ? 0 : 1) : 1; /* sin tierra común no hay referencia, y se lee cualquier cosa */ if (ro !== q.s.ro) { q.s.ro = ro; b.cambio(); } }); }
  const Solar = () => (typeof CalculoSolar !== "undefined" ? CalculoSolar : require("./calculo-solar.js"));
  const Cripto80 = () => (typeof CriptoElectronica !== "undefined" ? CriptoElectronica : require("./cripto-electronica.js"));
  const RedLab = () => (typeof RedElectronica !== "undefined" ? RedElectronica : require("./red-electronica.js"));
  // SHA-1 y HMAC para comprobar lo que calcula la placa con su propio programa
  function sha1(d) {
    const n = d.length, m = new Uint8Array(((n + 8) >> 6) * 64 + 64), v = new DataView(m.buffer), w = new Uint32Array(80), h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0], g = (x, k) => (x << k) | (x >>> (32 - k)); m.set(d); m[n] = 0x80; v.setUint32(m.length - 4, n * 8);
    for (let b = 0; b < m.length; b += 64) { for (let i = 0; i < 80; i++) w[i] = i < 16 ? v.getUint32(b + i * 4) : g(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1); let [a, B, c, e, f] = h; for (let i = 0; i < 80; i++) { const [q, k] = i < 20 ? [(B & c) | (~B & e), 0x5a827999] : i < 40 ? [B ^ c ^ e, 0x6ed9eba1] : i < 60 ? [(B & c) | (B & e) | (c & e), 0x8f1bbcdc] : [B ^ c ^ e, 0xca62c1d6], t = (g(a, 5) + q + f + k + w[i]) | 0; f = e; e = c; c = g(B, 30); B = a; a = t; } [a, B, c, e, f].forEach((x, i) => { h[i] = (h[i] + x) | 0; }); }
    const r = new Uint8Array(20), z = new DataView(r.buffer); h.forEach((x, i) => z.setUint32(i * 4, x >>> 0)); return r;
  }
  const hmac1 = (k, t) => { const q = new Uint8Array(64); q.set(k.length > 64 ? sha1(k) : k); const pega = (x, y) => { const r = new Uint8Array(64 + y.length); q.forEach((v, i) => { r[i] = v ^ x; }); r.set(y, 64); return r; }; return sha1(pega(0x5c, sha1(pega(0x36, t)))); };
  const base32 = (t) => { const r = []; let v = 0, n = 0; for (const c of t.replace(/[= ]/g, "")) { v = (v << 5) | "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c); n += 5; if (n >= 8) { n -= 8; r.push((v >> n) & 255); } } return Uint8Array.from(r); };
  function totp(k, paso, cifras = 6) { const t = new Uint8Array(8); new DataView(t.buffer).setUint32(4, paso); const h = hmac1(k, t), i = h[19] & 15; return String(((((h[i] & 127) << 24) | (h[i + 1] << 16) | (h[i + 2] << 8) | h[i + 3]) >>> 0) % 10 ** cifras).padStart(cifras, "0"); }
  const hexaDe = (l) => Array.from(l, (x) => x.toString(16).toUpperCase().padStart(2, "0")).join(" ");
  // CRC-16 de Modbus: el byte bajo viaja primero
  function crc16(l) { let c = 0xffff; for (const x of l) { c ^= x; for (let i = 0; i < 8; i++) c = c & 1 ? (c >> 1) ^ 0xa001 : c >> 1; } return c; }
  // Esclavo Modbus RTU: oye el bus, junta bytes hasta un silencio de 3,5 caracteres y contesta si el pedido era para él y venía sano
  const Esclavo = {
    oye(p, b) { const { s, o } = p, us = 1e6 / o.baud; if (!s.oido) { s.bytes = []; s.oido = { nivel: () => s.ro ?? 1, recibe: (c, alto, bien) => { if (!alto || bien === false) s.mala = true; s.bytes.push(c); s.t = b.t; const yo = s.bytes.length, l = s.bytes; b.en(b.t + (3.5 * 11) / o.baud, () => { if (s.bytes === l && l.length === yo) { s.bytes = []; const m = s.mala; s.mala = false; if (!m) this.trama(p, b, l); } }); }, sordo: () => Boolean(s.manda) || p.o.mudo }; } s.oido.us = us; s.oido.par = o.par || 0; b.oye(s.oido); },
    trama(p, b, l) { if (l.length < 4 || l[0] !== p.o.dir) return; const c = crc16(l.slice(0, -2)); if (l[l.length - 2] !== (c & 255) || l[l.length - 1] !== c >> 8) return; const r = this.atiende(p, b, l.slice(1, -2)); this.contesta(p, b, [p.o.dir, ...r]); },
    // Devuelve función y datos, o la excepción: 1 función que no existe, 2 registro que no existe, 3 valor que no se admite
    atiende(p, b, d) { const [f] = d, dos = (i) => (d[i] << 8) | d[i + 1], mal = (c) => [f | 0x80, c], r = p.c.registros(p, b); if (f === 3 || f === 4) { const a = dos(1), n = dos(3), m = f === 3 ? r.fijos : r.medidas, x = []; if (n < 1 || n > 125) return mal(3); for (let i = 0; i < n; i++) { const v = m.get(a + i); if (v === undefined) return mal(2); x.push(v >> 8, v & 255); } return [f, x.length, ...x]; } if (f === 6) { const a = dos(1), v = dos(3); if (!r.fijos.has(a)) return mal(2); if (p.c.escribeReg(p, b, a, v) === false) return mal(3); return [f, ...d.slice(1, 5)]; } return mal(1); },
    contesta(p, b, l) { const { s, o } = p, c = crc16(l), t = [...l, c & 255, c >> 8], t0 = b.t + 0.02, di = (v) => { s.manda = v; bus485(b); b.cambio(); }; b.en(t0 - 1e-4, () => di(1)); const fin = b.habla((v) => di(v ? 1 : -1), t, 1e6 / o.baud, t0, o.par || 0); b.en(fin + 1e-5, () => di(0)); s.dicho = t; },
  };
  const F32 = new DataView(new ArrayBuffer(4)), enDos = (v) => { F32.setFloat32(0, v); return [F32.getUint16(0), F32.getUint16(2)]; };
  // Familia 74HC de compuertas: patas [entradas..., salida] de cada una y su función. Alimentación en 14 y tierra en 7
  const NAND = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]], HC = {
    "74HC00": ["NAND", NAND, (a, b) => 1 - (a & b)], "74HC02": ["NOR", [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]], (a, b) => 1 - (a | b)], "74HC04": ["inversor", [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]], (a) => 1 - a],
    "74HC08": ["AND", NAND, (a, b) => a & b], "74HC14": ["inversor Schmitt", [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]], (a) => 1 - a], "74HC32": ["OR", NAND, (a, b) => a | b], "74HC86": ["XOR", NAND, (a, b) => a ^ b],
  };

  const n0Rapido = (n) => n === 9 || n === 10 || n === 3 || n === 11; // pines que pueden llevar PWM rápido por registros

  // Los pines de un microcontrolador: dos interruptores para la salida y su resistencia interna hacia arriba
  function pinesDe(p, n, C, v, g) { const m = p.micro, r = m.d.ron; m.pines.forEach((q) => { const k = n[m.d.pata(q.n)]; if (k === undefined) { q.e = null; return; } q.e = { sube: C.S(v, k, false, r), baja: C.S(k, g, false, r), pull: C.S(v, k, false, 36e3), fuga: C.R(k, g, 1e10), media: null, abajo: m.d.sirven ? C.S(k, g, false, 45e3) : null }; if (n0Rapido(q.n)) { q.e.media = C.V(k, g, 0, 25); q.e.media.on = false; } if (p.s.rotos[q.n]) { q.e.sube.ron = q.e.baja.ron = 1e8; q.e.pull.ron = 1e8; } m.aplicar(q); }); }

  function cuidarPines(p, dt, b) { const m = p.micro, { s } = p; for (const o of m.oidos) b.oye(o); for (const q of m.pines) if (q.e) { const i = Math.max(Math.abs(q.e.sube.i), Math.abs(q.e.baja.i)); q.i = suave(q.i || 0, i, dt, 0.02); if (q.i > 0.046 && !s.rotos[q.n]) { q.calor = (q.calor || 0) + dt * (q.i / 0.04) ** 2; if (q.calor > 1.2) { s.rotos[q.n] = q.i; q.e.sube.ron = q.e.baja.ron = 1e8; b.cambio(); } } } }

  /* ---------- Catálogo ---------- */

  const F = (...l) => l.map((x) => (typeof x === "number" ? [x, 0] : x)), DIP = (n) => { const m = n / 2; return Array.from({ length: n }, (_, i) => (i < m ? [i, 0] : [n - 1 - i, -3])); };
  const OHMS = [47, 82, 100, 150, 220, 330, 470, 1e3, 2.2e3, 4.7e3, 10e3, 22e3, 47e3, 100e3, 470e3, 1e6];

  const CATALOGO = {
    fuente: {
      nombre: (o) => `fuente de ${o.volt} V`, patas: ["+", "-"], mesa: { w: 8, h: 6, bornes: [[2.5, 5], [5.5, 5]] },
      armar(p, n, C) { p.s.corte = false; p.e = C.V(n["+"], n["-"], p.o.volt, 0.05); p.ref = n["-"]; p.e.on = !p.o.apagada; },
      tras(p, dt, b) { const i = -p.e.i; p.m = { i, v: p.e.v }; p.s.pico = suave(p.s.pico || 0, i, dt, 0.03); const max = p.o.max || 1; if (p.s.pico > max && !p.s.corte) { p.s.corte = true; p.s.pico = 0; p.e.on = false; b.cambio(); } },
      ajustar(p) { p.e.on = !p.o.apagada && !p.s.corte; },
      mando: { tipo: "llave", clave: "apagada", textos: ["Encendida", "Apagada"] },
      falla: (p) => p.s.corte && { t: "La fuente cortó por cortocircuito.", c: "El positivo llega al negativo sin nada que limite la corriente. Quita el último cable y revisa." },
      lecturas: (p) => [["Entrega", amps(p.m.i)], ["Tensión", volts(p.m.v)]],
    },
    resistencia: {
      nombre: (o) => `resistencia de ${cifra(o.ohm, "Ω")}`, patas: ["1", "2"], flexible: [3, 12], simetrica: true,
      armar(p, n, C) { p.e = C.R(n[1], n[2], p.dano ? 1e9 : p.o.ohm * (1 + (p.o.error || 0))); }, // error: lo que se aparta de su valor, dentro de la tolerancia
      tras(p, dt, b) { const w = p.e.v * p.e.i; p.m = { i: p.e.i, v: p.e.v, w }; p.s.w = suave(p.s.w || 0, w, dt, 0.05); if (castigo(p, p.s.w / 0.5, dt, 1.5, () => ({ t: `La resistencia de ${cifra(p.o.ohm, "Ω")} se quemó.`, c: `Disipaba ${cifra(p.s.w, "W")} y aguanta 1/4 W.` }))) b.rearmar(); },
      valores: () => ["ohm", OHMS, (v) => cifra(v, "Ω")],
      // Una señal rápida pasa a la otra punta. Si ahí hay diodos hacia la alimentación o la tierra, sale recortada
      veloz(p, b, r, busca) { const [x, y] = [1, 2].map((k) => b.red(b.dePata(p, k))), otra = r === x ? y : r === y ? x : null; if (!otra || p.dano) return null; const s = busca(otra); if (!s) return null; const fijo = (q) => { const n = b.nodos.get(q), g = b.micros[0] && b.micros[0].p.n.GND; return n === undefined || g === undefined ? 0 : b.C.x[n] - b.C.x[g]; }; let g1 = 1 / p.o.ohm, g = g1, z = 0; b.puestas.forEach((d) => { if (d === p || d.tipo !== "resistencia" || d.dano) return; const [u, w] = [1, 2].map((k) => b.red(b.dePata(d, k))), o = u === r ? w : w === r ? u : null; if (o) { g += 1 / d.o.ohm; z += fijo(o) / d.o.ohm; } }); const k = g1 / g, c = z / g; let min = c + k * s.min, max = c + k * s.max; b.puestas.forEach((d) => { if (d.tipo !== "diodo" || d.dano) return; const [a, k] = ["A", "K"].map((q) => b.red(b.dePata(d, q))); if (a === r) max = Math.min(max, fijo(k) + 0.6); if (k === r) min = Math.max(min, fijo(a) - 0.6); }); return { ...s, min, max, v: s.v && ((t) => Math.max(min, Math.min(max, c + k * s.v(t)))) }; },
      lecturas: (p) => [["Corriente", amps(Math.abs(p.m.i))], ["Tensión", volts(Math.abs(p.m.v))], ["Potencia", cifra(Math.abs(p.m.w), "W", 2)], ["Bandas", bandas(p.o.ohm).map(nombreBanda).join(", ")]],
    },
    led: {
      nombre: (o) => `LED ${o.color}`, patas: ["A", "K"], textos: { A: "ánodo, la pata larga", K: "cátodo, la pata corta" }, flexible: [1, 5],
      armar(p, n, C) { p.e = p.dano ? C.R(n.A, n.K, 1e9) : C.D(n.A, n.K, curvaLed(LEDS[p.o.color][0])); },
      tras(p, dt, b) {
        const i = p.e.i; p.m = { i, v: p.e.v }; p.s.medio = suave(p.s.medio || 0, Math.max(0, p.dano ? 0 : i), dt, 0.02); if (p.dano) return;
        if (castigo(p, Math.max(p.s.medio / LED_MAX, i / 0.3), dt, 0.8, () => ({ t: `El LED ${p.o.color} se quemó.`, c: `Pasaban ${amps(Math.max(p.s.medio, i))} y su máximo es 30 mA. Le falta resistencia en serie.` }))) b.rearmar();
      },
      // Brillo percibido de 0 a 1
      brillo: (p) => (p.dano ? 0 : Math.min(1, (p.s.medio || 0) / 0.02) ** 0.45 * ((p.s.medio || 0) > 5e-6 ? 1 : 0)),
      falla: (p) => !p.dano && p.m && p.m.v < -1 && { t: `El LED ${p.o.color} está al revés.`, c: "La corriente entra por el ánodo, la pata larga. El cátodo es la corta y va hacia el negativo.", suave: true },
      valores: () => ["color", Object.keys(LEDS), (v) => v],
      lecturas: (p) => [["Corriente", amps(p.m.i)], ["Caída", volts(p.m.v)]],
    },
    potenciometro: {
      nombre: (o) => `potenciómetro de ${cifra(o.ohm, "Ω")}`, patas: ["1", "C", "3"], huella: F(0, 2, 4), marco: [1, 2.4], alto: 1,
      armar(p, n, C) { const k = p.dano ? 1e6 : 1; p.a = C.R(n[1], n.C, 1); p.b = C.R(n.C, n[3], 1); p.k = k; this.ajustar(p); },
      ajustar(p) { const { ohm, pos } = p.o; p.a.ohm = Math.max(1, ohm * pos) * p.k; p.b.ohm = Math.max(1, ohm * (1 - pos)) * p.k; },
      tras(p, dt, b) { const i = Math.max(Math.abs(p.a.i), Math.abs(p.b.i)); p.m = { i, v: p.b.v }; if (castigo(p, i / 0.03, dt, 1.2, () => ({ t: `El ${this.nombre(p.o)} se quemó.`, c: `Por su pista pasaban ${amps(i)}. Cerca de un tope queda muy poca resistencia.` }))) b.rearmar(); },
      porPata: (p) => ({ 1: p.a.i, C: p.b.i - p.a.i, 3: -p.b.i }),
      mando: { tipo: "giro", clave: "pos", min: 0, max: 1, paso: 0.01, dice: (v) => `${Math.round(v * 100)} %` },
      lecturas: (p) => [["Giro", `${Math.round(p.o.pos * 100)} %`], ["De 1 al cursor", cifra(p.a.ohm, "Ω")], ["Del cursor a 3", cifra(p.b.ohm, "Ω")]],
    },
    pulsador: {
      nombre: () => "pulsador", patas: ["1a", "1b", "2a", "2b"], huella: [[0, 0], [0, -3], [2, 0], [2, -3]], marco: [0.8, 0.5], alto: 1,
      // Por dentro, 1a con 1b y 2a con 2b están siempre unidas; el botón junta los dos pares
      armar(p, n, C) { p.x = C.R(n["1a"], n["1b"], 0.05); p.y = C.R(n["2a"], n["2b"], 0.05); p.e = C.S(n["1a"], n["2a"], Boolean(p.o.apretado), 0.05); },
      // Con rebota, el contacto salta varias veces en los primeros milisegundos, como uno de verdad
      ajustar(p, b) {
        const meta = Boolean(p.o.apretado), poner = (v) => { p.e.on = v; b.cambio(); }; poner(meta); if (!p.o.rebota) return; const s = p.s, azar = () => (s.azar = ((s.azar || 4321) * 16807) % 2147483647) / 2147483647, vuelta = (s.vuelta = (s.vuelta || 0) + 1), saltos = (meta ? 1 : 0) + Math.floor(azar() * 3); let t = b.t;
        for (let i = 0; i < saltos; i++) { [!meta, meta].forEach((v) => { t += 1e-4 + azar() * 5e-4; b.en(t, () => { if (s.vuelta === vuelta && p.e) poner(v); }); }); }
      }, tras(p) { p.m = { i: p.e.i, v: p.e.v }; },
      porPata: (p) => ({ "1a": p.x.i + p.e.i, "1b": -p.x.i, "2a": p.y.i - p.e.i, "2b": -p.y.i }),
      falla: (p, b) => b.tira(p.agujeros["1a"]) === b.tira(p.agujeros["2a"]) || b.tira(p.agujeros["1b"]) === b.tira(p.agujeros["2b"]) ? { t: "El pulsador está girado.", c: "Sus dos pares quedaron en las mismas columnas, así que conduce siempre, apretado o no. Gíralo 90° para que las patas crucen el canal del centro." } : null,
      mando: { tipo: "boton", clave: "apretado" }, lecturas: (p) => [["Estado", p.o.apretado ? "apretado" : "suelto"], ["Corriente", amps(Math.abs(p.m.i))]],
    },
    sonda: {
      nombre: () => "sonda lógica", patas: ["punta", "+", "-"], mesa: { w: 9, h: 5, bornes: [[1.5, 4], [5, 4], [7.5, 4]] }, textos: { punta: "punta" },
      armar(p, n, C) { p.r = C.R(n.punta, n["-"], 1e8); p.a = C.R(n["+"], n["-"], 1e5); p.ref = n["-"]; }, porPata: (p) => ({ punta: p.r.i, "+": p.a.i, "-": -p.r.i - p.a.i }),
      evaluar(p, b) { const v = p.a.v, q = leer(b, p.n.punta, p.n["-"], p.n["+"]); p.s.lee = v < 2 ? "" : q.flota ? "Z" : q.v > v * 0.6 ? "1" : q.v < v * 0.3 ? "0" : "?"; p.s.v = q.v; return false; },
      tras(p) { p.m = { i: p.a.i, v: p.r.v }; }, lecturas: (p) => [["Lectura", { 1: "1, nivel alto", 0: "0, nivel bajo", Z: "al aire, sin nivel definido", "?": "entre medio, no es un nivel válido" }[p.s.lee] || "sin alimentación"], ["Tensión", p.s.lee === "Z" ? "—" : volts(p.m.v)]],
    },
    electrolitico: {
      nombre: (o) => `condensador de ${cifra(o.f, "F")}`, patas: ["+", "-"], textos: { "+": "positivo, la pata larga", "-": "negativo, el lado de la franja" }, flexible: [1, 3], marco: [1.6, 1.9], alto: 2,
      armar(p, n, C) { p.e = p.dano ? C.R(n["+"], n["-"], 1e7) : C.C(n["+"], n["-"], p.o.f, { v0: p.s.vc || 0, esr: 0.1, fuga: 1e-9 }); },
      tras(p, dt, b) { p.m = { i: p.e.i, v: p.e.v }; if (p.dano) return; p.s.vc = p.e.vc; p.s.mal = p.e.v < -1 ? (p.s.mal || 0) + dt : 0; if (p.s.mal > 0.8) { p.dano = { t: "El condensador electrolítico se hinchó.", c: "Tiene polaridad: la pata larga va al positivo y la franja marca el negativo. Al revés se calienta, se abre y queda inservible." }; b.rearmar(); } },
      valores: () => ["f", [10e-6, 22e-6, 47e-6, 100e-6, 220e-6, 470e-6, 1000e-6], (v) => cifra(v, "F")],
      lecturas: (p) => [["Tensión", volts(p.m.v)], ["Corriente", amps(p.m.i)]],
    },
    npn: {
      nombre: (o) => `transistor ${o.modelo || "2N2222"}`, patas: ["E", "B", "C"], textos: { E: "emisor", B: "base", C: "colector" }, huella: F(0, 1, 2), marco: [0.8, 1.3], alto: 2,
      armar(p, n, C) { if (p.dano) { p.e = null; p.x = C.R(n.C, n.E, 1e8); p.y = C.R(n.B, n.E, 1e8); } else p.e = C.Q(n.C, n.B, n.E, { bf: p.o.bf || 200 }); },
      tras(p, dt, b) {
        if (!p.e) { p.m = { i: 0, v: p.x.v, ib: 0, vbe: p.y.v, zona: "dañado" }; return; } const { ic, ib, vbe, vce } = p.e; p.m = { i: ic, v: vce, ib, vbe, zona: zona(p.e) }; const w = Math.abs(vce * ic) + Math.abs(vbe * ib);
        if (castigo(p, Math.max(w / 0.9, Math.abs(ib) / 0.1), dt, 0.8, () => ({ t: `El ${this.nombre(p.o)} se quemó.`, c: Math.abs(ib) > 0.1 ? `Por la base pasaban ${amps(ib)}. La unión de base se comporta como un diodo: siempre lleva una resistencia.` : `Disipaba ${cifra(w, "W")}, más de lo que aguanta su encapsulado.` }))) b.rearmar();
      },
      porPata: (p) => (p.e ? { C: p.e.ic, B: p.e.ib, E: -p.e.ic - p.e.ib } : {}),
      falla: (p) => p.e && p.m.v < -0.5 && p.m.i < -1e-5 && { t: "El transistor tiene el colector y el emisor cambiados.", c: "Conduce un poco, pero casi no amplifica. Con la cara plana hacia ti, las patas de un 2N2222 en TO-92 son emisor, base y colector. Algunos fabricantes las cambian: manda la hoja de datos.", suave: true },
      lecturas: (p) => [["Zona", p.m.zona], ["Colector", amps(p.m.i)], ["Base", amps(p.m.ib)], ["Vce", volts(p.m.v)], ["Vbe", volts(p.m.vbe)]],
    },
    ldr: {
      nombre: () => "LDR", patas: ["1", "2"], flexible: [1, 4], simetrica: true, siente: "lux", marco: [1, 1.2], alto: 1,
      // Tipo GL5528: unos 15 kΩ a 10 lux, y baja con la luz según una potencia de 0,7
      ohm: (lux) => Math.min(1e6, 15e3 * (Math.max(lux, 0.01) / 10) ** -0.7),
      // Con «ve», le llega además la luz de un LED cercano, y la del ambiente tiembla un poco, como con nubes o ramas
      luz(p, b) { const { lux } = b.ambiente; if (p.o.sombra) { const [id, k] = p.o.sombra, m = b.parte(id); return lux * 10 ** (-1.6 * (m.o[k] ?? 0)); } if (!p.o.ve) return lux; const d = b.parte(p.o.ve), c = p.o.cerca || 0; return lux * (1 + 0.09 * (p.s.tiembla || 0)) + 260 * c * c * (d.puesta && d.c.brillo ? d.c.brillo(d) : 0); },
      armar(p, n, C, b) { p.e = C.R(n[1], n[2], this.ohm(this.luz(p, b))); }, ajustar(p, b) { p.e.ohm = this.ohm(this.luz(p, b)); },
      tras(p, dt, b) { p.m = { i: p.e.i, v: p.e.v }; if (!p.o.ve || b.t < (p.s.sigue || 0)) return; p.s.sigue = b.t + 0.03; p.s.azar = ((p.s.azar || 77) * 16807) % 2147483647; p.s.tiembla = suave(p.s.tiembla || 0, (p.s.azar / 2147483647 - 0.5) * 2, 0.03, 0.04); this.ajustar(p, b); b.cambio(); },
      mandoSi: (o) => (o.ve ? { tipo: "giro", clave: "cerca", min: 0, max: 1, paso: 0.05, dice: (v) => (v < 0.03 ? "LED lejos" : `LED a ${Math.round(12 - 11 * v)} cm`) } : null),
      lecturas: (p) => [["Resistencia", cifra(p.e.ohm, "Ω")], ["Corriente", amps(Math.abs(p.m.i))]],
    },
    ceramico: {
      nombre: (o) => `condensador de ${cifra(o.f, "F")}`, patas: ["1", "2"], flexible: [1, 4], simetrica: true, marco: [0.9, 1],
      armar(p, n, C) { p.e = C.C(n[1], n[2], p.o.f, { v0: p.s.vc || 0, esr: 0.05, escala: p.o.escala || 1 }); }, tras(p) { p.m = { i: p.e.i, v: p.e.v }; p.s.vc = p.e.vc; }, lecturas: (p) => [["Tensión", volts(p.m.v)], ["Código", `${codigoCeramico(p.o.f)}`]],
    },
    ne555: {
      nombre: () => "NE555", patas: ["1", "2", "3", "4", "5", "6", "7", "8"], textos: { 1: "GND", 2: "disparo", 3: "salida", 4: "reset", 5: "control", 6: "umbral", 7: "descarga", 8: "VCC" }, huella: DIP(8), marco: [0.7, 0.4],
      armar(p, n, C) {
        const m = C.nodo(), g = n[1], v = n[8]; p.medio = m; if (p.dano) { C.R(v, g, 1e6); C.R(n[5], m, 1e6); C.R(m, g, 1e6); p.i = null; return; }
        // Divisor de tres resistencias de 5 kΩ: fija los umbrales en 2/3 y 1/3 de la alimentación
        p.r = [C.R(v, n[5], 5e3), C.R(n[5], m, 5e3), C.R(m, g, 5e3)]; p.i = C.R(v, g, 1500); p.inv = C.D(g, v, { rs: 4 }); [2, 6].forEach((k) => C.R(n[k], g, 1e8)); C.R(n[4], v, 1e6); p.sube = C.V(n[3], v, -1.35, 12); p.baja = C.S(n[3], g, false, 12); p.des = C.S(n[7], g, false, 15); p.ref = g; this.salidas(p, null);
      },
      salidas(p, q) { const k = q === null ? "x" : q; if (p.nivel === k && p.puso === p.sube) return false; p.nivel = k; p.puso = p.sube; p.sube.on = q === 1; p.baja.on = q === 0; p.des.on = q === 0; return true; },
      mirar(p, b) { const x = b.C.x, { n } = p, g = x[n[1]]; return { vcc: x[n[8]] - g, dispara: x[n[2]] - x[p.medio], umbral: x[n[6]] - x[n[5]], reset: x[n[4]] - g }; },
      evaluar(p, b) { if (!p.i) return false; const l = this.mirar(p, b); if (l.vcc < 3) { p.s.q = 0; return this.salidas(p, null); } if (b.t < (p.s.espera || 0)) return false; const q = l.reset < 0.7 ? 0 : l.dispara < 0 ? 1 : l.umbral > 0 ? 0 : p.s.q || 0;
        // Sin el condensador oscila a cientos de kHz, más de lo que tiene sentido seguir: cambia en ráfagas y lo avisa
        if (q !== p.s.q) { const c = (p.s.cambios = p.s.cambios || []); c.push(b.t); if (c.length > 40) c.shift(); p.s.loco = c.length === 40 && b.t - c[0] < 0.004; if (p.s.loco) { p.s.espera = b.t + 0.02; c.length = 0; p.s.aviso = b.t; } } p.s.q = q; return this.salidas(p, q); },
      cruce(p, b) { if (!p.i || !p.s.antes || b.t < (p.s.espera || 0)) return 1; const a = p.s.antes, l = this.mirar(p, b), f = (x, y) => Math.abs(x) / (Math.abs(x) + Math.abs(y) || 1); if (!p.s.q && a.dispara > 0 && l.dispara < 0) return f(a.dispara, l.dispara); if (p.s.q && a.umbral < 0 && l.umbral > 0 && l.dispara > 0) return f(a.umbral, l.umbral); return 1; },
      tras(p, dt, b) { if (!p.i) { p.m = { i: 0, v: 0 }; return; } const l = (p.s.antes = this.mirar(p, b)); p.m = { i: p.i.i, v: l.vcc, q: p.s.q, reset: l.reset, sale: -p.sube.i - p.baja.i }; if (castigo(p, Math.max(p.inv.i / 0.1, Math.abs(p.m.sale) / 0.35, l.vcc / 17), dt, 0.3, () => ({ t: "El NE555 se dañó.", c: p.inv.i > 0.1 ? "La alimentación estaba al revés: la pata 8 va al positivo y la 1 al negativo. La muesca marca el lado de esas dos patas." : "Su salida entregaba más corriente de la que aguanta." }))) b.rearmar(); },
      porPata(p) { if (!p.i) return {}; const o = p.m.sale; return { 3: -o, 8: p.r[0].i + p.i.i - p.inv.i - p.sube.i, 7: p.des.i, 5: p.r[1].i - p.r[0].i, 1: -(p.r[2].i + p.i.i - p.inv.i + p.baja.i + p.des.i) }; },
      falla: (p, b) => p.i && p.m.v > 3 && (b.t - (p.s.aviso ?? -9) < 0.5 ? { t: "El NE555 oscila sin control.", c: "Cambia cientos de miles de veces por segundo porque no hay un condensador que marque el tiempo en las patas 2 y 6.", suave: true } : p.m.reset < 0.7 && { t: "La pata 4 (reset) está en bajo.", c: "Con el reset a tierra el NE555 mantiene su salida en cero. Únela al positivo.", suave: true }),
      lecturas: (p) => [["Salida", p.m.q ? "alta" : "baja"], ["Alimentación", volts(p.m.v)], ["Entrega", amps(p.m.sale || 0)]],
    },
    interruptor: {
      nombre: () => "interruptor deslizante", patas: ["A", "C", "B"], textos: { A: "lado A", C: "centro", B: "lado B" }, huella: F(0, 1, 2), marco: [0.8, 0.8], alto: 1,
      // El centro queda unido al lado A cuando está en 1, y al lado B cuando está en 0
      armar(p, n, C) { p.a = C.S(n.C, n.A, Boolean(p.o.on), 0.05); p.b = C.S(n.C, n.B, !p.o.on, 0.05); }, ajustar(p) { p.a.on = Boolean(p.o.on); p.b.on = !p.o.on; }, tras(p) { p.m = { i: p.a.i + p.b.i, v: 0 }; },
      porPata: (p) => ({ C: p.a.i + p.b.i, A: -p.a.i, B: -p.b.i }), mando: { tipo: "llave", clave: "on", textos: ["0", "1"] }, lecturas: (p) => [["Posición", p.o.on ? "1, centro con A" : "0, centro con B"], ["Corriente", amps(Math.abs(p.m.i))]],
    },
    compuerta: {
      nombre: (o) => `${o.modelo}, cuatro ${HC[o.modelo][0]}`.replace("cuatro inversor", "seis inversores").replace(/(AND|OR|XOR|NAND|NOR)$/, "compuertas $1"), patas: Array.from({ length: 14 }, (_, i) => String(i + 1)), textos: { 7: "GND", 14: "VCC" }, huella: DIP(14), marco: [0.7, 0.4],
      armar(p, n, C, b) { const [, l] = HC[p.o.modelo], g = n[7], v = n[14]; p.ref = g; p.i = C.R(v, g, p.dano ? 1e6 : 2e5); p.inv = p.dano ? null : C.D(g, v, { rs: 4 }); p.g = l.map((q) => { const s = salida(C, n[q[q.length - 1]], v, g, 50); q.slice(0, -1).forEach((k) => { C.R(n[k], g, 1e10).alta = true; }); return { q, s, usa: conectada(b, p, q[q.length - 1]) }; }); p.aire = []; p.sueltas = null; p.guardas = p.o.diodos ? p.g.filter((x) => x.usa).flatMap(({ q }) => q.slice(0, -1).flatMap((k) => [C.D(n[k], v, { is: 1e-15, n: 1, rs: 60 }), C.D(g, n[k], { is: 1e-15, n: 1, rs: 60 })])) : []; },
      // Inversor con una señal rápida en la entrada: la salida es cuadrada si la señal cruza los dos umbrales
      veloz(p, b, r, busca) { if (p.dano || !p.m || p.m.v < 1.8) return null; for (const { q } of p.g) { if (q.length !== 2 || b.red(b.dePata(p, q[1])) !== r) continue; const s = busca(b.red(b.dePata(p, q[0]))), v = p.m.v; if (!s || s.lenta || s.max < v * 0.6 || s.min > v * 0.3) return null; return { f: s.f, fase: s.fase + 0.45, trabajo: 0.5, min: 0, max: v }; } return null; },
      evaluar(p, b) {
        const { n } = p, vcc = b.C.x[n[14]] - b.C.x[n[7]]; if (p.dano || vcc < 1.8) { p.aire = []; return p.g.map(({ s }) => poner(s, null)).some(Boolean); } const f = HC[p.o.modelo][2], aire = [], alAire = b.aire;
        // Las compuertas con la salida sin conectar no se simulan: solo se anota si sus entradas quedaron al aire
        if (!p.sueltas) p.sueltas = p.g.filter((g) => !g.usa).flatMap(({ q }) => q.slice(0, -1).filter((k) => leer(b, n[k], n[7], n[14]).flota)); b.aire = alAire;
        const r = p.g.filter((g) => g.usa).map(({ q, s }) => { const e = q.slice(0, -1).map((k) => { const l = leer(b, n[k], n[7], n[14]); if (l.flota) aire.push(k); return l.nivel; }); return poner(s, f(...e)); }).some(Boolean); p.aire = [...aire, ...p.sueltas]; return r;
      },
      tras(p, dt, b) { const m = Math.max(...p.g.map(({ s }) => Math.max(Math.abs(s.sube.i), Math.abs(s.baja.i)))), inv = p.inv ? p.inv.i : 0; p.m = { i: p.i.i, v: p.i.v, sale: m }; const u = Math.max(0, ...(p.guardas || []).map((d) => d.i)); if (p.dano) return; if (castigo(p, Math.max(m / 0.035, inv / 0.1, p.i.v / 7.5, u / 0.02), dt, 0.5, () => ({ t: `El ${p.o.modelo} se dañó.`, c: u > 0.02 ? `Una entrada recibió ${amps(u)} por sus diodos internos, y aguantan 20 mA.` : inv > 0.1 ? "La alimentación estaba al revés: la pata 14 va al positivo y la 7 al negativo." : p.i.v > 7.5 ? "La familia HC aguanta hasta 7 V." : `Una salida llevaba ${amps(m)}, y cada una aguanta 25 mA.` }))) b.rearmar(); },
      porPata(p) { const r = { 14: p.i.i - (p.inv ? p.inv.i : 0), 7: -p.i.i + (p.inv ? p.inv.i : 0) }; p.g.forEach(({ q, s }) => { r[q[q.length - 1]] = s.baja.i - s.sube.i; r[14] += s.sube.i; r[7] -= s.baja.i; }); return r; },
      // Solo avisa de las entradas al aire en compuertas que se usan; las demás van en las lecturas
      falla(p, b) { if (!p.m || p.m.v < 1.8) return null; const usadas = p.aire.filter((k) => { const g = p.g.find((x) => x.q.includes(k)); return g.usa || g.q.some((j) => j !== k && conectada(b, p, j)); }); return usadas.length ? { t: `${p.o.modelo}: la pata ${usadas[0]} está al aire.`, c: "Una entrada CMOS sin conectar no vale 0 ni 1: toma cualquier valor, según el ruido. Llévala siempre a un nivel definido." } : null; },
      lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Entradas al aire", p.aire.length ? p.aire.join(", ") : "ninguna"]],
    },
    uno: {
      nombre: () => "Arduino Uno", micro: "uno", patas: ["GND", "5V", "3V3", "VIN", "GND2", "GND3", "RST", "IOREF", "AREF", ...Array.from({ length: 14 }, (_, i) => String(i)), "A0", "A1", "A2", "A3", "A4", "A5", "SDA", "SCL"], siempre: ["GND", "5V"], unidas: [["GND", "GND2", "GND3"], ["5V", "IOREF"], ["A4", "SDA"], ["A5", "SCL"]],
      mesa: { w: 27, h: 21, altura: 4.2, saliente: 2.6, paso: 1, bornes: [[16, 20], [15, 20], [14, 20], [18, 20], [17, 20], [10.4, 1], [13, 20], [12, 20], [9.4, 1], ...Array.from({ length: 14 }, (_, i) => (i < 8 ? [25 - i, 1] : [24.4 - i, 1])), ...Array.from({ length: 6 }, (_, i) => [20 + i, 20]), [8.4, 1], [7.4, 1]] },
      armar(p, n, C) {
        const g = n.GND, v = n["5V"]; p.ref = g; p.s.corte = false; p.e5 = C.V(v, g, 5, 0.12); p.e5.on = !p.o.apagada; p.r5 = C.R(v, g, 110); p.e3 = n["3V3"] ? C.V(n["3V3"], g, 3.3, p.o.r3 || 0.4) : null; if (p.e3) p.e3.on = p.e5.on; if (n["0"] !== undefined) C.R(v, n["0"], 1000); p.s.rotos = p.s.rotos || {}; // el pin 0 viene unido al chip USB con 1 kΩ
        pinesDe(p, n, C, v, g);
      },
      evaluar(p) { if (p.micro.vigila.size) p.micro.vigilar(); return false; },
      tras(p, dt, b) {
        const m = p.micro, i5 = -p.e5.i; p.m = { i: i5, v: p.e5.v, pines: 0 }; p.s.pico = suave(p.s.pico || 0, i5, dt, 0.03); if (p.s.pico > 0.6 && !p.s.corte) { p.s.corte = true; p.s.vCorte = p.e5.v; p.s.pico = 0; p.e5.on = false; if (p.e3) p.e3.on = false; b.cambio(); }
        for (const o of m.oidos) b.oye(o); let suma = 0; for (const q of m.pines) { if (!q.e) continue; const i = Math.max(Math.abs(q.e.sube.i), Math.abs(q.e.baja.i), q.e.media ? Math.abs(q.e.media.i) : 0); if (q.modo === 1) suma += q.e.sube.on ? i : 0; q.i = suave(q.i || 0, i, dt, 0.02); if (q.i > 0.046 && !p.s.rotos[q.n]) { q.calor = (q.calor || 0) + dt * (q.i / 0.04) ** 2; if (q.calor > 1.2) { p.s.rotos[q.n] = q.i; q.e.sube.ron = q.e.baja.ron = 1e8; b.cambio(); } } } p.m.pines = p.s.suma = suave(p.s.suma || 0, suma, dt, 0.05);
      },
      ajustar(p) { p.e5.on = !p.o.apagada && !p.s.corte; if (p.e3) p.e3.on = p.e5.on; }, mando: { tipo: "llave", clave: "apagada", textos: ["USB conectado", "USB desconectado"] },
      porPata(p) { const r = {}, m = p.micro; let a = p.e5.i + p.r5.i, g = -p.e5.i - p.r5.i; m.pines.forEach((q) => { if (!q.e) return; const { sube, baja, pull } = q.e; r[m.d.pata(q.n)] = baja.i - sube.i - pull.i; a += sube.i + pull.i; g -= baja.i; }); if (p.e3) { r["3V3"] = p.e3.i; g -= p.e3.i; } r["5V"] = a; r.GND = g; return r; },
      falla(p) {
        if (p.s.corte) return { t: "El puerto USB cortó por exceso de corriente.", c: p.s.vCorte > 3 ? "Algo pide más de los 500 mA que entrega el USB, y la placa se apagó. Los motores y servos llevan su propia fuente, con la tierra en común." : "Los 5 V llegan a tierra con muy poca resistencia. Quita el último cable y revisa." }; const roto = Object.keys(p.s.rotos)[0]; if (roto !== undefined) return { t: `El pin ${p.micro.d.pata(Number(roto))} se dañó.`, c: `Pasaban ${amps(p.s.rotos[roto])} y un pin aguanta 40 mA como máximo; lo normal es usar hasta 20. Pon una placa nueva y agrega una resistencia.`, repone: true };
        if (p.micro.i2cLento) return { t: "El bus I2C no sube a tiempo.", c: "Las placas solo saben bajar SDA y SCL. Para subirlas hacen falta 4,7 kΩ desde cada una a 5 V.", suave: true }; if (p.m.pines > 0.205) return { t: `Los pines entregan ${amps(p.m.pines)} en total.`, c: "El máximo de toda la placa es 200 mA. Para más, usa transistores." }; return null;
      },
      lecturas: (p) => [["Consumo", amps(p.m.i)], ["Por los pines", amps(p.m.pines)], ["Riel de 5 V", volts(p.m.v)]],
    },
    // Maqueta de un cruce: mira los LEDs del proyecto y mueve los autos y al peatón
    cruce: {
      nombre: () => "cruce", patas: [], mesa: { w: 15, h: 11, altura: 0.6, bornes: [] }, armar() {},
      tras(p, dt, b) { p.m = { i: 0, v: 0 }; const s = p.s, on = (id) => b.i(id) > 0.002; if (s.autos === undefined) Object.assign(s, { autos: 0, peaton: 0, espera: 0 }); s.luces = p.o.luces.map((id) => on(id) ? 1 : 0).join(""); const [r, a, v, , pv] = [...s.luces].map(Number); if (v || a) s.autos = (s.autos + dt * (v ? 7 : 5)) % 30; else if (r || s.autos % 15 > 0.5) s.autos += (Math.min(1, dt * 4)) * ((s.autos % 15 > 7 ? 15 : 0) - (s.autos % 15)) ; if (pv || (s.peaton > 0.05 && s.peaton < 0.95)) s.peaton = Math.min(1, s.peaton + dt / 4.5); else if (s.peaton >= 1 && v) s.peaton = 0; },
      lecturas: () => [],
    },
    rgb: {
      nombre: (o) => `LED RGB de ${o.anodo ? "ánodo" : "cátodo"} común`, patas: ["R", "K", "G", "B"], textos: { R: "rojo", K: "común, la pata más larga", G: "verde", B: "azul" }, huella: F(0, 1, 2, 3), marco: [0.8, 1.2], alto: 2,
      armar(p, n, C) { const s = p.o.anodo; p.d = [["R", 2], ["G", 3.1], ["B", 3.1]].map(([k, vf]) => (p.dano ? C.R(n[k], n.K, 1e9) : s ? C.D(n.K, n[k], curvaLed(vf)) : C.D(n[k], n.K, curvaLed(vf)))); },
      tras(p, dt, b) { const m = (p.s.medios = p.s.medios || [0, 0, 0]), l = p.d.map((d) => d.i); l.forEach((i, k) => { m[k] = suave(m[k], Math.max(0, p.dano ? 0 : i), dt, 0.02); }); p.m = { i: l[0] + l[1] + l[2], v: p.d[0].v, l, inversa: Math.min(...p.d.map((d) => d.v)) }; if (p.dano) return; if (castigo(p, Math.max(...m) / LED_MAX, dt, 0.8, () => ({ t: "El LED RGB se quemó.", c: `Por uno de sus colores pasaban ${amps(Math.max(...m))} y el máximo es 30 mA.` }))) b.rearmar(); },
      // Cada color, de 0 a 1, como lo percibe el ojo
      luz: (p) => (p.dano ? [0, 0, 0] : (p.s.medios || [0, 0, 0]).map((i) => (i < 5e-6 ? 0 : Math.min(1, i / 0.012) ** 0.45))), porPata(p) { const [r, g, b1] = p.d.map((d) => (p.o.anodo ? -d.i : d.i)); return { R: r, G: g, B: b1, K: -r - g - b1 }; },
      falla: (p) => !p.dano && p.m.inversa < -2.5 && p.m.i < 1e-5 && { t: "El LED RGB está al revés o corrido.", c: p.o.anodo ? "En uno de ánodo común, la pata más larga va a 5 V." : "En uno de cátodo común, la pata más larga va a tierra. Es la segunda, al lado del rojo.", suave: true }, valores: () => ["anodo", [false, true], (v) => (v ? "ánodo común" : "cátodo común")],
      lecturas: (p) => [["Rojo", amps(p.s.medios[0])], ["Verde", amps(p.s.medios[1])], ["Azul", amps(p.s.medios[2])]],
    },
    buzzer: {
      nombre: (o) => (o.activo ? "buzzer activo" : "buzzer pasivo"), patas: ["+", "-"], textos: { "+": "positivo", "-": "negativo" }, flexible: [2, 4], marco: [1.4, 2.4], alto: 2, sonoro: true,
      armar(p, n, C) { p.e = C.R(n["+"], n["-"], p.o.activo ? 170 : 1000); },
      // El pasivo suena a la frecuencia que recibe; el activo trae su propio oscilador y solo pide tensión
      tras(p, dt, b) { const s = p.s, v = p.e.v; p.m = { i: p.e.i, v }; if (p.o.activo) { s.nivel = suave(s.nivel || 0, Math.max(0, v), dt, 0.004); s.f = s.nivel > 2 ? 2300 : 0; return; } const alto = v > 1.5; if (alto && !s.alto) { if (s.sube !== undefined && b.t - s.sube < 0.034) s.f = 1 / (b.t - s.sube); s.sube = b.t; } s.alto = alto; if (s.f && b.t - s.sube > Math.max(0.004, 1.6 / s.f)) { s.f = 0; s.sube = undefined; } },
      suena: (p) => (p.s.f ? { f: p.s.f, vol: 0.5 } : null), valores: () => ["activo", [false, true], (v) => (v ? "buzzer activo" : "buzzer pasivo")], lecturas: (p) => [["Tono", p.s.f ? `${Math.round(p.s.f).toLocaleString("es-CL")} Hz` : "en silencio"], ["Corriente", amps(Math.abs(p.m.i))]],
    },
    termo: {
      nombre: (o) => `sensor ${o.modelo}`, patas: ["V", "OUT", "GND"], textos: { V: "alimentación", OUT: "salida", GND: "tierra" }, huella: F(0, 1, 2), marco: [0.8, 1.3], alto: 2, siente: "temp",
      volt: (p, t) => (p.o.modelo === "TMP36" ? Math.max(0.1, 0.5 + t * 0.01) : Math.max(0.005, t * 0.01)),
      armar(p, n, C, b) { p.ref = n.GND; p.i = C.R(n.V, n.GND, p.dano ? 1e6 : 9e4); p.inv = p.dano ? null : C.D(n.GND, n.V, { rs: 14 }); p.e = C.V(n.OUT, n.GND, this.volt(p, this.mide(p, b)), 60); p.e.on = false; }, ajustar(p, b) { p.e.volt = this.volt(p, this.mide(p, b)); }, mide: (p, b) => (p.o.ve && b.parte(p.o.ve).s.caja !== undefined ? b.parte(p.o.ve).s.caja : b.ambiente.temp),
      evaluar(p) { const on = !p.dano && p.i.v > (p.o.modelo === "TMP36" ? 2.6 : 3.8); if (on === p.e.on) return false; p.e.on = on; return true; },
      tras(p, dt, b) { p.m = { i: p.i.i, v: p.e.v }; if (p.o.ve) { const v = this.volt(p, this.mide(p, b)); if (Math.abs(v - p.e.volt) > 0.0008) { p.e.volt = v; b.cambio(); } } if (p.inv && castigo(p, p.inv.i / 0.05, dt, 3, () => ({ t: `El ${p.o.modelo} se quemó.`, c: "Estaba al revés y se calentó. Con la cara plana hacia ti, las patas son alimentación, salida y tierra." }))) b.rearmar(); }, porPata: (p) => ({ V: p.i.i - (p.inv ? p.inv.i : 0), OUT: p.e.i, GND: -p.i.i + (p.inv ? p.inv.i : 0) - p.e.i }), lecturas: (p) => [["Salida", volts(p.m.v)], ["Alimentación", volts(p.i.v)]],
    },
    dht22: {
      nombre: () => "sensor DHT22", patas: ["VCC", "DATA", "NC", "GND"], textos: { VCC: "alimentación", DATA: "datos", NC: "sin uso", GND: "tierra" }, huella: F(0, 1, 2, 3), marco: [1.6, 3.4], alto: 3,
      viva: (p) => Boolean(p.m && p.m.v > 3), armar(p, n, C) { p.i = C.R(n.VCC, n.GND, 3300); p.e = C.R(n.DATA, n.GND, 1e9); p.ref = n.GND; },
      // Se demora unos segundos en tomar la temperatura del aire
      tras(p, dt, b) { const { temp, hum } = b.ambiente, s = p.s; p.m = { i: p.i.i, v: p.i.v }; s.t = suave(s.t ?? temp, temp, dt, 2); s.h = suave(s.h ?? hum, hum, dt, 2); }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), lecturas: (p) => [["Mide", `${(p.s.t ?? 0).toLocaleString("es-CL", { maximumFractionDigits: 1 })} °C y ${Math.round(p.s.h ?? 0)} %`], ["Alimentación", volts(p.m.v)]],
    },
    lcd: {
      nombre: () => "pantalla LCD 16x2", patas: ["GND", "VCC", "SDA", "SCL"], mesa: { w: 31.5, h: 14, altura: 2.2, paso: 1, bornes: [[1, 4], [1, 5], [1, 6], [1, 7]] }, viva: (p) => Boolean(p.m && p.m.v > 4), i2c: { dir: (p) => p.o.dir || 0x27, recibe() {}, entrega: (p, n) => Array(n).fill(0) },
      vacia: () => ({ texto: [Array(40).fill(32), Array(40).fill(32)], x: 0, y: 0, corre: 0, luz: false, on: false, lista: false, propios: {}, version: 1 }),
      armar(p, n, C) { p.s.lcd = p.s.lcd || this.vacia(); p.i = C.R(n.VCC, n.GND, 180); p.a = C.R(n.VCC, n.SDA, 4700); p.b = C.R(n.VCC, n.SCL, 4700); p.ref = n.GND; }, tras(p) { p.m = { i: p.i.i, v: p.i.v }; if (p.i.v < 3 && p.s.lcd.lista) p.s.lcd = { ...this.vacia(), version: p.s.lcd.version + 1 }; }, porPata: (p) => ({ VCC: p.i.i + p.a.i + p.b.i, SDA: -p.a.i, SCL: -p.b.i, GND: -p.i.i }),
      // Lo que se alcanza a leer en cada fila
      filas(p) { const l = p.s.lcd; return l.texto.map((f) => Array.from({ length: 16 }, (_, i) => f[(((i + l.corre) % 40) + 40) % 40])); }, texto(p) { return this.filas(p).map((f) => f.map((c) => (c < 8 ? "°" : c === 223 ? "°" : String.fromCharCode(c))).join("")); },
      mando: { tipo: "giro", clave: "contraste", min: 0, max: 1, paso: 0.02, texto: "Contraste", dice: (v) => `${Math.round(v * 100)} %` }, valores: () => ["dir", [0x27, 0x3f], (v) => `dirección 0x${v.toString(16).toUpperCase()}`], lecturas(p) { return [["Dirección", `0x${(p.o.dir || 0x27).toString(16).toUpperCase()}`], ["Alimentación", volts(p.m.v)]]; },
    },
    hcsr04: {
      nombre: () => "sensor HC-SR04", patas: ["VCC", "TRIG", "ECHO", "GND"], textos: { VCC: "alimentación", TRIG: "disparo", ECHO: "eco", GND: "tierra" }, huella: F(0, 1, 2, 3), marco: [7.4, 6], alto: 3, viva: (p) => Boolean(p.m && p.m.v > 4.4),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 340); C.R(n.TRIG, n.GND, 1e5); p.sale = salida(C, n.ECHO, n.VCC, n.GND, 60); poner(p.sale, 0); p.alto = false; },
      tras(p) { p.m = { i: p.i.i, v: p.i.v }; },
      // Con un pulso de 10 µs en TRIG manda 8 ciclos de 40 kHz; ECHO queda en alto lo que demoran en ir y volver
      evaluar(p, b) {
        const x = b.C.x, g = x[p.n.GND], alto = x[p.n.TRIG] - g > 2.4, s = p.s; if (alto === p.alto) return false; p.alto = alto; if (alto) { s.sube = b.t; return false; } if (x[p.n.VCC] - g < 4.4 || b.t - s.sube < 9.4e-6 || b.t < (s.libre || 0)) return false; const { d } = this.objeto(p, b), v = 331.3 + 0.606 * b.ambiente.temp, vuela = d > 400 || d < 2 ? 0.038 : (2 * d) / 100 / v, t = b.t + 0.00045, marca = (s.disparo = (s.disparo || 0) + 1); s.libre = t + vuela + 0.0002; s.ultimo = { t: b.t, d, vuela };
        const nivel = (k) => () => { if (s.disparo === marca && p.sale) { poner(p.sale, k); b.cambio(); } }; b.en(t, nivel(1)); b.en(t + vuela, nivel(0)); return false;
      },
      objeto(p, b) { const r = b.puestas.find((q) => q.tipo === "regla"); return { d: r ? r.o.dist : 1000 }; }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Disparos", String(p.s.disparo || 0)]],
    },
    // Un objeto delante del sensor, sobre una regla. El frente de onda se dibuja en cámara lenta
    regla: {
      nombre: () => "objeto", patas: [], mesa: { w: 34, h: 7, altura: 0.6, bornes: [] }, armar() {}, dinamica: false,
      tras(p, dt, b) { p.m = { i: 0, v: 0 }; const s = p.s, q = b.puestas.find((x) => x.c.objeto), u = q && q.s.ultimo; if (s.va === undefined) s.va = -1; if (u && s.va < 0 && u.t !== s.de) { s.de = u.t; s.va = 0; s.meta = Math.min(u.d, 450); } if (s.va >= 0) { s.va += dt * 380; if (s.va > 2 * s.meta + 20) s.va = -1; } }, lecturas: () => [],
      mando: { tipo: "giro", clave: "dist", min: 2, max: 450, paso: 1, dice: (v) => `${v} cm` },
      toma: (p, x) => Math.abs(x - 3.05 - (Math.min(450, p.o.dist) / 450) * 30) < 3, arrastra(p, b, x) { b.mover(p.id, Math.max(2, Math.min(450, Math.round(((x - 3.05) / 30) * 450)))); },
    },
    hc595: {
      nombre: () => "registro 74HC595", patas: Array.from({ length: 16 }, (_, i) => String(i + 1)), textos: { 8: "GND", 9: "salida en serie", 10: "borrado", 11: "reloj", 12: "retención", 13: "habilitación", 14: "datos", 16: "VCC" }, huella: DIP(16), marco: [0.7, 0.4], SALIDAS: [15, 1, 2, 3, 4, 5, 6, 7],
      armar(p, n, C) { const g = n[8], v = n[16]; p.ref = g; p.i = C.R(v, g, p.dano ? 1e6 : 1e5); p.q = this.SALIDAS.map((k) => salida(C, n[k], v, g, 55)); p.serie = salida(C, n[9], v, g, 55); [10, 11, 12, 13, 14].forEach((k) => C.R(n[k], g, 1e10)); if (p.s.reg === undefined) { p.s.reg = 0b10110010; p.s.sal = 0b01100101; } p.antes = null; p.aire = []; }, // al encender trae cualquier cosa
      evaluar(p, b) {
        const { n, s } = p, x = b.C.x, vcc = x[n[16]] - x[n[8]]; if (p.dano || vcc < 1.8) { p.antes = null; return [...p.q, p.serie].map((q) => poner(q, null)).some(Boolean); } const aire = [], lee = (k) => { const l = leer(b, n[k], n[8], n[16]); if (l.flota) aire.push(k); return l.nivel; }, [borra, reloj, reten, oculta, dato] = [10, 11, 12, 13, 14].map(lee), a = p.antes; p.aire = aire;
        if (a && reloj && !a.reloj && borra) s.reg = ((s.reg << 1) | a.dato) & 255; if (!borra) s.reg = 0; if (a && reten && !a.reten) s.sal = s.reg; p.antes = { reloj, reten, dato }; return [...p.q.map((q, i) => poner(q, oculta ? null : (s.sal >> i) & 1)), poner(p.serie, s.reg >> 7)].some(Boolean);
      },
      tras(p, dt, b) { let suma = 0, mayor = 0; p.q.forEach((q) => { const i = Math.max(Math.abs(q.sube.i), Math.abs(q.baja.i)); suma += i; mayor = Math.max(mayor, i); }); p.s.suma = suave(p.s.suma || 0, suma, dt, 0.03); p.m = { i: p.i.i, v: p.i.v, suma: p.s.suma }; if (!p.dano && castigo(p, Math.max(p.s.suma / 0.085, mayor / 0.045), dt, 1.5, () => ({ t: "El 74HC595 se dañó.", c: `Entre todas sus salidas pasaban ${amps(p.s.suma)}, y el integrado aguanta 70 mA en total. Sube las resistencias.` }))) b.rearmar(); },
      porPata(p) { const r = { 16: p.i.i, 8: -p.i.i }; [...p.q.map((q, i) => [this.SALIDAS[i], q]), [9, p.serie]].forEach(([k, q]) => { r[k] = q.baja.i - q.sube.i; r[16] += q.sube.i; r[8] -= q.baja.i; }); return r; },
      falla(p) { if (!p.m || p.m.v < 1.8 || !p.aire.length) return null; const k = p.aire[0]; return { t: `74HC595: la pata ${k}, ${this.textos[k]}, está al aire.`, c: k === 13 ? "La habilitación va a tierra. Al aire, las salidas aparecen y desaparecen solas." : k === 10 ? "El borrado va a 5 V. Al aire, el registro se borra cuando quiere." : "Llega de un pin de la placa. Sin conexión toma cualquier valor." }; },
      lecturas: (p) => [["Registro", (p.s.reg | 256).toString(2).slice(1)], ["Salidas", (p.s.sal | 256).toString(2).slice(1)], ["Corriente total", amps(p.m.suma)]],
    },
    // Uno o cuatro dígitos de 7 segmentos, de cátodo común. MAPA: qué pata es cada segmento, de a hasta g y el punto
    seg7: {
      nombre: () => "display de 7 segmentos", patas: Array.from({ length: 10 }, (_, i) => String(i + 1)), textos: { 3: "común", 8: "común" }, huella: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [4, -6], [3, -6], [2, -6], [1, -6], [0, -6]], marco: [0.6, 0.8], alto: 1.5, MAPA: [7, 6, 4, 2, 1, 9, 10, 5], COMUN: [3],
      armar(p, n, C) { if (this.COMUN[0] === 3) p.u = C.R(n[3], n[8], 0.05); p.d = this.COMUN.map((k) => this.MAPA.map((q) => (p.dano ? C.R(n[q], n[k], 1e9) : C.D(n[q], n[k], curvaLed(1.9))))); },
      tras(p, dt, b) { const s = p.s; s.medios = s.medios || this.COMUN.map(() => Array(8).fill(0)); let mayor = 0, total = 0; p.d.forEach((l, j) => l.forEach((d, i) => { const x = Math.max(0, p.dano ? 0 : d.i); s.medios[j][i] = suave(s.medios[j][i], x, dt, 0.02); mayor = Math.max(mayor, s.medios[j][i]); total += x; })); p.m = { i: total, v: 0 }; if (!p.dano && castigo(p, mayor / LED_MAX, dt, 0.8, () => ({ t: `El ${this.nombre(p.o)} se quemó.`, c: `Por un segmento pasaban ${amps(mayor)} y aguanta 30 mA. Cada segmento lleva su propia resistencia.` }))) b.rearmar(); },
      // Qué segmentos se ven encendidos en el dígito j, como un byte
      ve(p, j = 0) { const l = (p.s.medios || [])[j]; if (!l) return 0; const tope = Math.max(...l); return tope < 3e-4 ? 0 : l.reduce((s, i, k) => s | (i > tope * 0.4 ? 1 << k : 0), 0); }, porPata(p) { const r = {}; p.d.forEach((l, j) => l.forEach((d, i) => { const q = this.MAPA[i], k = this.COMUN[j]; r[q] = (r[q] || 0) + d.i; r[k] = (r[k] || 0) - d.i; })); if (p.u) { r[3] = (r[3] || 0) + p.u.i; r[8] = -p.u.i; } return r; },
      lecturas: (p) => [["Corriente", amps(p.m.i)]],
    },
    pir: {
      nombre: () => "sensor PIR HC-SR501", patas: ["VCC", "OUT", "GND"], textos: { VCC: "alimentación", OUT: "salida", GND: "tierra" }, huella: F(0, 1, 2), marco: [5.6, 5], alto: 3, CALIENTA: 60, MANTIENE: 3, viva: (p) => Boolean(p.m && p.m.v > 4.4),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 9e4); p.e = C.V(n.OUT, n.GND, 0, 900); p.e.on = false; },
      // Ve cambios de calor, no presencia: quien se queda quieto desaparece. El primer minuto da avisos falsos
      tras(p, dt, b) {
        const s = p.s, viva = p.i.v > 4.4; p.m = { i: p.i.i, v: p.e.v }; if (!viva) { s.edad = 0; s.hasta = 0; if (p.e.on) { p.e.on = false; b.cambio(); } return; } s.edad = (s.edad || 0) + dt; const pieza = b.puestas.find((q) => q.tipo === "pieza"), x = pieza ? pieza.o.x : 999, mueve = pieza && Math.abs(x) <= 45 && pieza.s.quieto < 0.6; s.falso = s.edad < this.CALIENTA && [8, 21, 39].some((t) => s.edad > t && s.edad < t + 2);
        if (mueve && s.edad > this.CALIENTA && b.t > (s.ciega || 0)) s.hasta = b.t + this.MANTIENE; const alto = s.falso || b.t < (s.hasta || 0), volt = alto ? 3.3 : 0; if (s.alto && !alto) s.ciega = b.t + 0.3; s.alto = alto; if (!p.e.on || p.e.volt !== volt) { p.e.on = true; p.e.volt = volt; b.cambio(); }
      },
      porPata: (p) => ({ VCC: p.i.i, OUT: p.e.i, GND: -p.i.i - p.e.i }), lecturas: (p) => [["Salida", volts(p.m.v)], ["Estado", (p.s.edad || 0) < 60 ? `estabilizándose, faltan ${Math.ceil(60 - (p.s.edad || 0))} s` : p.s.alto ? "ve movimiento" : "sin movimiento"]],
    },
    // Una pieza vista desde arriba, con el cono del sensor y una persona que se mueve con la perilla
    pieza: {
      nombre: () => "persona", patas: [], mesa: { w: 25, h: 13, altura: 0.6, bornes: [] }, armar() {}, tras(p, dt) { const s = p.s; p.m = { i: 0, v: 0 }; if (s.x === undefined) { s.x = p.o.x; s.quieto = 9; } if (s.x !== p.o.x) { s.x = p.o.x; s.quieto = 0; } else s.quieto += dt; }, lecturas: () => [],
      mando: { tipo: "giro", clave: "x", min: -100, max: 100, paso: 1, dice: (v) => (Math.abs(v) <= 45 ? "dentro del cono" : v < 0 ? "a la izquierda" : "a la derecha") },
    },
    // Maceta con un sensor de humedad de suelo. El capacitivo entrega menos tensión mientras más agua hay
    maceta: {
      nombre: (o) => `sensor ${o.resistivo ? "resistivo" : "capacitivo"} de suelo`, patas: ["GND", "VCC", "AOUT"], textos: { AOUT: "salida analógica" }, mesa: { w: 14, h: 15, altura: 5, bornes: [[5.5, 1], [7, 1], [8.5, 1]] }, viva: (p) => Boolean(p.m && p.m.v > 3),
      volt(p) { const h = p.o.hum / 100; return p.o.resistivo ? 4.6 - 3.4 * h * (1 - 0.7 * Math.min(1, (p.s.oxido || 0) / 60)) : 2.85 - 1.65 * h ** 0.92; },
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 1000); p.e = C.V(n.AOUT, n.GND, this.volt(p), 1500); p.e.on = false; }, ajustar(p) { p.e.volt = this.volt(p); }, evaluar(p) { const on = p.i.v > 3; if (on === p.e.on) return false; p.e.on = on; return true; },
      tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; if (p.o.resistivo && p.i.v > 3) { p.s.oxido = (p.s.oxido || 0) + dt; if (b.t > (p.s.revisa || 0)) { p.s.revisa = b.t + 0.5; p.e.volt = this.volt(p); b.cambio(); } } }, porPata: (p) => ({ VCC: p.i.i, AOUT: p.e.i, GND: -p.i.i - p.e.i }),
      mando: { tipo: "giro", clave: "hum", min: 0, max: 100, paso: 1, dice: (v) => (v < 3 ? "seca" : v > 97 ? "en agua" : `${v} % de humedad`) }, valores: () => ["resistivo", [false, true], (v) => (v ? "sensor resistivo" : "sensor capacitivo")], lecturas: (p) => [["Salida", volts(p.e.v)], ...(p.o.resistivo ? [["Corrosión", `${Math.round(Math.min(1, (p.s.oxido || 0) / 60) * 100)} %`]] : [])],
    },
    oled: {
      nombre: () => "pantalla OLED", patas: ["GND", "VCC", "SCL", "SDA"], textos: { GND: "tierra", VCC: "alimentación" }, huella: F(0, 1, 2, 3), silueta: [-5.3, -0.9, 5.3, 9.7], marco: [3.8, 1], alto: 1, PUNTOS: [128, 64], viva: (p) => Boolean(p.m && p.m.v > 2.8), i2c: { dir: (p) => p.o.dir || 0x3c, recibe() {}, entrega: (p, n) => Array(n).fill(0) },
      armar(p, n, C) { const s = p.s; if (!s.px) { s.px = new Uint8Array(8192); s.version = 1; } p.i = C.R(n.VCC, n.GND, 420); p.a = C.R(n.VCC, n.SDA, 4700); p.b = C.R(n.VCC, n.SCL, 4700); p.ref = n.GND; }, tras(p) { p.m = { i: p.i.i, v: p.i.v }; if (p.i.v < 2.5 && p.s.on) { p.s.on = false; p.s.px.fill(0); p.s.version++; } }, porPata: (p) => ({ VCC: p.i.i + p.a.i + p.b.i, SDA: -p.a.i, SCL: -p.b.i, GND: -p.i.i }),
      pantalla(p) { const d = new ImageData(128, 64), si = p.s.on && this.viva(p); for (let i = 0; i < 8192; i++) { const on = si && Boolean(p.s.px[i]) !== Boolean(p.s.inverso); d.data[i * 4] = on ? 190 : 4; d.data[i * 4 + 1] = on ? 232 : 6; d.data[i * 4 + 2] = on ? 255 : 12; d.data[i * 4 + 3] = 255; } return d; },
      valores: () => ["dir", [0x3c, 0x3d], (v) => `dirección 0x${v.toString(16).toUpperCase()}`], lecturas: (p) => [["Dirección", `0x${(p.o.dir || 0x3c).toString(16).toUpperCase()}`], ["Alimentación", volts(p.m.v)]],
    },
    matriz: {
      nombre: (o) => (o.n > 1 ? `${o.n} matrices LED en cadena` : "matriz LED 8x8"), patas: ["VCC", "GND", "DIN", "CS", "CLK"], mesa: (o) => ({ w: 12.6 * (o.n || 1) + 3, h: 14, altura: 2.4, paso: 1, bornes: [[1, 5], [1, 6], [1, 7], [1, 8], [1, 9]] }), viva: (p) => Boolean(p.m && p.m.v > 3.8),
      modulo(k) { return { filas: Array.from({ length: 8 }, (_, i) => (i * 73 + k * 41 + 19) & 255), decodifica: 255, brillo: 7, barrido: 0, anda: 0, prueba: 0 }; }, // al encender trae cualquier cosa
      armar(p, n, C) { const s = p.s, k = p.o.n || 1; if (!s.mod || s.mod.length !== k) { s.mod = Array.from({ length: k }, (_, i) => this.modulo(i)); s.bits = Array(16 * k).fill(0); s.version = 1; } p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 1000); [n.DIN, n.CS, n.CLK].forEach((q) => C.R(q, n.GND, 1e10)); p.antes = null; },
      evaluar(p, b) {
        const { n, s } = p, x = b.C.x, vcc = x[n.VCC] - x[n.GND]; if (vcc < 3.8) { p.antes = null; return false; } const [din, cs, clk] = ["DIN", "CS", "CLK"].map((k) => leer(b, n[k], n.GND, n.VCC).nivel), a = p.antes; p.antes = { din, cs, clk }; if (!a) return false;
        if (clk && !a.clk) { s.bits.shift(); s.bits.push(a.din); }
        // Al subir CS cada integrado se queda con los 16 bits que tiene adentro; el último enviado es para el primero de la cadena
        if (cs && !a.cs) { const t = s.bits.length; s.mod.forEach((m, k) => { const l = s.bits.slice(t - 16 * (k + 1), t - 16 * k), v = l.reduce((r, q) => r * 2 + q, 0), reg = (v >> 8) & 15, d = v & 255; if (reg >= 1 && reg <= 8) m.filas[reg - 1] = d; else if (reg === 9) m.decodifica = d; else if (reg === 10) m.brillo = d & 15; else if (reg === 11) m.barrido = d & 7; else if (reg === 12) m.anda = d & 1; else if (reg === 15) m.prueba = d & 1; }); s.version++; } return false;
      },
      // ¿Está encendido el punto (x, y)? Con decodificación de números activa, los puntos salen revueltos
      punto(p, x, y) { const m = p.s.mod[x >> 3]; if (!m || !this.viva(p)) return false; if (m.prueba) return true; return Boolean(m.anda && y <= m.barrido && ((m.decodifica ? m.filas[y] ^ 0b1011010 : m.filas[y]) >> (7 - (x & 7))) & 1); },
      tras(p, dt, b) { const s = p.s; p.m = { i: p.i.i, v: p.i.v }; if (p.i.v < 3) { if (s.andaba) { s.mod = null; b.rearmar(); s.andaba = false; } return; } s.andaba = true; if (b.t < (s.revisa || 0)) return; s.revisa = b.t + 0.05; let i = 0.005; s.mod.forEach((m) => { if (!m.anda && !m.prueba) return; let on = 0; m.filas.forEach((f, y) => { if (y <= m.barrido) for (let q = f; q; q &= q - 1) on++; }); i += (on / (8 * (m.barrido + 1))) * 0.32 * ((m.brillo + 0.5) / 16) * 1 + 0.004; }); const ohm = 5 / i; if (Math.abs(ohm / p.i.ohm - 1) > 0.12) { p.i.ohm = ohm; b.cambio(); } },
      porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), lecturas: (p) => [["Consumo", amps(p.m.i)], ["Estado", p.s.mod && p.s.mod[0].anda ? `encendido, brillo ${p.s.mod[0].brillo} de 15` : "apagado"]],
    },
    servo: {
      nombre: () => "servo SG90", patas: ["S", "+", "-"], textos: { S: "señal" }, mesa: { w: 15, h: 10, altura: 1, bornes: [[1, 3.5], [1, 5], [1, 6.5]] }, VUELTA: 480, // grados por segundo a 5 V
      armar(p, n, C) { p.ref = n["-"]; p.r = C.R(n["+"], n["-"], 1000); C.R(n.S, n["-"], 1e5); p.s.ang = p.s.ang ?? 90; p.alto = false; },
      // Mide el ancho de cada pulso respecto de su propia tierra. Sin tierra común no hay señal que medir
      evaluar(p, b) { const x = b.C.x, alto = x[p.n.S] - x[p.n["-"]] > 2, { s } = p; if (alto === p.alto) return false; p.alto = alto; if (alto) s.sube = b.t; else if (s.sube !== undefined) { const us = (b.t - s.sube) * 1e6; if (us > 350 && us < 3000) { s.us = us; s.meta = ((us - 544) * 180) / 1856; s.ultimo = b.t; } } return false; },
      tras(p, dt, b) {
        const { s } = p, v = p.r.v, viva = v > 3.6; p.m = { i: p.r.i, v }; const oye = viva && s.ultimo !== undefined && b.t - s.ultimo < 0.06 && s.meta !== undefined, tope = oye ? Math.max(-3, Math.min(183, s.meta)) : s.ang, falta = tope - s.ang, paso = this.VUELTA * (v / 5) * dt, mueve = oye && Math.abs(falta) > 0.4, forzado = oye && (s.meta > 188 || s.meta < -8) && Math.abs(falta) < 1;
        if (mueve) s.ang += Math.sign(falta) * Math.min(Math.abs(falta), paso); s.parte = mueve ? (s.parte || 0) + dt : 0; const i = !viva ? 0.005 : forzado ? 0.7 : mueve ? (s.parte < 0.06 ? 0.85 : 0.22) : 0.012; s.i = i; const ohm = Math.max(3, v) / i; if (Math.abs(ohm / p.r.ohm - 1) > 0.2) { p.r.ohm = ohm; b.cambio(); }
        if (!p.dano && castigo(p, forzado ? 1.6 : 0, dt, 9, () => ({ t: "El servo se quemó.", c: "Le pedían pasar de su tope mecánico. El motor quedó empujando con toda su corriente hasta recalentarse." }))) b.rearmar();
      },
      porPata: (p) => ({ "+": p.r.i, "-": -p.r.i }), lecturas: (p) => [["Ángulo", `${Math.round(p.s.ang)}°`], ["Pulso", p.s.us ? `${Math.round(p.s.us)} µs` : "sin señal"], ["Corriente", amps(p.m.i)], ["Tensión", volts(p.m.v)]],
    },
    diodo: {
      nombre: (o) => `diodo ${o.modelo || "1N4007"}`, patas: ["A", "K"], textos: { A: "ánodo", K: "cátodo, el lado de la franja" }, flexible: [3, 10], alto: 0.5, MODELOS: { "1N4007": [{ is: 2.9e-9, n: 1.8, rs: 0.04 }, 1.5], "1N4148": [{ is: 2.5e-9, n: 1.75, rs: 0.6, vz: 100 }, 0.3], "1N5819": [{ is: 1.5e-6, n: 1.05, rs: 0.12, vz: 40 }, 1.5] },
      armar(p, n, C) { p.e = p.dano ? C.R(n.A, n.K, 1e9) : C.D(n.A, n.K, this.MODELOS[p.o.modelo || "1N4007"][0]); }, tras(p, dt, b) { p.m = { i: p.e.i, v: p.e.v }; p.s.medio = suave(p.s.medio || 0, Math.abs(p.e.i), dt, 0.05); if (!p.dano && castigo(p, p.s.medio / this.MODELOS[p.o.modelo || "1N4007"][1], dt, 0.5, () => ({ t: `El ${this.nombre(p.o)} se quemó.`, c: `Pasaban ${amps(p.s.medio)}. Puede que esté al revés.` }))) b.rearmar(); },
      valores: () => ["modelo", ["1N4007", "1N4148", "1N5819"], (v) => v], lecturas: (p) => [["Corriente", amps(p.m.i)], ["Tensión", volts(p.m.v)]],
    },
    mosfet: {
      nombre: (o) => `MOSFET ${o.modelo || "IRLZ44N"}`, patas: ["G", "D", "S"], textos: { G: "compuerta", D: "drenador", S: "surtidor" }, huella: F(0, 1, 2), marco: [1.2, 1.6], alto: 2,
      // El IRLZ44N conduce del todo con 5 V en la compuerta. El IRFZ44N está pensado para 10 V: aquí va en su peor caso, con umbral de 4 V
      MODELOS: { IRLZ44N: { vt: 1.6, kp: 13 }, IRFZ44N: { vt: 4, kp: 1.45 } },
      armar(p, n, C) { const q = p.dano; p.e = C.M(n.D, n.G, n.S, q ? { vt: 1e3 } : this.MODELOS[p.o.modelo || "IRLZ44N"]); p.y = q ? C.R(n.D, n.S, 0.3) : C.D(n.S, n.D, { is: 1e-11, n: 1.1, rs: 0.02, vz: 55 }); C.R(n.G, n.S, 1e9); }, // dañado queda en corto
      tras(p, dt, b) { const { e, s } = p, w = Math.abs(e.i * e.vds); s.w = suave(s.w || 0, w, dt, 0.1); s.temp = suave(s.temp || b.ambiente.temp, b.ambiente.temp + s.w * (p.o.disipador ? 9 : 82), dt, p.o.disipador ? 25 : 4); p.m = { i: e.i - p.y.i, v: e.vds, vgs: e.vgs, temp: s.temp }; if (p.dano) return; const pico = e.vds > 53 && p.y.i < -0.01; if (pico && !s.enPico) s.golpes = (s.golpes || 0) + 1; s.enPico = pico; s.vMax = Math.max((s.vMax || 0) * Math.exp(-dt / 0.5), e.vds);
        const muere = (d) => { p.dano = d; b.rearmar(); }; if (s.golpes > 220) muere({ t: `El ${this.nombre(p.o)} se dañó.`, c: "Cada vez que corta, la bobina del motor levanta un pico de más de 55 V. Falta un diodo de rueda libre en paralelo con el motor, con el cátodo hacia el positivo." }); else if (s.temp > 175) muere({ t: `El ${this.nombre(p.o)} se quemó.`, c: `Disipaba ${cifra(s.w, "W")} y pasó los 175 °C. Con 5 V en la compuerta no conduce por completo.` }); },
      porPata: (p) => ({ D: p.e.i - (p.dano ? -p.y.i : p.y.i), S: -p.e.i + (p.dano ? -p.y.i : p.y.i) }), valores: () => ["modelo", ["IRLZ44N", "IRFZ44N"], (v) => v], lecturas: (p) => [["Corriente", amps(p.m.i)], ["Vds", volts(p.m.v)], ["Vgs", volts(p.m.vgs)], ["Temperatura", `${Math.round(p.m.temp)} °C`]],
    },
    motor: {
      nombre: () => "motor de 6 V", patas: ["1", "2"], mesa: { w: 14, h: 9, altura: 1, bornes: [[1, 3], [1, 6]] }, KE: 0.0055, J: 1.1e-6, R: 4, // V por rad/s, kg·m², Ω
      armar(p, n, C) { const m = C.nodo(), s = p.s; p.l = C.L(n[1], m, 0.0015, { r: this.R, i0: s.il || 0, escala: 0.08 }); s.w = s.w || 0; p.fem = C.V(m, n[2], this.KE * s.w, 0.01); },
      // Mientras gira genera su propia tensión, que se opone: por eso el arranque pide mucho más que la marcha
      tras(p, dt, b) { const s = p.s, i = p.l.i, freno = (p.o.freno || 0) * 0.0035, roce = 0.00042 + Math.abs(s.w) * 1e-7 + freno, par = this.KE * i; s.il = p.l.il; let w = s.w + (dt * (par - (s.w ? Math.sign(s.w) * roce : Math.sign(par) * Math.min(Math.abs(par), roce)))) / this.J; if (s.w && Math.sign(w) !== Math.sign(s.w) && Math.abs(par) <= roce) w = 0; s.w = w; s.giro = ((s.giro || 0) + w * dt) % (Math.PI * 2); s.rpm = (w * 60) / (2 * Math.PI); s.medio = suave(s.medio || 0, Math.abs(i), dt, 0.05); p.m = { i, v: p.l.v + p.fem.v, rpm: s.rpm }; const f = this.KE * w; if (Math.abs(f - p.fem.volt) > 0.002) { p.fem.volt = f; b.C.quieto = false; } },
      porPata: (p) => ({ 1: p.l.i, 2: -p.l.i }), mandoSi: (o) => (o.freno !== undefined ? { tipo: "giro", clave: "freno", min: 0, max: 1, paso: 0.05, dice: (v) => (v ? `frenado al ${Math.round(v * 100)} %` : "eje libre") } : null), lecturas: (p) => [["Velocidad", `${Math.round(Math.abs(p.s.rpm || 0)).toLocaleString("es-CL")} rpm`], ["Corriente media", amps(p.s.medio || 0)]],
    },
    // Puente H en módulo: dos filas de pines. El TB6612 usa MOSFET y casi no pierde tensión; el L298N, transistores bipolares
    puente: {
      nombre: (o) => `puente H ${o.modelo || "TB6612"}`, patas: ["VM", "VCC", "GND", "AO1", "AO2", "PWMA", "AIN2", "AIN1", "STBY"], textos: { VM: "alimentación del motor", VCC: "lógica", STBY: "espera" }, mesa: { w: 14, h: 13, altura: 1.2, paso: 1, bornes: [[1, 2], [1, 3.5], [1, 5], [1, 8], [1, 9.5], [13, 2], [13, 3.5], [13, 5], [13, 6.5]] },
      armar(p, n, C) {
        const l = p.o.modelo === "L298N", g = n.GND; p.ref = g; p.l298 = l; p.i = C.R(n.VCC, g, 5000); p.iv = C.R(n.VM, g, l ? 300 : 1e5); ["PWMA", "AIN2", "AIN1", "STBY"].forEach((k) => C.R(n[k], g, 2e5)); p.x = {};
        // Cada salida tiene un interruptor arriba y otro abajo, con su diodo. En el L298N, además, una caída fija cercana a 1 V en cada uno
        ["AO1", "AO2"].forEach((k) => { const ar = l ? C.nodo() : n.VM, ab = l ? C.nodo() : g; if (l) { C.V(n.VM, ar, 0.95, 0.35); C.V(ab, g, 0.85, 0.35); } p.x[k] = { sube: C.S(ar, n[k], false, l ? 0.05 : 0.25), baja: C.S(n[k], ab, false, l ? 0.05 : 0.25), da: C.D(n[k], n.VM, { is: 1e-9, n: 1.5, rs: 0.05 }), db: C.D(g, n[k], { is: 1e-9, n: 1.5, rs: 0.05 }) }; }); p.modo = null;
        // Con PWM rápido el motor ve el promedio: una fuente que vale el ciclo por la alimentación, y que toma de ella esa misma fracción de corriente
        p.av = { AO1: C.V(n.AO1, g, 0, 0.5), AO2: C.V(n.AO2, g, 0, 0.5), toma: C.I(n.VM, g, 0) }; p.av.AO1.on = p.av.AO2.on = false; p.d = null;
      },
      evaluar(p, b) {
        const { n } = p, x = b.C.x, g = x[n.GND], vcc = x[n.VCC] - g, vm = x[n.VM] - g, on = (k) => x[n[k]] - g > 1.8, viva = vcc > 2.5 && vm > (p.l298 ? 4 : 2.4) && (p.l298 || on("STBY")), q = b.rapida(`${p.id}.PWMA`), [a, z] = ["AIN1", "AIN2"].map(on), pwm = q ? q.trabajo > 1e-3 : on("PWMA"), d = q ? q.trabajo : null; const modo = !viva ? "espera" : a && z ? "freno" : a && pwm ? "adelante" : z && pwm ? "atras" : a || z ? "freno" : "libre"; const va = modo === "adelante" ? "AO1" : modo === "atras" ? "AO2" : null; if (modo === p.modo && d === p.d) { if (d === null || !va) return false; const i = d * -p.av[va].i; if (Math.abs(i - p.av.toma.amp) < 2e-3) return false; p.av.toma.amp = i; return true; } p.modo = p.s.modo = modo; p.d = d; ["AO1", "AO2"].forEach((k) => { p.av[k].on = d !== null && k === va; if (p.av[k].on) p.av[k].volt = d * vm; }); if (d === null || !va) p.av.toma.amp = 0;
        const pone = (k, ar, ab) => { p.x[k].sube.on = ar; p.x[k].baja.on = ab; }; if (modo === "adelante") { pone("AO1", d === null, false); pone("AO2", false, true); } else if (modo === "atras") { pone("AO1", false, true); pone("AO2", d === null, false); } else if (modo === "freno") { pone("AO1", false, true); pone("AO2", false, true); } else { pone("AO1", false, false); pone("AO2", false, false); } return true;
      },
      tras(p, dt, b) { const i = Math.max(...["AO1", "AO2"].map((k) => Math.max(Math.abs(p.x[k].sube.i), Math.abs(p.x[k].baja.i), Math.abs(p.av[k].i)))), cae = p.l298 ? 1.8 + 0.7 * i : 0.5 * i, { s } = p; s.w = suave(s.w || 0, i * cae, dt, 0.2); s.temp = suave(s.temp || b.ambiente.temp, b.ambiente.temp + s.w * (p.l298 ? 14 : 60), dt, 5); s.medio = suave(s.medio || 0, i, dt, 0.05); p.m = { i, v: p.iv.v, cae }; if (!p.dano && castigo(p, s.medio / (p.l298 ? 2.2 : 1.4), dt, 3, () => ({ t: `El ${this.nombre(p.o).replace("puente H ", "")} se quemó.`, c: `Pasaban ${amps(s.medio)} por el motor, más de lo que aguanta.` }))) b.rearmar(); },
      porPata(p) { const s = (k) => p.x[k].baja.i - p.x[k].sube.i + p.x[k].da.i - p.x[k].db.i + p.av[k].i; return { VCC: p.i.i, VM: p.av.toma.amp + p.iv.i + p.x.AO1.sube.i + p.x.AO2.sube.i - p.x.AO1.da.i - p.x.AO2.da.i, AO1: s("AO1"), AO2: s("AO2"), GND: -p.i.i - p.iv.i - p.x.AO1.baja.i - p.x.AO2.baja.i + p.x.AO1.db.i + p.x.AO2.db.i }; },
      falla: (p) => p.s.modo === "espera" && p.i.v > 2.5 && p.iv.v > 4 && !p.l298 && { t: "El puente está en espera.", c: "Con STBY en bajo o sin conectar, el TB6612 suelta sus salidas. Llévalo a 5 V.", suave: true }, valores: () => ["modelo", ["TB6612", "L298N"], (v) => v], lecturas: (p) => [["Estado", { adelante: "adelante", atras: "atrás", freno: "freno", libre: "rueda libre", espera: "en espera" }[p.s.modo] || "—"], ["Corriente", amps(p.s.medio || 0)], ["Tensión que se pierde", volts(p.m.cae)], ["Temperatura", `${Math.round(p.s.temp)} °C`]],
    },
    // 28BYJ-48 con su módulo ULN2003. La posición va en medios pasos del rotor; la caja reduce 63,68 a 1
    pasos: {
      nombre: () => "motor 28BYJ-48 con ULN2003", patas: ["IN1", "IN2", "IN3", "IN4", "-", "+"], mesa: { w: 24, h: 13, altura: 1.4, paso: 1, bornes: [[1, 2.5], [1, 4], [1, 5.5], [1, 7], [1, 9], [1, 10.5]] }, VUELTA: 64 * 63.68395, RAPIDO: 1120, PATRON: { 1: 0, 3: 1, 2: 2, 6: 3, 4: 4, 12: 5, 8: 6, 9: 7 },
      armar(p, n, C) { p.ref = n["-"]; p.r = C.R(n["+"], n["-"], 5e3); [1, 2, 3, 4].forEach((k) => { const m = C.nodo(); C.R(n[`IN${k}`], m, 2700); C.D(m, n["-"], { is: 1e-15, n: 2, rs: 20 }); }); p.s.pos = p.s.pos || 0; },
      evaluar(p, b) { const x = b.C.x, g = x[p.n["-"]]; let bits = 0; for (let k = 0; k < 4; k++) if (x[p.n[`IN${k + 1}`]] - g > 2) bits |= 1 << k; if (bits === p.s.bits) return false; p.s.bits = bits; const n = [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4][bits], ohm = n ? 52 / n : 5e3; if (p.r.ohm !== ohm) { p.r.ohm = ohm; return true; } return false; },
      // El rotor va hacia el equilibrio más cercano de las bobinas encendidas, a lo más con cierta rapidez. Si lo apuran, se salta
      tras(p, dt, b) { const { s } = p, viva = p.r.v > 3.4, meta = viva ? this.PATRON[s.bits] : undefined; p.m = { i: p.r.i, v: p.r.v }; if (meta !== undefined) { const falta = ((((meta - s.pos) % 8) + 12) % 8) - 4; if (Math.abs(falta) < 3.99) s.pos += Math.sign(falta) * Math.min(Math.abs(falta), this.RAPIDO * dt); } s.vueltas = s.pos / this.VUELTA; s.temp = suave(s.temp || b.ambiente.temp, b.ambiente.temp + p.r.i * p.r.v * 42, dt, 25); },
      porPata: (p) => ({ "+": p.r.i, "-": -p.r.i }), lecturas: (p) => [["Eje de salida", `${(p.s.vueltas || 0).toLocaleString("es-CL", { maximumFractionDigits: 3 })} vueltas`], ["Bobinas", [0, 1, 2, 3].map((k) => ((p.s.bits >> k) & 1 ? "●" : "○")).join(" ")], ["Corriente", amps(p.m.i)], ["Temperatura", `${Math.round(p.s.temp || 20)} °C`]],
    },
    rele: {
      nombre: () => "módulo de relé", patas: ["VCC", "GND", "IN", "NC", "COM", "NA"], textos: { NC: "normalmente cerrado", COM: "común", NA: "normalmente abierto" }, mesa: { w: 18, h: 9, altura: 1.4, bornes: [[1, 2.5], [1, 4.5], [1, 6.5], [17, 2], [17, 4.5], [17, 7]] },
      armar(p, n, C) { p.ref = n.GND; const m = C.nodo(); p.led = C.D(n.VCC, m, { is: 1e-14, n: 1.6, rs: 10 }); C.R(m, n.IN, 1000); p.b = C.S(n.VCC, n.GND, false, 70); p.nc = C.S(n.COM, n.NC, true, 0.05); p.na = C.S(n.COM, n.NA, false, 0.05); this.contacto(p); }, contacto(p) { p.na.on = Boolean(p.s.dentro); p.nc.on = !p.s.dentro; },
      // El optoacoplador enciende la bobina cuando IN baja; el contacto demora unos 7 ms en pasar de un lado al otro
      evaluar(p, b) { const on = p.led.i > 0.0008 && p.b.v > 3.4; if (on === p.b.on) return false; p.b.on = on; const v = (p.s.orden = (p.s.orden || 0) + 1); b.en(b.t + 0.007, () => { if (p.s.orden !== v || p.s.dentro === on) return; p.s.dentro = on; p.s.golpes = (p.s.golpes || 0) + 1; if (p.na) { this.contacto(p); b.cambio(); } }); return true; },
      tras(p) { p.m = { i: p.b.i, v: p.b.v }; }, porPata: (p) => ({ VCC: p.led.i + p.b.i, IN: -p.led.i, GND: -p.b.i, COM: p.na.i + p.nc.i, NA: -p.na.i, NC: -p.nc.i }), sonoro: true, suena: () => null,
      lecturas: (p) => [["Contacto", p.s.dentro ? "COM con NA" : "COM con NC"], ["Bobina", p.b.on ? amps(p.b.i) : "sin corriente"], ["Mando", amps(p.led.i)]],
    },
    lampara: {
      nombre: () => "lámpara de 12 V", patas: ["1", "2"], mesa: { w: 9, h: 9, altura: 1, bornes: [[1, 3], [1, 6]] },
      armar(p, n, C) { p.e = C.R(n[1], n[2], p.s.ohm || 2.4); }, // el filamento frío resiste diez veces menos
      tras(p, dt, b) { const w = p.e.v * p.e.i, { s } = p; s.calor = suave(s.calor || 0, Math.min(1.4, w / 6), dt, 0.06); const ohm = 2.4 + 21.6 * Math.min(1, Math.max(0, s.calor)) ** 0.5; p.m = { i: p.e.i, v: p.e.v, w }; if (Math.abs(ohm / p.e.ohm - 1) > 0.03) { s.ohm = p.e.ohm = ohm; b.cambio(); } }, luz: (p) => Math.max(0, Math.min(1, ((p.s.calor || 0) - 0.12) / 0.8)), lecturas: (p) => [["Potencia", cifra(p.m.w, "W", 2)], ["Corriente", amps(Math.abs(p.m.i))]],
    },
    // Una maceta con su sensor, una bomba de 5 V en un estanque y un interruptor de nivel. Aquí un día dura 20 segundos
    jardin: {
      nombre: () => "maceta con bomba", patas: ["VCC", "GND", "AOUT", "B+", "B-", "N1", "N2"], textos: { AOUT: "sensor", "B+": "bomba +", "B-": "bomba −", N1: "nivel", N2: "nivel" }, mesa: { w: 28, h: 15, altura: 1.4, bornes: [[2, 2.2], [4.5, 2.2], [7, 2.2], [13, 2.2], [15.5, 2.2], [20, 2.2], [22.5, 2.2]] },
      armar(p, n, C) { const s = p.s; if (s.hum === undefined) Object.assign(s, { hum: p.o.hum ?? 42, arriba: 0, agua: 1500 }); p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 1000); p.e = C.V(n.AOUT, n.GND, this.volt(p), 1500); p.e.on = false; p.b = C.L(n["B+"], n["B-"], 0.002, { r: 24, i0: s.ib || 0, escala: 0.05 }); p.nivel = C.S(n.N1, n.N2, s.agua > 60, 0.1); }, volt: (p) => 2.85 - 1.65 * (p.o.fuera ? 0 : p.s.hum / 100) ** 0.92,
      evaluar(p) { const on = p.i.v > 3; if (on === p.e.on) return false; p.e.on = on; return true; },
      tras(p, dt, b) { const { s } = p, i = p.b.i, anda = i > 0.12 && s.agua > 0; s.ib = p.b.il; s.anda = anda; p.m = { i, v: p.b.v }; const ml = anda ? 20 * dt : 0; s.agua = Math.max(0, s.agua - ml); s.arriba += ml / 10; const baja = s.arriba * (1 - Math.exp(-dt / 4)); s.arriba -= baja; s.hum = Math.max(2, Math.min(100, s.hum + baja - 0.25 * dt)); s.dado = (s.dado || 0) + ml; const v = this.volt(p); if (Math.abs(v - p.e.volt) > 0.004) { p.e.volt = v; b.cambio(); } if (p.nivel.on !== s.agua > 60) { p.nivel.on = s.agua > 60; b.cambio(); } },
      porPata: (p) => ({ VCC: p.i.i, AOUT: p.e.i, GND: -p.i.i - p.e.i, "B+": p.b.i, "B-": -p.b.i, N1: p.nivel.i, N2: -p.nivel.i }), lecturas: (p) => [["Humedad", `${Math.round(p.s.hum)} %`], ["Estanque", `${Math.round(p.s.agua)} ml`], ["Bomba", p.s.anda ? amps(p.m.i) : "detenida"]],
    },
    // Ventilador de 4 cables: la velocidad se le pide por PWM de 25 kHz y él avisa su giro con dos pulsos por vuelta. Va en una caja que se calienta
    ventilador: {
      nombre: () => "ventilador de 4 cables", patas: ["GND", "12V", "TACO", "PWM"], textos: { TACO: "tacómetro" }, mesa: { w: 20, h: 16, altura: 1.4, bornes: [[1, 4], [1, 6], [1, 8], [1, 10]] },
      armar(p, n, C, b) { const s = p.s; p.ref = n.GND; p.r = C.R(n["12V"], n.GND, 90); p.t = C.S(n.TACO, n.GND, Boolean(s.pulso), 30); const m = C.nodo(); C.V(m, n.GND, 5, 5000); p.pw = C.R(m, n.PWM, 1000); s.caja = s.caja ?? b.ambiente.temp; s.rpm = s.rpm || 0; }, // sin señal, su propia resistencia lo lleva a máxima
      tras(p, dt, b) {
        const { s } = p, viva = p.r.v > 7, q = b.rapida(`${p.id}.PWM`), x = b.C.x, v = x[p.n.PWM] - x[p.n.GND]; s.zumba = false; let pide = 1; if (q && q.f > 15e3 && q.f < 35e3) pide = q.trabajo; else if (q || (s.lento && b.t - s.lento.t < 0.02)) { const f = q ? q.f : s.lento.f; s.zumba = f < 15e3; pide = 0.55 + 0.25 * Math.sin(b.t * 9); } else pide = v > 2 ? 1 : 0; const alto = v > 2; if (!q && alto && !s.alto) { if (s.sube && b.t - s.sube < 0.02) s.lento = { t: b.t, f: 1 / (b.t - s.sube) }; s.sube = b.t; } s.alto = alto;
        const meta = !viva || p.o.trabado ? 0 : pide < 0.02 ? 0 : 300 + 1500 * Math.max(0, (pide - 0.2) / 0.8); s.rpm = suave(s.rpm, meta, dt, p.o.trabado ? 0.05 : 0.6); s.vuelta = (s.vuelta || 0) + (s.rpm / 60) * dt; const pulso = (s.vuelta * 2) % 1 < 0.5 && s.rpm > 20; if (pulso !== Boolean(s.pulso)) { s.pulso = pulso; p.t.on = pulso; b.cambio(); }
        const calor = (p.o.carga ?? 0.5) * 60; s.caja = suave(s.caja, b.ambiente.temp + calor / (1 + s.rpm / 320), dt, 5); const ohm = 90 + 900 * (1 - Math.min(1, s.rpm / 1800)); if (Math.abs(ohm / p.r.ohm - 1) > 0.1) { p.r.ohm = ohm; b.cambio(); } p.m = { i: p.r.i, v: p.r.v };
      },
      porPata: (p) => ({ "12V": p.r.i, GND: -p.r.i - p.t.i, TACO: p.t.i, PWM: -p.pw.i }), mando: { tipo: "giro", clave: "carga", min: 0, max: 1, paso: 0.05, texto: "Calor", dice: (v) => `${Math.round(v * 100)} % de carga` }, falla: (p) => p.s.zumba && { t: "El ventilador zumba.", c: "Recibe un PWM de baja frecuencia. Los de 4 cables esperan 25 kHz, fuera de lo que se oye.", suave: true },
      lecturas: (p) => [["Velocidad", `${Math.round(p.s.rpm)} rpm`], ["Dentro de la caja", `${p.s.caja.toLocaleString("es-CL", { maximumFractionDigits: 1 })} °C`]],
    },
    // Perilla KY-040. Cada clic pasa por cuatro estados; los contactos rebotan en cada flanco
    encoder: {
      nombre: () => "encoder KY-040", patas: ["CLK", "DT", "SW", "+", "GND"], huella: F(0, 1, 2, 3, 4), silueta: [-3.8, -10.4, 3.8, -0.4], marco: [2, 9.6], alto: 2, CLIC: 0.0072,
      armar(p, n, C) { const s = p.s; if (s.pos === undefined) { s.pos = 0; s.fase = 0; } p.ref = n.GND; ["CLK", "DT", "SW"].forEach((k) => C.R(n[k], n["+"], 10e3)); p.i = C.R(n["+"], n.GND, 1e5); p.a = C.S(n.CLK, n.GND, false, 1); p.b = C.S(n.DT, n.GND, false, 1); p.w = C.S(n.SW, n.GND, Boolean(p.o.apretado), 1); this.fase(p); }, fase(p) { const q = ((p.s.fase % 4) + 4) % 4; p.a.on = q === 1 || q === 2; p.b.on = q === 2 || q === 3; },
      ajustar(p, b) { if (!p.w || !p.puesta) return; p.w.on = Boolean(p.o.apretado); b.cambio(); this.sigue(p, b); },
      // Avanza de a un cuarto hasta la posición pedida
      sigue(p, b) { const { s } = p, meta = Math.round(p.o.giro || 0) * 4; if (s.anda || s.fase === meta) return; s.anda = true; const paso = () => { if (!p.a) { s.anda = false; return; } const m = Math.round(p.o.giro || 0) * 4; if (s.fase === m) { s.anda = false; return; } const antes = [p.a.on, p.b.on]; s.fase += Math.sign(m - s.fase); this.fase(p); b.cambio(); const e = p.a.on !== antes[0] ? p.a : p.b, v = e.on; s.azar = ((s.azar || 91) * 16807) % 2147483647; if (s.azar % 3) { b.en(b.t + 9e-5, () => { e.on = !v; b.cambio(); }); b.en(b.t + 1.9e-4, () => { e.on = v; b.cambio(); }); } s.pos = Math.floor(s.fase / 4 + 0.5); b.en(b.t + this.CLIC / 4, paso); }; paso(); },
      tras(p) { p.m = { i: p.i.i, v: p.i.v }; }, porPata: () => ({}), mando: { tipo: "giro", clave: "giro", min: 0, max: 60, paso: 1, dice: (v) => `clic ${v}` }, lecturas: (p) => [["Posición", `clic ${p.s.pos}`], ["CLK y DT", `${p.a.on ? 0 : 1} y ${p.b.on ? 0 : 1}`]],
    },
    // Control remoto de 21 teclas con protocolo NEC. Lo que emite llega a cualquier receptor con tensión
    remoto: {
      nombre: () => "control remoto", patas: [], mesa: { w: 13, h: 25, altura: 1.6, bornes: [] }, COLUMNAS: 3, armar() {}, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas: (p) => [["Última tecla", p.s.ultima || "ninguna"]],
      CODIGOS: { "CH−": 0x45, CH: 0x46, "CH+": 0x47, "⏮": 0x44, "⏭": 0x40, "⏯": 0x43, "−": 0x07, "+": 0x15, EQ: 0x09, 0: 0x16, "100+": 0x19, "200+": 0x0d, 1: 0x0c, 2: 0x18, 3: 0x5e, 4: 0x08, 5: 0x1c, 6: 0x5a, 7: 0x42, 8: 0x52, 9: 0x4a }, ORDEN: ["CH−", "CH", "CH+", "⏮", "⏭", "⏯", "−", "+", "EQ", "0", "100+", "200+", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
      teclas() { return this.ORDEN.map((t, i) => ({ id: t, t, x: 3 + (i % 3) * 3.5, y: 5 + Math.floor(i / 3) * 2.8, w: 2.9, h: 2.2 })); },
      tecla(p, b, id, on) { const { s } = p; if (!on) { s.aprieta = null; s.version = (s.version || 0) + 1; return; } s.aprieta = s.ultima = id; const v = (s.version = (s.version || 0) + 1); this.emite(b, this.CODIGOS[id]); const repite = () => { if (s.version !== v) return; b.receptores((r) => r.c.recibe(r, b, [[9000, 1], [2250, 0], [562, 1]])); b.en(b.t + 0.108, repite); }; b.en(b.t + 0.108, repite); },
      // 9 ms, pausa de 4,5 y 32 bits: dirección, su complemento, orden y su complemento. El 1 se distingue por una pausa más larga
      emite(b, orden, daña = 0) { const bits = (0x00 | (0xff << 8) | (orden << 16) | ((orden ^ 0xff) << 24)) ^ daña, l = [[9000, 1], [4500, 0]]; for (let i = 0; i < 32; i++) l.push([562, 1], [(bits >>> i) & 1 ? 1687 : 562, 0]); l.push([562, 1]); b.receptores((r) => r.c.recibe(r, b, l)); },
    },
    irx: {
      nombre: () => "receptor VS1838B", patas: ["OUT", "GND", "VCC"], textos: { OUT: "salida", GND: "tierra", VCC: "alimentación" }, huella: F(0, 1, 2), marco: [0.9, 1.5], alto: 2, viva: (p) => Boolean(p.m && p.m.v > 2.6),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 8000); p.q = salida(C, n.OUT, n.VCC, n.GND, 400); poner(p.q, 1); }, tras(p) { p.m = { i: p.i.i, v: p.i.v }; }, porPata: (p) => ({ VCC: p.i.i + p.q.sube.i, GND: -p.i.i - p.q.baja.i, OUT: p.q.baja.i - p.q.sube.i }),
      // Entrega la señal invertida: en bajo mientras ve infrarrojo de 38 kHz
      recibe(p, b, l) { if (!this.viva(p)) return; let t = b.t; const v = (p.s.trama = (p.s.trama || 0) + 1); l.forEach(([us, luz]) => { b.en(t, () => { if (p.s.trama === v && p.q) { poner(p.q, luz ? 0 : 1); b.cambio(); } }); t += us / 1e6; }); b.en(t, () => { if (p.s.trama === v && p.q) { poner(p.q, 1); b.cambio(); } }); }, lecturas: (p) => [["Alimentación", volts(p.m.v)]],
    },
    teclado: {
      nombre: () => "teclado de 4x4", patas: ["F1", "F2", "F3", "F4", "C1", "C2", "C3", "C4"], mesa: { w: 22, h: 23, altura: 0.6, paso: 1, bornes: Array.from({ length: 8 }, (_, i) => [5.5 + i * 1.6, 1]) }, COLUMNAS: 4, ORDEN: ["1", "2", "3", "A", "4", "5", "6", "B", "7", "8", "9", "C", "*", "0", "#", "D"],
      teclas() { return this.ORDEN.map((t, i) => ({ id: t, t, x: 3.8 + (i % 4) * 4.8, y: 5.2 + Math.floor(i / 4) * 4.6, w: 4.2, h: 4 })); }, armar(p, n, C) { p.x = this.ORDEN.map((t, i) => C.S(n[`F${Math.floor(i / 4) + 1}`], n[`C${(i % 4) + 1}`], p.s.aprieta === t, 60)); }, tras(p) { p.m = { i: 0, v: 0 }; },
      tecla(p, b, id, on) { const e = p.x && p.x[this.ORDEN.indexOf(id)]; p.s.aprieta = on ? id : null; if (e) { e.on = on; b.cambio(); } }, porPata(p) { const r = {}; p.x.forEach((e, i) => { const f = `F${Math.floor(i / 4) + 1}`, c = `C${(i % 4) + 1}`; r[f] = (r[f] || 0) + e.i; r[c] = (r[c] || 0) - e.i; }); return r; }, lecturas: (p) => [["Tecla", p.s.aprieta || "ninguna"]],
    },
    // Una puerta con su cerrojo, movido por el servo que se le indique
    puerta: { nombre: () => "puerta", patas: [], mesa: { w: 12, h: 14, altura: 0.6, bornes: [] }, armar() {}, tras(p, dt, b) { p.m = { i: 0, v: 0 }; const s = b.parte(p.o.servo).s; p.s.abre = Math.max(0, Math.min(1, ((s.ang ?? 90) - 10) / 80)); }, lecturas: (p) => [["Cerrojo", p.s.abre > 0.7 ? "abierto" : "cerrado"]] },
    // Reloj con cristal compensado y pila. Guarda la hora en BCD; sin pila y sin energía, la pierde
    ds3231: {
      nombre: () => "reloj DS3231", patas: ["GND", "VCC", "SDA", "SCL"], textos: { GND: "tierra", VCC: "alimentación" }, mesa: { w: 14, h: 13, altura: 1.4, paso: 1, bornes: [[1, 3], [1, 4.5], [1, 6], [1, 7.5]] }, viva: (p) => Boolean(p.m && p.m.v > 2.5), VACIA: 946684800,
      hora(p, b, t = b.t) { return p.s.base + t * this.marcha(p); }, marcha: (p) => (p.o.rapido || 1) * 1.000002, poner(p, b, s, ajeno) { p.s.base = s - b.t * this.marcha(p); if (!ajeno) { p.s.perdida = false; p.s.escritas = (p.s.escritas || 0) + 1; } },
      armar(p, n, C, b) { const { s } = p; if (s.base === undefined) { s.perdida = !p.o.fecha; this.poner(p, b, p.o.fecha ? Date.parse(p.o.fecha) / 1000 : this.VACIA, true); s.reg = 0; } p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 1500); C.R(n.VCC, n.SDA, 4700); C.R(n.VCC, n.SCL, 4700); },
      tras(p, dt, b) { const { s } = p; p.m = { i: p.i.i, v: p.i.v }; s.visto = this.hora(p, b); if (!this.viva(p)) { if (p.o.sinPila) s.apagado = true; } else if (s.apagado) { s.apagado = false; s.perdida = true; this.poner(p, b, this.VACIA, true); } },
      registros(p, b, t) { const d = new Date(Math.floor(this.hora(p, b, t)) * 1000), h = (n) => (Math.floor(n / 10) << 4) | n % 10, T = Math.round(b.ambiente.temp * 4); return [h(d.getUTCSeconds()), h(d.getUTCMinutes()), h(d.getUTCHours()), d.getUTCDay() + 1, h(d.getUTCDate()), h(d.getUTCMonth() + 1), h(d.getUTCFullYear() % 100), 0, 0, 0, 0, 0, 0, 0, 0x1c, p.s.perdida ? 0x88 : 0x08, 0, (T >> 2) & 255, (T & 3) << 6]; },
      i2c: {
        dir: () => 0x68, recibe(p, l, b, m) { const { c, s } = p; if (!l.length) return; s.reg = l[0]; if (l.length < 2) return; const t = Math.max(b.t, m.R.t / 1e6), r = c.registros(p, b, t), n = (v) => (v >> 4) * 10 + (v & 15); let toca = false; l.slice(1).forEach((v, i) => { const k = l[0] + i; r[k] = v; if (k < 7) toca = true; if (k === 15 && !(v & 128)) s.perdida = false; }); if (toca) { const v = Date.UTC(2000 + n(r[6]), n(r[5] & 31) - 1, n(r[4]), n(r[2] & 63), n(r[1]), n(r[0])) / 1000; s.perdida = false; c.poner(p, b, v - (t - b.t)); } },
        entrega(p, n, b, m) { const r = p.c.registros(p, b, Math.max(b.t, m.R.t / 1e6)), l = Array.from({ length: n }, (_, i) => r[(p.s.reg + i) % 19]); p.s.reg = (p.s.reg + n) % 19; return l; },
      },
      falla: (p) => p.o.sinPila && { t: "El reloj no tiene pila.", c: "Mientras haya energía da la hora. En el primer corte la pierde.", suave: true }, valores: () => ["sinPila", [false, true], (v) => (v ? "sin pila" : "con pila CR2032")], porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }),
      lecturas(p, b) { const r = this.registros(p, b), x = (v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`; return [["Fecha", new Date(this.hora(p, b) * 1000).toISOString().slice(0, 10)], ["Registro de horas", `${x(r[2])} → ${r[2] >> 4} y ${r[2] & 15}`], ["Registro de minutos", `${x(r[1])} → ${r[1] >> 4} y ${r[1] & 15}`], ["Registro de segundos", `${x(r[0])} → ${r[0] >> 4} y ${r[0] & 15}`]]; },
    },
    // Lector de microSD con regulador y adaptador de nivel propios
    sd: {
      nombre: () => "lector de microSD", patas: ["GND", "VCC", "MISO", "MOSI", "SCK", "CS"], textos: { GND: "tierra", VCC: "alimentación" }, mesa: { w: 18, h: 11, altura: 1.4, paso: 1, bornes: [[1, 1.75], [1, 3.25], [1, 4.75], [1, 6.25], [1, 7.75], [1, 9.25]] }, viva: (p) => Boolean(p.m && p.m.v > 4.3),
      armar(p, n, C) { const { s } = p; if (!s.arch) { s.arch = {}; s.version = 1; } p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 250); ["MOSI", "SCK", "CS"].forEach((k) => C.R(n[k], n.GND, 1e5)); p.q = C.S(n.MISO, n.GND, false, 1e3); }, ajustar(p) { if (p.o.fuera) p.s.sesion = null; }, tras(p) { p.m = { i: p.i.i, v: p.i.v }; if (!this.viva(p) || p.o.fuera) p.s.sesion = null; },
      mando: { tipo: "llave", clave: "fuera", textos: ["tarjeta puesta", "tarjeta fuera"] }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), falla: (p) => (p.m.v > 1 && p.m.v < 4.3 ? { t: "El lector no alcanza a funcionar.", c: "Trae un regulador que baja de 5 V a 3,3 V. Alimentado con 3,3 V no le queda margen: va a 5 V." } : p.s.llena ? { t: "La tarjeta está llena.", c: "print() devuelve 0 cuando no pudo escribir. Un buen programa lo revisa.", suave: true } : null),
      lecturas: (p) => [["Archivos", String(Object.keys(p.s.arch).length)], ...Object.entries(p.s.arch).slice(-3).map(([n, t]) => [n, `${(t.match(/\n/g) || []).length} líneas, ${t.length.toLocaleString("es-CL")} bytes`])],
    },
    // Lector RC522 y tres tarjetas en su carril. Cada una se acerca con la mano; el campo del lector alcanza unos 4 cm
    rfid: {
      nombre: () => "lector RC522", patas: ["SDA", "SCK", "MOSI", "MISO", "GND", "RST", "3V3"], textos: { SDA: "selección", GND: "tierra", RST: "reinicio", "3V3": "alimentación" }, mesa: { w: 40, h: 16, altura: 1.4, paso: 1, bornes: Array.from({ length: 7 }, (_, i) => [1, 2 + i * 2]) }, ALCANCE: 4, COLUMNAS: 3, viva: (p) => Boolean(p.m && p.m.v > 2.6 && p.m.v < 4),
      TARJETAS: [{ t: "Azul", color: "#3672d4", id: [0xb4, 0x3a, 0x91, 0x1f] }, { t: "Blanca", color: "#f1f2ef", id: [0x17, 0xc2, 0x5e, 0xa8] }, { t: "Maestra", color: "#c8432f", id: [0x6d, 0x08, 0xf3, 0x92] }],
      cerca(p) { let c = -1, d = this.ALCANCE; p.s.d.forEach((v, i) => { if (v <= d) { d = v; c = i; } }); return c; },
      armar(p, n, C) { const { s } = p; if (!s.d) { s.d = [8, 8, 8]; s.dormida = -1; } p.ref = n.GND; p.i = C.R(n["3V3"], n.GND, p.dano ? 30 : 150); ["SDA", "SCK", "MOSI", "RST"].forEach((k) => C.R(n[k], n.GND, 2e5)); p.q = C.S(n.MISO, n.GND, false, 1e3); },
      tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; if (p.s.dormida >= 0 && p.s.d[p.s.dormida] > this.ALCANCE) p.s.dormida = -1; if (!p.dano && castigo(p, p.i.v > 4 ? 1.5 : 0, dt, 0.8, () => ({ t: "El lector RC522 se quemó.", c: `Recibió ${volts(p.i.v)} y trabaja a 3,3 V. Su alimentación va al pin 3V3 de la placa.` }))) b.rearmar(); },
      teclas() { return this.TARJETAS.map((c, i) => ({ id: String(i), t: c.t, x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { p.s.d[id] = on ? 1 : 8; }, toma(p, x, y) { const i = Math.floor((y - 0.8) / 4.9), x0 = 14 + p.s.d[i] * 2; if (!(x >= x0 && x <= x0 + 8)) return false; p.s.toma = i; return true; }, arrastra(p, b, x) { p.s.d[p.s.toma] = Math.max(0, Math.min(8.8, (x - 18) / 2)); },
      porPata: (p) => ({ "3V3": p.i.i, GND: -p.i.i }), lecturas(p) { const c = this.cerca(p); return [["Alimentación", volts(p.m.v)], ["En el campo", c < 0 ? "ninguna" : this.TARJETAS[c].t], ["Identificador", c < 0 ? "—" : this.TARJETAS[c].id.map((v) => v.toString(16).toUpperCase().padStart(2, "0")).join(" ")]]; },
    },
    // Módulo Bluetooth de puerto serie. Su lógica es de 3,3 V: la salida TXD la lee bien un Uno, pero RXD no debe recibir 5 V
    hc05: {
      nombre: () => "módulo HC-05", patas: ["VCC", "GND", "TXD", "RXD"], textos: { GND: "tierra", VCC: "alimentación", TXD: "transmite", RXD: "recibe" }, mesa: { w: 17, h: 8, altura: 1.4, paso: 1, bornes: [[1, 1.6], [1, 3.2], [1, 4.8], [1, 6.4]] }, viva: (p) => Boolean(p.m && p.m.v > 3.5),
      armar(p, n, C, b) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 125); const v = C.nodo(); p.v3 = v; p.reg = C.V(v, n.GND, 3.3, 2); p.reg.on = !p.dano; C.R(v, n.GND, 1e4); C.R(v, n.RXD, 47e3); p.q = salida(C, n.TXD, v, n.GND, 60); poner(p.q, 1); p.oido = { nivel: () => (b.C.x[p.n.RXD] - b.C.x[p.n.GND] > 1.65 ? 1 : 0), us: 1e6 / (p.o.baud || 9600), sordo: () => p.dano || !this.viva(p), recibe: (c, ok) => this.recibe(p, b, c, ok) }; },
      tras(p, dt, b) { const x = b.C.x, v = x[p.n.RXD] - x[p.n.GND]; p.m = { i: p.i.i, v: p.i.v, rx: v }; b.oye(p.oido); p.s.rx = suave(p.s.rx || 0, Math.max(0, v), dt, 0.05); if (!p.dano && castigo(p, p.s.rx > 3.9 ? 1.5 : 0, dt, 9, () => ({ t: "La entrada RXD del HC-05 se dañó.", c: "Recibía 5 V del Uno y su lógica es de 3,3 V. Baja la señal con el divisor de 1 kΩ y 2 kΩ." }))) b.rearmar(); },
      recibe(p, b, c, ok) { p.s.pasan = (p.s.pasan || 0) + 1; const t = b.puestas.find((q) => q.c.delAire); if (t) t.c.delAire(t, b, ok ? c : 63); }, manda(p, b, texto) { const u = Math.max(b.t, p.s.libre || 0); p.s.libre = b.habla((v) => { if (p.q) poner(p.q, v); }, Array.from(texto, (c) => c.charCodeAt(0) & 255), p.oido.us, u); return p.s.libre; },
      porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), valores: () => ["baud", [9600, 38400], (v) => `${v.toLocaleString("es-CL")} baudios`], falla: (p) => p.m.rx > 3.9 && { t: "RXD recibe demasiada tensión.", c: `Le llegan ${volts(p.m.rx)} y espera 3,3 V. Falta el divisor, o le falta su resistencia a tierra.`, suave: true }, lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Tensión en RXD", volts(p.m.rx)], ["Velocidad", `${(p.o.baud || 9600).toLocaleString("es-CL")} baudios`]],
    },
    // Teléfono con una app de terminal. Espera la respuesta antes de mandar la siguiente orden, salvo que se le pida lo contrario
    telefono: {
      nombre: () => "teléfono", patas: [], mesa: { w: 14, h: 25, altura: 0.8, bornes: [] }, armar(p) { p.s.chat = p.s.chat || []; p.s.cola = p.s.cola || []; }, COLUMNAS: 2, escribe: "Escribe una orden", teclas: (p) => (p.o.botones || []).map((t) => ({ id: t, t, x: -99, y: 0, w: 0, h: 0 })), tecla(p, b, id, on) { if (on) this.manda(p, b, id); },
      manda(p, b, t, junto) { p.s.junto = Boolean(junto); p.s.cola.push(t); this.sigue(p, b); }, decir(p, de, t) { p.s.chat.push({ de, t }); if (p.s.chat.length > 40) p.s.chat.shift(); p.s.version = (p.s.version || 0) + 1; },
      sigue(p, b) { const { s } = p, r = b.puestas.find((q) => q.c.recibe && q.c.manda && q.tipo === "hc05"); if (!s.cola.length || (s.espera && !s.junto)) return; const t = s.cola.shift(); s.actual = t; this.decir(p, "yo", t); if (!r || r.dano || !r.c.viva(r)) { this.decir(p, "app", "Sin conexión"); this.sigue(p, b); return; } s.mandadas = (s.mandadas || 0) + 1; const v = (s.espera = s.mandadas), fin = r.c.manda(r, b, `${t}\n`); b.en(fin + 0.5, () => { if (s.espera === v) { s.espera = 0; s.perdidas = (s.perdidas || 0) + 1; this.decir(p, "app", "Sin respuesta"); this.sigue(p, b); } }); if (s.junto) this.sigue(p, b); },
      delAire(p, b, c) { const { s } = p; if (c === 13) return; if (c !== 10) { s.linea = ((s.linea || "") + (c > 31 && c < 127 ? String.fromCharCode(c) : "¿")).slice(-40); return; } this.decir(p, "placa", s.linea || ""); s.respuestas = (s.respuestas || 0) + 1; s.ultima = s.linea; s.pedida = s.actual; s.linea = ""; s.espera = 0; b.en(b.t + 0.03, () => this.sigue(p, b)); }, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas: (p) => [["Órdenes mandadas", String(p.s.mandadas || 0)], ["Respuestas", String(p.s.respuestas || 0)], ["Sin respuesta", String(p.s.perdidas || 0)]],
    },
    // Radio de 2,4 GHz. Al transmitir a potencia máxima pide unos 80 mA de golpe: por eso necesita un condensador al lado
    nrf24: {
      nombre: () => "radio nRF24L01", patas: ["GND", "VCC", "CE", "CSN", "SCK", "MOSI", "MISO"], textos: { GND: "tierra", VCC: "alimentación, 3,3 V", CSN: "selección", CE: "activa la radio" }, mesa: { w: 17, h: 11, altura: 1.4, paso: 1, bornes: Array.from({ length: 7 }, (_, i) => [1, 1.4 + i * 1.35]) }, viva: (p) => Boolean(p.m && p.m.v > 2.2 && p.m.v < 4),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, p.dano ? 25 : 250); p.tx = C.S(n.VCC, n.GND, false, 40); if (p.s.cfg) this.nivel(p); ["CE", "CSN", "SCK", "MOSI"].forEach((k) => C.R(n[k], n.GND, 2e5)); C.S(n.MISO, n.GND, false, 1e3); }, nivel(p) { if (p.tx && p.s.cfg) p.tx.ron = [300, 120, 70, 40][p.s.cfg.nivel]; },
      tras(p, dt, b) { const { s } = p; p.m = { i: p.i.i + p.tx.i, v: p.i.v }; if (p.tx.on) { s.vmin = Math.min(s.vmin ?? 9, p.i.v); s.destello = b.t + 0.04; } if (p.i.v < 1.7) s.cfg = null; s.luz = b.t < (s.destello || 0); if (!p.dano && castigo(p, p.i.v > 4 ? 1.5 : 0, dt, 0.8, () => ({ t: "La radio nRF24L01 se quemó.", c: `Recibió ${volts(p.i.v)} en VCC y su máximo es 3,6 V. Va al pin 3V3 de la placa.` }))) b.rearmar(); },
      // Señal que llega: potencia menos la pérdida del camino, comparada con lo mínimo que entiende el receptor
      senal(b, c) { const a = b.puestas.find((q) => q.tipo === "aire"), d = a ? a.o.dist : 1; return [-18, -12, -6, 0][c.nivel] - 40 - 30 * Math.log10(Math.max(0.3, d)); }, llega(q, b, p) { const c = p.s.cfg, a = b.puestas.find((x) => x.tipo === "aire"), margen = this.senal(b, c) - [-85, -82, -94][c.vel]; let k = 1 / (1 + Math.exp(-(margen - 2) / 1.2)); if (a && a.o.wifi && c.canal >= 60 && c.canal <= 84) k *= 0.6; q.s.azar = ((q.s.azar || 4711) * 48271) % 2147483647; return q.s.azar / 2147483647 < k; },
      cuenta(p, bien, veces) { const { s } = p, h = (s.hist = s.hist || []); h.push([bien, veces]); if (h.length > 50) h.shift(); s.tasa = h.filter((x) => x[0]).length / h.length; s.reint = h.reduce((a, x) => a + x[1], 0) / h.length; },
      porPata: (p) => ({ VCC: p.i.i + p.tx.i, GND: -p.i.i - p.tx.i }), falla: (p) => p.s.vmin < 2.45 && p.s.hist && p.s.tasa < 0.5 && { t: `Al transmitir, la tensión cae a ${volts(p.s.vmin)}.`, c: "La radio pide mucha corriente por un instante, y el pin 3V3 no responde tan rápido. Un condensador de 47 µF junto a sus patas la entrega.", suave: true },
      lecturas(p, b) { const { s } = p; return [["Alimentación", volts(p.m.v)], ["Mínima al transmitir", s.vmin === undefined || s.vmin === 9 ? "—" : volts(s.vmin)], ["Confirmados", s.hist ? `${Math.round(s.tasa * 100)} %` : "—"], ["Reintentos por paquete", s.hist ? s.reint.toLocaleString("es-CL", { maximumFractionDigits: 1 }) : "—"], ["Señal", s.cfg ? `${Math.round(this.senal(b, s.cfg))} dBm` : "—"]]; },
    },
    aire: { nombre: () => "distancia", patas: [], mesa: { w: 32, h: 8, altura: 0.6, bornes: [] }, armar() {}, tras(p, dt, b) { p.m = { i: 0, v: 0 }; const e = b.puestas.find((q) => q.s.hist); p.s.tasa = e ? e.s.tasa : undefined; p.s.luz = b.puestas.some((q) => q.tipo === "nrf24" && q.s.luz); }, lecturas: () => [], mando: { tipo: "giro", clave: "dist", min: 1, max: 200, paso: 1, texto: "Distancia", dice: (v) => `${v} m` }, toma: () => true, arrastra(p, b, x) { b.mover(p.id, Math.max(1, Math.min(200, Math.round(((x - 5) / 24) * 200)))); } },
    // Transmisor RS-485. Convierte el nivel de DI en la diferencia entre A y B, y al revés hacia RO
    max485: {
      nombre: (o) => (o.v3 ? "módulo MAX3485, de 3,3 V" : "módulo MAX485"), patas: ["RO", "RE", "DE", "DI", "VCC", "B", "A", "GND"], textos: { RO: "salida del receptor", RE: "habilita recibir, en bajo", DE: "habilita transmitir", DI: "entrada del transmisor", GND: "tierra", VCC: "alimentación" }, mesa: { w: 15, h: 8, altura: 1.4, paso: 1, bornes: [[1, 1.6], [1, 3.2], [1, 4.8], [1, 6.4], [14, 1.6], [14, 3.2], [14, 4.8], [14, 6.4]] }, rs485: true, viva: (p) => Boolean(p.m && p.m.v > (p.o.v3 ? 2.8 : 4.3)),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 1500); ["RO", "RE", "DE", "DI"].forEach((k) => C.R(n.VCC, n[k], 1e4)); C.R(n.VCC, n.A, 2e4); C.R(n.B, n.GND, 2e4); p.q = salida(C, n.RO, n.VCC, n.GND, 60); if (p.s.ro === undefined) p.s.ro = 1; p.s.manda = null; },
      evaluar(p, b) { const x = b.C.x, g = x[p.n.GND], v = x[p.n.VCC] - g, alto = (k) => x[p.n[k]] - g > 1.8, viva = v > (p.o.v3 ? 2.8 : 4.3), manda = viva && alto("DE") ? (alto("DI") ? 1 : -1) : 0; if (manda !== p.s.manda) { p.s.manda = manda; const l = b.puestas.find((q) => q.c.transmite); if (l) l.c.transmite(l, b); else bus485(b); } return poner(p.q, !viva || alto("RE") ? null : p.s.ro); },
      tras(p) { p.m = { i: p.i.i, v: p.i.v }; }, porPata: (p) => ({ VCC: p.i.i + p.q.sube.i, GND: -p.i.i - p.q.baja.i, RO: p.q.baja.i - p.q.sube.i }), lecturas: (p) => [["Está", p.s.manda ? "transmitiendo" : "escuchando"], ["Recibe un", String(p.s.ro)]],
    },
    // Par trenzado como línea de transmisión: la onda viaja a 5 ns por metro y rebota donde no encuentra 120 Ω
    linea: {
      nombre: () => "par trenzado", patas: ["A1", "B1", "A2", "B2", "A3", "B3"], textos: { A1: "extremo 1", B1: "extremo 1", A2: "al medio", B2: "al medio", A3: "extremo 2", B3: "extremo 2" }, mesa: { w: 44, h: 8, altura: 1, paso: 1, bornes: [[3, 6.5], [6, 6.5], [20.5, 6.5], [23.5, 6.5], [38, 6.5], [41, 6.5]] }, Z: 120, RS: 25, VS: 4, RUIDO: 2,
      armar(p, n, C, b) {
        const { s } = p; p.ref = n.B1; [[0, "A1", "A2"], [1, "A2", "A3"], [0, "B1", "B2"], [1, "B2", "B3"]].forEach(([, x, y]) => C.R(n[x], n[y], Math.max(0.05, p.o.largo * 0.04)));
        // Quién está en cada derivación, con su polaridad, y qué resistencia hay en cada extremo
        const red = (k) => b.red(`${p.id}.${k}`), par = [1, 2, 3].map((k) => [red(`A${k}`), red(`B${k}`)]), equipos = b.puestas.filter((q) => q.tipo === "max485"); p.toma = par.map(([a, z]) => equipos.map((q) => { const x = b.red(`${q.id}.A`), y = b.red(`${q.id}.B`); return x === a && y === z ? { q, s: 1 } : x === z && y === a ? { q, s: -1 } : null; }).filter(Boolean)); const T = b.puestas.filter((q) => q.tipo === "resistencia" && q.agujeros).map((q) => ({ ohm: q.o.ohm, de: [b.red(q.agujeros[1]), b.red(q.agujeros[2])] }));
        p.fin = par.map(([a, z]) => { const g = T.filter((r) => (r.de[0] === a && r.de[1] === z) || (r.de[0] === z && r.de[1] === a)).reduce((g, r) => g + 1 / r.ohm, 0); return g ? 1 / g : 1e5; }); p.tierra = (q) => b.red(`${q.id}.GND`); s.t = b.t; s.v = (s.v || 0) + 1; s.w = s.quieta = null; s.ruido = 0; s.traza = [];
      },
      // Un paso de la onda. El ruido (w.n) entra a lo largo del cable y también viaja y rebota. En cada derivación, el nudo suma
      // lo que llega de ambos lados y lo que empuja quien transmite. Se usan siempre los mismos arreglos: son cientos de miles de pasos
      paso(p, w, pierde) {
        const { Z, RS, VS } = this, { f, r, F, G, V, d } = w, N = f.length - 1, e = w.n || 0, m = N / 2;
        for (let i = 0; i <= N; i++) {
          const llega = i ? f[i - 1] * pierde + e : 0, vuelve = i < N ? r[i + 1] * pierde + e : 0; if (i && i < N && i !== m) { F[i] = llega; G[i] = vuelve; continue; }
          const k = i === 0 ? 0 : i === N ? 2 : 1, l = d[k]; let g = (k === 1 ? 2 : 1) / Z + 1 / p.fin[k], c = (2 * (llega + vuelve)) / Z; for (let q = 0; q < l.length; q++) { g += 1 / RS; c += (l[q] * VS) / RS; } const v = c / g; V[k] = v; F[i] = v - vuelve; G[i] = v - llega;
        }
        w.f = F; w.r = G; w.F = f; w.G = r; return V;
      }, onda: (N, d, de) => ({ f: de ? de.f.slice() : new Float64Array(N + 1), r: de ? de.r.slice() : new Float64Array(N + 1), F: new Float64Array(N + 1), G: new Float64Array(N + 1), V: new Float64Array(3), d, n: 0 }),
      // Tramos de unos 0,3 µs: más largo el cable, más tramos
      tramos: (L) => 2 * Math.max(1, Math.round((L * 5e-9) / 6e-7)),
      transmite(p, b) {
        const { s } = p, L = Math.max(p.o.largo, 120), N = this.tramos(L), dt = (L * 5e-9) / N, pierde = 10 ** ((-0.006 * L) / N / 20), quien = [], d = p.toma.map((l) => { const r = []; l.forEach(({ q, s: k }) => { if (q.s.manda && q.c.viva(q)) { quien.push(q); r.push(q.s.manda * k); } }); return r; }); if (quien.length > 1) s.choque = b.t; const T0 = quien.length ? p.tierra(quien[0]) : null;
        // Lleva la onda guardada hasta este instante; si ya se había aquietado, sirve la última
        let w = s.w && s.w.f.length === N + 1 ? s.w : this.onda(N, d); if (s.quieta && s.quieta.f.length === N + 1 && b.t >= s.quietaT - 1e-12) w = s.quieta; else if (s.w === w) for (let k = Math.min(600, Math.floor((b.t - s.t) / dt)), t = s.t; k > 0; k--, t += dt) { w.n = s.ruido * this.vaiven(t); this.paso(p, w, pierde); }
        w.d = d; s.w = w; s.t = b.t; const ruido = (s.ruido = p.o.ruido && quien.length ? (this.RUIDO * p.o.largo) / 500 / N : 0), v = ++s.v, z = this.onda(N, d, w), traza = [], oyen = []; p.toma.forEach((l, k) => l.forEach(({ q, s: signo }) => { if (q.c.viva(q)) oyen.push({ q, k, signo, x: q.s.ro, sorda: quien.length && p.tierra(q) !== T0 }); })); let a = 0, c = 0, e = 0, calma = 0, t = b.t;
        for (let k = 0; k < (ruido ? 64 : 420) && calma < 2 * N + 2; k++) {
          z.n = ruido ? ruido * this.vaiven(t) : 0; const V = this.paso(p, z, pierde); t += dt; if (b.mirado) traza.push([t, V.slice()]); calma = !ruido && Math.abs(V[0] - a) + Math.abs(V[1] - c) + Math.abs(V[2] - e) < 0.03 ? calma + 1 : 0; a = V[0]; c = V[1]; e = V[2];
          for (const o of oyen) { const dif = o.signo * V[o.k], x = !quien.length ? 1 : o.sorda ? (this.azar(p) > 0.5 ? 1 : 0) : dif > 0.2 ? 1 : dif < -0.2 ? 0 : o.x; if (x === o.x) continue; o.x = x; const { q } = o; b.en(t, () => { if (s.v !== v) return; q.s.ro = x; b.cambio(); }); }
        }
        s.quieta = z; s.quietaT = t; if (ruido) b.en(t, () => { if (s.v === v) this.transmite(p, b); }); if (b.mirado) { s.traza = s.traza.filter((x) => x[0] < b.t && x[0] > b.t - 4e-4).concat(traza); for (let k = 1; k <= 8; k++) b.en(b.t + (k * L * 5e-9) / 1.3, () => {}); }
      },
      azar(p) { p.s.semilla = ((p.s.semilla || 7919) * 48271) % 2147483647; return p.s.semilla / 2147483647; }, vaiven: (t) => 0.62 * Math.sin(t * 5.2e5 + 3 * Math.sin(t * 2100)) + 0.38 * Math.sin(t * 1.31e6 + 5 * Math.sin(t * 910)),
      // Tensión de cada hilo en una derivación, con el ruido que los dos reciben por igual
      hilo(p, b, k, cual) { const l = p.s.traza || []; let i = l.length - 1; while (i > 0 && l[i][0] > b.t) i--; const d = l[i] && b.t >= l[i][0] - 1e-9 ? l[i][1][k] : 0, comun = p.o.ruido ? 2.2 * Math.sin(b.t * 7.1e4) + 1.3 * Math.sin(b.t * 2.3e4) : 0; return 2.5 + comun + (cual * d) / 2; },
      tras(p) { p.m = { i: 0, v: 0 }; }, mando: { tipo: "giro", clave: "largo", min: 50, max: 1200, paso: 50, texto: "Largo del cable", dice: (v) => `${v.toLocaleString("es-CL")} m` }, ajustar(p, b) { if (p.fin) { p.s.quieta = p.s.w = null; this.transmite(p, b); } }, lecturas: (p) => [["Largo", `${p.o.largo} m`], ["Demora de punta a punta", cifra(p.o.largo * 5e-9, "s", 2)], ["Extremo 1", p.fin && p.fin[0] < 1e4 ? cifra(p.fin[0], "Ω", 0) : "abierto"], ["Extremo 2", p.fin && p.fin[2] < 1e4 ? cifra(p.fin[2], "Ω", 0) : "abierto"]],
    },
    // Adaptador de nivel de cuatro canales con MOSFET: 5 V a un lado y 3,3 V al otro, en los dos sentidos
    nivel: {
      nombre: (o) => (o.modelo ? `adaptador de nivel ${o.modelo}` : "adaptador de nivel"), patas: ["HV", "H1", "H2", "H3", "H4", "GND", "LV", "L1", "L2", "L3", "L4"], textos: { HV: "alimentación de 5 V", LV: "alimentación de 3,3 V", GND: "tierra" }, mesa: { w: 13, h: 10, altura: 1.4, paso: 1, bornes: [[1, 1.5], [1, 2.9], [1, 4.3], [1, 5.7], [1, 7.1], [1, 8.5], [12, 1.5], [12, 2.9], [12, 4.3], [12, 5.7], [12, 7.1]] }, viva: (p) => Boolean(p.m && p.m.h > 4 && p.m.l > 2.7 && p.m.l < 3.8),
      armar(p, n, C) { p.ref = n.GND; p.a = C.R(n.HV, n.GND, 1e5); p.z = C.R(n.LV, n.GND, 1e5); p.k = [1, 2, 3, 4].map((k) => { C.R(n.HV, n[`H${k}`], 1e4); C.R(n.LV, n[`L${k}`], 1e4); return C.S(n[`H${k}`], n[`L${k}`], false, 5); }); },
      evaluar(p, b) { const x = b.C.x, g = x[p.n.GND]; let r = false; p.k.forEach((s, i) => { const on = x[p.n[`L${i + 1}`]] - g < 1.9 || x[p.n[`H${i + 1}`]] - g < 1; if (on !== s.on) { s.on = on; r = true; } }); return r; }, tras(p) { p.m = { i: 0, v: p.a.v, h: p.a.v, l: p.z.v }; }, lecturas: (p) => [["Lado alto", volts(p.m.h)], ["Lado bajo", volts(p.m.l)]],
    },
    sx1278: {
      nombre: () => "radio LoRa SX1278", patas: ["GND", "VCC", "NSS", "SCK", "MOSI", "MISO", "RST"], textos: { GND: "tierra", VCC: "alimentación, 3,3 V", NSS: "selección", RST: "reinicio" }, mesa: { w: 17, h: 11, altura: 1.4, paso: 1, bornes: Array.from({ length: 7 }, (_, i) => [1, 1.4 + i * 1.35]) }, viva: (p) => Boolean(p.m && p.m.v > 2.7 && p.m.v < 3.9), mandoSi: (o) => (o.fija ? null : { tipo: "llave", clave: "sinAntena", textos: ["antena puesta", "sin antena"] }),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, p.dano ? 40 : 300); p.tx = C.S(n.VCC, n.GND, Boolean(p.s.tx), 38); ["NSS", "SCK", "MOSI", "RST"].forEach((k) => C.R(n[k], n.GND, 3e5)); C.S(n.MISO, n.GND, false, 1e3); },
      tras(p, dt, b) {
        const x = b.C.x, g = x[p.n.GND], alta = Math.max(...["NSS", "SCK", "MOSI", "RST"].map((k) => x[p.n[k]] - g)), { s } = p; p.m = { i: p.i.i + p.tx.i, v: p.i.v, alta }; if (p.i.v < 1.8) s.cfg = null; if (p.dano) return;
        if (castigo(p, p.i.v > 4 || alta > 4 ? 1.5 : 0, dt, 1.6, () => ({ t: "La radio SX1278 se dañó.", c: p.i.v > 4 ? "Va alimentada con 3,3 V y recibió 5 V." : "Sus entradas aguantan 3,3 V y el Uno entrega 5 V. Entre los dos va un adaptador de nivel." }))) b.rearmar(); else if (s.tx && p.o.sinAntena && (s.sin = (s.sin || 0) + dt) > 0.12) { p.dano = { t: "La salida de la radio se quemó.", c: "Transmitió sin antena. La potencia no tiene por dónde salir, vuelve y destruye el amplificador." }; b.rearmar(); }
      },
      // Tiempo en el aire según la nota AN1200.13 de Semtech: encabezado explícito y preámbulo de 8 símbolos
      aire(c, n) { const T = 2 ** c.sf / c.bw, lento = T > 0.016 ? 1 : 0, k = Math.max(0, Math.ceil((8 * n - 4 * c.sf + 28 + (c.crc ? 16 : 0)) / (4 * (c.sf - 2 * lento)))); return (12.25 + 8 + k * c.cr) * T; }, MINIMA: { 6: -5, 7: -7.5, 8: -10, 9: -12.5, 10: -15, 11: -17.5, 12: -20 },
      // Potencia menos la pérdida del camino. El ruido de fondo sale del ancho de banda y de 6 dB del receptor
      enlace(p, b) { const a = b.puestas.find((q) => q.tipo === "mapa"), d = a ? a.o.dist : 1, c = p.s.cfg || { pw: 17, bw: 125e3, sf: 7 }, rssi = c.pw - (32.45 + 20 * Math.log10(433) + 20 * Math.log10(d) + 22 + (a && a.o.cerro ? 14 : 0)); return { rssi, snr: Math.min(12, rssi - (-174 + 10 * Math.log10(c.bw) + 6)) }; },
      reparte(p, b, datos) { const { s } = p, c = s.cfg, e = this.enlace(p, b); s.mandados = (s.mandados || 0) + 1; b.puestas.forEach((q) => { if (q === p || q.tipo !== "sx1278" || q.dano || q.s.tx || !q.s.cfg || q.o.sinAntena || !q.c.viva(q)) return; const r = q.s.cfg; if (r.f !== c.f || r.sf !== c.sf || r.bw !== c.bw || r.clave !== c.clave) return; s.azar = ((s.azar || 9901) * 48271) % 2147483647; const snr = e.snr + (s.azar / 2147483647 - 0.5) * 2; if (snr < this.MINIMA[c.sf]) return; q.s.rx = { datos, rssi: e.rssi, snr }; q.s.ultimo = b.t; q.s.recibidos = (q.s.recibidos || 0) + 1; }); },
      porPata: (p) => ({ VCC: p.i.i + p.tx.i, GND: -p.i.i - p.tx.i }), lecturas(p, b) { const e = this.enlace(p, b), c = p.s.cfg; return [["Alimentación", volts(p.m.v)], ["En sus entradas, a lo más", volts(p.m.alta)], ["Factor de dispersión", c ? String(c.sf) : "—"], ["Señal al otro lado", `${Math.round(e.rssi)} dBm`], ["Sobre el ruido", `${e.snr.toLocaleString("es-CL", { maximumFractionDigits: 1 })} dB${c ? `, mínimo ${this.MINIMA[c.sf].toLocaleString("es-CL")}` : ""}`], ["Último mensaje en el aire", p.s.aire ? cifra(p.s.aire, "s", 3) : "—"]]; },
    },
    mapa: { nombre: () => "mapa", patas: [], mesa: { w: 40, h: 12, altura: 0.6, bornes: [] }, armar() {}, tras(p, dt, b) { p.m = { i: 0, v: 0 }; const e = b.puestas.find((q) => q.tipo === "sx1278" && q.s.tx); p.s.onda = e ? b.t : p.s.onda; p.s.tx = Boolean(e); }, lecturas: () => [], mando: { tipo: "giro", clave: "dist", min: 0.5, max: 20, paso: 0.5, texto: "Distancia", dice: (v) => `${v.toLocaleString("es-CL")} km` }, toma: () => true, arrastra(p, b, x) { b.mover(p.id, Math.max(0.5, Math.min(20, Math.round(((x - 4) / 32) * 40) / 2))); } },
    // Termómetro digital de un hilo. Responde solo cuando lo llaman por su número, y tarda 750 ms en medir con 12 bits
    ds18b20: {
      nombre: () => "sensor DS18B20", patas: ["GND", "DQ", "VDD"], textos: { GND: "tierra", DQ: "datos", VDD: "alimentación" }, huella: F(0, 1, 2), marco: [0.8, 1.3], alto: 2, unHilo: true, viva: (p) => Boolean(p.m && p.m.v > 2.8),
      crc(l) { let c = 0; l.forEach((v) => { for (let i = 0; i < 8; i++) { const x = (c ^ v) & 1; c >>= 1; if (x) c ^= 0x8c; v >>= 1; } }); return c; }, rom(p) { return p.s.rom || (p.s.rom = this.numero(p.o.n)); }, numero(n) { const l = [0x28, 0xff, (n * 73 + 0x4a) & 255, (n * 29 + 0x1c) & 255, 0x62, 0x16, 0x03]; return [...l, this.crc(l)]; },
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VDD, n.GND, p.dano ? 50 : 6000); p.inv = p.dano ? null : C.D(n.GND, n.VDD, { rs: 3 }); C.R(n.DQ, n.GND, 1e8); if (p.s.dato === undefined) { p.s.dato = 85 * 16; p.s.conf = 0x7f; } },
      tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; if (p.i.v < 1.5) { p.s.dato = 85 * 16; p.s.fin = null; } if (p.inv && castigo(p, p.inv.i / 0.05, dt, 3, () => ({ t: "El DS18B20 se quemó.", c: "Estaba al revés. Con la cara plana hacia ti, las patas son tierra, datos y alimentación." }))) b.rearmar(); },
      convertir(p, b) { const { s } = p, bits = 9 + ((s.conf >> 5) & 3), T = Math.round(p.o.t * 16) & ~((1 << (12 - bits)) - 1), v = (s.vez = (s.vez || 0) + 1); s.fin = b.t + 0.75 / 2 ** (12 - bits); b.en(s.fin, () => { if (s.vez === v) s.dato = T; }); }, precision(p, c) { p.s.conf = c; }, memoria(p) { const d = p.s.dato & 0xffff, l = [d & 255, d >> 8, 0x4b, 0x46, p.s.conf, 0xff, 0x0c, 0x10]; return [...l, this.crc(l)]; },
      mandoSi: (o) => (o.sitio ? null : { tipo: "giro", clave: "t", min: -20, max: 90, paso: 0.5, dice: (v) => `${v.toLocaleString("es-CL")} °C` }), ajustar() {}, porPata: (p) => ({ VDD: p.i.i, GND: -p.i.i }), lecturas(p) { return [["Temperatura", `${p.o.t.toLocaleString("es-CL", { maximumFractionDigits: 1 })} °C`], ["Número", this.rom(p).map((v) => v.toString(16).toUpperCase().padStart(2, "0")).join(" ")]]; },
    },
    // El ATmega328P suelto. De fábrica trae su reloj interno a 1 MHz y ningún programa. Lo grabado se guarda en sus opciones, como en la memoria real
    atmega: {
      nombre: () => "ATmega328P", micro: "atmega", patas: Array.from({ length: 28 }, (_, i) => String(i + 1)), textos: { 1: "RESET", 2: "pin 0, RX", 3: "pin 1, TX", 4: "pin 2", 5: "pin 3", 6: "pin 4", 7: "VCC", 8: "GND", 9: "cristal", 10: "cristal", 11: "pin 5", 12: "pin 6", 13: "pin 7", 14: "pin 8", 15: "pin 9", 16: "pin 10", 17: "pin 11, MOSI", 18: "pin 12, MISO", 19: "pin 13, SCK", 20: "AVCC", 21: "AREF", 22: "GND", 23: "A0", 24: "A1", 25: "A2", 26: "A3", 27: "A4, SDA", 28: "A5, SCL" }, huella: DIP(28), marco: [0.7, 0.4], siempre: ["7", "8"],
      armar(p, n, C) { const g = n[8], v = n[7]; n["5V"] = v; n.GND = g; p.ref = g; p.s.rotos = p.s.rotos || {}; p.e5 = C.R(v, g, 450); p.av = n[20] === undefined ? null : C.R(n[20], g, 5e4); if (n[22] !== undefined) C.R(n[22], g, 0.4); if (n[1] !== undefined) C.R(v, n[1], 5e4); [9, 10].forEach((k) => { if (n[k] !== undefined) C.R(n[k], g, 1e6); }); p.firme = undefined; pinesDe(p, n, C, v, g); },
      evaluar(p) { if (p.micro.vigila.size) p.micro.vigilar(); return false; },
      entre(b, p, tipo, x, y, vale = () => true) { const r = (k) => (/\./.test(k) ? b.red(k) : b.red(b.dePata(p, k))), [u, v] = [r(x), r(y)]; return b.puestas.some((q) => { if (q.tipo !== tipo || !q.agujeros || !vale(q.o)) return false; const [a, z] = q.c.patas.map((k) => b.red(q.agujeros[k])); return (a === u && z === v) || (a === v && z === u); }); },
      cristal(p, b) { return this.entre(b, p, "cristal", "9", "10"); }, corre(p, b) { if (!p.o.cargado) return false; if (p.version !== b.version) { p.version = b.version; p.reloj = this.cristal(p, b); } return p.reloj && !(p.s.reinicia > b.t); },
      tras(p, dt, b) {
        const { s } = p; p.m = { i: p.e5.i, v: p.e5.v }; cuidarPines(p, dt, b);
        // RESET trae solo 50 kΩ por dentro: sin su resistencia, cualquier ruido del cableado lo baja
        if (p.firme === undefined && !b.sucio) p.firme = p.n[1] !== undefined && this.entre(b, p, "resistencia", "1", "7", (o) => o.ohm <= 22e3); if (!p.firme && p.o.cargado && p.m.v > 3) { if (s.toca === undefined || b.t > s.toca) { if (s.toca !== undefined) { s.reinicia = b.t + 0.03; s.solo = (s.solo || 0) + 1; } s.azar = ((s.azar || 331) * 48271) % 2147483647; s.toca = b.t + 0.25 + (s.azar / 2147483647) * 0.9; } }
      },
      // Lo que revisa el programador antes de grabar. Devuelven null si resultó, o el motivo
      grabar(p, b) { const u = b.puestas.find((q) => q.tipo === "uno"), une = (x, y) => b.red(`${u.id}.${x}`) === b.red(b.dePata(p, y)), m = u && u.micro; if (!p.puesta || !p.m || p.m.v < 4) return "El integrado no tiene 5 V entre sus patas 7 y 8."; if (!u || !m.encendida || !m.ver("programador")) return "El Uno no tiene cargado el ejemplo ArduinoISP."; if (!une("GND", "8")) return "Falta unir la tierra del Uno con la del integrado."; const mal = [["10", "1", "RESET"], ["11", "17", "MOSI"], ["12", "18", "MISO"], ["13", "19", "SCK"]].find(([x, y]) => !une(x, y)); if (mal) return `Firma 0x000000: el integrado no contesta. Revisa ${mal[2]}, del pin ${mal[0]} del Uno a la pata ${mal[1]}.`; if (!this.cristal(p, b)) { p.o.fusibles = true; return "Los fusibles quedaron pidiendo un cristal que no está. El integrado se quedó sin reloj y ya no contesta: pon el cristal en las patas 9 y 10."; } p.o.fusibles = true; p.o.boot = true; return null; },
      cargarPorSerie(p, b) { const a = b.puestas.find((q) => q.tipo === "usbserie"), une = (x, y) => b.red(`${a.id}.${x}`) === b.red(b.dePata(p, y)); if (!p.o.boot) return "Todavía no tiene bootloader: nadie escucha el puerto serie."; if (!p.puesta || !p.m || p.m.v < 4) return "El integrado no tiene 5 V."; if (!this.cristal(p, b)) return "Sin cristal no hay reloj, y no corre ni el bootloader."; if (!une("GND", "8") || !une("TXD", "2") || !une("RXD", "3")) return "No hay sincronía. TXD del adaptador va a la pata 2, y RXD a la pata 3."; if (!this.entre(b, p, "ceramico", `${a.id}.DTR`, "1", (o) => o.f > 5e-8)) return "No hay sincronía: el integrado no se reinició a tiempo. Falta el condensador de 100 nF entre DTR y RESET."; return null; },
      alCargar(p, b) { if (!p.puesta || !b.C) return; if (b.sucio) b.fisica(b.t); p.s.motivo = this.cargarPorSerie(p, b); p.o.cargado = !p.s.motivo && !p.micro.error; }, porPata: (p) => ({ 7: p.e5.i, 8: -p.e5.i }),
      falla(p, b) { const roto = Object.keys(p.s.rotos)[0]; if (roto !== undefined) return { t: `El pin ${p.micro.d.pata(Number(roto))} se dañó.`, c: "Pasó de 40 mA. Pon un integrado nuevo y agrega una resistencia.", repone: true }; if (p.m.v < 0.5) return null; if (p.o.cargado && !this.cristal(p, b)) return { t: "El integrado no arranca.", c: "Sus fusibles piden un cristal externo y no lo hay. Mide las patas 9 y 10: no oscilan." }; if (p.s.solo > 1 && !p.firme) return { t: "El integrado se reinicia solo.", c: "RESET no tiene su resistencia de 10 kΩ a 5 V, y el ruido lo baja a cada rato." }; if (p.o.fusibles && !p.o.boot) return { t: "Los fusibles quedaron pidiendo un cristal.", c: "Sin él, el integrado no contesta ni al programador. Ponlo y graba de nuevo.", suave: true }; if (p.o.boot && !p.o.cargado && p.s.motivo) return { t: "El programa no entró.", c: p.s.motivo, suave: true }; return null; },
      lecturas: (p) => [["Bootloader", p.o.boot ? "grabado" : "no tiene"], ["Programa", p.o.cargado ? "cargado" : "ninguno"], ["Fusible bajo", p.o.fusibles ? "0xFF: cristal externo" : "0x62: reloj interno, 1 MHz"], ["Fusible alto", p.o.fusibles ? "0xDE: parte en el bootloader" : "0xD9: de fábrica"], ["Alimentación", volts(p.m.v)]],
    },
    cristal: { nombre: () => "cristal de 16 MHz", patas: ["1", "2"], flexible: [1, 3], simetrica: true, marco: [1.4, 1], alto: 2, armar(p, n, C) { p.e = C.R(n[1], n[2], 1e6); }, tras(p) { p.m = { i: p.e.i, v: p.e.v }; }, lecturas: () => [["Frecuencia", "16 MHz"]] },
    usbserie: {
      nombre: () => "adaptador USB a serie", patas: ["DTR", "RXD", "TXD", "VCC", "GND"], textos: { GND: "tierra", VCC: "5 V del USB", DTR: "reinicio", TXD: "transmite", RXD: "recibe" }, mesa: { w: 16, h: 9, altura: 1.4, paso: 1, bornes: [[15, 1.5], [15, 3], [15, 4.5], [15, 6], [15, 7.5]] }, mando: { tipo: "llave", clave: "apagada", textos: ["conectado", "desconectado"] },
      armar(p, n, C) { p.ref = n.GND; p.e = C.V(n.VCC, n.GND, 5, 0.3); p.e.on = !p.o.apagada; C.R(n.VCC, n.GND, 1e3); C.R(n.VCC, n.TXD, 470); C.R(n.VCC, n.DTR, 1000); C.R(n.RXD, n.GND, 1e6); }, ajustar(p) { p.e.on = !p.o.apagada; }, tras(p) { p.m = { i: -p.e.i, v: p.e.v }; }, porPata: (p) => ({ VCC: p.e.i, GND: -p.e.i }), falla: (p) => p.m.i > 0.6 && { t: "El USB está en corto.", c: "Los 5 V llegan a tierra con muy poca resistencia." }, lecturas: (p) => [["Entrega", amps(p.m.i)]],
    },
    // Parlante chico de 8 Ω. Guarda la tensión que recibe, promediada a 22 050 muestras por segundo: eso es lo que se escucha
    parlante: {
      nombre: () => "parlante de 8 Ω", patas: ["+", "-"], textos: { "+": "positivo", "-": "negativo" }, mesa: { w: 12, h: 12, altura: 1.2, bornes: [[1, 4.5], [1, 7.5]] }, sonoro: true, FS: 22050,
      armar(p, n, C) { p.e = C.R(n["+"], n["-"], 8); if (!p.s.audio) { p.s.audio = new Float32Array(16384); p.s.n = 0; p.s.suma = p.s.fase = 0; } },
      tras(p, dt, b) {
        const { s } = p, v = p.e.v, T = 1 / this.FS; p.m = { i: p.e.i, v }; s.rms = suave(s.rms || 0, v * v, dt, 0.05); for (let q = dt; q > 0;) { const d = Math.min(q, T - s.fase); s.suma += v * d; s.fase += d; q -= d; if (s.fase >= T - 1e-12) { s.audio[s.n++ % 16384] = s.suma / T; s.suma = s.fase = 0; } }
        const alto = v > 0.05; if (alto !== s.alto) { s.alto = alto; if (alto) { if (s.sube !== undefined && b.t - s.sube < 0.05) { s.f = 1 / (b.t - s.sube); s.trabajo = (s.baja - s.sube) * s.f; } s.sube = b.t; } else s.baja = b.t; } if (s.f && b.t - s.sube > Math.max(0.004, 1.7 / s.f)) { s.f = 0; s.sube = undefined; }
        if (!p.dano && castigo(p, s.rms / 8 / (p.o.watts || 0.5), dt, 1, () => ({ t: "El parlante se quemó.", c: `Recibía más de ${cifra(p.o.watts || 0.5, "W")}, que es lo que aguanta.` }))) b.rearmar();
      },
      flujo: (p) => ({ fs: 22050, datos: p.s.audio, n: p.s.n, gana: p.o.gana || 2.2 }), lecturas: (p) => [["Tensión eficaz", volts(Math.sqrt(p.s.rms || 0))], ["Potencia", cifra((p.s.rms || 0) / 8, "W", 2)], ["Frecuencia", p.s.f ? cifra(p.s.f, "Hz", 1) : "—"]],
    },
    // Dos manos sobre dos sensores de luz. 0 es la mano lejos y 1 tapando
    manos: { nombre: () => "tus manos", patas: [], mesa: { w: 30, h: 14, altura: 0.6, bornes: [] }, armar() {}, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas: () => [], ajustar(p, b) { b.puestas.forEach((q) => { if (q.o.sombra && q.e) q.c.ajustar(q, b); }); }, giros: () => [{ clave: "a", texto: "Mano de la altura", min: 0, max: 1, paso: 0.01, dice: (v) => `${Math.round(30 - 28 * v)} cm` }, { clave: "b", texto: "Mano del volumen", min: 0, max: 1, paso: 0.01, dice: (v) => `${Math.round(30 - 28 * v)} cm` }], toma(p, x, y) { p.s.cual = x < 15 ? "a" : "b"; return y > 1; }, arrastra(p, b, x, y) { b.girar(p.id, p.s.cual, Math.max(0, Math.min(1, (y - 2.5) / 7.5))); } },
    // Ocho potenciómetros de 10 kΩ en un panel, con sus extremos ya unidos a + y −
    panel8: {
      nombre: () => "panel de 8 perillas", patas: ["+", "-", ...Array.from({ length: 8 }, (_, i) => `W${i + 1}`)], mesa: { w: 34, h: 12, altura: 1.4, paso: 1, bornes: [[1.5, 10.8], [4, 10.8], ...Array.from({ length: 8 }, (_, i) => [7 + i * 3.4, 10.8])] },
      armar(p, n, C) { p.ref = n["-"]; p.r = Array.from({ length: 8 }, (_, i) => [C.R(n["+"], n[`W${i + 1}`], 1), C.R(n[`W${i + 1}`], n["-"], 1)]); this.ajustar(p); }, ajustar(p) { p.r.forEach(([a, z], i) => { const v = p.o[`p${i + 1}`] ?? 0.5; a.ohm = Math.max(5, 1e4 * (1 - v)); z.ohm = Math.max(5, 1e4 * v); }); }, tras(p) { p.m = { i: p.r.reduce((s, [a]) => s + a.i, 0), v: p.r[0][0].v + p.r[0][1].v }; },
      giros: (p) => Array.from({ length: 8 }, (_, i) => ({ clave: `p${i + 1}`, texto: `${p.o.rotulo || "Perilla"} ${i + 1}`, min: 0, max: 1, paso: 0.01, dice: (v) => `${Math.round(v * 100)} %` })), toma(p, x, y) { const k = Math.floor((x - 5.3) / 3.4); if (k < 0 || k > 7 || y > 8.6) return false; p.s.cual = k; return true; }, arrastra(p, b, x, y) { b.girar(p.id, `p${p.s.cual + 1}`, Math.max(0, Math.min(1, 1 - (y - 1) / 6.6))); }, lecturas: (p) => [["Alimentación", volts(p.m.v)]],
    },
    // Interruptor analógico de 8 a 1. A, B y C eligen cuál entrada queda unida a la común, con unos 120 Ω
    cd4051: {
      nombre: () => "CD4051", patas: Array.from({ length: 16 }, (_, i) => String(i + 1)), textos: { 1: "X4", 2: "X6", 3: "común", 4: "X7", 5: "X5", 6: "INH", 7: "VEE", 8: "VSS", 9: "C", 10: "B", 11: "A", 12: "X3", 13: "X0", 14: "X1", 15: "X2", 16: "VDD" }, huella: DIP(16), marco: [0.7, 0.4], X: [13, 14, 15, 12, 1, 5, 2, 4],
      armar(p, n, C) { const g = n[8]; p.ref = g; p.i = C.R(n[16], g, p.dano ? 100 : 1e6); C.R(n[7], g, 1e9); p.x = this.X.map((k) => C.S(n[3], n[k], false, 120)); [6, 9, 10, 11].forEach((k) => C.R(n[k], g, 1e10)); },
      evaluar(p, b) { const { n } = p, x = b.C.x, v = x[n[16]] - x[n[8]], l = (k) => leer(b, n[k], n[8], n[16]).nivel, viva = !p.dano && v > 3 && Math.abs(x[n[7]] - x[n[8]]) < 0.3 && !b.alAire(n[7]), cual = viva && !l(6) ? l(11) | (l(10) << 1) | (l(9) << 2) : -1; if (cual === p.s.cual && p.x[0].listo) return false; p.s.cual = cual; p.x.forEach((s, i) => { s.on = i === cual; s.listo = true; }); return true; },
      tras(p) { p.m = { i: p.i.i, v: p.i.v }; }, porPata: () => ({}), lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Unida a la común", p.s.cual >= 0 ? `X${p.s.cual}` : "ninguna"]],
    },
    barra8: {
      nombre: () => "8 LEDs con 1 kΩ", patas: [...Array.from({ length: 8 }, (_, i) => String(i + 1)), "GND"], textos: { GND: "tierra" }, mesa: { w: 30, h: 6, altura: 1.2, paso: 1, bornes: [...Array.from({ length: 8 }, (_, i) => [3 + i * 3.1, 4.9]), [27.6, 4.9]] },
      armar(p, n, C) { p.ref = n.GND; p.d = Array.from({ length: 8 }, (_, i) => { const m = C.nodo(); C.R(n[i + 1], m, 1000); return C.D(m, n.GND, curvaLed(LEDS.rojo[0])); }); }, tras(p, dt) { const { s } = p; s.luz = s.luz || Array(8).fill(0); let i = 0; p.d.forEach((d, k) => { i += d.i; s.luz[k] = suave(s.luz[k], Math.max(0, d.i) / 0.003, dt, 0.006); }); p.m = { i, v: 0 }; }, porPata: (p) => ({ ...Object.fromEntries(p.d.map((d, i) => [i + 1, d.i])), GND: -p.m.i }), lecturas: (p) => [["Corriente total", amps(p.m.i)]],
    },
    promicro: {
      nombre: () => "Arduino Pro Micro", micro: "promicro", patas: ["TX", "RX", "GND", "GND2", "2", "3", "4", "5", "6", "7", "8", "9", "RAW", "GND3", "RST", "VCC", "A3", "A2", "A1", "A0", "15", "14", "16", "10"], textos: { TX: "pin 1", RX: "pin 0", VCC: "5 V", RAW: "5 V del USB" }, huella: Array.from({ length: 24 }, (_, i) => (i < 12 ? [i, 0] : [i - 12, -6])), marco: [0.8, 0.6], alto: 1, siempre: ["GND", "VCC"], unidas: [["GND", "GND2", "GND3"]],
      armar(p, n, C) { const g = n.GND, v = n.VCC; n["5V"] = v; p.ref = g; p.s.rotos = p.s.rotos || {}; p.e5 = C.V(v, g, 5, 0.3); p.e5.on = !p.o.apagada; C.R(v, g, 250); if (n.RAW !== undefined) C.R(n.RAW, v, 0.5); pinesDe(p, n, C, v, g); }, evaluar(p) { if (p.micro.vigila.size) p.micro.vigilar(); return false; }, tras(p, dt, b) { p.m = { i: -p.e5.i, v: p.e5.v }; cuidarPines(p, dt, b); },
      ajustar(p) { p.e5.on = !p.o.apagada; }, mando: { tipo: "llave", clave: "apagada", textos: ["USB conectado", "USB desconectado"] }, falla: (p) => (p.m.i > 0.5 ? { t: "El USB está en corto.", c: "Los 5 V llegan a tierra con muy poca resistencia." } : null), porPata: () => ({}), lecturas: (p) => [["Consumo", amps(p.m.i)], ["Salida de 5 V", volts(p.m.v)]],
    },
    // El computador al otro lado del USB: recibe los mensajes MIDI, los anota y suena con ellos
    daw: {
      nombre: () => "computador con MIDI", patas: [], mesa: { w: 30, h: 15, altura: 1, bornes: [] }, armar(p) { const { s } = p; s.log = s.log || []; s.notas = s.notas || {}; s.cc = s.cc || {}; s.n = s.n || 0; }, sonoro: true, tras(p) { p.m = { i: 0, v: 0 }; },
      midi(p, b, [, st, d1, d2], t) { const { s } = p, k = st >> 4; s.n++; s.log.push({ t, b: [st, d1, d2] }); if (s.log.length > 200) s.log.shift(); s.version = (s.version || 0) + 1; if (k === 9 && d2) { s.notas[d1] = d2; s.on = (s.on || 0) + 1; } else if (k === 8 || (k === 9 && !d2)) { if (s.notas[d1]) s.off = (s.off || 0) + 1; delete s.notas[d1]; } else if (k === 11) { if (d1 === 123 || d1 === 120) s.notas = {}; else s.cc[d1] = d2; } if (typeof Laboratorio !== "undefined" && Laboratorio.b === b && Laboratorio.alMidi) Laboratorio.alMidi([st, d1, d2]); },
      suena: (p) => Object.entries(p.s.notas || {}).map(([n, v]) => ({ k: n, f: 440 * 2 ** ((n - 69) / 12), vol: 0.5 * (v / 127) * ((p.s.cc[7] ?? 100) / 127), forma: "triangle" })), lecturas: (p) => [["Mensajes", String(p.s.n)], ["Notas encendidas", Object.keys(p.s.notas).join(", ") || "ninguna"]],
    },
    mcp6002: {
      nombre: () => "MCP6002, dos operacionales", patas: Array.from({ length: 8 }, (_, i) => String(i + 1)), textos: { 1: "salida A", 2: "− de A", 3: "+ de A", 4: "VSS", 5: "+ de B", 6: "− de B", 7: "salida B", 8: "VDD" }, huella: DIP(8), marco: [0.7, 0.4],
      armar(p, n, C, b) { const g = n[4], v = n[8]; p.ref = g; p.i = C.R(v, g, p.dano ? 200 : 25e3); p.inv = C.D(g, v, { rs: 4 }); p.a = [[1, 3, 2], [7, 5, 6]].map(([s, m, q]) => (!p.dano && conectada(b, p, s) ? C.A(n[s], n[m], n[q], v, g) : null)); [2, 3, 5, 6].forEach((k) => C.R(n[k], g, 1e10)); }, tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; if (!p.dano && castigo(p, Math.max(p.inv.i / 0.05, p.i.v > 6.6 ? 2 : 0), dt, 1.5, () => ({ t: "El MCP6002 se quemó.", c: p.i.v > 6 ? "Su máximo es 6 V." : "Tenía la alimentación al revés: la pata 8 va al positivo y la 4 a tierra." }))) b.rearmar(); },
      porPata: (p) => ({ 8: p.i.i, 4: -p.i.i }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ...["A", "B"].map((k, i) => [`Salida ${k}`, p.a[i] ? `${volts(p.a[i].vo)}, ${amps(Math.abs(p.a[i].i))}` : "sin usar"])],
    },
    // Micrófono con amplificador. En silencio entrega la mitad de la alimentación, y el sonido la mueve hacia arriba y hacia abajo
    max4466: {
      nombre: () => "micrófono MAX4466", patas: ["VCC", "GND", "OUT"], textos: { VCC: "alimentación", GND: "tierra", OUT: "salida" }, huella: F(0, 1, 2), marco: [1.8, 5], alto: 3, viva: (p) => Boolean(p.m && p.m.v > 2.4), siente: "nada",
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 2e4); p.e = C.V(n.OUT, n.GND, 0, 200); p.e.on = false; }, evaluar(p) { const on = p.i.v > 2.4, v = p.i.v / 2; if (on === p.e.on && Math.abs(v - p.e.volt) < 0.01) return false; p.e.on = on; p.e.volt = v; return true; }, tras(p) { p.m = { i: p.i.i, v: p.i.v }; },
      // Valor en un instante dado. Se recorta en los rieles, como el de verdad cuando el sonido es muy fuerte
      senal(p, b, t) { const v = p.i.v; if (v < 2.4) return 0; const s = b.puestas.find((q) => q.c.presion), x = v / 2 + (s ? s.c.presion(s, b, t) : 0) * (p.o.gana || 1.2); return Math.max(0.02, Math.min(v - 0.02, x)); }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i - p.e.i, OUT: p.e.i }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Punto de reposo", volts(p.m.v / 2)]],
    },
    // Un instrumento de cuerda. Cada cuerda suena con sus armónicos, que se apagan antes que la fundamental
    cuerda: {
      nombre: (o) => o.inst || "guitarra", patas: [], mesa: { w: 34, h: 12, altura: 0.8, bornes: [] }, COLUMNAS: 6, sonoro: true, armar() {}, AFINA: { guitarra: [40, 45, 50, 55, 59, 64], violín: [55, 62, 69, 76], ukelele: [67, 60, 64, 69] }, NOTAS: ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"], nota(m) { return `${this.NOTAS[m % 12]}${Math.floor(m / 12) - 1}`; },
      teclas(p) { return this.AFINA[p.o.inst || "guitarra"].map((m, i) => ({ id: String(i), t: this.nota(m), x: 17, y: 2.6 + i * (this.AFINA[p.o.inst || "guitarra"].length > 4 ? 1.5 : 2.2), w: 30, h: 1.4 })); }, tecla(p, b, id, on) { if (on) this.pulsar(p, b, 440 * 2 ** ((this.AFINA[p.o.inst || "guitarra"][id] - 69 + (p.o.cents || 0) / 100) / 12), Number(id)); },
      pulsar(p, b, f, cual = -1) { Object.assign(p.s, { f, t0: b.t, cual, version: (p.s.version || 0) + 1 }); },
      presion(p, b, t) { const { s, o } = p; if (o.real && s.real) return s.real(t); if (!s.f) return this.silbido(p, o.ruido || 0.01); const d = t - s.t0; if (d < 0) return 0; let v = 0; if (o.puro) v = Math.sin(2 * Math.PI * s.f * d) * 0.8; else for (let k = 1; k <= 8; k++) { if (k * s.f > 9000) break; v += (Math.sin(2 * Math.PI * k * s.f * d + k * k) * [0.55, 0.62, 0.4, 0.26, 0.2, 0.13, 0.1, 0.07][k - 1]) * Math.exp(-d * (0.25 + 0.3 * k)); } return Math.min(1, d * 200) * Math.exp(o.sostiene ? 0 : -d / 3) * v + this.silbido(p, o.ruido ?? 0.02); }, silbido(p, a) { const { s } = p; s.azar = ((s.azar || 5381) * 48271) % 2147483647; return (s.azar / 2147483647 - 0.5) * 2 * a; },
      tras(p, dt, b) { p.m = { i: 0, v: 0 }; p.s.vibra = p.s.f && b.t - p.s.t0 < 4 ? Math.exp(-(b.t - p.s.t0) / 1.6) : 0; }, suena(p, b) { const { s } = p; return s.f && !p.o.real && b.t - s.t0 < 6 ? { k: s.version, f: s.f, vol: 0.7 * Math.exp(-(b.t - s.t0) / 1.5), forma: p.o.puro ? "sine" : "sawtooth" } : null; }, valores: () => ["inst", ["guitarra", "violín", "ukelele"], (v) => v],
      giros: () => [{ clave: "cents", texto: "Desafinar todo", min: -60, max: 60, paso: 1, dice: (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v)} centésimas` }], ajustar(p) { const { s } = p; if (s.f && s.cual >= 0) { s.f = 440 * 2 ** ((this.AFINA[p.o.inst || "guitarra"][s.cual] - 69 + (p.o.cents || 0) / 100) / 12); } }, lecturas: (p) => [["Suena", p.s.f ? cifra(p.s.f, "Hz", 2) : "nada"]],
    },
    // Panel de LEDs WS2812B. Cada uno pide hasta 60 mA en blanco pleno, y cerca de 1 mA aun apagado
    ws2812: {
      nombre: (o) => `matriz WS2812B de ${o.lado}x${o.lado}`, patas: ["DIN", "5V", "GND"], textos: { DIN: "datos", GND: "tierra" }, mesa: (o) => { const l = o.lado > 8 ? 1.5 : 2; return { w: o.lado * l + 4, h: o.lado * l + 1.4, altura: 1, paso: 1, bornes: [[1, 2], [1, 4], [1, 6]] }; }, viva: (p) => Boolean(p.m && p.m.v > 3.7),
      armar(p, n, C, b) { const { s } = p, N = p.o.lado ** 2; if (!s.px) { s.px = new Uint8Array(N * 3); s.version = 1; } p.ref = n.GND; p.r = C.R(n["5V"], n.GND, 60); C.R(n.DIN, n.GND, 1e5); this.carga(p, b); }, carga(p, b) { let k = 0; for (const v of p.s.px) k += v; const i = p.o.lado ** 2 * 0.001 + (k / 255) * 0.0197; p.s.pide = i; const ohm = 5 / i; if (p.r && Math.abs(ohm / p.r.ohm - 1) > 0.01) { p.r.ohm = ohm; b.cambio(); } },
      tras(p, dt, b) { p.m = { i: p.r.i, v: p.r.v }; p.s.mayor = Math.max(p.s.mayor || 0, p.r.i); if (p.r.v < 2.5 && p.s.px.some(Boolean)) { p.s.px.fill(0); p.s.version++; this.carga(p, b); } if (!p.dano && castigo(p, p.r.v > 6 ? 2 : p.r.v < -0.5 ? 2 : 0, dt, 1, () => ({ t: "La matriz de LEDs se quemó.", c: p.r.v < 0 ? "La alimentación estaba al revés." : "Trabaja con 5 V y recibió más de 6." }))) b.rearmar(); },
      porPata: (p) => ({ "5V": p.r.i, GND: -p.r.i, DIN: 0 }), lecturas: (p) => [["Corriente", amps(p.m.i)], ["La mayor que pidió", amps(p.s.mayor || 0)], ["Alimentación", volts(p.m.v)]],
    },
    // Fuente de sonido para probar: un tono regulable o un acorde
    tono: {
      nombre: () => "fuente de sonido", patas: [], mesa: { w: 30, h: 9, altura: 0.8, bornes: [] }, sonoro: true, armar() {}, frec: (p) => 60 * 150 ** (p.o.x ?? 0.5), partes(p) { const f = this.frec(p); return p.o.acorde ? [[f, 0.4], [f * 1.25, 0.35], [f * 1.5, 0.35], [f * 4, 0.2]] : [[f, 1]]; }, presion(p, b, t) { let v = 0; for (const [f, a] of this.partes(p)) v += a * Math.sin(2 * Math.PI * f * t); return v * (p.o.vol ?? 0.7) + this.silbido(p); }, silbido(p) { const { s } = p; s.azar = ((s.azar || 5381) * 48271) % 2147483647; return (s.azar / 2147483647 - 0.5) * 0.012; }, tras(p) { p.m = { i: 0, v: 0 }; }, suena(p) { return this.partes(p).map(([f, a], k) => ({ k, f, vol: a * (p.o.vol ?? 0.7) * 0.7, forma: "sine" })); },
      giros: () => [{ clave: "x", texto: "Tono", min: 0, max: 1, paso: 0.002, dice: (v) => `${Math.round(60 * 150 ** v).toLocaleString("es-CL")} Hz` }, { clave: "vol", texto: "Volumen", min: 0, max: 1, paso: 0.05, dice: (v) => `${Math.round(v * 100)} %` }], ajustar() {}, toma: () => true, arrastra(p, b, x) { b.girar(p.id, "x", Math.max(0, Math.min(1, (x - 2) / 26))); }, lecturas(p) { return [["Frecuencia", cifra(this.frec(p), "Hz")]]; },
    },
    // Amplificador de 3 W en puente: las dos salidas se mueven en sentido contrario, y ninguna va a tierra. Gana 24 dB, unas 16
    // veces, y el módulo trae una perilla que lo atenúa
    pam8403: {
      nombre: () => "amplificador PAM8403", mando: { tipo: "giro", clave: "vol", min: 0, max: 1, paso: 0.01, texto: "Perilla del amplificador", dice: (v) => `${Math.round(v * 100)} %` }, ajustar(p, b) { b.cambio(); }, patas: ["IN", "GND", "5V", "OUT-", "OUT+"], textos: { IN: "entrada de audio", GND: "tierra", "5V": "alimentación" }, mesa: { w: 13, h: 10, altura: 1.4, paso: 1, bornes: [[1, 1.6], [1, 4], [1, 6.4], [12, 3], [12, 6]] }, viva: (p) => Boolean(p.i && p.i.v > 2.7), gana: (p) => 16 * (p.o.vol ?? 0.2),
      armar(p, n, C, b) { p.ref = n.GND; p.i = C.R(n["5V"], n.GND, 600); C.R(n.IN, n.GND, 2e4); p.a = C.V(n["OUT+"], n.GND, 0, 0.3); p.z = C.V(n["OUT-"], n.GND, 0, 0.3); p.a.on = p.z.on = false; p.s.media = p.s.media ?? null; const e = b.red(`${p.id}.IN`), g = b.red(`${p.id}.GND`); p.filtro = b.puestas.some((q) => q.c.armar && q.tipo === "ceramico" && q.agujeros && q.o.f >= 4.7e-8 && [b.red(q.agujeros[1]), b.red(q.agujeros[2])].sort().join() === [e, g].sort().join()); },
      // La salida cambia de a poco: vale desde el próximo paso, sin obligar al circuito a empezar de nuevo
      evaluar(p, b) { const x = b.C.x, v = p.i.v, on = v > 2.7; let r = false; if (on !== p.a.on) { p.a.on = p.z.on = on; r = true; } if (!on) return r; const e = x[p.n.IN] - x[p.n.GND], { s } = p; if (s.media === null) s.media = e; const u = Math.max(-v * 0.95, Math.min(v * 0.95, (e - s.media) * this.gana(p))); if (Math.abs(u - (s.u || 0)) > 0.004) { s.u = u; p.a.volt = v / 2 + u / 2; p.z.volt = v / 2 - u / 2; } else if (p.a.volt === 0) { p.a.volt = p.z.volt = v / 2; r = true; } return r; },
      tras(p, dt, b) { const x = b.C.x, e = x[p.n.IN] - x[p.n.GND]; p.m = { i: p.i.i + Math.abs(p.a.i), v: p.i.v }; if (p.s.media !== null) { p.s.media = suave(p.s.media, e, dt, 0.06); if (b.C.quieto && Math.abs((e - p.s.media) * this.gana(p) - (p.s.u || 0)) > 0.004) b.cambio(); p.s.tope = suave(p.s.tope || 0, Math.abs((e - p.s.media) * this.gana(p)) > p.i.v * 0.95 ? 1 : 0, dt, 0.2); } const c = Math.max(Math.abs(p.a.i), Math.abs(p.z.i)); if (!p.dano && castigo(p, c / 1.6, dt, 0.6, () => ({ t: "El PAM8403 se quemó.", c: "Una de sus salidas estaba en corto o unida a tierra. El parlante va entre OUT+ y OUT−, sin tocar tierra." }))) b.rearmar(); },
      falla: (p) => p.s.tope > 0.02 ? { t: "El amplificador se está recortando.", c: "Le pides más tensión de la que tiene su alimentación, y el sonido se ensucia. Baja su perilla.", suave: true } : !p.filtro && Math.abs(p.s.u || 0) > 0.02 && { t: "Al amplificador le llega el PWM entero.", c: "Falta un condensador de 100 nF desde su entrada a tierra. Con la resistencia forma un filtro que deja pasar solo el audio.", suave: true }, porPata: (p) => ({ "5V": p.i.i, GND: -p.i.i, "OUT+": p.a.i, "OUT-": p.z.i }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Entre salidas", volts(p.a.volt - p.z.volt)]],
    },
    // Conversor de 12 bits. Su dirección se elige con un puente: 0x60 o 0x61
    mcp4725: {
      nombre: () => "conversor MCP4725", patas: ["VCC", "GND", "SCL", "SDA", "OUT"], textos: { VCC: "alimentación", GND: "tierra", OUT: "salida" }, mesa: { w: 12, h: 10, altura: 1.4, paso: 1, bornes: [[1, 1.6], [1, 3.2], [1, 4.8], [1, 6.4], [1, 8]] }, viva: (p) => Boolean(p.m && p.m.v > 2.6), i2c: { dir: (p) => p.o.dir || 0x60, recibe(p, l) { if (l.length < 2) return; const c = l[0] & 0x60 ? (l[1] << 4) | ((l[2] || 0) >> 4) : ((l[0] & 15) << 8) | l[1]; p.s.cod = c & 4095; p.c.pone(p); }, entrega: (p, n) => Array(n).fill(0) },
      armar(p, n, C, b) { p.b = b; p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 2e4); [n.SCL, n.SDA].forEach((k) => C.R(k, p.o.pull ? n.VCC : n.GND, p.o.pull ? 1e4 : 1e9)); p.e = C.V(n.OUT, n.GND, 0, 1); p.s.cod = p.s.cod ?? 2048; }, pone(p) { const v = (p.i.v * p.s.cod) / 4096; if (Math.abs(v - p.e.volt) > 1e-5) { p.e.volt = v; p.b.cambio(); } }, evaluar(p) { const v = p.i.v > 2.6 ? (p.i.v * p.s.cod) / 4096 : 0; if (Math.abs(v - p.e.volt) < 1e-3) return false; p.e.volt = v; return true; },
      tras(p) { p.m = { i: p.i.i, v: p.i.v }; }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i - p.e.i, OUT: p.e.i }), valores: () => ["dir", [0x60, 0x61], (v) => `dirección 0x${v.toString(16)}`], lecturas: (p) => [["Dirección", `0x${(p.o.dir || 0x60).toString(16)}`], ["Número", String(p.s.cod)], ["Salida", volts(p.e.volt)]],
    },
    // Osciloscopio de dos canales en modo XY. Guarda el camino del haz
    osciloxy: {
      nombre: () => "osciloscopio en modo XY", patas: ["CH1", "CH2", "GND"], textos: { CH1: "eje X", CH2: "eje Y", GND: "tierra" }, mesa: { w: 24, h: 20, altura: 3, paso: 1, bornes: [[3, 18.6], [7, 18.6], [11, 18.6]] }, sonoro: true,
      armar(p, n, C) { p.ref = n.GND; p.x = C.R(n.CH1, n.GND, 1e6); p.y = C.R(n.CH2, n.GND, 1e6); if (!p.s.l) { p.s.l = []; p.s.n = 0; p.s.c = [{}, {}]; } },
      tras(p, dt, b) { const { s } = p, v = [p.x.v, p.y.v]; p.m = { i: 0, v: v[0] }; const u = s.l[s.l.length - 1]; if (!u || Math.abs(u[0] - v[0]) + Math.abs(u[1] - v[1]) > 0.004) { s.l.push([v[0], v[1], b.t]); s.n++; if (s.l.length > 1500) s.l.splice(0, 500); } s.c.forEach((c, i) => { c.a = Math.max(v[i], c.a === undefined ? v[i] : suave(c.a, v[i], dt, 0.8)); c.z = Math.min(v[i], c.z === undefined ? v[i] : suave(c.z, v[i], dt, 0.8)); const m = (c.a + c.z) / 2, h = (c.a - c.z) * 0.1; if (h < 0.02) { c.f = 0; return; } const alto = c.alto ? v[i] > m - h : v[i] > m + h; if (alto && !c.alto) { if (c.t !== undefined) { const f = 1 / (b.t - c.t); c.f = c.f ? c.f + (f - c.f) * 0.2 : f; } c.t = b.t; } c.alto = alto; if (c.f && b.t - c.t > 3 / c.f) c.f = 0; }); },
      reciente(p, seg) { const l = p.s.l || [], u = l.length ? l[l.length - 1][2] : 0; let i = l.length - 1; while (i > 0 && u - l[i - 1][2] < seg) i--; return l.slice(Math.max(0, i)); }, suena: (p) => (p.s.c || []).map((c, k) => (c.f ? { k, f: c.f * 4, vol: 0.4, forma: "sine" } : null)), lecturas: (p) => [["Canal 1", p.s.c && p.s.c[0].f ? cifra(p.s.c[0].f, "Hz", 2) : "—"], ["Canal 2", p.s.c && p.s.c[1].f ? cifra(p.s.c[1].f, "Hz", 2) : "—"]],
    },
    // Lo que se va a medir: una resistencia, un condensador o una bobina que se cambia sin desarmar. v en ohms, farads o henrys
    muestra: {
      nombre: (o) => ({ r: "resistencia por medir", c: "condensador por medir", l: "bobina por medir" })[o.tipo || "r"], patas: ["1", "2"], flexible: [3, 8], simetrica: true, marco: [1.4, 1.2], alto: 2, COLUMNAS: 4,
      valor: (p) => p.o.v * (p.o.tipo === "l" ? 1 + 3 * (p.o.nucleo || 0) ** 2 * (3 - 2 * (p.o.nucleo || 0)) : 1), giros: (p) => (p.o.tipo === "l" ? [{ clave: "nucleo", texto: "Núcleo", min: 0, max: 1, paso: 0.05, dice: (v) => (v ? `${Math.round(v * 100)} % adentro` : "afuera") }] : []),
      armar(p, n, C) { const { v } = p.o, t = p.o.tipo || "r"; if (t === "r") p.e = C.R(n[1], n[2], v); else if (t === "c") { p.e = C.C(n[1], n[2], Math.max(v, 1e-12), { v0: p.s.vc || 0, esr: 0.02 }); p.par = C.C(n[1], n[2], p.o.parasita || 45e-12, { v0: p.s.vc || 0, esr: 1 }); } else p.e = C.L(n[1], n[2], this.valor(p), { r: 0.3 + v * 1200, i0: p.s.il || 0, escala: 0.5, fino: true }); },
      ajustar(p, b) { if (!p.e) return; const t = p.o.tipo || "r"; if (t === "r") p.e.ohm = p.o.v; else b.sucio = true; b.cambio(); }, teclas: (p) => (p.o.lista || []).map(([t, v]) => ({ id: String(v), t, x: -99, y: 0, w: 0, h: 0 })), tecla(p, b, id, on) { if (on) { p.s.oculto = false; b.girar(p.id, "v", Number(id)); } },
      // Pone una que no se dice: hay que leerla en el dibujo y después medirla
      sorpresa(p, b, v) { b.girar(p.id, "v", v); p.s.oculto = true; }, tras(p) { p.m = { i: p.e.i, v: p.e.v }; if (p.o.tipo === "c") p.s.vc = p.e.vc; if (p.o.tipo === "l") p.s.il = p.e.il; }, dice(p) { const { v, tipo } = p.o; return p.s.oculto ? "un secreto" : tipo === "c" ? (v < 1e-11 ? "nada puesto" : cifra(v, "F")) : tipo === "l" ? cifra(this.valor(p), "H") : v > 5e7 ? "puntas abiertas" : v < 0.5 ? "puntas en corto" : cifra(v, "Ω"); }, lecturas(p) { return [["Vale", this.dice(p)], ["Tensión", volts(Math.abs(p.m.v))]]; },
    },
    // Mide la caída en su resistencia de 0,1 Ω, y la tensión en VIN− respecto de tierra
    ina219: {
      nombre: () => "medidor INA219", patas: ["VCC", "GND", "SCL", "SDA", "VIN-", "VIN+"], textos: { VCC: "alimentación", GND: "tierra", "VIN+": "viene de la fuente", "VIN-": "va a la carga" }, mesa: { w: 15, h: 10, altura: 1.4, paso: 1, bornes: [[1, 1.6], [1, 3.6], [1, 5.6], [1, 7.6], [14, 6.4], [14, 3.2]] }, viva: (p) => Boolean(p.m && p.m.v > 2.8), i2c: { dir: (p) => p.o.dir || 0x40, recibe() {}, entrega: (p, n) => Array(n).fill(0) }, shunt: (p) => Math.max(-0.32, Math.min(0.32, p.e.v)), bus: (p) => Math.max(0, Math.min(32, p.vb.v)),
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 5e3); C.R(n.VCC, n.SDA, 1e4); C.R(n.VCC, n.SCL, 1e4); p.e = C.R(n["VIN+"], n["VIN-"], p.dano ? 1e7 : 0.1); p.vb = C.R(n["VIN-"], n.GND, 3.2e5); }, tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; const i = Math.abs(p.e.i); if (!p.dano && castigo(p, i / 6, dt, 0.4, () => ({ t: "La resistencia del INA219 se quemó.", c: `Pasaron ${amps(i)} por sus 0,1 Ω. Un amperímetro va en serie con la carga. En paralelo con la fuente, es un cortocircuito.` }))) b.rearmar(); },
      porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i, "VIN+": p.e.i, "VIN-": -p.e.i }), lecturas: (p) => [["Por la resistencia", amps(p.e.i)], ["Caída en ella", cifra(Math.abs(p.e.v), "V", 2)], ["Tensión en la carga", volts(p.vb.v)]],
    },
    // Cargas de 12 V que se cambian con un toque. Cada una pide corriente a su manera, y lleva la cuenta de la energía que recibió
    carga: {
      nombre: () => "carga de 12 V", patas: ["1", "2"], mesa: { w: 15, h: 11, altura: 1.6, bornes: [[1, 3.5], [1, 7.5]] }, COLUMNAS: 2, TIPOS: { resistencia: "Resistencia de 24 Ω", lampara: "Lámpara de 5 W", motor: "Motor", led: "Tira LED", cargador: "Cargador de teléfono", nada: "Nada" },
      teclas() { return Object.entries(this.TIPOS).map(([id, t]) => ({ id, t, x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (on && p.o.que !== id) { p.o.que = id; p.s.calor = 0; p.s.w = 0; this.fija(p, b); } },
      ohm(p, v) { const { s } = p; v = Math.max(0.05, Math.abs(v)); return { resistencia: 24, lampara: 3 + 25.8 * Math.sqrt(Math.min(1.3, Math.max(0, s.calor || 0))), motor: v / Math.max(0.02, (v - (s.w || 0)) / 6), led: v / Math.max(1e-4, (v - 8.4) / 9), cargador: v > 6 ? (v * v) / (s.pide || 8.5) : 1e5, nada: 1e7 }[p.o.que || "resistencia"]; },
      fija(p, b) { const o = this.ohm(p, p.e.v); if (Math.abs(o / p.e.ohm - 1) > 0.004) { p.e.ohm = o; b.cambio(); } }, armar(p, n, C) { p.e = C.R(n[1], n[2], p.e ? p.e.ohm : this.ohm(p, 0.05)); },
      tras(p, dt, b) { const { s } = p, v = p.e.v, w = v * p.e.i; p.m = { i: p.e.i, v, w }; s.mJ = (s.mJ || 0) + w * dt * 1000; s.calor = suave(s.calor || 0, w / 5, dt, 0.4); const i = p.e.i; s.w = Math.max(0, (s.w || 0) + (dt * (i - 0.22 - (s.w || 0) * 0.004)) / 0.055); s.pide = 8.5 + 1.2 * Math.sin(b.t / 3); s.giro = ((s.giro || 0) + s.w * dt * 3) % 6.283; this.fija(p, b); },
      porPata: (p) => ({ 1: p.e.i, 2: -p.e.i }), lecturas: (p) => [["Corriente", amps(Math.abs(p.m.i))], ["Potencia", cifra(p.m.w, "W", 2)], ["Energía recibida", `${((p.s.mJ || 0) / 3600).toLocaleString("es-CL", { maximumFractionDigits: 2 })} mWh`]],
    },
    // Diodo o transistor por ensayar. C y E son los extremos; la base solo la usa el transistor
    ensayo: {
      nombre: () => "semiconductor por ensayar", patas: ["C", "B", "E"], textos: { C: "ánodo o colector", B: "base", E: "cátodo o emisor" }, huella: F(0, 1, 2), marco: [0.8, 1.3], alto: 2, siente: "temp", COLUMNAS: 3, MODELOS: { "1N4148": [{ is: 2.5e-9, n: 1.75, rs: 0.6 }, "#c65a34"], "1N5819": [{ is: 1.5e-6, n: 1.05, rs: 0.12 }, "#24252c"], "LED rojo": [curvaLed(1.9), "#ff3b25"], "LED verde": [curvaLed(2.1), "#4dff6a"], "LED azul": [curvaLed(3.1), "#3f7bff"], "2N2222": [null, "#24252c"] },
      teclas() { return Object.keys(this.MODELOS).map((t) => ({ id: t, t, x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (on && p.o.que !== id) { p.o.que = id; b.sucio = true; } }, cual: (p) => p.o.que || "1N4148",
      armar(p, n, C, b) { const [m] = this.MODELOS[this.cual(p)], dT = b.ambiente.temp - 25; if (m) { p.e = C.D(n.C, n.E, { ...m, is: m.is * Math.exp((0.002 * dT) / (m.n * 0.02585)) }); p.q = null; C.R(n.B, n.E, 1e9); } else { p.q = C.Q(n.C, n.B, n.E, { bf: 200, is: 1.4e-14 * Math.exp((0.002 * dT) / 0.02585) }); p.e = null; } }, ajustar(p, b) { b.sucio = true; },
      tras(p) { p.m = p.e ? { i: p.e.i, v: p.e.v } : { i: p.q.ic, v: p.q.vce, ib: p.q.ib }; }, lecturas(p) { return [["Es", this.cual(p)], ["Tensión", volts(p.m.v)], ["Corriente", amps(p.m.i)], ...(p.q ? [["Ganancia", p.m.ib > 1e-7 ? String(Math.round(p.m.i / p.m.ib)) : "—"]] : [])]; },
    },
    // Generador de laboratorio: seno centrado en cero, con frecuencia y amplitud a gusto. Hasta 200 Hz el circuito sigue la onda punto
    // por punto; más arriba, las partes preguntan por ella con b.veloz()
    generador: {
      nombre: () => "generador de señales", patas: ["OUT", "GND"], textos: { OUT: "salida", GND: "tierra" }, mesa: { w: 20, h: 12, altura: 4, bornes: [[5, 10.6], [9, 10.6]] }, COLUMNAS: 4, FORMAS: { seno: (x) => Math.sin(2 * Math.PI * x), cuadrada: (x) => (x - Math.floor(x) < 0.5 ? 1 : -1), triangular: (x) => { const u = x - Math.floor(x); return u < 0.25 ? 4 * u : u < 0.75 ? 2 - 4 * u : 4 * u - 4; } },
      frec: (p) => { const f = 0.5 * 2e5 ** (p.o.x ?? 0.7), k = 10 ** (Math.floor(Math.log10(f)) - 2); return Math.round(f / k) * k; }, lugar: (f) => Math.log(f / 0.5) / Math.log(2e5), amp: (p) => p.o.amp ?? 5, centro: (p) => p.o.centro || 0, forma: (p) => p.o.forma || "seno", CORTE: 200,
      teclas: (p) => (p.o.lista || []).map((f) => ({ id: String(f), t: cifra(f, "Hz"), x: -99, y: 0, w: 0, h: 0 })), tecla(p, b, id, on) { if (on) b.girar(p.id, "x", this.lugar(Number(id))); },
      giros: (p) => [{ clave: "x", texto: "Frecuencia", min: 0, max: 1, paso: 0.002, dice: () => cifra(p.c.frec(p), "Hz") }, { clave: "amp", texto: "Amplitud", min: 0.5, max: p.o.ampMax || 10, paso: 0.5, dice: (v) => (p.o.centro ? `de ${String(p.o.centro - v).replace(".", ",")} a ${String(p.o.centro + v).replace(".", ",")} V` : `±${String(v).replace(".", ",")} V`) }],
      toma: (p, x, y) => y < 9.4, arrastra(p, b, x) { b.girar(p.id, "x", Math.max(0, Math.min(1, (x - 2) / 16))); },
      fase: (p, t) => (p.s.fi || 0) + (p.s.f || 0) * (t - (p.s.t0 || 0)), valor(p, t) { return this.centro(p) + this.amp(p) * this.FORMAS[this.forma(p)](this.fase(p, t)); }, senal(p, b, t) { return this.valor(p, t); },
      armar(p, n, C, b) { p.ref = n.GND; p.e = C.V(n.OUT, n.GND, 0, 50); this.ajustar(p, b); },
      ajustar(p, b) { if (!p.e) return; const { s } = p, f = this.frec(p); s.fi = this.fase(p, b.t) % 1; s.t0 = b.t; s.f = f; b.marca = (b.marca || 0) + 1; const mio = (s.turno = (s.turno || 0) + 1), N = Math.max(24, Math.ceil(1 / f / 0.004)); if (f > this.CORTE) { p.e.volt = this.centro(p); b.cambio(); return; } let k = Math.ceil(s.fi * N); const paso = () => { if (p.s !== s || s.turno !== mio) return; p.e.volt = this.centro(p) + this.amp(p) * this.FORMAS[this.forma(p)](k / N); b.pendiente = true; k++; b.en(s.t0 + (k / N - s.fi) / f, paso); }; paso(); },
      veloz(p, b, r) { const f = this.frec(p); if (b.red(`${p.id}.OUT`) !== r || (b.micros[0] && b.red(`${p.id}.GND`) !== b.red(b.dePata(b.micros[0].p, "GND")))) return null; const a = this.amp(p), c = this.centro(p); return { f, lenta: f <= this.CORTE, fase: p.s.fi - f * p.s.t0, trabajo: 0.5, min: c - a, max: c + a, v: (t) => this.valor(p, t) }; }, tras(p) { p.m = { i: p.e.i, v: p.e.v }; }, porPata: (p) => ({ OUT: p.e.i, GND: -p.e.i }), lecturas(p) { return [["Frecuencia", cifra(this.frec(p), "Hz")], ["Amplitud", `±${volts(this.amp(p))}`]]; },
    },
    // Comparador doble de colector abierto: su salida solo sabe bajar. Para subir necesita una resistencia
    lm393: {
      nombre: () => "comparador LM393", patas: Array.from({ length: 8 }, (_, i) => String(i + 1)), textos: { 1: "salida A", 2: "− de A", 3: "+ de A", 4: "GND", 5: "+ de B", 6: "− de B", 7: "salida B", 8: "VCC" }, huella: DIP(8), marco: [0.7, 0.4],
      armar(p, n, C, b) { const g = n[4]; p.ref = g; p.i = C.R(n[8], g, 1e4); p.k = [[1, 3, 2], [7, 5, 6]].filter(([s]) => conectada(b, p, s)).map(([s, m, q]) => { [m, q].forEach((x) => { C.R(n[x], n[8], 1e8); }); /* sus entradas entregan unos nanoamperes: sueltas, suben */ return { s, m: n[m], q: n[q], d: 0, g: [m, q].map((x) => C.D(g, n[x], { is: 1e-12, n: 1, rs: 20 })), e: C.S(n[s], g, false, 40, 1e9) }; }); },
      resta: (b, k) => b.C.x[k.m] - b.C.x[k.q] + 1e-3, evaluar(p, b) { let c = false; p.k.forEach((k) => { const on = !p.dano && p.i.v > 2 && this.resta(b, k) < 0; if (on !== k.e.on) { k.e.on = on; c = true; } }); return c; }, cruce(p, b) { let f = 1; p.k.forEach((k) => { const x = this.resta(b, k); if (x * k.d < 0 && Math.abs(x) > 2e-3) f = Math.min(f, Math.abs(k.d) / (Math.abs(k.d) + Math.abs(x)) + 0.002); }); return f; },
      tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; p.k.forEach((k) => { k.d = this.resta(b, k); }); const u = Math.max(0, ...p.k.flatMap((k) => k.g.map((d) => d.i))), i = Math.max(0, ...p.k.map((k) => k.e.i)); if (!p.dano && castigo(p, Math.max(u / 0.01, i / 0.02), dt, 0.3, () => ({ t: "El LM393 se dañó.", c: u > 0.01 ? "Una entrada bajó de tierra sin nada que limite la corriente. Ponle una resistencia en serie." : `Su salida llevaba ${amps(i)}, y aguanta 20 mA.` }))) b.rearmar(); },
      porPata: (p) => ({ 8: p.i.i, 4: -p.i.i, ...Object.fromEntries(p.k.map((k) => [k.s, k.e.i])) }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ...p.k.map((k) => [`Salida ${k.s}`, k.e.on ? "abajo" : "suelta"])],
    },
    // Condensador de película: estable y sin polaridad. El electrolítico del mismo rótulo pierde capacidad al subir la frecuencia
    pelicula: {
      nombre: (o) => (o.barato ? `electrolítico de ${cifra(o.f, "F")}` : `condensador de película de ${cifra(o.f, "F")}`), patas: ["1", "2"], flexible: [3, 6], simetrica: true, marco: [1.6, 1], alto: 2, armar(p, n, C) { p.e = C.C(n[1], n[2], p.o.f * (p.o.barato ? 0.62 : 1), { v0: p.s.vc || 0, esr: p.o.barato ? 1.6 : 0.02, escala: 0.5, fino: true }); }, tras(p) { p.m = { i: p.e.i, v: p.e.v }; p.s.vc = p.e.vc; }, valores: () => ["barato", [false, true], (v) => (v ? "electrolítico" : "de película")], lecturas: (p) => [["Tensión", volts(p.m.v)], ["Tipo", p.o.barato ? "electrolítico" : "película"]],
    },
    // Caja de ensayo de 220 V: enchufe, fusible y una carga. Está fuera de la protoboard. Las corrientes son funciones del tiempo, y
    // exacto() las integra para comparar con lo que mide la placa
    red220: {
      nombre: () => "caja de ensayo de 220 V", patas: [], mesa: { w: 34, h: 13, altura: 5, bornes: [] }, COLUMNAS: 2, armar() {}, ajustar(p, b) { p.s.ex = null; b.cambio(); }, W: 2 * Math.PI * 50, VP: 220 * Math.SQRT2,
      CARGAS: { nada: "Nada enchufado", hervidor: "Hervidor, 2200 W", motor0: "Motor en vacío", motor: "Motor cargado", fluor: "Tubos fluorescentes", fuente: "Fuente conmutada", dimmer: "Ampolletas con dimmer" },
      teclas(p) { return (p.o.lista || Object.keys(this.CARGAS)).map((id) => ({ id, t: this.CARGAS[id], x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (on) b.girar(p.id, "que", id); }, cual: (p) => p.o.que || "hervidor",
      giros: (p) => (p.o.conCap ? [{ clave: "uF", texto: "Condensador en paralelo", min: 0, max: 60, paso: 1, dice: (v) => (v ? `${v} µF` : "sin condensador") }] : []), tension(t) { return this.VP * Math.sin(this.W * t); },
      corriente(p, t) {
        const x = this.W * t, r2 = Math.SQRT2, u = x / (2 * Math.PI), o = 2 * Math.PI * (u - Math.floor(u)), c = this.cual(p); let i = 0;
        if (c === "hervidor") i = 10 * r2 * Math.sin(x); else if (c === "motor0") i = 2.2 * r2 * Math.sin(x - 1.26); else if (c === "motor") i = 3 * r2 * Math.sin(x - 0.676); else if (c === "fluor") i = 1.7 * r2 * (Math.sin(x - 1.03) + 0.16 * Math.sin(3 * x - 2.1));
        else if (c === "dimmer") { const h = o % Math.PI; i = h > 1.2 ? 4.5 * r2 * Math.sin(o) : 0; } else if (c === "fuente") { const h = (o % Math.PI) - Math.PI / 2 + 0.06, a = 0.62; i = Math.abs(h) < a ? (o < Math.PI ? 1 : -1) * 10.4 * ((Math.cos(h) - Math.cos(a)) / (1 - Math.cos(a))) : 0; } // solo carga su condensador en la cresta
        return i + (p.o.uF ? this.VP * this.W * p.o.uF * 1e-6 * Math.cos(x) : 0);
      },
      exacto(p) { if (p.s.ex && p.s.de === `${this.cual(p)}|${p.o.uF}`) return p.s.ex; const N = 4000; let ii = 0, pp = 0, ab = 0, a1 = 0, b1 = 0, pico = 0; for (let k = 0; k < N; k++) { const t = (k + 0.5) / N / 50, i = this.corriente(p, t), x = this.W * t; ii += i * i; pp += i * this.tension(t); ab += Math.abs(i); a1 += i * Math.sin(x); b1 -= i * Math.cos(x); pico = Math.max(pico, Math.abs(i)); } const I = Math.sqrt(ii / N), P = pp / N, S = 220 * I, h = Math.hypot(a1, b1); p.s.de = `${this.cual(p)}|${p.o.uF}`; return (p.s.ex = { I, P, S, FP: S > 1 ? P / S : 1, Q: 220 * ((b1 * 2) / N / Math.SQRT2), cos: h > 1e-6 ? a1 / h : 1, media: ((ab / N) * Math.PI) / (2 * Math.SQRT2), pico }); },
      tras(p) { p.m = { i: 0, v: 0 }; }, lecturas(p) { const e = this.exacto(p); return [["Carga", this.CARGAS[this.cual(p)]], ["Corriente eficaz", amps(e.I)], ["Potencia activa", cifra(e.P, "W")], ["Factor de potencia", e.FP.toFixed(2).replace(".", ",")]]; },
    },
    // Pinza de corriente: un transformador que se abre y abraza un conductor. Entrega 50 mA por cada 100 A, adelantados un grado y medio
    pinza: {
      nombre: () => "pinza SCT-013-000", patas: ["1", "2"], mesa: { w: 16, h: 12, altura: 3, bornes: [[5, 11], [9, 11]] }, COLUMNAS: 3, ABRAZA: { fase: "Abraza la fase", neutro: "Abraza el neutro", ambos: "Abraza los dos" }, teclas(p) { return Object.entries(this.ABRAZA).map(([id, t]) => ({ id, t, x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (on) { p.o.que = id; b.cambio(); } },
      giros: (p) => [{ clave: "vueltas", texto: "Vueltas del cable por la pinza", min: 1, max: p.o.maxV || 5, paso: 1, dice: (v) => (v > 1 ? `${v} vueltas` : "una pasada") }], ajustar(p, b) { b.cambio(); },
      primaria(p, b, t) { const r = b.puestas.find((q) => q.tipo === "red220"); return r ? r.c.corriente(r, t) * (p.o.vueltas || 1) * ({ neutro: -1, ambos: 0.004 }[p.o.que] || 1) : 0; },
      armar(p, n, C, b) { const m = C.nodo(), t0 = b.t; p.e = C.seguir(C.I(n[2], n[1], 0), (t) => this.primaria(p, b, t0 + t + 1.5 / 18000) / 2000); C.C(n[1], n[2], 1e-9); const u = b.micros[0], g = u && u.p.n && u.p.n.GND, r = b.puestas.find((q) => q.tipo === "red220"); if (g && r) { C.R(n[2], g, 1e6); C.seguir(C.I(g, n[2], 0), (t) => 20e-12 * r.c.VP * r.c.W * Math.cos(r.c.W * (t0 + t))); } /* el cable de 220 V queda a 20 pF del secundario, y algo le contagia */ p.z = C.D(n[1], m, { is: 1e-12, n: 1, rs: 5, vz: 15 }); C.D(n[2], m, { is: 1e-12, n: 1, rs: 5, vz: 15 }); }, // dos diodos zener enfrentados la protegen si queda abierta
      tras(p, dt) { p.m = { i: p.e.i, v: p.e.v }; p.s.pico = Math.max((p.s.pico || 0) * Math.exp(-dt / 0.1), Math.abs(p.e.v)); }, porPata: (p) => ({ 1: -p.e.i, 2: p.e.i }), falla: (p) => p.s.pico > 9 && { t: "La pinza quedó sin carga: su secundario está abierto.", c: "Un transformador de corriente empuja su corriente cueste lo que cueste, y la tensión sube hasta donde puede. Este modelo trae dos zener que lo limitan. Uno de tablero no los trae, y es peligroso." }, lecturas(p) { return [["Abraza", this.ABRAZA[p.o.que || "fase"].replace("Abraza ", "")], ["Tensión de pico", volts(p.s.pico || 0)]]; },
    },
    // Transformador de tensión con su amplificador: la red entra por un lado, y por el otro sale una copia chica en torno a la mitad de la alimentación
    zmpt: {
      nombre: () => "sensor de tensión ZMPT101B", patas: ["VCC", "GND", "OUT"], textos: { VCC: "alimentación", GND: "tierra", OUT: "salida" }, mesa: { w: 18, h: 10, altura: 3, bornes: [[17, 2], [17, 5], [17, 8]] }, K: 1.5 / 311.1, viva: (p) => Boolean(p.m && p.m.v > 3),
      armar(p, n, C, b) { const t0 = b.t; p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 1500); p.e = C.seguir(C.V(n.OUT, n.GND, 0, 100), (t) => { const v = p.i.v || 0, r = b.puestas.find((q) => q.tipo === "red220"); return v < 3 ? 0 : v / 2 + (r ? r.c.tension(t0 + t - 0.8 / 18000) * this.K : 0); }); C.C(n.OUT, n.GND, 1e-9); },
      tras(p) { p.m = { i: p.i.i, v: p.i.v }; }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i - p.e.i, OUT: p.e.i }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Salida", volts(p.e.v)]],
    },
    // Pantalla de colores por SPI. Sus entradas son de 3,3 V. La memoria está en el propio módulo
    tft: {
      nombre: () => "pantalla TFT ILI9341", patas: ["VCC", "GND", "CS", "RST", "DC", "MOSI", "SCK", "LED"], textos: { VCC: "alimentación", GND: "tierra", RST: "reinicio", DC: "dato o comando", LED: "luz de fondo" }, mesa: { w: 30, h: 24, altura: 1.6, paso: 1, bornes: Array.from({ length: 8 }, (_, i) => [4 + i * 3.1, 1.1]) }, PUNTOS: [320, 240], viva: (p) => Boolean(p.m && p.m.v > 2.9 && p.m.rst > 2),
      armar(p, n, C) { const s = p.s; if (!s.px) { s.px = new Uint16Array(76800); s.version = 1; } p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 400); p.l = C.R(n.LED, n.GND, 90); C.R(n.RST, n.GND, 1e5); p.e = ["CS", "DC", "MOSI", "SCK"].map((k) => C.R(n[k], n.GND, 2e5)); p.r = C.elementos[C.elementos.length - 5]; },
      tras(p, dt, b) { const { s } = p; p.m = { i: p.i.i, v: p.i.v, luz: p.l.v, rst: p.r.v }; if (s.on && !this.viva(p)) { s.on = false; s.px.fill(0); s.sucia = true; } if (Boolean(s.luz) !== p.l.v > 2.4) { s.luz = p.l.v > 2.4; s.sucia = true; } if (s.sucia && b.t > (s.pinta || 0)) { s.sucia = false; s.pinta = b.t + 0.08; s.version++; } const u = Math.max(...p.e.map((e) => e.v)); if (!p.dano && castigo(p, u > 4.2 ? 1 : 0, dt, 6, () => ({ t: "La pantalla TFT se dañó.", c: "Sus entradas son de 3,3 V y recibían 5 V. Pon el adaptador de nivel en las cuatro señales." }))) b.rearmar(); },
      pantalla(p) { const d = new ImageData(320, 240), si = p.s.on && !p.dano, k = p.s.luz ? 1 : 0.12; for (let i = 0; i < 76800; i++) { const c = si ? p.s.px[i] : 0; d.data[i * 4] = 8 + ((c >> 11) & 31) * 7.9 * k; d.data[i * 4 + 1] = 9 + ((c >> 5) & 63) * 3.9 * k; d.data[i * 4 + 2] = 14 + (c & 31) * 7.7 * k; d.data[i * 4 + 3] = 255; } return d; },
      porPata: (p) => ({ VCC: p.i.i, LED: p.l.i, GND: -p.i.i - p.l.i }), lecturas: (p) => [["Alimentación", volts(p.m.v)], ["Luz de fondo", p.s.luz ? "encendida" : "apagada"], ["Estado", p.s.on ? "funcionando" : "sin iniciar"]],
    },
    // Panel de 36 celdas en dos mitades, cada una con su diodo de paso. Modelo de un diodo por mitad, con sus dos resistencias
    panel: {
      nombre: () => "panel solar de 10 W", patas: ["+", "-"], mesa: { w: 26, h: 20, altura: 1.5, bornes: [[9, 19], [16, 19]] }, VOC: 21.6, ISC: 0.62,
      giros: (p) => [{ clave: "sol", texto: "Irradiancia", min: 100, max: 1000, paso: 10, dice: (v) => `${v} W/m²` }, { clave: "temp", texto: "Temperatura de las celdas", min: -10, max: 75, paso: 1, dice: (v) => `${v} °C` }, ...(p.o.conSombra === false ? [] : [{ clave: "sombra", texto: "Sombra en media superficie", min: 0, max: 0.9, paso: 0.05, dice: (v) => (v ? `${Math.round(v * 100)} %` : "nada") }])], ajustar(p, b) { b.sucio = true; },
      poner(p, C, a, z) { const sol = (p.o.sol ?? 1000) / 1000, T = p.o.temp ?? 25, m = C.nodo(), n = (1.25 * 18 * (T + 273.15)) / 300; return [[a, m, 1], [m, z, 1 - (p.o.sombra || 0)]].map(([x, y, luz]) => { const i = this.ISC * sol * luz * (1 + 0.0005 * (T - 25)), u = C.nodo(), voc = (this.VOC / 2) * (1 - 0.003 * (T - 25)), is = (this.ISC * (1 + 0.0005 * (T - 25)) - voc / 400) / (Math.exp(voc / (n * 0.02585)) - 1); C.I(y, u, i); C.D(u, y, { is, n, rs: 1e-3 }); C.R(u, y, 400); C.D(y, x, { is: 1e-6, n: 1.05, rs: 0.05 }); return C.R(u, x, 0.35); }); },
      armar(p, n, C) { p.C = C; p.ref = n["-"]; p.e = this.poner(p, C, n["+"], n["-"])[0]; p.vp = C.R(n["+"], n["-"], 1e7); },
      // La curva exacta sale del mismo modelo, resuelta aparte con una fuente que recorre las tensiones
      exacto(p) { const k = `${p.o.sol}|${p.o.temp}|${p.o.sombra}`; if (p.s.ex && p.s.ex.k === k) return p.s.ex; const C = new p.C.constructor(3); this.poner(p, C, 1, 2); C.R(2, 0, 1); const f = C.V(1, 2, 0, 1e-3), l = []; let voc = 0; for (let v = 0; v < 27; v += 0.1) { f.volt = v; C.resolver(); const i = f.i; if (i < 0) { const [u, j] = l[l.length - 1]; voc = u + (0.1 * j) / (j - i); break; } l.push([v, i]); } const pm = l.reduce((a, q) => (q[0] * q[1] > a[0] * a[1] ? q : a)), cima = l.filter(([v, i], j) => j > 2 && j < l.length - 3 && [-3, -1, 1, 3].every((d) => v * i > l[j + d][0] * l[j + d][1])).length; return (p.s.ex = { k, voc, isc: l[0][1], vmp: pm[0], imp: pm[1], pmp: pm[0] * pm[1], l, cima }); },
      tras(p) { p.m = { i: p.e.i, v: p.vp.v }; }, porPata: (p) => ({ "+": -p.e.i, "-": p.e.i }), lecturas: (p) => [["Tensión", volts(p.m.v)], ["Entrega", amps(p.m.i)], ["Potencia", cifra(p.m.v * p.m.i, "W", 1)]],
    },
    // ESP32 en su placa de desarrollo: se alimenta por USB y trabaja a 3,3 V. Ningún pin aguanta 5 V
    esp32: {
      nombre: (o) => (o.rotulo ? `ESP32 «${o.rotulo}»` : "ESP32 DevKit"), micro: "esp32", patas: ["VIN", "GND2", "13", "12", "14", "27", "26", "25", "33", "32", "35", "34", "39", "36", "EN", "3V3", "GND", "15", "2", "4", "16", "17", "5", "18", "19", "21", "RX", "TX", "22", "23"], textos: { VIN: "5 V del USB", EN: "reinicio" }, siempre: ["GND", "3V3"], unidas: [["GND", "GND2"]],
      mesa: { w: 30, h: 15, altura: 2.2, paso: 1, bornes: Array.from({ length: 30 }, (_, i) => [2.4 + (i % 15) * 1.8, i < 15 ? 13.8 : 1.2]) },
      armar(p, n, C) { const g = n.GND, v = n["3V3"]; p.ref = g; p.s.rotos = p.s.rotos || {}; if (p.o.usb === false) p.e5 = C.R(v, g, 1e8); else { p.e5 = C.V(v, g, 3.3, 0.3); p.e5.on = !p.o.apagada; } p.chip = C.R(v, g, p.dano ? 12 : 66); if (n.VIN !== undefined) { p.usb = C.V(n.VIN, g, 4.85, 0.25); p.usb.on = p.e5.on; } else p.usb = null; pinesDe(p, n, C, v, g); }, evaluar(p) { if (p.micro.vigila.size) p.micro.vigilar(); return false; }, corre: (p) => !p.dano,
      // Lo que pide según lo que hace. La placa de desarrollo suma su regulador, su LED y el chip del USB: dormida gasta mil veces más que el módulo solo
      consumo(p, b) { const m = p.micro, solo = p.o.modulo; if (!m.encendida) return 0.02; if (m.duerme) return solo ? 12e-6 : 0.009; return (solo ? 0 : 0.012) + (b.t < (m.bootHasta || 0) - 1e-6 ? 0.045 : b.t < (m.txHasta || 0) - 1e-6 ? 0.19 : m.radio || (m.wifi && m.wifi.quiere) ? 0.1 : 0.045); },
      tras(p, dt, b) {
        p.m = { i: p.o.usb === false ? p.chip.i : -p.e5.i, v: p.chip.v }; cuidarPines(p, dt, b); const ohm = 3.3 / this.consumo(p, b); if (!p.dano && Math.abs(p.chip.ohm / ohm - 1) > 0.01) { p.chip.ohm = ohm; b.cambio(); }
        let alto = 0, cual; for (const q of p.micro.pines) if (q.e && q.modo !== 1) { const v = q.e.baja.v; if (v > alto) { alto = v; cual = q.n; } } if (!p.dano && castigo(p, alto > 4.1 ? 1.5 : 0, dt, 0.8, () => ({ t: "El ESP32 se dañó.", c: `Su pin ${cual} recibió ${volts(alto)}. Todos sus pines son de 3,3 V: usa un adaptador de nivel o un divisor.` }))) b.rearmar();
      },
      ajustar(p) { p.e5.on = !p.o.apagada; if (p.usb) p.usb.on = p.e5.on; }, mandoSi: (o) => (o.usb === false ? null : { tipo: "llave", clave: "apagada", textos: ["USB conectado", "USB desconectado"] }), falla: (p) => (p.s.trabado ? { t: p.s.trabado[0], c: p.s.trabado[1] } : p.m.i > 0.9 ? { t: "La salida de 3,3 V está en corto.", c: "Llega a tierra con muy poca resistencia." } : null), porPata: () => ({}), lecturas: (p) => [["Consumo", amps(p.m.i)], ["Salida de 3,3 V", volts(p.m.v)], ["WiFi", p.micro.wifi && p.micro.wifi.host ? p.micro.wifi.host.ip : "sin red"]],
    },
    router: {
      nombre: (o) => `router «${o.ssid}»`, patas: [], aLado: true, mesa: { w: 20, h: 9, altura: 2, bornes: [] }, armar() {}, ajustar() {}, mando: { tipo: "llave", clave: "apagado", textos: ["WiFi encendido", "WiFi apagado"] }, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas(p) { return [["Red", p.o.ssid], ["Canal", String(p.o.canal || 6)], ["Estado", p.o.apagado ? "apagado" : "funcionando"]]; },
    },
    // Un teléfono o computador con la página de la placa abierta. En la pantalla del sitio, la página corre de verdad en un marco aislado;
    // sin ella (en las pruebas), la parte misma pregunta el estado cada segundo
    navegador: {
      nombre: (o) => o.rotulo || "navegador", patas: [], mesa: (o) => (o.forma === "computador" ? { w: 20, h: 13, altura: 1, bornes: [] } : { w: 9, h: 15, altura: 1, bornes: [] }), armar() {}, equipo(p, b) { if (!p.s.h) p.s.h = b.wifi.equipo(p.o.rotulo || "Navegador"); return p.s.h; },
      placa: (p, b) => { const m = p.o.placa ? b.parte(p.o.placa).micro : b.micros[0]; return m && m.wifi && m.wifi.host; },
      pide(p, b, o, fin) { if (b.proyecto.alPedir) b.proyecto.alPedir(b, p.id, { metodo: "GET", cuerpo: "", ...o }); const z = this.placa(p, b); if (!z) { b.en(b.t + 2, () => fin(null)); return; } b.wifi.http(this.equipo(p, b), { dir: z.ip, puerto: p.o.puerto || 80, ...o }, (r) => { if (r && r.codigo === 200 && /json/.test(r.tipo)) { try { p.s.json = JSON.parse(r.cuerpo); p.s.tJson = b.t; } catch (e) { p.s.json = null; } } p.s.ultimo = r ? r.codigo : 0; fin(r); }); },
      visita(p, b, ruta, post) { const z = this.placa(p, b), { s } = p; if (s.cargando) return; s.cargando = true; s.url = z ? `http://${z.ip}${ruta.startsWith("/") ? ruta : `/${ruta}`}` : ""; this.pide(p, b, { ruta, metodo: post === undefined ? "GET" : "POST", cuerpo: post || "" }, (r) => { s.cargando = false; if (r && r.codigo && /html|plain/.test(r.tipo)) { s.html = r.cuerpo; s.aviso = r.codigo === 200 ? "" : `El servidor contestó ${r.codigo}.`; s.version = (s.version || 0) + 1; s.lista = r.codigo === 200; } else s.aviso = "No hay respuesta. El navegador vuelve a intentar."; }); },
      tras(p, dt, b) { const { s } = p; p.m = { i: 0, v: 0 }; if (b.t < (s.prox || 0)) return; s.prox = b.t + 1; if (!s.lista) { if (this.placa(p, b)) this.visita(p, b, "/"); else s.aviso = "Esperando que la placa entre a la red."; return; } if (!s.dom && p.o.sondea) this.pide(p, b, { ruta: p.o.sondea }, () => {}); }, lecturas: (p) => [["Dirección", p.s.url || "ninguna"], ["Última respuesta", p.s.ultimo ? String(p.s.ultimo) : "—"]],
    },
    // Temperatura, humedad y presión. La presión que mide es la del lugar: baja unos 11 hPa cada 100 m
    bme280: {
      nombre: () => "sensor BME280", patas: ["VCC", "GND", "SCL", "SDA"], textos: { VCC: "alimentación, 3,3 V", GND: "tierra", SCL: "reloj", SDA: "datos" }, huella: F(0, 1, 2, 3), marco: [0.7, 3.4], alto: 2, viva: (p) => Boolean(p.m && p.m.v > 1.7 && !p.dano && !p.debil), i2c: { dir: (p) => p.o.dir || 0x76, recibe() {}, entrega: (p, n) => Array(n).fill(0) },
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, this.ohm(p)); C.R(n.VCC, n.SDA, 1e4); C.R(n.VCC, n.SCL, 1e4); }, ohm: (p) => (p.s.sigue ? 5000 : 2e7), /* midiendo sin parar pide 0,66 mA; dormido, casi nada */ local: (p) => p.s.p * (1 - (p.o.altura || 0) / 44330) ** 5.255,
      tras(p, dt, b) { const { temp, hum, pres } = b.ambiente, s = p.s; p.m = { i: p.i.i, v: p.i.v }; if (p.i.v < 1.5) s.sigue = false; if (p.mirado !== b.version) { p.mirado = b.version; p.debil = b.C.impedancia(p.n.VCC) > 3000; } /* sin su cable le llega algo por los datos, y al medir se apaga */ if (p.i.ohm !== this.ohm(p)) { p.i.ohm = this.ohm(p); b.cambio(); } s.t = suave(s.t ?? temp, temp, dt, 1.5); s.h = suave(s.h ?? hum, hum, dt, 1.5); s.p = suave(s.p ?? pres, pres, dt, 1); }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), lecturas(p) { return [["Mide", `${(p.s.t ?? 0).toFixed(1).replace(".", ",")} °C y ${Math.round(p.s.h ?? 0)} %`], ["Presión del lugar", `${this.local(p).toFixed(1).replace(".", ",")} hPa`], ["Alimentación", volts(p.m.v)]]; },
    },
    // Broker MQTT: recibe lo que publican unos y se lo entrega a los que se suscribieron. Guarda el último mensaje de los temas retenidos
    broker: {
      nombre: () => "broker MQTT", patas: [], aLado: true, mesa: { w: 20, h: 11, altura: 2, bornes: [] }, COLUMNAS: 2, mando: { tipo: "llave", clave: "apagado", textos: ["Funcionando", "Caído"] },
      armar(p, n, C, b) { const { s } = p; if (s.h) return; s.h = b.wifi.equipo("Broker", { ip: "192.168.1.10", dominio: "broker.local" }); s.temas = new Map(); s.clientes = new Map(); s.log = []; s.h.puertos.set(1883, (c) => { let yo = null; c.lados[1].recibe = (m) => { if (yo) yo.visto = b.t; const x = this.atiende(p, b, c, yo, m); if (x) yo = x; }; c.lados[1].corta = (limpia) => { if (yo) this.baja(p, b, yo, limpia); }; }); },
      ajustar(p, b) { const { s } = p; s.h.caido = Boolean(p.o.apagado); if (s.h.caido) { s.clientes.forEach((x) => { x.c.abierta = false; }); s.clientes.clear(); } },
      coincide(f, t) { const a = f.split("/"), z = t.split("/"); for (let i = 0; i < a.length; i++) { if (a[i] === "#") return true; if (i >= z.length || (a[i] !== "+" && a[i] !== z[i])) return false; } return a.length === z.length; },
      atiende(p, b, c, yo, m) {
        const { s } = p, di = (o, t) => c.envia(1, o, t); if (m.tipo === "CONNECT") { if (p.o.usuarios && p.o.usuarios[m.usuario] !== m.clave) { di({ tipo: "CONNACK", codigo: 5 }, "CONNACK, no autorizado"); return null; } const v = s.clientes.get(m.id); if (v) this.baja(p, b, v, false); const x = { id: m.id, c, subs: new Map(), voluntad: m.voluntad, ka: m.ka, visto: b.t }; s.clientes.set(m.id, x); di({ tipo: "CONNACK", codigo: 0 }, "CONNACK"); return x; } if (!yo) return null;
        if (m.tipo === "SUBSCRIBE") { yo.subs.set(m.tema, m.qos); di({ tipo: "SUBACK" }, "SUBACK"); s.temas.forEach((v, t) => { if (v.retenido && this.coincide(m.tema, t)) di({ tipo: "PUBLISH", tema: t, valor: v.valor }, `PUBLISH ${t}  ${v.valor}`); }); } else if (m.tipo === "PUBLISH") this.publica(p, b, m.tema, m.valor, m.retenido, yo.id); else if (m.tipo === "PINGREQ") di({ tipo: "PINGRESP" }, "PINGRESP"); else if (m.tipo === "DISCONNECT") this.baja(p, b, yo, true); return null;
      },
      publica(p, b, tema, valor, retenido, de) { const { s } = p; s.temas.set(tema, { valor, retenido, de, t: b.t, n: ((s.temas.get(tema) || {}).n || 0) + 1 }); s.log.push({ t: b.t, tema, valor, de }); if (s.log.length > 200) s.log.splice(0, 100); s.clientes.forEach((x) => { if ([...x.subs.keys()].some((f) => this.coincide(f, tema))) x.c.envia(1, { tipo: "PUBLISH", tema, valor }, `PUBLISH ${tema}  ${valor}`); }); },
      // Quien se va sin despedirse deja hablar a su última voluntad
      baja(p, b, x, limpia) { const { s } = p; if (s.clientes.get(x.id) !== x) return; s.clientes.delete(x.id); x.c.abierta = false; if (!limpia && x.voluntad) this.publica(p, b, x.voluntad.tema, x.voluntad.valor, x.voluntad.retenido, "última voluntad"); },
      tras(p, dt, b) { p.m = { i: 0, v: 0 }; if (p.o.apagado) return; for (const x of p.s.clientes.values()) if (b.t - x.visto > 1.5 * x.ka) this.baja(p, b, x, false); },
      teclas: (p) => (p.o.botones || []).map((q, i) => ({ id: String(i), t: q.t, x: -99, y: 0, w: 0, h: 0 })), tecla(p, b, id, on) { const q = p.o.botones[Number(id)]; if (on && q && !p.o.apagado) this.publica(p, b, q.tema, q.valor, Boolean(q.retenido), "Teléfono"); }, lecturas: (p) => [["Conectados", [...p.s.clientes.keys()].join(", ") || "ninguno"], ["Temas", String(p.s.temas.size)]],
    },
    bh1750: {
      nombre: () => "sensor de luz BH1750", patas: ["VCC", "GND", "SCL", "SDA", "ADDR"], textos: { VCC: "alimentación, 3,3 V", GND: "tierra", SCL: "reloj", SDA: "datos", ADDR: "elige la dirección" }, huella: F(0, 1, 2, 3, 4), marco: [0.7, 3.6], alto: 2, viva: (p) => Boolean(p.m && p.m.v > 2.4), i2c: { dir: () => 0x23, recibe() {}, entrega: (p, n) => Array(n).fill(0) },
      armar(p, n, C) { p.ref = n.GND; p.i = C.R(n.VCC, n.GND, 2e4); C.R(n.VCC, n.SDA, 1e4); C.R(n.VCC, n.SCL, 1e4); C.R(n.ADDR, n.GND, 1e5); }, tras(p, dt, b) { p.m = { i: p.i.i, v: p.i.v }; p.s.lux = suave(p.s.lux ?? b.ambiente.lux, b.ambiente.lux, dt, 0.15); }, porPata: (p) => ({ VCC: p.i.i, GND: -p.i.i }), lecturas: (p) => [["Mide", `${Math.round(p.s.lux || 0).toLocaleString("es-CL")} lux`], ["Alimentación", volts(p.m.v)]],
    },
    // Un día de campo: mueve la temperatura, la humedad y la luz según la hora
    dia: {
      nombre: () => "sol y clima", patas: [], aLado: true, mesa: { w: 20, h: 9, altura: 0.6, bornes: [] }, armar() {}, hora: (b) => (12 + b.t / 3600) % 24, tras(p, dt, b) { p.m = { i: 0, v: 0 }; if (p.s.t !== undefined && b.t - p.s.t < 5) return; p.s.t = b.t; const h = this.hora(b), sol = Math.max(0, Math.sin(((h - 6.5) / 12) * Math.PI)), nube = 0.8 + 0.2 * Math.sin(b.t / 700) * Math.sin(b.t / 233), a = b.ambiente; a.temp = 9 + 13 * Math.max(0, Math.sin(((h - 8.5) / 14) * Math.PI)) + (p.o.calor || 0) + 0.3 * Math.sin(b.t / 410); a.hum = Math.round(Math.max(20, Math.min(95, 92 - 2.2 * (a.temp - 9)))); a.lux = 3 + 60000 * sol ** 1.3 * nube; },
      giros: () => [{ clave: "calor", texto: "Ola de calor", min: 0, max: 15, paso: 1, dice: (v) => (v ? `${v} °C más` : "no") }], ajustar(p) { p.s.t = undefined; }, lecturas(p, b) { const h = this.hora(b); return [["Hora", `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`], ["Temperatura", `${b.ambiente.temp.toFixed(1).replace(".", ",")} °C`]]; },
    },
    // Base de series de tiempo: entiende line protocol, guarda el detalle por un plazo y promedios por hora para siempre
    influx: {
      nombre: () => "base de series", patas: [], aLado: true, mesa: { w: 20, h: 10, altura: 2, bornes: [] }, giros: () => [{ clave: "limite", texto: "Avisar si la temperatura pasa de", min: 15, max: 40, paso: 1, dice: (v) => `${v} °C` }], ajustar() {},
      armar(p, n, C, b) { const { s } = p; if (s.h) return; s.h = b.wifi.equipo("Base de series", { ip: "192.168.1.12", dominio: "influx.local" }); s.crudo = new Map(); s.hora = new Map(); s.lotes = 0; s.h.puertos.set(8086, (q, fin) => { if (!/^\/api\/v2\/write\?/.test(q.ruta)) { fin(404, "text/plain", "not found"); return; } if (q.cabeceras.Authorization !== `Token ${p.o.ficha}`) { fin(401, "application/json", '{"code":"unauthorized"}'); return; } const l = []; for (const x of q.cuerpo.split("\n").filter(Boolean)) { const r = this.linea(x); if (!r) { fin(400, "application/json", '{"code":"invalid"}'); return; } l.push(r); } s.lotes++; s.ultimoLote = l.length; l.forEach((r) => Object.entries(r.campos).forEach(([k, v]) => this.guarda(p, k, r.t, v))); s.version = (s.version || 0) + 1; fin(204, "text/plain", ""); }); },
      linea(x) { const m = /^(\w+)((?:,\w+=[\w.-]+)*) ((?:\w+=-?[\d.]+)(?:,\w+=-?[\d.]+)*) (\d{10})$/.exec(x); return m && { medida: m[1], campos: Object.fromEntries(m[3].split(",").map((c) => { const [k, v] = c.split("="); return [k, Number(v)]; })), t: Number(m[4]) }; },
      guarda(p, k, t, v) { const l = p.s.crudo.get(k) || p.s.crudo.set(k, []).get(k); let i = l.length; while (i && l[i - 1][0] > t) i--; if (i && l[i - 1][0] === t) l[i - 1][1] = v; else l.splice(i, 0, [t, v]); },
      // Cada hora cerrada queda resumida, y el detalle viejo se borra
      tras(p, dt, b) { p.m = { i: 0, v: 0 }; const { s } = p; if (b.t < (s.prox || 0)) return; s.prox = b.t + 60; const dias = (p.o.dias || 1) * 86400; s.crudo.forEach((l, k) => { const h = s.hora.get(k) || s.hora.set(k, new Map()).get(k), fin = l.length ? l[l.length - 1][0] : 0, x = Math.floor(fin / 3600); for (const q of [x - 1, x - 2, x - 3]) { const z = l.filter(([t]) => Math.floor(t / 3600) === q); if (z.length) h.set(q * 3600, z.reduce((a, [, v]) => a + v, 0) / z.length); } while (l.length && l[0][0] < fin - dias) l.shift(); }); const T = s.crudo.get("temperatura"); if (T && T.length) { const z = T.filter(([t]) => t > T[T.length - 1][0] - 300); s.alerta = z.length > 3 && z.every(([, v]) => v > (p.o.limite ?? 28)); } },
      // Promedio por ventana de w segundos
      ventanas(p, k, w) { const m = new Map(); (p.s.crudo.get(k) || []).forEach(([t, v]) => { const x = Math.floor(t / w) * w, q = m.get(x) || m.set(x, [0, 0]).get(x); q[0] += v; q[1]++; }); return [...m].map(([t, [s, n]]) => [t, s / n]); }, lecturas: (p) => [["Series", String(p.s.crudo.size)], ["Lotes recibidos", String(p.s.lotes)], ["Puntos de detalle", String([...p.s.crudo.values()].reduce((a, l) => a + l.length, 0))]],
    },
    // Medidor de energía monofásico en riel DIN, con salida Modbus. Mapa como el del SDM120: medidas en float de 32 bits, dos registros cada una
    medidor: {
      nombre: () => "medidor de energía Modbus", patas: ["A", "B", "GND"], textos: { A: "par RS-485", B: "par RS-485", GND: "tierra de la comunicación" }, mesa: { w: 30, h: 19, altura: 4, bornes: [[9.5, 17.6], [13, 17.6], [16.5, 17.6]] }, rs485: true, viva: () => true, COLUMNAS: 2, CARGAS: ["nada", "hervidor", "motor", "fluor", "fuente"],
      teclas(p) { return this.CARGAS.map((id) => ({ id, t: CATALOGO.red220.CARGAS[id], x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (on) { p.o.que = id; p.s.ex = null; b.cambio(); } },
      mide(p) { const e = CATALOGO.red220.exacto(p), v = p.s.v || 220, k = v / 220; return { V: v, I: e.I * k, P: e.P * k * k, S: e.S * k * k, Q: e.Q * k * k, FP: e.FP, Hz: p.s.hz || 50, kWh: 1284.37 + (p.s.kWh || 0) }; },
      registros(p) { const m = this.mide(p), r = new Map(), f = new Map([[0x14, p.o.dir], [0x1c, 0]]); Object.entries({ 0x00: m.V, 0x06: m.I, 0x0c: m.P, 0x12: m.S, 0x18: m.Q, 0x1e: m.FP, 0x46: m.Hz, 0x48: m.kWh }).forEach(([a, v]) => { const [x, y] = enDos(v); r.set(Number(a), x); r.set(Number(a) + 1, y); }); return { medidas: r, fijos: f }; }, escribeReg: () => false,
      armar(p, n, C) { p.ref = n.GND; ["A", "B"].forEach((k) => C.R(n[k], n.GND, 2e4)); p.s.manda = p.s.manda || 0; }, tras(p, dt, b) { const { s } = p; p.m = { i: 0, v: 0 }; s.v = 220 + 2.4 * Math.sin(b.t / 7) + 1.1 * Math.sin(b.t / 2.3); s.hz = 50 + 0.03 * Math.sin(b.t / 5); s.kWh = (s.kWh || 0) + (CATALOGO.red220.exacto(p).P * dt) / 3.6e6; Esclavo.oye(p, b); },
      corriente: (p, t) => CATALOGO.red220.corriente(p, t), lecturas(p) { const m = this.mide(p); return [["Tensión", volts(m.V)], ["Corriente", amps(m.I)], ["Potencia", cifra(m.P, "W")], ["Energía", `${m.kWh.toLocaleString("es-CL", { maximumFractionDigits: 2 })} kWh`], ["Dirección", String(p.o.dir)], ["Velocidad", `${p.o.baud} baudios`], ["Paridad", ["ninguna", "", "par", "impar"][p.o.par || 0]]]; },
    },
    // Variador de frecuencia con un motor, esclavo Modbus. Registros que se escriben: 0, velocidad pedida; 1, marcha. De medida: 0, velocidad; 1, corriente por diez
    variador: {
      nombre: () => "variador de frecuencia", patas: ["A", "B", "GND"], textos: { A: "par RS-485", B: "par RS-485", GND: "tierra de la comunicación" }, mesa: { w: 22, h: 19, altura: 4, bornes: [[5, 17.6], [8.5, 17.6], [12, 17.6]] }, rs485: true, viva: (p) => !p.o.mudo, mando: { tipo: "llave", clave: "mudo", textos: ["con alimentación", "sin alimentación"] }, ajustar() {},
      registros(p) { const s = p.s; return { fijos: new Map([[0, s.pide], [1, s.marcha]]), medidas: new Map([[0, Math.round(s.rpm)], [1, Math.round(s.amp * 10)]]) }; }, escribeReg(p, b, a, v) { if (a === 0 ? v > 1500 : v > 1) return false; p.s[a ? "marcha" : "pide"] = v; p.s.escritas = (p.s.escritas || 0) + 1; return true; },
      armar(p, n, C) { const { s } = p; p.ref = n.GND; ["A", "B"].forEach((k) => C.R(n[k], n.GND, 2e4)); s.manda = s.manda || 0; s.pide = s.pide ?? 900; s.marcha = s.marcha ?? 1; s.rpm = s.rpm ?? 900; s.amp = s.amp ?? 2; }, tras(p, dt, b) { const { s } = p, meta = s.marcha && !p.o.mudo ? s.pide : 0; p.m = { i: 0, v: 0 }; s.rpm += Math.sign(meta - s.rpm) * Math.min(Math.abs(meta - s.rpm), 500 * dt); s.amp = s.rpm > 5 ? 0.8 + s.rpm / 750 : 0; s.giro = ((s.giro || 0) + (s.rpm / 9.55) * dt * 0.15) % 6.283; Esclavo.oye(p, b); }, lecturas: (p) => [["Dirección", String(p.o.dir)], ["Velocidad", `${Math.round(p.s.rpm)} rpm`], ["Pedida", p.s.marcha ? `${p.s.pide} rpm` : "detenido"], ["Escrituras recibidas", String(p.s.escritas || 0)]],
    },
    // Programa de supervisión que pregunta por Modbus TCP. Revisa que cada respuesta sea la suya, por su número de transacción
    scada: {
      nombre: (o) => o.rotulo, patas: [], aLado: true, mesa: { w: 13, h: 10, altura: 1, bornes: [] }, armar(p, n, C, b) { const { s } = p; if (!s.h) { s.h = b.wifi.equipo(p.o.rotulo); s.tid = 100 * (1 + [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 90); s.bien = s.malas = 0; } },
      pide(p, b, unidad, pdu, fin) { const { s } = p; if (!s.con || !s.con.abierta) return false; const t = (s.tid = (s.tid + 1) & 65535), l = pdu.length + 1; s.espera = { t: b.t, tid: t, unidad, f: pdu[0], fin }; const d = Uint8Array.from([t >> 8, t & 255, 0, 0, l >> 8, l & 255, unidad, ...pdu]); s.con.envia(0, d, hexaDe(d)); return true; },
      tras(p, dt, b) {
        const { s, o } = p; p.m = { i: 0, v: 0 }; if (s.espera && b.t - s.espera.t > 2.5) { s.malas++; s.error = "sin respuesta"; s.espera = null; } if (b.t < (s.prox || 0)) return; s.prox = b.t + (o.ms || 500) / 1000; if (s.con && (!s.con.abierta || !b.wifi.activa)) { s.con.abierta = false; s.con = null; s.espera = null; }
        if (!s.con) { if (s.llamando) return; const m = b.micros[0].wifi, z = m && m.host; if (!z) return; s.llamando = true; b.wifi.conectar(s.h, z.ip, 502, (c) => { s.llamando = false; if (!c) return; s.con = c; let t = []; c.lados[0].recibe = (d) => { t.push(...d); while (t.length >= 8) { const n = 6 + ((t[4] << 8) | t[5]); if (t.length < n) break; this.llega(p, b, t.slice(0, n)); t = t.slice(n); } }; c.lados[0].corta = () => { s.con = null; s.espera = null; }; }); return; }
        if (!s.espera) this.pide(p, b, o.unidad, [o.f, o.reg >> 8, o.reg & 255, 0, o.n]);
      },
      llega(p, b, t) { const { s, o } = p, e = s.espera; if (!e || ((t[0] << 8) | t[1]) !== e.tid || t[6] !== e.unidad || (t[7] & 0x7f) !== e.f) { s.malas++; s.error = "llegó la respuesta de otro"; return; } s.espera = null; if (t[7] & 0x80) { s.exc = t[8]; s.error = `excepción 0x${t[8].toString(16).toUpperCase().padStart(2, "0")}`; if (e.fin) e.fin(t[8]); return; } if (e.fin) { e.fin(0); return; } s.exc = 0; s.error = ""; s.bien++; s.tv = b.t; const d = t.slice(9); if (o.n === 2) { F32.setUint16(0, (d[0] << 8) | d[1]); F32.setUint16(2, (d[2] << 8) | d[3]); s.valor = F32.getFloat32(0); } else s.valor = (d[0] << 8) | d[1]; }, lecturas: (p) => [["Pregunta", `equipo ${p.o.unidad}, registro ${p.o.reg}`], ["Valor", p.s.valor === undefined ? "—" : p.s.valor.toFixed(1).replace(".", ",")], ["Respuestas", String(p.s.bien)], ["Errores", String(p.s.malas)]],
    },
    // Celda de litio con su cuenta de carga. Anota cada cambio de corriente, para dibujarla y para sumarla
    celda18650: {
      nombre: () => "celda 18650", patas: ["+", "-"], mesa: { w: 20, h: 7, altura: 2, bornes: [[18.6, 2], [18.6, 5]] }, MAH: 3000,
      armar(p, n, C) { const { s } = p; s.mAs = s.mAs || 0; s.log = s.log || []; s.cortes = s.cortes || []; p.ref = n["-"]; p.e = C.V(n["+"], n["-"], this.tension(p), 0.06); }, tension: (p) => 4.15 - 0.75 * Math.min(1, (p.s.mAs || 0) / 3.6 / 3000),
      tras(p, dt, b) { const { s } = p, i = -p.e.i * 1000, u = s.log[s.log.length - 1]; p.m = { i: i / 1000, v: p.e.v }; s.mAs += i * dt; if (!u || Math.abs(i - u[1]) > 0.02 * Math.max(Math.abs(u[1]), 0.002)) { if (u && u[1] < 25 && i >= 25) { s.cortes.push({ t: b.t, mAs: s.mAs - i * dt }); if (s.cortes.length > 8) s.cortes.shift(); s.version = (s.version || 0) + 1; } s.log.push([b.t - dt, i]); if (s.log.length > 900) s.log.splice(0, 300); } if (p.e.i < -4 && !s.corte) { s.corte = true; p.e.on = false; b.cambio(); } },
      // El último ciclo completo, entre dos despertares: con la cuenta de carga de la celda, y sumando el gráfico
      ciclo(p) { const { cortes: c, log: l } = p.s; if (!c || c.length < 2) return null; const [a, z] = c.slice(-2), T = z.t - a.t; let suma = 0; l.forEach(([t, i], k) => { const x = Math.max(a.t, t), y = Math.min(z.t, k + 1 < l.length ? l[k + 1][0] : z.t); if (y > x) suma += i * (y - x); }); const d = l.filter(([t]) => t > a.t && t < z.t), media = (z.mAs - a.mAs) / T; return { T, media, sumada: suma / T, pico: Math.max(...d.map((x) => x[1])), dormido: Math.min(...d.map((x) => x[1])), desde: a.t, l }; },
      // La celda también se gasta sola, cerca de 2 % al mes. Se deja un 15 % sin usar
      horas(p, mA) { return (this.MAH * 0.85) / (mA + (this.MAH * 0.02) / 720); }, falla: (p) => p.s.corte && { t: "La celda cortó por cortocircuito.", c: "Una 18650 en corto entrega decenas de amperes y puede incendiarse. Usa siempre celdas con protección, y un portapilas." },
      porPata: (p) => ({ "+": p.e.i, "-": -p.e.i }), lecturas: (p) => [["Tensión", volts(p.m.v)], ["Entrega", amps(p.m.i)], ["Usado", `${((p.s.mAs || 0) / 3.6).toLocaleString("es-CL", { maximumFractionDigits: 1 })} µAh`]],
    },
    // Regulador de baja caída: entrega 3,3 V con la celda casi descargada, y para él gasta menos de 2 µA
    ldo: {
      nombre: () => "regulador MCP1700 de 3,3 V", patas: ["GND", "IN", "OUT"], textos: { GND: "tierra", IN: "entrada", OUT: "salida de 3,3 V" }, huella: F(0, 1, 2), marco: [0.8, 1.3], alto: 2,
      armar(p, n, C) { p.ref = n.GND; p.q = C.R(n.IN, n.GND, 2.4e6); p.e = C.V(n.OUT, n.GND, 3.3, 0.4); p.e.on = false; p.k = C.I(n.IN, n.GND, 0); }, evaluar(p) { const v = p.q.v, on = v > 2, sale = Math.min(3.3, v - 0.18), i = on ? Math.max(0, -p.e.i) : 0; let c = false; if (on !== p.e.on) { p.e.on = on; c = true; } if (on && Math.abs(sale - p.e.volt) > 2e-3) { p.e.volt = sale; c = true; } if (Math.abs(i - p.k.amp) > 1e-3 * Math.max(i, 1e-6)) { p.k.amp = i; c = true; } return c; },
      tras(p) { p.m = { i: p.k.amp, v: p.e.v }; }, porPata: (p) => ({ IN: p.k.amp + p.q.i, OUT: p.e.i, GND: -p.k.amp - p.q.i - p.e.i }), lecturas: (p) => [["Entrada", volts(p.q.v)], ["Salida", volts(p.m.v)], ["Entrega", amps(p.m.i)]],
    },
    // Tablero trifásico con un automático. Un borne flojo tiene más resistencia, y calienta con el cuadrado de la corriente
    tablero: {
      nombre: () => "tablero de la bodega", patas: [], aLado: true, mesa: { w: 24, h: 26, altura: 3, bornes: [] }, FASES: ["R", "S", "T"], armar() {}, ajustar() {},
      giros: () => [{ clave: "amp", texto: "Corriente por fase", min: 0, max: 63, paso: 1, dice: (v) => `${v} A` }, { clave: "flojo", texto: "Soltar el borne S", min: 0, max: 1, paso: 0.05, dice: (v) => (v ? `${Math.round(v * 100)} %` : "bien apretado") }],
      // Resistencia del borne en ohms; 12 °C por cada watt; tres minutos para calentarse
      ohm: (p, f) => 4e-4 * (1 + (f === "S" ? (p.o.flojo || 0) * 9 : 0)), tras(p, dt, b) { const { s } = p, amb = b.ambiente.temp; p.m = { i: 0, v: 0 }; s.T = s.T || { R: amb, S: amb, T: amb }; this.FASES.forEach((f, k) => { const w = (p.o.amp * [0.98, 1, 1.02][k]) ** 2 * this.ohm(p, f); s.T[f] = suave(s.T[f], amb + 12 * w, dt, 180); }); b.puestas.forEach((q) => { if (q.o.sitio) q.o.t = q.o.sitio === "amb" ? amb : s.T[q.o.sitio]; }); },
      lecturas: (p) => p.c.FASES.map((f) => [`Borne ${f}`, `${p.s.T[f].toFixed(1).replace(".", ",")} °C`]),
    },
    // Teléfono con una conversación de Telegram. El servidor es el del bot, en internet: exige su token en cada pedido
    chat: {
      nombre: () => "Telegram", patas: [], aLado: true, mesa: { w: 14, h: 22, altura: 1, bornes: [] }, COLUMNAS: 1,
      armar(p, n, C, b) { const { s } = p; if (s.h) return; s.l = []; s.cola = []; s.n = 1; s.h = b.wifi.equipo("Telegram", { ip: "149.154.167.220", dominio: "api.telegram.org", afuera: true }); s.h.puertos.set(443, (q, fin) => { const r = /^\/bot([^/]*)\/(\w+)(?:\?(.*))?$/.exec(q.ruta), di = (c, o) => fin(c, "application/json", JSON.stringify(o)); if (!r || r[1] !== p.o.token) { di(401, { ok: false, error_code: 401, description: "Unauthorized" }); return; } const a = { ...RedLab().argumentos(r[3]), ...RedLab().argumentos(q.cuerpo) }; if (r[2] === "sendMessage" && a.text) { s.l.push({ t: b.t, bot: true, texto: a.text }); s.version = (s.version || 0) + 1; di(200, { ok: true }); } else if (r[2] === "getUpdates") { const o = Number(a.offset || 0); s.cola = s.cola.filter((x) => x.update_id >= o); di(200, { ok: true, result: s.cola }); } else di(400, { ok: false, error_code: 400 }); }); },
      teclas: () => [{ id: "recibido", t: "Contestar «recibido»", x: -99, y: 0, w: 0, h: 0 }], tecla(p, b, id, on) { if (!on) return; p.s.l.push({ t: b.t, bot: false, texto: id }); p.s.cola.push({ update_id: p.s.n++, message: { text: id } }); p.s.version = (p.s.version || 0) + 1; }, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas: (p) => [["Mensajes del bot", String(p.s.l.filter((x) => x.bot).length)]],
    },
    // Planta de un lugar con routers inventados. La señal baja con la distancia y con cada muro que atraviesa
    planta: {
      nombre: () => "planta del lugar", patas: [], aLado: true, mesa: { w: 40, h: 26, altura: 0.8, bornes: [] }, COLUMNAS: 3, MUROS: [[14, 0, 14, 9], [14, 12, 14, 24], [27, 0, 27, 15], [14, 15, 23, 15], [26, 15, 40, 15]],
      LUGARES: { casa: ["Casa", 9, 19, [["Casa-Luna", 6, 4, 4, 3], ["Depto-2B", 1, 30, 4, 3], ["Depto-3A", 11, 38, 22, 6], ["TV-sala", 6, 12, 21, 3]]], edificio: ["Edificio", 20, 6, [["Piso4-Norte", 1, 17, 3, 3], ["Piso4-Sur", 6, 24, 12, 3], ["Los-Aromos", 6, 31, 8, 6], ["Router-9F", 11, 5, 21, 3], ["Impresora", 1, 20, 21, 2], ["Piso5", 6, 8, 5, 3]]], oficina: ["Oficina", 33, 7, [["Oficina", 3, 30, 3, 3], ["Visitas", 3, 30.5, 3.5, 0], ["Sala-reuniones", 9, 20, 20, 3], ["Contabilidad", 8, 6, 5, 3]]], feria: ["Feria", 20, 20, [["Stand-01", 1, 18, 18, 3], ["Stand-02", 1, 33, 20, 3], ["Stand-03", 6, 30, 18, 0], ["Stand-04", 6, 5, 20, 3], ["Stand-05", 11, 22, 22, 3], ["Stand-06", 11, 17, 21, 3], ["Prensa", 4, 36, 4, 6]]], bodega: ["Bodega", 8, 8, [["Bodega-CFT", 11, 10, 5, 3], ["Taller", 5, 36, 10, 3]]] },
      cual: (p) => p.o.lugar || "casa", teclas() { return Object.entries(this.LUGARES).map(([id, [t]]) => ({ id, t, x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (!on) return; p.o.lugar = id; [, p.o.x, p.o.y] = this.LUGARES[id]; p.s.version = (p.s.version || 0) + 1; }, armar(p) { if (p.o.x === undefined) [, p.o.x, p.o.y] = this.LUGARES[this.cual(p)]; },
      toma: (p, x, y) => Math.hypot(x - p.o.x, y - p.o.y) < 3, arrastra(p, b, x, y) { p.o.x = Math.max(1, Math.min(39, x)); p.o.y = Math.max(1, Math.min(23, y)); p.s.version = (p.s.version || 0) + 1; },
      cruza(a, b, c, d, [e, f, g, h]) { const s = (x, y, z, w, u, v) => Math.sign((z - x) * (v - y) - (w - y) * (u - x)); return s(a, b, c, d, e, f) !== s(a, b, c, d, g, h) && s(e, f, g, h, a, b) !== s(e, f, g, h, c, d); }, muros(p, x, y) { return this.MUROS.filter((m) => this.cruza(p.o.x, p.o.y, x, y, m)).length; },
      // Una unidad del plano es medio metro. A un metro llegan −38 dBm; después, 30 dB menos por cada diez veces más lejos, y 7 por muro
      potencia(p, x, y) { const d = Math.max(1, Math.hypot(x - p.o.x, y - p.o.y) / 2); return -38 - 30 * Math.log10(d) - 7 * this.muros(p, x, y); }, todas(p) { return this.LUGARES[this.cual(p)][3].map(([ssid, canal, x, y, cifrado], i) => ({ ssid, canal, x, y, cifrado, rssi: this.potencia(p, x, y), mac: `02:00:5E:20:00:0${i + 1}` })); },
      redes(p, b) { return this.todas(p).map((r) => ({ ...r, rssi: Math.round(r.rssi + (b.wifi.azar() - 0.5) * 3) })).filter((r) => r.rssi > -94).sort((a, z) => z.rssi - a.rssi); },
      // Interferencia en 1, 6 y 11: la potencia de cada red, según cuánto se encima con ese canal
      carga(p) { return [1, 6, 11].map((c) => [c, this.todas(p).filter((r) => r.rssi > -94).reduce((a, r) => a + Math.max(0, 1 - Math.abs(r.canal - c) / 4) * 10 ** (r.rssi / 10), 1e-10)]).sort((a, z) => a[1] - z[1]); }, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas(p) { return [["Lugar", this.LUGARES[this.cual(p)][0]], ["Redes", String(this.todas(p).length)]]; },
    },
    // Computador que pide el segundo factor. Calcula el código por su cuenta, con la misma clave y su propia hora
    acceso: {
      nombre: () => "acceso con segundo factor", patas: [], aLado: true, mesa: { w: 22, h: 15, altura: 1, bornes: [] }, COLUMNAS: 1, armar() {}, ajustar() {}, giros: () => [{ clave: "ventana", texto: "Tolerancia del servidor", min: 0, max: 5, paso: 1, dice: (v) => (v ? `${v * 30} s a cada lado` : "ninguna") }],
      teclas: () => [{ id: "envia", t: "Escribir el código de la pantalla", x: -99, y: 0, w: 0, h: 0 }], hora: (b) => Date.UTC(2026, 6, 1, 16) / 1000 + b.t, tecla(p, b, id, on) { if (!on) return; const m = b.micros[0], v = m.ver("visible") && m.ver("codigo"), { s } = p; s.version = (s.version || 0) + 1; if (v === undefined || v === false) { s.dice = "La pantalla no muestra un código"; s.ok = null; return; } this.prueba(p, b, String(v).padStart(6, "0")); },
      prueba(p, b, c) { const { s } = p, k = base32(p.o.clave), t = Math.floor(this.hora(b) / 30), w = p.o.ventana || 0; s.puesto = c; s.ok = false; for (let i = -w; i <= w; i++) if (totp(k, t + i) === c) { s.ok = s.usado !== t + i; s.repetido = !s.ok; if (s.ok) s.usado = t + i; break; } s.t = b.t; s.dice = s.ok ? "Entraste" : s.repetido ? "Ese código ya se usó" : "Código incorrecto"; s.repetido = false; return s.ok; }, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas: (p) => [["Último código", p.s.puesto || "—"], ["Resultado", p.s.dice || "—"]],
    },
    // Servidor de la casa: recibe medidas por TLS con certificado en los dos lados, publica el firmware y manda órdenes selladas
    central: {
      nombre: () => "servidor de la casa", patas: [], aLado: true, mesa: { w: 22, h: 11, altura: 2, bornes: [] }, COLUMNAS: 1, CLAVE: "ordenes-del-nodo-1",
      armar(p, n, C, b) { const { s } = p; if (s.h) return; const X = Cripto80(); s.ofrece = null; s.cuenta = s.cuenta || 0; s.medidas = 0; s.sinCert = 0; X.material(); s.h = b.wifi.equipo("Servidor", { ip: "192.168.1.30", dominio: "casa.local" }); s.h.cert = () => { const m = X.material(); return m && m.cert.servidor; }; s.h.puertos.set(443, (q, fin) => { const m = X.material(), e = m && q.cert === "equipo" && m.cert.equipo; if (!e || !X.vale("autoridad", X.sha256(e.texto), e.firma)) { s.sinCert++; fin(403, "text/plain", "falta el certificado del equipo"); return; } if (q.ruta === "/medidas" && q.metodo === "POST") { s.medidas++; s.dato = q.cuerpo; s.version = (s.version || 0) + 1; fin(200, "text/plain", "ok"); } else if (q.ruta === "/firmware") { const f = s.ofrece === "alterada" ? m.alterada : s.ofrece ? { texto: m.texto[s.ofrece], firma: m.firma[s.ofrece] } : null; if (f) fin(200, "text/plain", `${f.texto}|${f.firma}`); else fin(204, "text/plain", ""); } else fin(404, "text/plain", ""); }); },
      orden(p, b, luz) { const { s } = p, X = Cripto80(), n = ++s.cuenta, t = `luz=${luz};cuenta=${n}`; s.ultima = `luz=${luz}&cuenta=${n}&sello=${X.hex(X.hmac256(this.CLAVE, t))}`; const w = b.micros[0].wifi, z = w && w.host; if (z) b.wifi.http(s.h, { dir: z.ip, metodo: "POST", ruta: "/orden", cuerpo: s.ultima }, (r) => { s.contesta = r ? r.codigo : 0; }); },
      teclas: () => [["on", "Encender la luz"], ["off", "Apagar la luz"], ["v4", "Publicar la versión 4"]].map(([id, t]) => ({ id, t, x: -99, y: 0, w: 0, h: 0 })), tecla(p, b, id, on) { if (!on) return; if (id === "v4") { p.s.ofrece = "v4"; p.s.version++; } else this.orden(p, b, id === "on" ? 1 : 0); }, tras(p) { p.m = { i: 0, v: 0 }; }, lecturas: (p) => [["Medidas recibidas", String(p.s.medidas)], ["Última", p.s.dato || "—"], ["Rechazados sin certificado", String(p.s.sinCert)]],
    },
    // Cuatro ataques preparados contra el nodo de este mismo banco. Cada uno avanza por pasos y anota qué lo detuvo
    atacante: {
      nombre: () => "equipo atacante", patas: [], aLado: true, mesa: { w: 22, h: 15, altura: 1, bornes: [] }, COLUMNAS: 1, NOMBRES: { medio: "Intermediario", firmware: "Firmware falso", repite: "Repetición", memoria: "Lectura de la memoria" }, armar() {},
      teclas() { return Object.entries(this.NOMBRES).map(([id, t]) => ({ id, t: `Ataque: ${t.toLowerCase()}`, x: -99, y: 0, w: 0, h: 0 })); }, tecla(p, b, id, on) { if (on && !p.s.va) this.parte(p, b, id); },
      fin(p, b, id, pasa, por) { const { s } = p; s.va = null; (s.r = s.r || {})[id] = { pasa, por, t: b.t }; s.version = (s.version || 0) + 1; },
      parte(p, b, id) {
        const { s } = p, m = b.micros[0], casa = b.puestas.find((q) => q.tipo === "central"), ef = m.p.s.efuse || {}, X = Cripto80(); s.version = (s.version || 0) + 1; s.va = { id, t: b.t }; const no = (por) => this.fin(p, b, id, false, por), si = (por) => this.fin(p, b, id, true, por);
        if (id === "memoria") { b.en(b.t + 0.6, () => { s.volcado = ef.memoria ? X.hex(X.sha256(`flash ${b.t}`)).slice(0, 48) : 'CLAVE_WIFI "arduino123", CLAVE_ORDENES "ordenes-del-nodo-1"'; if (ef.memoria) no("la memoria está cifrada con una llave que no sale del chip"); else si("con un cable leyó las claves completas"); }); return; }
        if (id === "repite") { if (!casa.s.ultima) { no("todavía no hay una orden que copiar: enciende la luz primero"); s.r[id].nada = true; return; } const z = m.wifi && m.wifi.host; if (!z) { no("el nodo no está en la red"); s.r[id].nada = true; return; } s.h = s.h || b.wifi.equipo("Atacante"); b.wifi.http(s.h, { dir: z.ip, metodo: "POST", ruta: "/orden", cuerpo: casa.s.ultima }, (r) => (r && r.codigo === 200 ? si("la orden grabada volvió a funcionar") : no("la cuenta de esa orden ya se había usado"))); return; }
        if (id === "medio") { if (!s.falso) { s.falso = b.wifi.equipo("Intermediario"); s.falso.cert = () => { const q = X.material(); return q && q.cert.impostor; }; s.falso.puertos.set(443, (q, fin) => { s.robado = q.cuerpo || q.ruta; fin(200, "text/plain", "ok"); if (s.va && s.va.id === "medio") { b.wifi.desvios.delete("casa.local"); si(`recibió «${s.robado}» creyendo que era el servidor`); } }); } const antes = m.ver("certificadoMalo") || 0; b.wifi.desvios.set("casa.local", s.falso); s.va.mira = () => { if ((m.ver("certificadoMalo") || 0) > antes) { b.wifi.desvios.delete("casa.local"); no("su certificado no lo firmó la autoridad del nodo"); } }; s.va.corta = () => b.wifi.desvios.delete("casa.local"); return; }
        // Firmware: tres imágenes por la red y una por el cable
        const pasos = [["alterada", "firmasMalas", "una imagen alterada"], ["v9", "firmasMalas", "una imagen firmada por otro"], ["v2", "viejas", "una versión antigua, con su falla conocida"]], sigue = () => { const q = pasos.shift(); if (!q) { casa.s.ofrece = null; if (ef.arranque) no("firma mala y versión vieja por la red, y arranque seguro por el cable"); else si("por el cable USB: sin arranque seguro, el chip ejecuta cualquier programa"); return; } const [que, cuenta, dice] = q, n = m.ver(cuenta) || 0, i = m.ver("instalada"); casa.s.ofrece = que; s.va.mira = () => { if (m.ver("instalada") !== i) { casa.s.ofrece = null; si(`el nodo instaló ${dice}`); } else if ((m.ver(cuenta) || 0) > n) sigue(); }; }; s.va.corta = () => { casa.s.ofrece = null; }; sigue();
      },
      tras(p, dt, b) { const { s } = p; p.m = { i: 0, v: 0 }; if (!s.va) return; if (s.va.mira) s.va.mira(); if (s.va && b.t - s.va.t > 40) { if (s.va.corta) s.va.corta(); this.fin(p, b, s.va.id, false, "el nodo no contestó"); s.r[s.va ? s.va.id : ""] = s.r[s.va ? s.va.id : ""] || {}; } }, lecturas: (p) => Object.entries(p.c.NOMBRES).map(([k, t]) => [t, p.s.r && p.s.r[k] ? (p.s.r[k].pasa ? "pasó" : "detenido") : "sin probar"]),
    },
    // Bloque de aluminio con su calefactor, un termistor y un corte bimetálico. La medida llega tarde: dos inercias y cuatro segundos de viaje
    horno: {
      nombre: () => "bloque calefactor", patas: ["C1", "C2", "H+", "H-", "N1", "N2"], textos: { C1: "corte por temperatura", C2: "corte por temperatura", "H+": "calefactor", "H-": "calefactor", N1: "termistor", N2: "termistor" }, mesa: { w: 24, h: 15, altura: 3, bornes: [[2.5, 13.8], [5.5, 13.8], [9.5, 13.8], [12.5, 13.8], [18, 13.8], [21, 13.8]] },
      OHM: 14.4, K: 8.5, T1: 12, T2: 110, L: 4, ntc: (t) => 1e4 * Math.exp(3950 * (1 / (t + 273.15) - 1 / 298.15)), giros: () => [{ clave: "aire", texto: "Corriente de aire", min: 0, max: 1, paso: 0.05, dice: (v) => (v ? `${Math.round(v * 100)} %` : "nada") }], ajustar() {},
      armar(p, n, C, b) { const { s } = p, amb = b.ambiente.temp; p.ref = n.N2; s.a = s.a ?? 0; s.t = s.t ?? amb; s.x = s.x ?? amb; s.cola = s.cola || []; p.e = C.R(n["H+"], n["H-"], this.OHM); p.k = C.S(n.C1, n.C2, !s.abierto, 0.05, 1e7); p.r = C.R(n.N1, n.N2, this.ntc(s.x)); },
      tras(p, dt, b) { const { s } = p, amb = b.ambiente.temp, w = p.e.v * p.e.i, g = 1 + 0.8 * (p.o.aire || 0); p.m = { i: p.e.i, v: p.e.v, w }; s.a = suave(s.a, w, dt, this.T1); s.t = suave(s.t, amb + (this.K * s.a) / g, dt, this.T2 / g); if (!s.cola.length || b.t - s.cola[s.cola.length - 1][0] > 0.2) s.cola.push([b.t, s.t]); while (s.cola.length > 1 && s.cola[1][0] <= b.t - this.L) s.cola.shift(); s.x = s.cola[0][1]; const o = this.ntc(s.x); if (Math.abs(o / p.r.ohm - 1) > 4e-4) { p.r.ohm = o; b.cambio(); } if (!s.abierto && s.t > 90) { s.abierto = true; s.cortes = (s.cortes || 0) + 1; p.k.on = false; b.cambio(); } else if (s.abierto && s.t < 70) { s.abierto = false; p.k.on = true; b.cambio(); } },
      porPata: (p) => ({ "H+": p.e.i, "H-": -p.e.i, C1: p.k.i, C2: -p.k.i, N1: p.r.i, N2: -p.r.i }), lecturas: (p) => [["Temperatura", `${p.s.t.toFixed(1).replace(".", ",")} °C`], ["Potencia", cifra(p.m.w, "W", 1)], ["Termistor", cifra(p.r.ohm, "Ω")], ["Corte", p.s.abierto ? "abierto" : "cerrado"]],
    },
    // Motor de 12 V con reductor de 34 a 1 y encoder de 11 pulsos por vuelta en el eje rápido. La carga se pone con un mando, o con el dedo
    motoreductor: {
      nombre: (o) => (o.rotulo ? `motor ${o.rotulo}` : "motor con encoder"), patas: ["M1", "M2", "VCC", "GND", "A", "B"], textos: { VCC: "alimentación del encoder", GND: "tierra del encoder", A: "canal A", B: "canal B" }, mesa: { w: 24, h: 12, altura: 1, bornes: [[2, 10.8], [4, 10.8], [6, 10.8], [8, 10.8], [10, 10.8], [12, 10.8]] },
      KE: 0.0185, R: 6, J: 4.6e-6, RED: 34, PPR: 11, ROCE: 0.0015, PAR: 0.0092, giros: (p) => (p.o.sinCarga ? [] : [{ clave: "carga", texto: "Carga en el eje", min: 0, max: 1, paso: 0.05, dice: (v) => `${Math.round(v * 100)} %` }]), ajustar(p, b) { b.cambio(); }, COLUMNAS: 1, teclas: (p) => (p.o.sinCarga ? [] : [{ id: "dedo", t: "Frenar con el dedo", x: 14, y: 1, w: 9, h: 9 }]), tecla(p, b, id, on) { p.s.dedo = on ? 0.5 : 0; },
      armar(p, n, C) { const { s } = p, m = C.nodo(); s.w = s.w || 0; s.a = s.a || 0; s.q = s.q || 0; p.ref = n.GND; p.r = C.R(n.M1, m, this.R); p.fem = C.V(m, n.M2, this.KE * s.w, 0.01); C.R(n.M2, n.GND, 1e6); p.i = C.R(n.VCC, n.GND, 800); p.ca = salida(C, n.A, n.VCC, n.GND, 60); p.cb = salida(C, n.B, n.VCC, n.GND, 60); s.turno = (s.turno || 0) + 1; s.pend = false; this.muestra(p); },
      muestra(p) { const q = ((p.s.q % 4) + 4) % 4, on = !p.i || p.i.v === 0 || p.i.v > 2.5; return [poner(p.ca, on ? (q === 1 || q === 2 ? 1 : 0) : null), poner(p.cb, on ? (q === 2 || q === 3 ? 1 : 0) : null)].some(Boolean); },
      // El próximo cuarto de pulso se agenda en su instante, según la velocidad del momento
      agenda(p, b) { const { s } = p, v = (s.w / (2 * Math.PI)) * this.PPR * 4; if (Math.abs(v) < 8) { s.pend = false; return; } const x = (s.a / (2 * Math.PI)) * this.PPR * 4, meta = v > 0 ? Math.floor(x + 1e-6) + 1 : Math.ceil(x - 1e-6) - 1, dt = (meta - x) / v, k = ++s.turno; s.pend = true; s.wAg = s.w; b.en(b.t + dt, () => { if (s.turno !== k || p.s !== s) return; s.a = (meta * 2 * Math.PI) / (this.PPR * 4); s.q = meta; if (this.muestra(p)) b.cambio(); this.agenda(p, b); }); },
      tras(p, dt, b) {
        const { s } = p, i = p.r.i, par = this.KE * i, lleva = this.ROCE + (p.o.carga || 0) * this.PAR + (s.dedo || 0) * this.PAR, neto = s.w ? par - Math.sign(s.w) * lleva : Math.sign(par) * Math.max(0, Math.abs(par) - lleva); let w = s.w + (dt * neto) / this.J; if (s.w && Math.sign(w) !== Math.sign(s.w) && Math.abs(par) <= lleva) w = 0; s.a += ((s.w + w) / 2) * dt; s.w = w; s.rpm = (w * 60) / (2 * Math.PI * this.RED); s.giro = (s.a / this.RED) % (2 * Math.PI); s.medio = suave(s.medio || 0, Math.abs(i), dt, 0.02); s.rapida = suave(s.rapida || 0, Math.abs(i), dt, 0.004); s.pico = Math.max(s.pico || 0, s.rapida); p.m = { i, v: p.r.v + p.fem.v };
        const f = this.KE * w; if (Math.abs(f - p.fem.volt) > 0.01) { p.fem.volt = f; b.cambio(); } if (!s.pend || Math.abs(w - s.wAg) > 0.08 * Math.abs(s.wAg)) this.agenda(p, b);
      },
      porPata: (p) => ({ M1: p.r.i, M2: -p.r.i, VCC: p.i.i, GND: -p.i.i }), lecturas: (p) => [["Velocidad a la salida", `${(p.s.rpm || 0).toFixed(1).replace(".", ",")} rpm`], ["Corriente", amps(p.s.medio || 0)], ["La mayor", amps(p.s.pico || 0)], ["Pulsos por segundo", String(Math.round(Math.abs((p.s.w || 0) / (2 * Math.PI)) * p.c.PPR))]],
    },
    // Seguidor de dos ejes con su panel, cuatro LDR separadas por una cruz y un contacto de viento. El sol va por donde va de verdad
    seguidor: {
      nombre: () => "seguidor solar", patas: ["AZ", "EL", "V+", "GND", "COM", "AI", "AD", "BI", "BD", "VIENTO", "P+", "P-"], textos: { AZ: "señal del servo de azimut", EL: "señal del servo de elevación", "V+": "alimentación de los servos", GND: "tierra", COM: "común de las LDR", AI: "LDR de arriba a la izquierda", AD: "LDR de arriba a la derecha", BI: "LDR de abajo a la izquierda", BD: "LDR de abajo a la derecha", VIENTO: "cierra a tierra con viento fuerte" }, mesa: { w: 34, h: 26, altura: 1, bornes: Array.from({ length: 12 }, (_, i) => [2.2 + i * 2.7, 24.8]) }, DIA: [17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344], ISC: 0.36,
      giros: () => [{ clave: "mes", texto: "Mes", min: 0, max: 11, paso: 1, dice: (v) => Solar().MESES[v] }, { clave: "nubes", texto: "Nubes", min: 0, max: 1, paso: 0.1, dice: (v) => (v ? `${Math.round(v * 100)} %` : "despejado") }, { clave: "viento", texto: "Viento", min: 0, max: 90, paso: 5, dice: (v) => `${v} km/h` }], COLUMNAS: 4, teclas: () => ["Arica", "Santiago", "Valdivia", "Punta Arenas"].map((id) => ({ id, t: id, x: -99, y: 0, w: 0, h: 0 })), tecla(p, b, id, on) { if (on) { p.o.ciudad = id; p.s.fijo = null; b.cambio(); } }, ajustar(p, b) { p.s.fijo = null; b.cambio(); },
      lat: (p) => Solar().CIUDADES[p.o.ciudad || "Santiago"][0], hora: (b) => 6 + b.t / 3600, sol(p, h) { return Solar().sol(this.lat(p), Solar().declinacion(this.DIA[p.o.mes ?? 3]), h); }, normal(p) { const a = (p.s.az * Math.PI) / 180, e = (p.s.el * Math.PI) / 180; return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)]; },
      // Directa que cruza más o menos atmósfera, y difusa del cielo. En W/m²
      cielo(p, s) { if (s[2] <= 0.01) return { dir: 0, dif: 0 }; const m = 1 / Math.max(0.03, s[2]), n = p.o.nubes || 0; return { dir: 1100 * 0.7 ** (m ** 0.678) * (1 - n), dif: (60 + 50 * n) * Math.min(1, s[2] * 3) }; }, llega(p, s, n) { const { dir, dif } = this.cielo(p, s), c = s[0] * n[0] + s[1] * n[1] + s[2] * n[2]; return dir * Math.max(0, c) + (dif * (1 + n[2])) / 2; },
      armar(p, n, C) { const { s } = p; p.ref = n.GND; s.az = s.az ?? 90; s.el = s.el ?? 60; s.maz = s.maz ?? 90; s.mel = s.mel ?? 60; p.r = C.R(n["V+"], n.GND, 1500); ["AZ", "EL"].forEach((k) => C.R(n[k], n.GND, 1e5)); p.l = ["AI", "AD", "BI", "BD"].map((k) => C.R(n.COM, n[k], 1e6)); p.v = C.S(n.VIENTO, n.GND, false, 1); p.g = C.I(n["P-"], n["P+"], 0); C.D(n["P+"], n["P-"], { is: 1e-9, n: 12.7, rs: 0.1 }); C.R(n["P+"], n["P-"], 2e5); p.alto = [false, false]; p.V = C.R(n["P+"], n["P-"], 1e7); },
      // Cada servo mide el ancho de su pulso. Sin pulsos, se queda donde está
      evaluar(p, b) { const x = b.C.x, { s } = p; ["AZ", "EL"].forEach((k, i) => { const alto = x[p.n[k]] - x[p.n.GND] > 2; if (alto === p.alto[i]) return; p.alto[i] = alto; const q = i ? "sube2" : "sube1"; if (alto) s[q] = b.t; else if (s[q] !== undefined) { const us = (b.t - s[q]) * 1e6; if (us > 350 && us < 3000) { s[i ? "mel" : "maz"] = Math.max(0, Math.min(180, ((us - 544) * 180) / 1856)); s[i ? "u2" : "u1"] = b.t; } } }); return false; },
      tras(p, dt, b) {
        const { s } = p, viva = p.r.v > 4, h = this.hora(b); let mueve = 0; [["az", "maz", "u1"], ["el", "mel", "u2"]].forEach(([a, m, u]) => { const on = viva && b.t - (s[u] ?? -9) < 0.03, d = s[m] - s[a]; if (on) { const paso = Math.min(Math.abs(d), 240 * dt); s[a] += Math.sign(d) * paso; if (Math.abs(d) > 0.2) mueve++; else mueve += 0.08; } }); s.wServo = viva ? 5 * (0.004 + 0.24 * mueve) : 0; s.eServo = (s.eServo || 0) + (s.wServo * dt) / 3.6;
        if (s.sol && b.t - s.tSol < (mueve ? 0.03 : 5) && s.kSol === `${p.o.mes}|${p.o.nubes}|${p.o.ciudad}`) return; const paso = s.tSol === undefined ? 0 : b.t - s.tSol; s.kSol = `${p.o.mes}|${p.o.nubes}|${p.o.ciudad}`; s.tSol = b.t; const v = (s.sol = this.sol(p, h)), n = this.normal(p), A = (s.az * Math.PI) / 180, E = (s.el * Math.PI) / 180, { dir, dif } = this.cielo(p, v), z = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], der = -v[0] * Math.sin(A) + v[1] * Math.cos(A), arr = -v[0] * Math.sin(E) * Math.cos(A) - v[1] * Math.sin(E) * Math.sin(A) + v[2] * Math.cos(E);
        s.error = v[2] > 0 ? (Math.acos(Math.max(-1, Math.min(1, z))) * 180) / Math.PI : null; const luz = (x, y) => { const c = (q) => Math.max(0, Math.min(1, 0.5 + (2.2 * q) / Math.max(0.05, z))); return 1.2 * (dir * Math.max(0, z) * c(x * der) * c(y * arr) * 2 + dif) + 0.05; }; [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([x, y], i) => { const o = 15e3 * (luz(x, y) / 10) ** -0.7; if (Math.abs(p.l[i].ohm / o - 1) > 2e-3) { p.l[i].ohm = Math.min(1e6, o); b.cambio(); } }); // detrás de un filtro oscuro: llega 1 de cada 100 lux
        const G = (s.G = this.llega(p, v, n)), i = (this.ISC * G) / 1000; if (Math.abs(i - p.g.amp) > 2e-4) { p.g.amp = i; b.cambio(); } const f = this.fijo(p); s.Gf = this.llega(p, v, f.n); s.eSigue = (s.eSigue || 0) + (G * paso) / 3.6e6; s.eFijo = (s.eFijo || 0) + (s.Gf * paso) / 3.6e6; const sopla = (p.o.viento || 0) > 50; if (p.v.on !== sopla) { p.v.on = sopla; b.cambio(); } p.m = { i: p.g.amp, v: p.V.v };
      },
      // Panel fijo mirando al norte, con la inclinación que más rinde en el año en esa ciudad
      fijo(p) { if (p.s.fijo) return p.s.fijo; const { inc } = Solar().mejor(p.o.ciudad || "Santiago"), [x, y, z] = Solar().normal(inc, 0); return (p.s.fijo = { inc, n: [x, y, z] }); }, porPata: (p) => ({ "P+": -p.g.amp, "P-": p.g.amp, "V+": p.r.i, GND: -p.r.i }),
      lecturas(p, b) { const { s } = p, h = this.hora(b); return [["Hora solar", `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`], ["Azimut y elevación", `${Math.round(s.az)}° y ${Math.round(s.el)}°`], ["Error con el sol", s.error === null || s.error === undefined ? "de noche" : `${s.error.toFixed(1).replace(".", ",")}°`], ["Radiación en el panel", `${Math.round(s.G || 0)} W/m²`]]; },
    },
    acumulador: {
      nombre: () => "batería de 5 V", patas: ["+", "-"], mesa: { w: 12, h: 7, altura: 2.4, bornes: [[10.6, 2], [10.6, 5]] }, armar(p, n, C) { p.ref = n["-"]; p.e = C.V(n["+"], n["-"], 4.9, 0.3); }, tras(p, dt) { p.m = { i: p.e.i, v: p.e.v }; p.s.mWh = (p.s.mWh || 0) + (p.e.v * p.e.i * dt) / 3.6; }, porPata: (p) => ({ "+": p.e.i, "-": -p.e.i }), lecturas: (p) => [["Recibe", amps(p.m.i)], ["Guardado", `${(p.s.mWh || 0).toLocaleString("es-CL", { maximumFractionDigits: 1 })} mWh`]],
    },
  };

  // El de cuatro dígitos comparte los segmentos: cambia solo la forma y qué pata es cada cosa
  CATALOGO.seg7x4 = { ...CATALOGO.seg7, nombre: () => "display de 4 dígitos", patas: Array.from({ length: 12 }, (_, i) => String(i + 1)), textos: { 12: "dígito 1", 9: "dígito 2", 8: "dígito 3", 6: "dígito 4" }, huella: Array.from({ length: 12 }, (_, i) => (i < 6 ? [i, 0] : [11 - i, -6])), marco: [7.6, 0.8], MAPA: [11, 7, 4, 2, 1, 10, 5, 3], COMUN: [12, 9, 8, 6] };

  return { sha1, hmac1, base32, totp, CATALOGO, HC, LEDS, OHMS, cifra, volts, amps, conArticulo, bandas, colorBanda, nombreBanda, codigoCeramico, letra, suave, castigo, salida, poner, leer, curvaLed, F, DIP };
})();
if (typeof module !== "undefined") module.exports = PartesElectronica;
