/* Motor de circuitos del laboratorio de electrónica. No sabe de protoboards ni de páginas: recibe nodos numerados y
   elementos, y entrega tensiones y corrientes. Se prueba con node test_electronica_circuito.js.

   Análisis nodal. Toda fuente lleva su resistencia interna, como en la realidad, así que las incógnitas son solo las
   tensiones de los nodos. El nodo 0 es la referencia. Diodos y transistores se resuelven por Newton-Raphson; los
   condensadores y bobinas, con Euler implícito y paso variable según el error de cada paso. Euler frena un poco lo que oscila:
   los marcados «fino» usan la regla del trapecio, que no le quita energía.
   Convención: e.v = v(a) − v(b) y e.i = corriente que entra por a y sale por b. */
const CalculoCircuito = (() => {
  "use strict";

  const VT = 0.02585; // tensión térmica a 27 °C
  const GMIN = 1e-11; // fuga mínima de cada nodo a la referencia: evita que un nodo suelto deje el sistema sin solución
  const SALTO = 1e-7; // paso muy corto tras un cambio brusco, para que las corrientes partan bien

  /* ---------- Unión semiconductora con su resistencia en serie ---------- */

  let ui = 0, ug = 0; // resultado de union(): corriente y conductancia
  // La resistencia en serie se resuelve aquí mismo. Así la curva termina en recta y Newton no se dispara.
  function directa(v, is, nvt, rs) {
    if (v <= 0) { const e = v < -40 * nvt ? 0 : Math.exp(v / nvt); ui = is * (e - 1); ug = (is * e) / nvt + 1e-15; return; }
    let x = Math.min(v, nvt * Math.log(v / (rs * is) + 1));
    for (let k = 0; k < 30; k++) { const e = is * Math.exp(x / nvt), f = x + rs * (e - is) - v, d = f / (1 + (rs * e) / nvt); x -= d; if (Math.abs(d) < 1e-12) break; }
    const i = is * (Math.exp(x / nvt) - 1); ui = i; ug = 1 / (rs + nvt / (i + is));
  }
  function union(v, is, nvt, rs, vz) {
    directa(v, is, nvt, rs); if (!vz || v > -vz + 1) return;
    const i = ui, g = ug; directa(-v - vz + 0.6, 1e-12, 0.03, rs || 0.5); ui = i - ui; ug += g; // ruptura inversa
  }

  // En directa, la tensión de una unión no salta: avanza según su logaritmo. Es el recorte clásico de SPICE
  function recortar(v, antes, is, nvt) { const critica = nvt * Math.log(nvt / (1.414 * is)); if (v <= critica || Math.abs(v - antes) <= 2 * nvt) return v; if (antes <= 0) return nvt * Math.log(Math.max(v / nvt, 1.01)); const k = 1 + (v - antes) / nvt; return k > 0 ? antes + nvt * Math.log(k) : critica; }

  /* ---------- Elementos ---------- */

  // Cada sellar() suma el elemento a la matriz G y al vector de corrientes z, en torno al punto x.
  const par = (c, a, b, g, i) => { // conductancia g entre a y b, más una corriente i que entra por a
    const { G, z, n } = c;
    if (a) { G[a * n + a] += g; z[a] -= i; if (b) G[a * n + b] -= g; }
    if (b) { G[b * n + b] += g; z[b] += i; if (a) G[b * n + a] -= g; }
  };
  const transf = (c, sale, entra, mas, menos, g) => { // g·(v(mas) − v(menos)) circula de «sale» a «entra» por el elemento
    const { G, n } = c;
    if (sale) { if (mas) G[sale * n + mas] += g; if (menos) G[sale * n + menos] -= g; }
    if (entra) { if (mas) G[entra * n + mas] -= g; if (menos) G[entra * n + menos] += g; }
  };

  const TIPOS = {
    R: { sellar(c, e) { par(c, e.a, e.b, 1 / e.ohm, 0); }, medir(e) { e.i = e.v / e.ohm; } },
    // Interruptor: conmuta entre dos resistencias
    S: { sellar(c, e) { par(c, e.a, e.b, 1 / (e.on ? e.ron : e.roff), 0); }, medir(e) { e.i = e.v / (e.on ? e.ron : e.roff); } },
    // Fuente de tensión con resistencia interna. Apagada (on = false) queda abierta. La corriente es la que entra por a: entregando, es negativa
    V: { sellar(c, e, dt) { if (e.sigue) e.volt = e.sigue(c.t + (dt === Infinity ? 0 : dt)); if (e.on) par(c, e.a, e.b, 1 / e.rs, -e.volt / e.rs); }, medir(e) { e.i = e.on ? (e.v - e.volt) / e.rs : 0; } },
    I: { sellar(c, e, dt) { if (e.sigue) e.amp = e.sigue(c.t + (dt === Infinity ? 0 : dt)); par(c, e.a, e.b, 0, e.amp); }, medir(e) { e.i = e.amp; } },
    C: {
      reactivo: true,
      sellar(c, e, dt) { if (dt === Infinity) { par(c, e.a, e.b, e.fuga, 0); return; } const m = e.fino && dt > SALTO ? 0.5 : 1, g = 1 / (e.esr + (m * dt) / e.f); e.g = g; e.vp = e.vc + (((1 - m) * dt) / e.f) * e.i0; par(c, e.a, e.b, g + e.fuga, -g * e.vp); },
      medir(e, dt) { e.i = dt === Infinity ? 0 : e.g * (e.v - e.vp); },
      error(e, dt) { return ((0.5 * dt * Math.abs(e.i - e.i0)) / e.f) * e.escala; }, // en volts
      aceptar(e, dt) { if (dt !== Infinity) { e.vc = e.v - e.i * e.esr; e.i0 = e.i; } },
    },
    L: {
      reactivo: true,
      sellar(c, e, dt) { const m = e.fino && dt > SALTO ? 0.5 : 1, k = dt === Infinity ? 0 : e.h / (m * dt), g = 1 / (e.r + k); e.g = g; e.k = k; e.vp = m < 1 ? e.v0 - e.r * e.il : 0; par(c, e.a, e.b, g, g * (k * e.il + e.vp)); },
      medir(e) { e.i = e.g * (e.v + e.k * e.il + e.vp); },
      error(e, dt) { return ((0.5 * dt * Math.abs(e.v - e.v0)) / e.h) * e.escala; },
      aceptar(e, dt) { e.il = e.i; e.v0 = e.v; },
    },
    D: {
      noLineal: true,
      sellar(c, e) { const nvt = e.n * VT, v = c.x[e.a] - c.x[e.b], x = (e.vj = recortar(v, e.vj || 0, e.is, nvt)); if (x !== v) c.recortado = true; union(x, e.is, e.n * VT, e.rs, e.vz); par(c, e.a, e.b, ug, ui - ug * x); },
      medir(e) { union(e.v, e.is, e.n * VT, e.rs, e.vz); e.i = ui; },
    },
    // Transistor bipolar, modelo de transporte de Ebers-Moll con efecto Early. s = 1 en NPN y −1 en PNP
    Q: {
      noLineal: true,
      calcular(e, vbe, vbc) {
        directa(vbe, e.is / e.bf, VT, e.rb); const ibe = ui, gbe = ug; directa(vbc, e.is / e.br, VT, e.rb); const ibc = ui, gbc = ug, activa = vbc < 0, k = activa ? 1 - vbc / e.va : 1, t = e.bf * ibe - e.br * ibc;
        e.ic = t * k - ibc; e.ib = ibe + ibc; e.d = [k * e.bf * gbe, -k * e.br * gbc - gbc - (activa ? t / e.va : 0), gbe, gbc]; // dic/dvbe, dic/dvbc, dib/dvbe, dib/dvbc
      },
      sellar(c, e) {
        const { a: C, b: B, c: E, s } = e, x = c.x, v1 = s * (x[B] - x[E]), v2 = s * (x[B] - x[C]), vbe = (e.v1 = recortar(v1, e.v1 || 0, e.is / e.bf, VT)), vbc = (e.v2 = recortar(v2, e.v2 || 0, e.is / e.br, VT)); if (vbe !== v1 || vbc !== v2) c.recortado = true; this.calcular(e, vbe, vbc); const [cbe, cbc, bbe, bbc] = e.d;
        transf(c, C, E, B, E, cbe); transf(c, C, E, B, C, cbc); transf(c, B, E, B, E, bbe); transf(c, B, E, B, C, bbc);
        const ic = s * e.ic - cbe * s * vbe - cbc * s * vbc, ib = s * e.ib - bbe * s * vbe - bbc * s * vbc; if (C) c.z[C] -= ic; if (B) c.z[B] -= ib; if (E) c.z[E] += ic + ib;
      },
      medir(e, dt, c) { const x = c.x; e.vbe = e.s * (x[e.b] - x[e.c]); e.vce = e.s * (x[e.a] - x[e.c]); this.calcular(e, e.vbe, e.vbe - e.vce); e.i = e.s * e.ic; e.ib *= e.s; e.ic *= e.s; },
      zona: (e) => (Math.abs(e.ic) < 1e-6 ? "corte" : e.vbe - e.vce > 0.35 ? "saturación" : "activa"),
    },
  };

  // Rama de dos interruptores que conmuta rápido, vista en promedio: un transformador de continua. Entra por a, sale por b, con la
  // tierra en c. volt es el ciclo de trabajo d. Con u = (d, −1, 1 − d), la corriente es u·x / rs, y lo que sale de cada nodo, u por ella
  TIPOS.K = {
    sellar(c, e) { if (!e.on) return; const { G, n } = c, d = e.volt, g = 1 / e.rs, l = [[e.a, d], [e.b, -1], [e.c, 1 - d]]; for (const [i, u] of l) if (i) for (const [j, w] of l) if (j) G[i * n + j] += u * w * g; },
    medir(e, dt, c) { const x = c.x; e.i = e.on ? (e.volt * x[e.a] - x[e.b] + (1 - e.volt) * x[e.c]) / e.rs : 0; },
  };

  // Amplificador operacional de riel a riel: salida a, entradas b (+) y c (−), alimentación p y q. La salida sigue a la tangente
  // hiperbólica de la diferencia: recta en el centro y aplanada en los rieles. En realimentación, la diferencia avanza de a poco para no oscilar
  TIPOS.A = {
    noLineal: true,
    salida(e, x, d) { const h = Math.max(0.02, (x[e.p] - x[e.q]) / 2), t = Math.tanh((d * e.gana) / h); e.vo = (x[e.p] + x[e.q]) / 2 + h * t; e.dv = e.gana * (1 - t * t); return h / e.gana; },
    sellar(c, e) {
      const { G, z, n, x } = c, d = x[e.b] - x[e.c], w = Math.max(0.02, (x[e.p] - x[e.q]) / 2) / e.gana, j = Math.max(-6 * w, Math.min(6 * w, e.xj || 0)), dif = d - j; let u = d; if (Math.abs(dif) > 2 * w && !(Math.abs(j) > 5 * w && d * j > 0)) { u = j + Math.sign(dif) * w * (2 + Math.log(Math.abs(dif) / w)); c.recortado = true; } e.xj = u; this.salida(e, x, u);
      const g = 1 / e.ro, k = g * (e.vo - e.dv * u), f = g * e.dv, r = (e.i || 0) < 0 ? e.p : e.q, pone = (m, s) => { if (!m) return; if (e.a) G[m * n + e.a] += s * g; z[m] += s * k; if (e.b) G[m * n + e.b] -= s * f; if (e.c) G[m * n + e.c] += s * f; }; pone(e.a, 1); pone(r, -1);
    },
    medir(e, dt, c) { this.salida(e, c.x, c.x[e.b] - c.x[e.c]); e.i = (c.x[e.a] - e.vo) / e.ro; },
  };

  // MOSFET de canal N, modelo cuadrático. El diodo del cuerpo y la ruptura van aparte, con D
  TIPOS.M = {
    noLineal: true,
    calcular(e, vgs, vds) { const u = vgs - e.vt; if (u <= 0) { e.id = 1e-9 * vds; e.gm = 0; e.gds = 1e-9; return; } if (vds < u) { e.id = e.kp * (u * vds - (vds * vds) / 2) + 1e-9 * vds; e.gm = e.kp * vds; e.gds = e.kp * (u - vds) + 1e-9; } else { const l = 0.01, b = (e.kp / 2) * u * u; e.id = b * (1 + l * (vds - u)) + 1e-9 * vds; e.gm = e.kp * u * (1 + l * (vds - u)) - b * l; e.gds = b * l + 1e-9; } },
    sellar(c, e) { const x = c.x, dado = x[e.a] < x[e.c], D = dado ? e.c : e.a, S = dado ? e.a : e.c, vgs = x[e.b] - x[S], vds = x[D] - x[S]; this.calcular(e, vgs, vds); transf(c, D, S, e.b, S, e.gm); transf(c, D, S, D, S, e.gds); const i = e.id - e.gm * vgs - e.gds * vds; if (D) c.z[D] -= i; if (S) c.z[S] += i; },
    medir(e, dt, c) { const x = c.x, dado = x[e.a] < x[e.c]; e.vgs = x[e.b] - Math.min(x[e.a], x[e.c]); e.vds = Math.abs(x[e.a] - x[e.c]); this.calcular(e, e.vgs, e.vds); e.i = dado ? -e.id : e.id; },
  };

  /* ---------- Circuito ---------- */

  class Circuito {
    constructor(nodos) {
      this.n = 0; this.x = new Float64Array(0); this.tamano = nodos;
      this.elementos = []; this.lineales = []; this.noLineales = []; this.reactivos = []; this.t = 0; this.h = 1e-4; this.salto = true; this.converge = true; this.solves = 0;
    }
    // Una fuente V o I puede seguir una función del tiempo, como la red de 50 Hz. Mientras la haya, el circuito nunca está en reposo
    seguir(e, f, paso = 2.5e-4) { e.sigue = f; this.vivo = Math.min(this.vivo || Infinity, paso); return e; }
    // Agrega un nodo interno, por ejemplo el de un integrado
    nodo() { return this.tamano++; }
    dimensionar() {
      const n = (this.n = this.tamano), x = this.x; this.x = new Float64Array(n); this.x.set(x); this.previo = null;
      ["G", "G0"].forEach((k) => { this[k] = new Float64Array(n * n); }); ["z", "z0", "y", "aux"].forEach((k) => { this[k] = new Float64Array(n); }); this.perm = new Int32Array(n);
    }
    sumar(tipo, e) {
      Object.assign(e, { tipo, clase: TIPOS[tipo], v: 0, i: 0 }); this.elementos.push(e); (e.clase.noLineal ? this.noLineales : this.lineales).push(e); if (e.clase.reactivo) this.reactivos.push(e); return e;
    }
    R(a, b, ohm) { return this.sumar("R", { a, b, ohm: Math.max(ohm, 1e-3) }); }
    S(a, b, on = false, ron = 0.05, roff = 1e10) { return this.sumar("S", { a, b, on, ron, roff }); }
    V(a, b, volt, rs = 0.05) { return this.sumar("V", { a, b, volt, rs, on: true }); }
    I(a, b, amp) { return this.sumar("I", { a, b, amp }); }
    C(a, b, f, { v0 = 0, esr = 0.01, fuga = 1e-12, escala = 1, fino = false } = {}) { return this.sumar("C", { a, b, f, esr, fuga, vc: v0, vp: v0, i0: 0, escala, fino }); }
    // escala lleva el error de corriente a la tolerancia en volts: 100 equivale a tolerar 20 µA
    L(a, b, h, { r = 0.1, i0 = 0, escala = 1, fino = false } = {}) { return this.sumar("L", { a, b, h, r, il: i0, v0: 0, vp: 0, escala, fino }); }
    D(a, b, { is = 2.5e-9, n = 1.75, rs = 0.6, vz = 0 } = {}) { return this.sumar("D", { a, b, is, n, rs, vz }); } // por defecto, un 1N4148
    Q(colector, base, emisor, { s = 1, is = 1.4e-14, bf = 200, br = 3, va = 75, rb = 10 } = {}) { return this.sumar("Q", { a: colector, b: base, c: emisor, s, is, bf, br, va, rb, ic: 0, ib: 0, vbe: 0, vce: 0 }); }

    M(drenador, compuerta, surtidor, { vt = 1.5, kp = 13 } = {}) { return this.sumar("M", { a: drenador, b: compuerta, c: surtidor, vt, kp, id: 0, gm: 0, gds: 0, vgs: 0, vds: 0 }); }

    K(entra, sale, tierra, d, rs = 0.05) { return this.sumar("K", { a: entra, b: sale, c: tierra, volt: d, rs, on: true }); }

    A(sale, mas, menos, vdd, vss, { gana = 3000, ro = 80 } = {}) { return this.sumar("A", { a: sale, b: mas, c: menos, p: vdd, q: vss, gana, ro, i: 0 }); }

    /* Descomposición LU con pivote parcial, en el lugar */
    factorizar() {
      const { G, n, perm } = this;
      for (let i = 1; i < n; i++) perm[i] = i;
      for (let k = 1; k < n; k++) {
        let p = k, m = Math.abs(G[k * n + k]); for (let i = k + 1; i < n; i++) { const v = Math.abs(G[i * n + k]); if (v > m) { m = v; p = i; } }
        if (p !== k) { for (let j = 1; j < n; j++) { const t = G[k * n + j]; G[k * n + j] = G[p * n + j]; G[p * n + j] = t; } const t = perm[k]; perm[k] = perm[p]; perm[p] = t; }
        const d = G[k * n + k] || 1e-30;
        for (let i = k + 1; i < n; i++) { const f = G[i * n + k] / d; G[i * n + k] = f; if (f) for (let j = k + 1; j < n; j++) G[i * n + j] -= f * G[k * n + j]; }
      }
    }
    despejar(b, y) {
      const { G, n, perm } = this;
      for (let i = 1; i < n; i++) { let s = b[perm[i]]; for (let j = 1; j < i; j++) s -= G[i * n + j] * y[j]; y[i] = s; }
      for (let i = n - 1; i > 0; i--) { let s = y[i]; for (let j = i + 1; j < n; j++) s -= G[i * n + j] * y[j]; y[i] = s / (G[i * n + i] || 1e-30); }
    }

    // Sin condensadores ni bobinas, el mismo juego de interruptores y valores da siempre la misma solución. Un display multiplexado
    // o un PWM vuelven miles de veces a los mismos estados: se guardan y no se resuelven de nuevo
    clave() {
      let s = "", i = 0, cambio = false; const v = this.valores || (this.valores = []);
      for (const e of this.lineales) { if (e.on !== undefined) s += e.on ? "1" : "0"; const q = e.ohm !== undefined ? e.ohm : e.volt !== undefined ? e.volt : e.amp !== undefined ? e.amp : e.ron; if (v[i] !== q) { v[i] = q; cambio = true; } i++; if (e.rs !== undefined) { if (v[i] !== e.rs) { v[i] = e.rs; cambio = true; } i++; } }
      if (cambio || !this.memoria || this.memoria.size > 600) this.memoria = new Map(); return s;
    }
    estatico() {
      if (this.n !== this.tamano) { this.dimensionar(); this.memoria = null; } const k = this.clave(), x = this.memoria.get(k); if (!x) { this.resolver(); if (this.converge) this.memoria.set(k, { x: this.x.slice(), aires: this.aires }); return; }
      this.x.set(x.x); this.aires = x.aires; this.dt = Infinity; this.solves++; this.atrasada = true; const v = this.x; for (const e of this.elementos) { e.v = v[e.a] - v[e.b]; e.clase.medir(e, Infinity, this); }
    }
    // ¿Está al aire ese nodo? Se calcula una vez por estado
    alAire(nodo) { let r = this.aires.get(nodo); if (r === undefined) { r = this.impedancia(nodo) > 3e6; this.aires.set(nodo, r); } return r; }

    // Resuelve el circuito para un paso dt. Con Infinity, los condensadores quedan abiertos y las bobinas son su resistencia.
    resolver(dt = Infinity) {
      if (this.n !== this.tamano) this.dimensionar(); const { n, x, y, G, G0, z, z0 } = this; this.dt = dt; this.solves++; this.atrasada = false; this.aires = new Map();
      G.fill(0); z.fill(0); for (let i = 1; i < n; i++) G[i * n + i] = GMIN; for (const e of this.lineales) e.clase.sellar(this, e, dt);
      const hay = this.noLineales.length; if (hay) { G0.set(G); z0.set(z); }
      this.converge = !hay;
      for (let k = 0; k < 120; k++) {
        this.recortado = false; if (k) { G.set(G0); z.set(z0); } for (const e of this.noLineales) e.clase.sellar(this, e, dt);
        this.factorizar(); this.despejar(z, y);
        let d = 0; for (let i = 1; i < n; i++) d = Math.max(d, Math.abs(y[i] - x[i]));
        // Cada nodo recorta su propio paso: frenar a todos por uno solo impide que las uniones terminen de asentarse
        const f = k > 40 ? 0.5 : 1, tope = hay ? (k > 15 ? 1 : 3) : Infinity; for (let i = 1; i < n; i++) { const q = y[i] - x[i]; x[i] += f * (q > tope ? tope : q < -tope ? -tope : q); }
        if (!hay) break; if (d < 1e-7 && !this.recortado) { this.converge = true; break; }
      }
      for (const e of this.elementos) { e.v = x[e.a] - x[e.b]; e.clase.medir(e, dt, this); }
    }

    // Avanza en el tiempo a lo más «tope» segundos y devuelve lo que avanzó. revisar(dt) puede pedir un paso más corto:
    // devuelve la fracción del paso en que algo cambió, o 1.
    paso(tope, revisar) {
      if (!this.reactivos.length) { this.resolver(); this.salto = false; this.t += tope; return tope; }
      if (this.salto) { this.resolver(SALTO); for (const e of this.reactivos) { e.i0 = e.i; e.v0 = e.v; } this.salto = false; this.calma = 0; if (this.brusco === undefined) { let e = 0; for (const x of this.reactivos) e = Math.max(e, x.escala ?? 1); this.brusco = 1e-5 * Math.max(1, 0.5 / Math.sqrt(e || 1)); } this.h = Math.min(this.h, this.brusco); } // primer paso tras un cambio brusco: más largo si se toleró más error
      if (this.n !== this.tamano) this.dimensionar(); const antes = this.previo || (this.previo = new Float64Array(this.n)); antes.set(this.x); let dt = Math.min(tope, this.h, this.vivo || Infinity);
      for (let k = 0; ; k++) {
        this.resolver(dt); let err = 0; for (const e of this.reactivos) err = Math.max(err, e.clase.error(e, dt));
        const justo = 0.9 * Math.sqrt(Circuito.TOLERANCIA / Math.max(err, 1e-12));
        if (err > Circuito.TOLERANCIA && dt > Circuito.MINIMO && k < 25) { dt = Math.max(Circuito.MINIMO, dt * Math.max(0.1, justo)); this.x.set(antes); continue; }
        const f = revisar && k < 25 && dt > 2e-6 ? revisar(dt) : 1; if (f < 0.98) { dt = Math.max(1e-6, dt * f); this.x.set(antes); k = 24; continue; }
        this.h = Math.max(Circuito.MINIMO, dt * Math.min(2, Math.max(0.3, justo))); break;
      }
      // ¿Ya no se mueve nada? Tras un milisegundo sin cambios, el banco puede dejar de resolver hasta el próximo evento
      let calma = true; for (let i = 1; calma && i < this.n; i++) if (Math.abs(this.x[i] - antes[i]) > 2e-6 * (dt / 1e-3)) calma = false; this.calma = calma ? (this.calma || 0) + dt : 0; this.quieto = this.calma > 9e-4 && !this.vivo;
      for (const e of this.reactivos) e.clase.aceptar(e, dt); this.t += dt; return dt;
    }

    // Resistencia vista desde un nodo hacia la referencia: distingue una entrada definida de una al aire
    impedancia(nodo) { if (!nodo) return 0; if (this.atrasada) { const s = this.solves, a = this.aires; this.resolver(); this.solves = s; this.aires = a; } this.aux.fill(0); this.aux[nodo] = 1; this.despejar(this.aux, this.y); return this.y[nodo]; }
  }
  Circuito.TOLERANCIA = 2e-3; Circuito.MINIMO = 1e-7;

  return { Circuito, VT, zona: TIPOS.Q.zona };
})();
if (typeof module !== "undefined") module.exports = CalculoCircuito;
