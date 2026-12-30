/* Visor 3D de los laboratorios, a escala: 1 unidad = 1 m. x va a lo ancho, y hacia arriba y z se aleja de quien mira.
   Aquí están las piezas para dibujar y la vista, que sirve a todos los pliegos. Las escenas van aparte (empalmes3d.js, escenas-ric02.js…) y cada una tiene:
     encuadre(k, e, foco)  { c: centro, r: radio que debe caber, yaw, pitch }
     fijo(k, D)            lo que no cambia en todo el laboratorio
     vivo(e, k, D)         lo que depende de lo elegido. D.pieza(campo, ...objetos) lo deja tocable y D.chip(punto, texto, campo) lo rotula; D.mas() agrega sin más
     agarres               { nombre: { z(e, k), al(x, y, e, k), base? } } lo que se arrastra en un plano de frente. al devuelve los campos nuevos
     sigue, bajo           si la cámara va al campo que se toca, y cuánto puede mirar desde abajo, en grados
   k son los datos del lugar y e, lo elegido. */
const Escenas3D = (() => {
  "use strict";

  const { num } = CalculoLaboratorios, GRADO = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new THREE.Vector3(x, y, -z), mt = (v, d = 2) => `${num(v, d)} m`;

  /* ---------- Piezas comunes ---------- */

  function crearDibujo() {
    const taller = Aparatos3D.crearTaller(), { K, fundir } = taller, { mat } = K;
    const M = {
      muro: mat("#EAEEF4", 0, 0.85), muro2: mat("#D7E0EC", 0, 0.85), techo: mat("#485199", 0, 0.7), vidrio: mat("#8fa9d6", 0.3, 0.2), marco: mat("#63627C", 0, 0.6), puerta: mat("#8a6a4f", 0, 0.7), pasto: mat("#7d9a5b", 0, 0.95), vecino: mat("#66794f", 0, 0.95), calle: mat("#3c3f52", 0, 0.95), vereda: mat("#a9b1c1", 0, 0.9), raya: mat("#EAEEF4", 0, 0.8), hormigon: mat("#9aa2b2", 0, 0.85),
      madera: mat("#a07f5f", 0, 0.8), acero: mat("#b4bcc9", 0.5, 0.4), negro: mat("#1c1c28", 0, 0.5), blanco: mat("#F4F6FA", 0, 0.5), rojo: mat("#ED4329", 0, 0.5), verde: mat("#3E9B4F", 0, 0.5), azul: mat("#5A64BF", 0, 0.5), agua: mat("#2f8fd0", 0.1, 0.3), oro: mat("#CEB143", 0, 0.5), cobre: mat("#c8743c", 0.6, 0.35), tierra: mat("#7a5c47", 0, 1), tierra2: mat("#6b4f3c", 0, 1), piel: mat("#c99b7a", 0, 0.7), gris: mat("#4a4e66", 0, 0.6), teja: mat("#b5523b", 0, 0.8),
      caja: mat("#dfe5ee", 0, 0.35), mica: mat("#9fd3ea", 0.1, 0.1, { transparent: true, opacity: 0.35 }), zona: mat("#0ED1FF", 0, 0.8, { transparent: true, opacity: 0.16, depthWrite: false }), libre: mat("#92C21D", 0, 0.8, { transparent: true, opacity: 0.32, depthWrite: false }), linea: new THREE.MeshBasicMaterial({ color: "#0ED1FF" }), lineaV: new THREE.MeshBasicMaterial({ color: "#92C21D" }), lineaR: new THREE.MeshBasicMaterial({ color: "#ED4329" }), guia: new THREE.MeshBasicMaterial({ color: "#CEB143" }), pantalla: new THREE.MeshBasicMaterial({ color: "#92C21D" }),
    };
    const malla = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, -z); o.castShadow = !m.transparent && !m.isMeshBasicMaterial; o.receiveShadow = true; return o; }, grupo = (...l) => { const g = new THREE.Group(); l.flat(3).forEach((o) => o && g.add(o)); return g; };
    // Bloque por sus límites, cilindro de pie sobre su base, esfera, y tubo por una lista de puntos
    const bloque = (m, [x0, x1], [y0, y1], [z0, z1]) => malla(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), pilar = (m, r, h, x, y, z, r2 = r, lados = 20) => malla(new THREE.CylinderGeometry(r2, r, h, lados), m, x, y + h / 2, z), esfera = (m, r, x, y, z) => malla(new THREE.SphereGeometry(r, 20, 14), m, x, y, z);
    class Recta extends THREE.Curve { constructor(l) { super(); this.l = l; this.d = [0]; for (let i = 1; i < l.length; i++) this.d.push(this.d[i - 1] + l[i].distanceTo(l[i - 1])); } getPoint(t, s = new THREE.Vector3()) { const q = t * this.d[this.d.length - 1]; let i = 1; while (i < this.d.length - 1 && this.d[i] < q) i++; return s.lerpVectors(this.l[i - 1], this.l[i], clamp((q - this.d[i - 1]) / (this.d[i] - this.d[i - 1] || 1), 0, 1)); } getPointAt(t, s) { return this.getPoint(t, s); } }
    // Los codos se redondean un poco para que el tubo no se quiebre
    const suave = (l, r) => (l.length < 3 || !r ? l : l.flatMap((p, i) => { if (!i || i === l.length - 1) return [p]; const a = l[i - 1].clone().sub(p), b = l[i + 1].clone().sub(p), k = Math.min(r, a.length() / 2.1, b.length() / 2.1); a.setLength(k).add(p); b.setLength(k).add(p); return [0, 0.25, 0.5, 0.75, 1].map((t) => a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * t * (1 - t)).addScaledVector(b, t * t)); }));
    const tubo = (m, r, puntos, codo = r * 4) => { const l = suave(puntos.map((p) => V(...p)), codo), o = new THREE.Mesh(new THREE.TubeGeometry(new Recta(l), Math.max(2, l.length * 3), r, 8), m); o.castShadow = !m.isMeshBasicMaterial; return o; };
    const prisma = (m, puntos, [x0, x1]) => { const s = new THREE.Shape(); puntos.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false }), m); o.rotation.y = Math.PI / 2; o.position.x = x0; o.castShadow = o.receiveShadow = true; return o; }; // sección en el plano z-y, a lo largo de x
    const letrero = (t, w, h, x, y, z, color = "#303030") => { const o = taller.letrero(t, w * 10, h * 10, 0, 0, 0, { color }); o.scale.setScalar(0.1); o.position.set(x, y, -z + 0.012); return o; };

    function casa({ x, z, w, d, h, color = M.muro, techo = M.techo, sinTecho = false, ventanas = true }) {
      const x0 = x - w / 2, x1 = x + w / 2, l = [bloque(color, [x0, x1], [0, h], [z, z + d])], pisos = h > 4.4 ? 2 : 1, alto = d * 0.22;
      if (!sinTecho) l.push(prisma(techo, [[-(z - 0.45), h], [-(z + d / 2), h + alto + 0.12], [-(z + d + 0.45), h], [-(z + d + 0.45), h + 0.14], [-(z + d / 2), h + alto + 0.3], [-(z - 0.45), h + 0.14]].map(([a, y]) => [-a, y]), [x0 - 0.35, x1 + 0.35]), prisma(color, [[z + 0.01, h], [z + d / 2, h + alto + 0.1], [z + d - 0.01, h]], [x0, x1]));
      if (ventanas) for (let p = 0; p < pisos; p++) { const y = p * (h / pisos); [-0.34, 0.34].forEach((f) => { if (!p && f > 0 && w < 6) return; const cx = x + f * w * 0.86, a = Math.min(0.75, w * 0.09); l.push(bloque(M.marco, [cx - a - 0.05, cx + a + 0.05], [y + 0.95, y + 2.05], [z - 0.03, z]), bloque(M.vidrio, [cx - a, cx + a], [y + 1, y + 2], [z - 0.05, z])); }); if (!p) l.push(bloque(M.puerta, [x - w * 0.06 - 0.45, x - w * 0.06 + 0.45], [0, 2.05], [z - 0.05, z])); }
      return l;
    }
    // Caja de empalme con su medidor. mira: 1 hacia la calle, -1 hacia el patio
    function medidor(x, y, z, mira = 1, escala = 1) {
      const g = grupo(bloque(M.caja, [-0.125, 0.125], [0, 0.45], [-0.16, 0]), bloque(M.negro, [-0.095, 0.095], [0.17, 0.4], [-0.166, -0.16]), bloque(M.blanco, [-0.075, 0.075], [0.2, 0.37], [-0.172, -0.16]), bloque(M.pantalla, [-0.05, 0.05], [0.3, 0.345], [-0.175, -0.17]), bloque(M.negro, [-0.03, 0.03], [0.04, 0.12], [-0.166, -0.16]), bloque(M.mica, [-0.1, 0.1], [0.16, 0.41], [-0.18, -0.176]));
      g.scale.setScalar(escala); if (mira < 0) g.rotation.y = Math.PI; g.position.set(x, y, -z); return g;
    }
    const persona = (x, z, m = M.azul, giro = 0) => { const g = grupo(pilar(M.gris, 0.09, 0.8, -0.1, 0, 0), pilar(M.gris, 0.09, 0.8, 0.1, 0, 0), pilar(m, 0.17, 0.62, 0, 0.8, 0, 0.21), pilar(m, 0.055, 0.55, -0.25, 0.85, 0), pilar(m, 0.055, 0.55, 0.25, 0.85, 0), esfera(M.piel, 0.13, 0, 1.58, 0), pilar(M.oro, 0.14, 0.07, 0, 1.63, 0, 0.12)); g.position.set(x, 0, -z); g.rotation.y = giro; return g; };
    const arbol = (x, z, s = 1) => [pilar(M.madera, 0.11 * s, 1.3 * s, x, 0, z, 0.08 * s, 10), pilar(M.vecino, 1 * s, 1.6 * s, x, 1.1 * s, z, 0.55 * s, 9), pilar(M.vecino, 0.75 * s, 1.5 * s, x, 2.3 * s, z, 0.05, 9)];
    // Cota: línea fina con sus topes
    const cota = (a, b, m = M.linea, r = 0.018, k = 0.12) => { const p = V(...a), q = V(...b), u = q.clone().sub(p).normalize(), t = Math.abs(u.y) > 0.5 ? [k, 0, 0] : [0, k, 0], tope = (z) => tubo(m, r, [[z[0] - t[0], z[1] - t[1], z[2]], [z[0] + t[0], z[1] + t[1], z[2]]]); return [tubo(m, r, [a, b]), tope(a), tope(b)]; };
    const reja = (x0, x1, porton, m = M.marco) => { const l = [], a = porton - 1.5, b = porton + 1.5, tramo = (p, q) => { if (q - p < 0.3) return; [0.35, 1.15].forEach((y) => l.push(bloque(m, [p, q], [y, y + 0.05], [-0.02, 0.02]))); for (let x = p; x <= q + 1e-6; x += 0.25) l.push(bloque(m, [x - 0.012, x + 0.012], [0.05, 1.4], [-0.012, 0.012])); }; tramo(x0, a); tramo(b, x1); [a, b].forEach((x) => l.push(bloque(M.hormigon, [x - 0.12, x + 0.12], [0, 1.6], [-0.12, 0.12]))); const hoja = grupo(bloque(m, [0, 1.35], [0.25, 0.32], [-0.02, 0.02]), bloque(m, [0, 1.35], [1.2, 1.27], [-0.02, 0.02]), ...[0, 1, 2, 3, 4, 5].map((i) => bloque(m, [i * 0.26, i * 0.26 + 0.03], [0.25, 1.27], [-0.02, 0.02]))); hoja.position.set(a + 0.12, 0, 0); hoja.rotation.y = 1.15; l.push(hoja); return l; };
    const poste = (x, z, h, alto = h + 1.2) => [pilar(M.hormigon, 0.17, alto, x, 0, z, 0.1), bloque(M.acero, [x - 0.12, x + 0.12], [h - 0.06, h + 0.06], [z - 0.05, z + 0.22])];
    // Calle y vereda delante del cierre, con pasto adentro
    const suelo = (x0, x1, calle, fondo, predio) => [bloque(M.calle, [x0, x1], [-0.3, -0.1], [-calle, -1.8]), bloque(M.vereda, [x0, x1], [-0.3, 0], [-1.8, 0]), bloque(M.vereda, [x0, x1], [-0.3, 0], [-calle - 1.6, -calle]), ...(predio ? [bloque(M.pasto, predio, [-0.3, 0], [0, fondo]), bloque(M.vecino, [x0, predio[0]], [-0.3, 0], [0, fondo]), bloque(M.vecino, [predio[1], x1], [-0.3, 0], [0, fondo])] : [bloque(M.pasto, [x0, x1], [-0.3, 0], [0, fondo])]), ...Array.from({ length: Math.floor((x1 - x0) / 3) }, (_, i) => bloque(M.raya, [x0 + i * 3 + 0.6, x0 + i * 3 + 2.1], [-0.1, -0.09], [-calle / 2 - 0.95, -calle / 2 - 0.83]))];
    return { M, K, mat, fundir, malla, grupo, bloque, pilar, esfera, tubo, prisma, letrero, casa, medidor, persona, arbol, cota, reja, poste, suelo, soltar: taller.soltar };
  }

  /* ---------- Vista ---------- */

  function montar(marco, app, { motor, escenas }) {
    let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return null; }
    const caja = document.createElement("div"); caja.className = "tablero3d"; caja.hidden = true; caja.innerHTML = `
      <div class="t3-lienzo" role="img"></div><div class="t3-rotulos" aria-hidden="true"></div><p class="t3-aviso" role="status" hidden></p>
      <div class="t3-mandos">
        <div class="t3-grupo" role="group" aria-label="Qué hace el arrastre en el fondo"><button type="button" data-modo="girar">Girar</button><button type="button" data-modo="mover">Mover</button></div>
        <div class="t3-grupo" role="group" aria-label="Acercamiento"><button type="button" data-zoom="-1" aria-label="Alejar">−</button><button type="button" data-zoom="0">Centrar</button><button type="button" data-zoom="1" aria-label="Acercar">+</button></div>
        <button type="button" class="t3-tapas" data-rotulos aria-pressed="true">Medidas</button>
      </div>`;
    marco.append(caja); const $ = (s) => caja.querySelector(s), lienzo = $(".t3-lienzo"), capa = $(".t3-rotulos"), aviso = $(".t3-aviso"), quieto = matchMedia("(prefers-reduced-motion: reduce)"), tactil = matchMedia("(pointer: coarse)"); lienzo.append(renderer.domElement);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.5, 900), D = crearDibujo(), sol = new THREE.DirectionalLight("#ffffff", 2.2); Visor3D.estudio(renderer, scene); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0005; sol.shadow.normalBias = 0.04; scene.add(sol, sol.target); D.malaZona = D.mat("#ED4329", 0, 0.8, { transparent: true, opacity: 0.38, depthWrite: false });
    const fijo = new THREE.Group(), vivo = new THREE.Group(); scene.add(fijo, vivo); let lab = null, est = {}, esc = null, marcas = new Set(), foco = "", piezas = [], sueltos = [], chips = [], verChips = true, activo = false, W = 1, H = 1, modo = "girar", gesto = null, pendiente = false, visible = true, previo = 0;
    const cam = { x: 0, y: 0, z: 0, d: 30, yaw: 0, pitch: 0 }, ira = { ...cam }, tan = Math.tan((camera.fov / 2) * GRADO), dedos = new Map(), rayo = new THREE.Raycaster();
    // Lo que usa cada escena para dibujar lo que cambia
    D.pieza = (campo, ...l) => { const g = D.grupo(l); g.userData.campo = campo; piezas.push(g); return g; }; D.mas = (...l) => { sueltos.push(...l.flat(3)); }; D.chip = (p, t, campo = "") => { chips.push({ p, t, campo }); };

    const vaciar = (g) => { [...g.children].forEach((o) => { g.remove(o); o.traverse((q) => { if (!q.isMesh) return; q.geometry.dispose(); if (q.userData.propio || (q.material.map && !Object.values(D.M).includes(q.material))) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); } }); }); }, rojos = new Map(), enRojo = (m) => { if (!rojos.has(m)) { const r = m.clone(); if (r.emissive) { r.emissive.set("#ED4329"); r.emissiveIntensity = 0.55; } rojos.set(m, r); } return rojos.get(m); };
    const pedir = () => { if (!pendiente && activo) { pendiente = true; requestAnimationFrame(cuadro); } }, sombra = () => { renderer.shadowMap.needsUpdate = true; pedir(); };
    function rehacer() {
      vaciar(vivo); piezas = []; sueltos = []; chips = []; esc.vivo(est, lab.caso, D); if (sueltos.length) vivo.add(D.fundir(...sueltos)); piezas.forEach((g) => { g.updateMatrixWorld(true); const f = D.fundir(...g.children.slice()); f.userData = { ...g.userData }; if (marcas.has(g.userData.campo)) f.traverse((o) => { if (o.isMesh) o.material = enRojo(o.material); }); vivo.add(f); });
      capa.replaceChildren(...chips.map((c) => { const s = document.createElement("span"); s.textContent = c.t; if (marcas.has(c.campo)) s.className = "mal"; else if (c.campo) s.className = "dato"; c.o = s; return s; })); sombra();
    }
    function centrar(ya) { const q = esc.encuadre(lab.caso, est, foco), asp = W / H, d = (q.r / tan) * (asp < 1.25 ? Math.min(1.75, 1.25 / asp) : 1); Object.assign(ira, { x: q.c[0], y: q.c[1], z: q.c[2], d, yaw: q.yaw, pitch: q.pitch }); if (ya) Object.assign(cam, ira); const r = q.r * 1.7; Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 6 }); sol.shadow.camera.updateProjectionMatrix(); sol.target.position.copy(V(...q.c)); sol.position.set(q.c[0] - r * 0.8, q.c[1] + r * 1.7, -q.c[2] + r * 1.2); sombra(); }
    function limitar() { const q = esc.encuadre(lab.caso, est, foco); ira.d = clamp(ira.d, Math.min(14, q.r * 0.6), (q.r / tan) * 2.4); ira.yaw = clamp(ira.yaw, -85, 85); ira.pitch = clamp(ira.pitch, esc.bajo || 2, 80); ["x", "y", "z"].forEach((c, i) => { ira[c] = clamp(ira[c], q.c[i] - q.r * 1.6, q.c[i] + q.r * 1.6); }); }
    const acercar = (k) => { ira.d /= k; limitar(); pedir(); };
    function correr(dx, dy) { const f = (cam.d * tan * 2) / H, y = cam.yaw * GRADO, p = cam.pitch * GRADO; ira.x -= Math.cos(y) * dx * f; ira.z -= Math.sin(y) * dx * f; ira.y += dy * f * Math.cos(p); const a = dy * f * Math.sin(p); ira.x -= Math.sin(y) * a; ira.z += Math.cos(y) * a; limitar(); }
    function medir() { if (!activo) return; W = lienzo.clientWidth; H = lienzo.clientHeight; if (!W || !H) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 640 ? 1.75 : 2)); renderer.setSize(W, H, false); const antes = camera.aspect; camera.aspect = W / H; camera.updateProjectionMatrix(); if (lab && Math.abs(antes - camera.aspect) > 0.01) centrar(true); sombra(); }
    const tmp = new THREE.Vector3(), proyectar = (p) => { tmp.copy(V(...p)).project(camera); return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H, tmp.z]; };
    function cuadro(ahora) {
      pendiente = false; if (!activo || !lab) return; const dt = Math.min(0.05, (ahora - previo) / 1000 || 0.016); previo = ahora; let sigue = false; Object.keys(cam).forEach((k) => { const d = ira[k] - cam[k]; if (quieto.matches || Math.abs(d) < 0.003) cam[k] = ira[k]; else { cam[k] += d * (1 - Math.exp(-dt * 11)); sigue = true; } });
      const y = cam.yaw * GRADO, p = cam.pitch * GRADO; camera.position.set(cam.x + Math.sin(y) * Math.cos(p) * cam.d, cam.y + Math.sin(p) * cam.d, -cam.z + Math.cos(y) * Math.cos(p) * cam.d); camera.lookAt(cam.x, cam.y, -cam.z); camera.updateMatrixWorld();
      // Los rótulos no se enciman: gana el que está marcado, y luego el orden de la escena
      const puestos = []; [...chips].sort((a, b) => marcas.has(b.campo) - marcas.has(a.campo)).forEach((c) => { const [x, yy, z] = proyectar(c.p); if (c.w === undefined) c.w = c.o.offsetWidth || c.t.length * 8 + 18; const w = c.w / 2 + 3; let fuera = z > 1 || !verChips || x < -20 || x > W + 20 || yy < 0 || yy > H, py = yy; if (!fuera) { const choca = () => puestos.some((q) => Math.abs(q[0] - x) < q[2] + w && Math.abs(q[1] - py) < 27); for (const s of [0, -28, 28, -56, 56]) { py = yy + s; if (!choca()) break; } if (choca()) fuera = true; } const px = clamp(x, w + 2, W - w - 2); c.o.hidden = fuera; if (!fuera) { puestos.push([px, py, w]); c.o.style.transform = `translate(${px}px, ${py}px) translate(-50%, -50%)`; } });
      renderer.render(scene, camera); if (sigue && visible) pedir();
    }

    /* Manos */
    const lugar = (e) => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, apuntar = (x, y) => rayo.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
    function bajo(x, y) { apuntar(x, y); let q = rayo.intersectObjects([vivo, fijo], true).find((t) => t.object.visible && !t.object.material.isMeshBasicMaterial); for (const [dx, dy] of q && q.object.parent ? [] : [[8, 0], [-8, 0], [0, 8], [0, -8]]) { if (q) break; apuntar(x + dx, y + dy); [q] = rayo.intersectObjects([vivo], true); } let o = q && q.object; while (o && !o.userData.campo) o = o.parent; // si no dio en una pieza, se busca cerca: las cajas son chicas
      if (!o) { const r = tactil.matches ? 30 : 16; let mejor = r; vivo.children.forEach((g) => { if (!g.userData.agarre) return; const b = g.userData.centro || (g.userData.centro = centroDe(g)), [px, py] = proyectar([b.x, b.y, -b.z]), d = Math.hypot(px - x, py - y); if (d < mejor) { mejor = d; o = g; } }); } return o || null; }
    const centroDe = (g) => { const a = new THREE.Vector3(1e9, 1e9, 1e9), b = new THREE.Vector3(-1e9, -1e9, -1e9), v = new THREE.Vector3(); g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i += 3) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); a.min(v); b.max(v); } }); return a.add(b).multiplyScalar(0.5); };
    const enPlano = (x, y, z) => { apuntar(x, y); const p = new THREE.Vector3(); return rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), z), p) ? p : null; }, decir = (t) => { aviso.textContent = t; aviso.hidden = !t; }, nombre = (campo) => { const c = motor.campos(lab).find((q) => q.k === campo); return c ? c.t : ""; };
    lienzo.addEventListener("pointerdown", (e) => {
      if (e.button > 2) return; const [x, y] = lugar(e); dedos.set(e.pointerId, [x, y]); lienzo.setPointerCapture(e.pointerId); if (dedos.size === 2) { const [a, b] = [...dedos.values()]; gesto = { tipo: "dos", d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; } if (dedos.size > 2) return;
      const o = e.button === 0 ? bajo(x, y) : null, a = o && o.userData.agarre && esc.agarres[o.userData.agarre]; if (a) { const p = enPlano(x, y, a.z(est, lab.caso)), base = a.base ? a.base(est, lab.caso) : null; gesto = { tipo: "pieza", a, x, y, campo: o.userData.campo, ag: base && p ? [p.x - base[0], p.y - base[1]] : [0, 0] }; decir("Arrastra para ubicar."); return; } gesto = { tipo: "fondo", x, y, ux: x, uy: y, yaw: ira.yaw, pitch: ira.pitch, modo: e.button === 2 ? "mover" : modo, campo: o ? o.userData.campo : "" };
    });
    lienzo.addEventListener("pointermove", (e) => {
      const [x, y] = lugar(e); if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [x, y]); if (!gesto) { if (e.pointerType !== "touch") { const o = bajo(x, y); decir(o ? nombre(o.userData.campo) + (o.userData.agarre ? ". Arrastra para ubicar." : "") : ""); lienzo.style.cursor = o ? (o.userData.agarre ? "move" : "pointer") : "grab"; } return; }
      if (gesto.tipo === "dos") { const [a, b] = [...dedos.values()]; if (!b) return; const d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; correr(c[0] - gesto.c[0], c[1] - gesto.c[1]); acercar(d / Math.max(1, gesto.d)); Object.assign(cam, ira); gesto.d = d; gesto.c = c; return; }
      if (!gesto.movido && Math.hypot(x - gesto.x, y - gesto.y) < (e.pointerType === "touch" ? 9 : 4)) return; gesto.movido = true; if (gesto.tipo === "pieza") { const p = enPlano(x, y, gesto.a.z(est, lab.caso)); if (p) app.mover(gesto.a.al(p.x, p.y, est, lab.caso, gesto.ag)); return; } if (gesto.modo === "girar") { ira.yaw = gesto.yaw - (x - gesto.x) * 0.3; ira.pitch = gesto.pitch + (y - gesto.y) * 0.25; limitar(); } else { correr(x - gesto.ux, y - gesto.uy); gesto.ux = x; gesto.uy = y; } pedir();
    });
    const subir = (e) => { if (!dedos.delete(e.pointerId)) return; const g = gesto; if (dedos.size) { gesto = { tipo: "nada" }; return; } gesto = null; decir(""); if (g && !g.movido && g.campo && e.type !== "pointercancel") app.tocar(g.campo); if (g && g.tipo === "pieza" && g.movido) app.soltar(); }; lienzo.addEventListener("pointerup", subir); lienzo.addEventListener("pointercancel", subir); lienzo.addEventListener("contextmenu", (e) => e.preventDefault()); lienzo.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); acercar(Math.exp(-e.deltaY * 0.005)); }, { passive: false });
    const marcarModo = () => caja.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo))); caja.querySelectorAll("[data-modo]").forEach((b) => b.addEventListener("click", () => { modo = b.dataset.modo; marcarModo(); })); marcarModo(); caja.querySelectorAll("[data-zoom]").forEach((b) => b.addEventListener("click", () => (b.dataset.zoom === "0" ? centrar() : acercar(b.dataset.zoom === "1" ? 1.3 : 1 / 1.3)))); $("[data-rotulos]").addEventListener("click", (e) => { verChips = !verChips; e.currentTarget.setAttribute("aria-pressed", String(verChips)); pedir(); });
    function tenir() { const dia = document.documentElement.getAttribute("data-theme") === "day"; scene.background = new THREE.Color(dia ? "#c9d6e8" : "#23253a"); scene.environmentIntensity = dia ? 0.75 : 0.5; sol.intensity = dia ? 2.4 : 1.8; pedir(); } new MutationObserver(tenir).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); tenir(); new ResizeObserver(medir).observe(lienzo); new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pedir(); }).observe(lienzo);

    return {
      caja,
      mostrar(l, e) { lab = l; esc = escenas[l.escena]; est = e; marcas = new Set(); foco = ""; activo = true; caja.hidden = false; vaciar(fijo); fijo.add(D.fundir(esc.fijo(l.caso, D))); rehacer(); medir(); centrar(true); lienzo.setAttribute("aria-label", `Escena en 3D: ${l.t}. ${l.objetivo}`); },
      actualizar(e, m = new Set()) { est = e; marcas = m; rehacer(); }, enfocar(campo) { const antes = foco; foco = campo; if (esc.sigue && antes !== foco) centrar(); }, ocultar() { activo = false; caja.hidden = true; }, centrar, medir,
      // Para pruebas: dónde se ve en la página lo que se arrastra, y un punto cualquiera
      agarre(nombreA) { const g = vivo.children.find((o) => o.userData.agarre === nombreA); if (!g) return null; const c = centroDe(g), [x, y] = proyectar([c.x, c.y, -c.z]), r = lienzo.getBoundingClientRect(); return [r.left + x, r.top + y]; }, punto(p) { const [x, y] = proyectar(p), r = lienzo.getBoundingClientRect(); return [r.left + x, r.top + y]; }, datos: () => ({ llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, geometrias: renderer.info.memory.geometries, chips: chips.filter((c) => c.o && !c.o.hidden).map((c) => c.t) }), foto: () => { cuadro(performance.now()); return renderer.domElement.toDataURL("image/png"); },
    };
  }

  return { montar, clamp, mt };
})();
