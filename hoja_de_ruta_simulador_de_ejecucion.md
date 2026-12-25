# Hoja de ruta: simulador de ejecución de obras

Autor: Andres Barbudo Rodriguez - Snocomm

Doce prompts para construir un simulador donde se practica el montaje de las 48 plantillas del sitio, desde la cabaña de 2,9 kW hasta la planta de quesos de 491,1 kW. Es un solo simulador que arma cada obra desde los datos de su plantilla.

## Cómo usarla

1. Abre una conversación con el repositorio `electricidadaplicada`.
2. Copia un prompt completo y pégalo. No necesitas agregar nada.
3. Revisa la vista previa, corrige lo que no se parezca al terreno y publica.
4. Marca la casilla en la tabla y sigue con el próximo.

Los pliegos RIC no están en el repositorio. Tenlos a mano en PDF, por si hay que comprobar un punto que no aparezca en esta hoja.

Los prompts 1 a 5 van en ese orden. Después puedes elegir, respetando la columna «Necesita».

| Listo | Prompt | Qué practicas | Necesita |
|---|---|---|---|
| [x] | 1. Motor de ejecución, con la cabaña | Montar una obra completa de 4 tramos, desde el empalme hasta encender. | Nada |
| [x] | 2. Obras monofásicas y vivienda | Ordenar un tablero monofásico con varios circuitos y sus diferenciales. | 1 |
| [x] | 3. Tableros trifásicos y equilibrio de fases | Trabajar con cuatro barras y repartir la carga entre fases. | 2 |
| [x] | 4. Motores y su mando | Armar los circuitos de fuerza y de mando de cada motor, y hacerlo girar. | 3 |
| [x] | 5. Subtableros y selectividad | Alimentar varios tableros desde uno general y que dispare solo el que corresponde. | 4 |
| [x] | 6. Conductores en paralelo y grandes corrientes | Montar alimentadores de hasta cuatro cables por fase y 1000 A. | 5 |
| [x] | 7. Emergencia y transferencia | Instalar la luz de emergencia y pasar la carga al generador sin poner en paralelo las fuentes. | 5 |
| [x] | 8. Recintos médicos y sistema IT | Montar tableros de aislación y la equipotencialidad de una sala. | 7 |
| [x] | 9. Ascensores y piscinas | Montar las instalaciones especiales del RIC N°11. | 8 |
| [x] | 10. Pruebas y energización | Medir en el orden de la norma antes de dar tensión. | 1, y conviene después del 9 |
| [x] | 11. Fallas ocultas para diagnosticar | Llegar a una obra que no funciona y encontrar la causa midiendo. | 10 |
| [x] | 12. Avance, evaluación y constancia | Ver el progreso de la cabaña a los 500 kW y medir lo aprendido. | 10, y mejor al final |

## Reglas comunes

Valen para todos los prompts.

**Datos**
- La obra sale de `Plantillas.armar(t, K)` y de los motores `calculo-*.js`. Ningún valor se copia a mano: si cambia la plantilla, cambia la práctica.
- Las plantillas dicen qué se conecta con qué, pero no la forma física del tablero. Esa disposición se propone, se marca como propuesta y se ajusta cuando yo la corrija.
- La práctica se guarda aparte, en `ea-ejecucion`. Nunca modifica el proyecto guardado en `ea-proyecto`.

**Norma**
- Cada observación cita el punto del RIC. Si no se puede comprobar en el texto del pliego, se pide el PDF o se dice que falta confirmarlo. No se citan puntos de memoria.
- Se distingue lo que exige la norma de lo que es buena práctica.
- El THHN va solo en ambientes secos, nunca bajo tierra ni en locales de reunión.

**Construcción**
- Mismo patrón del sitio: motor puro con su prueba en Node, y página con HTML, JS y CSS. Todo archivo nuevo de la raíz se agrega a `ROOT_FILES` en `cms/build_site.rb`.
- Se reutilizan `visor3d.js`, `aparatos3d.js`, los `modelo-*.js` y `plano2d.js`.
- Funciona con dedo y con mouse, a 390 y a 1280 px, de día y de noche.
- Lo repetido se replica: un circuito, motor o sala igual se monta una vez.
- Los PDF llevan «Autor: Andres Barbudo Rodriguez - Snocomm».
- Textos en español, breves y de colega a colega.

