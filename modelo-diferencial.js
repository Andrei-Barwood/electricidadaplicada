/* Piezas del diferencial, hechas por código sobre visor3d.js.
   Las usan diferencial.html y el tablero 3D de los simuladores. */
const ModeloDiferencial = (() => {
  "use strict";

  const { mix } = Visor3D;

  function crear(visor) {
    const { caja, mat, M, V, grupo, malla, bloque, tubo, resorte, tornillo, rotulo, conductor } = visor;

    const { riel, costado, cuerpo } = CajaRiel.crear(visor, { ancho: 3.6, polos: [-0.9, 0.9], largoRiel: 5.6 });
    cuerpo.add(bloque(mat("#485199", 0, 0.7), [-1.69, 1.69], [-4.09, 4.09], [0.16, 0.2])); // fondo oscuro para que el neutro se lea
    cuerpo.add(bloque(M.hueco, [-0.7, 0.7], [-0.8, 1.6], [4.5, 4.55])); // cierra la ranura de la palanca por dentro

    // Colores de conductor de los simuladores; aguas abajo se apagan al abrir
    const ROJO = "#ED4329", BLANCO = "#F4F6FA", GRIS = "#7c86a3";
    const cable = (c) => mat(c, 0.1, 0.45);
    const faseRed = cable(ROJO), neutroRed = cable(BLANCO), faseCarga = cable(ROJO), neutroCarga = cable(BLANCO);
    const PX = 0.9;

    const borne = (m, x, s) => {
      const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      const eje = malla(new THREE.CylinderGeometry(0.12, 0.12, 1.4, 16), M.tornillo, x, s * 3.35, 3.6);
      eje.rotation.x = Math.PI / 2;
      return [bloque(m, [x - 0.45, x + 0.45], y(3.0, 3.7), [2.1, 3.0]), eje];
    };
    const cabezas = grupo(...[-PX, PX].flatMap((x) => [tornillo(x, 3.35, 4.42, 0.3), tornillo(x, -3.35, 4.42, 0.3)]));
    const entradas = grupo(...borne(faseRed, -PX, 1), ...borne(neutroRed, PX, 1));
    const salidas = grupo(...borne(faseCarga, -PX, -1), ...borne(neutroCarga, PX, -1));

    // Contactos: cada brazo gira en su base, hacia la derecha para abrir
    const ABRE = 24 * Math.PI / 180, BASE = 1.05, ALTO = 1.3;
    const fijos = grupo(), brazos = [];
    const gBrazos = grupo();
    [[-PX, faseRed, faseCarga], [PX, neutroRed, neutroCarga]].forEach(([x, red, abajo]) => {
      fijos.add(
        bloque(red, [x - 0.4, x - 0.26], [1.95, 3.05], [2.35, 2.75]),
        bloque(M.plata, [x - 0.26, x - 0.17], [2.02, 2.32], [2.4, 2.7]),
        malla(new THREE.CylinderGeometry(0.16, 0.16, 0.7, 20).rotateX(Math.PI / 2), M.tornillo, x, BASE, 2.55),
      );
      const b = grupo(bloque(abajo, [-0.08, 0.08], [0, ALTO], [-0.18, 0.18]), bloque(M.plata, [-0.17, -0.08], [0.98, 1.26], [-0.15, 0.15]));
      b.position.set(x, BASE, 2.55);
      brazos.push(b);
      gBrazos.add(b);
    });

    // Barra que une ambos polos, su trinquete y el resorte que la abre
    const Y_BARRA = 1.62;
    const barra = grupo(bloque(M.oro, [-1.12, 1.12], [Y_BARRA - 0.09, Y_BARRA + 0.09], [2.85, 3.05]), bloque(M.oro, [-0.09, 0.09], [Y_BARRA - 0.3, Y_BARRA], [2.85, 3.05]));
    const gBarra = grupo(barra);
    const tiro = resorte(0.12, 0.028, 5, 1);
    tiro.rotation.y = Math.PI / 2;
    tiro.position.set(-1.68, Y_BARRA, 2.95);
    const gTiro = grupo(tiro);
    const trinquete = grupo(bloque(M.acero, [-0.5, 0.06], [-0.05, 0.05], [-0.1, 0.1]), bloque(M.acero, [-0.5, -0.4], [0, 0.2], [-0.1, 0.1]));
    trinquete.position.set(0.55, 1.18, 2.95);
    const gTrinquete = grupo(trinquete);

    // Toroide: anillo de frente, con el devanado arriba
    const CY = -1.25, ZT = 3.0, R = 0.95;
    const aro = new THREE.Shape();
    aro.absarc(0, 0, R + 0.24, 0, Math.PI * 2, false);
    const hueco = new THREE.Path();
    hueco.absarc(0, 0, R - 0.24, 0, Math.PI * 2, true);
    aro.holes.push(hueco);
    const nucleo = mat("#9aa3b5", 0.35, 0.5, { emissive: "#E3CA75", emissiveIntensity: 0 });
    const toroide = grupo(malla(new THREE.ExtrudeGeometry(aro, { depth: 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 40 }), nucleo, 0, CY, ZT - 0.25));
    const hiloDev = conductor();
    {
      const pts = [V(-0.2, 0.2, ZT)], VUELTAS = 12, A0 = 135 * Math.PI / 180, A1 = 45 * Math.PI / 180;
      for (let i = 0; i <= VUELTAS * 10; i++) {
        const u = i / (VUELTAS * 10), a = mix(A0, A1, u), b = u * VUELTAS * Math.PI * 2;
        const r = R + 0.36 * Math.cos(b);
        pts.push(V(r * Math.cos(a), CY + r * Math.sin(a), ZT + 0.4 * Math.sin(b)));
      }
      pts.push(V(0.2, 0.2, ZT));
      toroide.add(malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 520, 0.035, 6), hiloDev));
    }

    // Los dos conductores bajan por fuera, cruzan el anillo de adelante hacia atrás y salen a la carga
    const paso = (m, s) => tubo(m, [
      V(s * PX, BASE, 2.3), V(s * 1.42, 0.7, 2.4), V(s * 1.48, -0.3, 3.2), V(s * 1.25, CY + 0.1, 4.0), V(s * 0.5, CY, 4.1),
      V(s * 0.27, CY, 3.4), V(s * 0.27, CY, 2.4), V(s * 0.45, CY - 0.5, 1.7), V(s * PX, -2.5, 1.8), V(s * PX, -3.1, 2.4),
    ], 0.13);
    const conductores = grupo(paso(faseCarga, -1), paso(neutroCarga, 1));

    // Relé con su percutor
    const rele = grupo(bloque(M.carrete, [-0.42, 0.42], [0.2, 0.78], [2.6, 3.4]), bloque(hiloDev, [-0.3, 0.3], [0.3, 0.66], [3.4, 3.44]));
    const punta = bloque(M.oro, [0.06, 0.2], [0.5, 0.86], [2.88, 3.02]);
    const gPunta = grupo(punta);

    // Circuito de prueba: de la fase ya medida al neutro sin medir, por una resistencia
    const hiloTest = conductor();
    const prueba = grupo(
      tubo(hiloTest, [V(-PX, -2.95, 1.6), V(-0.2, -2.75, 1.2), V(1.1, -2.7, 1.1), V(1.35, -2.4, 1.1)], 0.045),
      malla(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 20), M.carrete, 1.35, -2.05, 1.1),
      ...[-2.2, -2.05, -1.9].map((y, i) => malla(new THREE.CylinderGeometry(0.135, 0.135, 0.06, 20), [M.oro, M.cobre, M.base][i], 1.35, y, 1.1)),
      tubo(hiloTest, [V(1.35, -1.7, 1.1), V(1.5, -0.8, 1.0), V(1.5, 0.6, 1.1), V(1.4, 1.8, 1.3), V(1.0, 2.9, 1.9)], 0.045),
    );

    // Flujo, regla de la mano derecha: la fase cruza el anillo alejándose (sentido horario visto de frente)
    // y el neutro vuelve acercándose (antihorario). Fase por fuera, neutro por dentro.
    const flecha = (color, r, a, sentido) => {
      const o = malla(new THREE.CylinderGeometry(0, 0.11, 0.3, 16), new THREE.MeshBasicMaterial({ color }), r * Math.cos(a), CY + r * Math.sin(a), ZT + 0.36);
      o.rotation.z = a + (sentido > 0 ? 0 : Math.PI);
      o.castShadow = false;
      return o;
    };
    const ANG = [-160, -125, -90, -55, -20].map((g) => g * Math.PI / 180);
    const flujoL = grupo(...ANG.map((a) => flecha(ROJO, R + 0.13, a, -1)));
    const flujoN = grupo(...ANG.map((a) => flecha(BLANCO, R - 0.13, a, 1)));

    // Mando exterior, botón de prueba y rotulado
    const indigo = mat("#485199", 0, 0.5, caja), boton = mat("#EAEEF4", 0, 0.45, caja);
    const tambor = malla(new THREE.CylinderGeometry(0.55, 0.55, 0.62, 32), indigo);
    tambor.rotation.z = Math.PI / 2;
    const mango = grupo(tambor, bloque(indigo, [-0.3, 0.3], [-0.24, 0.24], [0.3, 2.0]));
    mango.position.set(0, 0.4, 5.2);
    const teclaT = bloque(boton, [0.82, 1.42], [0.1, 0.7], [5.9, 6.2]);
    const letraT = rotulo(0.5, 0.5, (t, g) => { g.fillStyle = "#303030"; t("T", 0.25, 0.27, 0.42); });
    letraT.position.set(1.12, 0.4, 6.206);
    const gT = grupo(teclaT, letraT);
    const frente = rotulo(3.4, 4.4, (t, g) => {
      g.fillStyle = "#303030"; g.strokeStyle = "#303030"; g.lineWidth = 0.03;
      t("L", 0.8, 0.42, 0.34); t("N", 2.6, 0.42, 0.34);
      t("25 A", 1.7, 3.0, 0.46); t("IΔn 30 mA", 1.7, 3.5, 0.4);
      t("230 V~", 1.7, 3.95, 0.24, 500);
    });
    frente.position.z = 6.006;
    cuerpo.add(frente);
    const gMando = grupo(mango, gT);

    return { ROJO, BLANCO, riel, costado, cuerpo, GRIS, faseCarga, neutroCarga, cabezas, entradas, salidas, ABRE, BASE, fijos, brazos, gBrazos, Y_BARRA, barra, gBarra, tiro, gTiro, trinquete, gTrinquete, CY, ZT, nucleo, toroide, hiloDev, conductores, rele, punta, gPunta, hiloTest, prueba, flujoL, flujoN, mango, gT, gMando };
  }

  return { crear };
})();
