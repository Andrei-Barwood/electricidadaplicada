/**
 * Montaje - SubstationTopologySim
 * El montaje guiado de una topología: pone cada equipo en su orden, deja omitir una pieza y mostrar qué provoca, energiza por pasos y termina con la
 * maniobra que la justifica. Solo lógica: no conoce la página ni el 3D.
 *
 * El avance es un número, n: cuántos pasos van hechos. De n y de las piezas omitidas sale siempre el mismo estado, así que deshacer, retomar o
 * saltar es calcularlo de nuevo.
 */

import { ComponentType as T, OperationalState } from '../model/components.js';
import { NetworkModel } from '../model/network-model.js';
import { InterlockingEngine } from '../model/interlocking-engine.js';
import { EventSeverity } from '../model/sequence-of-events.js';
import { TOPOLOGY_PRESETS_METADATA, buildTopology } from '../model/topology-presets.js';
import { aislamiento, enSerie, mapaDe } from '../model/nodos.js';
import { copia, fallar, lista, nodoDe, parteAbierto, sinServicio } from './comun.js';
import { consecuencia } from './consecuencias.js';
import { secuencia } from './secuencia.js';
import { PAPELES, fichaDe } from './papeles.js';
import { MANIOBRAS } from './maniobras.js';

const { OPEN, CLOSED, OUT_OF_SERVICE } = OperationalState;
const ESTADO = { abre: OPEN, cierra: CLOSED, consigna: OUT_OF_SERVICE };
const PAR = { 'selector-1': 'selector-2', 'selector-2': 'selector-1' };

export class Montaje {
  /**
   * @param {{ clave: string, networkModel: NetworkModel, interlocking: InterlockingEngine, datos?: { n?: number, omitidas?: Array<string> } }} opciones
   */
  constructor({ clave, networkModel, interlocking, datos = {} }) {
    const { components, connections, etapas } = buildTopology(clave), pasos = etapas.flatMap((e) => e.pasos.map((q) => ({ ...q, etapa: e.id })));
    Object.assign(this, { clave, networkModel, interlocking, meta: TOPOLOGY_PRESETS_METADATA[clave], guion: MANIOBRAS[clave], montaje: etapas });
    /** La topología completa y en servicio: a lo que hay que llegar. */
    this.plantilla = new NetworkModel(); this.plantilla.load({ components, connections });
    this.orden = new Map(pasos.map((q, i) => [q.id, i])); this.rol = new Map(pasos.map((q) => [q.id, q.rol])); this.deEtapa = new Map(pasos.map((q) => [q.id, q.etapa]));
    this.omitidas = new Set((datos.omitidas || []).filter((id) => this.orden.has(id) && this.omisible(id)));
    this.n = Math.max(0, Math.min(Math.trunc(Number(datos.n)) || 0, this.total));
  }

  /* ---------- Los pasos ---------- */

  /** Todos los pasos, del terreno a la maniobra. Dependen de lo que se haya omitido. */
  get pasos() {
    const clave = [...this.omitidas].sort().join(); if (this.hechos?.clave === clave) return this.hechos.l;
    const fuera = (id) => this.omitidas.has(id), l = [
      { tipo: 'terreno', etapa: 'terreno' },
      ...this.montaje.flatMap((e) => e.pasos.map((q) => ({ tipo: 'equipo', etapa: e.id, id: q.id, rol: q.rol, omitida: fuera(q.id) }))),
      ...[...this.omitidas].sort((a, b) => this.orden.get(a) - this.orden.get(b)).map((id) => ({ tipo: 'falta', etapa: 'falta', id, rol: this.rol.get(id) })),
      ...secuencia(this.enServicio(), this.montaje).map((q) => ({ tipo: 'opera', etapa: 'servicio', ...q })),
      ...this.guion.pasos.map((q) => ({ tipo: 'maniobra', etapa: 'maniobra', ...q, omitida: fuera(q.id) })),
      { tipo: 'fin', etapa: 'fin' }
    ];
    this.hechos = { clave, l }; return l;
  }
  get paso() { return this.pasos[this.n]; }
  get total() { return this.pasos.length - 1; }
  get terminado() { return this.paso.tipo === 'fin'; }
  equipo(id) { return this.plantilla.getComponent(id); }
  /** ¿Ya está puesto? */
  puesto(id) { return this.n > this.orden.get(id) + 1 && !this.omitidas.has(id); }