**Seguridad y alcance**
- Trabajar con tensión sin necesidad, no bloquear o no verificar ausencia de tensión siempre se marca como falta grave.
- Es práctica académica. Enseña orden y criterio, y no reemplaza el trabajo en terreno ni la licencia SEC.

**Entrega**
- Primero vista previa. Se publica solo cuando yo lo digo.
- Siguen pasando todas las pruebas del repositorio.
- Al terminar, se marca la casilla y se anota en «Registro» lo que quedó pendiente.

## Puntos del RIC ya revisados

Leídos en los pliegos al escribir esta hoja. Antes de usarlos en una obra, revisa que la versión siga vigente.

| Tema | Qué dice | Punto |
|---|---|---|
| Colores | Fase 1 azul, fase 2 negro, fase 3 rojo, neutro blanco, protección verde o verde con amarillo | RIC N°04, 5.32 |
| Marca de cables | Sobre 21 mm² de un solo color, marcar en los extremos y cada 5 m | RIC N°04, 5.33 |
| Uniones | No se permiten dentro de tableros ni de ductos | RIC N°04, 5.34 |
| Terminales | Obligatorios, salvo que el borne los haga innecesarios | RIC N°04, 5.9 |
| Paralelos | Desde 50 mm², con igual largo, sección, aislación y terminal | RIC N°04, 5.28 |
| Transposiciones | En líneas de más de 50 m en bandeja o con cada fase en su ducto | RIC N°04, 5.29 |
| Cableado del tablero | Sin puentes de aparato a aparato, con las excepciones que indica | RIC N°02, 6.2.4 |
| Diferencial | Protegido por un termomagnético, con corriente nominal coordinada | RIC N°02, 6.2.6 |
| Orden de barras | De izquierda a derecha, de arriba abajo y de adelante atrás: azul, negro, rojo | RIC N°02, 6.2.9 |
| Barras sobre 500 A | Soportes según el esfuerzo de cortocircuito, con cálculo en la memoria | RIC N°02, 6.2.8 |
| Reserva | 25 % de espacio para ampliaciones | RIC N°02, 6.1.16.3 |
| Grado IP del tablero | IP41 en interior, IP44 exterior bajo techo, IP54 a la intemperie | RIC N°02, 6.1.21 |
| Altura de mandos | Entre 0,45 y 2,0 m, con excepciones | RIC N°02, 6.1.22 |
| Torque | El pliego lo pide revisar, pero no trae tabla: manda el fabricante | RIC N°02, lista de control, 2.1 |
| Partida directa | El límite lo fija la distribuidora, y no puede ser menor que 3 kW | RIC N°07, 5.6.3.2 |
| Protección de motores | Cortocircuito y diferencial en todos; asimetría desde 5 HP | RIC N°07, 5.6.2 |
| Desconexión del motor | A la vista del partidor y de fácil acceso | RIC N°07, 5.6.3.10 |
| Borne de tierra | Cada conductor se desconecta por separado, con herramienta | RIC N°06, 5.14 |
| Punto de medición | Camarilla de 160 mm o caja de 30 x 30 cm, como mínimo | RIC N°06, 5.15 |
| Transferencia | Automática para los grupos 1 y 2; puede ser manual en el grupo 0 | RIC N°08, 8.8.1 |
| Sistema IT médico | Monitor de aislación, con aviso bajo 50 kΩ y alarma visual y acústica | RIC N°11, 3.8.3.2 |
| Transformador de aislación | Entre 0,5 y 10 kVA, sin conectarlos en paralelo | RIC N°11, 3.9.1.6 |
| Orden de pruebas | Continuidad, aislación y las demás en el orden indicado | RIC N°19, 7.1.3 |
| Prueba fallida | Se repite junto con las anteriores que pudieron verse afectadas | RIC N°19, 7.1.6 |
| Aislación | 500 V en continua durante un minuto, 0,5 MΩ o más | RIC N°19, 7.3 |

## Los prompts

### Prompt 1: Motor de ejecución, con la cabaña

**Qué practicas:** Montar una obra completa de 4 tramos, desde el empalme hasta encender.

