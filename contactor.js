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
  const { scene, corte, M, V, grupo, bloque, placa, perfil, tubo, resorte, tornillo, rotulo, conductor, encender } = visor;

  /* ---------- Piezas ---------- */

  const polo = [0, 1, 2, 3].map(conductor);
  const flujo = new THREE.MeshBasicMaterial({ color: "#E3CA75", transparent: true, opacity: 0 });
  const RECORRIDO = 0.55;    // carrera de la armadura
  const SOBRECARRERA = 0.15; // lo que sigue después de tocarse los contactos
  const POLOS = [-1.575, -0.525, 0.525, 1.575];

  // Riel DIN 35 x 7,5
  const riel = grupo(perfil(M.riel, [
    [-1.75, 0], [-1.75, -0.1], [-1.35, -0.1], [-1.35, -0.75], [1.35, -0.75], [1.35, -0.1],
    [1.75, -0.1], [1.75, 0], [1.25, 0], [1.25, -0.65], [-1.25, -0.65], [-1.25, 0],
  ], 7));

  // Caja base con enganche al riel y bornes de bobina
  const base = grupo(
    placa(M.base, 4.5, 8.7, 0.25, 0.3, 4.5, [{ w: 4.2, h: 7.3 }]),
    placa(M.base, 4.5, 8.7, 0.25, 0, 0.32),
    bloque(M.base, [-1.6, 1.6], [1.8, 2.15], [-0.3, 0.05]),
    bloque(M.base, [-1.6, 1.6], [1.55, 1.85], [-0.3, -0.14]),
    bloque(M.claro, [-0.55, 0.55], [-4.75, -1.55], [-0.28, -0.12]),
    bloque(M.claro, [-0.55, 0.55], [-2.2, -1.8], [-0.14, 0.02]),
    bloque(M.hueco, [-0.25, 0.25], [-4.6, -4.42], [-0.3, -0.1]),
    tornillo(-1.575, 4.0, 4.5, 0.24), tornillo(-1.575, -4.0, 4.5, 0.24),
  );

  // Núcleo en E, con chapas a la vista
  const E = (z0, zPolo, zYugo) => [
    [-2.55, z0], [2.55, z0], [2.55, zPolo], [1.85, zPolo], [1.85, zYugo], [0.6, zYugo],
    [0.6, zPolo], [-0.6, zPolo], [-0.6, zYugo], [-1.85, zYugo], [-1.85, zPolo], [-2.55, zPolo],
  ];
  const chapas = (pts) => grupo(...Array.from({ length: 8 }, (_, i) => perfil(M.acero, pts, 0.17, -0.7 + i * 0.2)));
  const espira = (y) => tubo(M.cobre, [
    V(-0.84, y - 0.18, 2.5), V(0.84, y - 0.18, 2.5), V(0.84, y + 0.42, 2.5), V(-0.84, y + 0.42, 2.5),
  ], 0.06, true, 0.05);
  const nucleo = grupo(chapas(E(0.5, 2.6, 1.2)), espira(2.08), espira(-2.32));

  // Bobina: carrete y espiras de cobre
  const bobina = grupo(
    placa(M.carrete, 2.9, 3.4, 0.15, 1.3, 1.5, [{ w: 1.7, h: 1.3 }]),
    placa(M.carrete, 2.9, 3.4, 0.15, 3.6, 3.8, [{ w: 1.7, h: 1.3 }]),
    placa(M.cobre, 2.4, 2.8, 0.2, 1.45, 3.65, [{ w: 1.7, h: 1.3 }]),
  );
  for (let i = 0; i < 15; i++) {
    const z = 1.58 + i * 0.139, w = 1.24, h = 1.45, r = 0.25;
    bobina.add(tubo(M.cobre, [
      V(-w + r, -h, z), V(w - r, -h, z), V(w, -h + r, z), V(w, h - r, z),
      V(w - r, h, z), V(-w + r, h, z), V(-w, h - r, z), V(-w, -h + r, z),
    ], 0.072, true, 0.15));
  }
  bobina.add(
    tubo(M.cobre, [V(-1.2, 1.4, 3.45), V(-1.5, 2.2, 3.7), V(-1.575, 3.3, 3.9), V(-1.575, 3.95, 4.2)], 0.07),
    tubo(M.cobre, [V(-1.2, -1.4, 1.7), V(-1.55, -2.2, 2.6), V(-1.575, -3.3, 3.7), V(-1.575, -3.95, 4.2)], 0.07),
  );

  // Armadura
  const armadura = grupo(chapas([
    [-2.55, 4.6], [-2.55, 2.6], [-1.85, 2.6], [-1.85, 3.9], [-0.6, 3.9], [-0.6, 2.6],
    [0.6, 2.6], [0.6, 3.9], [1.85, 3.9], [1.85, 2.6], [2.55, 2.6], [2.55, 4.6],
  ]));

  // Portacontactos: placa, dos guías por polo y testigo frontal
  const porta = grupo(
    bloque(M.oro, [-1.95, 1.95], [-3.45, 3.45], [4.62, 4.92]),
    bloque(M.oro, [-1.95, 1.95], [-0.3, 0.3], [7.2, 7.4]),
    bloque(M.oro, [-0.36, 0.36], [-0.75, 0.75], [7.4, 7.88]),
  );
  POLOS.forEach((x) => porta.add(
    bloque(M.oro, [x - 0.36, x - 0.27], [-0.3, 0.3], [4.92, 7.2]),
    bloque(M.oro, [x + 0.27, x + 0.36], [-0.3, 0.3], [4.92, 7.2]),
  ));

  // Contactos fijos con su borne
  const fijos = grupo();
  POLOS.forEach((x, i) => [1, -1].forEach((s) => {
    const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
    fijos.add(
      bloque(polo[i], [x - 0.25, x + 0.25], y(0.75, 3.5), [5.72, 5.87]),
      bloque(M.plata, [x - 0.2, x + 0.2], y(0.8, 1.2), [5.87, 6.0]),
      bloque(M.tornillo, [x - 0.36, x + 0.36], y(2.72, 3.45), [5.87, 6.2]),
      tornillo(x, s * 3.05, 6.45, 0.3),
    );
  }));

  // Puentes móviles
  const puentes = grupo();
  POLOS.forEach((x, i) => puentes.add(
    bloque(polo[i], [x - 0.2, x + 0.2], [-1.25, 1.25], [6.13, 6.28]),
    bloque(M.plata, [x - 0.18, x + 0.18], [0.8, 1.2], [6.0, 6.13]),
    bloque(M.plata, [x - 0.18, x + 0.18], [-1.2, -0.8], [6.0, 6.13]),
  ));

  const resContacto = POLOS.map((x) => { const r = resorte(0.17, 0.032, 5, 0.92); r.position.set(x, 0, 6.28); return r; });
  const resRetorno = [3.05, -3.05].map((y) => { const r = resorte(0.3, 0.055, 7, 3.9); r.position.set(0, y, 0.72); return r; });
  const gContacto = grupo(...resContacto), gRetorno = grupo(...resRetorno);

  // Cuerpo de contactos
  const bocas = POLOS.flatMap((x) => [{ x, y: 3.05, r: 0.36 }, { x, y: -3.05, r: 0.36 }]);
  const cuerpo = grupo(
    placa(M.claro, 4.5, 7.4, 0.2, 4.5, 6.5, [{ w: 4.24, h: 7.1 }]),
    placa(M.claro, 4.5, 7.4, 0.2, 6.48, 6.75, [{ w: 4.1, h: 4.5 }, ...bocas]),
  );
  [-1.05, 0, 1.05].forEach((x) => [[0.6, 3.6], [-3.6, -0.6]].forEach((y) =>
    cuerpo.add(bloque(M.claro, [x - 0.04, x + 0.04], y, [5.1, 6.5]))));
  POLOS.forEach((x) => [[3.68, 3.715], [-3.715, -3.68]].forEach((y) =>
    cuerpo.add(bloque(M.hueco, [x - 0.33, x + 0.33], y, [5.35, 6.1]))));

  // Tapa frontal
  const tapa = grupo(
    placa(M.base, 4.5, 4.7, 0.2, 6.75, 8.1, [{ w: 4.2, h: 4.4 }]),
    placa(M.base, 4.5, 4.7, 0.2, 8.05, 8.3, [{ w: 0.86, h: 1.64 }]),
  );

  // Flujo magnético: dos lazos que comparten la pierna central
  const lazo = (s) => tubo(flujo, [
    V(-0.9, 0.3 * s, 0.85), V(-0.9, 2.2 * s, 0.85), V(-0.9, 2.2 * s, 4.25), V(-0.9, 0.3 * s, 4.25),
  ], 0.05, true, 0.12);
  const lineas = grupo(lazo(1), lazo(-1));
  lineas.children.forEach((l) => { l.castShadow = false; });

  // Rotulado impreso
  const frente = rotulo(4.3, 4.5, (t, g) => {
    g.fillStyle = "#EAEEF4";
    ["1/L1", "3/L2", "5/L3", "13"].forEach((s, i) => t(s, POLOS[i] + 2.15, 0.32, 0.3));
    ["2/T1", "4/T2", "6/T3", "14"].forEach((s, i) => t(s, POLOS[i] + 2.15, 4.18, 0.3));
    t("K1", 0.85, 2.25, 0.8);
    t("Bobina", 3.42, 1.85, 0.24, 500); t("220 V 50 Hz", 3.42, 2.17, 0.24, 500);
    t("3 polos + 1 NA", 3.42, 2.6, 0.2, 500);
  });
  frente.position.z = 8.305;
  tapa.add(frente);
  const marcaA = (s, y) => {
    const r = rotulo(0.6, 0.4, (t, g) => { g.fillStyle = "#EAEEF4"; t(s, 0.3, 0.2, 0.32); });
    r.position.set(-0.98, y, 4.505);
    base.add(r);
  };
  marcaA("A1", 4.0);
  marcaA("A2", -4.0);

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
