/* Conmutador 9/24 en 3D. Modelo hecho por código sobre visor3d.js y modulo-tecla.js.
   Bornes como en Commutator de sketch.js: C = común, A y B = viajeros. */
(() => {
  "use strict";

  const { $, smooth } = Visor3D;
  let pedirCuadro = () => {};

  /* ---------- Prueba: la escalera ----------
     abajo y arriba: viajero elegido por cada conmutador. mal: en el de arriba, el viajero A llega
     al común y la lámpara queda en el borne A. */

  const prueba = { abajo: "A", arriba: "A", mal: false };

  // Bornes con tensión, recorriendo desde la fase los contactos y cables cerrados.
  function vivos() {
    const { abajo, arriba, mal } = prueba;
    const uniones = [
      ["fase", "C1"], ["C1", abajo + "1"], ["C2", arriba + "2"],
      ["B1", "B2"], ["A1", mal ? "C2" : "A2"], [mal ? "A2" : "C2", "luz"],
    ];
    const v = new Set(["fase"]);
    for (let crece = true; crece;) {
      crece = false;
      uniones.forEach(([a, b]) => { if (v.has(a) !== v.has(b)) { v.add(a); v.add(b); crece = true; } });
    }
    return v;
  }

  function actualizar() {
    const { abajo, arriba, mal } = prueba, v = vivos(), luz = v.has("luz");
    const p = (d, vivo) => `<path d="${d}"${vivo ? ' class="vivo"' : ""}/>`;
    const t = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
    const punto = (x, y, vivo) => p(`M${x} ${y}h.01`, vivo);
    // El de arriba se dibuja con lo que llega a cada borne: a la izquierda los viajeros, a la derecha la lámpara.
    const pos = mal ? { C: [230, 46], A: [290, 78], B: [230, 110] } : { A: [230, 46], C: [290, 78], B: [230, 110] };
    const [cx, cy] = pos.C, [dx, dy] = pos[arriba];
    $("hilos").innerHTML = [
      t(30, 62, "Fase"), p("M14 78H70", true),
      p(`M70 78L130 ${abajo === "A" ? 46 : 110}`, true), punto(130, 46, v.has("A1")), punto(130, 110, v.has("B1")),
      p("M130 46H230", v.has("A1")), p("M130 110H230", v.has("B1")),
      p(`M${cx} ${cy}L${dx} ${dy}`, v.has("C2")), punto(...pos.A, v.has("A2")), punto(...pos.B, v.has("B2")), punto(...pos.C, v.has("C2")),
      p("M290 78H318", luz), `<circle cx="338" cy="78" r="20"${luz ? ' class="falla"' : ""}/>`,
      p("M324 64L352 92M352 64L324 92"), p("M358 78H390"), t(374, 116, "Neutro"),
      t(70, 100, "C"), t(130, 34, "A"), t(130, 134, "B"),
      t(pos.A[0], mal ? 100 : 34, "A"), t(pos.C[0], mal ? 34 : 100, "C"), t(230, 134, "B"),
      t(100, 152, "Abajo"), t(260, 152, "Arriba"),
    ].join("");

    let txt;
    if (!mal) {
      txt = luz ? `Luz encendida: los dos están en ${abajo}. Cualquiera de las teclas la apaga.`
        : `Luz apagada: abajo está en ${abajo} y arriba en ${arriba}. Cualquiera de las teclas la enciende.`;
    } else if (abajo === "B") {
      txt = "Luz apagada, y la tecla de arriba no hace nada: hay que bajar para encenderla.";
    } else {
      txt = (luz ? "Luz encendida." : "Luz apagada.") + " Mientras abajo siga en A parece funcionar. Mueve la tecla de abajo y prueba la de arriba.";
    }
    $("estado").textContent = txt;
    $("estado").classList.toggle("peligro", mal && abajo === "B");
    pedirCuadro();
  }
  const cambiar = (k) => () => { prueba[k] = prueba[k] === "A" ? "B" : "A"; actualizar(); };
  $("tecla-abajo").addEventListener("click", cambiar("abajo"));
  $("tecla-arriba").addEventListener("click", cambiar("arriba"));
  $("cableado").addEventListener("change", (e) => { prueba.mal = e.target.value === "mal"; actualizar(); });
  prueba.mal = document.querySelector("#cableado input:checked").value === "mal";
  actualizar();

  const visor = Visor3D.crear();
  if (!visor) return;
  const { scene, corte, mat, V, grupo, tubo, encender } = visor;

  /* ---------- Piezas ---------- */

  const opciones = { doble: true, bornes: { arriba: "A", comun: "C", abajo: "B" }, lado: 1 };
  const uno = ModuloTecla.crear(visor, opciones), dos = ModuloTecla.crear(visor, opciones);
  const muro = ModuloTecla.montaje(visor);
  const { modulo, fijos, balancin, gBalancin, tecla, gTecla } = uno;
  const { cajaMuro, bastidor, placaFrontal } = muro;
  const segundo = grupo(dos.modulo, dos.fijos, dos.gBalancin, dos.gTecla);

  // Colores solo para distinguirlos; ninguno usa blanco ni verde.
  const cFase = mat("#ED4329", 0, 0.5), cA = mat("#E08A3C", 0, 0.5), cB = mat("#8A94F0", 0, 0.5), cRetorno = mat("#F2A08F", 0, 0.5);

  // Un solo aparato: los tres conductores salen por la tubería de la caja
  const salida = (m, y, dy) => tubo(m, [V(0.2, y, -2.85), V(0.25, y * 1.02, -3.3), V(1.4, y * 0.75, -3.75), V(2.9, dy, -3.9), V(3.2, dy, -4.6), V(3.2, dy, -6.6)], 0.15);
  const cables = grupo(salida(cA, 1.5, 0.4), salida(cFase, 0, 0), salida(cB, -1.5, -0.4));

  // La escalera: dos aparatos, uno sobre otro
  const ALTO = 2.75;
  const viajero = (m, y0, y1, fondo) => tubo(m, [
    V(0.2, y0, -2.85), V(0.2, y0, -3.3), V(0.2, y0 + 0.5, fondo), V(0.2, (y0 + y1) / 2, fondo), V(0.2, y1 - 0.5, fondo), V(0.2, y1, -3.3), V(0.2, y1, -2.85),
  ], 0.13);
  const cola = (m, y) => tubo(m, [V(0.2, y, -2.85), V(0.2, y, -3.4), V(0.2, y, -5), V(0.2, y, -6.8)], 0.13);
  const comunes = grupo(cola(cFase, -ALTO), viajero(cB, -ALTO - 1.5, ALTO - 1.5, -4.9));
  const bien = grupo(viajero(cA, -ALTO + 1.5, ALTO + 1.5, -4.1), cola(cRetorno, ALTO));
  const cruzado = grupo(viajero(cA, -ALTO + 1.5, ALTO, -4.1), cola(cRetorno, ALTO + 1.5));

  scene.add(cajaMuro, modulo, fijos, gBalancin, gTecla, bastidor, placaFrontal, cables, segundo, comunes, bien, cruzado);

  /* ---------- Guion ---------- */

  // Ver Visor3D.iniciar. Propias: corta = sección por el eje; quita = sin caja del muro; par = escalera con dos aparatos
  const guion = [
    { yaw: -30, pitch: 14, r: 6.9, c: [0, 0, -1], abre: 0, corta: 0, quita: 0, par: 0 },
    { yaw: 16, pitch: 8, r: 7.0, c: [0, 0, 0], abre: 0, corta: 0, quita: 0, par: 0 },
    { yaw: -150, pitch: 14, r: 6.9, c: [-0.5, 0, -1.6], abre: 0, corta: 0, quita: 1, par: 0 },
    { yaw: -66, pitch: 16, r: 13, c: [0, 0, -1.2], abre: 1, corta: 0, quita: 0, par: 0 },
    { yaw: -70, pitch: 8, r: 4.3, c: [0, 0, -1.3], abre: 0, corta: 1, quita: 0, par: 0 },
    { yaw: -76, pitch: 6, r: 3.9, c: [0, 0, -1.2], abre: 0, corta: 1, quita: 0, par: 0 },
    { yaw: -72, pitch: 7, r: 6.0, c: [0, 0, -2.4], abre: 0, corta: 1, quita: 1, par: 1 },
    { yaw: 26, pitch: 12, r: 6.9, c: [0, 0, -1], abre: 0, corta: 0, quita: 0, par: 0 },
  ];
  const CAMBIO = 5, PRUEBA = 6;

  const reparto = [[cajaMuro, -9.5], [cables, -4.4], [modulo, -4.4], [fijos, -1.6], [gBalancin, 0.2], [bastidor, 2.6], [gTecla, 5.0], [placaFrontal, 8.6]];

  const est = { enA: 1, enB: 0 };
  const rotulos = [
    [1, "Placa", placaFrontal, [-4.4, 2.6, 0.95], [-20, -84]],
    [1, "Tecla", tecla, [0.3, -1.2, 0.75], [110, 70]],
    [2, "A: viajero", fijos, [0.3, 1.5, -2.9], [-110, -66]],
    [2, "C: común", fijos, [0.4, 0, -2.9], [-130, -50]],
    [2, "B: viajero", fijos, [0.3, -1.5, -2.9], [-110, 66]],
    [3, "Caja", cajaMuro, [0, 3.0, -2], [0, -40]],
    [3, "Módulo", modulo, [0, -2.25, -1], [-20, 84]],
    [3, "Dos contactos fijos", fijos, [0, 1.6, -1.8], [-6, -96]],
    [3, "Balancín", gBalancin, [0, -1.15, -1.2], [10, 140]],
    [3, "Tecla", gTecla, [0, 2.0, 0.9], [-10, -110]],
    [3, "Bastidor", bastidor, [0, -3.2, 0.1], [0, 50]],
    [3, "Placa", placaFrontal, [0, 3.75, 0.6], [10, -34]],
    [4, "A, con tensión", fijos, [-0.4, 1.5, -2.7], [-70, -60]],
    [4, "C, común", fijos, [-0.4, 0, -2.7], [-130, 0]],
    [4, "B, sin tensión", fijos, [-0.4, -1.5, -2.7], [-70, 70]],
    [4, "Balancín", balancin, [-0.32, -0.6, 0], [90, 130]],
    [5, "Cerrado en A", fijos, [-0.2, 1.0, -1.5], [10, -150], () => est.enA],
    [5, "Cerrado en B", fijos, [-0.2, -1.0, -1.5], [10, 150], () => est.enB],
    [6, "Arriba", segundo, [-0.2, 2.1, 0.6], [70, -30]],
    [6, "Abajo", modulo, [-0.2, -2.1, 0.6], [70, 30]],
    [6, "Viajero A", bien, [0.2, 0.6, -4.1], [-60, -50]],
    [6, "Viajero B", comunes, [0.2, -1.2, -4.9], [-60, 60]],
  ];

  /* ---------- Animación ---------- */

  const secuencia = [...$("secuencia").children];

  function alCuadro({ paso, val, cierre, seguir }) {
    let avance = 1;
    if (paso === CAMBIO) avance = 1 - smooth(0.05, 0.95, cierre);
    else if (paso === PRUEBA) avance = prueba.abajo === "A" ? 1 : 0;
    uno.mover(seguir, avance, paso === PRUEBA ? 22 : 14);
    dos.mover(seguir, prueba.arriba === "A" ? 1 : 0, 22);
    est.enA = uno.est.vuelco > 0.95 ? 1 : 0;
    est.enB = uno.est.vuelco < 0.05 ? 1 : 0;

    // En celeste, lo que tiene tensión respecto de tierra
    const v = vivos(), enPrueba = paso === PRUEBA, activo = paso >= 4 && paso <= PRUEBA;
    encender(uno.comun, activo);
    encender(uno.arriba, enPrueba ? v.has("A1") : activo && est.enA);
    encender(uno.abajo, enPrueba ? v.has("B1") : activo && est.enB);
    encender(dos.comun, v.has("C2"));
    encender(dos.arriba, v.has("A2"));
    encender(dos.abajo, v.has("B2"));

    const corta = val("corta"), par = val("par");
    corte.constant = 7 * (1 - corta);
    muro.ajustar(corta, val("quita"));

    // Escalera: el primero baja, el segundo llega desde arriba; bastidor y placa se retiran hacia el frente
    [modulo, fijos, gBalancin, gTecla].forEach((g) => { g.position.y = -ALTO * par; });
    segundo.position.y = ALTO + 9 * (1 - par);
    segundo.visible = par > 0.05;
    [bastidor, placaFrontal].forEach((g) => { g.position.z += 9 * par; g.visible = par < 0.6; });
    cables.visible = par < 0.1;
    const listo = par > 0.9;
    comunes.visible = listo;
    bien.visible = listo && !prueba.mal;
    cruzado.visible = listo && prueba.mal;

    if (paso === CAMBIO) {
      [uno.est.lado === 0, uno.est.vuelco < 0.9, est.enB === 1].forEach((si, n) => secuencia[n].classList.toggle("si", si));
    }
  }

  pedirCuadro = visor.iniciar({ guion, reparto, rotulos, lento: CAMBIO, alCuadro });
})();
