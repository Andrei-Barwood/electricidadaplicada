/* Análisis de cargas según los pliegos RIC. Solo cálculo: no toca la página, así se puede probar aparte.
   Potencias en W dentro de los circuitos y en kW en los resultados. */
const CalculoCargas = (() => {
  "use strict";

  const VF = 220, VL = 380, RAIZ3 = Math.sqrt(3);

  // RIC N°03, tabla 3.1: [hasta kW, factor]
  const CONSUMIDORES = {
    casa: { nombre: "Casa habitación", tramos: [[3, 1], [120, 0.35], [Infinity, 0.25]] },
    comercio: { nombre: "Local comercial u oficina", tramos: [[50, 1], [Infinity, 0.8]] },
    bodega: { nombre: "Bodega", tramos: [[12.5, 1], [Infinity, 0.5]] },
    hotel: { nombre: "Hotel o motel", tramos: [[20, 0.5], [100, 0.4], [Infinity, 0.3]] },
    hospital: { nombre: "Hospital", tramos: [[50, 0.4], [Infinity, 0.2]] },
    comunes: { nombre: "Servicios comunes", tramos: [[Infinity, 1]] },
    otro: { nombre: "Otro tipo de consumidor", tramos: [[Infinity, 1]] },
  };
  function demandaAlumbrado(kw, tipo) {
    let previo = 0, suma = 0;
    for (const [hasta, factor] of CONSUMIDORES[tipo].tramos) {
      if (kw <= previo) break;
      suma += (Math.min(kw, hasta) - previo) * factor;
      previo = hasta;
    }
    return suma;
  }

  // RIC N°03, tabla 3.2: conjuntos de viviendas con un solo empalme
  const SIMULTANEIDAD = [1, 1, 1, 0.95, 0.92, 0.9, 0.89, 0.88, 0.87, 0.85, 0.84, 0.83, 0.82, 0.81, 0.79, 0.78, 0.77, 0.76, 0.75, 0.74, 0.73];
  const simultaneidad = (n) => (n <= 21 ? SIMULTANEIDAD[Math.max(1, n) - 1] : (15.3 + (n - 21) * 0.5) / n);

  // RIC N°11, tabla 11.1: factor de demanda según los ascensores de un mismo alimentador. El RIC N°03, 6.3, la aplica también al general
  const ASCENSORES = [1, 0.95, 0.9, 0.85, 0.82, 0.79, 0.77, 0.75, 0.73, 0.72], factorAscensores = (n) => ASCENSORES[Math.min(10, Math.max(1, Math.round(n))) - 1];

  // RIC N°01, anexo 1.3: [interruptor A, potencia a contratar kW]
  const EMPALMES = {
    mono: [[6, 1], [10, 2], [16, 3], [20, 4], [25, 5], [30, 6], [32, 6.5], [35, 7], [40, 8], [50, 10], [63, 13]],
    tri: [[6, 3.6], [10, 6], [16, 9.7], [20, 12], [25, 15], [30, 18], [32, 19], [35, 21], [40, 24], [50, 30], [63, 38], [80, 48], [90, 55], [100, 61], [125, 76], [150, 91], [160, 97], [200, 122], [225, 137], [250, 153], [320, 195], [350, 214], [400, 244], [450, 275], [500, 306], [630, 385], [800, 489], [1000, 612]],
  };

  // RIC N°07, anexo 7.1, 380 V: kW: { rpm: [rendimiento %, corriente nominal A] }
  const RPM = [3000, 1500, 1000];
  const MOTORES = new Map([
    [0.75, 74, 74, 71, 1.83, 1.95, 2.15], [1.1, 77, 74, 74, 2.55, 2.8, 3], [1.5, 78, 76, 76, 3.4, 3.7, 4], [2.2, 82, 78, 78, 4.8, 5.2, 5.8],
    [3, 83, 79, 80, 6.4, 7, 7.6], [4, 85, 83, 83, 8.1, 8.8, 9.5], [5.5, 85, 84, 84, 11.2, 11.7, 13.1], [7.5, 87, 86, 84, 14.9, 15.6, 18.1],
    [11, 87, 88, 88, 22.5, 22, 24.3], [15, 88, 89, 88.5, 30, 29, 31.5], [18.5, 89, 89.5, 90, 36, 38, 37.5], [22, 90, 90.5, 90, 42.5, 45, 44.5],
    [30, 91, 91.5, 91.5, 57, 60, 56], [37, 92, 92, 91.5, 69, 72, 72], [45, 92.5, 93, 92.5, 83, 87, 87], [55, 91, 93, 93, 104, 104, 106],
    [75, 91.5, 94, 93.5, 140, 142, 144], [90, 92, 94, 94, 166, 168, 172], [110, 92.5, 94.5, 94.5, 200, 205, 210], [132, 93, 95, 94.5, 240, 240, 255],
  ].map(([kw, ...v]) => [kw, Object.fromEntries(RPM.map((r, i) => [r, [v[i], v[i + 3]]]))]));

  const CV = [1, 1.5, 2, 3, 4, 5.5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 125, 150, 180]; // misma tabla, mismo orden
  const enCV = (kw) => CV[[...MOTORES.keys()].indexOf(+kw)];

  const NORMALES = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250];
  // RIC N°10, 5.1.4.4: el circuito se carga hasta el 90 % de su protección
  const proteccion = (i) => (i > 0 ? NORMALES.find((n) => n * 0.9 >= i - 1e-9) || null : null);

  const n = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
  const corriente = (w, tres, fp) => (tres ? w / (RAIZ3 * VL * fp) : w / (VF * fp));

  /* p = { sistema, consumidor, viviendas, superficie, fp, alumbrado: [], fuerza: [], clima: [] } */
  function evaluar(p) {
    const tri = p.sistema === "tri", fp = Math.min(1, Math.max(0.5, n(p.fp) || 0.93)), casa = p.consumidor === "casa";
    const viviendas = casa ? Math.max(1, Math.round(n(p.viviendas) || 1)) : 1;
    const esTres = (c) => tri && c.fase === "3F";
    const fases = [0, 0, 0];
    const repartir = (w, c) => { if (!tri) fases[0] += w; else if (esTres(c)) fases.forEach((_, i) => { fases[i] += w / 3; }); else fases[["L1", "L2", "L3"].indexOf(c.fase) < 0 ? 0 : ["L1", "L2", "L3"].indexOf(c.fase)] += w; };

    const alumbrado = p.alumbrado.map((c) => {
      const w = n(c.luces) * n(c.wluz) + n(c.enchufes) * 250 + n(c.otros), i = corriente(w, esTres(c), fp);
      repartir(w, c);
      const minimo = casa && c.cocina ? 16 : 0, base = proteccion(i);
      return { centros: n(c.luces) + n(c.enchufes) + (n(c.otros) ? 1 : 0), w, i, disyuntor: base && Math.max(base, minimo) };
    });
    const clima = p.clima.map((c) => {
      const w = n(c.cantidad) * n(c.w), i = corriente(w, esTres(c), fp);
      repartir(w, c);
      return { centros: n(c.cantidad), w, i, disyuntor: i > 0 ? NORMALES.find((q) => q >= Math.max(16, i * 1.25) - 1e-9) || null : null }; // RIC N°07, 7.3.1 y 7.3.4
    });
    let motorP = 0, motorQ = 0, equipos = 0, nAsc = 0, wAsc = 0, ascP = 0, ascQ = 0;
    const fuerza = p.fuerza.map((c) => {
      const cant = n(c.cantidad);
      if (tri && c.clase !== "equipo") {
        const m = MOTORES.get(+c.kw);
        if (!m) return { w: 0, i: 0 };
        const [rend, In] = m[+c.rpm] || m[1500], pe = (+c.kw * 1000) / (rend / 100), s = RAIZ3 * VL * In;
        const reactiva = Math.sqrt(Math.max(0, s * s - pe * pe)) * cant, sube = c.clase === "ascensor"; if (sube) { nAsc += cant; wAsc += +c.kw * 1000 * cant; ascP += pe * cant; ascQ += reactiva; } else { motorP += pe * cant; motorQ += reactiva; }
        repartir(pe * cant, { fase: "3F" });
        return { w: +c.kw * 1000 * cant, i: In, motor: true, ascensor: sube, fp: pe / s, rend, pe, s };
      }
      const w = n(c.w) * cant;
      equipos += w; repartir(w, c);
      return { w, i: cant ? corriente(n(c.w), esTres(c), fp) : 0 };
    });

    const suma = (l) => l.reduce((s, c) => s + c.w, 0) / 1000;
    const kwA = suma(alumbrado), kwF = suma(fuerza), kwC = suma(clima);
    const fs = simultaneidad(viviendas);
    const instalada = (kwA + kwF + kwC) * viviendas;
    const demA = demandaAlumbrado(kwA, p.consumidor) * viviendas * fs;
    // Fuerza y climatización: factor 1, o uno menor si un estudio lo justifica (RIC N°03, 6.3, y RIC N°18, 5.4). Solo para el alimentador general
    const fd = n(p.fd) ? Math.min(1, Math.max(0.1, n(p.fd))) : 1, fa = factorAscensores(nAsc), kwAsc = wAsc / 1000, demanda = demA + ((kwF - kwAsc + kwC) * fd + kwAsc * fa) * viviendas;

    // Corriente: a los motores se les suma lo que pierden (rendimiento) y su reactiva
    const pw = demA * 1000 + ((equipos + kwC * 1000 + motorP) * fd + ascP * fa) * viviendas;
    const q = (demA * 1000 + (equipos + kwC * 1000) * viviendas * fd) * Math.tan(Math.acos(fp)) + (motorQ * fd + ascQ * fa) * viviendas;
    const s = Math.hypot(pw, q), medio = (fases[0] + fases[1] + fases[2]) / 3;
    const desvio = tri && medio > 0 ? Math.max(...fases) / medio : 1;
    const iMedia = tri ? s / (RAIZ3 * VL) : s / VF, iMax = iMedia * desvio;

    return { alumbrado, fuerza, clima, kwA, kwF, kwC, viviendas, fs, fd, fa, nAsc, kwAsc, instalada, demA, demanda, factor: instalada ? demanda / instalada : 0, fases, desequilibrio: desvio - 1, iMedia, iMax, kva: s / 1000, activa: pw, reactiva: q, motorP: motorP + ascP, motorQ: motorQ + ascQ, equipos, empalme: elegirEmpalme({ tri, casa, instalada, demanda, iMax }), avisos: avisos(p, alumbrado, casa, fd < 1 && kwF - kwAsc + kwC > 0) };
  }

  // RIC N°01, 5.3: normalizado, y nunca mayor que lo declarado, salvo el mínimo de 25 A de las viviendas (RIC N°10, 5.2.1)
  function elegirEmpalme({ tri, casa, instalada, demanda, iMax }) {
    if (!(demanda > 0)) return null;
    const lista = EMPALMES[tri ? "tri" : "mono"], minimo = casa ? 25 : 0, cerca = 1e-6;
    const fila = lista.find(([a, kw]) => a >= minimo && kw >= demanda - cerca && a >= iMax - 0.05);
    if (!fila) return { estado: tri ? "media" : "trifasico", mayor: lista[lista.length - 1] };
    if (fila[1] <= instalada + cerca || (casa && fila[0] === minimo)) return { estado: "bien", fila };
    return { estado: "supera", fila, tope: [...lista].reverse().find(([, kw]) => kw <= instalada + cerca) || null };
  }

  function avisos(p, alumbrado, casa, rebaja) {
    const l = [];
    if (rebaja && !String(p.estudio || "").trim()) l.push(["Escribe en qué se funda el factor de demanda de fuerza y climatización: exige antecedentes demostrables.", "RIC N°03, 6.3"]);
    if (casa) {
      const m2 = n(p.superficie), con = alumbrado.filter((c) => c.w > 0).length, minimo = m2 >= 30 ? 3 : 2;
      if (m2 && con < minimo) l.push([`Una vivienda de ${m2 >= 30 ? "30 m² o más" : "menos de 30 m²"} lleva al menos ${minimo} circuitos, y hay ${con}.`, "RIC N°10, 5.2"]);
      if (con && !p.alumbrado.some((c, i) => c.cocina && alumbrado[i].w > 0)) l.push(["Falta un circuito exclusivo de enchufes para cocina o lavadero, de 16 A como mínimo.", "RIC N°10, 5.2"]);
    }
    alumbrado.forEach((c, i) => { if (c.w > 0 && !c.disyuntor) l.push([`El circuito ${i + 1} de alumbrado supera lo que admite una protección normal: debe dividirse.`, "RIC N°10, 5.1.4.4"]); });
    return l;
  }

  // Reparte los circuitos monofásicos, de mayor a menor, en la fase menos cargada
  function equilibrar(p) {
    const fijo = evaluar({ ...p, sistema: "tri", alumbrado: p.alumbrado.map((c) => (c.fase === "3F" ? c : { fase: "3F" })), clima: p.clima.map((c) => (c.fase === "3F" ? c : { fase: "3F" })), fuerza: p.fuerza.map((c) => (c.clase !== "equipo" || c.fase === "3F" ? c : { clase: "equipo", fase: "3F" })) }).fases;
    const r = evaluar({ ...p, sistema: "tri" }), sueltos = [];
    [["alumbrado", r.alumbrado], ["clima", r.clima], ["fuerza", r.fuerza]].forEach(([k, l]) => l.forEach((c, i) => { const o = p[k][i]; if (o.fase !== "3F" && !(k === "fuerza" && o.clase !== "equipo")) sueltos.push([o, c.w]); }));
    sueltos.sort((a, b) => b[1] - a[1]).forEach(([o, w]) => { const f = fijo.indexOf(Math.min(...fijo)); o.fase = `L${f + 1}`; fijo[f] += w; });
  }

  return { CONSUMIDORES, EMPALMES, MOTORES, RPM, ASCENSORES, factorAscensores, enCV, demandaAlumbrado, simultaneidad, proteccion, evaluar, equilibrar };
})();
if (typeof module !== "undefined") module.exports = CalculoCargas;
