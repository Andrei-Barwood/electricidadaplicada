/**
 * Application - SubstationTopologySim
 * Coordinador central del ciclo de vida y orquestador de componentes.
 */

import { EventBus } from './event-bus.js';
import { StateStore } from './state-store.js';
import { NetworkModel } from '../model/network-model.js';
import { ComponentType, OperationalState, createComponent, isSwitch } from '../model/components.js';
import { SelectionManager } from '../editor/selection-manager.js';
import { SvgEditor } from '../editor/svg-editor.js';
import { Toolbar } from '../ui/toolbar.js';
import { PropertiesPanel } from '../ui/properties-panel.js';
import { PresetsPanel } from '../ui/presets-panel.js';
import { SoePanel } from '../ui/soe-panel.js';
import { ReliabilityPanel } from '../ui/reliability-panel.js';
import { EconomicsPanel } from '../ui/economics-panel.js';
import { GuiaPanel } from '../ui/guia-panel.js';
import { crearMemoria } from '../guia/memoria.js';
import { DxfExporter } from '../model/dxf-exporter.js';
import { laminaA1 } from '../model/lamina-a1.js';
import { TOPOLOGY_PRESET_KEYS, TOPOLOGY_PRESETS_METADATA, loadTopologyPreset } from '../model/topology-presets.js';
import { SequenceOfEvents } from '../model/sequence-of-events.js';
import { InterlockingEngine } from '../model/interlocking-engine.js';
import { crearPatio, hay3D } from '../vista3d/patio.js';
import { lugarLibre } from '../vista3d/disposicion.js';

export class Application {
  constructor() {
    this.eventBus = new EventBus();
    this.stateStore = new StateStore(this.eventBus);
    this.networkModel = new NetworkModel(this.eventBus);
    this.selectionManager = new SelectionManager(this.stateStore, this.eventBus);
    this.soe = new SequenceOfEvents(this.eventBus);
    this.interlockingEngine = new InterlockingEngine(this.eventBus, this.soe);
  }

  /**
   * Inicializa los subsistemas del editor e inyecta el escenario inicial.
   */
  start() {
    const canvasContainer = document.getElementById('canvas-container');
    const propertiesContainer = document.getElementById('properties-container');

    if (!canvasContainer || !propertiesContainer) {
      throw new Error('[Application] Contenedores estructurales del DOM no encontrados');
    }

    // Inicializar subsistemas del editor
    this.svgEditor = new SvgEditor(
      canvasContainer,
      this.networkModel,
      this.stateStore,
      this.eventBus,
      this.selectionManager
    );

    this.toolbar = new Toolbar(
      this.svgEditor,
      this.networkModel,
      this.stateStore,
      this.eventBus,
      this.selectionManager
    );

    this.propertiesPanel = new PropertiesPanel(
      propertiesContainer,
      this.networkModel,
      this.eventBus,
      this.selectionManager,
      this.interlockingEngine
    );

    const presetsContainer = document.getElementById('presets-panel-container');
    if (presetsContainer) {
      this.presetsPanel = new PresetsPanel(
        presetsContainer,
        this.networkModel,
        this.svgEditor,
        this.eventBus,
        this.selectionManager
      );
    }

    const soeContainer = document.getElementById('soe-panel-container');
    if (soeContainer) {
      this.soePanel = new SoePanel(
        soeContainer,
        this.interlockingEngine,
        this.soe,
        this.networkModel,
        this.eventBus
      );
    }

    const relContainer = document.getElementById('reliability-panel-container');
    if (relContainer) {
      this.reliabilityPanel = new ReliabilityPanel(
        relContainer,
        this.networkModel,
        this.eventBus,
        this.svgEditor
      );
    }

    const econContainer = document.getElementById('economics-panel-container');
    if (econContainer) {
      this.economicsPanel = new EconomicsPanel(
        econContainer,
        this.networkModel,
        this.eventBus
      );
    }

    this.initTabs();
    this.initPalette();
    this.subscribeGlobalEvents();
    this.initVista3D(canvasContainer);
    this.initPanelesAngostos();

    if (this.presetsPanel && document.getElementById('guia-panel')) {
      this.initModo(canvasContainer);
    } else if (this.presetsPanel) {
      this.presetsPanel.selectAndLoadPreset(TOPOLOGY_PRESET_KEYS.SINGLE_BUS);
    } else {
      this.loadInitialSchematic();
    }

    console.info('[SubstationTopologySim] v1.0.0 inicializado: Suite completa de simulación, confiabilidad, economía y CAD DXF activa.');
  }

