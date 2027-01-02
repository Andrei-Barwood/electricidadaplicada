# Hoja de ruta: patio 3D de subestaciones

Autor: Andres Barbudo Rodriguez - Snocomm

Doce prompts para que el simulador de subestaciones se use en 3D, igual que los demás simuladores del sitio, y para corregir las tensiones de sus topologías. El plano unifilar no desaparece: queda a un botón, como en Hogar, Industrial, Solar, Eólico y Ejecución.

Un tablero se mira de frente. Una subestación se recorre: aquí el unifilar se acuesta en el suelo y sobre él se levanta el patio, con cada equipo en sus tres fases.

## Cómo usarla

1. Abre una conversación con el repositorio `electricidadaplicada`.
2. Copia un prompt completo y pégalo.
3. Revisa la vista previa y corrige lo que no se parezca al terreno.
4. Marca la casilla en la tabla y sigue con el próximo.

| Listo | Prompt | Qué se logra | Necesita |
|---|---|---|---|
| [x] | 1. Tensiones de las 18 topologías | Cada equipo con la tensión de la barra a la que se conecta, y el costo que le corresponde. | Nada |
| [x] | 2. El patio y su cámara | Entrar en 3D, girar, mover, acercar y volver al plano 2D. | Nada |
| [x] | 3. Barras, aisladores y suelo | Las tres fases de cada barra sobre sus pórticos, en un patio de grava. | 2 |
| [x] | 4. Interruptores | Tres polos con su mando y su señal I/O, y la cámara de corte por dentro. | 3 |
| [x] | 5. Seccionadores | La cuchilla que abre a la vista. | 3 |
| [x] | 6. Transformadores | Estanque, radiadores, bushings de cada lado y ventiladores. | 3 |
| [x] | 7. Fuentes y alimentadores | Torre de línea, campo solar, aerogenerador o grupo diésel, según lo que sea. | 3 |
| [x] | 8. Conductores y energización | Tres conductores por rama, sin cruzar equipos, con la corriente que avanza. | 3 |
| [x] | 9. Armar el patio con las manos | Agregar, mover, unir y borrar en 3D, con ratón o con el dedo. | 8 |
| [x] | 10. Maniobras y enclavamientos | Operar desde el mando, ver por qué se bloquea y qué pasa si se fuerza. | 4, 5 y 9 |
| [x] | 11. Contingencias N-1 a la vista | Simular una falla y ver qué cargas se quedan sin servicio. | 10 |
| [x] | 12. Teléfono, accesibilidad y pruebas | Que funcione en pantallas chicas, con teclado, en las apps y con pruebas que lo cuiden. | Todos |

## Reglas comunes

- **Un solo modelo.** El 3D lee `NetworkModel` y sus eventos. No guarda estado eléctrico propio ni repite cálculos: la energización sale de `TopologyValidator` y las maniobras pasan por `InterlockingEngine`.
- **Lo mismo que los demás.** Botones Girar, Mover, Centrar, acercar y Sin tapas; avisos arriba a la izquierda; la preferencia 2D o 3D se recuerda en `ea-vista`, compartida con los otros simuladores.
- **Las piezas** se hacen con `visor3d.js` y `vendor/three.min.js`, que ya están en el sitio. No se agregan bibliotecas.
- **Colores.** Los conductores llevan el color de su nivel de tensión. Sin tensión van en gris. Rojo es cerrado y verde es abierto, como en el plano.
- **Medidas ilustrativas.** El patio muestra qué es cada equipo y cómo se une. No es un plano de disposición: las distancias eléctricas reales dependen de la tensión, la altitud y la norma, y no se deben medir aquí.
- **Sin 3D también funciona.** Si el equipo no tiene WebGL, queda el plano 2D.
- Se mantiene la exportación A1, que sigue saliendo del modelo.

## Los prompts

### Prompt 1: Tensiones de las 18 topologías

```text
En SubstationTopologySim/src/model/topology-presets.js hay topologías cuyos interruptores y seccionadores no declaran tensión, y quedan
en 220 kV por defecto aunque estén en una barra de 23, 66 o 110 kV. Eso ensucia el inspector, infla el CAPEX y sale impreso en la lámina.

1. Encuentra cada rama que une dos tensiones distintas sin un transformador, en las 18 topologías.
2. Declara la tensión correcta de cada equipo. Si no la declara, que la tome de lo que tiene conectado, sin cruzar transformadores.
3. No cambies las tensiones que sí estaban declaradas a propósito. Si una contradice a su nombre, dilo.
4. Agrega una prueba: ninguna de las 18 puede unir tensiones distintas sin transformador.
5. Anota en el registro cuánto cambia el CAPEX de cada una.
```

