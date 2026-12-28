/* Instrumentos del laboratorio de electrónica: osciloscopio y graficador, en un lienzo con ejes, leyenda, lectura al pasar
   el dedo o el mouse, y la misma información como tabla. Las series llevan siempre su nombre: el color no va solo.

   Un gráfico es { x: {t, u, min, max}, y: {...}, series: [{ t, pts: [[x, y], ...] }], marcas: [{ x o y, t }], punto: [x, y] }.
   Con carriles: true cada serie va en su propia franja, con la misma escala. */
const InstrumentosElectronica = (() => {
  "use strict";
  // Tonos comprobados contra el fondo de cada tema, también para daltonismo
  const TEMA = { night: { fondo: "#23232e", tinta: "#EAEEF4", suave: "#ADBAD1", reja: "#ffffff1c", eje: "#ffffff40", series: ["#3987e5", "#d95926", "#199e70", "#c98500"] }, day: { fondo: "#ffffff", tinta: "#303030", suave: "#63627C", reja: "#30303018", eje: "#30303050", series: ["#5A64BF", "#c2410c", "#0e8f6e", "#a16207"] } };
  const num = (v, d = 2) => v.toLocaleString("es-CL", { maximumFractionDigits: d }), PASOS = [1, 2, 2.5, 5, 10];
  function divisiones(min, max, cuantas) { const r = (max - min) / Math.max(1, cuantas), b = 10 ** Math.floor(Math.log10(r)), p = PASOS.find((q) => q * b >= r * 0.999) * b, l = []; for (let v = Math.ceil(min / p - 1e-9) * p; v <= max + p * 1e-6; v += p) l.push(Math.abs(v) < p * 1e-6 ? 0 : v); return { l, d: Math.max(0, -Math.floor(Math.log10(p) + 1e-9) + (p / 10 ** Math.floor(Math.log10(p) + 1e-9) === 2.5 ? 1 : 0)) }; }

  function crear(caja, titulo) {
    const h = document.createElement("h3"), leyenda = document.createElement("ul"), lienzo = document.createElement("canvas"), dato = document.createElement("p"), detalle = document.createElement("details"), g = lienzo.getContext("2d"); h.textContent = titulo; leyenda.className = "leyenda"; dato.className = "dato"; lienzo.tabIndex = 0; lienzo.setAttribute("role", "img"); detalle.innerHTML = "<summary>Ver como tabla</summary><div class=\"tabla\"></div>"; caja.append(h, leyenda, lienzo, dato, detalle);
    let G = null, mira = null, W = 0, H = 0, M = { l: 46, r: 14, t: 12, b: 34 };
    const X = (v) => M.l + ((v - G.x.min) / (G.x.max - G.x.min)) * (W - M.l - M.r), alto = () => H - M.t - M.b, franja = (i) => { const n = G.carriles ? G.series.length : 1, f = alto() / n, k = G.carriles ? i : 0; return [M.t + f * k + (G.carriles ? 5 : 0), M.t + f * (k + 1) - (G.carriles ? 5 : 0)]; }, Y = (v, i = 0) => { const [a, b] = franja(i); return b - ((v - G.y.min) / (G.y.max - G.y.min)) * (b - a); };
    // Valor de una serie en x, por interpolación entre sus dos puntos vecinos
    function valor(s, x) { const p = s.pts; if (!p.length || x < p[0][0] - 1e-9 || x > p[p.length - 1][0] + 1e-9) return null; let a = 0, b = p.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (p[m][0] <= x) a = m; else b = m; } const d = p[b][0] - p[a][0]; return d ? p[a][1] + ((p[b][1] - p[a][1]) * (x - p[a][0])) / d : p[b][1]; }
    function pintar() {
      if (!G) return; const k = Math.min(devicePixelRatio || 1, 2), C = TEMA[document.documentElement.getAttribute("data-theme") === "day" ? "day" : "night"]; W = lienzo.clientWidth; H = lienzo.clientHeight; if (!W) return; if (lienzo.width !== Math.round(W * k) || lienzo.height !== Math.round(H * k)) { lienzo.width = Math.round(W * k); lienzo.height = Math.round(H * k); }
      g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = C.fondo; g.fillRect(0, 0, W, H); g.font = '12px "IBM Plex Sans", system-ui, sans-serif'; g.lineWidth = 1; const n = G.carriles ? G.series.length : 1;
      const dx = divisiones(G.x.min, G.x.max, W / 90); g.textAlign = "center"; g.textBaseline = "top"; dx.l.forEach((v) => { const x = X(v); g.strokeStyle = C.reja; g.beginPath(); g.moveTo(x, M.t); g.lineTo(x, H - M.b); g.stroke(); g.fillStyle = C.suave; g.fillText(num(v, dx.d), x, H - M.b + 5); });
      g.textBaseline = "alphabetic"; g.textAlign = "right"; g.fillStyle = C.suave; g.fillText(`${G.x.t}${G.x.u ? ` (${G.x.u})` : ""}`, W - M.r, H - 4); for (let i = 0; i < n; i++) { const [a, b] = franja(i), dy = divisiones(G.y.min, G.y.max, (b - a) / (G.carriles ? 28 : 34)); g.textBaseline = "middle"; dy.l.forEach((v) => { const y = Y(v, i); g.strokeStyle = v === 0 ? C.eje : C.reja; g.beginPath(); g.moveTo(M.l, y); g.lineTo(W - M.r, y); g.stroke(); g.fillStyle = C.suave; g.fillText(num(v, dy.d), M.l - 7, y); }); }
      (G.marcas || []).forEach((m) => { g.strokeStyle = C.suave; g.setLineDash([4, 4]); g.beginPath(); if (m.y !== undefined) { const y = Y(m.y, m.carril || 0); g.moveTo(M.l, y); g.lineTo(W - M.r, y); } else { const x = X(m.x); if (x < M.l || x > W - M.r) { g.setLineDash([]); return; } g.moveTo(x, M.t); g.lineTo(x, H - M.b); } g.stroke(); g.setLineDash([]); g.fillStyle = C.tinta; g.textAlign = m.y !== undefined ? "right" : "left"; g.textBaseline = "bottom"; if (m.y !== undefined) g.fillText(m.t, W - M.r - 4, Y(m.y, m.carril || 0) - 2); else { g.textBaseline = "top"; g.fillText(m.t, X(m.x) + 4, M.t + 2); } });
      g.save(); g.beginPath(); g.rect(M.l, M.t - 4, W - M.l - M.r + 4, H - M.t - M.b + 8); g.clip(); g.lineJoin = "round"; g.lineWidth = 2;
      G.series.forEach((s, i) => {
        g.strokeStyle = C.series[i % 4]; g.setLineDash(s.guiones || []); g.beginPath(); const p = s.pts, denso = p.length > (W - M.l) * 3; let primero = true, col = null, mn = 0, mx = 0; const pon = (x, y) => { if (primero) { g.moveTo(x, y); primero = false; } else g.lineTo(x, y); };
        for (let j = 0; j < p.length; j++) { if (p[j][1] === null) { primero = true; continue; } const x = X(p[j][0]), y = Y(p[j][1], i); if (!denso) { pon(x, y); continue; } const q = Math.round(x); if (q !== col) { if (col !== null) { pon(col, mn); pon(col, mx); } col = q; mn = mx = y; } else { mn = Math.min(mn, y); mx = Math.max(mx, y); } } if (denso && col !== null) { pon(col, mn); pon(col, mx); } g.stroke(); g.setLineDash([]);
      });
      if (G.punto && G.punto[1] !== null) { const x = X(G.punto[0]), y = Y(G.punto[1]); g.fillStyle = C.fondo; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.fillStyle = C.tinta; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.restore();
      if (mira !== null) { const x = Math.max(G.x.min, Math.min(G.x.max, mira)), px = X(x); g.strokeStyle = C.eje; g.lineWidth = 1; g.beginPath(); g.moveTo(px, M.t); g.lineTo(px, H - M.b); g.stroke(); G.series.forEach((s, i) => { const v = valor(s, x); if (v === null) return; g.fillStyle = C.fondo; g.beginPath(); g.arc(px, Y(v, i), 6, 0, 7); g.fill(); g.fillStyle = C.series[i % 4]; g.beginPath(); g.arc(px, Y(v, i), 4, 0, 7); g.fill(); }); leer(x); } else leer(null);
      const l = G.series.length > 1 || G.carriles ? G.series.map((s, i) => `<li><i style="background:${C.series[i % 4]}"></i>${s.t}</li>`).join("") : ""; if (leyenda._t !== l) { leyenda._t = l; leyenda.innerHTML = l; } if (detalle.open) tabla();
    }
    function leer(x) { const t = x === null ? G.pie || "" : `${G.x.t} ${num(x, 3)}${G.x.u ? ` ${G.x.u}` : ""}: ${G.series.map((s) => { const v = valor(s, x); return v === null ? null : `${s.t.toLowerCase()} ${num(v)} ${G.y.u || ""}`; }).filter(Boolean).join(", ")}`; if (dato.textContent !== t) dato.textContent = t; }
    function tabla() { const f = Array.from({ length: 11 }, (_, i) => G.x.min + ((G.x.max - G.x.min) * i) / 10), t = `<table><thead><tr><th>${G.x.t}${G.x.u ? ` (${G.x.u})` : ""}</th>${G.series.map((s) => `<th>${s.t} (${G.y.u || ""})</th>`).join("")}</tr></thead><tbody>${f.map((x) => `<tr><td>${num(x, 3)}</td>${G.series.map((s) => { const v = valor(s, x); return `<td>${v === null ? "—" : num(v)}</td>`; }).join("")}</tr>`).join("")}</tbody></table>`, d = detalle.querySelector("div"); if (d._t !== t) { d._t = t; d.innerHTML = t; } }
    const apuntar = (e) => { if (!G) return; const r = lienzo.getBoundingClientRect(); mira = G.x.min + ((e.clientX - r.left - M.l) / (W - M.l - M.r)) * (G.x.max - G.x.min); pintar(); }; lienzo.addEventListener("pointermove", apuntar); lienzo.addEventListener("pointerdown", apuntar); lienzo.addEventListener("pointerleave", () => { mira = null; pintar(); });
    lienzo.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !G) return; e.preventDefault(); mira = (mira === null ? (G.x.min + G.x.max) / 2 : mira) + (d * (G.x.max - G.x.min)) / 50; pintar(); }); lienzo.addEventListener("blur", () => { mira = null; pintar(); }); detalle.addEventListener("toggle", pintar);
    return { mostrar(q) { G = q; lienzo.setAttribute("aria-label", `${titulo}. ${q.series.map((s) => s.t).join(", ")}`); pintar(); }, pintar };
  }

  // Osciloscopio: lee lo que el banco fue anotando en b.ondas. Con disparo, la onda queda quieta en pantalla
  function osciloscopio(caja, proyecto) {
    const o = proyecto.onda, gr = crear(caja, o.titulo || "Osciloscopio"), mandos = document.createElement("div"); let ventana = o.ventana, quieto = null; mandos.className = "mandos-onda"; const boton = (t, f, etiqueta) => { const q = document.createElement("button"); q.type = "button"; q.className = "button secondary"; q.textContent = t; if (etiqueta) q.setAttribute("aria-label", etiqueta); q.addEventListener("click", () => f(q)); mandos.append(q); return q; };
    boton("Menos tiempo", () => { ventana = Math.max(o.ventana / 32, ventana / 2); }); boton("Más tiempo", () => { ventana = Math.min(o.ventana * 4, ventana * 2); }); boton("Pausar", (q) => { quieto = quieto ? null : "ya"; q.textContent = quieto ? "Seguir" : "Pausar"; }); caja.querySelector("canvas").after(mandos);
    const unidad = () => (ventana < 2e-3 ? [1e6, "µs"] : ventana < 1 ? [1e3, "ms"] : [1, "s"]);
    return { pintar: gr.pintar, latir(b) {
      if (quieto === "ya" || b.ondas.length !== o.canales.length) return; const [k, u] = unidad(); let fin = b.t; const c0 = b.ondas[o.disparo ? o.disparo.canal || 0 : 0];
      if (o.disparo && c0.length > 2) { const n = o.disparo.nivel, atras = ventana * (o.disparo.antes || 0.1); for (let i = c0.length - 1; i > 0; i--) if (c0[i][1] >= n && c0[i - 1][1] < n && c0[i][0] + ventana - atras <= b.t) { fin = c0[i][0] + ventana - atras; break; } } const ini = fin - ventana;
      const series = o.canales.map((c, i) => { const p = b.ondas[i]; let a = 0, z = p.length - 1; while (z - a > 1) { const m = (a + z) >> 1; if (p[m][0] < ini) a = m; else z = m; } const l = []; for (let j = a; j < p.length && p[j][0] <= fin + 1e-9; j++) l.push([(p[j][0] - ini) * k, p[j][1]]); if (l.length > 1 && l[0][0] < 0 && l[1][0] > 0 && l[0][1] !== null) { l[0] = [0, l[0][1] + ((l[1][1] - l[0][1]) * -l[0][0]) / (l[1][0] - l[0][0])]; } return { t: c.t, pts: l }; });
      gr.mostrar({ x: { t: "Tiempo", u, min: 0, max: ventana * k }, y: { t: "", u: o.u || "V", min: o.rango[0], max: o.rango[1] }, series, carriles: o.carriles, marcas: o.marcas, pie: o.pie ? o.pie(b) : "" });
    } };
  }

  return { crear, osciloscopio, TEMA };
})();