  /**
   * Dos modos sobre el mismo simulador. Guiado: la topología se monta pieza por pieza. Libre: llega completa, para moverla y cambiarla.
   * La dirección dice en cuál se está y con qué topología: #guiado/RING_BUS.
   * @param {HTMLElement} lienzo
   */
  initModo(lienzo) {
    let almacen = null;
    try { almacen = window.localStorage; } catch (e) { /* bloqueado por el navegador */ }
    this.memoria = crearMemoria(almacen);
    this.pagina = document.querySelector('.app-container');
    this.guia = new GuiaPanel({
      panel: document.getElementById('guia-panel'), lienzo, networkModel: this.networkModel, interlocking: this.interlockingEngine, eventBus: this.eventBus, selectionManager: this.selectionManager,
      svgEditor: this.svgEditor, patio: () => this.patio, memoria: this.memoria, nombres: TOPOLOGY_PRESETS_METADATA,
      alMostrar: () => { this.pagina.classList.remove('con-resultados'); this.marcarHechas(); },
      alVerResultados: () => this.verResultados(),
      alSeguirLibre: (clave) => this.cambiarModo('libre', clave, true),
      alCambiar: (clave) => this.cambiarModo('guiado', clave)
    });
    this.toolbar.summary = () => { if (!this.guia.activa) return false; this.guia.contar(); return true; };
    this.presetsPanel.onChoose = (clave) => { if (this.modo !== 'guiado') { this.memoria.recordar('libre', clave); this.anotarDireccion('libre', clave); return false; } this.cambiarModo('guiado', clave); return true; };
    document.getElementById('modo-nav').addEventListener('click', (e) => { const b = e.target.closest('[data-modo-ir]'); if (b && b.dataset.modoIr !== this.modo) this.cambiarModo(b.dataset.modoIr, this.presetsPanel.activePresetKey || TOPOLOGY_PRESET_KEYS.SINGLE_BUS); });

    const pedido = () => { const m = /^#(guiado|libre)(?:\/([A-Z0-9_]+))?$/.exec(location.hash); return { modo: m?.[1], clave: TOPOLOGY_PRESETS_METADATA[m?.[2]] ? m[2] : null }; }, inicial = pedido();
    const clave = inicial.clave || (TOPOLOGY_PRESETS_METADATA[this.memoria.ultima] ? this.memoria.ultima : TOPOLOGY_PRESET_KEYS.SINGLE_BUS);
    this.cambiarModo(inicial.modo || this.memoria.modo || 'guiado', clave);
    window.addEventListener('hashchange', () => { const q = pedido(); if (q.modo && (q.modo !== this.modo || (q.clave && q.clave !== this.presetsPanel.activePresetKey))) this.cambiarModo(q.modo, q.clave || this.presetsPanel.activePresetKey); });
  }

  /**
   * @param {'guiado'|'libre'} modo
   * @param {string} clave Topología
   * @param {boolean} [conservar] En modo libre, seguir con lo que se armó en vez de cargar la topología completa
   */
  cambiarModo(modo, clave, conservar = false) {
    const armada = conservar && this.guia.g ? this.guia.g.enServicio() : null;
    this.modo = modo;
    this.pagina.dataset.modo = modo;
    this.pagina.classList.remove('con-resultados');
    document.querySelectorAll('[data-modo-ir]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modoIr === modo)));
    // Quien guardó un proyecto lo puede abrir también desde la guía: al cargarlo se pasa al modo libre
    document.getElementById('btn-load-project')?.classList.toggle('solo-libre', !this.proyectoGuardado());
    const panel = document.getElementById('btn-panel-izq');
    if (panel) panel.textContent = modo === 'guiado' ? 'Etapas' : 'Equipos';
    this.memoria.recordar(modo, clave);
    this.anotarDireccion(modo, clave);
    if (modo === 'guiado') {
      // La guía se apoya en los enclavamientos: si quedaron en bypass, se reponen
      if (!this.interlockingEngine.enabled) this.interlockingEngine.setInterlockingEnabled(true);
      this.guia.abrir(clave);
      return;
    }
    this.guia.cerrar();
    if (!armada) { this.presetsPanel.selectAndLoadPreset(clave); return; }
    this.networkModel.load(armada);
    this.eventBus.emit('preset:loaded', { presetKey: clave, metadata: TOPOLOGY_PRESETS_METADATA[clave] });
    setTimeout(() => this.svgEditor.zoomToFit(), 60);
  }

  /** La dirección sirve para volver o para mandarle a alguien justo esta topología. */
  anotarDireccion(modo, clave) {
    try { history.replaceState(null, '', `#${modo}/${clave}`); } catch (e) { /* abierta como archivo */ }
  }

  /** En la lista, las topologías ya terminadas llevan un visto. */
  marcarHechas() {
    document.querySelectorAll('#quick-preset-select option').forEach((o) => { o.textContent = `${this.memoria.hecha(o.value) ? '✓ ' : ''}${o.textContent.replace(/^✓ /, '')}`; });
  }

  /** Confiabilidad y costos de lo que se armó, con el panel derecho a la vista. */
  verResultados() {
    this.pagina.classList.add('con-resultados');
    document.getElementById('tab-btn-reliability')?.click();
    this.economicsPanel?.runEconomics();
    const boton = document.getElementById('btn-panel-der');
    if (boton?.offsetParent && boton.getAttribute('aria-expanded') !== 'true') boton.click();
  }

  /**
   * Inicializa la navegación por pestañas en el panel lateral derecho.
   */
  initTabs() {
    const tabBtnProp = document.getElementById('tab-btn-properties');
    const tabBtnSoe = document.getElementById('tab-btn-soe');
    const tabBtnRel = document.getElementById('tab-btn-reliability');
    const tabBtnEcon = document.getElementById('tab-btn-economics');
    const tabContentProp = document.getElementById('tab-content-properties');
    const tabContentSoe = document.getElementById('tab-content-soe');
    const tabContentRel = document.getElementById('tab-content-reliability');
    const tabContentEcon = document.getElementById('tab-content-economics');

    const activateTab = (activeBtn, activeContent) => {
      [tabBtnProp, tabBtnSoe, tabBtnRel, tabBtnEcon].forEach(btn => btn?.classList.remove('active'));
      [tabContentProp, tabContentSoe, tabContentRel, tabContentEcon].forEach(c => c?.classList.remove('active'));
      activeBtn?.classList.add('active');
      activeContent?.classList.add('active');
    };

    tabBtnProp?.addEventListener('click', () => activateTab(tabBtnProp, tabContentProp));
    tabBtnSoe?.addEventListener('click', () => activateTab(tabBtnSoe, tabContentSoe));
    tabBtnRel?.addEventListener('click', () => {
      activateTab(tabBtnRel, tabContentRel);
      this.reliabilityPanel?.runAnalysis();
    });
    tabBtnEcon?.addEventListener('click', () => {
      activateTab(tabBtnEcon, tabContentEcon);
      this.economicsPanel?.runEconomics();
    });

    this.eventBus.on('soe:event-logged', () => {
      const badge = document.getElementById('tab-soe-badge');
      if (badge) badge.textContent = this.soe.events.length;
    });

    // Si se bloquea una maniobra, alertar en pestaña SOE
    this.eventBus.on('interlocking:blocked', () => {
      const badge = document.getElementById('tab-soe-badge');
      if (badge) {
        badge.classList.remove('badge-alert');
        void badge.offsetWidth;
        badge.classList.add('badge-alert');
      }
    });
  }

  /**
   * Configura la paleta interactiva de componentes del panel izquierdo.
   */
  initPalette() {
    const paletteItems = document.querySelectorAll('.palette-item');

    paletteItems.forEach(item => {
      const type = item.dataset.componentType;

      // Evento Drag & Drop estándar
      item.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('application/substation-component-type', type);
        e.dataTransfer.effectAllowed = 'copy';
      });

      // Clic directo para añadir al centro de la vista
      item.addEventListener('click', () => {
        if (this.patio?.activa) {
          const { x, y } = this.patio.centro();
          this.agregarEnPatio(type, x, y);
          return;
        }
        const { x, y, zoom } = this.stateStore.viewport;
        const rect = this.svgEditor.svg.getBoundingClientRect();
        const centerWorldX = (-x + rect.width / 2) / zoom;
        const centerWorldY = (-y + rect.height / 2) / zoom;

        const snappedX = this.svgEditor.snap(centerWorldX);
        const snappedY = this.svgEditor.snap(centerWorldY);

        const newComp = this.networkModel.createFreeComponent(type, {
          x: snappedX,
          y: snappedY
        });

        this.networkModel.addComponent(newComp);
        this.selectionManager.select(newComp.id);
      });
    });
  }

