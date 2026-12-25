/* Tablero 3D de los simuladores: el mismo circuito del plano 2D, con los aparatos reales y cables que se tienden
   de borne a borne. Trabaja sobre las variables de sketch.js o industrial.js (nodes, wires, components, activeLevel):
   aquí no hay lógica eléctrica, solo se lee el estado y se avisa lo que hizo la persona. */
const Tablero3D = (() => {
  "use strict";

  const { clamp, mix } = Visor3D;
  const { PX } = Aparatos3D;
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  const tactil = matchMedia("(pointer: coarse)");
  const INDUSTRIAL = typeof Motor3Phase !== "undefined", SOLAR = typeof CasosSolares !== "undefined", OBRA = typeof CalculoEjecucion !== "undefined"; // OBRA: simulador de ejecución
  const GRADO = Math.PI / 180;

  const estado = { activo: false };

  /* ---------- Lo que cambia entre simuladores ---------- */

  const COLOR = OBRA ? Object.fromEntries(Object.entries(CalculoEjecucion.COLORES).map(([k, [, c]]) => [k, [c, c]])) : SOLAR ? { pos: ["#ED4329", "#ED4329"], neg: ["#15151d", "#15151d"], L1: ["#6D78DB", "#5A64BF"], L2: ["#15151d", "#15151d"], L3: ["#ED4329", "#ED4329"], N: ["#F4F6FA", "#FFFFFF"], PE: ["#3E9B4F", "#3E9B4F"], dato: ["#CEB143", "#CEB143"] } : INDUSTRIAL
    ? { L1: ["#6D78DB", "#5A64BF"], L2: ["#15151d", "#15151d"], L3: ["#ED4329", "#ED4329"], N: ["#F4F6FA", "#FFFFFF"], ccL1: ["#ED4329", "#ED4329"], ccL3: ["#8E9BB5", "#7c86a3"] }
    : { fase: ["#ED4329", "#ED4329"], neutro: ["#F4F6FA", "#FFFFFF"], tierra: ["#3E9B4F", "#3E9B4F"] };

  const motor = SOLAR || OBRA ? {
    sueltos: () => [],
    energizado: (w) => circuitAnalysis.vivos.has(w),
    enFalla: () => circuitAnalysis.culpables || new Set(circuitAnalysis.culpable ? [circuitAnalysis.culpable] : []),
    guardar: () => recordar(),
    repetido: (a, b) => repetido(a, b),
    apretar(c) { if (c.onPress) c.onPress(); }, soltar() { if (typeof soltarTodo === "function") soltarTodo(); },
    accionar(c) { c.onPress(); analizarCircuito(); },
  } : INDUSTRIAL ? {
    sueltos: () => [],
    energizado: (w) => w.from.potentials.size > 0,
    enFalla: () => (circuitAnalysis.shortWire ? new Set([circuitAnalysis.shortWire]) : new Set()),
    guardar() {},
    repetido: () => false,
    apretar(c) { c.onPress(c.x, c.y); analizarCircuito(); },
    soltar: () => soltarPulsadores(),
    accionar(c) { c.onPress(c.x, c.y); analizarCircuito(); },
  } : {
    sueltos: () => nodes.filter((n) => !n.owner),
    energizado: (w) => !circuitAnalysis.short && Boolean(circuitAnalysis.hot && circuitAnalysis.hot.has(w.from))
      && (circuitAnalysis.complete || circuitAnalysis.loads.some((l) => l.lit)),
    enFalla() {
      const falla = circuitAnalysis.short && findFaultPath();
      if (!falla) return new Set();
      const pares = new Set(falla.path.slice(1).map((n, i) => [falla.path[i].id, n.id].sort().join("::")));
      return new Set(wires.filter((w) => pares.has(w.key())));
    },
    guardar: () => rememberWires(),
    repetido: (a, b) => hasWire(a, b),
    apretar(c) { c.onPress(c.x, c.y); heldPush = c; analizarCircuito(); },
    soltar() { if (heldPush) { heldPush.closed = false; heldPush = null; analizarCircuito(); } },
    accionar(c) { c.onPress(c.x, c.y); analizarCircuito(); },
  };

  const nombreDe = (nodo) => {
    const c = components.find((q) => q.nodes.includes(nodo));
    const borne = nodo.label || (nodo.id === "phase" || nodo.id.includes("bar-l") ? "fase" : nodo.id === "neutral" || nodo.id.includes("bar-n") ? "neutro" : /-in/.test(nodo.id) ? "entrada" : "salida");
    return c ? `${c.label} · ${borne}` : borne;
  };

  /* ---------- Trazado de cables ----------
     Los cables van pegados al tablero, en horizontales y verticales, rodeando los aparatos.
     Es un A* en grilla que castiga los codos y los tramos ya ocupados por otro cable. */

  const PASO = 0.5;
  function crearRuteador() {
    let x0 = 0, y0 = 0, nx = 1, ny = 1, tapado, uso, costo, origen, turno, sello = 0;
    const celda = (x, y) => [clamp(Math.round((x - x0) / PASO), 0, nx - 1), clamp(Math.round((y - y0) / PASO), 0, ny - 1)];
    const DX = [1, -1, 0, 0], DY = [0, 0, 1, -1];

    function preparar(ancho, alto, cajas) {
      x0 = -ancho / 2 - 1; y0 = -alto / 2 - 1;
      nx = Math.ceil((ancho + 2) / PASO) + 1; ny = Math.ceil((alto + 2) / PASO) + 1;
      tapado = new Uint8Array(nx * ny); uso = new Uint8Array(nx * ny * 2);
      costo = new Float32Array(nx * ny * 4); origen = new Int32Array(nx * ny * 4); turno = new Uint32Array(nx * ny * 4); sello = 0;
      cajas.forEach(([x, y, w, h]) => {
        for (let j = Math.ceil((y - h / 2 - y0) / PASO); j <= (y + h / 2 - y0) / PASO; j++)
          for (let i = Math.ceil((x - w / 2 - x0) / PASO); i <= (x + w / 2 - x0) / PASO; i++)
            if (i >= 0 && j >= 0 && i < nx && j < ny) tapado[j * nx + i] = 1;
      });
    }

    function trazar(a, dirA, b, dirB) {
      const [ax, ay] = celda(...a), [bx, by] = celda(...b), meta = by * nx + bx;
      const cola = [], pon = (f, s) => { // montículo binario
        let i = cola.push([f, s]) - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (cola[p][0] <= cola[i][0]) break; [cola[p], cola[i]] = [cola[i], cola[p]]; i = p; }
      };
      const saca = () => {
        const r = cola[0], u = cola.pop();
        if (cola.length) { cola[0] = u; for (let i = 0; ;) { let m = i; const l = 2 * i + 1; if (l < cola.length && cola[l][0] < cola[m][0]) m = l; if (l + 1 < cola.length && cola[l + 1][0] < cola[m][0]) m = l + 1; if (m === i) break; [cola[m], cola[i]] = [cola[i], cola[m]]; i = m; } }
        return r;
      };
      sello++;
      const de = (d) => (d[0] > 0 ? 0 : d[0] < 0 ? 1 : d[1] > 0 ? 2 : 3);
      const s0 = (ay * nx + ax) * 4 + de(dirA), llega = de([-dirB[0], -dirB[1]]);
      costo[s0] = 0; turno[s0] = sello; origen[s0] = -1; pon(0, s0);
      let fin = -1;
      while (cola.length) {
        const [f, s] = saca(), c = s >> 2, d = s & 3, x = c % nx, y = (c / nx) | 0;
        if (f - (Math.abs(x - bx) + Math.abs(y - by)) > costo[s] + 1e-3) continue;
        if (c === meta) { fin = s; break; }
        for (let k = 0; k < 4; k++) {
          if ((k ^ 1) === d) continue; // sin devolverse
          const i = x + DX[k], j = y + DY[k];
          if (i < 0 || j < 0 || i >= nx || j >= ny) continue;
          const q = j * nx + i;
          if (tapado[q] && q !== meta) continue;
          let g = costo[s] + 1 + (k !== d ? 3 : 0) + uso[q * 2 + (k >> 1)] * 5 + uso[q * 2 + 1 - (k >> 1)] * 0.4;
          if (q === meta && k !== llega) g += 3;
          const t = q * 4 + k;
          if (turno[t] !== sello || g < costo[t] - 1e-4) { turno[t] = sello; costo[t] = g; origen[t] = s; pon(g + Math.abs(i - bx) + Math.abs(j - by), t); }
        }
      }
      if (fin < 0) return null;
      const pts = [];
      for (let s = fin, sig = -1; s >= 0; sig = s, s = origen[s]) {
        const c = s >> 2, k = (s & 3) >> 1;
        uso[c * 2 + k] = Math.min(9, uso[c * 2 + k] + 1);
        if (sig >= 0 && (sig & 3) >> 1 !== k) uso[c * 2 + 1 - k] = Math.min(9, uso[c * 2 + 1 - k] + 1);
        const o = origen[s];
        if (o < 0 || s === fin || (o & 3) !== (s & 3)) { const p = o < 0 || s === fin ? c : -1; if (p >= 0) pts.push(p); }
        if (o >= 0 && (o & 3) !== (s & 3)) pts.push(o >> 2);
      }
      return pts.reverse().filter((c, i, l) => c !== l[i - 1]).map((c) => [x0 + (c % nx) * PASO, y0 + ((c / nx) | 0) * PASO]);
    }
    return { preparar, trazar };
  }

  // Curva por puntos ya suavizados
  class Hilo extends THREE.Curve {
    constructor(pts) {
      super(); this.pts = pts; this.acum = [0];
      for (let i = 1; i < pts.length; i++) this.acum.push(this.acum[i - 1] + pts[i].distanceTo(pts[i - 1]));
      this.largo = this.acum[this.acum.length - 1];
    }
    getPoint(t, sal = new THREE.Vector3()) {
      const s = t * this.largo; let i = 1;
      while (i < this.acum.length - 1 && this.acum[i] < s) i++;
      return sal.lerpVectors(this.pts[i - 1], this.pts[i], clamp((s - this.acum[i - 1]) / (this.acum[i] - this.acum[i - 1] || 1)));
    }
    getPointAt(t, sal) { return this.getPoint(t, sal); }
  }

  /* ---------- Montaje ---------- */

  function montar() {
    const marco = document.getElementById("simulator-canvas");
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return null; }
    const V = (x, y, z) => new THREE.Vector3(x, y, z);

    const caja = document.createElement("div");
    caja.className = "tablero3d";
    caja.hidden = true;
    caja.innerHTML = `
      <div class="t3-lienzo" role="img"></div>
      <div class="t3-rotulos" aria-hidden="true"></div>
      <p class="t3-aviso" role="status" hidden></p>
      <div class="t3-cuadro" hidden></div>
      <div class="t3-mandos">
        <div class="t3-grupo" role="group" aria-label="Qué hace el arrastre en el fondo">
          <button type="button" data-modo="girar">Girar</button><button type="button" data-modo="mover">Mover</button>
        </div>
        <div class="t3-grupo" role="group" aria-label="Acercamiento">
          <button type="button" data-zoom="-1" aria-label="Alejar">−</button><button type="button" data-zoom="0">Centrar</button><button type="button" data-zoom="1" aria-label="Acercar">+</button>
        </div>
        <button type="button" class="t3-tapas" aria-pressed="false">Sin tapas</button>
      </div>`;
    marco.append(caja);
    const $ = (s) => caja.querySelector(s);
    const lienzo = $(".t3-lienzo"), capa = $(".t3-rotulos"), aviso = $(".t3-aviso");
    lienzo.append(renderer.domElement);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;

    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 2, 400);
    Visor3D.estudio(renderer, scene);
    const sol = new THREE.DirectionalLight("#ffffff", 2.0);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.bias = -0.0012; sol.shadow.normalBias = 0.07;
    scene.add(sol, sol.target);

    const taller = Aparatos3D.crearTaller(), { K } = taller;
    const ruteador = crearRuteador();
    const plancha = K.mat("#4a4e66", 0.15, 0.7), canto = K.mat("#ADBAD1", 0.5, 0.4);
    const fondo = new THREE.Group(), gAparatos = new THREE.Group(), gCables = new THREE.Group();
    scene.add(fondo, gAparatos, gCables);

    let aparatos = [], porNodo = new Map(), cables = new Map(), lista = null, sinTapas = false;
    let ancho = 60, alto = 30;
    const reloj = { value: 0 };

    /* ---------- Cables: material con la corriente que avanza ---------- */

    const materiales = {};
    const esDia = () => document.documentElement.getAttribute("data-theme") === "day";
    function material(tipo, modo) { // modo: "" sin tensión, "vivo", "falla"
      if (INDUSTRIAL && esContinua() && COLOR[`cc${tipo}`]) tipo = `cc${tipo}`; // positivo en rojo
      const clave = tipo + modo;
      if (materiales[clave]) return materiales[clave];
      const color = (COLOR[tipo] || COLOR[Object.keys(COLOR)[0]])[esDia() ? 1 : 0];
      const m = new THREE.MeshStandardMaterial({ color: modo === "falla" ? "#CEB143" : color, metalness: 0, roughness: 0.42 });
      if (modo) {
        m.defines = { USE_UV: "" };
        const pulso = new THREE.Color(modo === "falla" ? "#ED4329" : "#0ED1FF");
        m.onBeforeCompile = (s) => {
          s.uniforms.reloj = reloj; s.uniforms.pulso = { value: pulso };
          s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float reloj; uniform vec3 pulso;")
            .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
              float onda = fract(vUv.x - reloj); float brillo = smoothstep(0.78, 0.96, onda) * (1.0 - smoothstep(0.96, 1.0, onda));
              diffuseColor.rgb = mix(diffuseColor.rgb, pulso, brillo * 0.75); totalEmissiveRadiance += pulso * brillo * ${modo === "falla" ? "1.6" : "0.45"};`);
        };
        m.customProgramCacheKey = () => "cable-" + modo;
      }
      return (materiales[clave] = m);
    }

    // De un borne al otro: sale del aparato, baja al tablero, sigue la ruta y vuelve a subir.
    function hiloEntre(a, b, ruta) {
      const pts = [], curva = (p, q, r, n) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; pts.push(V(0, 0, 0).addScaledVector(p, u * u).addScaledVector(q, 2 * u * t).addScaledVector(r, t * t)); } };
      const HZ = 0.35, VZ = 0.8, R = 0.42;
      const z = (p, q) => (Math.abs(p[0] - q[0]) > Math.abs(p[1] - q[1]) ? HZ : VZ);
      const P = V(...a.mundo), Q = V(...b.mundo);
      pts.push(P.clone().setZ(P.z - 0.12));
      if (!ruta || ruta.length < 2) { // sin camino libre: un arco por delante
        const c = P.clone().add(Q).multiplyScalar(0.5); c.z = Math.max(P.z, Q.z) + 2 + P.distanceTo(Q) * 0.12; c.y -= 1;
        curva(P, c, Q, 28);
        return new Hilo(pts);
      }
      const zi = z(ruta[0], ruta[1]), zf = z(ruta[ruta.length - 2], ruta[ruta.length - 1]);
      const s = V(ruta[0][0], ruta[0][1], zi), f = V(ruta[ruta.length - 1][0], ruta[ruta.length - 1][1], zf);
      const sale = (p, dir, q) => V(mix(p.x, q.x, 0.8) + dir[0] * 0.15, mix(p.y, q.y, 0.95) + dir[1] * 0.35, p.z + 0.15);
      curva(P, sale(P, a.dir, s), s, 10);
      for (let i = 1; i < ruta.length - 1; i++) {
        const [p, q, r] = [ruta[i - 1], ruta[i], ruta[i + 1]], z1 = z(p, q), z2 = z(q, r);
        const l1 = Math.min(R, Math.hypot(q[0] - p[0], q[1] - p[1]) / 2), l2 = Math.min(R, Math.hypot(r[0] - q[0], r[1] - q[1]) / 2);
        const hacia = (m, l) => { const d = Math.hypot(m[0] - q[0], m[1] - q[1]) || 1; return [q[0] + ((m[0] - q[0]) * l) / d, q[1] + ((m[1] - q[1]) * l) / d]; };
        const e = V(...hacia(p, l1), z1), g = V(...hacia(r, l2), z2);
        pts.push(e);
        curva(e, V(q[0], q[1], (z1 + z2) / 2), g, 5);
      }
      pts.push(f);
      curva(f, sale(Q, b.dir, f), Q, 10);
      pts[pts.length - 1].z -= 0.12;
      return new Hilo(pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 1e-3));
    }
    function tuboDe(hilo) {
      const g = new THREE.TubeGeometry(hilo, Math.max(12, Math.round(hilo.largo * 3)), 0.135, 7), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * hilo.largo) / 3.2);
      return g;
    }

    function tender(w) {
      const a = porNodo.get(w.from), b = porNodo.get(w.to);
      if (!a || !b) return;
      const hilo = hiloEntre(a, b, ruteador.trazar(a.salida, a.dir, b.salida, b.dir));
      const o = new THREE.Mesh(tuboDe(hilo), material(w.type, ""));
      o.castShadow = o.receiveShadow = true;
      gCables.add(o);
      cables.set(w, { o, muestra: Array.from({ length: Math.ceil(hilo.largo / 0.5) + 1 }, (_, i, l) => hilo.getPoint(i / Math.max(1, Math.ceil(hilo.largo / 0.5)))) });
    }
    function quitar(w) { const q = cables.get(w); gCables.remove(q.o); q.o.geometry.dispose(); cables.delete(w); }

    function retender() {
      ruteador.preparar(ancho, alto, aparatos.map(({ c, medidas, y, x }) => (void c, [x, y, medidas[0] + 0.3, medidas[1] + 0.3])));
      [...cables.keys()].forEach(quitar);
      // Primero los cortos: dejan libres los caminos largos.
      [...wires].sort((p, q) => Math.hypot(p.from.x - p.to.x, p.from.y - p.to.y) - Math.hypot(q.from.x - q.to.x, q.from.y - q.to.y)).forEach(tender);
      pintarCables();
      sombra();
    }
    function sincronizarCables() {
      const actuales = new Set(wires);
      let cambio = false;
      [...cables.keys()].forEach((w) => { if (!actuales.has(w)) { quitar(w); cambio = true; } });
      const nuevos = wires.filter((w) => !cables.has(w));
      if (nuevos.length > 1 || (cambio && nuevos.length)) { retender(); return; }
      nuevos.forEach(tender);
      if (cambio || nuevos.length) sombra();
      pintarCables();
    }
    let hayPulsos = false;
    function pintarCables() {
      const falla = motor.enFalla();
      hayPulsos = false;
      cables.forEach((q, w) => {
        const modo = falla.has(w) ? "falla" : motor.energizado(w) ? "vivo" : "";
        if (modo) hayPulsos = true;
        q.o.material = material(w.type, modo);
      });
    }

    /* ---------- Aparatos ---------- */

    const sombra = () => { renderer.shadowMap.needsUpdate = true; pedirCuadro(); };
    function ubicar(q) {
      q.x = (q.ref.x - width / 2) / PX; q.y = (height / 2 - q.ref.y) / PX;
      q.grupo.position.set(q.x, q.y, q.alza);
      q.bornes.forEach((b) => {
        b.mundo = [q.x + b.p[0], q.y + b.p[1], b.p[2] + q.alza];
        // Punto donde el cable toca el tablero, justo fuera del aparato
        const [w, h] = q.medidas;
        b.salida = b.dir[0] ? [q.x + b.dir[0] * Math.max(w / 2 + 0.6, Math.abs(b.p[0]) + 0.8), b.mundo[1]] : [b.mundo[0], q.y + b.dir[1] * Math.max(h / 2 + 0.6, Math.abs(b.p[1]) + 0.8)];
      });
    }
    function reconstruir() {
      lista = components;
      cancelar();
      aparatos.forEach((q) => { gAparatos.remove(q.grupo); taller.soltar(q.grupo); if (q.chip) q.chip.remove(); });
      aparatos = []; porNodo = new Map();
      ancho = width / PX; alto = height / PX;
      hacerFondo();
      const agregar = (ref, c, hecho) => {
        const q = { zonas: [], alza: 0, ...hecho, ref, c };
        ubicar(q);
        q.bornes.forEach((b) => { b.dueno = q; porNodo.set(b.nodo, b); });
        if (q.estado) { q.chip = document.createElement("span"); capa.append(q.chip); }
        gAparatos.add(q.grupo);
        aparatos.push(q);
      };
      components.forEach((c) => agregar(c, c, Aparatos3D.construir(c, taller)));
      motor.sueltos().forEach((n) => agregar(n, null, Aparatos3D.suelto(n, taller)));
      ponerTapas();
      if (verCuadro && !cuadroCargas.hidden) escribirCuadro();
      lienzo.setAttribute("aria-label", `Tablero en 3D. ${activeLevel ? activeLevel.headline : ""}. Aparatos: ${components.map((c) => c.label).join(", ")}.`);
      retender();
      centrar();
      asentar = true;
    }
    let asentar = false; // al cargar, los aparatos aparecen ya en su posición, sin animarse

    function hacerFondo() {
      fondo.children.slice().forEach((o) => { fondo.remove(o); o.geometry.dispose(); });
      const m = 1.6;
      fondo.add(K.placa(plancha, ancho + m * 2, alto + m * 2, 0.8, -0.9, 0), K.placa(canto, ancho + m * 2 + 0.7, alto + m * 2 + 0.7, 1, -1.5, -0.35));
      if (!INDUSTRIAL && !SOLAR && !OBRA) { // recuadro del tablero de la casa
        const t = tableroBox, cx = (t.x + t.w / 2 - width / 2) / PX, cy = (height / 2 - t.y - t.h / 2) / PX;
        const caja = K.placa(K.M.claro, t.w / PX + 0.5, t.h / PX + 0.5, 0.4, 0, 0.95, [{ w: t.w / PX, h: t.h / PX }]);
        caja.position.x = cx; caja.position.y = cy;
        const piso = K.bloque(K.M.base, [cx - t.w / PX / 2, cx + t.w / PX / 2], [cy - t.h / PX / 2, cy + t.h / PX / 2], [-0.02, 0.03]);
        fondo.add(caja, piso);
      }
      if (OBRA && activeLevel.marco) { // gabinete de la obra
        const m = activeLevel.marco, x = (m.x - width / 2) / PX, y = (height / 2 - m.y) / PX, w = m.w / PX, h = m.h / PX, borde = K.placa(K.M.claro, w + 0.6, h + 0.6, 0.5, 0, 0.3, [{ w, h }]); borde.position.x = x; borde.position.y = y; fondo.add(borde);
      }
      const r = Math.hypot(ancho, alto) / 2 + 3;
      Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 });
      sol.shadow.camera.updateProjectionMatrix();
      sol.position.set(-r * 0.45, r * 0.65, r * 1.4);
    }
    function ponerTapas() {
      aparatos.forEach((q) => {
        (q.tapas || []).forEach((o) => { o.visible = !sinTapas; });
        (q.dentro || []).forEach((o) => { o.visible = sinTapas; });
      });
      sombra();
    }

    /* ---------- Cámara ---------- */

    const cam = { x: 0, y: 0, d: 80, yaw: 0, pitch: 0 }, ira = { ...cam };
    let W = 1, H = 1, modo = tactil.matches ? "mover" : "girar";
    const tan = Math.tan((camera.fov / 2) * GRADO);
    // Lo que ocupan los aparatos, con aire alrededor y sitio abajo para los mandos
    function ocupado() {
      const l = aparatos.flatMap((q) => [[q.x - q.medidas[0] / 2, q.y - q.medidas[1] / 2], [q.x + q.medidas[0] / 2, q.y + q.medidas[1] / 2]]);
      const [x0, x1] = [0, 1].map((k) => (k ? Math.max : Math.min)(...l.map((p) => p[0]))), [y0, y1] = [0, 1].map((k) => (k ? Math.max : Math.min)(...l.map((p) => p[1])));
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 - 0.2, w: x1 - x0 + 5, h: y1 - y0 + 8.5, x0 };
    }
    const lejos = () => { const o = ocupado(); return Math.max(o.h / 2 / tan, o.w / 2 / tan / camera.aspect) + 5; };
    function centrar() {
      if (!aparatos.length) return;
      const angosto = W < 640, o = ocupado();
      // En teléfono no cabe todo con bornes tocables: se parte por el lado de la alimentación.
      const d = angosto ? Math.min(lejos(), o.h / 2 / tan + 3) : lejos();
      Object.assign(ira, { d, yaw: angosto ? 0 : -7, pitch: angosto ? 5 : 9, y: o.y, x: angosto ? Math.min(o.x, o.x0 - 1.5 + d * tan * camera.aspect) : o.x });
      if (asentar || cam.d === 80) Object.assign(cam, ira);
      pedirCuadro();
    }
    function limitar() {
      ira.d = clamp(ira.d, 12, lejos() * 1.25);
      ira.yaw = clamp(ira.yaw, -65, 65); ira.pitch = clamp(ira.pitch, -35, 65);
      ira.x = clamp(ira.x, -ancho / 2, ancho / 2); ira.y = clamp(ira.y, -alto / 2, alto / 2);
    }
    function acercar(k, px = W / 2, py = H / 2) { // manteniendo quieto el punto bajo el cursor
      const antes = ira.d; ira.d /= k; limitar();
      const f = ((antes - ira.d) * tan * 2) / H;
      ira.x += (px - W / 2) * f; ira.y -= (py - H / 2) * f; limitar(); pedirCuadro();
    }

    function medir() {
      if (!estado.activo) return;
      W = lienzo.clientWidth; H = lienzo.clientHeight;
      if (!W || !H) return;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, W < 640 ? 1.75 : 2));
      renderer.setSize(W, H, false);
      const cambia = Math.abs(camera.aspect - W / H) > 0.01;
      camera.aspect = W / H; camera.updateProjectionMatrix();
      if (cambia) centrar();
      sombra();
    }

    /* ---------- Cuadro ---------- */

    let pendiente = false, previo = 0, visible = true;
    const pedirCuadro = () => { if (!pendiente && estado.activo) { pendiente = true; requestAnimationFrame(cuadro); } };
    const tmp = V(0, 0, 0);
    const proyectar = (p) => { tmp.set(p[0], p[1], p[2]).project(camera); return [((tmp.x + 1) / 2) * W, ((1 - tmp.y) / 2) * H]; };

    function cuadro(ahora) {
      pendiente = false;
      if (!estado.activo) return;
      if (lista !== components) reconstruir();
      const dt = Math.min(0.05, (ahora - previo) / 1000 || 0.016); previo = ahora;
      let vivo = false, muevePieza = false;
      const seguir = (o, k, meta, ritmo) => {
        const d = meta - o[k];
        if (quieto.matches || asentar || Math.abs(d) < 0.0008) { if (o[k] !== meta) muevePieza = true; o[k] = meta; return; }
        o[k] += d * (1 - Math.exp(-dt * ritmo)); vivo = muevePieza = true;
      };
      aparatos.forEach((q) => { if (q.animar && q.animar(seguir, quieto.matches ? 0 : dt)) vivo = muevePieza = true; });
      asentar = false;
      if (muevePieza) renderer.shadowMap.needsUpdate = true;
      if (hayPulsos && !quieto.matches) { reloj.value = (reloj.value + dt * 0.55) % 1000; vivo = true; }
      Object.keys(cam).forEach((k) => {
        const d = ira[k] - cam[k];
        if (quieto.matches || Math.abs(d) < 0.002) cam[k] = ira[k]; else { cam[k] += d * (1 - Math.exp(-dt * 14)); vivo = true; }
      });
      const y = cam.yaw * GRADO, p = cam.pitch * GRADO;
      camera.position.set(cam.x + Math.sin(y) * Math.cos(p) * cam.d, cam.y + Math.sin(p) * cam.d, Math.cos(y) * Math.cos(p) * cam.d);
      camera.lookAt(cam.x, cam.y, 0);
      camera.updateMatrixWorld();
      aparatos.forEach((q) => {
        if (!q.chip) return;
        const s = q.estado();
        q.chip.textContent = s; q.chip.hidden = !s;
        if (s) { const [px, py] = proyectar([q.x, q.y - q.medidas[1] / 2 - 0.4, 1]); q.chip.style.transform = `translate(${px}px, ${py}px) translate(-50%, 0)`; }
      });
      marcarBornes();
      renderer.render(scene, camera);
      if (vivo && visible) pedirCuadro();
    }

    /* ---------- Bornes marcados y cable en la mano ---------- */

    const anillo = (color) => {
      const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => V(Math.cos((i / 16) * Math.PI * 2) * 0.5, Math.sin((i / 16) * Math.PI * 2) * 0.5, 0)), true), 32, 0.09, 6, true),
        new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false }));
      o.renderOrder = 9; o.visible = false; scene.add(o); return o;
    };
    const anilloDesde = anillo("#E3CA75"), anilloHasta = anillo("#0ED1FF"), anillosGuia = OBRA ? [anillo("#92C21D"), anillo("#92C21D")] : [];
    const enMano = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.4 }));
    enMano.visible = false; enMano.frustumCulled = false; scene.add(enMano);
    let desde = null, sobre = null, punta = null;
    function marcarBornes() {
      [[anilloDesde, desde], [anilloHasta, sobre]].forEach(([o, b]) => { o.visible = Boolean(b); if (b) { o.position.set(...b.mundo); o.scale.setScalar(clamp(cam.d / 45, 0.8, 1.6)); } });
      if (OBRA) { const g = bornesGuia(); anillosGuia.forEach((o, i) => { const b = g[i] && porNodo.get(g[i]); o.visible = Boolean(b); if (b) { o.position.set(...b.mundo); o.scale.setScalar(clamp(cam.d / 45, 0.8, 1.6) * 1.35); } }); }
      enMano.visible = Boolean(desde && punta);
      if (!enMano.visible) return;
      const a = V(...desde.mundo), b = sobre && sobre !== desde ? V(...sobre.mundo) : punta.clone(), c = a.clone().add(b).multiplyScalar(0.5);
      c.z = Math.max(a.z, b.z) + 1.5; c.y -= 1.2;
      enMano.geometry.dispose();
      enMano.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().lerp(c, 0.55).add(V(desde.dir[0], desde.dir[1], 0.6)), c, b]), 30, 0.135, 7);
      enMano.material.color.set((COLOR[selectedWireType] || ["#ADBAD1"])[0]);
    }
    function cancelar() { desde = sobre = punta = null; decir(""); pedirCuadro(); }
    let pista = tactil.matches ? "Toca un borne y luego otro para unirlos." : "Arrastra de un borne a otro para tender un cable.";
    function decir(s) { aviso.textContent = s || (pista && typeof dx !== "undefined" && dx ? "Elige con qué medir y toca dos bornes." : pista); aviso.hidden = !aviso.textContent; }

    /* ---------- Puntería ---------- */

    const rayo = new THREE.Raycaster(), plano = new THREE.Plane(V(0, 0, 1), 0);
    const apuntar = (x, y) => rayo.setFromCamera(new THREE.Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
    function enPlano(x, y, z) { apuntar(x, y); plano.constant = -z; const p = V(0, 0, 0); return rayo.ray.intersectPlane(plano, p) ? p : null; }
    function borneEn(x, y, radio) {
      let mejor = null, d = radio;
      porNodo.forEach((b) => { const [px, py] = proyectar(b.mundo), q = Math.hypot(px - x, py - y); if (q < d) { d = q; mejor = b; } });
      return mejor;
    }
    function aparatoEn(x, y) {
      apuntar(x, y);
      const toque = rayo.intersectObjects(aparatos.filter((q) => q.c).map((q) => q.grupo), true).find((t) => t.object.visible && !t.object.material.isShaderMaterial);
      if (!toque) return null;
      let o = toque.object;
      while (o.parent !== gAparatos) { if (!o.visible) return null; o = o.parent; }
      return { q: aparatos.find((a) => a.grupo === o), p: toque.point };
    }
    function zonaEn(q, x, y) {
      return q.zonas.find((z) => {
        const c = [q.x + z.p[0], q.y + z.p[1], z.p[2] + q.alza], [px, py] = proyectar(c), [rx] = proyectar([c[0] + z.r, c[1], c[2]]), [, ry] = proyectar([c[0], c[1] + (z.alto || z.r), c[2]]);
        const minimo = tactil.matches ? 16 : 6;
        return Math.abs(px - x) < Math.max(minimo, Math.abs(rx - px)) && Math.abs(py - y) < Math.max(minimo, Math.abs(ry - py));
      });
    }
    function cableEn(x, y) {
      let mejor = null, d = tactil.matches ? 18 : 9;
      cables.forEach(({ muestra }, w) => muestra.forEach((p) => { const [px, py] = proyectar([p.x, p.y, p.z]), q = Math.hypot(px - x, py - y); if (q < d) { d = q; mejor = w; } }));
      return mejor;
    }

    /* ---------- Manos ---------- */

    const dedos = new Map();
    let gesto = null; // { tipo: "cable" | "aparato" | "fondo" | "dos", ... }
    const lugar = (e) => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const radio = (e) => (e.pointerType === "touch" ? 26 : 15);

    function conectar(a, b) {
      if (typeof midiendo === "function" && midiendo()) { pista = ""; medirEntre(a.nodo, b.nodo); return; }
      if (typeof dx !== "undefined" && dx) { pista = ""; draggingFrom = a.nodo; tender(b.nodo); return; }
      if (motor.repetido(a.nodo, b.nodo)) { decir("Esos bornes ya están unidos."); return; }
      motor.guardar();
      pista = "";
      wires.push(new Wire(a.nodo, b.nodo, selectedWireType));
      analizarCircuito();
    }
    function borrar(x, y, e) {
      const b = borneEn(x, y, radio(e)), w = b ? null : cableEn(x, y);
      const quedan = wires.filter((q) => (b ? q.from !== b.nodo && q.to !== b.nodo : q !== w));
      if (quedan.length === wires.length) return;
      motor.guardar(); wires = quedan; analizarCircuito();
    }

    function bajar(e) {
      if (e.button > 0 && e.button !== 2) return;
      const [x, y] = lugar(e);
      dedos.set(e.pointerId, [x, y]);
      lienzo.setPointerCapture(e.pointerId);
      if (dedos.size === 2) {
        if (gesto && gesto.tipo === "aparato" && gesto.apretado) motor.soltar();
        if (gesto && gesto.tipo === "cable") punta = null;
        const [p, q] = [...dedos.values()];
        gesto = { tipo: "dos", d: Math.hypot(p[0] - q[0], p[1] - q[1]), c: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] };
        return;
      }
      if (dedos.size > 2) return;
      if (e.button === 2) { gesto = { tipo: "fondo", x, y, modo: "mover", movido: true, ...{ cx: ira.x, cy: ira.y, yaw: ira.yaw, pitch: ira.pitch } }; return; }
      if (selectedWireType === "eraser") {
        if (borneEn(x, y, radio(e)) || cableEn(x, y)) { borrar(x, y, e); gesto = { tipo: "nada" }; return; }
      } else {
        const b = borneEn(x, y, radio(e));
        if (b) {
          if (desde && desde !== b) { conectar(desde, b); cancelar(); gesto = { tipo: "nada" }; return; }
          gesto = { tipo: "cable", x, y, armado: desde === b };
          desde = b; sobre = null; punta = null;
          decir(`${nombreDe(b.nodo)}. Elige el otro borne.`);
          pedirCuadro();
          return;
        }
        const t = aparatoEn(x, y);
        if (t) {
          const z = zonaEn(t.q, x, y);
          gesto = { tipo: "aparato", q: t.q, z, x, y, zp: t.p.z, agarre: [t.p.x - t.q.x, t.p.y - t.q.y] };
          if (!z && t.q.pulsador) { gesto.apretado = true; motor.apretar(t.q.c); }
          return;
        }
      }
      gesto = { tipo: "fondo", x, y, modo, cx: ira.x, cy: ira.y, yaw: ira.yaw, pitch: ira.pitch };
    }

    function mover(e) {
      const [x, y] = lugar(e);
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [x, y]);
      if (!gesto) { if (e.pointerType !== "touch") flotar(x, y, e); return; }
      const lejosDe = Math.hypot(x - gesto.x, y - gesto.y) > (e.pointerType === "touch" ? 10 : 5);
      if (gesto.tipo === "dos") {
        const [p, q] = [...dedos.values()];
        if (!q) return;
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]), c = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], f = (cam.d * tan * 2) / H;
        ira.x -= (c[0] - gesto.c[0]) * f; ira.y += (c[1] - gesto.c[1]) * f;
        acercar(d / Math.max(1, gesto.d), c[0], c[1]);
        Object.assign(cam, ira); gesto.d = d; gesto.c = c;
      } else if (gesto.tipo === "cable") {
        if (!gesto.arrastra && !lejosDe) return;
        gesto.arrastra = true;
        const b = borneEn(x, y, radio(e) * 1.2);
        sobre = b && b !== desde ? b : null;
        punta = enPlano(x, y, Math.max(1.5, desde.mundo[2]));
        if (sobre) decir(`${nombreDe(desde.nodo)} → ${nombreDe(sobre.nodo)}`);
        pedirCuadro();
      } else if (gesto.tipo === "aparato") {
        if (gesto.apretado || gesto.z || (!gesto.movido && !lejosDe)) return;
        gesto.movido = true;
        const p = enPlano(x, y, gesto.zp), { q } = gesto;
        if (!p) return;
        q.c.move((clamp(p.x - gesto.agarre[0], -ancho / 2 + q.medidas[0] / 2, ancho / 2 - q.medidas[0] / 2)) * PX + width / 2,
          height / 2 - clamp(p.y - gesto.agarre[1], -alto / 2 + q.medidas[1] / 2, alto / 2 - q.medidas[1] / 2) * PX);
        ubicar(q);
        cables.forEach((k, w) => { // mientras se mueve, sus cables lo siguen en arco
          const a = porNodo.get(w.from), b = porNodo.get(w.to);
          if (a.dueno !== q && b.dueno !== q) return;
          k.o.geometry.dispose(); k.o.geometry = tuboDe(hiloEntre(a, b, null));
        });
        sombra();
      } else if (gesto.tipo === "fondo") {
        if (!gesto.movido && !lejosDe) return;
        gesto.movido = true;
        if (gesto.modo === "girar") { ira.yaw = gesto.yaw - (x - gesto.x) * 0.25; ira.pitch = gesto.pitch + (y - gesto.y) * 0.25; }
        else { const f = (cam.d * tan * 2) / H; ira.x = gesto.cx - (x - gesto.x) * f; ira.y = gesto.cy + (y - gesto.y) * f; }
        limitar(); pedirCuadro();
      }
    }

    function subir(e) {
      if (!dedos.delete(e.pointerId)) return;
      const g = gesto;
      if (dedos.size) { if (g && g.tipo === "dos") gesto = { tipo: "nada" }; return; }
      gesto = null;
      if (!g) return;
      const cortado = e.type === "pointercancel";
      if (g.tipo === "cable") {
        if (g.arrastra) { if (sobre && !cortado) conectar(desde, sobre); cancelar(); }
        else if (g.armado) cancelar(); // segundo toque en el mismo borne: suelta
      } else if (g.tipo === "aparato") {
        if (g.apretado) motor.soltar();
        else if (g.movido) retender();
        else if (!cortado) {
          if (g.z) { g.z.al(); analizarCircuito(); }
          else if (!g.q.soloZonas && g.q.c.interactive) motor.accionar(g.q.c);
        }
      } else if (g.tipo === "fondo" && !g.movido && desde) cancelar();
      pedirCuadro();
    }

    // Con el ratón: cable siguiendo al cursor y nombre de lo que hay debajo
    function flotar(x, y, e) {
      const b = borneEn(x, y, radio(e));
      const antes = sobre; sobre = b && b !== desde ? b : null;
      if (desde) {
        punta = enPlano(x, y, Math.max(1.5, desde.mundo[2]));
        decir(sobre ? `${nombreDe(desde.nodo)} → ${nombreDe(sobre.nodo)}` : `${nombreDe(desde.nodo)}. Elige el otro borne.`);
        lienzo.style.cursor = "crosshair"; pedirCuadro();
        return;
      }
      if (b) { decir(nombreDe(b.nodo)); lienzo.style.cursor = "crosshair"; if (antes !== sobre) pedirCuadro(); return; }
      if (antes) pedirCuadro();
      if (selectedWireType === "eraser") { const w = cableEn(x, y); decir(w ? "Borrar este cable" : ""); lienzo.style.cursor = w ? "crosshair" : "grab"; return; }
      const t = aparatoEn(x, y), z = t && zonaEn(t.q, x, y);
      decir(t ? (z ? z.texto : t.q.texto ? `${t.q.c.label} · ${t.q.texto}` : t.q.c.label) : "");
      lienzo.style.cursor = t ? (z || (t.q.c.interactive && !t.q.soloZonas) ? "pointer" : "move") : "grab";
    }

    lienzo.addEventListener("pointerdown", bajar);
    lienzo.addEventListener("pointermove", mover);
    lienzo.addEventListener("pointerup", subir);
    lienzo.addEventListener("pointercancel", subir);
    lienzo.addEventListener("pointerleave", () => { if (!gesto) { sobre = null; punta = null; if (!desde) decir(""); pedirCuadro(); } });
    lienzo.addEventListener("contextmenu", (e) => e.preventDefault());
    // La rueda sola sigue bajando la página; con Ctrl, o el pellizco del panel táctil, acerca.
    lienzo.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); acercar(Math.exp(-e.deltaY * 0.005), ...lugar(e)); }, { passive: false });
    addEventListener("keydown", (e) => { if (estado.activo && e.key === "Escape") cancelar(); });

    /* ---------- Mandos ---------- */

    const marcarModo = () => caja.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
    caja.querySelectorAll("[data-modo]").forEach((b) => b.addEventListener("click", () => { modo = b.dataset.modo; marcarModo(); }));
    caja.querySelectorAll("[data-zoom]").forEach((b) => b.addEventListener("click", () => (b.dataset.zoom === "0" ? centrar() : acercar(b.dataset.zoom === "1" ? 1.35 : 1 / 1.35))));
    $(".t3-tapas").addEventListener("click", (e) => { sinTapas = !sinTapas; e.currentTarget.setAttribute("aria-pressed", String(sinTapas)); ponerTapas(); });
    marcarModo();

    // Cuadro de cargas de la vivienda: en 2D lo dibuja el lienzo; aquí es una tabla.
    const verCuadro = document.getElementById("toggle-load-table"), cuadroCargas = $(".t3-cuadro");
    function escribirCuadro() {
      const t = calcCuadroCargas(activeLevel);
      cuadroCargas.innerHTML = `<h3>Cuadro de cargas TDA-01</h3><div><table><thead><tr><th>Circuito</th><th>Puntos</th><th>Potencia</th><th>Corriente</th><th>Automático</th><th>Diferencial</th><th>Conductor</th><th>Ducto</th></tr></thead><tbody>${
        t.circuits.map((c) => `<tr><td>${c.id} ${c.name}</td><td>${c.points}</td><td>${c.powerW} W</td><td>${c.currentA} A</td><td>${c.breaker}</td><td>${c.diff}</td><td>${c.wire}</td><td>${c.conduit}</td></tr>`).join("")
      }</tbody></table></div><p>Demanda: ${t.demandPowerW} W, ${t.totalCurrentA} A. ${t.empalme}.</p><button type="button">Cerrar</button>`;
      cuadroCargas.querySelector("button").addEventListener("click", () => { cuadroCargas.hidden = true; verCuadro.focus(); });
    }
    if (verCuadro) verCuadro.addEventListener("click", () => { if (!estado.activo) return; cuadroCargas.hidden = !cuadroCargas.hidden; if (!cuadroCargas.hidden) escribirCuadro(); });

    function tenir() {
      const dia = esDia();
      Object.keys(materiales).forEach((k) => { materiales[k].dispose(); delete materiales[k]; });
      plancha.color.set(dia ? "#ADBAD1" : "#4a4e66"); canto.color.set(dia ? "#EAEEF4" : "#ADBAD1");
      scene.background = new THREE.Color(dia ? "#EAEEF4" : "#1c1c28");
      scene.environmentIntensity = dia ? 0.8 : 0.6; sol.intensity = dia ? 2.2 : 1.9;
      pintarCables(); pedirCuadro();
    }
    new MutationObserver(tenir).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    tenir();
    new ResizeObserver(medir).observe(lienzo);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) pedirCuadro(); }).observe(lienzo);
    if (document.fonts) document.fonts.ready.then(() => { K.impresos.forEach((f) => f()); pedirCuadro(); });

    return {
      caja, medir,
      actualizar() { if (!estado.activo) return; if (lista !== components) reconstruir(); else sincronizarCables(); pedirCuadro(); },
      mostrar() { caja.hidden = false; medir(); lista = null; asentar = true; pedirCuadro(); },
      ocultar() { cancelar(); caja.hidden = true; },
      // Para pruebas: dónde se ve cada borne en la página
      donde(id) { const b = [...porNodo.values()].find((q) => q.nodo.id === id); if (!b) return null; const r = lienzo.getBoundingClientRect(), [x, y] = proyectar(b.mundo); return [r.left + x, r.top + y]; },
      aparato(id) { const q = aparatos.find((a) => a.ref.id === id); if (!q) return null; const r = lienzo.getBoundingClientRect(), [x, y] = proyectar([q.x, q.y, 3]); return [r.left + x, r.top + y]; },
      zona(id, texto) { const q = aparatos.find((a) => a.ref.id === id), z = q.zonas.find((k) => k.texto === texto), r = lienzo.getBoundingClientRect(), [x, y] = proyectar([q.x + z.p[0], q.y + z.p[1], z.p[2] + q.alza]); return [r.left + x, r.top + y]; },
      choques() {
        const malos = [];
        aparatos.forEach((a, i) => aparatos.slice(i + 1).forEach((b) => { if (Math.abs(a.x - b.x) < (a.medidas[0] + b.medidas[0]) / 2 && Math.abs(a.y - b.y) < (a.medidas[1] + b.medidas[1]) / 2) malos.push(`${a.ref.id}×${b.ref.id}`); }));
        return malos;
      },
      datos: () => ({ aparatos: aparatos.length, cables: cables.size, llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles }),
    };
  }

  /* ---------- Cambio de vista ---------- */

  let vista = null;
  const boton = document.getElementById("ver-3d");

  function cambiar(a3d, guardar) {
    if (a3d && !vista) vista = montar();
    if (a3d && !vista) { boton.hidden = true; a3d = false; }
    estado.activo = a3d;
    document.getElementById("simulator-canvas").classList.toggle("en-3d", a3d);
    if (vista) { if (a3d) vista.mostrar(); else vista.ocultar(); }
    if (a3d) noLoop(); else loop();
    boton.textContent = a3d ? "Ver plano 2D" : "Ver en 3D";
    if (guardar) try { localStorage.setItem("ea-vista", a3d ? "3d" : "2d"); } catch (e) { /* sin almacenamiento */ }
  }
  boton.addEventListener("click", () => cambiar(!estado.activo, true));

  // Cada análisis o cambio de plantilla actualiza el tablero.
  [["analizarCircuito"], ["loadLevel"]].forEach(([nombre]) => {
    const original = window[nombre];
    window[nombre] = function (...args) { const r = original.apply(this, args); if (vista) vista.actualizar(); return r; };
  });

  // p5 llama a setup() al terminar de cargar; el tablero parte después.
  const alPartir = window.setup;
  window.setup = function () {
    alPartir();
    let guardada = null;
    try { guardada = localStorage.getItem("ea-vista"); } catch (e) { /* sin almacenamiento */ }
    cambiar(guardada !== "2d", false);
  };
  // El PDF usa el plano: se dibuja al día antes de exportar.
  const pdf = document.getElementById("btn-export-pdf");
  if (pdf) pdf.addEventListener("click", () => { if (estado.activo) redraw(); }, true);

  return { estado, crearRuteador, get vista() { return vista; } };
})();
