/* Escenas de terreno de los laboratorios de empalmes. El visor, las piezas y las reglas están en escenas3d.js; los datos y la revisión, en calculo-empalmes.js.
   x va a lo largo del cierre, y hacia arriba y z entra al predio; en pantalla la calle queda delante. */
const Empalmes3D = (() => {
  "use strict";

  const E = CalculoEmpalmes, { puesto, num } = E, { clamp, mt } = Escenas3D;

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
    bajo: -12,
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
    sigue: true,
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

  return { ESCENAS: { terreno, acometida, tierra, recinto, vertical, energiza } };
})();
