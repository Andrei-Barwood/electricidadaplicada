/* Automático termomagnético C10 en 3D. Modelo hecho por código sobre visor3d.js y caja-riel.js.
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
  const { scene, corte, encender } = visor;

  const { linea, salida, riel, costado, cuerpo, entrada, retorno, bobina, percutor, gPercutor, fijo, EJE, CERRADO, ABIERTO, brazo, gBrazo, tiro, gTiro, camara, FLECHA, dilata, bimetal, curvar, GOLPE, disparador, gDisparador, H, MANO, mango, biela, gMango, arcoLibre, arcoRoto } = ModeloAutomatico.crear(visor);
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
