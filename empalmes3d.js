/* Escenas de terreno de los laboratorios de empalmes, en 3D y a escala: 1 unidad = 1 m. x va a lo largo del cierre, y hacia arriba y z entra al predio; en pantalla la calle queda delante.
   Aquí solo se dibuja. Los datos y la revisión están en calculo-empalmes.js, y la página, en empalmes.js. Cada escena tiene:
     encuadre(k, e)     { c: centro, r: radio que debe caber, yaw, pitch }
     fijo(k, D)         lo que no cambia en todo el laboratorio
     vivo(e, k, D)      lo que depende de lo elegido. D.pieza(campo, ...objetos) lo deja tocable y D.chip(punto, texto, campo) lo rotula
     agarres            { nombre: { z(e, k), al(x, y, e, k) } } lo que se arrastra en un plano paralelo al cierre. al devuelve los campos nuevos */
const Empalmes3D = (() => {
  "use strict";

  const E = CalculoEmpalmes, { puesto, num } = E, GRADO = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x, y, z) => new THREE.Vector3(x, y, -z), mt = (v, d = 2) => `${num(v, d)} m`;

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
    const cota = (a, b, m = M.linea, r = 0.018) => { const p = V(...a), q = V(...b), u = q.clone().sub(p).normalize(), t = Math.abs(u.y) > 0.5 ? [0.12, 0, 0] : [0, 0.12, 0], tope = (z) => tubo(m, r, [[z[0] - t[0], z[1] - t[1], z[2]], [z[0] + t[0], z[1] + t[1], z[2]]]); return [tubo(m, r, [a, b]), tope(a), tope(b)]; };
    const reja = (x0, x1, porton, m = M.marco) => { const l = [], a = porton - 1.5, b = porton + 1.5, tramo = (p, q) => { if (q - p < 0.3) return; [0.35, 1.15].forEach((y) => l.push(bloque(m, [p, q], [y, y + 0.05], [-0.02, 0.02]))); for (let x = p; x <= q + 1e-6; x += 0.25) l.push(bloque(m, [x - 0.012, x + 0.012], [0.05, 1.4], [-0.012, 0.012])); }; tramo(x0, a); tramo(b, x1); [a, b].forEach((x) => l.push(bloque(M.hormigon, [x - 0.12, x + 0.12], [0, 1.6], [-0.12, 0.12]))); const hoja = grupo(bloque(m, [0, 1.35], [0.25, 0.32], [-0.02, 0.02]), bloque(m, [0, 1.35], [1.2, 1.27], [-0.02, 0.02]), ...[0, 1, 2, 3, 4, 5].map((i) => bloque(m, [i * 0.26, i * 0.26 + 0.03], [0.25, 1.27], [-0.02, 0.02]))); hoja.position.set(a + 0.12, 0, 0); hoja.rotation.y = 1.15; l.push(hoja); return l; };
    const poste = (x, z, h, alto = h + 1.2) => [pilar(M.hormigon, 0.17, alto, x, 0, z, 0.1), bloque(M.acero, [x - 0.12, x + 0.12], [h - 0.06, h + 0.06], [z - 0.05, z + 0.22])];
    // Calle y vereda delante del cierre, con pasto adentro
    const suelo = (x0, x1, calle, fondo, predio) => [bloque(M.calle, [x0, x1], [-0.3, -0.1], [-calle, -1.8]), bloque(M.vereda, [x0, x1], [-0.3, 0], [-1.8, 0]), bloque(M.vereda, [x0, x1], [-0.3, 0], [-calle - 1.6, -calle]), ...(predio ? [bloque(M.pasto, predio, [-0.3, 0], [0, fondo]), bloque(M.vecino, [x0, predio[0]], [-0.3, 0], [0, fondo]), bloque(M.vecino, [predio[1], x1], [-0.3, 0], [0, fondo])] : [bloque(M.pasto, [x0, x1], [-0.3, 0], [0, fondo])]), ...Array.from({ length: Math.floor((x1 - x0) / 3) }, (_, i) => bloque(M.raya, [x0 + i * 3 + 0.6, x0 + i * 3 + 2.1], [-0.1, -0.09], [-calle / 2 - 0.95, -calle / 2 - 0.83]))];
    return { M, K, mat, fundir, malla, grupo, bloque, pilar, esfera, tubo, prisma, letrero, casa, medidor, persona, arbol, cota, reja, poste, suelo, soltar: taller.soltar };
  }

  /* ---------- 1. El terreno ---------- */

  const T1 = E.ESCENAS.terreno, terreno = {
    encuadre: (k) => ({ c: [k.casa.x * 0.4, 1, Math.min(14, (k.casa.z + k.casa.d) / 2.2)], r: Math.max(8.5, (k.casa.z + k.casa.d) * 0.56, k.frente * 0.5), yaw: k.porton < 0 ? 24 : -24, pitch: 27 }),
    fijo(k, D) {
      const { M } = D, m = k.frente / 2, fondo = k.casa.z + k.casa.d + 5, l = [D.suelo(-m - 5, m + 5, 7, fondo, [-m, m]), D.reja(-m, m, k.porton), D.casa(k.casa), D.arbol(m + 2.6, 5, 1.2), D.arbol(-m - 3, 9, 1.4), D.persona(k.porton + 1.9, -0.9, M.azul)];
      if (k.taller) l.push(D.casa({ ...k.taller, techo: M.teja, color: M.muro2 }), D.letrero("TALLER", 2.6, 0.55, k.taller.x + 1.4, 2.6, k.taller.z - 0.01, "#485199")); return D.grupo(l);
    },
    vivo(e, k, D) {
      const { M } = D, P = T1.lugar(e, k), arco = (r, m, g) => D.tubo(m, g, Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI; return [k.porton + Math.cos(a) * r, 0.03, Math.sin(a) * r]; }), 0), s = new THREE.Shape(); s.moveTo(-15, 0); s.absarc(0, 0, 15, Math.PI, 0, true); s.lineTo(-15, 0); const disco = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false, curveSegments: 40 }), M.zona); disco.rotation.x = -Math.PI / 2; disco.position.set(k.porton, 0.012, 0);
      D.mas(disco, arco(15, M.linea, 0.04)); D.chip([k.porton + 15 * Math.cos(2.0), 0.1, 15 * Math.sin(2.0)], "15 m desde la puerta");
      if (puesto(e.donde)) {
        const y = puesto(e.alto) ? +e.alto : 1.3, mira = e.mira === "patio" ? -1 : 1, enCierre = ["cierre", "reja"].includes(e.donde), z = P[1] - (e.donde === "dentro" ? 0 : 0), g = [D.medidor(P[0], y, enCierre ? z - (mira > 0 ? 0.08 : -0.08) : e.donde === "patio" && mira > 0 ? z : z, mira, 1.35)]; if (e.donde === "lado") g[0].rotation.y = Math.PI / 2;
        if (e.donde === "patio") g[0].rotation.y = Math.PI; if (e.donde === "cierre") g.push(D.bloque(M.hormigon, [P[0] - 0.22, P[0] + 0.22], [0, y + 0.75], [-0.08, 0.08])); const o = D.pieza(e.alto === undefined ? "donde" : "x", ...g); o.userData.agarre = "medidor";
        const d = Math.hypot(P[0] - k.porton, P[1]); D.mas(D.tubo(d > 15.001 ? M.lineaR : M.lineaV, 0.03, [[k.porton, 0.06, 0], [P[0], 0.06, P[1]]])); D.chip([(P[0] + k.porton) / 2, 0.15, P[1] / 2], `${num(d)} m a la puerta`, "x"); if (puesto(e.alto)) { D.mas(D.cota([P[0] + 0.5, 0, P[1] - 0.2], [P[0] + 0.5, y, P[1] - 0.2])); D.chip([P[0] + 0.5, y / 2 + 0.35, P[1] - 0.3], mt(y), "alto"); }
        // Línea de vista del lector: se corta si algo la tapa
        const ojo = [k.porton + 1.9, 1.6, -0.9], ve = e.mira === "calle" && ["fachada", "cierre", "reja"].includes(e.donde); if (puesto(e.mira)) { D.mas(D.tubo(ve ? M.lineaV : M.lineaR, 0.022, ve ? [ojo, [P[0], y + 0.4, P[1] - 0.2]] : [ojo, [ojo[0] + (P[0] - ojo[0]) * 0.72, 1.6, ojo[2] + (Math.min(P[1], k.casa.z) - ojo[2]) * 0.72]])); D.chip([ojo[0], 2.05, ojo[2]], ve ? "Se lee desde aquí" : "Desde aquí no se lee", "mira"); }
      } else D.chip([k.porton + 1.9, 2.05, -0.9], "El lector");
      if (k.taller && puesto(e.servicios)) {
        const Q = puesto(e.donde) ? P : [k.porton + 2, 0], t = k.taller, py = 0.05, col = { uno: M.guia, dos: M.lineaV, mezcla: M.lineaR }[e.servicios], a = [Q[0] - 0.7, Q[1]], casaP = [k.casa.x - k.casa.w / 2 + 1, k.casa.z], tallerP = [t.x + 2, t.z]; D.mas(D.tubo(M.guia, 0.045, [[Q[0], py, Q[1]], [Q[0], py, Q[1] + 1.5], [casaP[0], py, casaP[1]]]));
        if (e.servicios === "uno") D.mas(D.tubo(col, 0.045, [[Q[0], py, Q[1] + 1.4], [tallerP[0], py, tallerP[1]]])); else { const g = [D.medidor(a[0], puesto(e.alto) ? +e.alto : 1.3, a[1] - (["cierre", "reja"].includes(e.donde) ? 0.08 : 0), 1, 1.35)]; if (e.donde === "cierre") g.push(D.bloque(M.hormigon, [a[0] - 0.22, a[0] + 0.22], [0, (puesto(e.alto) ? +e.alto : 1.3) + 0.75], [-0.08, 0.08])); D.pieza("servicios", ...g); const medio = [(casaP[0] + tallerP[0]) / 2, 12]; D.mas(D.tubo(col, 0.045, e.servicios === "dos" ? [[a[0], py, a[1]], [a[0] - 1, py, a[1] + 1.5], [tallerP[0], py, tallerP[1]]] : [[a[0], py, a[1]], [medio[0], py, medio[1]], [tallerP[0], py, tallerP[1]]])); if (e.servicios === "mezcla") { D.mas(D.tubo(col, 0.045, [[medio[0], py, medio[1]], [casaP[0], py, casaP[1]]])); D.pieza("servicios", D.bloque(M.acero, [medio[0] - 0.4, medio[0] + 0.4], [0, 1.5], [medio[1] - 0.15, medio[1] + 0.15])); D.chip([medio[0], 1.9, medio[1]], "Tablero en común", "servicios"); } }
        D.chip([tallerP[0], 0.4, tallerP[1] - 1], { uno: "El taller, con la misma cuenta", dos: "El taller, con la suya", mezcla: "El taller" }[e.servicios], "servicios");
      }
    },
    agarres: { medidor: { z: (e, k) => T1.lugar(e, k)[1], al: (x, y) => ({ x: Math.round(x * 2) / 2, alto: Math.round(y * 20) / 20 }) } },
  };

  /* ---------- 2. La acometida ---------- */

  const T2 = E.ESCENAS.acometida, acometida = {
    // Que se vean la casa y todos los postes
    encuadre(k) { const l = [k.casa.x - k.casa.w / 2, k.casa.x + k.casa.w / 2, ...k.postes.map((p) => p.x)], a = Math.min(...l), b = Math.max(...l); return { c: [(a + b) / 2, 2.6, -k.calle * 0.22], r: Math.max(8.5, k.calle * 0.72 + k.casa.z * 0.6 + 2.5, (b - a) * 0.46), yaw: a + b < 0 ? 34 : -34, pitch: 16 }; },
    fijo(k, D) {
      const { M } = D, x0 = Math.min(k.predio[0] - 9, ...k.postes.map((p) => p.x - 5)), x1 = Math.max(k.predio[1] + 9, ...k.postes.map((p) => p.x + 5)), z = -k.calle, l = [D.suelo(x0, x1, k.calle, k.casa.z + k.casa.d + 3, k.predio), D.casa(k.casa), D.arbol(k.predio[1] + 4.5, k.casa.z + 5, 1.5)];
      k.predio.forEach((x) => l.push(D.bloque(M.madera, [x - 0.04, x + 0.04], [0, 1.7], [0, k.casa.z + k.casa.d + 3]))); k.postes.forEach((p) => l.push(D.poste(p.x, z, p.h))); const h = Math.max(...k.postes.map((p) => p.h)), orden = [[x0, h], ...k.postes.map((p) => [p.x, p.h]).sort((a, b) => a[0] - b[0]), [x1, h]];
      for (let i = 1; i < orden.length; i++) { const [a, b] = [orden[i - 1], orden[i]]; if (b[0] - a[0] > 0.1) l.push(D.tubo(M.marco, 0.04, Array.from({ length: 13 }, (_, j) => { const t = j / 12; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - (b[0] - a[0]) * 0.05 * t * (1 - t), z - 0.15]; }), 0)); } return D.grupo(l);
    },
    vivo(e, k, D) {
      const { M } = D, q = T2.curva(e, k), piso = T2.minimo(k); if (k.postes.length > 1) k.postes.forEach((p) => { D.pieza("poste", D.esfera(e.poste === p.id ? M.oro : M.acero, 0.17, p.x, p.h, -k.calle + 0.2)); D.chip([p.x, p.h + 1.5, -k.calle], p.t, "poste"); });
      if (puesto(e.x) && puesto(e.alto)) { const y = +e.alto, x = +e.x, sube = y > k.casa.h, g = [D.esfera(M.oro, 0.13, x, y, k.casa.z - 0.12)]; if (sube && e.mastil) g.push(D.pilar(M.acero, 0.035, y - 1.6, x, 1.7, k.casa.z - 0.12)); else g.push(D.tubo(M.acero, 0.03, [[x, Math.min(y, k.casa.h) - 0.05, k.casa.z - 0.08], [x, 1.75, k.casa.z - 0.08]])); g.push(D.medidor(x, 1.3, k.casa.z, 1, 1.35)); D.pieza("alto", ...g).userData.agarre = "anclaje"; D.chip([x + 0.2, y + 0.4, k.casa.z], `Anclaje a ${mt(y, 1)}`, "alto"); }
      if (!q) return; const vecino = q.entra < k.predio[0] || q.entra > k.predio[1]; D.pieza("cable", D.tubo(vecino || q.bajo < piso - 1e-6 ? M.lineaR : M.guia, { 4: 0.035, 6: 0.045, 10: 0.058 }[e.cable] || 0.035, Array.from({ length: 41 }, (_, i) => q.en(i / 40)), 0));
      let t = 0, y = Infinity; for (let i = 0; i <= 100; i++) { const u = (i / 100) * q.cruce, p = q.en(u); if (p[1] < y) { y = p[1]; t = u; } } const B = q.en(t), zc = Math.min(B[2], -0.4); D.mas(D.cota([B[0], 0, zc], [B[0], B[1], zc], q.bajo < piso - 1e-6 ? M.lineaR : M.lineaV, 0.025)); D.chip([B[0], B[1] / 2 + 0.6, zc], `Paso libre: ${mt(q.bajo)}`, "flecha"); D.chip(q.en(0.42).map((v, i) => v + (i === 1 ? 0.7 : 0)), `Vano: ${mt(q.vano, 1)}`, "cable");
      // El camión con carga que debe pasar
      const m = q.en(0.38 * q.cruce), cx = clamp(m[0] - 2, -30, 30), cz = -k.calle * 0.62; D.mas(D.bloque(M.teja, [cx - 3.2, cx + 2], [1.1, 4.3], [cz - 1.2, cz + 1.2]), D.bloque(M.gris, [cx - 3.3, cx + 2.2], [0.8, 1.1], [cz - 1.2, cz + 1.2]), D.bloque(M.azul, [cx + 2.4, cx + 4.3], [0.6, 3], [cz - 1.15, cz + 1.15]), D.bloque(M.vidrio, [cx + 4.3, cx + 4.33], [1.8, 2.7], [cz - 0.95, cz + 0.95]), ...[-2.4, -1.2, 3.3].flatMap((a) => [-1.1, 1.1].map((b) => { const r = D.pilar(M.negro, 0.5, 0.35, 0, 0, 0); r.rotation.x = Math.PI / 2; r.position.set(cx + a, 0.4, -(cz + b)); return r; })));
    },
    agarres: { anclaje: { z: (e, k) => k.casa.z, al: (x, y) => ({ x: Math.round(x * 2) / 2, alto: Math.round(y * 10) / 10 }) } },
  };

  /* ---------- 4. Tierra y ducto, en un corte del suelo ---------- */

  const T4 = E.ESCENAS.tierra, tierra = {
    encuadre: (k, e) => { const x1 = Math.max(4, ((+e.n || 1) - 1) * (+e.sep || 3) + 1.5); return { c: [(x1 - 7) / 2, 0.1, 0], r: Math.max(4.6, (x1 + 7) * 0.4), yaw: -14, pitch: 12 }; },
    fijo: (k, D) => D.grupo(D.casa({ x: -6, z: 0.6, w: 3.4, d: 3, h: 2.6, ventanas: false }), D.bloque(D.M.acero, [-6.3, -5.7], [1.2, 1.9], [0.5, 0.6]), D.bloque(D.M.muro2, [-0.55, 0.55], [0, 2.3], [0.6, 0.85]), D.persona(1.7, 1.4)),
    vivo(e, k, D) {
      const { M } = D, n = puesto(e.n) ? Math.round(+e.n) : 0, sep = +e.sep || 3, x1 = Math.max(4, (Math.max(1, n) - 1) * sep + 1.5), z = 0.28, r = ((+e.ducto || 32) / 2000) * 3; D.mas(D.bloque(M.tierra, [-8, x1], [-2.1, -0.08], [z + 0.12, 4]), D.bloque(M.tierra2, [-8, x1], [-2.3, -2.1], [z + 0.12, 4]), D.bloque(M.pasto, [-8, x1], [-0.08, 0], [z - 0.1, 4])); D.mas(D.medidor(0, 1.3, 0.6, 1, 1.6)); D.chip([-6, 2.15, 0.4], "Primer tablero");
      // El tubo que baja de la acometida entra por arriba
      D.pieza("entra", D.tubo(M.acero, 0.035, [[0, 2.02, 0.48], [0, 3.1, 0.48]]), ...(e.entra === "hub" ? [D.pilar(M.oro, 0.075, 0.09, 0, 2.02, 0.48)] : e.entra === "suelto" ? [0, 1, 2, 3].map((i) => D.esfera(M.agua, 0.035, 0.09 - (i % 2) * 0.16, 1.98 + i * 0.13, 0.4)) : [])); if (puesto(e.entra)) D.chip([0.2, 2.35, 0.45], e.entra === "hub" ? "Con HUB" : "Sin sello", "entra");
      if (puesto(e.ducto)) { D.pieza("ducto", D.tubo(M.oro, r, [[-0.12, 1.3, 0.5], [-0.12, -0.45, z], [-5.8, -0.45, z], [-6, 1.2, 0.5]], 0.25)); D.chip([-3.6, -0.75, z], `Ducto de ${e.ducto} mm`, "ducto");
        // Corte del ducto, 36 veces más grande: adentro, los conductores de hoy y su lugar si se duplica la sección
        const f = 36 / 1000, R = (+e.ducto / 2) * f, cx = -2.6, cy = 1.75, dc = (s) => 1.13 * Math.sqrt(s) * 1.12 + 1.7, a = dc(k.s) * f / 2, b = dc(2 * k.s) * f / 2, g = b / Math.cos(Math.PI / 6), disco = (m, rr, x, y, zz) => { const o = D.pilar(m, rr, 0.05, 0, 0, 0, rr, 36); o.rotation.x = Math.PI / 2; o.position.set(x, y, -zz); return o; }; const aro = D.tubo(M.oro, 0.045, Array.from({ length: 41 }, (_, i) => [cx + Math.cos((i * Math.PI) / 20) * R, cy + Math.sin((i * Math.PI) / 20) * R, 0.3]), 0);
        D.pieza("ducto", aro, disco(M.negro, R, cx, cy, 0.36), ...[M.azul, M.blanco, M.verde].flatMap((m, i) => { const w = ((90 + i * 120) * Math.PI) / 180, px = cx + Math.cos(w) * g, py = cy - Math.max(0, R - g - b) + Math.sin(w) * g; return [disco(M.libre, b, px, py, 0.28), disco(m, a, px, py, 0.22)]; })); D.chip([cx, cy + R + 0.22, 0.3], "Corte: hoy, y con el doble", "ducto"); }
      if (e.camino === "luz") { D.pieza("camino", D.tubo(M.rojo, 0.025, [[-3, -0.45, z], [-3, 0.05, z], [-3, 0.7, z]]), D.pilar(M.gris, 0.05, 0.7, -3, 0, z), D.esfera(M.oro, 0.12, -3, 0.8, z)); D.chip([-3, 1.05, z], "Luz del patio", "camino"); }
      for (let i = 0; i < n; i++) { const x = i * sep; D.pieza("n", D.pilar(M.cobre, 0.04, 1.5, x, -1.75, z)); if (i) D.pieza("sep", D.tubo(M.cobre, 0.022, [[x - sep, -0.3, z], [x, -0.3, z]])); if (i === 1) { D.mas(D.cota([0, -1.95, z - 0.05], [sep, -1.95, z - 0.05])); D.chip([sep / 2, -1.95, z - 0.1], mt(sep, 1), "sep"); } }
      D.mas(D.tubo(M.verde, 0.025, [[0.1, 1.3, 0.5], [0.1, -0.25, z + 0.02], [0, -0.3, z]], 0.05)); if (e.camarilla) { D.pieza("camarilla", D.pilar(M.hormigon, 0.16, 0.3, 0, -0.32, z, 0.16, 24), D.pilar(M.gris, 0.18, 0.04, 0, 0, z, 0.18, 24)); D.chip([0.45, 0.2, z], "Camarilla", "camarilla"); } else if (e.camarilla === false) D.chip([0.45, -0.3, z], "Unión tapada con tierra", "camarilla");
      if (n) D.chip([(Math.max(1, n) - 1) * sep * 0.5 + 0.7, -1.15, z - 0.1], `${num(T4.R(e, k))} Ω calculados`, "n"); D.chip([x1 - 0.9, -0.55, z], `Suelo de ${k.rho} Ω·m`);
    },
    agarres: {},
  };

  /* ---------- 7. El recinto ---------- */

  const T7 = E.ESCENAS.recinto, CJ = E.CAJA, recinto = {
    encuadre: (k) => { const S = k.sala; return { c: [0, S.h * 0.48, S.d * 0.4], r: Math.max(S.w, S.h) * 0.66 + 0.35, yaw: -20, pitch: 13 }; },
    fijo: (k, D) => D.grupo(),
    vivo(e, k, D) {
      const { M } = D, S = T7.sala(e, k), m = S.w / 2, g = 0.12, d = S.d; D.mas(D.bloque(M.vereda, [-m - 1.4, m + g], [-0.12, 0], [-0.9, d + g]), D.bloque(M.muro, [-m - g, m + g], [0, S.h], [d, d + g]), D.bloque(M.muro2, [m, m + g], [0, S.h], [0, d]), D.bloque(M.muro2, [-m - g, -m], [0, S.h], [0.95, d]), D.bloque(M.muro2, [-m - g, -m], [2.05, S.h], [0, 0.95]), D.persona(-m - 1.05, -0.35, M.azul, 0.6));
      [[0.8, "0,80 m"], [2.1, "2,10 m"]].forEach(([y, t]) => { D.mas(D.tubo(M.linea, 0.008, [[-m, y, d - 0.015], [m, y, d - 0.015]])); D.chip([m - 0.05, y, d - 0.05], t); });
      const lug = k.lugares && k.lugares.find((q) => q.id === e.lugar); if (lug) { D.chip([0, S.h + 0.12, d], lug.t, "lugar"); if (lug.id === "b") D.pieza("lugar", D.pilar(M.agua, 0.22, 0.9, m - 0.35, 0, 0.35), D.pilar(M.agua, 0.22, 0.9, m - 0.9, 0, 0.35)); if (lug.id === "c") D.pieza("lugar", ...[0, 1, 2].map((i) => D.bloque(M.gris, [m - 0.55 - i * 0.6, m - 0.05 - i * 0.6], [0, 0.95], [0.1, 0.6]))); } if (e.modo) D.chip([-m + 0.7, S.h - 0.2, d], e.modo === "mixto" ? "Hay otro recinto más arriba" : `Los ${k.pisos} pisos, aquí`, "modo");
      if (puesto(e.puerta)) { const dentro = e.puerta === "adentro", h = D.grupo(D.bloque(M.puerta, [-0.02, 0.02], [0.02, 2.02], [-0.92, 0]), ...(e.puerta === "libre" ? [] : [D.bloque(M.oro, [-0.05, 0.05], [0.95, 1.1], [-0.86, -0.78])])); h.position.set(-m - g / 2, 0, -0.95); h.rotation.y = dentro ? 1.1 : -1.1; const p = D.pieza("puerta"); p.add(h); D.chip([-m + (dentro ? 0.55 : -0.75), 1.75, 0.45], dentro ? "Abre hacia adentro" : e.puerta === "libre" ? "Sin cerradura" : "Abre hacia afuera", "puerta"); }
      if (puesto(e.luz) && e.luz !== "no") { D.pieza("luz", D.bloque(M.blanco, [-m + 0.02, -m + 0.1], [2.12, 2.28], [0.3, 0.65]), D.bloque(M.pantalla, [-m + 0.1, -m + 0.11], [2.15, 2.25], [0.34, 0.61])); D.chip([-m + 0.25, 2.32, 0.4], `5 lux, ${e.luz} h`, "luz"); } if (e.sumidero) D.pieza("sumidero", D.bloque(M.negro, [-0.2, 0.2], [0, 0.012], [0.35, 0.65]), ...[0, 1, 2, 3, 4].map((i) => D.bloque(M.acero, [-0.18 + i * 0.08, -0.14 + i * 0.08], [0.01, 0.02], [0.36, 0.64]))); if (e.ventila) D.pieza("ventila", ...[0, 1, 2, 3].map((i) => D.bloque(M.marco, [m - 0.03, m], [S.h - 0.45 + i * 0.07, S.h - 0.41 + i * 0.07], [0.35, 0.85])));
      if (e.otros === "agua") { D.pieza("otros", D.tubo(M.agua, 0.035, [[-m, S.h - 0.12, d - 0.35], [m - 0.2, S.h - 0.12, d - 0.35], [m - 0.2, 0, d - 0.35]], 0.1), ...[0, 1, 2].map((i) => D.esfera(M.agua, 0.022, 0.2, S.h - 0.25 - i * 0.14, d - 0.35))); D.chip([0.2, S.h - 0.3, d - 0.4], "Agua", "otros"); } if (e.otros === "bodega") { D.pieza("otros", D.bloque(M.madera, [m - 0.5, m - 0.05], [0, 0.4], [0.1, 0.5]), D.bloque(M.madera, [m - 0.46, m - 0.1], [0.4, 0.72], [0.14, 0.46]), D.tubo(M.oro, 0.012, [[m - 0.65, 0, 0.2], [m - 0.6, 1.4, 0.32]]), D.pilar(M.agua, 0.08, 0.28, m - 0.72, 0, 0.45)); D.chip([m - 0.4, 0.95, 0.3], "Bodega", "otros"); } if (e.otros === "datos") { D.pieza("otros", D.bloque(M.hormigon, [m - 0.42, m], [0, S.h], [0.55, 0.59]), D.bloque(M.negro, [m - 0.36, m - 0.05], [1, 1.5], [0.3, 0.5])); D.chip([m - 0.2, 1.65, 0.4], "Fibra óptica", "otros"); }
      if (!["cols", "filas"].every((c) => puesto(e[c]))) return; const { X, Y } = E.bloque(e), lado = puesto(e.lado) ? +e.lado : 0.3, y0 = puesto(e.abajo) ? +e.abajo : 0.8, x0 = -m + lado, q = T7.medidas({ ...e, lado, abajo: y0 }, k), l = []; for (let i = 0; i < e.cols; i++) for (let j = 0; j < e.filas; j++) l.push(D.medidor(x0 + CJ.w / 2 + i * (CJ.w + CJ.aire), y0 + j * (CJ.h + CJ.aire), d, 1, 1));
      D.pieza("cols", ...l).userData.agarre = "cajas"; D.mas(D.cota([x0 - 0.05, 0, d - 0.12], [x0 - 0.05, y0, d - 0.12], M.guia, 0.008)); D.chip([x0 + 0.12, y0 / 2, d - 0.15], mt(y0), "abajo"); D.chip([x0 + X * 0.5, q.arriba + 0.1, d - 0.15], `Borde superior: ${mt(q.arriba)}`, "filas"); D.mas(D.cota([-m, q.arriba + 0.05, d - 0.12], [x0, q.arriba + 0.05, d - 0.12], M.guia, 0.008)); D.chip([-m + lado / 2, q.arriba + 0.22, d - 0.12], `${num(lado * 100, 0)} cm`, "lado");
      const wp = 0.15 * X, falta = q.sobra < q.pide - 1e-6; D.pieza("cols", D.bloque(falta ? D.malaZona : M.libre, [x0 + X + 0.02, x0 + X + 0.02 + wp], [y0, y0 + Y], [d - 0.05, d - 0.02])); D.chip([Math.min(m, x0 + X + wp / 2 + 0.1), y0 + 0.12, d - 0.1], falta ? "No cabe el 15 %" : "Reserva: 15 %", "cols"); D.mas(D.bloque(q.frente < 1.1 ? D.malaZona : M.zona, [x0, x0 + X], [0.002, 0.01], [d - CJ.d - 1.1, d - CJ.d])); D.chip([x0 + X / 2, 0.03, d - CJ.d - 0.7], `Al frente: ${mt(q.frente)}`);
    },
    agarres: { cajas: { z: (e, k) => T7.sala(e, k).d - 0.16, al: (x, y, e, k, a) => ({ lado: Math.round(clamp(x - a[0] + T7.sala(e, k).w / 2, 0, 1.5) * 20) / 20, abajo: Math.round((y - a[1]) * 20) / 20 }), base: (e, k) => [-T7.sala(e, k).w / 2 + (puesto(e.lado) ? +e.lado : 0.3), puesto(e.abajo) ? +e.abajo : 0.8] } },
  };

  /* ---------- 9. La vertical del edificio ---------- */

  const T9 = E.ESCENAS.vertical, ALTO = 2.6, vertical = {
    encuadre: (k) => ({ c: [-1.4, (k.pisos * ALTO) / 2 - 2.6, 2.5], r: (k.pisos * ALTO) / 2 + 4, yaw: 24, pitch: 7 }),
    fijo(k, D) {
      const { M } = D, H = k.pisos * ALTO, l = [D.bloque(M.muro2, [-5, 5.2], [-ALTO, H], [5, 5.2]), D.bloque(M.vereda, [-9, -5.1], [-0.25, 0], [-1, 6]), D.bloque(M.tierra, [-9, -5.1], [-ALTO - 0.4, -0.25], [0.5, 6]), D.bloque(M.muro, [-5.2, -5], [-ALTO, H], [0, 5.2]), D.bloque(M.hormigon, [-5.2, 5.2], [-ALTO - 0.25, -ALTO], [0, 5.2]), D.persona(-6.8, 1.2)];
      for (let p = 0; p <= k.pisos; p++) l.push(D.bloque(M.hormigon, [-5, 1], [p * ALTO - 0.16, p * ALTO], [0, 5]), D.bloque(M.hormigon, [3, 5.2], [p * ALTO - 0.16, p * ALTO], [0, 5]), D.bloque(M.hormigon, [1, 3], [p * ALTO - 0.16, p * ALTO], [0, 3])); for (let p = 0; p < k.pisos; p++) l.push(D.bloque(M.vidrio, [-4.6, -4.55], [p * ALTO + 0.9, p * ALTO + 2], [1, 4])); return D.grupo(l);
    },
    vivo(e, k, D) {
      const { M } = D, H = k.pisos * ALTO, fuerte = e.shaft === "120", g = fuerte ? 0.18 : 0.07, n = puesto(e.recintos) ? Math.round(+e.recintos) : 0, sotano = -ALTO; if (puesto(e.shaft)) { D.pieza("shaft", D.bloque(fuerte ? M.teja : M.madera, [1 - g, 1], [sotano, H], [3, 5]), D.bloque(fuerte ? M.teja : M.madera, [3, 3 + g], [sotano, H], [3, 5])); D.chip([2, H + 0.7, 4], `Shaft RF ${e.shaft}`, "shaft"); }
      if (e.sello && e.sello !== "abierto") { D.pieza("sello", ...Array.from({ length: k.pisos }, (_, p) => D.bloque(e.sello === "120" ? M.rojo : M.oro, [1, 3], [p * ALTO - 0.16, p * ALTO - (e.sello === "120" ? 0 : 0.1)], [3, 5]))); } if (e.sello) D.chip([3.2, ALTO * Math.min(3, k.pisos - 1), 3.2], e.sello === "abierto" ? "Paso abierto" : `Sello RF ${e.sello}`, "sello");
      const libre = puesto(e.reserva) ? +e.reserva / 100 : 0.15, ancho = 1.7 * (1 - libre), lineas = Math.max(3, Math.round(ancho / 0.17)); if (puesto(e.reserva)) { D.mas(D.bloque(M.libre, [1.15 + ancho, 2.85], [0, H], [3.9, 4])); D.chip([2.7, ALTO * 1.5, 3.6], `Libre: ${e.reserva} %`, "reserva"); } if (puesto(e.cable) || puesto(e.reserva)) D.pieza("cable", ...Array.from({ length: lineas }, (_, i) => D.tubo(e.cable === "RVK" ? M.negro : M.verde, 0.045, [[1.22 + i * 0.17, 0.4, 4.2], [1.22 + i * 0.17, Math.max(ALTO, H * ((i + 1) / lineas) - 0.7), 4.2]])));
      const cada = k.pisos / Math.max(1, n); for (let i = 0; i < n; i++) { const p = Math.floor(i * cada), y = p * ALTO; D.pieza("recintos", D.bloque(M.oro, [-2, 0.7], [y, y + ALTO - 0.2], [3.2, 5]), ...Array.from({ length: 12 }, (_, j) => D.medidor(-1.75 + (j % 6) * 0.42, y + 0.8 + Math.floor(j / 6) * 0.62, 3.2, 1, 1.1))); D.chip([-2.2, y + 1.4, 3], n > 1 ? `Recinto ${i + 1}` : "Recinto", "recintos"); }
      if (e.dentro === "agua") { D.pieza("dentro", D.tubo(M.agua, 0.11, [[2.65, sotano + 0.2, 3.6], [2.65, H - 0.3, 3.6]])); D.chip([2.9, ALTO * (k.pisos - 1.5), 3.4], "Matriz de agua", "dentro"); } if (e.dentro === "citofono") { D.pieza("dentro", ...[0, 1, 2].map((i) => D.tubo(M.oro, 0.025, [[2.55 + i * 0.09, sotano + 0.2, 3.6], [2.55 + i * 0.09, H - 0.3, 3.6]]))); D.chip([2.9, ALTO * (k.pisos - 1.5), 3.4], "Citófonos", "dentro"); }
      if (e.segundo) { D.mas(D.tubo(M.oro, 0.11, [[-8.8, -0.9, 3.6], [-3.4, -0.9, 3.6], [-1.6, -0.9, 3.8], [-1.6, 0.2, 3.8]])); if (e.segundo !== "no") D.pieza("segundo", D.tubo(M.oro, e.segundo === "igual" ? 0.11 : 0.055, [[-8.8, -1.35, 3.6], [-3.4, -1.35, 3.6], [-1.1, -1.35, 3.8], [-1.1, 0.2, 3.8]]), ...(e.segundo === "igual" ? [D.tubo(M.raya, 0.02, [[-9.1, -1.35, 3.6], [-8.8, -1.35, 3.6]])] : [])); D.chip([-7.4, -1.8, 3], { no: "Un solo ducto", chico: "El segundo, más chico", igual: "Dos ductos iguales" }[e.segundo], "segundo"); }
      const abre = (p) => e.acceso !== false || (p >= 0 && p % 3 === 0), mA = e.armario === "simple" ? M.madera : M.acero; for (let p = -1; p < k.pisos; p++) { const y = p * ALTO; if (!abre(p)) { D.pieza("acceso", D.bloque(M.muro, [1, 3], [y, y + ALTO - 0.16], [2.95, 3.05])); continue; } if (p === 1) continue; const l = [D.bloque(mA, [1.1, 1.98], [y + 0.1, y + 2.2], [2.94, 3]), D.bloque(mA, [2.02, 2.9], [y + 0.1, y + 2.2], [2.94, 3])]; if (e.armario !== "rf30s") l.push(D.bloque(M.oro, [1.94, 2.06], [y + 1.05, y + 1.2], [2.9, 2.94])); D.pieza("armario", ...l); }
      if (e.acceso === false) D.chip([3.4, -ALTO / 2, 2.9], "Sin puerta", "acceso"); if (e.armario) D.chip([2, ALTO * 2 + 1.2, 2.8], { simple: "Melamina", rf30: "RF 30, con cerradura", rf30s: "Sin cerradura" }[e.armario], "armario"); if (puesto(e.pasillo)) { const z = 2.94 - +e.pasillo; D.pieza("pasillo", D.bloque(M.muro, [0.6, 3.4], [0, 1.1], [z - 0.08, z]), ...D.cota([2, 0.05, z], [2, 0.05, 2.94], M.guia, 0.02)); D.chip([2, 0.5, z - 0.1], `Pasillo: ${mt(+e.pasillo, 1)}`, "pasillo"); }
    },
    agarres: {},
  };

  /* ---------- 9. El día de conectar: cinco lugares en la misma calle ---------- */

  const LUGAR = (i) => (i - 2) * 15, energiza = {
    encuadre: (k, e, foco) => { const i = /^[dm](\d)/.exec(foco || ""); return i ? { c: [LUGAR(+i[1]), 1.3, +i[1] === 3 ? 10 : 4], r: +i[1] === 3 ? 14 : 8, yaw: -20, pitch: 17 } : { c: [0, 2, 5], r: 29, yaw: -10, pitch: 22 }; },
    fijo(k, D) {
      const { M } = D, l = [D.suelo(-39, 39, 7, 32, null), D.bloque(M.oro, [-37, -33.4], [0.5, 1.9], [-4.6, -2.7]), D.bloque(M.vidrio, [-33.8, -33.38], [1.2, 1.8], [-4.5, -2.8]), D.persona(-31.5, -1, M.oro)], X = LUGAR; [-36.7, -34].forEach((x) => [-4.5, -2.8].forEach((z) => { const r = D.pilar(M.negro, 0.42, 0.3, 0, 0, 0); r.rotation.x = Math.PI / 2; r.position.set(x, 0.35, -z); l.push(r); }));
      [0, 1, 2, 3, 4].forEach((i) => l.push(D.reja(X(i) - 6.6, X(i) + 6.6, X(i) + 3.6), D.poste(X(i) - 7.5, -1.4, 7))); l.push(D.tubo(M.negro, 0.04, [[-39, 7, -1.5], [39, 7, -1.5]]));
      l.push(D.casa({ x: X(0) - 0.5, z: 5, w: 8, d: 7, h: 2.7 }), D.casa({ x: X(1), z: 3, w: 11, d: 8, h: 3.4, techo: M.gris, ventanas: false }), D.bloque(M.vidrio, [X(1) - 4.6, X(1) + 1.6], [0.5, 2.3], [2.94, 3]), D.bloque(M.verde, [X(1) - 5, X(1) + 5], [2.6, 3.3], [2.85, 3]), D.letrero("MINIMARKET", 5, 0.6, X(1), 2.95, 2.84, "#EAEEF4"));
      l.push(D.prisma(M.madera, [[6, 0], [9, 5.2], [12, 0]], [X(2) - 3.6, X(2) + 3.6]), D.bloque(M.hormigon, [X(2) + 0.6, X(2) + 2], [0, 2.2], [5.6, 6.6]), D.casa({ x: X(3), z: 23, w: 11, d: 7, h: 4.2, techo: M.teja, color: M.muro2, ventanas: false }), D.bloque(M.madera, [X(3) - 2, X(3) + 2], [0, 3.2], [22.94, 23]), D.reja(X(3) - 6.6, X(3) + 6.6, X(3) + 3.6).map((o) => { o.position.z -= 16; return o; }), D.bloque(M.oro, [X(3) + 3.4, X(3) + 3.75], [0.8, 1.15], [15.85, 16]));
      l.push(D.casa({ x: X(4), z: 5, w: 8, d: 7, h: 2.7, color: M.hormigon, sinTecho: true, ventanas: false }), D.bloque(M.negro, [X(4) - 1.2, X(4) + 0.4], [0, 2.1], [4.95, 5]), D.bloque(M.acero, [X(4) + 1.4, X(4) + 2.1], [1.1, 1.9], [4.9, 5]), ...[-3, -1.8, 2.8].map((x, i) => D.tubo([M.azul, M.blanco, M.verde][i], 0.03, [[X(4) + x, 2.75, 4.9], [X(4) + x + 0.1, 1.9 - i * 0.2, 4.85], [X(4) + x - 0.15, 1.5, 4.85]]))); return D.grupo(l);
    },
    vivo(e, k, D) {
      const { M } = D, sitio = [[2.8, 5], [3.8, 3], [1.2, 5.6], [3.6, 22.9], [2.4, -0.02]]; k.casos.forEach((c, i) => { const x = LUGAR(i), [mx, mz] = sitio[i], g = [D.medidor(x + mx, 1.3, mz, 1, 1.5)]; if (i === 4) g.push(D.bloque(M.hormigon, [x + mx - 0.25, x + mx + 0.25], [0, 2.1], [0, 0.16])); D.pieza(`d${i}`, ...g, D.bloque(M.zona, [x - 6.4, x + 6.4], [0.01, 0.02], [0.3, i === 3 ? 30 : 13])); const v = e[`d${i}`]; D.chip([x, i === 3 ? 6.4 : i === 2 ? 6 : 5, i === 3 ? 23 : 5], `${i + 1}. ${c.t}${v ? (v === "si" ? ": conectar" : ": no conectar") : ""}`, `d${i}`); if (v === "si") D.mas(D.tubo(M.negro, 0.04, Array.from({ length: 13 }, (_, j) => { const t = j / 12, a = [x - 7.5, 7, -1.4], b = [x + mx, i === 4 ? 2.1 : 2.6, mz - 0.1]; return a.map((q, n) => q + (b[n] - q) * t - (n === 1 ? 2.4 * t * (1 - t) : 0)); }), 0)); });
    },
    agarres: {},
  };

  const ESCENAS = { terreno, acometida, tierra, recinto, vertical, energiza };

  /* ---------- Vista ---------- */

  function montar(marco, app) {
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
    function limitar() { const q = esc.encuadre(lab.caso, est, foco); ira.d = clamp(ira.d, Math.min(14, q.r * 0.6), (q.r / tan) * 2.4); ira.yaw = clamp(ira.yaw, -85, 85); ira.pitch = clamp(ira.pitch, lab.escena === "tierra" ? -12 : 2, 80); ["x", "y", "z"].forEach((c, i) => { ira[c] = clamp(ira[c], q.c[i] - q.r * 1.6, q.c[i] + q.r * 1.6); }); }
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
    const enPlano = (x, y, z) => { apuntar(x, y); const p = new THREE.Vector3(); return rayo.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), z), p) ? p : null; }, decir = (t) => { aviso.textContent = t; aviso.hidden = !t; }, nombre = (campo) => { const c = E.campos(lab).find((q) => q.k === campo); return c ? c.t : ""; };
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
      mostrar(l, e) { lab = l; esc = ESCENAS[l.escena]; est = e; marcas = new Set(); foco = ""; activo = true; caja.hidden = false; vaciar(fijo); fijo.add(D.fundir(esc.fijo(l.caso, D))); rehacer(); medir(); centrar(true); lienzo.setAttribute("aria-label", `Escena en 3D: ${l.t}. ${l.objetivo}`); },
      actualizar(e, m = new Set()) { est = e; marcas = m; rehacer(); }, enfocar(campo) { const antes = foco; foco = campo; if (lab.escena === "energiza" && antes !== foco) centrar(); }, ocultar() { activo = false; caja.hidden = true; }, centrar, medir,
      // Para pruebas: dónde se ve en la página lo que se arrastra, y un punto cualquiera
      agarre(nombreA) { const g = vivo.children.find((o) => o.userData.agarre === nombreA); if (!g) return null; const c = centroDe(g), [x, y] = proyectar([c.x, c.y, -c.z]), r = lienzo.getBoundingClientRect(); return [r.left + x, r.top + y]; }, punto(p) { const [x, y] = proyectar(p), r = lienzo.getBoundingClientRect(); return [r.left + x, r.top + y]; }, datos: () => ({ llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, geometrias: renderer.info.memory.geometries, chips: chips.filter((c) => c.o && !c.o.hidden).map((c) => c.t) }), foto: () => { cuadro(performance.now()); return renderer.domElement.toDataURL("image/png"); },
    };
  }

  return { montar, ESCENAS };
})();
