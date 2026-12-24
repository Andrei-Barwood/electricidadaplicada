/* Contactor K1 en 3D. Modelo hecho por código sobre visor3d.js. L1 a la izquierda. */
(() => {
  "use strict";

  const { $, clamp, mix, smooth, pulsador } = Visor3D;
  let pedirCuadro = () => {};

  /* ---------- Mando con retención: K1 = S0 cerrado y (S1 o auxiliar) ---------- */

  const mando = { s0: false, s1: false, aux: true, k1: false };

  function evaluarMando() {
    mando.k1 = !mando.s0 && (mando.s1 || (mando.aux && mando.k1));
    dibujarCircuito();
    $("estado").textContent = mando.k1
      ? (mando.s1 ? "Motor en marcha. Suelta el pulsador." : "Motor en marcha, sostenido por 13-14.")
      : "Motor detenido.";
    pedirCuadro();
  }

  function dibujarCircuito() {
    const { s0, s1, aux, k1 } = mando;
    const tras0 = !s0;
    const p = (d, vivo) => `<path d="${d}"${vivo ? ' class="vivo"' : ""}/>`;
    const t = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
    $("hilos").innerHTML = [
      p("M30 60H70", true), t(16, 65, "L1"),
      p(s0 ? "M70 60L108 74" : "M70 60L112 54", tras0), p("M110 48V60", tras0), t(90, 38, "S0"),
      p("M110 60H150", tras0),
      p("M150 60H172", tras0), p(s1 ? "M172 60H212" : "M172 60L208 42", s1 && tras0), t(192, 30, "S1"),
      p("M212 60H234", k1),
      ...(aux ? [
        p("M150 60V125H172", tras0), p(k1 ? "M172 125H212" : "M172 125L208 107", k1),
        p("M212 125H234V60", k1), t(172, 148, "13"), t(212, 148, "14"),
      ] : [t(192, 130, "sin 13-14")]),
      p("M234 60H276", k1),
      `<rect x="276" y="42" width="44" height="36" rx="3"${k1 ? ' class="vivo"' : ""}/>`,
      t(298, 32, "K1"), t(266, 84, "A1"), t(332, 84, "A2"),
      p("M320 60H368", k1), t(384, 65, "N"),
    ].join("");
  }

  pulsador($("marcha"), (v) => { mando.s1 = v; evaluarMando(); });
  pulsador($("parada"), (v) => { mando.s0 = v; evaluarMando(); });
  $("aux").addEventListener("change", (e) => { mando.aux = e.target.checked; evaluarMando(); });
  mando.aux = $("aux").checked;
  evaluarMando();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, encender } = visor;

  const { polo, flujo, RECORRIDO, SOBRECARRERA, riel, base, nucleo, bobina, armadura, porta, fijos, puentes, resContacto, resRetorno, gContacto, gRetorno, cuerpo, tapa, lineas } = ModeloContactor.crear(visor);
  scene.add(riel, base, nucleo, bobina, gRetorno, armadura, porta, gContacto, puentes, fijos, cuerpo, tapa, lineas);

  /* ---------- Guion: un estado por sección ---------- */

  // Ver Visor3D.iniciar. Propias: corta = sección; saca = riel separado
  const guion = [
    { yaw: -34, pitch: 16, r: 5.7, c: [0, 0, 4], abre: 0, corta: 0, saca: 0 },
    { yaw: 14, pitch: 12, r: 5.9, c: [0, 0, 5], abre: 0, corta: 0, saca: 0 },
    { yaw: -148, pitch: 14, r: 6.4, c: [0, 0, 2], abre: 0, corta: 0, saca: 1 },
    { yaw: -58, pitch: 18, r: 11.4, c: [0, 0, 6.9], abre: 1, corta: 0, saca: 0 },
    { yaw: -66, pitch: 13, r: 5.3, c: [0, 0, 4], abre: 0, corta: 1, saca: 0 },
    { yaw: -72, pitch: 12, r: 5.0, c: [0, 0, 4.2], abre: 0, corta: 1, saca: 0 },
    { yaw: -56, pitch: 16, r: 5.3, c: [0, 0, 4.2], abre: 0, corta: 1, saca: 0 },
    { yaw: 28, pitch: 14, r: 5.9, c: [0, 0, 4], abre: 0, corta: 0, saca: 0 },
  ];
  const ENERGIZA = 5, RETIENE = 6;

  // Desplazamiento de cada grupo en el despiece
  const reparto = [[riel, -6.5], [base, -5.2], [nucleo, -1.9], [gRetorno, -1.9], [bobina, 0.4], [armadura, 2.6], [porta, 4.0],
    [fijos, 5.6], [puentes, 6.6], [gContacto, 6.6], [cuerpo, 8.0], [tapa, 9.0]];

  const est = { s: 0, tension: 0, corriente: false };
  const rotulos = [
    [1, "Entrada de fuerza", tapa, [-0.525, 3.3, 6.8], [30, -74]],
    [1, "Salida de fuerza", tapa, [-0.525, -3.3, 6.8], [-40, 46]],
    [1, "Auxiliar", tapa, [1.575, 3.3, 6.8], [84, 8]],
    [1, "Bobina", base, [-1.575, 4.1, 4.6], [-74, 6]],
    [2, "Enganche fijo", base, [-1.2, 2.0, -0.3], [30, -62]],
    [2, "Corredera", base, [0, -4.6, -0.3], [40, 24]],
    [2, "Riel DIN 35 mm", riel, [-2.6, -0.6, -0.75], [20, 90]],
    [3, "Base", base, [0, 4.35, 2.5], [0, -30]],
    [3, "Núcleo", nucleo, [0, -2.6, 1.2], [0, 56]],
    [3, "Bobina", bobina, [0, 1.7, 2.6], [0, -66]],
    [3, "Armadura", armadura, [0, -2.6, 4], [-14, 104]],
    [3, "Portacontactos", porta, [0, 3.45, 4.8], [0, -40]],
    [3, "Contactos", fijos, [0, -3.45, 5.9], [16, 44]],
    [3, "Tapa", tapa, [0, 2.35, 7.6], [0, -52]],
    [4, "Entrehierro", armadura, [-0.8, 2.2, 2.33], [-30, -100]],
    [4, "Bobina", bobina, [-1.3, -0.9, 2.2], [-50, 110]],
    [4, "Espira de sombra", nucleo, [-0.84, -2.2, 2.5], [-10, 84]],
    [4, "Puente móvil", puentes, [-1.7, 0.6, 6.2], [40, -120]],
    [4, "Contacto fijo", fijos, [-1.7, -2.0, 5.8], [40, 96]],
    [5, "Flujo magnético", nucleo, [-0.9, 2.2, 1.6], [-30, -90], () => est.tension],
    [5, "Corriente al motor", fijos, [-1.7, 2.3, 5.8], [40, -84], () => (est.corriente ? 1 : 0)],
  ];

  /* ---------- Animación ---------- */

  const secuencia = [...$("secuencia").children];

  function alCuadro({ paso, val, cierre, seguir }) {
    // Estado electromagnético
    let tension, meta;
    if (paso === ENERGIZA) { tension = smooth(0, 0.12, cierre); meta = clamp((cierre - 0.2) / 0.7); }
    else if (paso === RETIENE) { tension = mando.k1 ? 1 : 0; meta = tension; }
    else { tension = 0; meta = 0; }
    seguir(est, "s", meta, paso === RETIENE ? 26 : 16);
    const s = est.s, d = RECORRIDO * (1 - s), dp = Math.max(0, d - SOBRECARRERA);
    const cerrados = d <= SOBRECARRERA + 0.003;
    const corriente = cerrados && tension > 0;

    // Carrera, sobre la posición que dejó el despiece
    riel.position.z -= 2.4 * val("saca");
    armadura.position.z += d;
    porta.position.z += d;
    puentes.position.z += dp;
    gContacto.position.z += dp;
    resContacto.forEach((r) => { r.scale.z = (0.92 + d - dp) / 0.92; });
    resRetorno.forEach((r) => { r.scale.z = (3.9 + d) / 3.9; });

    corte.constant = mix(3.6, -2.02, val("corta"));
    flujo.opacity = tension * smooth(0.4, 0.9, val("corta"));
    lineas.visible = flujo.opacity > 0.01;
    polo.forEach((m) => encender(m, corriente));
    est.tension = tension;
    est.corriente = corriente;

    if (paso === ENERGIZA) {
      [tension > 0.5, corriente, s > 0.985].forEach((v, n) => secuencia[n].classList.toggle("si", v));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: ENERGIZA, alCuadro });
})();
