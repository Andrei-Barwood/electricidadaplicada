/* Programa de mantenimiento y seguridad eléctrica (RIC N°17): tareas según lo que tiene la instalación, fechas, riesgos y tierra temporal.
   El pliego no fija frecuencias: las de aquí son una propuesta habitual, salvo las que llevan tope normativo. Solo cálculo, sin página. */
const CalculoMantenimiento = (() => {
  "use strict";

  const num = (v, dec = 1) => Number(v).toLocaleString("es-CL", { maximumFractionDigits: dec });
  const SISTEMAS = { base: "Tableros y circuitos", tierra: "Puesta a tierra", luz: "Iluminación", motores: "Motores", clima: "Climatización", luces: "Luces de emergencia", grupo: "Grupo electrógeno", baterias: "Baterías o UPS", inerte: "Red inerte", solar: "Generación solar", eolica: "Generación eólica", mt: "Subestación" };
  const AMBIENTES = { limpio: ["Interior limpio", 1], polvo: ["Con polvo, humedad o calor", 0.5], costa: ["Costero o corrosivo", 0.5] };
  /* [id, sistema, tarea, meses, { quien: u usuario, i instalador; sin: exige desenergizar; amb: se acorta en ambiente severo; tope: meses máximos por norma; punto; ok: qué se acepta }] */
  const TAREAS = [
    ["difBoton", "base", "Apretar el botón de prueba de cada diferencial", 1, { quien: "u", ok: "Abre de inmediato" }],
    ["termo", "base", "Termografía de tableros con carga", 12, { quien: "i", amb: true, ok: "Menos de 15 °C de diferencia entre piezas iguales con la misma carga" }],
    ["apriete", "base", "Limpiar tableros y revisar el apriete de las conexiones", 12, { quien: "i", sin: true, amb: true, ok: "Torque de la ficha, sin polvo ni decoloración" }],
    ["difEnsayo", "base", "Ensayar los diferenciales con instrumento", 12, { quien: "i", punto: "RIC N°19, 7.6.7", ok: "Abren con su corriente asignada, dentro del tiempo de la IEC 61008-1" }],
    ["balance", "base", "Medir tensión, corriente y equilibrio de fases", 12, { quien: "i", ok: "Corriente bajo la nominal, y fases equilibradas" }],
    ["visual", "base", "Revisar canalizaciones, cajas, enchufes y rótulos", 12, { quien: "i", amb: true, ok: "Sin daños, tapas puestas y unilineal al día" }],
    ["aislacion", "base", "Medir la resistencia de aislamiento", 60, { quien: "i", sin: true, amb: true, punto: "RIC N°19, 7.3", ok: "0,5 MΩ o más, a 500 V" }],
    ["tierraR", "tierra", "Medir resistencia, continuidad, equipotencialidad y corrientes no deseadas", 12, { quien: "i", punto: "RIC N°06, 12.2", ok: "Bajo el límite del proyecto" }],
    ["tierraC", "tierra", "Abrir la camarilla y revisar uniones y corrosión", 12, { quien: "i", amb: true, punto: "RIC N°06, 12.3", ok: "Uniones firmes y sin corrosión" }],
    ["luzL", "luz", "Limpiar luminarias y reemplazar las agotadas", 12, { quien: "u", amb: true, ok: "Flujo limpio y sin parpadeo" }], ["luzM", "luz", "Medir la iluminancia de los recintos", 24, { quien: "i", punto: "RIC N°10, anexo 10.1", ok: "Nivel exigido para cada recinto" }],
    ["motorR", "motores", "Medir corriente, temperatura, ruido y vibración", 6, { quien: "i", amb: true, ok: "Corriente bajo la de placa, sin ruido nuevo" }], ["motorA", "motores", "Aislamiento, rodamientos y ajuste del guardamotor", 12, { quien: "i", sin: true, amb: true, ok: "0,5 MΩ o más, y ajuste según la placa" }],
    ["climaF", "clima", "Limpiar filtros y desagües", 3, { quien: "u", amb: true, ok: "Flujo de aire libre" }], ["climaE", "clima", "Revisar conexiones, corriente y protecciones", 12, { quien: "i", sin: true, ok: "Corriente bajo la de placa" }],
    ["emBreve", "luces", "Probar que enciendan al cortar la energía", 1, { quien: "u", ok: "Encienden todas" }], ["emLarga", "luces", "Prueba de autonomía completa", 12, { quien: "i", tope: 12, punto: "RIC N°08, 6.9", ok: "Duran 60 o 120 minutos, según el recinto" }],
    ["geVacio", "grupo", "Hacer partir el grupo y revisar niveles y batería", 1, { quien: "u", ok: "Parte en su tiempo, sin alarmas" }], ["geCarga", "grupo", "Transferencia real, con carga", 6, { quien: "i", tope: 12, punto: "RIC N°08, 6.9", ok: "Toma la carga en 15 segundos, si es automático" }], ["geAceite", "grupo", "Aceite, filtros, correas, refrigerante y combustible", 12, { quien: "i", sin: true, amb: true, ok: "Según el manual del fabricante" }],
    ["batRev", "baterias", "Medir tensión por batería y revisar bornes y ventilación", 6, { quien: "i", tope: 12, punto: "RIC N°08, 6.11", ok: "Tensiones parejas y bornes limpios" }], ["batCap", "baterias", "Prueba de capacidad", 12, { quien: "i", tope: 12, punto: "RIC N°08, 6.9", ok: "80 % o más de la capacidad nominal" }],
    ["inRev", "inerte", "Revisar enchufes P17, señalética y continuidad", 12, { quien: "i", tope: 12, punto: "RIC N°08, 6.9", ok: "Sin tensión, continua y señalizada" }],
    ["fvProd", "solar", "Comparar la producción con la esperada", 1, { quien: "u", ok: "Sobre 80 % de lo calculado para el mes" }], ["fvLimpia", "solar", "Limpiar módulos y despejar sombras", 6, { quien: "u", amb: true, ok: "Sin suciedad ni sombras nuevas" }], ["fvElec", "solar", "Revisar conectores, estructura, seccionador, descargadores e inversor", 12, { quien: "i", sin: true, punto: "RGR N°02/2024, 25", ok: "Sin calentamiento, y descargadores en verde" }],
    ["eoVisual", "eolica", "Mirar palas, ruido y vibración desde el suelo", 3, { quien: "u", ok: "Giro parejo, sin golpes" }], ["eoTorre", "eolica", "Pernos, tirantes, anclajes y prueba del freno", 6, { quien: "i", sin: true, amb: true, punto: "RGR N°03/2020, 23", ok: "Torque de la ficha, y el freno detiene la turbina" }], ["eoElec", "eolica", "Rodamientos, rectificador, resistencia de descarga y descargadores", 12, { quien: "i", sin: true, amb: true, punto: "RGR N°03/2020, 23", ok: "Sin juego, y descarga operativa" }],
    ["mtTermo", "mt", "Termografía, niveles, temperatura y limpieza", 6, { quien: "i", amb: true, ok: "Sin puntos calientes ni fugas" }], ["mtAceite", "mt", "Aislamiento del transformador y rigidez del aceite", 12, { quien: "i", sin: true, ok: "Según la norma del equipo" }], ["mtProt", "mt", "Probar protecciones y enclavamientos", 24, { quien: "i", sin: true, ok: "Operan según el estudio" }],
  ];
  const REGLAS = [["Abrir", "Corta todas las fuentes, incluidos inversores, baterías y grupo electrógeno, y comprueba a la vista que los contactos estén abiertos."], ["Bloquear", "Pon candado y etiqueta en cada punto de corte, según el procedimiento."], ["Comprobar", "Mide que no haya tensión, entre fases y de cada fase a tierra. Prueba el detector antes y después."], ["Poner a tierra", "Conecta la tierra temporal antes de tocar, si algo puede volver a energizar el circuito."], ["Delimitar", "Marca la zona sin tensión y lo que sigue energizado al lado."]];
  // [id, peligro, sistemas en que existe (vacío: siempre), control, probabilidad, consecuencia]
  const RIESGOS = [
    ["choque", "Contacto con partes energizadas", [], "Cinco reglas de oro, guantes dieléctricos y herramienta aislada", 2, 3], ["arco", "Arco eléctrico al maniobrar o medir en tableros", [], "Trabajar sin tensión. Si se mide, careta, ropa ignífuga e instrumento de la categoría adecuada", 2, 3], ["altura", "Caída de altura", ["luz", "solar", "eolica", "luces"], "Arnés, línea de vida y escala dieléctrica. No trabajar con viento o lluvia", 2, 3], ["retorno", "Energización desde otra fuente", ["grupo", "baterias", "solar", "eolica"], "Abrir y bloquear cada fuente, y poner tierra temporal", 2, 3],
    ["cc", "Tensión continua que no se puede apagar", ["solar", "baterias"], "Abrir el seccionador, cubrir los módulos y no desconectar bajo carga", 2, 3], ["quimico", "Electrolito, gases o combustible", ["baterias", "grupo"], "Ventilación, sin llamas, guantes y antiparras", 1, 3], ["atrapa", "Atrapamiento en partes que giran", ["motores", "grupo", "eolica", "clima"], "Detener, bloquear y frenar antes de abrir las protecciones", 2, 3], ["mt", "Acercamiento a media tensión", ["mt"], "Distancias de seguridad, pértiga y permiso de trabajo", 1, 3], ["publico", "Personas ajenas en la zona de trabajo", [], "Delimitar, señalizar y avisar el corte", 2, 2],
  ];
  const nivel = (p, c) => { const v = p * c; return v >= 6 ? ["Alto", v] : v >= 3 ? ["Medio", v] : ["Bajo", v]; };

  /* ---------- Fechas, como texto AAAA-MM-DD para no depender de la zona horaria ---------- */

  const partes = (f) => f.split("-").map(Number), dos = (n) => String(n).padStart(2, "0"), diasMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  function sumarMeses(f, n) { const [a, m, d] = partes(f), k = a * 12 + m - 1 + n, y = Math.floor(k / 12), x = (k % 12) + 1; return `${y}-${dos(x)}-${dos(Math.min(d, diasMes(y, x)))}`; }
  const dias = (a, b) => { const t = (f) => { const [y, m, d] = partes(f); return Date.UTC(y, m - 1, d); }; return Math.round((t(b) - t(a)) / 864e5); };

  const NUEVO = { inicio: "", ambiente: "limpio", sis: {}, meses: {}, fuera: {}, propias: [], registro: [], riesgos: {}, tclaro: 0.5, contacto: { responsable: "", fono: "", instalador: "", instFono: "", distribuidora: "" } };

  // hoy: AAAA-MM-DD. sis: { base: true, tierra: true, ... }
  function plan(e, sis, hoy) {
    const f = (AMBIENTES[e.ambiente] || AMBIENTES.limpio)[1], avisos = [], lista = [...TAREAS.filter(([, s]) => sis[s]).map(([id, s, t, m, x]) => ({ id, s, t, base: x.amb ? Math.max(1, Math.round(m * f)) : m, ...x })), ...e.propias.map((q) => ({ id: q.id, s: "otra", t: q.t, base: Math.max(1, Math.round(+q.meses || 12)), quien: q.quien || "i", ok: "", propia: true }))];
    const tareas = lista.filter((q) => !e.fuera[q.id] || q.tope).map((q) => {
      const meses = +e.meses[q.id] > 0 ? Math.round(+e.meses[q.id]) : q.base, hechos = e.registro.filter((r) => r.tarea === q.id).sort((a, b) => a.fecha.localeCompare(b.fecha)), ultimo = hechos[hechos.length - 1] || null, desde = ultimo ? ultimo.fecha : e.inicio || "";
      const prox = desde ? sumarMeses(desde, meses) : "", faltan = prox ? dias(hoy, prox) : null, estado = ultimo && ultimo.res === "no" ? "falla" : faltan === null ? "sin" : faltan < 0 ? "vencida" : faltan <= Math.min(30, meses * 7) ? "pronto" : "dia";
      if (q.tope && meses > q.tope) avisos.push([`${q.t}: el plazo máximo es de ${q.tope} meses, y pusiste ${meses}.`, q.punto]);
      return { ...q, meses, ultimo, prox, faltan, estado, cambiada: meses !== q.base };
    });
    tareas.filter((q) => q.estado === "falla").forEach((q) => avisos.push([`${q.t}: quedó con una falla por reparar${q.ultimo.nota ? `. ${q.ultimo.nota.replace(/\.$/, "")}` : ""}.`, "RIC N°17, 6.1.3"])); const v = tareas.filter((q) => q.estado === "vencida"); if (v.length) avisos.push([v.length === 1 ? `${v[0].t}: venció el ${fecha(v[0].prox)}.` : `${v.length} tareas están vencidas.`, "RIC N°17, 6.1.3"]);
    return { tareas, avisos, cuenta: (k) => tareas.filter((q) => q.estado === k).length };
  }
  const fecha = (f) => f.split("-").reverse().join("-");
  // Meses del año siguiente a «desde» en que toca cada tarea
  function calendario(tareas, desde) { const [a, m] = partes(desde), meses = Array.from({ length: 12 }, (_, i) => { const k = a * 12 + m - 1 + i; return [Math.floor(k / 12), (k % 12) + 1]; }); return { meses, filas: tareas.map((q) => { const c = Array(12).fill(false); if (q.prox) { let p = q.prox; if (dias(desde, p) < 0) { c[0] = true; p = sumarMeses(desde, q.meses); } for (let k = 0; k < 400; k++) { const [y, x] = partes(p), i = (y - a) * 12 + x - m; if (i > 11) break; if (i >= 0) c[i] = true; p = sumarMeses(p, q.meses); } } return { q, c }; }) }; }

  // 5.2 y 5.3: qué tan formal debe ser el programa
  function exigencia(p) { const local = ["comercio", "industria"].includes(p.tipo) || p.reunion, l = []; const programa = (p.kw > 300 || p.mt) && (local || p.educacional); if (programa) l.push(["Programa de seguridad eléctrica a cargo de profesionales competentes.", "RIC N°17, 5.3"]); if (p.explosivo || (p.mt && p.kw >= 5000)) l.push(["Operación y mantención según la NFPA 70E.", "RIC N°17, 5.2"]); if (local) l.push(["El propietario documenta un programa de seguridad eléctrica dentro de su prevención de riesgos.", "RIC N°17, 5.5"]); l.push(["Toda intervención la hace un instalador autorizado de la clase que corresponde.", "RIC N°17, 5.4"]); return { programa, lista: l }; }

  /* Tierra temporal (6.4.2): sección de cobre que soporta la falla hasta que se despeja. k = 159, cobre desnudo hasta 200 °C (IEC 60364-5-54) */
  const SEC = [16, 25, 35, 50, 70, 95, 120, 150]; function temporal(I, t) { const s = (I * Math.sqrt(t)) / 159; return { I, t, s, S: SEC.find((x) => x >= s - 1e-9) || null }; }

  // Calendario para el teléfono, con una repetición por tarea
  function ics(tareas, nombre, hoy) {
    const limpia = (s) => String(s).replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n"), junto = (f) => f.replace(/-/g, ""), dobla = (l) => { const o = []; let q = ""; for (const c of l) { if (new TextEncoder().encode(q + c).length > (o.length ? 73 : 74)) { o.push(q); q = ""; } q += c; } o.push(q); return o.join("\r\n "); };
    const l = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Electricidad Aplicada//Mantenimiento//ES", "CALSCALE:GREGORIAN"];
    tareas.filter((q) => q.prox).forEach((q) => { const ini = dias(hoy, q.prox) < 0 ? hoy : q.prox, d = partes(ini)[2]; l.push("BEGIN:VEVENT", `UID:${q.id}-${junto(ini)}@electricidadaplicada.app`, `DTSTAMP:${junto(hoy)}T120000Z`, `DTSTART;VALUE=DATE:${junto(ini)}`, `RRULE:FREQ=MONTHLY;INTERVAL=${q.meses}${d > 28 ? ";BYMONTHDAY=28,29,30,31;BYSETPOS=-1" : ""}`, dobla(`SUMMARY:${limpia(q.t)}`), dobla(`DESCRIPTION:${limpia([nombre, q.sin ? "Con la instalación desenergizada." : "", q.ok ? `Se acepta: ${q.ok}.` : "", q.punto || ""].filter(Boolean).join(" "))}`), "BEGIN:VALARM", "ACTION:DISPLAY", dobla(`DESCRIPTION:${limpia(q.t)}`), "TRIGGER:-P1D", "END:VALARM", "END:VEVENT"); }); l.push("END:VCALENDAR"); return `${l.join("\r\n")}\r\n`;
  }

  return { SISTEMAS, AMBIENTES, TAREAS, REGLAS, RIESGOS, NUEVO, nivel, sumarMeses, dias, fecha, plan, calendario, exigencia, temporal, ics, num };
})();
if (typeof module !== "undefined") module.exports = CalculoMantenimiento;