**Obras que completa:** Cabaña de turismo.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Crea el simulador de ejecución de obras con una sola plantilla: cabana.

1. Motor puro calculo-ejecucion.js. Recibe una plantilla armada con Plantillas.armar y devuelve la obra como datos: etapas, aparatos con sus bornes, conexiones que debe tener y materiales correctos de cada conexión (cable, sección, color, protección, ducto). No copies valores de la plantilla a mano.
2. Etapas de esta obra: puesta a tierra, tablero, alimentador, circuitos, revisión y energización.
3. En cada conexión yo elijo el tipo de cable, la sección y el color, y uno los bornes. En cada protección elijo corriente, curva y sensibilidad del diferencial.
4. El motor compara lo que hice con lo que pide la obra y separa tres casos: falta, está mal, y funciona pero no cumple la norma. Cada observación dice qué pasa en la realidad y cita el punto del RIC.
5. Al energizar se ve la consecuencia: enciende, dispara la protección, queda sin tierra o se calienta un conductor subdimensionado.
6. Página ejecucion.html, .js y .css, con el tablero en 3D reutilizando las piezas de aparatos3d.js y el plano 2D de apoyo. Agrega el botón «Practicar esta obra» en Plantillas.
7. Dos modos: guiado, que muestra el paso siguiente, y libre, que solo revisa cuando se lo pido.

Queda terminado cuando: puedo montar la cabaña entera solo con el dedo y solo con el mouse; una obra bien hecha termina sin observaciones; y hay una prueba por cada error posible que demuestra que se detecta.
```

### Prompt 2: Obras monofásicas y vivienda

**Qué practicas:** Ordenar un tablero monofásico con varios circuitos y sus diferenciales.

**Obras que completa:** Casa rural con bomba de pozo, sede social, casa con bomba de calor.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Amplía el simulador de ejecución a las obras monofásicas: casa-rural, sede, casa-calor.

1. Varios circuitos de alumbrado, enchufes y equipos, agrupados en sus diferenciales tal como los entrega calculo-protecciones.js.
2. Interior del tablero: riel, peine o barra de distribución, barra de neutro y barra de tierra. Aplica la prohibición de puentear de un aparato a otro (RIC N°02, 6.2.4).
3. Neutros separados por diferencial. Si mezclo el neutro de dos diferenciales, que disparen al cargar el circuito, como ocurre en la realidad.
4. Replicar: cuando un circuito quedó bien, puedo repetirlo en los iguales. No se puede replicar un circuito con observaciones.
5. Espacio libre de 25 % para ampliaciones y rotulado de cada circuito.
6. En la casa rural, la bomba de pozo; en la casa con bomba de calor, su circuito propio.

Queda terminado cuando: las obras se completan sin observaciones, y las pruebas cubren neutro mezclado, fase y neutro invertidos, tierra faltante, sección menor y protección mayor que la capacidad del cable.
```

### Prompt 3: Tableros trifásicos y equilibrio de fases

**Qué practicas:** Trabajar con cuatro barras y repartir la carga entre fases.

**Obras que completa:** Almacén de barrio.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Amplía el simulador de ejecución a tableros trifásicos, partiendo por: almacen.

1. Barras de fase 1, 2 y 3, neutro y tierra, en la secuencia del RIC N°02, 6.2.9. Colores del RIC N°04, 5.32: fase 1 azul, fase 2 negro, fase 3 rojo, neutro blanco, protección verde o verde con amarillo. Son los mismos tonos que ya usa el simulador industrial.
2. Yo reparto los circuitos monofásicos entre las fases y veo la corriente de cada una y del neutro mientras lo hago. Compara mi reparto con el de la plantilla, y acepta cualquiera que cumpla.
3. Protecciones de tres y cuatro polos, y diferencial de cuatro polos.
4. Secuencia de fases comprobable con un secuencímetro.
5. Consecuencias visibles: neutro abierto con sobretensión en las cargas monofásicas, fase faltante y fases en desorden.
6. Deja lista la base para todas las demás obras trifásicas, aunque sus partes especiales vengan en prompts posteriores.