  /* ---------- Lo que se puede dejar fuera ---------- */

  /** Lo que el conductor atraviesa. Sin una barra, un transformador o una punta no hay circuito. */
  omisible(id) { return Boolean(PAPELES[this.rol.get(id)]?.falta); }
  /** Sin esto el paño no se puede energizar: se puede ver qué pasa, pero no seguir así. */
  obligatoria(id) { return this.equipo(id).type === T.CIRCUIT_BREAKER || Boolean(this.par(id) && this.omitidas.has(this.par(id)) && this.omitidas.has(id)); }
  /** El otro selector del mismo paño. */
  par(id) { const r = PAR[this.rol.get(id)]; return r ? [...this.rol].find(([q, x]) => x === r && this.deEtapa.get(q) === this.deEtapa.get(id))?.[0] || null : null; }
  /** Donde falta una pieza el conductor pasa de largo. Pero no donde iba un selector o un seccionador que va abierto: ahí queda un hueco. */
  hueco(id) { const c = this.equipo(id); return Boolean(PAR[this.rol.get(id)]) || (c.type === T.DISCONNECTOR && c.operationalState === OPEN && !c.properties.loadBreak); }
  /** Estado de un equipo en servicio. Si falta un selector, su par toma el circuito. */
  normal(c) { const par = this.par(c.id); return par && this.omitidas.has(par) && this.equipo(par).operationalState === CLOSED ? CLOSED : this.equipo(c.id).operationalState; }
  /** El interruptor del paño de una pieza, si está puesto: el que está en serie o, si el nodo se reparte, el de su misma etapa. */
  interruptorDe(id) {
    const esCB = (c) => c.type === T.CIRCUIT_BREAKER, mismos = [...this.orden.keys()].filter((q) => this.deEtapa.get(q) === this.deEtapa.get(id)).map((q) => this.equipo(q)).filter(esCB).sort((a, b) => Math.abs(this.orden.get(a.id) - this.orden.get(id)) - Math.abs(this.orden.get(b.id) - this.orden.get(id)));
    const cb = enSerie(this.plantilla, this.equipo(id)).find(esCB) || mismos[0]; return cb && !this.omitidas.has(cb.id) ? cb.id : null;
  }
  /** Los seccionadores que aíslan un interruptor. */
  seccionadoresDe(id) { return this.plantilla.getAllComponents().filter((c) => c.type === T.DISCONNECTOR && enSerie(this.plantilla, c).some((q) => q.id === id)); }
  /** Interruptores cuya protección no ve la corriente, porque se omitió su TC. */
  get ciegos() { return new Set([...this.omitidas].filter((id) => this.equipo(id).type === T.CURRENT_TRANSFORMER).map((id) => this.interruptorDe(id)).filter(Boolean)); }
  /** Lo que provoca haber dejado fuera una pieza. */
  consecuencia(id) { return consecuencia(this, id); }

  /* ---------- Para mostrar ---------- */

  /** Las etapas y cuánto va de cada una. */
  get etapas() {
    const e = (id, titulo, extra = {}) => { const pasos = this.pasos.map((q, i) => ({ ...q, i })).filter((q) => q.etapa === id), hechos = pasos.filter((q) => q.i < this.n).length; return { id, titulo, ...extra, pasos, hechos, total: pasos.length, estado: hechos === pasos.length ? 'lista' : this.paso.etapa === id ? 'actual' : 'pendiente' }; };
    return [e('terreno', 'Malla de tierra y fundaciones'), ...this.montaje.map((q) => e(q.id, q.titulo, { igual: q.igual })), ...(this.omitidas.size ? [e('falta', 'Lo que dejaste fuera')] : []), e('servicio', 'Puesta en servicio'), e('maniobra', this.guion.titulo)];
  }

