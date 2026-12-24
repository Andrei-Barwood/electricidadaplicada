/* Motor trifásico de inducción en 3D. Modelo hecho por código sobre visor3d.js.
   Bornes como en Motor3Phase de industrial.js. El eje va en z, con la salida hacia el frente.
   Máquina de dos polos: el campo da una vuelta por ciclo. Sin escala: 1 unidad son unos 25 mm. */
(() => {
  "use strict";

  const { $, clamp, smooth, latido } = Visor3D;
  const VUELTA = Math.PI * 2, G = Math.PI / 180;
  let pedirCuadro = () => {};

  /* ---------- Campo ----------
     Ejes de U, V y W a 90, 330 y 210 grados: con L1-L2-L3 en U1-V1-W1 el giro es horario mirando
     el extremo del eje, como fija la convención de bornes. El campo es la suma de cada corriente sobre su eje. */

  const EJES = [90, 330, 210].map((a) => a * G);

  function corrientes(fase, caso) {
    const i = [0, 1, 2].map((k) => Math.cos(fase - k * VUELTA / 3));
    if (caso === "cambio") return [i[0], i[2], i[1]];
    if (caso === "falta") return [Math.cos(fase), -Math.cos(fase), 0]; // en estrella, lo que entra por L1 sale por L2
    return i;
  }
  function campo(i) {
    const x = i.reduce((s, v, k) => s + v * Math.cos(EJES[k]), 0) / 1.5;
    const y = i.reduce((s, v, k) => s + v * Math.sin(EJES[k]), 0) / 1.5;
    return { largo: Math.hypot(x, y), angulo: Math.atan2(y, x) };
  }

  /* ---------- Prueba ---------- */

  const SINCRONA = 3000, NOMINAL = 3.4, REGIMEN = 0.95; // rpm, A, fracción de la síncrona
  const VISTA = VUELTA / 3;                             // rad/s del campo en pantalla: una vuelta cada 3 s
  const m = { marcha: false, caso: "normal", fase: 0, rotor: 0, vel: 0 };

  function avanzar(dt) {
    let meta = 0;
    if (m.marcha) {
      m.fase = (m.fase + VISTA * dt) % VUELTA;
      if (m.caso === "falta") meta = Math.abs(m.vel) > 0.5 ? 0.9 * Math.sign(m.vel) : 0; // sin arranque propio
      else meta = m.caso === "cambio" ? -REGIMEN : REGIMEN;
    }
    m.vel += (meta - m.vel) * (1 - Math.exp(-dt / 1.3));
    if (Math.abs(meta - m.vel) < 0.002) m.vel = meta;
    m.rotor = (m.rotor + VISTA * m.vel * dt) % VUELTA;
    avisar();
    pedirCuadro();
  }

  function corriente() {
    if (!m.marcha) return 0;
    const sentido = m.caso === "cambio" ? -1 : 1;
    if (m.caso === "falta") return NOMINAL * (Math.abs(m.vel) > 0.5 ? 1.73 : 5.2);
    return NOMINAL * (1 + 5 * clamp((1 - m.vel * sentido - (1 - REGIMEN)) / REGIMEN));
  }

  const miles = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ".");
  function avisar() {
    const gira = Math.abs(m.vel) > 0.5, sentido = m.caso === "cambio" ? -1 : 1;
    let txt, riesgo = false;
    if (!m.marcha) txt = Math.abs(m.vel) > 0.02 ? "Desconectado: se detiene por inercia." : "Motor detenido.";
    else if (m.caso === "falta") {
      riesgo = true;
      txt = gira ? "Sigue girando con dos fases, pero sobrecargado: el relé térmico debe sacarlo."
        : "Zumba y no parte: con dos fases el campo no gira, solo late.";
    } else if (m.vel * sentido < 0) txt = "Frena a contramarcha: la corriente es mayor que en la partida.";
    else if (Math.abs(m.vel) < 0.9) txt = "Partiendo: la corriente es varias veces la nominal.";
    else txt = m.caso === "cambio" ? "Gira en sentido antihorario: bastó cambiar dos fases." : "En régimen: gira en sentido horario mirando el eje, un poco más lento que el campo.";
    if ($("estado").textContent !== txt) $("estado").textContent = txt;
    $("estado").classList.toggle("peligro", riesgo);
    const a = corriente();
    $("reloj").textContent = `Rotor ${miles(Math.abs(m.vel) * SINCRONA)} rpm, corriente ${a.toFixed(a < 10 ? 1 : 0).replace(".", ",")} A`;
    $("marcha").textContent = m.marcha ? "Detener" : "Partir";
    dibujarOndas();
  }

  const COLOR = ["#ED4329", "#E08A3C", "#7F8AF0"]; // U, V, W: solo para distinguirlas
  function dibujarOndas() {
    const X = (f) => 34 + f / VUELTA * 350, Y = (v) => 56 - v * 38;
    const onda = (k) => Array.from({ length: 49 }, (_, n) => {
      const f = n / 48 * VUELTA;
      return `${n ? "L" : "M"}${X(f).toFixed(1)} ${Y(corrientes(f, m.caso)[k]).toFixed(1)}`;
    }).join("");
    const i = corrientes(m.fase, m.caso);
    $("hilos").innerHTML = `<path d="M34 56H384"/>`
      + [0, 1, 2].map((k) => `<path d="${onda(k)}" style="stroke:${COLOR[k]};stroke-width:3"/>`).join("")
      + `<path d="M${X(m.fase)} 12V100" style="stroke:var(--tinta)"/>`
      + i.map((v, k) => `<circle cx="${X(m.fase)}" cy="${Y(v)}" r="5" style="fill:${COLOR[k]};stroke:var(--tinta);stroke-width:1.5"/>`).join("")
      + ["U", "V", "W"].map((s, k) => `<text x="14" y="${36 + k * 24}" style="fill:${COLOR[k]};font-weight:600">${s}</text>`).join("");
  }

  const arrancar = latido(document.querySelector(".prueba .texto"), () => m.marcha || m.vel !== 0, avanzar);
  const cambio = () => { avisar(); arrancar(); pedirCuadro(); };
  $("marcha").addEventListener("click", () => { m.marcha = !m.marcha; cambio(); });
  $("casos").addEventListener("change", (e) => { m.caso = e.target.value; cambio(); });
  m.caso = document.querySelector("#casos input:checked").value;
  avisar();

  let puente = document.querySelector("#conexion input:checked").value;
  function mostrarPuente() {
    $("tension").textContent = puente === "y"
      ? "Con red de 380 V, cada bobinado recibe 220 V. Es lo que pide esta placa."
      : "Con red de 380 V, cada bobinado recibe 380 V en vez de 220: este motor se quema. El triángulo es para una red de 220 V, o para un motor de placa 380/660.";
    $("tension").classList.toggle("peligro", puente === "d");
    pedirCuadro();
  }
  $("conexion").addEventListener("change", (e) => { puente = e.target.value; mostrarPuente(); });
  mostrarPuente();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, caja, mat, M, V, grupo, malla, bloque, tubo, rotulo } = visor;
  corte.normal.set(0, 0, -1); // conserva z < constante: se abre por el lado del eje

  /* ---------- Piezas ---------- */

  const polar = (r, a, z) => V(r * Math.cos(a), r * Math.sin(a), z);
  // Cilindro o anillo con eje en z, entre z0 y z1
  function anillo(mt, r1, r0, z0, z1, huecos = []) {
    const s = new THREE.Shape();
    s.absarc(0, 0, r1, 0, VUELTA, false);
    const agujero = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, VUELTA, true); s.holes.push(p); };
    if (r0) agujero(0, 0, r0);
    huecos.forEach(([x, y, r]) => agujero(x, y, r));
    return malla(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 40 }), mt, 0, 0, z0);
  }
  const barraZ = (mt, r, a, radio, z0, z1) => {
    const o = malla(new THREE.CylinderGeometry(radio, radio, z1 - z0, 14), mt, r * Math.cos(a), r * Math.sin(a), (z0 + z1) / 2);
    o.rotation.x = Math.PI / 2;
    return o;
  };
  const laton = mat("#d9b36a", 0.35, 0.4), cobre = mat("#d9824a", 0.35, 0.4);
  const acero = mat("#aeb6c4", 0.45, 0.45), aluminio = mat("#dde3ec", 0.6, 0.35), ejeM = mat("#c3cbd6", 0.7, 0.3, caja);

  // Carcasa con aletas, pies y placa
  const carcasa = grupo(anillo(M.base, 3.25, 3.02, -2.8, 2.8));
  for (let g = 0; g < 360; g += 10) {
    const arriba = g > 58 && g < 122, placa = g > 158 && g < 202, abajo = g > 228 && g < 312;
    if (arriba || placa || abajo) continue;
    const f = bloque(M.base, [3.2, 3.55], [-0.05, 0.05], [-2.7, 2.7]);
    const h = grupo(f);
    h.rotation.z = g * G;
    carcasa.add(h);
  }
  [-1, 1].forEach((s) => carcasa.add(
    bloque(M.base, s > 0 ? [1.5, 3.1] : [-3.1, -1.5], [-3.9, -3.6], [-2.2, 2.2]),
    bloque(M.base, s > 0 ? [1.6, 1.9] : [-1.9, -1.6], [-3.7, -2.6], [-2.2, 2.2]),
  ));
  carcasa.add(bloque(M.claro, [-3.42, -3.3], [-1.05, 1.05], [-1.9, 1.9]), bloque(M.base, [-3.32, -3.1], [-0.9, 0.9], [-1.7, 1.7]));
  const placaMotor = rotulo(3.7, 2.0, (t, g) => {
    g.fillStyle = "#303030"; g.strokeStyle = "#303030"; g.lineWidth = 0.02;
    t("MOTOR 3~  M1", 1.85, 0.27, 0.27);
    g.strokeRect(0.12, 0.47, 3.46, 1.4);
    [["220 V Δ", "5,9 A"], ["380 V Y", "3,4 A"], ["1,5 kW", "50 Hz"], ["2.850 rpm", "cos φ 0,84"]].forEach(([a, b], i) => {
      t(a, 1.0, 0.68 + i * 0.33, 0.25); t(b, 2.7, 0.68 + i * 0.33, 0.25);
    });
  });
  placaMotor.rotation.y = -Math.PI / 2;
  placaMotor.position.set(-3.425, 0, 0);
  carcasa.add(placaMotor);

  // Caja de bornes: finales atrás (W2 U2 V2), principios adelante (U1 V1 W1)
  const BX = [-0.85, 0, 0.85], FILA = 0.42;
  const cajaB = grupo(
    bloque(M.base, [-1.5, 1.5], [3.0, 3.75], [-1.3, 1.3]),
    bloque(M.base, [-1.5, -1.38], [3.7, 4.7], [-1.3, 1.3]), bloque(M.base, [1.38, 1.5], [3.7, 4.7], [-1.3, 1.3]),
    bloque(M.base, [-1.5, 1.5], [3.7, 4.7], [-1.3, -1.18]), bloque(M.base, [-1.5, 1.5], [3.7, 4.7], [1.18, 1.3]),
    bloque(M.carrete, [-1.3, 1.3], [3.75, 3.95], [-1.0, 1.0]),
  );
  BX.forEach((x) => [-FILA, FILA].forEach((z) => cajaB.add(
    malla(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 16), laton, x, 4.3, z),
    malla(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 6), laton, x, 4.32, z),
  )));
  const letras = rotulo(2.5, 1.9, (t, g) => {
    g.fillStyle = "#303030";
    ["W2", "U2", "V2"].forEach((s, i) => t(s, 1.25 + BX[i], 0.1, 0.23));
    ["U1", "V1", "W1"].forEach((s, i) => t(s, 1.25 + BX[i], 1.8, 0.23));
  });
  letras.rotation.x = -Math.PI / 2;
  letras.position.set(0, 3.955, 0);
  cajaB.add(letras);
  const pletina = (x0, x1, z0, z1) => bloque(cobre, [x0 - 0.14, x1 + 0.14], [4.12, 4.2], [z0 - 0.14, z1 + 0.14]);
  const estrella = grupo(pletina(BX[0], BX[2], -FILA, -FILA)), triangulo = grupo(...BX.map((x) => pletina(x, x, -FILA, FILA)));
  cajaB.add(estrella, triangulo);
  const tapaB = grupo(bloque(M.base, [-1.55, 1.55], [4.7, 4.88], [-1.35, 1.35]));

  // Escudos, rodamientos, ventilador y caperuza
  const rodamiento = (z) => grupo(anillo(acero, 0.95, 0.8, z - 0.18, z + 0.18), anillo(acero, 0.58, 0.44, z - 0.18, z + 0.18),
    ...Array.from({ length: 9 }, (_, i) => barraZ(aluminio, 0.69, i * VUELTA / 9, 0.1, z - 0.1, z + 0.1)));
  const escudoF = grupo(anillo(M.base, 3.25, 0.96, 2.8, 3.1), anillo(M.base, 1.3, 0.96, 3.05, 3.4));
  const escudoT = grupo(anillo(M.base, 3.25, 0.96, -3.1, -2.8), anillo(M.base, 1.3, 0.96, -3.4, -3.05));
  const rodF = rodamiento(3.18), rodT = rodamiento(-3.18);
  const aspas = grupo(anillo(M.carrete, 0.8, 0.4, -4.3, -3.8), anillo(M.carrete, 2.3, 0.7, -3.86, -3.78));
  for (let i = 0; i < 8; i++) {
    const h = grupo(bloque(M.carrete, [0.7, 2.35], [-0.04, 0.04], [-4.45, -3.8]));
    h.rotation.z = i * VUELTA / 8;
    aspas.add(h);
  }
  const ventilador = grupo(aspas);
  const rejilla = [1.0, 1.7, 2.4].flatMap((r, k) => Array.from({ length: 8 + k * 6 }, (_, i) => {
    const a = i * VUELTA / (8 + k * 6);
    return [r * Math.cos(a), r * Math.sin(a), 0.2];
  }));
  const caperuza = grupo(anillo(M.claro, 3.4, 3.3, -5.0, -3.0), anillo(M.claro, 3.4, 0, -5.08, -4.98, rejilla));

  // Estator: 12 ranuras abiertas al entrehierro
  const R_IN = 1.78, R_RAN = 2.5, MEDIA = 8.5 * G;
  const est = new THREE.Shape();
  est.absarc(0, 0, 3.0, 0, VUELTA, false);
  const hueco = new THREE.Path(), pts = [];
  for (let i = 0; i < 12; i++) {
    const c = (15 + 30 * i) * G;
    [[R_IN, -MEDIA], [R_RAN, -MEDIA * 0.8], [R_RAN, MEDIA * 0.8], [R_IN, MEDIA], [R_IN, MEDIA + 4.5 * G], [R_IN, MEDIA + 9 * G]].forEach(([r, d]) =>
      pts.push(new THREE.Vector2(r * Math.cos(c + d), r * Math.sin(c + d))));
  }
  hueco.setFromPoints(pts.reverse());
  est.holes.push(hueco);
  const estator = grupo(malla(new THREE.ExtrudeGeometry(est, { depth: 4, bevelEnabled: false, curveSegments: 48 }), acero, 0, 0, -2));

  // Bobinados: dos bobinas por fase, de una ranura a la opuesta
  const fases = COLOR.map((c) => mat(c, 0.1, 0.45, { emissive: c, emissiveIntensity: 0 }));
  [0, 240, 120].forEach((centro, k) => [-15, 15].forEach((d, n) => {
    // Las cabezas de bobina rodean por fuera de las ranuras, para dejar a la vista qué fase ocupa cada una
    const a = (centro + d) * G, zf = 2.18 + 0.16 * k, r = 2.62 + 0.13 * k, giro = n ? 1 : -1;
    [1, -1].forEach((s) => {
      const arco = Array.from({ length: 15 }, (_, i) => polar(r, a + giro * (0.06 + (Math.PI - 0.12) * i / 14), s * zf));
      arco.unshift(polar(2.14, a, s * 2.0));
      arco.push(polar(2.14, a + Math.PI, s * 2.0));
      estator.add(tubo(fases[k], arco, 0.06, false, 0.3));
    });
    estator.add(barraZ(fases[k], 2.14, a, 0.23, -2.1, 2.1), barraZ(fases[k], 2.14, a + Math.PI, 0.23, -2.1, 2.1));
  }));

  // Rotor: paquete, jaula y eje. La marca dorada deja ver el giro.
  const rotor = grupo(anillo(acero, 1.58, 0.42, -2, 2), anillo(aluminio, 1.52, 1.15, 2, 2.22), anillo(aluminio, 1.52, 1.15, -2.22, -2),
    ...Array.from({ length: 16 }, (_, i) => barraZ(aluminio, 1.5, i * VUELTA / 16, 0.1, -2, 2)),
    malla(new THREE.CylinderGeometry(0.42, 0.42, 9.6, 32).rotateX(Math.PI / 2), ejeM, 0, 0, 0.5),
    malla(new THREE.CylinderGeometry(0.41, 0.41, 0.05, 32).rotateX(Math.PI / 2), acero, 0, 0, 2.24),
    bloque(ejeM, [-0.09, 0.09], [0.3, 0.52], [3.9, 5.1]),
    bloque(M.oro, [-0.13, 0.13], [0.55, 1.5], [2.2, 2.3]));
  const gRotor = grupo(rotor);

  // Flecha del campo resultante
  const dorado = new THREE.MeshBasicMaterial({ color: "#F0C02E" });
  const asta = malla(new THREE.CylinderGeometry(0.09, 0.09, 2.3, 16), dorado, 0, -0.25, 0);
  const cabeza = malla(new THREE.CylinderGeometry(0, 0.3, 0.6, 24), dorado, 0, 1.15, 0);
  const flecha = grupo(asta, cabeza);
  flecha.children.forEach((o) => { o.castShadow = false; });
  flecha.position.z = 2.85;
  const gFlecha = grupo(flecha);

  const fijo = grupo(carcasa, cajaB);
  scene.add(fijo, tapaB, escudoF, escudoT, rodF, rodT, ventilador, caperuza, estator, gRotor, gFlecha);

  /* ---------- Guion ---------- */

  // Ver Visor3D.iniciar. Propias: corta = lado del eje abierto; destapa = caja de bornes sin tapa
  const guion = [
    { yaw: -40, pitch: 16, r: 6.7, c: [0, 0.3, 0], abre: 0, corta: 0, destapa: 0 },
    { yaw: -82, pitch: 4, r: 4.7, c: [-3, 0.2, -0.9], abre: 0, corta: 0, destapa: 0 },
    { yaw: -62, pitch: 16, r: 16.8, c: [0, 0.3, 0.4], abre: 1, corta: 0, destapa: 0 },
    { yaw: -4, pitch: 74, r: 3.0, c: [0, 4.1, 0], abre: 0, corta: 0, destapa: 1 },
    { yaw: -14, pitch: 9, r: 4.3, c: [0, 0, 2], abre: 0, corta: 1, destapa: 0 },
    { yaw: -8, pitch: 6, r: 3.9, c: [0, 0, 2], abre: 0, corta: 1, destapa: 0 },
    { yaw: -14, pitch: 9, r: 4.3, c: [0, 0, 2], abre: 0, corta: 1, destapa: 0 },
    { yaw: 34, pitch: 14, r: 6.7, c: [0, 0.3, 0], abre: 0, corta: 0, destapa: 0 },
  ];
  const CAMPO = 5, PRUEBA = 6;

  const reparto = [[caperuza, -12.4], [ventilador, -9.4], [escudoT, -6.2], [rodT, -4.9], [fijo, -3.2], [tapaB, [0, 1.6, -3.2]],
    [estator, 3.0], [gRotor, 9.0], [rodF, 12.0], [escudoF, 13.4], [gFlecha, 0]];

  const rotulos = [
    [1, "Placa", carcasa, [-3.42, 1.0, 1.4], [70, -70]],
    [2, "Caperuza", caperuza, [0, 3.4, -4], [-10, -70]],
    [2, "Ventilador", ventilador, [0, -2.3, -4], [-10, 90]],
    [2, "Carcasa", carcasa, [0, -3.7, 0], [-10, 70]],
    [2, "Estator", estator, [0, 3.0, 0.5], [0, -90]],
    [2, "Rotor de jaula", gRotor, [0, -1.58, 0], [0, 110]],
    [2, "Rodamiento", rodF, [0, 0.95, 3.2], [-20, -100]],
    [2, "Escudo", escudoF, [0, -3.25, 3], [0, 50]],
    [4, "U1-U2", estator, [2.1, 0.55, 2.2], [130, -30]],
    [4, "V1-V2", estator, [-0.8, -2.0, 2.2], [-110, 60]],
    [4, "W1-W2", estator, [-0.8, 2.0, 2.2], [-110, -60]],
    [4, "Barras de la jaula", gRotor, [0.9, -1.1, 2.25], [150, 130]],
    [5, "Campo resultante", flecha, [0, 0.9, 0], [150, -130]],
  ];

  /* ---------- Animación ---------- */

  const estV = { flecha: 0 };
  const secuencia = [...$("secuencia").children];

  function alCuadro({ paso, val, cierre, seguir }) {
    let fase = 0, giro = 0, caso = "normal", activo = paso === CAMPO;
    if (paso === CAMPO) {
      fase = cierre * VUELTA;
      giro = fase * 0.95;
    } else if (paso === PRUEBA) {
      ({ fase, caso } = m);
      giro = m.rotor;
      activo = m.marcha;
    }
    const i = corrientes(fase, caso), b = campo(i);
    fases.forEach((f, k) => { // brillo según la corriente de cada fase
      const brillo = activo ? Math.abs(i[k]) : 0.75;
      f.color.set(COLOR[k]).multiplyScalar(0.25 + 0.75 * brillo);
      f.emissiveIntensity = activo ? 0.45 * brillo : 0;
    });
    rotor.rotation.z = aspas.rotation.z = -giro; // positivo = horario visto de frente

    // La flecha apunta por +y en reposo; su largo es el módulo del campo
    seguir(estV, "flecha", activo ? 1 : 0, 12);
    flecha.visible = estV.flecha > 0.02 && b.largo > 0.02;
    flecha.rotation.z = b.angulo - Math.PI / 2;
    flecha.scale.setScalar(Math.max(0.02, estV.flecha * b.largo));

    const corta = val("corta"), destapa = val("destapa");
    corte.constant = 9 - 6.7 * corta + 20 * val("abre");
    escudoF.visible = rodF.visible = corta < 0.75;
    tapaB.position.y += 5 * destapa;
    tapaB.visible = destapa < 0.6;
    estrella.visible = paso !== 3 || puente === "y";
    triangulo.visible = !estrella.visible;

    if (paso === CAMPO) {
      // Se marca la fase cuya corriente está más cerca de su máximo
      const mayor = i.indexOf(Math.max(...i));
      secuencia.forEach((li, k) => li.classList.toggle("si", k === mayor));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: CAMPO, alCuadro });
})();
