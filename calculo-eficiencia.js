/* Eficiencia energética en edificios según el RIC N°14. Solo cálculo, sin página.
   Superficies en m², potencias en W, energía en kWh al año, caídas en %. Las horas y ausencias son supuestos editables. */
const CalculoEficiencia = (() => {
  "use strict";

  const DESTINOS = { residencial: "Edificio de viviendas", oficina: "Oficinas", hospital: "Recinto hospitalario", otro: "Comercio, educación u otro" };
  const MAX_ALIMENTADOR = 2, MAX_DERIVACION = 3; // 5.1.1 y 5.1.2

  // 5.2.1: el total y seis usos, cada uno con su medidor
  const USOS = { clima: ["Climatización y agua caliente", "5.2.1.2"], interior: ["Iluminación interior", "5.2.1.3"], exterior: ["Iluminación exterior", "5.2.1.4"], enchufes: ["Enchufes", "5.2.1.5"], sanitario: ["Agua potable y alcantarillado", "5.2.1.6"], ascensores: ["Ascensores", "5.2.1.7"] };

  /* [nombre, uso, m² por zona, % mínimo de reducción, horas al día, % del tiempo en que actúa el control, control, punto]
     La ausencia y las horas son valores de partida, no de norma. */
  const ZONAS = {
    comun: ["Área común interior", "interior", 200, 0, 12, 50, "Sensor de presencia: baja la luz tras 20 minutos sin actividad", "RIC N°14, 5.3.2.7"],
    recinto: ["Otro recinto interior", "interior", 200, 0, 10, 20, "Sensor opcional, con encendido manual en el acceso", "RIC N°14, 5.3.2.1"],
    estacionamiento: ["Estacionamiento", "interior", 350, 30, 24, 60, "Baja 30 % o más tras 20 minutos sin actividad", "RIC N°14, 5.3.3.2"],
    fachada: ["Fachada o paisaje", "exterior", 0, 100, 12, 50, "Fotocelda, y apagado desde medianoche o el cierre hasta las 6 o la apertura", "RIC N°14, 5.3.4.2 y 5.3.4.3"],
    exterior: ["Otra luz exterior o señalización", "exterior", 0, 30, 12, 50, "Fotocelda, y baja 30 % o más de noche o tras 15 minutos sin actividad", "RIC N°14, 5.3.4.2 y 5.3.4.4"],
  };
  const LUGARES = { cerrado: ["Recinto cerrado", 20], paso: ["Circulación", 42], humedo: ["Recinto húmedo", 44] }; // 5.3.2.3

  // [id, texto, punto, cuándo]
  const ITEMS = [
    ["planos", "Planos as built entregados dentro de 30 días, con el unilineal y las áreas que sirve cada medidor", "RIC N°14, 5.2.4.1"],
    ["manuales", "Manuales de usuario, operación y mantenimiento, con un servicio técnico de contacto", "RIC N°14, 5.2.4.2 y 5.2.4.3"],
    ["claves", "Llaves de los tableros y claves de operador, administrador y programador", "RIC N°14, 5.2.4.2"],
    ["manual", "Encendido manual en el acceso de cada recinto con sensor, a la vista de lo que controla", "RIC N°14, 5.3.2.1 y 5.3.2.4", "sensor"],
    ["ensayo", "Sensores y controles con ensayo de la SEC o según IEC 60669-2-1", "RIC N°14, 5.3.2.6", "sensor"],
    ["reloj", "Temporizadores que guardan hora y programa 10 horas sin suministro", "RIC N°14, 5.3.4.5", "reloj"],
    ["horario", "Horarios de semana, fin de semana y feriados programados y entregados por escrito", "RIC N°14, 5.9.2.2", "reloj"],
    ["motores", "Motores eficientes, elegidos según la IEC TS 60034-31", "RIC N°14, 5.5", "motores"],
    ["ashrae", "Diseño según ANSI/ASHRAE/IES 90.1", "RIC N°14, 5.4", "hospital"],
    ["electro", "Estacionamientos subterráneos con punto de carga: 100 % si es preparado y 50 % si es semipreparado", "RIC N°14, 5.6, y RIC N°15, 14.2.1", "electro"],
  ];
  const NUEVO = { destino: "", nuevo: "si", area: "", pisos: "", comunes: "", deptos: "", electro: false, usos: {}, mide: {}, minutos: 15, meses: 12, tarifa: "", zonas: [], items: {}, motores: "" };

  const num = (v) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; }, puesto = (v) => String(v ?? "").trim() !== "";

  /* Alcance, sección 2. estado: "si" | "no" | "falta"; partes: qué queda dentro y fuera */
  function alcance(e) {
    const S = num(e.area), chico = e.destino === "residencial" || e.destino === "oficina", partes = [];
    if (e.nuevo === "no") partes.push(["En un edificio existente rige para los equipos que se instalen ahora.", "RIC N°14, 2.2"]);
    if (chico && !(S > 0)) return { estado: "falta", partes, motivo: ["Ingresa la superficie construida para saber si aplica.", "RIC N°14, 2.3.1"] };
    if (chico && S < 2500) return { estado: "no", partes: [], motivo: [`${DESTINOS[e.destino]} con menos de 2.500 m² construidos: no es obligatorio.`, "RIC N°14, 2.3.1"] };
    let comunes = true;
    if (e.destino === "residencial") {
      if (puesto(e.pisos) && num(e.pisos) < 5) { comunes = false; partes.push(["Las áreas comunes quedan fuera: el edificio tiene menos de 5 pisos.", "RIC N°14, 2.3.3"]); }
      else if (puesto(e.comunes) && num(e.comunes) < 1000) { comunes = false; partes.push(["Las áreas comunes quedan fuera: suman menos de 1.000 m².", "RIC N°14, 2.3.3"]); }
      else if (!puesto(e.pisos) || !puesto(e.comunes)) partes.push(["Ingresa los pisos y los m² de áreas comunes: bajo 5 pisos o 1.000 m² quedan fuera.", "RIC N°14, 2.3.3"]);
      if (puesto(e.deptos) && num(e.deptos) < 300) partes.push(["Los departamentos de menos de 300 m² quedan fuera.", "RIC N°14, 2.3.2"]);
      partes.push(["Los consumos se miden por separado en servicios comunes y en cada unidad.", "RIC N°14, 5.2.2"]);
    }
    return { estado: "si", comunes, partes, motivo: [e.nuevo === "no" ? "El pliego rige para los equipos nuevos." : "El pliego es obligatorio para este edificio.", e.nuevo === "no" ? "RIC N°14, 2.2" : "RIC N°14, 2.1"] };
  }

  /* Caída de tensión: 2 % en alimentadores y 3 % en derivaciones. A = CalculoAlimentadores.
     Cuando no cumple, propone la menor sección que sí lo hace. */
  function caidas(tramos, A) {
    return (tramos || []).map(({ t, f, r }) => {
      const alim = t.tipo === "alimentador" || t.tipo === "sub", max = alim ? MAX_ALIMENTADOR : MAX_DERIVACION, x = { nombre: t.nombre, alim, max, largo: num(f.largo), cable: f.cable, s: r.error ? null : r.s, par: r.par || 1, pct: r.error || r.pct == null ? null : r.pct, error: r.error || "", ok: null, propone: null };
      if (x.pct === null) return x; x.ok = x.pct <= max + 1e-6; if (!x.ok) { const S = A.serie(f.cable).S; for (let k = r.k + 1; k < S.length; k++) { const q = A.caida({ ...t, largo: x.largo, cable: f.cable, k, par: x.par }); if (q.pct <= max + 1e-6) { x.propone = S[k]; x.con = q.pct; break; } } } return x;
    });
  }

  /* Una zona de iluminación: cuántos sensores y cuánta energía. E = P·h·365·(1 − a·r) */
  function zona(z, interior) {
    const T = ZONAS[z.tipo] || ZONAS.recinto, S = num(z.area), P = num(z.w), h = Math.min(24, puesto(z.horas) ? num(z.horas) : T[4]), a = Math.min(100, puesto(z.ausencia) ? num(z.ausencia) : T[5]) / 100, usa = z.tipo !== "recinto" || Boolean(z.sensor), r = usa ? Math.min(100, puesto(z.baja) ? num(z.baja) : T[3] || 100) / 100 : 0;
    const base = (P * h * 365) / 1000, avisos = [], minimo = usa && T[2] ? Math.max(1, Math.ceil(S / T[2] - 1e-9)) : 0, sensores = usa && T[2] ? Math.max(0, Math.round(puesto(z.sensores) ? num(z.sensores) : minimo)) : 0, cada = sensores ? S / sensores : 0;
    if (usa && T[3] && r * 100 < T[3] - 1e-9) avisos.push([z.tipo === "fachada" ? "la luz de fachada o paisaje debe apagarse de noche, salvo la de seguridad" : `la reducción debe ser de ${T[3]} % o más`, T[7]]);
    if (usa && z.tipo === "comun" && !(r > 0)) avisos.push(["el control debe bajar la luz sin actividad", T[7]]);
    const obliga = z.tipo === "estacionamiento" || interior <= 1000; if (minimo && S > 0 && sensores < minimo && obliga) avisos.push([`cada sensor cubre ${Math.round(cada) || Math.round(S)} m² y el máximo es ${T[2]} m²`, z.tipo === "estacionamiento" ? "RIC N°14, 5.3.3.2" : "RIC N°14, 5.3.2.2"]);
    return { ...z, T, S, P, h, a, r, usa, base, con: base * (1 - a * r), ahorro: base * a * r, sensores, minimo, cada, obliga, ip: T[2] ? (LUGARES[z.lugar] || LUGARES.paso)[1] : null, avisos };
  }

  function evaluar(e, d = {}, A = null) {
    const al = alcance(e), hay = (k) => (k in e.usos ? e.usos[k] : Boolean((d.usos || {})[k]) || e.zonas.some((z) => (ZONAS[z.tipo] || ZONAS.recinto)[1] === k)), avisos = [], falta = [];
    const nombre = (z) => z.nombre || (ZONAS[z.tipo] || ZONAS.recinto)[0], interior = e.zonas.filter((z) => z.tipo === "comun" || (z.tipo === "recinto" && z.sensor)).reduce((s, z) => s + num(z.area), 0);
    // Si las áreas comunes están exceptuadas, esas zonas se calculan pero no se exigen
    const zonas = e.zonas.map((z) => { const q = zona(z, interior), exime = z.tipo === "comun" && al.comunes === false; return { ...q, exime, avisos: exime ? [] : q.avisos, nombre: nombre(z) }; });
    const usos = [["total", "Energía total", "5.2.1.1", true], ...Object.entries(USOS).map(([k, [n, p]]) => [k, n, p, hay(k)])].map(([id, n, punto, existe]) => ({ id, nombre: n, punto, existe, mide: Boolean(e.mide[id]), kw: id === "total" ? d.kw || 0 : (d.potencias || {})[id] || 0 })), activos = usos.filter((q) => q.existe), sin = activos.filter((q) => !q.mide);
    const caida = caidas(d.tramos, A), malas = caida.filter((q) => q.ok === false || q.error), sinLargo = caida.filter((q) => q.pct === null && !q.error);
    malas.forEach((q) => avisos.push([q.error ? `${q.nombre}: ${q.error}` : `${q.nombre}: cae ${String(q.pct.toFixed(1)).replace(".", ",")} % y el máximo es ${q.max} %.`, q.alim ? "RIC N°14, 5.1.1" : "RIC N°14, 5.1.2"]));
    zonas.forEach((z) => z.avisos.forEach(([t, p]) => avisos.push([`${z.nombre}: ${t}.`, p])));
    const lee = num(e.minutos), guarda = num(e.meses); if (!(lee > 0) || lee > 15) avisos.push(["El registro debe ser cada 15 minutos o menos.", "RIC N°14, 5.2.3"]); if (guarda < 12) avisos.push(["Los registros se guardan 12 meses o más.", "RIC N°14, 5.2.3"]);
    if (!e.destino) falta.push(["Elige el destino del edificio.", "RIC N°14, sección 2"]); if (!caida.length || sinLargo.length) falta.push([caida.length ? `Falta el largo de ${sinLargo.length} ${sinLargo.length === 1 ? "tramo" : "tramos"} en Alimentadores.` : "Falta el cálculo de alimentadores.", "RIC N°14, 5.1"]);
    if (sin.length) falta.push([`${sin.length} ${sin.length === 1 ? "consumo no tiene" : "consumos no tienen"} medidor propio: ${sin.map((q) => q.nombre.toLowerCase()).join(", ")}.`, "RIC N°14, 5.2.1"]);
    if (!zonas.length && (hay("interior") || hay("exterior"))) falta.push(["Agrega las zonas de iluminación.", "RIC N°14, 5.3"]);
    const lampara = zonas.filter((z) => !(z.P > 0) || (z.T[2] && z.usa && !(z.S > 0))); if (lampara.length) falta.push([`Falta la potencia o la superficie en: ${lampara.map((z) => z.nombre).join(", ")}.`, "RIC N°14, 5.3.1"]);
    const sensores = zonas.reduce((s, z) => s + z.sensores, 0), reloj = zonas.some((z) => z.T[1] === "exterior"), motores = e.motores === "" ? Boolean(d.motores) : Boolean(e.motores), si = { sensor: sensores > 0, reloj, motores, hospital: e.destino === "hospital", electro: Boolean(e.electro) }, items = ITEMS.filter((q) => !q[3] || si[q[3]]).map(([id, t, punto]) => ({ id, t, punto, listo: Boolean(e.items[id]) }));
    const pend = items.filter((q) => !q.listo); if (pend.length) falta.push([`${pend.length} ${pend.length === 1 ? "requisito" : "requisitos"} por confirmar.`, "RIC N°14, sección 5"]);
    const base = zonas.reduce((s, z) => s + z.base, 0), con = zonas.reduce((s, z) => s + z.con, 0), tarifa = num(e.tarifa), geometrias = new Set(zonas.filter((z) => z.sensores).map((z) => `${z.tipo}|${z.lugar || "paso"}`)).size;
    return { al, usos, activos, caida, zonas, interior, items, avisos, falta, sensores, prueba: { todos: sensores <= 7, minimo: sensores <= 7 ? sensores : geometrias }, base, con, ahorro: base - con, pct: base ? ((base - con) / base) * 100 : 0, pesos: (base - con) * tarifa, lecturas: lee > 0 ? (365 * 1440) / lee : 0, reloj, motores };
  }

  return { DESTINOS, USOS, ZONAS, LUGARES, ITEMS, NUEVO, MAX_ALIMENTADOR, MAX_DERIVACION, alcance, caidas, zona, evaluar, num };
})();
if (typeof module !== "undefined") module.exports = CalculoEficiencia;
