/* Diferencial 25 A / 30 mA en 3D. Modelo hecho por código sobre visor3d.js y caja-riel.js.
   Bornes como en BoardDifferential de sketch.js: fase a la izquierda, neutro a la derecha, red arriba.
   El interior se mira de frente: el corte retira todo lo que está delante. */
(() => {
  "use strict";

  const { $, mix, smooth } = Visor3D;
  let pedirCuadro = () => {};

  /* ---------- Prueba: qué ve el diferencial ---------- */

  const CONSUMO = 10, FALLA = 2, PERSONA = 0.22; // A; persona: 220 V sobre 1.000 ohm
  const DISPARO = 0.03;
  const d = { cerrado: true, caso: "normal", toca: false, test: false, causa: "" };
  let espera = 0;

  // Corrientes con el aparato cerrado
  function corrientes() {
    const { caso, toca, test } = d;
    let fase = CONSUMO, neutro = CONSUMO;
    if (caso === "tierra") fase += FALLA;
    if (caso === "sin" && toca) fase += PERSONA;
    if (caso === "ambos") { fase += PERSONA; neutro += PERSONA; }
    if (test) fase += 0.05; // la resistencia de prueba esquiva el toroide en el regreso
    return { fase, neutro, dif: fase - neutro };
  }

  const amperes = (v) => v.toFixed(2).replace(".", ",") + " A";
  const fuga = (v) => (v >= 1 ? amperes(v) : `${Math.round(v * 1000)} mA`);
  let ultima = corrientes();

  function vigilar() {
    clearTimeout(espera);
    if (!d.cerrado) return;
    ultima = corrientes();
    if (ultima.dif < DISPARO) return;
    // Se deja ver la fuga un instante; el aparato real abre en milisegundos.
    espera = setTimeout(() => {
      d.causa = d.test ? "test" : d.caso;
      d.cerrado = false;
      d.test = false;
      actualizar();
    }, 700);
  }

  function actualizar() {
    const { cerrado, caso, toca, test, causa } = d;
    const falla = caso === "tierra" || caso === "sin";
    let txt, riesgo = false;
    if (!cerrado) {
      txt = {
        test: "Prueba correcta: T creó una fuga y el diferencial abrió.",
        tierra: "Abrió antes de que alguien tocara la carcasa: la tierra le dio camino a la fuga.",
        sin: "Abrió, pero recién cuando la persona hizo de camino a tierra. La descarga existió, aunque fue breve.",
      }[causa] || "Circuito abierto.";
    } else if (test) txt = "Fuga de prueba en curso.";
    else if (caso === "tierra") txt = "La fuga corre por la tierra de protección.";
    else if (caso === "sin") {
      riesgo = true;
      txt = toca ? "La corriente pasa por la persona." : "Carcasa con 220 V y el diferencial no lo sabe: sin tierra no hay fuga que medir.";
    } else if (caso === "ambos") {
      riesgo = true;
      txt = "No dispara. Los 220 mA que pasan por la persona salen por la fase y vuelven por el neutro: no falta nada.";
    } else txt = "Sale lo mismo que vuelve: no dispara, por grande que sea el consumo.";
    if ($("estado").textContent !== txt) $("estado").textContent = txt;
    $("estado").classList.toggle("peligro", riesgo);
    const m = ultima;
    $("reloj").textContent = cerrado || causa
      ? `${cerrado ? "Fase" : "Al disparar: fase"} ${amperes(m.fase)}, neutro ${amperes(m.neutro)}, diferencia ${fuga(m.dif)}`
      : "Sin corriente";
    $("palanca").textContent = cerrado ? "Bajar la palanca" : "Subir la palanca";
    $("test").disabled = !cerrado;
    $("tocar").disabled = !falla;
    $("tocar").textContent = toca ? "Soltar la carcasa" : "Tocar la carcasa";
    dibujarCircuito();
    pedirCuadro();
  }

  function dibujarCircuito() {
    const { cerrado, caso, toca } = d, v = cerrado ? "vivo" : "";
    const falla = caso === "tierra" || caso === "sin";
    const p = (dd, c) => `<path d="${dd}"${c ? ` class="${c}"` : ""}/>`;
    const t = (x, y, s, c) => `<text x="${x}" y="${y}"${c ? ` class="${c}"` : ""}>${s}</text>`;
    const persona = (x, y) => `<circle class="${golpe ? "peligro" : "trazo"}" cx="${x}" cy="${y - 30}" r="8"/>`
      + p(`M${x} ${y - 22}V${y + 8}M${x} ${y + 8}L${x - 9} ${y + 28}M${x} ${y + 8}L${x + 9} ${y + 28}`, golpe ? "peligro" : "trazo");
    const golpe = cerrado && ((caso === "sin" && toca) || caso === "ambos");
    const fugaViva = cerrado && caso === "tierra";
    $("hilos").innerHTML = [
      t(30, 36, "Fase"), t(34, 112, "Neutro"),
      p("M12 50H78", "vivo"), p(cerrado ? "M78 50H112" : "M78 50L108 34", "vivo"), p("M112 50H226", v),
      p("M12 92H78"), p(cerrado ? "M78 92H112" : "M78 92L108 76"), p("M112 92H226"),
      `<ellipse class="trazo" cx="140" cy="71" rx="13" ry="34"/>`, t(140, 26, "Toroide"),
      `<rect x="214" y="34" width="76" height="74" rx="4"${falla && cerrado && caso === "sin" ? ' class="peligro"' : ""}/>`,
      `<rect x="236" y="56" width="32" height="30" rx="2"${cerrado ? ' class="vivo"' : ""}/>`,
      p("M226 50H252V56"), p("M226 92H252V86"), t(252, 26, "Carga"),
      ...(falla ? [p("M268 64L278 58L280 68L290 62", "peligro")] : []),
      ...(caso === "sin" ? [t(196, 134, "sin tierra")] : [p("M252 108V146", fugaViva ? "peligro" : "tierra"), p("M238 146H266M243 152H261M248 158H256", "tierra"), t(218, 150, "PE")]),
      ...(caso === "ambos" ? [
        p("M178 50V14H352V62", cerrado ? "vivo" : ""), p("M178 92V126H384V74H364"),
        persona(352, 100), p("M352 80H364V74", golpe ? "peligro" : "trazo"),
      ] : [
        persona(toca && falla ? 312 : 356, 118),
        ...(toca && falla ? [p("M312 102L292 88", golpe ? "peligro" : "trazo")] : []), p("M296 147H384", "trazo"),
      ]),
    ].join("");
  }

  $("palanca").addEventListener("click", () => {
    d.cerrado = !d.cerrado; d.causa = ""; d.test = false;
    vigilar(); actualizar();
  });
  $("test").addEventListener("click", () => { d.test = true; vigilar(); actualizar(); });
  $("tocar").addEventListener("click", () => { d.toca = !d.toca; vigilar(); actualizar(); });
  $("casos").addEventListener("change", (e) => {
    Object.assign(d, { caso: e.target.value, toca: false, test: false });
    if (!d.cerrado) d.causa = "";
    vigilar(); actualizar();
  });
  d.caso = document.querySelector("#casos input:checked").value;
  vigilar();
  actualizar();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, encender } = visor;
  corte.normal.set(0, 0, -1); // conserva z < constante

  const { ROJO, BLANCO, riel, costado, cuerpo, GRIS, faseCarga, neutroCarga, cabezas, entradas, salidas, ABRE, BASE, fijos, brazos, gBrazos, Y_BARRA, barra, gBarra, tiro, gTiro, trinquete, gTrinquete, CY, ZT, nucleo, toroide, hiloDev, conductores, rele, punta, gPunta, hiloTest, prueba, flujoL, flujoN, mango, gT, gMando } = ModeloDiferencial.crear(visor);
  scene.add(riel, costado, cuerpo, cabezas, entradas, salidas, fijos, gBrazos, gBarra, gTiro, gTrinquete, toroide, conductores, rele, gPunta, prueba, flujoL, flujoN, gMando);

  /* ---------- Guion ---------- */

  // Ver Visor3D.iniciar. Propia: corta = frente retirado
  const guion = [
    { yaw: -34, pitch: 14, r: 5.7, c: [0, 0, 3], abre: 0, corta: 0 },
    { yaw: 12, pitch: 5, r: 4.9, c: [0, 0, 4], abre: 0, corta: 0 },
    { yaw: -56, pitch: 15, r: 10.4, c: [0, 0, 4.2], abre: 1, corta: 0 },
    { yaw: -14, pitch: 8, r: 4.9, c: [0, 0, 2.6], abre: 0, corta: 1 },
    { yaw: -8, pitch: 6, r: 2.7, c: [0, -1.1, 2.8], abre: 0, corta: 1 },
    { yaw: -10, pitch: 6, r: 4.4, c: [0, 0, 2.8], abre: 0, corta: 1 },
    { yaw: -14, pitch: 8, r: 4.9, c: [0, 0, 2.6], abre: 0, corta: 1 },
    { yaw: 28, pitch: 12, r: 5.7, c: [0, 0, 3], abre: 0, corta: 0 },
  ];
  const RESTA = 4, FUGA = 5, PRUEBA = 6;

  const reparto = [[riel, -4.5], [costado, [-2.6, 0, -3.2]], [cuerpo, -3.2], [cabezas, -3.2], [prueba, 1.6], [entradas, 3.4], [salidas, 3.4], [fijos, 3.4], [gBrazos, 4.4],
    [conductores, 3.4], [toroide, 5.2], [rele, 5.2], [gPunta, 5.2], [gTrinquete, 6.0], [gBarra, 6.4], [gTiro, 6.4], [flujoL, 5.2], [flujoN, 5.2], [gMando, 7.4]];

  const est = { abierto: 0, fuga: 0, rele: 0, mano: 1, t: 0 };
  const rotulos = [
    [1, "Corriente nominal", cuerpo, [-0.55, -0.8, 6], [-120, 20]],
    [1, "Sensibilidad", cuerpo, [0.85, -1.3, 6], [110, 30]],
    [1, "Prueba", gT, [1.3, 0.4, 6.2], [90, -30]],
    [1, "Palanca", mango, [-0.3, 0, 1.8], [-110, -20]],
    [2, "Caja", cuerpo, [0, 4.25, 2.5], [0, -34]],
    [2, "Resistencia de prueba", prueba, [1.35, -2.1, 1.1], [-70, 110]],
    [2, "Contactos", gBrazos, [0.9, 2.2, 2.6], [-10, -110]],
    [2, "Conductores", conductores, [0.9, -2.6, 1.9], [0, 130]],
    [2, "Toroide", toroide, [0.3, CY - 1.1, 3], [70, 50]],
    [2, "Relé", rele, [0.4, 0.4, 3.2], [90, 40]],
    [2, "Barra común", barra, [1.1, Y_BARRA, 3], [10, -110]],
    [2, "Mando", mango, [0, 0, 1.6], [10, -50]],
    [3, "Fase", entradas, [-1.35, 3.35, 2.6], [-70, -10]],
    [3, "Neutro", entradas, [1.35, 3.35, 2.6], [70, -10]],
    [3, "Contactos", fijos, [-1.3, 2.2, 2.6], [-90, 10]],
    [3, "Relé", rele, [0.42, 0.45, 3.3], [130, -20]],
    [3, "Toroide", toroide, [-0.85, CY - 0.75, 3.3], [-120, 40]],
    [3, "A la carga", salidas, [0.9, -3.7, 2.6], [80, 14]],
    [4, "Flujo de la fase", flujoL, [-0.62, CY - 0.88, ZT + 0.4], [-120, 60]],
    [4, "Flujo del neutro", flujoN, [0.47, CY - 0.67, ZT + 0.4], [130, 90]],
    [4, "Devanado", toroide, [0.5, CY + 1.2, ZT + 0.3], [120, -40]],
    [5, "Flujo sin compensar", toroide, [-1.0, CY - 0.5, ZT + 0.3], [-90, 90], () => est.fuga * (1 - est.abierto)],
    [5, "Relé", rele, [0.42, 0.45, 3.4], [130, -10], () => est.rele],
    [5, "Abren los dos polos", barra, [1.1, Y_BARRA, 3], [60, -100], () => est.abierto],
  ];

  /* ---------- Animación ---------- */

  const secuencia = [...$("secuencia").children];

  function alCuadro({ paso: p, val, cierre, seguir }) {
    // fuga: 0 = equilibrado, 1 = desequilibrio visible; rele: percutor afuera; abierto: contactos separados
    let abierto = 0, desvio = 0, suelta = 0, test = 0;
    if (p === FUGA) {
      desvio = smooth(0.05, 0.3, cierre);
      suelta = smooth(0.4, 0.55, cierre);
      abierto = smooth(0.58, 0.75, cierre);
    } else if (p === PRUEBA) {
      abierto = d.cerrado ? 0 : 1;
      desvio = d.cerrado && corrientes().dif >= DISPARO ? 1 : 0;
      suelta = !d.cerrado && d.causa ? 1 : 0;
      test = d.test ? 1 : 0;
    }
    const vivo = p === PRUEBA ? 30 : 14;
    seguir(est, "fuga", desvio, 10);
    seguir(est, "rele", suelta, vivo);
    seguir(est, "abierto", abierto, vivo);
    seguir(est, "mano", 1 - abierto, 14);
    seguir(est, "t", test, 20);

    const giro = ABRE * est.abierto;
    brazos.forEach((b) => { b.rotation.z = -giro; });
    const corre = (Y_BARRA - BASE) * Math.tan(giro);
    barra.position.x = corre;
    tiro.scale.z = 0.56 + corre;
    punta.position.y = 0.68 + 0.3 * est.rele;
    trinquete.rotation.z = -0.45 * est.rele;
    const th = mix(-1, 1, est.mano) * 28 * Math.PI / 180;
    mango.rotation.x = -th;
    gT.position.z += -0.12 * est.t;

    // Con el circuito abierto no hay corriente: los conductores de la carga se apagan y el flujo desaparece
    const pasa = est.abierto < 0.12;
    faseCarga.color.set(pasa ? ROJO : GRIS);
    neutroCarga.color.set(pasa ? BLANCO : GRIS);
    const neto = pasa ? est.fuga : 0;
    nucleo.emissiveIntensity = 0.55 * neto;
    encender(hiloDev, neto > 0.6);
    encender(hiloTest, est.t > 0.5 && pasa);
    const corta = val("corta");
    const verFlujo = pasa && corta > 0.6 && p >= RESTA;
    flujoL.visible = flujoN.visible = verFlujo;
    flujoN.children.forEach((o) => o.scale.setScalar(1 - 0.55 * est.fuga));

    corte.constant = mix(9.5, 1.3, corta) + 20 * val("abre");
    cabezas.visible = corta < 0.4;

    if (p === FUGA) {
      [desvio > 0.6, cierre > 0.33, abierto > 0.6].forEach((si, n) => secuencia[n].classList.toggle("si", si));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: FUGA, alCuadro });
})();
