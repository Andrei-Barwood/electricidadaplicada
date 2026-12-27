/* Va primero en cada página de la app de Android. Un WebView no descarga archivos creados por la página ni imprime:
   aquí se le pasan a Principal.java, que los guarda y los imprime con los paneles del teléfono. */
(() => {
  "use strict";
  const crear = URL.createObjectURL.bind(URL), blobs = new Map(), TROZO = 3 * 256 * 1024; // múltiplo de 3: cada trozo es base64 completo
  // Se guarda el blob mismo, porque algunas páginas anulan la dirección apenas hacen clic
  URL.createObjectURL = (b) => { const u = crear(b); if (b instanceof Blob) { blobs.set(u, b); setTimeout(() => blobs.delete(u), 60000); } return u; };

  const leer = (b) => new Promise((si, no) => { const l = new FileReader(); l.onload = () => si(l.result.slice(l.result.indexOf(",") + 1)); l.onerror = () => no(l.error); l.readAsDataURL(b); });
  let cola = Promise.resolve(); // de a uno
  const guardar = (b, nombre) => { cola = cola.then(async () => {
    Telefono.empezar(nombre);
    for (let i = 0; i < b.size; i += TROZO) Telefono.trozo(await leer(b.slice(i, i + TROZO)));
    Telefono.terminar();
  }).catch((e) => alert(`No se pudo guardar el archivo: ${e.message || e}`)); };
  const descarga = (a) => { const b = a && a.hasAttribute("download") && blobs.get(a.href); if (b) guardar(b, a.download || "archivo"); return Boolean(b); };

  // Las páginas hacen clic en enlaces que a veces ni están en el documento
  const clic = HTMLAnchorElement.prototype.click, despachar = HTMLAnchorElement.prototype.dispatchEvent;
  HTMLAnchorElement.prototype.click = function () { if (!descarga(this)) clic.call(this); };
  HTMLAnchorElement.prototype.dispatchEvent = function (e) { return e.type === "click" && descarga(this) ? true : despachar.call(this, e); };
  addEventListener("click", (e) => { if (e.isTrusted && descarga(e.target.closest && e.target.closest("a[download]"))) e.preventDefault(); }, true);

  // El diagrama industrial escribe una ventana nueva y la imprime: se junta lo escrito y se manda a imprimir
  const abrir = window.open.bind(window);
  window.open = (url, ...resto) => {
    if (url) return abrir(url, ...resto);
    let html = "";
    return { document: { write: (t) => { html += t; }, close: () => Telefono.imprimir(html) }, close() {}, focus() {} };
  };
  window.print = () => Telefono.imprimir("");

  /* Una actualización no puede llevarse los datos. Al salir de cada página se anota un resumen de lo guardado, y al abrir la app recién actualizada
     se compara con lo que hay, antes de que la página cambie nada. Con «verificar», que manda update.py, el resultado se muestra siempre */
  const suma = (t) => { let h = 5381; for (let i = 0; i < t.length; i++) h = (Math.imul(h, 33) ^ t.charCodeAt(i)) >>> 0; return `${t.length}-${h.toString(36)}`; };
  const registros = () => Object.fromEntries(Object.keys(localStorage).map((k) => [k, suma(localStorage.getItem(k))]));
  // null si no se pudieron contar. Abrir una base que no existe la crearía vacía, y la página ya no podría armarla
  const contarFotos = async () => {
    try {
      if (!(await indexedDB.databases()).some((b) => b.name === "ea-verificacion")) return 0;
      return await new Promise((si) => {
        const p = indexedDB.open("ea-verificacion"); p.onerror = () => si(null);
        p.onsuccess = () => { const b = p.result, fin = (n) => { b.close(); si(n); }; if (!b.objectStoreNames.contains("fotos")) { fin(0); return; } const q = b.transaction("fotos").objectStore("fotos").count(); q.onsuccess = () => fin(q.result); q.onerror = () => fin(null); };
      });
    } catch (e) { return null; }
  };
  const son = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`, cargada = () => new Promise((si) => { if (document.readyState === "complete") si(); else addEventListener("load", () => setTimeout(si), { once: true }); });
  let fotos = null, lista = false;
  async function revisar() {
    const p = JSON.parse(Telefono.previa()), hoy = registros(), antes = p.antes ? JSON.parse(p.antes) : null; fotos = await contarFotos();
    const hay = `${son(Object.keys(hoy).length, "registro", "registros")}${fotos ? ` y ${son(fotos, "foto", "fotos")}` : ""}`; let texto = p.resultado, falta = false;
    if (p.actualizada) {
      const de = antes ? Object.keys(antes.registros) : [], perdidos = de.filter((k) => !(k in hoy)).length, menos = antes && fotos !== null && antes.fotos > fotos ? antes.fotos - fotos : 0, otros = de.some((k) => k in hoy && hoy[k] !== antes.registros[k]); falta = perdidos + menos > 0;
      texto = `Versión ${p.version}. ${falta ? `Después de actualizar faltan datos: ${[perdidos && son(perdidos, "registro", "registros"), menos && son(menos, "foto", "fotos")].filter(Boolean).join(" y ")}. Recupera tu proyecto con «Abrir», y tu práctica con el respaldo de «Mi avance».`
        : antes ? `Tus datos siguen ${otros ? "aquí" : "intactos"}: ${hay}${otros ? ". Algunos cambiaron después del último resumen" : ", iguales que antes de actualizar"}.`
          : `Encontré ${hay}. Es la primera vez que la app lleva este resumen: desde ahora los compara en cada actualización.`}`;
    }
    if (p.actualizada || p.pedida) Telefono.revisado(texto);
    lista = true; anotar(); await cargada();
    if (falta || p.pedida) alert(texto || `Hay ${hay}. No ha habido actualizaciones que comparar.`); else if (p.actualizada && antes) Telefono.decir(texto);
  }
  const anotar = () => { if (lista) Telefono.anotar(JSON.stringify({ registros: registros(), fotos })); };
  const irse = () => { anotar(); contarFotos().then((n) => { fotos = n; anotar(); }); };
  if (window === top) { window.revisarDatos = revisar; addEventListener("pagehide", anotar); document.addEventListener("visibilitychange", () => { if (document.hidden) irse(); }); revisar(); }
})();
