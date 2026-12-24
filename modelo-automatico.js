/* Piezas del automático termomagnético, hechas por código sobre visor3d.js.
   Las usan automatico.html y el tablero 3D de los simuladores. */
const ModeloAutomatico = (() => {
  "use strict";

  const { clamp, mix } = Visor3D;

  function crear(visor, { nombre = "Q1", calibre = "C10" } = {}) {
    const { mat, M, V, grupo, malla, bloque, tubo, resorte, tornillo, rotulo, conductor } = visor;

    const linea = conductor(), salida = conductor(); // antes y después de los contactos
    [linea, salida].forEach((m) => { m.metalness = 0.5; });
    const indigo = mat("#485199", 0, 0.5);

    const { riel, costado, cuerpo } = CajaRiel.crear(visor, { ancho: 1.8, polos: [0] });
    const frente = rotulo(1.7, 4.4, (t, g) => {
      g.fillStyle = "#303030"; g.strokeStyle = "#303030"; g.lineWidth = 0.025;
      t(nombre, 0.85, 0.45, 0.4);
      t(calibre, 0.85, 3.02, 0.5);
      t("230 V~", 0.85, 3.45, 0.22, 500);
      t("6000", 0.62, 3.86, 0.22); g.strokeRect(0.28, 3.71, 0.68, 0.3);
      t("3", 1.25, 3.86, 0.22); g.strokeRect(1.1, 3.71, 0.3, 0.3);
    });
    frente.position.z = 6.006;
    cuerpo.add(frente);

    // Bornes
    const borne = (m, s) => {
      const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      const eje = malla(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 16), M.tornillo, 0, s * 3.35, 3.6);
      eje.rotation.x = Math.PI / 2;
      return [bloque(m, [-0.45, 0.45], y(3.0, 3.7), [2.1, 3.0]), eje, tornillo(0, s * 3.35, 4.42, 0.3)];
    };
    const entrada = grupo(...borne(linea, 1)), retorno = grupo(...borne(salida, -1));

    // Bobina con percutor
    const ZB = 2.6, helice = [V(0, 3.05, 2.3), V(0, 2.8, 2.12)];
    for (let i = 0; i <= 84; i++) {
      const a = (i / 84) * 6 * Math.PI * 2;
      helice.push(V(0.5 * Math.sin(a), mix(2.55, 1.2, i / 84), ZB - 0.5 * Math.cos(a)));
    }
    helice.push(V(0, 1.05, 1.8), V(0, 0.9, 1.3), V(0, 0.75, 1.05));
    const cilindroY = (m, r, y0, y1) => malla(new THREE.CylinderGeometry(r, r, y1 - y0, 24), m, 0, (y0 + y1) / 2, ZB);
    const bobina = grupo(
      malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helice), 300, 0.085, 8), linea),
      cilindroY(M.acero, 0.3, 1.25, 2.5),
    );
    const percutor = cilindroY(M.oro, 0.11, 0.75, 1.7);
    const gPercutor = grupo(percutor);

    // Contacto fijo, carril de arco y brazo móvil
    const fijo = grupo(
      bloque(linea, [-0.25, 0.25], [-0.2, 0.85], [0.95, 1.08]),
      bloque(M.plata, [-0.18, 0.18], [0.12, 0.5], [1.08, 1.19]),
    );
    const EJE = [-0.95, 2.35], BRAZO = 1.82;
    const CERRADO = -36.4 * Math.PI / 180, ABIERTO = -6 * Math.PI / 180;
    const brazo = grupo(
      bloque(salida, [-0.2, 0.2], [-0.12, BRAZO], [-0.08, 0.08]),
      bloque(M.plata, [-0.18, 0.18], [BRAZO - 0.32, BRAZO], [-0.17, -0.08]),
    );
    const perno = malla(new THREE.CylinderGeometry(0.13, 0.13, 0.9, 20), M.tornillo);
    perno.rotation.z = Math.PI / 2;
    brazo.add(perno);
    brazo.position.set(0, EJE[0], EJE[1]);
    const gBrazo = grupo(brazo);

    // Resorte que abre los contactos
    const tiro = resorte(0.13, 0.03, 6, 1);
    tiro.rotation.y = Math.PI;
    tiro.position.set(0, -0.2, 3.32);
    const gTiro = grupo(tiro, bloque(M.carrete, [-0.3, 0.3], [-0.34, -0.06], [3.32, 3.42]));

    // Cámara apagachispas
    const PLACAS = Array.from({ length: 9 }, (_, i) => -0.55 - i * 0.25);
    const camara = grupo(...PLACAS.map((y) => bloque(M.acero, [-0.5, 0.5], [y - 0.03, y + 0.03], [0.4, 1.75])),
      bloque(M.carrete, [0.5, 0.56], [-2.65, -0.45], [0.35, 1.8]));

    // Bimetal, soldado al borne 2 y unido al brazo por una trenza
    const PIE = -3.0, LARGO = 1.95, FLECHA = 0.42;
    const flexibles = [];
    const lamina = (m, z) => {
      const g = new THREE.BoxGeometry(0.56, LARGO, 0.07, 1, 16, 1);
      g.translate(0, PIE + LARGO / 2, z);
      const pos = g.attributes.position;
      flexibles.push({ pos, recto: pos.array.slice() });
      const o = malla(g, m);
      o.frustumCulled = false;
      return o;
    };
    const dilata = mat("#e08a3c", 0.5, 0.4, { emissive: "#ff4a12", emissiveIntensity: 0 });
    const bimetal = grupo(lamina(dilata, 3.215), lamina(mat("#c9d0dc", 0.6, 0.35), 3.285),
      bloque(salida, [-0.3, 0.3], [-3.25, -2.95], [2.9, 3.36]),
      tubo(salida, [V(0, EJE[0], EJE[1] + 0.05), V(0, -1.35, 2.75), V(0, -1.9, 2.7), V(0, -2.05, 3.15)], 0.08));
    let flechaPuesta = -1;
    function curvar(flecha) {
      if (Math.abs(flecha - flechaPuesta) < 0.0004) return;
      flechaPuesta = flecha;
      flexibles.forEach(({ pos, recto }) => {
        for (let i = 0; i < recto.length; i += 3) pos.array[i + 2] = recto[i + 2] + flecha * clamp((recto[i + 1] - PIE) / LARGO) ** 2;
        pos.needsUpdate = true;
      });
    }

    // Palanca de disparo: el bimetal empuja su pie hacia el frente y el percutor su brazo hacia abajo
    const Q = [0.35, 3.7], GOLPE = 0.2; // rad
    const disparador = grupo(
      bloque(M.acero, [-0.22, 0.22], [-1.5, 0.1], [-0.07, 0.07]), bloque(M.acero, [-0.22, 0.22], [-1.55, -1.38], [-0.28, 0]),
      bloque(M.acero, [-0.22, 0.22], [-0.05, 0.07], [-1.25, 0]),
    );
    disparador.position.set(0, Q[0], Q[1]);
    const gDisparador = grupo(disparador);

    // Palanca de mando y biela hasta el brazo
    const H = [0.4, 5.2], MANO = 28 * Math.PI / 180;
    const tambor = malla(new THREE.CylinderGeometry(0.55, 0.55, 0.62, 32), indigo);
    tambor.rotation.z = Math.PI / 2;
    const mango = grupo(tambor, bloque(indigo, [-0.3, 0.3], [-0.24, 0.24], [0.3, 2.0]));
    mango.position.set(0, H[0], H[1]);
    const biela = bloque(M.oro, [0.36, 0.44], [-0.05, 0.05], [-0.5, 0.5]);
    const gMango = grupo(mango, biela);

    // Arco: primero entre contactos, después dividido entre placas
    const fuego = new THREE.MeshBasicMaterial({ color: "#FF6A00" });
    const rayo = (y0, z0, y1, z1, n, r) => tubo(fuego, Array.from({ length: n + 1 }, (_, i) =>
      V((i % 2 ? 1 : -1) * 0.05, mix(y0, y1, i / n) + (i % 2 ? 0.05 : -0.05), mix(z0, z1, i / n))), r);
    const arcoLibre = grupo(rayo(0.28, 1.2, 0.6, 2.0, 5, 0.05), rayo(0.2, 1.2, 0.5, 2.0, 4, 0.03));
    const arcoRoto = grupo(...PLACAS.slice(0, -1).map((y, i) => {
      const z = 1.1 + (i % 2 ? 0.12 : -0.1);
      return tubo(fuego, [V(0, y - 0.04, z), V(-0.05, y - 0.11, z + 0.06), V(0.03, y - 0.16, z - 0.05), V(0, y - 0.21, z)], 0.035);
    }));
    [arcoLibre, arcoRoto].forEach((a) => a.children.forEach((o) => { o.castShadow = false; }));

    return { linea, salida, riel, costado, cuerpo, entrada, retorno, bobina, percutor, gPercutor, fijo, EJE, CERRADO, ABIERTO, brazo, gBrazo, tiro, gTiro, camara, FLECHA, dilata, bimetal, curvar, GOLPE, disparador, gDisparador, H, MANO, mango, biela, gMango, arcoLibre, arcoRoto };
  }

  return { crear };
})();
