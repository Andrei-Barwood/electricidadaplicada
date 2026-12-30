# Hoja de ruta: laboratorios de empalmes

Autor: Andres Barbudo Rodriguez - Snocomm

Veintisiete prompts para practicar el RIC N°01 completo, desde el poste hasta el día de conectar. Son nueve temas, y en cada uno el mismo camino: primero decides, después montas y al final encuentras la falla que dejó otro.

## Cómo usarla

1. Abre una conversación con el repositorio `electricidadaplicada`.
2. Copia un prompt completo y pégalo. No necesitas agregar nada.
3. Revisa el resultado en tu equipo y corrige lo que no se parezca a una obra de verdad.
4. Sigue con el próximo. La casilla de la tabla se marca al terminar cada uno.

Los 27 ya están construidos: la hoja sirve para rehacer uno, cambiar su caso o agregar otros con las mismas reglas. Para usarlos, abre [Laboratorios de empalmes](https://electricidadaplicada.app/empalmes).

## Avance

| Listo | Laboratorio | Qué practicas |
|---|---|---|
| | **Tema 1: El terreno** | |
| [x] | 1. Una casa en Paillaco | Aplicar los 15 m desde la puerta de acceso. |
| [x] | 2. La parcela y el taller | Bajar el medidor al cierre y separar dos instalaciones. |
| [x] | 3. El medidor que nadie lee | Reconocer un medidor que no se puede leer. |
| | **Tema 2: La acometida** | |
| [x] | 4. Dos postes para elegir | Elegir poste, conductor y apoyo sin cruzar al vecino. |
| [x] | 5. Cruzar el camino | Dejar 5,5 m libres sobre un camino con camiones. |
| [x] | 6. El cable que cuelga | Revisar altura, vano y corriente de una acometida repuesta. |
| | **Tema 3: La caja monofásica** | |
| [x] | 7. La caja de una casa | Elegir capacidad, curva y poder de corte de una vivienda. |
| [x] | 8. Cablear desde cero | Cablear concéntrico, medidor, interruptor y tierras. |
| [x] | 9. El medidor que marca al revés | Encontrar un medidor conectado al revés. |
| | **Tema 4: Tierra y ducto** | |
| [x] | 10. El ducto que alcanza para mañana | Elegir un ducto que permita duplicar la sección. |
| [x] | 11. Bajar de 20 ohm | Bajar de 20 Ω con barras bien separadas. |
| [x] | 12. La tierra que nadie encuentra | Encontrar lo que quedó tapado con tierra. |
| | **Tema 5: Trifásico directo** | |
| [x] | 13. El aserradero chico | Elegir un empalme trifásico y unir aluminio con cobre. |
| [x] | 14. La sala de ordeña | Cablear un medidor directo con sus tres pares de bornes. |
| [x] | 15. La sierra que suelta la hoja | Separar dos causas: giro invertido y cuenta baja. |
| | **Tema 6: Semidirecto** | |
| [x] | 16. El frigorífico | Elegir transformadores de corriente y su fusible. |
| [x] | 17. La secadora de granos | Cablear una medida semidirecta por su regleta. |
| [x] | 18. Paga un tercio | Encontrar un transformador que resta. |
| | **Tema 7: El recinto del edificio** | |
| [x] | 19. Un cuarto para diez medidores | Elegir el recinto de un edificio y lo que lleva. |
| [x] | 20. Dieciocho cajas en una pared | Ordenar 18 cajas entre 0,80 y 2,10 m, con su reserva. |
| [x] | 21. El recinto que se inundó | Encontrar por dónde entró el agua, y por qué no salió. |
| | **Tema 8: La caja general** | |
| [x] | 22. Nueve departamentos | Calcular la protección general con simultaneidad. |
| [x] | 23. Seis departamentos, tres fases | Repartir seis empalmes entre tres fases. |
| [x] | 24. Cortan uno y se apaga otro | Encontrar una protección que corta al vecino. |
| | **Tema 9: La vertical y el día de conectar** | |
| [x] | 25. Catorce pisos | Definir recintos, shaft, sellos y segunda disposición. |
| [x] | 26. Nueve pisos con lo justo | Fijar reserva, pasillo, armario y accesos por piso. |
| [x] | 27. El día de conectar | Decidir si se conecta o no, y con qué motivo. |

## Reglas comunes

Valen para todos los prompts.

**Norma**
- Cada rechazo dice tres cosas: qué está mal, qué provoca y en qué punto está escrito. Sin las tres, no se agrega.
- Los puntos se citan leyendo el pliego vigente en el sitio de la SEC, nunca de memoria.
- Si la norma remite a la distribuidora, se usan sus láminas. Aquí son las de SAESA, y se dice cuál.
- Lo que es criterio propio y no norma se rotula como criterio.

**Práctica**
- Una caja se juzga por cómo funciona: el medidor registra lo que registraría de verdad, también si está al revés, saltado o con un transformador invertido.
- En los de falla no se dice qué está mal: se dice qué provoca. La pista llega cuando se pide, y el segundo toque lo hace.
- No se cablea con tensión. Tocar un cable la corta.
- Todo se puede hacer con el dedo, con el mouse y desde el panel, sin depender del 3D.

**Construcción**
- Mismo patrón del sitio: motor puro con su prueba en Node, y página con HTML, JS y CSS. Sin framework.
- Las escenas van a escala, en metros. Una medida que se ve es la misma que se revisa.
- Cada laboratorio exporta sus láminas A1 en DXF, PDF y Excel: planos a escala, unilineal, conexiones y conexionado, según el RIC N°18.
- El avance se guarda aparte, en `ea-empalmes`. Nunca toca `ea-proyecto` ni `ea-ejecucion`.
- Las historias y las personas son inventadas. Los lugares son de la Región de Los Ríos.

**Entrega**
- No se publica nada hasta que yo lo diga.
- Siguen pasando todas las pruebas del repositorio.

## Fuentes

- [Pliego RIC N°01, Empalmes](https://www.sec.cl/sitio-web/wp-content/uploads/2021/01/RIC-N01-Empalmes.pdf), Resolución Exenta 33.877 de 2020. También los RIC N°02, 03, 04, 05, 06, 10 y 19, y el RPTD N°07.
- [Normas constructivas de SAESA](https://web.gruposaesa.cl/web/saesa/normas-y-documentos), actualizadas en noviembre y diciembre de 2026: EA 1F, EAD 3F, EASD 3F y ECD-001.

Tres cosas que conviene saber:

- El RIC N°01 cita el punto 13.2.1 del RIC N°15. En la versión 2024 de ese pliego, el contenido está en el 14.2.1.
- El RIC N°01, 6.5, remite al 6.1.20 del RIC N°02 para la caja. Ese punto trata de distancias entre barras: lo que se pide de una caja está en el 6.1.19 y el 6.1.21.
- Para la acometida, el RPTD N°07 pide 5 m sobre calles y SAESA dibuja 5,5 m. Los laboratorios usan la más exigente.

## Arquitectura

Lo común a todos los pliegos con laboratorios:

| Archivo | Qué resuelve |
|---|---|
| `calculo-laboratorios.js` | El motor de un pliego: revisa, da pistas, sabe la solución y cuándo está listo |
| `laboratorios.js` · `laboratorios.css` | La página: panel, revisión, avance y cableado. Cada pliego le pasa su `TALLER` |
| `escenas3d.js` | El taller de terreno en 3D: cámara, arrastre, etiquetas y piezas para armar escenas |
| `laminas-laboratorios.js` | Las láminas A1, el conexionado y el manual en PDF |
| `prueba-laboratorios.js` | Lo que se le exige a cualquier pliego. No se publica |

Lo propio de este:

| Archivo | Qué resuelve |
|---|---|
| `calculo-empalmes.js` | Seis escenas de terreno y cuatro cajas, con sus reglas y lo que registra el medidor |
| `laboratorios-empalmes.js` | Los 27 casos, y la norma, los materiales y la lista de terreno de cada tema |
| `empalmes3d.js` | Las escenas: calle, acometida, corte del suelo, recinto, edificio y ronda de conexiones |
| `aparatos-empalmes.js` | Los aparatos 3D de las cajas: medidores, transformadores, regleta, barras y concéntrico |
| `laminas-empalmes.js` | Los pasos de la guía, los planos y el unilineal de cada caja |
| `empalmes.html` · `empalmes.js` | La página y su `TALLER` |
| `test_calculo_empalmes.js` · `test_laminas_empalmes.js` | Las pruebas |

- **Terreno:** el estado es una lista de datos. La escena los dibuja y la revisión los juzga; arrastrar una pieza y mover un control escriben lo mismo.
- **Cajas:** son hojas de `calculo-hojas.js`, igual que las de Ejecución. De la misma definición salen el tablero 3D, las conexiones, el unilineal y la tabla de conexionado.
- **Medida:** cada elemento del medidor suma tensión por corriente y por el coseno del ángulo entre las dos. Un transformador al revés resta y deja la cuenta en un tercio.

## Los prompts

### Tema 1: El terreno

#### Prompt 1: Una casa en Paillaco

**Qué practicas:** Aplicar los 15 m desde la puerta de acceso.

**Lleva:** huincha de 30 m, plano de ubicación con la puerta de acceso, cámara para dejar registro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 1 de empalmes: Una casa en Paillaco. Su identificador es casa-paillaco, en el tema 1, y ocurre en Paillaco.

Historia: Rosa termina su casa a 5 m de la vereda. El maestro quiere dejar el medidor en la cocina, para que no se moje.
Objetivo: Elige el lugar del medidor, su altura y hacia dónde mira.

1. Datos: Frente del sitio: 14 m; Puerta de acceso: 5 m a la derecha del centro; Del cierre a la fachada: 5 m; Fachada: 9 m de ancho, corrida 1 m a la izquierda.
2. En este se decide: parte con todo por elegir.
3. Se define: lugar del medidor; posición, desde el centro del frente; altura de la base de la caja; hacia dónde mira.
4. Rechaza, entre otras cosas: El medidor quedó en el costado de la casa (RIC N°01, 7.2); El medidor quedó atrás de la casa (RIC N°01, 7.2); La fachada está dentro de los 15 m, así que el medidor va en ella (RIC N°01, 7.3 y anexo 1.1); La caja quedó amarrada a la reja (RIC N°01, 7.3); El medidor quedó dentro de la casa (RIC N°01, 7.2).
5. Al resolverlo, cierra con esta idea: El medidor va donde lo pueda leer quien viene de la calle, sin entrar.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 2: La parcela y el taller

**Qué practicas:** Bajar el medidor al cierre y separar dos instalaciones.

**Lleva:** huincha de 30 m, plano de ubicación con la puerta de acceso, cámara para dejar registro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 2 de empalmes: La parcela y el taller. Su identificador es parcela-futrono, en el tema 1, y ocurre en Futrono.

Historia: La casa de Iván está a 32 m del camino. En el mismo sitio arrienda un taller, y el arrendatario quiere su propia cuenta.
Objetivo: Ubica el medidor de la casa y define cómo se alimenta el taller.

1. Datos: Frente del sitio: 40 m; Puerta de acceso: 6 m a la izquierda del centro; Del cierre a la fachada: 32 m; Fachada: 12 m de ancho, corrida 6 m a la derecha; Del cierre al taller: 18 m.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: lugar del medidor; posición, desde el centro del frente; altura de la base de la caja; hacia dónde mira; la casa y el taller.
4. Rechaza, entre otras cosas: Está a 32,6 m de la puerta de acceso, y el límite es de 15 m (RIC N°01, 7.2 y anexo 1.1); El medidor quedó en el costado de la casa (RIC N°01, 7.2); El medidor quedó atrás de la casa (RIC N°01, 7.2); La caja quedó amarrada a la reja (RIC N°01, 7.3); El medidor quedó dentro de la casa (RIC N°01, 7.2).
5. Al resolverlo, cierra con esta idea: A más de 15 m la fachada ya no sirve: el medidor baja al cierre, en su propio postecillo.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 3: El medidor que nadie lee

**Qué practicas:** Reconocer un medidor que no se puede leer.

**Lleva:** huincha de 30 m, plano de ubicación con la puerta de acceso, cámara para dejar registro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 3 de empalmes: El medidor que nadie lee. Su identificador es nadie-lee, en el tema 1, y ocurre en Río Bueno.

Historia: Llevan ocho meses con la cuenta estimada. El lector dice que no encuentra el medidor, y el dueño, que lo instaló un eléctrico.
Objetivo: Encuentra los tres errores y corrígelos.

1. Datos: Frente del sitio: 12 m; Puerta de acceso: 3 m a la izquierda del centro; Del cierre a la fachada: 4 m; Fachada: 8 m de ancho, centrada en el frente.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: lugar del medidor; posición, desde el centro del frente; altura de la base de la caja; hacia dónde mira.
4. Errores por encontrar: El medidor quedó en el costado de la casa; La mica del medidor no da a la calle; La base de la caja está a 1,75 m, y va a 1,3 m con 10 cm de tolerancia.
5. Al resolverlo, cierra con esta idea: Una cuenta estimada por meses casi siempre empieza con un medidor mal ubicado.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 2: La acometida

#### Prompt 4: Dos postes para elegir

**Qué practicas:** Elegir poste, conductor y apoyo sin cruzar al vecino.

**Lleva:** cable concéntrico de cobre, grampas de retención para acometida, tubo galvanizado de 20 mm y abrazaderas, pértiga de medición o distanciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 4 de empalmes: Dos postes para elegir. Su identificador es vereda-la-union, en el tema 2, y ocurre en La Unión.

Historia: Frente a la casa hay un poste y otro frente al vecino, que queda más cerca del tablero. El empalme es de 40 A.
Objetivo: Elige el poste, el conductor y si hace falta subir un tubo sobre el techo.

1. Datos: Del poste al cierre: 8 m; Del cierre a la casa: 3 m; Altura del muro: 4 m; Frente del sitio: 12 m; Poste. El del frente: 3 m a la izquierda del centro, con la red a 8 m; Poste. El del vecino: 21 m a la derecha del centro, con la red a 8 m; Interruptor del empalme: 40 A.
2. En este se decide: parte con todo por elegir.
3. Se define: poste donde se conecta; tubo galvanizado que sube sobre el techo; conductor.
4. Rechaza, entre otras cosas: El cable entra por el terreno del vecino (RIC N°01, 7.1); Sobre la calle el cable baja hasta 5,46 m, y se piden 5,5 (Norma SAESA EA 1F, lámina 1, y RPTD N°07, 6.3); Sobre la calle el cable baja hasta 3,74 m, y se piden 5,5 (Norma SAESA EA 1F, lámina 1, y RPTD N°07, 6.3); El tubo sube más de 2 m sobre el techo (Criterio de este laboratorio); El anclaje está a 5 m y el muro termina en 4 (Norma SAESA EA 1F, detalle 2).
5. Al resolverlo, cierra con esta idea: El poste más cómodo no sirve si el cable pasa sobre terreno ajeno.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 5: Cruzar el camino

**Qué practicas:** Dejar 5,5 m libres sobre un camino con camiones.

**Lleva:** cable concéntrico de cobre, grampas de retención para acometida, tubo galvanizado de 20 mm y abrazaderas, pértiga de medición o distanciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 5 de empalmes: Cruzar el camino. Su identificador es camino-ranco, en el tema 2, y ocurre en Lago Ranco.

Historia: Por el camino pasan camiones con fardos. El poste está al otro lado, y la casa tiene dos pisos.
Objetivo: Fija el punto de llegada, la altura y la flecha para que el cable pase libre.

1. Datos: Del poste al cierre: 12 m; Del cierre a la casa: 6 m; Altura del muro: 5,4 m; Frente del sitio: 18 m; Poste. El del camino: 4 m a la derecha del centro, con la red a 7,8 m; Interruptor del empalme: 32 A.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: punto de llegada, desde el centro del frente; altura del anclaje en la casa; tubo galvanizado que sube sobre el techo; flecha del cable.
4. Rechaza, entre otras cosas: Sobre la calle el cable baja hasta 3,88 m, y se piden 5,5 (Norma SAESA EA 1F, lámina 1, y RPTD N°07, 6.3); El anclaje está a 7 m y el muro termina en 5,4 (Norma SAESA EA 1F, detalle 2); Sobre la calle el cable baja hasta 5,23 m, y se piden 5,5 (Norma SAESA EA 1F, lámina 1, y RPTD N°07, 6.3); El conductor de 4 mm² sirve hasta 10 m, y el vano es de 18,1 (RIC N°04, 7.2.6); El conductor de 4 mm² se admite hasta 25 A, y el empalme es de 32 A (Norma SAESA EA 1F, nota 3).
5. Al resolverlo, cierra con esta idea: Subir el anclaje 50 cm vale más que tensar el cable: tenso, el viento lo corta.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 6: El cable que cuelga

**Qué practicas:** Revisar altura, vano y corriente de una acometida repuesta.

**Lleva:** cable concéntrico de cobre, grampas de retención para acometida, tubo galvanizado de 20 mm y abrazaderas, pértiga de medición o distanciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 6 de empalmes: El cable que cuelga. Su identificador es cable-bajo, en el tema 2, y ocurre en Corral.

Historia: La semana pasada un camión se llevó la acometida. La repusieron de noche, con lo que había en la camioneta.
Objetivo: Encuentra qué hicieron mal y corrígelo.

1. Datos: Del poste al cierre: 9 m; Del cierre a la casa: 3 m; Altura del muro: 5 m; Frente del sitio: 12 m; Poste. El del frente: 2 m a la derecha del centro, con la red a 8 m; Poste. El de la esquina: 19 m a la izquierda del centro, con la red a 8 m; Interruptor del empalme: 32 A.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: poste donde se conecta; punto de llegada, desde el centro del frente; altura del anclaje en la casa; tubo galvanizado que sube sobre el techo; flecha del cable; conductor.
4. Errores por encontrar: El cable entra por el terreno del vecino; Sobre la calle el cable baja hasta 3,8 m, y se piden 5,5; El conductor de 4 mm² sirve hasta 10 m, y el vano es de 20; El conductor de 4 mm² se admite hasta 25 A, y el empalme es de 32 A.
5. Al resolverlo, cierra con esta idea: Si un camión cortó el cable, reponerlo a la misma altura es esperar al próximo camión.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 3: La caja monofásica

#### Prompt 7: La caja de una casa

**Qué practicas:** Elegir capacidad, curva y poder de corte de una vivienda.

**Lleva:** caja de policarbonato con mica, IK09 y filtro UV, medidor monofásico certificado, interruptor de 1 polo, cable THHN azul, blanco y verde, conector de punta para la malla del concéntrico.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 7 de empalmes: La caja de una casa. Su identificador es caja-los-lagos, en el tema 3, y ocurre en Los Lagos.

Historia: La declaración dice 8,6 kW instalados y 6,4 de demanda. La distribuidora informó 5,2 kA de cortocircuito en ese punto. La caja ya está cableada.
Objetivo: Elige el interruptor, el tipo de empalme, el concéntrico y la caja.

1. Datos: Potencia instalada declarada: 8,6 kW; Demanda: 6,4 kW; Cortocircuito en el punto: 5,2 kA; Uso: Vivienda.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 6 aparatos y 8 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Interruptor: es de 16 A, y en una vivienda el mínimo es de 25 (RIC N°10, 5.2); Interruptor: es de 20 A, y en una vivienda el mínimo es de 25 (RIC N°10, 5.2); Interruptor: con 25 A se contratan 5 kW y la demanda es de 6,4 (RIC N°01, 5.3); Interruptor: con 30 A se contratan 6 kW y la demanda es de 6,4 (RIC N°01, 5.3); Interruptor: 50 A son 10 kW, más que los 8,6 declarados (RIC N°01, 5.3 y anexo 1.3).
5. Al resolverlo, cierra con esta idea: El empalme cubre la demanda sin pasar de lo declarado. El poder de corte sale del punto, no de la costumbre.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 8: Cablear desde cero

**Qué practicas:** Cablear concéntrico, medidor, interruptor y tierras.

**Lleva:** caja de policarbonato con mica, IK09 y filtro UV, medidor monofásico certificado, interruptor de 1 polo, cable THHN azul, blanco y verde, conector de punta para la malla del concéntrico.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 8 de empalmes: Cablear desde cero. Su identificador es cabana-mafil, en el tema 3, y ocurre en Máfil.

Historia: Una cabaña chica, con 4,2 kW instalados. Está todo elegido: faltan los cables.
Objetivo: Une la acometida, el medidor, el interruptor, la salida y las dos tierras.

1. Datos: Potencia instalada declarada: 4,2 kW; Demanda: 3,1 kW; Cortocircuito en el punto: 4,2 kA; Uso: Vivienda.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 6 aparatos y 8 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Interruptor: es de 16 A, y en una vivienda el mínimo es de 25 (RIC N°10, 5.2); Interruptor: es de 20 A, y en una vivienda el mínimo es de 25 (RIC N°10, 5.2); Interruptor: 30 A son 6 kW, más que los 4,2 declarados (RIC N°01, 5.3 y anexo 1.3); Interruptor: 32 A son 6,5 kW, más que los 4,2 declarados (RIC N°01, 5.3 y anexo 1.3); Interruptor: 35 A son 7 kW, más que los 4,2 declarados (RIC N°01, 5.3 y anexo 1.3).
5. Al resolverlo, cierra con esta idea: La fase pasa por el medidor y luego por el interruptor. El neutro pasa por el medidor y no se corta.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 9: El medidor que marca al revés

**Qué practicas:** Encontrar un medidor conectado al revés.

**Lleva:** caja de policarbonato con mica, IK09 y filtro UV, medidor monofásico certificado, interruptor de 1 polo, cable THHN azul, blanco y verde, conector de punta para la malla del concéntrico.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 9 de empalmes: El medidor que marca al revés. Su identificador es medidor-al-reves, en el tema 3, y ocurre en Lanco.

Historia: La cuenta llegó en cero dos meses seguidos y la distribuidora avisó que viene a inspeccionar. El dueño jura que no tocó nada.
Objetivo: Encuentra los errores de la caja y déjala en regla.

1. Datos: Potencia instalada declarada: 7,4 kW; Demanda: 5,4 kW; Cortocircuito en el punto: 5,6 kA; Uso: Vivienda.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 6 aparatos y 8 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: El medidor quedó al revés: la acometida entra por el borne 4; Interruptor: la curva C no es la más lenta; Falta unir el tornillo de la caja con la tierra de la barra de tierra.
5. Al resolverlo, cierra con esta idea: La casa funcionaba perfecto. Los errores de medida no se notan en la ampolleta.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 4: Tierra y ducto

#### Prompt 10: El ducto que alcanza para mañana

**Qué practicas:** Elegir un ducto que permita duplicar la sección.

**Lleva:** barras de 5/8 pulgada x 1,5 m, conector de bronce o soldadura para la barra, camarilla de 160 mm con tapa, conector HUB, telurímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 10 de empalmes: El ducto que alcanza para mañana. Su identificador es ducto-panguipulli, en el tema 4, y ocurre en Panguipulli.

Historia: Hoy salen tres conductores THHN de 13,3 mm² (6 AWG) hacia el tablero. El dueño quiere aprovechar la zanja para la luz del patio.
Objetivo: Elige el ducto, su recorrido, cómo entra a la caja y si lleva camarilla.

1. Datos: Conductores hacia el tablero: 3 THHN de 6 AWG; Resistividad del suelo: 100 ohm·m; Resistencia máxima: 80 ohm.
2. En este se decide: parte con todo por elegir.
3. Se define: ducto hacia el primer tablero; recorrido hasta el tablero; entrada de los tubos a la caja; camarilla de registro con tapa.
4. Rechaza, entre otras cosas: El ducto es de 20 mm y el mínimo es de 32 (RIC N°01, 7.15); El ducto es de 25 mm y el mínimo es de 32 (RIC N°01, 7.15); En 32 mm no caben conductores del doble de sección (RIC N°01, 7.15); Hay una derivación entre el medidor y el primer tablero (RIC N°01, 7.19); El tubo entra por arriba, sin sello (RIC N°02, 6.1.21.6).
5. Al resolverlo, cierra con esta idea: 32 mm es el mínimo, no la respuesta: aquí el doble de sección pide 40.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 11: Bajar de 20 ohm

**Qué practicas:** Bajar de 20 Ω con barras bien separadas.

**Lleva:** barras de 5/8 pulgada x 1,5 m, conector de bronce o soldadura para la barra, camarilla de 160 mm con tapa, conector HUB, telurímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 11 de empalmes: Bajar de 20 ohm. Su identificador es barras-mariquina, en el tema 4, y ocurre en Mariquina.

Historia: El suelo es de limo, con 100 Ω·m. La instalación es de 14 kW, así que no puede acogerse a los 80 Ω.
Objetivo: Decide cuántas barras van y a qué distancia, hasta bajar de 20 Ω.

1. Datos: Conductores hacia el tablero: 3 THHN de 8 AWG; Resistividad del suelo: 100 ohm·m; Resistencia máxima: 20 ohm.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: barras de 1,5 m; separación entre barras.
4. Rechaza, entre otras cosas: El ducto es de 20 mm y el mínimo es de 32 (RIC N°01, 7.15); El ducto es de 25 mm y el mínimo es de 32 (RIC N°01, 7.15); Hay una derivación entre el medidor y el primer tablero (RIC N°01, 7.19); El tubo entra por arriba, sin sello (RIC N°02, 6.1.21.6); La puesta a tierra queda en 59,7 Ω y se piden 20 o menos (RIC N°06, 6.1).
5. Al resolverlo, cierra con esta idea: La segunda barra ayuda mucho y la quinta, casi nada. Separarlas vale tanto como agregar otra.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 12: La tierra que nadie encuentra

**Qué practicas:** Encontrar lo que quedó tapado con tierra.

**Lleva:** barras de 5/8 pulgada x 1,5 m, conector de bronce o soldadura para la barra, camarilla de 160 mm con tapa, conector HUB, telurímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 12 de empalmes: La tierra que nadie encuentra. Su identificador es tierra-perdida, en el tema 4, y ocurre en La Unión.

Historia: El diferencial no abre cuando debería. El dueño muestra una foto de la obra: dos barras, un tubo gris y mucho barro.
Objetivo: Encuentra los cuatro errores y corrígelos.

1. Datos: Conductores hacia el tablero: 3 THHN de 8 AWG; Resistividad del suelo: 150 ohm·m; Resistencia máxima: 80 ohm.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: ducto hacia el primer tablero; recorrido hasta el tablero; entrada de los tubos a la caja; barras de 1,5 m; separación entre barras; camarilla de registro con tapa.
4. Errores por encontrar: El ducto es de 25 mm y el mínimo es de 32; Hay una derivación entre el medidor y el primer tablero; Las barras están a 1 m, y se separan al menos el doble de su largo: 3 m; La unión con la barra quedó enterrada, sin camarilla.
5. Al resolverlo, cierra con esta idea: Lo que se tapa con tierra se fotografía, se mide y se deja con registro.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 5: Trifásico directo

#### Prompt 13: El aserradero chico

**Qué practicas:** Elegir un empalme trifásico y unir aluminio con cobre.

**Lleva:** caja metálica con cubierta interior y puerta, medidor trifásico directo de hasta 100 A, interruptor de 3 polos, preensamblado de aluminio y conectores de cuña, secuencímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 13 de empalmes: El aserradero chico. Su identificador es aserradero-lanco, en el tema 5, y ocurre en Lanco.

Historia: Una sierra, una cepilladora y un compresor: 27 kW instalados y 22 de demanda, con 6 kA de cortocircuito. La caja ya está cableada.
Objetivo: Elige el interruptor, el fusible del poste, el aluminio y cómo se une con el cobre.

1. Datos: Potencia instalada declarada: 27 kW; Demanda: 22 kW; Cortocircuito en el punto: 6 kA; Uso: Taller o faena.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 6 aparatos y 14 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Interruptor: con 20 A se contratan 12 kW y la demanda es de 22 (RIC N°01, 5.3); Interruptor: con 25 A se contratan 15 kW y la demanda es de 22 (RIC N°01, 5.3); Interruptor: con 32 A se contratan 19 kW y la demanda es de 22 (RIC N°01, 5.3); Interruptor: 50 A son 30 kW, más que los 27 declarados (RIC N°01, 5.3 y anexo 1.3); Interruptor: 63 A son 38 kW, más que los 27 declarados (RIC N°01, 5.3 y anexo 1.3).
5. Al resolverlo, cierra con esta idea: Aluminio con cobre se une con cuña e inhibidor. Torcido, se quema.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 14: La sala de ordeña

**Qué practicas:** Cablear un medidor directo con sus tres pares de bornes.

**Lleva:** caja metálica con cubierta interior y puerta, medidor trifásico directo de hasta 100 A, interruptor de 3 polos, preensamblado de aluminio y conectores de cuña, secuencímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 14 de empalmes: La sala de ordeña. Su identificador es lecheria-rio-bueno, en el tema 5, y ocurre en Río Bueno.

Historia: La lechería tiene 56 kW instalados y 50 de demanda. Las vacas se ordeñan a las cinco: no puede fallar.
Objetivo: Cablea la caja completa: bajada, medidor, interruptor, salida y tierras.

1. Datos: Potencia instalada declarada: 56 kW; Demanda: 50 kW; Cortocircuito en el punto: 8 kA; Uso: Taller o faena.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 6 aparatos y 14 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Interruptor: con 50 A se contratan 30 kW y la demanda es de 50 (RIC N°01, 5.3); Interruptor: con 63 A se contratan 38 kW y la demanda es de 50 (RIC N°01, 5.3); Interruptor: con 80 A se contratan 48 kW y la demanda es de 50 (RIC N°01, 5.3); Interruptor: 100 A son 61 kW, más que los 56 declarados (RIC N°01, 5.3 y anexo 1.3); Interruptor: 125 A son 76 kW, más que los 56 declarados (RIC N°01, 5.3 y anexo 1.3).
5. Al resolverlo, cierra con esta idea: Cada fase entra y sale por su par de bornes: 1 y 3, 4 y 6, 7 y 9. El neutro, por 10 y 12.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 15: La sierra que suelta la hoja

**Qué practicas:** Separar dos causas: giro invertido y cuenta baja.

**Lleva:** caja metálica con cubierta interior y puerta, medidor trifásico directo de hasta 100 A, interruptor de 3 polos, preensamblado de aluminio y conectores de cuña, secuencímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 15 de empalmes: La sierra que suelta la hoja. Su identificador es sierra-al-reves, en el tema 5, y ocurre en Los Lagos.

Historia: Cambiaron la caja el viernes. El lunes la sierra partió girando al revés y la cuenta del mes salió con un tercio de lo normal.
Objetivo: Encuentra los errores, sin tocar lo que está bien.

1. Datos: Potencia instalada declarada: 40 kW; Demanda: 33 kW; Cortocircuito en el punto: 7 kA; Uso: Taller o faena.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 6 aparatos y 14 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: En L3 la corriente entra al medidor por la salida: registra 33 %; Entre el interruptor y la salida al tablero las fases quedaron en otro orden; Acometida: torcer los cables no es una unión.
5. Al resolverlo, cierra con esta idea: Dos síntomas, dos causas. Al arreglar el giro no se arregla la cuenta.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 6: Semidirecto

#### Prompt 16: El frigorífico

**Qué practicas:** Elegir transformadores de corriente y su fusible.

**Lleva:** tres transformadores de corriente de igual relación, regleta de prueba con puentes para cortocircuitar, medidor trifásico para transformadores, cable THHN de 3,31 mm² (12 AWG) en cuatro colores, pinza amperimétrica.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 16 de empalmes: El frigorífico. Su identificador es frigorifico-valdivia, en el tema 6, y ocurre en Valdivia.

Historia: 98 kW instalados, 88 de demanda y 9 kA de cortocircuito. Son más de 100 A, así que el medidor no recibe la corriente completa.
Objetivo: Elige el interruptor, la relación de los transformadores y el fusible del poste.

1. Datos: Potencia instalada declarada: 98 kW; Demanda: 88 kW; Cortocircuito en el punto: 9 kA; Uso: Industria o comercio.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 10 aparatos y 33 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Interruptor: con 80 A se contratan 48 kW y la demanda es de 88 (RIC N°01, 5.3); Interruptor: con 90 A se contratan 55 kW y la demanda es de 88 (RIC N°01, 5.3); Interruptor: con 100 A se contratan 61 kW y la demanda es de 88 (RIC N°01, 5.3); Interruptor: con 125 A se contratan 76 kW y la demanda es de 88 (RIC N°01, 5.3); Interruptor: la curva B no es la más lenta (RIC N°01, 8.1).
5. Al resolverlo, cierra con esta idea: El transformador se elige justo sobre la corriente del interruptor: ni saturado ni dormido.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 17: La secadora de granos

**Qué practicas:** Cablear una medida semidirecta por su regleta.

**Lleva:** tres transformadores de corriente de igual relación, regleta de prueba con puentes para cortocircuitar, medidor trifásico para transformadores, cable THHN de 3,31 mm² (12 AWG) en cuatro colores, pinza amperimétrica.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 17 de empalmes: La secadora de granos. Su identificador es secadora-paillaco, en el tema 6, y ocurre en Paillaco.

Historia: 80 kW instalados y 70 de demanda. La fuerza pasa por los transformadores y el medidor recibe su muestra por la regleta.
Objetivo: Cablea la fuerza, los tres transformadores, la regleta y el medidor.

1. Datos: Potencia instalada declarada: 80 kW; Demanda: 70 kW; Cortocircuito en el punto: 8 kA; Uso: Industria o comercio.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 10 aparatos y 33 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Interruptor: con 63 A se contratan 38 kW y la demanda es de 70 (RIC N°01, 5.3); Interruptor: con 80 A se contratan 48 kW y la demanda es de 70 (RIC N°01, 5.3); Interruptor: con 90 A se contratan 55 kW y la demanda es de 70 (RIC N°01, 5.3); Interruptor: con 100 A se contratan 61 kW y la demanda es de 70 (RIC N°01, 5.3); Interruptor: 150 A son 91 kW, más que los 80 declarados (RIC N°01, 5.3 y anexo 1.3).
5. Al resolverlo, cierra con esta idea: P1 mira a la red y S1 entra al medidor. Cada fase va con su propia tensión.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 18: Paga un tercio

**Qué practicas:** Encontrar un transformador que resta.

**Lleva:** tres transformadores de corriente de igual relación, regleta de prueba con puentes para cortocircuitar, medidor trifásico para transformadores, cable THHN de 3,31 mm² (12 AWG) en cuatro colores, pinza amperimétrica.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 18 de empalmes: Paga un tercio. Su identificador es un-tercio-menos, en el tema 6, y ocurre en Futrono.

Historia: La cuenta del hotel bajó a un tercio después de cambiar el medidor. La gerencia está feliz, y la distribuidora no.
Objetivo: Encuentra los errores de la medida y de la caja.

1. Datos: Potencia instalada declarada: 100 kW; Demanda: 85 kW; Cortocircuito en el punto: 9 kA; Uso: Industria o comercio.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 10 aparatos y 33 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: La corriente de L2 llega al medidor al revés: registra 33 %; Transformadores de corriente: 400/5 es demasiado para 150 A; Falta unir el tornillo de la caja con la tierra de la barra de tierra.
5. Al resolverlo, cierra con esta idea: Un transformador al revés resta: de tres tercios queda uno.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 7: El recinto del edificio

#### Prompt 19: Un cuarto para diez medidores

**Qué practicas:** Elegir el recinto de un edificio y lo que lleva.

**Lleva:** plano de arquitectura con las cotas de piso, cajas individuales normalizadas, equipo autónomo de emergencia, luxómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 19 de empalmes: Un cuarto para diez medidores. Su identificador es recinto-valdivia, en el tema 7, y ocurre en Valdivia.

Historia: Edificio de 8 pisos. Este cuarto recibe los 10 departamentos de abajo. La inmobiliaria ofrece tres lugares, quiere meter ahí también los otros 6 y pide que sirva de bodega.
Objetivo: Elige el recinto, la forma de agrupar los empalmes y lo que lleva adentro.

1. Datos: Pisos del edificio: 8; Cajas necesarias: 10; Pared para las cajas: 3,2 m de ancho y 2,4 m de alto; Fondo del recinto: 1,6 m; Tamaño de cada caja: 25 cm de ancho, 45 de alto y 16 de fondo, con 5 cm entre ellas; Piso: No está más alto que el pasillo.
2. En este se decide: parte con todo por elegir.
3. Se define: recinto; forma de agruparlos; la puerta abre; luz de emergencia; sumidero en el piso; rejilla de ventilación; qué más hay adentro.
4. Rechaza, entre otras cosas: El recinto quedó en el segundo subterráneo (RIC N°01, 7.8.1); El recinto comparte el cuarto de basura (RIC N°01, 7.8.2); El edificio tiene 8 pisos, y se concentran hasta 6 (RIC N°01, 7.7); Hay 2 cajas y el edificio necesita 10 (RIC N°01, 5.6); Queda libre nada para ampliar, y se piden 0,51 m²: el 15 % de lo que ocupan las cajas (RIC N°01, 7.8.5 y anexo 1.4).
5. Al resolverlo, cierra con esta idea: Un recinto de empalmes solo guarda empalmes.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 20: Dieciocho cajas en una pared

**Qué practicas:** Ordenar 18 cajas entre 0,80 y 2,10 m, con su reserva.

**Lleva:** plano de arquitectura con las cotas de piso, cajas individuales normalizadas, equipo autónomo de emergencia, luxómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 20 de empalmes: Dieciocho cajas en una pared. Su identificador es dieciocho-cajas, en el tema 7, y ocurre en La Unión.

Historia: La pared mide 3,6 m y hay que poner 18 cajas de 25 x 45 cm. En tres filas ocuparían menos ancho.
Objetivo: Ubica las cajas: cuántas a lo ancho, cuántas filas, a qué altura y a qué distancia del muro.

1. Datos: Pisos del edificio: 6; Cajas necesarias: 18; Pared para las cajas: 3,6 m de ancho y 2,5 m de alto; Fondo del recinto: 1,5 m; Tamaño de cada caja: 25 cm de ancho, 45 de alto y 16 de fondo, con 5 cm entre ellas; Piso: No está más alto que el pasillo.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: cajas a lo ancho; filas de cajas; borde inferior de las cajas; distancia al muro del costado.
4. Rechaza, entre otras cosas: Hay 2 cajas y el edificio necesita 18 (RIC N°01, 5.6); Queda libre nada para ampliar, y se piden 0,51 m²: el 15 % de lo que ocupan las cajas (RIC N°01, 7.8.5 y anexo 1.4); Hay 9 cajas y el edificio necesita 18 (RIC N°01, 5.6); La fila de arriba termina a 2,85 m, y el máximo es 2,10 (RIC N°01, 7.8.4); La fila de abajo parte a 0,2 m del piso, y el mínimo es 0,80 (RIC N°01, 7.8.4).
5. Al resolverlo, cierra con esta idea: Entre 0,80 y 2,10 m caben dos filas, no tres. La reserva se calcula antes de comprar la puerta.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 21: El recinto que se inundó

**Qué practicas:** Encontrar por dónde entró el agua, y por qué no salió.

**Lleva:** plano de arquitectura con las cotas de piso, cajas individuales normalizadas, equipo autónomo de emergencia, luxómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 21 de empalmes: El recinto que se inundó. Su identificador es recinto-inundado, en el tema 7, y ocurre en Panguipulli.

Historia: Una cañería reventó en el pasillo y el agua llegó a los medidores. El edificio pasó dos días sin luz.
Objetivo: Encuentra los cinco errores del recinto.

1. Datos: Pisos del edificio: 4; Cajas necesarias: 12; Pared para las cajas: 3,4 m de ancho y 2,4 m de alto; Fondo del recinto: 1,5 m; Tamaño de cada caja: 25 cm de ancho, 45 de alto y 16 de fondo, con 5 cm entre ellas; Piso: No está más alto que el pasillo.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: cajas a lo ancho; filas de cajas; borde inferior de las cajas; distancia al muro del costado; la puerta abre; luz de emergencia; sumidero en el piso; rejilla de ventilación; qué más hay adentro.
4. Errores por encontrar: La fila de abajo parte a 0,5 m del piso, y el mínimo es 0,80; La puerta abre hacia adentro; La luz de emergencia dura 1 hora, y se piden 2; El piso no está más alto que el pasillo y no hay sumidero; Una cañería de agua cruza el recinto.
5. Al resolverlo, cierra con esta idea: El agua llegó por el pasillo, pero entró porque nadie dejó por dónde salir.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 8: La caja general

#### Prompt 22: Nueve departamentos

**Qué practicas:** Calcular la protección general con simultaneidad.

**Lleva:** caja general con barras de cobre, interruptor general de 3 polos, un interruptor de 1 polo por empalme, cubierta removible para las barras, rótulos con el número de cada departamento.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 22 de empalmes: Nueve departamentos. Su identificador es nueve-departamentos, en el tema 8, y ocurre en Valdivia.

Historia: Nueve empalmes de 6 kW que nunca se usan todos a la vez. La caja está cableada, sin protección general ni cubierta.
Objetivo: Elige la protección general, la cubierta de las barras y el espacio para ampliar.

1. Datos: Empalmes: 9; Potencia de cada uno: 6 kW; Factor de simultaneidad: 0,87.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 26 aparatos y 45 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Protección general: 9 empalmes de 6 kW, con factor 0,87, piden 77 A (RIC N°01, 7.12.2, y RIC N°03, tabla 3.2); Protección general: 125 A es más de lo que necesita el edificio (RIC N°01, 7.12.3); Barras: quedaron desnudas a la vista (Norma SAESA ECD-001, nota 19); Barras: la cubierta remachada no se puede sacar (Norma SAESA ECD-001, nota 19); Barras: se dejó 0 % para ampliar, y se pide 25 (Norma SAESA ECD-001, nota 29).
5. Al resolverlo, cierra con esta idea: La protección general sale de la demanda con su factor, no de sumar los nueve.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 23: Seis departamentos, tres fases

**Qué practicas:** Repartir seis empalmes entre tres fases.

**Lleva:** caja general con barras de cobre, interruptor general de 3 polos, un interruptor de 1 polo por empalme, cubierta removible para las barras, rótulos con el número de cada departamento.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 23 de empalmes: Seis departamentos, tres fases. Su identificador es seis-departamentos, en el tema 8, y ocurre en Río Bueno.

Historia: Seis empalmes de 6 kW, dos por fase. La acometida llega a la protección general y de ahí a las barras.
Objetivo: Cablea la alimentación, las barras y los seis empalmes con sus tres conductores.

1. Datos: Empalmes: 6; Potencia de cada uno: 6 kW; Factor de simultaneidad: 0,9.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 20 aparatos y 33 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Protección general: 6 empalmes de 6 kW, con factor 0,9, piden 53 A (RIC N°01, 7.12.2, y RIC N°03, tabla 3.2); Protección general: 100 A es más de lo que necesita el edificio (RIC N°01, 7.12.3); Protección general: 125 A es más de lo que necesita el edificio (RIC N°01, 7.12.3); Barras: quedaron desnudas a la vista (Norma SAESA ECD-001, nota 19); Barras: la cubierta remachada no se puede sacar (Norma SAESA ECD-001, nota 19).
5. Al resolverlo, cierra con esta idea: Fase por su protección, neutro y tierra directo de sus barras. Seis veces, sin apuro.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 24: Cortan uno y se apaga otro

**Qué practicas:** Encontrar una protección que corta al vecino.

**Lleva:** caja general con barras de cobre, interruptor general de 3 polos, un interruptor de 1 polo por empalme, cubierta removible para las barras, rótulos con el número de cada departamento.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 24 de empalmes: Cortan uno y se apaga otro. Su identificador es corta-el-vecino, en el tema 8, y ocurre en Panguipulli.

Historia: Bajaron la protección del 4 para cambiar un enchufe. Se apagó el 1, y el 4 seguía con tensión: el maestro alcanzó a soltar.
Objetivo: Encuentra los errores antes de que alguien vuelva a meter la mano.

1. Datos: Empalmes: 6; Potencia de cada uno: 6 kW; Factor de simultaneidad: 0,9.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 20 aparatos y 33 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: La protección 1 corta el empalme 4, y no el 1; La protección 4 corta el empalme 1, y no el 4; Barras: quedaron desnudas a la vista; Falta unir la tierra de la barra TP con la tierra del empalme 5.
5. Al resolverlo, cierra con esta idea: Un rótulo no prueba nada. Se baja, se mide y recién después se toca.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 9: La vertical y el día de conectar

#### Prompt 25: Catorce pisos

**Qué practicas:** Definir recintos, shaft, sellos y segunda disposición.

**Lleva:** sellos cortafuego RF 120, ductos y conductores sin halógenos, pasacables, rótulos para cada piso, certificado de la declaración inscrita.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 25 de empalmes: Catorce pisos. Su identificador es catorce-pisos, en el tema 9, y ocurre en Valdivia.

Historia: El edificio tiene 14 pisos. El arquitecto propone un solo shaft para todo: luz, agua y citófonos.
Objetivo: Define los recintos, el shaft, los sellos, la segunda disposición de ductos y el conductor.

1. Datos: Pisos del edificio: 14.
2. En este se decide: parte con todo por elegir.
3. Se define: recintos de empalmes; resistencia al fuego del shaft; paso entre pisos; segunda disposición de ductos; qué más va por el shaft; conductor de los alimentadores.
4. Rechaza, entre otras cosas: Con 14 pisos hacen falta 3 recintos, uno por cada 6 pisos o fracción (RIC N°01, 7.7); El shaft resiste el fuego 60 minutos, y se piden 120 (RIC N°01, 7.12.4); El paso entre pisos quedó abierto (RIC N°01, 7.12.4); El sello entre pisos es RF 60, y se pide RF 120 (RIC N°01, 7.12.4); Queda libre el 0 % del shaft, y se pide el 15 (RIC N°01, 7.12.4 y anexo 1.7).
5. Al resolverlo, cierra con esta idea: Un recinto por cada 6 pisos o fracción: 14 pisos son 3.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 26: Nueve pisos con lo justo

**Qué practicas:** Fijar reserva, pasillo, armario y accesos por piso.

**Lleva:** sellos cortafuego RF 120, ductos y conductores sin halógenos, pasacables, rótulos para cada piso, certificado de la declaración inscrita.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 26 de empalmes: Nueve pisos con lo justo. Su identificador es nueve-pisos, en el tema 9, y ocurre en Valdivia.

Historia: La obra va en el piso 9. Quedan por fijar las medidas del shaft y de los armarios de cada piso.
Objetivo: Fija los recintos, el espacio libre, el acceso, el pasillo y el armario.

1. Datos: Pisos del edificio: 9.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: recintos de empalmes; espacio libre en el shaft; puerta en todos los pisos, con los subterráneos; pasillo frente al armario; armario.
4. Rechaza, entre otras cosas: Con 9 pisos hacen falta 2 recintos, uno por cada 6 pisos o fracción (RIC N°01, 7.7); El shaft resiste el fuego 60 minutos, y se piden 120 (RIC N°01, 7.12.4); El paso entre pisos quedó abierto (RIC N°01, 7.12.4); El sello entre pisos es RF 60, y se pide RF 120 (RIC N°01, 7.12.4); Queda libre el 0 % del shaft, y se pide el 15 (RIC N°01, 7.12.4 y anexo 1.7).
5. Al resolverlo, cierra con esta idea: Quien revise este shaft en veinte años agradecerá la puerta de cada piso.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 27: El día de conectar

**Qué practicas:** Decidir si se conecta o no, y con qué motivo.

**Lleva:** sellos cortafuego RF 120, ductos y conductores sin halógenos, pasacables, rótulos para cada piso, certificado de la declaración inscrita.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_empalmes.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 27 de empalmes: El día de conectar. Su identificador es dia-de-conectar, en el tema 9, y ocurre en Máfil.

Historia: Hoy trabajas para la distribuidora. Tienes cinco solicitudes en la carpeta y un solo camión.
Objetivo: Visita los cinco lugares. Decide si conectas y, si no, por qué.

1. Casos: La casa de Rosa (RIC N°01, 5.2); El minimarket (RIC N°01, 5.2); La cabaña del lago (RIC N°01, 5.4.1); La bodega de papas (RIC N°01, 5.4.2 y 7.2); La ampliación de Iván (RIC N°01, 5.4.3).
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: la casa de Rosa; por qué; el minimarket; la cabaña del lago; la bodega de papas; la ampliación de Iván.
4. Rechaza, entre otras cosas: La casa de Rosa: se puede conectar y lo rechazaste (RIC N°01, 5.2); La casa de Rosa: la decisión es correcta, pero el motivo es otro (RIC N°01, 5.2); El minimarket: lo conectaste y no se podía (RIC N°01, 5.2); El minimarket: la decisión es correcta, pero el motivo es otro (RIC N°01, 5.2); La cabaña del lago: lo conectaste y no se podía (RIC N°01, 5.4.1).
5. Al resolverlo, cierra con esta idea: Negarse a conectar a tiempo es parte del oficio. Terminaste los 27 laboratorios.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

## Qué queda abierto

- Abrir un DXF de estos en AutoCAD y confirmar que las cotas y las capas se ven bien. Se auditan con `ezdxf`, pero nadie los ha abierto ahí.
- Los empalmes en media tensión (RIC N°01, 7.21, 8.3 y 8.4) y los subterráneos (7.20) están en la norma y no tienen laboratorio propio.
- Las normas constructivas son las de SAESA. Para otra zona hay que cambiar las tablas de `calculo-empalmes.js` por las de su distribuidora.
