/* La esfera y los 3800 circuitos: portada del sitio web.
   Al abrir solo está la esfera. Al bajar, sus 90 aristas, partidas en 12 tramos cada una, arman un circuito tras otro:
   cada PASO píxeles es uno. Los tramos persiguen siempre la figura que toca, así que al detenerse queda el circuito exacto.

   La forma de la esfera sale del cálculo de cada circuito (circuitos-ca.js):
     - se abre más cuanto mayor es la impedancia;
     - se tuerce según el ángulo entre tensión y corriente, hacia un lado si atrasa y hacia el otro si adelanta;
     - respira con la potencia instantánea de la carga que tiene más cerca: con una fase late entera, y con tres el pulso gira. */
(() => {
  "use strict";

  const Q = CircuitosCA;
  const $ = (id) => document.getElementById(id);
  const raiz = document.documentElement;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");
  let pedirCuadro = () => {};
  let alCambiarTema = () => {};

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

  /* ---------- Direcciones ---------- */

  // Las de la portada anterior siguen sirviendo: #simulador, #industrial, #substat, #componentes
  const ANTIGUAS = { simulador: "simuladores", industrial: "simuladores", substat: "simuladores", subestaciones: "simuladores", cierre: "indice" };
  let irA = () => {};
  function seguirHash() {
    const clave = location.hash.slice(1).split("/")[0].toLowerCase(), n = Number((/^circuito-(\d+)$/.exec(clave) || [])[1]);
    if (n >= 1 && n <= Q.TOTAL) irA(n);
    else if (ANTIGUAS[clave] || clave === "componentes" || clave === "indice") $(ANTIGUAS[clave] || clave).scrollIntoView({ behavior: "instant" });
  }
  addEventListener("hashchange", seguirHash);

  /* ---------- Escena ---------- */

  const escena = $("escena");
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { /* sin WebGL queda el índice */ }
  if (!renderer) { seguirHash(); return; }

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

  const N = 1080, NODOS = 60, ORO = 0;
  const TINTAS = {
    night: ["#E3CA75", "#0ED1FF", "#7C86E0", "#ADBAD1"],
    day: ["#C29E1F", "#00A9D1", "#5A64BF", "#63708C"],
  };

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

  const esferaF = (() => {
    const hilos = [...cuerpo.aristas].sort(([a, b], [c, d]) => c.y + d.y - a.y - b.y)
      .map(([p, q]) => ({ pts: [p.toArray(), q.toArray()], color: ORO, grosor: 0.035 }));
    return preparar({ hilos, trazos: [], bornes: [], nudos: cuerpo.vertices.map((p) => ({ p: p.toArray(), r: 0.07, color: ORO })) });
  })();

  function preparar(f) {
    const t = Q.tramos(f, N), nodos = new Float32Array(NODOS * 4), tinta = new Uint8Array(NODOS).fill(3);
    f.nudos.forEach((n, k) => { nodos.set([...n.p, n.r], k * 4); tinta[k] = n.color; });
    for (let k = f.nudos.length; k < NODOS; k++) nodos.set([...f.nudos[k % f.nudos.length].p, 0], k * 4); // los que sobran se esconden dentro de otro
    return { ...t, nodos, tinta, bornes: f.bornes, trazos: f.hilos.length };
  }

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

  // Cargas que van y vienen: en alterna no dan la vuelta, oscilan en su sitio
  const PULSOS = 150;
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
    transparent: true, depthWrite: false, depthTest: false, // van por dentro del hilo y se ven igual
  });
  const pulsos = new THREE.Points(geoPulsos, matPulso);
  pulsos.frustumCulled = false;
  scene.add(pulsos);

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

  /* ---------- Capítulos: qué enseña cada forma ---------- */

  const CAPITULOS = [
    ["Un punto y una línea", "El neutro es el centro quieto. La fase gira a su alrededor cincuenta veces por segundo, a 220 V: ese es el radio de todo lo que sigue.", "simulador.html", "Cablear en Hogar"],
    ["La almendra", "Dos círculos iguales, cada uno con su centro en el borde del otro. La almendra que comparten mide √3 veces el radio: 220 · √3 ≈ 380 V.", "simulador.html", "Cablear en Hogar"],
    ["Dos rayos", "Dos fases separadas por 120°. Al sumarse en el centro dan un tercer rayo de igual largo, así que el neutro lleva tanta corriente como cada fase.", "tableros.html", "Practicar en Tableros"],
    ["El triángulo que espera", "Con dos lados ya existen las tres puntas. Por la fase que comparten pasa √3 veces la corriente de una carga.", "tableros.html", "Practicar en Tableros"],
    ["Tres que suman cero", "Tres corrientes iguales a 120° se anulan en el centro. El neutro está, y no lleva nada. Abre una fase y empieza a trabajar.", "industrial.html", "Cablear en Industrial"],
    ["El centro se sostiene solo", "Sin neutro, el equilibrio mantiene el centro en su sitio. Abre una fase y las otras dos se reparten 380 V: quedan con 190 cada una.", "industrial.html", "Cablear en Industrial"],
    ["El triángulo se cierra", "Cada lado mide 380 V. Con las mismas cargas toma tres veces la potencia de la estrella; por eso muchos motores parten en estrella y siguen en triángulo.", "industrial.html", "Cablear en Industrial"],
    ["La semilla de la vida", "Un transformador con punto medio da a cada fase su opuesta. Seis rayos a 60° y siete círculos iguales.", "SubstationTopologySim/index.html", "Ver Subestaciones"],
    ["El lado igual al radio", "Solo en el hexágono el lado mide lo mismo que el radio. Por eso entre fases vecinas hay 220 V, los mismos que al centro.", "SubstationTopologySim/index.html", "Ver Subestaciones"],
    ["Fuego y agua", "Un triángulo sube y el otro baja. Comparten el centro y no se tocan: son dos circuitos separados, de 380 V por lado. Gíralos para verlo.", "SubstationTopologySim/index.html", "Ver Subestaciones"],
  ];
  const enlaces = [...document.querySelectorAll(".capitulos a")];
  const es = (v, d = 0) => v.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d });
  const cifras = (v) => es(v, v >= 100 ? 0 : v >= 10 ? 1 : 2);
  const miles = (v) => String(v).replace(/(\d)(?=(\d{3})+$)/g, "$1.");

  let n = 0, actual = null, figura = esferaF, calculo = null, abiertas = [], capitulo = -1;
  const rotulos = Array.from({ length: 6 }, () => { const s = document.createElement("span"); $("marcas").append(s); return { s, p: V(0, 0, 0), d: [0, 0], vivo: false }; });

  function escribirCalculo() {
    const c = calculo, grados = Math.round(Math.abs(c.fi) * 360 / TAU), i = Math.max(...c.cargas.map((k) => Q.modulo(k.i)));
    const P = c.p < 0.5 ? "0 W" : c.p < 1000 ? `${es(c.p)} W` : `${es(c.p / 1000, 2)} kW`;
    $("f-datos").innerHTML = [["Impedancia", `${cifras(c.z)} Ω`], ["Corriente", `${cifras(i)} A`], ["cos φ", `${es(c.cos, 2)}${grados && c.cos < 0.995 ? (c.fi > 0 ? " atrasa" : " adelanta") : ""}`], ["Potencia", P]]
      .map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");
    $("f-estado").textContent = Q.estado(actual.con, abiertas);
  }

  function poner(nuevo) {
    if (nuevo === n) return;
    n = nuevo;
    if (!n) { figura = esferaF; actual = calculo = null; capitulo = -1; abiertas = []; enlaces.forEach((a) => a.removeAttribute("aria-current")); rotulos.forEach((r) => { r.vivo = false; }); return; }
    actual = Q.circuito(n); figura = preparar(Q.figura(actual));
    const cap = Q.CONEXIONES.indexOf(actual.con);
    if (cap !== capitulo) {
      capitulo = cap; abiertas = [];
      const [titulo, texto, href, rotulo] = CAPITULOS[cap];
      $("f-titulo").textContent = titulo; $("f-texto").textContent = texto; $("f-enlace").href = href; $("f-enlace").textContent = rotulo;
      enlaces.forEach((a, k) => (k === cap ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
      $("lineas").lastElementChild.replaceChildren(...actual.con.lineas.map((l) => {
        const b = document.createElement("button"); b.type = "button"; b.textContent = l; b.setAttribute("aria-pressed", "false"); b.setAttribute("aria-label", `Abrir ${l}`);
        b.addEventListener("click", () => {
          abiertas = actual.con.lineas.filter((x) => (x === l) !== abiertas.includes(x)); b.setAttribute("aria-pressed", String(abiertas.includes(l)));
          calculo = Q.calcular(actual, abiertas); escribirCalculo(); pedirCuadro();
        });
        return b;
      }));
      if (!agarre) giro.yaw = giro.pitch = 0;
    }
    calculo = Q.calcular(actual, abiertas);
    $("f-numero").textContent = miles(n);
    $("f-formula").innerHTML = `<i>${actual.con.nombre}</i><br>${actual.formula.replace(/[RLC]/g, (x) => `<span class="${x.toLowerCase()}">${x}</span>`)}`;
    rotulos.forEach((r, k) => { const b = figura.bornes[k]; r.vivo = Boolean(b); if (b) { r.s.textContent = b.l; r.p.set(...b.p); r.d = b.d; } });
    escribirCalculo();
  }

  /* ---------- Recorrido ---------- */

  const PASO = 16; // píxeles por circuito
  let hueco = [0, 0.43]; // en el teléfono: cuánto sube la figura y cuánto alto ocupa, entre la barra y la ficha
  function medirHueco() {
    const techo = document.querySelector(".barra").offsetHeight, piso = alto - 12 - ($("ficha").offsetHeight || alto * 0.46);
    hueco = [alto / 2 - (techo + piso) / 2, Math.max(0.25, ((piso - techo) / 2 / 4.05) * 4.15 / (alto / 2))];
  }
  let ancho = 1, alto = 1, angosto = false, primero = 1, ultimo = 1, tope = 1;
  function medir() {
    ancho = escena.clientWidth; alto = escena.clientHeight; angosto = matchMedia("(max-width: 1020px) and (orientation: portrait)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, angosto ? 1.75 : 2)); renderer.setSize(ancho, alto, false);
    camera.aspect = ancho / alto; matPulso.uniforms.escala.value = renderer.domElement.height;
    medirHueco();
    const antes = n, yendo = primero > 1;
    primero = Math.round(alto * 1.3); ultimo = primero + Q.TOTAL * PASO; tope = ultimo + Math.round(alto * 0.7);
    $("inicio").style.height = `${tope + alto}px`;
    if (yendo && antes && Math.abs(scrollY - (primero + (antes - 0.5) * PASO)) > PASO / 2) irA(antes); // al girar el teléfono, sigue en el mismo circuito
    pedirCuadro();
  }
  irA = (k) => { scrollTo({ top: primero + (k - 0.5) * PASO, behavior: "instant" }); pedirCuadro(); };
  const mover = (d) => { if (n) irA(clamp(n + d, 1, Q.TOTAL)); };
  $("antes").addEventListener("click", () => mover(-1));
  $("despues").addEventListener("click", () => mover(1));
  addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !n || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault(); mover(e.key === "ArrowRight" ? 1 : -1);
  });
  // Un enlace al capítulo en que ya estás no cambia la dirección, y hay que volver igual
  enlaces.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); history.pushState(null, "", a.hash); seguirHash(); }));

  // La dirección guarda el circuito en que te detienes, para compartirlo
  let espera = 0;
  function anotar() {
    const h = n ? `#circuito-${n}` : ""; if (location.hash === h || (!n && scrollY > ultimo)) return;
    try { history.replaceState(null, "", h || location.pathname + location.search); } catch (e) { /* demasiado seguido: se anota la próxima vez */ }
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
  ["pointerup", "pointercancel"].forEach((t) => escena.addEventListener(t, () => { agarre = null; }));

  /* ---------- Color según tema ---------- */

  let tintas = [];
  alCambiarTema = () => {
    const dia = raiz.getAttribute("data-theme") === "day";
    tintas = TINTAS[dia ? "day" : "night"].map((c) => new THREE.Color(c));
    matTramo.userData.brillo.value = dia ? 0.22 : 0.5;
    matTramo.metalness = dia ? 0.3 : 0.5;
    scene.environmentIntensity = dia ? 1.15 : 0.8;
    matPulso.uniforms.color.value.set(dia ? "#0ED1FF" : "#DDF5FF");
    matPulso.blending = dia ? THREE.NormalBlending : THREE.AdditiveBlending;
    matDisco.map = discos[dia ? "day" : "night"];
    matPulso.needsUpdate = matDisco.needsUpdate = true;
    pedirCuadro();
  };
  alCambiarTema();

  /* ---------- Cuadro ---------- */

  const A = Float32Array.from(esferaF.a), B = Float32Array.from(esferaF.b), GROSOR = new Float32Array(N).fill(0.035), COL = new Float32Array(N * 3).fill(1);
  const NODO = Float32Array.from(esferaF.nodos), COLN = new Float32Array(NODOS * 3).fill(1);
  const vista = { yaw: 0, pitch: 0, abre: 0, tuerce: 0, hueco: 0, lado: 0 };
  const tmp = V(0, 0, 0), dir = V(0, 0, 0);
  const OMEGA = TAU / 3.2; // un ciclo de 20 ms, visto en 3,2 segundos

  // Corriente de un hilo en este momento: su tamaño respecto de la mayor, y su ángulo
  function fasor(h) {
    if (!calculo || (!h.linea && h.carga === undefined)) return [0, 0];
    return h.linea ? calculo.linea[h.linea] : Q.por(calculo.cargas[h.carga].i, h.rel);
  }

  function armar(dt, calma, reloj) {
    const F = figura, mv = varas.instanceMatrix.array, cv = varas.instanceColor.array, onda = [];
    let mayor = 1e-9; const fas = F.todos.map((h) => { const f = fasor(h), m = Q.modulo(f); mayor = Math.max(mayor, m); return [m, Q.angulo(f)]; });
    fas.forEach(([m, a], k) => { onda[k] = m > mayor * 1e-6 ? Math.sqrt(m / mayor) * Math.cos(OMEGA * reloj + a) : 0; });
    for (let s = 0; s < N; s++) {
      const k = s * 3, h = F.todos[F.de[s]], q = calma ? 1 : 1 - Math.exp(-dt * (10 + 3 * Math.sin(s * 0.9)));
      for (let j = 0; j < 3; j++) { A[k + j] += (F.a[k + j] - A[k + j]) * q; B[k + j] += (F.b[k + j] - B[k + j]) * q; }
      const abierto = h.corte && abiertas.includes(h.linea); // la cuchilla del corte desaparece
      GROSOR[s] += ((abierto ? 0.0001 : h.grosor) - GROSOR[s]) * q;
      const c = tintas[h.color], viva = n && F.de[s] < F.trazos, luz = !n ? 1 : viva ? 0.62 + 0.75 * Math.abs(onda[F.de[s]]) : 0.5;
      COL[k] += (c.r * luz - COL[k]) * q; COL[k + 1] += (c.g * luz - COL[k + 1]) * q; COL[k + 2] += (c.b * luz - COL[k + 2]) * q;
      cv[k] = COL[k]; cv[k + 1] = COL[k + 1]; cv[k + 2] = COL[k + 2];

      // Matriz del cilindro: eje y a lo largo del tramo
      const r = GROSOR[s];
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
    const mb = bolas.instanceMatrix.array, cb = bolas.instanceColor.array, q = calma ? 1 : 1 - Math.exp(-dt * 8);
    for (let s = 0; s < NODOS; s++) {
      const k = s * 4, m = s * 16, c = tintas[F.tinta[s]];
      for (let j = 0; j < 4; j++) NODO[k + j] += (F.nodos[k + j] - NODO[k + j]) * q;
      mb[m] = mb[m + 5] = mb[m + 10] = NODO[k + 3]; mb[m + 15] = 1;
      for (let j = 0; j < 3; j++) mb[m + 12 + j] = NODO[k + j];
      [c.r, c.g, c.b].forEach((v, j) => { COLN[s * 3 + j] += (v - COLN[s * 3 + j]) * q; cb[s * 3 + j] = COLN[s * 3 + j]; });
    }
    varas.instanceMatrix.needsUpdate = varas.instanceColor.needsUpdate = bolas.instanceMatrix.needsUpdate = bolas.instanceColor.needsUpdate = true;

    // Cargas: cada una oscila alrededor de su sitio, tanto como corriente lleve su hilo
    const vivos = n ? F.todos.slice(0, F.trazos).map((h, k) => k).filter((k) => !F.todos[k].placa && !F.todos[k].barra && F.rangos[k][1] - F.rangos[k][0] > 2 && fas[k][0] > mayor * 1e-6) : [];
    for (let s = 0; s < PULSOS; s++) {
      if (!vivos.length) { tamPulso.setX(s, 0); continue; }
      const k = vivos[s % vivos.length], [i0, i1] = F.rangos[k], filas = Math.ceil(PULSOS / vivos.length), base = (Math.floor(s / vivos.length) + 0.5) / filas;
      const u = base + 0.3 * Math.sqrt(fas[k][0] / mayor) * Math.sin(OMEGA * reloj + fas[k][1]), x = i0 + clamp(u, 0, 0.9999) * (i1 - i0), t = Math.floor(x), w = x - t, j = t * 3;
      posPulso.setXYZ(s, mix(A[j], B[j], w), mix(A[j + 1], B[j + 1], w), mix(A[j + 2], B[j + 2], w));
      tamPulso.setX(s, 0.5 * clamp(u * 8) * clamp((1 - u) * 8) * (0.5 + 0.5 * Math.sqrt(fas[k][0] / mayor)));
    }
    posPulso.needsUpdate = tamPulso.needsUpdate = true;
  }

  // Potencia instantánea de una carga, entre -1 y 2: p(t) = V·I·(cos φ + cos(2ωt + 2θ − φ)), respecto de V·I nominal
  function latido(k, reloj) {
    const c = calculo.cargas[k], nominal = Math.max(...Q.resolver(actual.con).map((x) => x.volts));
    return ((c.volts / nominal) ** 2) * (calculo.cos + Math.cos(2 * (OMEGA * reloj + Q.angulo(c.u)) - calculo.fi));
  }
  // A qué carga mira cada cara: la que tiene más cerca en la lámina
  const centros = Q.CONEXIONES.map((c) => c.cargas.map(([a, b]) => { const p = Q.mas(Q.PUNTOS[a], Q.PUNTOS[b]); return Math.atan2(p[1], p[0]); }));
  const cerca = centros.map((l) => caras.map((c) => l.reduce((m, a, k) => (Math.cos(a - c.rumbo) > Math.cos(l[m] - c.rumbo) ? k : m), 0)));

  let pendiente = false, previo = 0, reloj = 0;
  pedirCuadro = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } };

  const G = Math.PI / 180;
  function mostrar(el, o) { el.hidden = o < 0.01; el.style.opacity = o; }

  function cuadro(ahora) {
    pendiente = false;
    const dt = Math.min(0.05, (ahora - previo) / 1000 || 0.016), calma = quieto.matches, s = Math.max(0, scrollY);
    previo = ahora;
    if (!calma) reloj += dt;
    const seguir = (o, k, meta, ritmo) => { const d = meta - o[k]; o[k] = calma || Math.abs(d) < 0.0005 ? meta : o[k] + d * (1 - Math.exp(-dt * ritmo)); };

    // Dónde va: esfera sola, prólogo, circuitos, cierre, índice
    const abre = smooth(alto * 0.05, alto * 0.75, s) * (1 - smooth(ultimo, tope, s));
    poner(s < primero || s >= ultimo ? 0 : Math.min(Q.TOTAL, Math.floor((s - primero) / PASO) + 1));
    raiz.classList.toggle("viajando", s > alto * 0.12);
    mostrar($("prologo"), smooth(alto * 0.35, alto * 0.6, s) * (1 - smooth(primero - alto * 0.2, primero, s)));
    if (n && $("ficha").hidden) { mostrar($("ficha"), 1); medirHueco(); } else mostrar($("ficha"), n ? 1 : 0);

    // Forma de la esfera según el circuito
    const dentro = n ? 1 : 0;
    seguir(vista, "abre", abre, 7);
    seguir(vista, "hueco", dentro ? 0.18 + 0.75 * clamp(Math.log(calculo.z / 15) / Math.log(85)) : 0.35, 4);
    seguir(vista, "tuerce", dentro ? calculo.fi * 0.55 : 0, 4);
    seguir(vista, "yaw", giro.yaw, 9); seguir(vista, "pitch", giro.pitch, 9);
    const corrido = smooth(tope, tope + alto, s);

    armar(dt, calma, reloj);

    // Cámara: centrada; al final se corre para dejar sitio al índice
    const vaiven = Math.sin(reloj * 0.35), yaw = (mix(-16, 0, vista.abre) + vaiven * mix(9, 4, vista.abre) + vista.yaw) * G, pitch = clamp(mix(8, 0, vista.abre) + vista.pitch, -70, 80) * G;
    const libre = clamp(((ancho / 2 - Math.max(ancho * 0.05, 18) - Math.max(190, Math.min(300, ancho * 0.25)) - 14) / 3.55 * 4.15) / (alto / 2), 0.45, 0.84); // entre los dos paneles caben los rótulos
    const radio = mix(3.75, 4.15, vista.abre), cabe = angosto ? Math.min(mix(0.8, corrido ? 0.46 : hueco[1], Math.max(vista.abre, corrido)), camera.aspect * 0.98) : mix(Math.min(0.84, camera.aspect * 0.9), libre, vista.abre);
    const dist = radio / Math.tan((camera.fov / 2) * G) / cabe;
    if (angosto) camera.setViewOffset(ancho, alto, 0, hueco[0] * Math.max(vista.abre, corrido), ancho, alto);
    else camera.setViewOffset(ancho, alto, -ancho * 0.24 * corrido, -28 * Math.max(vista.abre, corrido), ancho, alto);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    dir.copy(camera.position).normalize();

    // Caras: las de adelante se apartan para mostrar el circuito; las de atrás lo contienen
    const cap = capitulo;
    const pulso = n ? calculo.cargas.map((_, k) => latido(k, reloj)) : [], comun = pulso.reduce((t, x) => t + x, 0) / (pulso.length || 1);
    caras.forEach((c, k) => {
      const late = n ? mix(comun, pulso[cerca[cap][k]], clamp(c.lado * 1.4)) : Math.cos(reloj * 1.1) * 0.5;
      seguir(c, "sale", late, 10);
      const giroZ = vista.tuerce * vista.abre * (1 - c.n.z), cos = Math.cos(giroZ), sen = Math.sin(giroZ), x = c.n.x * cos - c.n.y * sen, y = c.n.x * sen + c.n.y * cos;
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

    rotulos.forEach((r) => {
      r.s.style.opacity = r.vivo ? 1 : 0; if (!r.vivo) return;
      tmp.copy(r.p).add(V(r.d[0] * 0.3, r.d[1] * 0.3, 0)).project(camera);
      r.s.style.transform = `translate(${((tmp.x + 1) / 2) * ancho}px, ${((1 - tmp.y) / 2) * alto}px) translate(-50%, -50%)`;
    });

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
