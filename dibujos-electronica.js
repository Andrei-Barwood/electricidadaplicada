/* Dibujos 2D del laboratorio de electrónica, en SVG y vistos desde arriba. 1 unidad = 2,54 mm.
   DIBUJOS[tipo](p, q) devuelve el SVG de una parte; q[pata] es el lugar de cada pata, y para las partes de mesa, q.x y q.y
   son su esquina. ESTADO[tipo](p) resume lo que cambia en marcha: solo se vuelve a dibujar cuando cambia. */
const DibujosElectronica = (() => {
  "use strict";
  const { LEDS, bandas, colorBanda, letra } = PartesElectronica, GRADO = 180 / Math.PI, r2 = (v) => Math.round(v * 100) / 100;
  const caja = (x, y, w, h, r, color, extra = "") => `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${r}" fill="${color}" ${extra}/>`;
  const circulo = (x, y, r, color, extra = "") => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${color}" ${extra}/>`;
  const texto = (t, x, y, alto, color, extra = "") => `<text x="${r2(x)}" y="${r2(y)}" font-size="${alto}" fill="${color}" text-anchor="middle" dominant-baseline="central" ${extra}>${t}</text>`;
  const linea = (x1, y1, x2, y2, color, ancho, extra = "") => `<path d="M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}" stroke="${color}" stroke-width="${ancho}" stroke-linecap="round" fill="none" ${extra}/>`;
  const PATA = "#a7adb8", TINTA = "#23232e", CLARA = "#EAEEF4";

  // Cuerpo entre dos patas: patas de alambre y lo del medio dibujado acostado, con el origen al centro
  function entre(a, b, medio) { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * GRADO; return `${linea(a.x, a.y, b.x, b.y, PATA, 0.2)}<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(ang)})">${medio}</g>`; }
  const danada = (p, x, y) => (p.dano ? `<g class="dano"><circle cx="${r2(x)}" cy="${r2(y)}" r="1" fill="#1c1c28"/><path d="M${r2(x - 0.4)} ${r2(y - 0.4)}l.8 .8m0 -.8l-.8 .8" stroke="#ED4329" stroke-width=".28" stroke-linecap="round"/></g>` : "");

  // Pantalla de puntos como imagen, para ponerla dentro del dibujo
  let lienzo = null; function imagen(p) { if (p.s.url && p.s.urlDe === p.s.version) return p.s.url; const [w, h] = p.c.PUNTOS; lienzo = lienzo || document.createElement("canvas"); lienzo.width = w; lienzo.height = h; lienzo.getContext("2d").putImageData(p.c.pantalla(p), 0, 0); p.s.urlDe = p.s.version; return (p.s.url = lienzo.toDataURL()); }

  const DIBUJOS = {
    fuente(p, q) {
      const { w, h } = p.mesa, on = !p.o.apagada && !p.s.corte;
      return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.6, "#3a3f5c", 'stroke="#23263a" stroke-width=".15"')}${caja(0.7, 0.7, w - 1.4, 2, 0.25, "#12131c")}${texto(p.s.corte ? "CORTE" : on ? `${p.o.volt.toFixed(1).replace(".", ",")} V` : "—", w / 2, 1.75, 1.4, p.s.corte ? "#ED4329" : "#7dfca0", 'font-weight="600"')}
        ${[["+", "#ED4329", 2.5], ["−", "#14141c", 5.5]].map(([t, c, x]) => `${texto(t, x, 3.6, 1.2, CLARA, 'font-weight="600"')}${circulo(x, 5, 0.62, c, 'stroke="#d9dee8" stroke-width=".14"')}${circulo(x, 5, 0.24, "#c9a227")}`).join("")}</g>`;
    },
    resistencia(p, [a, b]) {
      const k = bandas(p.o.ohm).map(colorBanda), xs = [-0.95, -0.45, 0.05, 0.92];
      return entre(a, b, `${caja(-1.35, -0.42, 2.7, 0.84, 0.36, p.dano ? "#4a3a2c" : "#e3cfa4", 'stroke="#9c8558" stroke-width=".07"')}${k.map((c, i) => caja(xs[i] - 0.14, -0.42, 0.28, 0.84, 0, c)).join("")}`) + danada(p, (a.x + b.x) / 2, (a.y + b.y) / 2);
    },
    led(p, [a, k]) {
      const [, apagado, vivo] = LEDS[p.o.color], x = (a.x + k.x) / 2, y = (a.y + k.y) / 2, ang = Math.atan2(k.y - a.y, k.x - a.x) * GRADO, luz = p.c.brillo(p), r = 1.02, c = r2(r * 0.8), s = r2(r * 0.6);
      return `${luz ? `<circle class="halo" cx="${r2(x)}" cy="${r2(y)}" r="${r2(1.4 + luz * 2.6)}" fill="url(#halo-${p.o.color})" opacity="${r2(0.35 + luz * 0.65)}"/>` : ""}${linea(a.x, a.y, k.x, k.y, PATA, 0.2)}<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(ang)})">
        <path d="M${c} ${-s}A${r} ${r} 0 1 0 ${c} ${s}Z" fill="${p.dano ? "#2b2622" : apagado}" stroke="#00000055" stroke-width=".08"/>${luz ? `<path d="M${c} ${-s}A${r} ${r} 0 1 0 ${c} ${s}Z" fill="${vivo}" opacity="${r2(0.25 + luz * 0.75)}"/>${circulo(0, 0, 0.42, "#fff", `opacity="${r2(luz * 0.75)}"`)}` : circulo(-0.3, -0.3, 0.22, "#fff", 'opacity=".28"')}</g>
        ${texto("+", a.x + (a.x - x) * 0.55 + (a.y - y) * 0.6, a.y + (a.y - y) * 0.55 - (a.x - x) * 0.6 - 0.35, 0.85, TINTA, 'font-weight="600"')}${danada(p, x, y)}`;
    },
    potenciometro(p, [a, c, b]) { const x = c.x, y = c.y, dx = Math.sign(b.x - a.x), dy = Math.sign(b.y - a.y), ang = Math.atan2(dy, dx) * GRADO, giro = -135 + 270 * p.o.pos; return `<g transform="translate(${x} ${y}) rotate(${r2(ang)})">${[-2, 0, 2].map((q) => linea(q, 0, q, -0.6, PATA, 0.3)).join("")}${caja(-2.6, -4.6, 5.2, 4.2, 0.4, "#2f6fb5", 'stroke="#1f4c80" stroke-width=".1"')}${circulo(0, -2.5, 1.7, "#e9ecf2", 'stroke="#9aa2b1" stroke-width=".1"')}<g transform="rotate(${r2(giro)} 0 -2.5)">${linea(0, -2.5, 0, -3.85, "#23232e", 0.34)}</g></g>` + danada(p, x, y); },
    pulsador(p, q) { const x = (q[0].x + q[2].x) / 2, y = (q[0].y + q[1].y) / 2, on = p.o.apretado, cx = (q[0].x + q[3].x) / 2, cy = (q[0].y + q[3].y) / 2; return `${q.map((h) => linea(h.x, h.y, h.x + (cx - h.x) * 0.45, h.y + (cy - h.y) * 0.45, PATA, 0.32)).join("")}${caja(cx - 1.25, cy - 1.25, 2.5, 2.5, 0.2, "#3b3d45", 'stroke="#1c1c22" stroke-width=".1"')}${circulo(cx, cy, 0.82, on ? "#8c1f16" : "#ED4329", `stroke="${on ? "#5a120c" : "#a92c19"}" stroke-width=".12"`)}${on ? "" : circulo(cx - 0.2, cy - 0.22, 0.26, "#fff", 'opacity=".35"')}`; },
    sonda(p, q) { const { w, h } = p.mesa, l = p.s.lee, luz = (x, c, si, t) => `${circulo(x, 1.5, 0.55, si ? c : "#4a4d5a")}${texto(t, x, 2.75, 0.8, CLARA)}`; return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.6, "#3a3f5c", 'stroke="#23263a" stroke-width=".15"')}${luz(1.8, "#4dff6a", l === "1", "1")}${luz(4.5, "#ff5a3c", l === "0", "0")}${luz(7.2, "#ffcf2e", l === "Z" || l === "?", "Z")}${[["punta", 1.5, "#CEB143"], ["+", 5, "#ED4329"], ["−", 7.5, "#14141c"]].map(([t, x, c]) => circulo(x, 4, 0.45, c, 'stroke="#d9dee8" stroke-width=".12"') + (t === "punta" ? "" : texto(t, x - 0.85, 4, 0.9, CLARA))).join("")}</g>`; },
    electrolitico(p, [a, b]) { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * GRADO, r = p.o.f > 9e-4 ? 1.9 : p.o.f > 1.5e-4 ? 1.6 : 1.15; return `${linea(a.x, a.y, b.x, b.y, PATA, 0.2)}<g transform="translate(${r2(x)} ${r2(y)}) rotate(${r2(ang)})">${circulo(0, 0, r, p.dano ? "#3a2c26" : "#26334f", 'stroke="#141b2c" stroke-width=".1"')}<path d="M${r2(r * 0.72)} ${r2(-r * 0.69)}A${r} ${r} 0 0 1 ${r2(r * 0.72)} ${r2(r * 0.69)}Z" fill="#d5dbe6"/>${circulo(0, 0, r * 0.68, "#b9c0cc")}${linea(-r * 0.4, 0, r * 0.4, 0, "#8a92a1", 0.1)}${linea(0, -r * 0.4, 0, r * 0.4, "#8a92a1", 0.1)}</g>${danada(p, x, y)}`; },
    npn(p, [e, b, c]) { const ang = Math.atan2(c.y - e.y, c.x - e.x) * GRADO, l = (t, x) => `<g transform="translate(${x * 0.72} -0.12) rotate(${r2(-ang)})">${texto(t, 0, 0, 0.62, CLARA, 'font-weight="600"')}</g>`; return `<g transform="translate(${b.x} ${b.y}) rotate(${r2(ang)})">${[-1, 0, 1].map((x) => circulo(x, 0, 0.22, PATA)).join("")}<path d="M-1.02 .34H1.02A1.3 1.3 0 1 0 -1.02 .34Z" fill="${p.dano ? "#3a2c26" : "#23242b"}" stroke="#0d0d12" stroke-width=".08"/>${l("E", -1)}${l("B", 0)}${l("C", 1)}</g>${danada(p, b.x, b.y - 0.4)}`; },
    ldr(p, [a, b]) { return entre(a, b, `${circulo(0, 0, 1.05, "#d9b8a0", 'stroke="#8c5f45" stroke-width=".1"')}<path d="M-.6 -.55H.6V-.2H-.6V.15H.6V.5H-.6" fill="none" stroke="#a33a2a" stroke-width=".17"/>`); },
    ceramico(p, [a, b]) { return entre(a, b, `<ellipse rx=".95" ry=".5" fill="#d98a3a" stroke="#8f5519" stroke-width=".08"/>${texto(PartesElectronica.codigoCeramico(p.o.f), 0, 0.02, 0.5, "#3a2208", 'font-weight="600"')}`); },
    // Cualquier integrado de doble fila: a caballo del canal, con la muesca del lado de la pata 1
    chip(p, q, nombre) { const n = q.length, m = n / 2, a = q[0], b = q[m - 1], c = q[n - 1], cx = (a.x + q[m].x) / 2, cy = (a.y + q[m].y) / 2, ang = Math.atan2(b.y - a.y, b.x - a.x) * GRADO, l = m; return `${q.map((h, i) => { const d = i < m ? c : a, s = i < m ? 1 : -1, ux = (a.x - c.x) / 3, uy = (a.y - c.y) / 3; return linea(h.x, h.y, h.x - ux * 0.5 * s, h.y - uy * 0.5 * s, PATA, 0.34); }).join("")}<g transform="translate(${r2(cx)} ${r2(cy)}) rotate(${r2(ang)})">${caja(-l / 2 - 0.05, -1.22, l + 0.1, 2.44, 0.12, p.dano ? "#4a3428" : "#26272e", 'stroke="#101116" stroke-width=".08"')}<path d="M${-l / 2 - 0.05} -.42a.42 .42 0 0 1 0 .84z" fill="#101116"/>${circulo(-l / 2 + 0.5, 0.78, 0.15, "#c3c9d4")}${texto(nombre, 0.15, 0, l < 5 ? 0.78 : 0.9, "#c3c9d4", 'font-weight="500"')}</g>${danada(p, cx, cy)}`; },
    ne555(p, q) { return DIBUJOS.chip(p, q, "NE555"); },
    interruptor(p, [a, c, b]) { const ang = Math.atan2(b.y - a.y, b.x - a.x) * GRADO, x = p.o.on ? -0.55 : 0.55; return `<g transform="translate(${c.x} ${c.y}) rotate(${r2(ang)})">${caja(-1.65, -0.78, 3.3, 1.56, 0.15, "#b9c0cc", 'stroke="#7d8594" stroke-width=".08"')}${caja(-1.1, -0.38, 2.2, 0.76, 0.1, "#23232e")}${caja(x - 0.5, -0.34, 1, 0.68, 0.1, p.o.on ? "#0ED1FF" : "#f1f0ea")}</g>`; },
    compuerta(p, q) { return DIBUJOS.chip(p, q, p.o.modelo); },
    uno(p, q, b) {
      const { w, h, bornes } = p.mesa, m = p.micro, viva = p.m && p.m.v > 3, luz = (x, y, c, on, t) => `${on ? `<circle cx="${x + 0.4}" cy="${y + 0.25}" r="1.1" fill="${c}" opacity=".45"/>` : ""}${caja(x, y, 0.8, 0.5, 0.1, on ? c : "#c9cdb8")}${texto(t, x - 0.9, y + 0.27, 0.7, "#dff3f1")}`, tira = (x, y, n) => caja(x - 0.55, y - 0.55, n + 0.1, 1.1, 0.1, "#1b1c22");
      const pin = p.c.patas.map((k, i) => { const [x, y] = bornes[i], t = { GND: "GND", GND2: "GND", GND3: "GND", "3V3": "3,3V", SDA: "", SCL: "" }[k] ?? k, abajo = y > 10, ancho = t.length > 2 || (abajo && t.length > 1); return `${caja(x - 0.19, y - 0.19, 0.38, 0.38, 0.05, "#4a4d5a")}<g transform="translate(${x} ${abajo ? y - 0.85 : y + 0.85})${ancho ? ` rotate(${-90})` : ""}"><text font-size=".78" fill="#fff" text-anchor="${ancho ? (abajo ? "start" : "end") : "middle"}" dominant-baseline="central" font-weight="500">${t}</text></g>${m && m.d.pwm[k] ? texto("~", x, y + 1.6, 0.9, "#fff") : ""}`; }).join("");
      return `<g transform="translate(${q.x} ${q.y})"><path d="M.6 0H25.6L26.6 1V4.6L27 5V18.4L26.6 18.8V20.4L26 21H.6A.6 .6 0 0 1 0 20.4V.6A.6 .6 0 0 1 .6 0Z" fill="#0f7d86" stroke="#0a5a61" stroke-width=".15"/>${[[5.5, 1], [6, 20], [26, 6], [26, 17]].map(([x, y]) => circulo(x, y, 0.62, "#0a4a50")).join("")}
        ${caja(-2.4, 3.6, 6.4, 4.8, 0.2, "#c3c9d4", 'stroke="#8a92a1" stroke-width=".12"')}${caja(-0.7, 16, 5.6, 3.6, 0.3, "#1b1c22")}${caja(12.6, 13.2, 14 * 0.98, 2.8, 0.15, "#26272e", 'stroke="#101116" stroke-width=".1"')}${texto("ATmega328P", 19.5, 14.6, 1, "#c3c9d4")}${caja(8.4, 9.2, 1.7, 3.6, 0.5, "#c3c9d4", 'stroke="#8a92a1" stroke-width=".1"')}${caja(1.1, 0.7, 2.4, 2.2, 0.2, "#c3c9d4")}${circulo(2.3, 1.8, 0.7, "#c8432f")}
        ${tira(7.4, 1, 10)}${tira(18, 1, 8)}${tira(11, 20, 8)}${tira(20, 20, 6)}${pin}${texto("UNO", 21.4, 7.5, 2.2, "#ffffff", 'font-weight="600" letter-spacing=".1"')}
        ${luz(12.4, 4.6, "#ffb13b", viva && m && m.pines[13].nivel === 1 && m.pines[13].modo === 1, "L")}${luz(12.4, 6, "#ffd23b", viva && m && m.serie && m.serie.libre > m.R.t - 3e4 && m.serie.libre > 0, "TX")}${luz(24.6, 9.4, "#5dff6a", viva, "ON")}${m && m.error ? texto("Programa detenido", 18.5, 10.8, 1, "#ffd9d2", 'font-weight="600"') : ""}</g>`;
    },
    cruce(p, q) {
      const { w, h } = p.mesa, s = p.s, [r, a, v, pr, pv] = [...(s.luces || "00000")].map(Number), y = (s.autos || 0) % 15, auto = (y0, c) => { const yy = y0 - 3; return yy > -3 && yy < h ? `<g transform="translate(6.4 ${r2(Math.max(0.1, Math.min(h - 3.3, yy)))})">${caja(0, 0, 2.2, 3.2, 0.5, c)}${caja(0.3, 0.7, 1.6, 0.7, 0.2, "#cfe4f5")}</g>` : ""; };
      return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.5, "#5d7a52")}${caja(4.5, 0, 6, h, 0, "#3c3e48")}${Array.from({ length: 5 }, (_, i) => caja(4.9 + i * 1.1, 7, 0.75, 2.2, 0, "#e9ebf0")).join("")}${caja(4.5, 6.3, 6, 0.25, 0, "#e9ebf0")}${auto(r2((y + 6) % 15), "#5A64BF")}
        ${circulo(1.6 + (s.peaton || 0) * 11.8, 8.1, 0.75, "#ffd08a", 'stroke="#7a4a25" stroke-width=".15"')}${caja(11.4, 1, 1.8, 4.6, 0.4, "#1b1c22")}${circulo(12.3, 1.9, 0.55, r ? "#ff3b25" : "#4a1f1a")}${circulo(12.3, 3.3, 0.55, a ? "#ffcf2e" : "#4a3e14")}${circulo(12.3, 4.7, 0.55, v ? "#4dff6a" : "#17401f")}${caja(1, 2.6, 1.8, 3.2, 0.4, "#1b1c22")}${circulo(1.9, 3.5, 0.55, pr ? "#ff3b25" : "#4a1f1a")}${circulo(1.9, 4.9, 0.55, pv ? "#4dff6a" : "#17401f")}</g>`;
    },
    rgb(p, q) { const l = p.c.luz(p), c = l.map((v) => Math.round(40 + 215 * v)), on = Math.max(...l), color = `rgb(${c})`, x = (q[0].x + q[3].x) / 2, y = (q[0].y + q[3].y) / 2; return `${on ? `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(1.6 + on * 2.6)}" fill="rgb(${l.map((v) => Math.round((v / on) * 255))})" opacity="${r2(on * 0.4)}"/>` : ""}${q.map((h) => circulo(h.x, h.y, 0.2, PATA)).join("")}${circulo(x, y, 1.12, p.dano ? "#2b2622" : on ? color : "#d9dde6", 'stroke="#00000055" stroke-width=".08"')}${on ? circulo(x, y, 0.42, "#fff", `opacity="${r2(on * 0.6)}"`) : circulo(x - 0.3, y - 0.3, 0.24, "#fff", 'opacity=".6"')}${danada(p, x, y)}`; },
    buzzer(p, [a, b]) { const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, on = p.s.f; return `${linea(a.x, a.y, b.x, b.y, PATA, 0.25)}${on ? [3, 3.8].map((r) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="none" stroke="#0ED1FF" stroke-width=".18" opacity=".6"/>`).join("") : ""}${circulo(x, y, 2.35, "#1d1e24", 'stroke="#0c0c10" stroke-width=".1"')}${circulo(x, y, 0.5, "#0a0a0d", 'stroke="#4a4d5a" stroke-width=".12"')}${texto("+", x + (a.x - x) * 0.8, y + (a.y - y) * 0.8 - 1, 1, "#c3c9d4", 'font-weight="600"')}`; },
    termo(p, q) { return DIBUJOS.npn(p, q).replace(/>E</, ">V<").replace(/>B</, ">S<").replace(/>C</, ">G<"); },
    dht22(p, q) { const x = (q[0].x + q[3].x) / 2, y = q[0].y, ang = Math.atan2(q[3].y - q[0].y, q[3].x - q[0].x) * GRADO; return `<g transform="translate(${x} ${y}) rotate(${r2(ang)})">${[-1.5, -0.5, 0.5, 1.5].map((k) => linea(k, 0, k, -0.6, PATA, 0.26)).join("")}${caja(-3, -3.4, 6, 3, 0.3, "#f3f4f1", 'stroke="#b9bcb4" stroke-width=".12"')}${Array.from({ length: 5 }, (_, i) => caja(-2.3 + i * 0.95, -2.9, 0.6, 1.9, 0.12, "#c9ccc4")).join("")}</g>`; },
    // Puntos encendidos de una pantalla, como un solo trazo. pone(x, y) dice si va encendido
    puntos(w, h, pone, tam = 0.86) { let d = ""; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (pone(x, y)) d += `M${r2(x)} ${r2(y)}h${tam}v${tam}h-${tam}z`; return d; },
    lcd(p, q) {
      const { w, h } = p.mesa, l = p.s.lcd || p.c.vacia(), viva = p.m && p.m.v > 3.5, luz = viva && l.luz, c = p.o.contraste ?? 0.5, tinta = Math.max(0, Math.min(1, (c - 0.18) / 0.25)), velo = Math.max(0, Math.min(1, (c - 0.68) / 0.25)), fondo = luz ? "#2f5fe8" : "#1b2d66", px = luz ? "#f3f7ff" : "#5f79c4"; let d = "", celdas = "";
      for (let f = 0; f < 2; f++) for (let i = 0; i < 16; i++) { const x0 = i * 6, y0 = f * 9; celdas += `M${x0} ${y0}h5v8h-5z`; if (!viva) continue; if (!l.lista) { if (!f) d += `M${x0} ${y0}h5v8h-5z`; continue; } if (!l.on) continue; const cod = p.c.filas(p)[f][i], g = cod < 8 ? l.propios[cod] : null, col = g ? null : letra(cod === 223 ? "°" : cod === 255 ? "█" : String.fromCharCode(cod)); for (let y = 0; y < 8; y++) for (let x = 0; x < 5; x++) if (g ? (g[y] >> (4 - x)) & 1 : (col[x] >> y) & 1) d += `M${r2(x0 + x)} ${y0 + y}h.88v.88h-.88z`; }
      return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.5, "#1f7a48", 'stroke="#14532f" stroke-width=".15"')}${[[1, 1], [w - 1, 1], [1, h - 1], [w - 1, h - 1]].map(([x, y]) => circulo(x, y, 0.55, "#0f3f24")).join("")}${["GND", "VCC", "SDA", "SCL"].map((t, i) => circulo(1, 4 + i, 0.28, "#c9a227") + `<text x="1.7" y="${4 + i}" font-size=".72" fill="#fff" dominant-baseline="central">${t}</text>`).join("")}
        ${caja(3.7, 1.6, 26.6, 10.8, 0.3, "#15161c")}${caja(4.9, 3, 24.2, 8, 0.2, fondo)}<g transform="translate(5.45 4.1) scale(.242 .338)"><path d="${celdas}" fill="#000" opacity="${r2(0.08 + velo * 0.5)}"/><path d="${d}" fill="${px}" opacity="${r2(tinta)}"/></g></g>`;
    },
    hcsr04(p, q) { const x = (q[0].x + q[3].x) / 2, y = q[0].y, ang = Math.atan2(q[3].y - q[0].y, q[3].x - q[0].x) * GRADO; return `<g transform="translate(${x} ${y}) rotate(${r2(ang)})">${[-1.5, -0.5, 0.5, 1.5].map((k) => linea(k, 0, k, -0.5, PATA, 0.26)).join("")}${caja(-8.8, -0.9, 17.6, 0.6, 0.1, "#1f5fae")}${[-5.1, 5.1].map((k) => `${caja(k - 3.1, -5.5, 6.2, 4.6, 0.4, "#c3c9d4", 'stroke="#7d8594" stroke-width=".12"')}${caja(k - 2.6, -5.6, 5.2, 0.9, 0.2, "#4a4d5a")}`).join("")}${texto("T", -5.1, -3, 1, "#4a4d5a")}${texto("R", 5.1, -3, 1, "#4a4d5a")}</g>`; },
    regla(p, q) {
      const { w, h } = p.mesa, x0 = 2.5, L = 30, a = (d) => x0 + (d / 450) * L, d = p.o.dist, va = p.s.va ?? -1, meta = p.s.meta || 0, ida = va >= 0 && va <= meta, xf = ida ? va : 2 * meta - va; return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.5, "#2d3040")}${Array.from({ length: 10 }, (_, i) => linea(a(i * 50), 5, a(i * 50), 5.6, "#8a92a1", 0.1) + texto(i * 50, a(i * 50), 6.3, 0.85, "#ADBAD1")).join("")}${linea(x0, 5, x0 + L, 5, "#8a92a1", 0.12)}
        ${caja(0.9, 1.2, 1.4, 3.6, 0.2, "#1f5fae")}${circulo(2.3, 2.1, 0.6, "#c3c9d4")}${circulo(2.3, 3.9, 0.6, "#c3c9d4")}${va >= 0 && xf > 4 ? `<path d="M${r2(a(xf))} 1.2q${ida ? 0.9 : -0.9} 1.8 0 3.6" fill="none" stroke="${ida ? "#0ED1FF" : "#ffcf2e"}" stroke-width=".28" stroke-linecap="round"/>` : ""}${d <= 450 ? caja(a(d), 0.9, 1.1, 4.1, 0.15, "#d98a3a", 'stroke="#8f5519" stroke-width=".1"') : ""}</g>`;
    },
    hc595(p, q) { return DIBUJOS.chip(p, q, "74HC595"); },
    // Un dígito con sus ocho segmentos; luz(i) va de 0 a 1
    digito(x, y, k, luz) { const s = { a: [0.35, 0, 2.3, 0.5], b: [2.65, 0.35, 0.5, 2.3], c: [2.65, 3.05, 0.5, 2.3], d: [0.35, 5.2, 2.3, 0.5], e: [-0.15, 3.05, 0.5, 2.3], f: [-0.15, 0.35, 0.5, 2.3], g: [0.35, 2.6, 2.3, 0.5] }; return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${k}) skewX(-6)">${Object.values(s).map(([a, b, w, h], i) => { const l = luz(i); return caja(a, b, w, h, 0.22, l > 0.02 ? `rgb(${Math.round(90 + 165 * l)},${Math.round(24 + 40 * l)},${Math.round(20 + 24 * l)})` : "#3b2422"); }).join("")}${circulo(3.75, 5.5, 0.34, luz(7) > 0.02 ? `rgb(${Math.round(90 + 165 * luz(7))},60,44)` : "#3b2422")}</g>`; },
    seg7(p, q) { const c = p.c.COMUN.length, x0 = Math.min(...q.map((h) => h.x)), x1 = Math.max(...q.map((h) => h.x)), y0 = Math.min(...q.map((h) => h.y)), y1 = Math.max(...q.map((h) => h.y)), m = p.s.medios || [], luz = (j) => (i) => (p.dano ? 0 : Math.min(1, ((m[j] || [])[i] || 0) / 0.006) ** 0.45), W = c === 1 ? 5 : 19.8, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; return `${q.map((h) => circulo(h.x, h.y, 0.2, PATA)).join("")}${caja(cx - W / 2, cy - 3.75, W, 7.5, 0.2, "#17181d", 'stroke="#000" stroke-width=".1"')}${Array.from({ length: c }, (_, j) => DIBUJOS.digito(cx - W / 2 + (W / c) * j + (c === 1 ? 0.95 : 0.95), cy - 2.75, 0.96, luz(j))).join("")}${danada(p, cx, cy)}`; },
    seg7x4(p, q) { return DIBUJOS.seg7(p, q); },
    pir(p, q) { const c = q[1], ang = Math.atan2(q[2].y - q[0].y, q[2].x - q[0].x) * GRADO, on = p.s.alto; return `<g transform="translate(${c.x} ${c.y}) rotate(${r2(ang)})">${[-1, 0, 1].map((k) => linea(k, 0, k, -0.6, PATA, 0.26)).join("")}${caja(-6.2, -9.6, 12.4, 9.2, 0.4, "#1f7a48", 'stroke="#14532f" stroke-width=".12"')}${circulo(0, -5.2, 4, "#f1f2ef", 'stroke="#c3c6bf" stroke-width=".15"')}${[1.3, 2.6].map((r) => `<circle cx="0" cy="-5.2" r="${r}" fill="none" stroke="#cfd2cb" stroke-width=".14"/>`).join("")}${Array.from({ length: 6 }, (_, i) => linea(0, -5.2, Math.cos((i * Math.PI) / 3) * 3.9, -5.2 + Math.sin((i * Math.PI) / 3) * 3.9, "#cfd2cb", 0.12)).join("")}${circulo(-5, -1.4, 0.45, on ? "#ff3b25" : "#5a1c14")}</g>`; },
    pieza(p, q, b) { const { w, h } = p.mesa, s = b.puestas.find((x) => x.tipo === "pir"), ve = s && s.s.alto, x = w / 2 + (p.o.x / 100) * 11; return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.4, "#2d3040", 'stroke="#4a4f66" stroke-width=".2"')}<path d="M${w / 2} 12.2L${w / 2 - 7.4} 1H${w / 2 + 7.4}Z" fill="${ve ? "#ff5a3c" : "#0ED1FF"}" opacity=".22"/>${caja(w / 2 - 1.2, 11.6, 2.4, 0.9, 0.2, "#f1f2ef")}${circulo(x, 5, 1.05, "#d9a273", 'stroke="#7a4a25" stroke-width=".14"')}<ellipse cx="${r2(x)}" cy="6.1" rx="1.6" ry=".8" fill="#5A64BF"/></g>`; },
    maceta(p, q) { const h = p.o.hum / 100, r = Math.round(150 - 78 * h), g = Math.round(105 - 55 * h), a = Math.round(66 - 28 * h); return `<g transform="translate(${q.x} ${q.y})">${circulo(7, 9, 5.9, "#b5562f", 'stroke="#7d3719" stroke-width=".25"')}${circulo(7, 9, 5.1, `rgb(${r},${g},${a})`)}${Array.from({ length: Math.round(h * 9) }, (_, i) => circulo(7 + Math.cos(i * 2.4) * (1.4 + (i % 4)), 9 + Math.sin(i * 2.4) * (1.4 + (i % 4)), 0.22, "#7fd1ff", 'opacity=".7"')).join("")}${[[3.2, 9.5, -40], [11, 9.2, 35], [8.4, 12.2, 80]].map(([x, y, g1]) => `<ellipse cx="${x}" cy="${y}" rx="1.9" ry=".8" fill="${h < 0.2 ? "#a09a48" : "#4f9a45"}" transform="rotate(${g1} ${x} ${y})"/>`).join("")}${caja(5, 0.3, 4, 1.5, 0.2, "#1b1c22")}${caja(5.2, 1.6, 3.6, 8.6, 0.6, p.o.resistivo ? "#8a6a3a" : "#1b1c22")}${p.o.resistivo ? caja(6.7, 3.6, 0.6, 6.8, 0, `rgb(${r},${g},${a})`) : texto("CAP", 7, 5.4, 0.9, "#c3c9d4")}${["G", "V", "A"].map((t, i) => circulo(5.5 + i * 1.5, 1, 0.3, "#c9a227") + texto(t, 5.5 + i * 1.5, 2.15, 0.7, "#fff")).join("")}</g>`; },
    oled(p, q) { const x = (q[0].x + q[3].x) / 2, y = q[0].y, ang = Math.atan2(q[3].y - q[0].y, q[3].x - q[0].x) * GRADO; return `<g transform="translate(${x} ${y}) rotate(${r2(ang)})">${caja(-5.3, -0.9, 10.6, 10.6, 0.3, "#17304f", 'stroke="#0c1c30" stroke-width=".12"')}${["GND", "VCC", "SCL", "SDA"].map((t, i) => circulo(i - 1.5, 0, 0.3, "#c9a227") + texto(t, i - 1.5, 0.75, 0.42, "#fff")).join("")}${caja(-5.1, 1.3, 10.2, 7.3, 0.15, "#07080d")}${p.s.on ? `<image href="${imagen(p)}" x="-4.6" y="1.9" width="9.2" height="4.6" style="image-rendering:pixelated"/>` : ""}</g>`; },
    matriz(p, q) {
      const { w, h } = p.mesa, n = p.o.n || 1; let on = "", off = ""; for (let x = 0; x < 8 * n; x++) for (let y = 0; y < 8; y++) { const t = `M${r2(3.55 + (x >> 3) * 12.6 + (x & 7) * 1.5)} ${r2(1.75 + y * 1.5)}h0`; if (p.s.mod && p.c.punto(p, x, y)) on += t; else off += t; } const br = p.s.mod ? 0.55 + 0.45 * (p.s.mod[0].brillo / 15) : 1;
      return `<g transform="translate(${q.x} ${q.y})">${caja(0, 0, w, h, 0.4, "#1f3f8a", 'stroke="#132858" stroke-width=".15"')}${["VCC", "GND", "DIN", "CS", "CLK"].map((t, i) => circulo(1, 5 + i, 0.28, "#c9a227") + `<text x="1" y="${4.42 + i}" font-size=".5" fill="#fff" text-anchor="middle">${t}</text>`).join("")}${Array.from({ length: n }, (_, i) => caja(2.6 + i * 12.6, 0.8, 12.4, 12.4, 0.2, "#101116")).join("")}<path d="${off}" stroke="#3a1a18" stroke-width="1.15" stroke-linecap="round"/><path d="${on}" stroke="#ff4630" stroke-width="1.2" stroke-linecap="round" opacity="${r2(br)}"/></g>`;
    },
  };

  const ESTADO = {
    fuente: (p) => `${p.s.corte}${p.o.apagada}${p.o.volt}`,
    led: (p) => Math.round(p.c.brillo(p) * 24),
    potenciometro: (p) => Math.round(p.o.pos * 100),
    pulsador: (p) => Boolean(p.o.apretado),
    sonda: (p) => p.s.lee,
    interruptor: (p) => Boolean(p.o.on),
    uno: (p) => { const m = p.micro, q = m.pines[13]; return `${p.m && p.m.v > 3}${q.nivel && q.modo === 1}${m.serie && m.serie.libre > 0 && m.serie.libre > m.R.t - 3e4}${Boolean(m.error)}`; },
    cruce: (p) => `${p.s.luces}${Math.round((p.s.autos || 0) * 5)}|${Math.round((p.s.peaton || 0) * 60)}`,
    rgb: (p) => p.c.luz(p).map((v) => Math.round(v * 24)).join(),
    buzzer: (p) => Boolean(p.s.f),
    lcd: (p) => `${p.s.lcd && p.s.lcd.version}|${p.s.lcd && p.s.lcd.lista}|${p.m && p.m.v > 3.5}|${p.o.contraste}`,
    regla: (p) => `${p.o.dist}|${Math.round((p.s.va ?? -1) / 6)}`,
    hc595: () => "",
    seg7: (p) => (p.s.medios || []).map((l) => l.map((i) => Math.round(Math.min(1, i / 0.006) ** 0.45 * 12)).join(",")).join("|"),
    seg7x4: (p) => ESTADO.seg7(p),
    pir: (p) => Boolean(p.s.alto),
    pieza: (p, b) => { const s = b && b.puestas.find((x) => x.tipo === "pir"); return `${p.o.x}|${s && s.s.alto}`; },
    maceta: (p) => `${p.o.hum}|${p.o.resistivo}`,
    oled: (p) => `${p.s.version}|${p.m && p.m.v > 2.8}`,
    matriz: (p) => `${p.s.version}|${p.m && p.m.v > 3.8}`,
  };
  // Defs compartidos: el resplandor de cada color
  const DEFS = Object.entries(LEDS).map(([n, [, , c]]) => `<radialGradient id="halo-${n}"><stop offset="0" stop-color="${c}" stop-opacity=".85"/><stop offset=".45" stop-color="${c}" stop-opacity=".32"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("");

  function placa(P) {
    const { ancho: w, alto: h, columnas } = P, hoyos = [...P.agujeros.values()].map(({ x, y }) => `M${r2(x - 0.17)} ${r2(y - 0.17)}h.34v.34h-.34z`).join(""), t = (s, x, y, c = "#8a8f98") => texto(s, x, y, 0.72, c), numeros = Array.from({ length: columnas }, (_, i) => i + 1).filter((c) => c === 1 || c % 5 === 0);
    const riel = (y, c) => linea(1.4, y, w - 1.4, y, c, 0.1);
    return `${caja(-0.6, -1.3, w + 1.2, h + 2.6, 0.5, "#f1f0ea", 'stroke="#c9c8c0" stroke-width=".12"')}${caja(-0.6, 8, w + 1.2, 1, 0, "#dcdbd3")}
      ${riel(-0.72, "#ED4329")}${riel(1.72, "#4a68c8")}${riel(15.28, "#ED4329")}${riel(17.72, "#4a68c8")}
      ${numeros.map((c) => t(c, c, 2.28) + t(c, c, 14.72)).join("")}${Object.entries({ j: 3, i: 4, h: 5, g: 6, f: 7, e: 10, d: 11, c: 12, b: 13, a: 14 }).map(([f, y]) => t(f, 0.05, y) + t(f, w - 0.05, y)).join("")}
      ${[[0, "+", "#ED4329"], [1, "−", "#4a68c8"], [16, "+", "#ED4329"], [17, "−", "#4a68c8"]].map(([y, s, c]) => t(s, 0.35, y, c) + t(s, w - 0.35, y, c)).join("")}<path d="${hoyos}" fill="#3b3d45"/>`;
  }
  // Penumbra sobre la placa cuando el proyecto maneja la luz ambiente: 0 a pleno sol, cerca de 0,6 de noche
  const penumbra = (lux) => r2(Math.max(0, Math.min(0.62, 0.62 - 0.21 * Math.log10(Math.max(1, lux)))));
  // Las uniones internas, como si la placa fuera transparente
  function uniones(P) { const m = new Map(); P.agujeros.forEach((h) => { const q = m.get(h.tira); if (!q) m.set(h.tira, [h, h]); else { if (h.x < q[0].x || h.y < q[0].y) q[0] = h; if (h.x > q[1].x || h.y > q[1].y) q[1] = h; } }); return [...m].map(([t, [a, b]]) => linea(a.x, a.y, b.x, b.y, t[1] === "+" ? "#ED4329" : t[1] === "-" ? "#4a68c8" : "#CEB143", 0.62)).join(""); }

  // Cable: recto si va derecho; si no, con una curva suave
  function trazoCable(a, b, k = 0) {
    const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy); if ((Math.abs(dx) < 0.2 || Math.abs(dy) < 0.2) && l < 12) return `M${r2(a.x)} ${r2(a.y)}L${r2(b.x)} ${r2(b.y)}`;
    const lado = k % 2 ? -1 : 1, f = Math.min(1.5, l * 0.08) * lado * (1 + (k % 3) * 0.25), nx = (-dy / l) * f, ny = (dx / l) * f; return `M${r2(a.x)} ${r2(a.y)}C${r2(a.x + dx * 0.25 + nx)} ${r2(a.y + dy * 0.25 + ny)} ${r2(a.x + dx * 0.75 + nx)} ${r2(a.y + dy * 0.75 + ny)} ${r2(b.x)} ${r2(b.y)}`;
  }

  return { DIBUJOS, ESTADO, DEFS, placa, uniones, penumbra, trazoCable, caja, circulo, texto, linea, entre, danada, PATA, TINTA, CLARA };
})();