Queda terminado cuando: el almacén se completa sin observaciones y la prueba del neutro abierto da en cada carga la misma tensión que un cálculo hecho a mano.
```

### Prompt 4: Motores y su mando

**Qué practicas:** Armar los circuitos de fuerza y de mando de cada motor, y hacerlo girar.

**Obras que completa:** Agua potable rural, taller mecánico, panadería, cervecería artesanal, riego por pivote.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega los motores al simulador de ejecución y completa estas obras: apr, taller, panaderia, cerveceria, riego.

1. Las plantillas traen la potencia de cada motor, pero no su tipo de partida. Propón una por defecto y déjame cambiarla: directa hasta 3 kW, y estrella-triángulo o variador sobre esa potencia. Recuerda que el límite de partida directa lo fija la distribuidora (RIC N°07, 5.6.3.2).
2. Circuito de fuerza: protección, contactor, relé térmico y motor. Yo ajusto el relé a la corriente de placa.
3. Circuito de mando: parada, marcha, retención, contacto del térmico y lámparas piloto. En estrella-triángulo, el temporizador y el enclavamiento eléctrico y mecánico entre contactores.
4. Placa de bornes del motor con sus puentes, para estrella y para triángulo a 380 V.
5. Protección diferencial en cada motor, asimetría desde 5 HP y desconexión a la vista del partidor (RIC N°07, 5.6.2.8, 5.6.2.9 y 5.6.3.10).
6. Consecuencias: giro invertido, marcha en dos fases, falta de retención, corto entre contactores de estrella y triángulo, y térmico mal ajustado.
7. Reutiliza los modelos de contactor, relé térmico y motor que ya existen.

Queda terminado cuando: cada motor arranca, se detiene y se protege como corresponde, y un motor bien hecho se replica en sus iguales.
```

### Prompt 5: Subtableros y selectividad

**Qué practicas:** Alimentar varios tableros desde uno general y que dispare solo el que corresponde.

**Obras que completa:** Lechería con sala de ordeña, secador de leña y barraca, packing de berries con frío.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega los subtableros al simulador de ejecución y completa estas obras: lecheria, lena, packing.

1. Vista de la obra con el tablero general y sus subtableros, para entrar en cada uno. Se trabaja en un tablero a la vez.
2. Montaje de cada subalimentador: método de canalización, ducto o bandeja, largo y caída de tensión acumulada.
3. Yo elijo las protecciones de cabecera, y el simulador muestra las dos curvas con los datos de calculo-protecciones.js.
4. Después de energizar, puedo provocar una falla en un circuito y ver qué protección abre. Si se apaga el tablero completo, que explique por qué.
5. Rotulado y cuadro indicador de cada tablero.
6. Avance por tablero, guardado, para seguir otro día donde quedé.

Queda terminado cuando: una falla al final de cualquier circuito abre solo su protección en las obras bien hechas, y la prueba coincide con los avisos de calculo-protecciones.js.
```

### Prompt 6: Conductores en paralelo y grandes corrientes

**Qué practicas:** Montar alimentadores de hasta cuatro cables por fase y 1000 A.

**Obras que completa:** Piscicultura, aserradero, planta de molduras de madera, planta de quesos y lácteos.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega los conductores en paralelo al simulador de ejecución y completa estas obras: piscicultura, aserradero, molduras, lacteos.

1. Preparar cada cable: medir, cortar, pelar, elegir terminal y matriz, prensar y marcar la fase.
2. Condiciones del RIC N°04, 5.28: igual largo, sección, aislación y terminal, y conexión en el mismo punto. Si un cable queda más corto, muestra cómo se reparte la corriente entre ellos.
3. Orden de los cables por fase, transposiciones sobre 50 m (RIC N°04, 5.29) y marca cada 5 m sobre 21 mm² (5.33).
4. Tablero de más de 500 A: barras, separación de soportes y esfuerzo de cortocircuito (RIC N°02, 6.2.8 y tabla 2.3).
5. Apriete con llave dinamométrica. El RIC no trae tabla de torque: usa el del fabricante, dilo en pantalla y déjame escribirlo. No inventes un valor.
6. Consecuencias: calentamiento por apriete flojo, terminal equivocado y corriente mal repartida.

Queda terminado cuando: las obras de esta etapa se completan, y el reparto de corriente con largos distintos coincide con un cálculo a mano por impedancias.
```