### Prompt 2: El patio y su cámara

```text
Agrega la vista 3D a SubstationTopologySim, en src/vista3d/patio.js, con la misma experiencia de tablero3d.js.

1. El unifilar se acuesta: x del plano es el ancho del patio, y del plano es el fondo. Lo que está arriba en el plano queda más lejos.
2. Botón «Ver plano 2D» / «Ver en 3D». Parte en 3D y recuerda la elección en ea-vista.
3. Girar, Mover, Centrar y acercar con botones, ratón, rueda y dos dedos. Nunca se puede mirar desde abajo del suelo.
4. Sigue el tema día y noche.
5. SvgEditor borra la barra de topologías y los controles flotantes al partir, porque vacía el contenedor. Corrígelo.
6. Si no hay WebGL, se queda en 2D sin errores.
```

### Prompt 3: Barras, aisladores y suelo

```text
Levanta las barras. Cada una son tres tubos de aluminio, uno por fase, sobre aisladores de pedestal y marcos de acero con su fundación.

1. Los soportes se reparten según el largo de la barra.
2. Las barras van más altas que los equipos: una rama puede pasar por debajo sin tocarlas.
3. Suelo de grava, con el cerco y la malla de tierra insinuada.
4. Cada barra lleva su nombre a la vista. Los letreros no se enciman.
5. Usa instancias para los aisladores: son cientos.
```

### Prompt 4: Interruptores

```text
Interruptor de tanque vivo, de tres polos: columna aislante, cámara de corte y mando común con su gabinete.

1. El gabinete muestra I en rojo o O en verde, y la palanca acompaña.
2. Con «Sin tapas» se ve la cámara por dentro: el contacto móvil se separa al abrir y vuelve al cerrar.
3. En mantenimiento lleva candado y tarjeta en el mando.
4. El tamaño acompaña la tensión: uno de 23 kV es más chico que uno de 500 kV.
```

### Prompt 5: Seccionadores

```text
Seccionador de apertura vertical, tripolar, con sus dos columnas por fase.

1. Cerrado, la cuchilla une los dos contactos. Abierto, se levanta y el corte se ve desde lejos: esa es su razón de ser.
2. Las tres cuchillas se mueven juntas, desde un mando manual con su manivela.
3. El movimiento es más lento que el del interruptor.
```

### Prompt 6: Transformadores

```text
Transformador de potencia de dos devanados.

1. Estanque, radiadores, conservador, gabinete y ruedas sobre rieles, dentro de su foso.
2. Bushings altos en el lado de mayor tensión y bajos en el de menor. Las ramas llegan al que corresponde.
3. Los ventiladores giran cuando está energizado y en servicio.
4. Placa con MVA y relación de tensiones, que se actualiza si se cambian en el inspector.
5. El tamaño acompaña la potencia.
```

### Prompt 7: Fuentes y alimentadores

```text
Las puntas del unifilar tienen que decir qué son.

1. Una fuente de red es una torre de celosía con sus tres fases. Si su nombre dice solar, eólico o diésel, es un campo de paneles, un aerogenerador
   o un grupo electrógeno.
2. Un alimentador es un pórtico de salida con pararrayos, y muestra sus MW.
3. El aerogenerador gira y la carga muestra «Sin servicio» si se queda sin tensión.
```

### Prompt 8: Conductores y energización

```text
Cada rama del unifilar son tres conductores.

1. Usa el mismo recorrido de la lámina A1 (trazarRamas): no cruza equipos ni se monta sobre otra rama.
2. Los tramos que van a lo ancho pasan más altos que los que van a lo largo, así dos ramas que se cruzan no se tocan.
3. Al llegar a una barra, cada fase baja de su tubo.
4. Color según la tensión, con la corriente que avanza. Sin tensión, gris y quieto.
5. Leyenda con los niveles presentes.
```

### Prompt 9: Armar el patio con las manos

```text
Todo lo que se hace en el plano se tiene que poder hacer en 3D.

1. Tocar un equipo lo selecciona y abre el inspector. Arrastrarlo lo mueve, con ajuste a la rejilla.
2. Arrastrar de un terminal a otro los une. También tocando uno y después el otro.
3. Tocar una rama la selecciona. Suprimir, o el botón de borrar, la quita.
4. Desde la biblioteca se arrastra un equipo y se suelta sobre el patio; con un toque, aparece en el centro de lo que se está mirando.
5. Duplicar y borrar funcionan igual en las dos vistas.
```

