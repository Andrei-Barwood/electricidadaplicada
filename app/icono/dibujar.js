/* Dibuja el ícono de la app y lo deja en app/icono/icono.iconset, un PNG por tamaño. instalar.sh lo convierte en icono.icns.
   Uso: node app/icono/dibujar.js   (necesita Playwright)

   Es el icosaedro truncado de la portada: 60 vértices y 90 aristas calculados, no dibujados a ojo. Se mira de frente a un
   hexágono: sus vecinos alternan pentágono y hexágono, y los tres pentágonos quedan a 120°, como las tres fases.
   En tamaños chicos se quitan detalles y crece el hexágono, para que se siga leyendo. */
"use strict";
const fs = require("fs"), path = require("path");

/* ---------- Geometría ---------- */
const FI = (1 + Math.sqrt(5)) / 2;
const suma = (a, b) => a.map((v, i) => v + b[i]), por = (a, k) => a.map((v) => v * k), resta = (a, b) => suma(a, por(b, -1));
const punto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), largo = (a) => Math.sqrt(punto(a, a)), unidad = (a) => por(a, 1 / largo(a));
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const centro = (l) => por(l.reduce(suma), 1 / l.length), mezcla = (a, b, t) => suma(por(a, 1 - t), por(b, t));

function icosaedroTruncado() {
  const V = [];
  for (const [a, b, c] of [[0, 1, 3 * FI], [1, 2 + FI, 2 * FI], [FI, 2, 2 * FI + 1]])
    for (const x of a ? [a, -a] : [0]) for (const y of [b, -b]) for (const z of [c, -c]) V.push([x, y, z], [y, z, x], [z, x, y]);
  const R = largo(V[0]), v = V.map((p) => por(p, 1 / R)), arista = 2 / R;
  const vecinos = v.map((p) => v.flatMap((q, j) => (Math.abs(largo(resta(p, q)) - arista) < 1e-6 ? [j] : [])));
  // Cada cara es un ciclo plano: desde cada arista se dobla siempre hacia el mismo lado
  const caras = new Map();
  v.forEach((_, i) => vecinos[i].forEach((j) => {
    const c = [i, j];
    while (c.length < 7) {
      const a = v[c.at(-2)], b = v[c.at(-1)], giro = (k) => punto(cruz(resta(b, a), resta(v[k], b)), b);
      const k = vecinos[c.at(-1)].filter((n) => n !== c.at(-2)).sort((m, n) => giro(n) - giro(m))[0];
      if (k === c[0]) break;
      c.push(k);
    }
    caras.set([...c].sort((m, n) => m - n).join(), c);
  }));
  if (v.length !== 60 || caras.size !== 32) throw new Error("La geometría no cierra");
  return [...caras.values()].map((c) => c.map((k) => v[k]));
}

// Gira el sólido: un hexágono al frente, y arriba uno de sus tres pentágonos
function deFrente(caras) {
  const hexa = caras.find((c) => c.length === 6), z = unidad(centro(hexa));
  const penta = caras.filter((c) => c.length === 5).map(centro).sort((a, b) => punto(b, z) - punto(a, z))[0];
  const y = unidad(resta(penta, por(z, punto(penta, z)))), x = cruz(y, z);
  return caras.map((c) => c.map((p) => [punto(p, x), punto(p, y), punto(p, z)]));
}

/* ---------- Dibujo ---------- */
const n2 = (v) => v.toFixed(2), poli = (l) => l.map(([x, y]) => `${n2(x)},${n2(y)}`).join(" ");
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const tinte = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, "0")).join("");

// Contorno de los íconos de macOS: 824 de lado, centrado en 1024, con esquinas de curvatura continua
function contorno(x, y, w, r) {
  const e = [1.528665, 1.08849296, 0.86840694, 0.63149379, 0.37282383, 0.16905956, 0.07491139].map((k) => k * r), f = x + w, g = y + w;
  const lado = (P) => `L${P(e[0], 0)}C${P(e[1], 0)} ${P(e[2], 0)} ${P(e[3], e[6])}C${P(e[4], e[5])} ${P(e[5], e[4])} ${P(e[6], e[3])}C${P(0, e[2])} ${P(0, e[1])} ${P(0, e[0])}`;
  const p = (a, b) => `${n2(a)} ${n2(b)}`;
  return `M${p(x + e[0], y)}${lado((a, b) => p(f - a, y + b))}${lado((a, b) => p(f - b, g - a))}${lado((a, b) => p(x + a, g - b))}${lado((a, b) => p(x + b, y + a))}Z`;
}

