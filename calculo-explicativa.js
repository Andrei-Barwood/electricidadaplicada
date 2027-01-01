/* Memoria explicativa del RIC N°18, 6.2: distancias de seguridad, especificaciones técnicas y cubicación, a partir de lo ya calculado. Sin página. */
const CalculoExplicativa = (() => {
  "use strict";

  const NODO = typeof module !== "undefined", A = NODO ? require("./calculo-alimentadores.js") : CalculoAlimentadores;
  const unir = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`);
  const num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec }), puesto = (v) => v !== "" && v !== undefined && v !== null;

  /* [clave, qué se mide, mínimo, máximo, punto, grupo]. Los grupos opcionales se revisan solo si existen en la obra */
  const GRUPOS = { base: "En toda obra", sala: "Sala eléctrica o tableros con partes accesibles", bano: "Baño con tina o ducha", gas: "Cañerías de gas o ductos calientes cerca", bajo: "Canalización subterránea", aerea: "Línea aérea a la intemperie", bandeja: "Bandejas portaconductores", mt: "Subestación" };
  const DISTANCIAS = [
    ["cmdBajo", "Piso al dispositivo más bajo del tablero", 0.45, null, "RIC N°02, 6.1.22", "base"], ["cmdAlto", "Piso al dispositivo más alto del tablero", null, 2, "RIC N°02, 6.1.22", "base"], ["interruptor", "Piso a los interruptores", 0.8, 1.4, "RIC N°10, 5.1.2.4", "base"],
    ["frente", "Espacio libre frente a partes energizadas", 1.5, null, "RIC N°02, 5.4.3", "sala"], ["acceso", "Ancho del acceso al espacio de trabajo", 0.8, null, "RIC N°02, 5.4.4", "sala"], ["accesoAlto", "Alto del acceso al espacio de trabajo", 2.2, null, "RIC N°02, 5.4.4", "sala"], ["sobre", "Altura libre sobre el espacio de trabajo", 1, null, "RIC N°02, 5.4.5", "sala"],
    ["tina", "Borde de la tina o ducha al enchufe más cercano", 0.6, null, "RIC N°11, 6.4.1.3", "bano"],
    ["gasA", "Canalización o enchufe a cañería de gas", 0.6, null, "RIC N°04, 5.47", "gas"], ["calor", "Canalización a ducto de calefacción o escape", 0.15, null, "RIC N°04, 5.46", "gas"],
    ["zanja", "Profundidad del ducto en zona peatonal", 0.45, null, "RIC N°04, 7.9.7.2", "bajo"], ["zanjaAuto", "Profundidad del ducto bajo paso de vehículos", 0.8, null, "RIC N°04, 7.9.7.2", "bajo"], ["cruce", "Cruce con agua, gas o alcantarillado", 0.5, null, "RIC N°04, 7.9.9.1", "bajo"],
    ["altura", "Suelo al conductor más bajo", 4, null, "RIC N°04, 7.3.5", "aerea"],
    ["bandejaPiso", "Piso al borde inferior de la bandeja", 2, null, "RIC N°04, 7.10.18", "bandeja"], ["bandejaCielo", "Borde superior de la bandeja al cielo", 0.3, null, "RIC N°04, 7.10.18", "bandeja"],
    ["cierre", "Altura del cierre de protección", 2, null, "RIC N°13, 7.2.6", "mt"], ["cierreEquipo", "Cierre a la proyección del equipo", 1.5, null, "RIC N°13, 7.2.6", "mt"],
  ];
  const TABLEROS = { interior: ["Interior", "IP 41"], techo: ["Exterior bajo techo", "IP 44"], intemperie: ["Exterior a la intemperie", "IP 54"] }; // RIC N°02, 6.1.21

  const NUEVO = { comuna: "", lat: "", lon: "", superficie: "", finalidad: null, funcionamiento: null, criterios: null, grupos: {}, dist: {}, noAplica: {}, tablero: "interior", material: "metálico", merma: 10, tierraLargo: "", tierraLugar: "", laminas: "", recinto: "", marcas: {}, cant: {}, extras: [], gen: {} };

  function distancias(e, d = {}) {
    const l = DISTANCIAS.filter(([, , , , , g]) => g === "base" || e.grupos[g] || (g === "mt" && d.mt)).map(([k, t, min, max, punto, g]) => {
      const v = puesto(e.dist[k]) ? +e.dist[k] : null, na = Boolean(e.noAplica[k]), ok = v === null ? null : (min === null || v >= min - 1e-9) && (max === null || v <= max + 1e-9);
      return { k, t, min, max, punto, g, v, na, estado: na ? "na" : v === null ? "pend" : ok ? "ok" : "no", exige: min !== null && max !== null ? `Entre ${num(min, 2)} y ${num(max, 2)} m` : min !== null ? `${num(min, 2)} m o más` : `${num(max, 2)} m o menos` };
    });
    if (d.barras && d.barras.n > 1) { const v = +d.barras.s, min = 2 * d.barras.L; l.push({ k: "barras", t: "Separación entre barras de tierra", min, max: null, punto: "RIC N°06, 8.3.2", g: "tierra", v, fija: true, na: false, estado: v >= min - 1e-9 ? "ok" : "no", exige: `${num(min, 2)} m o más, el doble de su largo` }); }
    return l;
  }

  /* ---------- Cubicación ---------- */

  const COLOR = { L1: "azul", L2: "negro", L3: "rojo", N: "blanco", PE: "verde o verde-amarillo" }; // RIC N°04
  const MULTI = ["A2", "B2", "D2", "E"], LUGAR = { A1: "embutido", A2: "embutido", B1: "a la vista", B2: "a la vista", D1: "enterrado" };
  /* d: { tri, tramos: [{ t, f, r }], curva: (id) => letra, poder: (id) => kA, difs: [{ polos, In, sens, S }], centros: [{ luces, wluz, enchufes }], tierra: { barras | malla, seccion }, tableros, solar, eolica } */
  function cubicacion(e, d) {
    const m = new Map(), k = 1 + (+e.merma || 0) / 100, faltan = [], nombreS = (c, s) => A.nombreSeccion(c, s, true);
    const suma = (grupo, item, unidad, cant) => { if (!(cant > 0)) return; const q = `${grupo}|${item}`; if (!m.has(q)) m.set(q, { clave: q, grupo, item, unidad, calc: 0 }); m.get(q).calc += cant; };
    d.tramos.forEach(({ t, f, r }) => {
      const L = +f.largo || 0, c = A.CABLES[f.cable].nombre, tres = Boolean(t.tres), troncal = t.tipo === "alimentador" || t.tipo === "sub", In = t.in || 0;
      if (!L) faltan.push(t.nombre); else {
        const par = r.par || 1, n = tres ? 3 : 1, igual = r.pe === r.s && (!r.neutro || r.neutro === r.s);
        if (MULTI.includes(f.metodo) && igual) suma("Conductores", `Cable multiconductor ${c}, ${n + (r.neutro ? 1 : 0) + 1} × ${nombreS(f.cable, r.s)}`, "m", L * k * par);
        else { (tres ? ["L1", "L2", "L3"] : [d.tri && COLOR[t.fase] ? t.fase : "L1"]).forEach((x) => suma("Conductores", `${c} de ${nombreS(f.cable, r.s)}, ${COLOR[x]}`, "m", L * k * par)); if (r.neutro) suma("Conductores", `${c} de ${nombreS(f.cable, r.neutro)}, ${COLOR.N}`, "m", L * k * par); suma("Conductores", `${c} de ${nombreS(f.cable, r.pe)}, ${COLOR.PE}`, "m", L * k * par); }
        if (r.ducto) suma("Canalizaciones", `Ducto de ${r.ducto} mm, ${LUGAR[f.metodo] || "a la vista"}`, "m", L * k * par); else if (["E", "F"].includes(f.metodo)) suma("Canalizaciones", "Bandeja o escalerilla con tapa y soportes", "m", L * k);
      }
      const curva = d.curva(t.id), kA = d.poder(t.id), polos = troncal ? (tres ? 4 : 2) : tres ? 3 : 1;
      if (curva === "M") suma("Protecciones", `Guardamotor tripolar, ajuste a ${num(t.i, 1)} A`, "un", 1); else if (In) suma("Protecciones", `Termomagnético ${polos}P, ${curva === "R" ? "regulable" : `curva ${curva}`}, ${In} A${kA ? `, ${num(kA)} kA` : ""}`, "un", 1);
    });
    d.difs.forEach((q) => suma("Protecciones", `Diferencial ${q.polos}P, ${q.In} A, ${q.sens} mA${q.S ? ", tipo S" : ""}`, "un", 1));
    suma("Tableros", `Gabinete ${e.material}, ${TABLEROS[e.tablero][1]}, IK 07, con puerta y cubierta`, "un", d.tramos.length ? d.tableros || 1 : 0);
    d.centros.forEach((c) => { if (+c.luces) { suma("Artefactos", `Luminaria de ${num(c.wluz || 0, 0)} W`, "un", +c.luces); suma("Artefactos", "Caja de derivación o aparato", "un", +c.luces); } if (+c.enchufes) { suma("Artefactos", "Enchufe 2P+T con alvéolos protegidos", "un", +c.enchufes); suma("Artefactos", "Caja de derivación o aparato", "un", +c.enchufes); } });
    const g = d.tierra; if (g) {
      if (g.barras) { const b = g.barras, n = Math.round(+b.n); suma("Puesta a tierra", `Barra de cobre de ${num(b.d, 0)} mm × ${num(b.L)} m`, "un", n); suma("Puesta a tierra", "Conductor de cobre desnudo de 16 mm², entre barras", "m", (n - 1) * +b.s * k); suma("Puesta a tierra", "Unión por soldadura exotérmica o conector enterrable", "un", n); }
      if (g.malla) { const q = g.malla; suma("Puesta a tierra", `Conductor de cobre desnudo de ${num(q.sec, 0)} mm², malla`, "m", ((q.nx + 1) * q.b + (q.ny + 1) * q.a) * k); suma("Puesta a tierra", "Unión por soldadura exotérmica o conector enterrable", "un", (q.nx + 1) * (q.ny + 1) + (+q.nb || 0)); if (+q.nb) suma("Puesta a tierra", `Barra de cobre de 16 mm × ${num(q.Lb)} m`, "un", +q.nb); }
      suma("Puesta a tierra", "Camarilla de registro de 160 mm o más", "un", 1); if (+e.tierraLargo) suma("Puesta a tierra", `Conductor de puesta a tierra de ${g.texto}`, "m", +e.tierraLargo * k); else faltan.push("conductor de puesta a tierra");
    }
    [["Emergencia", d.emergencia], ["Recintos médicos", d.medicos], ["Ascensores", d.ascensores], ["Piscina", d.piscinas], ["Recarga de vehículos", d.recarga], ["Generación solar", d.solar], ["Generación eólica", d.eolica], ["Eficiencia energética", d.eficiencia]].forEach(([n, l]) => (l || []).forEach(([item, u, c]) => suma(n, item, u, u === "m" ? c * k : c)));
    const filas = [...m.values()].map((q) => { const calc = q.unidad === "m" ? Math.ceil(q.calc - 1e-9) : Math.round(q.calc), propia = puesto(e.cant[q.clave]); return { ...q, calc, cant: propia ? +e.cant[q.clave] : calc, propia }; }), orden = ["Conductores", "Canalizaciones", "Protecciones", "Tableros", "Artefactos", "Puesta a tierra", "Emergencia", "Recintos médicos", "Ascensores", "Piscina", "Recarga de vehículos", "Generación solar", "Generación eólica", "Eficiencia energética", "Otros"];
    e.extras.filter((x) => x.item && +x.cant > 0).forEach((x) => filas.push({ clave: x.id, grupo: "Otros", item: x.item, unidad: x.unidad || "un", calc: +x.cant, cant: +x.cant, extra: true }));
    return { filas: filas.filter((q) => q.cant > 0 || q.propia).sort((a, b) => orden.indexOf(a.grupo) - orden.indexOf(b.grupo) || a.item.localeCompare(b.item, "es", { numeric: true })), faltan };
  }

  /* ---------- Especificaciones técnicas ---------- */

  const CONDUCTOR = { H07V: "Cobre flexible, aislación de PVC, 450/750 V, 70 °C. UNE-EN 50525-2-31", H07Z1: "Cobre flexible, aislación termoplástica libre de halógenos, 450/750 V, 70 °C. UNE-EN 50525-3-31", RVK: "Cobre flexible, aislación XLPE y cubierta de PVC, 0,6/1 kV, 90 °C. UNE 21123-2", THHN: "Cobre, aislación de PVC con cubierta de nylon, 600 V, 90 °C en ambiente seco. UL 83", RZ1K: "Cobre flexible, aislación XLPE y cubierta libre de halógenos, 0,6/1 kV, 90 °C. UNE 21123-4" };
  // Espacios del tablero: un módulo por polo, y 25 % de reserva (RIC N°02, 6.1.16.3)
  const modulos = (polos) => Math.ceil(1.25 * polos);
  function especificaciones(e, d) {
    const l = [], marca = (k, t) => (e.marcas[k] ? `${t} Referencia: ${e.marcas[k]}.` : t), pon = (k, nombre, texto, norma) => l.push({ k, nombre, texto: marca(k, texto), norma }), usados = new Map();
    d.tramos.forEach(({ f, r }) => { const s = usados.get(f.cable) || new Set(); [r.s, r.neutro, r.pe].filter(Boolean).forEach((x) => s.add(x)); usados.set(f.cable, s); });
    usados.forEach((s, c) => pon(`cable-${c}`, `Conductor ${A.CABLES[c].nombre}`, `${CONDUCTOR[c]}. Secciones: ${[...s].sort((a, b) => A.serie(c).S.indexOf(a) - A.serie(c).S.indexOf(b)).map((x) => A.nombreSeccion(c, x)).join("; ")}.`, "RIC N°04, sección 5"));
    if (usados.size) pon("color", "Código de colores", "Fase 1 azul, fase 2 negro, fase 3 rojo, neutro blanco y tierra de protección verde o verde-amarillo.", "RIC N°04");
    const du = [...new Set(d.tramos.filter((q) => q.r.ducto).map((q) => q.r.ducto))].sort((a, b) => a - b); if (du.length) pon("ducto", "Canalizaciones", `Ductos de ${unir(du)} mm de diámetro nominal, ${[...new Set(d.tramos.filter((q) => q.r.ducto).map((q) => (LUGAR[q.f.metodo] === "a la vista" ? "a la vista" : LUGAR[q.f.metodo] === "enterrado" ? "enterrados" : "embutidos")))].join(" y ")}, con cajas de derivación accesibles.`, "RIC N°04, tablas 4.17 a 4.19");
    if (d.tramos.length) {
      pon("tm", "Interruptores termomagnéticos", `Según cuadro de cargas, con poder de corte de ${unir([...new Set(d.tramos.map((q) => d.poder(q.t.id)).filter(Boolean))].sort((a, b) => a - b).map((x) => num(x))) || "6"} kA. El general de cada tablero es de corte omnipolar.`, "RIC N°02, 6.5.3 y 6.6.2; IEC 60898-1");
      if (d.difs.length) pon("id", "Protectores diferenciales", `Sensibilidad de ${[...new Set(d.difs.map((q) => q.sens))].sort((a, b) => a - b).join(" y ")} mA, hasta tres circuitos por aparato.`, "RIC N°10, 5.1.3; IEC 61008-1");
      const polos = d.tramos.reduce((s, q) => s + (q.t.tipo === "alimentador" || q.t.tipo === "sub" ? (q.t.tres ? 4 : 2) : q.t.tres ? 3 : 1), 0) + d.difs.reduce((s, q) => s + q.polos, 0); pon("tablero", "Tableros", `${TABLEROS[e.tablero][0]}. Gabinete ${e.material} ${TABLEROS[e.tablero][1]} e IK 07, con puerta exterior y cubierta cubre equipos. Capacidad de ${modulos(polos)} módulos ${(d.tableros || 1) > 1 ? "en total" : ""}, con 25 % de reserva para ampliación.`.replace(" ,", ","), "RIC N°02, 6.1.3, 6.1.16.3 y 6.1.21");
    }
    if (d.centros.some((c) => +c.enchufes || +c.luces)) pon("aparatos", "Enchufes, interruptores y luminarias", "Enchufes con alvéolos protegidos y contacto de tierra. Interruptores entre 0,80 y 1,40 m del piso, con efecto visible. Luminarias con sus partes metálicas a tierra.", "RIC N°10, 5.1.2");
    if (d.emergencia) pon("emergencia", "Sistema de emergencia", d.emergenciaTexto, "RIC N°08");
    if (d.solar) pon("solar", "Generación solar", d.solarTexto, "RGR N°02/2024"); if (d.eolica) pon("eolica", "Generación eólica", d.eolicaTexto, "RGR N°03/2020");
    if (d.recarga) pon("recarga", "Recarga de vehículos", d.recargaTexto, "RIC N°15");
    if (d.piscinas) pon("piscinas", "Piscina o fuente", d.piscinasTexto, "RIC N°11");
    if (d.ascensores) pon("ascensores", "Ascensores", d.ascensoresTexto, "RIC N°11");
    if (d.medicos) pon("medicos", "Recintos de uso médico", d.medicosTexto, "RIC N°11");
    if (d.eficiencia) pon("eficiencia", "Eficiencia energética", d.eficienciaTexto, "RIC N°14");
    pon("cert", "Certificación", "Todos los productos sujetos a certificación cuentan con su certificado vigente, que se acompaña al informe de verificación inicial.", "RIC N°18, 6.2.4.1"); return l;
  }

  return { GRUPOS, DISTANCIAS, TABLEROS, NUEVO, COLOR, distancias, cubicacion, especificaciones, modulos, num, puesto };
})();
if (typeof module !== "undefined") module.exports = CalculoExplicativa;
