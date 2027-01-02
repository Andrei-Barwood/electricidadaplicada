# SubstationTopologySim (v1.0.0)

**Simulador de Topologías de Subestaciones Eléctricas de Potencia (AT/MT/BT)**  
*Diseño Conceptual, Maniobras e Interbloqueos (IEC 62271-102), Confiabilidad N-1 (IEEE Gold Book), Evaluación Tecnoeconómica LCC y Exportador CAD DXF.*

---

## 1. Resumen de la Aplicación

**SubstationTopologySim** es una plataforma frontend de simulación interactiva diseñada para la docencia universitaria y la pre-ingeniería de sistemas eléctricos de potencia. Implementa en Vanilla ES Modules (sin empaquetado ni frameworks) los siguientes módulos de ingeniería:

1. **Montaje guiado** (`src/guia/`)**:**
   - Es el modo con que abre el simulador. La topología se monta pieza por pieza, en orden de obra: malla y fundaciones, barras, cada paño desde la barra hacia afuera, puesta en servicio y maniobra final.
   - Cada paso dice dónde va la pieza, para qué sirve y, si corresponde, qué pasa si falta y qué punto del RPTD la pide. Se pone con el botón, tocándola translúcida en el patio o con Enter.
   - Un paño que repite a otro se completa de una vez. Cada etapa se puede saltar o volver a hacer.
   - «Probar sin él» deja la pieza fuera. Lo que se cuenta que provoca sale de simular la falla o el trabajo que la necesitaba sobre esa red, no de un texto fijo.
   - El orden de energización se deduce de la red y pasa por los enclavamientos. La maniobra final se comprueba mirando qué quedó con tensión, qué se aisló y qué cargas se perdieron.
   - El avance se guarda en el navegador. `index.html#guiado/RING_BUS` abre directo una topología, y `#libre/RING_BUS`, la misma completa para editarla.
2. **Patio 3D** (`src/vista3d/`)**:**
   - El unifilar acostado en el suelo, con barras, interruptores, seccionadores, transformadores, fuentes y alimentadores en sus tres fases.
   - Usa el mismo modelo que el plano: lo que se arma u opera en una vista está en la otra. El botón «Ver plano 2D» cambia entre ellas.
   - Conductores con el color de su tensión. La corriente avanza solo donde hay consumo, y lo que está sin tensión queda gris.
   - Se opera tocando el mando del equipo, con el botón Abrir o Cerrar, o con el teclado: flechas para recorrer, Enter para operar, Suprimir para borrar.
   - Si el enclavamiento bloquea una maniobra, marca el interruptor que hay que abrir primero. En bypass, abrir con carga dibuja el arco.
   - «Equipos críticos» marca los que, si fallan solos, dejan carga sin servicio.
   - Las medidas son ilustrativas. No sirve para medir distancias eléctricas ni reemplaza el plano de disposición.
   - Necesita `vendor/three.min.js`, `visor3d.js` y `tablero3d.css`, de la raíz del sitio. Sin ellos, o sin WebGL, queda el plano 2D.
3. **Editor Unifilar SVG Interactivo:**
   - Lienzo vectorial con pan continuo, zoom dinámico centrado en cursor y ajuste a rejilla CAD de 20 px (*Snap to Grid*).
   - Biblioteca normalizada de equipos primarios con doble codificación accesible (color + estados IEC `I`/`O`/`MTO` + corte dieléctrico visible).
4. **Modelo Eléctrico y Cableado Manhattan:**
   - Grafo de red explícito con terminales polares por activo.
   - Enrutamiento ortogonal dinámico a 90° para ramas y conductores.
   - Validador topológico por exploración de grafos (BFS) para propagación de energización y detección automática de deslastre de carga.
   - Además de barras, interruptores, seccionadores, transformadores, fuentes y cargas, cada paño lleva sus TC, TP, pararrayos y cuchillas de puesta a tierra.
   - Cualquier interruptor de las 18 plantillas se puede aislar con un corte a la vista (RPTD N°10, 5.1.4): en alta, con seccionadores; en media, extrayéndolo de su celda.
