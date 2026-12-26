/* Dibuja el ícono de la app: para Mac, en el formato de Icon Composer (app/icono/icono.icon), y para Android, como ícono adaptable.
   Uso: node app/icono/dibujar.js

   En Mac son formas planas a propósito: el vidrio, los brillos, las sombras y las versiones oscura y teñida los pone macOS.
   Al subir un cambio, GitHub lo compila con las herramientas de Apple y deja el resultado en app/icono/compilado
   (.github/workflows/icono.yml). */
"use strict";
const fs = require("fs"), path = require("path");

const C = 512, n2 = (v) => +v.toFixed(2), polar = (r, grados) => [C + r * Math.cos((grados * Math.PI) / 180), C + r * Math.sin((grados * Math.PI) / 180)];

// La cara encendida de la portada: hexágono regular con esquinas de radio r
function hexagono(lado, r) {
  const corte = r / Math.tan(Math.PI / 3); // del vértice al punto donde empieza el arco
  return [...Array(6)].map((_, i) => {
    const p = polar(lado, i * 60), hacia = (q) => p.map((v, k) => n2(v + ((q[k] - v) * corte) / lado)).join(" ");
    return `${i ? "L" : "M"}${hacia(polar(lado, i * 60 - 60))}A${r} ${r} 0 0 1 ${hacia(polar(lado, i * 60 + 60))}`;
  }).join("") + "Z";
}

// La fase: un ciclo de seno, como contorno relleno y con puntas redondas
function onda(ancho, alto, grueso) {
  const N = 48, g = grueso / 2, ida = [], vuelta = [];
  for (let i = 0; i <= N; i++) {
    const t = (2 * Math.PI * i) / N, x = C - ancho + (2 * ancho * i) / N, y = C - alto * Math.sin(t);
    const dx = ancho / Math.PI, dy = -alto * Math.cos(t), k = g / Math.hypot(dx, dy);
    ida.push([x + dy * k, y - dx * k]); vuelta.unshift([x - dy * k, y + dx * k]);
  }
  const L = (l) => l.map(([x, y]) => `L${n2(x)} ${n2(y)}`).join(""), punta = ([x, y]) => `A${g} ${g} 0 0 1 ${n2(x)} ${n2(y)}`;
  return `M${n2(ida[0][0])} ${n2(ida[0][1])}${L(ida.slice(1))}${punta(vuelta[0])}${L(vuelta.slice(1))}${punta(ida[0])}Z`;
}

const circulo = (r) => `M${C - r} ${C}A${r} ${r} 0 0 1 ${C + r} ${C}A${r} ${r} 0 0 1 ${C - r} ${C}Z`;

const srgb = (hex) => `srgb:${[1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(5)).join(",")},1.00000`;
const degrade = (a, b) => ({ "linear-gradient": [srgb(a), srgb(b)], orientation: { start: { x: 0.5, y: 0 }, stop: { x: 0.5, y: 1 } } });
const svg = (forma) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${forma}</svg>\n`;

// De adelante hacia atrás. El color va en icon.json. "gris" es para las versiones teñida y transparente, que solo miran la luminosidad
const CAPAS = [
  { nombre: "onda", d: onda(168, 88, 54), claro: ["#FFFFFF", "#FFFFFF"], gris: ["#FFFFFF", "#FFFFFF"], translucido: 0 },
  { nombre: "hexagono", d: hexagono(300, 60), claro: ["#5FE0FF", "#0A7CF0"], oscuro: ["#4FD6FF", "#0966D0"], gris: ["#6E6E6E", "#3C3C3C"], translucido: 0.3 },
  { nombre: "disco", d: circulo(372), forma: `<circle cx="${C}" cy="${C}" r="372"/>`, claro: ["#FFF1C4", "#FFB93E"], oscuro: ["#FFE39A", "#E89A1E"], gris: ["#D6D6D6", "#A0A0A0"], translucido: 0.2 },
];
const FONDO = { claro: ["#7463FA", "#2A1788"], oscuro: ["#2B2170", "#0B0726"] };
const segun = ({ claro, oscuro, gris }) => [["", claro], ["dark", oscuro], ["tinted", gris]].filter(([, c]) => c).map(([a, c]) => ({ ...(a && { appearance: a }), value: degrade(...c) }));

const destino = path.join(__dirname, "icono.icon");
fs.rmSync(destino, { recursive: true, force: true });
fs.mkdirSync(path.join(destino, "Assets"), { recursive: true });
CAPAS.forEach((c) => fs.writeFileSync(path.join(destino, "Assets", `${c.nombre}.svg`), svg(c.forma || `<path d="${c.d}"/>`)));
fs.writeFileSync(path.join(destino, "icon.json"), JSON.stringify({
  "fill-specializations": segun(FONDO),
  groups: CAPAS.map((c) => ({
    name: c.nombre,
    layers: [{ "fill-specializations": segun(c), glass: true, "image-name": `${c.nombre}.svg`, name: c.nombre }],
    shadow: { kind: "layer-color", opacity: 0.5 },
    specular: true,
    translucency: { enabled: c.translucido > 0, value: c.translucido },
  })),
  "supported-platforms": { squares: ["macOS"] },
}, null, 2) + "\n");

/* Android: el lienzo mide 108 dp y se ven los 72 del centro, que aquí son los 1024. El sistema recorta la forma, y en los
   íconos temáticos pinta la capa monocroma con los colores del teléfono. */
const res = path.join(__dirname, "..", "..", "android", "res", "drawable"), LADO = 1536, MARGEN = 256;
const vector = (cuerpo) => `<?xml version="1.0" encoding="utf-8"?>
<!-- Lo escribe app/icono/dibujar.js -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp" android:viewportWidth="${LADO}" android:viewportHeight="${LADO}">
    <group android:translateX="${MARGEN}" android:translateY="${MARGEN}">
${cuerpo}    </group>
</vector>
`;
const pintado = (d, [a, b], y0, y1) => `        <path android:pathData="${d}">
            <aapt:attr name="android:fillColor">
                <gradient android:type="linear" android:startX="0" android:startY="${y0}" android:endX="0" android:endY="${y1}" android:startColor="${a}" android:endColor="${b}" />
            </aapt:attr>
        </path>
`;
const [ONDA, HEXA, DISCO] = CAPAS, alto = Math.round((300 * Math.sqrt(3)) / 2);
fs.mkdirSync(res, { recursive: true });
fs.writeFileSync(path.join(res, "icono_fondo.xml"), vector(pintado(`M${-MARGEN} ${-MARGEN}h${LADO}v${LADO}h${-LADO}Z`, FONDO.claro, 0, 1024)));
fs.writeFileSync(path.join(res, "icono_frente.xml"), vector(pintado(DISCO.d, DISCO.claro, C - 372, C + 372) + pintado(HEXA.d, HEXA.claro, C - alto, C + alto) + `        <path android:fillColor="#FFFFFF" android:pathData="${ONDA.d}" />\n`));
// La onda se cala en el hexágono: al ir en el mismo trazo, con evenOdd, queda transparente
fs.writeFileSync(path.join(res, "icono_mono.xml"), vector(`        <path android:fillColor="#FFFFFF" android:fillType="evenOdd" android:pathData="${hexagono(330, 66)}${ONDA.d}" />\n`));
console.log("Listo: app/icono/icono.icon y android/res/drawable");
