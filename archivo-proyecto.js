/* Guardar y abrir un proyecto como archivo: todos los datos de los pasos y las fotos de la verificación. Nada pasa por un servidor. */
const ArchivoProyecto = (() => {
  "use strict";

  const FORMATO = "electricidad-aplicada", VERSION = 1, MAX_FOTOS = 200;
  const PASOS = ["cargas", "alimentadores", "cortocircuito", "tierra", "iluminacion", "protecciones", "emergencia", "medicos", "ascensores", "piscinas", "recarga", "solar", "eolica", "eficiencia", "verificacion", "explicativa", "mantenimiento"];
  const esObjeto = (x) => Boolean(x) && typeof x === "object" && !Array.isArray(x);

  /* Un archivo puede venir de otra persona, así que sus textos no deben poder convertirse en código de la página:
     las comillas y los signos < > se cambian por sus formas tipográficas, y las claves llevan solo caracteres simples. */
  const texto = (s) => s.replace(/"([^"]*)"/g, "“$1”").replace(/"/g, "”").replace(/</g, "‹").replace(/>/g, "›");
  function limpiar(x, hondo = 0) {
    if (hondo > 12) return null; if (typeof x === "string") return texto(x.slice(0, 20000)); if (typeof x === "number") return Number.isFinite(x) ? x : null; if (typeof x === "boolean" || x === null) return x;
    if (Array.isArray(x)) return x.slice(0, 5000).map((v) => limpiar(v, hondo + 1)); if (!esObjeto(x)) return null;
    return Object.fromEntries(Object.entries(x).slice(0, 5000).filter(([k]) => !["__proto__", "constructor", "prototype"].includes(k)).map(([k, v]) => [texto(k), limpiar(v, hondo + 1)]));
  }
  function foto(f) { return esObjeto(f) && Number.isFinite(f.id) && Number.isFinite(f.w) && f.w > 0 && Number.isFinite(f.h) && f.h > 0 && /^[a-z]{1,20}$/.test(f.etapa) && typeof f.jpg === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(f.jpg) ? { id: f.id, etapa: f.etapa, pie: typeof f.pie === "string" ? texto(f.pie.slice(0, 500)) : "", jpg: f.jpg, w: f.w, h: f.h } : null; }

  const empaquetar = (proyecto, fotos, cuando) => JSON.stringify({ formato: FORMATO, version: VERSION, guardado: cuando, proyecto, fotos });
  // Devuelve { proyecto, fotos, guardado, perdidas } o { error }
  function desempaquetar(s) {
    let x; try { x = JSON.parse(s); } catch (e) { return { error: "El archivo está dañado o no es un proyecto." }; }
    if (!esObjeto(x) || x.formato !== FORMATO || !esObjeto(x.proyecto)) return { error: "Ese archivo no es un proyecto de Electricidad Aplicada." }; if (!(x.version <= VERSION)) return { error: "El archivo se hizo con una versión más nueva del sitio. Recarga la página e inténtalo otra vez." };
    const proyecto = limpiar(x.proyecto); PASOS.forEach((k) => { if (k in proyecto && !esObjeto(proyecto[k])) delete proyecto[k]; }); const todas = Array.isArray(x.fotos) ? x.fotos : [], fotos = todas.slice(0, MAX_FOTOS).map(foto).filter(Boolean), vistas = new Set(); fotos.forEach((f) => { while (vistas.has(f.id)) f.id += 1; vistas.add(f.id); });
    return { proyecto, fotos, guardado: /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(x.guardado) ? x.guardado : "", perdidas: todas.length - fotos.length };
  }
  // Al empezar otra obra se conserva lo que es de la persona y no de la obra: su identificación, su instrumento y su cable habitual
  function nuevo(p) { const i = (p.verificacion || {}).inst, h = (p.alimentadores || {}).habitual, n = {}; if (i) { const { nombre = "", clase = "", licencia = "", equipo = "", serie = "", calibracion = "" } = i; if (nombre || licencia || equipo) n.verificacion = { inst: { nombre, clase, licencia, fecha: "", equipo, serie, calibracion } }; } if (h) n.alimentadores = { habitual: h }; return n; }

  return { FORMATO, VERSION, empaquetar, desempaquetar, nuevo };
})();

