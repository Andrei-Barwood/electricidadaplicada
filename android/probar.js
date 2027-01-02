/* Prueba la app instalada en un teléfono o emulador conectado por adb: abre todas las páginas y usa los paneles de Android.
   Uso: node android/probar.js <sitio> [captura.png [app.apk]]     (con el APK prueba también a actualizar; Node 22 o superior; borra los datos de la app y la carpeta Download)
   Termina con 1 si algo falla y con 3 si se perdió la conexión con el teléfono. */
"use strict";
const { execFileSync } = require("child_process"), fs = require("fs"), path = require("path");
const APP = "app.electricidadaplicada", CASA = "https://appassets.androidplatform.net/", [sitio, captura, apk] = process.argv.slice(2);
const adb = (...a) => execFileSync("adb", a, { maxBuffer: 1 << 26, timeout: 60000, stdio: ["ignore", "pipe", "pipe"] }), sh = (c) => adb("shell", c).toString();
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let fallas = 0, termino = false, aProposito = false;
// Si la app se cierra a mitad de camino, las respuestas pendientes no llegan nunca y Node terminaría como si todo estuviera bien
function cortar(porque, codigo = 1) {
  if (termino) return;
  termino = true; console.log(`✗ La prueba se cortó: ${porque}`);
  try { console.log(adb("logcat", "-d", "-t", "4000").toString().split("\n").filter((l) => /AndroidRuntime|am_kill|lowmemorykiller|lmkd|ActivityManager.*(Kill|died|Force)|WebViewLoader|chromium|FATAL|DEBUG +:/.test(l)).slice(-25).join("\n")); } catch (e) { /* sin teléfono */ }
  process.exit(codigo);
}
process.on("exit", (n) => {
  if (termino) return;
  let sigue = true; try { adb("get-state"); } catch (e) { sigue = false; } // sin teléfono no hay nada que concluir de la app: 3 pide otro intento
  console.log(`✗ La prueba no llegó al final${sigue ? "" : ": se perdió la conexión con el teléfono"}`); process.exitCode = sigue ? n || 1 : 3;
});
process.on("unhandledRejection", (e) => cortar(e.stack || e, /no devices|offline|not found|ETIMEDOUT/.test(`${e.stderr || ""}${e.code || ""}`) ? 3 : 1));
const fin = () => { termino = true; process.exit(fallas ? 1 : 0); };
const anotar = (bien, que, detalle = "") => { console.log(`${bien ? "✓" : "✗"} ${que}${detalle ? `: ${detalle}` : ""}`); if (!bien) fallas++; };
async function hasta(segundos, f) { const tope = Date.now() + segundos * 1000; for (;;) { try { const r = await f(); if (r) return r; } catch (e) { /* todavía no */ } if (Date.now() > tope) return null; await espera(300); } }

/* ---------- La página, por el protocolo de DevTools ---------- */
async function conectar() {
  const pid = sh(`pidof ${APP}`).trim(); adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
  const p = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((x) => x.type === "page"), ws = new WebSocket(p.webSocketDebuggerUrl);
  await new Promise((si, no) => { ws.onopen = si; ws.onerror = no; });
  ws.onclose = () => {
    if (aProposito) return;
    let ahora; try { ahora = sh(`pidof ${APP} || true`).trim() || "ninguno"; } catch (e) { return cortar(`se perdió la conexión con el teléfono: ${String(e.stderr).trim()}`, 3); }
    cortar(`la app o su vista web se cerró (pid antes ${pid}, ahora ${ahora})`);
  };
  let n = 0; const pend = new Map(), eventos = [];
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { pend.get(m.id)(m); pend.delete(m.id); } else eventos.push(m); };
  const pedir = (method, params = {}) => new Promise((si) => { pend.set(++n, (m) => si(m.result || { error: m.error })); ws.send(JSON.stringify({ id: n, method, params })); });
  await pedir("Page.enable"); await pedir("Runtime.enable"); await pedir("Network.enable");
  const js = async (codigo) => { const r = await pedir("Runtime.evaluate", { expression: `(async () => { ${codigo} })()`, awaitPromise: true, returnByValue: true, userGesture: true }); return r.exceptionDetails ? `ERROR ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}` : r.result?.value; };
  const ir = async (pagina) => { eventos.length = 0; await pedir("Page.navigate", { url: CASA + pagina }); return hasta(30, async () => eventos.some((e) => e.method === "Page.loadEventFired") && (await js("return document.readyState")) === "complete"); };
  return { js, ir, eventos };
}

