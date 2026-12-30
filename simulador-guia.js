/* Simulador de la guía: escena, cableado, mediciones y mandos. La parte eléctrica está en equipos-guia.js y casos-guia.js,
   los aparatos en piezas-guia.js y los lugares en maquetas-guia.js. */
(() => {
  "use strict";
  const { K, crear, TINTE } = PiezasGuia, { V, M, brillo, cil, num, clamp } = K, { Sim, armar, probar, mandosDe, cablesDe } = EquiposGuia, { CASOS, TALLERES, SECTORES, maximo } = CasosGuia;
  const $ = (id) => document.getElementById(id), nodo = (t, txt, clase) => { const e = document.createElement(t); if (txt !== undefined) e.textContent = txt; if (clase) e.className = clase; return e; };
  const W = 42.4, H = 25, TILT = 0.4, dedo = matchMedia("(pointer: coarse)").matches, quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NOMBRES = { pos: "Positivo", neg: "Negativo", sen: "Señal", L: "Fase", N: "Neutro", PE: "Tierra" };

  /* ---------- Memoria del navegador ---------- */
  const guardado = (() => { try { return JSON.parse(localStorage.getItem("ea-guia")) || {}; } catch (e) { return {}; } })();
  guardado.hechos = guardado.hechos || []; guardado.cables = guardado.cables || {}; guardado.mandos = guardado.mandos || {};
  const guardar = () => { try { localStorage.setItem("ea-guia", JSON.stringify(guardado)); } catch (e) { /* sin almacenamiento */ } };

  /* ---------- Estado ---------- */
  let caso, eq = [], bornes = new Map(), sim, cables = [], mandos = {}, energia = false, uso = "cable", sel = null, puntas = [], pinza = null, historia = [], piezas = [], maqueta = null, falla = null, vista = "todo", bitacora = [], resultado = null;

  /* ---------- Escena ---------- */
  const lienzo = $("lienzo"), tres = $("tres"); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: tres, antialias: true }); } catch (e) { lienzo.replaceChildren(nodo("p", "Este navegador no puede mostrar gráficos en 3D. Prueba con otro, o activa la aceleración por hardware.")); return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 5, 260); Visor3D.estudio(renderer, scene);
  const cielo = new THREE.HemisphereLight("#eaf2ff", "#6b6257", 0.7), sol = new THREE.DirectionalLight("#fff6e6", 2.1); sol.position.set(-22, 46, 40); sol.target.position.set(0, 6, -6); sol.castShadow = true; sol.shadow.mapSize.set(dedo ? 1024 : 2048, dedo ? 1024 : 2048); Object.assign(sol.shadow.camera, { left: -30, right: 30, top: 34, bottom: -26, near: 5, far: 120 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05; scene.add(cielo, sol, sol.target);
  const tablero = new THREE.Group(), lugar = new THREE.Group(), gEquipos = new THREE.Group(), gCables = new THREE.Group(); tablero.rotation.x = -TILT; scene.add(tablero, lugar); tablero.add(gEquipos, gCables);
  lugar.position.set(0, 11.4, -14.2);
  // Tablero: plancha con bastidor y cuatro pernos
  tablero.add(K.placa(W, H, -0.7, 0, "#93a0b6", 0.7), K.placa(W + 0.8, H + 0.8, -1.3, -0.6, M("#59647c", 0.5, 0.45), 0.9)); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => tablero.add(cil(0.34, 0.34, 0.2, M("#dfe5ee", 0.9, 0.3), a * (W / 2 - 0.8), b * (H / 2 - 0.8), 0.08, "z", 6)));
  const puntos = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshBasicMaterial({ color: "#7ff0ff" }), 900), mat4 = new THREE.Matrix4(); puntos.frustumCulled = false; puntos.count = 0; tablero.add(puntos);
  const anillo = K.aro(0.85, 0.13, M("#0ED1FF", 0, 0.4, { emissive: "#0ED1FF", emissiveIntensity: 1.4 })), anillo2 = K.aro(0.85, 0.13, M("#ffffff", 0, 0.4, { emissive: "#ffffff", emissiveIntensity: 0.9 })), guias = [0, 1].map(() => K.aro(1, 0.15, M("#ffcf3d", 0, 0.4, { emissive: "#ffb800", emissiveIntensity: 1.6 }))); [anillo, anillo2, ...guias].forEach((a) => { a.visible = false; a.castShadow = false; tablero.add(a); });
  const punta = (c) => { const g = K.grupo(cil(0.1, 0.03, 1.1, M("#dfe5ee", 0.9, 0.2), 0, 0, 0.5, "z", 10), cil(0.34, 0.3, 3.4, c, 0, 0, 2.7, "z", 14), cil(0.46, 0.46, 0.3, c, 0, 0, 1.2, "z", 14)); g.children[0].rotation.x = -Math.PI / 2; g.rotation.x = -0.5; g.visible = false; tablero.add(g); return g; }, pRoja = punta("#c62828"), pNegra = punta("#17181d");
  let pisoMesh = null;

  // Cielo: un degradado que ocupa todo el fondo
  const cieloC = document.createElement("canvas"), cieloG = cieloC.getContext("2d"); cieloC.width = 4; cieloC.height = 256; const cieloT = new THREE.CanvasTexture(cieloC); cieloT.colorSpace = THREE.SRGBColorSpace; scene.background = cieloT;
  function pintarCielo(a, b) { const d = cieloG.createLinearGradient(0, 0, 0, 256), base = new THREE.Color(b).lerp(new THREE.Color("#1d2438"), 0.35); d.addColorStop(0, a); d.addColorStop(0.58, b); d.addColorStop(1, `#${base.getHexString()}`); cieloG.fillStyle = d; cieloG.fillRect(0, 0, 4, 256); cieloT.needsUpdate = true; }

  // Libera la memoria de lo que no se comparte entre casos
  function soltar(g) { g.traverse((o) => { if (!o.userData.suelta) return; if (!o.userData.mira) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); } o.material.dispose(); }); g.clear(); }

  /* ---------- Cámara ---------- */
  const cam = { x: 0, y: 7, z: -5, d: 90, yaw: 0, pitch: TILT }, meta = { ...cam }; let ancho = 1, alto = 1;
  function encuadre(v) {
    const t = Math.tan((camera.fov * Math.PI) / 360), a = ancho / alto, cabe = (w, h) => Math.max(h / 2 / t, w / 2 / (t * a));
    if (v === "tablero") return { x: 0, y: 0, z: 0, d: cabe(W + 1.2, H + (alto > 560 ? 4 : 2)) + 3, yaw: 0, pitch: TILT };
    if (v === "maqueta") return { x: 0, y: 11.4 + 6.6, z: -13, d: cabe(34, 19) + 9, yaw: 0.24, pitch: 0.3 };
    return { x: 0, y: ancho < 620 ? 6.6 : 7.9, z: -5, d: cabe(W + 1.4, 42.6) + 4, yaw: 0, pitch: TILT };
  }
  function ver(v, ya) { vista = v; Object.assign(meta, encuadre(v)); if (ya || quieto) Object.assign(cam, meta); tres.classList.toggle("fijo", v !== "todo"); document.querySelectorAll("[data-vista]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.vista === v))); }
  function medidas() { ancho = lienzo.clientWidth; alto = lienzo.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dedo ? 1.75 : 2)); renderer.setSize(ancho, alto, false); camera.aspect = ancho / alto; camera.updateProjectionMatrix(); const e = encuadre(vista); meta.d = e.d; cam.d = e.d; }
  const ro = new ResizeObserver(medidas); ro.observe(lienzo);
  const acercar = (k) => { meta.d = clamp(meta.d * k, 16, 210); };

  /* ---------- Cables ---------- */
  const ruteador = Ruteador.crear();
  const papel = ([a, b]) => { const p = [a, b].map((k) => bornes.get(k).papel); return p.includes("PE") ? "PE" : p.includes("sen") ? "sen" : p[0]; };
  function salida(b) { const q = eq.find((e) => e.id === b.eq), [dx, dy] = b.dir, lx = dx ? q.w / 2 - Math.abs(b.dx) : 0, ly = dy ? q.h / 2 - Math.abs(b.dy) : 0; return [b.x + dx * (lx + 0.62), b.y + dy * (ly + 0.62)]; }
  function redondear(p, r = 0.55) { // esquinas suaves en una línea quebrada
    const s = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], u = a.clone().sub(b), v = c.clone().sub(b), lu = u.length(), lv = v.length(); if (lu < 1e-3 || lv < 1e-3) continue; const k = Math.min(r, lu / 2, lv / 2); u.multiplyScalar(k / lu).add(b); v.multiplyScalar(k / lv).add(b); for (let t = 0; t <= 1.001; t += 0.25) s.push(new THREE.Vector3((1 - t) ** 2 * u.x + 2 * t * (1 - t) * b.x + t * t * v.x, (1 - t) ** 2 * u.y + 2 * t * (1 - t) * b.y + t * t * v.y, (1 - t) ** 2 * u.z + 2 * t * (1 - t) * b.z + t * t * v.z)); }
    s.push(p[p.length - 1]); return s;
  }
  let tendidos = [];
  function dibujarCables() {
    gCables.children.slice().forEach((o) => { o.geometry.dispose(); gCables.remove(o); });
    ruteador.preparar(W - 1.4, H - 1.2, [...eq.map((q) => [q.x, q.y, q.w + 0.3, q.h + 0.3]), ...eq.filter((q) => q.etiqueta).map((q) => q.etiqueta)]);
    tendidos = cables.map(([a, b], i) => {
      const p = bornes.get(a), q = bornes.get(b), sp = salida(p), sq = salida(q), pp = papel([a, b]), r = pp === "sen" ? 0.17 : 0.22, ruta = ruteador.trazar(sp, p.dir, sq, q.dir), niv = 0.3 + (i % 3) * 0.05, z = (m, n) => (Math.abs(m[0] - n[0]) > Math.abs(m[1] - n[1]) ? niv : niv + 0.46);
      const pts = [V(p.x, p.y, p.z), V(p.x, p.y, p.z + 0.35), V(sp[0], sp[1], p.z + 0.2)];
      if (ruta && ruta.length > 1) { const l = [sp, ...ruta.slice(1, -1), sq]; l.slice(0, -1).forEach((m, k) => { const n = l[k + 1], zz = z(m, n); pts.push(V(m[0], m[1], zz), V(n[0], n[1], zz)); }); } else pts.push(V((sp[0] + sq[0]) / 2, (sp[1] + sq[1]) / 2, 4.6));
      pts.push(V(sq[0], sq[1], q.z + 0.2), V(q.x, q.y, q.z + 0.35), V(q.x, q.y, q.z));
      const limpio = pts.filter((x, k) => !k || x.distanceTo(pts[k - 1]) > 0.02), s = redondear(limpio), curva = new THREE.CatmullRomCurve3(s, false, "catmullrom", 0.12), malla = new THREE.Mesh(new THREE.TubeGeometry(curva, Math.min(420, s.length * 3), r, 8, false), M(TINTE[pp], 0, 0.42)); malla.castShadow = malla.receiveShadow = true; gCables.add(malla);
      const largo = [0]; for (let k = 1; k < s.length; k++) largo.push(largo[k - 1] + s[k].distanceTo(s[k - 1])); return { s, largo, total: largo[largo.length - 1], malla, r, fase: 0 };
    });
  }
  function enCurva(t, d) { const { s, largo } = t; let a = 0, b = largo.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (largo[m] > d) b = m; else a = m; } const k = (d - largo[a]) / Math.max(1e-6, largo[b] - largo[a]); return [s[a].x + (s[b].x - s[a].x) * k, s[a].y + (s[b].y - s[a].y) * k, s[a].z + (s[b].z - s[a].z) * k]; }
  function corrienteViva(dt) {
    let n = 0; if (energia && !falla && sim.ic) tendidos.forEach((t, i) => { const I = sim.ic[i] || 0, a = Math.abs(I); if (a < 2e-4) return; const v = (1.2 + 1.5 * clamp(Math.log10(a / 2e-4), 0, 6)) * (quieto ? 0 : 1); t.fase = (t.fase + Math.sign(I) * v * dt) % 2.4; const e = 1 + 0.5 * clamp(Math.log10(a / 0.01) / 4); for (let d = ((t.fase % 2.4) + 2.4) % 2.4; d < t.total && n < 900; d += 2.4) { const [x, y, z] = enCurva(t, d); mat4.makeScale(e, e, e); mat4.setPosition(x, y, z + t.r + 0.06); puntos.setMatrixAt(n++, mat4); } });
    puntos.count = n; puntos.instanceMatrix.needsUpdate = true;
  }
  const igual = (c, a, b) => (c[0] === a && c[1] === b) || (c[0] === b && c[1] === a);
  function cambio(nuevos, sinHistoria) {
    if (!sinHistoria) { historia.push(cables); if (historia.length > 100) historia.shift(); } cables = nuevos; if (!falla) guardado.cables[caso.id] = cables.map((c) => c.slice(0, 2)); guardar(); sim.cablear(cables); pinza = null; dibujarCables(); listarCables(); revisar();
  }
  function tender(a, b) { if (a === b || cables.some((c) => igual(c, a, b))) return; if (falla) return avisar("Estás buscando una falla: mide, y después usa «Señalar la falla».", ""); cambio([...cables, [a, b]]); }
  function siguienteCable() { return cablesDe(caso).find(([a, b]) => !cables.some((c) => igual(c, a, b))); }

  /* ---------- Revisión ---------- */
  let espera = 0;
  function revisar() {
    clearTimeout(espera); espera = setTimeout(() => {
      const m = mandosDe(caso); Object.keys(caso.solm || {}).forEach((k) => { m[k] = mandos[k]; });
      resultado = falla ? null : probar(caso, cables, m); if (resultado && resultado.completo && !guardado.hechos.includes(caso.id)) { guardado.hechos.push(caso.id); guardar(); rotular(); } escribir();
    }, 90);
  }
  function escribir() {
    const vivas = [...sim.faltas.values()], listos = resultado ? resultado.pruebas.filter((p) => p.ok).length : 0, completo = resultado && resultado.completo, faltas = [...new Set([...vivas, ...(resultado && cables.length ? resultado.faltas.values() : [])])], tarjeta = $("marcha");
    tarjeta.dataset.estado = falla ? "" : faltas.length ? "falla" : completo ? "listo" : "";
    $("estado").textContent = falla ? (falla.lista ? "Falla encontrada" : "Hay un cable con falla") : faltas.length ? "Algo salió mal" : completo ? (energia ? "Funciona" : "Cableado listo: energiza") : cables.length ? `${listos} de ${resultado ? resultado.pruebas.length : 0} pruebas pasan` : "Todavía no hay cables";
    $("faltas").replaceChildren(...(falla && !falla.lista ? [nodo("li", "Energiza y mide tensiones con «Medir», o corta la energía y mide resistencia. Cuando sepas cuál es, usa «Señalar la falla» y toca el cable.")] : faltas.map((t) => nodo("li", t))));
    $("pruebas").replaceChildren(...(resultado ? resultado.pruebas : caso.pruebas.map((p) => ({ t: p.t }))).map((p) => { const li = nodo("li", p.t, p.ok ? "ok" : ""); if (!falla) li.append(nodo("span", p.d || (p.ok ? "Listo" : "Pendiente"))); return li; }));
    $("energia").classList.toggle("listo", Boolean(completo && !energia && !vivas.length)); $("reponer").hidden = !sim.faltas.size;
  }

  /* ---------- Avisos y sonido ---------- */
  let cierra = 0; function avisar(t, clase = "", seg = 6) { const a = $("aviso"); a.textContent = t; a.className = clase; a.hidden = false; clearTimeout(cierra); cierra = setTimeout(() => { a.hidden = true; }, seg * 1000); }
  let vistas = 0, dichos = 0; function vigilar() { if (sim.faltas.size > vistas) { vistas = sim.faltas.size; avisar([...sim.faltas.values()].pop(), "mal", 9); escribir(); } else if (sim.avisos.size > dichos) { dichos = sim.avisos.size; avisar([...sim.avisos.values()].pop(), "", 9); } }
  let audio = null, sonando = false;
  function sonido() {
    if (!audio) { const c = new (window.AudioContext || window.webkitAudioContext)(), g = c.createGain(), o = c.createOscillator(); g.gain.value = 0; o.connect(g); g.connect(c.destination); o.start(); audio = { c, g, o, golpe: 0 }; } audio.c.resume(); sonando = !sonando; $("sonido").setAttribute("aria-pressed", String(sonando)); $("sonido").textContent = sonando ? "Silenciar" : "Activar sonido"; if (!sonando) audio.g.gain.setTargetAtTime(0, audio.c.currentTime, 0.02);
  }
  function sonar(t) {
    if (!audio || !sonando) return; const q = energia && caso.son ? caso.son(sim) : null, { c, g, o } = audio; if (!q || q.golpe) g.gain.setTargetAtTime(0, c.currentTime, 0.03);
    if (q && !q.golpe) { o.type = q.tipo; o.frequency.setTargetAtTime(clamp(q.f, 20, 14000) * (q.trino && t % 0.8 > 0.4 ? 1.26 : 1), c.currentTime, 0.025); g.gain.setTargetAtTime(q.v, c.currentTime, 0.03); }
    if (q && q.golpe && t > audio.golpe) { audio.golpe = t + q.ritmo; const b = c.createOscillator(), e = c.createGain(), n = c.currentTime; b.frequency.setValueAtTime(q.f * 2.6, n); b.frequency.exponentialRampToValueAtTime(q.f, n + 0.07); e.gain.setValueAtTime(Math.max(0.001, q.v), n); e.gain.exponentialRampToValueAtTime(0.0008, n + 0.32); b.connect(e); e.connect(c.destination); b.start(n); b.stop(n + 0.34); }
  }

  /* ---------- Mandos y lecturas ---------- */
  const valor = (q, v) => (q.tipo === "rango" ? `${num(v, 3)}${q.u ? ` ${q.u}` : ""}` : "");
  function ponMando(id, v) { mandos[id] = v; sim.m[id] = v; guardado.mandos[caso.id] = { ...mandos }; guardar(); if (caso.solm && id in caso.solm) revisar(); const e = $(`m-${id}`); if (e) { if (e.type === "checkbox") e.checked = v; else if (e.type === "range") { e.value = v; e.closest("label").querySelector("output").textContent = valor(caso.mandos.find((q) => q.id === id), v); } else e.value = String(caso.mandos.find((q) => q.id === id).op.findIndex((o) => o[0] === v)); } }
  function armarMandos() {
    $("mandos").replaceChildren(...caso.mandos.map((q) => {
      const l = nodo("label", undefined, `${q.tipo}${caso.solm && q.id in caso.solm ? " elegir" : ""}`), s = nodo("span", q.t); let e; l.append(s);
      if (q.tipo === "si") { e = nodo("input"); e.type = "checkbox"; e.checked = mandos[q.id]; e.addEventListener("change", () => ponMando(q.id, e.checked)); }
      else if (q.tipo === "rango") { e = nodo("input"); Object.assign(e, { type: "range", min: q.min, max: q.max, step: q.paso }); e.value = mandos[q.id]; const o = nodo("output", valor(q, mandos[q.id])); s.append(o); e.addEventListener("input", () => ponMando(q.id, Number(e.value))); }
      else { e = nodo("select"); q.op.forEach(([, t], i) => { const o = nodo("option", t); o.value = String(i); e.append(o); }); e.value = String(q.op.findIndex((o) => o[0] === mandos[q.id])); e.addEventListener("change", () => ponMando(q.id, q.op[Number(e.value)][0])); }
      e.id = `m-${q.id}`; l.append(e); return l;
    }));
  }
  const leer = ([, u, f, d]) => { const v = f(sim); return typeof v === "string" ? `${v}${u && v ? ` ${u}` : ""}` : `${v.toLocaleString("es-CL", { minimumFractionDigits: d, maximumFractionDigits: d })}${u ? ` ${u}` : ""}`; };
  let filas = [];
  function armarLecturas() { filas = caso.lec.map((l) => { const d = nodo("div"), v = nodo("dd"); d.append(nodo("dt", l[0]), v); return { d, v, l }; }); $("lecturas").replaceChildren(...filas.map((f) => f.d)); }
  // Curva de potencia del panel: una serie, su máximo y el punto donde está trabajando
  const NS = "http://www.w3.org/2000/svg", svg = $("curva").querySelector("svg"), dibuja = (t, a, txt) => { const e = document.createElementNS(NS, t); Object.entries(a).forEach(([k, v]) => e.setAttribute(k, v)); if (txt !== undefined) e.textContent = txt; return e; }; let cursor = null;
  function curva() {
    const pan = sim.d[caso.grafico.panel], mp = sim.d[caso.grafico.mppt], w = svg.clientWidth || 280, h = 132, L = 6, B = 20, T = 18, k = maximo(pan.o, sim.amb.G ?? 0, sim.amb.T ?? 25), top = pan.o.vmp * pan.o.imp * 1.15, vm = pan.o.voc * 1.16, X = (v) => L + (v / vm) * (w - L - 6), Y = (p) => h - B - (p / top) * (h - B - T), h_ = [];
    h_.push(dibuja("line", { x1: L, x2: w - 6, y1: h - B, y2: h - B, stroke: "var(--line)" })); [0, Math.round(vm / 2 / 5) * 5, Math.round((vm * 0.94) / 5) * 5].forEach((v, i) => h_.push(dibuja("text", { x: X(v), y: h - 5, "text-anchor": i ? "middle" : "start" }, `${v} V`)));
    if (k.p > 0) { let d = ""; for (let i = 0; i <= 60; i++) { const v = (k.e.voc * i) / 60; d += `${i ? "L" : "M"}${X(v).toFixed(1)} ${Y(Math.max(0, v * Circuito.corrientePanel(k.e, v))).toFixed(1)}`; } h_.push(dibuja("path", { d, fill: "none", stroke: "var(--cyan)", "stroke-width": 2, "stroke-linejoin": "round" }), dibuja("line", { x1: X(k.v), x2: X(k.v), y1: Y(k.p), y2: h - B, stroke: "var(--muted)", "stroke-dasharray": "3 4" }), dibuja("text", { x: Math.min(X(k.v), w - 60), y: Y(k.p) - 7, "text-anchor": "middle" }, `máximo ${num(k.p, 0)} W`)); }
    if (mp.vp > 0.5 && mp.bat) { const x = X(mp.vp), y = Y(Math.max(0, mp.pp)); h_.push(dibuja("circle", { cx: x, cy: y, r: 6, fill: "var(--amber)", stroke: "var(--panel)", "stroke-width": 2 })); if (Math.abs(mp.pp - k.p) > top * 0.13) h_.push(dibuja("text", { x: clamp(x, 34, w - 34), y: y - 11, "text-anchor": "middle", class: "fuerte" }, `${num(mp.pp, 0)} W`)); }
    if (cursor !== null && k.p > 0) { const v = clamp(((cursor - L) / (w - L - 6)) * vm, 0, k.e.voc), p = Math.max(0, v * Circuito.corrientePanel(k.e, v)); h_.push(dibuja("line", { x1: X(v), x2: X(v), y1: T, y2: h - B, stroke: "var(--text)", "stroke-width": 1 }), dibuja("circle", { cx: X(v), cy: Y(p), r: 4, fill: "var(--text)" }), dibuja("text", { x: clamp(X(v), 50, w - 50), y: 11, "text-anchor": "middle", class: "fuerte" }, `${num(v)} V, ${num(p, 0)} W`)); }
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`); svg.replaceChildren(...h_);
  }
  svg.addEventListener("pointermove", (e) => { cursor = e.clientX - svg.getBoundingClientRect().left; }); svg.addEventListener("pointerleave", () => { cursor = null; });

  /* ---------- Multímetro ---------- */
  function medir() {
    const caja = $("tester"); caja.hidden = uso !== "medir"; pRoja.visible = pNegra.visible = false; if (uso !== "medir") return;
    const lado = (id) => { const b = bornes.get(id), q = eq.find((e) => e.id === b.eq); return `${q.nombre.split(",")[0]}${b.rot ? ` ${b.rot}` : ""}`; };
    if (pinza !== null && cables[pinza]) { const i = Math.abs(sim.ic ? sim.ic[pinza] : 0); $("tester-modo").textContent = "Pinza, corriente"; $("tester-valor").textContent = i < 1 ? `${num(i * 1000, i < 0.1 ? 2 : 1)} mA` : `${num(i, 2)} A`; $("tester-donde").textContent = `${lado(cables[pinza][0])} a ${lado(cables[pinza][1])}`; return; }
    puntas.forEach((id, i) => { const b = bornes.get(id), p = i ? pNegra : pRoja; p.position.set(b.x, b.y, b.z + 0.1); p.visible = true; });
    if (puntas.length < 2) { $("tester-modo").textContent = energia ? "Tensión" : "Resistencia"; $("tester-valor").textContent = "– –"; $("tester-donde").textContent = puntas.length ? "Toca el segundo borne." : "Toca dos bornes, o un cable para medir su corriente."; return; }
    const [a, b] = puntas, ca = [a, b].some((k) => ["L", "N"].includes(bornes.get(k).papel)); $("tester-donde").textContent = `${lado(a)} a ${lado(b)}`;
    if (energia) { const v = sim.v(a, b); $("tester-modo").textContent = ca ? "Tensión, V CA" : "Tensión, V CC"; $("tester-valor").textContent = Math.abs(v) < 0.5 && Math.abs(v) > 0.0005 && !ca ? `${num(v * 1000, 1)} mV` : `${num(ca ? Math.abs(v) : v, 2)} V`; }
    else { const r = sim.ohm(a, b); $("tester-modo").textContent = "Resistencia"; $("tester-valor").textContent = r > 5e6 ? "OL" : r > 1000 ? `${num(r / 1000, 2)} kΩ` : `${num(r, r < 10 ? 2 : 1)} Ω`; }
  }

  /* ---------- Puntero ---------- */
  const v3 = V(0, 0, 0), rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(), plano = new THREE.Plane();
  const enPantalla = (x, y, z) => { v3.set(x, y, z).applyMatrix4(tablero.matrixWorld).project(camera); return [((v3.x + 1) / 2) * ancho, ((1 - v3.y) / 2) * alto]; };
  const local = (e) => { const r = tres.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function borneEn(px, py, tol) { let m = null, d = tol; bornes.forEach((b) => { const [x, y] = enPantalla(b.x, b.y, b.z), k = Math.hypot(x - px, y - py); if (k < d) { d = k; m = b.id; } }); return m; }
  function cableEn(px, py, tol) { let m = null, d = tol; tendidos.forEach((t, i) => { for (let k = 1; k < t.s.length; k++) { const a = enPantalla(t.s[k - 1].x, t.s[k - 1].y, t.s[k - 1].z), b = enPantalla(t.s[k].x, t.s[k].y, t.s[k].z), l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, u = l ? clamp(((px - a[0]) * (b[0] - a[0]) + (py - a[1]) * (b[1] - a[1])) / l) : 0, q = Math.hypot(a[0] + u * (b[0] - a[0]) - px, a[1] + u * (b[1] - a[1]) - py); if (q < d) { d = q; m = i; } } }); return m; }
  function equipoEn(px, py) { v2.set((px / ancho) * 2 - 1, 1 - (py / alto) * 2); rayo.setFromCamera(v2, camera); const n = V(0, 0, 1).applyMatrix4(new THREE.Matrix4().extractRotation(tablero.matrixWorld)); plano.setFromNormalAndCoplanarPoint(n, V(0, 0, 1.6).applyMatrix4(tablero.matrixWorld)); if (!rayo.ray.intersectPlane(plano, v3)) return null; tablero.worldToLocal(v3); return eq.find((q) => Math.abs(q.x - v3.x) < q.w / 2 && Math.abs(q.y - v3.y) < q.h / 2) || null; }
  const enBorne = (o, id) => { const b = id && bornes.get(id); o.visible = Boolean(b); if (b) o.position.set(b.x, b.y, b.z + 0.12); };
  const tol = dedo ? 26 : 17; let toque = null; const dedos = new Map(); let pellizco = 0;

  function tocarBorne(id) {
    if (uso === "medir") { pinza = null; puntas = puntas.length === 2 ? [id] : puntas[0] === id ? [] : [...puntas, id]; return; }
    if (uso === "borrar") { const q = cables.filter((c) => c[0] !== id && c[1] !== id); if (q.length !== cables.length && !falla) cambio(q); return; }
    if (uso !== "cable") return; if (sel && sel !== id) { tender(sel, id); sel = null; cerrarBornes(); } else sel = sel === id ? null : id; guias.forEach((g) => { g.visible = false; });
  }
  function tocarCable(i) {
    if (uso === "medir") { puntas = []; pinza = i; return true; } if (uso === "borrar") { if (!falla) cambio(cables.filter((_, k) => k !== i)); return true; }
    if (uso === "falla" && falla && !falla.lista) { falla.intentos++; if (i === falla.i) { falla.lista = true; const era = falla.r === "abierto" ? "estaba cortado por dentro" : "tenía un borne flojo"; cables = cables.map((c) => c.slice(0, 2)); sim.cablear(cables); avisar(`Ese era: ${era}. ${falla.intentos === 1 ? "Lo encontraste al primer intento." : `Lo encontraste en ${falla.intentos} intentos.`}`, "bien", 9); falla = null; usar("cable"); $("uso-falla").hidden = true; $("falla").textContent = "Buscar otra falla"; revisar(); } else avisar("Ese cable está bueno. Sigue midiendo.", "mal"); return true; } return false;
  }
  function abrirBornes(q) {
    const c = $("bornes"); c.replaceChildren(nodo("span", q.nombre), ...q.bornes.map((b) => { const k = nodo("button", b.rot || b.clave); k.type = "button"; k.style.setProperty("--c", TINTE[b.papel]); k.setAttribute("aria-pressed", String(sel === b.id || puntas.includes(b.id))); k.addEventListener("click", () => { tocarBorne(b.id); if (!c.hidden) abrirBornes(q); }); return k; })); c.hidden = false;
  }
  const cerrarBornes = () => { $("bornes").hidden = true; };
  function tocarEquipo(q) { const d = sim.d[q.id]; if (d.o.m && q.tipo === "interruptor") { ponMando(d.o.m, !mandos[d.o.m]); return; } if (EquiposGuia.T[q.tipo].toca) { sim.tocar(q.id); return; } if (uso === "cable" || uso === "medir") abrirBornes(q); }

  tres.addEventListener("pointerdown", (e) => {
    const [x, y] = local(e); dedos.set(e.pointerId, [x, y]); if (dedos.size === 2) { const [a, b] = [...dedos.values()]; pellizco = Math.hypot(a[0] - b[0], a[1] - b[1]); toque = null; return; } if (e.button) return;
    try { tres.setPointerCapture(e.pointerId); } catch (err) { /* puntero ya suelto */ } toque = { x, y, px: x, py: y, movio: false, borne: borneEn(x, y, tol) };
  });
  tres.addEventListener("pointermove", (e) => {
    const [x, y] = local(e);
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [x, y]);
    if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pellizco) acercar(pellizco / d); pellizco = d; return; }
    if (toque) {
      if (!toque.movio && Math.hypot(x - toque.x, y - toque.y) > (dedo ? 9 : 5)) { toque.movio = true; if (toque.borne && uso === "cable") sel = toque.borne; }
      if (toque.movio && !(toque.borne && uso === "cable")) { const dx = x - toque.px, dy = y - toque.py, esc = (2 * cam.d * Math.tan((camera.fov * Math.PI) / 360)) / alto; if (vista === "tablero") { meta.x = clamp(meta.x - dx * esc, -W / 2, W / 2); const u = dy * esc; meta.y = clamp(meta.y + u * Math.cos(TILT), -11, 12); meta.z = -Math.tan(TILT) * meta.y; } else { meta.yaw = clamp(meta.yaw - dx * 0.006, -1.15, 1.15); if (!dedo || vista === "maqueta") meta.pitch = clamp(meta.pitch + dy * 0.005, 0.06, 1.1); } tres.classList.add("gira"); }
      if (toque.movio && toque.borne && uso === "cable") enBorne(anillo2, borneEn(x, y, tol * 1.4)); toque.px = x; toque.py = y; return;
    }
    if (e.pointerType === "mouse") { const b = borneEn(x, y, tol), g = $("globo"); enBorne(anillo2, b); const c = b || uso === "cable" ? null : cableEn(x, y, 9); tres.classList.toggle("toca", Boolean(b) || c !== null); if (b) { const k = bornes.get(b), q = eq.find((o) => o.id === k.eq); g.textContent = `${q.nombre}${k.rot ? `, ${k.rot}` : ""}`; g.hidden = false; g.style.transform = `translate(${clamp(x + 14, 4, Math.max(4, ancho - g.offsetWidth - 6))}px, ${Math.max(4, y - 38)}px)`; } else g.hidden = true; }
  });
  const fin = (e) => {
    dedos.delete(e.pointerId); if (dedos.size < 2) pellizco = 0; tres.classList.remove("gira"); const q = toque; toque = null; if (!q || e.type === "pointercancel") return; const [x, y] = local(e);
    if (q.movio) { if (q.borne && uso === "cable") { const b = borneEn(x, y, tol * 1.4); if (b && b !== q.borne) tender(q.borne, b); sel = null; } return; }
    if (q.borne) return tocarBorne(q.borne); const c = uso === "cable" ? null : cableEn(x, y, dedo ? 18 : 11); if (c !== null && tocarCable(c)) return; const p = equipoEn(x, y); if (p) tocarEquipo(p); else { sel = null; cerrarBornes(); }
  };
  tres.addEventListener("pointerup", fin); tres.addEventListener("pointercancel", fin); tres.addEventListener("pointerleave", () => { $("globo").hidden = true; if (!toque) anillo2.visible = false; });
  tres.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey && document.activeElement !== tres) return; e.preventDefault(); acercar(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  tres.addEventListener("keydown", (e) => { const p = { ArrowLeft: ["yaw", 0.12], ArrowRight: ["yaw", -0.12], ArrowUp: ["pitch", 0.08], ArrowDown: ["pitch", -0.08] }[e.key]; if (p) { e.preventDefault(); meta[p[0]] = clamp(meta[p[0]] + p[1], p[0] === "yaw" ? -1.15 : 0.06, 1.15); } if (e.key === "Escape") { sel = null; puntas = []; pinza = null; cerrarBornes(); } });

  /* ---------- Ejercicios, lista y bitácora ---------- */
  const numero = (t) => { let s = t.trim().replace(/\s/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); return s ? Number(s) : NaN; };
  function armarEjercicios() {
    $("ejercicios").replaceChildren(...caso.calc.map((q, i) => {
      const d = nodo("div", undefined, "ej"), f = nodo("form", undefined, "fila"), e = nodo("input"), b = nodo("button", "Comprobar", "button"), r = nodo("p", "", "res"), s = nodo("details"), l = nodo("ol"), p = nodo("p", q.q); p.id = `pregunta-${i}`; Object.assign(e, { type: "text", inputMode: "decimal", id: `respuesta-${i}`, autocomplete: "off" }); e.setAttribute("aria-labelledby", p.id); b.type = "submit"; r.setAttribute("role", "status"); q.p.forEach((t) => l.append(nodo("li", t))); s.append(nodo("summary", "Ver el desarrollo"), l); f.append(e, nodo("span", q.u), b, r);
      f.addEventListener("submit", (ev) => { ev.preventDefault(); const v = numero(e.value); if (Number.isNaN(v)) { r.className = "res no"; r.textContent = "Escribe un número."; return; } const ok = Math.abs(v - q.v) <= Math.abs(q.v) * 0.02, pot = Math.round(Math.log10(Math.abs(v / q.v))); r.className = `res ${ok ? "ok" : "no"}`; r.textContent = ok ? "Correcto." : pot && Math.abs(v / q.v / 10 ** pot - 1) <= 0.02 ? "Los dígitos están bien: revisa la unidad o la coma." : "Todavía no. Revisa el planteamiento."; });
      d.append(p, f, s); return d;
    }));
  }
  const rotulo = (id) => { const b = bornes.get(id), q = eq.find((e) => e.id === b.eq), pos = q.tipo === "barra" ? ` borne ${b.clave}` : ""; return `${q.nombre}${b.rot ? `: ${b.rot}` : pos}`; };
  function armarListas() { ["desde", "hasta"].forEach((id) => { const s = $(id); s.replaceChildren(...eq.map((q) => { const g = nodo("optgroup"); g.label = q.nombre; q.bornes.forEach((b) => { const o = nodo("option", rotulo(b.id)); o.value = b.id; g.append(o); }); return g; })); }); }
  function listarCables() { $("cables").replaceChildren(...cables.map((c, i) => { const li = nodo("li", `${rotulo(c[0])} → ${rotulo(c[1])} `), b = nodo("button", "Quitar"); b.type = "button"; b.setAttribute("aria-label", `Quitar el cable ${i + 1}`); b.addEventListener("click", () => { if (!falla) cambio(cables.filter((_, k) => k !== i)); }); li.append(b); return li; })); }
  $("conectar").addEventListener("submit", (e) => { e.preventDefault(); tender($("desde").value, $("hasta").value); });
  function pintarBitacora() { $("caja-bitacora").hidden = !bitacora.length; const c = nodo("tr"); c.append(nodo("th", "N°"), ...caso.lec.map((l) => nodo("th", l[0]))); $("bit-cabeza").replaceChildren(c); $("bit-cuerpo").replaceChildren(...bitacora.map((f, i) => { const tr = nodo("tr"); tr.append(nodo("td", String(i + 1)), ...f.map((v) => nodo("td", v))); return tr; })); }
  $("anotar").addEventListener("click", () => { bitacora.push(caso.lec.map(leer)); pintarBitacora(); avisar(`Lectura ${bitacora.length} anotada en la bitácora.`, "", 2.5); }); $("bit-borrar").addEventListener("click", () => { bitacora = []; pintarBitacora(); });

  /* ---------- Casos ---------- */
  function rotular() {
    document.querySelectorAll("#caso option").forEach((o) => { const c = CASOS.find((x) => x.id === o.value); o.textContent = `${c.n}. ${c.t}, ${c.sector.toLowerCase()}${guardado.hechos.includes(c.id) ? " ✓" : ""}`; }); document.querySelectorAll("#talleres button").forEach((b) => { const l = CASOS.filter((c) => c.taller === b.dataset.k); b.querySelector("small").textContent = `${l.filter((c) => guardado.hechos.includes(c.id)).length} de ${l.length} listos`; });
    document.querySelectorAll("#indice a").forEach((a) => { const c = CASOS.find((x) => x.id === a.hash.slice(1)); a.textContent = `${c.t}${guardado.hechos.includes(c.id) ? " ✓" : ""}`; if (caso && c.id === caso.id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
  }
  function reiniciarSim() { sim = new Sim(caso, cables, mandos, energia); vistas = dichos = 0; escribir(); }
  function usar(u) { uso = u; sel = null; puntas = []; pinza = null; cerrarBornes(); document.querySelectorAll("[data-uso]").forEach((b) => { b.classList.toggle("active", b.dataset.uso === u); b.setAttribute("aria-pressed", String(b.dataset.uso === u)); }); }
  function energizar(v) { energia = v; sim.energia = v; const b = $("energia"); b.setAttribute("aria-pressed", String(v)); b.querySelector("span").textContent = v ? "Energizado: cortar" : "Energizar"; escribir(); }
  function cargar(id) {
    caso = CASOS.find((c) => c.id === id) || CASOS[0]; eq = armar(caso); bornes = new Map(eq.flatMap((q) => q.bornes).map((b) => [b.id, b])); falla = null; historia = []; bitacora = []; $("uso-falla").hidden = true; $("falla").textContent = "Buscar una falla"; $("aviso").hidden = true; resultado = null;
    const base = mandosDe(caso), previos = guardado.mandos[caso.id] || {}; mandos = Object.fromEntries(caso.mandos.map((q) => { const v = previos[q.id]; const sirve = v !== undefined && typeof v === typeof q.v && (q.tipo !== "lista" || q.op.some((o) => o[0] === v)); return [q.id, sirve ? v : base[q.id]]; }));
    cables = (guardado.cables[caso.id] || []).filter((c) => bornes.has(c[0]) && bornes.has(c[1]));
    soltar(gEquipos); piezas = eq.map((q) => { const p = crear(q); gEquipos.add(p.G); return p; });
    soltar(lugar); const g = new THREE.Group(); lugar.add(g); maqueta = MaquetasGuia.T[caso.id](g); pisoMesh = K.placa(33, 15.6, -0.9, 0, M(maqueta.piso, 0, 0.85), 1.2); pisoMesh.rotation.x = -Math.PI / 2; pisoMesh.position.set(0, -0.02, 0); lugar.add(pisoMesh); pintarCielo(...maqueta.cielo); const luz = maqueta.oscuro || 1; sol.intensity = 2.1 * (0.55 + 0.45 * luz); cielo.intensity = 0.7 * (0.6 + 0.4 * luz);
    usar("cable"); reiniciarSim(); energizar(false); dibujarCables(); armarMandos(); armarLecturas(); armarEjercicios(); armarListas(); listarCables(); pintarBitacora();
    $("curva").hidden = !caso.grafico; $("sonido").hidden = !caso.son; $("sector").textContent = caso.sector; $("titulo").textContent = caso.t; $("tema").textContent = `${caso.tema}${/\d/.test(caso.b) ? `, bloque ${caso.b} de la guía` : ""}`; $("ctx").textContent = caso.ctx; $("obj").textContent = caso.obj; $("caso").value = caso.id;
    const pap = [...new Set(cablesDe(caso).map(papel))]; $("colores").replaceChildren(...["pos", "neg", "sen", "L", "N", "PE"].filter((p) => pap.includes(p)).map((p) => { const li = nodo("li"), i = nodo("i"); i.style.background = TINTE[p]; li.append(i, NOMBRES[p]); return li; }));
    document.querySelectorAll("#talleres button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.k === caso.taller))); if (location.hash.slice(1) !== caso.id) history.replaceState(null, "", `#${caso.id}`); rotular(); ver(vista === "tablero" && ancho > 700 ? "todo" : vista); revisar();
  }

  /* ---------- Botones ---------- */
  TALLERES.forEach(([k, t, d]) => { const b = nodo("button", t); b.type = "button"; b.dataset.k = k; b.title = d; b.append(nodo("small")); b.addEventListener("click", () => { if (caso.taller !== k) cargar(CASOS.find((c) => c.taller === k).id); }); $("talleres").append(b); const g = nodo("optgroup"); g.label = t; CASOS.filter((c) => c.taller === k).forEach((c) => { const o = nodo("option"); o.value = c.id; g.append(o); }); $("caso").append(g); });
  $("indice").replaceChildren(...SECTORES.map((s) => { const e = nodo("section"); e.append(nodo("h3", s), ...CASOS.filter((c) => c.sector === s).map((c) => { const a = nodo("a"); a.href = `#${c.id}`; return a; })); return e; }));
  $("caso").addEventListener("change", (e) => cargar(e.target.value)); const mover = (d) => cargar(CASOS[(caso.n - 1 + d + 27) % 27].id); $("anterior").addEventListener("click", () => mover(-1)); $("siguiente").addEventListener("click", () => mover(1));
  addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id !== caso.id && CASOS.some((c) => c.id === id)) { cargar(id); lienzo.scrollIntoView({ block: "center", behavior: quieto ? "auto" : "smooth" }); } });
  document.querySelectorAll("[data-uso]").forEach((b) => b.addEventListener("click", () => usar(b.dataset.uso))); document.querySelectorAll("[data-vista]").forEach((b) => b.addEventListener("click", () => ver(b.dataset.vista))); $("mas").addEventListener("click", () => acercar(0.8)); $("menos").addEventListener("click", () => acercar(1.25));
  $("energia").addEventListener("click", () => energizar(!energia)); $("reponer").addEventListener("click", () => { reiniciarSim(); avisar("Equipos repuestos. Corrige el cableado antes de energizar otra vez."); energizar(false); }); $("sonido").addEventListener("click", sonido);
  $("deshacer").addEventListener("click", () => { if (historia.length && !falla) { const a = historia.pop(); cambio(a, true); } }); $("limpiar").addEventListener("click", () => { if (falla) terminarFalla(); if (cables.length) cambio([]); });
  $("pista").addEventListener("click", () => { if (falla) return; const p = siguienteCable(); if (p) { cambio([...cables, p]); guias.forEach((g, i) => enBorne(g, p[i])); setTimeout(() => guias.forEach((g) => { g.visible = false; }), 2600); } });
  const resolver = () => { cambio(cablesDe(caso)); Object.entries(caso.solm || {}).forEach(([k, v]) => ponMando(k, v)); };
  $("solucion").addEventListener("click", () => { terminarFalla(); resolver(); });
  function terminarFalla() { if (!falla) return; falla = null; cables = cables.map((c) => c.slice(0, 2)); sim.cablear(cables); $("uso-falla").hidden = true; $("falla").textContent = "Buscar una falla"; usar("cable"); revisar(); }
  $("falla").addEventListener("click", () => {
    if (falla) { const c = falla.i; terminarFalla(); avisar(`Era el cable de ${rotulo(cables[c][0])} a ${rotulo(cables[c][1])}.`); return; }
    resolver(); const p = caso.pruebas[0]; Object.entries(p.m || {}).forEach(([k, v]) => ponMando(k, v)); reiniciarSim(); const prueba = new Sim(caso, cables, mandos).correr(1.5), i = Math.floor(Math.random() * cables.length), I = Math.abs(prueba.ic[i]), r = I > 3 && Math.random() < 0.5 ? Math.max(0.25, 5 / I) : "abierto"; falla = { i, r, intentos: 0 }; cables = cables.map((c, k) => (k === i ? [c[0], c[1], r] : c)); sim.cablear(cables); $("uso-falla").hidden = false; $("falla").textContent = "Rendirse"; energizar(true); usar("medir"); resultado = null; escribir(); avisar("Todo está cableado, pero un cable tiene una falla que no se ve. Mide hasta encontrarlo.", "", 9);
  });

  /* ---------- Ciclo ---------- */
  let previo = performance.now(), resto = 0, reloj = 0, lento = 0; const qa = new THREE.Group().quaternion.clone();
  function cuadro(ahora) {
    requestAnimationFrame(cuadro); const dt = clamp((ahora - previo) / 1000, 0, 0.1); previo = ahora; if (document.hidden) return; reloj += dt; resto += dt;
    for (let k = 0; resto >= 0.05 && k < 3; k++) { sim.paso(0.05); resto -= 0.05; } if (resto > 0.2) resto = 0; vigilar();
    piezas.forEach((p) => p.actualizar(sim.d[p.q.id], sim, dt)); maqueta.mover(sim, dt, reloj); if (maqueta.dia !== undefined) { sol.intensity = 0.5 + 1.7 * maqueta.dia; cielo.intensity = 0.3 + 0.45 * maqueta.dia; scene.environmentIntensity = 0.35 + 0.4 * maqueta.dia; } else scene.environmentIntensity = 0.3 + 0.45 * (maqueta.oscuro || 1);
    corrienteViva(dt); enBorne(anillo, sel); if (sel) anillo.scale.setScalar(1 + 0.08 * Math.sin(reloj * 7)); sonar(reloj);
    lento += dt; if (lento > 0.16) { lento = 0; filas.forEach((f) => { const t = leer(f.l); if (f.v.textContent !== t) f.v.textContent = t; }); medir(); if (caso.grafico) curva(); }
    Object.keys(cam).forEach((k) => { cam[k] += (meta[k] - cam[k]) * (1 - Math.exp(-dt * 7)); }); camera.position.set(cam.x + cam.d * Math.sin(cam.yaw) * Math.cos(cam.pitch), cam.y + cam.d * Math.sin(cam.pitch), cam.z + cam.d * Math.cos(cam.yaw) * Math.cos(cam.pitch)); camera.lookAt(cam.x, cam.y, cam.z);
    lugar.traverse((o) => { if (o.userData.mira && o.visible) { o.parent.getWorldQuaternion(qa); o.quaternion.copy(qa.invert().multiply(camera.quaternion)); } });
    renderer.render(scene, camera);
  }
  medidas(); cargar(location.hash.slice(1)); ver("todo", true);
  // Los rótulos se pintan otra vez cuando llega la tipografía
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => piezas.forEach((p) => p.repintar()));
  requestAnimationFrame(cuadro);
  // Para las pruebas en el navegador
  window.Guia = { cargar, resolver, energizar, ver, usar, ponMando, get sim() { return sim; }, get resultado() { return resultado; }, get cables() { return cables; }, enPantalla, get bornes() { return bornes; }, saltar: () => Object.assign(cam, meta) };
})();