### Prompt 10: Maniobras y enclavamientos

```text
Operar como en terreno.

1. Tocar el mando de un interruptor o de un seccionador lo opera. También hay un botón Abrir o Cerrar para el equipo seleccionado.
2. Si el enclavamiento lo impide, el equipo se sacude, se marca el interruptor que lo bloquea y se dice qué hacer primero.
3. Con el enclavamiento en bypass, abrir un seccionador con carga dibuja el arco. Que se entienda por qué está prohibido.
4. Todo queda en la secuencia de eventos, igual que en 2D.
```

### Prompt 11: Contingencias N-1 a la vista

```text
Que la confiabilidad se vea, no solo se lea.

1. Al simular un disparo desde el panel N-1, el equipo fallado se marca y la cámara lo muestra.
2. Las ramas que pierden tensión se apagan y cada carga perdida lo dice.
3. Al restablecer, todo vuelve.
4. Un botón muestra en el patio qué equipos son críticos: los que, si fallan solos, dejan carga sin servicio.
```

### Prompt 12: Teléfono, accesibilidad y pruebas

```text
Dejarlo listo para publicar.

1. En pantallas angostas los paneles laterales se abren por encima del patio y se cierran. Hoy lo aplastan.
2. Con teclado se recorre equipo por equipo, se opera y se borra. El lector de pantalla dice nombre, estado y tensión.
3. Con «reducir movimiento» no hay animaciones.
4. Una topología grande no puede pasar de 300 llamadas de dibujo.
5. Pruebas de las 18 topologías en 3D: todo equipo tiene pieza, toda rama llega a sus dos terminales y ningún equipo toca a otro.
6. Las apps de Mac y Android abren el patio en su prueba automática. README y notas al día.
```

## Registro

### 1

Había 27 interruptores y seccionadores sin tensión declarada, en 9 de las 18 topologías. Ya la declaran. Además:

- La topología eólica se contradecía: su descripción y su barra decían 33 kV, y sus datos, 66. Quedó en 33 kV, con el transformador de 33/220.
- Los centros de transformación «23/0.4 kV» tenían un secundario de 13 kV. Quedó en 0,4.
- Las fichas de «Interruptor y Medio» y de «Doble Barra con Doble Interruptor» decían 500 kV, y lo que cargan es de 220.
- Una tensión sin costo propio, como 33 o 0,4 kV, se cobraba como si fuera de 220. Ahora toma la clase igual o la siguiente hacia arriba.

| Topología | CAPEX antes (USD) | CAPEX ahora (USD) | Cambio |
|---|---|---|---|
| Esquema en H | 1.844.495 | 1.258.637 | −32 % |
| Puente de línea | 1.857.058 | 1.330.252 | −28 % |
| Doble radial | 851.468 | 407.024 | −52 % |
| Anillo abierto | 1.003.881 | 344.208 | −66 % |
| GIS compacta | 1.798.392 | 1.472.052 | −18 % |
| Colectora solar | 2.555.228 | 1.557.560 | −39 % |
| Parque eólico | 2.282.050 | 1.930.846 | −15 % |
| Industrial pesada | 3.559.014 | 3.336.792 | −6 % |
| Data center | 1.101.786 | 435.120 | −61 % |

Las otras nueve no cambian. Una prueba impide que vuelva a pasar.

### 2

Listo en `src/vista3d/patio.js`. La disposición se calcula aparte, en `src/vista3d/disposicion.js`, sin THREE ni página, para poder probarla.

- El encuadre se ajusta a lo que ocupan los equipos en pantalla. En el teléfono parte más cerca y se recorre con el dedo.
- Volvieron la barra de topologías y los controles flotantes: llevaban tiempo escritos en la página y nunca se veían.
- Sin WebGL, o si la carpeta se sirve sola, queda el plano 2D y no se ofrece el patio.

### 3

Tres tubos por barra, con marcos cada 11 unidades o menos. Cada marco se corre lo necesario para no quedar atravesado por una rama que pasa por debajo.

En vez de instancias, los aisladores se funden en una geometría por equipo, y los equipos iguales la comparten. Da el mismo resultado con menos código. El nombre que no cabe se esconde: primero las barras y los transformadores, y siempre los que avisan algo.

### 4

Tanque vivo con mando común. «Sin tapas» quita la porcelana y deja ver el contacto móvil. En mantenimiento aparecen el candado y la tarjeta «NO OPERAR».

