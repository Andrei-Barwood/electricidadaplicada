/* Recintos de uso médico según el RIC N°11, sección 3. Solo cálculo, sin página.
   Potencias en VA, transformadores en kVA, largos en m, resistencias en ohm. */
const CalculoRecintos = (() => {
  "use strict";

  const A = typeof module !== "undefined" ? require("./calculo-alimentadores.js") : CalculoAlimentadores, P = "RIC N°11", RHO = 0.0178; // ohm·mm²/m, cobre a 20 °C
  const num = (v) => { const x = parseFloat(String(v ?? "").replace(",", ".")); return Number.isFinite(x) ? x : 0; }, puesto = (v) => String(v ?? "").trim() !== "", es = (v, d = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: d });

  /* [nombre, grupo, área de paciente, llamado de enfermera (3.9.3.1), nombrado en 3.4.4, equipos típicos [nombre, VA, fuera del IT]]
     Lo que el pliego no nombra lleva un grupo de partida, que se confirma con el equipo clínico. */
  const TIPOS = {
    box: ["Box de atención o examen", 1, "general", true, false, [["Monitor de signos", 150], ["Lámpara de examen", 60], ["Computador", 200]]],
    procedimientos: ["Sala de procedimientos o vacunatorio", 1, "general", true, false, [["Monitor de signos", 150], ["Lámpara de examen", 100], ["Electrocardiógrafo", 100], ["Aspirador", 200]]],
    dental: ["Box dental", 1, "general", true, false, [["Sillón dental", 1000], ["Lámpara de fotocurado", 50], ["Computador", 200]]],
    urgencia: ["Servicio de urgencia", 1, "general", true, true, [["Monitor multiparámetro", 200], ["Desfibrilador", 300], ["Bombas de infusión", 120], ["Aspirador", 250], ["Lámpara de examen", 100]]],
    hospitalizacion: ["Hospitalización", 1, "general", true, false, [["Catre eléctrico", 300], ["Monitor de signos", 150], ["Bomba de infusión", 60]]],
    laboratorio: ["Laboratorio con cámara de cultivo", 1, null, false, true, [["Cámara de cultivo", 800], ["Centrífuga", 700], ["Analizador", 500]]],
    quirofano: ["Pabellón de cirugía", 2, "critica", false, true, [["Máquina de anestesia", 800], ["Monitores", 400], ["Electrobisturí", 1000], ["Lámpara cialítica", 300], ["Bombas de infusión", 180], ["Mesa de operaciones", 500, true]]],
    parto: ["Sala de parto", 2, "critica", true, true, [["Monitor fetal", 150], ["Cuna térmica", 700], ["Lámpara", 200], ["Bombas de infusión", 120], ["Aspirador", 250]]],
    uci: ["Cuidados intensivos", 2, "critica", true, true, [["Ventilador mecánico", 400], ["Monitor multiparámetro", 200], ["Bombas de infusión", 240], ["Catre eléctrico", 300], ["Aspirador", 250]]],
    recuperacion: ["Recuperación", 2, "critica", false, true, [["Monitor multiparámetro", 200], ["Bombas de infusión", 120], ["Aspirador", 250]]],
    neonatos: ["Neonatos", 2, "critica", true, true, [["Incubadora", 500], ["Ventilador neonatal", 200], ["Monitor", 150], ["Bombas de infusión", 180], ["Fototerapia", 150]]],
    dialisis: ["Unidad renal", 2, "critica", false, true, [["Monitor de diálisis", 1500], ["Monitor de signos", 150]]],
    angiografia: ["Angiografía o cateterismo", 2, "critica", false, true, [["Monitores", 500], ["Inyector de contraste", 500], ["Desfibrilador", 300], ["Angiógrafo", 9000, true]]],
    radioscopia: ["Rayos X o radioscopia", 0, null, false, true, [["Equipo de rayos X", 8000, true], ["Consola", 400]]],
    esterilizacion: ["Esterilización", 0, null, false, true, [["Autoclave", 6000, true], ["Selladora", 500]]],
    farmacia: ["Farmacia y refrigeradores de vacunas", 0, null, false, true, [["Refrigeradores de medicamentos", 1200], ["Computador", 200]]],
    apoyo: ["Oficinas, espera y casino", 0, null, false, true, [["Computadores", 1000], ["Impresora", 500]]],
  };
  const CORTE = ["hasta 15 minutos", "hasta 15 segundos", "sin interrupción"], RESPALDO = ["Grupo electrógeno", "Grupo electrógeno con transferencia automática", "UPS en línea y grupo electrógeno"]; // RIC N°08, 7.1
  const KVA = [0.5, 1, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8, 10], TERMICOS = [6, 10, 16, 20, 25, 32, 40, 50, 63], SEQ = [4, 6, 10, 16, 25], MINIMO = { general: 4, critica: 6 }, MAX_L = 25, MAX_R = 0.2;
  const nuevo = (tipo = "box") => ({ nombre: "", tipo, grupo: "", cantidad: 1, camas: TIPOS[tipo][2] ? 1 : "", n: "", k: 1, L: "", L1: "", Le: "", Rc: 60, kva: "", anestesia: false, cargas: TIPOS[tipo][5].map(([n, va, f]) => ({ n, va, fuera: Boolean(f) })) });
  const NUEVO = { recintos: [], items: {} };

  // [id, texto, punto, cuándo]
  const ITEMS = [
    ["separados", "Circuitos exclusivos de enchufes y circuitos exclusivos de iluminación", "3.5.3", () => true],
    ["supervision", "Monitoreo continuo y automático, con alarma visible o audible", "3.4.2.3", () => true],
    ["marca", "Enchufes de emergencia con color propio, número de circuito y nombre del tablero", "3.9.5.4 y 3.9.5.13", () => true],
    ["dosfuentes", "Iluminación de los grupos 1 y 2 desde dos fuentes, una de ellas de emergencia", "3.9.8.1", (l) => l.some((r) => r.g >= 1)],
    ["gases", "20 cm o más entre los aparatos eléctricos y las tomas de gases médicos", "3.9.2.1", (l) => l.some((r) => r.g >= 1)],
    ["llamado", "Llamado de enfermera con aviso en el puesto y sobre la puerta, en cable libre de halógenos", "3.9.3", (l) => l.some((r) => r.llamado)],
    ["vigilante", "Vigilante de aislamiento: aviso bajo 50 kΩ, impedancia interna de 100 kΩ o más, prueba con 25 V CC o menos y 1 mA como máximo", "3.8.3.2 a) a e)", (l) => l.some((r) => r.g === 2)],
    ["panel", "Panel a la vista del personal: luz verde, luz amarilla que no se puede apagar, alarma sonora y botón de prueba", "3.8.3.2 f)", (l) => l.some((r) => r.g === 2)],
    ["temperatura", "Alarma de carga y de temperatura en cada transformador", "3.8.3.3", (l) => l.some((r) => r.g === 2)],
    ["armario", "Transformador según IEC 61558-2-15, con 250 V o menos en el secundario y 0,5 mA de fuga como máximo, en armario con llave", "3.9.1.1 a 3.9.1.5", (l) => l.some((r) => r.g === 2)],
    ["canal", "Canalización exclusiva y rígida, IK08 o más, sin compartirla con circuitos comunes", "3.9.4.1 a 3.9.4.3", (l) => l.some((r) => r.g === 2)],
    ["omnipolar", "Interruptores que cortan todos los conductores, y enchufes que no calzan con los circuitos comunes", "3.9.1.9 y 3.9.5.9", (l) => l.some((r) => r.g === 2)],
    ["pabellon", "Pabellón: tubería metálica, y enchufes de seguridad fuera del área del paciente", "3.9.4.4 y 3.9.5.12", (l) => l.some((r) => r.tipo === "quirofano")],
    ["infantil", "Enchufes con alvéolos protegidos o con tapa donde se atiendan niños", "3.9.5.3", (l) => l.some((r) => r.paciente)],
    ["rayos", "Rayos X y equipos de más de 5 kVA fuera del sistema IT, con doble aislación, conductor de protección o diferencial tipo A o B de 30 mA", "3.9.6.1", (l) => l.some((r) => r.fuera.some((c) => c.va >= 5000))],
    ["explosion", "Anestésicos combustibles: zona peligrosa desde el piso hasta 1,20 m, con equipos y sellos según el RIC N°12", "3.6.4.2 y 3.9.4.5", (l) => l.some((r) => r.anestesia)],
  ];

  const linea = (i, term, largo, previa = 0) => A.dimensionar({ tipo: "sub", i, idis: i, in: term, tres: false, largo, cable: "RZ1K", metodo: "B1", temp: 30, circuitos: 1, neutro: "lineal", fp: 0.95, previa });

  function recinto(z) {
    const T = TIPOS[z.tipo] || TIPOS.box, g = puesto(z.grupo) ? Math.min(2, Math.max(0, Math.round(num(z.grupo)))) : T[1], nombre = String(z.nombre || "").trim() || T[0], cantidad = Math.max(1, Math.round(num(z.cantidad) || 1)), paciente = T[2], camas = paciente ? Math.max(0, Math.round(num(z.camas))) : 0, k = Math.min(1, num(z.k) || 1), avisos = [], falta = [], di = (t, p) => avisos.push([`${nombre}: ${t}`, `${P}, ${p}`]);
    // El equipo va por cama; en recintos sin camas, por recinto
    const veces = paciente ? Math.max(1, camas) : 1, cargas = (z.cargas || []).map((c) => ({ n: String(c.n || "").trim() || "Equipo", va: num(c.va), fuera: Boolean(c.fuera) || num(c.va) >= 5000 })).filter((c) => c.va > 0), dentro = cargas.filter((c) => !c.fuera), fuera = cargas.filter((c) => c.fuera), suma = (l) => l.reduce((s, c) => s + c.va, 0) * veces, va = suma(cargas) * k;
    if (!cargas.length) falta.push([`${nombre}: anota los equipos.`, `${P}, 3.4.5`]); if (paciente && !camas) falta.push([`${nombre}: anota cuántas camas o puestos tiene.`, `${P}, 3.9.5.1`]);
    if (g < T[1]) di(`${T[4] ? "el pliego lo pone" : "se propone"} en el grupo ${T[1]}, y lo dejaste en el ${g}`, "3.4.4");
    const critica = g === 2 || paciente === "critica", min = paciente ? MINIMO[critica ? "critica" : "general"] : 0, porCama = paciente ? Math.max(min, Math.round(num(z.n)) || cargas.length) : 0;
    let it = null, eq = null;
    if (g === 2) {
      // El circuito se carga hasta el 90 % de su protección (RIC N°10, 5.1.4.4), igual que en Cargas
      const S = (suma(dentro) * k) / 1000, n = Math.max(1, Math.ceil(S / KVA[KVA.length - 1] - 1e-9)), pide = S / n, auto = KVA.find((x) => x >= pide - 1e-9), kva = puesto(z.kva) ? num(z.kva) : auto, I = (kva * 1000) / 220, term = TERMICOS.find((x) => x * 0.9 >= I - 1e-9) || null, L = num(z.L), L1 = num(z.L1), prim = linea(I, term, L1), sec = linea(I, term, L, prim.error ? 0 : prim.total || 0);
      it = { S, n, pide, auto, kva, manual: puesto(z.kva), I, term, L, L1, prim, sec }; if (kva < pide - 1e-9) di(`el transformador de ${es(kva, 2)} kVA no alcanza para ${es(pide, 2)} kVA`, "3.9.1.6"); if (kva < 0.5 || kva > 10) di("cada transformador va de 0,5 a 10 kVA", "3.9.1.6"); if (n > 1 && camas > 0 && camas < n) di("sobre un mismo paciente solo puede actuar un transformador: reparte los equipos o baja la carga", "3.9.1.6");
      if (!L) falta.push([`${nombre}: falta el largo entre el transformador y los equipos.`, `${P}, 3.9.1.4`]); else if (L > MAX_L) di(`hay ${es(L)} m entre el transformador y los equipos, y el máximo es ${MAX_L} m`, "3.9.1.4"); if (!L1) falta.push([`${nombre}: falta el largo del tablero al transformador.`, "RIC N°03, 5.1.3"]); [prim, sec].forEach((q) => { if (q.error) avisos.push([`${nombre}: ${q.error}`, "RIC N°03, 5.1.3"]); });
    }
    if (g >= 1) {
      const Le = num(z.Le), Rc = num(z.Rc) / 1000, R = (s) => (RHO * Le) / s + Rc, s = SEQ.find((x) => g === 1 || R(x) <= MAX_R + 1e-9) || null; eq = { Le, Rc, s, R: s && Le ? R(s) : null, exige: g === 2 };
      if (g === 2 && !Le) falta.push([`${nombre}: falta el largo hasta la barra equipotencial.`, `${P}, 3.8.4.2`]); if (!s) di(`ni con ${SEQ[SEQ.length - 1]} mm² se baja de 0,2 ohm hasta la barra: acércala o mejora las uniones`, "3.8.4.2");
    }
    return { ...z, T, g, nombre, cantidad, paciente, camas, k, cargas, dentro, fuera, va, min, porCama, enchufes: porCama * camas, critica, llamado: T[3], anestesia: Boolean(z.anestesia), propio: !T[4] || puesto(z.grupo), it, eq, corte: CORTE[g], respaldo: RESPALDO[g], esquema: g === 2 ? "IT médico" : "", avisos, falta };
  }

  function evaluar(e) {
    const recintos = (e.recintos || []).map(recinto), items = recintos.length ? ITEMS.filter((q) => q[3](recintos)).map(([id, t, p]) => ({ id, t, punto: `${P}, ${p}`, listo: Boolean((e.items || {})[id]) })) : [], pend = items.filter((q) => !q.listo).length, avisos = recintos.flatMap((r) => r.avisos), falta = recintos.flatMap((r) => r.falta);
    if (pend) falta.push([`${pend} ${pend === 1 ? "requisito" : "requisitos"} por confirmar.`, `${P}, sección 3`]);
    const total = (f) => recintos.reduce((s, r) => s + f(r) * r.cantidad, 0), porGrupo = [0, 1, 2].map((g) => ({ g, n: recintos.filter((r) => r.g === g).reduce((s, r) => s + r.cantidad, 0), va: recintos.filter((r) => r.g === g).reduce((s, r) => s + r.va * r.cantidad, 0) }));
    return { hay: recintos.length > 0, recintos, items, avisos, falta, porGrupo, va: total((r) => r.va), enchufes: total((r) => r.enchufes), trafos: total((r) => (r.it ? r.it.n : 0)) };
  }
  // Cargas para el paso de Emergencia, una por recinto y con su grupo
  const emergencia = (r) => r.recintos.filter((q) => q.va > 0).map((q) => ({ id: `med-${q.id}`, nombre: `${q.nombre}${q.cantidad > 1 ? ` (${q.cantidad})` : ""}`, kw: Math.round(q.va * q.cantidad * 0.95) / 1000, fp: 0.95, arr: "no", grupo: q.g, serv: "otra" }));

  return { TIPOS, KVA, CORTE, RESPALDO, ITEMS, NUEVO, MAX_L, MAX_R, RHO, nuevo, recinto, evaluar, emergencia, num };
})();
if (typeof module !== "undefined") module.exports = CalculoRecintos;
