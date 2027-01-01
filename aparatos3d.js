/* Aparatos del tablero 3D: uno por cada clase de componente de sketch.js e industrial.js.
   Usa los mismos modelos de las páginas de componentes (modelo-*.js, modulo-tecla.js, caja-riel.js).
   Aquí solo se dibuja; el estado y la lógica siguen en el simulador.

   Cada constructor recibe (componente, taller) y devuelve:
     grupo    objeto con origen en el centro del componente y z = 0 en la cara del tablero
     medidas  [ancho, alto] que ocupa en el tablero, para que los cables lo rodeen
     bornes   [{ nodo, p: [x, y, z], dir: [x, y] }]; dir es hacia dónde sale el cable
     zonas    [{ p, r, texto, al }] botones con acción propia (opcional)
     tapas    piezas que se quitan para ver por dentro (opcional); dentro = piezas que solo se ven así
     animar   (seguir, dt) => true si sigue en movimiento (opcional)
     alza     altura sobre la plancha, para lo que va en riel (opcional)
     estado   () => texto corto que se muestra bajo el aparato (opcional) */
const Aparatos3D = (() => {
  "use strict";

  const PX = 20; // píxeles del plano 2D por unidad del tablero; 1 unidad son unos 10 mm
  const TINTA = "#303030", CLARA = "#EAEEF4";

  function crearTaller() {
    const K = Visor3D.utiles();
    const { M, mat, grupo, malla, bloque, tornillo, rotulo } = K;
    const eje = (m, r, z0, z1, x = 0, y = 0, lados = 32) => {
      const o = malla(new THREE.CylinderGeometry(r, r, z1 - z0, lados), m, x, y, (z0 + z1) / 2);
      o.rotation.x = Math.PI / 2;
      return o;
    };
    const X = {
      rojo: mat("#ED4329", 0, 0.42), verde: mat("#3E9B4F", 0, 0.42), indigo: mat("#485199", 0, 0.5),
      negro: mat("#262636", 0, 0.55), laton: mat("#d8b98a", 0.6, 0.35), cobre: mat("#c8743c", 0.6, 0.35),
      estano: mat("#aeb6c4", 0.6, 0.35), tierra: mat("#3E9B4F", 0.3, 0.45),
      azul: mat("#6D78DB", 0, 0.42), blanco: mat("#F4F6FA", 0, 0.42),
    };

    // Une en una sola malla por material todo lo que no se mueve entre sí. Baja mucho las llamadas de dibujo.
    function fundir(...objetos) {
      const raiz = grupo(...objetos), porMaterial = new Map(), aparte = [];
      raiz.updateMatrixWorld(true);
      raiz.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        if (o.frustumCulled === false) { aparte.push(o); return; } // se deforma: va por su cuenta
        if (!porMaterial.has(o.material)) porMaterial.set(o.material, []);
        porMaterial.get(o.material).push(o);
      });
      const salida = grupo();
      porMaterial.forEach((mallas, material) => {
        const pos = [], nor = [], uv = [], ind = [];
        const v = new THREE.Vector3(), n = new THREE.Matrix4();
        mallas.forEach((o) => {
          const { position, normal, uv: u } = o.geometry.attributes, base = pos.length / 3;
          n.copy(o.matrixWorld).invert().transpose();
          for (let i = 0; i < position.count; i++) {
            v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
            v.fromBufferAttribute(normal, i).transformDirection(n); nor.push(v.x, v.y, v.z);
            uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
          }
          const idx = o.geometry.index;
          for (let i = 0, c = idx ? idx.count : position.count; i < c; i++) ind.push(base + (idx ? idx.getX(i) : i));
          o.geometry.dispose();
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nor), 3));
        g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
        g.setIndex(new THREE.BufferAttribute(new Uint32Array(ind), 1));
        const o = malla(g, material);
        if (material.transparent) o.castShadow = false;
        salida.add(o);
      });
      aparte.forEach((o) => { o.matrixWorld.decompose(o.position, o.quaternion, o.scale); salida.add(o); });
      return salida;
    }

    // Texto impreso. El tamaño se ajusta al ancho disponible.
    function letrero(texto, w, h, x, y, z, { color = TINTA, peso = 600, fondo = null } = {}) {
      const r = rotulo(w, h, (t, g) => {
        if (fondo) { g.fillStyle = fondo; g.fillRect(0, 0, w, h); }
        g.fillStyle = color;
        g.font = `${peso} 1px "IBM Plex Sans", sans-serif`;
        t(texto, w / 2, h / 2 + 0.02, Math.min(h * 0.82, (w * 0.94) / Math.max(0.1, g.measureText(texto).width)), peso);
      });
      r.position.set(x, y, z);
      return r;
    }

    // Pantalla que se vuelve a pintar cuando cambia lo que muestra
    function pantalla(w, h, x, y, z) {
      const c = document.createElement("canvas"), k = 64;
      c.width = w * k; c.height = h * k;
      const g = c.getContext("2d"), tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      const o = malla(new THREE.PlaneGeometry(w, h), m, x, y, z);
      o.castShadow = o.receiveShadow = false;
      let previo = null;
      const escribir = (lineas, encendida) => {
        const clave = JSON.stringify([lineas, encendida]);
        if (clave === previo) return;
        previo = clave;
        g.setTransform(k, 0, 0, k, 0, 0);
        g.fillStyle = encendida ? "#0f2a35" : "#1c1c28"; g.fillRect(0, 0, w, h);
        g.fillStyle = encendida ? "#0ED1FF" : "#63627C";
        g.textAlign = "center"; g.textBaseline = "middle";
        lineas.forEach((s, i) => { g.font = `600 ${(h / lineas.length) * 0.62}px "IBM Plex Sans", sans-serif`; g.fillText(s, w / 2, (h * (i + 0.53)) / lineas.length, w * 0.92); });
        tex.needsUpdate = true;
      };
      return { o, escribir };
    }

    // Borne con tornillo sobre una base aislante
    const borne = (x, y, z = 0.9, m = X.laton) => [
      bloque(X.negro, [x - 0.46, x + 0.46], [y - 0.46, y + 0.46], [0, z - 0.28]),
      bloque(m, [x - 0.36, x + 0.36], [y - 0.36, y + 0.36], [z - 0.3, z - 0.04]),
      tornillo(x, y, z, 0.26),
    ];

    const taller = { K, X, eje, fundir, letrero, pantalla, borne, soltar };
    // Libera la memoria de un aparato que sale del tablero. Los materiales y texturas del taller son compartidos.
    function soltar(o) {
      const comunes = new Set([...Object.values(M), ...Object.values(X)]);
      o.traverse((q) => {
        if (!q.isMesh) return;
        q.geometry.dispose();
        if (!comunes.has(q.material)) { if (q.material.map) q.material.map.dispose(); q.material.dispose(); }
      });
      K.impresos.length = 0;
    }
    return taller;
  }

  const ALZA = 0.75; // lo que sobresale el riel DIN de la plancha
  const apodo = (c, defecto) => (/\b([KQFMTH]\d+)\b/.exec(c.label) || /^([kqfmth]\d+)$/i.exec(c.id) || [0, defecto])[1].toUpperCase();
  const en = (p, dir) => ({ p, dir });
  const ARRIBA = [0, 1], ABAJO = [0, -1], IZQ = [-1, 0], DER = [1, 0];
  const bornes = (...pares) => pares.map(([nodo, p, dir]) => ({ nodo, ...en(p, dir) }));

  /* ================= Protecciones ================= */

  const POLO4 = [-2.7, -0.9, 0.9, 2.7], MANO = 28 * Math.PI / 180;

  // Palancas unidas de un aparato de riel; devuelve el grupo que gira
  function palanca({ K, X, eje }, xs) {
    const g = K.grupo();
    xs.forEach((x) => {
      const t = eje(X.indigo, 0.55, -0.31, 0.31); t.rotation.set(0, 0, Math.PI / 2); t.position.set(x, 0, 0);
      g.add(t, K.bloque(X.indigo, [x - 0.3, x + 0.3], [-0.24, 0.24], [0.3, 1.6]));
    });
    if (xs.length > 1) g.add(K.bloque(X.indigo, [xs[0] - 0.3, xs[xs.length - 1] + 0.3], [-0.2, 0.2], [1.5, 1.95]));
    return g;
  }

  function animarMano(c, mano) {
    const est = { mano: c.closed ? 1 : 0 };
    return (seguir) => { seguir(est, "mano", c.closed ? 1 : 0, 18); mano.rotation.x = -(est.mano * 2 - 1) * MANO; };
  }

  function industrial4P(c, T, { diferencial }) {
    const { K, fundir, letrero } = T, { M, grupo, bloque, tornillo } = K;
    const cajaRiel = diferencial
      ? [CajaRiel.crear(K, { ancho: 7.2, polos: POLO4, largoRiel: 9 })].map((q) => grupo(q.riel, q.costado, q.cuerpo))
      : POLO4.map((x) => { const q = CajaRiel.crear(K, { ancho: 1.78, polos: [0], largoRiel: 2.4 }), g = grupo(q.riel, q.costado, q.cuerpo); g.position.x = x; return g; });
    const fijo = grupo(...cajaRiel, ...POLO4.flatMap((x) => [tornillo(x, 3.35, 4.42, 0.3), tornillo(x, -3.35, 4.42, 0.3)]));
    ["L1", "L2", "L3", "N"].forEach((s, i) => fijo.add(letrero(s, 1, 0.42, POLO4[i], 2.62, 4.42), letrero(s, 1, 0.42, POLO4[i], -2.62, 4.42)));
    const zonas = [];
    if (diferencial) {
      fijo.add(bloque(M.hueco, [-0.7, 0.7], [-0.8, 1.6], [4.5, 4.55]), bloque(M.carrete, [1.9, 2.8], [-0.05, 0.85], [5.9, 6.25]),
        letrero("T", 0.7, 0.7, 2.35, 0.4, 6.26), letrero("40 A   IΔn 30 mA", 4.4, 0.6, 0, -1.55, 6.01));
      zonas.push({ p: [2.35, 0.4, 6.25], r: 0.7, texto: "Botón de prueba", al: () => { c.closed = false; } });
    } else {
      fijo.add(letrero(`${c.rating}   Curva C   3P+N`, 5.4, 0.6, 0, -1.55, 6.01));
    }
    const mano = palanca(T, diferencial ? [0] : POLO4);
    mano.position.set(0, 0.4, 5.2);
    const g = grupo(fundir(fijo), grupo(fundir(mano)));
    const gira = g.children[1]; gira.position.copy(mano.position);
    gira.children[0].position.set(-mano.position.x, -mano.position.y, -mano.position.z);
    const sube = [c.inL1, c.inL2, c.inL3, c.inN], baja = [c.outL1, c.outL2, c.outL3, c.outN];
    return {
      grupo: g, medidas: [7.3, 8.6], alza: ALZA, zonas,
      bornes: bornes(...sube.map((n, i) => [n, [POLO4[i], 3.35, 4.6], ARRIBA]), ...baja.map((n, i) => [n, [POLO4[i], -3.35, 4.6], ABAJO])),
      animar: animarMano(c, gira), estado: () => (c.closed ? "" : "Abierto"),
    };
  }

  // Automático y diferencial domiciliarios: el modelo de su página, a escala del tablero de la casa
  const ESCALA_TDA = 0.68;
  function automaticoCasa(c, T, escala = ESCALA_TDA) {
    const { K, fundir } = T, { grupo } = K;
    const amp = /\d+/.exec(c.rating || "10")[0];
    const m = ModeloAutomatico.crear(K, { nombre: "Q1", calibre: "C" + amp });
    const gira = grupo(m.mango);
    const g = grupo(fundir(m.riel, m.costado, m.cuerpo, m.entrada, m.retorno), gira);
    g.scale.setScalar(escala);
    const e = escala;
    return {
      grupo: g, medidas: [1.9 * e, 8.6 * e], alza: ALZA * e,
      bornes: bornes([c.inNode || c.a, [0, 3.35 * e, 4.6 * e], ARRIBA], [c.outNode || c.b, [0, -3.35 * e, 4.6 * e], ABAJO]),
      animar: animarMano(c, m.mango), estado: () => (c.closed ? "" : "Abierto"),
    };
  }
  function diferencialCasa(c, T) {
    const { K, fundir } = T, { grupo } = K, e = ESCALA_TDA;
    const m = ModeloDiferencial.crear(K);
    const g = grupo(fundir(m.riel, m.costado, m.cuerpo, m.cabezas), grupo(m.mango), fundir(m.gT));
    g.scale.setScalar(e);
    return {
      grupo: g, medidas: [3.7 * e, 8.6 * e], alza: ALZA * e,
      bornes: bornes([c.inL, [-0.9 * e, 3.35 * e, 4.6 * e], ARRIBA], [c.inN, [0.9 * e, 3.35 * e, 4.6 * e], ARRIBA],
        [c.outL, [-0.9 * e, -3.35 * e, 4.6 * e], ABAJO], [c.outN, [0.9 * e, -3.35 * e, 4.6 * e], ABAJO]),
      zonas: [{ p: [1.12 * e, 0.4 * e, 6.2 * e], r: 0.45, texto: "Botón de prueba", al: () => { c.closed = false; } }],
      animar: animarMano(c, m.mango), estado: () => (c.closed ? "" : "Abierto"),
    };
  }

  /* ================= Fuerza y mando ================= */

  function contactor(c, T) {
    const { K, fundir, letrero } = T, { M, grupo, bloque, tornillo } = K;
    const m = ModeloContactor.crear(K, { nombre: apodo(c, "K1"), cuatro: c.tipo === "contactor4" });
    const y21 = 3.05, xAux = 2.95;
    m.base.remove(m.bornesBobina); // de frente no se ven: la bobina se lleva a un bloque lateral
    const mandoBobina = grupo(bloque(M.claro, [-3.6, -2.3], [-3.7, 3.7], [0.4, 6.2]), bloque(M.base, [-3.6, -2.3], [-2.2, 2.2], [6.2, 7.2]),
      tornillo(-xAux, y21, 6.25, 0.3), tornillo(-xAux, -y21, 6.25, 0.3),
      letrero("A1", 1, 0.5, -xAux, 1.75, 7.21, { color: CLARA }), letrero("A2", 1, 0.5, -xAux, -1.75, 7.21, { color: CLARA }), letrero("Bobina", 1.2, 0.5, -xAux, 0, 7.21, { color: CLARA }));
    // Bloque auxiliar lateral con el contacto NC 21-22
    const aux = grupo(bloque(M.claro, [2.3, 3.6], [-3.7, 3.7], [0.4, 6.2]), bloque(M.base, [2.3, 3.6], [-2.2, 2.2], [6.2, 7.2]),
      tornillo(xAux, y21, 6.25, 0.3), tornillo(xAux, -y21, 6.25, 0.3),
      letrero("21", 1, 0.5, xAux, 1.75, 7.21, { color: CLARA }), letrero("22", 1, 0.5, xAux, -1.75, 7.21, { color: CLARA }), letrero("NC", 1, 0.5, xAux, 0, 7.21, { color: CLARA }));
    const contactosNC = m.polo[0].clone();
    aux.add(bloque(contactosNC, [xAux - 0.2, xAux + 0.2], [-0.9, -0.6], [7.2, 7.24]));
    const fijo = fundir(m.riel, m.base, aux, mandoBobina), piezas = fundir(m.fijos), tapa = fundir(m.cuerpo, m.tapa);
    const porta = grupo(fundir(m.porta)), dentro = grupo(fundir(m.nucleo), fundir(m.bobina));
    const armadura = grupo(fundir(m.armadura)), puentes = grupo(fundir(m.puentes));
    dentro.add(armadura, puentes, m.gContacto, m.gRetorno);
    const g = grupo(fijo, piezas, tapa, porta, dentro);
    const est = { s: c.active ? 1 : 0 };
    return {
      grupo: g, medidas: [7.3, 8.9], alza: ALZA, tapas: [tapa], dentro: [dentro],
      bornes: bornes([c.a1, [-xAux, y21, 6.45], ARRIBA], [c.a2, [-xAux, -y21, 6.45], ABAJO],
        [c.l1, [-1.575, 3.05, 6.65], ARRIBA], [c.l2, [-0.525, 3.05, 6.65], ARRIBA], [c.l3, [0.525, 3.05, 6.65], ARRIBA],
        [c.t1, [-1.575, -3.05, 6.65], ABAJO], [c.t2, [-0.525, -3.05, 6.65], ABAJO], [c.t3, [0.525, -3.05, 6.65], ABAJO],
        [c.no13, [1.575, 3.05, 6.65], ARRIBA], [c.no14, [1.575, -3.05, 6.65], ABAJO],
        [c.nc21, [xAux, y21, 6.45], ARRIBA], [c.nc22, [xAux, -y21, 6.45], ABAJO]),
      animar(seguir) {
        seguir(est, "s", c.active ? 1 : 0, 26);
        const d = m.RECORRIDO * (1 - est.s), dp = Math.max(0, d - m.SOBRECARRERA);
        armadura.position.z = porta.position.z = d;
        puentes.position.z = m.gContacto.position.z = dp;
        m.resContacto.forEach((r) => { r.scale.z = (0.92 + d - dp) / 0.92; });
        m.resRetorno.forEach((r) => { r.scale.z = (3.9 + d) / 3.9; });
        const pares = [[c.l1, c.t1], [c.l2, c.t2], [c.l3, c.t3], [c.no13, c.no14]];
        m.polo.forEach((mt, i) => K.encender(mt, pares[i].some((n) => n.potentials.size > 0)));
      },
    };
  }

  function releTermico(c, T) {
    const { K, fundir } = T, { grupo } = K;
    const m = ModeloReleTermico.crear(K, { nombre: apodo(c, "F2") });
    const tapa = fundir(m.tapa), frente = fundir(m.frente), dentro = grupo(m.bimetales, fundir(m.gLeva), m.calefactores, m.corredera, m.giratorio, m.gMuelle);
    const porta = grupo(fundir(m.portaP));
    dentro.add(porta);
    const g = grupo(fundir(m.base, m.fijos, m.regleta), tapa, frente, dentro);
    const P = [-1.575, -0.525, 0.525], A = [-1.575, -0.525, 0.525, 1.575], est = { salto: c.tripped ? 1 : 0 };
    m.curvar(0);
    g.position.y = 0.3;
    return {
      grupo: grupo(g), medidas: [4.7, 7.8], tapas: [tapa, frente], dentro: [dentro],
      bornes: bornes(...[c.l1, c.l2, c.l3].map((n, i) => [n, [P[i], 4.0, 5.9], ARRIBA]), ...[c.t1, c.t2, c.t3].map((n, i) => [n, [P[i], -2.35, 5.2], ABAJO]),
        ...[c.nc95, c.nc96, c.no97, c.no98].map((n, i) => [n, [A[i], -1.06, 6.1], ABAJO])),
      zonas: [
        { p: [-1.55, 1.35, 6.9], r: 0.5, texto: "Probar el disparo", al: () => { if (c.disparar) c.disparar(true); else c.tripped = true; } },
        { p: [-1.55, 2.25, 7.0], r: 0.5, texto: "Reponer", al: () => { if (c.disparar) c.disparar(false); else c.tripped = false; } },
      ],
      soloZonas: true, estado: () => (c.tripped ? "Disparado" : ""),
      animar(seguir) {
        seguir(est, "salto", c.tripped ? 1 : 0, 26);
        porta.position.y = -m.SALTO * est.salto;
        m.muelle.scale.z = (0.57 - m.SALTO * est.salto) / 0.57;
        m.curvar(m.FLECHA * 0.9 * est.salto);
        m.bandera.color.set(est.salto > 0.5 ? "#E3CA75" : "#1c1c28");
        K.encender(m.fuerza, [c.l1, c.l2, c.l3].some((n) => n.potentials.size > 0));
        K.encender(m.nc, c.nc95.potentials.size > 0 && !c.tripped);
        K.encender(m.na, c.no97.potentials.size > 0 && c.tripped);
      },
    };
  }

  // El motor va en un soporte, con sus seis puntas llevadas a dos regletas como en un banco de pruebas
  function motor(c, T) {
    const { K, X, eje, fundir, letrero, borne } = T, { M, grupo, bloque, tubo, V } = K, e = 0.62;
    const m = ModeloMotor.crear(K, { nombre: apodo(c, "M1") });
    m.estrella.visible = m.triangulo.visible = false;
    const polea = grupo(eje(M.oro, 1.15, 4.35, 4.95), eje(X.negro, 0.95, 4.94, 4.97), bloque(M.carrete, [-0.12, 0.12], [0.2, 1.1], [4.95, 5.02]));
    const cuerpo = fundir(m.fijo, m.tapaB, m.escudoT, m.rodT, m.caperuza), tapa = fundir(m.escudoF, m.rodF), estator = m.estator;
    const rotor = grupo(fundir(m.rotor, polea));
    const maquina = grupo(cuerpo, tapa, estator, rotor);
    maquina.scale.setScalar(e);
    maquina.position.set(0, 0.35, 5.2 * e);
    const XS = [-1.5, 0, 1.5], ya = 4.1, yb = -3.95;
    const regletas = grupo(bloque(X.negro, [-2.3, 2.3], [ya - 0.75, ya + 0.5], [0, 0.6]), bloque(X.negro, [-2.3, 2.3], [yb - 0.5, yb + 0.75], [0, 0.6]),
      bloque(M.acero, [-2.2, 2.2], [-2.4, -2.08], [0, 4.7]));
    ["U1", "V1", "W1"].forEach((s, i) => regletas.add(...borne(XS[i], ya, 1), letrero(s, 0.9, 0.42, XS[i], ya - 0.62, 0.61, { color: CLARA }),
      tubo(X.negro, [V(XS[i], ya - 0.3, 0.8), V(XS[i] * 0.7, ya - 0.7, 1.7), V(XS[i] * 0.4, 3.0, 3.0)], 0.1)));
    ["U2", "V2", "W2"].forEach((s, i) => regletas.add(...borne(XS[i], yb, 1), letrero(s, 0.9, 0.42, XS[i], yb + 0.62, 0.61, { color: CLARA })));
    const est = { v: 0 };
    return {
      grupo: grupo(maquina, fundir(regletas)), medidas: [5.0, 9.1], tapas: [tapa],
      bornes: bornes(...[c.u1, c.v1, c.w1].map((n, i) => [n, [XS[i], ya, 1.15], ARRIBA]), ...[c.u2, c.v2, c.w2].map((n, i) => [n, [XS[i], yb, 1.15], ABAJO])),
      estado: () => (c.running ? (c.direction === 1 ? "Horario ↻" : "Antihorario ↺") : ""),
      animar(seguir, dt) {
        seguir(est, "v", c.direction * 7, 3);
        rotor.rotation.z -= est.v * dt; // positivo = horario visto de frente
        m.fases.forEach((f) => { f.emissiveIntensity = c.running ? 0.35 : 0; });
        return Math.abs(est.v) > 0.01;
      },
    };
  }

  // Botonera de 22 mm: pulsador, selector (sensores) o piloto
  function mando22(c, T) {
    const { K, X, eje, fundir, letrero, borne } = T, { M, grupo, bloque, placa } = K;
    const piloto = !("pressed" in c), selector = c.isToggle, nc = c.btnType === "NC";
    const caja = grupo(placa(M.claro, 3.7, 4.1, 0.25, 0, 2.2), eje(X.estano, 1.0, 2.2, 2.45, 0, -0.35), letrero(c.label, 3.4, 0.62, 0, 1.45, 2.21));
    const [n1, n2] = piloto ? [c.x1, c.x2] : [c.n1, c.n2];
    [[n1, -1], [n2, 1]].forEach(([n, x]) => caja.add(...borne(x, -2.5, 0.95), letrero(n.label, 0.8, 0.42, x, -1.75, 2.21)));
    const cabeza = grupo(); cabeza.position.set(0, -0.35, 0);
    const lente = K.mat(piloto ? "#CEB143" : nc ? "#ED4329" : "#3E9B4F", 0, 0.35, { emissive: piloto ? "#E3CA75" : nc ? "#ED4329" : "#3E9B4F", emissiveIntensity: 0 });
    if (selector) cabeza.add(eje(X.negro, 0.78, 2.4, 2.9), bloque(M.carrete, [-0.16, 0.16], [-0.7, 0.75], [2.9, 3.3]));
    else cabeza.add(eje(lente, 0.76, 2.4, piloto ? 3.0 : 3.1));
    const est = { p: 0 };
    return {
      grupo: grupo(fundir(caja), cabeza), medidas: [3.8, 5.2],
      bornes: bornes([n1, [-1, -2.5, 1.1], ABAJO], [n2, [1, -2.5, 1.1], ABAJO]),
      pulsador: !piloto && !selector, desplaza: [0, 0],
      animar(seguir) {
        if (piloto) { lente.emissiveIntensity = c.lit ? 1.6 : 0; return; }
        seguir(est, "p", c.pressed ? 1 : 0, 30);
        if (selector) cabeza.rotation.z = (0.7 - 1.4 * est.p);
        else { cabeza.position.z = -0.42 * est.p; lente.emissiveIntensity = 0.5 * est.p; }
      },
    };
  }

  function alimentacion(c, T) {
    const { K, fundir, letrero, borne } = T, { M, grupo, placa, tubo, V, mat } = K;
    const xs = [-3, -1, 1, 3], g = grupo(placa(M.base, 9, 2.9, 0.25, 0, 0.9), letrero("Red 380/220 V", 5.4, 0.7, 0, 0.75, 0.91, { color: CLARA }));
    [c.l1, c.l2, c.l3, c.n].forEach((n, i) => {
      g.add(...borne(xs[i], -0.75, 1.5), letrero(n.label, 0.9, 0.5, xs[i], 0.12, 0.92, { color: CLARA }),
        tubo(mat(["#6D78DB", "#262636", "#ED4329", "#EAEEF4"][i], 0, 0.5), [V(xs[i], 1.4, 0.5), V(xs[i], 2.2, 0.5), V(xs[i], 3.2, 0.5)], 0.2));
    });
    return { grupo: fundir(g), medidas: [9.2, 3.1], bornes: bornes(...[c.l1, c.l2, c.l3, c.n].map((n, i) => [n, [xs[i], -0.75, 1.7], ABAJO])) };
  }

  // Repartidor: barras de cobre escalonadas; las de arriba salen hacia arriba y las de abajo hacia abajo
  function barras(c, T) {
    const { K, X, fundir, letrero } = T, { grupo, placa, bloque, tornillo } = K, n = c.bars.length;
    const medio = c.initialW / PX / 2 - 0.4, alto = n * 1.05 + 0.9, g = grupo(placa(X.negro, medio * 2 + 0.6, alto, 0.2, 0, 0.35)), lista = [];
    const fases = n === 4 && !(typeof esContinua === "function" && esContinua()); // marca de color por fase, RIC N°02, 6.2.9
    const nombres = n === 4 ? ["N", "L1", "L2", "L3"] : c.bars.map((b) => b[0].label.replace(/ 1$/, "").replace(/.*\//, "").trim());
    c.bars.forEach((fila, i) => {
      const y = ((n - 1) / 2 - i) * 1.05, arriba = i < n / 2, orilla = i === 0 || i === n - 1, z = orilla ? 0.9 : 1.7;
      const mt = nombres[i] === "N" || (n !== 4 && i === 0) ? X.estano : X.cobre;
      g.add(bloque(mt, [-medio, medio], [y - 0.36, y + 0.36], [z - 0.25, z]),
        ...[-1, 1].map((s) => bloque(X.indigo, [s * (medio - 0.15) - 0.15, s * (medio - 0.15) + 0.15], [y - 0.4, y + 0.4], [0.3, z - 0.2])),
        ...(fases ? [-1, 1].map((s) => bloque(X[["blanco", "azul", "negro", "rojo"][i]], [s * (medio - 0.17) - 0.18, s * (medio - 0.17) + 0.18], [y - 0.38, y + 0.38], [z - 0.27, z + 0.03])) : []),
        letrero(nombres[i], 0.95, 0.5, -medio + 0.85, y, z + 0.01));
      fila.forEach((nodo) => {
        const x = nodo.initialDx / PX + (orilla ? 0 : 0.95) + 0.25;
        g.add(tornillo(x, y, z + 0.1, 0.28));
        lista.push([nodo, [x, y, z + 0.3], arriba ? ARRIBA : ABAJO]);
      });
    });
    return { grupo: fundir(g), medidas: [medio * 2 + 0.7, alto], bornes: bornes(...lista) };
  }

  /* ================= Equipos con frente propio ================= */

  // Caja genérica: bornes en el borde más cercano a su lugar en el plano
  function equipo(c, T, { fondo = 2.6, cuerpo = "base", dibujar } = {}) {
    const { K, fundir, letrero, borne } = T, { M, grupo, placa } = K;
    const w = c.initialW / PX, h = c.initialH / PX, W = w - 0.6, H = h - 2.2, lista = [];
    const tono = cuerpo === "claro" ? TINTA : CLARA;
    const g = grupo(placa(M[cuerpo], W, H, 0.3, 0, fondo));
    const hayAbajo = c.nodes.some((n) => n.initialDy > 0);
    c.nodes.forEach((n) => {
      const s = n.initialDy > 0 ? -1 : 1, x = n.initialDx / PX, y = s * (H / 2 + 0.5);
      g.add(...borne(x, y, 1), letrero(n.label.replace(/ \(.*/, ""), 1.35, 0.42, x, s * (H / 2 - 0.35), fondo + 0.01, { color: tono }));
      lista.push([n, [x, y, 1.15], s > 0 ? ARRIBA : ABAJO]);
    });
    g.add(letrero(c.label, Math.min(W - 0.6, 7), 0.62, 0, hayAbajo ? H / 2 - 1.15 : -H / 2 + 0.55, fondo + 0.01, { color: tono }));
    const extra = grupo();
    if (dibujar) dibujar({ g, extra, W, H, z: fondo });
    return { g, extra, final: { grupo: grupo(fundir(g), extra), medidas: [W + 0.1, H + 2], bornes: bornes(...lista) } };
  }

  function variador(c, T) {
    const { pantalla } = T;
    const p = pantalla(5, 1.7, 0, 0.4, 2.62);
    const { extra, final } = equipo(c, T);
    extra.add(p.o);
    return { ...final, animar() {
      // La rampa la hace el dibujo 2D; aquí no se dibuja, así que se avanza igual.
      if (c.frequency !== c.targetFreq) c.frequency = c.frequency < c.targetFreq ? Math.min(c.targetFreq, c.frequency + 0.5) : Math.max(c.targetFreq, c.frequency - 0.5);
      p.escribir([`${c.frequency.toFixed(1)} Hz`, c.running ? (c.direction === 1 ? "Adelante" : "Atrás") : "Detenido"], c.powered);
      return c.frequency !== c.targetFreq;
    } };
  }
  function plc(c, T) {
    const p = T.pantalla(5.2, 2, -0.6, 0, 2.62), { extra, final } = equipo(c, T, { cuerpo: "claro" });
    extra.add(p.o);
    return { ...final, texto: "Abrir el programa Ladder", animar() {
      p.escribir([c.powered ? "RUN" : "STOP", c.powered ? c.activeOutputs.slice(0, 3).map((q, i) => `Q${i + 1}${q ? "●" : "○"}`).join("  ") : "Sin tensión"], c.powered);
    } };
  }
  function temporizador(c, T) {
    const { K, eje, fundir, letrero, borne } = T, { M, grupo, placa, bloque } = K;
    const g = grupo(placa(M.base, 5.4, 5.2, 0.25, 0, 5), letrero(c.label, 4.8, 0.7, 0, 1.6, 5.01, { color: CLARA }), eje(M.carrete, 0.95, 5, 5.3, 0, -0.1), letrero(c.delayMs ? `${c.delayMs / 1000} s` : "Por ajustar", 2.4, 0.6, 0, -1.7, 5.01, { color: CLARA }));
    const lista = [[c.a1, -1.8, 1], [c.nc1, 0, 1], [c.no1, 1.8, 1], [c.a2, -1.8, -1], [c.nc2, 0, -1], [c.no2, 1.8, -1]];
    lista.forEach(([n, x, s]) => g.add(...borne(x, s * 3.15, 1.5), letrero(n.label, 1.2, 0.42, x, s * 2.3, 5.01, { color: CLARA })));
    const aguja = bloque(M.oro, [-0.07, 0.07], [0, 0.85], [5.3, 5.36]), giro = grupo(aguja); giro.position.y = -0.1;
    const est = { a: 0 };
    return {
      grupo: grupo(fundir(g), giro), medidas: [5.5, 7.4], bornes: bornes(...lista.map(([n, x, s]) => [n, [x, s * 3.15, 1.65], s > 0 ? ARRIBA : ABAJO])),
      estado: () => (c.contactsActive ? "Cumplido" : c.coilEnergized ? "Contando" : ""),
      animar(seguir, dt) {
        est.a = c.contactsActive ? 1 : c.coilEnergized ? Math.min(1, est.a + (dt * 1000) / c.delayMs) : 0;
        giro.rotation.z = -est.a * Math.PI * 1.7;
        return c.coilEnergized && !c.contactsActive;
      },
    };
  }
  function panelSolar(c, T) {
    const { K, X, fundir, borne, letrero } = T, { grupo, bloque, mat } = K;
    const celda = mat("#262f7a", 0.5, 0.25), g = grupo(bloque(X.estano, [-3.4, 3.4], [-2.1, 1.3], [0, 0.35]));
    for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) g.add(bloque(celda, [-3.25 + i * 1.09, -2.24 + i * 1.09], [-1.95 + j * 1.05, -0.98 + j * 1.05], [0.3, 0.4]));
    const lista = [[c.neg, -2], [c.pos, 2]];
    lista.forEach(([n, x]) => g.add(...borne(x, 1.95, 1), letrero(n.label, 0.6, 0.6, x + 0.85, 1.95, 0.05, { fondo: CLARA })));
    return { grupo: fundir(g), medidas: [6.9, 4.8], bornes: bornes(...lista.map(([n, x]) => [n, [x, 1.95, 1.15], ARRIBA])) };
  }
  // Lo demás: caja con su nombre y, si gira, una marca que lo muestra
  function otro(c, T) {
    const gira = "running" in c, { K, eje } = T;
    const { extra, final } = equipo(c, T, { cuerpo: gira ? "claro" : "base" });
    if (!gira) return final;
    const rueda = K.grupo(eje(T.X.negro, 0.95, 2.6, 2.9), K.bloque(K.M.oro, [-0.13, 0.13], [0, 0.85], [2.9, 3])), est = { v: 0 };
    rueda.position.y = 0.5; extra.add(rueda);
    return { ...final, estado: () => (c.running ? "En marcha" : ""), animar(seguir, dt) { seguir(est, "v", c.running ? 7 : 0, 3); rueda.rotation.z -= est.v * dt; return est.v > 0.01; } };
  }

  /* ================= Vivienda ================= */

  // Borne lateral: oreja aislante con tornillo y su letra
  function orejas(c, T, borde) {
    const { K, X, borne } = T, piezas = [], lista = [];
    c.nodes.forEach((n) => {
      const x = n.initialDx / PX, y = -n.initialDy / PX, vertical = Math.abs(x) < 0.5, s = Math.sign(vertical ? y : x);
      piezas.push(...borne(x, y, 1, n.type === "tierra" ? X.tierra : X.laton));
      if (!vertical) piezas.push(K.bloque(X.negro, s > 0 ? [borde - 0.1, x] : [x, 0.1 - borde], [y - 0.3, y + 0.3], [0, 0.5]));
      lista.push([n, [x, y, 1.15], vertical ? [0, s] : [s, 0]]);
    });
    return { piezas, lista };
  }
  const nombreBorne = (n) => ({ entrada: "L", salida: "1", "común": "C", fase: "F", neutro: "N", "sale F": "F", "sale N": "N" }[n.label] || n.label);

  // Placa de muro sobre caja sobrepuesta, con uno a tres módulos de tecla
  function placaMuro(c, T, { teclas, doble = false, escala, momentaneo = false }) {
    const { K, fundir, letrero } = T, { M, grupo, placa } = K, e = escala, n = teclas.length;
    const xs = teclas.map((_, i) => (i - (n - 1) / 2) * 2.45), Z = 3.15;
    const fondo = grupo(placa(M.base, 11.2, 6.9, 0.4, 0, Z - 0.05, [{ w: 10.6, h: 6.3 }]), placa(M.base, 11.2, 6.9, 0.4, 0, 0.25));
    const tapa = grupo(placa(M.claro, 11.8, 7.5, 0.6, Z, Z + 0.8, [{ w: 11.4, h: 7.1 }]),
      placa(M.claro, 11.8, 7.5, 0.6, Z + 0.72, Z + 0.95, xs.map((x) => ({ x, y: 0, w: 2.36, h: 4.56 }))),
      letrero(c.label, n === 3 ? 7 : 3.2, 0.85, n === 3 ? 0 : 3.9, n === 3 ? -3 : -2.6, Z + 0.96));
    const mods = teclas.map((t, i) => {
      const q = ModuloTecla.crear(K, { doble, bornes: { arriba: doble ? "A" : "1", comun: doble ? "C" : "L", abajo: "B" }, lado: t.lee() ? 1 : 0 });
      const g = grupo(fundir(q.modulo), q.fijos, q.gBalancin, q.gTecla);
      g.position.set(xs[i], 0, Z);
      return { q, g, t };
    });
    if (n > 1) mods.forEach(({ q, t }) => q.tecla.add(letrero(t.nombre, 0.7, 0.7, 0, -1.4, 0.76)));
    const aparato = grupo(fundir(fondo), fundir(tapa), ...mods.map((m) => m.g));
    aparato.scale.setScalar(e);
    const { piezas, lista } = orejas(c, T, 5.6 * e);
    c.nodes.forEach((nodo) => piezas.push(letrero(nombreBorne(nodo), 0.8, 0.5, nodo.initialDx / PX, -nodo.initialDy / PX + 0.78, 0.06, { fondo: CLARA })));
    const tapaGr = aparato.children[1];
    return {
      grupo: grupo(aparato, fundir(...piezas)), medidas: [Math.max(...c.nodes.map((q) => Math.abs(q.initialDx))) / 10 + 1.0, 7.5 * e + 0.1],
      bornes: bornes(...lista), tapas: [tapaGr, ...mods.map((m) => m.q.gTecla)], pulsador: momentaneo,
      zonas: n > 1 ? teclas.map((t, i) => ({ p: [xs[i] * e, 0, (Z + 1) * e], r: 1.15 * e, alto: 2.2 * e, texto: `Tecla ${t.nombre}`, al: t.cambia })) : [],
      soloZonas: n > 1,
      animar(seguir) {
        mods.forEach(({ q, t }) => {
          q.mover(seguir, t.lee() ? 1 : 0, 22);
          const vivo = t.vivo ? t.vivo() : [];
          K.encender(q.comun, Boolean(vivo[0])); K.encender(q.arriba, Boolean(vivo[1])); K.encender(q.abajo, Boolean(vivo[2]));
        });
      },
    };
  }

  const conTension = (n) => Boolean(circuitAnalysis.hot && circuitAnalysis.hot.has(n));
  const simple = (c) => ({ nombre: "", lee: () => c.closed, vivo: () => [conTension(c.a), conTension(c.b)] });

  // Ampolleta encendida o apagada: vidrio, halo y portalámparas
  function foco(c, T) {
    const { K, X, eje } = T, { M, malla, mat } = K;
    const vidrio = mat("#EAEEF4", 0, 0.25, { emissive: "#ffd76a", emissiveIntensity: 0, transparent: true, opacity: 0.8 });
    const bulbo = malla(new THREE.SphereGeometry(1.15, 32, 24), vidrio, 0, 0.25, 3.0);
    const halo = malla(new THREE.PlaneGeometry(7.5, 7.5), new THREE.ShaderMaterial({
      uniforms: { f: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: "varying vec2 v; void main(){ v = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 v; uniform float f; void main(){ float d = max(0.0, 1.0 - 2.0 * length(v)); gl_FragColor = vec4(1.0, 0.84, 0.42, f * d * d * 0.75); }",
    }), 0, 0.25, 3.2);
    halo.castShadow = halo.receiveShadow = false;
    const est = { on: 0 };
    return {
      luz: [bulbo, halo], base: [eje(M.claro, 2.0, 0, 0.6, 0, 0.25, 40), eje(M.carrete, 1.0, 0.6, 1.5, 0, 0.25), eje(X.estano, 0.72, 1.5, 2.1, 0, 0.25)],
      animar(seguir) { seguir(est, "on", c.on ? 1 : 0, 14); vidrio.emissiveIntensity = 1.5 * est.on; halo.material.uniforms.f.value = est.on; halo.visible = est.on > 0.01; },
    };
  }
  function ampolleta(c, T) {
    const { K, fundir, letrero } = T, { grupo } = K, f = foco(c, T);
    const { piezas, lista } = orejas(c, T, 2.4);
    c.nodes.forEach((n) => piezas.push(letrero(n.label[0], 0.8, 0.5, n.initialDx / PX, -n.initialDy / PX + 0.78, 0.06, { fondo: CLARA }))); // L al centro, N a la rosca
    const base = grupo(...f.base, letrero(c.label, 4, 0.75, 0, -2.45, 0.5, { fondo: CLARA }), ...piezas);
    return {
      grupo: grupo(fundir(base), ...f.luz), medidas: [8.6, 4.8], bornes: bornes(...lista),
      animar: f.animar,
    };
  }
  // Enchufe chileno de 10 A: tres alvéolos en línea, la tierra al medio
  function enchufe(c, T) {
    const { K, eje, fundir, letrero } = T, { M, grupo, placa } = K, e = 0.5;
    const huecos = [-1.9, 0, 1.9].map((x) => ({ x, y: 0.3, r: 0.42 }));
    const cara = grupo(placa(M.base, 9, 6.2, 0.4, 0, 2.2), placa(M.claro, 9.6, 6.8, 0.6, 2.2, 3.0, huecos), eje(M.hueco, 2.9, 2.2, 2.24, 0, 0.3), letrero(c.label, 7.6, 1.15, 0, -2.45, 3.01));
    cara.scale.setScalar(e);
    const { piezas, lista } = orejas(c, T, 2.3);
    c.nodes.forEach((n) => piezas.push(letrero(n.label, 0.8, 0.5, n.initialDx / PX + (n === c.earth ? 0.95 : 0), -n.initialDy / PX + (n === c.earth ? 0 : 0.78), 0.06, { fondo: CLARA })));
    const testigo = K.mat("#1c1c28", 0, 0.4, { emissive: "#92C21D", emissiveIntensity: 0 });
    return {
      grupo: grupo(fundir(cara, ...piezas), eje(testigo, 0.14, 1.4, 1.6, 1.9, 1.2)), medidas: [8.6, 5.3], bornes: bornes(...lista),
      animar() { testigo.emissiveIntensity = c.on ? 1.8 : 0; },
    };
  }
  function timbre(c, T) {
    const { K, X, eje, fundir, letrero } = T, { M, grupo, malla } = K;
    const campana = malla(new THREE.SphereGeometry(1.35, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), X.laton, 0, 0.3, 0.9);
    campana.rotation.x = Math.PI / 2;
    const martillo = grupo(eje(M.acero, 0.24, 1.1, 1.5, 0, 1.75), K.bloque(M.acero, [-0.05, 0.05], [0.2, 1.75], [1.2, 1.3])); martillo.position.x = 0;
    const { piezas, lista } = orejas(c, T, 2.3);
    const g = fundir(K.placa(M.claro, 4.6, 3.6, 0.3, 0, 0.8), letrero(c.label, 4, 0.6, 0, -1.45, 0.81), campana, ...piezas), palo = grupo(martillo);
    let t = 0;
    return { grupo: grupo(g, palo), medidas: [8.6, 3.9], bornes: bornes(...lista), estado: () => (c.on ? "Sonando" : ""),
      animar(seguir, dt) { t += dt; palo.rotation.z = c.on ? 0.12 * Math.sin(t * 60) : 0; return c.on; } };
  }
  function barraCasa(c, T) {
    const { K, X, fundir, letrero } = T, { grupo, bloque, tornillo } = K, neutro = c.type === "neutro", s = neutro ? 1 : -1;
    const g = grupo(bloque(X.negro, [-0.75, 0.75], [-2.7, 2.7], [0, 0.4]), bloque(neutro ? X.estano : X.cobre, [-0.35, 0.35], [-2.5, 2.5], [0.4, 0.9]),
      ...c.nodes.map((n) => tornillo(0, -n.initialDy / PX, 1.0, 0.28)), letrero(neutro ? "N" : "L", 0.6, 0.6, 0, 0.95, 0.91));
    return { grupo: fundir(g), medidas: [1.6, 5.5], bornes: bornes(...c.nodes.map((n) => [n, [0, -n.initialDy / PX, 1.2], s > 0 ? DER : IZQ])) };
  }
  // Bornes sueltos del tablero de la casa: la acometida y la barra de tierra
  function suelto(nodo, T) {
    const { K, X, fundir, letrero, borne } = T, tierra = nodo.type === "tierra";
    const g = K.grupo(...borne(0, 0, 1, tierra ? X.tierra : X.laton), letrero(nodo.label, 1.7, 0.5, 0, tierra ? -0.8 : 0.8, tierra ? 0.8 : 0.06, { fondo: CLARA }));
    return { grupo: fundir(g), medidas: [1.1, 1.1], bornes: bornes([nodo, [0, 0, 1.15], tierra ? ARRIBA : ABAJO]) };
  }

  /* ================= Solar domiciliario ================= */

  // Protección modular de dos o cuatro polos: termomagnético, diferencial, seccionador o portafusibles
  function modular(c, T) {
    const { K, X, fundir, letrero } = T, { M, grupo, bloque, tornillo, mat } = K, tipo = c.tipo, cuatro = /4$/.test(tipo), xs = cuatro ? POLO4 : /3$|freno/.test(tipo) ? [-1.8, 0, 1.8] : /1$/.test(tipo) ? [0] : [-0.9, 0.9], ancho = xs.length * 1.8;
    const sube = c.nodes.filter((n) => n.initialDy < 0), baja = c.nodes.filter((n) => n.initialDy > 0), dif = tipo.startsWith("id");
    const dice = { tm2: `C${c.o.a} 2P`, tm3: `C${c.o.a} 3P`, freno: "Freno", tm4: `C${c.o.a} 4P`, id2: `${c.o.ma} mA tipo A`, id4: `${c.o.ma} mA tipo A`, seccionador: "600 V CC", fusibles: "gPV" }[c.dice ? "" : tipo] || c.dice;
    const q = CajaRiel.crear(K, { ancho, polos: xs, largoRiel: ancho + 1 }), fijo = grupo(q.riel, q.costado, q.cuerpo, letrero(tipo === "fusibles" && !/gPV/.test(c.label) ? "Fusible CC" : dice, ancho - 0.4, 0.6, 0, -1.55, 6.01));
    xs.forEach((x, i) => fijo.add(tornillo(x, 3.35, 4.42, 0.3), tornillo(x, -3.35, 4.42, 0.3), letrero(sube[i].label, 0.9, 0.5, x, 2.62, 4.42), letrero(baja[i].label, 0.9, 0.5, x, -2.62, 4.42)));
    fijo.add(bloque(M.hueco, [0.4 - ancho / 2, ancho / 2 - 0.4], [-0.8, 1.6], [4.5, 4.55]));
    const zonas = []; if (dif) { const bx = ancho / 2 - 0.55; fijo.add(bloque(M.carrete, [bx - 0.32, bx + 0.32], [0.08, 0.72], [5.9, 6.25]), letrero("T", 0.5, 0.5, bx, 0.4, 6.26)); zonas.push({ p: [bx, 0.4, 6.25], r: 0.5, texto: "Botón de prueba", al: () => { c.closed = false; } }); }
    // El portafusibles bascula el cajón completo; los demás, una palanca
    const eje0 = dif ? [cuatro ? 0 : -0.5] : xs, mano = tipo.startsWith("fusibles") ? grupo(...xs.flatMap((x) => [bloque(X.negro, [x - 0.6, x + 0.6], [-0.7, 1.1], [0.2, 1.25]), bloque(mat("#CEB143", 0, 0.5), [x - 0.35, x + 0.35], [0.55, 0.85], [1.25, 1.35])])) : palanca(T, eje0);
    const gira = grupo(fundir(mano)); gira.position.set(0, 0.4, 5.2);
    return { grupo: grupo(fundir(fijo), gira), medidas: [ancho + 0.1, 8.6], alza: ALZA, zonas, bornes: bornes(...sube.map((n, i) => [n, [xs[i], 3.35, 4.6], ARRIBA]), ...baja.map((n, i) => [n, [xs[i], -3.35, 4.6], ABAJO])), animar: animarMano(c, gira), estado: () => (c.closed ? "" : tipo === "freno" ? "Frenada" : "Abierto") };
  }
  function descargador(c, T) {
    const { K, fundir, letrero } = T, { M, grupo, bloque, tornillo, mat } = K, tres = c.tipo === "dps3", xs = tres ? [-1.8, 0, 1.8] : [-0.9, 0.9], ancho = xs.length * 1.8, vivos = tres ? [c.n.U, c.n.V, c.n.W] : [c.n.p, c.n.n], q = CajaRiel.crear(K, { ancho, polos: xs, largoRiel: ancho + 1 }), g = grupo(q.riel, q.costado, q.cuerpo, letrero("DPS tipo 2", 3.1, 0.6, 0, -1.55, 6.01), tornillo(0, -3.35, 4.42, 0.3), letrero("PE", 0.9, 0.5, 0, -2.62, 4.42));
    vivos.forEach((n, i) => g.add(tornillo(xs[i], 3.35, 4.42, 0.3), letrero(n.label, 0.9, 0.5, xs[i], 2.62, 4.42), bloque(M.base, [xs[i] - 0.7, xs[i] + 0.7], [-0.9, 1.7], [4.5, 6.4]), bloque(mat("#92C21D", 0, 0.5), [xs[i] - 0.25, xs[i] + 0.25], [0.7, 1.2], [6.4, 6.45])));
    return { grupo: fundir(g), medidas: [ancho + 0.1, 8.6], alza: ALZA, bornes: bornes(...vivos.map((n, i) => [n, [xs[i], 3.35, 4.6], ARRIBA]), [c.n.pe, [0, -3.35, 4.6], ABAJO]) };
  }
  function moduloFV(c, T) {
    const { K, X, fundir, borne, letrero } = T, { grupo, bloque, mat } = K, W = 4.1, celda = mat("#262f7a", 0.5, 0.25), g = grupo(bloque(X.estano, [-W, W], [-2.75, 1.45], [0, 0.4]), bloque(celda, [0.14 - W, W - 0.14], [-2.6, 1.3], [0.35, 0.44])), hilo = K.M.claro, y = 2.15;
    for (let i = 1; i < 12; i++) g.add(bloque(hilo, [(i * 2 * (W - 0.14)) / 12 - W + 0.12, (i * 2 * (W - 0.14)) / 12 - W + 0.16], [-2.6, 1.3], [0.44, 0.45])); for (let j = 1; j < 6; j++) g.add(bloque(hilo, [0.14 - W, W - 0.14], [(j * 3.9) / 6 - 2.62, (j * 3.9) / 6 - 2.58], [0.44, 0.45]));
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(...borne(x, y, 1, n.papel === "PE" ? X.tierra : X.laton), letrero(n.label, 0.62, 0.62, x + 0.85, y, 0.05, { fondo: CLARA })); return [n, [x, y, 1.15], ARRIBA]; });
    g.add(letrero(c.tipo === "panel" ? "550 W" : "180 W", 1.8, 0.55, W - 1.1, -2.25, 0.47, { fondo: CLARA }));
    return { grupo: fundir(g), medidas: [W * 2 + 0.1, 5.6], bornes: bornes(...lista) };
  }
  // Inversores, regulador, medidor y conmutador: caja con pantalla
  function conPantalla(c, T) {
    const W = c.initialW / PX - 0.6, H = c.initialH / PX - 2.2, alto = Math.min(2.2, H - 2.6), dosLineas = alto > 1.4, p = T.pantalla(Math.min(6, W - 0.8), Math.max(0.9, alto), 0, c.nodes.some((n) => n.initialDy > 0) ? -0.35 : 0.3, 2.62), { extra, final } = equipo(c, T, { cuerpo: "claro" }); extra.add(p.o);
    const lee = () => {
      const e = c.est, cc = (e.pv || []).filter((q) => q.ok), v = cc.map((q) => Math.round(q.t)).join(" / ");
      if (circuitAnalysis.faltas.length) return ["Falla", "Revisa el cableado", true];
      if (c.tipo === "medidor") return [c.n.iL.dueno && circuitAnalysis.vivos.size ? "0 W a la red" : "Sin tensión", "Inyección cero", circuitAnalysis.vivos.size > 0];
      if (c.tipo === "conmutador") return [["0", "1 Red", c.o.otra ? "2 Viento" : "2 Sol"][c.q.pos], "Toca para girar", c.q.pos > 0];
      if (c.tipo === "rect") return [e.marcha ? `${c.o.v} V CC` : !e.gen ? "Faltan fases" : "Falta la descarga", e.marcha ? "Rectificando" : "", e.marcha];
      if (c.tipo === "ctrl" || c.tipo === "ctrlhib") return [e.marcha ? "Cargando" : !e.gen ? "Faltan fases" : !e.desc ? "Falta la descarga" : "Sin batería", e.bat && e.bat.ok ? `${Math.round(e.bat.t)} V` : "", e.marcha];
      if (c.tipo === "aislado") return [e.marcha ? "220 V" : "Sin batería", e.marcha ? "50 Hz" : "", e.marcha];
      if (c.tipo === "regulador") return [e.marcha ? "Cargando" : e.bat && e.bat.ok ? "Espera el sol" : "Sin batería", v ? `${v} V` : "", e.marcha];
      if (c.tipo === "hibrido") return [e.red ? "En la red" : e.respaldo ? "Respaldo" : "Detenido", v ? `${v} V CC` : e.bat && e.bat.ok ? "Batería" : "", e.respaldo];
      return [e.marcha ? "Generando" : e.sol ? "Espera la red" : "Sin energía", v ? `${v} V CC` : "", e.marcha];
    };
    return { ...final, animar() { const [a, b, viva] = lee(); p.escribir(dosLineas ? [a, b] : [a], Boolean(viva)); } };
  }
  function bateriaCC(c, T) {
    const { K, X, fundir, borne, letrero } = T, { grupo, placa, bloque } = K, g = grupo(placa(X.negro, 6.6, 4, 0.3, 0, 3), placa(K.M.claro, 5.8, 1.9, 0.2, 3, 3.05), letrero(c.label, 5.4, 0.75, 0, 0.25, 3.06), letrero(c.o.v > 40 ? "Litio" : "Ciclo profundo", 4, 0.55, 0, -0.5, 3.06));
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX, rojo = n.papel === "pos"; g.add(...borne(x, 2.6, 1.6), bloque(rojo ? X.rojo : X.indigo, [x - 0.5, x + 0.5], [1.55, 1.95], [2.9, 3.2]), letrero(n.label, 0.62, 0.62, x + 0.95, 2.6, 0.05, { fondo: CLARA })); return [n, [x, 2.6, 1.75], ARRIBA]; });
    return { grupo: fundir(g), medidas: [6.8, 6.2], bornes: bornes(...lista) };
  }
  // Dos barras: la de arriba saca sus cables hacia arriba, y la de abajo, hacia abajo
  function dosBarras(c, T) {
    const { K, X, fundir, letrero } = T, { grupo, placa, bloque, tornillo } = K, medio = 5.2, cc = c.tipo === "repartidor", g = grupo(placa(X.negro, 11.2, 4.4, 0.2, 0, 0.35), letrero(c.label, 5, 0.55, 0, 0, 0.36, { color: CLARA }));
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX, s = n.initialDy < 0 ? 1 : -1; g.add(tornillo(x, s * 1.3, 1, 0.28)); return [n, [x, s * 1.3, 1.2], [0, s]]; });
    [1, -1].forEach((s) => g.add(bloque(s > 0 ? X.cobre : X.estano, [-medio, medio], [s * 1.3 - 0.4, s * 1.3 + 0.4], [0.65, 0.9]), letrero(cc ? (s > 0 ? "+" : "−") : s > 0 ? "L" : "N", 0.7, 0.6, -medio + 0.4, s * 1.3, 0.91)));
    return { grupo: fundir(g), medidas: [11.3, 4.6], bornes: bornes(...lista) };
  }
  function empalme(c, T) {
    const { K, X, fundir, letrero, borne, eje } = T, { grupo, placa, mat } = K, W = c.initialW / PX - 0.3, g = grupo(placa(K.M.base, W, 4.8, 0.25, 0, 1.4), letrero(c.label, W - 0.8, 0.75, 0, 1.6, 1.41, { color: CLARA }), letrero(c.tipo.startsWith("red3") ? "380/220 V" : "220 V", 3, 0.6, 0, 0.75, 1.41, { color: CLARA })), piloto = mat("#1c1c28", 0, 0.4, { emissive: "#92C21D", emissiveIntensity: 0 });
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(...borne(x, -1.6, 2), letrero(n.label, 0.9, 0.5, x, -0.75, 1.41, { color: CLARA })); return [n, [x, -1.6, 2.2], ABAJO]; }); void X;
    return { grupo: grupo(fundir(g), eje(piloto, 0.24, 1.3, 1.6, W / 2 - 0.6, 0.75)), medidas: [W + 0.1, 5], bornes: bornes(...lista), animar() { piloto.emissiveIntensity = c.closed ? 1.8 : 0; }, estado: () => (c.closed ? "" : "Red cortada") };
  }
  function barraTierra(c, T) {
    const { K, X, fundir, letrero } = T, { grupo, bloque, tornillo } = K, m = c.initialW / PX / 2 - 0.1, g = grupo(bloque(X.indigo, [-m, -m + 0.5], [-0.5, 0.5], [0, 0.6]), bloque(X.indigo, [m - 0.5, m], [-0.5, 0.5], [0, 0.6]), bloque(X.cobre, [-m, m], [-0.4, 0.4], [0.6, 0.9]), letrero(c.label, Math.min(4, m * 2), 0.5, 0, -0.85, 0.06, { fondo: CLARA }));
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(tornillo(x, 0, 1, 0.28)); return [n, [x, 0, 1.2], ARRIBA]; });
    return { grupo: fundir(g), medidas: [m * 2 + 0.1, 2.3], bornes: bornes(...lista) };
  }
  // Cargas: ampolleta, enchufe y cargador, con los bornes arriba
  function carga(c, T) {
    const { K, X, eje, fundir, letrero, borne } = T, { M, grupo, placa, bloque, mat } = K, y = c.initialH / PX / 2 - 0.6, g = grupo(), extra = grupo();
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(...borne(x, y, 1, n.papel === "PE" ? X.tierra : X.laton), letrero(n.label, 1, 0.45, x, y - 0.78, 0.06, { fondo: CLARA })); return [n, [x, y, 1.15], ARRIBA]; });
    let animar; g.add(letrero(c.label, 4.8, 0.62, 0, -c.initialH / PX / 2 + 0.35, 0.06, { fondo: CLARA }));
    if (c.tipo.startsWith("luz")) { const f = foco(c, T), b = grupo(...f.base), l = grupo(...f.luz); [b, l].forEach((o) => { o.position.y = -0.35; o.scale.setScalar(0.82); }); g.add(b); extra.add(l); animar = f.animar; }
    else {
      const testigo = mat("#1c1c28", 0, 0.4, { emissive: "#92C21D", emissiveIntensity: 0 }); animar = () => { testigo.emissiveIntensity = c.on ? 1.8 : 0; };
      if (c.tipo === "enchufe") { g.add(...[placa(M.base, 4.5, 2.7, 0.2, 0, 1.1), placa(M.claro, 4.8, 3, 0.3, 1.1, 1.5, [-0.95, 0, 0.95].map((x) => ({ x, y: 0, r: 0.21 })))].map((o) => { o.position.y -= 0.5; return o; })); extra.add(eje(testigo, 0.14, 1.4, 1.62, 1.95, 0.55)); }
      else if (c.tipo === "bomba") {
        g.add(...[bloque(M.base, [-2.6, 2.6], [-1.9, -1.5], [0, 2.6]), eje(X.indigo, 1.5, 0, 2.4, -0.6, 0, 40), eje(X.estano, 1.5, 2.4, 2.6, -0.6, 0, 40), bloque(X.indigo, [0.6, 2.6], [-0.5, 0.5], [0.8, 1.8]), eje(M.hueco, 0.42, 1.8, 1.85, 2, 0)].map((o) => { o.position.y -= 0.6; return o; }));
        const aspas = grupo(...[0, 60, 120].map((a) => { const b = bloque(X.laton, [-1.15, 1.15], [-0.14, 0.14], [2.6, 2.75]); b.rotation.z = (a * Math.PI) / 180; return b; })), giro = { v: 0 }; aspas.position.set(-0.6, -0.6, 0); extra.add(aspas);
        animar = (seguir, dt) => { seguir(giro, "v", c.on ? 9 : 0, 3); aspas.rotation.z -= giro.v * dt; return giro.v > 0.01; };
      } else if (["equipo", "clima", "equipo3"].includes(c.tipo)) {
        g.add(...[placa(M.claro, 5.4, 3.4, 0.4, 0, 1.8), letrero(c.potencia, 2.4, 0.7, c.tipo === "clima" ? 1.2 : 0, -0.9, 1.81)].map((o) => { o.position.y -= 0.5; return o; })); extra.add(eje(testigo, 0.14, 1.8, 2, 2.2, 0.6));
        if (c.tipo === "clima") { g.add(eje(M.hueco, 1.2, 1.8, 1.84, -1.2, -0.5, 40)); const aspas = grupo(...[0, 60, 120].map((v) => { const b = bloque(X.estano, [-1.05, 1.05], [-0.16, 0.16], [1.86, 1.96]); b.rotation.z = (v * Math.PI) / 180; return b; })), giro = { v: 0 }; aspas.position.set(-1.2, -0.5, 0); extra.add(aspas); animar = (seguir, dt) => { testigo.emissiveIntensity = c.on ? 1.8 : 0; seguir(giro, "v", c.on ? 9 : 0, 3); aspas.rotation.z -= giro.v * dt; return giro.v > 0.01; }; }
      } else { g.add(...[placa(M.claro, 5.4, 3.7, 0.7, 0, 2.2), bloque(M.base, [-1.5, 1.5], [-0.9, 0.1], [2.2, 2.3]), letrero("7,4 kW", 2.6, 0.7, 0, -0.4, 2.31, { color: CLARA }), eje(X.negro, 0.55, 2.2, 3, 0, -1.25)].map((o) => { o.position.y -= 0.6; return o; })); extra.add(eje(testigo, 0.2, 2.1, 2.35, 0, 0.6)); }
    }
    return { grupo: grupo(fundir(g), extra), medidas: [Math.max(5.6, c.initialW / PX), c.initialH / PX - 0.1], bornes: bornes(...lista), animar };
  }
  /* ================= Eólica domiciliaria ================= */

  // Rotor de tres palas sobre su torre. Gira si algún equipo toma su energía; suelto, se embala; con el freno, se detiene
  function aerogenerador(c, T) {
    const { K, X, eje, fundir, letrero, borne } = T, { M, grupo, placa, bloque, malla } = K, cy = 1.35, L = 3.5, yb = -c.initialH / PX / 2 + 0.75, g = grupo(bloque(X.estano, [-0.32, 0.32], [yb + 2.25, cy], [0.1, 1.2]), placa(M.base, 7.4, 1.5, 0.2, 0, 0.5), eje(X.estano, 0.75, 0.6, 2.2, 0, cy));
    g.children[1].position.y = yb + 1.55; g.add(letrero(c.label, 7, 0.6, 0, yb + 1.95, 0.52, { color: CLARA }));
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(...borne(x, yb, 1, n.papel === "PE" ? X.tierra : X.laton), letrero(n.label, 0.9, 0.45, x, yb + 1.2, 0.52, { color: CLARA })); return [n, [x, yb, 1.15], ABAJO]; });
    const pala = () => { const s = new THREE.Shape(); s.moveTo(-0.16, 0); s.quadraticCurveTo(-0.62, L * 0.28, -0.1, L); s.lineTo(0.1, L); s.lineTo(0.2, 0); return malla(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), M.claro, 0, 0, 2.35); };
    const rotor = grupo(...[0, 120, 240].map((a) => { const p = grupo(pala()); p.rotation.z = (a * Math.PI) / 180; return p; }), eje(X.laton, 0.5, 2.2, 2.8)), giro = grupo(fundir(rotor)), est = { v: 0 }; giro.position.y = cy; giro.rotation.z = 0.35;
    const suelta = () => c.est.suelta && !circuitAnalysis.faltas.length;
    return { grupo: grupo(fundir(g), giro), medidas: [c.initialW / PX - 0.6, c.initialH / PX - 0.1], bornes: bornes(...lista), estado: () => (c.est.frenada ? "Frenada" : suelta() && circuitAnalysis.revision.some((q) => q.d === "Abierto") ? "Sin carga: se embala" : ""),
      animar(seguir, dt) { seguir(est, "v", c.on ? 2.6 : suelta() ? 7 : 0, 1.6); giro.rotation.z -= est.v * dt; return est.v > 0.01; } };
  }
  function resistencia(c, T) {
    const { K, X, eje, fundir, letrero, borne } = T, { M, grupo, bloque, mat } = K, y = c.initialH / PX / 2 - 0.6, ascua = mat("#5b3a34", 0.2, 0.6), g = grupo(bloque(M.base, [-2.8, 2.8], [-1.5, 0.9], [0, 0.4]), bloque(X.negro, [-2.8, -2.5], [-1.2, 0.6], [0.4, 2]), bloque(X.negro, [2.5, 2.8], [-1.2, 0.6], [0.4, 2]), letrero(c.label, 5, 0.6, 0, -2.3, 0.06, { fondo: CLARA }));
    for (let i = 0; i < 9; i++) g.add(bloque(ascua, [-2.3 + i * 0.52, -2.02 + i * 0.52], [-1.05, 0.45], [0.8, 1.8])); void eje;
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(...borne(x, y, 1), letrero(n.label, 0.8, 0.45, x + (x < 0 ? -0.95 : 0.95), y, 0.06, { fondo: CLARA })); return [n, [x, y, 1.15], ARRIBA]; });
    return { grupo: fundir(g), medidas: [5.9, c.initialH / PX - 0.1], bornes: bornes(...lista) };
  }
  const SOLAR = {
    panel: moduloFV, panel12: moduloFV, seccionador: modular, fusibles: modular, tm2: modular, id2: modular, tm4: modular, id4: modular, dpscc: descargador, repartidor: dosBarras, tablero: dosBarras,
    inversor: conPantalla, inversor3: conPantalla, hibrido: conPantalla, micro: conPantalla, aislado: conPantalla, regulador: conPantalla, medidor: conPantalla, conmutador: conPantalla,
    aero: aerogenerador, aerocc: aerogenerador, freno: modular, tm3: modular, dps3: descargador, rect: conPantalla, ctrl: conPantalla, ctrlhib: conPantalla, resistencia, bomba: carga,
    bateria: bateriaCC, red: empalme, red3: empalme, tierra: barraTierra, luz: carga, luzcc: carga, enchufe: carga, auto: carga,
  };

  // Electrodo de la obra: tres barras en el terreno y su camarilla
  function electrodo(c, T) {
    const { K, X, eje, fundir, letrero, borne } = T, { M, grupo, placa, bloque, mat } = K, y = c.initialH / PX / 2 - 0.6, g = grupo(bloque(mat("#6b5344", 0, 0.9), [-3.3, 3.3], [-2.3, 0.7], [0, 0.5]), bloque(X.cobre, [-2.4, 2.4], [0.2, 0.4], [0.6, 0.8]), letrero(c.label, 4.8, 0.62, 0, -c.initialH / PX / 2 + 0.35, 0.06, { fondo: CLARA }));
    [-2.2, 0, 2.2].forEach((x) => g.add(bloque(X.cobre, [x - 0.14, x + 0.14], [-2, 0.45], [0.5, 0.85]))); void M; void placa; void eje;
    const lista = c.nodes.map((n) => { const x = n.initialDx / PX; g.add(...borne(x, y, 1, n.papel === "PE" ? X.tierra : X.laton), letrero(n.label, 1, 0.45, x, y - 0.78, 0.06, { fondo: CLARA })); return [n, [x, y, 1.15], ARRIBA]; });
    return { grupo: fundir(g), medidas: [6.8, c.initialH / PX - 0.1], bornes: bornes(...lista) };
  }
  // Barras de fase 1, 2 y 3 y neutro, de arriba abajo, con su marca de color (RIC N°02, 6.2.9)
  function barrasObra(c, T) {
    const { K, X, fundir, letrero } = T, { grupo, placa, bloque, tornillo } = K, m = c.initialW / PX / 2 - 0.35, g = grupo(placa(X.negro, m * 2 + 0.6, 6.4, 0.2, 0, 0.3), letrero(c.label, 5, 0.5, 0, -1.02, 0.31, { color: CLARA })), alto = { L1: 2.35, L2: 1.25, L3: 0.15, N: -2.35 }, fondo = { L1: 0.9, L2: 1.3, L3: 1.7, N: 0.9 }, tono = { L1: "azul", L2: "negro", L3: "rojo", N: "blanco" };
    Object.keys(alto).forEach((k) => { const y = alto[k], z = fondo[k]; g.add(bloque(k === "N" ? X.estano : X.cobre, [-m, m], [y - 0.36, y + 0.36], [z - 0.25, z]), ...[-1, 1].flatMap((s) => [bloque(X.indigo, [s * (m - 0.15) - 0.15, s * (m - 0.15) + 0.15], [y - 0.4, y + 0.4], [0.25, z - 0.2]), bloque(X[tono[k]], [s * (m - 0.17) - 0.18, s * (m - 0.17) + 0.18], [y - 0.38, y + 0.38], [z - 0.27, z + 0.03])])); });
    const lista = c.nodes.map((n) => { const k = n.papel, x = n.initialDx / PX, y = alto[k], z = fondo[k]; g.add(tornillo(x, y, z + 0.1, 0.28)); return [n, [x, y, z + 0.3], k === "N" ? ABAJO : ARRIBA]; });
    return { grupo: fundir(g), medidas: [m * 2 + 0.7, 6.5], bornes: bornes(...lista) };
  }
  // Obra en ejecución: los mismos cuerpos, con lo elegido o lo ocurrido bajo cada aparato
  // En una obra el motor lleva además su borne de tierra
  function motorObra(c, T) {
    const { K, X, fundir, letrero, borne } = T, { grupo, bloque } = K, r = motor(c, T), x = 3.15, y = 4.1; r.grupo.add(fundir(grupo(bloque(X.negro, [2.45, 3.85], [y - 0.75, y + 0.5], [0, 0.6]), ...borne(x, y, 1, X.tierra), letrero("PE", 0.9, 0.42, x, y - 0.62, 0.61, { color: CLARA }))));
    return { ...r, medidas: [7.7, 9.1], bornes: [...r.bornes, ...bornes([c.pe, [x, y, 1.15], ARRIBA])] };
  }
  const relojObra = (c, T) => { const r = temporizador(c, T); return { ...r, estado: () => c.dicho || r.estado() }; };
  // Panel del vigilante de aislamiento: verde sano, amarilla con falla
  function panelIT(c, T) { const { eje } = T, { mat } = T.K, { extra, final } = equipo(c, T), luz = (color) => mat("#1c1c28", 0, 0.4, { emissive: color, emissiveIntensity: 0 }), v = luz("#92C21D"), a = luz("#E3CA75"); extra.add(eje(v, 0.42, 2.6, 2.9, -0.9, 0.1), eje(a, 0.42, 2.6, 2.9, 0.9, 0.1)); return { ...final, animar() { v.emissiveIntensity = c.verde ? 1.8 : 0; a.emissiveIntensity = c.amarilla ? 1.8 : 0; } }; }
  const focoObra = (c, T) => { const r = c.tipo; c.tipo = "luz"; const q = carga(c, T); c.tipo = r; return q; };
  const enchufeObra = (c, T) => { const r = c.tipo; c.tipo = "enchufe"; const q = carga(c, T); c.tipo = r; return q; };
  const caja3 = (c, T) => { const { extra, final } = equipo(c, T); if (c.potencia) extra.add(T.letrero(c.potencia, 3, 0.8, 0, -0.5, 2.62, { color: CLARA })); return final; };
  const OBRA = { ...SOLAR, origen: caja3, destino: caja3, contactor4: contactor, generador: caja3, control: caja3, barraE: caja3, ups: caja3, grupo2: caja3, trafo: caja3, vigilante: caja3, alarma: panelIT, toma: enchufeObra, tomaIT: enchufeObra, masa: caja3, save: caja3, equi: barraTierra, corteIT: modular, llave1: modular, puerta1: modular, controlador: caja3, maquina: caja3, foco: focoObra, tm1: modular, sec4: modular, electrodo, equipo: carga, clima: carga, equipo3: carga, barras: barrasObra, red3s: SOLAR.red3, contactor, rele: releTermico, temporizador: relojObra, pulsador: mando22, piloto: mando22, motor: motorObra, variador };

  const FABRICA = {
    EquipoObra: (c, T) => { const q = (OBRA[c.tipo] || carga)(c, T), dicho = q.estado; return { ...q, estado: () => c.aviso || (dicho && c.dinamico ? dicho() : "") }; },
    EquipoSolar: (c, T) => SOLAR[c.tipo](c, T),
    Contactor: contactor, ReleTermico: releTermico, Motor3Phase: motor, Pushbutton: mando22, LamparaPiloto: mando22,
    Source3Phase: alimentacion, BarraTetrapolar: barras, BarraBipolar: barras, VFD: variador, PLCLogo: plc, Timer: temporizador, PanelSolar: panelSolar,
    TermomagneticoIndustrial: (c, T) => industrial4P(c, T, { diferencial: false }),
    DisyuntorDiferencialIndustrial: (c, T) => industrial4P(c, T, { diferencial: true }),
    Switch: (c, T) => placaMuro(c, T, { teclas: [simple(c)], escala: 0.52 }),
    Push: (c, T) => placaMuro(c, T, { teclas: [simple(c)], escala: 0.52, momentaneo: true }),
    Commutator: (c, T) => placaMuro(c, T, { teclas: [{ lee: () => c.selected === "a", vivo: () => [conTension(c.common), conTension(c.a), conTension(c.b)] }], doble: true, escala: 0.62 }),
    Crossover: (c, T) => placaMuro(c, T, { teclas: [{ lee: () => c.straight }], doble: true, escala: 0.62 }),
    Bipolar: (c, T) => placaMuro(c, T, { teclas: [{ lee: () => c.closed, vivo: () => [conTension(c.fi), conTension(c.fo)] }], escala: 0.66 }),
    Gang: (c, T) => placaMuro(c, T, { escala: 0.66, teclas: c.keyList.map((k) => ({ nombre: k.name, lee: () => k.closed, cambia: () => { k.closed = !k.closed; }, vivo: () => [conTension(c.common), conTension(k.node)] })) }),
    Breaker: (c, T) => automaticoCasa(c, T, 0.68),
    BoardBreaker: automaticoCasa, BoardDifferential: diferencialCasa, DistributionBus: barraCasa,
    Load: (c, T) => (c.kind === "lamp" ? ampolleta : c.kind === "socket" ? enchufe : timbre)(c, T),
  };

  const construir = (c, taller) => (FABRICA[c.constructor.name] || otro)(c, taller);

  // Otras páginas agregan aquí sus aparatos, con las mismas herramientas
  const sumar = (mas) => { Object.assign(OBRA, mas({ PX, bornes, ARRIBA, ABAJO, TINTA, CLARA, modular })); };

  return { PX, crearTaller, construir, suelto, sumar };
})();