### 5

Apertura vertical, a 80°. La cuchilla se mueve unas seis veces más lento que el contacto del interruptor, junto con la manivela.

### 6

Estanque con foso, rieles, radiadores, conservador y ventiladores. Los bushings altos quedan del lado de mayor tensión, también si el transformador es elevador. La placa se rehace al cambiar los datos en el inspector. «Sin tapas» muestra el núcleo y los devanados.

### 7

El tipo de fuente sale del nombre: solar, eólica, diésel o, si no dice nada, torre de línea. Los alimentadores muestran sus MW, o «Sin servicio» en rojo.

### 8

El recorrido se separó en `src/model/recorrido.js`, que usan la lámina A1 y el patio. De paso mejoró para los dos: ninguna rama pasa por encima de un equipo, y un interruptor que tiene sus vecinos al otro lado se dibuja girado, así el anillo parece un anillo.

- La corriente avanza solo por las ramas que están entre una fuente y una carga. Una rama con tensión que termina en un equipo abierto lleva su color, pero quieta. No es un flujo de potencia.
- El color de 23 kV casi no se distinguía del de 220 kV. Ahora es violeta, en las dos vistas.

### 9

Todo se puede hacer con ratón o con el dedo. Un equipo que se suelta encima de otro va al lugar libre más cercano, sin correr a los demás.

Apareció un error anterior: agregar un equipo desde la biblioteca podía fallar, porque su identificador chocaba con uno de la plantilla. Corregido, también para las ramas.

### 10

El bloqueo marca en amarillo el interruptor que hay que abrir y lo nombra. En bypass, el arco va de la cuchilla al contacto mientras se levanta.

De lejos el mando es un punto, y ahí un toque solo selecciona: se opera con el botón Abrir o Cerrar. Así no se abre nada sin querer.

### 11

Si el equipo que falla ya está a la vista, la cámara no se mueve: así se ve también lo que se apaga.

Dos errores anteriores, corregidos:

- Al simular una falla, el panel recalculaba el N-1 con la falla puesta y podía decir «Cumple criterio N-1» con la barra principal caída.
- Al restablecer, el equipo quedaba siempre cerrado, aunque fuera uno de reserva que estaba abierto.

### 12

Hasta 1200 px de ancho, los paneles se abren encima del patio con los botones «Equipos» y «Datos». La topología más grande usa 208 llamadas de dibujo.

- `tests/vista3d.test.js` revisa la disposición de las 18: nada se toca, cada fase llega a sus dos terminales y los conductores de fases o ramas distintas quedan separados.
- `test_patio3d.js` usa el patio en un navegador de verdad, con puntero, dedos y teclado: 75 comprobaciones.
- Las apps de Mac y Android abren el patio en su prueba automática.

De paso se corrigieron los textos claros de los paneles, que en el tema día no se leían, y el inspector, que decía «220/66 kV» en todos los equipos.

Falta verlo en un teléfono real: hasta ahora se probó con uno emulado.

### Después: montaje guiado

Terminada la hoja de ruta, el simulador pasó a abrir en modo guiado: las 18 topologías se montan pieza por pieza, en orden de obra. El modo libre es el de siempre.

Para poder guiarlas hubo que corregir las plantillas. Solo 14 de sus 70 interruptores tenían un seccionador a cada lado, así que casi ninguno se podía mantener como exige el RPTD N°10, 5.1.4. Seis fichas prometían algo que su plantilla no cumplía. Ahora cualquiera se aísla con corte a la vista, y una prueba compara cada ficha con lo que hay en el patio.

También cambiaron tres reglas del modelo:

- Un seccionador se bloquea por el interruptor que está en serie con él. Antes miraba al del paño vecino, y en un anillo no se podía aislar ninguno.
- Ante una falla abre el interruptor que tiene una fuente detrás. La diferencial de una barra de alta o de un transformador abre todo lo que los rodea.
- En un parque solar o eólico la red está viva siempre: da tensión a la barra antes que los inversores.

Lo que se ve mientras se monta sale de lo mismo que el patio terminado: las fundaciones son el hormigón de cada pieza, y la que sigue es la pieza de verdad, translúcida. El patio se calcula una vez sobre la topología completa, así que nada se corre de lugar.

- `tests/montaje.test.js` y `tests/omisiones.test.js` recorren las 18 y dejan fuera cada pieza, una a la vez y varias juntas.
- `test_patio3d.js` hace las 18 en un navegador, con ratón, dedos y teclado. La más grande usa 272 llamadas de dibujo.