### Prompt 7: Emergencia y transferencia

**Qué practicas:** Instalar la luz de emergencia y pasar la carga al generador sin poner en paralelo las fuentes.

**Obras que completa:** Restaurante costero, hostal de doce habitaciones, escuela rural, supermercado.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega los sistemas de emergencia al simulador de ejecución. Completa estas obras: restaurante, hostal, escuela, supermercado. Deja además listo el generador para las obras de salud, que se completan en el prompt siguiente.

1. Luz de emergencia y letreros, conectados antes del interruptor del alumbrado normal, con su prueba de corte.
2. Tablero de transferencia automática: contactores o conmutador motorizado, enclavamiento mecánico y eléctrico, control y tiempos.
3. Barra normal y barra de emergencia, con las cargas que entrega calculo-emergencia.js para cada grupo.
4. Generador: conexión del neutro, puesta a tierra, batería y placa de aviso (RIC N°08).
5. UPS cuando la obra la tenga.
6. Simular el corte de red en tiempo real: partida, transferencia, retorno y enfriamiento.
7. Consecuencias: retorno de tensión a la red, neutro mal conmutado y carga que no entra a tiempo.

Queda terminado cuando: es imposible cerrar las dos fuentes a la vez en una obra bien montada, y el simulador muestra el peligro cuando falta el enclavamiento.
```

### Prompt 8: Recintos médicos y sistema IT

**Qué practicas:** Montar tableros de aislación y la equipotencialidad de una sala.

**Obras que completa:** Consulta médica, centro de kinesiología, farmacia con vacunatorio, posta de salud rural, clínica dental, laboratorio clínico, centro de endoscopía, centro comunitario de salud familiar, clínica oftalmológica, centro de imágenes, urgencia de atención primaria, unidad de angiografía, centro de diálisis, centro de salud familiar, urgencia de alta resolutividad, banco de sangre y laboratorio regional, cirugía ambulatoria, hospital comunitario de 12 camas.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega los recintos médicos al simulador de ejecución y completa estas obras: consulta, kine, farmacia-v, posta, dental, laboratorio, endoscopia, cecosf, oftalmo, imagenes, sapu, angio, dialisis, cesfam, sar, sangre, cirugia, hosp12.

1. Usa calculo-recintos.js para saber el grupo de cada recinto, sus transformadores y sus enchufes.
2. Grupos 0 y 1: circuitos, diferenciales tipo A y equipotencialidad.
3. Grupo 2: transformador de aislación, monitor de aislación y panel de alarma con luz verde, luz amarilla y sonido (RIC N°11, 3.8.3.2).
4. Barra equipotencial de la sala, con cada conductor desmontable y su medición.
5. Provocar una primera falla: el monitor avisa y los equipos siguen funcionando. Con una segunda falla, la protección abre.
6. Consecuencias: secundario del transformador puesto a tierra por error, dos transformadores en paralelo y monitor sin conectar.
7. Las obras grandes se practican por sala tipo, y las salas iguales se replican.

Queda terminado cuando: en una sala bien montada, la primera falla nunca corta el suministro y el monitor avisa de inmediato.
```

### Prompt 9: Ascensores y piscinas

**Qué practicas:** Montar las instalaciones especiales del RIC N°11.

**Obras que completa:** Maternidad, servicios comunes de edificio, hogar de adultos mayores, centro de rehabilitación, hotel con piscina temperada, centro de salud familiar grande, hospital comunitario de 20 camas, clínica con cuidados intensivos, hospital de 40 camas.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega ascensores y piscinas al simulador de ejecución y completa estas obras: maternidad, comunes, adultos, rehabilitacion, hotel, cesfam-g, hosp20, clinica, hosp40. Con esto quedan las 48.

1. Ascensores, con calculo-ascensores.js: alimentador, corte bloqueable por equipo, circuitos de cabina, pozo y sala de máquinas, y cable viajero.
2. Bloqueo con candado y tarjeta antes de intervenir. Si trabajo sin bloquear, es una falta grave.
3. Piscinas, con calculo-piscinas.js: ubicar cada equipo en la planta por zonas, focos a 24 V con su transformador y conexión equipotencial.
4. Consecuencias: foco a 220 V, enchufe dentro de la zona 1, transformador dentro de las zonas y escalera metálica sin unir.
5. Revisa el rendimiento con el hospital de 40 camas, que es la obra más grande.

