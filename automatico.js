/* Automático termomagnético C10 en 3D. Modelo hecho por código sobre visor3d.js.
   1 = borne superior, 2 = inferior. El corte se mira desde un costado: z hacia el frente, y hacia arriba. */
(() => {
  "use strict";

  const { $, clamp, mix, smooth, latido } = Visor3D;
  let pedirCuadro = () => {};

  /* ---------- Modelo de disparo ----------
     Térmico: el calor sigue a I² (1 = régimen a la nominal). El umbral 1,3² queda entre 1,13 In
     (no debe disparar) y 1,45 In (debe disparar). Magnético: sobre 7,5 In, dentro de la banda C. */

  const TAU = 120;             // s
  const UMBRAL = 1.3 ** 2;
  const REPONE = 1.1;          // bajo este calor la palanca vuelve a enganchar
  const MAGNETICO = 7.5;
  const RITMO = { 1: 60, 1.45: 40, 2.55: 10 }; // segundos simulados por segundo real
  const ENFRIA = 30;

  const q = { cerrado: false, calor: 0, disparo: "", rechazo: false };
  let carga = 2.55, tiempo = 0, espera = 0;

  function disparar(causa) {
    q.cerrado = false;
    q.disparo = causa;
    actualizar();
  }

  function avanzar(dt) {
    if (!q.cerrado || carga > MAGNETICO) {
      q.calor *= Math.exp(-dt * ENFRIA / TAU);
      if (q.calor < 0.004) q.calor = 0;
    } else {
      const s = dt * RITMO[carga], i2 = carga * carga;
      const falta = i2 > UMBRAL ? TAU * Math.log((i2 - q.calor) / (i2 - UMBRAL)) : Infinity;
      if (falta <= s) {
        tiempo += Math.max(0, falta);
        q.calor = UMBRAL;
        disparar("termico");
      } else {
        tiempo += s;
        q.calor = i2 + (q.calor - i2) * Math.exp(-s / TAU);
      }
    }
    avisar();
    pedirCuadro();
  }

  // Con un cortocircuito presente alcanza a verse el cierre y vuelve a abrir.
  function probarCorto() {
    clearTimeout(espera);
    if (q.cerrado && carga > MAGNETICO) espera = setTimeout(() => { if (q.cerrado && carga > MAGNETICO) disparar("magnetico"); }, 300);
  }

  function accionar() {
    q.rechazo = false;
    if (q.cerrado) { q.cerrado = false; q.disparo = ""; }
    else if (q.disparo === "termico" && q.calor > REPONE) {
      q.rechazo = true;
      setTimeout(() => { q.rechazo = false; pedirCuadro(); }, 260);
    } else { q.cerrado = true; q.disparo = ""; tiempo = 0; }
    probarCorto();
    actualizar();
  }

  const duracion = (s) => {
    if (s < 60) return `${Math.round(s)} s`;
    const r = Math.round(s);
    return `${Math.floor(r / 60)} min ${r % 60} s`;
  };

  function avisar() {
    let txt;
    if (q.disparo === "magnetico") txt = "Disparo magnético, instantáneo: el percutor abrió antes de que el bimetal se calentara.";
    else if (q.disparo === "termico") {
      txt = `Disparo térmico a los ${duracion(tiempo)}. ` + (q.calor > REPONE ? "El bimetal sigue curvado y la palanca no engancha." : "Ya enfrió: puedes subir la palanca.");
    } else if (q.cerrado) {
      txt = carga > MAGNETICO ? "Cerrado sobre un cortocircuito." : carga === 1 ? "Conduce 10 A. A la nominal no dispara." : "Conduce con sobrecarga.";
    } else txt = "Circuito abierto. Sube la palanca.";
    if ($("estado").textContent !== txt) $("estado").textContent = txt;
    $("reloj").textContent = q.cerrado && carga < MAGNETICO ? `Cerrado: ${duracion(tiempo)} (tiempo ×${RITMO[carga]})`
      : q.calor > 0 ? `Enfriando (tiempo ×${ENFRIA})` : "Bimetal frío";
    $("calor").style.setProperty("--calor", clamp(q.calor / UMBRAL * 0.827));
    $("palanca").textContent = q.cerrado ? "Bajar la palanca" : "Subir la palanca";
  }

  function dibujarCircuito() {
    const on = q.cerrado, corto = carga > MAGNETICO;
    const p = (d, c) => `<path d="${d}"${c ? ` class="${c}"` : ""}/>`;
    const t = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
    const v = on ? "vivo" : "";
    $("hilos").innerHTML = [
      t(34, 34, "Fase"), p("M16 52H90", "vivo"), p(on ? "M90 52H140" : "M90 52L134 28", "vivo"), t(116, 18, "Q1"),
      t(90, 74, "1"), t(140, 74, "2"), p("M140 52H238", v),
      `<rect x="238" y="36" width="56" height="32" rx="3"${on && !corto ? ' class="vivo"' : ""}/>`, t(266, 26, "Carga"),
      p("M294 52H384"), t(362, 34, "Neutro"),
      ...(corto ? [p("M200 52V100H332V52", "peligro"), `<text class="peligro" x="266" y="92">Cortocircuito</text>`] : []),
    ].join("");
  }

  const arrancar = latido(document.querySelector(".prueba .texto"), () => (q.cerrado && carga < MAGNETICO) || q.calor > 0, avanzar);
  function actualizar() {
    dibujarCircuito();
    avisar();
    arrancar();
    pedirCuadro();
  }
  $("palanca").addEventListener("click", accionar);
  $("cargas").addEventListener("change", (e) => { carga = Number(e.target.value); probarCorto(); actualizar(); });
  carga = Number(document.querySelector("#cargas input:checked").value);
  actualizar();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, mat, M, V, grupo, malla, bloque, perfil, tubo, resorte, tornillo, rotulo, conductor, encender } = visor;

  /* ---------- Piezas ---------- */

  const linea = conductor(), salida = conductor(); // antes y después de los contactos
  [linea, salida].forEach((m) => { m.metalness = 0.5; });
  const indigo = mat("#485199", 0, 0.5);

  const riel = grupo(perfil(M.riel, [
    [-1.75, 0], [-1.75, -0.1], [-1.35, -0.1], [-1.35, -0.75], [1.35, -0.75], [1.35, -0.1],
    [1.75, -0.1], [1.75, 0], [1.25, 0], [1.25, -0.65], [-1.25, -0.65], [-1.25, 0],
  ], 6));

  // Caja: dos costados con la silueta escalonada y el contorno entre ellos
  const silueta = [[-4.25, 0], [4.25, 0], [4.25, 4.4], [2.25, 4.4], [2.25, 6], [-2.25, 6], [-2.25, 4.4], [-4.25, 4.4]];
  const X = [-0.8, 0.8];
  const costado = grupo(perfil(M.claro, silueta, 0.1, -0.85));
  const cuerpo = grupo(
    perfil(M.claro, silueta, 0.1, 0.85),
    bloque(M.claro, X, [-4.25, 4.25], [0, 0.15]),
    ...[1, -1].flatMap((s) => {
      const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      return [
        bloque(M.claro, X, y(4.1, 4.25), [0.15, 4.4]), bloque(M.claro, X, y(2.1, 4.25), [4.25, 4.4]),
        bloque(M.claro, X, y(2.1, 2.25), [4.4, 6]), bloque(M.hueco, [-0.4, 0.4], y(4.24, 4.27), [2.1, 3.0]),
      ];
    }),
    bloque(M.claro, X, [1.35, 2.25], [5.85, 6]), bloque(M.claro, X, [-2.25, -0.55], [5.85, 6]),
    bloque(M.claro, [0.36, 0.8], [-0.55, 1.35], [5.85, 6]), bloque(M.claro, [-0.8, -0.36], [-0.55, 1.35], [5.85, 6]),
  );
  const frente = rotulo(1.7, 4.4, (t, g) => {
    g.fillStyle = "#303030"; g.strokeStyle = "#303030"; g.lineWidth = 0.025;
    t("Q1", 0.85, 0.45, 0.4);
    t("C10", 0.85, 3.02, 0.5);
    t("230 V~", 0.85, 3.45, 0.22, 500);
    t("6000", 0.62, 3.86, 0.22); g.strokeRect(0.28, 3.71, 0.68, 0.3);
    t("3", 1.25, 3.86, 0.22); g.strokeRect(1.1, 3.71, 0.3, 0.3);
  });
  frente.position.z = 6.006;
  cuerpo.add(frente);

  // Bornes
  const borne = (m, s) => {
    const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    const eje = malla(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 16), M.tornillo, 0, s * 3.35, 3.6);
    eje.rotation.x = Math.PI / 2;
    return [bloque(m, [-0.45, 0.45], y(3.0, 3.7), [2.1, 3.0]), eje, tornillo(0, s * 3.35, 4.42, 0.3)];
  };
  const entrada = grupo(...borne(linea, 1)), retorno = grupo(...borne(salida, -1));

  // Bobina con percutor
  const ZB = 2.6, helice = [V(0, 3.05, 2.3), V(0, 2.8, 2.12)];
  for (let i = 0; i <= 84; i++) {
    const a = (i / 84) * 6 * Math.PI * 2;
    helice.push(V(0.5 * Math.sin(a), mix(2.55, 1.2, i / 84), ZB - 0.5 * Math.cos(a)));
  }
  helice.push(V(0, 1.05, 1.8), V(0, 0.9, 1.3), V(0, 0.75, 1.05));
  const cilindroY = (m, r, y0, y1) => malla(new THREE.CylinderGeometry(r, r, y1 - y0, 24), m, 0, (y0 + y1) / 2, ZB);
  const bobina = grupo(
    malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helice), 300, 0.085, 8), linea),
    cilindroY(M.acero, 0.3, 1.25, 2.5),
  );
  const percutor = cilindroY(M.oro, 0.11, 0.75, 1.7);
  const gPercutor = grupo(percutor);

  // Contacto fijo, carril de arco y brazo móvil
  const fijo = grupo(
    bloque(linea, [-0.25, 0.25], [-0.2, 0.85], [0.95, 1.08]),
    bloque(M.plata, [-0.18, 0.18], [0.12, 0.5], [1.08, 1.19]),
  );
  const EJE = [-0.95, 2.35], BRAZO = 1.82;
  const CERRADO = -36.4 * Math.PI / 180, ABIERTO = -6 * Math.PI / 180;
  const brazo = grupo(
    bloque(salida, [-0.2, 0.2], [-0.12, BRAZO], [-0.08, 0.08]),
    bloque(M.plata, [-0.18, 0.18], [BRAZO - 0.32, BRAZO], [-0.17, -0.08]),
  );
  const perno = malla(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 20), M.tornillo);
  perno.rotation.z = Math.PI / 2;
  brazo.add(perno);
  brazo.position.set(0, EJE[0], EJE[1]);
  const gBrazo = grupo(brazo);

  // Resorte que abre los contactos
  const tiro = resorte(0.13, 0.03, 6, 1);
  tiro.rotation.y = Math.PI;
  tiro.position.set(0, -0.2, 3.32);
  const gTiro = grupo(tiro, bloque(M.carrete, [-0.3, 0.3], [-0.34, -0.06], [3.32, 3.42]));

  // Cámara apagachispas
  const PLACAS = Array.from({ length: 9 }, (_, i) => -0.55 - i * 0.25);
  const camara = grupo(...PLACAS.map((y) => bloque(M.acero, [-0.5, 0.5], [y - 0.03, y + 0.03], [0.4, 1.75])),
    bloque(M.carrete, [0.5, 0.56], [-2.65, -0.45], [0.35, 1.8]));

  // Bimetal, soldado al borne 2 y unido al brazo por una trenza
  const PIE = -3.0, LARGO = 1.95, FLECHA = 0.42;
  const flexibles = [];
  const lamina = (m, z) => {
    const g = new THREE.BoxGeometry(0.56, LARGO, 0.07, 1, 16, 1);
    g.translate(0, PIE + LARGO / 2, z);
    const pos = g.attributes.position;
    flexibles.push({ pos, recto: pos.array.slice() });
    const o = malla(g, m);
    o.frustumCulled = false;
    return o;
  };
  const dilata = mat("#e08a3c", 0.5, 0.4, { emissive: "#ff4a12", emissiveIntensity: 0 });
  const bimetal = grupo(lamina(dilata, 3.215), lamina(mat("#c9d0dc", 0.6, 0.35), 3.285),
    bloque(salida, [-0.3, 0.3], [-3.25, -2.95], [2.9, 3.36]),
    tubo(salida, [V(0, EJE[0], EJE[1] + 0.05), V(0, -1.35, 2.75), V(0, -1.9, 2.7), V(0, -2.05, 3.15)], 0.08));
  let flechaPuesta = -1;
  function curvar(flecha) {
    if (Math.abs(flecha - flechaPuesta) < 0.0004) return;
    flechaPuesta = flecha;
    flexibles.forEach(({ pos, recto }) => {
      for (let i = 0; i < recto.length; i += 3) pos.array[i + 2] = recto[i + 2] + flecha * clamp((recto[i + 1] - PIE) / LARGO) ** 2;
      pos.needsUpdate = true;
    });
  }

  // Palanca de disparo: el bimetal empuja su pie hacia el frente y el percutor su brazo hacia abajo
  const Q = [0.35, 3.7], GOLPE = 0.2; // rad
  const disparador = grupo(
    bloque(M.acero, [-0.22, 0.22], [-1.5, 0.1], [-0.07, 0.07]), bloque(M.acero, [-0.22, 0.22], [-1.55, -1.38], [-0.28, 0]),
    bloque(M.acero, [-0.22, 0.22], [-0.05, 0.07], [-1.25, 0]),
  );
  disparador.position.set(0, Q[0], Q[1]);
  const gDisparador = grupo(disparador);

  // Palanca de mando y biela hasta el brazo
  const H = [0.4, 5.2], MANO = 28 * Math.PI / 180;
  const tambor = malla(new THREE.CylinderGeometry(0.55, 0.55, 0.62, 32), indigo);
  tambor.rotation.z = Math.PI / 2;
  const mango = grupo(tambor, bloque(indigo, [-0.3, 0.3], [-0.24, 0.24], [0.3, 2.0]));
  mango.position.set(0, H[0], H[1]);
  const biela = bloque(M.oro, [0.36, 0.44], [-0.05, 0.05], [-0.5, 0.5]);
  const gMango = grupo(mango, biela);

  // Arco: primero entre contactos, después dividido entre placas
  const fuego = new THREE.MeshBasicMaterial({ color: "#FF6A00" });
  const rayo = (y0, z0, y1, z1, n, r) => tubo(fuego, Array.from({ length: n + 1 }, (_, i) =>
    V((i % 2 ? 1 : -1) * 0.05, mix(y0, y1, i / n) + (i % 2 ? 0.05 : -0.05), mix(z0, z1, i / n))), r);
  const arcoLibre = grupo(rayo(0.28, 1.2, 0.6, 2.0, 5, 0.05), rayo(0.2, 1.2, 0.5, 2.0, 4, 0.03));
  const arcoRoto = grupo(...PLACAS.slice(0, -1).map((y, i) => {
    const z = 1.1 + (i % 2 ? 0.12 : -0.1);
    return tubo(fuego, [V(0, y - 0.04, z), V(-0.05, y - 0.11, z + 0.06), V(0.03, y - 0.16, z - 0.05), V(0, y - 0.21, z)], 0.035);
  }));
  [arcoLibre, arcoRoto].forEach((a) => a.children.forEach((o) => { o.castShadow = false; }));

  scene.add(riel, costado, cuerpo, entrada, retorno, bobina, gPercutor, fijo, gBrazo, gTiro, camara, bimetal, gDisparador, gMango, arcoLibre, arcoRoto);

  /* ---------- Guion ---------- */

  // Ver Visor3D.iniciar. Propia: corta = costado retirado
  const guion = [
    { yaw: -36, pitch: 14, r: 5.4, c: [0, 0, 3], abre: 0, corta: 0 },
    { yaw: 12, pitch: 5, r: 4.7, c: [0, 0, 4], abre: 0, corta: 0 },
    { yaw: -58, pitch: 14, r: 8.6, c: [0, 0, 2.2], abre: 1, corta: 0 },
    { yaw: -78, pitch: 5, r: 4.9, c: [0, 0, 3.3], abre: 0, corta: 1 },
    { yaw: -78, pitch: 5, r: 4.0, c: [0, -0.7, 3.7], abre: 0, corta: 1 },
    { yaw: -80, pitch: 4, r: 4.0, c: [0, 0, 3.4], abre: 0, corta: 1 },
    { yaw: -76, pitch: 6, r: 4.9, c: [0, 0, 3.3], abre: 0, corta: 1 },
    { yaw: 28, pitch: 12, r: 5.4, c: [0, 0, 3], abre: 0, corta: 0 },
  ];
  const SOBRECARGA = 4, CORTO = 5, PRUEBA = 6;

  const reparto = [[riel, [0, 0, -6.5]], [costado, [-5.5, 0, -4.2]], [cuerpo, [4.6, 0, -1.5]], [entrada, [0, 1.6, 0]], [retorno, [0, -1.6, 0]],
    [bobina, [0, 1.2, -0.6]], [gPercutor, [0, 0.5, -0.6]], [fijo, [0, 0.2, -2.2]], [camara, [0, -0.4, -2.6]], [gBrazo, [0, 0, -0.6]], [gTiro, [0, 0, 0.2]],
    [bimetal, [0, -1.2, 1.0]], [gDisparador, [0, 0, 1.8]], [gMango, [0, 0.4, 3.4]], [arcoLibre, 0], [arcoRoto, 0]];

  const est = { mano: 1, contacto: 1, h: 0, golpe: 0, palanca: 0 };
  const rotulos = [
    [1, "Curva y nominal", cuerpo, [0.35, -0.85, 6], [110, 10]],
    [1, "Poder de corte", cuerpo, [-0.45, -1.68, 6], [-110, 16]],
    [1, "Clase", cuerpo, [0.55, -1.68, 6], [90, 40]],
    [1, "Palanca", mango, [0.3, 0, 1.8], [100, -20]],
    [2, "Bobina", bobina, [0, 1.9, 2.1], [-70, -90]],
    [2, "Percutor", gPercutor, [0, 0.9, 2.6], [90, -120]],
    [2, "Contacto móvil", brazo, [0, 1.6, 0], [-60, -110]],
    [2, "Cámara", camara, [0, -2.4, 0.6], [-30, 90]],
    [2, "Bimetal", bimetal, [0, -2.4, 3.3], [70, 50]],
    [2, "Palanca de disparo", disparador, [0, -1.2, 0], [80, 60]],
    [2, "Mando", mango, [0, 0, 1.6], [10, -70]],
    [3, "Borne 1", entrada, [-0.45, 3.35, 2.4], [-90, -10]],
    [3, "Bobina", bobina, [-0.5, 1.9, 2.4], [-120, -10]],
    [3, "Contactos", fijo, [-0.2, 0.3, 1.2], [-90, -20]],
    [3, "Bimetal", bimetal, [-0.28, -1.9, 3.3], [110, 40]],
    [3, "Borne 2", retorno, [-0.45, -3.35, 2.4], [-90, 10]],
    [4, "Bimetal", bimetal, [-0.28, -2.4, 3.3], [90, 40]],
    [4, "Empuja la palanca", disparador, [-0.22, -1.45, -0.1], [120, 60], () => smooth(0.5, 0.8, est.h)],
    [5, "Percutor", percutor, [-0.1, -0.2, 0], [130, -30]],
    [5, "Arco", arcoLibre, [0, 0.4, 1.6], [-120, -60], () => (arcoLibre.visible ? 1 : 0)],
    [5, "Cámara apagachispas", camara, [-0.5, -1.5, 0.6], [-60, 100]],
  ];

  /* ---------- Animación ---------- */

  const secuencia = [...$("secuencia").children];

  function alCuadro({ paso, val, cierre, seguir }) {
    // mano y contacto: 1 = cerrado; h: calor relativo al umbral; golpe: recorrido del percutor
    let mano = 1, contacto = 1, h = 0, golpe = 0, circula = false, libre = false, roto = false, saltado = false;
    if (paso === 3) { circula = true; h = 0.3; }
    else if (paso === SOBRECARGA) { circula = true; h = 0.86; }
    else if (paso === CORTO) {
      golpe = smooth(0.1, 0.3, cierre) * (1 - smooth(0.85, 0.95, cierre));
      contacto = 1 - smooth(0.3, 0.6, cierre);
      mano = 1 - smooth(0.45, 0.8, cierre);
      libre = contacto < 0.97 && cierre < 0.6;
      roto = cierre >= 0.6 && cierre < 0.85;
      circula = cierre < 0.85;
      saltado = cierre > 0.3;
    } else if (paso === PRUEBA) {
      const corto = carga > MAGNETICO;
      mano = q.cerrado ? 1 : q.rechazo ? 0.6 : 0;
      contacto = q.cerrado ? 1 : 0;
      h = q.calor / UMBRAL;
      circula = q.cerrado;
      saltado = q.disparo !== "";
      golpe = q.cerrado && corto ? 1 : 0;
      roto = q.disparo === "magnetico" && est.contacto > 0.04;
    }
    const lento = paso === SOBRECARGA ? 1.6 : 12;
    seguir(est, "h", h, lento);
    seguir(est, "golpe", golpe, paso === PRUEBA ? 40 : 14);
    seguir(est, "contacto", contacto, paso === PRUEBA ? 26 : 14);
    seguir(est, "mano", mano, 14);

    curvar(FLECHA * est.h);
    percutor.position.y = 1.225 - 0.55 * est.golpe;

    // La palanca gira con el mayor de los dos empujes: pie del bimetal o percutor
    const porCalor = Math.max(0, FLECHA * est.h - 0.12) / (FLECHA - 0.12);
    const porGolpe = Math.max(0, est.golpe - 0.55) / 0.45;
    disparador.rotation.x = -GOLPE * clamp(Math.max(porCalor, porGolpe));

    const fi = mix(ABIERTO, CERRADO, est.contacto);
    brazo.rotation.x = fi;
    tiro.scale.z = 3.32 - (EJE[1] + (-0.2 - EJE[0]) * Math.tan(fi)) - 0.08;

    // Biela entre la manivela de la palanca y el brazo
    const th = mix(-MANO, MANO, est.mano);
    mango.rotation.x = -th;
    const k = [H[0] - 0.75 * Math.sin(th), H[1] - 0.75 * Math.cos(th)];
    const b = [EJE[0] + 0.95 * Math.cos(fi), EJE[1] + 0.95 * Math.sin(fi)];
    const dy = k[0] - b[0], dz = k[1] - b[1];
    biela.position.set(0.4, (k[0] + b[0]) / 2, (k[1] + b[1]) / 2);
    biela.scale.z = Math.hypot(dy, dz);
    biela.rotation.x = -Math.atan2(dy, dz);

    // En celeste, lo que tiene tensión; el borne 1 la conserva siempre
    encender(linea, paso >= 3 && paso <= PRUEBA);
    encender(salida, circula);
    dilata.emissiveIntensity = clamp(est.h) ** 2 * 0.8;
    arcoLibre.visible = libre;
    // El arco se estira desde el contacto fijo (z = 1,2) a medida que el brazo se aleja
    const abertura = clamp(1 - est.contacto, 0.1, 1);
    arcoLibre.scale.z = abertura;
    arcoLibre.position.z = 1.2 * (1 - abertura);
    arcoRoto.visible = roto;

    const corta = val("corta");
    corte.constant = mix(8, -0.78, smooth(0, 1, corta));
    costado.visible = corta < 0.5;

    if (paso === CORTO) {
      [cierre > 0.2, saltado, cierre >= 0.85].forEach((si, n) => secuencia[n].classList.toggle("si", si));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: CORTO, alCuadro });
})();
