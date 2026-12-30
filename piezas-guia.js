/* Equipos del simulador de la guía en 3D: cada tipo de equipos-guia.js con su cuerpo, su carátula y lo que se mueve o se enciende.
   También trae las ayudas de geometría que usan las maquetas. El frente mira a z; 1 unidad = 10 mm, más o menos. */
const PiezasGuia = (() => {
  "use strict";
  const V = (x, y, z) => new THREE.Vector3(x, y, z), num = EquiposGuia.num, clamp = EquiposGuia.clamp;

  /* ---------- Ayudas ---------- */
  const mats = new Map(), geos = new Map(), GRIS = "#8d97a8";
  // Material por color: plástico si no se dice otra cosa. metal y rugosidad entre 0 y 1
  function M(color, metal = 0, rug = 0.55, extra) {
    if (color && color.isMaterial) return color;
    const k = `${color}|${metal}|${rug}`; if (extra) return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rug, ...extra });
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rug })); return mats.get(k);
  }
  const geo = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
  function malla(g, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(g, M(m)); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
  const grupo = (...h) => { const g = new THREE.Group(); h.flat().forEach((q) => g.add(q)); return g; };
  const caja = (w, h, d, m, x, y, z) => malla(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), m, x, y, z);
  function cil(r1, r2, h, m, x, y, z, eje = "y", seg = 28) { const o = malla(geo(`c${r1},${r2},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r2, h, seg)), m, x, y, z); if (eje === "z") o.rotation.x = Math.PI / 2; if (eje === "x") o.rotation.z = Math.PI / 2; return o; }
  function esf(r, m, x, y, z, ex = 1, ey = 1, ez = 1) { const o = malla(geo(`s${r}`, () => new THREE.SphereGeometry(r, 28, 18)), m, x, y, z); o.scale.set(ex, ey, ez); return o; }
  function tubo(pts, r, m, cerrado = false, seg = 8) { const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), cerrado, "catmullrom", 0.5); return malla(new THREE.TubeGeometry(c, Math.max(8, pts.length * 8), r, seg, cerrado), m); }
  function aro(R, r, m, x = 0, y = 0, z = 0, eje = "z", arco = 1) {
    const g = geo(`a${R},${r},${arco}`, () => { const n = 40, pts = Array.from({ length: arco === 1 ? n : n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2 * arco; return V(Math.cos(a) * R, Math.sin(a) * R, 0); }); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, arco === 1), 56, r, 8, arco === 1); });
    const o = malla(g, m, x, y, z); if (eje === "y") o.rotation.x = Math.PI / 2; if (eje === "x") o.rotation.y = Math.PI / 2; return o;
  }
  // Contorno dibujado en (x, y) y extruido en z
  function perfil(pts, d, m, x = 0, y = 0, z = 0, bisel = 0) { const s = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); return malla(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bisel > 0, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2, curveSegments: 12 }), m, x, y, z); }
  function redondo(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
  // Caja de cantos suaves, de z0 a z1
  function placa(w, h, z0, z1, m, r = 0.3, x = 0, y = 0) { const b = Math.min(0.1, (z1 - z0) / 4); return malla(geo(`p${w},${h},${z1 - z0},${r}`, () => new THREE.ExtrudeGeometry(redondo(w - 2 * b, h - 2 * b, r), { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 6 })), m, x, y, z0 + b); }
  // Superficie pintada con un lienzo; pintar(g) trabaja en unidades, con el origen al centro y la y hacia abajo
  function lamina(w, h, pintar, k = 48, extra) {
    const c = document.createElement("canvas"); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, ...extra })); o.userData.suelta = true;
    o.pintar = (...a) => { g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); g.clearRect(-w / 2, -h / 2, w, h); g.textAlign = "center"; g.textBaseline = "middle"; o.userData.ultimo = a; pintar(g, ...a); t.needsUpdate = true; }; o.pintar(); return o;
  }
  const letra = (g, t, x, y, s, color = "#1b2233", peso = 600) => { g.font = `${peso} ${s}px "IBM Plex Sans", system-ui, sans-serif`; g.fillStyle = color; g.fillText(t, x, y); };
  // Texto en varias líneas que se achica hasta caber
  function parrafo(g, t, x, y, w, h, s, color, peso = 600) {
    for (; s > 0.3; s -= 0.04) {
      g.font = `${peso} ${s}px "IBM Plex Sans", system-ui, sans-serif`; const l = [""]; t.split(" ").forEach((p) => { const u = l[l.length - 1], q = u ? `${u} ${p}` : p; if (g.measureText(q).width > w && u) l.push(p); else l[l.length - 1] = q; });
      if (l.length * s * 1.16 <= h && l.every((q) => g.measureText(q).width <= w * 1.02)) { l.forEach((q, i) => letra(g, q, x, y + (i - (l.length - 1) / 2) * s * 1.16, s, color, peso)); return; }
    }
  }
  // Mancha de luz que se suma a lo que hay detrás
  let mancha = null;
  function brillo(color, r) {
    if (!mancha) { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), q = g.createRadialGradient(64, 64, 2, 64, 64, 63); q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(0.25, "rgba(255,255,255,.45)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); mancha = new THREE.CanvasTexture(c); }
    const o = new THREE.Mesh(geo(`brillo${r}`, () => new THREE.PlaneGeometry(r * 2, r * 2)), new THREE.MeshBasicMaterial({ map: mancha, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 })); o.renderOrder = 5; o.userData.suelta = true; o.userData.mira = true; o.nivel = (v) => { o.material.opacity = v; o.visible = v > 0.01; }; o.nivel(0); return o;
  }
  // Pieza que se enciende: color apagado y color encendido
  function lampara(g, apagado, encendido, x, y, z, fuerza = 1.6) { const m = new THREE.MeshStandardMaterial({ color: apagado, emissive: encendido, emissiveIntensity: 0, roughness: 0.35 }), o = malla(g, m, x, y, z); o.nivel = (v) => { m.emissiveIntensity = v * fuerza; }; return o; }
  const led = (x, y, z, c = "#7dff5a", r = 0.17) => lampara(geo(`led${r}`, () => new THREE.SphereGeometry(r, 14, 10)), "#2b3038", c, x, y, z, 2.2);

  const K = { V, M, malla, grupo, caja, cil, esf, tubo, aro, perfil, placa, lamina, letra, parrafo, brillo, lampara, led, clamp, num };

  /* ---------- Símbolos de las cajas de campo ---------- */
  const ICONOS = {
    luz(g) { g.beginPath(); g.arc(0, -0.1, 0.5, Math.PI * 0.8, Math.PI * 2.2); g.lineTo(0.25, 0.65); g.lineTo(-0.25, 0.65); g.closePath(); g.stroke(); }, motor(g) { g.beginPath(); g.arc(0, 0, 0.65, 0, 7); g.stroke(); letra(g, "M", 0, 0.04, 0.8, g.strokeStyle, 700); },
    aire(g) { [-0.4, 0, 0.4].forEach((y, i) => { g.beginPath(); g.moveTo(-0.7, y); g.bezierCurveTo(-0.2, y - 0.3, 0.2, y + 0.3, 0.7 - i * 0.15, y); g.stroke(); }); }, llave(g) { g.beginPath(); g.arc(-0.35, 0, 0.32, 0, 7); g.moveTo(-0.03, 0); g.lineTo(0.75, 0); g.lineTo(0.75, 0.3); g.moveTo(0.45, 0); g.lineTo(0.45, 0.25); g.stroke(); },
    sonido(g) { g.beginPath(); g.moveTo(-0.7, -0.22); g.lineTo(-0.35, -0.22); g.lineTo(0, -0.6); g.lineTo(0, 0.6); g.lineTo(-0.35, 0.22); g.lineTo(-0.7, 0.22); g.closePath(); g.stroke(); [0.3, 0.6].forEach((r) => { g.beginPath(); g.arc(0.05, 0, r, -0.8, 0.8); g.stroke(); }); }, frio(g) { for (let a = 0; a < 3; a++) { g.save(); g.rotate((a * Math.PI) / 3); g.beginPath(); g.moveTo(0, -0.7); g.lineTo(0, 0.7); g.moveTo(-0.18, -0.6); g.lineTo(0, -0.42); g.lineTo(0.18, -0.6); g.moveTo(-0.18, 0.6); g.lineTo(0, 0.42); g.lineTo(0.18, 0.6); g.stroke(); g.restore(); } },
    red(g) { [0.2, 0.45, 0.7].forEach((r) => { g.beginPath(); g.arc(0, 0.4, r * 1.2, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }); g.beginPath(); g.arc(0, 0.42, 0.08, 0, 7); g.fill(); }, auto(g) { g.beginPath(); g.moveTo(-0.8, 0.3); g.lineTo(-0.8, 0); g.lineTo(-0.4, -0.05); g.lineTo(-0.2, -0.4); g.lineTo(0.35, -0.4); g.lineTo(0.55, -0.02); g.lineTo(0.8, 0.05); g.lineTo(0.8, 0.3); g.closePath(); g.stroke(); [-0.42, 0.45].forEach((x) => { g.beginPath(); g.arc(x, 0.32, 0.18, 0, 7); g.fill(); }); },
    calor(g) { [-0.4, 0, 0.4].forEach((x) => { g.beginPath(); g.moveTo(x, 0.6); g.bezierCurveTo(x - 0.35, 0.2, x + 0.35, -0.2, x, -0.6); g.stroke(); }); }, alarma(g) { g.beginPath(); g.moveTo(-0.6, 0.45); g.quadraticCurveTo(-0.4, 0.2, -0.4, -0.1); g.arc(0, -0.1, 0.4, Math.PI, 0); g.quadraticCurveTo(0.4, 0.2, 0.6, 0.45); g.closePath(); g.moveTo(-0.15, 0.62); g.lineTo(0.15, 0.62); g.stroke(); },
    agua(g) { g.beginPath(); g.moveTo(0, -0.7); g.bezierCurveTo(0.5, -0.05, 0.5, 0.6, 0, 0.6); g.bezierCurveTo(-0.5, 0.6, -0.5, -0.05, 0, -0.7); g.stroke(); },
  };

  /* ---------- Cuerpos ----------
     Cada uno recibe el grupo G, el equipo q y devuelve { z: altura de los bornes, c: altura de la carátula, pinta(g, d), mueve(d, s, dt), firma(d) } */
  const COLORES = ["#111", "#7a4a21", "#c62828", "#ef7d17", "#f2c51d", "#2f8f3a", "#2457b5", "#7b3fa0", "#8a8f98", "#f4f4f4"];
  const pantalla = (g, x, y, w, h, t, color = "#0a1f16", tinta = "#8dffb0", s = 0.8) => { g.fillStyle = color; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 0.14); g.fill(); if (t) parrafo(g, t, x, y + 0.03, w - 0.3, h - 0.1, s, tinta, 600); };
  const din = (G, q, color, z = 3) => { G.add(placa(q.w, q.h, 0.1, z - 0.7, color, 0.16), placa(q.w, q.h * 0.56, z - 0.9, z, color, 0.14)); return { z: z - 0.62, c: z + 0.02 }; };

  const T = {
    bateria(G, q) {
      G.add(placa(q.w, q.h, 0, 3.4, "#23262e", 0.35), placa(q.w - 0.1, 1.5, 0.2, 3.62, "#14161b", 0.2, 0, q.h / 2 - 0.76)); for (let i = 0; i < 6; i++) G.add(cil(0.2, 0.2, 0.14, "#3a3f4a", -1.4 + i * 0.56, 1.2, 3.62, "z", 12));
      return { z: 3.75, c: 3.45, poste: true, pinta(g, d) { g.fillStyle = "#e9eef5"; g.fillRect(-q.w / 2 + 0.35, -0.55, q.w - 0.7, 2.5); g.fillStyle = "#c9302a"; g.fillRect(-q.w / 2 + 0.35, -0.55, q.w - 0.7, 0.34); parrafo(g, q.nombre, 0, 0.5, q.w - 1.2, 1.3, 0.62); if (d.o.cap) { g.fillStyle = "#c4ccd8"; g.fillRect(-2.4, 1.42, 4.8, 0.3); g.fillStyle = d.soc > 0.5 ? "#3E9B4F" : d.soc > 0.25 ? "#CEB143" : "#ED4329"; g.fillRect(-2.4, 1.42, 4.8 * d.soc, 0.3); } }, firma: (d) => Math.round((d.soc || 0) * 100) };
    },
    fuente(G, q) {
      const p = din(G, q, "#c9d0da", 3.4), l = led(q.w / 2 - 0.7, 0.9, 3.44); G.add(l); for (let i = 0; i < 6; i++) G.add(caja(q.w - 1.8, 0.1, 0.05, "#7d8796", -0.3, 1.35 - i * 0.24, 3.4));
      return { ...p, pinta(g, d) { parrafo(g, q.nombre, 0, 0.55, q.w - 0.8, 1.2, 0.62); }, mueve(d, s) { l.nivel(s.energia && d.vivo !== false ? 1 : 0); } };
    },
    red(G, q) {
      G.add(placa(q.w, q.h, 0, 1.5, "#f2f4f7", 0.35), placa(3.4, 1.7, 1.4, 1.8, "#dfe4eb", 0.5, 0, 1.25)); [-0.95, 0, 0.95].forEach((x) => G.add(cil(0.24, 0.24, 0.1, "#20242c", x, 1.25, 1.8, "z", 16)));
      return { z: 1.75, c: 1.55, pinta(g) { parrafo(g, q.nombre.split(",")[0], 0, 0.22, q.w - 0.6, 0.8, 0.58); } };
    },
    panel(G, q) {
      G.add(placa(q.w, q.h, 0.3, 0.9, M("#c6ccd6", 0.7, 0.35), 0.1)); const cel = lamina(q.w - 0.4, q.h - 0.4, (g) => { const w = q.w - 0.4, h = q.h - 0.4; g.fillStyle = "#0c1a3d"; g.fillRect(-w / 2, -h / 2, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const a = w / 4, b = h / 6, x = -w / 2 + i * a + 0.05, y = -h / 2 + j * b + 0.05, gr = g.createLinearGradient(x, y, x + a, y + b); gr.addColorStop(0, "#1f3f86"); gr.addColorStop(1, "#122a60"); g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, a - 0.1, b - 0.1, 0.1); g.fill(); g.fillStyle = "rgba(210,225,255,.5)"; [0.3, 0.7].forEach((k) => g.fillRect(x + (a - 0.1) * k, y, 0.025, b - 0.1)); } }, 40, { roughness: 0.18, metalness: 0.25 }); cel.position.z = 0.93; G.add(cel);
      const nieve = caja(q.w - 0.3, q.h - 0.3, 0.5, "#f7fbff", 0, 0, 1.1), sombra = new THREE.Mesh(new THREE.PlaneGeometry(q.w - 0.3, q.h - 0.3), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0 })); sombra.position.z = 0.97; sombra.userData.suelta = true; G.add(nieve, sombra);
      return { z: 1.1, c: 1.0, pinta(g, d) { g.fillStyle = "rgba(233,238,245,.94)"; g.beginPath(); g.roundRect(-q.w / 2 + 0.4, -0.55, q.w - 0.8, 1.3, 0.15); g.fill(); parrafo(g, d.cant ? `${d.cant} × 450 W` : q.nombre, 0, 0.12, q.w - 1, 1.1, 0.6); }, mueve(d, s) { const n = (s.m.nie || 0) / 100; nieve.visible = n > 0.01; nieve.scale.y = Math.max(0.01, n); nieve.position.y = (-(q.h - 0.3) * (1 - n)) / 2; sombra.material.opacity = (d.sombra || 0) * 0.7; }, firma: (d) => d.cant || 0 };
    },
    fusible(G, q) {
      G.add(placa(q.w, q.h, 0, 0.8, "#2a2f39", 0.2)); const v = malla(new THREE.CylinderGeometry(0.62, 0.62, 1.9, 24), M("#dff1ff", 0, 0.08, { transparent: true, opacity: 0.42 }), 0, 0, 1.6), hilo = tubo([[0, -0.9, 1.6], [0.12, -0.3, 1.6], [-0.12, 0.3, 1.6], [0, 0.9, 1.6]], 0.07, M("#d9dde4", 0.9, 0.3)), tizne = cil(0.5, 0.5, 1.3, "#16110d", 0, 0, 1.6); G.add(v, hilo, tizne, cil(0.68, 0.68, 0.4, M("#c9a45c", 0.9, 0.3), 0, 1.05, 1.6), cil(0.68, 0.68, 0.4, M("#c9a45c", 0.9, 0.3), 0, -1.05, 1.6));
      const pl = lamina(1.5, 0.62, (g, a = "") => { g.fillStyle = "#fdfdfb"; g.beginPath(); g.roundRect(-0.75, -0.31, 1.5, 0.62, 0.1); g.fill(); letra(g, a, 0, 0.02, 0.5); }); pl.position.set(0, 0, 2.3); G.add(pl); let a0 = 0; return { z: 0.95, c: 2.35, lado: true, mueve(d) { if (d.o.a !== a0) pl.pintar(`${(a0 = d.o.a)} A`); hilo.visible = !d.quemado; tizne.visible = Boolean(d.quemado); } };
    },
    disyuntor(G, q) { const p = din(G, q, "#eef1f5", 3.2), pal = caja(1, 0.7, 0.9, "#22519b", 0, 0, 3.4); G.add(pal); return { ...p, pinta(g, d) { parrafo(g, `C${d.o.a}`, 0, -0.85, 2, 0.6, 0.62); letra(g, d.on ? "I" : "O", 0.85, 0.05, 0.6, d.on ? "#c62828" : "#2f8f3a", 700); }, mueve(d) { pal.position.y += ((d.on ? 0.22 : -0.22) - pal.position.y) * 0.4; pal.rotation.x = d.on ? -0.35 : 0.35; }, firma: (d) => d.on, lado: true }; },
    diferencial(G, q) { const p = din(G, q, "#eef1f5", 3.2), pal = caja(1.5, 0.7, 0.9, "#22519b", -0.7, 0, 3.4); G.add(pal, caja(0.7, 0.6, 0.3, "#d9a521", 1.3, 0, 3.3)); return { ...p, pinta(g, d) { letra(g, "30 mA", 0, -1.12, 0.4); letra(g, "T", 1.3, 0.02, 0.45); letra(g, d.disparo ? "DISPARÓ" : d.on ? "I" : "O", d.disparo ? 0 : -1.75, d.disparo ? 0.68 : 0.05, d.disparo ? 0.42 : 0.5, d.disparo ? "#c62828" : "#1b2233", 700); }, mueve(d) { pal.position.y += ((d.on ? 0.22 : -0.22) - pal.position.y) * 0.4; pal.rotation.x = d.on ? -0.35 : 0.35; }, firma: (d) => `${d.on}${d.disparo}`, lado: true }; },
    interruptor(G, q) { G.add(placa(q.w, q.h, 0, 0.7, M("#aeb7c5", 0.6, 0.4), 0.3), cil(0.72, 0.72, 0.5, M("#d6dce5", 0.8, 0.3), 0, 0, 0.9, "z", 6)); const pal = grupo(cil(0.24, 0.34, 1.9, M("#e6eaf0", 0.9, 0.22), 0, 0.95, 0), esf(0.42, "#ED4329", 0, 1.95, 0)); pal.position.set(0, 0, 1.05); G.add(pal); return { z: 0.85, c: 0.75, lado: true, mueve(d) { const m = d.on ? 0.95 : 2.2; pal.rotation.x += (m - pal.rotation.x) * 0.35; } }; },
    flotador(G, q) { G.add(placa(q.w, 1.7, 0, 1.4, "#2a2f39", 0.3, 0, q.h / 2 - 0.9)); const b = grupo(cil(0.08, 0.08, 1.4, "#15151d", 0, -0.7, 0), malla(new THREE.SphereGeometry(0.85, 24, 16), "#ef7d17", 0, -1.9, 0)); b.children[1].scale.y = 1.3; b.position.set(0, 0.4, 1.2); G.add(b); return { z: 1.5, c: 1.45, pinta() {}, lado: true, mueve(d) { const m = d.on ? 0 : 1.9; b.rotation.z += (m - b.rotation.z) * 0.12; } }; },
    rele(G, q) {
      G.add(placa(q.w, q.h, 0, 1.2, "#2a2f39", 0.2)); const cob = cil(0.8, 0.8, 1.9, M("#c8743c", 0.75, 0.35), -0.95, 0, 2.1, "y"), arm = caja(0.24, 2.5, 1, M("#d6dce5", 0.85, 0.3), 0.35, 0, 2.1), con = grupo(caja(1.5, 0.14, 0.4, M("#d8b98a", 0.9, 0.3), 1.15, 0.45, 2.1), caja(1.3, 0.14, 0.4, M("#d8b98a", 0.9, 0.3), 1.2, -0.35, 2.1)), l = led(1.8, 1.05, 3.4, "#ff5a3c"); arm.geometry = arm.geometry.clone(); arm.geometry.translate(0, 1.25, 0); arm.position.y = -1.25;
      G.add(cob, cil(0.95, 0.95, 0.16, "#f2f4f7", -0.95, 1.02, 2.1), cil(0.95, 0.95, 0.16, "#f2f4f7", -0.95, -1.02, 2.1), arm, con, l); const tapa = placa(q.w - 0.6, 3, 1.1, 3.4, M("#a9cdf5", 0, 0.1, { transparent: true, opacity: 0.26, depthWrite: false }), 0.25); tapa.castShadow = false; tapa.renderOrder = 3; G.add(tapa);
      const pl = lamina(q.w - 0.9, 0.74, (g) => { g.fillStyle = "rgba(253,253,251,.94)"; g.beginPath(); g.roundRect(-q.w / 2 + 0.45, -0.37, q.w - 0.9, 0.74, 0.1); g.fill(); parrafo(g, q.nombre, 0, 0.02, q.w - 1.2, 0.7, 0.5); }); pl.position.set(0, -0.98, 3.46); pl.renderOrder = 5; G.add(pl);
      return { z: 1.35, c: 3.5, lado: true, mueve(d, s) { const m = d.on ? 0.16 : -0.1; arm.rotation.z += (m - arm.rotation.z) * 0.5; con.children[0].position.y += ((d.on ? -0.14 : 0.45) - con.children[0].position.y) * 0.5; l.nivel(d.on ? 1 : 0); } };
    },
    contactor(G, q) { const p = din(G, q, "#3b4356", 3.6), em = placa(1.8, 1.3, 3.2, 4.1, "#e9eef5", 0.15); G.add(em); return { ...p, pinta(g) { parrafo(g, q.nombre.replace("Contactor", "K1"), 0, -0.98, 4.2, 0.6, 0.48, "#eaeef4"); }, lado: true, mueve(d) { em.position.z += ((d.on ? 2.85 : 3.3) - em.position.z) * 0.5; } }; },
    diodo(G, q) { G.add(placa(q.w, q.h, 0, 0.5, "#e2dccb", 0.2), cil(0.42, 0.42, 1.7, "#17181d", 0, 0, 1, "x"), cil(0.43, 0.43, 0.28, "#dfe4eb", 0.55, 0, 1, "x"), cil(0.07, 0.07, 3.3, M("#cfd6e0", 0.9, 0.3), 0, 0, 1, "x")); return { z: 0.8, c: 0.55, lado: true }; },
    resistencia(G, q) {
      G.add(placa(q.w, q.h, 0, 0.5, "#e2dccb", 0.2), cil(0.07, 0.07, 4, M("#cfd6e0", 0.9, 0.3), 0, 0, 1, "x"), cil(0.46, 0.46, 2.2, "#d9b98a", 0, 0, 1, "x"), esf(0.54, "#d9b98a", -0.95, 0, 1), esf(0.54, "#d9b98a", 0.95, 0, 1));
      const bandas = [-0.8, -0.38, 0.02, 0.78].map((x) => { const o = cil(0.56, 0.56, 0.2, "#111", x, 0, 1, "x"); if (Math.abs(x) < 0.5) o.scale.x = o.scale.z = 0.86; G.add(o); return o; }), fijo = (r) => { const v = r >= 249 && r <= 253 ? 250 : r, e = Math.floor(Math.log10(v)), a = Math.round(v / 10 ** (e - 1)); [Math.floor(a / 10), a % 10, e - 1].forEach((c, i) => { bandas[i].material = M(COLORES[clamp(c, 0, 9)]); }); bandas[3].material = M("#b8860b", 0.7, 0.4); };
      let r0 = 0; return { z: 0.8, c: 0.55, lado: true, mueve(d) { const r = d.r || (typeof d.o.r === "number" ? d.o.r : 250); if (r !== r0) fijo((r0 = r)); } };
    },
    barra(G, q) { const m = q.o.papel === "pos" ? "#a4312a" : "#30343e"; G.add(placa(q.w, 0.9, 0, 0.5, m, 0.15, 0, -0.55), caja(q.w - 0.7, 0.95, 0.5, M(/Chasis/.test(q.nombre) ? "#9aa3b1" : "#d2a75a", 0.9, 0.32), 0, 0.45, 0.8), cil(0.3, 0.3, 0.8, m, -q.w / 2 + 0.6, 0.1, 0.4, "z"), cil(0.3, 0.3, 0.8, m, q.w / 2 - 0.6, 0.1, 0.4, "z")); return { z: 1.1, c: 0.56, pinta(g) { parrafo(g, q.nombre, 0, 0.62, q.w - 0.6, 0.6, 0.55, "#f2f4f7"); } }; },
    tramo(G, q) {
      G.add(placa(q.w, q.h, 0, 0.5, "#39404e", 0.3), cil(0.5, 0.5, 3.2, "#c9d0da", 0, 0, 1.8, "z")); [0.7, 3.1].forEach((z) => G.add(aro(2.05, 0.16, "#ef7d17", 0, 0, z))); const m = q.o.solo ? "#ED4329" : q.o.p1 === "pos" ? "#7b8494" : "#1c1e26"; for (let k = 0; k < 3; k++) for (let r = 0; r < 3; r++) G.add(aro(1.05 + r * 0.42, 0.21, m, 0, 0, 1.15 + k * 0.66)); [0, 1, 2, 3].forEach((i) => { const b = caja(3.9, 0.2, 0.12, "#ef7d17", 0, 0, 3.15); b.rotation.z = (i * Math.PI) / 4; G.add(b); });
      const pl = lamina(2.5, 1.7, (g, t = "") => { g.fillStyle = "#fdfdfb"; g.beginPath(); g.roundRect(-1.25, -0.85, 2.5, 1.7, 0.3); g.fill(); letra(g, `${num(q.o.l, 0)} m`, 0, -0.32, 0.72); letra(g, t, 0, 0.4, 0.5); }); pl.position.set(0, 0, 3.52); G.add(pl); let s0 = 0; return { z: 0.7, c: 3.5, lado: true, mueve(d) { if (d.s && d.s !== s0) pl.pintar(`${num((s0 = d.s), 2)} mm²`); } };
    },
    carga(G, q) {
      G.add(placa(q.w, q.h, 0, 1.9, "#9aa5b8", 0.35), placa(q.w - 0.5, q.h - 1.95, 1.8, 2.15, "#dfe5ee", 0.25, 0, -0.68)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => G.add(cil(0.15, 0.15, 0.1, GRIS, a * (q.w / 2 - 0.4), b * (q.h / 2 - 0.35), 1.95, "z", 12)));
      const l = lampara(geo("anilloC", () => new THREE.CylinderGeometry(0.2, 0.2, 0.1, 18)), "#39404e", "#7dff5a", q.w / 2 - 0.75, -1.3, 2.2, 2.4); l.rotation.x = Math.PI / 2; G.add(l);
      return { z: 2.05, c: 2.2, campo: true, pinta(g, d) { g.save(); g.translate(-q.w / 2 + 1.25, 0.72); g.strokeStyle = g.fillStyle = d.quemado ? "#c62828" : "#22519b"; g.lineWidth = 0.13; g.lineJoin = g.lineCap = "round"; g.scale(0.82, 0.82); (ICONOS[q.o.icono] || ICONOS.motor)(g); g.restore(); parrafo(g, d.quemado ? "QUEMADO" : q.nombre.replace(/^[^,]*,? ?/, ""), 0.75, 0.42, 2.2, 0.8, 0.5); }, firma: (d) => d.quemado, mueve(d) { l.nivel(d.on ? 1 : 0); } };
    },
    cargador(G, q) { G.add(placa(q.w, q.h, 0, 2, "#2563a8", 0.35)); for (let i = 0; i < 6; i++) G.add(caja(0.14, q.h - 0.5, 0.5, "#1c4f8a", -1.9 + i * 0.76, 0, 2.05)); const l = led(1.9, -1.3, 2.4); G.add(l); return { z: 2.15, c: 2.35, pinta(g) { g.fillStyle = "#e9eef5"; g.fillRect(-1.9, -0.1, 3.4, 1.3); parrafo(g, q.nombre, -0.2, 0.55, 3.2, 1.1, 0.55); }, mueve(d) { l.nivel(d.on ? 1 : 0); } }; },
    altavoz(G, q) { G.add(placa(q.w, q.h, 0, 1.2, "#20232b", 0.4)); const y = -0.55, cono = grupo(cil(1.45, 0.55, 0.7, "#3c424f", 0, 0, 0, "z"), esf(0.55, "#14161b", 0, 0, 0.25, 1, 1, 0.6)); cono.position.set(0, y, 1.35); G.add(aro(1.62, 0.2, M("#c6ccd6", 0.8, 0.3), 0, y, 1.55), cono); let f = 0; return { z: 1.35, c: 1.25, lado: true, mueve(d, s, dt) { const m = s.lista.find((k) => k.tipo === "mezclador"), a = s.lista.find((k) => k.tipo === "amplificador"); f += dt * 40; const v = m ? (m.on ? 0.05 * Math.sin(f) : 0) : a && a.senal ? a.vol * 0.42 * Math.max(0, 1 - (s.z.gol || 0) * 2.4) : 0; cono.position.z = 1.35 + v; } }; },
    sensor(G, q) {
      const l = led(1.55, -0.2, 1.75, "#ffb02e", 0.2), m = M("#c6ccd6", 0.85, 0.3), y = -0.65; G.add(placa(q.w, 1.7, 0, 1.2, "#2a2f39", 0.25, 0, q.h / 2 - 0.85), cil(0.72, 0.72, 5, m, 0, y, 1.1, "x"), cil(0.7, 0.7, 0.5, q.o.npn ? "#30343e" : "#2563a8", -2.75, y, 1.1, "x"), l); for (let i = 0; i < 12; i++) G.add(cil(0.76, 0.76, 0.1, m, -2.2 + i * 0.26, y, 1.1, "x", 20)); [-0.9, 0.6].forEach((x) => { const t = cil(1.05, 1.05, 0.35, M("#e6eaf0", 0.9, 0.25), x + 0.4, y, 1.1, "x", 6); G.add(t); });
      return { z: 1.3, c: 1.25, lado: true, mueve(d) { l.nivel(d.on ? 1 : d.vivo ? 0.12 : 0); } };
    },
    sensor2h(G, q) { const l = led(1.9, -0.6, 1.4, "#ffb02e", 0.2); G.add(placa(q.w, 1.6, 0, 1.2, "#2a2f39", 0.25, 0, q.h / 2 - 0.8), placa(q.w - 0.8, 1.4, 0, 1.3, "#f2f4f7", 0.3, 0, -0.8), l); const iman = placa(1.4, 0.8, 1.3, 1.9, "#8b3fa0", 0.2, -1, -0.8); G.add(iman); return { z: 1.3, c: 1.35, lado: true, mueve(d) { l.nivel(d.on ? 1 : 0); iman.position.x += ((d.act ? 0 : -1.6) - iman.position.x) * 0.2; } }; },
    tx(G, q) {
      const m = M("#2c6aa0", 0.35, 0.4); G.add(cil(2.05, 2.05, 1.8, m, 0, 0.35, 1.1, "z", 40), aro(1.9, 0.2, m, 0, 0.35, 2), cil(1.6, 1.6, 0.1, "#0f1a2a", 0, 0.35, 2.02, "z", 36), placa(q.w - 0.4, 1.5, 0, 1.4, "#1d4a74", 0.25, 0, -q.h / 2 + 0.75), cil(0.55, 0.55, 1, M("#c6ccd6", 0.9, 0.3), 0, 2.6, 1.1)); [-1, 1].forEach((k) => G.add(cil(0.45, 0.45, 0.6, m, k * 2.2, 0.35, 1.1, "x")));
      return { z: 1.55, c: 2.1, lado: true, pinta(g, d) { letra(g, d.i > 3 ? num(d.i, 2) : "– –", 0, -0.5, 0.95, "#8de1ff"); letra(g, "mA", 0, 0.32, 0.5, "#8de1ff"); }, firma: (d) => num(d.i || 0, 2) };
    },
    ecu(G, q) { const l = led(3.6, 0, 2.9); G.add(placa(q.w, q.h, 0, 1.2, "#22262f", 0.3), placa(q.w - 0.6, q.h - 2.1, 1.1, 2.6, M("#aeb7c5", 0.75, 0.35), 0.25), l); for (let i = 0; i < 9; i++) G.add(caja(0.16, q.h - 2.5, 0.3, M("#aeb7c5", 0.75, 0.35), -3.2 + i * 0.36, 0, 2.7)); return { z: 1.4, c: 2.88, pinta(g, d) { pantalla(g, 1.6, 0, 3.2, 1.3, d.txt || "", "#0a1f16", "#8dffb0", 0.75); }, firma: (d) => d.txt, lado: true, mueve(d, s) { d.txt = d.vivo ? (s.z.lee ? `${num(s.z.leida, 0)} km/h` : "SIN PULSOS") : ""; l.nivel(d.vivo ? 1 : 0); } }; },
    amper(G, q) { G.add(placa(q.w, q.h, 0, 1.5, "#e8b21c", 0.6), placa(q.w - 0.7, q.h - 0.7, 1.4, 1.75, "#2a2f39", 0.45), cil(1.05, 1.05, 0.5, "#3c424f", 0, -0.35, 1.95, "z", 36), caja(0.24, 1.7, 0.3, "#e8b21c", 0, -0.35, 2.2)); return { z: 1.9, c: 1.82, lado: true, pinta(g, d) { pantalla(g, 0, -1.95, 3.3, 1.5, d.quemado ? "FUSE" : d.i !== undefined && Math.abs(d.i) > 0.0005 ? num(d.i, 3) : "0,000", "#b9c7a6", "#1c2415", 0.95); letra(g, "mA CC", 1.05, -0.95, 0.38, "#e8b21c"); }, firma: (d) => `${num(d.i || 0, 3)}${d.quemado}` }; },
    indicador(G, q) { const l = led(2.8, -0.2, 1.95, "#ff5a3c"); G.add(placa(q.w, q.h, 0, 1.6, "#20232b", 0.35), l); return { z: 1.75, c: 1.68, lado: true, pinta(g, d) { pantalla(g, -0.35, -0.95, 5.2, 1.9, d.vivo ? num(d.txt ?? d.i, 2) : "", "#2a0807", "#ff5a3c", 1.4); }, firma: (d) => `${d.vivo}${num(d.txt ?? d.i ?? 0, 2)}`, mueve(d, s) { d.txt = s.z.local !== undefined ? s.z.local : s.z.lee; l.nivel(d.al ? 1 : 0); } }; },
    plc(G, q) { const p = din(G, q, "#dfe4eb", 3.4), a = led(-q.w / 2 + 0.7, 0.95, 3.45), b = [0, 1].map((i) => led(-q.w / 2 + 0.7, 0.3 - i * 0.55, 3.45, "#ffb02e")); G.add(a, ...b); return { ...p, pinta(g, d) { pantalla(g, 0.5, -0.2, q.w - 2.6, 1.7, d.vivo ? d.txt || "EN MARCHA" : "", "#0d1b2e", "#8de1ff", 0.85); parrafo(g, q.nombre, 0.5, 1.12, q.w - 2.6, 0.7, 0.55); }, firma: (d) => `${d.vivo}${d.txt}`, mueve(d) { a.nivel(d.vivo ? 1 : 0); b.forEach((x, i) => x.nivel(d.vivo && d.Q[i] ? 1 : 0)); } }; },
    barrera(G, q) { const p = din(G, q, "#2f6fd0", 3.4); return { ...p, pinta(g) { parrafo(g, "BARRERA Ex", 0, -0.35, 4, 0.8, 0.6, "#fff"); letra(g, "340 Ω", 0, 0.45, 0.6, "#fff"); }, lado: true }; },
    shunt(G, q) { const m = M("#cda24f", 0.95, 0.28); G.add(placa(q.w - 2.4, q.h - 0.4, 0, 0.6, "#20232b", 0.2), caja(2.5, 1.7, 1.2, m, -3.05, 0, 1), caja(2.5, 1.7, 1.2, m, 3.05, 0, 1)); for (let i = 0; i < 4; i++) G.add(caja(3.8, 0.12, 0.9, M("#a98a62", 0.9, 0.35), 0, -0.6 + i * 0.4, 1)); return { z: 1.65, c: 1.5, lado: true }; },
    monitor(G, q) { G.add(placa(q.w, q.h, 0, 1, "#20232b", 0.4), cil(1.9, 1.9, 0.5, "#14161b", 0, -0.55, 1.1, "z", 40), aro(1.85, 0.16, M("#c6ccd6", 0.9, 0.25), 0, -0.55, 1.35)); return { z: 1.15, c: 1.4, lado: true, pinta(g, d) { if (!d.vivo) return; letra(g, `${d.i > 0.05 ? "+" : ""}${num(d.i, 1)}`, 0, 0.42, 0.95, d.i < 0 ? "#ffb02e" : "#7dff9a"); letra(g, `A   ${num(d.v, 1)} V`, 0, 1.2, 0.48, "#c9d6ea"); }, firma: (d) => `${d.vivo}${num(d.i || 0, 1)}${num(d.v || 0, 1)}` }; },
    combinador(G, q) { G.add(placa(q.w, q.h, 0, 1.2, "#aab4c4", 0.35)); for (let i = 0; i < 3; i++) G.add(caja(1, 1.5, 1, "#eef1f5", -4.4 + i * 1.95, 0, 1.6), caja(0.5, 0.6, 0.4, "#2f8f3a", -4.4 + i * 1.95, 0, 2.2)); G.add(caja(4.6, 0.5, 0.4, M("#cda24f", 0.95, 0.28), 3.2, 0, 1.5)); return { z: 1.4, c: 1.25, pinta(g) { parrafo(g, q.nombre, 0, 1.75, 5.4, 0.6, 0.5); }, lado: false }; },
    mppt(G, q) { const l = led(2.7, 1.9, 2.75), l2 = led(2.7, 1.3, 2.75, "#ffb02e"); G.add(placa(q.w, q.h, 0, 1.5, "#22262f", 0.3), placa(q.w, q.h - 2.1, 1.4, 2.6, "#2563a8", 0.35, 0, 1.05), l, l2); for (let i = 0; i < 9; i++) G.add(caja(0.2, 0.35, 1.8, "#3c424f", -3 + i * 0.75, q.h / 2 + 0.05, 1.1)); return { z: 1.7, c: 2.68, pinta(g, d) { pantalla(g, -0.4, -1.45, 4.8, 1.4, d.bat ? `${num(d.pp || 0, 0)} W` : "", "#0a1626", "#8de1ff", 0.95); parrafo(g, d.quemado ? "QUEMADO" : q.nombre.replace("Controlador ", ""), -0.1, -0.05, 6, 0.8, 0.6, "#fff"); }, firma: (d) => `${d.bat}${num(d.pp || 0, 0)}${d.quemado}`, mueve(d) { l.nivel(d.bat ? 1 : 0); l2.nivel(d.carga ? 1 : 0); } }; },
    inversor(G, q) { const l = led(3.4, 1.8, 2.95); G.add(placa(q.w, q.h, 0, 1.6, "#22262f", 0.3), placa(q.w, q.h - 2.1, 1.5, 2.8, "#2563a8", 0.35, 0, 1.05), l); for (let i = 0; i < 11; i++) G.add(caja(0.2, 0.35, 2, "#3c424f", -3.7 + i * 0.74, q.h / 2 + 0.05, 1.2)); return { z: 1.75, c: 2.88, pinta(g, d) { parrafo(g, d.quemado ? "QUEMADO" : d.disparo ? "SOBRECARGA" : q.nombre, 0, -1.85, 6.4, 1, 0.62, "#fff"); pantalla(g, 0, -0.55, 5.6, 1.1, d.vivo ? `${num(d.sac || 0, 0)} VA` : "", "#0a1626", "#8de1ff", 0.8); }, firma: (d) => `${d.vivo}${num(d.sac || 0, 0)}${d.disparo}${d.quemado}`, mueve(d) { l.nivel(d.vivo ? 1 : 0); } }; },
    oscilador(G, q) { const l = led(2.5, 0.2, 0.75); G.add(placa(q.w, q.h, 0, 0.45, "#1f6b45", 0.2), aro(0.55, 0.24, M("#c8743c", 0.8, 0.35), -1.9, 0.1, 0.8), caja(1.1, 0.8, 0.35, "#17181d", 0, 0.1, 0.62), cil(0.35, 0.35, 0.7, "#2457b5", 1.4, 0.1, 0.8, "z"), l); return { z: 0.75, c: 0.5, lado: true, mueve(d) { l.nivel(d.f ? 1 : 0); }, claro: true }; },
    bobina(G, q) { const m = M("#c8743c", 0.8, 0.32); G.add(placa(q.w, q.h, 0, 0.5, "#e2dccb", 0.2), cil(0.62, 0.62, 3.6, "#f2f4f7", 0, -0.55, 1.2, "x")); for (let i = 0; i < 15; i++) G.add(aro(0.72, 0.1, m, -1.4 + i * 0.2, -0.55, 1.2, "x")); return { z: 0.75, c: 0.55, lado: true }; },
    antena(G, q) { const m = M("#dfe5ee", 0.95, 0.18); G.add(placa(q.w, q.h, 0, 0.9, "#5b3a22", 0.4), cil(0.5, 0.5, 0.7, m, 0, -0.4, 1.1, "z"), cil(0.2, 0.2, 3, m, 0, -0.4, 2.4, "z"), esf(0.32, m, 0, -0.4, 3.9)); return { z: 1.05, c: 0.95, lado: true }; },
    mezclador(G, q) { const l = led(3, 0.9, 1.65); G.add(placa(q.w, q.h, 0, 1.4, "#5b3a22", 0.4), placa(q.w - 0.8, q.h - 2.3, 1.3, 1.6, "#d8c9a8", 0.2), l); [-2, -0.6].forEach((x) => G.add(cil(0.55, 0.62, 0.6, "#20232b", x, -0.05, 1.9, "z", 20), caja(0.1, 0.5, 0.1, "#f2f4f7", x, 0.15, 2.22))); return { z: 1.55, c: 1.68, claro: true, pinta(g, d) { pantalla(g, 1.6, 0.05, 2.6, 1, d.on ? `${num(d.bat, 0)} Hz` : "", "#2a1c08", "#ffc45a", 0.62); }, firma: (d) => `${d.on}${num(d.bat || 0, 0)}`, lado: true, mueve(d) { l.nivel(d.salida ? 1 : 0); } }; },
    radio(G, q) { G.add(placa(q.w, q.h, 0, 2, "#17181d", 0.25), cil(0.65, 0.7, 0.6, "#3c424f", -2.8, 0.7, 2.2, "z", 28)); return { z: 2.15, c: 2.08, lado: true, claro: true, pinta(g, d) { pantalla(g, 0.7, -0.75, 4.6, 1.5, d.vivo ? "FM 98,5" : "", "#0a1626", "#8de1ff", 0.85); }, firma: (d) => d.vivo }; },
    amplificador(G, q) { const m = M("#8f99aa", 0.8, 0.32), l = led(4.6, 0.1, 2.7, "#2ec4ff"); G.add(placa(q.w, q.h, 0, 1.5, "#20232b", 0.25), l); for (let i = 0; i < 15; i++) G.add(caja(0.34, q.h - 2.2, 1.2, m, -4.9 + i * 0.62, 0, 1.9)); return { z: 1.7, c: 2.56, pinta(g) { g.fillStyle = "#17181d"; g.beginPath(); g.roundRect(-3.9, -0.65, 7.8, 1.3, 0.2); g.fill(); parrafo(g, q.nombre, 0, 0.02, 7.4, 1.1, 0.62, "#eaeef4"); }, mueve(d) { l.nivel(d.on ? 1 : 0); } }; },
    router(G, q) { const ls = [0, 1, 2].map((i) => led(-0.6 + i * 0.6, -0.55, 1.85, "#7dff5a", 0.13)); G.add(placa(q.w, q.h, 0, 1.8, "#eef1f5", 0.4), ...ls); let t = 0; return { z: 1.95, c: 1.86, pinta(g) { parrafo(g, q.nombre, 0, -0.1, 5.4, 0.8, 0.6); }, mueve(d, s, dt) { t += dt; ls.forEach((l, i) => l.nivel(d.vivo ? (i ? (Math.sin(t * (9 + i * 5)) > 0 ? 1 : 0.1) : 1) : 0)); } }; },
    poe(G, q) { const l = led(2.3, -0.5, 1.75); G.add(placa(q.w, q.h, 0, 1.7, "#30343e", 0.35), l); return { z: 1.85, c: 1.76, pinta(g) { parrafo(g, q.nombre, 0, -0.1, 5.4, 0.8, 0.6, "#eaeef4"); }, mueve(d) { l.nivel(d.vivo ? 1 : 0); } }; },
    enlace(G, q) { const l = led(1.5, -1.2, 1.3, "#2ec4ff"); G.add(placa(q.w, q.h, 0, 0.8, "#c6ccd6", 0.4), cil(1.35, 0.6, 0.6, "#f7f9fc", 0, -0.6, 1.2, "z", 36), cil(0.08, 0.08, 1.1, GRIS, 0, -0.6, 1.8, "z"), esf(0.22, "#20232b", 0, -0.6, 2.35), l); return { z: 1, c: 0.85, lado: true, mueve(d) { l.nivel(d.on ? 1 : 0); } }; },
  };

  /* ---------- Equipo completo: cuerpo, carátula, bornes y nombre ---------- */
  const TINTE = { pos: "#ED4329", neg: "#15151d", L: "#5A64BF", N: "#F4F6FA", PE: "#3E9B4F", sen: "#CEB143" };
  const laton = () => M("#d8b98a", 0.9, 0.3);
  function crear(q) {
    const G = new THREE.Group(), c = T[q.tipo](G, q), oscuro = ["bateria", "tx", "ecu", "indicador", "monitor", "mppt", "inversor", "fusible", "rele", "contactor", "amplificador", "poe", "shunt", "sensor", "sensor2h", "tramo", "cargador", "flotador", "altavoz", "radio", "amper", "barrera", "mezclador", "oscilador", "antena"].includes(q.tipo);
    G.position.set(q.x, q.y, 0);
    // Bornes: tornillo de latón sobre un collar del color de su papel
    q.bornes.forEach((b) => { G.add(cil(0.62, 0.62, 0.16, TINTE[b.papel], b.dx, b.dy, c.z - 0.02, "z", 24), cil(0.42, 0.42, 0.3, laton(), b.dx, b.dy, c.z + 0.08, "z", 20), caja(0.6, 0.1, 0.06, "#6d5836", b.dx, b.dy, c.z + 0.24)); b.z = c.z + 0.1; if (c.z > 0.8) G.add(caja(1.3, 1, Math.max(0.1, c.z - 0.2), oscuro ? "#2a2f39" : "#c9d0da", b.dx, b.dy, (c.z - 0.2) / 2 + 0.02)); });
    let firma = null, cara = null, est = { o: q.o };
    if (c.pinta) { cara = lamina(q.w, q.h, (g) => c.pinta(g, est)); cara.position.z = c.c; cara.renderOrder = 4; G.add(cara); }
    // Rótulos de los bornes, junto a cada uno y hacia adentro del equipo
    const rot = lamina(q.w, q.h, (g) => q.bornes.forEach((b) => { if (b.rot && q.tipo !== "disyuntor") letra(g, b.rot, b.dx - b.dir[0] * 1.15, -b.dy + b.dir[1] * 0.9, b.rot.length > 5 ? 0.42 : 0.52, oscuro && q.tipo !== "bateria" ? "#eaeef4" : q.tipo === "bateria" ? "#ffffff" : "#1b2233", 700); })); rot.position.z = Math.max(c.z + 0.02, 0.1); if (["fuente", "disyuntor", "diferencial", "contactor", "plc", "barrera", "rele"].includes(q.tipo)) rot.position.z = c.c + 0.02; rot.renderOrder = 4; G.add(rot);
    // Nombre en una etiqueta del tablero, cuando no cabe en el equipo
    q.etiqueta = null;
    if ((c.lado || c.campo) && !["fusible", "disyuntor", "diferencial", "rele", "contactor", "barrera", "tramo"].includes(q.tipo)) {
      const w = Math.max(q.w + 0.4, 5), n = 1.45, sube = q.bornes.some((b) => b.dir[1] > 0), baja = q.bornes.some((b) => b.dir[1] < 0), arriba = q.tipo === "diodo" || (baja && !sube), y = baja && sube ? -q.h / 2 - 1.95 : arriba ? q.h / 2 + (q.tipo === "tx" ? 1.5 : 0.85) : -q.h / 2 - (q.tipo === "flotador" ? 1.7 : c.campo ? 1.05 : 0.85), t = (c.campo ? q.nombre.split(",")[0] : q.nombre).replace(/(\d) (?=\S)/g, "$1\u00a0"), e = lamina(w, n, (g) => parrafo(g, t, 0, 0, w, n, 0.66, "#1b2233")); e.position.set(0, y, 0.08); G.add(e); q.etiqueta = [q.x, q.y + y, w - 0.8, n];
    }
    const repintar = () => { firma = null; G.traverse((o) => { if (o.pintar) o.pintar(...(o.userData.ultimo || [])); }); };
    return { q, G, c, repintar, actualizar(d, s, dt) { est = d; if (c.mueve) c.mueve(d, s, dt); if (cara && c.firma) { const f = c.firma(d); if (f !== firma) { firma = f; cara.pintar(); } } } };
  }

  return { K, crear, TINTE, T };
})();
