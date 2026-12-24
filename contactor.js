/* Contactor K1 en 3D. Modelo hecho por código: 1 unidad = 10 mm.
   Ejes: x = ancho (L1 a la izquierda), y = alto, z = del riel (0) hacia el frente. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let pedirCuadro = () => {};

  /* ---------- Mando con retención: K1 = S0 cerrado y (S1 o auxiliar) ---------- */

  const mando = { s0: false, s1: false, aux: true, k1: false };

  function evaluarMando() {
    mando.k1 = !mando.s0 && (mando.s1 || (mando.aux && mando.k1));
    dibujarCircuito();
    $("estado").textContent = mando.k1
      ? (mando.s1 ? "Motor en marcha. Suelta el pulsador." : "Motor en marcha, sostenido por 13-14.")
      : "Motor detenido.";
    pedirCuadro();
  }

  function dibujarCircuito() {
    const { s0, s1, aux, k1 } = mando;
    const tras0 = !s0;
    const p = (d, vivo) => `<path d="${d}"${vivo ? ' class="vivo"' : ""}/>`;
    const t = (x, y, s) => `<text x="${x}" y="${y}">${s}</text>`;
    $("hilos").innerHTML = [
      p("M30 60H70", true), t(16, 65, "L1"),
      p(s0 ? "M70 60L108 74" : "M70 60L112 54", tras0), p("M110 48V60", tras0), t(90, 38, "S0"),
      p("M110 60H150", tras0),
      p("M150 60H172", tras0), p(s1 ? "M172 60H212" : "M172 60L208 42", s1 && tras0), t(192, 30, "S1"),
      p("M212 60H234", k1),
      ...(aux ? [
        p("M150 60V125H172", tras0), p(k1 ? "M172 125H212" : "M172 125L208 107", k1),
        p("M212 125H234V60", k1), t(172, 148, "13"), t(212, 148, "14"),
      ] : [t(192, 130, "sin 13-14")]),
      p("M234 60H276", k1),
      `<rect x="276" y="42" width="44" height="36" rx="3"${k1 ? ' class="vivo"' : ""}/>`,
      t(298, 32, "K1"), t(266, 84, "A1"), t(332, 84, "A2"),
      p("M320 60H368", k1), t(384, 65, "N"),
    ].join("");
  }

  function pulsador(boton, clave) {
    let desde = 0, espera = 0;
    const fijar = (v) => { mando[clave] = v; boton.classList.toggle("dentro", v); evaluarMando(); };
    const bajar = () => { clearTimeout(espera); desde = performance.now(); fijar(true); };
    // Un toque muy breve se mantiene lo justo para que se alcance a ver.
    const soltar = () => {
      if (!mando[clave]) return;
      clearTimeout(espera);
      espera = setTimeout(() => fijar(false), Math.max(0, 350 - (performance.now() - desde)));
    };
    boton.addEventListener("pointerdown", (e) => { if (e.button === 0) { boton.setPointerCapture(e.pointerId); bajar(); } });
    ["pointerup", "pointercancel", "blur"].forEach((n) => boton.addEventListener(n, soltar));
    boton.addEventListener("contextmenu", (e) => e.preventDefault());
    boton.addEventListener("keydown", (e) => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (!e.repeat) bajar();
    });
    boton.addEventListener("keyup", (e) => { if (e.key === " " || e.key === "Enter") soltar(); });
    // Lectores de pantalla: activan con click, sin puntero ni teclado.
    boton.addEventListener("click", (e) => { if (e.detail === 0 && !mando[clave]) { bajar(); soltar(); } });
  }
  pulsador($("marcha"), "s1");
  pulsador($("parada"), "s0");
  $("aux").addEventListener("change", (e) => { mando.aux = e.target.checked; evaluarMando(); });
  mando.aux = $("aux").checked;
  evaluarMando();

  /* ---------- Escena ---------- */

  const escena = $("escena");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    $("sin-3d").hidden = false;
    $("pista").hidden = true;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  escena.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 300);

  // Estudio de luces para que los metales tengan qué reflejar.
  {
    const estudio = new THREE.Scene();
    const panel = (c, i, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); estudio.add(m);
    };
    estudio.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60),
      new THREE.MeshBasicMaterial({ color: "#8088a0", side: THREE.BackSide })));
    panel("#ffffff", 7, 26, 14, 0, 24, 8);
    panel("#dfeaff", 4, 12, 30, -24, 4, 10);
    panel("#fff1cf", 3, 10, 26, 24, 2, 12);
    panel("#ffffff", 2.5, 20, 12, 0, 2, -26);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(estudio, 0.03).texture;
    scene.environmentIntensity = 0.75;
    pm.dispose();
  }
  const sol = new THREE.DirectionalLight("#ffffff", 2.1);
  sol.position.set(-9, 16, 18);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.03;
  scene.add(sol, sol.target);

  /* ---------- Materiales ---------- */

  const corte = new THREE.Plane(new THREE.Vector3(1, 0, 0), 10); // conserva x > -constante
  const mat = (color, metalness, roughness, extra) =>
    new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
  const caja = { clippingPlanes: [corte], side: THREE.DoubleSide };
  const M = {
    base: mat("#485199", 0, 0.55, caja),
    claro: mat("#D7E0EC", 0, 0.5, caja),
    hueco: mat("#1c1c28", 0, 0.9, caja),
    oro: mat("#CEB143", 0, 0.45),
    acero: mat("#b4bcc9", 0.45, 0.45),
    riel: mat("#cfd6e0", 0.5, 0.4, caja),
    tornillo: mat("#cfd6e0", 0.55, 0.35),
    cobre: mat("#c8743c", 0.9, 0.35),
    carrete: mat("#EAEEF4", 0, 0.6),
    laton: mat("#d8b98a", 0.9, 0.32),
    plata: mat("#f4f6fa", 1, 0.2),
    resorte: mat("#dfe5ee", 1, 0.25),
  };
  const CORRIENTE = new THREE.Color("#0ED1FF");
  const polo = [0, 1, 2, 3].map(() => {
    const m = M.laton.clone();
    m.emissive = CORRIENTE.clone();
    m.emissiveIntensity = 0;
    return m;
  });
  const flujo = new THREE.MeshBasicMaterial({ color: "#E3CA75", transparent: true, opacity: 0 });

  /* ---------- Ayudas de geometría ---------- */

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const grupo = (...hijos) => { const g = new THREE.Group(); hijos.forEach((h) => g.add(h)); return g; };
  function malla(geo, m, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  // Bloque por límites: [x0,x1],[y0,y1],[z0,z1]
  const bloque = (m, [x0, x1], [y0, y1], [z0, z1]) =>
    malla(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  function trazarRect(s, w, h, r, cx = 0, cy = 0) {
    const x = cx - w / 2, y = cy - h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  // Placa o anillo de contorno redondeado, extruido de z0 a z1 con canto suave.
  function placa(m, w, h, r, z0, z1, huecos = []) {
    const b = 0.05;
    const s = trazarRect(new THREE.Shape(), w - 2 * b, h - 2 * b, r);
    huecos.forEach((q) => {
      const p = new THREE.Path();
      if (q.r) p.absarc(q.x, q.y, q.r + b, 0, Math.PI * 2, true);
      else trazarRect(p, q.w + 2 * b, q.h + 2 * b, 0.1, q.x || 0, q.y || 0);
      s.holes.push(p);
    });
    const g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0 - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 10 });
    return malla(g, m, 0, 0, z0 + b);
  }
  // Perfil dibujado en (y,z), extruido en x y centrado en cx.
  const YZ = new THREE.Matrix4().makeBasis(V(0, 1, 0), V(0, 0, 1), V(1, 0, 0));
  function perfil(m, puntos, ancho, cx = 0) {
    const s = new THREE.Shape(puntos.map(([y, z]) => new THREE.Vector2(y, z)));
    const g = new THREE.ExtrudeGeometry(s, { depth: ancho, bevelEnabled: false });
    g.applyMatrix4(YZ);
    return malla(g, m, cx - ancho / 2, 0, 0);
  }
  function tubo(m, pts, r, cerrado = false, tension = 0.5) {
    const c = new THREE.CatmullRomCurve3(pts, cerrado, "catmullrom", tension);
    return malla(new THREE.TubeGeometry(c, pts.length * 10, r, 8, cerrado), m);
  }
  // Resorte de largo 1 en z; se estira con scale.z.
  function resorte(radio, alambre, vueltas, largo) {
    const pts = [];
    for (let i = 0; i <= vueltas * 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pts.push(V(Math.cos(a) * radio, Math.sin(a) * radio, (i / (vueltas * 12)) * largo));
    }
    const c = new THREE.CatmullRomCurve3(pts);
    const o = malla(new THREE.TubeGeometry(c, vueltas * 24, alambre, 6), M.resorte);
    o.userData.largo = largo;
    return o;
  }
  function tornillo(x, y, z, r) {
    const cab = malla(new THREE.CylinderGeometry(r, r, 0.2, 28), M.tornillo, x, y, z);
    cab.rotation.x = Math.PI / 2;
    const ra = (w, h) => bloque(M.hueco, [x - w, x + w], [y - h, y + h], [z + 0.06, z + 0.11]);
    return grupo(cab, ra(r * 0.75, r * 0.13), ra(r * 0.13, r * 0.75));
  }

  /* ---------- Piezas ---------- */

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
    tornillo(-1.575, 4.0, 4.5, 0.24), tornillo(-1.575, -4.0, 4.5, 0.24),
  );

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
  function rotulo(w, h, dibujar) {
    const c = document.createElement("canvas"), k = 160;
    c.width = w * k; c.height = h * k;
    const g = c.getContext("2d"), tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const pintar = () => {
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, w, h);
      g.textAlign = "center"; g.textBaseline = "middle";
      dibujar((s, x, y, t, peso = 600) => { g.font = `${peso} ${t}px "IBM Plex Sans", sans-serif`; g.fillText(s, x, y); }, g);
      tex.needsUpdate = true;
    };
    pintar();
    const m = mat("#ffffff", 0, 0.7, { map: tex, transparent: true, clippingPlanes: [corte], polygonOffset: true, polygonOffsetFactor: -2 });
    const o = malla(new THREE.PlaneGeometry(w, h), m);
    o.castShadow = false;
    return { o, pintar };
  }
  const frente = rotulo(4.3, 4.5, (t, g) => {
    g.fillStyle = "#EAEEF4";
    ["1/L1", "3/L2", "5/L3", "13"].forEach((s, i) => t(s, POLOS[i] + 2.15, 0.32, 0.3));
    ["2/T1", "4/T2", "6/T3", "14"].forEach((s, i) => t(s, POLOS[i] + 2.15, 4.18, 0.3));
    t("K1", 0.85, 2.25, 0.8);
    t("Bobina", 3.42, 1.85, 0.24, 500); t("220 V 50 Hz", 3.42, 2.17, 0.24, 500);
    t("3 polos + 1 NA", 3.42, 2.6, 0.2, 500);
  });
  frente.o.position.z = 8.305;
  tapa.add(frente.o);
  const marcaA = (s, y) => {
    const r = rotulo(0.6, 0.4, (t, g) => { g.fillStyle = "#EAEEF4"; t(s, 0.3, 0.2, 0.32); });
    r.o.position.set(-0.98, y, 4.505);
    base.add(r.o);
    return r;
  };
  const impresos = [frente, marcaA("A1", 4.0), marcaA("A2", -4.0)];
  if (document.fonts && document.fonts.load) {
    Promise.all(["600 20px 'IBM Plex Sans'", "500 20px 'IBM Plex Sans'"].map((f) => document.fonts.load(f)))
      .then(() => { impresos.forEach((r) => r.pintar()); pedirCuadro(); }).catch(() => {});
  }

  scene.add(riel, base, nucleo, bobina, gRetorno, armadura, porta, gContacto, puentes, fijos, cuerpo, tapa, lineas);

  /* ---------- Guion: un estado por sección ---------- */

  // yaw/pitch en grados; r = radio que debe caber; c = centro; abre = despiece; corta = sección; saca = riel separado
  const guion = [
    { yaw: -34, pitch: 16, r: 5.7, c: [0, 0, 4], abre: 0, corta: 0, saca: 0 },
    { yaw: 14, pitch: 12, r: 5.9, c: [0, 0, 5], abre: 0, corta: 0, saca: 0 },
    { yaw: -148, pitch: 14, r: 6.4, c: [0, 0, 2], abre: 0, corta: 0, saca: 1 },
    { yaw: -58, pitch: 18, r: 11.4, c: [0, 0, 6.9], abre: 1, corta: 0, saca: 0 },
    { yaw: -66, pitch: 13, r: 5.3, c: [0, 0, 4], abre: 0, corta: 1, saca: 0 },
    { yaw: -72, pitch: 12, r: 5.0, c: [0, 0, 4.2], abre: 0, corta: 1, saca: 0 },
    { yaw: -56, pitch: 16, r: 5.3, c: [0, 0, 4.2], abre: 0, corta: 1, saca: 0 },
    { yaw: 28, pitch: 14, r: 5.9, c: [0, 0, 4], abre: 0, corta: 0, saca: 0 },
  ];
  const ENERGIZA = 5, RETIENE = 6;

  // Desplazamiento de cada grupo en el despiece
  const reparto = [[riel, -6.5], [base, -5.2], [nucleo, -1.9], [gRetorno, -1.9], [bobina, 0.4], [armadura, 2.6], [porta, 4.0],
    [fijos, 5.6], [puentes, 6.6], [gContacto, 6.6], [cuerpo, 8.0], [tapa, 9.0]];

  // Etiquetas: paso, texto, punto (con su grupo) y desplazamiento en px
  const marcas = [
    [1, "Entrada de fuerza", tapa, [-0.525, 3.3, 6.8], [30, -74]],
    [1, "Salida de fuerza", tapa, [-0.525, -3.3, 6.8], [-40, 46]],
    [1, "Auxiliar", tapa, [1.575, 3.3, 6.8], [84, 8]],
    [1, "Bobina", base, [-1.575, 4.1, 4.6], [-74, 6]],
    [2, "Enganche fijo", base, [-1.2, 2.0, -0.3], [30, -62]],
    [2, "Corredera", base, [0, -4.6, -0.3], [40, 24]],
    [2, "Riel DIN 35 mm", riel, [-2.6, -0.6, -0.75], [20, 90]],
    [3, "Base", base, [0, 4.35, 2.5], [0, -30]],
    [3, "Núcleo", nucleo, [0, -2.6, 1.2], [0, 56]],
    [3, "Bobina", bobina, [0, 1.7, 2.6], [0, -66]],
    [3, "Armadura", armadura, [0, -2.6, 4], [-14, 104]],
    [3, "Portacontactos", porta, [0, 3.45, 4.8], [0, -40]],
    [3, "Contactos", fijos, [0, -3.45, 5.9], [16, 44]],
    [3, "Tapa", tapa, [0, 2.35, 7.6], [0, -52]],
    [4, "Entrehierro", armadura, [-0.8, 2.2, 2.33], [-30, -100]],
    [4, "Bobina", bobina, [-1.3, -0.9, 2.2], [-50, 110]],
    [4, "Espira de sombra", nucleo, [-0.84, -2.2, 2.5], [-10, 84]],
    [4, "Puente móvil", puentes, [-1.7, 0.6, 6.2], [40, -120]],
    [4, "Contacto fijo", fijos, [-1.7, -2.0, 5.8], [40, 96]],
    [5, "Flujo magnético", nucleo, [-0.9, 2.2, 1.6], [-30, -90]],
    [5, "Corriente al motor", fijos, [-1.7, 2.3, 5.8], [40, -84]],
  ].map(([paso, txt, g, p, d]) => {
    const span = document.createElement("span"), linea = document.createElement("i");
    span.textContent = txt;
    $("marcas").append(linea, span);
    return { paso, g, p: V(...p), d, span, linea, ancho: 0, alto: 0 };
  });

  /* ---------- Scroll ---------- */

  const secciones = [...document.querySelectorAll("#pasos section")];
  const secuencia = [...$("secuencia").children];
  let ancho = 1, alto = 1, angosto = false;
  let tramos = [];

  function medir() {
    ancho = escena.clientWidth; alto = escena.clientHeight;
    angosto = matchMedia("(max-width: 820px)").matches;
    renderer.setSize(ancho, alto, false);
    camera.aspect = ancho / alto;
    // En pantalla ancha el texto ocupa la izquierda: corre el modelo a la derecha.
    if (angosto) camera.clearViewOffset();
    else camera.setViewOffset(ancho, alto, -ancho * 0.2, 0, ancho, alto);
    camera.updateProjectionMatrix();
    tramos = secciones.map((s) => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
    marcas.forEach((m) => { m.ancho = m.span.offsetWidth; m.alto = m.span.offsetHeight; });
    pedirCuadro();
  }

  // Posición continua en el guion: entero = centro de esa sección
  function leerScroll() {
    const ref = scrollY + (angosto ? alto + (innerHeight - alto) * 0.5 : innerHeight * 0.5);
    let i = tramos.findIndex(([y, h]) => ref < y + h);
    if (i < 0) i = tramos.length - 1;
    const p = clamp((ref - tramos[i][0]) / tramos[i][1]);
    const v = clamp(i + p - 0.5, 0, tramos.length - 1);
    const k = Math.min(Math.floor(v), tramos.length - 2);
    const [y5, h5] = tramos[ENERGIZA];
    return { t: k + smooth(0.27, 0.73, v - k), cierre: clamp(((ref - y5) / h5 - 0.3) / 0.42) };
  }

  /* ---------- Giro con arrastre o flechas ---------- */

  const giro = { yaw: 0, pitch: 0, paso: 0 };
  let agarre = null;
  let tocado = false;
  const usado = () => { tocado = true; };
  escena.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    agarre = { x: e.clientX, y: e.clientY, yaw: giro.yaw, pitch: giro.pitch };
    escena.setPointerCapture(e.pointerId);
  });
  escena.addEventListener("pointermove", (e) => {
    if (!agarre) return;
    giro.yaw = agarre.yaw - (e.clientX - agarre.x) * 0.45;
    if (e.pointerType === "mouse") giro.pitch = clamp(agarre.pitch + (e.clientY - agarre.y) * 0.3, -70, 60);
    if (Math.abs(e.clientX - agarre.x) > 6) usado();
    pedirCuadro();
  });
  ["pointerup", "pointercancel"].forEach((n) => escena.addEventListener(n, () => { agarre = null; }));
  escena.addEventListener("keydown", (e) => {
    const d = { ArrowLeft: -12, ArrowRight: 12 }[e.key];
    if (!d) return;
    e.preventDefault();
    giro.yaw += d;
    usado();
    pedirCuadro();
  });

  /* ---------- Cuadro ---------- */

  const vista = { t: 0, cierre: 0, s: 0, yaw: 0, pitch: 0 };
  const tmp = V(0, 0, 0);
  let pendiente = false, previo = 0;
  pedirCuadro = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } };

  function cuadro(ahora) {
    pendiente = false;
    const dt = Math.min(0.05, (ahora - previo) / 1000 || 0.016);
    previo = ahora;
    let vivo = false;
    // Acercamiento exponencial; con movimiento reducido salta directo.
    const seguir = (o, k, meta, ritmo) => {
      const d = meta - o[k];
      if (quieto.matches || Math.abs(d) < 0.0005) { o[k] = meta; return; }
      o[k] += d * (1 - Math.exp(-dt * ritmo));
      vivo = true;
    };

    const sc = leerScroll();
    seguir(vista, "t", quieto.matches ? Math.round(sc.t) : sc.t, 9);
    seguir(vista, "cierre", sc.cierre, 12);
    const t = vista.t, i = Math.min(Math.floor(t), guion.length - 2), f = t - i;
    const paso = Math.round(t);
    if (paso !== giro.paso) { // al cambiar de sección, el giro manual vuelve a cero por el camino corto
      const vuelta = Math.round(giro.yaw / 360) * 360;
      giro.yaw -= vuelta; vista.yaw -= vuelta;
      giro.paso = paso;
      if (!agarre) giro.yaw = giro.pitch = 0;
    }
    seguir(vista, "yaw", giro.yaw, 10);
    seguir(vista, "pitch", giro.pitch, 10);

    const A = guion[i], B = guion[i + 1];
    const val = (k) => mix(A[k], B[k], f);

    // Estado electromagnético
    let tension, meta;
    if (paso === ENERGIZA) { tension = smooth(0, 0.12, vista.cierre); meta = clamp((vista.cierre - 0.2) / 0.7); }
    else if (paso === RETIENE) { tension = mando.k1 ? 1 : 0; meta = tension; }
    else { tension = 0; meta = 0; }
    seguir(vista, "s", meta, paso === RETIENE ? 26 : 16);
    const s = vista.s, d = RECORRIDO * (1 - s), dp = Math.max(0, d - SOBRECARRERA);
    const cerrados = d <= SOBRECARRERA + 0.003;
    const corriente = cerrados && tension > 0;

    // Posiciones: despiece más carrera
    const abre = val("abre");
    reparto.forEach(([g, z]) => { g.position.z = z * abre; });
    riel.position.z -= 2.4 * val("saca");
    armadura.position.z += d;
    porta.position.z += d;
    puentes.position.z += dp;
    gContacto.position.z += dp;
    resContacto.forEach((r) => { r.scale.z = (0.92 + d - dp) / 0.92; });
    resRetorno.forEach((r) => { r.scale.z = (3.9 + d) / 3.9; });

    corte.constant = mix(3.6, -2.02, val("corta"));
    flujo.opacity = tension * smooth(0.4, 0.9, val("corta"));
    lineas.visible = flujo.opacity > 0.01;
    polo.forEach((m) => {
      m.color.set(corriente ? "#0a6f9e" : "#d8b98a");
      m.emissiveIntensity = corriente ? 0.55 : 0;
    });

    if (paso === ENERGIZA) {
      [tension > 0.5, corriente, s > 0.985].forEach((v, n) => secuencia[n].classList.toggle("si", v));
    }

    // Cámara
    const yaw = (val("yaw") + vista.yaw) * Math.PI / 180;
    const pitch = clamp(val("pitch") + vista.pitch, -60, 80) * Math.PI / 180;
    const util = angosto ? camera.aspect : camera.aspect * 0.6;
    const dist = val("r") / Math.sin((camera.fov / 2) * Math.PI / 180) / Math.min(1, util);
    const c = [0, 1, 2].map((n) => mix(A.c[n], B.c[n], f));
    camera.position.set(
      c[0] + Math.sin(yaw) * Math.cos(pitch) * dist,
      c[1] + Math.sin(pitch) * dist,
      c[2] + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(c[0], c[1], c[2]);
    sol.position.set(camera.position.x * 0.5 - 6, 16, camera.position.z * 0.5 + 8);
    scene.updateMatrixWorld();

    // Etiquetas
    $("pista").classList.toggle("lista", tocado || paso > 0);
    const girado = Math.abs(vista.yaw) + Math.abs(vista.pitch);
    const esc = angosto ? 0.55 : 1;
    marcas.forEach((m) => {
      let o = m.paso === paso ? 1 - smooth(0.12, 0.35, Math.abs(t - m.paso)) : 0;
      o *= 1 - smooth(35, 60, girado);
      if (m.paso === ENERGIZA) o *= m.g === fijos ? (corriente ? 1 : 0) : tension;
      m.span.style.opacity = m.linea.style.opacity = o;
      if (!o) return;
      tmp.copy(m.p); m.g.localToWorld(tmp); tmp.project(camera);
      const x = (tmp.x + 1) / 2 * ancho, y = (1 - tmp.y) / 2 * alto;
      const lx = clamp(x + m.d[0] * esc, m.ancho / 2 + 6, ancho - m.ancho / 2 - 6);
      const ly = clamp(y + m.d[1] * esc, m.alto / 2 + 4, alto - m.alto / 2 - 4);
      m.span.style.transform = `translate(${lx - m.ancho / 2}px, ${ly - m.alto / 2}px)`;
      m.linea.style.height = Math.hypot(lx - x, ly - y) + "px";
      m.linea.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(x - lx, ly - y)}rad)`;
    });

    renderer.render(scene, camera);
    if (vivo) pedirCuadro();
  }

  addEventListener("scroll", pedirCuadro, { passive: true });
  const observador = new ResizeObserver(medir);
  observador.observe(escena);
  observador.observe($("pasos"));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir);
  medir();
  const inicial = leerScroll();
  vista.t = inicial.t; vista.cierre = inicial.cierre;
  giro.paso = Math.round(inicial.t);
})();