5. **Catálogo de 18 Topologías Normalizadas (IEEE / IEC / CIGRE):**
   - **Transmisión AT / EAT (9 Esquemas):** Barra Simple (220 kV), Barra Principal y Transferencia (220 kV), Barra Seccionada / Partida (220 kV), Doble Barra con Acoplamiento Bus Tie (220 kV), Doble Barra con Transferencia / Triple Barra (220 kV), Barra en Anillo 4-CB (220 kV), Barra en Anillo Ampliado 6-CB (220 kV), Interruptor y Medio $1\,\frac{1}{2}$ CB (220 kV), Doble Barra con Doble Interruptor (220 kV).
   - **Distribución MT y Compactas (5 Esquemas):** Puente en H / *H-Scheme* (66/23 kV), Puente de Línea con Seccionamiento (66/23 kV), Doble Radial con Transferencia Automática ATS (23 kV), Distribución Urbana en Bucle Abierto (23 kV), Subestación Encapsulada GIS en $\text{SF}_6$ (110/23 kV).
   - **Renovables e Industria Crítica (4 Esquemas):** Colectora Parque Solar Fotovoltaico con GSU (23/110 kV), Evacuación Parque Eólico con STATCOM (33/220 kV), Industrial Pesada Minera/Siderúrgica con mitigación de flicker (220/23 kV), Data Center Tier IV con redundancia activa 2N (23 kV).
   - Pestañas de filtrado por categoría (`Todas`, `Transmisión`, `Distribución`, `Industria`), buscador en tiempo real, distintivos de tensión/confiabilidad y ficha técnica comparativa con ventajas, limitaciones y multiplicador CAPEX.
6. **Motor de Enclavamientos de Seguridad Operacional (IEC 62271-102):**
   - Bloqueo estricto de maniobras de seccionadores bajo carga, según el interruptor que está en serie con cada uno.
   - Una cuchilla de tierra se cierra solo sobre un tramo muerto y con corte a la vista, y con ella cerrada nada le da tensión.
   - Secuencia segura de energización y consignación de seguridad LOTO (`OUT_OF_SERVICE`).
   - Modo Bypass / Override de contingencia con auditoría.
   - Registro cronológico SOE (*Sequence of Events*) de alta resolución exportable a CSV.
7. **Motor de Contingencias N-1 y Confiabilidad Probabilística (IEEE 493 / CIGRE):**
   - Simulación iterativa de desconexión N-1 de cada activo de patio.
   - Cálculo cuantitativo de EENS (MWh/año), LOLE (horas/año) y LOLP.
   - Identificación automática de contingencias críticas y peor caso.
   - Benchmark comparativo automático entre las 18 topologías.
8. **Evaluación Tecnoeconómica de Ciclo de Vida (LCC / TAC):**
   - Desglose de inversión inicial (CAPEX) electromecánico, civil (30%), control/SCADA (15%) e ingeniería (8%).
   - Escalamiento exponencial no lineal de costos en transformadores ($S^{0.75} \cdot V^{0.40}$).
   - Gastos operativos y de mantenimiento anuales (OPEX).
   - Penalización por costo de falla regulatoria CENS ($\text{VoLL} = 2{,}000\text{ USD/MWh}$).
   - Costo Anualizado Comparable (TAC) mediante Factor de Recuperación de Capital (CRF).
9. **Proyecto en láminas A1, en DXF, PDF y Excel:**
   - Unilineal, planta general, cortes de paños, vista frontal de barras, fundaciones y replanteo, malla de puesta a tierra, diagrama de conexiones trifilar, tabla de conexionado y lista de equipos con sus enclavamientos.
   - La planta y los cortes van a escala, con cotas de AutoCAD y un bloque por equipo. Las distancias entre conductores y a tierra dependen del nivel de tensión, y el trazador las respeta en las 18 topologías.
   - La resistencia de la malla se calcula por Sverak (IEEE Std 80), para un terreno supuesto de 100 ohm·m. Falta verificar la elevación de potencial con la corriente de falla del punto, y los esfuerzos, que son del proyecto real.
   - La tabla de conexionado compara lo que está unido en el editor con la topología de partida.
   - Capas por nivel de tensión. Lo escribe ezdxf (`src/model/lamina-a1.js` y `../laminas.js`).
