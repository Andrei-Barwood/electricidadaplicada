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
})();
