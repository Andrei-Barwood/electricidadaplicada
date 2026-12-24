/* Caja modular de riel DIN para protecciones (automático, diferencial), sobre visor3d.js.
   Silueta escalonada de 85 mm de alto; z = 0 en la cara del riel. */
const CajaRiel = (() => {
  "use strict";

  const SILUETA = [[-4.25, 0], [4.25, 0], [4.25, 4.4], [2.25, 4.4], [2.25, 6], [-2.25, 6], [-2.25, 4.4], [-4.25, 4.4]];

  /* ancho en unidades (18 mm por polo = 1,8); polos: x de cada borne; ranura de la palanca: [y0, y1] y media anchura.
     Devuelve costado (tapa lateral izquierda) y cuerpo por separado, para poder abrirla. */
  function crear(visor, { ancho, polos, ranura = [-0.55, 1.35], medio = 0.36, largoRiel = 6 }) {
    const { M, grupo, perfil, bloque } = visor;
    const w = ancho / 2, X = [0.1 - w, w - 0.1];
    const riel = grupo(perfil(M.riel, [
      [-1.75, 0], [-1.75, -0.1], [-1.35, -0.1], [-1.35, -0.75], [1.35, -0.75], [1.35, -0.1],
      [1.75, -0.1], [1.75, 0], [1.25, 0], [1.25, -0.65], [-1.25, -0.65], [-1.25, 0],
    ], largoRiel));
    const costado = grupo(perfil(M.claro, SILUETA, 0.1, 0.05 - w));
    const cuerpo = grupo(
      perfil(M.claro, SILUETA, 0.1, w - 0.05),
      bloque(M.claro, X, [-4.25, 4.25], [0, 0.15]),
      ...[1, -1].flatMap((s) => {
        const y = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
        return [
          bloque(M.claro, X, y(4.1, 4.25), [0.15, 4.4]), bloque(M.claro, X, y(2.1, 4.25), [4.25, 4.4]),
          bloque(M.claro, X, y(2.1, 2.25), [4.4, 6]),
          ...polos.map((x) => bloque(M.hueco, [x - 0.4, x + 0.4], y(4.24, 4.27), [2.1, 3.0])),
        ];
      }),
      bloque(M.claro, X, [ranura[1], 2.25], [5.85, 6]), bloque(M.claro, X, [-2.25, ranura[0]], [5.85, 6]),
      bloque(M.claro, [medio, X[1]], ranura, [5.85, 6]), bloque(M.claro, [X[0], -medio], ranura, [5.85, 6]),
    );
    return { riel, costado, cuerpo };
  }

  return { crear };
})();