Queda terminado cuando: una prueba recorre las 48 plantillas, las monta bien por código y ninguna deja observaciones. En el teléfono, el hospital de 40 camas responde sin trabarse.
```

### Prompt 10: Pruebas y energización

**Qué practicas:** Medir en el orden de la norma antes de dar tensión.

**Obras:** todas.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega a todas las obras la etapa de pruebas y energización, según el RIC N°19.

1. Instrumentos en pantalla: multímetro, medidor de continuidad, de aislación, de lazo, de diferenciales, de tierra y secuencímetro. Yo pongo las puntas en los bornes y leo.
2. Las lecturas salen de lo que monté y de los motores de cálculo, con una variación pequeña y realista. Un error de montaje debe reflejarse en la medida.
3. Respeta el orden del RIC N°19, 7.1.3. Si una prueba falla, repito esa y las anteriores que se vean afectadas (7.1.6).
4. Aislación a 500 V en corriente continua, con 0,5 MΩ o más, durante un minuto y con los aparatos desconectados (tabla 19.1 y 7.3.2).
5. Secuencia segura para energizar: aguas abajo abierto, cierre por niveles y medición en cada uno.
6. Opción de copiar las lecturas a Verificación, marcadas claramente como datos de práctica. Nunca deben pasar a un proyecto real sin que yo lo confirme.

Queda terminado cuando: cada error de montaje de los prompts anteriores tiene al menos una prueba que lo descubre antes de energizar, o el simulador explica por qué no se detecta así.
```

### Prompt 11: Fallas ocultas para diagnosticar

**Qué practicas:** Llegar a una obra que no funciona y encontrar la causa midiendo.

**Obras:** todas.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega el modo Diagnóstico al simulador de ejecución.

1. Toma cualquier plantilla bien montada e introduce una falla, sin decirme cuál. En nivel alto, dos.
2. Catálogo por obra según lo que tenga: neutro flojo, neutro mezclado, tierra cortada, fase invertida, borne flojo, cable dañado, protección equivocada, térmico mal ajustado, contactor pegado, transferencia que no retorna, falla de aislación en un sistema IT.
3. Me entregas solo el síntoma, como lo contaría un cliente.
4. Cuentan las mediciones, el orden y la seguridad: medir sin tensión cuando corresponde, bloquear y verificar ausencia de tensión.
5. Al final muestra mi recorrido, el más corto posible y la explicación.
6. La falla se puede repetir con un código, para practicar la misma otra vez o compartirla.

Queda terminado cuando: cada falla del catálogo produce un síntoma, se puede ubicar midiendo y una prueba demuestra que no hay dos fallas indistinguibles.
```

### Prompt 12: Avance, evaluación y constancia

**Qué practicas:** Ver el progreso de la cabaña a los 500 kW y medir lo aprendido.

**Obras:** todas.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_simulador_de_ejecucion.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y «Puntos del RIC ya revisados».

Agrega el avance de práctica al simulador de ejecución.

1. Ruta de las 48 obras ordenada por potencia y dificultad, con lo terminado, lo pendiente y dónde seguir.
2. Modo examen: sin ayudas, con tiempo opcional. El resultado separa seguridad, norma, orden y tiempo. Una falta grave de seguridad impide aprobar.
3. Resumen de mis errores frecuentes, con el punto del RIC y la obra donde conviene practicarlos.
4. Constancia de práctica en PDF con Memoria.documento: obra, etapas, resultado y observaciones. Debe decir que es un ejercicio académico y que no acredita competencias ante la SEC ni reemplaza la licencia.
5. El avance se guarda en el navegador y se puede guardar y abrir como archivo, separado de los proyectos.

Queda terminado cuando: el avance sobrevive al cierre del navegador, se recupera desde un archivo y los proyectos guardados no cambian.
```

## Las 48 obras

Ordenadas por potencia. La columna «Prompt» indica en cuál queda completa.

