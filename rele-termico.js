/* Relé térmico F2 en 3D. Modelo hecho por código sobre visor3d.js. L1 a la izquierda.
   Nombres y bornes como en ReleTermico de industrial.js: 95-96 NC, 97-98 NA. */
(() => {
  "use strict";

  const { $, clamp, mix, smooth, pulsador } = Visor3D;
  let pedirCuadro = () => {};

  /* ---------- Modelo térmico ----------
     calor sigue a I² con una constante de tiempo; 1 = régimen a la corriente de ajuste.
     El umbral 1,15² queda entre 1,05 Ir (no debe disparar) y 1,2 Ir (debe disparar). */

  const TAU = 240;            // s
  const UMBRAL = 1.15 ** 2;
  const REPONE = 0.75;        // bajo este calor el mecanismo vuelve a enganchar
  const RITMO = { 1: 60, 1.2: 60, 1.5: 40, 7.2: 2 }; // segundos simulados por segundo real
  const ENFRIA = 40;

  const f2 = { calor: 0, disparado: false, reset: false };
  const mando = { s0: false, s1: false, k1: false };
  let carga = 1.5, marcha = 0, aLos = 0;

  function avanzar(dt) {
    if (!mando.k1) {
      f2.calor *= Math.exp(-dt * ENFRIA / TAU);
      if (f2.calor < 0.004) f2.calor = 0;
      return;
    }
    const s = dt * RITMO[carga], i2 = carga * carga;
    const falta = i2 > UMBRAL ? TAU * Math.log((i2 - f2.calor) / (i2 - UMBRAL)) : Infinity;
    if (falta <= s) {
      marcha += falta;
      aLos = marcha;
      f2.calor = UMBRAL;
      f2.disparado = true;
      evaluarMando();
      return;
    }
    marcha += s;
    f2.calor = i2 + (f2.calor - i2) * Math.exp(-s / TAU);
  }

  function evaluarMando() {
    const antes = mando.k1;
    if (f2.reset && f2.calor < REPONE) f2.disparado = false;
    mando.k1 = !f2.disparado && !mando.s0 && (mando.s1 || mando.k1);
    if (mando.k1 && !antes) marcha = 0;
    dibujarCircuito();
    avisar();
    arrancar();
    pedirCuadro();
  }

  const duracion = (s) => {
    if (s < 60) return `${s.toFixed(1).replace(".", ",")} s`;
    const r = Math.round(s);
    return `${Math.floor(r / 60)} min ${r % 60} s`;
  };

  function avisar() {
    let txt;
    if (f2.disparado) {
      txt = `Disparó a los ${duracion(aLos)}. ` + (f2.calor < REPONE ? "Ya enfrió: pulsa Reset." : "Aún caliente, Reset no engancha.");
    } else if (mando.k1) txt = carga === 1 ? "Motor en marcha a su corriente de ajuste: no dispara." : "Motor en marcha con sobrecarga.";
    else txt = "Motor detenido. Pulsa Marcha.";
    if ($("estado").textContent !== txt) $("estado").textContent = txt;
    $("reloj").textContent = mando.k1
      ? `En marcha: ${duracion(marcha)} (tiempo ×${RITMO[carga]})`
      : f2.calor > 0 ? `Enfriando (tiempo ×${ENFRIA})` : "Bimetales fríos";
    $("calor").style.setProperty("--calor", clamp(f2.calor / 1.6));
    $("calor").classList.toggle("alto", f2.disparado);
  }

  function dibujarCircuito() {
    const { s0, s1, k1 } = mando, nc = !f2.disparado;
    const p = (d, vivo) => `<path d="${d}"${vivo ? ' class="vivo"' : ""}/>`;
    const t = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
    const tras0 = nc && !s0;
    const cerrado = (x, y, si, vivo, antes) => // contacto NC entre x y x+40
      p(si ? `M${x} ${y}L${x + 42} ${y - 6}` : `M${x} ${y}L${x + 38} ${y + 14}`, antes) + p(`M${x + 40} ${y - 12}V${y}`, vivo);
    $("hilos").innerHTML = [
      t(12, 65, "L1"), p("M26 60H50", true),
      cerrado(50, 60, nc, nc, true), t(70, 28, "F2"), t(48, 48, "95"), t(104, 48, "96"),
      p("M90 60H116", nc), cerrado(116, 60, !s0, tras0, nc), t(136, 38, "S0"),
      p("M156 60H192", tras0), p(s1 ? "M192 60H232" : "M192 60L228 42", s1 && tras0), t(212, 30, "S1"),
      p("M172 60V116H192", tras0), p(k1 ? "M192 116H232" : "M192 116L228 98", k1), t(192, 138, "13"), t(232, 138, "14"),
      p("M232 116H252V60", k1), p("M232 60H290", k1),
      `<rect x="290" y="42" width="44" height="36" rx="3"${k1 ? ' class="vivo"' : ""}/>`,
      t(312, 32, "K1"), t(280, 84, "A1"), t(346, 84, "A2"), p("M334 60H372", k1), t(388, 65, "N"),
      p("M38 60V180H50", true), p(nc ? "M50 180L86 162" : "M50 180H90", !nc), t(50, 203, "97"), t(92, 203, "98"),
      p("M90 180H296", !nc), `<circle cx="312" cy="180" r="16"${nc ? "" : ' class="falla"'}/>`,
      p("M301 169L323 191M323 169L301 191", false), t(312, 154, "H1"),
      p("M328 180H360V60", !nc),
    ].join("");
  }

  // El reloj corre solo mientras la prueba está a la vista y hay algo que calentar o enfriar.
  let andando = false, visible = false, previo = 0;
  function arrancar() {
    if (andando || !visible || !(mando.k1 || f2.calor > 0)) return;
    andando = true;
    previo = performance.now();
    requestAnimationFrame(latir);
  }
  function latir(ahora) {
    andando = false;
    avanzar(clamp((ahora - previo) / 1000, 0, 0.1));
    avisar();
    pedirCuadro();
    previo = ahora;
    if (visible && (mando.k1 || f2.calor > 0)) { andando = true; requestAnimationFrame(latir); }
  }
  const vigia = new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); });
  vigia.observe(document.querySelector(".prueba .texto"));

  pulsador($("marcha"), (v) => { mando.s1 = v; evaluarMando(); });
  pulsador($("parada"), (v) => { mando.s0 = v; evaluarMando(); });
  pulsador($("reponer"), (v) => { f2.reset = v; evaluarMando(); });
  $("cargas").addEventListener("change", (e) => { carga = Number(e.target.value); evaluarMando(); });
  carga = Number(document.querySelector("#cargas input:checked").value);
  evaluarMando();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, caja, mat, M, V, grupo, malla, bloque, placa, tubo, resorte, tornillo, rotulo, conductor, encender } = visor;
  corte.normal.set(0, 0, -1); // conserva z < constante: se abre por el frente

  /* ---------- Piezas ---------- */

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
    t("F2", X(1.12), Y(2.0), 0.72);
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

  scene.add(base, bimetales, calefactores, corredera, giratorio, gLeva, portaP, fijos, gMuelle, frente, regleta, tapa, k1);

  /* ---------- Guion ---------- */

  // Ver Visor3D.iniciar. Propias: corta = frente retirado; junto = contactor acoplado
  const guion = [
    { yaw: -30, pitch: 14, r: 4.7, c: [0, 0.2, 3.3], abre: 0, corta: 0, junto: 0 },
    { yaw: 12, pitch: 8, r: 4.6, c: [0, 0.2, 4], abre: 0, corta: 0, junto: 0 },
    { yaw: -36, pitch: 10, r: 8.6, c: [0, 4.0, 4], abre: 0, corta: 0, junto: 1 },
    { yaw: -54, pitch: 16, r: 10.2, c: [0, 0.2, 6.2], abre: 1, corta: 0, junto: 0 },
    { yaw: -16, pitch: 9, r: 4.5, c: [0, 0.5, 3], abre: 0, corta: 1, junto: 0 },
    { yaw: -10, pitch: 7, r: 4.5, c: [0, 0.5, 3], abre: 0, corta: 1, junto: 0 },
    { yaw: -14, pitch: 8, r: 4.5, c: [0, 0.5, 3], abre: 0, corta: 1, junto: 0 },
    { yaw: 24, pitch: 12, r: 4.7, c: [0, 0.2, 3.3], abre: 0, corta: 0, junto: 0 },
  ];
  const SOBRECARGA = 5, PRUEBA = 6;

  const reparto = [[base, -4.6], [bimetales, -1.6], [calefactores, 0.9], [corredera, 4.6], [giratorio, 4.6], [gLeva, 4.6],
    [portaP, 4.6], [fijos, 4.6], [gMuelle, 4.6], [frente, 5.4], [regleta, 6.2], [tapa, 8.0]];

  const est = { salto: 0, reset: 0, h: 0 };
  const rotulos = [
    [1, "Dial de ajuste", tapa, [1.12, 0.4, 6.8], [90, -40]],
    [1, "Reposición", tapa, [-1.55, 1.95, 7], [-60, -60]],
    [1, "Mando 95-96", regleta, [-1.05, -1.4, 6], [-120, 10]],
    [1, "Señal 97-98", regleta, [1.05, -1.4, 6], [120, 10]],
    [1, "Salida al motor", frente, [-0.525, -2.7, 5.2], [40, 56]],
    [2, "Peines en K1", calefactores, [-1.575, 2.95, 5.7], [-90, 10]],
    [2, "Al motor", frente, [-0.525, -2.7, 5.2], [-10, 40]],
    [3, "Caja", base, [0, 2.6, 2.5], [0, -34]],
    [3, "Bimetales", bimetales, [-0.525, -1.6, 2.6], [-10, 84]],
    [3, "Calefactores", calefactores, [-0.525, 2.26, 3], [-20, -96]],
    [3, "Corredera", corredera, [-1.0, 1.75, 3.3], [30, -110]],
    [3, "Contactos", portaP, [1.7, -1.75, 3.3], [10, 110]],
    [3, "Tapa", tapa, [0, 2.6, 6], [0, -40]],
    [4, "Bimetal", bimetales, [-1.575, 1.75, 2.9], [-60, -64]],
    [4, "Calefactor", calefactores, [-1.85, -0.2, 2.8], [-60, 40]],
    [4, "Corredera", corredera, [0.75, 1.72, 3.36], [40, -84]],
    [4, "Palanca", giratorio, [1.16, 1.2, 3.42], [90, -20]],
    [4, "95-96", fijos, [2.05, -0.26, 3.9], [70, -8]],
    [4, "97-98", fijos, [2.05, -1.5, 3.9], [70, 14]],
    [5, "Se curva", bimetales, [-1.4, 1.75, 2.9], [-60, -64], () => smooth(0.15, 0.4, est.h)],
    [5, "95-96 abre", fijos, [2.05, -0.26, 3.9], [76, -8], () => est.salto],
    [5, "97-98 cierra", fijos, [2.05, -1.5, 3.9], [76, 14], () => est.salto],
  ];

  /* ---------- Animación ---------- */

  const secuencia = [...$("secuencia").children];
  const frio = new THREE.Color("#b9b2a6"), caliente = new THREE.Color("#ff8a4a");

  function alCuadro({ paso, val, cierre, seguir }) {
    // h: calor relativo al umbral; salto: mecanismo disparado
    let h = 0, disparo = false, circula = false, reset = 0;
    if (paso === SOBRECARGA) {
      h = clamp(cierre / 0.8);
      disparo = h >= 1;
      circula = !disparo;
    } else if (paso === PRUEBA) {
      h = f2.calor / UMBRAL;
      disparo = f2.disparado;
      circula = mando.k1;
      reset = f2.reset ? 1 : 0;
    }
    seguir(est, "h", h, 14);
    seguir(est, "salto", disparo ? 1 : 0, 30);
    seguir(est, "reset", reset, 25);

    const flecha = FLECHA * est.h;
    const empuje = Math.max(0, flecha * curva(1.62) - HOLGURA);
    curvar(flecha);
    corredera.position.x += empuje;
    palanca.rotation.z = -Math.max(0, empuje - 0.05) / (1.62 - EJE[1]);
    portaP.position.y -= SALTO * est.salto;
    muelle.scale.z = (0.57 - SALTO * est.salto) / 0.57;
    botonReset.position.z = -0.2 * est.reset;
    dial.rotation.z = -0.4;
    bandera.color.set(est.salto > 0.5 ? "#E3CA75" : "#1c1c28");

    const brasa = clamp(est.h);
    resistencia.color.copy(frio).lerp(caliente, brasa);
    resistencia.emissiveIntensity = brasa * brasa * 0.9;
    encender(fuerza, circula);
    encender(nc, paso >= 4 && paso <= PRUEBA && !disparo);
    encender(na, disparo);

    const corta = val("corta");
    corte.constant = mix(9.5, 1.6, corta) + 20 * val("abre"); // en el despiece no debe cortar la tapa
    tornillosAux.visible = corta < 0.45;
    const junto = val("junto");
    k1.visible = junto > 0.01;
    k1.position.y = 6.95 + (1 - junto) * 11;

    if (paso === SOBRECARGA) {
      [h > 0.15, empuje > 0.06, disparo].forEach((v, n) => secuencia[n].classList.toggle("si", v));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: SOBRECARGA, alCuadro });
})();
