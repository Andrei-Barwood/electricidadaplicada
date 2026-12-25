/* Corrientes de cortocircuito por el método de las impedancias, sobre los tramos de calculo-alimentadores.js.
   Impedancias en ohm, corrientes en A. El factor k de cada aislación está en CalculoAlimentadores.CABLES (IEC 60364-4-43). Solo cálculo, sin página. */
const CalculoCortocircuito = (() => {
  "use strict";

  const AL = typeof module !== "undefined" ? require("./calculo-alimentadores.js") : CalculoAlimentadores;
  const VF = 220, VL = 380, RAIZ3 = Math.sqrt(3), X = 0.08;
  const CMAX = 1.05, CMIN = 0.95;                 // factores de tensión en baja tensión, IEC 60909
  const RHO = { cu: 18.51, al: 29.41 };           // ohm·mm²/km a 20 °C, para la línea de la red
  const PODERES = [3, 4.5, 6, 10, 15, 20, 25, 36, 50, 70, 100]; // kA
  // Veces In en que dispara con seguridad la parte magnética
  const CURVAS = { B: ["Curva B", 5], C: ["Curva C", 10], D: ["Curva D", 20], M: ["Guardamotor", 13], R: ["Regulable, a 10 In", 10] };
  const HABITUAL = { alimentador: "D", sub: "D", iluminacion: "B", enchufes: "C", motor: "M", clima: "C" }; // RIC N°10, 5.1.4.2

  // El ascensor parte con variador, sin golpe de corriente. Un equipo con termomagnético propio no lleva guardamotor
  const habitual = (t) => (t.ascensor || (t.tipo === "motor" && t.in) ? "C" : HABITUAL[t.tipo]);
  const mas = (a, b) => ({ r: a.r + b.r, x: a.x + b.x }), modulo = (z) => Math.hypot(z.r, z.x);

  /* Red hasta el empalme. f = { tipo: "trafo", kva, ucc, largo, seccion, material } o { tipo: "dato", ka }.
     Devuelve la impedancia de fase y la del lazo fase-neutro. */
  function red(f, tri) {
    const reparte = (z) => ({ r: 0.2 * z, x: Math.sqrt(0.96) * z }); // casi reactiva, que es el lado seguro para la corriente máxima
    if (f.tipo === "dato") {
      const ka = +f.ka || 0; if (ka <= 0) return null;
      if (tri) { const z = reparte((CMAX * VL) / (RAIZ3 * ka * 1000)); return { fase: z, lazo: z }; }
      const lazo = reparte((CMAX * VF) / (ka * 1000)); return { fase: { r: lazo.r / 2, x: lazo.x / 2 }, lazo };
    }
    const kva = +f.kva || 0, ucc = +f.ucc || 0; if (kva <= 0 || ucc <= 0) return null;
    const t = reparte(((ucc / 100) * VL * VL) / (kva * 1000)), km = (+f.largo || 0) / 1000;
    const l = km && +f.seccion ? { r: (RHO[f.material] / +f.seccion) * km, x: X * km } : { r: 0, x: 0 };
    return { fase: mas(t, l), lazo: mas(mas(t, l), l) };
  }

  function cable(q, seccion, caliente) {
    const c = AL.CABLES[q.f.cable], km = (+q.f.largo || 0) / 1000 / (q.r.par || 1), r = AL.resistencia(q.f.cable, seccion);
    return { r: r * (caliente ? 1 + 0.00393 * (c.temp - 20) : 1) * km, x: X * km };
  }

  /* tramos: salida de CalculoAlimentadores.arbol. curvas: { id: letra }. */
  function evaluar(tramos, fuente, curvas, tri) {
    const z0 = red(fuente, tri); if (!z0) return null;
    const fin = {}; // impedancias al final de cada tramo
    const maxima = (z) => (tri ? (CMAX * VL) / (RAIZ3 * modulo(z.fase)) : (CMAX * VF) / modulo(z.lazo));
    const filas = tramos.map((q) => {
      if (q.r.error) return { q, error: q.r.error };
      const { t, r } = q, ini = q.padre ? fin[q.padre] : t.tipo === "sub" ? fin.general : { ...z0, lazoMin: z0.lazo, completo: true };
      if (!ini) return { q, error: "Falta resolver el tramo anterior." };
      const vuelta = Math.min(r.pe, r.neutro || r.pe), f = cable(q, r.s, false), largo = +q.f.largo > 0;
      const z = { fase: mas(ini.fase, f), lazo: mas(ini.lazo, mas(f, cable(q, r.neutro || r.s, false))), lazoMin: mas(ini.lazoMin, mas(cable(q, r.s, true), cable(q, vuelta, true))), completo: ini.completo && largo };
      fin[t.id] = z;

      const iMax = maxima(ini), iFin = maxima(z), iMin = (CMIN * VF) / modulo(z.lazoMin), avisos = [];
      // Poder de corte: 1,2 veces en el empalme (RIC N°01, 8.2); en los tableros, al menos la corriente prevista
      const pide = (t.tipo === "alimentador" ? 1.2 : 1) * iMax / 1000, poder = PODERES.find((p) => p >= pide - 1e-9) || null;
      if (!poder) avisos.push(`Pide un poder de corte de ${pide.toFixed(0)} kA, sobre lo habitual.`);
      // Esfuerzo térmico: energía que soporta el conductor y tiempo que aguanta la falla mayor
      const k = AL.CABLES[q.f.cable].k, iTierra = (CMAX * VF) / modulo(ini.lazo);
      const nk = k * (r.par || 1), energia = (nk * r.s) ** 2, tFase = energia / iMax ** 2, tPe = (nk * r.pe) ** 2 / iTierra ** 2, aguanta = Math.min(tFase, tPe), limite = tPe < tFase ? (nk * r.pe) ** 2 : energia;
      const termico = aguanta >= 0.1 ? "bien" : "ficha"; // bajo 0,1 s manda la energía que deja pasar la protección
      // Disparo con la falla más débil: fase a tierra o a neutro, al final, con el conductor caliente
      const curva = CURVAS[curvas[t.id]] ? curvas[t.id] : habitual(t), nominal = t.tipo === "motor" && !t.in ? t.i : t.in, umbral = CURVAS[curva][1] * nominal;
      const dispara = z.completo ? iMin >= umbral : null;
      if (dispara === false) avisos.push(`La falla al final es de ${Math.floor(iMin)} A y la protección pide ${Math.ceil(umbral)} A para abrir al instante.`);
      return { q, iMax, iFin, iMin: z.completo ? iMin : null, pide, poder, energia: limite, aguanta: Math.min(5, aguanta), termico, curva, umbral, dispara, avisos, z, ini };
    });
    return { z0, iEmpalme: maxima(z0), filas };
  }

  return { X, CMAX, CMIN, RHO, CURVAS, HABITUAL, habitual, PODERES, red, evaluar, modulo };
})();
if (typeof module !== "undefined") module.exports = CalculoCortocircuito;
