/* Qué documentos exige un proyecto eléctrico de consumo según su potencia declarada.
   Todo sale del Pliego Técnico Normativo RIC N°18 (Res. Ex. N°33.877 de 2020); cada documento cita su punto. */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const { numero } = Proyecto;
  const MEMORIA = 10, ESTUDIOS = 20; // kW: en ambos la norma dice "superior a", así que el valor justo no obliga

  const TIPOS = { vivienda: "Vivienda", edificio: "Edificio o conjunto habitacional", comercio: "Comercio u oficina", industria: "Industria o taller", otro: "Otro destino" };

  /* ---------- La norma ---------- */

  // Por qué se exige cada nivel. Lista vacía = no se exige.
  function motivos(p) {
    const memoria = [], estudios = [];
    if (p.kw > MEMORIA) memoria.push(["declaras más de 10 kW", "6.2.1.1"]);
    if (p.tipo === "edificio") memoria.push(["es un edificio o conjunto habitacional", "6.2.1.2"]);
    if (p.reunion) memoria.push(["es un local de reunión de personas", "6.2.1.3"]);
    if (p.explosivo) memoria.push(["tiene ambientes explosivos", "6.2.1.3"]);
    if (p.mt) memoria.push(["el empalme es de media tensión", "6.2.1.4"]);
    if (p.kw > ESTUDIOS) estudios.push(["declaras más de 20 kW", "6.2.3.2.8"]);
    if (p.mt) estudios.push(["el empalme es de media tensión", "6.2.3.2.8"]);
    return { memoria, estudios };
  }

  // [id, nombre, punto, detalle, condición]. nivel: 0 = todo proyecto, 1 = con memoria, 2 = estudios adicionales
  const GRUPOS = [
    { id: "planos", nivel: 0, nombre: "Planos", punto: "6.3", docs: [
      ["planta", "Planta de la instalación", "6.3.1", "Componentes, canalizaciones y protecciones sobre el plano de arquitectura, en DWG o equivalente."],
      ["ubicacion", "Ubicación y croquis", "6.3.5 y 6.3.6", "Coordenadas geográficas en la primera lámina y calles que delimitan la manzana."],
      ["simbologia", "Cuadro de simbología", "6.3.9", "Cada símbolo usado, con sus características técnicas."],
      ["unilineal", "Diagrama unilineal", "6.3.15", "Desde la acometida hasta la última protección, con conductores, canalizaciones, protecciones y puesta a tierra."],
      ["cargas", "Cuadro de cargas", "6.3.16", "Alumbrado, fuerza o climatización, en el formato del anexo 18.4."],
      ["resumen", "Cuadro resumen de cargas", "6.3.17", "Porque hay más de un cuadro de cargas.", (p) => p.tableros],
      ["alimentadores", "Cuadro resumen de alimentadores", "6.3.18", "Alimentadores y subalimentadores, según la figura 18.4.5."],
      ["trafo", "Datos del empalme de media tensión en el unilineal", "6.3.15.4 y 6.3.15.6", "Transformadores, condensadores, baterías y grupos electrógenos, si existen. También las tensiones de paso y de contacto tolerables.", (p) => p.mt],
      ["montaje", "Detalle de montaje de los empalmes", "5.5", "Vista en elevación, porque la instalación es de un edificio.", (p) => p.tipo === "edificio"],
      ["laminas", "Lista de láminas", "6.3.8", "En la primera lámina, y repetida en las especificaciones técnicas si hay memoria.", (p) => p.laminas],
      ["repetida", "Indicación de proyecto tipo", "6.5.1", "En la primera lámina y en la memoria, con la cantidad de instalaciones iguales.", (p) => p.repetida],
    ] },
    { id: "verificacion", nivel: 0, nombre: "Informe de verificación inicial", punto: "6.2.6", docs: [
      ["ensayos", "Resultados de ensayos y mediciones", "6.2.6.1", "Revisión documental, inspección y pruebas de cada tablero, con el detalle de los instrumentos."],
      ["fpruebas", "Fotos de cada prueba y de la ejecución", "8.1.2.3 del RIC N°19", "Resultados de cada ensayo y etapas principales: tableros, protecciones y canalizaciones."],
      ["calibracion", "Certificados de calibración vigentes", "6.2.6.2", "De cada instrumento usado, con marca y modelo."],
    ] },
    { id: "memoria", nivel: 1, nombre: "Memoria explicativa", punto: "6.2", docs: [
      ["obra", "Descripción de la obra", "6.2.2", "Finalidad, ubicación, funcionamiento y criterios de diseño."],
      ["analisis", "Análisis de cargas", "6.2.3.2.1"],
      ["corrientes", "Cálculo de corrientes", "6.2.3.2.2"],
      ["conductores", "Cálculo de alimentadores y conductores", "6.2.3.2.3"],
      ["ductos", "Cálculo de canalizaciones", "6.2.3.2.4", "Sección, tipo y código utilizado."],
      ["caida", "Caídas de tensión", "6.2.3.2.5", "En alimentadores y circuitos finales."],
      ["distancias", "Análisis de distancias de seguridad", "6.2.3.2.6"],
      ["corto", "Niveles de cortocircuito", "6.2.3.2.7", "Calculados, o informados por la empresa distribuidora."],
      ["especificaciones", "Especificaciones técnicas", "6.2.4", "Equipos, materiales, sus certificados y la descripción de la puesta a tierra."],
      ["empalmes", "Recinto de empalmes y shaft", "6.2.4.4", "Cómo se dimensionaron, porque es un edificio.", (p) => p.tipo === "edificio"],
      ["cubicacion", "Cubicación de materiales", "6.2.5"],
    ] },
    { id: "imagenes", nivel: 1, nombre: "Informe de imágenes", punto: "6.4", docs: [
      ["fnumero", "Numeración de la propiedad", "6.4.2.1"],
      ["ftableros", "Tableros general y de distribución", "6.4.2.2 y 6.4.2.3", "Puerta, cubierta, interior y rotulación."],
      ["fcondensadores", "Banco de condensadores", "6.4.2.4", "", (p) => p.condensadores],
      ["ftta", "Transferencia automática", "6.4.2.5", "", (p) => p.tta],
      ["fcanal", "Canalizaciones", "6.4.2.6 a 6.4.2.8", "Interiores, subterráneas y aéreas, las que correspondan."],
      ["ftierra", "Puesta a tierra", "6.4.2.9", "Construcción, equipos y mediciones si es nueva; mediciones y ubicación si se une a una existente."],
      ["faparatos", "Aparatos e iluminación", "6.4.2.10 y 6.4.2.11", "Interruptores, enchufes y luminarias, con sus uniones."],
      ["frespaldo", "Sistema de respaldo", "6.4.2.13", "Tipo, placa, protecciones, canalización y señalética.", (p) => p.respaldo],
    ] },
    { id: "estudios", nivel: 2, nombre: "Estudios adicionales de la memoria", punto: "6.2.3.2.8", docs: [
      ["coordinacion", "Coordinación y selectividad de protecciones", "6.2.3.2.8, n.º 1"],
      ["iluminacion", "Cálculos de iluminación", "6.2.3.2.8, n.º 2"],
      ["tierra", "Diseño de la puesta a tierra", "6.2.3.2.8, n.º 3", "Medición del terreno por Schlumberger o Wenner, estratos, resistividad equivalente, cálculo y curva de resistencia medida."],
    ] },
  ];

  function evaluar(p) {
    const m = motivos(p), exige = [true, m.memoria.length > 0, m.estudios.length > 0];
    // Todo lo que obliga a los estudios obliga también a la memoria: más de 20 kW es más de 10.
    return { m, exige, grupos: GRUPOS.map((g) => ({ ...g, exigido: exige[g.nivel], docs: g.docs.filter((d) => !d[4] || d[4](p)) })) };
  }

  /* ---------- Formulario ---------- */

  const form = $("datos"), kw = $("kw"), regla = $("kw-regla");
  const CASILLAS = ["reunion", "explosivo", "tableros", "laminas", "condensadores", "tta", "respaldo", "repetida", "especial"];
  const aRegla = (v) => Math.round((Math.log10(Math.max(1, Math.min(1000, v))) / 3) * 1000);
  const deRegla = (r) => { const v = 10 ** ((r / 1000) * 3); return v < 10 ? Math.round(v * 2) / 2 : v < 100 ? Math.round(v) : Math.round(v / 5) * 5; };
  const potencia = () => { const v = parseFloat(kw.value.replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : null; };

  let listos = new Set();
  function cargar() {
    const d = Proyecto.leer();
    kw.value = d.kw ? String(d.kw).replace(".", ",") : "15";
    regla.value = aRegla(potencia() || 15);
    form.elements.tipo.value = d.tipo in TIPOS ? d.tipo : "comercio";
    form.elements.empalme.value = d.mt ? "mt" : "bt";
    CASILLAS.forEach((c) => { form.elements[c].checked = Boolean(d[c]); });
    ["nombre", "direccion"].forEach((c) => { form.elements[c].value = d[c] || ""; });
    listos = new Set(Array.isArray(d.documentos) ? d.documentos : []);
  }
  function leerFormulario() {
    const e = form.elements, p = { kw: potencia(), tipo: e.tipo.value, mt: e.empalme.value === "mt", nombre: e.nombre.value.trim(), direccion: e.direccion.value.trim() };
    CASILLAS.forEach((c) => { p[c] = e[c].checked; });
    return p;
  }

  /* ---------- Resultado ---------- */

  const unir = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} y ${l[l.length - 1]}`);

  // Un anillo por nivel de exigencia y un vértice por documento
  function dibujar(ev, p) {
    const R = [70, 112, 150], NIVEL = ["Todo proyecto", "Más de 10 kW o caso especial", "Más de 20 kW o media tensión"];
    const ocupa = (n) => ev.grupos.filter((g) => g.nivel === n).flatMap((g) => g.docs.map((d) => d[0]));
    $("anillos").innerHTML = R.map((r, n) => {
      const ids = ocupa(n), on = ev.exige[n];
      const v = ids.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / ids.length; return [r * Math.cos(a), r * Math.sin(a)]; });
      return `<g class="anillo n${n}${on ? " si" : ""}"><circle r="${r}"/><polygon points="${v.map((q) => q.map((c) => c.toFixed(1)).join()).join(" ")}"/>${
        v.map(([x, y], i) => `<circle class="doc${listos.has(ids[i]) ? " listo" : ""}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.5"/>`).join("")}</g>`;
    }).join("");
    $("centro").textContent = `${numero(p.kw)} kW`;
    $("leyenda").innerHTML = NIVEL.map((t, n) => `<li class="n${n}${ev.exige[n] ? " si" : ""}">${t}</li>`).join("");
  }

  function escribir(ev) {
    const total = ev.grupos.filter((g) => g.exigido).flatMap((g) => g.docs);
    const hechos = total.filter((d) => listos.has(d[0])).length;
    $("avance").textContent = `${hechos} de ${total.length} listos`;
    $("avance-barra").style.transform = `scaleX(${total.length ? hechos / total.length : 0})`;
    return total.length;
  }

  function titular(ev, p) {
    const { memoria, estudios } = ev.m, frases = [];
    if (!memoria.length) frases.push("Presentas los planos y el informe de verificación inicial. La memoria explicativa y el informe de imágenes no son obligatorios con estos datos.");
    else frases.push(`Además de los planos y la verificación inicial, van la memoria explicativa y el informe de imágenes, porque ${unir(memoria.map((q) => q[0]))}.`);
    if (estudios.length) frases.push(`La memoria debe incluir también coordinación de protecciones, iluminación y puesta a tierra, porque ${unir(estudios.map((q) => q[0]))}.`);
    else if (p.kw > MEMORIA) frases.push("Sobre 20 kW se agregarían la coordinación de protecciones, la iluminación y el diseño de la puesta a tierra.");
    if (p.kw === MEMORIA) frases.push("Estás justo en 10 kW: la exigencia parte sobre ese valor.");
    if (p.kw === ESTUDIOS) frases.push("Estás justo en 20 kW: la exigencia parte sobre ese valor.");
    return frases;
  }

  let ultimo = null;
  function actualizar() {
    const p = leerFormulario(), malo = p.kw === null;
    kw.setAttribute("aria-invalid", String(malo));
    $("kw-error").hidden = !malo;
    $("bajar").disabled = malo;
    if (malo) return;
    Proyecto.guardar({ ...p, documentos: [...listos] });
    const ev = evaluar(p);
    ultimo = { p, ev };
    $("titular").textContent = !ev.exige[1] ? "Dos documentos" : ev.exige[2] ? "Cuatro documentos y tres estudios" : "Cuatro documentos";
    $("porque").replaceChildren(...titular(ev, p).map((t) => Object.assign(document.createElement("p"), { textContent: t })));
    $("especial-nota").hidden = !p.especial;
    dibujar(ev, p);
    const cerrados = new Set([...document.querySelectorAll("#lista details:not([open])")].map((d) => d.dataset.id));
    $("lista").innerHTML = ev.grupos.filter((g) => g.exigido).map((g) => `
      <details data-id="${g.id}"${cerrados.has(g.id) ? "" : " open"}>
        <summary><h3>${g.nombre}</h3><span class="punto">${g.punto}</span></summary>
        <ul>${g.docs.map(([id, nombre, punto, detalle]) => `
          <li><label><input type="checkbox" value="${id}"${listos.has(id) ? " checked" : ""} /><span><b>${nombre}</b>${detalle ? `<small>${detalle}</small>` : ""}</span></label><span class="punto">${punto}</span></li>`).join("")}
        </ul>
      </details>`).join("");
    escribir(ev);
  }

  form.addEventListener("input", (e) => {
    if (e.target === regla) kw.value = String(deRegla(+regla.value)).replace(".", ",");
    else if (e.target === kw && potencia()) regla.value = aRegla(potencia());
    actualizar();
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  $("lista").addEventListener("change", (e) => {
    if (e.target.checked) listos.add(e.target.value); else listos.delete(e.target.value);
    Proyecto.guardar({ documentos: [...listos] });
    escribir(ultimo.ev); dibujar(ultimo.ev, ultimo.p);
  });
  $("limpiar").addEventListener("click", () => { Proyecto.borrar(["kw", "tipo", "mt", "nombre", "direccion", "documentos", ...CASILLAS]); cargar(); actualizar(); kw.focus(); });

  /* ---------- PDF ---------- */

  const TECNICO = { "6.2.1.1": (p) => `la potencia declarada satisface $P = ${numero(p.kw, 2)}\\ \\text{kW} > 10\\ \\text{kW}$`, "6.2.1.2": () => "la instalación corresponde a un edificio o conjunto habitacional", "6.2.1.4": () => "el suministro se efectúa mediante un empalme de media tensión" };
  $("bajar").addEventListener("click", () => {
    const { p, ev } = ultimo, d = { ...Memoria.datos(), kw: p.kw, mt: p.mt }, doc = Memoria.documento("Antecedentes exigibles", "Proyecto de instalación eléctrica de consumo"), { memoria, estudios } = ev.m;
    Memoria.encabezado(doc, { ...d, p: { ...d.p, ...p } }, "El presente documento determina los antecedentes que deben acompañar al proyecto, según su potencia declarada, su destino y su nivel de tensión, y registra el avance de su preparación.", []);
    doc.seccion("Determinación de la exigencia");
    doc.texto("Todo proyecto incluye planos e informe de verificación inicial, con independencia de su potencia (RIC N°18, 6.1.1).");
    if (memoria.length) { doc.texto("La memoria explicativa y el informe de imágenes son obligatorios, por cuanto:"); memoria.forEach(([t, q]) => doc.punto(`${TECNICO[q] ? TECNICO[q](p) : t} (RIC N°18, ${q}).`)); doc.cierre(); }
    else doc.texto("No concurre ninguna de las condiciones del punto 6.2.1 del RIC N°18, por lo que la memoria explicativa no es obligatoria.");
    if (estudios.length) doc.texto(`La memoria incorpora además los estudios del punto 6.2.3.2.8, ${p.mt ? "por tratarse de un empalme de media tensión" : `dado que $P = ${numero(p.kw, 2)}\\ \\text{kW} > 20\\ \\text{kW}$`}: coordinación y selectividad de protecciones, iluminación y sistema de puesta a tierra.`);
    if (p.especial) doc.texto($("especial-nota").textContent.trim());
    ev.grupos.filter((g) => g.exigido).forEach((g) => { doc.seccion(g.nombre); g.docs.forEach(([id, nombre, punto, detalle]) => doc.casilla(nombre, detalle, punto, listos.has(id))); });
    doc.texto("La numeración de la derecha corresponde a los puntos del RIC N°18 (Resolución Exenta N°33.877 de 2020, SEC). Antes de la declaración debe revisarse el texto vigente.", { tam: 9.5, gris: 90 });
    doc.bajar(`antecedentes-${Proyecto.archivo(p.nombre)}.pdf`);
  });

  // En teléfono los datos secundarios parten plegados, para que el resultado quede a la vista.
  $("mas").open = matchMedia("(min-width: 821px)").matches;
  cargar();
  actualizar();
})();