  /** Los pasos que quedan de la etapa, o del mismo paño si se está energizando. igual: la etapa ya hecha a la que se parece. */
  get grupo() {
    const de = (q) => `${q.etapa}/${q.grupo || ''}`, actual = de(this.paso), quedan = []; for (let i = this.n; i < this.total && de(this.pasos[i]) === actual; i++) quedan.push(this.pasos[i]);
    const etapa = this.montaje.find((q) => q.id === (this.paso.grupo || this.paso.etapa)) || null; return { etapa, quedan, entera: !this.n || de(this.pasos[this.n - 1]) !== actual, igual: etapa?.igual ? this.montaje.find((q) => q.id === etapa.igual) : null };
  }

  /** Lo que dice la tarjeta de una pieza: su papel y dónde va. */
  ficha(id) {
    const comp = this.equipo(id), mio = this.orden.get(id), o = (c) => this.orden.get(c.id), rol = (c) => this.rol.get(c.id), { dueno, ramas } = mapaDe(this.plantilla);
    // De cada lado manda la barra; si no hay, el equipo con que sigue el paño. Un seccionador de transferencia cuelga de costado: se nombra solo si no hay otro
    const peso = (c) => (c.type === T.BUSBAR ? 0 : rol(c) === 'secc-transferencia' ? 900 : PAR[rol(c)] ? 500 : this.rol.get(id) === 'secc-transferencia' && o(c) > mio ? 2 : 1) + Math.abs(o(c) - mio) / 100;
    const lados = comp.type === T.BUSBAR ? [] : comp.terminals.map((t) => nodoDe(ramas, t.id).map((x) => dueno.get(x)).filter((c) => c.id !== id).sort((a, b) => peso(a) - peso(b))[0]).filter(Boolean).sort((a, b) => o(a) - o(b));
    return { ...fichaDe({ rol: this.rol.get(id) }, comp, lados[0]), comp, ubica: ubicar(lados.map((c) => this.nombrar(c)), lados.map((c) => o(c) < mio)) };
  }
  /** Cómo se nombra un equipo al ubicar a otro. Si hay varias barras con el mismo papel, por su nombre. */
  nombrar(c) { const r = this.rol.get(c.id), varias = c.type === T.BUSBAR && [...this.rol.values()].filter((q) => q === r).length > 1; return varias ? `«${c.name}»` : PAPELES[r].n; }

  /* ---------- Avanzar y volver ---------- */

