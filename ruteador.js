/* Trazado de cables sobre un tablero: van en horizontales y verticales, rodeando los aparatos. Es un A* en grilla que castiga los codos y los tramos
   ya ocupados por otro cable. Lo usan el tablero 3D, el plano 2D y las láminas A1. Sin nada de la página. */
const Ruteador = (() => {
  "use strict";

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), PX = 20; // PX: píxeles del plano 2D por unidad del tablero, igual que en aparatos3d.js
  const PASO = 0.5;
  function crear() {
    let x0 = 0, y0 = 0, nx = 1, ny = 1, tapado, uso, costo, origen, turno, sello = 0;
    const celda = (x, y) => [clamp(Math.round((x - x0) / PASO), 0, nx - 1), clamp(Math.round((y - y0) / PASO), 0, ny - 1)];
    const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];

    function preparar(ancho, alto, cajas) {
      x0 = -ancho / 2 - 1; y0 = -alto / 2 - 1;
      nx = Math.ceil((ancho + 2) / PASO) + 1; ny = Math.ceil((alto + 2) / PASO) + 1;
      tapado = new Uint8Array(nx * ny); uso = new Uint8Array(nx * ny * 2);
      costo = new Float32Array(nx * ny * 4); origen = new Int32Array(nx * ny * 4); turno = new Uint32Array(nx * ny * 4); sello = 0;
      cajas.forEach(([x, y, w, h]) => {
        for (let j = Math.ceil((y - h / 2 - y0) / PASO); j <= (y + h / 2 - y0) / PASO; j++)
          for (let i = Math.ceil((x - w / 2 - x0) / PASO); i <= (x + w / 2 - x0) / PASO; i++)
            if (i >= 0 && j >= 0 && i < nx && j < ny) tapado[j * nx + i] = 1;
      });
    }

    function trazar(a, dirA, b, dirB) {
      const [ax, ay] = celda(...a), [bx, by] = celda(...b), meta = by * nx + bx;
      const cola = [], pon = (f, s) => { // montículo binario
        let i = cola.push([f, s]) - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (cola[p][0] <= cola[i][0]) break; [cola[p], cola[i]] = [cola[i], cola[p]]; i = p; }
      };
      const saca = () => {
        const r = cola[0], u = cola.pop();
        if (cola.length) { cola[0] = u; for (let i = 0; ;) { let m = i; const l = 2 * i + 1; if (l < cola.length && cola[l][0] < cola[m][0]) m = l; if (l + 1 < cola.length && cola[l + 1][0] < cola[m][0]) m = l + 1; if (m === i) break; [cola[m], cola[i]] = [cola[i], cola[m]]; i = m; } }
        return r;
      };
      sello++;
      const de = (d) => (d[0] > 0 ? 0 : d[0] < 0 ? 1 : d[1] > 0 ? 2 : 3);
      const s0 = (ay * nx + ax) * 4 + de(dirA), llega = de([-dirB[0], -dirB[1]]);
      costo[s0] = 0; turno[s0] = sello; origen[s0] = -1; pon(0, s0);
      let fin = -1;
      while (cola.length) {
        const [f, s] = saca(), c = s >> 2, d = s & 3, x = c % nx, y = (c / nx) | 0;
        if (f - (Math.abs(x - bx) + Math.abs(y - by)) > costo[s] + 1e-3) continue;
        if (c === meta) { fin = s; break; }
        for (let k = 0; k < 4; k++) {
          if ((k ^ 1) === d) continue; // sin devolverse
          const i = x + DX[k], j = y + DY[k];
          if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
          const q = j * nx + i;
          if (tapado[q] && q !== meta) continue;
          let g = costo[s] + 1 + (k !== d ? 3 : 0) + uso[q * 2 + (k >> 1)] * 5 + uso[q * 2 + 1 - (k >> 1)] * 0.4;
          if (q === meta && k !== llega) g += 3;
          const t = q * 4 + k;
          if (turno[t] !== sello || g < costo[t] - 1e-4) { turno[t] = sello; costo[t] = g; origen[t] = s; pon(g + Math.abs(i - bx) + Math.abs(j - by), t); }
        }
      }
      if (fin < 0) return null;
      const pts = [];
      for (let s = fin, sig = -1; s >= 0; sig = s, s = origen[s]) {
        const c = s >> 2, k = (s & 3) >> 1;
        uso[c * 2 + k] = Math.min(9, uso[c * 2 + k] + 1);
        if (sig >= 0 && (sig & 3) >> 1 !== k) uso[c * 2 + 1 - k] = Math.min(9, uso[c * 2 + 1 - k] + 1);
        const o = origen[s];
        if (o < 0 || s === fin || (o & 3) !== (s & 3)) { const p = o < 0 || s === fin ? c : -1; if (p >= 0) pts.push(p); }
        if (o >= 0 && (o & 3) !== (s & 3)) pts.push(o >> 2);
      }
      return pts.reverse().filter((c, i, l) => c !== l[i - 1]).map((c) => [x0 + (c % nx) * PASO, y0 + ((c / nx) | 0) * PASO]);
    }
    return { preparar, trazar };
  }
  return { crear, PX };
})();
if (typeof module !== "undefined") module.exports = Ruteador;