  /**
   * Agrega un equipo centrado en un punto del patio, en el lugar libre más cercano, y lo deja seleccionado.
   */
  agregarEnPatio(type, x, y) {
    const comp = this.networkModel.createFreeComponent(type, { x: 0, y: 0 });
    const { width, height } = comp.dimensions;
    comp.position = lugarLibre(this.networkModel, comp, this.svgEditor.snap(x - width / 2), this.svgEditor.snap(y - height / 2));
    this.networkModel.addComponent(comp);
    this.selectionManager.select(comp.id);
  }

  /**
   * En una pantalla angosta los paneles laterales se abren encima del patio, uno a la vez.
   */
  initPanelesAngostos() {
    const lados = ['izq', 'der'].map((l) => ({ boton: document.getElementById(`btn-panel-${l}`), panel: document.getElementById(`panel-${l}`) })).filter((l) => l.boton && l.panel);
    const abrir = (cual) => lados.forEach((l) => { const si = l === cual; l.panel.classList.toggle('abierto', si); l.boton.setAttribute('aria-expanded', String(si)); });
    lados.forEach((l) => l.boton.addEventListener('click', () => abrir(l.panel.classList.contains('abierto') ? null : l)));
    document.getElementById('canvas-container').addEventListener('pointerdown', (e) => { if (!e.target.closest('.canvas-top-navbar')) abrir(null); });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') abrir(null); });
    // Al elegir un equipo, una topología o una etapa se vuelve al patio, que es donde se ve el resultado
    lados[0]?.panel.addEventListener('click', (e) => { if (e.target.closest('.palette-item, .preset-card-btn, [data-ir], [data-reiniciar]')) abrir(null); });
  }