  /** Hace el paso que sigue. Si un enclavamiento lo impide, no avanza y dice por qué. */
  hacer() {
    const q = this.paso; if (q.tipo === 'fin') return { ok: false };
    if (q.tipo === 'falta' && this.obligatoria(q.id)) return { ok: false, razon: `Sin «${this.equipo(q.id).name}» este paño no se puede poner en servicio.` };
    if (q.tipo === 'opera' || (q.tipo === 'maniobra' && !q.omitida)) { const r = this.ejecutar(this.networkModel, this.interlocking, q); if (r.ok) this.n++; return r; }
    this.n++; this.mostrar(); return { ok: true };
  }
  /** Deja fuera la pieza que sigue. */
  omitir() { const q = this.paso; if (q.tipo !== 'equipo' || !this.omisible(q.id)) return false; this.omitidas.add(q.id); this.n++; this.mostrar(); return true; }
  /** Hace lo que queda del grupo. Se detiene si algo no se puede. */
  completar() {
    const fin = this.n + this.grupo.quedan.length; if (this.paso.tipo === 'equipo') { this.n = fin; this.mostrar(); return { ok: true }; }
    let r = { ok: true }; while (this.n < fin && r.ok) r = this.hacer(); return r;
  }
  /** Pasa por alto una maniobra que no se puede hacer porque falta una pieza. */
  saltar() { if (this.paso.tipo === 'maniobra' || this.paso.tipo === 'opera') this.n++; }
  /** Vuelve un paso. Una pieza que se había omitido vuelve a ofrecerse. */
  deshacer() { if (!this.n) return; const q = this.pasos[this.n - 1]; if (q.tipo === 'equipo') this.omitidas.delete(q.id); this.n--; this.mostrar(); }
  /** Pone una pieza que se había dejado fuera, y sigue en el mismo paso. */
  recuperar(id) {
    if (!this.omitidas.has(id)) return; const antes = this.pasos.map(firma), estaba = this.paso; this.omitidas.delete(id);
    // En la lista de lo que falta, el siguiente ocupa su lugar. En una maniobra hay que buscar dónde quedó
    if (estaba.tipo !== 'equipo' && estaba.tipo !== 'falta') { const ahora = this.pasos.map(firma); let i = this.n; while (i < antes.length - 1 && !ahora.includes(antes[i])) i++; this.n = ahora.indexOf(antes[i]); }
    else if (estaba.tipo === 'falta' && estaba.id !== id && this.orden.get(id) < this.orden.get(estaba.id)) this.n--;
    this.mostrar();
  }
  /** Salta a un paso. Hacia atrás, lo que se había omitido más adelante vuelve a ofrecerse. */
  irA(n) {
    const k = Math.max(0, Math.min(n, this.total)); if (k < this.n) for (const id of [...this.omitidas]) if (this.orden.get(id) + 1 >= k) this.omitidas.delete(id);
    this.n = Math.min(k, this.total); this.mostrar();
  }
  reiniciar() { this.omitidas.clear(); this.irA(0); }
  datos() { return { n: this.n, omitidas: [...this.omitidas], terminado: this.terminado }; }

  /** Carga en el patio lo que corresponde al paso actual: la obra como va o, si se está viendo una omisión, lo que provoca. */
  mostrar() { const q = this.paso; this.networkModel.load(q.tipo === 'falta' ? this.consecuencia(q.id).escena : this.estadoEn(this.n)); }

  /* ---------- El estado en cada paso ---------- */

  /** Equipos y ramas después de n pasos. */
  estadoEn(n) {
    const hechos = this.pasos.slice(0, n), ids = new Set(hechos.filter((q) => q.tipo === 'equipo' && !q.omitida).map((q) => q.id)), red = this.red(ids, (c) => (parteAbierto(c) ? OPEN : CLOSED)), ops = hechos.filter((q) => q.tipo === 'opera' || (q.tipo === 'maniobra' && !q.omitida)); if (!ops.length) return red;
    const m = new NetworkModel(), motor = new InterlockingEngine(null, null); m.load(red); ops.forEach((q) => this.ejecutar(m, motor, q)); return { components: m.getAllComponents(), connections: m.getAllConnections() };
  }
  /** La topología completa y en servicio, menos lo que se dejó fuera. */
  enServicio() { return this.red(new Set([...this.orden.keys()].filter((id) => !this.omitidas.has(id))), (c) => this.normal(c)); }
  /** Los equipos pedidos, con el estado que diga cada uno, y las ramas que los unen. */
  red(ids, estado) { return { components: this.plantilla.getAllComponents().filter((c) => ids.has(c.id)).map((c) => ({ ...copia(c), operationalState: estado(c), isEnergized: false })), connections: this.ramas(ids) }; }