/* ---------- La pantalla, como la usa una persona ---------- */
// Se borra antes de pedirla: si el teléfono va lento y no la entrega, quedaría la anterior y se leería una pantalla que ya no está
function pantalla() { return [...sh("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml 2>/dev/null || true").matchAll(/<node [^>]*>/g)].map(([t]) => ({ texto: /text="([^"]*)"/.exec(t)[1], id: /resource-id="([^"]*)"/.exec(t)[1], caja: /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(t).slice(1).map(Number) })); }
async function tocar(q, segundos = 20) { const n = await hasta(segundos, () => pantalla().find(q)); if (!n) return false; const [a, b, c, d] = n.caja; sh(`input tap ${(a + c) >> 1} ${(b + d) >> 1}`); await espera(1200); return true; }
const ve = () => pantalla().map((n) => n.texto).filter(Boolean).slice(0, 14).join(" · "), arriba = () => (/topResumedActivity=.*? (\S+\/\S+)/.exec(sh("dumpsys activity activities")) || [])[1] || "";

(async () => {
  sh(`am force-stop ${APP}; pm clear ${APP}`); sh("rm -rf /sdcard/Download/*");
  console.log(`Android ${sh("getprop ro.build.version.release").trim()}, WebView ${(/versionName=(\S+)/.exec(sh("dumpsys package com.google.android.webview")) || [])[1]}`);
  sh(`am start -W -n ${APP}/.Principal --ez depurar true`);
  const w = await hasta(40, conectar); if (!w) { anotar(false, "La app abre", arriba()); console.log(adb("logcat", "-d", "-s", "AndroidRuntime:E").toString().slice(-2500)); fin(); }
  const { js, ir, eventos } = w; anotar(await hasta(20, async () => (await js("return document.readyState")) === "complete"), "La app abre");
  await espera(2500); if (captura) fs.writeFileSync(captura, adb("exec-out", "screencap", "-p"));

  const paginas = fs.readdirSync(sitio, { recursive: true }).filter((f) => f.endsWith(".html") && f !== "electricidad-aplicada.html").sort();
  for (const p of paginas) {
    if (!(await ir(p))) { anotar(false, p, "no terminó de cargar"); continue; }
    await espera(500);
    const malos = eventos.flatMap(({ method: m, params: x }) => m === "Runtime.exceptionThrown" ? [x.exceptionDetails.exception?.description || x.exceptionDetails.text] : m === "Network.responseReceived" && x.response.status >= 400 && !x.response.url.endsWith("/favicon.ico") ? [`${x.response.status} ${x.response.url}`] : m === "Network.requestWillBeSent" && /^https?:/.test(x.request.url) && !x.request.url.startsWith(CASA) ? [`pide ${x.request.url}`] : m === "Network.loadingFailed" && !x.canceled ? [`falla ${x.errorText}`] : []);
    if (!(await js("return document.body.innerText.trim().length"))) malos.push("página vacía");
    anotar(!malos.length, p, malos.slice(0, 3).join(" | "));
  }

  await ir("cargas.html"); await js("localStorage.setItem('ea-prueba', 'sí')"); await ir("tierra.html");
  anotar((await js("return localStorage.getItem('ea-prueba')")) === "sí", "Los datos pasan de una página a otra");
  anotar(await js("return (await Proyecto.fotos('readwrite', (s) => s.put({ id: 1 }))) !== null"), "Guarda fotos");
  anotar(await js("await document.fonts.load('600 16px \"IBM Plex Sans\"'); return document.fonts.check('600 16px \"IBM Plex Sans\"')"), "Tipografías locales");
  sh("input keyevent BACK"); anotar(await hasta(8, async () => (await js("return location.pathname")) === "/cargas.html"), "El botón Atrás vuelve a la página anterior");

  js("window.__c = confirm('¿Seguir?')"); const toco = await tocar((n) => n.id === "android:id/button1", 10);
  anotar(toco && (await js("return window.__c")) === true, "Diálogos", toco ? "" : ve());

  // Un toque se puede perder si el teléfono va lento: se repite hasta que el panel se cierra, como haría una persona
  const panel = () => /documentsui/.test(arriba()), tarea = () => (/topResumedActivity=ActivityRecord\{(\S+)/.exec(sh("dumpsys activity activities")) || [])[1];
  async function aceptar() {
    if (!(await hasta(20, panel))) return false;
    const este = tarea();
    for (let i = 0; i < 6; i++) { await tocar((n) => /^(save|guardar)$/i.test(n.texto) || n.id === "android:id/button1", 15); if (await hasta(5, () => tarea() !== este)) return true; }
    return false;
  }
  const llego = (nombre) => hasta(10, () => Number(sh(`stat -c %s "/sdcard/Download/${nombre}" 2>/dev/null || true`)) > 0);
  const guardar = async (accion, nombre) => { await js(accion); const hay = (await aceptar()) && (await llego(nombre)); anotar(hay, `Guarda ${nombre}`, hay ? "" : `${arriba()} ${ve()}`); return hay ? sh(`head -c 60 "/sdcard/Download/${nombre}"`) : ""; };
  anotar((await guardar("new jspdf.jsPDF().text('Prueba', 20, 20).save('memoria.pdf')", "memoria.pdf")).startsWith("%PDF"), "El PDF llega entero");
  // Dos guardados seguidos abren dos paneles, uno sobre otro: cada uno debe llevar lo suyo
  await js("for (const n of ['uno', 'dos']) new jspdf.jsPDF().text(n, 20, 20).save(n + '.pdf')"); await espera(4000);
  const dos = (await aceptar()) && (await aceptar()) && (await llego("uno.pdf")) && (await llego("dos.pdf"));
  anotar(dos && ["uno", "dos"].every((n) => sh(`cat /sdcard/Download/${n}.pdf`).includes(`(${n}) Tj`)), "Dos guardados seguidos llegan enteros", dos ? "" : `${sh("ls -l /sdcard/Download")} ${arriba()}`);
  await js("Proyecto.guardar({ nombre: 'Casa de prueba' })");
  const json = `casa-de-prueba-${await js("const d = new Date(), dos = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`")}.json`;
  anotar((await guardar("document.querySelector('[data-a=guardar]').click()", json)).includes("electricidad-aplicada"), "El proyecto llega entero");

  // Abrir lo guardado: se borra el proyecto y vuelve desde el archivo
  await js("localStorage.clear()"); await ir("cargas.html"); await js("document.querySelector('.archivo input[type=file]').click()");
  const eligio = await tocar((n) => n.texto === json, 15), detalle = eligio ? "" : `${arriba()} ${ve()}`;
  // Quedó la foto de prueba, así que la página pregunta antes de reemplazar
  await hasta(8, () => js("const b = document.querySelector('dialog[open] [data-d=seguir]'); if (b) b.click(); return Boolean(b)"));
  anotar(await hasta(10, async () => (await js("return Proyecto.leer().nombre")) === "Casa de prueba"), "Abre un proyecto guardado", detalle);

  // El patio 3D de subestaciones. Sin WebGL tiene que quedar el plano 2D
  await ir("SubstationTopologySim/index.html#libre/SINGLE_BUS"); await espera(800);
  const patio = await js("const a = window.__substationApp, d = a?.patio?.activa && a.patio.datos(); if (d) return d.equipos > 20 && d.equipos === a.networkModel.components.size && d.ramas === a.networkModel.connections.length ? 'patio' : JSON.stringify(d); const plano = document.querySelector('.canvas-viewport'); return a?.sin3d && plano && getComputedStyle(plano).visibility === 'visible' ? 'queda el plano 2D, ' + a.sin3d : 'ni patio ni plano'");
  anotar(patio === "patio" || String(patio).startsWith("queda el plano 2D"), "Abre el patio de subestaciones", patio === "patio" ? "" : String(patio));

  // Las láminas A1: Python escribe el DXF adentro de la página. Si no pudiera, bajaría solo el PDF
  for (const [pagina, boton, estado, nombre] of [["simulador-solar.html", "#exporta button", "#exporta p", "solar-1-A1.zip"], ["SubstationTopologySim/index.html#libre/SINGLE_BUS", "#btn-export-dxf", "#export-estado", "subestacion-single-bus-A1.zip"]]) { // la segunda carga todo desde otra carpeta
    await ir(pagina); await espera(800);
    const zip = await guardar(`document.getElementById('btn-autocomplete')?.click(); const b = document.querySelector('${boton}'); b.click(); for (let i = 0; i < 100 && b.disabled; i++) await new Promise((r) => setTimeout(r, 500))`, nombre);
    anotar(zip.startsWith("PK"), `Exporta ${nombre}`, zip.startsWith("PK") ? "" : await js(`return document.querySelector('${estado}').textContent`));
  }

  await ir("verificacion.html"); await js("document.getElementById('archivo').click()");
  const menu = await hasta(10, () => !arriba().startsWith(APP) && arriba()); await espera(2000); if (captura) fs.writeFileSync(captura.replace(".png", "-fotos.png"), adb("exec-out", "screencap", "-p"));
  anotar(menu, "Agregar fotos muestra la cámara y la galería", menu || arriba()); sh("input keyevent BACK"); await espera(1000);
  anotar(await hasta(8, () => arriba().startsWith(APP)), "Cancelar vuelve a la app", arriba());

  await ir("industrial.html"); await espera(800); await js("document.getElementById('btn-export-pdf').click()");
  const imp = await hasta(20, () => /printspooler/.test(arriba())); anotar(imp, "Imprime el diagrama industrial", imp ? "" : `${arriba()} ${ve()}`); sh("input keyevent BACK"); await espera(1500);

  await ir("index.html"); const boton = await js("const p = document.getElementById('version-app'), a = p.querySelector('a'), c = p.getBoundingClientRect(); return JSON.stringify([!p.hidden && c.height > 0 && c.bottom <= innerHeight, a.href])"), instalada = (/versionName=(\S+)/.exec(sh(`dumpsys package ${APP}`)) || [])[1];
  anotar(boton === JSON.stringify([true, `https://electricidadaplicada.app/actualizar?app=android&v=${instalada}`]), "La portada trae el botón para buscar actualización", boton);

  await ir("index.html"); await js("const a = document.querySelector('a[href*=\"wa.me\"]'); a.scrollIntoView(); a.click()"); await espera(2500);
  sh(`am start -n ${APP}/.Principal`); await espera(800); anotar((await js("return location.pathname")) === "/index.html", "Los enlaces a internet no se abren dentro de la app");

  if (captura) { sh("input keyevent HOME"); await espera(1200); sh("input swipe 540 1900 540 500 300"); await espera(2500); fs.writeFileSync(captura.replace(".png", "-apps.png"), adb("exec-out", "screencap", "-p")); }
  // Android puede cerrar la app por memoria mientras se elige la carpeta: el archivo tiene que llegar igual
  sh(`am start -n ${APP}/.Principal`); await espera(1000); await ir("cargas.html"); await js("new jspdf.jsPDF().text('tres', 20, 20).save('tres.pdf')");
  let antes = "";
  if (await hasta(20, panel)) {
    // El sistema solo cierra apps ya detenidas, que alcanzaron a guardar su estado
    await hasta(25, () => /state=STOPPED/.test(sh(`dumpsys activity activities | grep -A40 "Hist .*${APP}/.Principal"`)));
    antes = sh(`dumpsys activity activities | grep -A60 "Hist .*${APP}/.Principal" | grep -oE "state=[A-Z]+|mHaveState=[a-z]+|launchMode=[0-9]+" | sort -u | tr "\\n" " "; su 0 ls -l /data/data/${APP}/cache | grep guardar; true`); aProposito = true; sh(`am kill ${APP}; sleep 1; p=$(pidof ${APP}) && su 0 kill -9 $p; true`); await espera(1500);
  }
  const murio = !sh(`pidof ${APP} || true`).trim(), tres = (await aceptar()) && (await llego("tres.pdf"));
  const entero = murio && tres && sh("cat /sdcard/Download/tres.pdf").includes("(tres) Tj"); anotar(entero, "Guarda aunque Android haya cerrado la app", entero ? "" : `${murio ? "" : "no se cerró; "}${tres ? "" : `${antes} | ${sh(`stat -c "%n %s" /sdcard/Download/tres.pdf; su 0 ls -l /data/data/${APP}/cache | grep guardar; logcat -d | grep -E "am_|ActivityTaskManager|Principal|electricidadaplicada" | tail -14`)}`}`);
  // Actualizar conserva los datos, y la app lo comprueba al abrir. Con un diálogo a la vista la página no responde: se lee la pantalla
  if (apk) {
    aProposito = true;
    const partir = (mas = "") => sh(`am start -W -n ${APP}/.Principal --ez depurar true ${mas}`), dice = () => hasta(45, () => pantalla().map((n) => n.texto).find((t) => /^Versión .*datos/.test(t))), anotado = () => sh(`su 0 grep -o 'resultado">[^<]*' /data/data/${APP}/shared_prefs/registro.xml || true`).trim();
    await espera(6000); // la app acaba de volver a abrirse: cerrarla mientras parte deja una caída que nadie vería usándola
    sh(`am force-stop ${APP}`); partir(); const a = await hasta(40, conectar); aProposito = false; await a.ir("cargas.html");
    await a.js("localStorage.setItem('ea-prueba', 'otra vez'); await Proyecto.fotos('readwrite', (s) => s.put({ id: 1 }))"); await a.ir("tierra.html"); sh("input keyevent HOME"); await espera(4000);
    aProposito = true; adb("install", "-r", apk); partir("--ez verificar true"); const bien = await dice(); anotar(/siguen intactos: \d+ registros? y 1 foto, iguales/.test(bien), "Actualizar conserva los datos, y la app lo comprueba", bien || `${ve()} | La app anotó: ${anotado()}`);
    await tocar((n) => n.id === "android:id/button1", 10); sh("input keyevent HOME"); await espera(4000);
    // Si de verdad faltaran, tiene que decirlo
    sh(`am force-stop ${APP}; su 0 rm -rf "/data/data/${APP}/app_webview/Default/Local Storage"`); adb("install", "-r", apk); partir("--ez verificar true");
    const falta = await dice(); anotar(/faltan datos: \d+ registro/.test(falta), "Si faltan datos, la app avisa", `${falta || ve()} | La app anotó: ${anotado()}`); await tocar((n) => n.id === "android:id/button1", 10);
  }

  const caidas = adb("logcat", "-d", "-s", "AndroidRuntime:E").toString(); anotar(!caidas.includes(APP), "Sin caídas", caidas.includes(APP) ? caidas.split(/(?=^.*FATAL EXCEPTION)/m).filter((c) => c.includes(APP)).map((c) => c.split("\n").slice(0, 14).join("\n")).join("\n…\n").slice(0, 3000) : "");
  console.log(fallas ? `${fallas} fallas.` : "Todo bien."); fin();
})();
