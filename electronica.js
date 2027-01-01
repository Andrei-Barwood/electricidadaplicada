/* Laboratorio de electrónica: la página, el plano 2D, los instrumentos y el avance. La parte eléctrica está en
   banco-electronica.js y calculo-circuito.js; los proyectos, en proyectos-electronica-*.js; los dibujos 2D, en
   dibujos-electronica.js, y la vista 3D, en electronica3d.js, que usa las acciones de Laboratorio. */
const Laboratorio = (() => {
  "use strict";
  const { Banco, nombrePunto, partir, mayus, CABLE } = BancoElectronica, { volts, conArticulo } = PartesElectronica, D = DibujosElectronica, $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const BLOQUES = ["Protoboard pura", "Primeros pasos con Arduino", "Sensores y pantallas", "Actuadores y control", "Comunicación y memoria", "Audio, música y geometría", "Medición eléctrica", "IoT y redes", "Avanzado"];
  const PROYECTOS = [typeof ProyectosElectronica1 !== "undefined" && ProyectosElectronica1, typeof ProyectosElectronica2 !== "undefined" && ProyectosElectronica2, typeof ProyectosElectronica3 !== "undefined" && ProyectosElectronica3, typeof ProyectosElectronica4 !== "undefined" && ProyectosElectronica4, typeof ProyectosElectronica5 !== "undefined" && ProyectosElectronica5, typeof ProyectosElectronica6 !== "undefined" && ProyectosElectronica6, typeof ProyectosElectronica7 !== "undefined" && ProyectosElectronica7, typeof ProyectosElectronica8 !== "undefined" && ProyectosElectronica8, typeof ProyectosElectronica9 !== "undefined" && ProyectosElectronica9].filter(Boolean).flat(), CLAVE = "ea-electronica", dedo = matchMedia("(pointer: coarse)"), svg = $("plano");

  const app = { b: null, p: null, modo: "montar", mano: null, elegida: null, sondas: { negra: null, roja: null }, metas: [], sobre: null, cableMalo: null, lugares: new Map(), vertical: false, vista3d: null, ritmo: 1 };
  let historia = [], vista = null, todo = null, dicho = "", corrientes = new Map(), guardado = leerGuardado();

  /* ---------- Guardar ---------- */

  function leerGuardado() { try { const g = JSON.parse(localStorage.getItem(CLAVE)); return { hechos: [], mesas: {}, ...g }; } catch (e) { return { hechos: [], mesas: {} }; } }
  function guardar() { guardado.mesas[app.p.id] = app.b.foto(); guardado.ultimo = app.p.id; try { localStorage.setItem(CLAVE, JSON.stringify(guardado)); } catch (e) { /* sin almacenamiento */ } }

  /* ---------- Lugares: la protoboard al centro y las partes de mesa alrededor ---------- */

  function disponer() {
    const { b } = app, mesa = b.puestas.filter((p) => p.mesa), P = b.placa; app.lugares.clear(); app.vertical = $("banco").clientWidth < 760; const AIRE = 2.6;
    if (app.vertical) { let x = 0; const alto = Math.max(0, ...mesa.map((p) => p.mesa.h)), ancho = mesa.reduce((s, p) => s + p.mesa.w + 2, -2); x = Math.max(0, (P.ancho - ancho) / 2); mesa.forEach((p) => { app.lugares.set(p.id, { x, y: -AIRE - alto + (alto - p.mesa.h) }); x += p.mesa.w + 2; }); if (P.ancho < ancho) { const corre = (P.ancho - ancho) / 2; app.lugares.forEach((l) => { l.x += corre; }); } }
    else {
      const ancha = (p) => p.mesa.w >= p.mesa.h * 1.7 && p.mesa.w > 12 && !p.c.aLado && !(app.p.aLado || []).includes(p.id), arriba = mesa.filter(ancha), lado = mesa.filter((p) => !ancha(p)), pila = lado.reduce((t, p) => t + p.mesa.h + 2, -2), izquierda = [], abajo = []; let x = 0, tope = 0, alta = 0; arriba.forEach((p) => { if (x && x + p.mesa.w > P.ancho + 2) { x = 0; tope -= alta + 2; alta = 0; } alta = Math.max(alta, p.mesa.h); app.lugares.set(p.id, { x, y: tope - AIRE - p.mesa.h }); x += p.mesa.w + 2; }); const cima = arriba.length ? Math.min(...arriba.map((p) => app.lugares.get(p.id).y)) : 0;
      // Si la columna de la izquierda queda muy alta, lo que sigue pasa a una fila bajo la protoboard
      let suma = 0; lado.forEach((p) => { if (pila > 44 && suma && (abajo.length || suma + p.mesa.h > 46)) abajo.push(p); else { izquierda.push(p); suma += p.mesa.h + 2; } }); x = 0; let piso = P.alto + AIRE, fila = 0; abajo.forEach((p) => { if (x && x + p.mesa.w > (app.p.fila || P.ancho + 18)) { x = 0; piso += fila + 2; fila = 0; } app.lugares.set(p.id, { x: x + (p.mesa.saliente || 0), y: piso }); x += p.mesa.w + 2; fila = Math.max(fila, p.mesa.h); });
      const alto = izquierda.reduce((s, p) => s + p.mesa.h + 2, -2), medio = (P.alto + cima) / 2; let y = alto < P.alto - cima ? cima : medio - alto / 2; izquierda.forEach((p) => { app.lugares.set(p.id, { x: -AIRE - p.mesa.w, y }); y += p.mesa.h + 2; });
    }
    const x0 = Math.min(-0.6, ...mesa.map((p) => app.lugares.get(p.id).x - (p.mesa.saliente || 0))), y0 = Math.min(-1.3, ...[...app.lugares.values()].map((l) => l.y)), x1 = Math.max(P.ancho + 0.6, ...mesa.map((p) => app.lugares.get(p.id).x + p.mesa.w)), y1 = Math.max(P.alto + 1.3, ...mesa.map((p) => app.lugares.get(p.id).y + p.mesa.h));
    app.marco = { x: x0 - 0.9, y: y0 - 0.9, w: x1 - x0 + 1.8, h: y1 - y0 + 1.8 };
  }
  // Lugar de un agujero o de un borne de mesa
  function lugar(punto) { const h = app.b.placa.agujeros.get(punto); if (h) return h; const [id, pata] = partir(punto), p = app.b.parte(id); if (p.agujeros) return app.b.placa.agujeros.get(p.agujeros[pata]); const l = app.lugares.get(id), [x, y] = p.mesa.bornes[p.c.patas.indexOf(pata)]; return { id: punto, x: l.x + x, y: l.y + y }; }
  function puntoCerca(x, y, radio = dedo.matches ? 1.15 : 0.62) {
    const meta = app.metas.map((m) => [Math.hypot(lugar(m).x - x, lugar(m).y - y), m]).sort((a, b) => a[0] - b[0])[0]; if (meta && meta[0] < Math.max(radio, 1.3)) return meta[1];
    let mejor = null, d = radio; const ver = (id, px, py, extra = 0) => { const q = Math.hypot(px - x, py - y) - extra; if (q < d) { d = q; mejor = id; } };
    app.b.placa.agujeros.forEach((h) => ver(h.id, h.x, h.y)); app.b.puestas.forEach((p) => { if (p.mesa) p.c.patas.forEach((k) => { const q = lugar(`${p.id}.${k}`); ver(`${p.id}.${k}`, q.x, q.y, p.mesa.paso ? 0 : 0.4); }); }); return mejor;
  }

  /* ---------- Acciones: las mismas para el plano, el 3D y el teclado ---------- */

  const decir = (t) => { dicho = t; $("indicacion").textContent = t; };
  function pista() {
    const { mano, modo, b } = app; if (modo === "borrar") return "Toca un cable o una parte para quitarla."; if (modo === "medir") return app.sondas.negra ? (app.sondas.roja ? "" : "Ahora toca el punto que quieres medir.") : "Toca el punto de referencia. Normalmente es el negativo.";
    if (mano && mano.id) { const p = b.parte(mano.id), n = p.c.nombre(p.o), k = p.c.patas; if (!p.c.flexible) return `${mayus(n)}: toca el agujero de la pata ${k[0]}.`; const q = mano.primera ? k[1] : k[0]; return `${mayus(n)}: toca dónde va ${p.c.simetrica ? (mano.primera ? "la otra pata" : "una pata") : `el ${p.c.textos[q]}`}.`; }
    if (mano) return `Cable desde ${nombrePunto(b, mano.a)}. Toca el otro extremo.`; const faltan = Object.keys(app.p.montaje).some((id) => !b.parte(id).puesta); return faltan ? "Elige una parte y toca los agujeros donde va. Para un cable, toca un punto y después el otro." : b.completo ? "Circuito completo. Prueba los experimentos." : "Para un cable, toca un punto y después el otro.";
  }
  function anotar() { historia.push(app.b.foto()); if (historia.length > 100) historia.shift(); }
  // Hace un cambio en el banco; si no se puede, dice por qué y no queda anotado
  function cambiar(f) { anotar(); const motivo = f(); if (motivo) { const antes = historia.pop(); app.b.revelar(antes); pintar(); decir(motivo); return false; } app.metas = []; app.cableMalo = null; app.b.avanzar(1); guardar(); pintar(); decir(pista()); return true; }
  function soltar() { app.mano = null; app.metas = []; app.cableMalo = null; }

  // Un agujero ocupado sirve igual si queda otro libre en su columna
  function libreEn(punto) { const { b } = app; if (!b.ocupado(punto)) return punto; const h = b.placa.agujeros.get(punto); if (!h) return punto; const l = [...b.placa.agujeros.values()].filter((q) => q.tira === h.tira && !b.ocupado(q.id)).sort((a, c) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(c.x - h.x, c.y - h.y)); return l.length ? l[0].id : null; }
  function tender(a, b) { const p = libreEn(a), q = libreEn(b); soltar(); if (!p || !q) { pintar(); decir("Esa columna ya no tiene agujeros libres."); return; } cambiar(() => app.b.unir(p, q)); }
  function tocarPunto(punto) {
    const { b, modo, mano } = app;
    if (modo === "medir") { const s = app.sondas; if (!s.negra || (s.negra && s.roja && punto === s.negra)) { s.negra = punto; s.roja = null; } else s.roja = punto; pintarEncima(); medir(); return; }
    if (modo === "borrar") { const w = b.cables.find((q) => q.a === punto || q.b === punto); if (w) cambiar(() => b.quitarCable(w)); return; }
    if (mano && mano.id) {
      const p = b.parte(mano.id); if (!b.placa.agujeros.has(punto)) { decir("Esa parte va en la protoboard."); return; }
      if (p.c.flexible && !mano.primera) { if (b.ocupado(punto)) { decir(`El agujero ${punto} ya está ocupado.`); return; } mano.primera = punto; pintarEncima(); decir(pista()); return; }
      const donde = p.c.flexible ? `${mano.primera} ${punto}` : `${punto} r${mano.giro || 0}`, id = mano.id; if (cambiar(() => b.colocar(id, donde))) { soltar(); app.elegida = id; pintar(); decir(pista()); } else if (p.c.flexible) { app.mano = { id }; pintarEncima(); } return;
    }
    if (mano) { if (mano.a === punto) { soltar(); pintarEncima(); decir(pista()); } else tender(mano.a, punto); return; }
    const libre = libreEn(punto); if (!libre) { decir("Esa columna ya no tiene agujeros libres."); return; } app.mano = { a: libre }; app.elegida = null; pintarEncima(); pintarFicha(); decir(pista());
  }
  function tocarParte(id) {
    const { b } = app, p = b.parte(id); if (app.modo === "borrar") { if (p.mesa) { decir("Esa parte es fija en este proyecto."); return; } if (app.elegida === id) app.elegida = null; cambiar(() => b.quitarParte(id)); return; }
    soltar(); app.elegida = app.elegida === id && !(p.mando && p.mando.tipo === "llave" && !p.mesa) ? null : id; if (p.mando && p.mando.tipo === "llave" && !p.mesa) { mandar(id, !p.o[p.mando.clave]); return; } pintarBandeja(); pintarEncima(); pintarFicha(); decir(pista());
  }
  function mandar(id, valor) { app.b.mover(id, valor); if (!app.b.parte(id).mesa) app.elegida = id; guardar(); app.b.avanzar(1); pintar(); }
  function apretar(id, si) { const p = app.b.parte(id); if (p.o[p.mando.clave] === si) return; app.b.mover(id, si); const f = $("mandos").querySelector(`[data-de="${id}"]`); if (f) f.classList.toggle("dentro", si); }
  // Partes con teclas propias, como un control remoto o un teclado: la tecla se aprieta sobre el dibujo o en los mandos
  function teclear(id, tecla, si) { const p = app.b.parte(id); if (app.b.sucio) app.b.avanzar(0.01); p.c.tecla(p, app.b, tecla, si); document.querySelectorAll(`#mandos [data-tecla-de="${id}"][data-tecla="${CSS.escape(tecla)}"]`).forEach((q) => q.classList.toggle("dentro", si)); }
  // Objetos que se mueven con la mano. toma() dice si se agarró; arrastra() recibe el lugar en unidades de la parte
  function agarrar(id, x, y) { const p = id && app.modo === "montar" && !app.mano && app.b.parte(id); return Boolean(p && p.c.toma && p.c.toma(p, x, y, app.b)); }
  function arrastrar(id, x, y, fin) { const p = app.b.parte(id); if (fin) { if (p.c.suelta) p.c.suelta(p, app.b); $("mandos")._clave = null; pintarMandos(); guardar(); return; } p.c.arrastra(p, app.b, x, y); }
  function fondo() { soltar(); app.elegida = null; pintarBandeja(); pintarEncima(); pintarFicha(); decir(pista()); }

  // Cuando el primer grupo de una fila quedó bien, los demás iguales se montan de un toque
  function repetible() { const { b, p } = app, r = p.repite; return r && r.partes.every((id) => b.parte(id).puesta) && r.cables.every((i) => b.red(p.cables[i][0]) === b.red(p.cables[i][1])) && Object.keys(p.montaje).some((id) => !b.parte(id).puesta); }
  function repetir() { const { b } = app; soltar(); cambiar(() => { for (let k = 0, s; k < 200 && (s = b.siguiente()) && s.tipo !== "codigo"; k++) { const e = b.hacerPaso(s); if (e) return e; } return null; }); }

  function pasoSiguiente() {
    const { b } = app, s = b.siguiente(); if (!s) { soltar(); pintar(); decir(b.completo ? "Ya no falta nada." : "Las conexiones están completas. Revisa lo que dice la tarjeta de abajo."); return; }
    const mismo = app.propuesta && JSON.stringify([s.tipo, s.id, s.lugar, s.a, s.b]) === app.propuesta && (app.metas.length || app.cableMalo || s.tipo === "codigo"); app.modo = "montar"; marcarModo();
    if (mismo) { app.propuesta = null; soltar(); cambiar(() => b.hacerPaso(s)); if (editor && s.tipo === "codigo") editor.refrescar(); return; } soltar(); app.propuesta = JSON.stringify([s.tipo, s.id, s.lugar, s.a, s.b]); const luego = " Hazlo tú, o toca de nuevo «Siguiente paso»."; let t;
    if (s.tipo === "sobra") { app.cableMalo = s.cable; t = "El cable marcado junta dos puntos que van separados. Quítalo."; }
    else if (s.tipo === "parte") { const p = b.parte(s.id), l = Object.entries(s.agujeros), nombre = p.c.nombre(p.o); app.mano = { id: s.id, giro: Number((s.lugar.split(" r")[1] || 0)) }; app.metas = p.c.flexible ? l.map(([, h]) => h) : [l[0][1]]; t = `Pon ${conArticulo(nombre)}` + (!p.c.flexible ? ` con su pata ${l[0][0]} en ${l[0][1]}.` : p.c.simetrica ? ` entre ${l[0][1]} y ${l[1][1]}.` : `: ${p.c.textos[l[0][0]]}, en ${l[0][1]}; ${p.c.textos[l[1][0]]}, en ${l[1][1]}.`); }
    else if (s.tipo === "codigo") t = "El montaje está listo. Falta que el programa cumpla la revisión: corrígelo y cárgalo, o usa el de la solución.";
    else { app.metas = [s.a, s.b]; t = `Une ${nombrePunto(b, s.a)} con ${nombrePunto(b, s.b)}.`; }
    pintar(); decir(t + luego);
  }

  /* ---------- Plano 2D ---------- */

  const px = (n) => Math.round(n * 1000) / 1000;
  function encuadrar() { const ancho = $("banco").clientWidth; svg.style.height = `${Math.round(clamp((ancho * app.marco.h) / app.marco.w, 230, innerHeight * 0.7))}px`; const r = svg.getBoundingClientRect(), m = app.marco, a = Math.max(1, r.width) / Math.max(1, r.height); const w = Math.max(m.w, m.h * a), h = w / a; todo = { x: m.x - (w - m.w) / 2, y: m.y - (h - m.h) / 2, w, h }; vista = { ...todo }; ponerVista(); }
  function ponerVista() { svg.setAttribute("viewBox", `${px(vista.x)} ${px(vista.y)} ${px(vista.w)} ${px(vista.h)}`); }
  function acercar(f, cx = vista.x + vista.w / 2, cy = vista.y + vista.h / 2) { const w = clamp(vista.w * f, todo.w / 7, todo.w), k = w / vista.w; vista = { x: cx - (cx - vista.x) * k, y: cy - (cy - vista.y) * k, w, h: vista.h * k }; limitar(); }
  function limitar() { const mx = todo.w - vista.w, my = todo.h - vista.h; vista.x = clamp(vista.x, todo.x, todo.x + mx); vista.y = clamp(vista.y, todo.y, todo.y + my); ponerVista(); }
  const alPlano = (e) => { const r = svg.getBoundingClientRect(); return { x: vista.x + ((e.clientX - r.left) / r.width) * vista.w, y: vista.y + ((e.clientY - r.top) / r.height) * vista.h }; };

  function puntosDe(p) { if (p.mesa) return app.lugares.get(p.id); return p.c.patas.map((k) => app.b.placa.agujeros.get(p.agujeros[k])); }
  const estadoDe = (p) => `${D.ESTADO[p.tipo] ? D.ESTADO[p.tipo](p, app.b) : ""}|${p.dano ? 1 : 0}`;
  function pintarPlano() {
    const { b } = app; svg.innerHTML = `<defs>${D.DEFS}</defs><g class="placa">${D.placa(b.placa)}</g><rect class="penumbra" x="-50" y="-50" width="200" height="200" fill="#0b0c18" opacity="0"/><g class="uniones"></g><g class="tiras"></g><g class="partes"></g><g class="cables"></g><g class="encima"></g>`;
    svg.querySelector(".uniones").innerHTML = $("por-dentro").getAttribute("aria-pressed") === "true" ? D.uniones(b.placa) : ""; const g = svg.querySelector(".partes");
    // Lo de mesa y lo bajo primero; lo alto, encima
    b.puestas.slice().sort((p, q) => (p.c.alto || 0) - (q.c.alto || 0)).forEach((p) => { const n = document.createElementNS("http://www.w3.org/2000/svg", "g"); n.setAttribute("class", "parte"); n.dataset.parte = p.id; n.innerHTML = D.DIBUJOS[p.tipo](p, puntosDe(p), b); n._estado = estadoDe(p); g.append(n); });
    svg.querySelector(".cables").innerHTML = b.cables.map((w, i) => { const d = D.trazoCable(lugar(w.a), lugar(w.b), i); return `<path class="cable borde" d="${d}"/><path class="cable" d="${d}" stroke="${CABLE[w.color]}"/><path class="flujo" d="${d}" data-i="${i}"/><path class="toque" d="${d}" data-i="${i}"/>${[w.a, w.b].map((q) => D.circulo(lugar(q).x, lugar(q).y, 0.3, CABLE[w.color], 'stroke="#00000050" stroke-width=".1" pointer-events="none"')).join("")}`; }).join("");
    svg.classList.toggle("borrando", app.modo === "borrar"); pintarEncima();
  }
  function pintarEncima() {
    const { b, mano } = app, g = svg.querySelector(".encima"); if (!g) return; let s = ""; const tiras = new Set(), anillo = (q, c = "meta", r = 0.62) => { const l = lugar(q); s += `<circle class="${c}" cx="${l.x}" cy="${l.y}" r="${r}"/>`; };
    app.metas.forEach((m) => { if (!(mano && mano.primera === m)) anillo(m); }); if (mano && mano.a) anillo(mano.a, "elegida", 0.55); if (mano && mano.primera) anillo(mano.primera, "elegida", 0.55); if (app.sobre) { tiras.add(app.sobre); anillo(app.sobre, "elegida", 0.45); } if (mano && mano.a) tiras.add(mano.a);
    if (mano && mano.id && app.sobre && !b.parte(mano.id).c.flexible) { const h = b.huella(b.parte(mano.id), app.sobre, mano.giro || 0); if (h) Object.values(h).forEach((q) => anillo(q, "elegida", 0.45)); }
    if (mano && app.cursor && (mano.a || mano.primera)) { const a = lugar(mano.a || mano.primera); s += `<path class="fantasma" d="M${a.x} ${a.y}L${app.cursor.x} ${app.cursor.y}" stroke="#0a8fb0" stroke-width=".3" stroke-linecap="round" stroke-dasharray=".6 .5"/>`; }
    if (app.cableMalo) s += `<path class="fantasma" d="${D.trazoCable(lugar(app.cableMalo.a), lugar(app.cableMalo.b), b.cables.indexOf(app.cableMalo))}" stroke="#ED4329" stroke-width="1" fill="none"/>`;
    if (app.elegida && b.parte(app.elegida).puesta) { const p = b.parte(app.elegida), n = svg.querySelector(`[data-parte="${p.id}"]`); if (n) { const c = p.mesa ? { ...app.lugares.get(p.id), width: p.mesa.w, height: p.mesa.h } : cajaDe(p); s += `<rect class="elegida" x="${c.x - 0.35}" y="${c.y - 0.35}" width="${c.width + 0.7}" height="${c.height + 0.7}" rx=".6"/>`; } }
    ["negra", "roja"].forEach((k) => { const q = app.sondas[k]; if (app.modo === "medir" && q && b.existe(q)) { const l = lugar(q); s += `<path class="sonda" d="M${l.x} ${l.y}l.55 -1.5a.6 .6 0 0 1 1 .4z" fill="${k === "roja" ? "#ED4329" : "#14141c"}"/><circle class="sonda" cx="${l.x}" cy="${l.y}" r=".34" fill="${k === "roja" ? "#ED4329" : "#14141c"}"/>`; } });
    g.innerHTML = s; svg.querySelector(".tiras").innerHTML = [...tiras].map((q) => { const t = b.tira(q), l = [...b.placa.agujeros.values()].filter((h) => h.tira === t); return l.length ? `<path class="tira" d="M${l[0].x} ${l[0].y}L${l[l.length - 1].x} ${l[l.length - 1].y}"/>` : ""; }).join(""); if (app.vista3d) app.vista3d.encima();
  }
  function cajaDe(p) { const l = puntosDe(p), xs = l.map((h) => h.x), ys = l.map((h) => h.y), m = p.c.marco || [0.9, 0.9], x = Math.min(...xs) - m[0], y = Math.min(...ys) - m[1]; return { x, y, width: Math.max(...xs) - x + m[0], height: Math.max(...ys) - y + m[1] }; }
  function pintar() { disponer(); if (!vista) encuadrar(); pintarPlano(); pintarBandeja(); pintarFicha(); pintarMandos(); pintarTextos(); if (app.vista3d) app.vista3d.pintar(); }

  /* ---------- Bandeja, ficha y textos ---------- */

  function pintarBandeja() {
    const { b, mano } = app, extra = (p) => (app.p.extras || []).includes(p.id), l = [...b.partes.values()].filter((p) => !p.puesta).sort((p, q) => extra(p) - extra(q)); $("bandeja").replaceChildren(...(repetible() ? [boton(app.p.repite.texto, repetir, "repite")] : []), ...l.map((p) => {
      const q = document.createElement("button"), f = p.c.flexible, h = f ? null : typeof p.c.huella === "function" ? p.c.huella(p.o) : p.c.huella, pts = f ? [{ x: 0, y: 0 }, { x: Math.max(f[0], Math.min(4, f[1])), y: 0 }] : h.map(([x, y]) => ({ x, y })), xs = pts.map((r) => r.x), ys = pts.map((r) => r.y), x0 = Math.min(...xs) - 1.2, y0 = Math.min(...ys) - 1.3;
      q.type = "button"; q.classList.toggle("extra", extra(p)); q.setAttribute("aria-pressed", String(Boolean(mano && mano.id === p.id))); q.innerHTML = `<svg aria-hidden="true" viewBox="${x0} ${y0} ${Math.max(...xs) + 1.2 - x0} ${Math.max(...ys) + 1.3 - y0}">${D.DIBUJOS[p.tipo]({ ...p, s: p.s }, pts, b)}</svg>`; q.append(mayus(p.c.nombre(p.o)) + (extra(p) ? ", para experimentar" : ""));
      q.addEventListener("click", () => { app.modo = "montar"; marcarModo(); const misma = mano && mano.id === p.id; soltar(); app.elegida = null; if (!misma) app.mano = { id: p.id, giro: 0 }; pintarBandeja(); pintarEncima(); pintarFicha(); decir(pista()); }); return q;
    }));
  }
  function boton(t, f, clase = "button secondary") { const q = document.createElement("button"); q.type = "button"; q.className = clase; q.textContent = t; if (f) q.addEventListener("click", f); return q; }
  function pintarFicha() {
    const f = $("ficha"), { b, mano } = app, p = app.elegida && b.parte(app.elegida); f.replaceChildren(); f.hidden = true;
    if (mano && mano.id && !b.parte(mano.id).c.flexible) { f.hidden = false; f.append(boton("Girar", () => { mano.giro = ((mano.giro || 0) + 1) % 4; pintarEncima(); decir(`Girada ${mano.giro * 90}°. ${pista()}`); }), boton("Soltar", () => { soltar(); pintar(); decir(pista()); })); return; }
    if (app.modo === "medir") { f.hidden = false; const s = document.createElement("strong"); s.id = "lectura"; f.append(s, boton("Mover sondas", () => { app.sondas = { negra: null, roja: null }; pintarEncima(); medir(); })); medir(); return; }
    if (!p || !p.puesta) return; f.hidden = false; const n = document.createElement("strong"); n.textContent = mayus(p.c.nombre(p.o)); f.append(n);
    if (p.c.lecturas) { const dl = document.createElement("dl"); dl.id = "lecturas"; f.append(dl); }
    if (p.c.valores) { const [clave, lista, dice] = p.c.valores(p.o), l = document.createElement("label"), s = document.createElement("select"); l.append("Cambiar por", s); lista.forEach((v, i) => { const o = document.createElement("option"); o.value = i; o.textContent = dice(v); o.selected = v === p.o[clave]; s.append(o); }); s.addEventListener("change", () => cambiar(() => { b.cambiarValor(p.id, clave, lista[s.value]); })); f.append(l); }
    if (p.dano || (p.m && p.c.falla && (p.c.falla(p, b) || {}).repone)) f.append(boton("Poner una nueva", () => cambiar(() => { b.reponer(p.id); }), "button ready")); if (!p.mesa) f.append(boton("Quitar", () => { app.elegida = null; cambiar(() => { b.quitarParte(p.id); }); })); refrescarFicha();
  }
  // Un archivo que hizo el sketch, para abrirlo afuera
  function bajar({ archivo, texto }) { const e = document.createElement("a"); e.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" })); e.download = archivo; document.body.append(e); e.click(); e.remove(); setTimeout(() => URL.revokeObjectURL(e.href), 4000); }
  // Todo lo que se mueve con la mano queda siempre a la vista: perillas, pulsadores, llaves y el ambiente
  const AMBIENTE = { lux: { t: "Luz ambiente", min: 0, max: 4, paso: 0.02, ida: (v) => 10 ** v, vuelta: Math.log10, dice: (v) => `${Math.round(v).toLocaleString("es-CL")} lux` }, temp: { t: "Temperatura", min: -10, max: 50, paso: 0.5, dice: (v) => `${v.toLocaleString("es-CL")} °C` }, hum: { t: "Humedad", min: 5, max: 95, paso: 1, dice: (v) => `${v} %` }, pres: { t: "Presión al nivel del mar", min: 980, max: 1040, paso: 1, dice: (v) => `${v} hPa` } };
  function pintarMandos() {
    const { b, p } = app, caja = $("mandos"), l = b.puestas.filter((q) => q.mando), amb = p.controles || [], clave = `${p.id}|${b.puestas.filter((q) => q.c.teclas || q.c.escribe || q.c.giros).length}|${l.map((q) => q.id + (q.mando.tipo === "llave" ? q.o[q.mando.clave] : "")).join()}`; if (caja._clave === clave) return; caja._clave = clave; caja.replaceChildren(); if ([...b.partes.values()].some((q) => q.c.sonoro)) { const e = boton(app.sonido ? "Sonido encendido" : "Sonido apagado", () => { sonar(!app.sonido); e.textContent = app.sonido ? "Sonido encendido" : "Sonido apagado"; e.setAttribute("aria-pressed", String(Boolean(app.sonido))); }); e.setAttribute("aria-pressed", String(Boolean(app.sonido))); caja.append(e); } let cuantos = {}; l.forEach((q) => { const n = q.c.nombre(q.o); cuantos[n] = (cuantos[n] || 0) + 1; }); const van = {}, titulo = (q) => { const n = q.c.nombre(q.o); van[n] = (van[n] || 0) + 1; return q.o.rotulo || mayus(n) + (cuantos[n] > 1 ? ` ${van[n]}` : ""); };
    const perilla = (t, m, v, cambia) => { const e = document.createElement("label"), r = document.createElement("input"), s = document.createElement("output"), dice = m.dice || ((x) => String(x)); r.type = "range"; Object.assign(r, { min: m.min, max: m.max, step: m.paso }); r.value = m.vuelta ? m.vuelta(v) : v; s.textContent = dice(v); r.addEventListener("input", () => { const x = m.ida ? m.ida(Number(r.value)) : Number(r.value); s.textContent = dice(x); cambia(x); }); r.addEventListener("change", guardar); e.append(t, r, s); caja.append(e); };
    if (p.ritmos) { const e = document.createElement("label"), x = document.createElement("select"); p.ritmos.forEach((r) => { const o = document.createElement("option"); o.value = r; o.textContent = r === 1 ? "Tiempo real" : r > 1 ? `${r} veces más rápido` : `${Math.round(1 / r)} veces más lento`; o.selected = r === app.ritmo; x.append(o); }); x.addEventListener("change", () => { app.ritmo = Number(x.value); }); e.append("Tiempo", x); caja.append(e); }
    (p.acciones || []).forEach((q) => caja.append(boton(q.t, () => { const r = q.hace(b); if (r && r.archivo) bajar(r); decir((r && r.dice) || q.dice || q.t); })));
    if (b.puestas.some((q) => q.c.midi)) caja.append(boton("Conectar con mi DAW", salirMidi));
    amb.forEach((k) => perilla(AMBIENTE[k].t, AMBIENTE[k], b.ambiente[k], (v) => b.ambientar(k, v)));
    b.puestas.filter((q) => q.c.teclas).forEach((q) => { const f = document.createElement("div"), l2 = q.c.teclas(q); f.className = "teclas"; f.style.gridTemplateColumns = `repeat(${q.c.COLUMNAS || 4}, minmax(44px, 1fr))`; f.setAttribute("role", "group"); f.setAttribute("aria-label", mayus(q.c.nombre(q.o))); l2.forEach((k) => { const e = boton(k.t, null, "button apretar"); e.dataset.teclaDe = q.id; e.dataset.tecla = k.id; Visor3D.pulsador(e, (v) => teclear(q.id, k.id, v)); f.append(e); }); caja.append(f); });
    b.puestas.filter((q) => q.c.escribe).forEach((q) => { const f = document.createElement("form"), e = document.createElement("input"), s = document.createElement("button"); f.className = "escribir"; e.type = "text"; e.autocomplete = "off"; e.placeholder = q.c.escribe; e.setAttribute("aria-label", q.c.escribe); s.className = "button secondary"; s.textContent = "Enviar"; f.append(e, s); f.addEventListener("submit", (x) => { x.preventDefault(); if (!e.value.trim()) return; if (app.b.sucio) app.b.avanzar(0.01); q.c.manda(q, app.b, e.value.trim()); e.value = ""; }); caja.append(f); });
    b.puestas.filter((q) => q.c.giros).forEach((q) => q.c.giros(q).forEach((m) => perilla(m.texto, m, q.o[m.clave], (v) => b.girar(q.id, m.clave, v))));
    l.forEach((q) => { const m = q.mando, t = titulo(q); if (m.tipo === "giro") perilla(t, m, q.o[m.clave], (v) => b.mover(q.id, v)); else if (m.tipo === "boton") { const e = boton(t, null, "button apretar"); Visor3D.pulsador(e, (v) => apretar(q.id, v)); e.dataset.de = q.id; caja.append(e); } else { const e = boton(`${t}: ${q.o[m.clave] ? m.textos[1] : m.textos[0]}`, () => mandar(q.id, !q.o[m.clave])); e.setAttribute("aria-pressed", String(!q.o[m.clave])); caja.append(e); } });
  }
  function refrescarFicha() { const dl = $("lecturas"), p = app.elegida && app.b.parte(app.elegida); if (!dl || !p || !p.m) return; const t = p.c.lecturas(p, app.b).map(([a, v]) => `<div><dt>${a}</dt><dd>${v}</dd></div>`).join(""); if (dl._t !== t) { dl._t = t; dl.innerHTML = t; } }
  function medir() {
    const s = $("lectura"); if (!s) return; const { negra, roja } = app.sondas, { b } = app; decir(pista()); if (!negra || !roja) { s.textContent = "Multímetro en V CC"; return; }
    const v = b.v(roja, negra); s.textContent = v === null ? "Sin conexión entre esos puntos" : `${volts(v)}, con la roja en ${nombrePunto(b, roja).replace(/^agujero /, "")} y la negra en ${nombrePunto(b, negra).replace(/^agujero /, "")}`;
  }
  function pintarTextos() {
    const { b } = app, r = b.revision(), fallas = b.fallas(), graves = fallas.filter((f) => !f.suave), listo = b.completo, n = r.filter((q) => q.ok).length, t = $("tarjeta"); t.dataset.estado = graves.length ? "falla" : listo ? "listo" : "";
    $("estado").textContent = graves.length ? "Hay una falla" : listo ? "Proyecto completo" : n === r.length ? "Falta conectar algo" : `${n} de ${r.length} puntos listos`; const cumple = !graves.length && r.every((q) => q.ok), otro = listo ? b.distinto() : null, f = fallas.map((q) => `<p><b>${q.t}</b> ${q.c}</p>`).join("") + (cumple && !listo ? `<p><b>Cumple la revisión, pero hay algo sin conectar.</b> ${b.sueltas().join(" ")} ${b.distinto() || ""}</p>` : "") + (otro !== null ? `<p><b>Funciona, aunque no es el circuito de la solución.</b> ${otro} Prueba cada mando antes de darlo por bueno.</p>` : ""), caja = $("fallas"); if (caja._t !== f) { caja._t = f; caja.innerHTML = f; }
    const l = r.map((q) => `<li class="${q.ok ? "ok" : ""}">${q.t}<span>${q.d || (q.ok ? "Listo" : "Pendiente")}</span></li>`).join(""), u = $("revision"); if (u._t !== l) { u._t = l; u.innerHTML = l; }
    if (listo && !guardado.hechos.includes(app.p.id)) { guardado.hechos.push(app.p.id); guardar(); rotular(); if (!app.mano) decir(pista()); }
  }
  function rotular() { document.querySelectorAll("#proyecto option").forEach((o) => { const p = PROYECTOS.find((q) => q.id === o.value); o.textContent = `${p.n}. ${p.t}${guardado.hechos.includes(p.id) ? " ✓" : ""}`; }); $("avance").textContent = `${guardado.hechos.filter((id) => PROYECTOS.some((p) => p.id === id)).length} de ${PROYECTOS.length} proyectos completos`; }

  /* ---------- Sonido: solo si la persona lo enciende ---------- */

  let audio = null; const voces = new Map();
  function sonar(si) { app.sonido = si; if (si && !audio) { const A = window.AudioContext || window.webkitAudioContext; if (!A) { decir("Este navegador no puede reproducir sonido."); app.sonido = false; return; } audio = new A(); audio.salida = audio.createGain(); audio.salida.gain.value = 0.12; audio.salida.connect(audio.destination); } if (audio) audio[si ? "resume" : "suspend"](); }
  // Un parlante no se imita: se reproduce la tensión que recibió en el circuito, por trozos que se van encadenando
  const flujos = new Map();
  function fluir(p, t) {
    const f = p.c.flujo(p); let v = flujos.get(p); if (!v) { const filtro = audio.createBiquadFilter(); filtro.type = "highpass"; filtro.frequency.value = 35; filtro.connect(audio.salida); flujos.set(p, (v = { leido: f.n, sigue: 0, filtro })); } if (app.ritmo !== 1) { v.leido = f.n; return; }
    const hay = f.n - v.leido; if (hay < f.fs * 0.03) return; if (hay > f.datos.length * 0.9) { v.leido = f.n; return; } const x = audio.createBuffer(1, hay, f.fs), d = x.getChannelData(0), N = f.datos.length; for (let i = 0; i < hay; i++) d[i] = Math.max(-1, Math.min(1, f.datos[(v.leido + i) % N] * f.gana)); v.leido = f.n; const s = audio.createBufferSource(); s.buffer = x; s.connect(v.filtro); if (v.sigue < t + 0.01 || v.sigue > t + 0.6) v.sigue = t + 0.12; s.start(v.sigue); v.sigue += hay / f.fs;
  }
  function oir() {
    if (!audio || !app.sonido) return; const vivas = new Set(), t = audio.currentTime; app.b.puestas.forEach((p) => { if (p.c.flujo && p.s.audio) fluir(p, t); }); if (flujos.size > 8) flujos.clear();
    app.b.puestas.forEach((p) => [].concat((p.c.suena && p.c.suena(p, app.b)) || []).forEach((s, i) => { if (!s || s.f < 20 || s.f > 16000) return; const k = `${p.id}:${s.k ?? i}`; vivas.add(k); let v = voces.get(k); if (!v) { const o = audio.createOscillator(), g = audio.createGain(); o.type = s.forma || "square"; g.gain.value = 0; o.connect(g); g.connect(audio.salida); o.start(); voces.set(k, (v = { o, g })); } if (v.f !== s.f) { v.f = s.f; v.o.frequency.setValueAtTime(s.f * app.ritmo, t); } v.g.gain.setTargetAtTime(s.vol, t, 0.004); }));
    voces.forEach((v, id) => { if (vivas.has(id)) return; v.g.gain.setTargetAtTime(0, t, 0.006); v.o.stop(t + 0.08); voces.delete(id); });
  }

  // El micrófono del equipo, solo si la persona lo pide y lo permite. Se guarda el último segundo en memoria y no sale de la página
  let micro = null;
  async function escuchar(p) {
    if (micro) { micro.getTracks().forEach((x) => x.stop()); micro = null; p.o.real = false; p.s.f = 0; decir("Micrófono apagado."); return; } if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { decir("Este navegador no da acceso al micrófono."); return; }
    try {
      micro = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); const A = window.AudioContext || window.webkitAudioContext, a = new A(), f = a.createMediaStreamSource(micro), n = a.createAnalyser(), l = new Float32Array(8192); n.fftSize = 8192; f.connect(n); let leido = -1, base = 0; p.o.real = true;
      // Cada ráfaga del sketch lee un trozo continuo del sonido más reciente
      p.s.real = (t) => { if (t < leido || t - leido > 0.02) { n.getFloatTimeDomainData(l); base = t; } leido = t; const i = 8192 - Math.round(0.045 * a.sampleRate) + Math.floor((t - base) * a.sampleRate); return i >= 0 && i < 8192 ? Math.max(-1, Math.min(1, l[i] * 6)) : 0; }; p.s.f = 1; decir("Escuchando tu micrófono. El sonido no sale de esta página.");
    } catch (e) { micro = null; decir("No diste permiso para usar el micrófono."); }
  }
  // Salida MIDI de verdad, solo si la persona la pide y el navegador le pregunta. Sale a todos los puertos que haya
  let puertos = null;
  async function salirMidi() {
    if (puertos) { puertos = null; app.alMidi = null; decir("Salida MIDI desconectada."); return; } if (!navigator.requestMIDIAccess) { decir("Este navegador no tiene Web MIDI. Chrome y Edge sí."); return; }
    try { const a = await navigator.requestMIDIAccess({ sysex: false }); puertos = [...a.outputs.values()]; app.alMidi = (l) => puertos && puertos.forEach((q) => { try { q.send(l); } catch (e) { /* puerto cerrado */ } }); decir(puertos.length ? `Saliendo por: ${puertos.map((q) => q.name).join(", ")}.` : "No hay puertos MIDI. Crea uno virtual, como IAC o loopMIDI, y vuelve a intentar."); if (!puertos.length) { puertos = null; app.alMidi = null; } } catch (e) { decir("No diste permiso para usar MIDI."); }
  }

  /* ---------- Osciloscopio y curvas de cada proyecto ---------- */

  let onda = null, curva = null, editor = null, trama = null, extra = null, enRed = [];
  function montarInstrumentos() {
    const c = $("instrumentos"), { p } = app; c.replaceChildren(); onda = curva = trama = extra = null; const marco = () => { const d = document.createElement("section"); d.className = "status-card instrumento"; c.append(d); return d; }; enRed = p.partes.filter(([, t]) => t === "navegador").map(([id]) => InstrumentosElectronica.navegador(marco(), id, app.b)); if (p.ladder) enRed.push(InstrumentosElectronica.ladder(marco(), p.ladder, app.b)); if (p.tabla) enRed.push(InstrumentosElectronica.tabla(marco(), p.tabla)); if (p.trafico) enRed.push(InstrumentosElectronica.trafico(marco())); if (p.onda) onda = InstrumentosElectronica.osciloscopio(marco(), p); if (p.trama) trama = InstrumentosElectronica.trama(marco(), p.trama); if (p.construccion) extra = InstrumentosElectronica.construccion(marco(), p.construccion); if (p.xy) extra = InstrumentosElectronica.xy(marco(), p.xy); curva = (p.curvas || (p.curva ? [p.curva] : [])).map((q) => ({ q, v: InstrumentosElectronica.crear(marco(), q.titulo), de: "", series: null })); c.hidden = !c.childElementCount; const e = $("programa"); e.replaceChildren(); e.hidden = !app.b.micros.length; editor = app.b.micros.length ? EditorElectronica.crear(e, app.b, { alCargar: () => { app.b.vistos.clear(); app.b.avanzar(1); guardar(); pintar(); decir(pista()); } }) : null;
  }
  // Las pantallas de puntos se ven también ampliadas, porque a su tamaño real apenas se leen
  function pintarPantallas() {
    const c = $("pantallas"), l = app.b.puestas.filter((p) => p.c.pantalla), clave = l.map((p) => app.p.id + p.id).join(); if (c._clave !== clave) { c._clave = clave; c.replaceChildren(...l.map((p) => { const f = document.createElement("figure"), q = document.createElement("canvas"), t = document.createElement("figcaption"); q.width = p.c.PUNTOS[0]; q.height = p.c.PUNTOS[1]; t.textContent = mayus(p.c.nombre(p.o)); f.append(q, t); return f; })); c.hidden = !l.length; }
    l.forEach((p, i) => { const q = c.children[i].firstChild, k = `${p.s.version}|${Boolean(p.m && p.c.viva(p))}`; if (q._k === k) return; q._k = k; q.getContext("2d").putImageData(p.c.pantalla(p), 0, 0); });
  }
  function pintarInstrumentos() {
    pintarPantallas(); const { p, b } = app, t = p.dato ? p.dato(b) : ""; $("dato").hidden = !t; if (t && $("dato").textContent !== t) $("dato").textContent = t; if (onda) onda.latir(b); if (trama) trama.latir(b); if (extra) extra.latir(b); enRed.forEach((x) => x.latir(b)); if (editor) editor.latir(); const de = (x) => (typeof x === "function" ? x(b) : x); (curva || []).forEach((c) => { const { q } = c, k = `${p.id}${b.version}${q.clave ? q.clave(b) : ""}`; if (k !== c.de) { c.de = k; c.series = q.series(b); } c.v.mostrar({ x: de(q.x), y: de(q.y), series: c.series, punto: q.punto ? q.punto(b) : null, pie: de(q.pie), marcas: de(q.marcas) }); });
  }

  /* ---------- Reloj ---------- */

  let previo = 0, ultimoTexto = 0, ritmo = 1;
  function latir(ahora) {
    requestAnimationFrame(latir); const dt = clamp((ahora - previo) / 1000, 0, 0.05), { b } = app; previo = ahora; if (!b || document.hidden || !dt) return;
    // Si el equipo no alcanza, avanza lo que puede y lo dice
    const meta = b.t + dt * app.ritmo, tope = performance.now() + 14; while (b.t < meta - 1e-9 && performance.now() < tope) b.hasta(Math.min(meta, b.t + 0.002)); if (b.t < meta) ritmo += ((1 - (meta - b.t) / dt / app.ritmo) - ritmo) * 0.1; else ritmo += (1 - ritmo) * 0.1;
    if (!app.vista3d || !app.vista3d.activa) svg.querySelectorAll(".partes > g").forEach((n) => { const p = b.parte(n.dataset.parte), e = estadoDe(p); if (e !== n._estado) { n._estado = e; n.innerHTML = D.DIBUJOS[p.tipo](p, puntosDe(p), b); } });
    oir(); if ((app.p.controles || []).includes("lux")) svg.querySelector(".penumbra").setAttribute("opacity", D.penumbra(b.ambiente.lux));
    if (ahora - ultimoTexto > 160) { ultimoTexto = ahora; pintarTextos(); refrescarFicha(); pintarInstrumentos(); if (app.modo === "medir") medir(); correr(); $("ritmo").hidden = ritmo > 0.9; if (ritmo <= 0.9) $("ritmo").textContent = `Va a ${Math.round(ritmo * 100)} % de la velocidad real`; }
    if (app.vista3d && app.vista3d.activa) app.vista3d.cuadro(dt);
  }
  // Puntos que avanzan por cada cable en el sentido de la corriente
  function correr() {
    corrientes = app.b.corrientesCables(); app.corrientes = corrientes; const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches; svg.querySelectorAll(".flujo").forEach((n) => {
      const i = corrientes.get(app.b.cables[n.dataset.i]) || 0, a = Math.abs(i), v = a < 2e-5 || quieto ? 0 : clamp(1.2 + 1.1 * Math.log10(a / 1e-4), 0.6, 6) * Math.sign(i); n.style.display = a < 2e-5 ? "none" : ""; if (n._v !== undefined && Math.abs(n._v - v) < 0.15) return; n._v = v; if (n._a) n._a.cancel(); if (v) n._a = n.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -1.21 * Math.sign(v) }], { duration: 1210 / Math.abs(v), iterations: Infinity });
    });
  }

  /* ---------- Dedo, mouse y teclado sobre el plano ---------- */

  const dedos = new Map(); let gesto = null;
  const parteBajo = (e) => { const n = e.target.closest && e.target.closest("[data-parte]"); return n ? n.dataset.parte : null; };
  svg.addEventListener("pointerdown", (e) => {
    if (e.button) return; svg.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e); const q = alPlano(e); app.cursor = q;
    if (dedos.size === 2) { if (gesto && gesto.apreta) apretar(gesto.apreta, false); const [a, b] = [...dedos.values()]; gesto = { tipo: "pinza", d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) }; app.sobre = null; pintarEncima(); return; }
    const letra = e.target.closest && e.target.closest("[data-tecla]"); if (letra && app.modo === "montar" && !app.mano) { const id = parteBajo(e); gesto = { tipo: "tecla", parte: id, tecla: letra.dataset.tecla }; teclear(id, gesto.tecla, true); return; }
    { const id = parteBajo(e), l = id && app.lugares.get(id); if (l && agarrar(id, q.x - l.x, q.y - l.y)) { gesto = { tipo: "arrastra", parte: id, l }; svg.style.cursor = "grabbing"; return; } }
    const punto = puntoCerca(q.x, q.y), parte = parteBajo(e), cable = e.target.classList.contains("toque") ? app.b.cables[e.target.dataset.i] : null; gesto = { x: e.clientX, y: e.clientY, x0: vista.x, y0: vista.y, movido: false };
    if (cable) { gesto.tipo = "cable"; gesto.cable = cable; return; }
    const mando = parte && app.b.parte(parte).mando, enBorne = punto && !app.b.placa.agujeros.has(punto), libre = punto && (enBorne || !app.b.ocupado(punto)), ocupada = app.mano || app.modo === "medir";
    if (parte && !enBorne && !(ocupada && punto && (libre || app.modo === "medir")) && !(app.metas.includes(punto))) { gesto.tipo = "parte"; gesto.parte = parte; if (mando && mando.tipo === "boton" && app.modo === "montar") { gesto.apreta = parte; apretar(parte, true); } return; }
    if (punto) { gesto.tipo = "punto"; gesto.punto = punto; app.sobre = punto; pintarEncima(); return; } gesto.tipo = "fondo";
  });
  svg.addEventListener("pointermove", (e) => {
    const q = alPlano(e); app.cursor = q; if (dedos.has(e.pointerId)) dedos.set(e.pointerId, e);
    if (gesto && gesto.tipo === "pinza" && dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), c = alPlano({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); if (gesto.c) { vista.x -= c.x - gesto.c.x; vista.y -= c.y - gesto.c.y; } acercar(gesto.d / Math.max(20, d), c.x, c.y); gesto.d = d; gesto.c = alPlano({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 }); return; }
    if (gesto && gesto.tipo === "arrastra") { arrastrar(gesto.parte, q.x - gesto.l.x, q.y - gesto.l.y); return; }
    if (gesto && Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) > 7) gesto.movido = true;
    if (gesto && (gesto.tipo === "fondo" || (gesto.tipo === "parte" && !gesto.apreta)) && gesto.movido) { const r = svg.getBoundingClientRect(); vista.x = gesto.x0 - ((e.clientX - gesto.x) / r.width) * vista.w; vista.y = gesto.y0 - ((e.clientY - gesto.y) / r.height) * vista.h; limitar(); return; }
    if (gesto && gesto.tipo === "punto" && gesto.movido && app.modo === "montar" && !app.mano) { app.mano = { a: libreEn(gesto.punto) || gesto.punto }; gesto.arrastra = true; }
    if (!gesto && e.pointerType !== "mouse") return; const antes = app.sobre; app.sobre = puntoCerca(q.x, q.y); if (antes !== app.sobre || app.mano) pintarEncima(); if (app.sobre && antes !== app.sobre) svg.style.cursor = "pointer"; else if (!app.sobre) svg.style.cursor = "";
  });
  function levantar(e) {
    dedos.delete(e.pointerId); const g = gesto; if (!g || g.tipo === "pinza") { if (!dedos.size) gesto = null; return; } gesto = null; if (g.tipo === "arrastra") { svg.style.cursor = ""; arrastrar(g.parte, 0, 0, true); return; } if (g.tipo === "tecla") { setTimeout(() => teclear(g.parte, g.tecla, false), 90); return; } if (g.apreta) { const id = g.apreta; setTimeout(() => apretar(id, false), 60); if (app.elegida !== id) { app.elegida = id; pintarEncima(); pintarFicha(); } return; } if (e.type === "pointercancel") { soltar(); app.sobre = null; pintarEncima(); return; }
    const q = alPlano(e); if (g.tipo === "punto") { if (g.arrastra) { const fin = puntoCerca(q.x, q.y), a = app.mano.a; if (fin && fin !== a) tender(a, fin); else { soltar(); pintarEncima(); decir(pista()); } } else tocarPunto(g.movido ? puntoCerca(q.x, q.y) || g.punto : g.punto); } else if (!g.movido && g.tipo === "parte") tocarParte(g.parte); else if (!g.movido && g.tipo === "cable") cambiar(() => app.b.quitarCable(g.cable)); else if (!g.movido) fondo(); if (e.pointerType !== "mouse") { app.sobre = null; app.cursor = null; pintarEncima(); }
  }
  svg.addEventListener("pointerup", levantar); svg.addEventListener("pointercancel", levantar); svg.addEventListener("pointerleave", () => { if (!gesto) { app.sobre = app.cursor = null; pintarEncima(); } });
  svg.addEventListener("wheel", (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const q = alPlano(e); acercar(Math.exp(e.deltaY * 0.004), q.x, q.y); }, { passive: false });
  svg.addEventListener("contextmenu", (e) => e.preventDefault());
  // Proyectos que se tocan con el teclado del computador: cada letra aprieta su pulsador
  const conTeclas = (e, si) => { const l = app.p && app.p.teclado, id = l && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) && l[e.key.toLowerCase()]; if (!id || !app.b.parte(id).puesta) return; e.preventDefault(); apretar(id, si); };
  document.addEventListener("keydown", (e) => conTeclas(e, true)); document.addEventListener("keyup", (e) => conTeclas(e, false)); window.addEventListener("blur", () => { if (app.p && app.p.teclado) Object.values(app.p.teclado).forEach((id) => { if (app.b.parte(id).puesta) apretar(id, false); }); });
  svg.addEventListener("keydown", (e) => {
    const paso = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === "Escape") { fondo(); return; } if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (app.sobre) tocarPunto(app.sobre); return; } if (!paso) return; e.preventDefault();
    // Salta al punto más cercano en esa dirección
    const l = app.sobre ? lugar(app.sobre) : { x: 0, y: 14 }, puntos = [...app.b.placa.agujeros.keys(), ...app.b.puestas.filter((p) => p.mesa).flatMap((p) => p.c.patas.map((k) => `${p.id}.${k}`))]; let mejor = null, d = Infinity; puntos.forEach((id) => { const q = lugar(id), dx = q.x - l.x, dy = q.y - l.y, avance = dx * paso[0] + dy * paso[1], lado = Math.abs(dx * paso[1]) + Math.abs(dy * paso[0]); if (avance < 0.1) return; const c = avance + lado * 3; if (c < d) { d = c; mejor = id; } }); if (mejor) { app.sobre = mejor; app.cursor = lugar(mejor); pintarEncima(); decir(mayus(nombrePunto(app.b, mejor)) + (app.b.ocupado(mejor) ? ", ocupado." : ".")); }
  });

  /* ---------- Página ---------- */

  function marcarModo() { document.querySelectorAll("[data-modo]").forEach((q) => { const si = q.dataset.modo === app.modo; q.classList.toggle("active", si); q.setAttribute("aria-pressed", String(si)); }); svg.classList.toggle("borrando", app.modo === "borrar"); }
  document.addEventListener("visibilitychange", () => { if (audio) audio[document.hidden || !app.sonido ? "suspend" : "resume"](); });
  function abrir(id) {
    voces.forEach((v) => v.o.stop()); voces.clear();
    const p = PROYECTOS.find((q) => q.id === id) || PROYECTOS.find((q) => q.id === guardado.ultimo) || PROYECTOS[0]; if (micro) { micro.getTracks().forEach((x) => x.stop()); micro = null; } app.p = p; app.b = new Banco(p); app.b.mirado = Boolean(p.onda); app.ritmo = p.ritmo || 1; historia = []; soltar(); app.elegida = null; app.sondas = { negra: null, roja: null }; app.sobre = app.cursor = null; app.modo = "montar"; app.propuesta = null; app.ritmo = 1; vista = null; const g = guardado.mesas[p.id]; if (g) try { app.b.revelar(g); } catch (e) { app.b = new Banco(p); }
    const bloque = Math.ceil(p.n / 10); document.querySelectorAll(".tier-tabs button").forEach((q) => q.setAttribute("aria-pressed", String(Number(q.dataset.bloque) === bloque))); $("proyecto").value = p.id; $("titulo").textContent = `${p.n}. ${p.t}`; $("objetivo").textContent = p.o; const lista = (c, l, e) => c.replaceChildren(...l.map((t) => { const n = document.createElement(e); n.textContent = t; return n; })); $("prueba").replaceChildren(...p.prueba.map((q) => { const n = document.createElement("li"); n.textContent = q.t || q; if (q.hace) n.append(" ", boton("Hazlo", () => { app.elegida = null; soltar(); if (cambiar(() => { app.b.resolver(); const e = q.hace(app.b); if (editor) editor.refrescar(); return typeof e === "string" ? e : null; })) { decir(q.t); $("banco").scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, "hazlo")); return n; })); lista($("ideas"), p.ideas, "p"); $("proximo").hidden = p === PROYECTOS[PROYECTOS.length - 1];
    history.replaceState(null, "", `#${p.id}`); marcarModo(); $("mandos")._clave = ""; montarInstrumentos(); app.b.avanzar(20); pintar(); decir(pista());
  }
  function ver3d(si) {
    if (si && !app.vista3d) { app.vista3d = Electronica3D.crear($("tres"), app); if (!app.vista3d) { decir("Este navegador no puede mostrar la vista 3D."); return; } }
    svg.toggleAttribute("hidden", si); $("tres").hidden = !si; $("ver-3d").setAttribute("aria-pressed", String(si)); $("ver-3d").textContent = si ? "Ver en 2D" : "Ver en 3D"; app.vista3d.activar(si); if (!si) { encuadrar(); pintarPlano(); }
  }
  const enPantalla = (punto) => { if (app.vista3d && app.vista3d.activa) return app.vista3d.enPantalla(punto); const r = svg.getBoundingClientRect(), l = lugar(punto); return { x: r.left + ((l.x - vista.x) / vista.w) * r.width, y: r.top + ((l.y - vista.y) / vista.h) * r.height }; };
  Object.assign(app, { enPantalla, abrir, proyectos: PROYECTOS, quitarCable: (w) => cambiar(() => app.b.quitarCable(w)), lugar, tocarPunto, tocarParte, apretar, teclear, escuchar, agarrar, arrastrar, fondo, tender, libreEn, puntoCerca, pintarEncima, decir, pista, CABLE });

  BLOQUES.forEach((t, i) => { const l = PROYECTOS.filter((p) => Math.ceil(p.n / 10) === i + 1); if (!l.length) return; const q = document.createElement("button"), s = document.createElement("small"), og = document.createElement("optgroup"); q.type = "button"; q.dataset.bloque = i + 1; q.textContent = t; s.textContent = l.length === 1 ? "1 proyecto" : `${l.length} proyectos`; q.append(s); q.addEventListener("click", () => { if (Math.ceil(app.p.n / 10) !== i + 1) abrir((l.find((p) => !guardado.hechos.includes(p.id)) || l[0]).id); }); document.querySelector(".tier-tabs").append(q); og.label = t; l.forEach((p) => { const o = document.createElement("option"); o.value = p.id; og.append(o); }); $("proyecto").append(og); });
  $("proyecto").addEventListener("change", (e) => abrir(e.target.value)); addEventListener("hashchange", () => { if (app.p.id !== location.hash.slice(1)) abrir(location.hash.slice(1)); });
  document.querySelectorAll("[data-modo]").forEach((q) => q.addEventListener("click", () => { app.modo = q.dataset.modo; soltar(); marcarModo(); if (app.modo === "medir" && !app.sondas.negra && app.p.sondas) { const [n, r] = app.p.sondas.map((x) => { const [id, k] = partir(x), h = app.b.parte(id); return h.puesta ? app.b.dePata(h, k) : null; }); if (n && r) app.sondas = { negra: n, roja: r }; } pintarBandeja(); pintarEncima(); pintarFicha(); decir(pista()); }));
  $("deshacer").addEventListener("click", () => { if (!historia.length) return; app.b.revelar(historia.pop()); if (editor) editor.refrescar(); soltar(); app.elegida = null; app.b.avanzar(1); guardar(); pintar(); decir(pista()); });
  $("limpiar").addEventListener("click", () => { app.elegida = null; soltar(); cambiar(() => { app.b.limpiar(); }); }); $("solucion").addEventListener("click", () => { soltar(); cambiar(() => { app.b.resolver(); }); if (editor) editor.refrescar(); }); $("paso").addEventListener("click", pasoSiguiente);
  $("proximo").addEventListener("click", () => { const i = PROYECTOS.indexOf(app.p); abrir(PROYECTOS[i + 1].id); $("proyecto").focus(); $("banco").scrollIntoView({ block: "nearest" }); });
  $("por-dentro").addEventListener("click", (e) => { const si = e.target.getAttribute("aria-pressed") !== "true"; e.target.setAttribute("aria-pressed", String(si)); pintarPlano(); if (app.vista3d) app.vista3d.pintar(); }); $("ver-3d").addEventListener("click", () => ver3d(!svg.hasAttribute("hidden")));
  $("tema").addEventListener("click", () => { const d = document.documentElement, t = d.getAttribute("data-theme") === "day" ? "night" : "day"; d.setAttribute("data-theme", t); try { localStorage.setItem("ea-theme", t); } catch (e) { /* sin almacenamiento */ } if (app.vista3d) app.vista3d.tema(); if (onda) onda.pintar(); if (curva) curva.pintar(); if (editor) editor.pintar(); });
  $("acercar").addEventListener("click", () => (app.vista3d && app.vista3d.activa ? app.vista3d.zoom(0.8) : acercar(0.75))); $("alejar").addEventListener("click", () => (app.vista3d && app.vista3d.activa ? app.vista3d.zoom(1.25) : acercar(1.33))); $("centrar").addEventListener("click", () => (app.vista3d && app.vista3d.activa ? app.vista3d.centrar() : encuadrar()));
  let ancho = 0; new ResizeObserver(() => { const w = $("banco").clientWidth; if (!app.b || w === ancho) return; ancho = w; vista = null; pintar(); if (app.vista3d) app.vista3d.medir(); }).observe($("banco"));
  rotular(); abrir(location.hash.slice(1)); requestAnimationFrame(latir); return app;
})();