  /** Las ramas entre lo que está puesto. Donde se omitió una pieza, se une lo que ella unía. */
  ramas(ids) {
    const l = this.plantilla.getAllConnections().filter((r) => ids.has(r.fromComponentId) && ids.has(r.toComponentId)).map((r) => ({ ...r, isEnergized: false })); if (!this.omitidas.size) return l;
    const { dueno, ramas } = mapaDe(this.plantilla), vistos = new Set(), puestas = new Map(); l.forEach((r) => [[r.fromTerminalId, r.toTerminalId], [r.toTerminalId, r.fromTerminalId]].forEach(([a, b]) => puestas.set(a, [...(puestas.get(a) || []), b])));
    for (const id of this.omitidas) for (const { id: inicio } of this.equipo(id).terminals) {
      if (vistos.has(inicio)) continue; const nodo = [inicio]; vistos.add(inicio);
      for (let i = 0; i < nodo.length; i++) { const c = dueno.get(nodo[i]), dentro = this.omitidas.has(c.id) && !this.hueco(c.id) ? c.terminals.map((t) => t.id) : []; for (const x of [...dentro, ...ramas.get(nodo[i])]) if (!vistos.has(x)) { vistos.add(x); nodo.push(x); } }
      // Cada grupo de bornes que quedó suelto se une con el que va más afuera
      const lugar = (t) => this.orden.get(dueno.get(t).id), bornes = nodo.filter((t) => ids.has(dueno.get(t).id)).sort((a, b) => lugar(b) - lugar(a)), unidos = new Set();
      for (const t of bornes) { if (unidos.has(t)) continue; [t, ...nodoDe(puestas, t)].forEach((x) => unidos.add(x)); if (t !== bornes[0]) l.push({ id: `PUENTE-${t}`, fromComponentId: dueno.get(t).id, fromTerminalId: t, toComponentId: dueno.get(bornes[0]).id, toTerminalId: bornes[0], isEnergized: false }); }
    }
    return l;
  }

  /* ---------- Operar ---------- */

  /** Ejecuta un paso de operación sobre una red. */
  ejecutar(m, motor, { accion, id }) {
    if (accion === 'falla') return { ok: true, ...fallar(m, id, this.ciegos, motor.soe) };
    if (accion === 'pierde') { const c = m.getComponent(id); m.updateComponent(id, { operationalState: OPEN }); motor.soe?.log({ componentId: id, componentName: c.name, componentType: c.type, previousState: CLOSED, newState: OPEN, severity: EventSeverity.ALARM, message: `Se perdió «${c.name}».` }); return { ok: true }; }
    const r = motor.executeSwitching(id, ESTADO[accion], m); return { ok: r.success, razon: r.reason };
  }

  /** ¿Resultó la maniobra? Se mira la red, no lo que dice el texto. */
  comprobar(m = this.networkModel) {
    const { aislar, sinServicio: esperadas = [], pasos } = this.guion, fuera = sinServicio(m), demas = fuera.filter((c) => !esperadas.includes(c.id)), motivos = [], equipo = aislar && m.getComponent(aislar);
    if (equipo) { const a = aislamiento(m, aislar); if (a.vivos.length) motivos.push(`«${equipo.name}» sigue con tensión por un lado. No se le puede entregar a nadie para que trabaje en él.`); else if (!a.aislado) motivos.push(`«${equipo.name}» no tiene un corte a la vista por todos sus lados. No se le puede entregar a nadie para que trabaje en él.`); }
    if (demas.length) motivos.push(`${demas.length > 1 ? 'Quedaron' : 'Quedó'} sin servicio ${lista(demas)}, y no tenía que pasar.`);
    for (const { id } of pasos) if (this.omitidas.has(id) && this.equipo(id).type === T.EARTH_SWITCH) motivos.push(`No hay «${this.equipo(id).name}»: la tierra tiene que ponerse a mano, con equipos portátiles.`);
    return { ok: !motivos.length, motivos, sinServicio: fuera };
  }
}

/** Identifica un paso aunque cambie la lista: qué se hace, con qué equipo y cuántas veces se ha hecho antes. */
const firma = (q, i, l) => [q.etapa, q.accion, q.id, l.slice(0, i).filter((w) => w.etapa === q.etapa && w.accion === q.accion && w.id === q.id).length].join('|');
/** «de el» no existe. */
const de = (n) => (n.startsWith('el ') ? `del ${n.slice(3)}` : `de ${n}`);
/** Dónde va una pieza: entre lo que ya está puesto, o después de una y antes de la que sigue. */
function ubicar(n, puestos) { if (!n.length || !puestos[0]) return ''; if (n.length < 2) return `Va después ${de(n[0])}.`; return puestos[1] ? `Va entre ${n[0]} y ${n[1]}.` : `Va después ${de(n[0])} y antes ${de(n[1])}.`; }