  /**
   * Vista 3D: el mismo modelo, dibujado como patio. Sin las bibliotecas del sitio o sin WebGL queda el plano 2D.
   */
  initVista3D(contenedor) {
    const boton = document.getElementById('btn-vista');
    if (!boton || !hay3D()) return;
    try {
      this.patio = crearPatio({
        contenedor, boton, networkModel: this.networkModel, stateStore: this.stateStore, eventBus: this.eventBus,
        selectionManager: this.selectionManager, svgEditor: this.svgEditor, interlockingEngine: this.interlockingEngine
      });
    } catch (e) {
      // Falle donde falle, no puede arrastrar al simulador
      this.sin3d = e.message || String(e);
      console.warn('[Application] Queda el plano 2D:', this.sin3d);
      contenedor.classList.remove('en-3d');
      contenedor.querySelector('.patio3d')?.remove();
      boton.hidden = true;
      return;
    }
    document.getElementById('quick-btn-zoom-fit')?.addEventListener('click', () => { if (this.patio.activa) this.patio.centrar(); });
  }

  /**
   * Escucha eventos globales entre módulos.
   */
  subscribeGlobalEvents() {
    this.svgEditor.alSoltar = (type, x, y) => (this.patio?.activa ? this.patio.enPlano(x, y) : null);
    this.eventBus.on('editor:drop-component', ({ type, position }) => {
      if (this.patio?.activa) {
        this.agregarEnPatio(type, position.x, position.y);
        return;
      }
      const newComp = this.networkModel.createFreeComponent(type, {
        x: position.x,
        y: position.y
      });
      this.networkModel.addComponent(newComp);
      this.selectionManager.select(newComp.id);
    });

    // Maniobra directa de conmutación desde el lienzo
    this.eventBus.on('editor:component-toggle-requested', ({ componentId }) => {
      if (!isSwitch(this.networkModel.getComponent(componentId)?.type)) return;
      this.interlockingEngine.toggleComponent(componentId, this.networkModel);
    });

    // Guardado y carga local
    document.getElementById('btn-save-project')?.addEventListener('click', () => {
      this.saveToLocalStorage();
    });

    document.getElementById('btn-load-project')?.addEventListener('click', () => {
      this.loadFromLocalStorage();
    });

    this.initExportacion();
  }

