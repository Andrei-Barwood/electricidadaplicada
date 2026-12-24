/* Visor 3D compartido por las páginas de componentes y por el tablero 3D de los simuladores.
   Pone la escena, los materiales, las ayudas de geometría, el recorrido por scroll,
   el giro con arrastre y las etiquetas. Cada página aporta sus piezas y su guion.
   1 unidad = 10 mm; x = ancho, y = alto, z = del riel (0) hacia el frente. */
const Visor3D = (() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)");

  // Botón momentáneo: avisa true al apretar y false al soltar (ratón, tacto, teclado y lector de pantalla).
  function pulsador(boton, avisar) {
    let desde = 0, espera = 0, apretado = false;
    const fijar = (v) => { apretado = v; boton.classList.toggle("dentro", v); avisar(v); };
    const bajar = () => { clearTimeout(espera); desde = performance.now(); fijar(true); };
    // Un toque muy breve se mantiene lo justo para que se alcance a ver.
    const soltar = () => {
      if (!apretado) return;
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
    boton.addEventListener("click", (e) => { if (e.detail === 0 && !apretado) { bajar(); soltar(); } });
  }

  // Reloj para simulaciones: llama avanzar(dt en segundos) mientras la sección se vea y activo() lo pida.
  // Devuelve la función que lo echa a andar cuando cambia el estado.
  function latido(seccion, activo, avanzar) {
    let andando = false, visible = false, previo = 0;
    const seguirAndando = () => {
      if (andando || !visible || !activo()) return;
      andando = true;
      requestAnimationFrame(latir);
    };
    function latir(ahora) {
      andando = false;
      avanzar(clamp((ahora - previo) / 1000, 0, 0.1));
      previo = ahora;
      seguirAndando();
    }
    const arrancar = () => { if (!andando) previo = performance.now(); seguirAndando(); };
    const vigia = new IntersectionObserver(([e]) => { visible = e.isIntersecting; arrancar(); });
    vigia.observe(seccion);
    return arrancar;
  }

  // Estudio de luces para que los metales tengan qué reflejar.
  function estudio(renderer, scene) {
    const sala = new THREE.Scene();
    const panel = (c, i, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); sala.add(m);
    };
    sala.add(new THREE.Mesh(new THREE.BoxGeometry(60, 60, 60),
      new THREE.MeshBasicMaterial({ color: "#8088a0", side: THREE.BackSide })));
    panel("#ffffff", 7, 26, 14, 0, 24, 8);
    panel("#dfeaff", 4, 12, 30, -24, 4, 10);
    panel("#fff1cf", 3, 10, 26, 24, 2, 12);
    panel("#ffffff", 2.5, 20, 12, 0, 2, -26);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(sala, 0.03).texture;
    scene.environmentIntensity = 0.75;
    pm.dispose();
  }

  // Materiales y herramientas de geometría. No necesitan una página ni un lienzo.
  function utiles() {
    /* Materiales */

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

    // Pieza conductora: se enciende en celeste cuando lleva corriente.
    function conductor() {
      const m = M.laton.clone();
      m.emissive = new THREE.Color("#0ED1FF");
      m.emissiveIntensity = 0;
      return m;
    }
    function encender(m, si) {
      m.color.set(si ? "#0a6f9e" : "#d8b98a");
      m.emissiveIntensity = si ? 0.55 : 0;
    }

    /* Geometría */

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

    const impresos = [];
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
      impresos.push(pintar);
      return o;
    }

    return { impresos, corte, caja, mat, M, V, grupo, malla, bloque, placa, perfil, tubo, resorte, tornillo, rotulo, conductor, encender };
  }

  // Devuelve null si el navegador no tiene WebGL.
  function crear() {
    const escena = $("escena");
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      $("sin-3d").hidden = false;
      $("pista").hidden = true;
      return null;
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    escena.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 1, 300);

    estudio(renderer, scene);
    const sol = new THREE.DirectionalLight("#ffffff", 2.1);
    sol.position.set(-9, 16, 18);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1024, 1024);
    Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.03;
    scene.add(sol, sol.target);

    const kit = utiles();
    const { corte, impresos, V } = kit;

    /* guion: un estado de cámara por sección, { yaw, pitch, r, c, abre, ... } en grados y unidades;
         r = radio que debe caber, c = centro, abre = despiece de 0 a 1. Admite claves propias.
       reparto: [grupo, desplazamiento] del despiece.
       rotulos: [sección, texto, grupo, punto, desplazamiento en px, visibilidad opcional].
       lento: índice de la sección cuyo avance interno se entrega como "cierre".
       alCuadro: anima las piezas en cada cuadro. Devuelve la función que pide un cuadro nuevo. */
    function iniciar({ guion, reparto, rotulos, lento, alCuadro }) {
      const marcas = rotulos.map(([paso, txt, g, p, d, ver]) => {
        const span = document.createElement("span"), linea = document.createElement("i");
        span.textContent = txt;
        $("marcas").append(linea, span);
        return { paso, g, p: V(...p), d, ver, span, linea, ancho: 0, alto: 0 };
      });

      /* Scroll */

      const secciones = [...document.querySelectorAll("#pasos section")];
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
        const [y5, h5] = tramos[lento];
        return { t: k + smooth(0.27, 0.73, v - k), cierre: clamp(((ref - y5) / h5 - 0.3) / 0.42) };
      }

      /* Giro con arrastre o flechas */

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

      /* Cuadro */

      const vista = { t: 0, cierre: 0, yaw: 0, pitch: 0 };
      const tmp = V(0, 0, 0);
      let pendiente = false, previo = 0;
      const pedirCuadro = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(cuadro); } };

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

        // Despiece: cada grupo se corre en z, o en [x, y, z]
        const abre = val("abre");
        reparto.forEach(([g, d]) => {
          const [x, y, z] = Array.isArray(d) ? d : [0, 0, d];
          g.position.set(x * abre, y * abre, z * abre);
        });
        alCuadro({ t, paso, val, cierre: vista.cierre, seguir });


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
          if (m.ver) o *= m.ver();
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

      if (document.fonts && document.fonts.load) {
        Promise.all(["600 20px 'IBM Plex Sans'", "500 20px 'IBM Plex Sans'"].map((f) => document.fonts.load(f)))
          .then(() => { impresos.forEach((pintar) => pintar()); pedirCuadro(); }).catch(() => {});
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

      return pedirCuadro;
    }

    return { ...kit, scene, iniciar };
  }

  return { $, clamp, mix, smooth, pulsador, latido, estudio, utiles, crear };
})();
