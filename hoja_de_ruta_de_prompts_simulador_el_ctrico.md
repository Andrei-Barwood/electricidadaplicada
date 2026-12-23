# Guía de Prompts para Simulador Eléctrico p5.js (Estilo Two Dots)

Esta es tu hoja de ruta. Copia y pega cada bloque de texto (Prompt) en tu asistente de IA uno por vez. No pases al siguiente hasta que el código del prompt actual funcione perfectamente.

---

## Prompt 1: Configuración del Canvas y Sistema de Nodos (El Tablero)

**Copia y pega esto:**
> Actúa como un desarrollador experto en JavaScript y p5.js. Estoy construyendo un juego educativo tipo "Two Dots" para simular circuitos eléctricos domiciliarios (Fase, Neutro, Tierra).
> Para esta primera etapa, necesito crear el sistema base orientado a objetos. 
> 1. Crea un archivo `sketch.js` y un `index.html` básico.
> 2. En p5.js, crea una clase `Node` (Nodo) que represente un borne de conexión. Debe tener propiedades para sus coordenadas (x, y), un radio, un tipo de terminal (ej. "fase", "neutro", "carga", "interruptor") y un estado visual.
> 3. En la función `setup()`, instancia 4 nodos estáticos en pantalla simulando una matriz sencilla (como si fuera un nivel de tablero).
> 4. Haz que los nodos reaccionen visualmente (cambio de color o tamaño) cuando el mouse pasa por encima (hover), usando la función `draw()`.
> El código debe estar limpio, comentado y listo para ejecutarse en el navegador.

---

## Prompt 2: Mecánica de Trazado de Cables (Drag & Connect)

**Copia y pega esto:**
> Basado en el código anterior, ahora vamos a implementar la mecánica principal del juego: conectar los nodos dibujando cables.
> 1. Crea una clase `Wire` (Cable) que guarde la referencia de un `nodoOrigen` y un `nodoDestino`. También debe tener un "color" (rojo para fase, blanco para neutro).
> 2. Implementa la lógica en `mousePressed`, `mouseDragged` y `mouseReleased` de p5.js:
>    - Al hacer clic sobre un nodo, se inicia el trazado de un cable temporal.
>    - Al arrastrar, el cable temporal sigue el cursor.
>    - Al soltar el clic sobre *otro* nodo válido, el cable se consolida y se añade a un arreglo global `wires`. Si se suelta en el vacío, se cancela.
> 3. En `draw()`, dibuja los cables consolidados y el cable temporal usando curvas de Bézier (`bezier()`) o líneas rectas suaves para darle estética.
> 4. Evita que un nodo se conecte consigo mismo o que se repitan cables entre los mismos dos nodos.

---

## Prompt 3: Lógica Eléctrica Base (Continuidad y Cortocircuito)

**Copia y pega esto:**
> Ahora integraremos el "motor matemático" del circuito usando teoría de grafos. No calcularemos voltaje complejo, solo "continuidad lógica".
> 1. Añade a la clase `Node` un arreglo de conexiones para saber a qué otros nodos está unido.
> 2. Crea una función `analizarCircuito()` que se ejecute cada vez que se agrega o quita un cable.
> 3. Usa un algoritmo de búsqueda (DFS o BFS) para determinar:
>    - ¿Hay un camino directo de nodos continuos desde el nodo "Fase General" hasta el nodo "Neutro General" SIN pasar por una resistencia/carga? Si es así, imprime "¡CORTOCIRCUITO!" en la consola y pinta la pantalla de rojo.
>    - ¿Hay un camino desde la "Fase General", pasando por un "Interruptor" (cerrado), pasando por una "Ampolleta", y llegando al "Neutro General"? Si es así, cambia el estado de la ampolleta a "encendida".
> Muestra un ejemplo de cómo configurarías los tipos de nodos para probar esto.

---

## Prompt 4: Construyendo el Nivel 1 (Circuito 9/12)

**Copia y pega esto:**
> Vamos a diseñar el primer nivel del juego: el circuito 9/12 (un interruptor simple que enciende una lámpara).
> 1. Crea una clase `Component` (o `Entity`) de la cual hereden `Switch` (Interruptor) y `Lamp` (Lámpara). Cada componente debe contener sus propios `Nodes` (bornes).
>    - Un `Switch` simple tiene 2 nodos. Al hacerle clic encima, conmuta internamente su estado (conecta o desconecta sus 2 nodos).
>    - Una `Lamp` tiene 2 nodos.
> 2. Coloca en el canvas: un nodo de Alimentación Fase (Rojo), un nodo de Alimentación Neutro (Blanco), un `Switch` y una `Lamp`.
> 3. Aplica la estética "Two Dots": fondos oscuros limpios, colores vibrantes (código de colores SEC: Fase roja, Neutro blanco), bordes redondeados y tipografía minimalista. 
> 4. Asegúrate de que el jugador solo gane (mensaje "¡Nivel Completado!") si cablea Fase -> Interruptor -> Lámpara -> Neutro, y luego hace clic en el interruptor para encenderla.

---

## Prompt 5: Avanzando de Nivel (El Jefe Final: 9/24)

**Copia y pega esto:**
> Excelente. Ahora vamos a escalar la complejidad creando un sistema de niveles y programando el nivel del circuito 9/24 (combinación de escalera).
> 1. Crea una estructura de niveles (puede ser un array de objetos o clases) para poder cambiar del Nivel 1 (9/12) al Nivel 2 (9/24).
> 2. Crea un nuevo componente `Switch924`. Este es un interruptor de combinación: tiene 3 bornes (1 común y 2 puentes). Al hacerle clic, el puente interno alterna entre conectar el borne común con el puente A, o el borne común con el puente B.
> 3. Configura el escenario del Nivel 2: Alimentación (Fase/Neutro), DOS interruptores `Switch924` separados en el canvas, y una `Lamp` en medio.
> 4. El motor lógico debe evaluar que la luz solo encienda si la corriente viaja: Fase -> Común(Sw1) -> Puentes -> Común(Sw2) -> Lámpara -> Neutro. Todo de forma dinámica al interactuar con los interruptores.

---

## Prompt 6: Interfaz de Usuario y Exportación para GitHub Pages

**Copia y pega esto:**
> El juego ya tiene su lógica core. Ahora vamos a pulir la experiencia de usuario (UI) para prepararlo para la web.
> 1. Añade un "Selector de Cables" en la parte inferior del canvas (botones HTML o dibujados en p5.js) donde el usuario elija qué tipo de cable va a tender: Fase (Rojo) o Neutro (Blanco). El color del trazo debe depender de esto.
> 2. Añade un botón de "Limpiar Cables" para reiniciar el nivel si el usuario se equivoca.
> 3. Añade retroalimentación visual: cuando la corriente pasa por un cable, anímalo (puede ser un grosor parpadeante o un color más brillante).
> 4. Revisa la estructura del proyecto para asegurar que es un sitio estático puro (HTML/CSS/JS) sin dependencias externas complejas, para poder subirlo directamente a GitHub Pages sin problemas.