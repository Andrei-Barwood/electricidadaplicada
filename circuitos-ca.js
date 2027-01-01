/* Los 3800 circuitos de la esfera: 380 redes de R, L y C por 10 formas de conectarlas en corriente alterna.
   Aquí está la electricidad y la geometría; esfera.js solo lo dibuja. Nada depende del navegador.

   - Redes: todas las combinaciones serie-paralelo de dos, tres y cuatro elementos, sin repetir las que solo cambian de orden.
     Son 12 + 56 + 312 = 380.
   - Conexiones: de una línea a un hexagrama. El dibujo es el diagrama topográfico de tensiones: el centro es el neutro y
     cada carga mide lo que su tensión. Por eso 220 V es el radio del círculo y 380 V es el lado del triángulo. */
(function (raiz, fabrica) { const m = fabrica(); if (typeof module === "object" && module.exports) module.exports = m; else raiz.CircuitosCA = m; })(typeof self !== "undefined" ? self : this, () => {
  "use strict";

  const TAU = Math.PI * 2, RAIZ3 = Math.sqrt(3), W = TAU * 50;
  const VALORES = { R: 100, L: 1, C: 50e-6 }; // ohm, henry, farad: con ellos ninguna de las 380 redes resuena a 50 Hz

  /* ---------- Números complejos: [real, imaginario] ---------- */
  const mas = (a, b) => [a[0] + b[0], a[1] + b[1]], menos = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const por = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const entre = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const modulo = (a) => Math.hypot(a[0], a[1]), angulo = (a) => Math.atan2(a[1], a[0]);

  /* ---------- Las 380 redes ---------- */
  // Una red es "R", "L", "C" o { t: "s" | "p", h: [redes] }. Una serie nunca cuelga directo de otra serie, ni un paralelo de otro: sería la misma red.
  const memoria = {};
  function redesDe(t, n) {
    if (n === 1) return ["R", "L", "C"];
    const clave = t + n; if (memoria[clave]) return memoria[clave];
    const otra = t === "s" ? "p" : "s", piezas = [], salida = [];
    for (let m = 1; m < n; m++) redesDe(otra, m).forEach((r) => piezas.push([m, r]));
    const elegir = (desde, falta, h) => {
      if (!falta) { if (h.length > 1) salida.push({ t, h }); return; }
      for (let i = desde; i < piezas.length && piezas[i][0] <= falta; i++) elegir(i, falta - piezas[i][0], [...h, piezas[i][1]]);
    };
    elegir(0, n, []);
    return (memoria[clave] = salida);
  }
  const REDES = [2, 3, 4].flatMap((n) => [...redesDe("s", n), ...redesDe("p", n)]);

  const elementos = (r) => (typeof r === "string" ? [r] : r.h.flatMap(elementos));
  const formula = (r, dentro) => {
    if (typeof r === "string") return r;
    const s = r.h.map((x) => formula(x, true)).join(r.t === "s" ? " + " : " ∥ "); return dentro ? `(${s})` : s;
  };
  function impedancia(r) {
    if (r === "R") return [VALORES.R, 0];
    if (r === "L") return [0, W * VALORES.L];
    if (r === "C") return [0, -1 / (W * VALORES.C)];
    const z = r.h.map(impedancia);
    return r.t === "s" ? z.reduce(mas) : entre([1, 0], z.map((x) => entre([1, 0], x)).reduce(mas));
  }

  /* ---------- Las 10 conexiones ---------- */
  const giro = (grados) => [Math.cos((grados * TAU) / 360), Math.sin((grados * TAU) / 360)];
  // Potencial de cada punto, en veces la tensión de fase. S es un centro de estrella sin conductor: se acomoda solo.
  const PUNTOS = { N: [0, 0], S: [0, 0], L1: giro(90), L2: giro(-30), L3: giro(210) };
  for (let k = 0; k < 6; k++) PUNTOS[`F${k + 1}`] = giro(90 - 60 * k);
  const SEIS = [1, 2, 3, 4, 5, 6].map((k) => `F${k}`);
  const CONEXIONES = [
    { id: "fase-neutro", nombre: "Fase y neutro", lineas: ["L1", "N"], cargas: [["L1", "N"]] },
    { id: "fase-fase", nombre: "Fase y fase", lineas: ["L1", "L2"], cargas: [["L1", "L2"]] },
    { id: "dos-fases", nombre: "Dos fases y neutro", lineas: ["L1", "L2", "N"], cargas: [["L1", "N"], ["L2", "N"]] },
    { id: "triangulo-abierto", nombre: "Triángulo abierto", lineas: ["L1", "L2", "L3"], cargas: [["L1", "L2"], ["L2", "L3"]] },
    { id: "estrella-neutro", nombre: "Estrella con neutro", lineas: ["L1", "L2", "L3", "N"], cargas: [["L1", "N"], ["L2", "N"], ["L3", "N"]] },
    { id: "estrella", nombre: "Estrella sin neutro", lineas: ["L1", "L2", "L3"], cargas: [["L1", "S"], ["L2", "S"], ["L3", "S"]] },
    { id: "triangulo", nombre: "Triángulo", lineas: ["L1", "L2", "L3"], cargas: [["L1", "L2"], ["L2", "L3"], ["L3", "L1"]] },
    { id: "seis-rayos", nombre: "Estrella de seis fases", lineas: SEIS, cargas: SEIS.map((f) => [f, "S"]) },
    { id: "hexagono", nombre: "Hexágono", lineas: SEIS, cargas: SEIS.map((f, k) => [f, SEIS[(k + 1) % 6]]) },
    { id: "hexagrama", nombre: "Hexagrama", lineas: SEIS, cargas: SEIS.map((f, k) => [f, SEIS[(k + 2) % 6]]) },
  ];
  const TOTAL = REDES.length * CONEXIONES.length;

  // Lleva "veces la tensión de fase" a volts nominales: 220, y 380 o 190 cuando hay una raíz de tres
  const volts = (u) => { const m = (u / RAIZ3) * 2; return Math.abs(m - Math.round(m)) < 1e-6 ? u * (380 / RAIZ3) : u * 220; };

  /* Potenciales con algunas líneas abiertas. Todas las cargas son iguales, así que un punto suelto queda en el promedio de sus vecinos. */
  function resolver(con, abiertas = []) {
    const puntos = [...new Set([...con.lineas, ...con.cargas.flat()])], v = {}, sueltos = puntos.filter((p) => p === "S" || abiertas.includes(p));
    puntos.forEach((p) => { v[p] = sueltos.includes(p) ? [0, 0] : PUNTOS[p]; });
    for (let n = 0; n < 600; n++) sueltos.forEach((p) => {
      const vecinos = con.cargas.filter((c) => c.includes(p)).map(([a, b]) => v[a === p ? b : a]);
      if (vecinos.length) v[p] = vecinos.reduce(mas).map((x) => x / vecinos.length);
    });
    return con.cargas.map(([a, b]) => {
      const u = menos(v[a], v[b]), m = modulo(u) < 1e-6 ? 0 : modulo(u);
      return { u: m ? u : [0, 0], volts: volts(m) };
    });
  }

  /* Orden del recorrido: cada circuito cambia de geometría y de red, y las redes crecen de dos a cuatro elementos.
     Dentro de cada tamaño, la conexión k parte 5k lugares más adelante. 5 no divide a 12, 56 ni 312, así que no se repite ninguno. */
  const TAMANOS = [[0, 12], [12, 56], [68, 312]];
  function circuito(n) { // n va de 1 a 3800
    const k = (n - 1) % 10, vuelta = Math.floor((n - 1) / 10), [desde, cuantas] = TAMANOS.find(([d, c]) => vuelta < d + c);
    const con = CONEXIONES[k], red = REDES[desde + ((vuelta - desde + 5 * k + 1) % cuantas)];
    return { n, con, red, formula: formula(red), z: impedancia(red) };
  }

  function calcular(c, abiertas = []) {
    const cargas = resolver(c.con, abiertas).map((k) => {
      const a = angulo(k.u), i = k.volts ? entre([k.volts * Math.cos(a), k.volts * Math.sin(a)], c.z) : [0, 0]; return { ...k, i };
    });
    const linea = {}; c.con.lineas.forEach((l) => { linea[l] = [0, 0]; });
    c.con.cargas.forEach(([a, b], k) => { if (linea[a]) linea[a] = mas(linea[a], cargas[k].i); if (linea[b]) linea[b] = menos(linea[b], cargas[k].i); });
    const fi = angulo(c.z), s = cargas.reduce((t, k) => t + k.volts * modulo(k.i), 0);
    const cos = Math.abs(Math.cos(fi)) < 1e-9 ? 0 : Math.cos(fi);
    return { cargas, linea, z: modulo(c.z), fi, cos, p: s * cos, q: s * Math.sin(fi), s };
  }

  /* ---------- Dibujo ---------- */
  /* Los 34 colores de https://mlpvector.club/cg/pony/v/538-Prince-Blueblood, repartidos en cuatro familias */
  const PALETA = {
    R: ["#AB1611", "#BA0F0E", "#CA0F0E", "#CA1312", "#DD100F", "#ED4329", "#CEB143", "#CCB244", "#E3CA75", "#F3DD88", "#FFFF99", "#FFFFB8"], // fuego: la rosa y los dorados
    L: ["#275629", "#6A882F", "#92C21D", "#0ED1FF", "#A5E1FA", "#EBF8FF"], // agua: el tallo y los ojos
    C: ["#485199", "#5A64BF", "#63627C", "#A6A4D7", "#C2C0E3", "#DEDDFA"], // aire: la corbata y la estrella
    hilo: ["#99ABC7", "#A7B7CF", "#ADBAD1", "#BCC5D9", "#C3CEDE", "#D7E0EC", "#EAEEF4", "#FFFFFF"], // conductores: el pelaje
    nudo: ["#303030", "#4F4F4F"], // uniones: el cuello
  };
  const COLORES = [...PALETA.R, ...PALETA.L, ...PALETA.C, ...PALETA.hilo, ...PALETA.nudo], tono = (c) => COLORES.indexOf(c), DORADO = tono("#E3CA75");
  const TONOS = Object.fromEntries(Object.entries(PALETA).map(([k, l]) => [k, l.map(tono)]));
  const deC = (...c) => c.map((k) => TONOS.C[k]);
  const RADIO = 2.6, SALIDA = 0.95, VUELTAS = 3;
  const ALTO = 0.62; // ancho que ocupa un elemento, si su largo es 1

  const medida = (r) => {
    if (typeof r === "string") return [1, ALTO];
    const m = r.h.map(medida), suma = (k) => m.reduce((t, x) => t + x[k], 0), mayor = (k) => Math.max(...m.map((x) => x[k]));
    return r.t === "s" ? [suma(0), mayor(1)] : [mayor(0) + 0.3, suma(1)];
  };

  /* Traza una red sobre el eje x, desde x0 hasta x1, a la altura y. `rel` es la parte de la corriente de la carga que pasa por ahí. */
  function trazar(r, x0, x1, y, rel, salida) {
    if (typeof r === "string") {
      const m = (x0 + x1) / 2, hilo = (pts, mas2 = {}) => salida.hilos.push({ pts, tipo: r, tonos: TONOS[r], grosor: 0.042, rel, ...mas2 });
      const a = m - 0.5, b = m + 0.5;
      if (r === "R") hilo([[x0, y, 0], [a + 0.14, y, 0], ...[1, -1, 1, -1, 1, -1].map((s, k) => [a + 0.2 + k * 0.12, y + s * 0.2, 0]), [b - 0.14, y, 0], [x1, y, 0]]);
      else if (r === "L") {
        const pts = [[x0, y, 0], [a + 0.12, y, 0]], pasos = VUELTAS * 8;
        for (let k = 0; k <= pasos; k++) { const t = (k / pasos) * VUELTAS * TAU; pts.push([a + 0.17 + (k / pasos) * 0.66, y + Math.sin(t) * 0.2, 0.2 - Math.cos(t) * 0.2]); }
        pts.push([b - 0.12, y, 0], [x1, y, 0]); hilo(pts);
      } else {
        hilo([[x0, y, 0], [m - 0.09, y, 0]], { tonos: deC(0, 1) }); hilo([[m + 0.09, y, 0], [x1, y, 0]], { tonos: deC(1, 2) });
        [-0.09, 0.09].forEach((d) => hilo([[m + d, y - 0.25, 0], [m + d, y + 0.25, 0]], { grosor: 0.075, placa: true, tonos: d < 0 ? deC(3, 4) : deC(5, 4) }));
      }
      return;
    }
    const m = r.h.map(medida);
    if (r.t === "s") { // cada parte se lleva lo que mide; lo que sobra se reparte en los hilos
      const sobra = (x1 - x0 - m.reduce((t, k) => t + k[0], 0)) / r.h.length; let x = x0;
      r.h.forEach((h, k) => { trazar(h, x, x + m[k][0] + sobra, y, rel, salida); x += m[k][0] + sobra; });
      return;
    }
    const alto = m.reduce((t, k) => t + k[1], 0), z = impedancia(r), largo = Math.max(...m.map((k) => k[0])) + 0.3, medio = (x0 + x1) / 2, a = medio - largo / 2 + 0.06, b = medio + largo / 2 - 0.06;
    let arriba = y + alto / 2; const ys = m.map((k) => { const c = arriba - k[1] / 2; arriba -= k[1]; return c; });
    const hilo = (pts) => salida.hilos.push({ pts, tonos: TONOS.hilo, grosor: 0.032, rel, barra: pts[0][0] === pts[1][0] });
    if (a - x0 > 1e-6) { hilo([[x0, y, 0], [a, y, 0]]); hilo([[b, y, 0], [x1, y, 0]]); }
    [a, b].forEach((x) => { hilo([[x, ys[0], 0], [x, ys[ys.length - 1], 0]]); new Set([y, ...ys.slice(1, -1)].map((v) => Math.round(v * 1e6) / 1e6)).forEach((v) => salida.nudos.push([x, v, 0])); });
    r.h.forEach((h, k) => trazar(h, a, b, ys[k], por(rel, entre(z, impedancia(h))), salida));
  }

  const TAN = { "dos-fases": Math.tan(TAU / 6) * 0.8, "estrella-neutro": Math.tan(TAU / 12) * 1.25, estrella: Math.tan(TAU / 6) * 0.8, "seis-rayos": Math.tan(TAU / 12) };
  const ANCHO = { "fase-neutro": 2.7, "fase-fase": 2.9, "triangulo-abierto": 1.7, triangulo: 1.7, hexagono: 1.25, hexagrama: 0.95 };

  /* Figura del circuito: hilos (con su carga o su línea), nudos, bornes y trazos de construcción. */
  function figura(c) {
    const { con, red } = c, id = con.id, hilos = [], nudos = [], trazos = [], [largo, ancho] = medida(red);
    // Sitio de cada punto: su potencial, llevado a la lámina. Los de una sola carga se centran.
    const llevar = id === "fase-fase" ? (p) => { const q = [p[0] - RAIZ3 / 4, p[1] - 0.25], g = giro(-30); return por(q, g); } : id === "fase-neutro" ? (p) => [p[0], p[1] - 0.5] : (p) => p;
    const sitio = (p, z = 0) => { const q = llevar(PUNTOS[p]); return [q[0] * RADIO, q[1] * RADIO, z]; };
    const plano = (carga) => (id === "hexagrama" ? (con.lineas.indexOf(con.cargas[carga][0]) % 2 ? -0.45 : 0.45) : 0); // los dos triángulos no se tocan

    con.cargas.forEach(([pa, pb], k) => {
      const z = plano(k), a = sitio(pa, z), b = sitio(pb, z), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], v = [-u[1], u[0]];
      let centro = l / 2, s;
      if (TAN[id]) { // rayos: cerca del centro hay menos lugar
        const t = TAN[id]; centro = l * 0.4;
        s = Math.min(1.05, (centro - 0.16) / (largo / 2), ((l - centro) * t - 0.07) / (ancho / 2 + (largo / 2) * t));
      } else s = Math.min(1.15, (l * (id === "hexagrama" ? 0.3 : id === "hexagono" ? 0.62 : 0.72)) / largo, ANCHO[id] / ancho);
      const red2 = { hilos: [], nudos: [] }; trazar(red, -largo / 2, largo / 2, 0, [1, 0], red2);
      const poner = ([x, y, h]) => [a[0] + u[0] * (centro + x * s) + v[0] * y * s, a[1] + u[1] * (centro + x * s) + v[1] * y * s, z + h * s];
      const fino = Math.min(1, 0.45 + s * 0.55);
      hilos.push({ pts: [a, poner([-largo / 2, 0, 0])], tonos: TONOS.hilo, grosor: 0.032, rel: [1, 0], carga: k }, { pts: [poner([largo / 2, 0, 0]), b], tonos: TONOS.hilo, grosor: 0.032, rel: [1, 0], carga: k });
      red2.hilos.forEach((h) => hilos.push({ ...h, pts: h.pts.map(poner), grosor: h.grosor * fino, carga: k }));
      red2.nudos.forEach((p) => nudos.push({ p: poner(p), r: 0.065 * fino + 0.01, tono: TONOS.nudo[nudos.length % 2] }));
    });

    // Llegadas: del borne exterior al punto, con un corte que se abre
    const bornes = con.lineas.map((l, k) => {
      const z = id === "hexagrama" ? (k % 2 ? -0.45 : 0.45) : 0, p = sitio(l, z);
      const d = l === "N" ? [0, -1] : id === "fase-fase" ? [0, Math.sign(p[1])] : id === "fase-neutro" ? [0, 1] : [p[0] / RADIO, p[1] / RADIO];
      const hasta = l === "N" && id !== "fase-neutro" ? RADIO * 0.72 : SALIDA, q = (t) => [p[0] + d[0] * hasta * t, p[1] + d[1] * hasta * t, z], t1 = 1 - 0.68 / hasta, t2 = 1 - 0.26 / hasta;
      hilos.push({ pts: [q(1), q(t2)], tonos: TONOS.hilo, grosor: 0.032, linea: l }, { pts: [q(t2), q(t1)], tonos: TONOS.R.slice(6), grosor: 0.05, linea: l, corte: true }, { pts: [q(t1), q(0)], tonos: TONOS.hilo, grosor: 0.032, linea: l });
      nudos.push({ p: q(1), r: 0.1, tono: DORADO }, { p: q(0), r: 0.085, tono: TONOS.nudo[k % 2] });
      return { l, p: q(1), d, largo: hasta, corte: q((t1 + t2) / 2) };
    });
    if (con.cargas.some((k) => k[1] === "S")) nudos.push({ p: [0, 0, 0], r: 0.11, tono: TONOS.nudo[0] });

    // Trazos de construcción: el compás, sin corriente y por detrás
    const circulo = (x, y, r, n) => trazos.push({ pts: Array.from({ length: n + 1 }, (_, k) => [x + Math.cos((k / n) * TAU) * r, y + Math.sin((k / n) * TAU) * r, -0.7]), tonos: TONOS.hilo, grosor: 0.012 });
    const centro = sitio("N"); circulo(centro[0], centro[1], RADIO, 48);
    if (id === "fase-fase") circulo(-centro[0], -centro[1], RADIO, 48);
    if (id === "seis-rayos") for (let k = 0; k < 7; k++) { const g = k ? giro(60 * k) : [0, 0]; circulo((g[0] * RADIO) / 2, (g[1] * RADIO) / 2, RADIO / 2, 20); }
    const extremos = con.cargas.map(([pa, pb], k) => [sitio(pa, plano(k)), sitio(pb, plano(k))]);
    return { hilos, nudos, trazos, bornes, extremos };
  }

  /* Cuándo se arma cada punto, de 0 a 1: primero el compás; luego las líneas que llegan; después cada carga, en el sentido de su
     corriente; y al final el neutro, que cierra el circuito. */
  function momento(f, h, q) {
    if (h.carga !== undefined) { const [a, b] = f.extremos[h.carga], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return 0.36 + 0.5 * Math.max(0, Math.min(1, ((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / (l * l))); }
    if (h.linea) { const p = f.bornes.find((b) => b.l === h.linea), t = Math.min(1, Math.hypot(q[0] - p.p[0], q[1] - p.p[1]) / p.largo); return h.linea === "N" ? 1 - 0.14 * t : 0.2 + 0.16 * t; }
    return null;
  }

  /* Parte una figura en exactamente `total` tramos rectos, sin perder ninguna esquina. */
  function tramos(f, total) {
    const todos = [...f.hilos, ...f.trazos], piezas = [];
    todos.forEach((h, hilo) => { for (let k = 0; k + 1 < h.pts.length; k++) { const a = h.pts[k], b = h.pts[k + 1]; piezas.push({ a, b, hilo, min: h.tipo === "R" ? 2 : 1, l: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }); } });
    const minimo = piezas.reduce((t, p) => t + p.min, 0), sobra = total - minimo; if (sobra < 0) throw new Error(`La figura usa ${minimo} tramos y caben ${total}`);
    const suma = piezas.reduce((t, p) => t + p.l, 0); let resto = sobra;
    piezas.forEach((p) => { const k = Math.floor((sobra * p.l) / suma); p.n = p.min + k; resto -= k; });
    for (let k = 0; resto > 0; k = (k + 1) % piezas.length, resto--) piezas[k].n++;
    const a = new Float32Array(total * 3), b = new Float32Array(total * 3), de = new Int16Array(total), rangos = todos.map(() => [total, 0]), color = new Uint8Array(total), cuando = new Float32Array(total); let n = 0;
    piezas.forEach((p) => { for (let k = 0; k < p.n; k++, n++) { for (let j = 0; j < 3; j++) { a[n * 3 + j] = p.a[j] + ((p.b[j] - p.a[j]) * k) / p.n; b[n * 3 + j] = p.a[j] + ((p.b[j] - p.a[j]) * (k + 1)) / p.n; } de[n] = p.hilo; rangos[p.hilo][0] = Math.min(rangos[p.hilo][0], n); rangos[p.hilo][1] = n + 1; } });
    // Color y momento de cada tramo, según su lugar en el hilo
    for (let k = 0; k < total; k++) {
      const h = todos[de[k]], [i, j] = rangos[de[k]], u = (k - i + 0.5) / (j - i), q = [0, 1].map((m) => (a[k * 3 + m] + b[k * 3 + m]) / 2);
      color[k] = h.tonos[Math.min(h.tonos.length - 1, Math.floor(u * h.tonos.length))];
      const t = f.bornes.length ? momento(f, h, q) : 0; cuando[k] = t === null ? 0.3 * u : t;
    }
    return { a, b, de, todos, rangos, color, cuando };
  }

  return { TOTAL, REDES, CONEXIONES, VALORES, RADIO, PUNTOS, PALETA, COLORES, DORADO, circuito, calcular, resolver, impedancia, elementos, formula, figura, tramos, modulo, angulo, mas, por };
});