if (typeof module !== "undefined") module.exports = ArchivoProyecto;
else (() => {
  "use strict";

  const CLAVE = "ea-proyecto", RESPALDO = "ea-respaldo", main = document.querySelector("main"); if (!main) return;
  // Otra pestaña, o una página guardada por el botón Atrás, no debe seguir escribiendo sobre el proyecto recién abierto
  const ABIERTO = "ea-abierto", cual = () => { try { return localStorage.getItem(ABIERTO) || ""; } catch (e) { return ""; } }, mio = cual(), revisar = () => { if (cual() !== mio) location.reload(); }; addEventListener("storage", (ev) => { if (ev.key === ABIERTO) revisar(); }); addEventListener("pageshow", (ev) => { if (ev.persisted) revisar(); });
  const leerRespaldo = () => { try { return localStorage.getItem(RESPALDO) || ""; } catch (e) { return ""; } }, anotar = (f) => { try { if (f) localStorage.setItem(RESPALDO, f); else localStorage.removeItem(RESPALDO); } catch (e) { /* sin almacenamiento */ } };
  const tira = document.createElement("div"); tira.className = "archivo"; tira.innerHTML = `<p><b></b> <span></span></p><div><button type="button" data-a="guardar">Guardar proyecto</button><button type="button" data-a="abrir">Abrir</button><button type="button" data-a="nuevo">Nuevo</button><a href="plantillas.html">Plantillas</a></div><input type="file" accept=".json,application/json" hidden /><p class="error" role="status" hidden></p>
    <dialog aria-labelledby="dlg-t"><h2 id="dlg-t"></h2><p></p><div class="acciones"><button type="button" class="boton" data-d="guardar"></button><button type="button" class="boton segundo" data-d="seguir"></button><button type="button" class="boton segundo" data-d="cancelar">Cancelar</button></div></dialog>`;
  main.prepend(tira); const $ = (s) => tira.querySelector(s), dlg = $("dialog"), entrada = $("input"), aviso = (t) => { $(".error").textContent = t; $(".error").hidden = !t; };

  function rotular() { const p = Proyecto.leer(), r = leerRespaldo(), d = r && new Date(r); $("b").textContent = p.nombre || "Proyecto sin nombre"; $("span").textContent = d && !Number.isNaN(+d) ? `Último archivo: ${d.toLocaleDateString("es-CL")}, ${d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}` : "Solo está en este navegador"; }
  Proyecto.alGuardar(rotular); rotular();

  const fotos = () => Proyecto.fotos("readonly", (s) => s.getAll()).then((l) => l || []);
  // Todo o nada: si una foto no cabe, la base queda como estaba
  const ponerFotos = (l) => Proyecto.fotos("readwrite", (s) => { s.clear(); l.forEach((f) => s.put(f)); return { result: true }; });
  async function guardar() {
    const cuando = new Date().toISOString(), p = Proyecto.leer(), blob = new Blob([ArchivoProyecto.empaquetar(p, await fotos(), cuando)], { type: "application/json" }), u = URL.createObjectURL(blob), a = document.createElement("a"), d = new Date(), dos = (n) => String(n).padStart(2, "0");
    a.href = u; a.download = `${Proyecto.archivo(p.nombre)}-${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); anotar(cuando); rotular();
  }
  async function reemplazar(proyecto, lista, cuando, ir) {
    const antes = await fotos(), hayBase = await Proyecto.fotos("readonly", () => ({ result: true })); if (hayBase) { if (!(await ponerFotos(lista))) { aviso("Las fotos no caben en este dispositivo. Tu proyecto quedó como estaba."); return; } } else if (lista.length) { aviso("Este navegador no deja guardar fotos, por ejemplo en navegación privada. Tu proyecto quedó como estaba."); return; }
    try { localStorage.setItem(CLAVE, JSON.stringify(proyecto)); localStorage.setItem(ABIERTO, String(Date.now())); } catch (e) { if (hayBase) await ponerFotos(antes); aviso("No hay espacio en este navegador. Tu proyecto quedó como estaba."); return; } anotar(cuando); if (ir) location.href = ir; else location.reload();
  }
  // Pregunta antes de reemplazar. Responde "guardar", "seguir" o "cancelar"
  const preguntar = (titulo, cuerpo, si, no) => new Promise((listo) => { $("dialog h2").textContent = titulo; $("dialog p").textContent = cuerpo; $("[data-d=guardar]").textContent = si; $("[data-d=seguir]").textContent = no; dlg.returnValue = "cancelar"; dlg.onclose = () => listo(dlg.returnValue || "cancelar"); dlg.showModal(); });
  dlg.addEventListener("click", (ev) => { const d = ev.target.dataset.d; if (d) dlg.close(d); });
  const vacio = async () => { const p = Proyecto.leer(); return !p.nombre && !(p.cargas && ["alumbrado", "fuerza", "clima"].some((k) => (p.cargas[k] || []).some((c) => ["luces", "enchufes", "otros", "kw", "w"].some((v) => +c[v] > 0)))) && !(p.mantenimiento && (p.mantenimiento.registro || []).length) && !(p.emergencia && (p.emergencia.cargas || []).length) && !(p.piscinas && (p.piscinas.equipos || []).length) && !(p.recarga && (p.recarga.puntos || []).length) && !(p.ascensores && (p.ascensores.equipos || []).length) && !(p.medicos && (p.medicos.recintos || []).length) && !(p.eficiencia && (p.eficiencia.zonas || []).length) && !(p.verificacion && Object.keys(p.verificacion.circ || {}).length) && !(await fotos()).length; };
  const actual = () => { const n = Proyecto.leer().nombre; return n ? `«${n}»` : "el proyecto actual"; };

  // Abre un proyecto armado en la página, como una plantilla. armar recibe los datos de la persona que se conservan
  ArchivoProyecto.usar = async (armar, nombre, ir) => {
    const r = (await vacio()) ? "seguir" : await preguntar(`Usar «${nombre}»`, `Reemplaza ${actual()}, con sus cálculos, registros y fotos. Se conservan tus datos de instalador y tu cable habitual.`, "Guardar el actual y usar", "Usar sin guardar"); if (r === "cancelar") return; if (r === "guardar") await guardar(); await reemplazar(armar(ArchivoProyecto.nuevo(Proyecto.leer())), [], "", ir);
  };

  tira.addEventListener("click", async (ev) => {
    const a = ev.target.dataset.a; if (!a) return; aviso(""); if (a === "guardar") await guardar(); if (a === "abrir") entrada.click();
    if (a === "nuevo") { const r = (await vacio()) ? "seguir" : await preguntar("Empezar otro proyecto", `Se cierra ${actual()}, con sus cálculos, registros y fotos. Se conservan tus datos de instalador y tu cable habitual.`, "Guardar y empezar", "Empezar sin guardar"); if (r === "cancelar") return; if (r === "guardar") await guardar(); await reemplazar(ArchivoProyecto.nuevo(Proyecto.leer()), [], ""); }
  });
  entrada.addEventListener("change", async () => {
    const f = entrada.files[0]; entrada.value = ""; if (!f) return; let x; try { x = ArchivoProyecto.desempaquetar(await f.text()); } catch (e) { x = { error: "No se pudo leer el archivo." }; } if (x.error) { aviso(x.error); return; }
    const n = x.proyecto.nombre ? `«${x.proyecto.nombre}»` : "ese proyecto", cola = x.perdidas ? ` ${x.perdidas === 1 ? "Una foto viene dañada y no se abrirá" : `${x.perdidas} fotos vienen dañadas y no se abrirán`}.` : "", libre = await vacio(); if (libre && !cola) { await reemplazar(x.proyecto, x.fotos, x.guardado); return; }
    const r = await preguntar(`Abrir ${n}`, `Reemplaza ${libre ? "lo que hay aquí" : `${actual()}, con sus cálculos, registros y fotos`}.${cola}`, "Guardar el actual y abrir", "Abrir sin guardar"); if (r === "cancelar") return; if (r === "guardar") await guardar(); await reemplazar(x.proyecto, x.fotos, x.guardado);
  });
})();
