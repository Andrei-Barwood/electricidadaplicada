/* Vista 3D del laboratorio de electrónica: el mismo banco del plano 2D, con sus partes, cables y mandos. No tiene lógica
   eléctrica: lee app.b y avisa con las acciones de electronica.js. 1 unidad = 2,54 mm; x y z siguen al plano, y hacia arriba.

   MODELOS[tipo](p, m) devuelve { grupo, vivo(p, dt) }. m trae las herramientas (kit) y m.q, el lugar de cada pata en la cara
   de la protoboard, o la esquina si la parte va en la mesa. vivo() se llama en cada cuadro, para lo que cambia en marcha. */
const Electronica3D = (() => {
  "use strict";
  const { LEDS, bandas, colorBanda } = PartesElectronica, D = DibujosElectronica, CARA = 3.3; // altura de la cara de la protoboard
  const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Herramientas para armar partes ---------- */

  function crearKit() {
    const mat = (color, metalness = 0, roughness = 0.5, extra) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra }), M = { pata: mat("#c3c9d4", 0.75, 0.35), negro: mat("#1b1c22", 0, 0.55), blanco: mat("#f1f0ea", 0, 0.6), oro: mat("#c9a227", 0.7, 0.35), rojo: mat("#ED4329", 0, 0.45), azul: mat("#3a3f5c", 0, 0.55), gris: mat("#8a90a0", 0.2, 0.5), quemado: mat("#241d18", 0, 0.95) };
    const malla = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }, grupo = (...l) => { const g = new THREE.Group(); l.flat().forEach((o) => o && g.add(o)); return g; };
    const bloque = (m, w, h, d, x = 0, y = 0, z = 0) => malla(new THREE.BoxGeometry(w, h, d), m, x, y, z), cilindro = (m, r, h, x = 0, y = 0, z = 0, r2 = r, lados = 28) => malla(new THREE.CylinderGeometry(r2, r, h, lados), m, x, y, z), esfera = (m, r, x = 0, y = 0, z = 0) => malla(new THREE.SphereGeometry(r, 24, 16), m, x, y, z);
    const tubo = (m, pts, r = 0.1, tension = 0.5, n = 8) => malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", tension), Math.max(6, pts.length * n), r, 7), m);
    // Alambre con codos marcados: quiebra en cada punto
    const alambre = (pts, m = M.pata, r = 0.1) => { const l = []; pts.forEach((p, i) => { if (!i || i === pts.length - 1) { l.push(p); return; } const a = pts[i - 1].clone().sub(p), b = pts[i + 1].clone().sub(p), k = Math.min(0.3, a.length() / 2.2, b.length() / 2.2); l.push(p.clone().addScaledVector(a.normalize(), k), p.clone().addScaledVector(b.normalize(), k)); }); return tubo(m, l, r, 0.2, 5); };
    // Lámina con un dibujo SVG del plano 2D: sirve de serigrafía
    function lamina(w, h, x0, y0, svg, escala = 32, extra = {}) {
      const c = document.createElement("canvas"); c.width = Math.round(w * escala); c.height = Math.round(h * escala); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; const m = mat("#ffffff", 0, 0.65, { map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, ...extra }), o = malla(new THREE.PlaneGeometry(w, h), m); o.rotation.x = -Math.PI / 2; o.castShadow = false;
      let turno = 0; const pintar = (s) => { const k = ++turno, img = new Image(); img.onload = () => { if (k !== turno) return; const g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); tex.needsUpdate = true; if (o.userData.alPintar) o.userData.alPintar(); }; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="${x0} ${y0} ${w} ${h}" font-family="IBM Plex Sans, Helvetica, Arial, sans-serif"><defs>${D.DEFS}</defs>${s}</svg>`)}`; }; pintar(svg); o.userData.pintar = pintar; return o;
    }
    // Resplandor que siempre mira a la cámara, y su reflejo sobre la placa
    const texHalo = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(0.25, "rgba(255,255,255,.42)"); r.addColorStop(0.6, "rgba(255,255,255,.1)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
    function halo(color, tam, acostado = false) { const o = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), new THREE.MeshBasicMaterial({ map: texHalo, color, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide })); o.userData.nada = true; if (acostado) o.rotation.x = -Math.PI / 2; else o.userData.mira = true; return o; }
    // Parte de dos patas: el cuerpo va al centro, acostado o de pie, y las patas bajan a sus agujeros
    function dosPatas(a, b, cuerpo, { largo = 2.6, alto = 0.75, dePie = false } = {}) {
      const medio = a.clone().add(b).multiplyScalar(0.5), dir = b.clone().sub(a), d = dir.length(); dir.normalize(); const y = CARA + alto, pata = (p, s) => { const fin = dePie ? medio.clone().addScaledVector(dir, s * 0.5) : medio.clone().addScaledVector(dir, (s * largo) / 2); fin.y = y; const sube = p.clone().setY(dePie ? CARA + alto * 0.45 : y); return alambre([p.clone().setY(CARA - 1), ...(dePie && d < 1.4 ? [] : [sube]), ...(dePie ? [fin.clone().setY(CARA + alto * 0.62)] : []), fin]); };
      cuerpo.position.set(medio.x, y, medio.z); cuerpo.rotation.y = -Math.atan2(dir.z, dir.x); return grupo(pata(a, -1), pata(b, 1), cuerpo);
    }
    return { mat, M, malla, grupo, bloque, cilindro, esfera, tubo, alambre, lamina, halo, dosPatas };
  }

  /* ---------- Partes ---------- */

  const MODELOS = {
    fuente(p, { k, q, plano }) {
      const { w, h } = p.mesa, alto = 3.6, g = k.grupo(k.bloque(k.M.azul, w, alto, h, w / 2, alto / 2, h / 2)), cara = k.lamina(w, h, 0, 0, plano(p, { x: 0, y: 0 })); cara.position.set(w / 2, alto + 0.02, h / 2); g.add(cara); [[0, "rojo"], [1, "negro"]].forEach(([i, c]) => { const [x, z] = p.mesa.bornes[i]; g.add(k.cilindro(k.M[c], 0.62, 0.9, x, alto + 0.45, z), k.cilindro(k.M.oro, 0.26, 0.3, x, alto + 1, z)); }); g.position.set(q.x, 0, q.y);
      let e = ""; return { grupo: g, vivo(r) { const n = D.ESTADO.fuente(r); if (n !== e) { e = n; cara.userData.pintar(plano(r, { x: 0, y: 0 })); } } };
    },
    resistencia(p, { k, q: [a, b] }) {
      const cuerpo = k.mat(p.dano ? "#3a2c20" : "#dcc592", 0, 0.6), g = k.grupo(k.cilindro(cuerpo, 0.36, 1.7), k.cilindro(cuerpo, 0.46, 0.55, 0, 0.8), k.cilindro(cuerpo, 0.46, 0.55, 0, -0.8), k.esfera(cuerpo, 0.42, 0, 1.05), k.esfera(cuerpo, 0.42, 0, -1.05));
      bandas(p.o.ohm).map(colorBanda).forEach((c, i) => { const y = [0.82, 0.3, -0.12, -0.86][i], r = i === 0 || i === 3 ? 0.475 : 0.375; g.add(k.cilindro(k.mat(c, c === "#c9a227" ? 0.6 : 0, 0.45), r, 0.24, 0, y)); }); g.rotation.z = Math.PI / 2; return { grupo: k.dosPatas(a, b, k.grupo(g), { largo: 2.7, alto: 0.6 }) };
    },
    led(p, { k, q: [a, c] }) {
      const [, apagado, vivo] = LEDS[p.o.color], m = k.mat(p.dano ? "#2b2622" : apagado, 0, 0.18, { transparent: true, opacity: 0.86 }); m.emissive = new THREE.Color(vivo); m.emissiveIntensity = 0; const R = 0.98, domo = k.malla(new THREE.SphereGeometry(R, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.45), g = k.grupo(k.cilindro(m, 1.14, 0.35, 0, 0.18), k.cilindro(m, R, 1.1, 0, 0.9), domo, k.bloque(k.M.pata, 0.5, 0.8, 0.12, 0.2, 0.7), k.bloque(k.M.pata, 0.16, 1, 0.12, -0.35, 0.7)), luz = k.halo(vivo, 9), suelo = k.halo(vivo, 13, true);
      g.add(luz); luz.position.y = 1.5; const todo = k.dosPatas(a, c, g, { alto: 1.5, dePie: true }); suelo.position.set((a.x + c.x) / 2, CARA + 0.05, (a.z + c.z) / 2); todo.add(suelo);
      return { grupo: todo, vivo(r) { const l = r.c.brillo(r); m.emissiveIntensity = l * 1.1; luz.material.opacity = l * 0.6; suelo.material.opacity = l * 0.5; } };
    },
    potenciometro(p, { k, q: [a, c, b] }) {
      const ang = -Math.atan2(b.z - a.z, b.x - a.x), azul = k.mat("#2f6fb5", 0, 0.5), eje = k.grupo(k.cilindro(k.M.blanco, 1.35, 2.2, 0, 1.1), k.cilindro(k.M.blanco, 1.35, 0.1, 0, 2.2), k.bloque(k.M.negro, 0.28, 0.12, 1.1, 0, 2.24, -0.65)), g = k.grupo(k.bloque(azul, 5.2, 2.1, 4.2, 0, 1.25, -2.5), k.cilindro(k.M.gris, 1.6, 0.3, 0, 2.4, -2.5), eje, ...[-2, 0, 2].map((x) => k.alambre([V(x, -1.2, 0), V(x, 0.7, 0), V(x, 0.7, -0.6)], k.M.pata, 0.13)));
      eje.position.set(0, 2.4, -2.5); g.position.set(c.x, CARA, c.z); g.rotation.y = ang; let antes = null; return { grupo: g, vivo(r) { if (r.o.pos === antes) return false; antes = r.o.pos; eje.rotation.y = ((135 - 270 * antes) * Math.PI) / 180; return true; } };
    },
    pulsador(p, { k, q }) {
      const c = q[0].clone().add(q[3]).multiplyScalar(0.5), boton = k.cilindro(k.M.rojo, 0.8, 0.9, 0, 1.75), g = k.grupo(k.bloque(k.mat("#3b3d45", 0, 0.5), 2.5, 1.35, 2.5, 0, 0.7), k.bloque(k.M.gris, 2.3, 0.08, 2.3, 0, 1.4), boton); g.position.set(c.x, CARA, c.z); const patas = q.map((h) => k.alambre([h.clone().setY(CARA - 1), h.clone().setY(CARA + 0.3), V(c.x + (h.x - c.x) * 0.6, CARA + 0.3, c.z + (h.z - c.z) * 0.6)], k.M.pata, 0.13));
      let antes = null; return { grupo: k.grupo(g, patas), vivo(r) { const s = Boolean(r.o.apretado); if (s === antes) return false; antes = s; boton.position.y = s ? 1.4 : 1.75; return true; } };
    },
    sonda(p, m) { return MODELOS.cajita(p, m, "#3a3f5c"); },
    // Caja de mesa con la cara dibujada igual que en el plano y sus bornes encima
    cajita(p, { k, q, plano }, color, alto = 3.6) {
      const { w, h } = p.mesa, cara = k.lamina(w, h, 0, 0, plano(p, { x: 0, y: 0 })), g = k.grupo(k.bloque(k.mat(color, 0, 0.55), w, alto, h, w / 2, alto / 2, h / 2), cara, p.mesa.bornes.map(([x, z]) => k.cilindro(k.M.oro, 0.32, 0.9, x, alto + 0.45, z))); cara.position.set(w / 2, alto + 0.02, h / 2); g.position.set(q.x, 0, q.y); let e = ""; return { grupo: g, vivo(r) { const n = D.ESTADO[r.tipo] ? String(D.ESTADO[r.tipo](r)) : ""; if (n !== e) { e = n; cara.userData.pintar(plano(r, { x: 0, y: 0 })); } } };
    },
    electrolitico(p, { k, q: [a, b] }) {
      const r = p.o.f > 9e-4 ? 1.9 : p.o.f > 1.5e-4 ? 1.6 : 1.15, h = r * 2.5, g = k.grupo(k.cilindro(k.mat(p.dano ? "#3a2c26" : "#26334f", 0, 0.4), r, h, 0, h / 2), k.cilindro(k.M.pata, r * 0.86, 0.06, 0, h + 0.02)), franja = k.malla(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.94, 12, 1, true, Math.PI / 2 - 0.45, 0.9), k.mat("#d5dbe6", 0, 0.5, { side: THREE.DoubleSide }), 0, h / 2); g.add(franja); if (p.dano) g.add(k.esfera(k.M.quemado, r * 0.7, 0, h)); return { grupo: k.dosPatas(a, b, g, { alto: 0.35, dePie: true }) };
    },
    npn(p, { k, q: [e, b, c] }) {
      const s = new THREE.Shape(); s.moveTo(-0.92, 0.42); s.lineTo(0.92, 0.42); s.absarc(0, 0, 1.01, Math.asin(0.42), Math.PI - Math.asin(0.42), true); const geo = new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: false, curveSegments: 20 }); geo.rotateX(Math.PI / 2); const cuerpo = k.malla(geo, k.mat(p.dano ? "#3a2c26" : "#23242b", 0, 0.45), 0, 3.4, 0), g = k.grupo(cuerpo, [-1, 0, 1].map((x) => k.alambre([V(x, -1, 0), V(x, 0.7, 0), V(x * 0.5, 1.7, 0)], k.M.pata, 0.1))); g.position.set(b.x, CARA, b.z); g.rotation.y = -Math.atan2(c.z - e.z, c.x - e.x); return { grupo: g };
    },
    ldr(p, { k, q: [a, b] }) { const c = k.lamina(2.1, 2.1, -1.05, -1.05, D.DIBUJOS.ldr(p, [{ x: -0.5, y: 0 }, { x: 0.5, y: 0 }]), 48), g = k.grupo(k.cilindro(k.mat("#d9b8a0", 0, 0.5), 1.05, 0.7, 0, 0.35), c); c.position.y = 0.72; return { grupo: k.dosPatas(a, b, g, { alto: 1.6, dePie: true }) }; },
    ceramico(p, { k, q: [a, b] }) { const g = k.grupo(k.esfera(k.mat("#d98a3a", 0, 0.5), 1, 0, 0.8)); g.children[0].scale.set(0.95, 0.85, 0.42); return { grupo: k.dosPatas(a, b, g, { alto: 0.7, dePie: true }) }; },
    chip(p, { k, q, plano }) {
      const n = q.length, m = n / 2, c = q[0].clone().add(q[m]).multiplyScalar(0.5), g = k.grupo(k.bloque(k.mat(p.dano ? "#4a3428" : "#26272e", 0, 0.5), m + 0.1, 1.25, 2.44, 0, 1.05), k.cilindro(k.M.negro, 0.42, 0.06, -m / 2 + 0.02, 1.67)), pl = Array.from({ length: n }, (_, i) => ({ x: i < m ? i - (m - 1) / 2 : n - 1 - i - (m - 1) / 2, y: i < m ? 1.5 : -1.5 })), cara = k.lamina(m + 0.1, 2.44, -m / 2 - 0.05, -1.22, plano(p, pl), 44); cara.position.y = 1.7; g.add(cara);
      pl.forEach(({ x, y }) => g.add(k.bloque(k.M.pata, 0.42, 0.12, 0.42, x, 1.05, y * 0.94), k.bloque(k.M.pata, 0.3, 1.9, 0.12, x, 0.15, y))); g.position.set(c.x, CARA, c.z); g.rotation.y = -Math.atan2(q[m - 1].z - q[0].z, q[m - 1].x - q[0].x); return { grupo: g };
    },
    ne555(p, m) { return MODELOS.chip(p, m); },
    interruptor(p, { k, q: [a, c, b] }) { const palanca = k.bloque(k.M.negro, 0.9, 1.3, 0.62, 0, 1.7), g = k.grupo(k.bloque(k.M.gris, 3.3, 1.2, 1.56, 0, 0.65), palanca, [-1, 0, 1].map((x) => k.bloque(k.M.pata, 0.2, 1.4, 0.2, x, -0.4))); g.position.set(c.x, CARA, c.z); g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); let antes = null; return { grupo: g, vivo(r) { const s = Boolean(r.o.on); if (s === antes) return false; antes = s; palanca.position.x = s ? -0.55 : 0.55; return true; } }; },
    compuerta(p, m) { return MODELOS.chip(p, m); },
    uno(p, { k, q, plano }) {
      const placa = k.mat("#0f7d86", 0, 0.5), y0 = 1.5, cara = k.lamina(29.4, 21, -2.4, 0, plano(p, { x: 0, y: 0 }), 40), g = k.grupo(k.bloque(placa, 27, 0.63, 21, 13.5, y0, 10.5), k.bloque(k.M.gris, 6.4, 4.2, 4.8, 0.8, y0 + 2.4, 6), k.bloque(k.M.negro, 5.6, 4.3, 3.6, 2.1, y0 + 2.4, 17.8), k.bloque(k.mat("#26272e", 0, 0.5), 13.7, 1.3, 2.6, 19.45, y0 + 1.2, 14.6), k.bloque(k.M.gris, 1.6, 1.2, 3.4, 9.25, y0 + 0.9, 11), [[7.4, 1, 10], [18, 1, 8], [11, 20, 8], [20, 20, 6]].map(([x, z, n]) => k.bloque(k.M.negro, n, 3.3, 1, x + n / 2 - 0.5, y0 + 1.9, z)), k.cilindro(k.M.rojo, 0.7, 0.5, 2.3, y0 + 1.2, 1.8), [[1.5, 2.5], [25, 2.5], [1.5, 18.5], [25, 18.5]].map(([x, z]) => k.cilindro(k.M.blanco, 0.6, 1.2, x, 0.6, z)));
      cara.position.set(12.3, y0 + 0.33, 10.5); g.add(cara); const huecos = k.grupo(p.mesa.bornes.map(([x, z]) => k.bloque(k.M.gris, 0.36, 0.05, 0.36, x, y0 + 3.57, z))); g.add(huecos); g.position.set(q.x, 0, q.y); let e = ""; return { grupo: g, vivo(r) { const n = D.ESTADO.uno(r); if (n !== e) { e = n; cara.userData.pintar(plano(r, { x: 0, y: 0 })); } } };
    },
    cruce(p, { k, q }) {
      const { w, h } = p.mesa, g = k.grupo(k.bloque(k.mat("#5d7a52", 0, 0.9), w, 0.5, h, w / 2, 0.25, h / 2), k.bloque(k.mat("#3c3e48", 0, 0.9), 6, 0.06, h, 7.5, 0.53, h / 2), Array.from({ length: 5 }, (_, i) => k.bloque(k.M.blanco, 0.75, 0.05, 2.2, 5.27 + i * 1.1, 0.57, 8.1))), luz = (c, x, y, z) => { const m = k.mat("#222", 0, 0.4); m.emissive = new THREE.Color(c); m.emissiveIntensity = 0; g.add(k.esfera(m, 0.42, x, y, z)); return m; };
      const auto = k.grupo(k.bloque(k.mat("#5A64BF", 0.2, 0.4), 2.2, 0.9, 3.2, 0, 1.15), k.bloque(k.mat("#cfe4f5", 0.2, 0.2), 1.8, 0.7, 1.7, 0, 1.9, -0.2)), gente = k.grupo(k.cilindro(k.mat("#ED4329", 0, 0.6), 0.45, 1.3, 0, 1.2, 0, 0.3), k.esfera(k.mat("#d9a273", 0, 0.6), 0.42, 0, 2.2)); g.add(auto, gente, k.cilindro(k.M.gris, 0.12, 5, 12.3, 3, 5.6), k.bloque(k.M.negro, 1.2, 3.6, 0.8, 12.3, 5.8, 5.6), k.cilindro(k.M.gris, 0.12, 3.6, 1.9, 2.3, 6), k.bloque(k.M.negro, 1.1, 2.4, 0.8, 1.9, 4.6, 6));
      const m = [luz("#ff3b25", 12.3, 6.9, 6), luz("#ffcf2e", 12.3, 5.8, 6), luz("#4dff6a", 12.3, 4.7, 6), luz("#ff3b25", 1.9, 5.2, 6.4), luz("#4dff6a", 1.9, 4, 6.4)]; g.position.set(q.x, 0, q.y); return { grupo: g, vivo(r) { const s = r.s; [...(s.luces || "00000")].forEach((c, i) => { m[i].emissiveIntensity = c === "1" ? 1.6 : 0; }); const y = (((s.autos || 0) % 15) + 6) % 15 - 1.4; auto.position.z = Math.max(1.7, Math.min(h - 1.7, y)); auto.visible = y > 0.2 && y < h; auto.position.x = 7.5; gente.position.set(1.6 + (s.peaton || 0) * 11.8, 0, 8.1); return true; } };
    },
    rgb(p, { k, q }) {
      const c = q[0].clone().add(q[3]).multiplyScalar(0.5), m = k.mat("#e6e9f0", 0, 0.18, { transparent: true, opacity: 0.8 }); m.emissive = new THREE.Color("#000"); const g = k.grupo(k.cilindro(m, 1.14, 0.35, 0, 0.18), k.cilindro(m, 0.98, 1.1, 0, 0.9), k.malla(new THREE.SphereGeometry(0.98, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 1.45)), luz = k.halo("#ffffff", 9), suelo = k.halo("#ffffff", 13, true); g.position.set(c.x, CARA + 1.4, c.z); luz.position.y = 1.5; g.add(luz); suelo.position.set(c.x, CARA + 0.05, c.z);
      const patas = q.map((h, i) => k.alambre([h.clone().setY(CARA - 1), h.clone().setY(CARA + 0.6), V(c.x + (h.x - c.x) * 0.5, CARA + 1.5, c.z + (h.z - c.z) * 0.5)])); return { grupo: k.grupo(g, patas, suelo), vivo(r) { const l = r.c.luz(r), on = Math.max(...l); m.emissive.setRGB(...l); m.emissiveIntensity = on ? 1 : 0; if (on) { luz.material.color.setRGB(...l.map((v) => v / on)); suelo.material.color.copy(luz.material.color); } luz.material.opacity = on * 0.55; suelo.material.opacity = on * 0.45; } };
    },
    buzzer(p, { k, q: [a, b] }) { const g = k.grupo(k.cilindro(k.M.negro, 2.35, 3.2, 0, 1.6), k.cilindro(k.mat("#0a0a0d", 0, 0.9), 0.5, 0.06, 0, 3.22)); const onda = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.08, 40, 1, true), new THREE.MeshBasicMaterial({ color: "#0ED1FF", transparent: true, opacity: 0, side: THREE.DoubleSide })); onda.userData.nada = true; onda.position.y = 3.6; g.add(onda); let f = 0; return { grupo: k.dosPatas(a, b, g, { alto: 0.2, dePie: true }), vivo(r, dt) { f = r.s.f ? (f + dt * 2.5) % 1 : 0; onda.scale.setScalar(0.4 + f); onda.material.opacity = r.s.f ? 0.7 * (1 - f) : 0; } }; },
    termo(p, m) { return MODELOS.npn(p, m); },
    dht22(p, { k, q }) { const c = q[0].clone().add(q[3]).multiplyScalar(0.5), g = k.grupo(k.bloque(k.M.blanco, 6, 9.4, 3, 0, 5.4, -0.6), Array.from({ length: 5 }, (_, i) => Array.from({ length: 4 }, (_, j) => k.bloque(k.mat("#9da197", 0, 0.8), 0.6, 1.3, 0.06, -1.95 + i * 0.95, 2.6 + j * 1.9, 0.92))).flat(), [-1.5, -0.5, 0.5, 1.5].map((x) => k.bloque(k.M.pata, 0.22, 2, 0.12, x, 0, 0))); g.position.set(c.x, CARA, c.z); g.rotation.y = -Math.atan2(q[3].z - q[0].z, q[3].x - q[0].x); return { grupo: g }; },
    // Módulo plano: placa delgada con la cara dibujada y, encima, los bloques que sobresalen
    modulo(p, { k, q, plano }, color, bloques = [], alto = 1.2) { const { w, h } = p.mesa, y0 = 0.9, cara = k.lamina(w, h, 0, 0, plano(p, { x: 0, y: 0 }), 30), g = k.grupo(k.bloque(k.mat(color, 0, 0.55), w, 0.6, h, w / 2, y0, h / 2), [[1, 1], [w - 1, 1], [1, h - 1], [w - 1, h - 1]].map(([x, z]) => k.cilindro(k.M.blanco, 0.4, 0.6, x, 0.3, z)), bloques.map(([bw, bh, bx, bz, m]) => k.bloque(k.M[m || "negro"], bw, alto, bh, bx, y0 + 0.3 + alto / 2, bz)), p.mesa.bornes.map(([x, z]) => k.cilindro(k.M.oro, 0.16, 1.6, x, y0 + 1, z))); cara.position.set(w / 2, y0 + 0.32 + (bloques.length ? alto : 0), h / 2); g.add(cara); g.position.set(q.x, 0, q.y); let e = ""; return { grupo: g, vivo(r) { const n = D.ESTADO[r.tipo] ? String(D.ESTADO[r.tipo](r)) : ""; if (n !== e) { e = n; cara.userData.pintar(plano(r, { x: 0, y: 0 })); } } }; },
    lcd(p, m) { return MODELOS.modulo(p, m, "#1f7a48", [[26.6, 10.8, 17, 7]]); },
    hcsr04(p, { k, q }) { const c = q[0].clone().add(q[3]).multiplyScalar(0.5), metal = k.mat("#c3c9d4", 0.6, 0.35), g = k.grupo(k.bloque(k.mat("#1f5fae", 0, 0.5), 17.6, 7.8, 0.6, 0, 5.1, -0.6), [-5.1, 5.1].map((x) => { const t = k.cilindro(metal, 3.1, 4.6, x, 5.1, -3.1, 3.1, 32), r = k.cilindro(k.mat("#3a3d48", 0.2, 0.8), 2.6, 0.1, x, 5.1, -5.42); t.rotation.x = r.rotation.x = Math.PI / 2; return [t, r]; }).flat(), [-1.5, -0.5, 0.5, 1.5].map((x) => k.bloque(k.M.pata, 0.22, 2.6, 0.12, x, 0.2, 0))); g.position.set(c.x, CARA, c.z); g.rotation.y = -Math.atan2(q[3].z - q[0].z, q[3].x - q[0].x); return { grupo: g }; },
    regla(p, m) { const { k } = m, { w, h } = p.mesa, r = MODELOS.modulo(p, m, "#2d3040"), caja3 = k.bloque(k.mat("#d98a3a", 0, 0.6), 1.2, 4, 3.6, 0, 3.2, 3); r.grupo.add(caja3); const viva = r.vivo; return { grupo: r.grupo, vivo(q, dt) { viva(q, dt); const x = 2.5 + (Math.min(450, q.o.dist) / 450) * 30 + 0.55; if (caja3.position.x === x) return false; caja3.position.x = x; return true; } }; },
    hc595(p, m) { return MODELOS.chip(p, m); },
    seg7(p, { k, q, plano }) { const xs = q.map((h) => h.x), zs = q.map((h) => h.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, W = p.c.COMUN.length === 1 ? 5 : 19.8, dib = (r) => plano(r, q.map((h) => ({ x: h.x - cx, y: h.z - cz }))), cara = k.lamina(W, 7.5, -W / 2, -3.75, dib(p), 44, { roughness: 0.35 }), g = k.grupo(k.bloque(k.mat("#17181d", 0, 0.4), W, 3, 7.5, 0, 1.6), cara, q.map((h) => k.bloque(k.M.pata, 0.2, 1.6, 0.2, h.x - cx, -0.4, h.z - cz))); cara.position.y = 3.12; cara.material.emissive = new THREE.Color("#ffffff"); cara.material.emissiveMap = cara.material.map; cara.material.emissiveIntensity = 0.35; g.position.set(cx, CARA, cz); let e = ""; return { grupo: g, vivo(r) { const n = D.ESTADO[r.tipo](r); if (n !== e) { e = n; cara.userData.pintar(dib(r)); } } }; },
    seg7x4(p, m) { return MODELOS.seg7(p, m); },
    pir(p, { k, q }) { const c = q[1], luz = k.mat("#5a1c14", 0, 0.4), g = k.grupo(k.bloque(k.mat("#1f7a48", 0, 0.55), 12.4, 0.6, 9.2, 0, 4.2, -5), k.malla(new THREE.SphereGeometry(4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), k.mat("#f1f2ef", 0, 0.7), 0, 4.5, -5.2), k.esfera(luz, 0.4, -5, 4.7, -1.4), [-1, 0, 1].map((x) => k.bloque(k.M.pata, 0.2, 5, 0.2, x, 1.8, 0))); luz.emissive = new THREE.Color("#ff3b25"); g.position.set(c.x, CARA, c.z); g.rotation.y = -Math.atan2(q[2].z - q[0].z, q[2].x - q[0].x); return { grupo: g, vivo(r) { luz.emissiveIntensity = r.s.alto ? 1.5 : 0; } }; },
    pieza(p, m) { const { k } = m, r = MODELOS.modulo(p, m, "#2d3040"), gente = k.grupo(k.cilindro(k.mat("#5A64BF", 0, 0.7), 1.2, 3.4, 0, 2.6, 0, 0.8), k.esfera(k.mat("#d9a273", 0, 0.6), 0.95, 0, 5.2)); r.grupo.add(gente, k.bloque(k.M.blanco, 2.4, 3, 0.9, 12.5, 2.7, 12)); const viva = r.vivo; let antes = null; return { grupo: r.grupo, vivo(q, dt) { viva(q, dt); if (q.o.x === antes) return false; antes = q.o.x; gente.position.set(12.5 + (antes / 100) * 11, 0.6, 5); return true; } }; },
    maceta(p, { k, q }) {
      const tierra = k.mat("#6b4a2c", 0, 0.95), verde = k.mat("#4f9a45", 0, 0.7), sonda = k.mat(p.o.resistivo ? "#8a6a3a" : "#1b1c22", 0, 0.5), g = k.grupo(k.cilindro(k.mat("#b5562f", 0, 0.8), 5.2, 8, 7, 4, 9, 5.9, 36), k.cilindro(tierra, 5.1, 0.3, 7, 7.95, 9), k.bloque(sonda, 3.6, 7, 0.35, 7, 8.8, 7), k.bloque(k.M.negro, 4, 1.4, 1.2, 7, 12.6, 7), p.mesa.bornes.map(([x]) => k.cilindro(k.M.oro, 0.16, 1.2, x, 5.4, 1))), hojas = k.grupo([[-2.6, 0.5, 0.5], [2.8, -0.6, 1.4], [1, 0.4, 3]].map(([x, r, z]) => { const h = k.esfera(verde, 1.8, 7 + x, 10.6, 9 + z); h.scale.set(0.35, 1.3, 0.8); h.rotation.z = r; return h; })); g.add(hojas, k.bloque(k.M.negro, 5, 0.5, 1.6, 7, 4.6, 1)); g.position.set(q.x, 0, q.y); let antes = null;
      return { grupo: g, vivo(r) { if (r.o.hum === antes) return false; antes = r.o.hum; const h = antes / 100; tierra.color.setRGB(0.3 - 0.2 * h, 0.17 - 0.12 * h, 0.08 - 0.055 * h); verde.color.set(h < 0.2 ? "#a09a48" : "#4f9a45"); hojas.rotation.x = 0; hojas.position.y = h < 0.2 ? -0.7 : 0; return true; } };
    },
    oled(p, { k, q, plano }) { const c = q[0].clone().add(q[3]).multiplyScalar(0.5), dib = (r) => plano(r, [-1.5, -0.5, 0.5, 1.5].map((x) => ({ x, y: 0 }))), cara = k.lamina(10.6, 10.6, -5.3, -0.9, dib(p), 60, { roughness: 0.3 }), g = k.grupo(k.bloque(k.mat("#17304f", 0, 0.5), 10.6, 0.5, 10.6, 0, 3, 4.4), k.bloque(k.M.negro, 10.2, 0.4, 7.3, 0, 3.4, 4.95), cara, [-1.5, -0.5, 0.5, 1.5].map((x) => k.bloque(k.M.pata, 0.22, 4.2, 0.22, x, 1.2, 0))); cara.position.set(0, 3.62, 4.4); cara.material.emissive = new THREE.Color("#ffffff"); cara.material.emissiveMap = cara.material.map; cara.material.emissiveIntensity = 0.4; g.position.set(c.x, CARA, c.z); g.rotation.y = -Math.atan2(q[3].z - q[0].z, q[3].x - q[0].x); let e = ""; return { grupo: g, vivo(r) { const n = D.ESTADO.oled(r); if (n !== e) { e = n; cara.userData.pintar(dib(r)); } } }; },
    matriz(p, m) { const n = p.o.n || 1; return MODELOS.modulo(p, m, "#1f3f8a", Array.from({ length: n }, (_, i) => [12.4, 12.4, 8.8 + i * 12.6, 7]), 2.2); },
    servo(p, { k, q }) { const azul = k.mat("#3672d4", 0, 0.4, { transparent: true, opacity: 0.92 }), cuerno = k.grupo(k.bloque(k.M.blanco, 5.2, 0.5, 1.4, 1.9, 0), k.cilindro(k.M.blanco, 1, 0.7)), g = k.grupo(k.bloque(azul, 9, 8.6, 5.2, 8.7, 4.5, 5.1), k.bloque(azul, 13, 1, 5.2, 8.7, 6.2, 5.1), k.cilindro(azul, 2.5, 1.5, 11, 9.4, 5.1), k.cilindro(k.M.gris, 0.9, 1, 11, 10.5, 5.1), cuerno, [["#CEB143", 3.5], ["#ED4329", 5], ["#7a4a25", 6.5]].map(([c, z]) => k.tubo(k.mat(c, 0, 0.5), [V(1, 1.2, z), V(2.4, 1.4, z), V(4.3, 2, 4.4 + (z - 3.5) * 0.4)], 0.22)), p.mesa.bornes.map(([x, z]) => k.cilindro(k.M.oro, 0.25, 1, x, 1.4, z))); cuerno.position.set(11, 11.2, 5.1); g.position.set(q.x, 0, q.y); let a = null; return { grupo: g, vivo(r) { if (r.s.ang === a) return false; a = r.s.ang; cuerno.rotation.y = ((180 - (a ?? 90)) * Math.PI) / 180; return true; } }; },
    diodo(p, { k, q: [a, b] }) { const g = k.grupo(k.cilindro(k.mat(p.o.modelo === "1N4148" ? "#c65a34" : "#24252c", 0, 0.5), 0.42, 2.1), k.cilindro(k.mat("#d5dbe6", 0, 0.5), 0.435, 0.28, 0, -0.68)); g.rotation.z = Math.PI / 2; return { grupo: k.dosPatas(a, b, k.grupo(g), { largo: 2.1, alto: 0.5 }) }; },
    mosfet(p, { k, q: [g0, d, s] }) { const g = k.grupo(k.bloque(k.mat(p.dano ? "#3a2c26" : "#23242b", 0, 0.45), 3.9, 3.6, 1.6, 0, 3.6, -0.6), k.bloque(k.M.gris, 3.9, 6, 0.5, 0, 5, -1.6), [-1, 0, 1].map((x) => k.bloque(k.M.pata, 0.28, 3, 0.18, x, 0.6, 0))); g.position.set(d.x, CARA, d.z); g.rotation.y = -Math.atan2(s.z - g0.z, s.x - g0.x); return { grupo: g }; },
    motor(p, { k, q }) { const metal = k.mat("#b9c0cc", 0.6, 0.35), cuerpo = k.cilindro(metal, 2.9, 6.4), helice = k.grupo([0, 1, 2].map((i) => { const h = k.bloque(k.M.rojo, 0.2, 3.8, 1, 0, 2.1); const w = k.grupo(h); w.rotation.x = (i * Math.PI * 2) / 3; h.rotation.y = 0.5; return w; }), k.cilindro(k.M.negro, 0.5, 1)); cuerpo.rotation.z = Math.PI / 2; cuerpo.position.set(6.2, 3.6, 4.5); helice.children[3].rotation.z = Math.PI / 2; helice.position.set(11, 3.6, 4.5); const eje = k.cilindro(k.M.gris, 0.25, 2.4, 10, 3.6, 4.5); eje.rotation.z = Math.PI / 2; const g = k.grupo(cuerpo, eje, helice, k.bloque(k.M.negro, 5, 0.8, 5, 6.2, 0.4, 4.5), k.tubo(k.M.rojo, [V(1, 1.4, 3), V(2, 2.4, 3.3), V(3.1, 3.6, 3.8)], 0.2), k.tubo(k.M.negro, [V(1, 1.4, 6), V(2, 2.4, 5.7), V(3.1, 3.6, 5.2)], 0.2), p.mesa.bornes.map(([x, z]) => k.cilindro(k.M.oro, 0.25, 1, x, 1.4, z))); g.position.set(q.x, 0, q.y); return { grupo: g, vivo(r, dt) { const v = Math.max(-22, Math.min(22, r.s.w || 0)); helice.rotation.x += v * dt; return false; } }; },
    puente(p, m) { return p.o.modelo === "L298N" ? MODELOS.modulo(p, m, "#a3271f", [[4, 1.4, 7, 0.9, "gris"]], 4) : MODELOS.modulo(p, m, "#1d2c5e"); },
  };

  /* ---------- Escena ---------- */

  function crear(caja, app) {
    let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
    caja.append(renderer.domElement); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 600), k = crearKit(); Visor3D.estudio(renderer, scene); scene.environmentIntensity = 0.55; const sol = new THREE.DirectionalLight("#ffffff", 1.7); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0012; sol.shadow.normalBias = 0.06; scene.add(sol, sol.target);
    const mesa = k.malla(new THREE.PlaneGeometry(700, 700), k.mat("#3a3a48", 0, 0.95)); mesa.rotation.x = -Math.PI / 2; mesa.castShadow = false; const gPlaca = new THREE.Group(), gPartes = new THREE.Group(), gCables = new THREE.Group(), gEncima = new THREE.Group(); scene.add(mesa, gPlaca, gPartes, gCables, gEncima);
    let modelos = new Map(), cables = [], placaDe = null, dentro = null, activa = false, sucio = true; const ojo = { yaw: 0, pitch: 58, d: 60, c: V(0, 0, 0) }, meta = { yaw: 0, pitch: 58, d: 60, c: V(0, 0, 0) };

    const alturaBorne = (punto) => { const [id] = BancoElectronica.partir(punto), p = app.b.parte(id); return p ? (p.mesa.altura || 3.6) + 0.95 : CARA; };
    const p3 = (punto) => { const l = app.lugar(punto); return V(l.x, app.b.placa.agujeros.has(punto) ? CARA : alturaBorne(punto), l.y); };
    const botar = (g) => { g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.userData.pintar) o.material.map.dispose(); }); g.removeFromParent(); };

    function pintarPlaca() {
      const P = app.b.placa, si = document.getElementById("por-dentro").getAttribute("aria-pressed") === "true"; if (placaDe === P && dentro === si) return; [...gPlaca.children].forEach(botar); placaDe = P; dentro = si;
      const w = P.ancho + 1.2, h = P.alto + 2.6; gPlaca.add(k.bloque(k.M.blanco, w, CARA, 8 + 1.3, P.ancho / 2, CARA / 2, 8 - (8 + 1.3) / 2 + 0), k.bloque(k.M.blanco, w, CARA, P.alto + 1.3 - 9, P.ancho / 2, CARA / 2, (9 + P.alto + 1.3) / 2), k.bloque(k.M.blanco, w, CARA - 1.1, 1, P.ancho / 2, (CARA - 1.1) / 2, 8.5)); const t = k.lamina(w, h, -0.6, -1.3, D.placa(P) + (si ? `<g opacity=".55">${D.uniones(P)}</g>` : ""), w > 40 ? 40 : 56); t.position.set(P.ancho / 2, CARA + 0.012, P.alto / 2); t.userData.alPintar = () => { sucio = true; }; gPlaca.add(t);
    }

    /* Cables */

    const reloj = { value: 0 };
    function materialCable(color) {
      const m = k.mat(color, 0, 0.4), u = { fase: { value: 0 }, fuerza: { value: 0 } }; m.userData.u = u; m.defines = { USE_UV: "" };
      m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float fase; uniform float fuerza;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat onda = abs(fract(vUv.x - fase) - 0.5) * 2.0; float brillo = smoothstep(0.72, 0.95, onda) * fuerza; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), brillo * 0.7); totalEmissiveRadiance += vec3(1.0) * brillo * 0.55;"); }; m.customProgramCacheKey = () => "cable-lab"; return m;
    }
    function hilo(w, i) {
      const a = p3(w.a), b = p3(w.b), d = Math.hypot(a.x - b.x, a.z - b.z), alto = Math.max(a.y, b.y) + 1.1 + Math.min(7, d * 0.2) + (i % 4) * 0.35, lado = V(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(Math.min(1.6, d * 0.07) * (i % 2 ? -1 : 1)), en = (p, y) => p.clone().setY(y), baja = (p) => (p.y > CARA + 0.1 ? p.y - 0.5 : CARA - 0.9);
      const pts = [en(a, baja(a)), en(a, a.y + 0.7), a.clone().lerp(b, 0.22).add(lado).setY(alto), a.clone().lerp(b, 0.78).add(lado).setY(alto), en(b, b.y + 0.7), en(b, baja(b))]; if (d < 7) pts.splice(2, 2, a.clone().lerp(b, 0.5).setY(alto - 0.4));
      const c = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.45), g = new THREE.TubeGeometry(c, Math.max(24, Math.round(d * 2.4)), 0.21, 8), l = c.getLength(), uv = g.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setX(j, (uv.getX(j) * l) / 2.2); const o = k.malla(g, materialCable(app.CABLE[w.color])); o.userData.cable = w; return o;
    }

    function pintar() {
      pintarPlaca(); [...gPartes.children].forEach(botar); [...gCables.children].forEach(botar); modelos = new Map(); const plano = (p, q) => D.DIBUJOS[p.tipo](p, q, app.b);
      app.b.puestas.forEach((p) => { const hace = MODELOS[p.tipo] || MODELOS.generica, q = p.mesa ? app.lugares.get(p.id) : p.c.patas.map((c) => p3(p.agujeros[c])), r = hace(p, { k, q, plano, app, CARA, V }); r.grupo.userData.parte = p.id; r.grupo.traverse((o) => { if (o.userData.pintar) o.userData.alPintar = () => { sucio = true; }; }); gPartes.add(r.grupo); modelos.set(p.id, r); });
      cables = app.b.cables.map((w, i) => { const o = hilo(w, i); gCables.add(o); return { w, o }; }); encima(); sucio = true; renderer.shadowMap.needsUpdate = true;
    }

    /* Marcas: metas, lo elegido y la columna que se toca */

    const anillo = (r, color) => { const pts = Array.from({ length: 24 }, (_, i) => V(Math.cos((i / 24) * Math.PI * 2) * r, 0, Math.sin((i / 24) * Math.PI * 2) * r)), o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.11, 6, true), new THREE.MeshBasicMaterial({ color, transparent: true })); o.userData.nada = true; return o; };
    function encima() {
      [...gEncima.children].forEach(botar); const { mano, b } = app, poner = (q, r, c, late) => { if (!q || !b.existe(q)) return; const o = anillo(r, c), l = p3(q); o.position.copy(l).setY(l.y + 0.12); o.userData.late = late; gEncima.add(o); }; app.metas.forEach((q) => { if (!(mano && mano.primera === q)) poner(q, 0.7, "#0ED1FF", true); }); if (mano) { poner(mano.a, 0.6, "#0ED1FF"); poner(mano.primera, 0.6, "#0ED1FF"); }
      const tiras = [app.sobre, mano && mano.a].filter((q) => q && b.placa.agujeros.has(q)); if (app.sobre) poner(app.sobre, 0.5, "#ffffff"); if (mano && mano.id && app.sobre && !b.parte(mano.id).c.flexible) { const h = b.huella(b.parte(mano.id), app.sobre, mano.giro || 0); if (h) Object.values(h).forEach((q) => poner(q, 0.5, "#0ED1FF")); }
      tiras.forEach((q) => { const t = b.tira(q), l = [...b.placa.agujeros.values()].filter((h) => h.tira === t), a = l[0], z = l[l.length - 1], o = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(a.x - z.x) + 0.8, Math.abs(a.y - z.y) + 0.8), new THREE.MeshBasicMaterial({ color: "#0ED1FF", transparent: true, opacity: 0.32, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set((a.x + z.x) / 2, CARA + 0.04, (a.y + z.y) / 2); gEncima.add(o); });
      if (app.cableMalo) { const o = hilo(app.cableMalo, b.cables.indexOf(app.cableMalo)); o.material = new THREE.MeshBasicMaterial({ color: "#ED4329", transparent: true, opacity: 0.55 }); o.scale.setScalar(1.001); gEncima.add(o); }
      if (app.modo === "medir") ["negra", "roja"].forEach((s) => { const q = app.sondas[s]; if (!q || !b.existe(q)) return; const l = p3(q), o = k.grupo(k.cilindro(k.M.pata, 0.08, 1.2, 0, 0.6), k.cilindro(k.M[s === "roja" ? "rojo" : "negro"], 0.3, 4, 0, 3, 0, 0.42)); o.position.copy(l); o.rotation.set(0.3, 0, s === "roja" ? -0.35 : 0.35); gEncima.add(o); }); sucio = true;
    }

    /* Cámara */

    function centrar() { const m = app.marco; meta.c.set(m.x + m.w / 2, 1, m.y + m.h / 2); meta.yaw = 0; meta.pitch = 56; const t = Math.tan((camera.fov * Math.PI) / 360), porAncho = m.w / 2 / t / camera.aspect, porAlto = (m.h * 0.86) / 2 / t; meta.d = Math.max(porAncho, porAlto) + m.h * 0.34; }
    function medir() { const w = caja.clientWidth, h = caja.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); centrar(); Object.assign(ojo, { yaw: meta.yaw, pitch: meta.pitch, d: meta.d }); ojo.c.copy(meta.c); sucio = true; }
    function mirar() { const y = (ojo.yaw * Math.PI) / 180, p = (ojo.pitch * Math.PI) / 180; camera.position.set(ojo.c.x + Math.sin(y) * Math.cos(p) * ojo.d, ojo.c.y + Math.sin(p) * ojo.d, ojo.c.z + Math.cos(y) * Math.cos(p) * ojo.d); camera.lookAt(ojo.c); camera.updateMatrixWorld(); }
    function tema() { const c = getComputedStyle(document.documentElement).getPropertyValue("--panel-2").trim(); mesa.material.color.set(c); sucio = true; }
    function iluminar() { const m = app.marco, r = Math.max(m.w, m.h) * 0.62; sol.target.position.set(m.x + m.w / 2, 0, m.y + m.h / 2); sol.position.copy(sol.target.position).add(V(-r * 0.55, r * 1.5, -r * 0.35)); Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 }); sol.shadow.camera.updateProjectionMatrix(); sol.target.updateMatrixWorld(); }

    /* Elegir con el dedo o el mouse: el agujero más cercano en pantalla, o la parte que está delante */

    const rayo = new THREE.Raycaster(), tmp = V(0, 0, 0);
    function bajo(e) {
      const r = renderer.domElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, cerca = e.pointerType === "mouse" ? 13 : 24; rayo.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, 1 - (y / r.height) * 2), camera);
      let punto = null, mejor = cerca, prof = 0; const ver = (id, l, radio = cerca) => { tmp.copy(l).project(camera); const d = Math.hypot(((tmp.x + 1) / 2) * r.width - x, ((1 - tmp.y) / 2) * r.height - y) * (app.metas.includes(id) ? 0.45 : 1); if (d < Math.min(radio, mejor)) { mejor = d; punto = id; prof = camera.position.distanceTo(l); } };
      app.b.placa.agujeros.forEach((h) => ver(h.id, V(h.x, CARA, h.y))); app.b.puestas.forEach((p) => { if (p.mesa) p.c.patas.forEach((c) => ver(`${p.id}.${c}`, p3(`${p.id}.${c}`))); });
      const toca = rayo.intersectObjects(gPartes.children, true).find((q) => !q.object.userData.nada), dueno = (o) => { while (o && !o.userData.parte) o = o.parent; return o && o.userData.parte; }; let parte = toca && dueno(toca.object); if (parte && punto) { const delante = toca.distance < prof - 0.7, borne = !app.b.placa.agujeros.has(punto); if (borne || (app.mano && !app.b.ocupado(punto)) || app.modo === "medir" || app.metas.includes(punto) || !delante) parte = null; else punto = null; }
      const w = app.modo === "borrar" && rayo.intersectObjects(gCables.children, false)[0]; return { punto, parte, cable: w && w.object.userData.cable };
    }
    const dedos = new Map(); let gesto = null; const el = renderer.domElement;
    el.addEventListener("pointerdown", (e) => {
      el.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e); if (dedos.size === 2) { if (gesto && gesto.apreta) app.apretar(gesto.apreta, false); const [a, b] = [...dedos.values()]; gesto = { pinza: true, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; return; }
      gesto = { x: e.clientX, y: e.clientY, yaw: meta.yaw, pitch: meta.pitch, mueve: e.button === 2 || e.shiftKey, ...bajo(e) }; const p = gesto.parte && app.b.parte(gesto.parte); if (p && p.mando && p.mando.tipo === "boton" && app.modo === "montar" && !app.mano) { gesto.apreta = gesto.parte; app.apretar(gesto.parte, true); }
    });
    const correrCentro = (dx, dy) => { const y = (meta.yaw * Math.PI) / 180, f = (meta.d * 2 * Math.tan((camera.fov * Math.PI) / 360)) / caja.clientHeight; meta.c.x -= (dx * Math.cos(y) + dy * Math.sin(y)) * f; meta.c.z -= (-dx * Math.sin(y) + dy * Math.cos(y)) * f; };
    el.addEventListener("pointermove", (e) => {
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, e); if (gesto && gesto.pinza) { if (dedos.size < 2) return; const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), x = (a.clientX + b.clientX) / 2, y = (a.clientY + b.clientY) / 2; zoom(gesto.d / Math.max(20, d)); correrCentro(x - gesto.x, y - gesto.y); Object.assign(gesto, { d, x, y }); return; }
      if (gesto) { const dx = e.clientX - gesto.x, dy = e.clientY - gesto.y; if (!gesto.movido && Math.hypot(dx, dy) < 7) return; gesto.movido = true; if (gesto.apreta) return; if (gesto.mueve) { correrCentro(dx, dy); gesto.x = e.clientX; gesto.y = e.clientY; return; } meta.yaw = gesto.yaw - dx * 0.35; meta.pitch = clamp(gesto.pitch + dy * 0.3, 12, 89); return; }
      if (e.pointerType === "mouse") { const q = bajo(e), antes = app.sobre; app.sobre = q.punto; el.style.cursor = q.punto || q.parte || q.cable ? "pointer" : "grab"; if (antes !== app.sobre) app.pintarEncima(); }
    });
    const levantar = (e) => { dedos.delete(e.pointerId); const g = gesto; if (!g || g.pinza) { if (!dedos.size) gesto = null; return; } gesto = null; if (g.apreta) { setTimeout(() => app.apretar(g.apreta, false), 60); if (app.elegida !== g.apreta) app.tocarParte(g.apreta); return; } if (g.movido || e.type === "pointercancel") return; if (g.cable) app.quitarCable(g.cable); else if (g.punto) app.tocarPunto(g.punto); else if (g.parte) app.tocarParte(g.parte); else app.fondo(); };
    el.addEventListener("pointerup", levantar); el.addEventListener("pointercancel", levantar); el.addEventListener("contextmenu", (e) => e.preventDefault()); el.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(Math.exp(e.deltaY * 0.004)); }, { passive: false }); const zoom = (f) => { meta.d = clamp(meta.d * f, 10, 260); };

    /* Cuadro */

    const quieto = matchMedia("(prefers-reduced-motion: reduce)"); let huella = "";
    function cuadro(dt) {
      const f = quieto.matches ? 1 : 1 - Math.exp(-dt * 12); ["yaw", "pitch", "d"].forEach((c) => { ojo[c] += (meta[c] - ojo[c]) * f; }); ojo.c.lerp(meta.c, f); reloj.value += dt; mirar(); let mueve = false; const claro = (app.p.controles || []).includes("lux") ? 1 - 1.35 * D.penumbra(app.b.ambiente.lux) : 1; sol.intensity = 1.7 * claro; scene.environmentIntensity = 0.55 * claro; modelos.forEach((r, id) => { if (r.vivo && r.vivo(app.b.parte(id), dt)) mueve = true; }); if (mueve) renderer.shadowMap.needsUpdate = true;
      scene.traverse((o) => { if (o.userData.mira) { o.parent.getWorldQuaternion(o.quaternion).invert().multiply(camera.quaternion); } if (o.userData.late) o.material.opacity = quieto.matches ? 1 : 0.55 + 0.45 * Math.sin(reloj.value * 6); });
      cables.forEach(({ w, o }) => { const i = (app.corrientes && app.corrientes.get(w)) || 0, a = Math.abs(i), u = o.material.userData.u; u.fuerza.value = a < 2e-5 ? 0 : 1; if (!quieto.matches) u.fase.value += Math.sign(i) * clamp(1.2 + 1.1 * Math.log10(a / 1e-4 || 1e-9), 0.4, 6) * dt * 0.5; }); if (sucio) { renderer.shadowMap.needsUpdate = true; sucio = false; } renderer.render(scene, camera);
    }
    const ojoCaja = new ResizeObserver(() => { if (activa) medir(); }); ojoCaja.observe(caja);
    return { get activa() { return activa; }, activar(si) { activa = si; if (si) { tema(); pintar(); iluminar(); medir(); } }, pintar() { if (!activa) return; pintar(); iluminar(); }, encima() { if (activa) encima(); }, medir() { if (activa) medir(); }, cuadro, zoom, centrar, tema, enPantalla(punto) { const r = renderer.domElement.getBoundingClientRect(), l = p3(punto).project(camera); return { x: r.left + ((l.x + 1) / 2) * r.width, y: r.top + ((1 - l.y) / 2) * r.height }; } };
  }

  return { crear, MODELOS, CARA };
})();
