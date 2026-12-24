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

  const { COLOR } = ModeloMotor; // U, V, W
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
  const { scene, corte } = visor;
  corte.normal.set(0, 0, -1); // conserva z < constante: se abre por el lado del eje

  const { carcasa, estrella, triangulo, tapaB, escudoF, escudoT, rodF, rodT, aspas, ventilador, caperuza, estator, fases, rotor, gRotor, flecha, gFlecha, fijo } = ModeloMotor.crear(visor);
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