10. **Exportador DXF R12 de respaldo**, para cuando esta carpeta se sirve sola, sin el resto del sitio:
   - Generación de planos técnicos según estándar universal AutoCAD R11/R12 (AC1009).
   - Capas disciplinarias (`0_BARRAS`, `0_EQUIPOS`, `0_CONEXIONES`, `0_TEXTOS`) y cromáticas según nivel de tensión (ACI).
   - Transformación geométrica paramétrica SVG a WCS de CAD sin inversión de espejo.

---

## 2. Puesta en Marcha

### Requisitos del Sistema:
- Navegador web moderno con soporte estándar para ES Modules (Chrome, Firefox, Safari, Edge).
- Node.js versión 18+ (únicamente para ejecutar la suite de pruebas unitarias y de integración).

### Ejecución Local:
```bash
# Abrir directamente index.html en cualquier navegador web o servir localmente:
npx serve . -l 3000
```
Visite `http://localhost:3000` en su navegador.

### Ejecución de Pruebas Automatizadas:
```bash
npm test
```
Ejecuta las pruebas unitarias y de integración con el test runner de Node (`node:test`). La del patio y el montaje guiado en un navegador es `test_patio3d.js`, en la raíz del sitio.

---

## 3. Arquitectura del Código Fuente

```text
SubstationTopologySim/
├── index.html                   # Interfaz de usuario unificada con navegación por pestañas
├── package.json                 # Configuración de paquete (v1.0.0) y script de pruebas
├── README.md                    # Documentación técnica de la aplicación
├── bitacora_substat_1.md        # Bitácora de control y registro de ingeniería
├── src/
│   ├── main.js                  # Punto de entrada y arranque de la aplicación
│   ├── app/
│   │   ├── application.js       # Orquestador del ciclo de vida y eventos globales
│   │   ├── event-bus.js         # Bus desacoplado pub/sub para sincronización de módulos
│   │   └── state-store.js       # Almacén de estado reactivo (viewport, selección, rejilla)
│   ├── model/
│   │   ├── components.js        # Fábricas, parámetros de confiabilidad y modelo de activos
│   │   ├── network-model.js     # Grafo eléctrico de componentes y ramas galvánicas
│   │   ├── topology-presets.js  # Ficha de cada una de las 18 topologías IEEE/IEC
│   │   ├── plantillas.js        # Las 18 topologías, paño por paño y en el orden en que se montan
│   │   ├── plano.js             # Arma una topología por barras y columnas de equipos
│   │   ├── nodos.js             # Qué está en serie, qué queda aislado y quién despeja una falla
│   │   ├── topology-validator.js# Algoritmo BFS de propagación y deslastre de carga
│   │   ├── interlocking-engine.js# Lógica de interbloqueos de seguridad (IEC 62271-102)
│   │   ├── sequence-of-events.js# Registro cronológico SOE de eventos con sellado temporal
│   │   ├── reliability-engine.js# Motor de contingencias N-1, EENS, LOLE y LOLP
│   │   ├── economic-engine.js   # Evaluación tecnoeconómica LCC, CAPEX, OPEX, CENS y TAC
│   │   ├── recorrido.js         # Por dónde pasa cada rama, para la lámina A1 y el patio 3D
│   │   ├── patio-real.js        # Patio a escala: medidas por tensión, distancias y malla
│   │   ├── trazador.js          # Recorrido de los conductores entre equipos, con distancias
│   │   ├── cuerpos.js           # Cada equipo como cuerpos, y su proyección en planta y cortes
│   │   ├── proyecto-a1.js       # Las láminas del proyecto
│   │   ├── lamina-a1.js         # Lo que se exporta, con las tablas de resultados
│   │   └── dxf-exporter.js      # Generador vectorial ASCII DXF para planos CAD
│   ├── guia/
│   │   ├── montaje.js           # Los pasos, el estado en cada uno, deshacer y comprobar
│   │   ├── secuencia.js         # En qué orden se energiza
│   │   ├── consecuencias.js     # Qué provoca cada pieza que se deja fuera
│   │   ├── papeles.js           # Para qué sirve cada pieza y qué punto de la norma la pide
│   │   ├── maniobras.js         # La idea de cada topología y la maniobra que la justifica
│   │   ├── memoria.js           # El avance, guardado en el navegador
│   │   └── comun.js             # Ayudas que comparten los demás
│   ├── vista3d/
│   │   ├── disposicion.js       # Dónde va cada equipo y cada conductor del patio. Solo cálculo
│   │   ├── piezas.js            # Los equipos en 3D
│   │   ├── obra.js              # Fundaciones y pieza translúcida del montaje guiado
│   │   └── patio.js             # La escena, la cámara y el uso con ratón, dedos y teclado
│   ├── editor/
│   │   ├── svg-editor.js        # Controlador del lienzo SVG, pan, zoom y transformaciones
│   │   ├── component-renderer.js# Renderizado vectorial SVG de aparamenta y terminales
│   │   ├── connection-manager.js# Cableado interactivo Manhattan y ramas ortogonales
│   │   └── selection-manager.js # Administración de foco, selección y atajos de teclado
│   ├── ui/
│   │   ├── guia-panel.js        # Etapas y tarjeta del paso en el montaje guiado
│   │   ├── toolbar.js           # Barra superior de navegación, zoom y acciones rápidas
│   │   ├── properties-panel.js  # Inspector de características eléctricas y de confiabilidad
│   │   ├── presets-panel.js     # Selector de esquemas predefinidos y ficha técnica
│   │   ├── soe-panel.js         # Panel de secuencias cronológicas y comandos de maniobra
│   │   ├── reliability-panel.js # Panel de contingencias N-1, simulación de disparos y EENS
│   │   └── economics-panel.js   # Panel de análisis de sensibilidad económica LCC y TAC
│   └── styles/
│       ├── tokens.css           # Variables de diseño (colores SCADA, niveles de tensión, espaciados)
│       ├── layout.css           # Estructura espacial de paneles flexibles
│       ├── editor.css           # Estilos del lienzo SVG, cuadrícula y selección
│       ├── patio.css            # Patio 3D
│       ├── guia.css             # Montaje guiado
│       └── components.css       # Estilos visuales de tarjetas, inspectores, tablas y KPIs
└── tests/
    ├── components.test.js       # Verificación del modelo de datos de componentes
    ├── network-model.test.js    # Verificación del grafo eléctrico y conexiones
    ├── topology-validator.test.js # Verificación de BFS y flujo de energización
    ├── topology-presets.test.js # Verificación de los 18 esquemas normalizados
    ├── interlocking.test.js     # Verificación de reglas IEC 62271-102 y SOE
    ├── reliability.test.js      # Verificación del motor N-1, EENS y LOLE
    ├── economics.test.js        # Verificación de LCC, CAPEX, OPEX y TAC
    ├── dxf-exporter.test.js     # Verificación de primitivas CAD y capas DXF
    ├── lamina-a1.test.js        # Proyecto A1 y distancias de las 18 topologías
    ├── patio-real.test.js       # Distancias del patio a escala de las 18 topologías
    ├── vista3d.test.js          # Disposición del patio 3D de las 18 topologías
    ├── fichas.test.js           # Que cada plantilla cumpla lo que promete su ficha
    ├── montaje.test.js          # Las 18, montadas, energizadas y maniobradas paso a paso
    ├── omisiones.test.js        # Lo que pasa al dejar fuera cada pieza
    ├── guia-apoyo.test.js       # La memoria del avance y el patio a medio montar
    └── integration-release.test.js # Pruebas de integración E2E y esquinas numéricas
```

---

## 4. Estándares y Normas Aplicadas

- **RPTD (SEC, Chile):** Pliegos Técnicos Normativos N°06 (puesta a tierra), N°10 (centrales y subestaciones) y N°15 (operación y mantenimiento). La guía cita el punto de cada uno.
- **IEC 62271-103:** Interruptores-seccionadores de alta tensión: los seccionadores bajo carga del anillo de distribución.
- **IEC 62271-102:** Aparamenta de alta tensión — Seccionadores y seccionadores de puesta a tierra de corriente alterna.
- **IEEE Std 493 (IEEE Gold Book):** *Recommended Practice for the Design of Reliable Industrial and Commercial Power Systems*.
- **IEEE Std C37.100:** *Definitions for Power Switchgear*.
- **CIGRE WG C4 / B3:** *Substation Design and Reliability Evaluation Guidelines*.
- **AutoCAD DXF Reference (Release 12 / AC1009):** Formato universal de interoperabilidad CAD.

---

## 5. Licencia

Proyecto desarrollado bajo licencia **MIT**. Libre para uso educativo, académico y profesional.
