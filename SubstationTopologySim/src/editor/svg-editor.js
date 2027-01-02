/**
 * SvgEditor - SubstationTopologySim
 * Controlador del lienzo interactivo SVG: renderizado, pan/zoom, selección,
 * arrastre con ajuste a cuadrícula y soporte de cableado galvánico.
 */

import { ComponentRenderer } from './component-renderer.js';
import { ConnectionManager } from './connection-manager.js';
import { OperationalState, isSwitch } from '../model/components.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export class SvgEditor {
  /**
   * @param {HTMLElement} container
   * @param {import('../model/network-model.js').NetworkModel} networkModel
   * @param {import('../app/state-store.js').StateStore} stateStore
   * @param {import('../app/event-bus.js').EventBus} eventBus
   * @param {import('./selection-manager.js').SelectionManager} selectionManager
   */
  constructor(container, networkModel, stateStore, eventBus, selectionManager) {
    this.container = container;
    this.networkModel = networkModel;
    this.stateStore = stateStore;
    this.eventBus = eventBus;
    this.selectionManager = selectionManager;

    // Estado interno de interacción
    this.isPanning = false;
    this.panStart = { x: 0, y: 0 };
    this.isSpacePressed = false;

    this.draggedComponentId = null;
    this.dragStartMouse = { x: 0, y: 0 };
    this.dragStartPos = { x: 0, y: 0 };
    this.hasMovedDuringDrag = false;

    this.initSvg();
    this.connectionManager = new ConnectionManager(
      this.connectionsLayer,
      this.networkModel,
      this.stateStore,
      this.eventBus,
      this.selectionManager
    );

    /** Montaje guiado en curso, o null si el plano se puede editar. */
    this.guia = null;
    this.bindEvents();
    this.bindGuideEvents();
    this.subscribeToModel();
  }

  /**
   * Inicializa la estructura interna del SVG y la rejilla.
   */
  initSvg() {
    // El contenedor ya trae la barra de topologías y los controles flotantes: el plano va detrás de ellos
    this.container.querySelectorAll(':scope > .canvas-viewport, :scope > .canvas-nav-bar').forEach((o) => o.remove());

    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('class', 'canvas-viewport');
    this.svg.setAttribute('width', '100%');
    this.svg.setAttribute('height', '100%');

    // Definición de patrones de rejilla CAD
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML = `
      <pattern id="grid-pattern-minor" width="20" height="20" patternUnits="userSpaceOnUse" class="grid-pattern-minor">
        <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255, 255, 255, 0.04)" stroke-width="1" />
      </pattern>
      <pattern id="grid-pattern-major" width="100" height="100" patternUnits="userSpaceOnUse" class="grid-pattern-major">
        <rect width="100" height="100" fill="url(#grid-pattern-minor)" />
        <path d="M 100 0 L 0 0 0 100" fill="none" stroke="rgba(255, 255, 255, 0.09)" stroke-width="1.25" />
      </pattern>
    `;
    this.svg.appendChild(defs);

    // Capa de transformación global (pan y zoom)
    this.viewportGroup = document.createElementNS(SVG_NS, 'g');
    this.viewportGroup.setAttribute('id', 'viewport-transform');

    // Fondo infinito de cuadrícula
    this.gridRect = document.createElementNS(SVG_NS, 'rect');
    this.gridRect.setAttribute('x', -50000);
    this.gridRect.setAttribute('y', -50000);
    this.gridRect.setAttribute('width', 100000);
    this.gridRect.setAttribute('height', 100000);
    this.gridRect.setAttribute('fill', 'url(#grid-pattern-major)');
    this.viewportGroup.appendChild(this.gridRect);

    // Capa de conexiones
    this.connectionsLayer = document.createElementNS(SVG_NS, 'g');
    this.connectionsLayer.setAttribute('id', 'connections-layer');
    this.viewportGroup.appendChild(this.connectionsLayer);

    // Capa de componentes
    this.componentsLayer = document.createElementNS(SVG_NS, 'g');
    this.componentsLayer.setAttribute('id', 'components-layer');
    this.viewportGroup.appendChild(this.componentsLayer);

    // Montaje guiado: la pieza que sigue, tenue en su lugar
    this.ghostLayer = document.createElementNS(SVG_NS, 'g');
    this.ghostLayer.setAttribute('id', 'ghost-layer');
    this.viewportGroup.appendChild(this.ghostLayer);

    this.svg.appendChild(this.viewportGroup);
    this.container.prepend(this.svg);

    this.initNavBars();
    this.applyViewportTransform();
  }

  /**
   * Inicializa las barras de navegación / desplazamiento del lienzo.
   */
  initNavBars() {
    this.navBarH = document.createElement('div');
    this.navBarH.className = 'canvas-nav-bar canvas-nav-bar-h';
    this.navBarH.innerHTML = `
      <div class="canvas-nav-track" id="nav-track-h">
        <div class="canvas-nav-thumb" id="nav-thumb-h" title="Desplazar vista horizontal"></div>
      </div>
    `;

    this.navBarV = document.createElement('div');
    this.navBarV.className = 'canvas-nav-bar canvas-nav-bar-v';
    this.navBarV.innerHTML = `
      <div class="canvas-nav-track" id="nav-track-v">
        <div class="canvas-nav-thumb" id="nav-thumb-v" title="Desplazar vista vertical"></div>
      </div>
    `;

    this.container.appendChild(this.navBarH);
    this.container.appendChild(this.navBarV);

    this.thumbH = this.navBarH.querySelector('#nav-thumb-h');
    this.trackH = this.navBarH.querySelector('#nav-track-h');
    this.thumbV = this.navBarV.querySelector('#nav-thumb-v');
    this.trackV = this.navBarV.querySelector('#nav-track-v');

    this.isDraggingNavH = false;
    this.isDraggingNavV = false;
    this.navDragStart = { mouse: 0, initialVal: 0 };

    this.bindNavBarEvents();
  }

  /**
   * Enlaza eventos interactivos de las barras de navegación.
   */
  bindNavBarEvents() {
    if (!this.thumbH || !this.thumbV) return;

    this.thumbH.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.isDraggingNavH = true;
      this.thumbH.classList.add('dragging');
      this.navDragStart = { mouse: e.clientX, initialVal: this.stateStore.viewport.x };
    });

    this.trackH.addEventListener('mousedown', (e) => {
      if (e.target === this.thumbH) return;
      e.stopPropagation();
      const rect = this.trackH.getBoundingClientRect();
      const clickRatio = (e.clientX - rect.left) / rect.width;
      this.panToRatioX(clickRatio);
    });

    this.thumbV.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.isDraggingNavV = true;
      this.thumbV.classList.add('dragging');
      this.navDragStart = { mouse: e.clientY, initialVal: this.stateStore.viewport.y };
    });

    this.trackV.addEventListener('mousedown', (e) => {
      if (e.target === this.thumbV) return;
      e.stopPropagation();
      const rect = this.trackV.getBoundingClientRect();
      const clickRatio = (e.clientY - rect.top) / rect.height;
      this.panToRatioY(clickRatio);
    });

    window.addEventListener('mousemove', (e) => {
      if (this.isDraggingNavH) {
        const deltaPx = e.clientX - this.navDragStart.mouse;
        const trackW = this.trackH.clientWidth;
        if (trackW > 0) {
          const worldBounds = this.getWorldNavBounds();
          const totalW = worldBounds.maxX - worldBounds.minX;
          const deltaWorld = (deltaPx / trackW) * totalW;
          const newX = this.navDragStart.initialVal - deltaWorld * this.stateStore.viewport.zoom;
          this.stateStore.setViewport(newX, this.stateStore.viewport.y, this.stateStore.viewport.zoom);
          this.applyViewportTransform();
        }
      } else if (this.isDraggingNavV) {
        const deltaPx = e.clientY - this.navDragStart.mouse;
        const trackH = this.trackV.clientHeight;
        if (trackH > 0) {
          const worldBounds = this.getWorldNavBounds();
          const totalH = worldBounds.maxY - worldBounds.minY;
          const deltaWorld = (deltaPx / trackH) * totalH;
          const newY = this.navDragStart.initialVal - deltaWorld * this.stateStore.viewport.zoom;
          this.stateStore.setViewport(this.stateStore.viewport.x, newY, this.stateStore.viewport.zoom);
          this.applyViewportTransform();
        }
      }
    });

    window.addEventListener('mouseup', () => {
      if (this.isDraggingNavH) {
        this.isDraggingNavH = false;
        this.thumbH.classList.remove('dragging');
      }
      if (this.isDraggingNavV) {
        this.isDraggingNavV = false;
        this.thumbV.classList.remove('dragging');
      }
    });

    window.addEventListener('resize', () => {
      this.updateNavBars();
    });
  }

  /**
   * Obtiene los límites espaciales del mundo eléctrico para cálculo de navegación.
   */
  getWorldNavBounds() {
    const comps = this.networkModel ? this.networkModel.getAllComponents() : [];
    let minX = -200, maxX = 1800, minY = -100, maxY = 1200;
    if (comps && comps.length > 0) {
      minX = Infinity; maxX = -Infinity; minY = Infinity; maxY = -Infinity;
      for (const c of comps) {
        minX = Math.min(minX, c.position.x);
        minY = Math.min(minY, c.position.y);
        maxX = Math.max(maxX, c.position.x + (c.dimensions.width || 60));
        maxY = Math.max(maxY, c.position.y + (c.dimensions.height || 60));
      }
      minX = Math.min(-200, minX - 300);
      maxX = Math.max(1600, maxX + 300);
      minY = Math.min(-150, minY - 200);
      maxY = Math.max(1000, maxY + 200);
    }
    return { minX, maxX, minY, maxY };
  }

  panToRatioX(ratio) {
    const bounds = this.getWorldNavBounds();
    const totalW = bounds.maxX - bounds.minX;
    const targetWorldX = bounds.minX + ratio * totalW;
    const rect = this.svg.getBoundingClientRect();
    const newX = (rect.width / 2) - targetWorldX * this.stateStore.viewport.zoom;
    this.stateStore.setViewport(newX, this.stateStore.viewport.y, this.stateStore.viewport.zoom);
    this.applyViewportTransform();
  }

  panToRatioY(ratio) {
    const bounds = this.getWorldNavBounds();
    const totalH = bounds.maxY - bounds.minY;
    const targetWorldY = bounds.minY + ratio * totalH;
    const rect = this.svg.getBoundingClientRect();
    const newY = (rect.height / 2) - targetWorldY * this.stateStore.viewport.zoom;
    this.stateStore.setViewport(this.stateStore.viewport.x, newY, this.stateStore.viewport.zoom);
    this.applyViewportTransform();
  }

  /**
   * Actualiza el tamaño y posición de los deslizadores de navegación según el viewport actual.
   */
  updateNavBars() {
    if (!this.thumbH || !this.thumbV || !this.svg) return;

    const rect = this.svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const { x, y, zoom } = this.stateStore.viewport;
    const bounds = this.getWorldNavBounds();

    const visLeft = -x / zoom;
    const visRight = (rect.width - x) / zoom;
    const visTop = -y / zoom;
    const visBottom = (rect.height - y) / zoom;

    const worldLeft = Math.min(bounds.minX, visLeft);
    const worldRight = Math.max(bounds.maxX, visRight);
    const worldTop = Math.min(bounds.minY, visTop);
    const worldBottom = Math.max(bounds.maxY, visBottom);

    const totalW = worldRight - worldLeft;
    const totalH = worldBottom - worldTop;

    if (totalW > 0) {
      const visW = visRight - visLeft;
      const thumbW = Math.max(6, Math.min(100, (visW / totalW) * 100));
      const thumbLeft = Math.max(0, Math.min(100 - thumbW, ((visLeft - worldLeft) / totalW) * 100));
      this.thumbH.style.width = `${thumbW}%`;
      this.thumbH.style.left = `${thumbLeft}%`;
    }

    if (totalH > 0) {
      const visH = visBottom - visTop;
      const thumbH = Math.max(6, Math.min(100, (visH / totalH) * 100));
      const thumbTop = Math.max(0, Math.min(100 - thumbH, ((visTop - worldTop) / totalH) * 100));
      this.thumbV.style.height = `${thumbH}%`;
      this.thumbV.style.top = `${thumbTop}%`;
    }
  }

  /**
   * Aplica la matriz de transformación de Pan y Zoom al grupo raíz.
   */
  applyViewportTransform() {
    const { x, y, zoom } = this.stateStore.viewport;
    this.viewportGroup.setAttribute('transform', `translate(${x}, ${y}) scale(${zoom})`);
    this.gridRect.style.display = this.stateStore.grid.enabled ? 'block' : 'none';
    this.updateNavBars();
  }

  /**
   * Convierte coordenadas de pantalla (clientX, clientY) a coordenadas del lienzo eléctrico.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{x: number, y: number}}
   */
  screenToWorld(clientX, clientY) {
    const rect = this.svg.getBoundingClientRect();
    const { x: panX, y: panY, zoom } = this.stateStore.viewport;

    const screenX = clientX - rect.left;
    const screenY = clientY - rect.top;

    return {
      x: (screenX - panX) / zoom,
      y: (screenY - panY) / zoom
    };
  }

  /**
   * Ajusta una coordenada al paso de cuadrícula configurado.
   * @param {number} val
   * @returns {number}
   */
  snap(val) {
    if (!this.stateStore.grid.snap) return Math.round(val);
    const size = this.stateStore.grid.size || 20;
    return Math.round(val / size) * size;
  }

  /**
   * Enlaza eventos del DOM para navegación y manipulación.
   */
  bindEvents() {
    // Zoom con rueda de ratón con punto focal bajo el cursor
    this.svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
      const { x, y, zoom } = this.stateStore.viewport;
      const newZoom = Math.max(0.2, Math.min(3.0, zoom * zoomFactor));

      const rect = this.svg.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const newX = mouseX - (mouseX - x) * (newZoom / zoom);
      const newY = mouseY - (mouseY - y) * (newZoom / zoom);

      this.stateStore.setViewport(newX, newY, newZoom);
      this.applyViewportTransform();
    }, { passive: false });

    // Presión de teclas (Space para Pan, Del para eliminar)
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || this.guia) {
        return;
      }

      if (e.code === 'Space') {
        this.isSpacePressed = true;
        this.svg.classList.add('mode-pan');
      }

      if (e.code === 'Delete' || e.code === 'Backspace') {
        // Eliminar conexión seleccionada si existe
        if (this.connectionManager.selectedConnectionId) {
          e.preventDefault();
          this.networkModel.removeConnection(this.connectionManager.selectedConnectionId);
          this.connectionManager.selectConnection(null);
          return;
        }

        // Eliminar componente seleccionado si existe
        const selectedId = this.selectionManager.getSelectedId();
        if (selectedId) {
          e.preventDefault();
          this.networkModel.removeComponent(selectedId);
          this.selectionManager.clearSelection();
        }
      }

      if (e.code === 'Escape') {
        if (this.connectionManager.isWiring) {
          this.connectionManager.cancelWiring();
        }
        this.connectionManager.selectConnection(null);
        this.selectionManager.clearSelection();
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        const selectedId = this.selectionManager.getSelectedId();
        if (selectedId) {
          e.preventDefault();
          const dup = this.networkModel.duplicateComponent(selectedId);
          this.selectionManager.select(dup.id);
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.isSpacePressed = false;
        if (this.stateStore.activeTool !== 'pan') {
          this.svg.classList.remove('mode-pan');
        }
      }
    });

    // Mousedown para Pan, Cableado o Selección/Arrastre
    this.svg.addEventListener('mousedown', (e) => {
      if (this.guia) return;
      // Si se hizo clic sobre un terminal (Pin)
      const terminalEl = e.target.closest('.component-terminal');
      if (terminalEl && e.button === 0) {
        e.stopPropagation();
        const compId = terminalEl.dataset.componentId;
        const termId = terminalEl.dataset.terminalId;

        if (!this.connectionManager.isWiring) {
          this.connectionManager.startWiring(compId, termId);
        } else {
          this.connectionManager.completeWiring(compId, termId);
        }
        return;
      }

      // Si estábamos en proceso de cablear y se hace clic en otro lugar
      if (this.connectionManager.isWiring && e.button === 0) {
        this.connectionManager.cancelWiring();
        return;
      }

      // Clic central o modo Pan o Space pressed -> Panorámica
      if (e.button === 1 || this.isSpacePressed || this.stateStore.activeTool === 'pan') {
        this.isPanning = true;
        this.panStart = { x: e.clientX, y: e.clientY };
        return;
      }

      // Clic izquierdo en lienzo o componente
      if (e.button === 0) {
        const compElement = e.target.closest('.substation-component');

        if (compElement) {
          const compId = compElement.dataset.componentId;
          const comp = this.networkModel.getComponent(compId);

          if (comp) {
            this.connectionManager.selectConnection(null);
            this.selectionManager.select(compId);
            this.draggedComponentId = compId;
            this.dragStartMouse = { x: e.clientX, y: e.clientY };
            this.dragStartPos = { x: comp.position.x, y: comp.position.y };
            this.hasMovedDuringDrag = false;
            compElement.classList.add('dragging');
          }
        } else {
          // Clic sobre el fondo: limpia la selección
          this.selectionManager.clearSelection();
          this.connectionManager.selectConnection(null);
        }
      }
    });

    // Mousemove para Pan, Vista previa de cableado y Arrastre de componente
    window.addEventListener('mousemove', (e) => {
      if (this.connectionManager.isWiring) {
        const worldPos = this.screenToWorld(e.clientX, e.clientY);
        this.connectionManager.updateWiringPreview(worldPos);
      }

      if (this.isPanning) {
        const dx = e.clientX - this.panStart.x;
        const dy = e.clientY - this.panStart.y;
        this.panStart = { x: e.clientX, y: e.clientY };

        const { x, y, zoom } = this.stateStore.viewport;
        this.stateStore.setViewport(x + dx, y + dy, zoom);
        this.applyViewportTransform();
        return;
      }

      if (this.draggedComponentId) {
        const dx = (e.clientX - this.dragStartMouse.x) / this.stateStore.viewport.zoom;
        const dy = (e.clientY - this.dragStartMouse.y) / this.stateStore.viewport.zoom;

        if (Math.abs(dx) > 2 || Math.abs(dy) > 2) {
          this.hasMovedDuringDrag = true;
        }

        const rawX = this.dragStartPos.x + dx;
        const rawY = this.dragStartPos.y + dy;

        const snappedX = this.snap(rawX);
        const snappedY = this.snap(rawY);

        // Actualizar visualmente durante el arrastre
        const compEl = this.componentsLayer.querySelector(`[data-component-id="${this.draggedComponentId}"]`);
        if (compEl) {
          compEl.setAttribute('transform', `translate(${snappedX}, ${snappedY})`);
        }

        // Actualizar ramas eléctricas conectadas en tiempo real durante el arrastre
        const comp = this.networkModel.getComponent(this.draggedComponentId);
        if (comp) {
          const originalPos = { ...comp.position };
          comp.position = { x: snappedX, y: snappedY };
          this.connectionManager.updateComponentConnections(this.draggedComponentId);
          comp.position = originalPos; // Restaurar hasta que mouseup confirme
        }
      }
    });

    // Mouseup para finalizar arrastre o pan
    window.addEventListener('mouseup', (e) => {
      if (this.isPanning) {
        this.isPanning = false;
      }

      if (this.draggedComponentId) {
        const compEl = this.componentsLayer.querySelector(`[data-component-id="${this.draggedComponentId}"]`);
        if (compEl) {
          compEl.classList.remove('dragging');
        }

        if (this.hasMovedDuringDrag) {
          const dx = (e.clientX - this.dragStartMouse.x) / this.stateStore.viewport.zoom;
          const dy = (e.clientY - this.dragStartMouse.y) / this.stateStore.viewport.zoom;

          const finalX = this.snap(this.dragStartPos.x + dx);
          const finalY = this.snap(this.dragStartPos.y + dy);

          this.networkModel.updateComponent(this.draggedComponentId, {
            position: { x: finalX, y: finalY }
          });
        }

        this.draggedComponentId = null;
        this.hasMovedDuringDrag = false;
      }
    });

    // Soporte para soltar (Drop) nuevos componentes desde la biblioteca
    this.container.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });

    this.container.addEventListener('drop', (e) => {
      e.preventDefault();
      if (this.guia) return;
      const type = e.dataTransfer.getData('application/substation-component-type');
      if (!type) return;

      // En la vista 3D el punto sale del suelo del patio
      const worldPos = this.alSoltar?.(type, e.clientX, e.clientY) || this.screenToWorld(e.clientX, e.clientY);
      const snappedPos = {
        x: this.snap(worldPos.x),
        y: this.snap(worldPos.y)
      };

      this.eventBus.emit('editor:drop-component', {
        type,
        position: snappedPos
      });
    });

    // Doble clic sobre interruptor o seccionador para conmutar directamente
    this.svg.addEventListener('dblclick', (e) => {
      if (this.guia) return;
      const compElement = e.target.closest('.substation-component');
      if (compElement) {
        const compId = compElement.dataset.componentId;
        this.eventBus.emit('editor:component-toggle-requested', { componentId: compId });
      }
    });
  }

  /**
   * En el montaje guiado arrastrar mueve el plano, con el ratón o con el dedo, y un toque sobre un equipo le avisa a la guía.
   */
  bindGuideEvents() {
    let touch = null;
    this.svg.addEventListener('pointerdown', (e) => {
      if (!this.guia || e.button > 1) return;
      this.svg.setPointerCapture(e.pointerId);
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY, el: e.target.closest('.substation-component'), moved: false };
    });
    this.svg.addEventListener('pointermove', (e) => {
      if (!touch || e.pointerId !== touch.id) return;
      const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
      if (!touch.moved && Math.hypot(dx, dy) < 6) return;
      Object.assign(touch, { moved: true, x: e.clientX, y: e.clientY });
      const { x, y, zoom } = this.stateStore.viewport;
      this.stateStore.setViewport(x + dx, y + dy, zoom);
    });
    const end = (e) => {
      if (!touch || e.pointerId !== touch.id) return;
      const { el, moved } = touch;
      touch = null;
      if (this.guia && !moved && e.type === 'pointerup') this.guia.tocar(el ? { id: el.dataset.componentId, siguiente: el.classList.contains('fantasma') } : {});
    };
    this.svg.addEventListener('pointerup', end);
    this.svg.addEventListener('pointercancel', end);
  }

  /**
   * Pone el plano en manos del montaje guiado, o lo devuelve a la edición con null.
   * @param {{ plantilla: import('../model/network-model.js').NetworkModel, tocar: Function, margen: Function }|null} guia
   */
  guiar(guia) {
    this.guia = guia && { ...guia, foco: [], toca: null, notas: {} };
    this.svg.classList.toggle('guiado', Boolean(guia));
    this.ghostLayer.innerHTML = '';
  }

  /**
   * Lo que muestra un paso: la pieza que sigue, el equipo que hay que operar y en qué parte del plano mirar.
   * @param {{ fantasmas?: Array<string>, toca?: string|null, foco?: Array<string>, notas?: Object }} paso
   */
  mostrarPaso({ fantasmas = [], toca = null, foco = [], notas = {} }) {
    if (!this.guia) return;
    const moved = foco.join() !== this.guia.foco.join();
    Object.assign(this.guia, { toca, foco, notas });
    this.ghostLayer.innerHTML = '';
    for (const id of fantasmas) {
      const comp = this.guia.plantilla.getComponent(id);
      const node = ComponentRenderer.render({ ...comp, isEnergized: false, operationalState: isSwitch(comp.type) ? OperationalState.OPEN : comp.operationalState });
      node.removeAttribute('id');
      node.classList.add('fantasma');
      this.ghostLayer.appendChild(node);
    }
    this.markGuide();
    if (moved) this.zoomToFit();
  }

  /** Señala el equipo que toca operar y los que fallaron. */
  markGuide() {
    if (!this.guia) return;
    this.componentsLayer.querySelectorAll('.substation-component').forEach((el) => {
      const id = el.dataset.componentId;
      el.classList.toggle('siguiente', id === this.guia.toca);
      el.classList.toggle('con-falla', this.guia.notas[id]?.[1] === 'malo');
    });
  }

  /**
   * Suscribe a cambios del modelo y del almacén de estado para mantener el renderizado sincronizado.
   */
  subscribeToModel() {
    this.eventBus.on('model:component-added', ({ component }) => {
      this.renderComponent(component);
    });

    this.eventBus.on('model:component-updated', ({ component }) => {
      this.updateComponentRender(component);
    });

    this.eventBus.on('model:component-removed', ({ id }) => {
      const el = this.componentsLayer.querySelector(`[data-component-id="${id}"]`);
      if (el) el.remove();
    });

    this.eventBus.on('model:cleared', () => {
      this.componentsLayer.innerHTML = '';
      this.connectionsLayer.innerHTML = '';
    });

    this.eventBus.on('model:loaded', () => {
      this.renderAll();
      this.connectionManager.renderAllConnections();
    });

    this.eventBus.on('selection:changed', ({ selectedId, previousId }) => {
      if (previousId) {
        const prevEl = this.componentsLayer.querySelector(`[data-component-id="${previousId}"]`);
        if (prevEl) prevEl.classList.remove('selected');
      }
      if (selectedId) {
        const currEl = this.componentsLayer.querySelector(`[data-component-id="${selectedId}"]`);
        if (currEl) currEl.classList.add('selected');
      }
    });

    this.eventBus.on('topology:updated', ({ analysis }) => {
      // Actualizar clases de componentes según su energización
      for (const comp of this.networkModel.getAllComponents()) {
        const compEl = this.componentsLayer.querySelector(`[data-component-id="${comp.id}"]`);
        if (compEl) {
          const isLive = analysis.energizedComponentIds.has(comp.id);
          compEl.classList.toggle('energized', isLive);
          compEl.classList.toggle('deenergized', !isLive);

          // Actualizar terminales
          compEl.querySelectorAll('.component-terminal').forEach(termEl => {
            const isTermLive = analysis.energizedTerminalIds.has(termEl.dataset.terminalId);
            termEl.classList.toggle('energized', isTermLive);
          });
        }
      }
      this.markGuide();
    });

    this.eventBus.on('grid:toggled', () => {
      this.gridRect.style.display = this.stateStore.grid.enabled ? 'block' : 'none';
    });

    this.eventBus.on('viewport:changed', () => {
      this.applyViewportTransform();
    });

    this.eventBus.on('interlocking:blocked', ({ component }) => {
      const compEl = this.componentsLayer.querySelector(`[data-component-id="${component.id}"]`);
      if (compEl) {
        compEl.classList.remove('interlock-flash-blocked');
        // Forzar reflow para reiniciar animación CSS
        void compEl.getBoundingClientRect();
        compEl.classList.add('interlock-flash-blocked');
        setTimeout(() => compEl.classList.remove('interlock-flash-blocked'), 1200);
      }
    });
  }

  /**
   * Renderiza un componente en la capa de componentes.
   * @param {Object} component
   */
  renderComponent(component) {
    const isSelected = this.selectionManager.isSelected(component.id);
    const node = ComponentRenderer.render(component, isSelected);
    this.componentsLayer.appendChild(node);
  }

  /**
   * Actualiza el render de un componente existente.
   * @param {Object} component
   */
  updateComponentRender(component) {
    const existingNode = this.componentsLayer.querySelector(`[data-component-id="${component.id}"]`);
    const isSelected = this.selectionManager.isSelected(component.id);
    const newNode = ComponentRenderer.render(component, isSelected);

    if (existingNode) {
      this.componentsLayer.replaceChild(newNode, existingNode);
    } else {
      this.componentsLayer.appendChild(newNode);
    }
  }

  /**
   * Re-renderiza todos los componentes del modelo.
   */
  renderAll() {
    this.componentsLayer.innerHTML = '';
    for (const comp of this.networkModel.getAllComponents()) {
      this.renderComponent(comp);
    }
  }

  /**
   * Ajusta el zoom para encuadrar todos los componentes en el viewport.
   */
  zoomToFit() {
    // En el montaje guiado se encuadra el paño en que se está trabajando, aunque todavía no haya nada puesto
    const comps = this.guia ? this.guiaBoxes() : this.networkModel.getAllComponents();
    if (comps.length === 0) {
      this.stateStore.setViewport(0, 0, 1);
      this.applyViewportTransform();
      return;
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of comps) {
      minX = Math.min(minX, c.position.x);
      minY = Math.min(minY, c.position.y);
      maxX = Math.max(maxX, c.position.x + c.dimensions.width);
      maxY = Math.max(maxY, c.position.y + c.dimensions.height);
    }

    const padding = 80;
    const boxW = (maxX - minX) + padding * 2;
    const boxH = (maxY - minY) + padding * 2;

    const rect = this.svg.getBoundingClientRect();
    // La tarjeta de la guía tapa la derecha: el plano se centra en lo que queda a la vista
    const width = rect.width - (this.guia?.margen?.().der || 0);
    const height = rect.height;
    const zoomX = width / boxW;
    const zoomY = height / boxH;
    const zoom = Math.max(0.3, Math.min(this.guia ? 1.4 : 2.0, Math.min(zoomX, zoomY)));

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const newX = (width / 2) - centerX * zoom;
    const newY = (height / 2) - centerY * zoom;

    this.stateStore.setViewport(newX, newY, zoom);
    this.applyViewportTransform();
  }

  /** Cajas de lo que importa en el paso actual. De una barra larga, solo el tramo que toca el paño. */
  guiaBoxes() {
    const { plantilla, foco } = this.guia;
    const all = plantilla.getAllComponents();
    const comps = foco.length ? all.filter((c) => foco.includes(c.id)) : all;
    const bays = comps.filter((c) => c.type !== 'BUSBAR');
    if (!foco.length || !bays.length) return comps;
    const x0 = Math.min(...bays.map((c) => c.position.x)) - 40;
    const x1 = Math.max(...bays.map((c) => c.position.x + c.dimensions.width)) + 40;
    return comps.map((c) => {
      if (c.type !== 'BUSBAR') return c;
      const from = Math.max(x0, c.position.x);
      const to = Math.min(x1, c.position.x + c.dimensions.width);
      return to > from ? { position: { x: from, y: c.position.y }, dimensions: { width: to - from, height: c.dimensions.height } } : bays[0];
    });
  }

  /**
   * Resetea el viewport a posición 0,0 y escala 100%.
   */
  resetZoom() {
    this.stateStore.setViewport(0, 0, 1.0);
    this.applyViewportTransform();
  }
}