  /**
   * Láminas A1 en DXF y PDF, con laminas.js del sitio. Si la carpeta se sirve sola y no está, baja el DXF R12 de siempre.
   */
  initExportacion() {
    const boton = document.getElementById('btn-export-dxf');
    if (!boton) return;

    if (typeof Laminas === 'undefined') {
      boton.addEventListener('click', () => {
        const presetKey = this.presetsPanel?.activePresetKey || 'subestacion';
        DxfExporter.downloadDXF(this.networkModel, `${presetKey}_unifilar.dxf`);
      });
      return;
    }

    // El aviso flota sobre el plano, así que se retira solo cuando ya dijo el resultado
    const estado = document.getElementById('export-estado');
    let reloj = null;
    const aviso = {
      set textContent(texto) {
        estado.textContent = texto;
        clearTimeout(reloj);
        if (!/^(Dibujando|\d)/.test(texto)) reloj = setTimeout(() => { estado.textContent = ''; }, 9000);
      }
    };
    // A medio montar no hay proyecto que dibujar
    boton.addEventListener('click', (e) => {
      const g = this.guia?.g, faltan = g && g.paso.tipo !== 'fin' ? [...g.orden.keys()].filter((id) => !g.puesto(id) && !g.omitidas.has(id)).length : 0;
      if (!faltan) return;
      e.stopImmediatePropagation();
      aviso.textContent = `Las láminas salen cuando esté todo montado: ${faltan === 1 ? 'falta 1 equipo' : `faltan ${faltan} equipos`}.`;
    }, true);
    Laminas.conectar(null, () => {
      const clave = this.presetsPanel?.activePresetKey;
      // La topología de partida, intacta: con ella se compara lo que está conectado
      let plantilla = null;
      if (clave) { plantilla = new NetworkModel(); loadTopologyPreset(plantilla, clave); }
      // En la guía el patio puede estar a mitad de una maniobra: la lámina lo muestra en servicio normal
      let modelo = this.networkModel;
      if (this.guia?.g) { modelo = new NetworkModel(); modelo.load(this.guia.g.enServicio()); }
      return laminaA1(modelo, {
        clave, plantilla, meta: TOPOLOGY_PRESETS_METADATA[clave], parametros: this.economicsPanel?.params, fecha: Laminas.hoy(), interlocking: this.interlockingEngine,
        Conexionado: typeof Conexionado === 'undefined' ? null : Conexionado
      });
    }, boton, aviso);
  }

  /**
   * Guarda el estado del proyecto en localStorage.
   */
  saveToLocalStorage() {
    const data = this.networkModel.toJSON();
    localStorage.setItem('substation_sim_project', JSON.stringify(data));
    alert('Proyecto guardado correctamente en almacenamiento local con toda su conectividad galvánica.');
  }

  /** El proyecto guardado en este navegador, o null. */
  proyectoGuardado() {
    try { return localStorage.getItem('substation_sim_project'); } catch (e) { return null; }
  }

