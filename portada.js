/* Portada: una sola escena que se rearma al bajar.
   La esfera tiene 90 aristas; cada una va partida en 6 tramos y esos 540 tramos
   se reordenan para formar cada figura:
     0 esfera · 1 fase (hélice) · 2 trifásica · 3 anillo · 4 semilla de la vida · 5 esfera
   1 unidad es arbitraria; x = ancho, y = alto, z = hacia quien mira. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let pedirCuadro = () => {};
  let alCambiarTema = () => {};

  /* ---------- Tema ---------- */

  function ponerTema(t, guardar) {
    raiz.setAttribute("data-theme", t);
    if (guardar) try { localStorage.setItem("ea-theme", t); } catch (e) {}
    $("theme-day").setAttribute("aria-pressed", String(t === "day"));
    $("theme-night").setAttribute("aria-pressed", String(t === "night"));
    alCambiarTema();
  }
  $("theme-day").addEventListener("click", () => ponerTema("day", true));
  $("theme-night").addEventListener("click", () => ponerTema("night", true));
  ponerTema(raiz.getAttribute("data-theme") === "day" ? "day" : "night", false);

  /* ---------- Capítulos ---------- */

  const secciones = [...document.querySelectorAll("main > section")];
  const enlaces = [...document.querySelectorAll(".capitulos a")];
  let tramos = [];
  const medirTramos = () => {
    tramos = secciones.map((s) => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
  };

  function marcarCapitulo() {
    const ref = scrollY + innerHeight * 0.5;
    let i = tramos.findIndex(([y, h]) => ref < y + h);
    if (i < 0) i = tramos.length - 1;
    enlaces.forEach((a) => {
      if (a.hash === "#" + secciones[i].id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  // Direcciones antiguas de las pestañas: #subestaciones y #substat/loquesea
  function seguirHash() {
    const clave = location.hash.slice(1).split("/")[0].toLowerCase();
    const id = clave === "subestaciones" ? "substat" : clave;
    if (id && "#" + id !== location.hash && secciones.some((s) => s.id === id)) $(id).scrollIntoView();
  }
  addEventListener("hashchange", seguirHash);

  /* ---------- Anillo: seis interruptores, seis circuitos ---------- */

  const anillo = { abiertos: [false, false, false, false, false, false], tocado: false };
  const botones = [...document.querySelectorAll("#interruptores button")];

  // El interruptor k queda entre los circuitos k y k+1. Devuelve las partes en que se corta el anillo.
  function partesDelAnillo(abiertos) {
    const cortes = abiertos.flatMap((v, k) => (v ? [k] : []));
    if (cortes.length < 2) return [[0, 1, 2, 3, 4, 5]];
    return cortes.map((k, n) => {
      const fin = cortes[(n + 1) % cortes.length], parte = [];
      for (let c = (k + 1) % 6; ; c = (c + 1) % 6) { parte.push(c); if (c === fin) break; }
      return parte;
    });
  }

  function contarAnillo() {
    const { abiertos } = anillo, n = abiertos.filter(Boolean).length;
    botones.forEach((b, k) => b.setAttribute("aria-pressed", String(abiertos[k])));
    const nombre = (p) => (p.length === 1 ? `C${p[0] + 1}` : `C${p[0] + 1} a C${p[p.length - 1] + 1}`);
    $("estado-anillo").textContent =
      n === 0 ? "Anillo cerrado. Cada circuito tiene dos caminos."
      : n === 1 ? `52-${abiertos.indexOf(true) + 1} abierto. Los seis circuitos siguen unidos.`
      : n === 6 ? "Todo abierto. Cada circuito quedó solo."
      : `El anillo quedó en ${n} partes: ${partesDelAnillo(abiertos).map(nombre).join("; ")}.`;
    pedirCuadro();
  }
  botones.forEach((b, k) => b.addEventListener("click", () => {
    anillo.tocado = true;
    anillo.abiertos[k] = !anillo.abiertos[k];
    contarAnillo();
  }));
  contarAnillo();

  /* ---------- Escena ---------- */

  const escena = $("escena");
  let renderer = null;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { /* sin WebGL la página se lee igual */ }

  if (!renderer) {
    const alMover = () => { medirTramos(); marcarCapitulo(); };
    addEventListener("scroll", alMover, { passive: true });
    addEventListener("resize", alMover);
    alMover();
    seguirHash();
    return;
  }

  raiz.classList.add("con3d");
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  escena.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(22, 1, 0.5, 200);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  {
    const estudio = new THREE.Scene();
    const panel = (c, i, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); estudio.add(m);
    };
    estudio.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60),
      new THREE.MeshBasicMaterial({ color: "#485199", side: THREE.BackSide })));
    panel("#ffffff", 6, 26, 12, 0, 24, 8);
    panel("#A5E1FA", 4, 10, 30, -24, 2, 10);
    panel("#E3CA75", 5, 12, 26, 24, 0, 8);
    panel("#EAEEF4", 2, 30, 8, 0, -22, 14);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(estudio, 0.03).texture;
    pm.dispose();
  }
  const sol = new THREE.DirectionalLight("#ffffff", 1.6);
  sol.position.set(-6, 9, 12);
  scene.add(sol);

  /* ---------- Figuras: 540 tramos, 60 nodos ---------- */

  const N = 540, NODOS = 60;
  const ORO = 0, CELESTE = 1, INDIGO = 2, ACERO = 3;
  const TINTAS = {
    night: ["#E3CA75", "#0ED1FF", "#7C86E0", "#ADBAD1"],
    day: ["#CEB143", "#0ED1FF", "#5A64BF", "#8E9BB5"],
  };

  // Lápiz: encadena tramos y anota su color, grosor, avance en la cadena y si lleva corriente.
  function lapiz() {
    const f = {
      a: new Float32Array(N * 3), b: new Float32Array(N * 3), color: new Uint8Array(N), grosor: new Float32Array(N),
      avance: new Float32Array(N), viva: new Float32Array(N), nodos: new Float32Array(NODOS * 4), tinta: new Uint8Array(NODOS),
    };
    let n = 0, m = 0;
    f.curva = (punto, cuantos, color, grosor, viva = 1, cerrada = false) => {
      for (let i = 0; i < cuantos; i++, n++) {
        f.a.set(punto(i / cuantos), n * 3);
        f.b.set(punto((i + 1) / cuantos), n * 3);
        f.color[n] = color; f.grosor[n] = grosor; f.viva[n] = viva;
        f.avance[n] = cerrada ? 0.5 : (i + 0.5) / cuantos;
      }
    };
    f.recta = (p, q, ...resto) => f.curva((t) => [0, 1, 2].map((k) => mix(p[k], q[k], t)), ...resto);
    f.nodo = (p, r, tinta) => { f.nodos.set([...p, r], m * 4); f.tinta[m++] = tinta; };
    f.lista = () => { if (n !== N) throw new Error(`La figura usa ${n} tramos y debe usar ${N}`); return f; };
    return f;
  }

  /* Esfera: icosaedro truncado, con un hexágono de frente como en el ícono del sitio. */
  const R_ESFERA = 3;
  const cuerpo = (() => {
    const o = (1 + Math.sqrt(5)) / 2;
    const ico = [];
    [-1, 1].forEach((s) => [-o, o].forEach((t) => ico.push(V(0, s, t), V(s, t, 0), V(t, 0, s))));
    const vecinos = (p, q) => Math.abs(p.distanceTo(q) - 2) < 1e-6;
    const triangulos = [];
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++)
      if (vecinos(ico[i], ico[j]) && vecinos(ico[j], ico[k]) && vecinos(ico[i], ico[k])) triangulos.push([i, j, k]);
    const tercio = (i, j) => ico[i].clone().lerp(ico[j], 1 / 3);
    const caras = triangulos.map((t) => t.flatMap((i) => t.filter((j) => j !== i).map((j) => tercio(i, j))));
    ico.forEach((p, i) => caras.push(ico.flatMap((q, j) => (i !== j && vecinos(p, q) ? [tercio(i, j)] : []))));

    const centro = (c) => c.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / c.length);
    const z = centro(caras[0]).normalize();
    const y = caras[0][0].clone().addScaledVector(z, -caras[0][0].dot(z)).normalize();
    const giro = new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z).transpose();
    const escala = R_ESFERA / caras[0][0].length();

    const listas = caras.map((c) => {
      const pts = c.map((p) => p.clone().applyMatrix4(giro).multiplyScalar(escala));
      const m = centro(pts), n = m.clone().normalize();
      const u = pts[0].clone().sub(m).normalize(), v = n.clone().cross(u);
      const angulo = (p) => { const d = p.clone().sub(m); return (Math.atan2(d.dot(v), d.dot(u)) + TAU) % TAU; };
      const orden = pts.map((p) => [(angulo(p) + 1e-6) % TAU, p]).sort((p, q) => p[0] - q[0]).map(([, p]) => p);
      return { pts: orden, m, n, u, v };
    });
    const aristas = new Map(), vertices = new Map();
    const clave = (p) => p.toArray().map((k) => (Math.round(k * 1e4) + 0)).join();
    listas.forEach(({ pts }) => pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      vertices.set(clave(p), p);
      aristas.set([clave(p), clave(q)].sort().join("|"), [p, q]);
    }));
    return { caras: listas, aristas: [...aristas.values()], vertices: [...vertices.values()] };
  })();

  function figuraEsfera() {
    const f = lapiz();
    [...cuerpo.aristas].sort(([a, b], [c, d]) => c.y + d.y - a.y - b.y)
      .forEach(([p, q]) => f.recta(p.toArray(), q.toArray(), 6, ORO, 0.035));
    cuerpo.vertices.forEach((p) => f.nodo(p.toArray(), 0.07, ORO));
    return f.lista();
  }

  /* Fase: el círculo que avanza. z hacia atrás es el tiempo ya pasado. */
  const R_FASE = 2, LARGO = 12, VUELTAS = 2.5, PERIODO = LARGO / VUELTAS;
  const giroEn = (fase, t, r = R_FASE) => {
    const a = Math.PI / 2 + fase - t * VUELTAS * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r, -t * LARGO];
  };
  function figuraFase() {
    const f = lapiz();
    f.curva((t) => giroEn(0, t), 480, CELESTE, 0.045);
    f.recta([0, 0, 0.6], [0, 0, -LARGO - 0.6], 60, ACERO, 0.014, 0);
    for (let i = 0; i < NODOS; i++) f.nodo(giroEn(0, i / NODOS), i % 24 ? 0.06 : 0.12, i % 24 ? CELESTE : ORO); // uno cada 15°
    return f.lista();
  }

  /* Trifásica: tres hélices a 120°; en el corte frontal, el triángulo y la estrella inscritos. */
  const TINTA_FASE = [CELESTE, INDIGO, ACERO];
  const vertice = (k, r = R_FASE) => { const a = Math.PI / 2 - (k * TAU) / 3; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  function figuraTrifasica() {
    const f = lapiz();
    for (let k = 0; k < 3; k++) f.curva((t) => giroEn(-(k * TAU) / 3, t), 100, TINTA_FASE[k], 0.026);
    for (let k = 0; k < 3; k++) f.recta(vertice(k), vertice((k + 1) % 3), 30, CELESTE, 0.06);
    for (let k = 0; k < 3; k++) f.recta([0, 0, 0], vertice(k), 20, ORO, 0.05);
    f.curva((t) => [Math.cos(t * TAU) * R_FASE, Math.sin(t * TAU) * R_FASE, 0], 90, ACERO, 0.018, 0, true);
    for (let k = 0; k < 3; k++) f.nodo(vertice(k), 0.14, ORO);
    f.nodo([0, 0, 0], 0.14, ORO);
    return f.lista();
  }

  /* Anillo: seis lados de tres conductores, seis salidas y la malla de tierra debajo. */
  const R_ANILLO = 2.7, ALTO_ANILLO = 0.7, SUELO = -1.3;
  const esquina = (k, r = R_ANILLO, y = ALTO_ANILLO) => [Math.sin((k * TAU) / 6) * r, y, Math.cos((k * TAU) / 6) * r];
  const LADO_DE = new Int8Array(N).fill(-1); // tramos que desaparecen al abrir cada interruptor
  function figuraAnillo() {
    const f = lapiz();
    let n = 0;
    for (let k = 0; k < 6; k++) for (let c = -1; c <= 1; c++) {
      f.recta(esquina(k, R_ANILLO + c * 0.15), esquina(k + 1, R_ANILLO + c * 0.15), 10, CELESTE, 0.03);
      for (let i = 3; i < 7; i++) LADO_DE[n + i] = k;
      n += 10;
    }
    for (let k = 0; k < 6; k++) for (let c = -1; c <= 1; c++) {
      const p = esquina(k, R_ANILLO + c * 0.15), q = esquina(k, 4.3), s = [q[2] / 4.3 * c * 0.15, 0, -q[0] / 4.3 * c * 0.15];
      f.recta(p, q.map((v, j) => v + s[j]), 5, ORO, 0.026);
    }
    for (let i = 0; i < 9; i++) {
      const d = -3.6 + i * 0.9;
      f.recta([d, SUELO, -3.6], [d, SUELO, 3.6], 15, INDIGO, 0.018, 0);
      f.recta([-3.6, SUELO, d], [3.6, SUELO, d], 15, INDIGO, 0.018, 0);
    }
    for (let k = 0; k < 6; k++) { f.nodo(esquina(k), 0.22, ORO); f.nodo(esquina(k, 4.35), 0.13, ORO); }
    return f.lista();
  }

  /* Semilla de la vida: un círculo por aparato. */
  const R_SEMILLA = 1.5;
  const petalo = (k, r = R_SEMILLA) => (k === 0 ? [0, 0] : [Math.cos(Math.PI / 2 - ((k - 1) * TAU) / 6) * r, Math.sin(Math.PI / 2 - ((k - 1) * TAU) / 6) * r]);
  function figuraSemilla() {
    const f = lapiz();
    for (let k = 0; k < 7; k++) {
      const [x, y] = petalo(k);
      const z = k * -1.3;
      f.curva((t) => [x + Math.cos(t * TAU) * R_SEMILLA, y + Math.sin(t * TAU) * R_SEMILLA, z], 66, k > 0 && k < 5 ? CELESTE : ORO, 0.022, 1, true);
    }
    f.curva((t) => [Math.cos(t * TAU) * R_SEMILLA * 2, Math.sin(t * TAU) * R_SEMILLA * 2, 0], 78, ACERO, 0.012, 0, true);
    for (let k = 0; k < 6; k++) {
      const a = (k * TAU) / 6, r = R_SEMILLA * Math.sqrt(3);
      f.nodo([Math.cos(a) * r, Math.sin(a) * r, 0], 0.06, ORO);
    }
    return f.lista();
  }

  const esferaF = figuraEsfera();
  const figuras = [esferaF, figuraFase(), figuraTrifasica(), figuraAnillo(), figuraSemilla(), esferaF];

  /* ---------- Mallas ---------- */

  // El color de cada tramo también emite: así se lee como conductor energizado.
  const materialTramo = (brillo) => {
    const m = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.32 });
    m.userData.brillo = { value: brillo };
    m.onBeforeCompile = (s) => {
      s.uniforms.brillo = m.userData.brillo;
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float brillo;")
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * brillo;");
    };
    return m;
  };
  function instancias(geo, material, cuantas) {
    const m = new THREE.InstancedMesh(geo, material, cuantas);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cuantas * 3).fill(1), 3);
    m.frustumCulled = false;
    return m;
  }
  const matTramo = materialTramo(0.4);
  const varas = instancias(new THREE.CylinderGeometry(1, 1, 1, 8), matTramo, N);
  const bolas = instancias(new THREE.SphereGeometry(1, 20, 14), matTramo, NODOS);
  scene.add(varas, bolas);

  // Pulsos de corriente
  const PULSOS = 90;
  const geoPulsos = new THREE.BufferGeometry();
  const posPulso = new THREE.BufferAttribute(new Float32Array(PULSOS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const tamPulso = new THREE.BufferAttribute(new Float32Array(PULSOS), 1).setUsage(THREE.DynamicDrawUsage);
  geoPulsos.setAttribute("position", posPulso);
  geoPulsos.setAttribute("tam", tamPulso);
  const matPulso = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color("#A5E1FA") }, escala: { value: 1 } },
    vertexShader: `attribute float tam; uniform float escala;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = tam * escala / -p.z; }`,
    fragmentShader: `uniform vec3 color;
      void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 2.2) + smoothstep(0.3, 0.14, d); if (a < 0.01) discard; gl_FragColor = vec4(color, min(a, 1.0)); }`,
    transparent: true, depthWrite: false,
  });
  const pulsos = new THREE.Points(geoPulsos, matPulso);
  pulsos.frustumCulled = false;
  scene.add(pulsos);

  // Caras de la esfera: marco biselado y vidrio con trazado.
  function vidrio(lados, fondo, borde, trazo) {
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const g = c.getContext("2d");
    g.translate(256, 256);
    const d = g.createRadialGradient(0, 0, 10, 0, 0, 256);
    d.addColorStop(0, fondo); d.addColorStop(1, borde);
    g.fillStyle = d; g.fillRect(-256, -256, 512, 512);
    const punto = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    g.strokeStyle = trazo; g.lineWidth = 2; g.globalAlpha = 0.75;
    if (lados === 6) { // flor: siete círculos
      for (let k = 0; k < 7; k++) {
        const [x, y] = petalo(k, 78);
        g.beginPath(); g.arc(x, y, 78, 0, TAU); g.stroke();
      }
      g.beginPath(); g.arc(0, 0, 156, 0, TAU); g.stroke();
    } else { // pentagrama
      g.beginPath();
      for (let k = 0; k <= 5; k++) { const a = ((k * 2) % 5) * TAU / 5; g.lineTo(Math.cos(a) * 190, Math.sin(a) * 190); }
      g.stroke();
      g.beginPath(); g.arc(0, 0, 190, 0, TAU); g.stroke();
    }
    g.globalAlpha = 1;
    for (let k = 0; k < lados; k++) for (let j = 1; j < 7; j++) {
      const a = (k * TAU) / lados;
      punto(Math.cos(a) * j * 31, Math.sin(a) * j * 31, j === 6 ? 7 : 2.6, "#EAEEF4");
    }
    punto(0, 0, 15, "#EAEEF4");
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({
      map: t, emissiveMap: t, emissive: "#ffffff", emissiveIntensity: 0.55,
      metalness: 0.2, roughness: 0.22, transparent: true, side: THREE.DoubleSide,
    });
  }
  const vidrios = {
    centro: vidrio(6, "#0ED1FF", "#485199", "#EAEEF4"),
    hex: vidrio(6, "#485199", "#1c1c28", "#E3CA75"),
    pent: vidrio(5, "#5A64BF", "#262636", "#A5E1FA"),
  };
  const marco = new THREE.MeshStandardMaterial({ color: "#63627C", metalness: 0.75, roughness: 0.35, side: THREE.DoubleSide, transparent: true });
  const marcoOro = new THREE.MeshStandardMaterial({ color: "#E3CA75", metalness: 0.8, roughness: 0.3, emissive: "#CEB143", emissiveIntensity: 0.35, side: THREE.DoubleSide, transparent: true });
  const matCaras = [...Object.values(vidrios), marco, marcoOro];

  function geometria(pos, uv) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    if (uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.computeVertexNormals();
    return g;
  }
  const caras = cuerpo.caras.map(({ pts, m, n, u, v }, i) => {
    const dentro = pts.map((p) => m.clone().lerp(p, 0.76).addScaledVector(n, -0.2));
    const fondo = m.clone().addScaledVector(n, -0.2);
    const bisel = [], tapa = [], uv = [];
    const radio = pts[0].distanceTo(m) * 0.76;
    const llevar = (p) => { const d = p.clone().sub(fondo); return [0.5 + (d.dot(u) / radio) * 0.44, 0.5 + (d.dot(v) / radio) * 0.44]; };
    pts.forEach((p, k) => {
      const j = (k + 1) % pts.length, q = pts[j], a = dentro[k], b = dentro[j];
      [p, q, b, p, b, a].forEach((w) => bisel.push(...w.toArray()));
      [fondo, a, b].forEach((w) => { tapa.push(...w.toArray()); uv.push(...llevar(w)); });
    });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geometria(bisel), i === 0 ? marcoOro : marco),
      new THREE.Mesh(geometria(tapa, uv), i === 0 ? vidrios.centro : pts.length === 6 ? vidrios.hex : vidrios.pent));
    scene.add(g);
    return { g, n };
  });

  // Disco de luz detrás de la esfera, como en el ícono
  const matDisco = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  const discos = Object.fromEntries([["night", ["#EAEEF4", "#E3CA75", "#5A64BF"]], ["day", ["#FFFFFF", "#E3CA75", "#A5E1FA"]]].map(([tema, tonos]) => {
    const c = document.createElement("canvas"); c.width = c.height = 1024;
    const g = c.getContext("2d");
    const l = g.createLinearGradient(0, 40, 0, 984);
    tonos.forEach((t, i) => l.addColorStop([0, 0.55, 1][i], t));
    g.fillStyle = l; g.beginPath(); g.arc(512, 512, 508, 0, TAU); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return [tema, t];
  }));
  const disco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matDisco);
  disco.renderOrder = -2;
  scene.add(disco);

  // Interruptores del anillo
  const cajas = Array.from({ length: 6 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.62),
      new THREE.MeshStandardMaterial({ color: "#485199", emissive: "#0ED1FF", metalness: 0.4, roughness: 0.35 }));
    const a = esquina(k), b = esquina(k + 1);
    m.position.set((a[0] + b[0]) / 2, ALTO_ANILLO, (a[2] + b[2]) / 2);
    m.rotation.y = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
    m.userData.abre = 0;
    scene.add(m);
    return m;
  });

  // Cotas: línea con remates, como en un plano
  const matCota = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false });
  function cota(p, q, remate) {
    const g = new THREE.Group();
    const vara = (a, b, r) => {
      const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), matCota);
      m.position.copy(a).addScaledVector(d, 0.5);
      if (Math.abs(d.z) > Math.abs(d.y)) m.rotation.x = Math.PI / 2;
      g.add(m);
    };
    vara(p, q, 0.014);
    [p, q].forEach((w) => vara(w.clone().sub(remate), w.clone().add(remate), 0.014));
    scene.add(g);
    return g;
  }
  const cotaPeriodo = cota(V(0, -2.6, -0.5 * PERIODO), V(0, -2.6, -1.5 * PERIODO), V(0, 0.2, 0));
  const cotaCresta = cota(V(0, 0, 0.6), V(0, R_FASE, 0.6), V(0, 0, 0.2));

  /* ---------- Encuadre por capítulo ---------- */

  const G = Math.PI / 180;
  // p = avance dentro del capítulo. r = medio alto que debe caber, c = centro de la vista.
  const poses = [
    (p) => ({ yaw: mix(-22, 0, smooth(0, 0.9, p)), pitch: mix(9, 0, p), r: mix(3.75, 3.4, p), c: [0, 0, 0] }),
    (p) => { const k = smooth(0.12, 0.85, p); return { yaw: mix(0, 84, k), pitch: mix(0, 5, k), r: mix(2.7, angosto ? 5.2 : 4.5, k), c: [0, 0, mix(0, angosto ? -4.2 : -3.4, k)] }; },
    (p) => { const k = smooth(0.1, 0.75, p); return { yaw: mix(84, 12, k), pitch: mix(5, 4, k), r: mix(angosto ? 5.2 : 4.5, 2.75, k), c: [0, mix(0, 0.15, k), mix(angosto ? -4.2 : -3.4, 0, k)] }; },
    (p) => ({ yaw: mix(-8, 46, p), pitch: mix(38, 30, p), r: angosto ? 4.9 : 4.4, c: [0, angosto ? -0.7 : -0.2, 0] }),
    (p) => { const k = smooth(0, 0.45, p); return { yaw: mix(46, 0, k), pitch: mix(16, 0, k), r: mix(4, 3.12, k), c: [0, 0, mix(-3, 0, k)] }; },
    () => ({ yaw: 0, pitch: 0, r: 3.9, c: [0, 0, 0] }),
  ];

  /* rótulos: [capítulo, texto, punto, desplazamiento en px, cuándo se ve] */
  const medio = (p, q) => p.map((v, i) => (v + q[i]) / 2);
  const rotulos = [
    [1, "311 V de cresta", [0, R_FASE, 0.6], [-6, -34], (p) => smooth(0.72, 0.86, p)],
    [1, "Una vuelta: 20 ms", [0, -2.6, -PERIODO], [0, 30], (p) => smooth(0.72, 0.86, p)],
    [2, "L1", vertice(0), [0, -30], (p) => smooth(0.66, 0.78, p)],
    [2, "L2", vertice(1), [30, 20], (p) => smooth(0.66, 0.78, p)],
    [2, "L3", vertice(2), [-30, 20], (p) => smooth(0.66, 0.78, p)],
    [2, "Neutro", [0, 0, 0], [0, 34], (p) => smooth(0.66, 0.78, p)],
    [2, "220 V", medio([0, 0, 0], vertice(0)), [-48, 0], (p) => smooth(0.72, 0.84, p)],
    [2, "380 V", medio(vertice(0), vertice(1)), [58, -14], (p) => smooth(0.72, 0.84, p)],
    [3, "Malla de tierra", [-3.6, SUELO, 3.6], [70, 34], (p) => smooth(0.05, 0.2, p)],
    ...cajas.map((_, k) => [3, `C${k + 1}`, esquina(k, 4.35), [0, -26], (p) => smooth(0.05, 0.2, p)]),
    ...cajas.map((_, k) => [3, `52-${k + 1}`, cajas[k].position.toArray(), [0, -34], () => cajas[k].userData.abre]),
  ].map(([cap, texto, p, d, ver]) => {
    const span = document.createElement("span"), linea = document.createElement("i");
    span.textContent = texto;
    $("marcas").append(linea, span);
    return { cap, p: V(...p), d, ver, span, linea, w: 0, h: 0 };
  });

  /* ---------- Medidas y scroll ---------- */

  let ancho = 1, alto = 1, angosto = false, ultimoCap = -1;
  const piezas = [...document.querySelectorAll(".semilla a")];
  const textos = secciones.map((s) => s.querySelector(".texto"));
  const semilla = document.querySelector(".semilla");

  function medir() {
    ancho = escena.clientWidth; alto = escena.clientHeight;
    angosto = matchMedia("(max-width: 820px)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, angosto ? 1.75 : 2));
    renderer.setSize(ancho, alto, false);
    camera.aspect = ancho / alto;
    // El texto va a la izquierda en pantalla ancha y abajo en teléfono: la figura se corre al espacio libre.
    if (angosto) camera.setViewOffset(ancho, alto, 0, alto * 0.18, ancho, alto);
    else camera.setViewOffset(ancho, alto, -ancho * 0.2, -28, ancho, alto);
    camera.updateProjectionMatrix();
    matPulso.uniforms.escala.value = renderer.domElement.height;
    medirTramos();
    rotulos.forEach((m) => { m.w = m.span.offsetWidth; m.h = m.span.offsetHeight; });
    marcarCapitulo();
    pedirCuadro();
  }

  // Capítulo, avance dentro de él y paso al siguiente (que ocurre mientras un texto sale y entra el otro).
  function ubicar(s) {
    for (let i = 0; i < tramos.length; i++) {
      const [y, h] = tramos[i], fin = y + Math.max(1, h - alto);
      if (s < fin || i === tramos.length - 1) return { i, p: clamp((s - y) / (fin - y)), f: 0 };
      const sig = tramos[i + 1][0];
      if (s < sig) return { i, p: 1, f: clamp((s - fin) / (sig - fin)) };
    }
    return { i: 0, p: 0, f: 0 };
  }

  /* ---------- Giro con arrastre ---------- */

  const giro = { yaw: 0, pitch: 0 };
  let agarre = null;
  escena.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    agarre = { x: e.clientX, y: e.clientY, yaw: giro.yaw, pitch: giro.pitch };
    escena.setPointerCapture(e.pointerId);
  });
  escena.addEventListener("pointermove", (e) => {
    if (!agarre) return;
    giro.yaw = agarre.yaw - (e.clientX - agarre.x) * 0.35;
    if (e.pointerType === "mouse") giro.pitch = clamp(agarre.pitch + (e.clientY - agarre.y) * 0.25, -50, 50);
    pedirCuadro();
  });
  ["pointerup", "pointercancel"].forEach((n) => escena.addEventListener(n, () => { agarre = null; }));

  /* ---------- Color según tema ---------- */

  let tintas = [];
  alCambiarTema = () => {
    const dia = raiz.getAttribute("data-theme") === "day";
    tintas = TINTAS[dia ? "day" : "night"].map((c) => new THREE.Color(c));
    matTramo.userData.brillo.value = dia ? 0.22 : 0.5;
    matTramo.metalness = dia ? 0.35 : 0.55;
    scene.environmentIntensity = dia ? 1.15 : 0.8;
    matPulso.uniforms.color.value.set(dia ? "#0ED1FF" : "#A5E1FA");
    matPulso.blending = dia ? THREE.NormalBlending : THREE.AdditiveBlending;
    matDisco.map = discos[dia ? "day" : "night"];
    matCota.color.set(dia ? "#63627C" : "#ADBAD1");
    matPulso.needsUpdate = matDisco.needsUpdate = true;
    pedirCuadro();
  };
  alCambiarTema();

  /* ---------- Cuadro ---------- */

  const A = new Float32Array(N * 3), B = new Float32Array(N * 3), GROSOR = new Float32Array(N), VIVA = new Float32Array(N);
  const vista = { s: scrollY, yaw: 0, pitch: 0 };
  const tmp = V(0, 0, 0);
  const ajuste = figuras.map(() => ({ cos: 1, sen: 0, z: 1 }));

  // Escribe en `sal` el punto k de la figura, con su giro en torno a z y su profundidad del momento.
  function leer(arreglo, k, aj, sal) {
    const x = arreglo[k], y = arreglo[k + 1];
    sal[0] = x * aj.cos - y * aj.sen; sal[1] = x * aj.sen + y * aj.cos; sal[2] = arreglo[k + 2] * aj.z;
  }
  const p1 = [0, 0, 0], p2 = [0, 0, 0];

  // Extremo n en camino de una figura a la otra, con una ola que lo saca de la línea recta.
  function llevar(origen, destino, sal, k, n, f, af, as) {
    const t = smooth(0, 1, f * 1.6 - (n / N) * 0.6), ola = Math.sin(t * Math.PI) * 0.9;
    leer(origen, k, af, p1);
    if (t > 0) { leer(destino, k, as, p2); for (let j = 0; j < 3; j++) p1[j] = mix(p1[j], p2[j], t); }
    sal[k] = p1[0] + Math.sin(n * 0.045) * ola;
    sal[k + 1] = p1[1] + Math.cos(n * 0.031) * ola;
    sal[k + 2] = p1[2] + Math.sin(n * 0.023 + 1) * ola;
  }

  function armar(i, f) {
    const F = figuras[i], S = figuras[Math.min(i + 1, 5)], af = ajuste[i], as = ajuste[Math.min(i + 1, 5)];
    const mv = varas.instanceMatrix.array, cv = varas.instanceColor.array;
    for (let n = 0; n < N; n++) {
      const k = n * 3, t = smooth(0, 1, f * 1.6 - (n / N) * 0.6);
      llevar(F.a, S.a, A, k, n, f, af, as);
      llevar(F.b, S.b, B, k, n + 1, f, af, as); // el final de un tramo sigue al comienzo del próximo
      let r = mix(F.grosor[n], S.grosor[n], t);
      VIVA[n] = mix(F.viva[n], S.viva[n], t);
      if (LADO_DE[n] >= 0) {
        const corte = 1 - cajas[LADO_DE[n]].userData.abre * (i === 3 ? 1 - t : i === 2 ? t : 0);
        r *= corte; VIVA[n] *= corte;
      }
      GROSOR[n] = r;

      // Matriz del cilindro: eje y a lo largo del tramo
      let dx = B[k] - A[k], dy = B[k + 1] - A[k + 1], dz = B[k + 2] - A[k + 2];
      const l = Math.hypot(dx, dy, dz) || 1e-6;
      dx /= l; dy /= l; dz /= l;
      let ux, uy, uz;
      if (Math.abs(dy) < 0.9) { const h = Math.hypot(dx, dz); ux = -dz / h; uy = 0; uz = dx / h; }
      else { const h = Math.hypot(dy, dz); ux = 0; uy = dz / h; uz = -dy / h; }
      const wx = uy * dz - uz * dy, wy = uz * dx - ux * dz, wz = ux * dy - uy * dx;
      const L = l + r * 0.6, m = n * 16;
      mv[m] = ux * r; mv[m + 1] = uy * r; mv[m + 2] = uz * r;
      mv[m + 4] = dx * L; mv[m + 5] = dy * L; mv[m + 6] = dz * L;
      mv[m + 8] = wx * r; mv[m + 9] = wy * r; mv[m + 10] = wz * r;
      mv[m + 12] = (A[k] + B[k]) / 2; mv[m + 13] = (A[k + 1] + B[k + 1]) / 2; mv[m + 14] = (A[k + 2] + B[k + 2]) / 2; mv[m + 15] = 1;

      const c1 = tintas[F.color[n]], c2 = tintas[S.color[n]];
      cv[k] = mix(c1.r, c2.r, t); cv[k + 1] = mix(c1.g, c2.g, t); cv[k + 2] = mix(c1.b, c2.b, t);
    }
    varas.instanceMatrix.needsUpdate = varas.instanceColor.needsUpdate = true;

    const mb = bolas.instanceMatrix.array, cb = bolas.instanceColor.array;
    for (let n = 0; n < NODOS; n++) {
      const t = smooth(0, 1, f * 1.6 - (n / NODOS) * 0.6), m = n * 16, k = n * 4;
      leer(F.nodos, k, af, p1); leer(S.nodos, k, as, p2);
      const r = mix(F.nodos[k + 3], S.nodos[k + 3], t);
      mb[m] = mb[m + 5] = mb[m + 10] = r; mb[m + 15] = 1;
      for (let j = 0; j < 3; j++) mb[m + 12 + j] = mix(p1[j], p2[j], t);
      const c1 = tintas[F.tinta[n]], c2 = tintas[S.tinta[n]];
      cb[n * 3] = mix(c1.r, c2.r, t); cb[n * 3 + 1] = mix(c1.g, c2.g, t); cb[n * 3 + 2] = mix(c1.b, c2.b, t);
    }
    bolas.instanceMatrix.needsUpdate = bolas.instanceColor.needsUpdate = true;
  }

  function moverPulsos(i, f, seg) {
    const F = figuras[f > 0.5 ? Math.min(i + 1, 5) : i];
    for (let n = 0; n < PULSOS; n++) {
      const s = (n * (N / PULSOS) + seg * 7) % N, k = Math.floor(s), q = s - k, j = k * 3;
      posPulso.setXYZ(n, mix(A[j], B[j], q), mix(A[j + 1], B[j + 1], q), mix(A[j + 2], B[j + 2], q));
      const orilla = Math.min(1, F.avance[k] * 8, (1 - F.avance[k]) * 8);
      tamPulso.setX(n, VIVA[k] * orilla * clamp(GROSOR[k] * 11, 0.2, 0.42) * 1.7);
    }
    posPulso.needsUpdate = tamPulso.needsUpdate = true;
  }

  let pendiente = false, previo = 0, reloj = 0;
  pedirCuadro = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } };

  function cuadro(ahora) {
    pendiente = false;
    const dt = Math.min(0.05, (ahora - previo) / 1000 || 0.016);
    previo = ahora;
    const calma = quieto.matches;
    if (!calma) reloj += dt;
    const seguir = (o, k, meta, ritmo) => {
      const d = meta - o[k];
      o[k] = calma || Math.abs(d) < 0.0005 ? meta : o[k] + d * (1 - Math.exp(-dt * ritmo));
    };

    if (Math.abs(scrollY - vista.s) > alto * 3) vista.s = scrollY; // saltos del menú: sin recorrer todo
    seguir(vista, "s", scrollY, 8);
    let { i, p, f } = ubicar(vista.s);
    if (calma) { i = Math.min(5, i + Math.round(f)); f = 0; p = i === 0 || i === 5 ? 0 : 1; }
    const e = smooth(0, 1, f), cap = f > 0.5 ? i + 1 : i;

    if (cap !== ultimoCap) { ultimoCap = cap; if (!agarre) giro.yaw = giro.pitch = 0; }
    seguir(vista, "yaw", giro.yaw, 9);
    seguir(vista, "pitch", giro.pitch, 9);

    // Avance propio de cada figura: la saliente queda al final; la entrante, al principio.
    const avance = (n) => (n === i ? p : n < i ? 1 : 0);
    const rotar = (n, a) => { ajuste[n].cos = Math.cos(a); ajuste[n].sen = Math.sin(a); };
    rotar(1, reloj * 0.7);
    rotar(2, (1 - smooth(0.1, 0.7, avance(2))) * -TAU);
    ajuste[2].z = 1 - 0.93 * smooth(0.3, 0.75, avance(2));
    ajuste[4].z = 1 - smooth(0, 0.42, avance(4));

    // Al llegar a la mitad del capítulo se abre un interruptor, salvo que ya hayan tocado los botones.
    if (!anillo.tocado) {
      const abrir = i === 3 && p > 0.4;
      if (abrir !== anillo.abiertos[0]) { anillo.abiertos[0] = abrir; contarAnillo(); }
    }
    const hayAnillo = i === 3 ? 1 - e : i === 2 ? e : 0;
    cajas.forEach((c, k) => {
      seguir(c.userData, "abre", anillo.abiertos[k] ? 1 : 0, 9);
      c.visible = hayAnillo > 0.02;
      c.scale.setScalar(Math.max(0.001, smooth(0.5, 1, hayAnillo)));
      c.position.y = ALTO_ANILLO + c.userData.abre * 0.55;
      c.material.emissiveIntensity = mix(0.45, 0, c.userData.abre);
    });

    armar(i, f);
    moverPulsos(i, f, reloj);

    // Esfera: las caras se separan al salir y vuelven al cerrar
    const abre = i === 0 ? mix(0.1 * smooth(0.2, 1, p), 1, e) : i === 4 ? 1 - e : i === 5 ? 0 : 1;
    const opaco = 1 - smooth(0.25, 0.8, abre);
    matCaras.forEach((m) => { m.opacity = opaco; m.depthWrite = opaco > 0.9; });
    caras.forEach(({ g, n }) => {
      g.visible = opaco > 0.01;
      g.position.copy(n).multiplyScalar(abre * 3.4);
    });

    // Cámara
    const P = poses[i](p), Q = poses[Math.min(i + 1, 5)](0);
    const val = (k) => mix(P[k], Q[k], e);
    const vaiven = i === 0 || i === 5 ? Math.sin(reloj * 0.35) * 9 * (1 - e) : 0;
    const yaw = (val("yaw") + vaiven + vista.yaw) * G, pitch = clamp(val("pitch") + vista.pitch, -70, 80) * G;
    const cabe = angosto ? Math.min(0.54, camera.aspect * 0.96) : Math.min(0.86, camera.aspect * 0.56);
    const dist = val("r") / Math.tan((camera.fov / 2) * G) / cabe;
    const c = [0, 1, 2].map((n) => mix(P.c[n], Q.c[n], e));
    camera.position.set(c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, c[1] + Math.sin(pitch) * dist, c[2] + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(c[0], c[1], c[2]);
    camera.updateMatrixWorld();

    const luz = i === 0 ? 1 - smooth(0, 0.6, f) : i === 4 ? smooth(0.4, 1, f) : i === 5 ? 1 : 0;
    disco.visible = luz > 0.01;
    matDisco.opacity = luz * 0.92;
    disco.quaternion.copy(camera.quaternion);
    disco.position.set(c[0], c[1], c[2]).addScaledVector(tmp.copy(camera.position).sub(disco.position).normalize(), -5);
    disco.scale.setScalar(R_ESFERA * 2 * 1.24 * (1 + 5 / dist) * mix(0.8, 1, luz));

    const enFase = i === 1 ? smooth(0.66, 0.84, p) * (1 - smooth(0, 0.3, f)) : 0;
    cotaPeriodo.visible = cotaCresta.visible = enFase > 0.01;
    matCota.opacity = enFase;

    // El texto que sale se apaga para no pelear con la figura que se arma
    textos.forEach((x, n) => { x.style.opacity = n === i && f > 0 ? 1 - smooth(0.05, 0.5, f) : 1; });

    // Rótulos
    const girado = Math.abs(vista.yaw) + Math.abs(vista.pitch);
    rotulos.forEach((m) => {
      const o = m.cap === i ? m.ver(p) * (1 - smooth(0, 0.25, f)) * (1 - smooth(50, 80, girado)) : 0;
      m.span.style.opacity = m.linea.style.opacity = o;
      if (o < 0.01) return;
      tmp.copy(m.p);
      tmp.project(camera);
      const x = ((tmp.x + 1) / 2) * ancho, y = ((1 - tmp.y) / 2) * alto, esc = angosto ? 0.75 : 1;
      const lx = clamp(x + m.d[0] * esc, m.w / 2 + 6, ancho - m.w / 2 - 6), ly = y + m.d[1] * esc;
      m.span.style.transform = `translate(${lx - m.w / 2}px, ${ly - m.h / 2}px)`;
      m.linea.style.height = Math.hypot(lx - x, ly - y) + "px";
      m.linea.style.transform = `translate(${x}px, ${y}px) rotate(${Math.atan2(x - lx, ly - y)}rad)`;
    });

    // Aparatos: cada enlace se posa en el centro de su círculo
    const ver = i === 4 ? smooth(0.4, 0.55, p) * (1 - smooth(0, 0.2, f)) : 0;
    semilla.style.opacity = ver;
    semilla.classList.toggle("lista", ver > 0.6);
    if (ver > 0) {
      const lado = (R_SEMILLA / Math.tan((camera.fov / 2) * G) / dist) * (alto / 2);
      semilla.style.setProperty("--r", lado + "px");
      piezas.forEach((a, k) => {
        const [x, y] = petalo(k);
        tmp.set(x, y, 0).project(camera);
        a.style.transform = `translate(${((tmp.x + 1) / 2) * ancho}px, ${((1 - tmp.y) / 2) * alto}px) translate(-50%, -50%)`;
      });
    }

    renderer.render(scene, camera);
    if (!calma && !document.hidden) pedirCuadro();
  }

  // Al enfocar un aparato con el teclado, lleva el capítulo a donde se ve armado.
  piezas.forEach((a) => a.addEventListener("focus", () => {
    if (semilla.classList.contains("lista") || !a.matches(":focus-visible")) return;
    const [y, h] = tramos[4];
    scrollTo({ top: y + (h - alto) * 0.8, behavior: "instant" });
  }));

  addEventListener("scroll", () => { marcarCapitulo(); pedirCuadro(); }, { passive: true });
  document.addEventListener("visibilitychange", pedirCuadro);
  quieto.addEventListener("change", pedirCuadro);
  const observador = new ResizeObserver(medir);
  observador.observe(escena);
  observador.observe(document.querySelector("main"));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medir);
  medir();
  // Los capítulos recién toman su alto: vuelve al que pedía la dirección.
  if (location.hash && !location.hash.includes("/")) {
    const destino = secciones.find((s) => "#" + s.id === location.hash);
    if (destino) destino.scrollIntoView();
  }
  seguirHash();
  vista.s = scrollY;
})();