| Obra | kW | Tramos | General | Alimentador por fase | Prompt |
|---|---|---|---|---|---|
| Cabaña de turismo | 2,9 | 4 | 25 A | 4 mm² | 1 |
| Consulta médica | 4,1 | 5 | 30 A | 4 mm² | 8 |
| Casa rural con bomba de pozo | 6,0 | 6 | 25 A | 4 mm² | 2 |
| Centro de kinesiología | 7,1 | 6 | 40 A | 6 mm² | 8 |
| Sede social | 7,2 | 6 | 35 A | 4 mm² | 2 |
| Farmacia con vacunatorio | 10,0 | 7 | 40 A | 6 mm² | 8 |
| Posta de salud rural | 10,0 | 8 | 30 A | 4 mm² | 8 |
| Almacén de barrio | 12,2 | 8 | 32 A | 4 mm² | 3 |
| Agua potable rural | 15,9 | 6 | 40 A | 6 mm² | 4 |
| Casa con bomba de calor | 16,6 | 9 | 63 A | 10 mm² | 2 |
| Clínica dental | 20,6 | 9 | 40 A | 6 mm² | 8 |
| Taller mecánico | 21,0 | 9 | 63 A | 10 mm² | 4 |
| Restaurante costero | 21,6 | 10 | 40 A | 6 mm² | 7 |
| Laboratorio clínico | 24,4 | 11 | 50 A | 10 mm² | 8 |
| Hostal de doce habitaciones | 28,9 | 14 | 63 A | 16 mm² | 7 |
| Centro de endoscopía | 29,2 | 11 | 50 A | 10 mm² | 8 |
| Panadería | 30,5 | 8 | 80 A | 16 mm² | 4 |
| Centro comunitario de salud familiar | 31,7 | 15 | 63 A | 10 mm² | 8 |
| Clínica oftalmológica | 39,9 | 15 | 80 A | 16 mm² | 8 |
| Centro de imágenes | 42,2 | 11 | 80 A | 16 mm² | 8 |
| Cervecería artesanal | 42,3 | 10 | 80 A | 16 mm² | 4 |
| Urgencia de atención primaria | 45,8 | 18 | 80 A | 16 mm² | 8 |
| Unidad de angiografía | 46,8 | 12 | 80 A | 16 mm² | 8 |
| Escuela rural | 48,2 | 17 | 90 A | 25 mm² | 7 |
| Centro de diálisis | 49,1 | 15 | 150 A | 70 mm² | 8 |
| Lechería con sala de ordeña | 68,8 | 14 | 160 A | 70 mm² | 5 |
| Centro de salud familiar | 69,5 | 19 | 160 A | 70 mm² | 8 |
| Urgencia de alta resolutividad | 73,3 | 25 | 125 A | 35 mm² | 8 |
| Maternidad | 75,7 | 24 | 150 A | 70 mm² | 9 |
| Servicios comunes de edificio | 76,3 | 14 | 150 A | 70 mm² | 9 |
| Hogar de adultos mayores | 76,7 | 24 | 125 A | 35 mm² | 9 |
| Secador de leña y barraca | 77,4 | 12 | 150 A | 70 mm² | 5 |
| Centro de rehabilitación | 99,2 | 20 | 200 A | 95 mm² | 9 |
| Banco de sangre y laboratorio regional | 103,1 | 27 | 200 A | 95 mm² | 8 |
| Riego por pivote | 109,6 | 7 | 200 A | 95 mm² | 4 |
| Cirugía ambulatoria | 111,0 | 22 | 200 A | 95 mm² | 8 |
| Hospital comunitario de 12 camas | 121,8 | 34 | 200 A | 95 mm² | 8 |
| Supermercado | 126,8 | 20 | 225 A | 120 mm² | 7 |
| Hotel con piscina temperada | 133,4 | 27 | 200 A | 95 mm² | 9 |
| Centro de salud familiar grande | 152,5 | 42 | 320 A | 240 mm² | 9 |
| Packing de berries con frío | 196,3 | 15 | 400 A | 300 mm² | 5 |
| Hospital comunitario de 20 camas | 223,3 | 48 | 350 A | 240 mm² | 9 |
| Piscicultura | 264,6 | 15 | 450 A | 2 x 185 mm² | 6 |
| Aserradero | 265,3 | 16 | 630 A | 2 x 300 mm² | 6 |
| Planta de molduras de madera | 387,4 | 17 | 800 A | 3 x 300 mm² | 6 |
| Clínica con cuidados intensivos | 393,5 | 67 | 800 A | 3 x 300 mm² | 9 |
| Hospital de 40 camas | 486,6 | 86 | 800 A | 3 x 300 mm² | 9 |
| Planta de quesos y lácteos | 491,1 | 21 | 1000 A | 4 x 300 mm² | 6 |

