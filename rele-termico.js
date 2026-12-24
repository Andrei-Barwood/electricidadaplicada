/* Relé térmico F2 en 3D. Modelo hecho por código sobre visor3d.js. L1 a la izquierda.
   Nombres y bornes como en ReleTermico de industrial.js: 95-96 NC, 97-98 NA. */
(() => {
  "use strict";

  const { $, clamp, mix, smooth, pulsador, latido } = Visor3D;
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

  // Corre solo mientras la prueba está a la vista y hay algo que calentar o enfriar.
  const arrancar = latido(document.querySelector(".prueba .texto"), () => mando.k1 || f2.calor > 0, (dt) => {
    avanzar(dt);
    avisar();
    pedirCuadro();
  });

  pulsador($("marcha"), (v) => { mando.s1 = v; evaluarMando(); });
  pulsador($("parada"), (v) => { mando.s0 = v; evaluarMando(); });
  pulsador($("reponer"), (v) => { f2.reset = v; evaluarMando(); });
  $("cargas").addEventListener("change", (e) => { carga = Number(e.target.value); evaluarMando(); });
  carga = Number(document.querySelector("#cargas input:checked").value);
  evaluarMando();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, encender } = visor;
  corte.normal.set(0, 0, -1); // conserva z < constante: se abre por el frente

  const { FLECHA, HOLGURA, SALTO, fuerza, nc, na, resistencia, bandera, base, curva, curvar, bimetales, calefactores, corredera, EJE, palanca, giratorio, portaP, fijos, muelle, gMuelle, gLeva, frente, regleta, tornillosAux, tapa, dial, botonReset, k1 } = ModeloReleTermico.crear(visor);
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
