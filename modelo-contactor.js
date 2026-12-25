/* Piezas del contactor tripolar, hechas por código sobre visor3d.js.
   Las usan contactor.html y el tablero 3D de los simuladores. */
const ModeloContactor = (() => {
  "use strict";

  function crear(visor, { nombre = "K1", cuatro = false } = {}) {
    const { M, V, grupo, bloque, placa, perfil, tubo, resorte, tornillo, rotulo, conductor } = visor;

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
    );
    const bornesBobina = grupo(tornillo(-1.575, 4.0, 4.5, 0.24), tornillo(-1.575, -4.0, 4.5, 0.24));
    base.add(bornesBobina);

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
      ["1/L1", "3/L2", "5/L3", cuatro ? "7/N" : "13"].forEach((s, i) => t(s, POLOS[i] + 2.15, 0.32, 0.3));
      ["2/T1", "4/T2", "6/T3", cuatro ? "8/N" : "14"].forEach((s, i) => t(s, POLOS[i] + 2.15, 4.18, 0.3));
      t(nombre, 0.85, 2.25, 0.8);
      t("Bobina", 3.42, 1.85, 0.24, 500); t("220 V 50 Hz", 3.42, 2.17, 0.24, 500);
      t(cuatro ? "4 polos" : "3 polos + 1 NA", 3.42, 2.6, 0.2, 500);
    });
    frente.position.z = 8.305;
    tapa.add(frente);
    const marcaA = (s, y) => {
      const r = rotulo(0.6, 0.4, (t, g) => { g.fillStyle = "#EAEEF4"; t(s, 0.3, 0.2, 0.32); });
      r.position.set(-0.98, y, 4.505);
      bornesBobina.add(r);
    };
    marcaA("A1", 4.0);
    marcaA("A2", -4.0);

    return { polo, flujo, RECORRIDO, SOBRECARRERA, riel, base, nucleo, bobina, armadura, porta, fijos, puentes, resContacto, resRetorno, gContacto, gRetorno, cuerpo, tapa, lineas, bornesBobina };
  }

  return { crear };
})();
