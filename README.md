# Electricidad Aplicada

Un archivo. Doce calculadoras. Un taller para las manos. Un plano.

[electricidadaplicada.app](https://electricidadaplicada.app)

Snocomm. Geometría de la corriente. Cálculo en el navegador, sin servidor, sin nube. El hexágono del tablero, la malla del suelo, el vector del color, la normalización por unidad: cada panel es una figura, no un formulario.

---

## Forma

`index.html` es la suite. Nada más hace falta.

```
⌂  Inicio
✦  Magia
∿  SEV
▦  Malla de tierra
☀  Iluminación
♨  BTU
💧 Hidráulica
☀  Solar térmica
⌁  Consumo
▣  TAN / AHF
⚡ Por Unidad (PU)
∠  Fasores
◐  Color HEX → HSB
```

Plantillas de 10 a 500 kW para instalaciones típicas de la Región de Los Ríos. Una plantilla llena todos los paneles a la vez. El informe PDF sale de cada servicio: A4, crédito **Autor: Andres Barbudo Rodriguez - Snocomm**.

Material de apoyo académico. No sustituye catálogo, ensayo de tipo ni memoria de cálculo.

---

## Instrumentos

Cada servicio es una figura. El cálculo es la arista.

### ∿ SEV — círculos concéntricos

El sondeo es un mandala de radio. AB/2 abre anillos en el suelo; cada L es un círculo, cada ρa un tono. Las capas H, K, A, Q son estratos de un mismo centro: resistividad que se pliega hacia adentro.

Hace el arreglo Schlumberger, ρa por Pekeris y filtro de Ghosh (1971), y ajusta el modelo de capas en el cliente. Curva log-log y sección geoeléctrica.

### ▦ Malla — retícula sagrada

La tierra no es un punto: es una grilla. IEEE 80 dibuja el cuadrado que devuelve la falta. Paso y contacto son dos distancias en la misma tela. Rg es el silencio del nudo.

Calcula ρeq, Ig, Cs, tensiones tolerables y de malla, Rg (Sverak) y sección de conductor. Vista de la grilla.

### ☀ Iluminación — flor de lúmenes

El recinto es un rectángulo; las luminarias, nodos de una flor. κ es la proporción del vacío útil. ΦT reparte la luz como un patrón que cabe en el plano de tarea.

Método de lúmenes: CU, snap de κ, N, Ēm. Tablas UNE-EN 12464-1:2012. Plano n×n y tablero de circuitos.

### 💧 Hidráulica — vesica del caudal

El litro es el círculo; el metro cúbico, el cubo. 1 000 L cierran un volumen. El salto H es la vertical del vesica: dos cotas, un huso de agua. P = 9,81 · Q · H · η es la línea que cae y se vuelve potencia.

Convierte L ↔ m³, caudal y potencia de pico / microhidro. Energía anual con factor de planta.

### ☀ Solar térmica — calor y fase

Calcula radiación solar horaria para los cuatro días representativos de las estaciones, aporte anual, horas sol equivalentes y comparación por hora. El usuario ingresa mes y día; la aplicación obtiene automáticamente el día del año `n` y calcula la declinación con `δ = 23,45° · sen[(360° / 365) · (n − 81)]`. Incluye además la inclinación óptima de paneles mediante `β = |L − δ|`, con latitud y declinación editables; la calculadora de ángulo horario y altitud solar: `H = 15°(hora solar verdadera − 12)` y `sen(βₙ) = cos(L)cos(δ)cos(H) + sen(L)sen(δ)`; y la calculadora de azimut solar `cos(φₛ) = [sen(βₙ)sen(L) − sen(δ)] / [cos(βₙ)cos(L)]`, seguida de `φₛ = arccos(cos(φₛ))`. En azimut, la fecha seleccionada calcula `δ` y un menú muestra cada hora como `hora terrestre / hora solar verdadera`, ajustada con longitud, huso UTC y ecuación del tiempo; la altitud se obtiene automáticamente para esa hora. Los parámetros de latitud, irradiancia pico, atmósfera, orientación, inclinación y superficie son editables. Incluye una animación de la esfera solar dentro de un cubo celeste. También calcula calor sensible con `Q = m · c · ΔT` y calor latente con `Q = m · L`. Incluye plantillas de calor específico para agua, hielo, vapor de agua, aluminio, vidrio, hierro, cobre y aire, además de relaciones de fusión, solidificación, vaporización, condensación, sublimación y sublimación inversa. La relación sugerida se actualiza al cambiar la plantilla de material.

También convierte temperaturas entre Kelvin, Celsius y Fahrenheit desde cualquiera de las tres entradas.

La suite residencial agrega plantillas de departamento, casas familiares y vivienda muy bien aislada para aproximar carga de calefacción por piso radiante, superficie activa, longitud de tubo, circuitos y caudal. Incluye además ACS solar para parejas, familias y cabañas: consumo diario, energía, superficie de colectores, número de paneles, acumulación y energía de respaldo. Son predimensionamientos académicos editables, no una memoria térmica ni una especificación de montaje.

### ◒ Eficiencia energética — potencia y envolvente

Incluye 24 plantillas desde 5 hasta 500 kW instalados con artefactos habituales de vivienda, comercio, servicios y proceso. Cada escenario aproxima `η = P útil / P total × 100`, potencia útil y potencia perdida o margen no utilizado mediante factores de utilización editables. La calculadora de aislamiento térmico se actualiza con la plantilla y estima transmisión, infiltración, pérdida térmica, resistencia equivalente y clasificación preliminar.

### ♨ BTU — proyección de calefacción

Proyecta la carga de calefacción de un recinto desde sus dimensiones, temperaturas exterior/objetivo y aislación. Entrega BTU/h, kW térmicos, joules, kWh, equivalencia de agua en libras y litros, área sugerida, plano del recinto y una propuesta preliminar de tablero eléctrico para climatización.

### ⌁ Consumo — cubo de coincidencias

Cada carga es un vértice. El empalme es el cubo que las contiene. La simultaneidad no es la suma: es qué aristas se tocan a la vez. La pinza lee el régimen, no el relámpago del arranque.

Empalme editable. Casa-granja o plantilla 10–500 kW. Duty, kWh, frío vs total, coincidencia. Tarifa de energía.

### ▣ TAN / AHF — hexágono del tablero

El tablero es un hexágono cerrado: In, Icc, ΔT, forma. Proyectar es inscribir la carga en esa figura. Los armónicos H3, H5, H7 son polígonos anidados sobre la fundamental. El banco 24 V es el cubo chico al lado del grande.

Proyección IEC 61439 (nodo telecom), DSP 3P+N (Clarke / THDi académico) y banco 24 V · 120 W.

### ⚡ Por Unidad (PU) — normalización del sistema

El sistema eléctrico es una escala. Al llevar magnitudes reales a por unidad (pu), la red multi-tensión se unifica en una sola impedancia Thévenin. La potencia base Sb y la tensión Vb fijan el pulso del cálculo.

Calcula bases trifásicas (Zb, Ib), cambio de base Zpu de transformadores y generadores, impedancia de línea, cortocircuito simétrico trifásico (Icc 3φ, Scc) y diagrama unilineal (SLD) interactivo. Incluye plantillas exclusivas de subestaciones de Los Ríos basadas en la información pública de [Infotécnica del Coordinador Eléctrico Nacional](https://infotecnica.coordinador.cl/instalaciones/subestaciones); las impedancias de estudio permanecen editables y no se presentan como datos oficiales.

### ∠ Fasores — el giro del complejo

Un número complejo tiene dos lecturas: la arista rectangular `a + jb` y el radio fasorial `A ∠ θ`. La calculadora convierte en ambos sentidos, usando grados y `atan2` para conservar el cuadrante correcto. Incluye 24 plantillas de circuitos trifásicos (motores, transformadores, cargas Y/Δ, rectificadores, filtros e inversores), cuyos valores alimentan la calculadora y cuyo esquema se dibuja con p5.js.

### ✦ Magia — la electricidad según el mago Vaelithor

Catorce pisos, cuatro puntos de vista. Un taller para una niña de siete años: peldaño, disfraz, pasaporte, casita, tobogán, pasillo pegajoso, cubo, ovillo, columpio, foto. Se juega con las manos, con un adulto. No sustituye las visitas del taller; aquí el mismo taller se toca.

Cincuenta y seis tutoriales en p5.js, mesa de madera, juguetes que se arrastran. El inventario de inversión y la mesa de verdad de cada rincón van al lado.

### ◐ Color — hexágono de la luz

El HEX es un cristal de seis caras. RGB es trinidad; HSB es el círculo: tono, saturación, brillo. Un clic copia el número. El color deja de ser pigmento y queda vector.

Conversor HEX → HSB con vista previa y RGB.

---

## Uso

Abrir `index.html` o visitar el dominio.

Tema día / noche según el sistema, o a mano. Las plantillas viven en la galería del inicio y en el selector de cada panel. **Exportar PDF** captura el panel activo.

Todos los documentos que genera el sitio (informes PDF, diagrama imprimible, reporte SCADA y planos DXF) llevan el crédito «Autor: Andres Barbudo Rodriguez - Snocomm».

---

## Archivo

```
index.html                  portada: una escena 3D que se rearma al bajar
portada.js · portada.css    figuras, cámara y estilos de la portada
documentos.html · .js        documentos que exige el RIC N°18 según la potencia, con PDF
cargas.html · .js · .css    cuadro de cargas, demanda y empalme; el cálculo va en calculo-cargas.js
alimentadores.html · .js · .css  sección, ducto y caída de tensión; el cálculo va en calculo-alimentadores.js
cortocircuito.html · .js · .css  corrientes de falla y respuesta de las protecciones; cálculo en calculo-cortocircuito.js
tierra.html · .js · .css      sondeo, electrodo y contactos indirectos; cálculo en calculo-tierra.js
iluminacion.html · .js · .css luminarias por recinto; cálculo en calculo-iluminacion.js
protecciones.html · .js · .css coordinación y selectividad; cálculo en calculo-protecciones.js
emergencia.html · .js · .css  respaldo e iluminación de seguridad (RIC N°08); cálculo en calculo-emergencia.js
solar.html · .js · .css       generación fotovoltaica; cálculo y clima en calculo-solar.js
eolica.html · .js · .css      generación eólica; cálculo y viento en calculo-eolica.js
verificacion.html · .js · .css  verificación inicial (RIC N°19); criterios en calculo-verificacion.js
explicativa.html · .js · .css   memoria explicativa (RIC N°18); distancias y cubicación en calculo-explicativa.js
piscinas.html · .js · .css piscinas y fuentes (RIC N°11); cálculo en calculo-piscinas.js
ascensores.html · .js · .css ascensores (RIC N°11); cálculo en calculo-ascensores.js
recintos.html · .js · .css recintos de uso médico (RIC N°11); cálculo en calculo-recintos.js
hospital.html · biblioteca-hospital.html  electricidad hospitalaria: motor en calculo-hospital.js, 89 casos en casos-hospital.js y referencias en biblioteca-hospital.js
plantillas.html · selector-plantillas.js 48 instalaciones de 3 a 500 kW: 24 comunes en plantillas.js y 24 de salud en plantillas-salud.js
eficiencia.html · .js · .css eficiencia energética en edificios (RIC N°14); cálculo en calculo-eficiencia.js
archivo-proyecto.js           guardar y abrir proyectos como archivo JSON, con sus fotos
mantenimiento.html · .js · .css programa de mantenimiento (RIC N°17); tareas y fechas en calculo-mantenimiento.js
simulador-solar.html · .js · .css   24 instalaciones solares para cablear; equipos, análisis y casos en casos-solares.js
simulador-eolico.html        24 instalaciones eólicas; usa simulador-solar.js y .css, y sus casos están en casos-eolicos.js
memoria.js                  documento PDF de las memorias: numeración, tablas, fórmulas y crédito
memoria-capitulos.js        desarrollo de cada capítulo, con su normativa
formulas.js                 composición de fórmulas en el PDF
proyecto.js · .css          menú, datos guardados y estilos comunes a los diagnósticos
tablero3d.js · .css         tablero 3D de los simuladores: cámara, cables y manos
plano2d.js                  plano 2D con el dedo en ambos simuladores: tamaño legible, tocar dos bornes y deslizar
plano-equipos.js            dibujo 2D compartido por los simuladores solar, eólico y de ejecución
ejecucion.html · .js · .css simulador de ejecución de obras desde su plantilla; cálculo en calculo-ejecucion.js y fallas ocultas en calculo-diagnostico.js
avance.html · .js · .css    avance de la práctica: ruta, errores, constancia y respaldo; cálculo en calculo-avance.js, con el examen
aparatos3d.js               aparatos del tablero, uno por componente del simulador
modelo-*.js                 piezas 3D compartidas por las páginas y el tablero
electricidad-aplicada.html  copia en sincronía
vendor/                     html2canvas · jsPDF · three.js (subconjunto)
netlify.toml                configuración de build y publicación Netlify
subestaciones_posts/        entradas Markdown para #subestaciones
cms/                        CMS Ruby local (excluido de dist/)
```

Un solo origen: `index.html`. La copia se mantiene con:

```sh
cp index.html electricidad-aplicada.html
```

Para gestionar y publicar artículos en `#subestaciones` vía Netlify CLI:

```sh
./cms/bin/cms
```

---

## Plano, Vértice y Línea

Andres Barbudo Rodriguez · CFT Paillaco  
WhatsApp [@andresbarbudo](https://wa.me/andresbarbudo)  
[youtube.com/@kirtantegsingh](https://www.youtube.com/@kirtantegsingh)  
[sacred-geometry.uk](https://sacred-geometry.uk)

Snocomm