const NIVELES = {
  // R y disco: radios de la esfera y de la luz. marco y hondo: ancho y profundidad del bisel. onda: ancho, alto y grueso, según el hexágono
  fino: { R: 296, disco: 350, marco: 0.26, hondo: 0.055, linea: 3.2, onda: [0.64, 0.38, 0.11], detalle: true },
  medio: { R: 308, disco: 358, marco: 0.26, hondo: 0.055, linea: 6, onda: [0.64, 0.4, 0.15], detalle: false },
  chico: { R: 500, disco: 0, marco: 0.27, hondo: 0.05, linea: 12, onda: [0.66, 0.44, 0.2], detalle: false },
  mini: { R: 800, disco: 0, marco: 0.25, hondo: 0.04, linea: 0, onda: [0.68, 0.46, 0.24], detalle: false },
};

function svg(nivel) {
  const N = NIVELES[nivel], C = 512, D = 4.6; // distancia de la cámara, en radios
  const ver = ([x, y, z]) => { const k = (N.R * Math.sqrt(D * D - 1)) / (D - z); return [C + x * k, C - y * k]; };
  const luz = unidad([-0.35, 0.8, 0.5]);
  const caras = deFrente(icosaedroTruncado()).map((v) => ({ v, c: centro(v), n: unidad(centro(v)) }))
    .filter((f) => punto(f.n, resta([0, 0, D], f.c)) > 0).sort((a, b) => a.c[2] - b.c[2]);
  let cuerpo = "", aristas = "";
  for (const { v, c, n } of caras) {
    const frente = n[2] > 0.999, dentro = v.map((p) => resta(mezcla(p, c, N.marco), por(n, N.hondo)));
    // Marco: cada lado es una cara biselada con su propia luz
    v.forEach((p, i) => {
      const q = v[(i + 1) % v.length], l = [p, q, dentro[(i + 1) % v.length], dentro[i]];
      const m = unidad(cruz(resta(q, p), resta(dentro[i], p))), brillo = (punto(punto(m, n) < 0 ? por(m, -1) : m, luz) + 0.25) / 1.15;
      const color = frente ? tinte("#D9A93A", "#FFF0B8", brillo) : brillo < 0.5 ? tinte("#5B4526", "#B98F3C", brillo * 2) : tinte("#B98F3C", "#F6DC8C", brillo * 2 - 1);
      cuerpo += `<polygon points="${poli(l.map(ver))}" fill="${color}" stroke="${color}" stroke-width="0.8"/>`;
    });
    const d = dentro.map(ver), relleno = frente ? "url(#frente)" : v.length === 5 ? "url(#penta)" : "url(#hexa)";
    cuerpo += `<polygon points="${poli(d)}" fill="${relleno}"/>`;
    if (!frente) cuerpo += `<polygon points="${poli(d)}" fill="#0B1030" opacity="${n2(Math.max(0, 0.5 - 0.55 * punto(n, luz)))}"/>`;
    if (N.detalle && !frente && n[2] > 0.5) {
      // Una estrella al centro y un rayo hacia cada vértice
      const o = ver(resta(c, por(n, N.hondo)));
      cuerpo += d.map((p) => `<line x1="${n2(o[0])}" y1="${n2(o[1])}" x2="${n2(p[0])}" y2="${n2(p[1])}" stroke="#BFD2FF" stroke-opacity="0.2" stroke-width="1.4"/>`).join("") + `<circle cx="${n2(o[0])}" cy="${n2(o[1])}" r="${n2(2 + 4 * n[2])}" fill="#EAF2FF"/>`;
    }
    aristas += `<polygon points="${poli(v.map(ver))}"/>`;
    if (frente) aristas += `<polygon points="${poli(d)}" stroke="#FFF6D2" stroke-opacity="0.9" stroke-width="${N.linea * 0.7}"/>`;
  }
  // La fase: un ciclo de seno que cruza el hexágono encendido
  const f = caras.at(-1), dentro = f.v.map((p) => ver(resta(mezcla(p, f.c, N.marco), por(f.n, N.hondo)))), a = Math.max(...dentro.map(([x]) => x)) - C;
  const [ancho, alto, grueso] = N.onda.map((k) => k * a), onda = [];
  for (let i = 0; i <= 96; i++) onda.push([C - ancho + (2 * ancho * i) / 96, C - alto * Math.sin((2 * Math.PI * i) / 96)]);
  const linea = `points="${poli(onda)}" fill="none" stroke-linecap="round" stroke-linejoin="round"`;
  const borde = contorno(100, 100, 824, 185.4);
  const estrellas = !N.detalle ? "" : [[205, 200, 3], [268, 160, 2], [168, 286, 2], [806, 178, 2.4], [862, 262, 3], [840, 838, 2], [186, 806, 2.4], [748, 148, 1.8], [150, 700, 1.8], [872, 726, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.8"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024">
<defs>
<linearGradient id="cielo" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="#141B4D"/><stop offset="0.5" stop-color="#2F2A78"/><stop offset="1" stop-color="#6B3FA0"/></linearGradient>
<linearGradient id="disco" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF4"/><stop offset="0.55" stop-color="#FBE9B4"/><stop offset="1" stop-color="#F2BE5C"/></linearGradient>
<radialGradient id="halo" gradientUnits="userSpaceOnUse" cx="512" cy="512" r="${N.disco * 1.32 || 1}"><stop offset="0.74" stop-color="#FFE3C4" stop-opacity="0.8"/><stop offset="0.8" stop-color="#E9A3D6" stop-opacity="0.42"/><stop offset="1" stop-color="#8F5BE0" stop-opacity="0"/></radialGradient>
<radialGradient id="frente" gradientUnits="userSpaceOnUse" cx="512" cy="512" r="${n2(a * 1.02)}"><stop offset="0" stop-color="#7DE9FF"/><stop offset="0.55" stop-color="#12B5EE"/><stop offset="1" stop-color="#0B62C4"/></radialGradient>
<linearGradient id="penta" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#7A52CF"/><stop offset="1" stop-color="#3F2A8C"/></linearGradient>
<linearGradient id="hexa" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#3850B8"/><stop offset="1" stop-color="#18205F"/></linearGradient>
<linearGradient id="filo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.45"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.06"/><stop offset="1" stop-color="#fff" stop-opacity="0.12"/></linearGradient>
<filter id="sombra" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="12" stdDeviation="14" flood-color="#000" flood-opacity="0.35"/></filter>
<filter id="peso" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#5A2E00" flood-opacity="0.45"/></filter>
<filter id="brillo" x="-60%" y="-90%" width="220%" height="280%"><feGaussianBlur stdDeviation="${n2(a * 0.07)}"/></filter>
<clipPath id="corte"><path d="${borde}"/></clipPath>
</defs>
<path d="${borde}" fill="url(#cielo)" filter="url(#sombra)"/>
<g clip-path="url(#corte)">${estrellas}
${N.disco ? `<circle cx="512" cy="512" r="${N.disco * 1.32}" fill="url(#halo)"/><circle cx="512" cy="512" r="${N.disco}" fill="url(#disco)"/>` : ""}
<g filter="url(#peso)">${cuerpo}<g fill="none" stroke="#FFE9A6" stroke-width="${N.linea}" stroke-linejoin="round">${aristas}</g></g>
<polyline ${linea} stroke="#D8FAFF" stroke-width="${n2(grueso * 1.5)}" filter="url(#brillo)"/>
<polyline ${linea} stroke="#fff" stroke-width="${n2(grueso)}"/>
</g>
<path d="${contorno(101.5, 101.5, 821, 184)}" fill="none" stroke="url(#filo)" stroke-width="3"/>
</svg>`;
}

/* ---------- PNG ---------- */
const nivelDe = (px) => (px <= 16 ? "mini" : px <= 32 ? "chico" : px <= 128 ? "medio" : "fino");
async function dibujar(destino) {
  const b = await require("playwright").chromium.launch(), listos = new Map();
  fs.rmSync(destino, { recursive: true, force: true }); fs.mkdirSync(destino, { recursive: true });
  for (const t of [16, 32, 128, 256, 512]) for (const k of [1, 2]) {
    const px = t * k;
    if (!listos.has(px)) {
      const g = await b.newPage({ viewport: { width: px, height: px } });
      await g.setContent(`<style>*{margin:0}svg{display:block;width:${px}px;height:${px}px}</style>${svg(nivelDe(px))}`);
      listos.set(px, await g.screenshot({ omitBackground: true })); await g.close();
    }
    fs.writeFileSync(path.join(destino, `icon_${t}x${t}${k === 2 ? "@2x" : ""}.png`), listos.get(px));
  }
  await b.close();
}

module.exports = { svg, NIVELES };
if (require.main === module) dibujar(path.join(__dirname, "icono.iconset")).then(() => console.log("Listo: app/icono/icono.iconset"));
