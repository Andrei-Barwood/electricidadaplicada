/**
 * GuiaPanel - SubstationTopologySim
 * El montaje guiado en pantalla: las etapas a la izquierda, la tarjeta del paso sobre el patio, y qué se muestra en 3D o en el plano. Qué sigue y qué
 * pasa al hacerlo lo decide guia/montaje.js; aquí solo se muestra y se pide.
 */

import { ComponentType as T } from '../model/components.js';
import { NetworkModel } from '../model/network-model.js';
import { ReliabilityEngine } from '../model/reliability-engine.js';
import { EconomicEngine } from '../model/economic-engine.js';
import { TopologyValidator } from '../model/topology-validator.js';
import { Montaje } from '../guia/montaje.js';
import { RUTA } from '../guia/maniobras.js';
import { AVISO_SEC, ENTREGA, PAPELES, TERRENO } from '../guia/papeles.js';
import { lista } from '../guia/comun.js';

const numero = (v, d = 0) => Number(v).toLocaleString('es-CL', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const html = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** El motor explica un bloqueo para la bitácora. En la tarjeta basta con lo que pasa. */
const enSimple = (t) => { const s = t.replace(/^[^:]{0,60}:\s*/, '').replace(/^Se bloquea /, 'No se puede hacer ').replace(/'([^']+)'/g, '«$1»').replace(/ está CERRADO \[I\] bajo carga/, ' está cerrado'); return s[0].toUpperCase() + s.slice(1); };
/** Una lista dentro de una frase: solo la primera parte con mayúscula. Las siglas se quedan como están. */
const enFila = (l) => l.map((t, i) => (i && !/^[A-Z]{2}/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)).join(', ');
/** Verbos de cada maniobra: cómo se pide y qué dice el botón. */
const VERBOS = {
  cierra: ['Cierra', 'Cerrar'], abre: ['Abre', 'Abrir'], consigna: ['Bloquea', 'Poner candado y tarjeta'], extrae: ['Extrae', 'Extraer'], falla: ['Falla en', 'Provocar la falla'], pierde: ['Se corta', 'Cortar la red'], llega: ['Pide tensión en', 'Pedir tensión'], conecta: ['Conecta', 'Conectar']
};

export class GuiaPanel {
  /**
   * @param {{ panel: HTMLElement, lienzo: HTMLElement, networkModel: NetworkModel, interlocking: Object, eventBus: Object, selectionManager: Object, svgEditor: Object, patio: () => Object|null, memoria: { leer: Function, guardar: Function }, nombres: Object, alMostrar: Function, alVerResultados: Function, alSeguirLibre: Function, alCambiar: Function }} o
   */
  constructor(o) {
    Object.assign(this, o); this.g = null; this.limpiar();
    this.panel.innerHTML = `
      <h1 class="gp-titulo"></h1>
      <p class="gp-idea"></p>
      <div class="gp-cuenta"><span data-cuenta></span><span data-kv></span></div>
      <div class="gp-barra" role="progressbar" aria-label="Avance del montaje" aria-valuemin="0"><i></i></div>
      <ol class="gp-etapas"></ol>
      <p class="gp-pie"><button type="button" class="btn btn-sm" data-reiniciar>Empezar de nuevo</button><span data-hechas></span></p>`;
    this.tarjeta = document.createElement('section'); this.tarjeta.className = 'guia-tarjeta'; this.tarjeta.hidden = true; this.tarjeta.setAttribute('aria-label', 'Paso del montaje');
    this.tarjeta.innerHTML = `
      <div class="gt-alto"><button type="button" class="gt-atras" data-hace="atras">← Atrás</button><span data-cuenta></span></div>
      <div class="gt-texto" aria-live="polite"></div>
      <div class="gt-botones"><button type="button" class="gt-uno"></button><button type="button" class="gt-dos"></button></div>
      <button type="button" class="gt-enlace"></button>`;
    this.lienzo.append(this.tarjeta);
    this.panel.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ir !== undefined) this.irA(Number(b.dataset.ir)); else if (b.dataset.reiniciar !== undefined) this.reiniciar(); if (!e.detail) this.tarjeta.querySelector('.gt-uno').focus({ preventScroll: true }); }); // con el teclado, se sigue en la tarjeta
    this.tarjeta.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.hace(b.dataset.hace); });
    // En una pantalla angosta la tarjeta va bajo el patio, que se achica para dejarle lugar
    new ResizeObserver(() => this.medir()).observe(this.tarjeta); window.addEventListener('resize', () => this.medir()); this.tarjeta.querySelector('.gt-texto').addEventListener('scroll', () => this.avisarMas(), { passive: true });
  }

  get activa() { return Boolean(this.g); }
  /** aviso: por qué no se pudo; pasado: qué pasó recién; despacio: la etapa repetida que se quiere pieza por pieza; viendo: la pieza que se está repasando. */
  limpiar() { Object.assign(this, { aviso: null, pasado: null, despacio: null, viendo: null }); }

  /* ---------- Abrir y cerrar ---------- */

  abrir(clave) {
    const datos = this.memoria.leer(clave) || {}; this.g = new Montaje({ clave, networkModel: this.networkModel, interlocking: this.interlocking, datos });
    this.limpiar(); this.tarjeta.hidden = false; this.selectionManager.clearSelection();
    const comun = { plantilla: this.g.plantilla, tocar: (q) => this.tocar(q), seguir: () => this.hace(this.tarjeta.querySelector('.gt-uno').dataset.hace), margen: () => this.margen() };
    this.svgEditor.guiar(comun); this.patio()?.guiar(comun); this.g.mostrar(); this.eventBus.emit('preset:loaded', { presetKey: clave, metadata: this.g.meta }); this.mostrar();
  }
  cerrar() { if (!this.g) return; this.g = null; this.tarjeta.hidden = true; this.medir(); this.svgEditor.guiar(null); this.patio()?.guiar(null); }

  /* ---------- Lo que se pide ---------- */

  hace(que) {
    const { g } = this, q = g.paso; this.viendo = null; this.selectionManager.clearSelection();
    if (que === 'atras') { this.aviso = this.pasado = null; g.deshacer(); }
    else if (que === 'despacio') this.despacio = q.etapa;
    else if (que === 'omitir') { this.pasado = null; g.omitir(); }
    else if (que === 'poner') { this.aviso = this.pasado = null; g.recuperar(q.tipo === 'falta' || q.omitida ? q.id : this.culpable()); }
    else if (que === 'saltar') { this.aviso = null; g.saltar(); }
    else if (que === 'repetir') { this.aviso = this.pasado = null; this.reponer(); g.irA(g.pasos.findIndex((w) => w.tipo === 'maniobra')); }
    else if (que === 'siguiente') { this.alCambiar(this.siguiente()); return; }
    else if (que === 'resultados') { this.verResultados(); return; }
    else if (que === 'ocultar') g.mostrar();
    else if (que === 'libre') { this.alSeguirLibre(g.clave); return; }
    else if (que === 'todo') { this.aviso = this.pasado = null; const r = this.contando(() => g.completar()); if (!r.ok) this.aviso = { texto: enSimple(r.razon || ''), bloqueo: true }; }
    else if (que === 'hacer') { this.aviso = this.pasado = null; const r = this.contando(() => g.hacer()); if (!r.ok) this.aviso = { texto: enSimple(r.razon || ''), bloqueo: true }; }
    this.guardar(); this.mostrar();
  }

  /** Hace algo y anota qué pasó con el servicio: es lo que dice la tarjeta siguiente. */
  contando(hace) {
    const { g } = this, q = g.paso, sin = () => TopologyValidator.analyze(this.networkModel).unsuppliedLoads, antes = new Set(sin().map((c) => c.id)), r = hace(); if (!r.ok || q.tipo !== 'maniobra' || q.omitida) return r;
    const ahora = sin(), caen = ahora.filter((c) => !antes.has(c.id) && c.id !== q.id), vuelven = antes.size > ahora.length, parque = caen.some((c) => c.properties.grid), l = [];
    if (r.abren) l.push(r.abren.length ? `${r.abren.length > 1 ? 'Abrieron' : 'Abrió'} ${lista([...r.abren].sort((a, b) => g.orden.get(a.id) - g.orden.get(b.id)))}.` : 'No abrió ningún interruptor de esta subestación.');
    if (q.accion === 'falla' || q.accion === 'pierde') l.push(q.texto);
    if (parque) l.push('El parque dejó de entregar energía.'); else if (caen.length) l.push(`${caen.length > 1 ? 'Se quedaron' : 'Se quedó'} sin servicio ${lista(caen)}.`); else if (vuelven) l.push('Volvió el servicio.'); else if (q.accion === 'abre' && this.networkModel.getComponent(q.id)?.type === T.CIRCUIT_BREAKER) l.push('Nadie se quedó sin servicio.');
    this.pasado = l.length ? { texto: [...new Set(l)].join(' '), malo: Boolean(caen.length) } : null; return r;
  }

  /** La pieza que falta y que impide una maniobra: la primera del guion, o la primera que se omitió. */
  culpable() { const { g } = this; return g.guion.pasos.map((q) => q.id).find((id) => g.omitidas.has(id)) || [...g.omitidas][0]; }
  reponer() { const { g } = this; [...g.omitidas].forEach((id) => g.recuperar(id)); }
  irA(n) { const { g } = this; if (n === g.n) return; this.limpiar(); g.irA(n); this.guardar(); this.mostrar(); }
  reiniciar() { this.limpiar(); this.g.reiniciar(); this.guardar(); this.mostrar(); }
  guardar() { const { g } = this; this.memoria.guardar(g.clave, g.datos()); }
  siguiente() { const i = RUTA.indexOf(this.g.clave), l = [...RUTA.slice(i + 1), ...RUTA.slice(0, i)]; return l.find((k) => !this.memoria.hecha(k)) || l[0]; }

  /** Un toque en el patio o en el plano: la pieza que sigue se pone, y el equipo que toca se opera. De los demás se dice qué son. */
  tocar({ id, siguiente, mando }) {
    const { g } = this, q = g.paso; if (!id) { if (this.viendo) { this.viendo = null; this.selectionManager.clearSelection(); this.mostrar(); } return; }
    if (siguiente) { this.hace(this.repite() ? 'todo' : 'hacer'); return; }
    if (['opera', 'maniobra'].includes(q.tipo) && !q.omitida && id === q.id) { this.hace('hacer'); return; }
    if (mando && ['opera', 'maniobra'].includes(q.tipo)) { this.aviso = { texto: `Ese todavía no. Ahora va «${g.equipo(q.id).name}».` }; this.mostrar(); return; }
    this.viendo = id; this.selectionManager.select(id); this.mostrar();
  }

  /* ---------- Lo que se muestra ---------- */

  repite() { const { entera, igual, quedan } = this.g.grupo; return this.g.paso.tipo === 'equipo' && entera && igual && quedan.length > 1 && this.despacio !== this.g.paso.etapa; }

  mostrar() {
    this.alMostrar(); const { g } = this, q = g.paso, v = this.viendo && g.puesto(this.viendo) ? this.deRepaso(this.viendo) : this.vista(q); this.ver = v;
    const t = this.tarjeta, cuenta = g.terminado ? 'Terminada' : `Paso ${g.n + 1} de ${g.total}`; t.querySelector('[data-cuenta]').textContent = cuenta; t.querySelector('.gt-atras').disabled = !g.n; t.classList.toggle('mala', Boolean(v.mala)); t.classList.toggle('final', g.terminado && !this.viendo);
    t.querySelector('.gt-texto').innerHTML = `${this.pasado && !this.viendo ? `<p class="gt-paso${this.pasado.malo ? ' mal' : ''}">${html(this.pasado.texto)}</p>` : ''}<h2>${html(v.titulo)}</h2>${v.sub ? `<p class="gt-sub">${html(v.sub)}</p>` : ''}${(v.partes || []).map(([h, p]) => `${h ? `<h3>${html(h)}</h3>` : ''}<p>${html(p)}</p>`).join('')}${v.datos ? `<dl>${v.datos.map(([k, d]) => `<div><dt>${html(k)}</dt><dd>${html(d)}</dd></div>`).join('')}</dl>` : ''}${v.norma ? `<p class="gt-norma">${html(v.norma)}</p>` : ''}${this.aviso ? `<p class="gt-aviso">${html(this.aviso.texto)}</p>` : ''}`;
    t.querySelector('.gt-texto').scrollTop = 0;
    [['.gt-uno', v.uno], ['.gt-dos', v.dos], ['.gt-enlace', v.enlace]].forEach(([s, b]) => { const o = t.querySelector(s); o.hidden = !b; if (b) { o.textContent = b[0]; o.dataset.hace = b[1]; } });
    this.mostrarEtapas(cuenta); this.medir();
    const escena = this.escena(q, v); this.patio()?.paso(escena); this.svgEditor.mostrarPaso(escena); this.contar();
  }

  mostrarEtapas(cuenta) {
    const { g } = this, p = this.panel, et = g.etapas; p.querySelector('.gp-titulo').textContent = g.meta.name; p.querySelector('.gp-idea').textContent = g.guion.idea; p.querySelector('[data-cuenta]').textContent = cuenta; p.querySelector('[data-kv]').textContent = `${numero(g.meta.voltageLevel)} kV`;
    const b = p.querySelector('.gp-barra'); b.setAttribute('aria-valuemax', g.total); b.setAttribute('aria-valuenow', g.n); b.firstElementChild.style.width = `${(g.n / g.total) * 100}%`;
    p.querySelector('.gp-etapas').innerHTML = et.map((e) => {
      const igual = e.estado === 'pendiente' && e.igual && et.find((w) => w.id === e.igual), nota = e.id === 'maniobra' ? e.titulo : igual ? `Igual a «${igual.titulo}»` : '', inicio = e.pasos[0]?.i ?? g.total;
      return `<li class="${e.estado}"><button type="button" data-ir="${inicio}"${e.estado === 'actual' ? ' aria-current="step"' : ''}><i aria-hidden="true"></i><span>${html(e.id === 'maniobra' ? 'La maniobra' : e.titulo)}${nota ? `<small>${html(nota)}</small>` : ''}</span><span class="solo-lector">${{ lista: ', lista', actual: ', en curso', pendiente: '' }[e.estado]}</span></button>${e.estado === 'actual' && e.total > 1 ? `<ul>${this.pasosDe(e)}</ul>` : ''}</li>`;
    }).join('');
    const hechas = RUTA.filter((k) => this.memoria.hecha(k)).length; p.querySelector('[data-hechas]').textContent = hechas ? `${hechas} de ${RUTA.length} terminadas` : ''; p.querySelector('[data-reiniciar]').hidden = !g.n;
    // La etapa en curso siempre a la vista
    const va = p.querySelector('.gp-etapas li.actual'), c = p.closest('.sidebar-left'); if (va && c && c.clientHeight) { const y = va.offsetTop, fin = y + va.offsetHeight; if (y < c.scrollTop + 8) c.scrollTop = y - 90; else if (fin > c.scrollTop + c.clientHeight - 8) c.scrollTop = Math.min(y - 90, fin - c.clientHeight + 24); }
  }
  /** Los pasos de la etapa en curso. La puesta en servicio se resume por paños. */
  pasosDe(e) {
    const { g } = this, li = (estado, t) => `<li class="${estado}"><i aria-hidden="true"></i><span>${html(t)}</span></li>`;
    if (e.id === 'servicio') { const l = []; e.pasos.forEach((q) => { const u = l[l.length - 1]; if (u && u.grupo === q.grupo) u.pasos.push(q); else l.push({ grupo: q.grupo, pasos: [q] }); }); return l.map((u) => li(u.pasos.every((q) => q.i < g.n) ? 'lista' : u.pasos.some((q) => q.i === g.n) ? 'actual' : 'pendiente', g.montaje.find((m) => m.id === u.grupo).titulo)).join(''); }
    return e.pasos.map((q) => li(q.omitida && q.i < g.n ? 'omitida' : q.i < g.n ? 'lista' : q.i === g.n ? 'actual' : 'pendiente', q.tipo === 'maniobra' ? this.verbo(q)[0] : q.tipo === 'falta' ? `Sin «${g.equipo(q.id).name}»` : this.corto(q))).join('');
  }
  /** Título de una pieza en la lista y en su letrero. Si la etapa tiene varias barras o nodos, cada uno con su nombre. */
  corto({ id, rol }) { const { g } = this, varias = g.equipo(id).type === T.BUSBAR && [...g.rol].filter(([q, r]) => r === rol && g.deEtapa.get(q) === g.deEtapa.get(id)).length > 1; return varias ? g.equipo(id).name : PAPELES[rol].t; }

  /* ---------- Cada clase de paso ---------- */

  genero(id) { const ella = PAPELES[this.g.rol.get(id)].n.startsWith('la '), punta = [T.SOURCE, T.FEEDER_LOAD].includes(this.g.equipo(id).type); return { poner: `${punta ? 'Conectar' : 'Poner'}${ella ? 'la' : 'lo'}`, el: ella ? 'ella' : 'él' }; }
  verbo({ accion, id }) {
    const c = this.g.equipo(id), rol = this.g.rol.get(id), [v, boton] = VERBOS[accion === 'consigna' && c.properties.withdrawable ? 'extrae' : accion === 'cierra' && ['campo-solar', 'aerogeneradores'].includes(rol) ? 'conecta' : accion === 'cierra' && [T.SOURCE, T.FEEDER_LOAD].includes(c.type) ? 'llega' : accion]; return [`${v} «${c.name}»`, boton];
  }

  vista(q) {
    const { g } = this, { quedan, etapa, igual } = g.grupo;
    if (q.tipo === 'terreno') return { titulo: TERRENO.t, partes: [['Para qué', TERRENO.para], ['', TERRENO.detalle]], norma: TERRENO.norma, uno: ['Hacer la malla y las fundaciones', 'hacer'] };
    if (q.tipo === 'equipo') {
      if (this.repite()) return { titulo: etapa.titulo, partes: [['', `Lleva las mismas piezas que «${igual.titulo}», en el mismo orden. Puedes ponerlas todas de una vez.`], ['Las piezas', `${enFila(etapa.pasos.map((w) => PAPELES[w.rol].t))}.`]], uno: [`Poner las ${quedan.length} piezas`, 'todo'], dos: ['Una por una', 'despacio'] };
      const f = g.ficha(q.id), { poner, el } = this.genero(q.id);
      return { titulo: f.t, sub: `${f.comp.name}.${f.ubica ? ` ${f.ubica}` : ''}`, partes: [['Para qué', f.para], ...(f.falta ? [['Si falta', f.falta]] : [])], norma: f.norma, uno: [poner, 'hacer'], dos: f.falta ? [`Probar sin ${el}`, 'omitir'] : null, enlace: quedan.length > 1 ? [`Poner las ${quedan.length} que quedan de esta etapa`, 'todo'] : null };
    }
    if (q.tipo === 'falta') { const x = g.consecuencia(q.id), { poner, el } = this.genero(q.id); return { mala: true, titulo: x.titulo, partes: [['', x.texto]], norma: PAPELES[q.rol].norma, uno: [`${poner} ahora`, 'poner'], dos: x.obligatoria ? null : [`Seguir sin ${el}`, 'hacer'], marca: x.marca, nota: x.nota }; }
    if (q.tipo === 'opera') { const [t, b] = this.verbo(q), n = quedan.length, primera = g.pasos[g.n - 1].tipo !== 'opera'; return { titulo: t, sub: etapa.titulo, partes: [...(primera ? [[AVISO_SEC.t, AVISO_SEC.para]] : []), ['', q.texto]], norma: primera ? AVISO_SEC.norma : null, ...(this.aviso?.bloqueo ? { uno: ['Poner lo que falta', 'poner'], dos: ['Seguir sin hacerlo', 'saltar'] } : { uno: [b, 'hacer'], enlace: n > 1 ? [`Hacer las ${n} maniobras de este paño`, 'todo'] : null }) }; }
    if (q.tipo === 'maniobra') {
      const primera = g.pasos[g.n - 1].tipo !== 'maniobra', intro = primera ? [[g.guion.titulo, g.guion.intro]] : [], [t, b] = this.verbo(q);
      if (q.omitida) return { mala: true, titulo: t, partes: [...intro, ['', `No se puede: dejaste fuera «${g.equipo(q.id).name}», y este paso es suyo.`]], uno: [`${this.genero(q.id).poner} ahora`, 'poner'], dos: ['Seguir sin hacerlo', 'hacer'] };
      const despues = q.accion === 'falla' || q.accion === 'pierde', bloqueada = this.aviso?.bloqueo;
      return { titulo: t, partes: [...intro, ['', despues ? (q.accion === 'falla' ? 'Mira qué interruptores abren y quién se queda sin servicio.' : 'Mira quién se queda sin servicio.') : q.texto]], norma: q.accion === 'consigna' ? ENTREGA.consigna : q.accion === 'cierra' && g.equipo(q.id).type === T.EARTH_SWITCH ? ENTREGA.tierra : null, ...(bloqueada ? (g.omitidas.size ? { uno: ['Poner lo que falta', 'poner'], dos: ['Seguir sin hacerlo', 'saltar'] } : { uno: ['Seguir sin hacerlo', 'saltar'] }) : { uno: [b, 'hacer'] }) };
    }
    return this.fin();
  }

  /** El final: si resultó, qué se aprendió y los números de lo que se armó. */
  fin() {
    const { g } = this, final = new NetworkModel(); final.load(g.estadoEn(g.n)); const r = g.comprobar(final), sigue = this.siguiente(), meta = this.nombreDe(sigue), omitidas = [...g.omitidas].map((id) => g.equipo(id));
    const m = new NetworkModel(); m.load(g.enServicio()); const n1 = ReliabilityEngine.analyzeN1Contingencies(m), eco = EconomicEngine.calculateEconomics(m, n1);
    const datos = [['Equipos que, si fallan, cortan servicio', `${n1.criticalContingenciesCount} de ${n1.evaluatedAssetsCount}`], ['Energía perdida por fallas', `${numero(n1.totalEensMWhYear)} MWh/año`], ['Inversión estimada', `US$ ${numero(eco.totalCapexUsd / 1e6, 1)} millones`]];
    if (!r.ok) return { mala: true, titulo: 'La maniobra no resultó', partes: [...r.motivos.map((t) => ['', t]), ['Lo que faltó', `${lista(omitidas)}.`]], uno: ['Poner lo que falta y repetirla', 'repetir'], dos: [`Seguir con «${meta}»`, 'siguiente'] };
    return { titulo: 'La maniobra resultó', partes: [['', g.guion.cierre], ...(omitidas.length ? [['Lo que dejaste fuera', `${lista(omitidas)}. Aquí no hizo falta, pero en otra falla sí.`]] : [])], datos, uno: [`Seguir con «${meta}»`, 'siguiente'], dos: ['Ver los números', 'resultados'], enlace: ['Abrirla en modo libre', 'libre'] };
  }

  /** Repaso de una pieza ya puesta. */
  deRepaso(id) { const { g } = this, f = g.ficha(id); return { titulo: f.t, sub: f.comp.name, partes: [['Para qué', f.para]], norma: f.norma, uno: ['Volver al paso', 'nada'] }; }

  /** Qué se ve en el patio: lo que sigue, dónde mirar y qué dice cada letrero. */
  escena(q, v) {
    const { g } = this, de = (id) => g.montaje.find((e) => e.id === g.deEtapa.get(id)).pasos.map((w) => w.id), notas = {}, repite = this.repite();
    // Lo que falló durante la maniobra sigue dañado hasta el final
    g.pasos.slice(0, g.n).forEach((w) => { if (w.tipo === 'maniobra' && !w.omitida && ['falla', 'pierde'].includes(w.accion)) notas[w.id] = [w.accion === 'falla' ? 'Con falla' : 'Sin tensión', 'malo']; });
    if (q.tipo === 'terreno') return { malla: false };
    if (q.tipo === 'equipo') return { fantasmas: repite ? g.grupo.quedan.map((w) => w.id) : [q.id], titulo: repite ? g.grupo.etapa.titulo : this.corto(q), foco: de(q.id).some((id) => g.equipo(id).type !== T.BUSBAR) ? de(q.id) : [] };
    if (q.tipo === 'falta') { if (v.marca) notas[v.marca] = v.nota ? [v.nota, 'malo'] : ['', '']; return { foco: [...new Set([...de(q.id), ...(v.marca ? de(v.marca) : [])])], notas, operando: true, toca: v.marca }; }
    if (q.tipo === 'opera') return { foco: de(q.id), toca: q.id, operando: true };
    const suyos = [...new Set(g.guion.pasos.flatMap((w) => de(w.id)))]; return { foco: q.tipo === 'fin' ? [] : suyos, toca: q.tipo === 'maniobra' && !q.omitida ? q.id : null, notas, operando: true };
  }

  /* ---------- Resultados, tamaño y cuenta ---------- */

  /** Los números se sacan de lo que se armó, en servicio normal. */
  verResultados() { this.networkModel.load(this.g.enServicio()); this.alVerResultados(); const b = this.tarjeta.querySelector('.gt-dos'); b.textContent = 'Ocultar los números'; b.dataset.hace = 'ocultar'; }
  margen() { const t = this.tarjeta.getBoundingClientRect(), c = this.lienzo.getBoundingClientRect(); return { der: this.tarjeta.hidden || this.angosta() ? 0 : Math.max(0, c.right - t.left) }; }
  angosta() { return matchMedia('(max-width: 680px)').matches; }
  /** Si el texto no cabe entero, que se note. */
  avisarMas() { const t = this.tarjeta.querySelector('.gt-texto'); t.classList.toggle('sigue', t.scrollHeight - t.scrollTop - t.clientHeight > 6); }
  medir() { this.avisarMas(); this.lienzo.style.setProperty('--guia-alto', this.g && this.angosta() && !this.tarjeta.hidden ? `${Math.ceil(this.tarjeta.offsetHeight)}px` : '0px'); }
  /** Texto de la barra de estado. */
  cuenta() { const { g } = this, n = this.networkModel.components.size, vivo = TopologyValidator.analyze(this.networkModel).energizedComponentIds.size; return { izq: vivo ? `Con tensión: ${vivo} de ${n} equipos` : 'Patio sin tensión', der: `${g.n ? [...g.orden.keys()].filter((id) => g.puesto(id)).length : 0} de ${g.orden.size} equipos montados` }; }
  contar() { const c = this.cuenta(), pon = (id, t) => { const e = document.getElementById(id); if (e) e.textContent = t; }; pon('status-topology-summary', c.izq); pon('status-component-count', c.der); pon('status-selection-info', ''); }
  nombreDe(k) { return this.nombres[k]?.name || k; }
}
