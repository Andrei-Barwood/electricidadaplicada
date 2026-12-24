/* Piezas del relé térmico, hechas por código sobre visor3d.js.
   Las usan rele-termico.html y el tablero 3D de los simuladores. */
const ModeloReleTermico = (() => {
  "use strict";

  const { clamp, mix } = Visor3D;

  function crear(visor, { nombre = "F2" } = {}) {
    const { caja, mat, M, V, grupo, malla, bloque, placa, tubo, resorte, tornillo, rotulo, conductor } = visor;

    const POLOS = [-1.575, -0.525, 0.525]; // mismos ejes que L1, L2 y L3 del contactor
    const PIE = -1.3, LARGO = 3.15;        // anclaje y largo libre del bimetal
    const FLECHA = 0.42;                   // desvío de la punta al disparar
    const HOLGURA = 0.05;
    const SALTO = 0.28;                    // carrera del portacontactos
    const en = (o, x, y) => { o.position.x += x; o.position.y += y; return o; };

    const fuerza = conductor(), nc = conductor(), na = conductor();
    [fuerza, nc, na].forEach((m) => { m.metalness = 0.5; });
    const resistencia = mat("#b9b2a6", 0.7, 0.4, { emissive: "#ff4a12", emissiveIntensity: 0 });
    const dilata = mat("#e08a3c", 0.5, 0.4), invar = mat("#c9d0dc", 0.6, 0.35);
    const azul = mat("#0ea5d6", 0, 0.45, caja), rojo = mat("#ED4329", 0, 0.45, caja), dialM = mat("#EAEEF4", 0, 0.45, caja);
    const bandera = mat("#1c1c28", 0, 0.6, caja);

    // Caja trasera
    const base = grupo(
      en(placa(M.claro, 4.5, 5.8, 0.2, 0, 0.32), 0, -0.3),
      en(placa(M.claro, 4.5, 5.8, 0.2, 0.3, 5.05, [{ w: 4.2, h: 5.5 }]), 0, -0.3),
    );

    // Piezas que se curvan: guardan su forma recta y se deforman por vértice.
    const flexibles = [];
    function flexible(o, desvio) {
      const pos = o.geometry.attributes.position;
      flexibles.push({ pos, recto: pos.array.slice(), desvio });
      o.frustumCulled = false;
      return o;
    }
    const curva = (y) => clamp((y - PIE) / LARGO) ** 2;
    const CUELLO = 1.2; // de aquí hacia arriba el calefactor es un chicote que absorbe el movimiento
    const curvaCal = (y) => (y <= CUELLO ? curva(y) : curva(CUELLO) * clamp((2.15 - y) / (2.15 - CUELLO)));
    let flechaPuesta = -1;
    function curvar(flecha) {
      if (Math.abs(flecha - flechaPuesta) < 0.0004) return;
      flechaPuesta = flecha;
      flexibles.forEach(({ pos, recto, desvio }) => {
        for (let i = 0; i < recto.length; i += 3) pos.array[i] = recto[i] + flecha * desvio(recto[i + 1]);
        pos.needsUpdate = true;
      });
    }

    // Bimetales y su soporte
    const bimetales = grupo(bloque(M.carrete, [-1.95, 0.92], [-1.6, -1.28], [1.9, 3.08]));
    const lamina = (m, x) => {
      const g = new THREE.BoxGeometry(0.07, LARGO, 0.8, 1, 18, 1);
      g.translate(x, PIE + LARGO / 2, 2.6);
      return flexible(malla(g, m), curva);
    };
    POLOS.forEach((x) => bimetales.add(lamina(dilata, x - 0.035), lamina(invar, x + 0.035)));

    // Calefactores con su peine de entrada y su borne de salida
    const calefactores = grupo();
    POLOS.forEach((x) => {
      const pts = [V(x, 2.15, 2.02), V(x, 1.7, 2.02)];
      const VUELTAS = 7.5, N = VUELTAS * 14;
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * VUELTAS * Math.PI * 2;
        pts.push(V(x + 0.3 * Math.sin(a), mix(CUELLO, -0.9, i / N), 2.6 - 0.58 * Math.cos(a)));
      }
      const hilo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 320, 0.062, 7);
      calefactores.add(
        flexible(malla(hilo, resistencia), curvaCal),
        bloque(fuerza, [x - 0.2, x + 0.2], [2.12, 2.26], [1.94, 5.78]),
        bloque(fuerza, [x - 0.2, x + 0.2], [2.12, 3.95], [5.66, 5.78]),
        tubo(fuerza, [V(x, -0.88, 3.18), V(x, -1.5, 3.32), V(x, -2.2, 3.7), V(x, -2.5, 4.4), V(x, -2.56, 4.56)], 0.09),
        bloque(fuerza, [x - 0.24, x + 0.24], [-3.0, -2.35], [4.5, 4.62]),
        bloque(M.tornillo, [x - 0.34, x + 0.34], [-2.95, -2.35], [4.62, 4.85]),
        tornillo(x, -2.65, 4.98, 0.3),
      );
    });

    // Corredera con un dedo por fase
    const corredera = grupo(bloque(M.oro, [-1.95, 1.0], [1.5, 1.75], [3.16, 3.36]));
    POLOS.forEach((x) => corredera.add(bloque(M.oro, [x + 0.07 + HOLGURA, x + 0.3], [1.5, 1.75], [2.3, 3.2])));

    // Palanca acodada sobre la leva del dial
    const EJE = [1.12, 0.4];
    const palanca = grupo(
      bloque(M.acero, [-0.07, 0.08], [-0.12, 1.5], [3.1, 3.42]),
      bloque(M.acero, [-0.07, 0.74], [-0.12, 0.05], [3.1, 3.42]),
    );
    const leva = malla(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 28), M.carrete, EJE[0], EJE[1], 3.58);
    leva.rotation.x = Math.PI / 2;
    const giratorio = grupo(palanca);
    palanca.position.set(EJE[0], EJE[1], 0);

    // Portacontactos con sus dos puentes
    const portaP = grupo(
      bloque(M.oro, [1.62, 1.78], [-1.75, 0.22], [3.12, 3.4]),
      bloque(nc, [1.24, 2.06], [-0.52, -0.44], [3.14, 3.38]),
      bloque(M.plata, [1.26, 1.42], [-0.44, -0.38], [3.16, 3.36]), bloque(M.plata, [1.88, 2.04], [-0.44, -0.38], [3.16, 3.36]),
      bloque(na, [1.24, 2.06], [-1.06, -0.98], [3.14, 3.38]),
      bloque(M.plata, [1.26, 1.42], [-1.12, -1.06], [3.16, 3.36]), bloque(M.plata, [1.88, 2.04], [-1.12, -1.06], [3.16, 3.36]),
    );
    // Contactos fijos: 95-96 sobre su puente, 97-98 bajo el suyo
    const fijos = grupo(bloque(M.carrete, [1.35, 2.08], [-2.5, -2.32], [2.9, 3.6]));
    [[nc, -0.3, -0.38], [na, -1.48, -1.4]].forEach(([m, y, tip]) => [[1.2, 1.46], [1.86, 2.1]].forEach(([a, b]) => fijos.add(
      bloque(m, [a, b], y > -1 ? [y, y + 0.08] : [y - 0.08, y], [3.1, 4.1]),
      bloque(M.plata, [a + 0.04, b - 0.04], y > -1 ? [tip, y] : [y, tip], [3.16, 3.36]),
    )));
    const muelle = resorte(0.13, 0.028, 5, 0.57);
    muelle.rotation.x = -Math.PI / 2;
    muelle.position.set(1.7, -2.32, 3.26);
    const gMuelle = grupo(muelle);
    const gLeva = grupo(leva);

    // Frente: placa de bornes, regleta auxiliar y tapa con mandos
    const frente = grupo(en(placa(M.claro, 4.5, 5.8, 0.2, 5.03, 5.25, POLOS.map((x) => ({ x, y: -2.35, r: 0.34 }))), 0, -0.3));
    const AUX = [-1.575, -0.525, 0.525, 1.575];
    const regleta = grupo(en(placa(M.claro, 4.5, 1.15, 0.12, 5.25, 6.05, AUX.map((x) => ({ x, y: 0.12, r: 0.25 }))), 0, -1.48));
    const tornillosAux = grupo(...AUX.map((x) => tornillo(x, -1.36, 5.85, 0.23)));
    regleta.add(tornillosAux);

    const DIAL = [1.12, 0.4], RESET = [-1.55, 1.95], STOP = [-1.55, 1.05];
    const tapa = grupo(
      en(placa(M.base, 4.5, 3.5, 0.2, 5.25, 6.5, [{ w: 4.2, h: 3.2 }]), 0, 0.85),
      en(placa(M.base, 4.5, 3.5, 0.2, 6.45, 6.7, [
        { x: DIAL[0], y: DIAL[1] - 0.85, r: 0.56 }, { x: RESET[0], y: RESET[1] - 0.85, r: 0.3 },
        { x: STOP[0], y: STOP[1] - 0.85, r: 0.26 }, { x: -1.55, y: -0.65, w: 0.6, h: 0.3 },
      ]), 0, 0.85),
      bloque(bandera, [-1.95, -1.15], [-0.05, 0.45], [6.4, 6.5]),
    );
    const cil = (m, [x, y], r, z0, z1) => {
      const o = malla(new THREE.CylinderGeometry(r, r, z1 - z0, 36), m, 0, 0, (z0 + z1) / 2);
      o.rotation.x = Math.PI / 2;
      const g = grupo(o);
      g.position.set(x, y, 0);
      return g;
    };
    const dial = cil(dialM, DIAL, 0.54, 6.3, 6.78);
    dial.add(bloque(M.hueco, [-0.4, 0.4], [-0.06, 0.06], [6.76, 6.79]), bloque(rojo, [0.24, 0.5], [-0.05, 0.05], [6.77, 6.8]));
    const botonReset = cil(azul, RESET, 0.28, 6.2, 6.98), botonStop = cil(rojo, STOP, 0.24, 6.2, 6.8);
    tapa.add(dial, botonReset, botonStop);

    const letras = rotulo(4.4, 3.4, (t, g) => {
      const X = (x) => x + 2.2, Y = (y) => 2.55 - y;
      g.fillStyle = "#EAEEF4";
      t(nombre, X(1.12), Y(2.0), 0.72);
      t("Reset", X(-0.64), Y(RESET[1]), 0.27); t("Stop", X(-0.68), Y(STOP[1]), 0.27); t("Disparo", X(-0.54), Y(0.2), 0.27);
      [["7", 215], ["8", 145], ["9", 90], ["10", 38]].forEach(([s, a]) => {
        const r = a * Math.PI / 180;
        t(s, X(DIAL[0] + 0.8 * Math.cos(r)), Y(DIAL[1] + 0.78 * Math.sin(r)), 0.25);
      });
      t("A", X(DIAL[0]), Y(-0.38), 0.25);
    });
    letras.position.set(0, 0.85, 6.705);
    tapa.add(letras);
    const bornes = (w, h, dy, z, datos, donde) => {
      const r = rotulo(w, h, (t, g) => { g.fillStyle = "#303030"; datos.forEach(([s, x]) => t(s, x + w / 2, h / 2, 0.24)); });
      r.position.set(0, dy, z);
      donde.add(r);
    };
    bornes(4.4, 0.3, -1.82, 6.055, [["95", AUX[0]], ["96", AUX[1]], ["97", AUX[2]], ["98", AUX[3]]], regleta);
    bornes(4.4, 0.3, -2.2, 5.255, [["2/T1", POLOS[0]], ["4/T2", POLOS[1]], ["6/T3", POLOS[2]]], frente);

    // Contactor de referencia, solo por fuera
    const k1 = grupo(placa(M.base, 4.5, 8.7, 0.25, 0, 4.5), placa(M.claro, 4.5, 7.4, 0.2, 4.5, 6.45),
      placa(M.claro, 4.5, 7.4, 0.2, 6.4, 6.75, AUX.flatMap((x) => [{ x, y: 3.05, r: 0.36 }, { x, y: -3.05, r: 0.36 }])),
      placa(M.base, 4.5, 4.7, 0.2, 6.75, 8.3), ...AUX.flatMap((x) => [tornillo(x, 3.05, 6.5, 0.3), tornillo(x, -3.05, 6.5, 0.3)]));
    const letrasK1 = rotulo(4.3, 4.5, (t, g) => {
      g.fillStyle = "#EAEEF4";
      ["2/T1", "4/T2", "6/T3", "14"].forEach((s, i) => t(s, AUX[i] + 2.15, 4.18, 0.3));
      t("K1", 2.15, 2.25, 0.9);
    });
    letrasK1.position.z = 8.305;
    k1.add(letrasK1);

    return { FLECHA, HOLGURA, SALTO, fuerza, nc, na, resistencia, bandera, base, curva, curvar, bimetales, calefactores, corredera, EJE, palanca, giratorio, portaP, fijos, muelle, gMuelle, gLeva, frente, regleta, tornillosAux, tapa, dial, botonReset, k1 };
  }

  return { crear };
})();
