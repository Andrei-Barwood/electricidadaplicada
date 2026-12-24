/* Módulo de tecla para interruptores domiciliarios (9/12 y 9/24), sobre visor3d.js.
   Balancín metálico alimentado por su apoyo (el común) y empujado por un émbolo con resorte.
   lado 1 = balancín contra el contacto de arriba; lado 0 = hacia abajo. z = 0 es la cara del muro. */
const ModuloTecla = (() => {
  "use strict";

  const { mix } = Visor3D;
  const EJE_TECLA = 0.45, EJE_BAL = -1.2; // z de los dos ejes
  const GIRO = 11 * Math.PI / 180;        // tecla, a cada lado del centro
  const VUELCO = 12 * Math.PI / 180;      // balancín
  const RODILLO = 0.14, ESPESOR = 0.05;   // punta del émbolo y media plancha del balancín

  /* doble: con segundo contacto fijo abajo (conmutador). bornes: rótulos de atrás, { arriba, comun, abajo }.
     lado: posición inicial. */
  function crear(visor, { doble = false, bornes, lado = 0 }) {
    const { mat, M, grupo, malla, bloque, placa, resorte, tornillo, rotulo, conductor, caja } = visor;
    const blanco = mat("#EAEEF4", 0, 0.4, caja);
    const comun = conductor(), arriba = conductor(), abajo = conductor();
    [comun, arriba, abajo].forEach((m) => { m.metalness = 0.5; });
    const Y = doble ? 1.5 : 1.4;             // altura de los bornes extremos
    const yComun = doble ? 0 : -Y;

    // Cuerpo aislante; el simple lleva un tope donde el conmutador tiene el segundo contacto
    const modulo = grupo(
      placa(M.base, 2.3, 4.5, 0.12, -2.5, 0.6, [{ w: 2.0, h: 4.2 }]),
      placa(M.base, 2.3, 4.5, 0.12, -2.6, -2.35, (doble ? [Y, 0, -Y] : [Y, -Y]).map((y) => ({ x: 0, y, w: 0.9, h: 0.5 }))),
    );
    if (!doble) modulo.add(bloque(M.carrete, [-0.3, 0.3], [-1.16, -0.86], [-2.36, -1.475]));
    const atras = rotulo(2.2, 4.4, (t, g) => {
      g.fillStyle = "#EAEEF4";
      if (doble) {
        t(bornes.arriba, 1.88, 2.2 - Y, 0.42); t(bornes.comun, 1.88, 2.2, 0.42); t(bornes.abajo, 1.88, 2.2 + Y, 0.42);
        t("10 A 250 V~", 1.1, 1.45, 0.24, 500);
      } else {
        t(bornes.arriba, 1.1, 0.34, 0.42); t(bornes.comun, 1.1, 4.06, 0.42);
        t("10 A", 1.1, 2.02, 0.32); t("250 V~", 1.1, 2.42, 0.28, 500);
      }
    });
    atras.rotation.y = Math.PI;
    atras.position.z = -2.605;
    modulo.add(atras);

    // Bornes: apriete por atrás
    const borne = (m, y) => {
      const t = grupo(tornillo(0, 0, 0, 0.24));
      t.rotation.y = Math.PI;
      t.position.set(-0.22, y, -3.0);
      return [bloque(m, [-0.42, 0.42], [y - 0.24, y + 0.24], [-2.9, -2.1]), t];
    };
    // Contacto fijo: del borne extremo a la punta de plata. s = 1 arriba, -1 abajo
    const contacto = (m, s) => {
      const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      return [
        bloque(m, [-0.25, 0.25], y(1.5, 1.62), [-2.4, -1.64]),
        bloque(m, [-0.25, 0.25], y(0.78, 1.62), [-1.74, -1.64]),
        bloque(M.plata, [-0.18, 0.18], y(0.84, 1.14), [-1.64, -1.54]),
      ];
    };
    const fijos = grupo(
      ...borne(arriba, Y), ...borne(comun, yComun),
      // Común: del borne al apoyo del balancín
      bloque(comun, [-0.25, 0.25], [yComun, 0.1], [-2.22, -2.1]),
      bloque(comun, [-0.25, 0.25], [-0.07, 0.07], [-2.2, EJE_BAL - 0.05]),
      ...contacto(arriba, 1),
      ...(doble ? [...borne(abajo, -Y), ...contacto(abajo, -1)] : []),
    );

    // Balancín: gira en su apoyo y lleva el contacto móvil
    const balancin = grupo(
      bloque(comun, [-0.32, 0.32], [doble ? -1.18 : -1.15, 1.18], [-ESPESOR, ESPESOR]),
      bloque(M.plata, [-0.18, 0.18], [0.86, 1.14], [-0.14, -ESPESOR]),
    );
    if (doble) balancin.add(bloque(M.plata, [-0.18, 0.18], [-1.14, -0.86], [-0.14, -ESPESOR]));
    balancin.position.z = EJE_BAL;

    // Tecla con guía, émbolo y resorte
    const cara = placa(blanco, 2.1, 4.1, 0.1, 0.3, 0.75);
    const cil = (m, r, largo) => { const o = malla(new THREE.CylinderGeometry(r, r, largo, 24), m); o.rotation.z = Math.PI / 2; return o; };
    const punta = cil(M.oro, RODILLO, 0.46);
    const vastago = malla(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 16), M.oro);
    vastago.rotation.x = Math.PI / 2;
    const cabeza = bloque(M.oro, [-0.2, 0.2], [-0.17, 0.17], [-0.04, 0.04]);
    const muelle = resorte(0.15, 0.032, 6, 1);
    const tecla = grupo(cara, cil(blanco, 0.12, 1.98),
      bloque(blanco, [-0.32, 0.32], [0.2, 0.28], [-0.85, 0.32]), bloque(blanco, [-0.32, 0.32], [-0.28, -0.2], [-0.85, 0.32]),
      punta, vastago, cabeza, muelle);
    tecla.position.z = EJE_TECLA;

    // vuelco: 1 = apoyado arriba, 0 = abajo
    const est = { alfa: lado ? GIRO : -GIRO, lado, vuelco: lado };

    // avance: 0 = tecla hacia el lado 0, 1 = hacia el lado 1
    function mover(seguir, avance, ritmo) {
      seguir(est, "alfa", mix(-GIRO, GIRO, avance), ritmo);
      // El balancín salta cuando el émbolo pasa el centro; entremedio conserva su lado.
      const centro = GIRO * 0.16;
      if (est.alfa > centro) est.lado = 1;
      else if (est.alfa < -centro) est.lado = 0;
      seguir(est, "vuelco", est.lado, 38);

      const a = est.alfa, fi = mix(VUELCO, -VUELCO, est.vuelco);
      tecla.rotation.x = a;
      balancin.rotation.x = fi;
      // Largo del émbolo: distancia, según su eje, hasta apoyar en la cara del balancín
      const ny = -Math.sin(fi), nz = Math.cos(fi);
      const largo = ((EJE_TECLA - EJE_BAL) * nz - ESPESOR - RODILLO) / (Math.cos(a) * nz - Math.sin(a) * ny);
      punta.position.z = -largo;
      vastago.position.z = -largo + 0.3;
      cabeza.position.z = -largo + 0.36;
      muelle.position.z = -largo + 0.4;
      muelle.scale.z = largo - 0.4 + 0.3;
    }

    return { modulo, fijos, balancin, gBalancin: grupo(balancin), tecla, gTecla: grupo(tecla), comun, arriba, abajo, est, mover };
  }

  // Lo que rodea al módulo en el muro: caja embutida, bastidor y placa.
  function montaje(visor) {
    const { mat, M, grupo, placa, tornillo, caja } = visor;
    const pvc = mat("#8a92ab", 0, 0.7, { ...caja, transparent: true }), marco = mat("#b4bcc9", 0.1, 0.55, caja);
    const cajaMuro = grupo(
      placa(pvc, 10.2, 6.0, 0.5, -4.2, -0.05, [{ w: 9.9, h: 5.7 }]),
      placa(pvc, 10.2, 6.0, 0.5, -4.4, -4.15, [{ x: 3.2, y: 0, r: 0.85 }]), // salida de tubería
    );
    const fijaciones = grupo(tornillo(4.2, 0, 0.28, 0.3), tornillo(-4.2, 0, 0.28, 0.3));
    const bastidor = grupo(placa(marco, 10.6, 6.4, 0.3, 0, 0.2, [{ w: 2.4, h: 4.6 }]), fijaciones);
    const placaFrontal = grupo(
      placa(M.claro, 11.8, 7.5, 0.6, 0.2, 0.8, [{ w: 11.4, h: 7.1 }]),
      placa(M.claro, 11.8, 7.5, 0.6, 0.72, 0.95, [{ w: 2.36, h: 4.56 }]),
    );
    // corta: sección por el eje, los tornillos quedarían flotando. quita: caja retirada para ver los bornes.
    function ajustar(corta, quita) {
      fijaciones.visible = corta < 0.4;
      pvc.opacity = 1 - quita;
      cajaMuro.visible = pvc.opacity > 0.02;
    }
    return { cajaMuro, bastidor, placaFrontal, ajustar };
  }

  return { crear, montaje };
})();
