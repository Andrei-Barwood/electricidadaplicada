/* Interruptor 9/12 en 3D. Modelo hecho por código sobre visor3d.js y modulo-tecla.js.
   Bornes como en simulador.html: L = común (fase), 1 = salida (retorno). z = 0 es la cara del muro. */
(() => {
  "use strict";

  const { $, mix, smooth } = Visor3D;
  let pedirCuadro = () => {};

  /* ---------- Prueba: qué conductor corta ---------- */

  const prueba = { cerrado: false, corta: "fase" };

  // Tensión respecto de tierra a cada lado del interruptor (el circuito está alimentado).
  function tensiones() {
    const { cerrado, corta } = prueba;
    if (corta === "fase") return { comun: true, salida: cerrado, porta: cerrado };
    // En el neutro: el común está a neutro y la fase llega a la salida a través de la lámpara.
    return { comun: false, salida: !cerrado, porta: true };
  }

  function actualizar() {
    const { cerrado, corta } = prueba, v = tensiones();
    const riesgo = !cerrado && v.porta;
    const p = (d, vivo) => `<path d="${d}"${vivo ? ' class="vivo"' : ""}/>`;
    const t = (x, y, s, c) => `<text x="${x}" y="${y}"${c ? ` class="${c}"` : ""}>${s}</text>`;
    const contacto = (x, antes, despues) => // borne L a la izquierda si corta la fase, a la derecha si corta el neutro
      p(cerrado ? `M${x} 70H${x + 50}` : (corta === "fase" ? `M${x} 70L${x + 44} 46` : `M${x + 6} 46L${x + 50} 70`),
        cerrado ? antes && despues : v.comun);
    const lampara = (x, izq, der) => p(`M${x - 40} 70H${x - 22}`, izq) + p(`M${x + 22} 70H${x + 40}`, der)
      + `<circle cx="${x}" cy="70" r="22"${cerrado ? ' class="falla"' : ""}/>`
      + p(`M${x - 15} 55L${x + 15} 85M${x + 15} 55L${x - 15} 85`)
      + (riesgo ? `<circle class="peligro" cx="${x}" cy="70" r="31"/>` : "");
    const fase = corta === "fase";
    const sw = fase ? 90 : 250, lam = fase ? 270 : 130;
    $("hilos").innerHTML = [
      t(34, 52, "Fase"), t(368, 52, "Neutro"),
      p(`M28 70H${fase ? sw : lam - 40}`, true),
      contacto(sw, fase ? v.comun : v.salida, fase ? v.salida : v.comun),
      fase ? p(`M${sw + 50} 70H${lam - 40}`, v.salida) : p(`M${lam + 40} 70H${sw}`, v.salida),
      lampara(lam, fase ? v.salida : true, fase ? false : v.salida),
      p(`M${fase ? lam + 40 : sw + 50} 70H372`, false),
      t(sw + 25, 32, "9/12"), t(sw, 92, fase ? "L" : "1"), t(sw + 50, 92, fase ? "1" : "L"),
      t(lam, 24, riesgo ? "¡Con tensión!" : "Lámpara", riesgo ? "peligro" : ""),
      t(lam, 124, v.porta ? "Portalámparas: 220 V" : "Portalámparas: 0 V"),
    ].join("");
    $("tecla").setAttribute("aria-pressed", cerrado);
    $("estado").classList.toggle("peligro", riesgo);
    $("estado").textContent = cerrado
      ? (fase ? "Luz encendida. Al apagar, la fase se corta en el muro." : "Luz encendida. Desde afuera no se nota el error.")
      : (riesgo ? "Luz apagada, pero el portalámparas sigue con 220 V. Quien cambie la lámpara puede recibir una descarga."
        : "Luz apagada y portalámparas sin tensión.");
    pedirCuadro();
  }
  $("tecla").addEventListener("click", () => { prueba.cerrado = !prueba.cerrado; actualizar(); });
  $("cortes").addEventListener("change", (e) => { prueba.corta = e.target.value; actualizar(); });
  prueba.corta = document.querySelector("#cortes input:checked").value;
  actualizar();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, mat, V, grupo, tubo, encender } = visor;

  /* ---------- Piezas ---------- */

  const sw = ModuloTecla.crear(visor, { bornes: { arriba: "1", comun: "L" } });
  const { modulo, fijos, balancin, gBalancin, tecla, gTecla, comun, arriba: salida, est } = sw;
  const muro = ModuloTecla.montaje(visor);
  const { cajaMuro, bastidor, placaFrontal } = muro;
  const rojo = mat("#ED4329", 0, 0.5), rosado = mat("#F2A08F", 0, 0.5);

  // Conductores: fase al común, retorno desde la salida
  const cables = grupo(
    tubo(rojo, [V(0.2, -1.4, -2.85), V(0.25, -1.45, -3.3), V(1.4, -1.2, -3.75), V(2.9, -0.4, -3.9), V(3.2, -0.25, -4.6), V(3.2, -0.25, -6.6)], 0.17),
    tubo(rosado, [V(0.2, 1.4, -2.85), V(0.25, 1.45, -3.3), V(1.4, 1.2, -3.75), V(2.9, 0.4, -3.9), V(3.2, 0.25, -4.6), V(3.2, 0.25, -6.6)], 0.17),
  );

  scene.add(cajaMuro, modulo, fijos, gBalancin, gTecla, bastidor, placaFrontal, cables);

  /* ---------- Guion ---------- */

  // Ver Visor3D.iniciar. Propias: corta = sección por el eje de la tecla; quita = caja del muro retirada
  const guion = [
    { yaw: -30, pitch: 14, r: 6.9, c: [0, 0, -1], abre: 0, corta: 0, quita: 0 },
    { yaw: 16, pitch: 8, r: 7.0, c: [0, 0, 0], abre: 0, corta: 0, quita: 0 },
    { yaw: -150, pitch: 14, r: 6.9, c: [-0.5, 0, -1.6], abre: 0, corta: 0, quita: 1 },
    { yaw: -66, pitch: 16, r: 13, c: [0, 0, -1.2], abre: 1, corta: 0, quita: 0 },
    { yaw: -70, pitch: 8, r: 4.3, c: [0, 0, -1.3], abre: 0, corta: 1, quita: 0 },
    { yaw: -76, pitch: 6, r: 3.9, c: [0, 0, -1.2], abre: 0, corta: 1, quita: 0 },
    { yaw: -70, pitch: 8, r: 4.3, c: [0, 0, -1.3], abre: 0, corta: 1, quita: 0 },
    { yaw: 26, pitch: 12, r: 6.9, c: [0, 0, -1], abre: 0, corta: 0, quita: 0 },
  ];
  const CIERRE = 5, PRUEBA = 6;

  const reparto = [[cajaMuro, -9.5], [cables, -4.4], [modulo, -4.4], [fijos, -1.6], [gBalancin, 0.2], [bastidor, 2.6], [gTecla, 5.0], [placaFrontal, 8.6]];

  const rotulos = [
    [1, "Placa", placaFrontal, [-4.4, 2.6, 0.95], [-20, -84]],
    [1, "Tecla", tecla, [0.3, -1.2, 0.75], [110, 70]],
    [2, "L: llega la fase", fijos, [0.3, -1.4, -2.9], [-110, 66]],
    [2, "1: sale el retorno", fijos, [0.3, 1.4, -2.9], [-110, -66]],
    [3, "Caja", cajaMuro, [0, 3.0, -2], [0, -40]],
    [3, "Módulo", modulo, [0, -2.25, -1], [-20, 84]],
    [3, "Bornes", fijos, [0, 1.6, -2.2], [-6, -96]],
    [3, "Balancín", gBalancin, [0, -1.15, -1.2], [10, 140]],
    [3, "Tecla", gTecla, [0, 2.0, 0.9], [-10, -110]],
    [3, "Bastidor", bastidor, [0, -3.2, 0.1], [0, 50]],
    [3, "Placa", placaFrontal, [0, 3.75, 0.6], [10, -34]],
    [4, "L, con tensión", fijos, [-0.4, -1.4, -2.7], [-70, 70]],
    [4, "1, sin tensión", fijos, [-0.4, 1.4, -2.7], [-70, -60]],
    [4, "Contacto abierto", fijos, [-0.2, 1.0, -1.5], [10, -150]],
    [4, "Balancín", balancin, [-0.32, -0.8, 0], [20, 130]],
    [4, "Resorte", tecla, [-0.16, 0, -0.35], [130, 90]],
    [5, "Émbolo", tecla, [-0.23, 0, -1.4], [60, 130]],
    [5, "Contacto cerrado", fijos, [-0.2, 1.0, -1.5], [10, -150], () => est.vuelco],
  ];

  /* ---------- Animación ---------- */

  const secuencia = [...$("secuencia").children];

  function alCuadro({ paso, val, cierre, seguir }) {
    let avance = 0;
    if (paso === CIERRE) avance = smooth(0.05, 0.95, cierre);
    else if (paso === PRUEBA) avance = prueba.cerrado ? 1 : 0;
    sw.mover(seguir, avance, paso === PRUEBA ? 22 : 14);

    // En celeste, lo que tiene tensión respecto de tierra
    const cerrado = est.vuelco > 0.95;
    const v = paso === PRUEBA ? tensiones() : { comun: paso >= 4 && paso <= CIERRE, salida: paso === CIERRE && cerrado };
    encender(comun, v.comun);
    encender(salida, v.salida);

    // Si corta el neutro, el conductor que llega al común es el neutro
    rojo.color.set(paso === PRUEBA && prueba.corta === "neutro" ? "#f4f6fa" : "#ED4329");

    const corta = val("corta");
    corte.constant = mix(7, 0, corta);
    muro.ajustar(corta, val("quita"));

    if (paso === CIERRE) {
      [cierre > 0.12, est.lado === 1, cerrado].forEach((si, n) => secuencia[n].classList.toggle("si", si));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: CIERRE, alCuadro });
})();
