/* Criptografía del laboratorio de electrónica. Las llaves y las firmas son de verdad: ECDSA P-256 y SHA-256, hechas al abrir el
   proyecto con la Web Crypto del navegador (o con la de Node, en las pruebas). Los certificados son una versión corta de los reales:
   dicen de quién es una llave pública, y los firma una autoridad.
   El simulador no puede esperar respuestas del navegador. Por eso se comprueba todo al preparar, y se guarda qué firmas valen. */
const CriptoElectronica = (() => {
  "use strict";
  const cod = new TextEncoder(), hex = (b) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join(""), deHex = (t) => Uint8Array.from(String(t).match(/../g) || [], (x) => parseInt(x, 16)), NODO = typeof require === "function" && typeof window === "undefined";

  const K = Uint32Array.from([2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131, 137, 139, 149, 151, 157, 163, 167, 173, 179, 181, 191, 193, 197, 199, 211, 223, 227, 229, 233, 239, 241, 251, 257, 263, 269, 271, 277, 281, 283, 293, 307, 311], (p) => ((Math.cbrt(p) % 1) * 2 ** 32) >>> 0);
  // Los decimales de una raíz cúbica en doble precisión alcanzan para los 32 bits de cada constante
  function sha256(d) {
    if (typeof d === "string") d = cod.encode(d); const n = d.length, m = new Uint8Array(((n + 8) >> 6) * 64 + 64), v = new DataView(m.buffer), w = new Uint32Array(64), h = Int32Array.from([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]), g = (x, k) => (x >>> k) | (x << (32 - k)); m.set(d); m[n] = 0x80; v.setUint32(m.length - 4, n * 8);
    for (let b = 0; b < m.length; b += 64) { for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getUint32(b + i * 4) : w[i - 16] + (g(w[i - 15], 7) ^ g(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (g(w[i - 2], 17) ^ g(w[i - 2], 19) ^ (w[i - 2] >>> 10)); const x = Array.from(h); for (let i = 0; i < 64; i++) { const [a, q, c, , e, f, r, s] = x, t = (s + (g(e, 6) ^ g(e, 11) ^ g(e, 25)) + ((e & f) ^ (~e & r)) + K[i] + w[i]) | 0, u = ((g(a, 2) ^ g(a, 13) ^ g(a, 22)) + ((a & q) ^ (a & c) ^ (q & c))) | 0; x.pop(); x.unshift((t + u) | 0); x[4] = (x[4] + t) | 0; } x.forEach((y, i) => { h[i] = (h[i] + y) | 0; }); }
    const r = new Uint8Array(32), z = new DataView(r.buffer); h.forEach((y, i) => z.setInt32(i * 4, y)); return r;
  }
  function hmac256(k, t) { if (typeof k === "string") k = cod.encode(k); if (typeof t === "string") t = cod.encode(t); const q = new Uint8Array(64), pega = (x, y) => { const r = new Uint8Array(64 + y.length); q.forEach((v, i) => { r[i] = v ^ x; }); r.set(y, 64); return r; }; q.set(k.length > 64 ? sha256(k) : k); return sha256(pega(0x5c, sha256(pega(0x36, t)))); }

  const quien = (c) => `sujeto=${c.sujeto};llave=${c.llave};emisor=${c.emisor}`;
  // Todo lo que se firma, con quién lo firma. La imagen alterada lleva la firma de la buena
  const ARTICULOS = (L) => [
    ["servidor", "autoridad", quien({ sujeto: "casa.local", llave: L.servidor, emisor: "autoridad" })], ["equipo", "autoridad", quien({ sujeto: "nodo-1", llave: L.equipo, emisor: "autoridad" })], ["impostor", "falsa", quien({ sujeto: "casa.local", llave: L.falsa, emisor: "autoridad" })],
    ["broker", "autoridad", quien({ sujeto: "broker.local", llave: L.servidor, emisor: "autoridad" })], ["brokerfalso", "falsa", quien({ sujeto: "broker.local", llave: L.falsa, emisor: "autoridad" })],
    ["v4", "fabricante", "version=4;codigo=mejora la lectura del sensor"], ["v2", "fabricante", "version=2;codigo=primera entrega, con una falla conocida"], ["v9", "falsa", "version=9;codigo=manda todo a otro lado"],
  ];
  const NOMBRES = ["autoridad", "servidor", "equipo", "fabricante", "falsa"]; let listo = null, promesa = null;
  // hecho: [nombre, quién firmó, texto, firma]. validas guarda llave, resumen y firma de lo que de verdad comprobó
  function arma(L, hecho, comprueba) { const m = { llaves: L, validas: new Set(), firma: {}, texto: {} }; hecho.forEach(([n, , t, f]) => { m.firma[n] = f; m.texto[n] = t; }); comprueba.forEach(([k, t, f, ok]) => { if (ok) m.validas.add(`${k}|${hex(sha256(t))}|${f}`); }); m.alterada = { texto: "version=99;codigo=abre la puerta de atrás", firma: m.firma.v4 }; m.cert = Object.fromEntries(["servidor", "equipo", "impostor", "broker", "brokerfalso"].map((n) => [n, { nombre: n, texto: m.texto[n], firma: m.firma[n] }])); return (listo = m); }
  function enNodo() { const c = require("crypto"), par = Object.fromEntries(NOMBRES.map((n) => [n, c.generateKeyPairSync("ec", { namedCurve: "prime256v1" })])), L = Object.fromEntries(NOMBRES.map((n) => [n, hex(par[n].publicKey.export({ type: "spki", format: "der" }))])), o = { dsaEncoding: "ieee-p1363" }, h = ARTICULOS(L).map(([n, k, t]) => [n, k, t, hex(c.sign("sha256", cod.encode(t), { key: par[k].privateKey, ...o }))]); return arma(L, h, h.flatMap(([, , t, f]) => ["autoridad", "fabricante", "falsa"].map((k) => [k, t, f, c.verify("sha256", cod.encode(t), { key: par[k].publicKey, ...o }, deHex(f))]))); }
  async function enNavegador() { const s = crypto.subtle, A = { name: "ECDSA", namedCurve: "P-256" }, F = { name: "ECDSA", hash: "SHA-256" }, par = {}, L = {}; for (const n of NOMBRES) { par[n] = await s.generateKey(A, true, ["sign", "verify"]); L[n] = hex(await s.exportKey("spki", par[n].publicKey)); } const h = [], v = []; for (const [n, k, t] of ARTICULOS(L)) h.push([n, k, t, hex(await s.sign(F, par[k].privateKey, cod.encode(t)))]); for (const [, , t, f] of h) for (const k of ["autoridad", "fabricante", "falsa"]) v.push([k, t, f, await s.verify(F, par[k].publicKey, deHex(f), cod.encode(t))]); return arma(L, h, v); }
  // P-256 a mano, para cuando no hay Web Crypto: la app de Mac abre las páginas con un esquema propio, y ahí falta crypto.subtle.
  // Alcanza para un laboratorio. No sirve para secretos de verdad: el tiempo que demora depende de la llave
  const P = 2n ** 256n - 2n ** 224n + 2n ** 192n + 2n ** 96n - 1n, Q = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n, G = [0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n, 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n], CAB = "3059301306072a8648ce3d020106082a8648ce3d03010703420004";
  const mod = (a, m) => ((a % m) + m) % m, inverso = (a, m) => { let [x, y, u, v] = [mod(a, m), m, 1n, 0n]; while (x > 1n) { const c = y / x; [x, y, u, v] = [y - c * x, x, v - c * u, u]; } return mod(u, m); }, h64 = (n) => n.toString(16).padStart(64, "0"), n64 = (t) => BigInt(`0x${t}`);
  function suma(a, b) { if (!a) return b; if (!b) return a; let m; if (a[0] === b[0]) { if (mod(a[1] + b[1], P) === 0n) return null; m = mod((3n * a[0] * a[0] - 3n) * inverso(2n * a[1], P), P); } else m = mod((b[1] - a[1]) * inverso(b[0] - a[0], P), P); const x = mod(m * m - a[0] - b[0], P); return [x, mod(m * (a[0] - x) - a[1], P)]; }
  function veces(k, a) { let r = null; for (let q = a; k > 0n; k >>= 1n, q = suma(q, q)) if (k & 1n) r = suma(r, q); return r; }
  const alAzar = () => { for (;;) { const n = n64(hex(crypto.getRandomValues(new Uint8Array(32)))); if (n > 0n && n < Q) return n; } };
  const PURO = {
    par() { const d = alAzar(), [x, y] = veces(d, G); return { d, publica: CAB + h64(x) + h64(y) }; },
    firma(d, t) { const e = n64(hex(sha256(t))); for (;;) { const k = alAzar(), r = mod(veces(k, G)[0], Q), s = mod(inverso(k, Q) * (e + r * d), Q); if (r && s) return h64(r) + h64(s); } },
    vale(publica, t, f) { const r = n64(f.slice(0, 64)), s = n64(f.slice(64)), A = [n64(publica.slice(-128, -64)), n64(publica.slice(-64))]; if (r <= 0n || r >= Q || s <= 0n || s >= Q) return false; const w = inverso(s, Q), p = suma(veces(mod(n64(hex(sha256(t))) * w, Q), G), veces(mod(r * w, Q), A)); return Boolean(p) && mod(p[0], Q) === r; },
  };
  function aMano() { const par = Object.fromEntries(NOMBRES.map((n) => [n, PURO.par()])), L = Object.fromEntries(NOMBRES.map((n) => [n, par[n].publica])), h = ARTICULOS(L).map(([n, k, t]) => [n, k, t, PURO.firma(par[k].d, t)]); return arma(L, h, h.flatMap(([, , t, f]) => ["autoridad", "fabricante", "falsa"].map((k) => [k, t, f, PURO.vale(L[k], t, f)]))); }
  // En las pruebas queda al tiro; en el navegador, en una fracción de segundo
  function material() { if (listo) return listo; if (NODO) return enNodo(); if (!promesa) promesa = typeof crypto !== "undefined" && crypto.subtle ? enNavegador().catch(() => aMano()) : null; if (!promesa) return aMano(); return null; }
  const vale = (llave, resumen, firma) => { const m = material(); return Boolean(m && m.validas.has(`${llave}|${typeof resumen === "string" ? resumen : hex(resumen)}|${typeof firma === "string" ? firma : hex(firma)}`)); };

  return { sha256, hmac256, hex, deHex, material, vale, PURO, aMano };
})();
if (typeof module !== "undefined") module.exports = CriptoElectronica;
