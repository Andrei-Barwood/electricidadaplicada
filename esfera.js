/* La esfera y los 3800 circuitos: portada del sitio web.
   Al abrir solo está la esfera. Hay que bajar un buen trecho (PASO) para que nazca un circuito. Desde ahí se arma solo, a su ritmo:
   las 90 aristas de la esfera, partidas en 18 tramos cada una, vuelan a su sitio en el orden en que pasaría la corriente.
   Cuando el circuito queda cerrado, y no antes, circula la corriente y se enciende el aura. Al seguir bajando vuelve a ser esfera y nace otro.

   La forma de la esfera sale del cálculo de cada circuito (circuitos-ca.js):
     - se abre más cuanto mayor es la impedancia;
     - se tuerce según el ángulo entre tensión y corriente, hacia un lado si atrasa y hacia el otro si adelanta;
     - respira con la potencia instantánea de la carga que tiene más cerca: con una fase late entera, y con tres el pulso gira. */
(() => {
  "use strict";

  /* ---------- Ritmo: aquí se ajusta la velocidad ---------- */
  const RITMO = 0.72; // velocidad de toda la animación, respecto de la primera versión
  const PASO = 1100; // píxeles que hay que bajar para pasar de un circuito al siguiente
  const ARMA = 3.6, DESARMA = 1.7, CONTEMPLA = 1.2; // segundos a velocidad 1: formar el circuito, volver a la esfera y pausa al completarse
  const VUELO = 0.15; // parte de la formación que tarda un tramo en llegar a su sitio

  const Q = CircuitosCA;
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");

  // Los enlaces a los capítulos de la portada anterior llevan a su simulador
  const ANTIGUAS = { simulador: "simulador.html", industrial: "industrial.html", substat: "SubstationTopologySim/index.html", subestaciones: "SubstationTopologySim/index.html" };
  const antigua = () => ANTIGUAS[location.hash.slice(1).split("/")[0].toLowerCase()];
  if (antigua()) { location.replace(antigua()); return; }

  /* ---------- Escena ---------- */

  const escena = $("escena");
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { /* sin WebGL queda la imagen de la esfera */ }
  if (!renderer) { raiz.classList.add("sin3d"); return; }

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  escena.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.environmentIntensity = 0.8;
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

  const N = 1620, NODOS = 60;
  const COLOR = Q.COLORES.map((c) => new THREE.Color(c)), ORO = COLOR[Q.DORADO];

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

  function preparar(f) {
    const t = Q.tramos(f, N), nodos = new Float32Array(NODOS * 4), tinta = new Uint8Array(NODOS).fill(Q.DORADO), parte = new Float32Array(NODOS), E = esferaF;
    if (!E) f.nudos.forEach((v, k) => nodos.set([...v.p, v.r], k * 4));
    else { // cada vértice se va con la primera de sus aristas; los que hacen falta vuelan a una unión y los demás se apagan en su sitio
      nodos.set(E.nodos); for (let k = 0; k < NODOS; k++) { nodos[k * 4 + 3] = 0; parte[k] = Math.min(...E.toca[k].map((s) => t.cuando[s])); }
      const libres = new Set(parte.keys()), dist = (a, k, p) => (a[k * 3] - p[0]) ** 2 + (a[k * 3 + 1] - p[1]) ** 2 + (a[k * 3 + 2] - p[2]) ** 2;
      f.nudos.forEach((v) => {
        let cerca = 0, m = Infinity; for (let s = 0; s < N; s++) { const d = Math.min(dist(t.a, s, v.p), dist(t.b, s, v.p)); if (d < m - 1e-9) { m = d; cerca = s; } }
        const cuando = t.cuando[cerca], k = [...libres].reduce((x, y) => (Math.abs(parte[y] - cuando) < Math.abs(parte[x] - cuando) ? y : x)); libres.delete(k);
        nodos.set([...v.p, v.r], k * 4); tinta[k] = v.tono; parte[k] = cuando;
      });
    }
    const electricos = f.hilos.length, fin = Math.max(...t.rangos.slice(0, electricos).map((r) => r[1]));
    let largo = 0; for (let s = 0; s < fin; s++) largo += Math.hypot(t.b[s * 3] - t.a[s * 3], t.b[s * 3 + 1] - t.a[s * 3 + 1]);
    return { ...t, nodos, tinta, parte, bornes: f.bornes, electricos, fin, largo };
  }
  let esferaF = null;
  esferaF = preparar({
    hilos: [...cuerpo.aristas].sort(([a, b], [c, d]) => c.y + d.y - a.y - b.y).map(([p, q]) => ({ pts: [p.toArray(), q.toArray()], tonos: [Q.DORADO], grosor: 0.035 })),
    trazos: [], bornes: [], nudos: cuerpo.vertices.map((p) => ({ p: p.toArray(), r: 0.07, tono: Q.DORADO })),
  });
  esferaF.toca = cuerpo.vertices.map((p) => esferaF.cuando.reduce((l, _, s) => { if ([esferaF.a, esferaF.b].some((e) => Math.hypot(e[s * 3] - p.x, e[s * 3 + 1] - p.y, e[s * 3 + 2] - p.z) < 1e-3)) l.push(s); return l; }, []));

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
  const matTramo = materialTramo(0.55);
  matTramo.metalness = 0.25; matTramo.toneMapped = false; // así los colores llegan a la pantalla como son en la paleta
  const varas = instancias(new THREE.CylinderGeometry(1, 1, 1, 8), matTramo, N);
  const bolas = instancias(new THREE.SphereGeometry(1, 20, 14), matTramo, NODOS);
  scene.add(varas, bolas);

  // Puntos de luz con color propio: las cargas que oscilan y el aura
  function luces(cuantas, forma, blending, prueba) {
    const g = new THREE.BufferGeometry(), atributo = (n) => new THREE.BufferAttribute(new Float32Array(cuantas * n), n).setUsage(THREE.DynamicDrawUsage);
    const pos = atributo(3), tinte = atributo(4), tam = atributo(1);
    g.setAttribute("position", pos); g.setAttribute("tinte", tinte); g.setAttribute("tam", tam);
    const m = new THREE.ShaderMaterial({
      uniforms: { escala: { value: 1 } },
      vertexShader: `attribute float tam; attribute vec4 tinte; uniform float escala; varying vec4 vTinte;
        void main() { vTinte = tinte; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = tam * escala / -p.z; }`,
      fragmentShader: `varying vec4 vTinte;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = (${forma}) * vTinte.a; if (a < 0.003) discard; gl_FragColor = vec4(vTinte.rgb, a); }`,
      transparent: true, depthWrite: false, depthTest: prueba, blending,
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p);
    return { pos, tinte, tam, m, p, listo: () => { pos.needsUpdate = tinte.needsUpdate = tam.needsUpdate = true; } };
  }
  const SRGB = Q.COLORES.map((c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255)), TODOS = SRGB.length;
  const AURA = TODOS * 12, aura = luces(AURA, "pow(max(0.0, 1.0 - d), 1.4)", THREE.NormalBlending, true); // con mezcla normal los colores no se queman a blanco
  const CARGAS = 150, cargas = luces(CARGAS, "min(1.0, pow(max(0.0, 1.0 - d), 2.2) + smoothstep(0.3, 0.14, d))", THREE.AdditiveBlending, false); // van por dentro del hilo y se ven igual

  // Caras de la esfera: marco biselado y vidrio con trazado. Cada una lleva su transparencia.
  const petalo = (k, r = 1.5) => (k === 0 ? [0, 0] : [Math.cos(Math.PI / 2 - ((k - 1) * TAU) / 6) * r, Math.sin(Math.PI / 2 - ((k - 1) * TAU) / 6) * r]);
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
    const g = new THREE.Group(), mats = [i === 0 ? marcoOro : marco, i === 0 ? vidrios.centro : pts.length === 6 ? vidrios.hex : vidrios.pent].map((x) => x.clone());
    g.add(new THREE.Mesh(geometria(bisel), mats[0]), new THREE.Mesh(geometria(tapa, uv), mats[1]));
    scene.add(g);
    return { g, n, mats, lado: Math.hypot(n.x, n.y), rumbo: Math.atan2(n.y, n.x), sale: 0 };
  });

  // Disco de luz detrás de la esfera, como en el ícono
  const matDisco = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 1024;
    const g = c.getContext("2d"), l = g.createLinearGradient(0, 40, 0, 984);
    ["#EAEEF4", "#E3CA75", "#5A64BF"].forEach((t, i) => l.addColorStop([0, 0.55, 1][i], t));
    g.fillStyle = l; g.beginPath(); g.arc(512, 512, 508, 0, TAU); g.fill();
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  })();
  const disco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matDisco);
  disco.renderOrder = -2;
  scene.add(disco);

  /* ---------- Qué circuito está puesto ---------- */

  let n = 0, actual = null, figura = esferaF, calculo = null, abiertas = [], nominal = 1;
  let avance = 0, vuelve = false, completo = 0; // avance: 0 es esfera y 1 es circuito cerrado

  function poner(nuevo) {
    n = nuevo; avance = 0; vuelve = false; completo = 0; abiertas = [];
    if (!n) { figura = esferaF; actual = calculo = null; return; }
    actual = Q.circuito(n); figura = preparar(Q.figura(actual)); calculo = Q.calcular(actual);
    nominal = Math.max(...calculo.cargas.map((k) => k.volts));
  }

  // Un circuito que empezó a formarse termina de hacerlo, aunque se siga bajando. Después va al que toque, sin pasar por los del medio.
  function avanzar(quiere, dt, calma) {
    if (calma) { if (quiere !== n) poner(quiere); avance = n ? 1 : 0; return; }
    if (!n) { if (quiere) poner(quiere); return; }
    if (quiere === n) vuelve = false;
    else if (!quiere || completo > CONTEMPLA) vuelve = true;
    if (vuelve) { avance -= dt / DESARMA; completo = 0; if (avance <= 0) poner(quiere); return; }
    avance = Math.min(1, avance + dt / ARMA);
    if (avance === 1) completo += dt;
  }

  /* ---------- Recorrido ---------- */

  let pendiente = false;
  const pedirCuadro = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } };
  let ancho = 1, alto = 1, primero = 0, ultimo = 1, tope = 1;
  const objetivo = (s) => (s < primero || s >= ultimo ? 0 : Math.min(Q.TOTAL, Math.floor((s - primero) / PASO) + 1));
  function medir() {
    const antes = primero && objetivo(scrollY);
    ancho = escena.clientWidth; alto = escena.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ancho < 821 ? 1.75 : 2)); renderer.setSize(ancho, alto, false);
    camera.aspect = ancho / alto;
    aura.m.uniforms.escala.value = cargas.m.uniforms.escala.value = renderer.domElement.height;
    primero = Math.round(alto * 1.3); ultimo = primero + Q.TOTAL * PASO; tope = ultimo + alto;
    $("inicio").style.height = `${tope + alto}px`;
    if (antes && objetivo(scrollY) !== antes) irA(antes); // al girar el teléfono, sigue en el mismo circuito
    pedirCuadro();
  }
  function irA(k) { scrollTo({ top: primero + (k - 0.5) * PASO, behavior: "instant" }); pedirCuadro(); }

  function seguirHash() {
    if (antigua()) { location.replace(antigua()); return; }
    const k = Number((/^#circuito-(\d+)$/.exec(location.hash) || [])[1]); if (k >= 1 && k <= Q.TOTAL) irA(k);
  }
  addEventListener("hashchange", seguirHash);
  addEventListener("keydown", (e) => {
    const k = objetivo(scrollY); if (e.altKey || e.ctrlKey || e.metaKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault(); if (e.key === "ArrowRight") irA(Math.min(Q.TOTAL, k + 1)); else if (k > 1) irA(k - 1);
  });

  // La dirección guarda el circuito en que te detienes, para compartirlo
  let espera = 0;
  function anotar() {
    const k = objetivo(scrollY), h = k ? `#circuito-${k}` : ""; if (location.hash === h) return;
    try { history.replaceState(null, "", h || location.pathname + location.search); } catch (e) { /* demasiado seguido: se anota la próxima vez */ }
  }

  /* ---------- Girar con arrastre, y tocar una llegada para abrirla o cerrarla ---------- */

  const giro = { yaw: 0, pitch: 0 }, tmp = V(0, 0, 0), dir = V(0, 0, 0);
  let agarre = null;
  function llegadaEn(e) {
    if (!calculo || avance < 1) return null;
    const cerca = figura.bornes.map((b) => {
      const d = [b.corte, b.p].map((p) => { tmp.set(...p).project(camera); return Math.hypot(((tmp.x + 1) / 2) * ancho - e.clientX, ((1 - tmp.y) / 2) * alto - e.clientY); });
      return [Math.min(...d), b.l];
    }).sort((a, b) => a[0] - b[0])[0];
    return cerca[0] < 26 ? cerca[1] : null;
  }
  escena.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    agarre = { x: e.clientX, y: e.clientY, yaw: giro.yaw, pitch: giro.pitch };
    escena.setPointerCapture(e.pointerId);
  });
  escena.addEventListener("pointermove", (e) => {
    if (!agarre) { escena.classList.toggle("toca", Boolean(llegadaEn(e))); return; }
    giro.yaw = agarre.yaw - (e.clientX - agarre.x) * 0.35;
    if (e.pointerType === "mouse") giro.pitch = clamp(agarre.pitch + (e.clientY - agarre.y) * 0.25, -50, 50);
    pedirCuadro();
  });
  escena.addEventListener("pointerup", (e) => {
    const l = agarre && Math.hypot(e.clientX - agarre.x, e.clientY - agarre.y) < 6 && llegadaEn(e); agarre = null;
    if (!l) return;
    abiertas = abiertas.includes(l) ? abiertas.filter((x) => x !== l) : [...abiertas, l];
    calculo = Q.calcular(actual, abiertas); pedirCuadro();
  });
  escena.addEventListener("pointercancel", () => { agarre = null; });

  /* ---------- Cuadro ---------- */

  const A = new Float32Array(N * 3), B = new Float32Array(N * 3), LLEGO = new Float32Array(N), corte = {};
  const vista = { yaw: 0, pitch: 0, abre: 0, tuerce: 0, hueco: 0.35, rueda: 0, energia: 0 };
  const OMEGA = TAU / 3.2; // un ciclo de 20 ms, visto en 3,2 segundos a velocidad 1

  // Corriente de un hilo: su tamaño respecto de la mayor, y su ángulo
  function corrientes() {
    let mayor = 1e-9;
    const l = figura.todos.map((h) => {
      if (!calculo || (!h.linea && h.carga === undefined)) return [0, 0];
      const f = h.linea ? calculo.linea[h.linea] : Q.por(calculo.cargas[h.carga].i, h.rel), m = Q.modulo(f); mayor = Math.max(mayor, m); return [m, Q.angulo(f)];
    });
    return l.map(([m, a]) => [m > mayor * 1e-6 ? Math.sqrt(m / mayor) : 0, a]);
  }

  function armar(reloj) {
    const F = figura, E = esferaF, mv = varas.instanceMatrix.array, cv = varas.instanceColor.array, fas = corrientes();
    const brillo = fas.map(([m, a]) => m * Math.abs(Math.cos(OMEGA * reloj + a)));
    const llegada = (cuando) => (n ? smooth(0, 1, (avance - cuando * (1 - VUELO)) / VUELO) : 0);
    for (let s = 0; s < N; s++) {
      const k = s * 3, h = F.todos[F.de[s]], t = llegada(F.cuando[s]), ola = Math.sin(t * Math.PI) * 0.55;
      LLEGO[s] = t;
      const ox = Math.sin(s * 0.031) * ola, oy = Math.cos(s * 0.023) * ola, oz = (0.6 + 0.4 * Math.sin(s * 0.017)) * ola; // el vuelo hace una curva hacia quien mira
      A[k] = mix(E.a[k], F.a[k], t) + ox; A[k + 1] = mix(E.a[k + 1], F.a[k + 1], t) + oy; A[k + 2] = mix(E.a[k + 2], F.a[k + 2], t) + oz;
      B[k] = mix(E.b[k], F.b[k], t) + ox; B[k + 1] = mix(E.b[k + 1], F.b[k + 1], t) + oy; B[k + 2] = mix(E.b[k + 2], F.b[k + 2], t) + oz;
      const r = Math.max(0.0001, mix(0.035, h.grosor, t) * (h.corte ? 1 - corte[h.linea] * t : 1));
      const c = COLOR[F.color[s]], luz = mix(1, F.de[s] < F.electricos ? 0.82 + 0.45 * brillo[F.de[s]] * vista.energia : 0.45, t);
      cv[k] = mix(ORO.r, c.r, t) * luz; cv[k + 1] = mix(ORO.g, c.g, t) * luz; cv[k + 2] = mix(ORO.b, c.b, t) * luz;

      // Matriz del cilindro: eje y a lo largo del tramo
      let dx = B[k] - A[k], dy = B[k + 1] - A[k + 1], dz = B[k + 2] - A[k + 2];
      const l = Math.hypot(dx, dy, dz) || 1e-6;
      dx /= l; dy /= l; dz /= l;
      let ux, uy, uz;
      if (Math.abs(dy) < 0.9) { const g = Math.hypot(dx, dz) || 1; ux = -dz / g; uy = 0; uz = dx / g; }
      else { const g = Math.hypot(dy, dz); ux = 0; uy = dz / g; uz = -dy / g; }
      const wx = uy * dz - uz * dy, wy = uz * dx - ux * dz, wz = ux * dy - uy * dx, L = l + r * 0.6, m = s * 16;
      mv[m] = ux * r; mv[m + 1] = uy * r; mv[m + 2] = uz * r;
      mv[m + 4] = dx * L; mv[m + 5] = dy * L; mv[m + 6] = dz * L;
      mv[m + 8] = wx * r; mv[m + 9] = wy * r; mv[m + 10] = wz * r;
      mv[m + 12] = (A[k] + B[k]) / 2; mv[m + 13] = (A[k + 1] + B[k + 1]) / 2; mv[m + 14] = (A[k + 2] + B[k + 2]) / 2; mv[m + 15] = 1;
    }
    const mb = bolas.instanceMatrix.array, cb = bolas.instanceColor.array;
    for (let s = 0; s < NODOS; s++) {
      const k = s * 4, m = s * 16, c = COLOR[F.tinta[s]], t = llegada(F.parte[s]);
      mb[m] = mb[m + 5] = mb[m + 10] = mix(E.nodos[k + 3], F.nodos[k + 3], t); mb[m + 15] = 1;
      for (let j = 0; j < 3; j++) mb[m + 12 + j] = mix(E.nodos[k + j], F.nodos[k + j], t);
      cb[s * 3] = mix(ORO.r, c.r, t); cb[s * 3 + 1] = mix(ORO.g, c.g, t); cb[s * 3 + 2] = mix(ORO.b, c.b, t);
    }
    varas.instanceMatrix.needsUpdate = varas.instanceColor.needsUpdate = bolas.instanceMatrix.needsUpdate = bolas.instanceColor.needsUpdate = true;
    return fas;
  }

  // Aura: una niebla detrás del circuito con los 34 colores a la vez, en orden, que recorren la figura. Asoma mientras se forma y se enciende al cerrarse.
  const AZAR = Array.from({ length: AURA }, (_, s) => { const a = s * 2.399963, r = Math.sqrt(((s * 0.618034) % 1)); return [Math.cos(a) * r, Math.sin(a) * r, 0.7 + 0.6 * ((s * 0.7548777) % 1)]; });
  function pintarAura(fas, reloj) {
    const F = figura; aura.p.visible = n > 0 && avance > 0; if (!aura.p.visible) return;
    const ancha = mix(0.3, 0.42, vista.energia), cubre = (AURA / TODOS) * 0.5; // puntos por color
    const fuerza = clamp(0.1 + 0.05 * F.largo / cubre, 0.16, 0.5);
    for (let s = 0; s < AURA; s++) {
      const t = Math.floor(((s + 0.5) / AURA) * F.fin), k = t * 3, [m, a] = fas[F.de[t]], [x, y, g] = AZAR[s];
      const vivo = m ? 0.5 + 0.5 * m * Math.abs(Math.cos(OMEGA * reloj + a)) : 0;
      const u = ((s / AURA) * TODOS + reloj * 1.2) % TODOS, i = Math.floor(u), w = smooth(0.7, 1, u - i), c = SRGB[i].map((v, j) => mix(v, SRGB[(i + 1) % TODOS][j], w));
      const onda = ancha * (1 + 0.12 * Math.sin(reloj * 1.7 + s));
      aura.pos.setXYZ(s, (A[k] + B[k]) / 2 + x * onda - dir.x * 0.5, (A[k + 1] + B[k + 1]) / 2 + y * onda - dir.y * 0.5, (A[k + 2] + B[k + 2]) / 2 - dir.z * 0.5);
      aura.tinte.setXYZW(s, c[0], c[1], c[2], LLEGO[t] * fuerza * (0.3 + 0.9 * vivo * vista.energia));
      aura.tam.setX(s, g * mix(1.5, 2.3, vista.energia * vivo));
    }
    aura.listo();
  }

  // Cargas: en alterna no dan la vuelta. Cada una oscila alrededor de su sitio, tanto como corriente lleve su hilo.
  function moverCargas(fas, reloj) {
    const F = figura, vivos = n && vista.energia > 0.01 ? F.todos.slice(0, F.electricos).map((h, k) => k).filter((k) => !F.todos[k].placa && !F.todos[k].barra && F.rangos[k][1] - F.rangos[k][0] > 2 && fas[k][0]) : [];
    cargas.p.visible = vivos.length > 0; if (!vivos.length) return;
    const filas = Math.ceil(CARGAS / vivos.length);
    for (let s = 0; s < CARGAS; s++) {
      const k = vivos[s % vivos.length], [i0, i1] = F.rangos[k], [m, a] = fas[k], base = (Math.floor(s / vivos.length) + 0.5) / filas;
      const u = base + 0.3 * m * Math.sin(OMEGA * reloj + a), x = i0 + clamp(u, 0, 0.9999) * (i1 - i0), t = Math.floor(x), w = x - t, j = t * 3;
      cargas.pos.setXYZ(s, mix(A[j], B[j], w), mix(A[j + 1], B[j + 1], w), mix(A[j + 2], B[j + 2], w));
      cargas.tinte.setXYZW(s, 0.92, 0.97, 1, 0.75 * vista.energia * clamp(u * 8) * clamp((1 - u) * 8));
      cargas.tam.setX(s, 0.4 * (0.5 + 0.5 * m));
    }
    cargas.listo();
  }

  // Potencia instantánea de una carga, entre -1 y 2: p(t) = V·I·(cos φ + cos(2ωt + 2θ − φ)), respecto de V·I nominal
  const latido = (c, reloj) => ((c.volts / nominal) ** 2) * (calculo.cos + Math.cos(2 * (OMEGA * reloj + Q.angulo(c.u)) - calculo.fi));
  // A qué carga mira cada cara: la que tiene más cerca en la lámina
  const centros = Q.CONEXIONES.map((c) => c.cargas.map(([a, b]) => { const p = Q.mas(Q.PUNTOS[a], Q.PUNTOS[b]); return Math.atan2(p[1], p[0]); }));
  const cerca = centros.map((l) => caras.map((c) => l.reduce((m, a, k) => (Math.cos(a - c.rumbo) > Math.cos(l[m] - c.rumbo) ? k : m), 0)));

  const G = Math.PI / 180;
  let previo = 0, reloj = 0;
  function cuadro(ahora) {
    pendiente = false;
    const calma = quieto.matches, dt = Math.min(0.05, (ahora - previo) / 1000 || 0.016) * RITMO, s = Math.max(0, scrollY);
    previo = ahora;
    if (!calma) reloj += dt;
    const seguir = (o, k, meta, ritmo) => { const d = meta - o[k]; o[k] = calma || Math.abs(d) < 0.0005 ? meta : o[k] + d * (1 - Math.exp(-dt * ritmo)); };

    avanzar(objetivo(s), dt, calma);
    raiz.classList.toggle("bajando", s > alto * 0.12);

    // Forma de la esfera según el circuito
    seguir(vista, "abre", Math.max(n ? 1 : 0, smooth(alto * 0.05, alto * 1.1, s) * (1 - smooth(ultimo, tope, s))), 4);
    seguir(vista, "energia", n && avance === 1 ? 1 : 0, n && avance === 1 ? 2.2 : 7);
    seguir(vista, "hueco", n ? 0.18 + 0.75 * clamp(Math.log(calculo.z / 15) / Math.log(85)) : 0.3, 2);
    seguir(vista, "tuerce", n ? calculo.fi * 0.55 : 0, 2);
    seguir(vista, "yaw", giro.yaw, 9); seguir(vista, "pitch", giro.pitch, 9);
    actual && actual.con.lineas.forEach((l) => { corte[l] = corte[l] || 0; seguir(corte, l, abiertas.includes(l) ? 1 : 0, 12); });
    // Las caras giran con el recorrido, un sexto de vuelta por circuito: así el scroll se siente aunque el circuito espere
    const rueda = (Math.max(0, s - primero) / PASO) * (TAU / 6); if (Math.abs(rueda - vista.rueda) > TAU) vista.rueda = rueda - Math.sign(rueda - vista.rueda) * TAU / 2;
    seguir(vista, "rueda", rueda, 5);

    const fas = armar(reloj);
    pintarAura(fas, reloj); moverCargas(fas, reloj);

    // Cámara
    const vaiven = Math.sin(reloj * 0.35), yaw = (mix(-16, 0, vista.abre) + vaiven * mix(9, 5, vista.abre) + vista.yaw) * G, pitch = clamp(mix(8, 0, vista.abre) + vista.pitch, -70, 80) * G;
    const dist = mix(3.75, 4.1, vista.abre) / Math.tan((camera.fov / 2) * G) / Math.min(0.88, camera.aspect * mix(0.96, 1.12, vista.abre));
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
    dir.copy(camera.position).normalize();

    // Caras: las de adelante se apartan para mostrar el circuito; las de atrás lo contienen
    const pulso = n ? calculo.cargas.map((c) => latido(c, reloj)) : [], comun = pulso.reduce((t, x) => t + x, 0) / (pulso.length || 1), cual = n ? cerca[(n - 1) % 10] : null;
    caras.forEach((c, k) => {
      const late = mix(Math.cos(reloj * 1.1) * 0.5, n ? mix(comun, pulso[cual[k]], clamp(c.lado * 1.4)) : 0, vista.energia);
      seguir(c, "sale", late, 10);
      const giroZ = (vista.tuerce * (1 - c.n.z) + vista.rueda) * vista.abre, cos = Math.cos(giroZ), sen = Math.sin(giroZ), x = c.n.x * cos - c.n.y * sen, y = c.n.x * sen + c.n.y * cos;
      const mira = x * dir.x + y * dir.y + c.n.z * dir.z, aparta = smooth(-0.25, 0.45, mira);
      const fuera = vista.abre * (vista.hueco + c.sale * 0.2 + aparta * 2.2) + (1 - vista.abre) * c.sale * 0.04;
      c.g.rotation.z = giroZ; c.g.position.set(x, y, c.n.z).multiplyScalar(Math.max(0, fuera));
      const o = mix(1, 0.5 * (1 - aparta), smooth(0.05, 0.8, vista.abre));
      c.g.visible = o > 0.01; c.mats.forEach((m) => { m.opacity = o; m.depthWrite = o > 0.9; });
    });

    const luz = 1 - smooth(0, 0.6, vista.abre);
    disco.visible = luz > 0.01; matDisco.opacity = luz * 0.92;
    disco.quaternion.copy(camera.quaternion); disco.position.copy(dir).multiplyScalar(-5);
    disco.scale.setScalar(R_ESFERA * 2 * 1.24 * (1 + 5 / dist) * mix(0.8, 1, luz));

    renderer.render(scene, camera);
    if (!calma && !document.hidden) pedirCuadro();
  }

  addEventListener("scroll", () => { pedirCuadro(); clearTimeout(espera); espera = setTimeout(anotar, 500); }, { passive: true });
  document.addEventListener("visibilitychange", pedirCuadro);
  quieto.addEventListener("change", pedirCuadro);
  new ResizeObserver(medir).observe(escena);
  medir();
  seguirHash();
})();
