/* Descargar o actualizar la app. El botón de la app llega aquí con ?app=android&v=1.2.1: se compara con lo que está publicado de verdad en GitHub,
   que es lo que se va a bajar, y no con el número del código. Sin esos datos, la página sirve para bajarla por primera vez. */
const Actualizar = (() => {
  "use strict";

  const REPO = "Andrei-Barwood/electricidadaplicada", LISTA = `https://api.github.com/repos/${REPO}/releases?per_page=30`, ULTIMA = `https://github.com/${REPO}/releases/latest/download/`;
  const APPS = { android: { nombre: "Android", marca: "android-v", archivo: "Electricidad-Aplicada.apk" }, mac: { nombre: "Mac", marca: "app-v", archivo: "Electricidad-Aplicada-macos.zip" } };
  const partes = (v) => String(v).split(".").map((n) => parseInt(n, 10) || 0), valida = (v) => /^\d+(\.\d+){1,3}$/.test(v || "");
  // Mayor que cero si a es más nueva que b. 1.10 es más nueva que 1.9
  function comparar(a, b) { const x = partes(a), y = partes(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; }
  // La publicación más nueva que ya trae su archivo
  function elegir(publicadas, app) {
    const { marca, archivo } = APPS[app]; return (Array.isArray(publicadas) ? publicadas : []).filter((p) => !p.draft && !p.prerelease && String(p.tag_name).startsWith(marca)).map((p) => ({ version: p.tag_name.slice(marca.length), url: ((p.assets || []).find((a) => a.name === archivo) || {}).browser_download_url, notas: p.html_url })).filter((p) => valida(p.version) && p.url).sort((a, b) => comparar(b.version, a.version))[0] || null;
  }
  // Qué se le dice a la persona. nueva: null si no se pudo averiguar
  function estado(tengo, nueva) {
    if (!nueva) return { titulo: "No pude ver cuál es la última versión", texto: `${valida(tengo) ? `Tienes la ${tengo}. ` : ""}Quizás no hay conexión, o GitHub está ocupado. Prueba de nuevo en un rato, o baja la última igual: si ya la tenías, no pasa nada.`, bajar: "Descargar la última" };
    if (!valida(tengo)) return { titulo: "Lleva la app contigo", texto: `La última versión es la ${nueva.version}. Funciona sin conexión.`, bajar: `Descargar la ${nueva.version}` };
    if (comparar(nueva.version, tengo) > 0) return { titulo: `Ya salió la ${nueva.version}`, texto: `Tienes la ${tengo}. Se instala encima y conserva tus datos.`, bajar: `Descargar la ${nueva.version}` };
    return { titulo: "Tienes la última versión", texto: `Es la ${tengo}. No hay nada que hacer.`, bajar: "" };
  }
  return { APPS, LISTA, ULTIMA, comparar, elegir, estado, valida };
})();
if (typeof module !== "undefined") module.exports = Actualizar;
else (async () => {
  const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), A = Actualizar, v = q.get("v"), pedida = Object.hasOwn(A.APPS, q.get("app") || "") ? q.get("app") : null;
  let app = pedida || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints < 2 ? "mac" : "android"), publicadas = null;
  function pintar() {
    const nueva = A.elegir(publicadas, app), e = A.estado(app === pedida ? v : null, nueva);
    $("titulo").textContent = e.titulo; $("texto").textContent = e.texto; $("bajar").hidden = !e.bajar; $("bajar").textContent = e.bajar; $("bajar").href = nueva ? nueva.url : A.ULTIMA + A.APPS[app].archivo; $("notas").hidden = !(nueva && e.bajar); if (nueva) $("notas").href = nueva.notas;
    document.querySelectorAll("[data-app]").forEach((x) => { x.hidden = !e.bajar || x.dataset.app !== app; }); $("otra").textContent = app === "mac" ? "Es para un teléfono Android" : "Es para una Mac"; document.body.dataset.listo = "";
  }
  $("otra").addEventListener("click", () => { app = app === "mac" ? "android" : "mac"; pintar(); $("titulo").focus(); });
  try { const r = await fetch(A.LISTA, { headers: { Accept: "application/vnd.github+json" } }); if (r.ok) publicadas = await r.json(); } catch (e) { /* sin conexión: estado() lo dice */ }
  pintar();
})();
