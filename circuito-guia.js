/* Solucionador de circuitos por análisis nodal. Recibe elementos entre nodos numerados y devuelve la tensión de cada nodo y la corriente de cada elemento.
   Lo usa el simulador de la guía: lo que la persona cablea se resuelve de verdad, también cuando está mal. Sin nada de la página.

   Elementos (la corriente es positiva de a hacia b, por dentro del elemento):
     { k: "r", a, b, r }              resistencia
     { k: "v", a, b, v, r, lim }      fuente con el positivo en a, resistencia interna r y, si se da, corriente máxima lim
     { k: "i", a, b, i }              fuente de corriente
     { k: "d", a, b, vf, r }          diodo: conduce de a hacia b sobre vf
     { k: "tx", a, b, i, vm }         transmisor de dos hilos: fija la corriente i mientras reciba vm
     { k: "p", a, b, p, vm }          carga de potencia constante, apagada bajo vm
     { k: "pv", a, b, voc, isc, vmp, imp }  panel con el positivo en a; los valores ya corregidos por irradiancia y temperatura
   En alterna se trabaja con valores eficaces y las cargas entran por su impedancia. */
const Circuito = (() => {
  "use strict";

  const FUGA = 1e-9; // conductancia de lo que está abierto
  const TX = 25; // ohm con que un transmisor deja de regular bajo su tensión mínima

  // Curva del panel: pasa por Isc, por Voc y por el punto de máxima potencia
  function curva(e) {
    if (!e.c2) { const f = 1 - e.imp / e.isc; e.c2 = (e.vmp / e.voc - 1) / Math.log(f); e.c1 = f * Math.exp(-e.vmp / (e.c2 * e.voc)); }
    return e;
  }
  function corrientePanel(e, v) { curva(e); return e.isc * (1 - e.c1 * (Math.exp(v / (e.c2 * e.voc)) - 1)); }

  // Cada elemento se aproxima por una recta I = g·V − j alrededor de la tensión v
  function recta(e, v) {
    switch (e.k) {
      case "r": return [1 / e.r, 0];
      case "i": return [0, -e.i];
      case "v": return e.lim && (e.v - v) / e.r > e.lim ? [1e-4, e.lim + 1e-4 * v] : [1 / e.r, e.v / e.r];
      case "d": return v > e.vf ? [1 / e.r, e.vf / e.r] : [FUGA, 0];
      case "tx": {
        if (v >= e.vm) return [1e-7, 1e-7 * v - e.i];
        const corte = e.vm - e.i * TX;
        return v > corte ? [1 / TX, corte / TX] : [FUGA, 0];
      }
      case "p": return v > e.vm ? [e.p / (v * v), 0] : [1e-6, 0];
      case "pv": {
        if (e.isc < 1e-6) return [FUGA, 0];
        curva(e); const x = Math.min(v, e.voc * 1.08), s = e.c2 * e.voc, g = (e.isc * e.c1 * Math.exp(x / s)) / s + 1e-6;
        return [g, corrientePanel(e, x) + g * x];
      }
    }
    throw new Error(`Elemento desconocido: ${e.k}`);
  }

  // Eliminación de Gauss con pivote parcial sobre la matriz ampliada
  function gauss(A, n) {
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let f = c + 1; f < n; f++) if (Math.abs(A[f][c]) > Math.abs(A[p][c])) p = f;
      if (p !== c) [A[p], A[c]] = [A[c], A[p]];
      const F = A[c], d = F[c] || 1e-12;
      for (let f = c + 1; f < n; f++) {
        const G = A[f], m = G[c] / d;
        if (m) for (let k = c; k <= n; k++) G[k] -= m * F[k];
      }
    }
    const x = new Float64Array(n);
    for (let f = n - 1; f >= 0; f--) { let s = A[f][n]; for (let k = f + 1; k < n; k++) s -= A[f][k] * x[k]; x[f] = s / (A[f][f] || 1e-12); }
    return x;
  }

  function resolver(n, elementos, inicio) {
    // Un nodo de cada isla se amarra a la referencia. No circula corriente por ahí: solo evita que la isla quede flotando
    const jefe = Array.from({ length: n }, (_, i) => i), raiz = (i) => { while (jefe[i] !== i) i = jefe[i] = jefe[jefe[i]]; return i; };
    elementos.forEach((e) => { jefe[raiz(e.a)] = raiz(e.b); });
    let V = inicio && inicio.length === n ? Float64Array.from(inicio) : new Float64Array(n), vuelta = 0;
    for (; vuelta < 90; vuelta++) {
      const A = Array.from({ length: n }, () => new Float64Array(n + 1));
      for (let i = 0; i < n; i++) A[i][i] = raiz(i) === i ? 1 : 1e-12;
      elementos.forEach((e) => {
        const { a, b } = e, [g, j] = recta(e, V[a] - V[b]);
        A[a][a] += g; A[b][b] += g; A[a][b] -= g; A[b][a] -= g; A[a][n] += j; A[b][n] -= j;
      });
      const X = gauss(A, n), freno = vuelta < 25 ? 1 : vuelta < 55 ? 0.5 : 0.2;
      let cambio = 0;
      for (let i = 0; i < n; i++) { const d = X[i] - V[i]; cambio = Math.max(cambio, Math.abs(d)); V[i] += d * freno; }
      if (cambio < 1e-7 * (1 + freno)) break;
    }
    const I = elementos.map((e) => { const v = V[e.a] - V[e.b], [g, j] = recta(e, v); return g * v - j; });
    return { V, I, vuelta };
  }

  // Resistencia que vería un multímetro entre p y q, con todas las fuentes apagadas
  function ohm(n, elementos, p, q) {
    const pasivos = elementos.map((e) => (e.k === "r" ? e : { k: "r", a: e.a, b: e.b, r: 1 / FUGA }));
    const { V } = resolver(n, [...pasivos, { k: "i", a: q, b: p, i: 1e-3 }]);
    return Math.abs(V[p] - V[q]) / 1e-3;
  }

  return { resolver, ohm, corrientePanel };
})();
if (typeof module !== "undefined") module.exports = Circuito;