  /**
   * Carga el estado del proyecto desde localStorage.
   */
  loadFromLocalStorage() {
    const raw = this.proyectoGuardado();
    if (!raw) {
      alert('No se encontró ningún proyecto guardado previamente.');
      return;
    }
    try {
      const data = JSON.parse(raw);
      if (this.modo === 'guiado') this.cambiarModo('libre', this.presetsPanel.activePresetKey);
      this.networkModel.fromJSON(data);
      this.svgEditor.zoomToFit();
      alert('Proyecto cargado exitosamente.');
    } catch (err) {
      console.error('[Application] Error al cargar proyecto:', err);
      alert('Error al leer el archivo de proyecto guardado.');
    }
  }

  /**
   * Carga una bahía unifilar de muestra con ramas explícitas y flujo de energización.
   */
  loadInitialSchematic() {
    // 1. Equipos eléctricos
    const src1 = createComponent(ComponentType.SOURCE, {
      id: 'SRC-1',
      name: 'Red 220 kV (Infeed)',
      x: 170,
      y: 40,
      properties: { voltageLevel: 220 }
    });

    const bb1 = createComponent(ComponentType.BUSBAR, {
      id: 'BB-1',
      name: 'Barra Principal 220 kV (BP-1)',
      x: 100,
      y: 140,
      width: 320,
      properties: { voltageLevel: 220 }
    });

    const ds1 = createComponent(ComponentType.DISCONNECTOR, {
      id: 'DS-1',
      name: 'Secc. Barra 220 kV',
      x: 235,
      y: 200,
      operationalState: OperationalState.CLOSED,
      properties: { voltageLevel: 220 }
    });

    const cb1 = createComponent(ComponentType.CIRCUIT_BREAKER, {
      id: 'CB-1',
      name: 'Int. Potencia Trafo',
      x: 235,
      y: 280,
      operationalState: OperationalState.CLOSED,
      properties: { voltageLevel: 220 }
    });

    const tr1 = createComponent(ComponentType.TRANSFORMER, {
      id: 'TR-1',
      name: 'Trafo 1 (220/66 kV)',
      x: 230,
      y: 370,
      properties: { voltageLevel: 220, secondaryVoltage: 66, ratedPower: 60 }
    });

    const ld1 = createComponent(ComponentType.FEEDER_LOAD, {
      id: 'LD-1',
      name: 'Alimentador Industrial 1',
      x: 235,
      y: 490,
      properties: { voltageLevel: 66, ratedPower: 35 }
    });

    this.networkModel.addComponent(src1);
    this.networkModel.addComponent(bb1);
    this.networkModel.addComponent(ds1);
    this.networkModel.addComponent(cb1);
    this.networkModel.addComponent(tr1);
    this.networkModel.addComponent(ld1);

    // 2. Conectividad galvánica explícita entre terminales
    this.networkModel.addConnection({
      id: 'BRANCH-1',
      fromComponentId: 'SRC-1',
      fromTerminalId: 'SRC-1-t1',
      toComponentId: 'BB-1',
      toTerminalId: 'BB-1-t2'
    });

    this.networkModel.addConnection({
      id: 'BRANCH-2',
      fromComponentId: 'BB-1',
      fromTerminalId: 'BB-1-t3',
      toComponentId: 'DS-1',
      toTerminalId: 'DS-1-t1'
    });

    this.networkModel.addConnection({
      id: 'BRANCH-3',
      fromComponentId: 'DS-1',
      fromTerminalId: 'DS-1-t2',
      toComponentId: 'CB-1',
      toTerminalId: 'CB-1-t1'
    });

    this.networkModel.addConnection({
      id: 'BRANCH-4',
      fromComponentId: 'CB-1',
      fromTerminalId: 'CB-1-t2',
      toComponentId: 'TR-1',
      toTerminalId: 'TR-1-t1'
    });

    this.networkModel.addConnection({
      id: 'BRANCH-5',
      fromComponentId: 'TR-1',
      fromTerminalId: 'TR-1-t2',
      toComponentId: 'LD-1',
      toTerminalId: 'LD-1-t1'
    });

    // Ajustar zoom inicial suavemente
    setTimeout(() => {
      this.svgEditor.zoomToFit();
    }, 50);
  }
}