## Registro

Qué se terminó, cuándo y qué quedó pendiente.

| Prompt | Fecha | Pendiente |
|---|---|---|
| 1 | 25-12-2026 | Confirmar en terreno la disposición del tablero. Probar en un teléfono real. El ducto se informa, pero todavía no se elige. |
| 2 | 25-12-2026 | Elegir entre peine y barra. Mando de la bomba con presostato. Interruptor propio de la bomba de calor (RIC N°07, 7.2.8). |
| 3 | 25-12-2026 | Confirmar el límite de 10 % de desequilibrio, porque el RIC no da un número. Las cargas trifásicas se suponen parejas. |
| 4 | 25-12-2026 | Confirmar el criterio de partida: directa hasta 3 kW, estrella-triángulo hasta 22 kW y variador sobre eso. El partidor va aparte del tablero y su mando es de 220 V. |
| 5 | 25-12-2026 | En 250 de 933 circuitos la falla al final entra en la zona instantánea de la cabecera: ahí la selectividad la decide la tabla del fabricante, y el simulador lo dice. Pletinas de cobre sobre 100 A, propuesta por confirmar. |
| 6 | 25-12-2026 | El RIC no trae tabla de torque: se anota el de la ficha. El esfuerzo en barras usa IEC 60865-1 de memoria, con 10 cm entre ejes y cobre de 120 N/mm²: confirmar con el fabricante del tablero. |
| 7 | 25-12-2026 | Las plantillas de restaurante, hostal, escuela y supermercado respaldan con baterías, no con generador: la transferencia se practica en las obras de salud. Tiempos de retorno y enfriamiento propuestos como buena práctica. |
| 8 | 25-12-2026 | Cada recinto se practica como sala tipo. El vigilante, el panel y el transformador siguen lo que pide el RIC N°11: falta contrastar los bornes con un equipo real. Salida de los conductores aislados en azul y negro, propuesta por confirmar. |
| 9 | 25-12-2026 | Rendimiento medido en un navegador con procesador 4 veces más lento, no en un teléfono real. En la piscina se ubican la fuente y el enchufe; los demás equipos van por su tablero. |
| 10 | 25-12-2026 | Los valores de aislación y la variación de las lecturas son inventados dentro de lo creíble; lo demás sale del montaje. Continuidad de los activos y corte de cada protección van como buena práctica: la norma no los pide. La iluminancia no se mide aquí, porque no depende del cableado. |
| 11 | 25-12-2026 | 17 tipos de falla en 217 partes distintas de las 48 obras, 14.974 fallas posibles; ninguna se mide igual que otra que se queja igual. El plano dibuja la obra buena y las lecturas salen de la real: aquí se mide, no se recablea. Dos fallas a la vez solo en tableros. El puntaje, la resistencia de un borne flojo y la de una fuga son propuestos. Bloqueo y ausencia de tensión según RIC N°17, 6.3.2; la puesta a tierra temporal y la delimitación no se simulan. De paso: una obra recién abierta ya no aparece marcada como hecha. |
| 12 | 25-12-2026 | Ruta en 5 niveles según cuántas partes distintas tiene la obra, y por potencia dentro de cada uno. El examen es por parte, no por obra entera. Mínimos de 70 en seguridad, 80 en norma y 70 en orden, el tiempo sugerido y el peso de cada falta son propuestos. Trabajar con tensión, o darla con un cortocircuito, sin tierra o sin diferencial, es falta grave. Los errores se cuentan desde ahora: lo practicado antes no los tiene. La constancia no la verifica nadie, y lo dice. Falta probar en un teléfono real y en Safari. |
|  |  |  |
