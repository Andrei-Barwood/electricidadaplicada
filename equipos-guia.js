/* Equipos del simulador de la guía: bornes, comportamiento eléctrico y límites de cada aparato. Sin nada de la página.
   Cada tipo dice dónde van sus bornes (sup, inf, izq, der), qué elementos aporta al circuito (el) y cómo cambia con el tiempo (tick).
   Papeles de un borne: pos, neg, L (fase), N (neutro), PE (tierra), sen (señal). 1 unidad del tablero = 10 mm, más o menos. */
const EquiposGuia = (() => {
  "use strict";
  const Circuito_ = typeof Circuito !== "undefined" ? Circuito : require("./circuito-guia.js");

  const RHO = 0.0178, NADA = 1e9, PASO = 1.75;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const num = (v, d = 1) => { const t = v.toLocaleString("es-CL", { maximumFractionDigits: d }); return t === "-0" ? "0" : t; };
  const varios = (c, n, papel, rot) => Array.from({ length: n }, (_, i) => [c + (i ? i + 1 : ""), papel, rot || c]);
  // Exceso térmico: el fusible y el automático aguantan una sobrecarga chica un rato y una grande, nada
  const calor = (d, i, dt) => { const x = i / d.o.a; d.cal = clamp((d.cal || 0) + (x > 1.13 ? (x * x - 1.2) * dt * 0.6 : -dt * 0.4), 0, 2); return d.cal >= 1; };
  // Un cortocircuito que la protección despeja al instante no daña lo demás: cuenta solo si se mantiene
  const dura = (d, si) => { d.mant = si ? (d.mant || 0) + 1 : 0; return d.mant >= 3; };
  // Polaridad al revés o tensión excesiva en la alimentación
  function alimentacion(d, L, s, mas, menos, max) {
    const v = L.v(mas, menos);
    if (v < -3) s.falta(`${d.id}-inv`, `${d.nombre}: la polaridad quedó invertida.`);
    if (v > max && !d.quemado) { d.quemado = true; s.falta(`${d.id}-max`, `${d.nombre}: recibió ${num(v, 0)} V y soporta ${num(max, 0)} V. Se quemó.`); }
    return d.quemado ? 0 : v;
  }

  const T = {
    /* ---------- Fuentes ---------- */
    bateria: {
      w: 7, h: 4.6, sup: (o) => [["-", "neg", "−"], ["+", "pos", "+"]], ancho: 4.6,
      ini(d) { d.soc = d.o.soc ?? 0.8; },
      // Plomo: 12,2 V en reposo es 50 % y 12,4 V es 75 %, como la tabla de la guía. Litio: casi plana
      fem: (d) => d.o.v ?? (d.o.litio ? 51.2 * (0.985 + 0.03 * d.soc) : (11.8 + 0.8 * d.soc) * ((d.o.vn || 12) / 12)) * (d.soc <= 0.001 ? 0.5 : 1),
      el(d, E) { E.v("+", "-", T.bateria.fem(d), d.o.ri || 0.008); },
      tick(d, L, dt, s) {
        d.i = -L.i(0); d.v = L.v("+", "-");
        if (d.o.cap) d.soc = clamp(d.soc - (d.i * (d.i < 0 ? 0.92 : 1) * dt * s.acel) / 3600 / d.o.cap);
        if (dura(d, Math.abs(d.i) > (d.o.icc || 260))) s.falta(`${d.id}-cc`, `${d.nombre}: cortocircuito de ${num(Math.abs(d.i), 0)} A. En una batería real, eso funde el cable y puede incendiar.`);
      },
    },
    fuente: {
      w: 5.4, h: 6, wf: (o) => Math.max(5.4, ((o.np || 1) + (o.nn || 1)) * PASO + 0.9), sup: (o) => (o.ca ? [["L", "L", "L"], ["N", "N", "N"]] : []), inf: (o) => [...varios("+", o.np || 1, "pos"), ...varios("-", o.nn || 1, "neg", "−")],
      el(d, E, s) {
        d.v = typeof d.o.v === "string" ? s.m[d.o.v] : d.o.v || 24; const np = d.o.np || 1, nn = d.o.nn || 1;
        E.v("+", "-", d.vivo === false ? 0.001 : d.v, 0.03, d.o.lim || 5);
        for (let i = 2; i <= np; i++) E.r("+", "+" + i, 0.001); for (let i = 2; i <= nn; i++) E.r("-", "-" + i, 0.001);
        if (d.o.ca) E.r("L", "N", d.vivo ? 220 * 220 / (Math.max(3, d.w || 0) / 0.88) : 12000);
      },
      tick(d, L, dt, s) {
        d.i = -L.i(0); d.w = d.i * L.v("+", "-"); if (d.o.ca) d.vivo = L.v("L", "N") > 180;
        if (d.i > (d.o.lim || 5) * 0.99) s.falta(`${d.id}-cc`, `${d.nombre}: cortocircuito en la salida. La fuente se protegió limitando a ${num(d.i)} A.`);
      },
    },
    red: {
      w: 5.4, h: 5, wf: (o) => Math.max(5.4, ((o.nl || 1) + (o.nn || 1) + (o.pe ? 1 : 0)) * PASO + 0.9), inf: (o) => [...varios("L", o.nl || 1, "L"), ...varios("N", o.nn || 1, "N"), ...(o.pe ? [["PE", "PE", "PE"]] : [])],
      el(d, E) { E.v("L", "N", 220, 0.25); for (let i = 2; i <= (d.o.nl || 1); i++) E.r("L", "L" + i, 0.001); for (let i = 2; i <= (d.o.nn || 1); i++) E.r("N", "N" + i, 0.001); if (d.o.pe) E.r("N", "PE", 0.8); },
      tick(d, L, dt, s) { d.i = -L.i(0); if (dura(d, d.i > 200)) s.falta(`${d.id}-cc`, `Cortocircuito en 220 V: ${num(d.i, 0)} A.`); },
    },
    panel: {
      w: 4.8, h: 7, inf: () => [["-", "neg", "−"], ["+", "pos", "+"]],
      el(d, E, s) {
        const o = d.o, G = Math.max(0, (d.G ?? s.amb.G ?? 1000) * (1 - (d.sombra || 0))) / 1000, dT = (d.T ?? s.amb.T ?? 25) - 25, n = o.ns || 1, p = (o.np || 1) * (d.cant ?? 1);
        const voc = o.voc * n * (1 - 0.0027 * dT);
        E.pv("+", "-", { voc, vmp: Math.min(o.vmp * n * (1 - 0.004 * dT), voc * 0.93), isc: o.isc * p * G, imp: o.imp * p * G });
        E.d("-", "+", 0.7, 0.01); // diodo de paso
      },
      tick(d, L) { d.v = L.v("+", "-"); d.i = -L.i(0); },
    },

    combinador: {
      w: 14, h: 4.8, sup: () => [["p1", "pos", "1+"], ["p2", "pos", "2+"], ["p3", "pos", "3+"], ["n1", "neg", "1−"], ["n2", "neg", "2−"], ["n3", "neg", "3−"]], inf: () => [["+", "pos", "+"], ["-", "neg", "−"]],
      el(d, E) { d.q = d.q || []; for (let k = 1; k <= 3; k++) { E.r("p" + k, "+", d.q[k] ? NADA : 0.004); E.r("n" + k, "-", 0.002); } },
      tick(d, L, dt, s) { for (let k = 1; k <= 3; k++) { const i = Math.abs(L.i((k - 1) * 2)); if (i > 26 && !d.q[k]) { d.q[k] = true; s.falta(`${d.id}-f${k}`, `${d.nombre}: se fundió el fusible de la cadena ${k} con ${num(i, 0)} A.`); } } },
    },

    /* ---------- Protección y maniobra ---------- */
    fusible: {
      w: 2.6, h: 4.4, sup: () => [["1", "pos", ""]], inf: () => [["2", "pos", ""]],
      el(d, E, s) { if (typeof d.o.ma === "string") d.o.a = s.m[d.o.ma]; E.r("1", "2", d.quemado ? NADA : 0.0008); },
      tick(d, L, dt, s) { d.i = Math.abs(L.i(0)); if (!d.quemado && calor(d, d.i, dt)) { d.quemado = true; s.falta(`${d.id}-q`, `${d.nombre}: se fundió con ${num(d.i, 0)} A. Era de ${num(d.o.a, 0)} A.`); } },
    },
    disyuntor: {
      w: 2.6, h: 5, sup: () => [["1", "L", "1"]], inf: () => [["2", "L", "2"]], toca: (d) => { d.on = !d.on; d.cal = 0; }, ini(d) { d.on = true; },
      el(d, E) { E.r("1", "2", d.on ? 0.005 : NADA); },
      tick(d, L, dt, s) { d.i = Math.abs(L.i(0)); if (d.on && calor(d, d.i, dt)) { d.on = false; s.falta(`${d.id}-q`, `${d.nombre}: disparó con ${num(d.i, 0)} A.`); } },
    },
    diferencial: {
      w: 4.4, h: 5, sup: () => [["L1", "L", "L"], ["N1", "N", "N"]], inf: () => [["L2", "L", "L"], ["N2", "N", "N"]], toca: (d) => { d.on = !d.on; d.disparo = false; }, ini(d) { d.on = true; },
      el(d, E) { E.r("L1", "L2", d.on ? 0.004 : NADA); E.r("N1", "N2", d.on ? 0.004 : NADA); },
      tick(d, L, dt, s) { d.resta = Math.abs(L.i(0) + L.i(1)); if (d.on && d.resta > 0.025) { d.on = false; d.disparo = true; s.aviso(`${d.id}-d`, `${d.nombre}: disparó. Faltaban ${num(d.resta * 1000, 0)} mA en el retorno.`); } },
    },
    flotador: { w: 4.2, h: 4.2, sup: () => [["1", "L", "1"], ["2", "L", "2"]], ini(d) { d.on = true; }, el(d, E) { E.r("1", "2", d.on ? 0.01 : NADA); }, tick() {} },
    interruptor: { w: 3, h: 4, sup: (o) => [["1", o.papel || "pos", "1"]], inf: (o) => [["2", o.papel || "pos", "2"]], el(d, E, s) { d.on = Boolean(s.m[d.o.m]); E.r("1", "2", d.on ? 0.01 : NADA); }, tick(d, L) { d.i = Math.abs(L.i(0)); } },
    rele: {
      w: 5, h: 5.2, sup: (o) => (o.auto ? [["86", "pos", "86"], ["85", "neg", "85"]] : [["A1", "pos", "A1+"], ["A2", "neg", "A2−"]]),
      inf: (o) => (o.auto ? [["30", "pos", "30"], ["87", "pos", "87"]] : [["11", o.papel || "pos", "11"], ["14", o.papel || "pos", "14"]]),
      el(d, E) { const [a, b, c, n] = d.o.auto ? ["86", "85", "30", "87"] : ["A1", "A2", "11", "14"]; E.r(a, b, d.quemado ? NADA : d.o.r); E.r(c, n, d.on ? 0.01 : NADA); if (d.o.diodo) E.d(b, a, 0.7, 0.05); },
      tick(d, L, dt, s) {
        d.i = Math.abs(L.i(0)); d.ic = Math.abs(L.i(1)); const vn = d.o.v || 24, nom = vn / d.o.r, antes = d.on;
        if (d.i > nom * 1.6) { d.quemado = true; s.falta(`${d.id}-max`, `${d.nombre}: la bobina recibió ${num(d.i * d.o.r, 0)} V y es de ${vn} V. Se quemó.`); }
        d.on = d.on ? d.i > nom * 0.15 : d.i > nom * 0.7;
        if (antes && !d.on && d.o.l) { // al cortar, la energía de la bobina busca salida
          const amort = d.o.diodo || s.lista.some((q) => q.tipo === "diodo" && s.unidos(`${q.id}.k`, `${d.id}.A1`) && s.unidos(`${q.id}.a`, `${d.id}.A2`));
          d.pico = amort ? vn + 0.7 : nom * Math.sqrt(d.o.l / 2e-9); if (!amort) s.aviso(`${d.id}-pico`, `${d.nombre}: al cortar, la bobina generó un pico de ${num(d.pico, 0)} V. Le falta el diodo en antiparalelo.`);
        }
        if (dura(d, d.ic > (d.o.ic || 10) * 1.2)) s.falta(`${d.id}-ic`, `${d.nombre}: por el contacto pasan ${num(d.ic, 0)} A y es de ${d.o.ic || 10} A. Se suelda.`);
      },
    },
    contactor: {
      w: 4.8, h: 5.8, sup: () => [["A1", "L", "A1"], ["1", "L", "1"]], inf: () => [["A2", "N", "A2"], ["2", "L", "2"]],
      el(d, E) { E.r("A1", "A2", (220 * 220) / (d.on ? d.o.ret || 7 : d.o.lla || 60)); E.r("1", "2", d.on ? 0.006 : NADA); },
      tick(d, L, dt, s) { const v = Math.abs(L.v("A1", "A2")); d.ib = Math.abs(L.i(0)); d.i = Math.abs(L.i(1)); d.on = d.on ? v > 110 : v > 176; if (dura(d, d.i > (d.o.in || 9) * 7)) s.falta(`${d.id}-ic`, `${d.nombre}: pasan ${num(d.i, 0)} A por sus contactos.`); },
    },
    diodo: { w: 4.2, h: 1.8, izq: () => [["a", "neg", "A"]], der: () => [["k", "pos", "K"]], el(d, E) { if (d.quemado) E.r("a", "k", NADA); else E.d("a", "k", 0.7, 0.02); }, tick(d, L, dt, s) { d.i = L.i(0); if (d.i > 1.2 && !d.quemado) { d.quemado = true; s.falta(`${d.id}-q`, `${d.nombre}: quedó al revés y cortocircuitó la alimentación. El cátodo (franja) va al positivo.`); } } },
    resistencia: {
      w: 5, h: 1.9, izq: () => [["1", "sen", ""]], der: () => [["2", "neg", ""]],
      el(d, E, s) { d.r = typeof d.o.r === "string" ? s.m[d.o.r] : d.o.r; E.r("1", "2", d.quemado ? NADA : d.r); },
      tick(d, L, dt, s) { d.v = L.v("1", "2"); d.i = L.i(0); d.p = Math.abs(d.v * d.i); if (d.p > (d.o.w || 0.5) * 2) { d.quemado = true; s.falta(`${d.id}-q`, `${d.nombre}: disipó ${num(d.p)} W y es de ${num(d.o.w || 0.5, 2)} W. Se quemó.`); } },
    },
    barra: { w: 0, h: 2.2, ancho: (o) => o.n * PASO, wf: (o) => o.n * PASO + 1.4, sup: (o) => Array.from({ length: o.n }, (_, i) => [String(i + 1), o.papel, ""]), el(d, E) { for (let i = 2; i <= d.o.n; i++) E.r("1", String(i), 0.0005); } },
    tramo: {
      w: 7, h: 5.4, sup: (o) => (o.solo ? [["a1", "pos", "1"]] : [["a1", o.p1 || "L", "1"], ["b1", o.p2 || "N", "2"], ...(o.pe ? [["c1", "PE", "PE"]] : [])]), inf: (o) => (o.solo ? [["a2", "pos", "1"]] : [["a2", o.p1 || "L", "1"], ["b2", o.p2 || "N", "2"], ...(o.pe ? [["c2", "PE", "PE"]] : [])]),
      el(d, E, s) { d.s = typeof d.o.s === "string" ? s.m[d.o.s] : d.o.s; d.r = (RHO * d.o.l) / d.s; const c = s.m[d.o.corte] ? NADA : 0; ["a", ...(d.o.solo ? [] : ["b"]), ...(d.o.pe ? ["c"] : [])].forEach((k) => E.r(k + "1", k + "2", d.r + c)); },
      tick(d, L, dt, s) { d.i = Math.abs(L.i(0)); if (d.o.adm) { const max = d.o.adm[d.s]; if (dura(d, d.i > max * 1.05)) s.falta(`${d.id}-adm`, `${d.nombre}: ${num(d.i, 0)} A en ${num(d.s)} mm², que admite ${max} A. La aislación se derrite.`); } },
    },

    /* ---------- Cargas ---------- */
    carga: {
      w: 4.4, h: 3.8, sup: (o) => (o.ca ? [["L", "L", "L"], ["N", "N", "N"], ...(o.pe ? [["PE", "PE", "PE"]] : [])] : [["+", "pos", "+"], ["-", "neg", "−"]]),
      ini(d) { d.f = 1; d.w = 0; },
      el(d, E, s) {
        const o = d.o, [a, b] = o.ca ? ["L", "N"] : ["+", "-"], vn = o.ca ? 220 : o.v || 12, f = typeof o.m === "string" ? Number(s.m[o.m]) : d.f, k = o.arr ? 1 + (o.arr - 1) * (1 - d.w) ** 2 : 1;
        d.dem = f; E.r(a, b, d.quemado || f <= 0.001 ? NADA : (vn * vn * (o.fp || 1)) / (o.p * f * k)); if (o.pe) E.r("L", "PE", d.fuga ? 220 / d.fuga : NADA);
      },
      tick(d, L, dt, s) {
        const o = d.o, vn = o.ca ? 220 : o.v || 12, v = o.ca ? L.v("L", "N") : L.v("+", "-"); d.v = v; d.i = Math.abs(L.i(0)); d.pw = Math.abs(v * d.i) * (o.fp || 1);
        if (Math.abs(v) > vn * 1.5 && !d.quemado) { d.quemado = true; s.falta(`${d.id}-max`, `${d.nombre}: recibió ${num(Math.abs(v), 0)} V y es de ${num(vn, 0)} V. Se quemó.`); }
        if (!o.ca && !o.libre && v < -2) s.falta(`${d.id}-inv`, `${d.nombre}: la polaridad quedó invertida.`);
        d.on = !d.quemado && d.dem > 0.001 && (o.ca || o.libre ? Math.abs(v) : v) > vn * (o.vmin || 0.8); d.w = clamp(d.w + (d.on ? dt / (o.tau || 0.5) : -dt / 0.8)); d.luz = d.on ? clamp(Math.abs(v) / vn, 0, 1.1) * Math.min(1, d.dem) : 0;
      },
    },
    cargador: { w: 5, h: 3.8, sup: () => [["+", "pos", "+"], ["-", "neg", "−"]], el(d, E, s) { E.i("-", "+", d.vivo ? s.m[d.o.m] : 0); E.r("+", "-", 5000); }, tick(d, L, dt, s) { d.v = L.v("+", "-"); if (d.v < -3) s.falta(`${d.id}-inv`, `${d.nombre}: la polaridad quedó invertida.`); d.vivo = d.v > 8; d.i = d.vivo ? s.m[d.o.m] : 0; d.on = d.i > 0.05; } },
    altavoz: { w: 4.2, h: 4.8, sup: (o) => [["+", "sen", "+"], ["-", "neg", "−"]], el(d, E) { E.r("+", "-", 8); }, tick() {} },

    /* ---------- Sensores ---------- */
    sensor: {
      w: 6.4, h: 3.4, sup: () => [["+", "pos", "marrón"], ["s", "sen", "negro"], ["-", "neg", "celeste"]], ini(d) { d.act = false; },
      el(d, E) { const on = d.vivo && d.act && !d.sobre; E.r("+", "-", d.quemado ? NADA : 1600); if (d.o.npn) E.d("s", "-", on ? 0.3 : 1e6, 5); else E.d("+", "s", on ? 2 : 1e6, 1); },
      tick(d, L, dt, s) {
        d.v = alimentacion(d, L, s, "+", "-", d.o.vmax || 36); d.vivo = d.v >= (d.o.vmin || 9); d.i = Math.abs(L.i(1)); d.on = d.vivo && d.act && !d.sobre;
        if (d.i > 0.2) { d.sobre = true; s.falta(`${d.id}-imax`, `${d.nombre}: la salida entregó ${num(d.i * 1000, 0)} mA y admite 200 mA. Se bloqueó por sobrecarga.`); }
      },
    },
    sensor2h: {
      w: 5.4, h: 3.4, sup: () => [["1", "pos", "1"], ["2", "sen", "2"]], ini(d) { d.act = false; d.giro = false; },
      el(d, E) { const [a, b] = d.giro ? ["2", "1"] : ["1", "2"]; if (d.act) E.d(a, b, d.o.caida || 1.8, 5); else E.tx(a, b, d.o.fuga || 0.0008, 3); },
      tick(d, L, dt, s) { d.v = L.v("1", "2"); d.i = Math.abs(L.i(0)); if (d.v < -4) d.giro = !d.giro; d.on = d.act; if (d.i > 0.2) s.falta(`${d.id}-imax`, `${d.nombre}: quedó directo a la fuente, sin carga en serie, con ${num(d.i * 1000, 0)} mA.`); },
    },
    tx: {
      w: 5, h: 5.4, inf: () => [["+", "pos", "+"], ["-", "sen", "−"]], ini(d) { d.pct = 0; d.m = 1; d.b = 0; },
      el(d, E) { d.pide = clamp((4 + 16 * d.pct) * d.m + d.b, 3.6, 21.5); if (d.cortado) E.r("+", "-", NADA); else E.tx("+", "-", d.pide / 1000, d.o.vm || 12); },
      tick(d, L, dt, s) { d.v = alimentacion(d, L, s, "+", "-", 42); d.i = L.i(0) * 1000; d.on = d.i > 3.5; d.ahogado = d.v > 3 && d.i < d.pide - 0.03; if (d.i > 60) s.falta(`${d.id}-imax`, `${d.nombre}: sobrecorriente.`); },
    },
    ecu: {
      w: 9, h: 5.6, sup: () => [["+", "pos", "+12"], ["-", "neg", "masa"]], inf: () => [["5V", "pos", "5 V"], ["GND", "neg", "0 V"], ["IN", "sen", "IN"]],
      el(d, E) { E.r("+", "-", 60); E.r("-", "GND", 0.01); E.v("5V", "GND", d.vivo ? 5 : 0.001, 1, 0.2); E.r("IN", "GND", 100000); },
      tick(d, L, dt, s) { const v = alimentacion(d, L, s, "+", "-", 18); d.vivo = v > 8; d.vin = L.v("IN", "GND"); d.i5 = -L.i(2); if (d.vin > 6) s.falta(`${d.id}-in`, `${d.nombre}: la entrada IN recibe ${num(d.vin)} V y admite 5 V. La resistencia va a los 5 V de la computadora, no a la batería.`); if (d.i5 < -0.05) s.falta(`${d.id}-5v`, `${d.nombre}: a la salida de 5 V le llega tensión de afuera.`); if (d.i5 > 0.19) s.falta(`${d.id}-cc`, `${d.nombre}: la salida de 5 V está en cortocircuito.`); },
    },

    /* ---------- Medición y control ---------- */
    amper: { w: 4.4, h: 6.6, inf: () => [["mA", "pos", "mA"], ["COM", "sen", "COM"]], el(d, E) { E.r("mA", "COM", d.quemado ? NADA : d.o.r || 10); }, tick(d, L, dt, s) { d.i = L.i(0) * 1000; if (Math.abs(d.i) > 400 && !d.quemado) { d.quemado = true; s.falta(`${d.id}-q`, `${d.nombre}: quedó en paralelo con la fuente y se fundió su fusible interno. En mA siempre va en serie.`); } } },
    indicador: {
      w: 7, h: 5, inf: () => [["1", "sen", "I+"], ["2", "neg", "I−"], ["C", "pos", "C"], ["NA", "pos", "NA"]],
      el(d, E) { E.r("1", "2", d.o.r || 50); E.r("C", "NA", d.al ? 0.02 : NADA); }, tick(d, L) { d.i = L.i(0) * 1000; d.vivo = d.i > 3.2; if (!d.vivo) d.al = false; },
    },
    plc: {
      w: 9.4, h: 6.2,
      sup: (o) => [["+", "pos", "+24"], ["-", "neg", "0 V"], ...Array.from({ length: o.ai || 0 }, (_, i) => ["AI" + (i + 1), "sen", "AI" + (i + 1)]), ...Array.from({ length: o.di || 0 }, (_, i) => ["I" + (i + 1), "sen", "I" + (i + 1)])],
      inf: (o) => Array.from({ length: o.q || 0 }, (_, i) => [["C" + (i + 1), o.papel || "pos", "C" + (i + 1)], ["Q" + (i + 1), o.papel || "pos", "Q" + (i + 1)]]).flat(),
      ini(d) { d.AI = []; d.DI = []; d.Q = []; },
      el(d, E, s) {
        const o = d.o; E.r("+", "-", d.quemado ? NADA : 200); const rai = typeof o.rai === "string" ? s.m[o.rai] : o.rai || 1e6;
        for (let i = 1; i <= (o.ai || 0); i++) E.r("AI" + i, "-", rai); for (let i = 1; i <= (o.di || 0); i++) E.r("I" + i, "-", 4700);
        for (let i = 1; i <= (o.q || 0); i++) E.r("C" + i, "Q" + i, d.vivo && d.Q[i - 1] ? 0.02 : NADA);
      },
      tick(d, L, dt, s) {
        const o = d.o, v = alimentacion(d, L, s, "+", "-", 36); d.vivo = v > 17;
        for (let i = 0; i < (o.ai || 0); i++) { const u = L.v("AI" + (i + 1), "-"); d.AI[i] = (u / 250) * 1000; if (u > 11) s.falta(`${d.id}-ai${i}`, `${d.nombre}: la entrada AI${i + 1} recibe ${num(u)} V. Falta la resistencia de 250 Ω o quedó cortada.`); }
        for (let i = 0; i < (o.di || 0); i++) { d.vdi = L.v("I" + (i + 1), "-"); d.DI[i] = d.vivo && d.vdi > (d.DI[i] ? 5 : 11); }
        if (!d.vivo) d.Q = [];
      },
    },
    barrera: { w: 4.6, h: 6, sup: () => [["H+", "pos", "campo +"], ["H-", "sen", "campo −"]], inf: () => [["S+", "pos", "seguro +"], ["S-", "sen", "seguro −"]], el(d, E) { E.r("S+", "H+", d.o.r || 340); E.r("H-", "S-", 0.5); }, tick() {} },
    shunt: {
      w: 9, h: 3.4, izq: () => [["B", "neg", "batería"]], der: () => [["C", "neg", "cargas"]], sup: () => [["s1", "sen", "S1"], ["s2", "sen", "S2"]],
      el(d, E) { const r = (d.o.mv || 75) / 1000 / (d.o.a || 50); E.r("C", "B", r); E.r("s1", "B", 0.01); E.r("s2", "C", 0.01); }, tick(d, L, dt, s) { d.i = L.i(0); d.mv = L.v("C", "B") * 1000; const i = Math.max(Math.abs(L.i(1)), Math.abs(L.i(2))); if (dura(d, i > 0.5)) s.falta(`${d.id}-s`, `${d.nombre}: por un tornillo de medición pasan ${num(i)} A. Los cables gruesos van en los pernos de batería y cargas; S1 y S2 llevan solo la señal.`); },
    },
    monitor: { w: 6.4, h: 5, sup: () => [["+", "pos", "+"], ["S1", "sen", "S1"], ["S2", "sen", "S2"]], el(d, E) { E.r("+", "S1", 4000); E.r("S2", "S1", 1e5); }, tick(d, L) { d.v = L.v("+", "S1"); d.vivo = d.v > 7; d.mv = L.v("S1", "S2") * 1000; d.i = d.vivo ? (d.mv * (d.o.a || 50)) / (d.o.mv || 75) : 0; } },

    /* ---------- Energía solar ---------- */
    mppt: {
      w: 7, h: 6.4, inf: () => [["P+", "pos", "PV+"], ["P-", "neg", "PV−"], ["B+", "pos", "BAT+"], ["B-", "neg", "BAT−"]],
      ini(d) { d.vset = 1e4; d.paso = 1; d.io = 0; d.t = 0; },
      el(d, E, s) { const modo = s.m[d.o.modo] || "auto"; if (d.quemado || !d.bat) d.vset = 1e4; E.d("P+", "P-", modo === "pwm" && d.bat ? Math.max(1, (d.vb || 12) + 0.2) : d.vset, 0.03); E.r("P-", "B-", 0.001); E.i("B-", "B+", d.quemado ? 0 : d.io); E.r("B+", "B-", 3000); },
      tick(d, L, dt, s) {
        const o = d.o, modo = s.m[o.modo] || "auto", max = o.v; d.vp = L.v("P+", "P-"); d.ip = Math.max(0, L.i(0)); d.vb = L.v("B+", "B-"); d.pp = d.vp * d.ip;
        if (d.vp > max && !d.quemado) { d.quemado = true; s.falta(`${d.id}-max`, `${d.nombre}: el arreglo entregó ${num(d.vp, 0)} V y el equipo admite ${max} V. Se quemó la entrada.`); }
        if (d.vp < -3) s.falta(`${d.id}-pinv`, `${d.nombre}: los paneles quedaron con la polaridad invertida.`);
        if (d.vb < -3 || (d.vb > 0 && d.vb > (o.vb || 12) * 1.7)) s.falta(`${d.id}-binv`, `${d.nombre}: la batería quedó mal conectada en BAT.`);
        const antes = d.bat; d.bat = d.vb > (o.vb || 12) * 0.8 && !d.quemado; if (d.vset > 999) d.v0 = d.vp;
        if (!d.bat) { d.io = 0; if (d.vp > 8) s.aviso(`${d.id}-orden`, `${d.nombre}: hay paneles conectados sin batería. Primero va la batería, para que reconozca la tensión del sistema.`); return; }
        if (!antes || d.vset > 999) { d.vset = Math.max(d.vb + 1, (d.vp > 5 ? d.vp : o.vb * 2) * 0.78); d.pa = 0; }
        d.t += dt; const eta = o.eta || 0.97, abs = (o.vb || 12) * 1.2, tope = Math.min(o.i, Math.max(0, (abs - d.vb) * 60)), disp = (d.pp * eta) / Math.max(5, d.vb); d.lim = disp > tope;
        if (modo === "auto" && d.t >= 0.1) { // perturbar y observar
          d.t = 0; if (d.lim) d.paso = Math.abs(d.paso); else if (d.pp < d.pa - 0.01) d.paso = -d.paso;
          d.pa = d.pp; d.vset = clamp(d.vset + d.paso * Math.max(0.12, d.vset * 0.012), d.vb + 0.5, max); if (d.pp < 0.3 && d.vp > 0) d.vset = Math.max(d.vb + 0.5, d.vp * 0.8);
        } else if (modo === "manual") d.vset = Math.max(d.vb + 0.5, s.m[o.vm]);
        d.io = modo === "pwm" ? d.ip : Math.min(disp, tope); d.carga = d.io > 0.05;
      },
    },
    inversor: {
      w: 8.4, h: 5.6, inf: () => [["+", "pos", "BAT+"], ["-", "neg", "BAT−"], ["L", "L", "L"], ["N", "N", "N"]],
      el(d, E) { E.p("+", "-", d.vivo ? (d.pac || 0) / (d.o.eta || 0.9) + (d.o.vacio || 10) : 0.5, (d.o.vb || 12) * 0.5); E.v("L", "N", d.vivo ? 220 : 0.001, d.vivo ? 0.4 : 5000); },
      tick(d, L, dt, s) {
        const o = d.o, vb = o.vb || 12, v = L.v("+", "-"); d.v = v; d.i = L.i(0); const vac = L.v("L", "N"), iac = -L.i(1); d.iac = iac; d.sac = d.vivo ? Math.max(0, vac * iac) : 0; d.pac = (d.pac || 0) * 0.4 + d.sac * 0.6;
        if (v < -3 && !d.quemado) { d.quemado = true; s.falta(`${d.id}-inv`, `${d.nombre}: la batería entró con la polaridad invertida y quemó la etapa de potencia.`); }
        if (v > vb * 1.4 && !d.quemado) { d.quemado = true; s.falta(`${d.id}-max`, `${d.nombre}: recibió ${num(v, 0)} V y es de ${vb} V. Se quemó.`); }
        if (d.sac > o.pk * 1.05 && !d.disparo) { d.disparo = true; s.falta(`${d.id}-pk`, `${d.nombre}: se protegió. Le pidieron ${num(d.sac, 0)} VA y su pico es ${num(o.pk, 0)} VA.`); }
        d.vivo = !d.quemado && !d.disparo && v > vb * (d.vivo ? 0.875 : 0.95);
      },
    },

    /* ---------- Audio y osciladores: la señal va por el cable, no por el circuito de continua ---------- */
    oscilador: {
      w: 6.4, h: 4.6, sup: () => [["+", "pos", "+"], ["-", "neg", "−"]], inf: (o) => [...(o.ext === "bobina" ? [["L1", "sen", "L1"], ["L2", "sen", "L2"]] : o.ext === "antena" ? [["ANT", "sen", "ANT"]] : []), ["OUT", "sen", "OUT"]],
      el(d, E) { E.r("+", "-", 1200); E.r("OUT", "-", 10000); if (d.o.ext === "bobina") E.r("L2", "-", 100); },
      tick(d, L, dt, s) {
        d.v = alimentacion(d, L, s, "+", "-", 18); d.vivo = d.v > 7; let l = d.o.l, c = d.o.c;
        if (d.o.ext === "bobina") { const b = s.lista.find((q) => q.tipo === "bobina"), ok = b && ((s.unidos(`${b.id}.1`, `${d.id}.L1`) && s.unidos(`${b.id}.2`, `${d.id}.L2`)) || (s.unidos(`${b.id}.2`, `${d.id}.L1`) && s.unidos(`${b.id}.1`, `${d.id}.L2`))); l = ok ? b.l : 0; }
        if (d.o.ext === "antena") { const a = s.lista.find((q) => q.tipo === "antena"); c = a && s.unidos(`${a.id}.1`, `${d.id}.ANT`) ? c + a.c : c; d.ant = Boolean(a && s.unidos(`${a.id}.1`, `${d.id}.ANT`)); }
        d.f = d.vivo && l ? 1 / (2 * Math.PI * Math.sqrt(l * c)) : 0;
      },
    },
    bobina: { w: 5, h: 3.4, sup: () => [["1", "sen", "1"], ["2", "sen", "2"]], ini(d) { d.l = 100e-6; }, el(d, E) { E.r("1", "2", 6); }, tick() {} },
    antena: { w: 3.4, h: 3.4, sup: () => [["1", "sen", ""]], ini(d) { d.c = 0; }, el() {}, tick() {} },
    mezclador: {
      w: 7.4, h: 5, sup: () => [["+", "pos", "+"], ["-", "neg", "−"], ["A", "sen", "A"], ["B", "sen", "B"]], inf: () => [["S+", "sen", "parl. +"], ["S-", "neg", "parl. −"]],
      el(d, E) { E.r("+", "-", 400); E.r("A", "-", 47000); E.r("B", "-", 47000); E.r("S-", "-", 0.1); },
      tick(d, L, dt, s) {
        d.v = alimentacion(d, L, s, "+", "-", 18); d.vivo = d.v > 7; const f = (k) => (s.lista.find((q) => q.tipo === "oscilador" && s.unidos(`${q.id}.OUT`, `${d.id}.${k}`)) || {}).f || 0; d.fa = f("A"); d.fb = f("B");
        const p = s.lista.find((q) => q.tipo === "altavoz"); d.salida = d.vivo && p && s.unidos(`${p.id}.+`, `${d.id}.S+`) && s.unidos(`${p.id}.-`, `${d.id}.S-`); d.bat = d.fa && d.fb ? Math.abs(d.fa - d.fb) : 0; d.on = Boolean(d.salida && d.bat > 15 && d.bat < 18000);
      },
    },
    radio: { w: 7.6, h: 4.2, inf: () => [["+", "pos", "+12"], ["-", "neg", "masa"], ["REM", "sen", "REM"], ["RCA", "sen", "RCA"]], el(d, E) { E.r("+", "-", 12); E.v("REM", "-", d.vivo ? 12 : 0.001, 20); E.r("RCA", "-", 10000); }, tick(d, L, dt, s) { d.vivo = alimentacion(d, L, s, "+", "-", 18) > 9; } },
    amplificador: {
      w: 11, h: 5.4, sup: () => [["+", "pos", "+12"], ["REM", "sen", "REM"], ["-", "neg", "masa"]], inf: () => [["RCA", "sen", "RCA"], ["S+", "sen", "sub +"], ["S-", "neg", "sub −"]],
      ini(d) { d.vol = 0; }, el(d, E) { E.p("+", "-", d.on && d.senal ? 6 + (d.vol * d.o.p) / d.o.eta : d.on ? 6 : 0.1, 6); E.r("REM", "-", 10000); E.r("RCA", "-", 47000); E.r("S-", "-", 0.1); },
      tick(d, L, dt, s) {
        d.v = alimentacion(d, L, s, "+", "-", 18); d.i = Math.abs(L.i(0)); const r = s.lista.find((q) => q.tipo === "radio"), p = s.lista.find((q) => q.tipo === "altavoz"); d.on = d.v > 9.5 && L.v("REM", "-") > 7;
        d.senal = Boolean(d.on && r && r.vivo && s.unidos(`${r.id}.RCA`, `${d.id}.RCA`) && p && s.unidos(`${p.id}.+`, `${d.id}.S+`) && s.unidos(`${p.id}.-`, `${d.id}.S-`));
      },
    },
    router: { w: 6.4, h: 3.8, sup: () => [["+", "pos", "+"], ["-", "neg", "−"]], inf: () => [["LAN", "sen", "LAN"]], el(d, E) { E.r("+", "-", 96); }, tick(d, L, dt, s) { d.vivo = alimentacion(d, L, s, "+", "-", 36) > 18; } },
    poe: { w: 6.4, h: 3.8, sup: () => [["+", "pos", "+"], ["-", "neg", "−"]], inf: () => [["LAN", "sen", "LAN"], ["POE", "sen", "PoE"]], el(d, E, s) { const r = s.lista.find((q) => q.tipo === "enlace"); d.radio = Boolean(r && s.unidos(`${r.id}.ETH`, `${d.id}.POE`)); E.r("+", "-", d.radio ? 576 / 30 : 400); }, tick(d, L, dt, s) { d.vivo = alimentacion(d, L, s, "+", "-", 36) > 18; } },
    enlace: { w: 4.4, h: 3.8, sup: () => [["ETH", "sen", "ETH"]], el() {}, tick(d, L, dt, s) { const p = s.lista.find((q) => q.tipo === "poe"), r = s.lista.find((q) => q.tipo === "router"); d.vivo = Boolean(p && p.vivo && p.radio); d.on = Boolean(d.vivo && r && r.vivo && s.unidos(`${r.id}.LAN`, `${p.id}.LAN`)); } },
  };

  /* ---------- Bornes en su lugar ---------- */
  // Devuelve los equipos del caso con cada borne en coordenadas del tablero y hacia dónde sale su cable
  function armar(caso) {
    return caso.eq.map(([id, tipo, x, y, o = {}]) => {
      const t = T[tipo], w = t.wf ? t.wf(o) : t.w, h = t.h, bornes = [];
      const fila = (l, pos) => l.forEach(([clave, papel, rot], i) => { const [dx, dy, dir] = pos(i, l.length); bornes.push({ id: `${id}.${clave}`, clave, papel, rot, dx, dy, dir, x: x + dx, y: y + dy, eq: id }); });
      const paso = (n) => (typeof t.ancho === "number" ? t.ancho / Math.max(1, n - 1) : Math.min(2.4, Math.max(PASO, (w - 1.6) / Math.max(1, n))));
      const cx = (i, n) => (i - (n - 1) / 2) * paso(n);
      fila(t.sup ? t.sup(o) : [], (i, n) => [cx(i, n), h / 2 - 0.5, [0, 1]]); fila(t.inf ? t.inf(o) : [], (i, n) => [cx(i, n), -h / 2 + 0.5, [0, -1]]);
      fila(t.izq ? t.izq(o) : [], () => [-w / 2 + 0.5, 0, [-1, 0]]); fila(t.der ? t.der(o) : [], () => [w / 2 - 0.5, 0, [1, 0]]);
      return { id, tipo, x, y, w, h, o, nombre: o.n0 || o.nombre || tipo, bornes };
    });
  }

  /* ---------- Simulación ---------- */
  // cables: [[idBorne, idBorne], …]. Un cable puede traer una falla en la tercera posición: "abierto" o los ohm de un borne flojo
  class Sim {
    constructor(caso, cables, mandos, energia = true) {
      this.caso = caso; this.m = { ...mandos }; this.energia = energia; this.acel = caso.acel || 1; this.amb = {}; this.z = {}; this.t = 0; this.faltas = new Map(); this.avisos = new Map();
      this.lista = caso.eq.map(([id, tipo, , , o = {}]) => { const d = { id, tipo, o: { ...o }, nombre: o.nombre || tipo }; if (T[tipo].ini) T[tipo].ini(d); return d; });
      this.d = Object.fromEntries(this.lista.map((d) => [d.id, d])); this.n = new Map();
      armar(caso).forEach((q) => q.bornes.forEach((b) => this.n.set(b.id, this.n.size)));
      if (caso.ini) caso.ini(this);
      this.cablear(cables);
    }
    cablear(cables) {
      this.cables = cables; const jefe = new Map(), raiz = (k) => { while (jefe.has(k) && jefe.get(k) !== k) k = jefe.get(k); return k; }, une = (a, b) => { const p = raiz(a), q = raiz(b); if (p !== q) jefe.set(p, q); };
      cables.forEach(([a, b, falla]) => { if (falla !== "abierto") une(a, b); });
      this.lista.forEach((d) => { if (d.tipo === "barra") for (let i = 2; i <= d.o.n; i++) une(`${d.id}.1`, `${d.id}.${i}`); if (["fuente", "red"].includes(d.tipo)) [...this.n.keys()].filter((k) => k.startsWith(d.id + ".")).forEach((k) => { const c = k.split(".")[1]; if (/\d$/.test(c)) une(`${d.id}.${c.replace(/\d+$/, "")}`, k); }); });
      this.raiz = raiz;
    }
    unidos(a, b) { return this.raiz(a) === this.raiz(b); }
    falta(k, t) { if (!this.faltas.has(k)) this.faltas.set(k, t); }
    aviso(k, t) { if (!this.avisos.has(k)) this.avisos.set(k, t); }
    v(a, b) { return this.V ? this.V[this.n.get(a)] - this.V[this.n.get(b)] : 0; }
    elementos() {
      const l = [], sueltos = [];
      this.lista.forEach((d) => {
        const n = (c) => this.n.get(`${d.id}.${c}`), desde = l.length, mete = (e) => { l.push(e); };
        const E = { r: (a, b, r) => mete({ k: "r", a: n(a), b: n(b), r }), v: (a, b, v, r, lim) => mete(this.energia ? { k: "v", a: n(a), b: n(b), v, r, lim } : { k: "r", a: n(a), b: n(b), r: NADA }), i: (a, b, i) => mete({ k: "i", a: n(a), b: n(b), i: this.energia ? i : 0 }), d: (a, b, vf, r) => mete({ k: "d", a: n(a), b: n(b), vf, r }), tx: (a, b, i, vm) => mete({ k: "tx", a: n(a), b: n(b), i, vm }), p: (a, b, p, vm) => mete({ k: "p", a: n(a), b: n(b), p, vm }), pv: (a, b, q) => mete({ k: "pv", a: n(a), b: n(b), ...q, isc: this.energia ? q.isc : 0 }) };
        T[d.tipo].el(d, E, this); sueltos.push([d, desde]);
      });
      const c0 = l.length;
      this.cables.forEach(([a, b, falla]) => l.push({ k: "r", a: this.n.get(a), b: this.n.get(b), r: falla === "abierto" ? NADA : 0.0004 + (Number(falla) || 0) }));
      return { l, sueltos, c0 };
    }
    paso(dt) {
      this.caso.mundo && this.caso.mundo(this, this.m, dt, this.z);
      const { l, sueltos, c0 } = this.elementos(), r = Circuito_.resolver(this.n.size, l, this.V); this.V = r.V; this.vueltas = r.vuelta; this.ic = this.cables.map((_, k) => r.I[c0 + k]);
      sueltos.forEach(([d, desde]) => T[d.tipo].tick && T[d.tipo].tick(d, { v: (a, b) => this.v(`${d.id}.${a}`, `${d.id}.${b}`), i: (k) => r.I[desde + k] }, dt, this));
      this.t += dt;
    }
    correr(seg, dt = 0.05) { for (let k = Math.round(seg / dt); k > 0; k--) this.paso(dt); return this; }
    ohm(a, b) { const { l } = this.elementos(); return Circuito_.ohm(this.n.size, l, this.n.get(a), this.n.get(b)); }
    tocar(id) { const d = this.d[id], t = T[d.tipo]; if (t.toca) t.toca(d); }
  }

  /* ---------- Revisión del cableado ----------
     Lo que la simulación no acusa porque igual funciona: una protección que no protege, un contacto que no corta, dos circuitos
     separados que se tocan, fase y neutro cambiados. No compara dibujos: pregunta qué queda unido cuando cada aparato abre. */

  const numerados = (c, o, k, papel) => Array.from({ length: o[k] || 0 }, (_, i) => `${c}${i + 1}`);
  // Uniones fijas dentro de cada aparato
  const FIJAS = {
    fuente: (o) => [...Array.from({ length: (o.np || 1) - 1 }, (_, i) => ["+", `+${i + 2}`]), ...Array.from({ length: (o.nn || 1) - 1 }, (_, i) => ["-", `-${i + 2}`])],
    red: (o) => [...Array.from({ length: (o.nl || 1) - 1 }, (_, i) => ["L", `L${i + 2}`]), ...Array.from({ length: (o.nn || 1) - 1 }, (_, i) => ["N", `N${i + 2}`])],
    barra: (o) => Array.from({ length: o.n - 1 }, (_, i) => ["1", String(i + 2)]), combinador: () => [["n1", "-"], ["n2", "-"], ["n3", "-"]], shunt: () => [["s1", "B"], ["s2", "C"]], mppt: () => [["P-", "B-"]], ecu: () => [["-", "GND"]], mezclador: () => [["S-", "-"]], amplificador: () => [["S-", "-"]],
  };
  // Aparatos que se intercalan: protecciones (prot), tramos que nadie se puede saltar (paso) y contactos de mando (mando)
  const CORTES = {
    fusible: () => [["prot", [["1", "2"]]]], disyuntor: () => [["prot", [["1", "2"]]]], diferencial: () => [["prot", [["L1", "L2"], ["N1", "N2"]]]], combinador: () => [1, 2, 3].map((k) => ["cadena", [[`p${k}`, "+"]], `el fusible ${k} de `]),
    tramo: (o) => [["paso", [["a1", "a2"], ...(o.solo ? [] : [["b1", "b2"]]), ...(o.pe ? [["c1", "c2"]] : [])]]], barrera: () => [["paso", [["S+", "H+"], ["H-", "S-"]]]], shunt: () => [["paso", [["C", "B"]]]],
    interruptor: () => [["mando", [["1", "2"]]]], flotador: () => [["mando", [["1", "2"]]]], rele: (o) => [["mando", [o.auto ? ["30", "87"] : ["11", "14"]]]], contactor: () => [["mando", [["1", "2"]]]], plc: (o) => numerados("Q", o, "q").map((q) => ["mando", [[`C${q.slice(1)}`, q]], `la salida ${q} de `]), indicador: () => [["mando", [["C", "NA"]], "la alarma de "]],
    sensor: (o) => [["mando", [o.npn ? ["s", "-"] : ["+", "s"]]]], sensor2h: () => [["mando", [["1", "2"]]]],
  };
  // Por dónde se alimenta cada aparato: más, menos, libre (le da lo mismo cómo se conecten) y lazo (va en serie en un lazo de corriente)
  const TOMA = {
    carga: (o) => (o.ca ? ["L", "N"] : ["+", "-", o.libre]), rele: (o) => (o.auto ? ["86", "85", true] : ["A1", "A2", !o.diodo]), contactor: () => ["A1", "A2", true], fuente: (o) => o.ca && ["L", "N"], plc: () => ["+", "-"], sensor: () => ["+", "-"], oscilador: () => ["+", "-"], mezclador: () => ["+", "-"], radio: () => ["+", "-"], amplificador: () => ["+", "-"], router: () => ["+", "-"], poe: () => ["+", "-"], ecu: () => ["+", "-"],
    inversor: () => ["+", "-"], mppt: () => ["B+", "B-"], cargador: () => ["+", "-"], monitor: () => ["+", "S1"], resistencia: () => ["1", "2", true], tx: () => ["+", "-", false, true], indicador: () => ["1", "2", false, true], amper: () => ["mA", "COM", false, true],
  };
  const POLOS = { bateria: () => ["+", "-"], fuente: () => ["+", "-"], red: () => ["L", "N"], inversor: () => ["L", "N"], mppt: () => ["B+", "B-"], cargador: () => ["+", "-"], ecu: () => ["5V", "GND"] };
  // Partes de un aparato que no se tocan entre sí: la bobina y el contacto, la entrada y la salida de una fuente
  const APARTE = {
    rele: (o) => [o.auto ? ["86", "85"] : ["A1", "A2"], o.auto ? ["30", "87"] : ["11", "14"]], contactor: () => [["A1", "A2"], ["1", "2"]], fuente: (o) => [[...varios("+", o.np || 1), ...varios("-", o.nn || 1)].map(([k]) => k), ["L", "N"]], plc: (o) => [["+", "-", ...numerados("AI", o, "ai"), ...numerados("I", o, "di")], ...numerados("Q", o, "q").map((q) => [`C${q.slice(1)}`, q])], indicador: () => [["1", "2"], ["C", "NA"]], inversor: () => [["+", "-"], ["L", "N"]], barrera: () => [["S+", "S-"], ["H+", "H-"]], router: () => [["+", "-"], ["LAN"]], poe: () => [["+", "-"], ["LAN"], ["POE"]],
  };
  // Bornes de señal: clase de cable que llevan y lugar que ocupan en él. Con otra cosa encima, no hay señal
  const SENAL = { oscilador: { OUT: ["del oscilador", "sale"], L1: ["de la bobina", "equipo"], L2: ["de la bobina", "equipo"], ANT: ["de la antena"] }, bobina: { 1: ["de la bobina", "bobina"], 2: ["de la bobina", "bobina"] }, antena: { 1: ["de la antena"] }, mezclador: { A: ["del oscilador", "entra"], B: ["del oscilador", "entra"], "S+": ["del parlante"], "S-": ["de vuelta del parlante"] }, altavoz: { "+": ["del parlante"], "-": ["de vuelta del parlante"] }, radio: { REM: ["de encendido remoto"], RCA: ["de audio"] }, amplificador: { REM: ["de encendido remoto"], RCA: ["de audio"], "S+": ["del parlante"], "S-": ["de vuelta del parlante"] }, router: { LAN: ["de red"] }, poe: { LAN: ["de red"], POE: ["de red con PoE"] }, enlace: { ETH: ["de red con PoE"] }, shunt: { s1: ["de medición", "shunt"], s2: ["de medición", "shunt"] }, monitor: { S1: ["de medición", "monitor"], S2: ["de medición", "monitor"] } };

  const planos = new WeakMap();
  // Lo que no cambia de un caso: sus bornes, sus aparatos de corte y cómo queda la solución
  function planoDe(caso) {
    if (planos.has(caso)) return planos.get(caso);
    const eq = armar(caso), de = new Map(eq.map((q) => [q.id, q])), bornes = eq.flatMap((q) => q.bornes.map((b) => b.id)), P = { eq, de, bornes, existe: new Set(bornes) }, par = (q, l) => l.map((t) => t.map((k) => `${q.id}.${k}`));
    P.fijas = eq.flatMap((q) => par(q, (FIJAS[q.tipo] || (() => []))(q.o))); P.cortes = eq.flatMap((q) => (CORTES[q.tipo] || (() => []))(q.o).map(([clase, l, rot = ""]) => ({ q, clase, pares: par(q, l), nombre: `${rot}«${q.nombre}»` })));
    P.tomas = eq.flatMap((q) => { const t = (TOMA[q.tipo] || (() => null))(q.o); return t ? [{ q, mas: `${q.id}.${t[0]}`, menos: `${q.id}.${t[1]}`, libre: t[2], lazo: t[3], ca: t[0] === "L" || q.tipo === "contactor", pe: q.o.pe && q.tipo === "carga" ? `${q.id}.PE` : null }] : []; }); P.polos = eq.flatMap((q) => { const t = (POLOS[q.tipo] || (() => null))(q.o); return t ? [{ q, mas: `${q.id}.${t[0]}`, menos: `${q.id}.${t[1]}` }] : []; }); P.tierras = eq.filter((q) => q.tipo === "red" && q.o.pe).map((q) => `${q.id}.PE`);
    P.sol = redes(P, cablesDe(caso)); P.ramas = ramas(P, cablesDe(caso)); planos.set(caso, P); return P;
  }
  const unir = (bornes) => { const p = new Map(bornes.map((b) => [b, b])), raiz = (k) => { while (p.get(k) !== k) { p.set(k, p.get(p.get(k))); k = p.get(k); } return k; }; return { raiz, une: (a, b) => p.set(raiz(a), raiz(b)), juntos: (a, b) => raiz(a) === raiz(b) }; };
  // Redes con todo cerrado y con cada aparato de corte abierto
  function redes(P, cables) {
    const arma = (abre) => { const u = unir(P.bornes); [...cables, ...P.fijas].forEach(([a, b]) => u.une(a, b)); P.cortes.forEach((c) => { if (!abre(c)) c.pares.forEach(([a, b]) => u.une(a, b)); }); return u; };
    return { todo: arma(() => false), nada: arma(() => true), sin: new Map(P.cortes.map((c) => [c, arma((x) => x === c)])) };
  }
  // Circuitos separados: lo que queda unido de cualquier forma, también a través de una carga
  function ramas(P, cables) { const u = unir(P.bornes); cables.forEach(([a, b]) => u.une(a, b)); P.eq.forEach((q) => (APARTE[q.tipo] ? APARTE[q.tipo](q.o) : [q.bornes.map((b) => b.clave)]).forEach((g) => g.map((k) => `${q.id}.${k}`).filter((k) => P.existe.has(k)).forEach((k, i, l) => { if (i) u.une(l[0], k); }))); return u; }

  function revisarCableado(caso, cables) {
    const P = planoDe(caso), w = cables.filter((c) => c[2] !== "abierto" && P.existe.has(c[0]) && P.existe.has(c[1])).map(([a, b]) => [a, b]), R = redes(P, w), S = P.sol, mal = new Map(), pon = (k, t) => { if (!mal.has(k)) mal.set(k, t); }, clave = (b) => b.slice(b.indexOf(".") + 1), eqDe = (b) => P.de.get(b.slice(0, b.indexOf("."))), borne = (b) => `${eqDe(b).nombre} (${eqDe(b).bornes.find((x) => x.id === b).rot || clave(b)})`;

    // 1. Circuitos que van separados
    const tension = (b) => { const r = P.ramas.raiz(b), l = P.polos.filter((q) => P.ramas.raiz(q.mas) === r); if (l.some((q) => clave(q.mas) === "L")) return 220; const q = l.find((x) => ["bateria", "fuente"].includes(x.q.tipo)); return q ? (typeof q.q.o.v === "string" ? 24 : q.q.o.vn || Math.round(q.q.o.v || (q.q.tipo === "fuente" ? 24 : 12)) * (q.q.o.v ? 1 : Math.max(1, Math.round((P.eq.find((x) => x.tipo === "inversor") || { o: { vb: 12 } }).o.vb / 12)))) : 0; };
    w.forEach(([a, b]) => {
      if (P.ramas.juntos(a, b)) return; const cable = `El cable entre ${borne(a)} ${/^h?i/i.test(eqDe(b).nombre) ? "e" : "y"} ${borne(b)}`, barrera = P.eq.find((q) => q.tipo === "barrera"), campo = barrera && P.ramas.raiz(`${barrera.id}.H+`), ra = P.ramas.raiz(a), rb = P.ramas.raiz(b), [x, y] = [tension(a), tension(b)].sort((p, q) => p - q);
      if (barrera && (ra === campo || rb === campo)) pon("aparte", `${cable} une el lado de campo con el lado seguro sin pasar por la barrera: una falla en la superficie puede encender el gas.`); else if (x && y && x !== y) pon("aparte", `${cable} une el circuito de ${x} V con el de ${y} V${y === 220 ? ": lo que se toca con la mano queda con tensión de red" : ""}.`);
    });

    // 2. Cables de señal
    const g = unir(P.bornes); w.forEach(([a, b]) => g.une(a, b)); P.fijas.filter(([a]) => ["fuente", "red", "barra"].includes(eqDe(a).tipo)).forEach(([a, b]) => g.une(a, b)); const grupos = new Map(); P.bornes.forEach((b) => { const r = g.raiz(b); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(b); });
    grupos.forEach((l) => {
      const s = l.map((b) => [b, (SENAL[eqDe(b).tipo] || {})[clave(b)]]), con = s.filter(([, x]) => x); if (!con.length || l.length < 2) return; const [b0, [clase]] = con[0], otra = con.find(([, x]) => x[0] !== clase), ajeno = s.find(([, x]) => !x), dos = con.find(([b, x]) => x[1] && con.some(([c, y]) => c !== b && y[1] === x[1]));
      const polo = ajeno && (P.polos.some((q) => R.todo.juntos(q.mas, ajeno[0])) ? "al positivo" : P.polos.some((q) => R.todo.juntos(q.menos, ajeno[0])) ? "al negativo" : `a ${eqDe(ajeno[0]).nombre}`), quien = eqDe(b0).nombre;
      if (ajeno) pon(`s-${clase}`, clase === "de medición" ? "Los cables de medición van a los tornillos chicos S1 y S2 del shunt, no a los pernos de batería y cargas." : clase === "de encendido remoto" ? `${quien}: el encendido remoto quedó unido ${polo}. Va solo a la salida REM de la radio, que es quien apaga el amplificador.` : clase === "de vuelta del parlante" ? `${quien}: el negativo del parlante quedó unido ${polo === "al negativo" ? "a la masa" : polo}. Vuelve a su propia salida.` : `${quien}: el cable ${clase} quedó unido ${polo}. Por ahí va solo la señal.`);
      else if (otra) pon(`s-${clase}`, `Se unieron el cable ${clase} y el cable ${otra[1][0]}.`); else if (dos) pon(`s-${clase}`, `${eqDe(dos[0]).nombre}: sus dos cables ${clase} quedaron unidos entre sí.`);
    });

    // 3. Qué polo llega a cada borne, con todo cerrado
    const llega = (u, b) => P.polos.flatMap((q) => [[q.mas, q], [q.menos, q]]).filter(([k, q]) => q.q.id !== b.slice(0, b.indexOf(".")) && u.juntos(k, b)).map(([k]) => k), toca = (l, m) => l.some((k) => m.includes(k));
    const iguales = new Map(), ponPolo = (id, n, t) => { if (mal.has(`p-${id}`)) return; if (!iguales.has(t)) { iguales.set(t, [id, n, 0]); pon(`p-${id}`, `${n}: ${t}`); } else { const q = iguales.get(t); q[2] += 1; mal.set(`p-${q[0]}`, `${q[1]} y ${q[2] === 1 ? "otro aparato" : `otros ${q[2]} aparatos`}: ${t}`); mal.set(`p-${id}`, ""); } };
    P.tomas.forEach((t) => {
      const mismos = P.polos.filter((q) => P.ramas.juntos(q.mas, t.mas)), sa = t.lazo ? mismos.map((q) => q.mas) : llega(S.todo, t.mas), sb = t.lazo ? mismos.map((q) => q.menos) : llega(S.todo, t.menos), a = llega(R.todo, t.mas), b = llega(R.todo, t.menos), n = t.q.nombre, polo = t.ca ? ["la fase", "el neutro"] : ["el positivo", "el negativo"], mayor = (x) => x[0].toUpperCase() + x.slice(1), bobina = ["rele", "contactor"].includes(t.q.tipo) ? "la bobina " : "", ca = clave(t.mas) === "L", [pa, pb] = [toca(a, sa), toca(b, sb)], [xa, xb] = [toca(a, sb), toca(b, sa)];
      if (!sa.length || !sb.length) return;
      if (pa && xb) ponPolo(t.q.id, n, `${bobina}recibe ${polo[0]} en sus dos bornes. Falta ${polo[1]}.`); else if (pb && xa) ponPolo(t.q.id, n, `${bobina}recibe ${polo[1]} en sus dos bornes. Falta ${polo[0]}.`);
      else if (!t.libre && (xa || xb)) ponPolo(t.q.id, n, ca ? (xa && xb ? "fase y neutro cambiados. La fase va en L y el neutro en N." : xb ? "la fase llegó al borne N." : "el neutro llegó al borne L.") : xa && xb ? "la polaridad quedó invertida." : xb ? `${polo[0]} llegó a su borne negativo.` : `${polo[1]} llegó a su borne positivo.`);
      if (ca && P.tierras.some((k) => R.todo.juntos(k, t.menos) || R.todo.juntos(k, t.mas))) pon(`t-${t.q.id}`, `${n}: la corriente vuelve por la tierra de protección. El neutro sale de N, no de PE.`); else if (t.pe && P.polos.some((q) => clave(q.mas) === "L" && [q.mas, q.menos].some((k) => R.todo.juntos(k, t.pe)))) pon(`t-${t.q.id}`, `${n}: su carcasa quedó en ${P.polos.some((q) => clave(q.mas) === "L" && R.todo.juntos(q.mas, t.pe)) ? "la fase" : "el neutro"}. El borne PE va a la tierra de protección.`);
    });
    P.eq.filter((q) => q.tipo === "panel").forEach((q) => { const m = P.polos.find((x) => x.q.tipo === "bateria" && R.todo.juntos(x.mas, `${q.id}.-`) && !S.todo.juntos(x.mas, `${q.id}.-`)); if (m) pon(`v-${q.id}`, `${q.nombre}: su negativo quedó en el positivo de la batería, en serie con ella. Va a PV− del controlador.`); });

    // 4. Qué deja de recibir cada aparato cuando una protección, un tramo o un contacto abre
    const ajenos = (t) => P.polos.filter((m) => m.q !== t.q), vive = (u, t) => { const l = ajenos(t), da = (k, b) => l.some((m) => u.juntos(m[k], b)); return t.lazo ? da("mas", t.mas) : (da("mas", t.mas) && da("menos", t.menos)) || Boolean(t.libre || t.q.tipo === "rele") && da("mas", t.menos) && da("menos", t.mas); }, fase = (u, t) => P.polos.some((m) => m.q !== t.q && clave(m.mas) === "L" && (u.juntos(m.mas, t.mas) || u.juntos(m.mas, t.menos)));
    const deCorte = new Set(P.cortes.flatMap((c) => c.pares.flat())), libres = P.bornes.filter((b) => !deCorte.has(b));
    P.cortes.forEach((c) => {
      const sS = S.sin.get(c), sR = R.sin.get(c); if (!w.some((x) => x.some((b) => c.pares.some((q) => q.includes(b))))) return;
      if (c.pares.some(([a, b]) => R.nada.juntos(a, b))) { pon(`c-${c.nombre}`, `Un cable puentea ${c.nombre}: sus dos lados quedaron unidos por fuera.`); return; } if (c.clase === "cadena" || (c.q.tipo === "barrera" && mal.has("aparte"))) return;
      if (c.clase !== "mando") {
        // En la solución, dos bornes unidos solo a través de este aparato no pueden seguir unidos cuando abre
        const vistos = new Map(), dice = (t) => (c.clase === "prot" ? `${t.q.nombre}: se salta ${c.nombre}, que así no lo protege.` : `${t.q.nombre}: se conecta sin pasar por ${c.nombre}.`), polos = P.polos.flatMap((m) => [m.mas, m.menos]).filter((m) => P.bornes.some((b) => S.todo.juntos(m, b) && !sS.juntos(m, b)));
        const t0 = P.tomas.find((t) => t.q !== c.q && t.q.tipo !== "resistencia" && polos.some((m) => m.slice(0, m.indexOf(".")) !== t.q.id && [t.mas, t.menos].some((b) => sR.juntos(m, b) && !sS.juntos(m, b)))); if (t0) { pon(`c-${c.nombre}`, dice(t0)); return; }
        const fuentes = new Set([...P.polos.flatMap((m) => [m.mas, m.menos]), ...P.tierras]); libres.forEach((b) => { const r = `${sR.raiz(b)} ${S.todo.raiz(b)}`; if (!vistos.has(r)) vistos.set(r, []); vistos.get(r).push(b); });
        for (const l of vistos.values()) { const ancla = l.filter((b) => fuentes.has(b)), hay = ancla.length || P.bornes.some((b) => fuentes.has(b) && S.todo.juntos(b, l[0])), a = hay ? ancla[0] : l[0], b = a && l.find((x) => !sS.juntos(x, a)); if (!b) continue; const l2 = [b, a, ...l].map(eqDe), q = l2.find((x) => !["barra", "resistencia", "plc"].includes(x.tipo) && !POLOS[x.tipo]) || l2[0]; pon(`c-${c.nombre}`, dice({ q })); return; }
        return;
      }
      // Un contacto de mando en continua puede ir en cualquiera de los dos polos; en alterna corta la fase
      P.tomas.forEach((t) => {
        if (t.q.tipo === "resistencia" || mal.has(`p-${t.q.id}`)) return; const k = `c-${c.nombre}-${t.q.id}`;
        if (fase(S.todo, t) && !fase(sS, t) && fase(sR, t)) pon(k, `${t.q.nombre}: sigue con fase aunque ${c.nombre} abra.`); else if (!fase(S.todo, t) && vive(S.todo, t) && !vive(sS, t) && vive(sR, t)) pon(k, `${t.q.nombre}: sigue con energía aunque ${c.nombre} abra.`);
        else if (vive(sS, t) && vive(R.todo, t) && !vive(sR, t)) pon(k, `${t.q.nombre}: quedó después de ${c.nombre} y se apaga con él.`);
      });
    });
    // Cada cadena de paneles llega al controlador por su propio fusible
    const caja = P.cortes.filter((c) => c.clase === "cadena"); if (caja.length) { const meta = P.eq.filter((q) => q.tipo === "mppt").map((q) => `${q.id}.P+`), de = new Map(); P.eq.filter((q) => q.tipo === "panel" && meta.some((m) => R.todo.juntos(m, `${q.id}.+`))).forEach((q) => { const f = caja.find((c) => meta.every((m) => !R.sin.get(c).juntos(m, `${q.id}.+`))); if (!f) pon("cadena", `${q.nombre}: su cadena llega al controlador sin un fusible propio en «${caja[0].q.nombre}».`); else if (de.has(f)) pon("cadena", `${de.get(f).nombre} y ${q.nombre}: sus cadenas comparten ${f.nombre}. Cada una lleva el suyo.`); else de.set(f, q); }); }
    return [...mal].filter(([, t]) => t).map(([k, t]) => ({ k: `cab-${k}`, t }));
  }

  const mandosDe = (caso, resueltos) => ({ ...Object.fromEntries((caso.mandos || []).map((q) => [q.id, q.v])), ...(resueltos ? caso.solm : {}) });
  const cablesDe = (caso) => caso.sol.split(",").map((t) => t.trim().split(/\s+/)).filter((p) => p.length === 2);
  // Puesta en marcha: cada prueba parte de cero, con los mandos en la posición que pide
  // medio se revisa antes de cambiar los mandos por los de luego. Con rapido, se detiene en la primera que falla
  function probar(caso, cables, mandos, rapido) {
    let previas = true; const faltas = new Map(revisarCableado(caso, cables).map(({ k, t }) => [k, t]));
    if (rapido && faltas.size) return { pruebas: caso.pruebas.map((p) => ({ t: p.t, ok: false, d: "" })), faltas, completo: false };
    const pruebas = caso.pruebas.map((p) => {
      if ((p.tras || rapido) && !previas) return { t: p.t, ok: false, d: "" }; // las largas esperan a que lo básico funcione
      const s = new Sim(caso, cables, { ...mandos, ...p.m }), dt = p.dt || 0.05;
      let medio = true; if (p.luego) { s.correr(p.seg || 1, dt); if (p.medio) medio = Boolean(p.medio(s)); Object.assign(s.m, p.luego); s.correr(p.seg2 || 1, dt); } else s.correr(p.seg || 1, dt);
      s.faltas.forEach((t, k) => faltas.set(k, t)); let ok = false; try { ok = medio && Boolean(p.ok(s)); } catch (e) { ok = false; }
      previas = previas && ok; return { t: p.t, ok, d: p.d ? p.d(s) : "" };
    });
    return { pruebas, faltas, completo: pruebas.every((p) => p.ok) && !faltas.size };
  }

  return { T, armar, Sim, probar, revisarCableado, mandosDe, cablesDe, RHO, num, clamp };
})();
if (typeof module !== "undefined") module.exports = EquiposGuia;
