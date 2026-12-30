# Hoja de ruta: laboratorios de tableros

Autor: Andres Barbudo Rodriguez - Snocomm

Veintisiete prompts para practicar el RIC N°02, desde elegir qué tableros hacen falta hasta el día de la entrega. Son nueve temas, y en cada uno el mismo camino: primero decides, después montas y al final encuentras la falla que dejó otro.

## Cómo usarla

1. Abre una conversación con el repositorio `electricidadaplicada`.
2. Copia un prompt completo y pégalo. No necesitas agregar nada.
3. Revisa el resultado en tu equipo y corrige lo que no se parezca a una obra de verdad.
4. Sigue con el próximo. La casilla de la tabla se marca al terminar cada uno.

Los 27 ya están construidos: la hoja sirve para rehacer uno, cambiar su caso o agregar otros con las mismas reglas. Para usarlos, abre [Laboratorios de tableros](https://electricidadaplicada.app/tableros).

## Avance

| Listo | Laboratorio | Qué practicas |
|---|---|---|
| | **Tema 1: Qué tableros hacen falta** | |
| [x] | 1. La escuela de tres pabellones | Decidir si hace falta un tablero general y uno auxiliar. |
| [x] | 2. El centro comercial | Repartir 118 circuitos y elegir la medida contra incendio. |
| [x] | 3. El molino del fondo | Encontrar un tablero que mezcla tensiones y pasa de 25 circuitos. |
| | **Tema 2: El lugar** | |
| [x] | 4. La sede vecinal | Elegir un lugar permitido y una altura que se alcance. |
| [x] | 5. La sala del frigorífico | Fijar el espacio de trabajo según lo que hay enfrente. |
| [x] | 6. La sala que era bodega | Encontrar lo que atrapa a alguien en una sala eléctrica. |
| | **Tema 3: La envolvente** | |
| [x] | 7. La sala que se lava con manguera | Elegir grado IP y material para una sala que se lava a presión. |
| [x] | 8. Lugar para mañana | Dejar 25 % de reserva y una bandeja a medio llenar. |
| [x] | 9. El tablero del camping | Encontrar por dónde le entra el agua a un gabinete. |
| | **Tema 4: Las barras** | |
| [x] | 10. Barras para 280 A | Elegir barra, orden y distancias en 380 V. |
| [x] | 11. Barras al aire | Separar barras tendidas al aire. |
| [x] | 12. El arco del astillero | Encontrar por qué saltó un arco en 660 V. |
| | **Tema 5: El tablero de la casa** | |
| [x] | 13. Elegir los aparatos | Elegir general, diferenciales y automáticos de una casa. |
| [x] | 14. Cablear la caja | Cablear dos diferenciales sin juntar sus neutros. |
| [x] | 15. Salta la luz al prender el horno | Encontrar neutros cruzados entre dos diferenciales. |
| | **Tema 6: Distribución por servicios** | |
| [x] | 16. La luz y las máquinas | Separar alumbrado y fuerza con un general cada uno. |
| [x] | 17. Dos servicios y tres pilotos | Cablear pilotos que avisen aunque el general esté abajo. |
| [x] | 18. El tablero que parecía muerto | Encontrar por qué un tablero parecía muerto y no lo estaba. |
| | **Tema 7: El tablero con medida** | |
| [x] | 19. La cervecería | Elegir la relación de los transformadores y proteger la medida. |
| [x] | 20. Ver las tres fases | Cablear una central con tensión y corriente por fase. |
| [x] | 21. La fase equivocada | Encontrar dos fases cruzadas en la central. |
| | **Tema 8: Maniobra y tableros especiales** | |
| [x] | 22. La posta y su generador | Elegir un conmutador que nunca junte las dos fuentes. |
| [x] | 23. El tablero de la obra | Cablear un tablero móvil con parada de emergencia. |
| [x] | 24. Cambiar un fusible con tensión | Encontrar un fusible que se cambia con tensión. |
| | **Tema 9: Rotular, probar y recibir** | |
| [x] | 25. Que se entienda en veinte años | Rotular para quien llegue en veinte años. |
| [x] | 26. Un minuto a 500 volts | Preparar el ensayo de aislación sin dañar nada. |
| [x] | 27. El día de la entrega | Decidir si cada tablero se recibe o se devuelve, y con qué motivo. |

## Reglas comunes

Valen para todos los prompts.

**Norma**
- Cada rechazo dice tres cosas: qué está mal, qué provoca y en qué punto está escrito. Sin las tres, no se agrega.
- Los puntos se citan leyendo el pliego vigente en el sitio de la SEC, nunca de memoria.
- Si el pliego remite a otro, se lee el otro y se cita su punto. Aquí son los RIC N°04, 08, 10 y 19.
- Lo que es criterio propio y no norma se rotula como criterio.

**Práctica**
- Una caja se juzga por cómo funciona: el diferencial abre si le cruzan los neutros, y la central muestra la corriente que le llega de verdad, aunque sea la de otra fase.
- En los de falla no se dice qué está mal: se dice qué provoca. La pista llega cuando se pide, y el segundo toque lo hace.
- No se cablea con tensión. Tocar un cable la corta.
- Todo se puede hacer con el dedo, con el mouse y desde el panel, sin depender del 3D.

**Construcción**
- Mismo patrón del sitio: motor puro con su prueba en Node, y página con HTML, JS y CSS. Sin framework.
- Las escenas van a escala, en metros. Una medida que se ve es la misma que se revisa.
- Cada laboratorio exporta sus láminas A1 en DXF, PDF y Excel: planos a escala, unilineal, conexiones y conexionado, según el RIC N°18.
- El avance se guarda aparte, en `ea-tableros`. Nunca toca `ea-proyecto` ni `ea-ejecucion`.
- Las historias y las personas son inventadas. Los lugares son de la Región de Los Ríos.

**Entrega**
- No se publica nada hasta que yo lo diga.
- Siguen pasando todas las pruebas del repositorio.

## Fuentes

- [Pliego RIC N°02, Tableros eléctricos](https://www.sec.cl/sitio-web/wp-content/uploads/2021/01/RIC-N02-Tableros-Electricos.pdf), Resolución Exenta 33.877 de 2020. También los RIC N°04, 08, 10, 18 y 19.
- Tablas del pliego: 2.1, espacio de trabajo; 2.2, distancias entre partes desnudas; 2.3, capacidad de las barras; y anexo 2.3, protocolo de pruebas.

Tres cosas del pliego que conviene saber:

- El 6.6.1 cita el punto 4.24.1 para la clasificación de los tableros. Está en el 4.25.1.
- La nota de la tabla 2.3 manda a la misma tabla 2.3 para la separación entre fases. Está en la 2.2.
- El 6.7.5 pide una botonera que corte todas las fuentes y, a la vez, cumplir el 6.3 del RIC N°08, que es el de los consumos de emergencia. Los laboratorios piden la botonera y recuerdan lo segundo.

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
| `calculo-ric02.js` | Seis escenas y seis cajas, con sus reglas, las tablas 2.2 y 2.3, y lo que abre o marca cada aparato |
| `laboratorios-ric02.js` | Los 27 casos, y la norma, los materiales y la lista de terreno de cada tema |
| `escenas-ric02.js` | Las escenas: planta, sala, gabinete, barras, entrega y recepción |
| `aparatos-ric02.js` | Los aparatos 3D de las cajas: peine, central de medida, conmutador, pilotos, parada de emergencia y otros |
| `laminas-ric02.js` | Los pasos de la guía, los planos, el unilineal de cada caja y el protocolo de pruebas |
| `tableros.html` · `tableros.js` | La página y su `TALLER` |
| `test_calculo_ric02.js` · `test_laminas_ric02.js` | Las pruebas |

- **Escalas:** la planta y las salas van a escala. El gabinete, las barras y el frente son detalles acotados, sin escala, como admite el RIC N°18, 6.3.12.
- **Diferenciales:** cada uno compara la fase que sale con el neutro que vuelve. Si un circuito vuelve por el otro, abren los dos y se apaga lo que cuelga de ellos.
- **Medida:** la corriente de cada canal es la del transformador que tiene conectado, no la del nombre que lleva.

## Los prompts

### Tema 1: Qué tableros hacen falta

#### Prompt 1: La escuela de tres pabellones

**Qué practicas:** Decidir si hace falta un tablero general y uno auxiliar.

**Lleva:** plano de planta con las distancias, cuadro de cargas con la cuenta de circuitos, huincha o distanciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 1 de tableros: La escuela de tres pabellones. Su identificador es escuela-mariquina, en el tema 1, y ocurre en Mariquina.

Historia: Cada pabellón tiene su tablero. El director pregunta por qué gastar en otro más, si «ya hay tres». A los dos del fondo llega un solo alimentador.
Objetivo: Decide si va un tablero general, cómo corta y cómo se derivan los pabellones del fondo.

1. Datos: Edificios con tablero: Pabellón A, Pabellón B, Pabellón C; Al tablero más lejano: 43,2 m desde el medidor; Alimentadores que salen: 2.
2. En este se decide: parte con todo por elegir.
3. Se define: tablero general; corte del tablero general; del alimentador hacia los pabellones del fondo.
4. Rechaza, entre otras cosas: Hay 3 tableros de distribución y ningún tablero general (RIC N°02, 6.5.1); El tablero general no tiene un corte para toda la instalación (RIC N°02, 6.5.3); El corte general deja el neutro conectado (RIC N°02, 6.5.3); El alimentador se derivó en una caja, sin protección (RIC N°02, 6.5.4 y 4.25.1.2).
5. Al resolverlo, cierra con esta idea: Con más de un tablero de distribución hace falta uno general: es el lugar desde donde se corta todo.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 2: El centro comercial

**Qué practicas:** Repartir 118 circuitos y elegir la medida contra incendio.

**Lleva:** plano de planta con las distancias, cuadro de cargas con la cuenta de circuitos, huincha o distanciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 2 de tableros: El centro comercial. Su identificador es centro-comercial, en el tema 1, y ocurre en Valdivia.

Historia: Son 118 circuitos en 7 pisos y 2.400 m² de tiendas, con generador que parte solo. El tablero general ya está: falta lo demás.
Objetivo: Fija las protecciones generales, la medida contra incendio y dónde va la botonera.

1. Datos: Edificios con tablero: Centro comercial, Bodegas; Al tablero más lejano: 47,4 m desde el medidor; Alimentadores que salen: 2; Circuitos: 118; Uso: Un centro comercial de 2.400 m²; Pisos: 7; Respaldo: Generador con transferencia automática.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: protecciones generales para 118 circuitos; contra incendio, en cada tablero; botonera que desconecta todo.
4. Rechaza, entre otras cosas: Hay 2 tableros de distribución y ningún tablero general (RIC N°02, 6.5.1); El tablero general no tiene un corte para toda la instalación (RIC N°02, 6.5.3); El corte general deja el neutro conectado (RIC N°02, 6.5.3); Con 1 protección general quedan 118 circuitos en cada una, y el máximo es 25 (RIC N°02, 6.6.1); En un centro comercial de 2.400 m² falta una medida contra incendio (RIC N°02, 6.6.4).
5. Al resolverlo, cierra con esta idea: 118 circuitos de a 25 son 5 protecciones generales. Y la botonera sirve donde llegan los bomberos.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 3: El molino del fondo

**Qué practicas:** Encontrar un tablero que mezcla tensiones y pasa de 25 circuitos.

**Lleva:** plano de planta con las distancias, cuadro de cargas con la cuenta de circuitos, huincha o distanciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 3 de tableros: El molino del fondo. Su identificador es molino-rio-bueno, en el tema 1, y ocurre en Río Bueno.

Historia: Una chispa en el molino, y el maestro tuvo que correr casi 50 m hasta el medidor para cortar. Hay un solo tablero, con 31 circuitos y un motor de 660 V que se agregó después.
Objetivo: Encuentra los tres errores del proyecto.

1. Datos: Edificios con tablero: Molino; Al tablero más lejano: 47,4 m desde el medidor; Alimentadores que salen: 1; Circuitos: 31; Otra tensión: Un alimentador de 660 V.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: tablero general; protecciones generales para 31 circuitos; el alimentador de 660 V.
4. Errores por encontrar: El único tablero está a 47,4 m del medidor, y sobre 30 hace falta uno general; Con 1 protección general quedan 31 circuitos en cada una, y el máximo es 25; El tablero de 380 V también lleva el alimentador de 660 V.
5. Al resolverlo, cierra con esta idea: Sobre 30 m hasta el medidor, el corte tiene que estar cerca de donde se necesita.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 2: El lugar

#### Prompt 4: La sede vecinal

**Qué practicas:** Elegir un lugar permitido y una altura que se alcance.

**Lleva:** huincha, luxómetro, letrero de acceso restringido, plano de la sala.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 4 de tableros: La sede vecinal. Su identificador es sede-paillaco, en el tema 2, y ocurre en Paillaco.

Historia: La sede se usa para bingos, velorios y la vacuna. Alguien propone el baño, «porque ahí no estorba».
Objetivo: Elige el lugar, la altura, qué queda delante y cómo se cierra.

1. Datos: Lugares posibles: en el pasillo de entrada; en el muro de la cocina, junto a la puerta; en el baño; dentro del clóset; Filas de aparatos en la caja: 3, cada 15 cm. La primera, a 12 cm del borde de abajo; Uso: Reunión de personas.
2. En este se decide: parte con todo por elegir.
3. Se define: lugar del tablero; altura de la caja; qué queda delante; cierre.
4. Rechaza, entre otras cosas: El tablero quedó en el baño (RIC N°10, 5.1.3.2); El tablero quedó dentro del clóset (RIC N°10, 5.1.3.2); Los aparatos de abajo quedan a 0,22 m del piso, y el mínimo es 0,45 (RIC N°02, 6.1.22); Los aparatos de arriba quedan a 2,42 m, y el máximo es 2 (RIC N°02, 6.1.22); Delante del tablero quedó el refrigerador (RIC N°02, 5.2 y 4.1.3).
5. Al resolverlo, cierra con esta idea: Donde se reúne gente, el tablero es fácil de encontrar y difícil de abrir.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 5: La sala del frigorífico

**Qué practicas:** Fijar el espacio de trabajo según lo que hay enfrente.

**Lleva:** huincha, luxómetro, letrero de acceso restringido, plano de la sala.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 5 de tableros: La sala del frigorífico. Su identificador es sala-electrica, en el tema 2, y ocurre en Valdivia.

Historia: La sala ya tiene sus muros, su puerta y su letrero. Frente al tablero, que se abre para medir, hay un muro de ladrillo.
Objetivo: Fija el espacio al frente, la altura libre y la iluminación.

1. Datos: Tablero: 2,4 m de ancho y 2 m de alto; Enfrente: Un muro de ladrillo.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: espacio libre al frente; altura libre sobre el espacio de trabajo; iluminación.
4. Rechaza, entre otras cosas: Al frente quedan 0,5 m, y se piden 1,2 (RIC N°02, tabla 2.1); La altura libre sobre el espacio de trabajo es de 0,2 m, y se pide 1 (RIC N°02, 5.4.5); Hay 100 lux, y se piden 500 (RIC N°02, 5.4.6); La puerta mide 0,70 x 2,00 m, y se piden 0,80 x 2,20 (RIC N°02, 5.4.4); La puerta abre hacia adentro (RIC N°02, 5.4.4).
5. Al resolverlo, cierra con esta idea: El ladrillo cuenta como muro puesto a tierra. Por eso son 1,20 m y no 0,90.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 6: La sala que era bodega

**Qué practicas:** Encontrar lo que atrapa a alguien en una sala eléctrica.

**Lleva:** huincha, luxómetro, letrero de acceso restringido, plano de la sala.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 6 de tableros: La sala que era bodega. Su identificador es sala-bodega, en el tema 2, y ocurre en Panguipulli.

Historia: El hotel tiene la sala eléctrica llena de cajas de archivo. El generador falló de noche, y el electricista se quedó encerrado un rato.
Objetivo: Encuentra los cinco errores de la sala.

1. Datos: Tablero: 2 m de ancho y 2 m de alto, con partes energizadas al frente; Enfrente: Otro tablero con partes energizadas.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: espacio libre al frente; altura libre sobre el espacio de trabajo; iluminación; puerta; luz de emergencia; muros de la sala; rejillas del tablero; qué más hay en la sala; letrero que prohíbe entrar a personal no calificado.
4. Errores por encontrar: Al frente quedan 1,1 m, y se piden 1,5; Hay 250 lux, y se piden 500; La puerta abre hacia adentro; Las rejillas del tablero quedaron contra el muro; La sala se usa de bodega.
5. Al resolverlo, cierra con esta idea: Una sala eléctrica se diseña para el día en que hay que salir corriendo.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 3: La envolvente

#### Prompt 7: La sala que se lava con manguera

**Qué practicas:** Elegir grado IP y material para una sala que se lava a presión.

**Lleva:** gabinete con su certificado IP e IK, tornillos imperdibles, prensaestopas, separadores de 10 mm, trenza de tierra para la puerta.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 7 de tableros: La sala que se lava con manguera. Su identificador es sala-de-lavado, en el tema 3, y ocurre en La Unión.

Historia: En la quesería lavan todo a presión, dos veces al día. El tablero queda en esa misma sala.
Objetivo: Elige el grado de protección, el material, la cubierta, el montaje y la tierra.

1. Datos: Ambiente: Lugar mojado; Circuitos: 10; Módulos en uso: 30; Módulos por riel: 18; Cables en la bandeja más cargada: 1.100 mm².
2. En este se decide: parte con todo por elegir.
3. Se define: grado de protección; material; cubierta interior; montaje de los aparatos; puente de tierra a la puerta y a la placa.
4. Rechaza, entre otras cosas: El gabinete es IP41, y para lugar mojado se pide IPX4 o más (RIC N°02, 6.1.21.5); El gabinete es de acero sin tratar (RIC N°02, 6.1.2 y 6.1.18); El plástico es corriente, de IK05 (RIC N°02, 6.1.19); No lleva cubierta interior (RIC N°02, 6.1.3 y 6.1.8); La cubierta va con tornillos comunes (RIC N°02, 6.1.10).
5. Al resolverlo, cierra con esta idea: IPX4 es el mínimo de la norma para un lugar mojado. Con manguera a presión conviene IP65.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 8: Lugar para mañana

**Qué practicas:** Dejar 25 % de reserva y una bandeja a medio llenar.

**Lleva:** gabinete con su certificado IP e IK, tornillos imperdibles, prensaestopas, separadores de 10 mm, trenza de tierra para la puerta.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 8 de tableros: Lugar para mañana. Su identificador es lugar-para-manana, en el tema 3, y ocurre en Los Lagos.

Historia: El taller usa hoy 52 módulos en 18 circuitos, y sus cables suman 2.100 mm² en la bandeja más cargada. El muro transpira en invierno.
Objetivo: Decide los rieles, la bandeja y la separación del muro.

1. Datos: Ambiente: Exterior bajo techo; Circuitos: 18; Módulos en uso: 52; Módulos por riel: 18; Cables en la bandeja más cargada: 2.100 mm².
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: separación del muro; rieles de 18 módulos; bandeja para el cableado.
4. Rechaza, entre otras cosas: El gabinete es IP41, y para exterior bajo techo se pide IP44 o más (RIC N°02, 6.1.21.3); El gabinete es de acero sin tratar (RIC N°02, 6.1.2 y 6.1.18); El plástico es corriente, de IK05 (RIC N°02, 6.1.19); No lleva cubierta interior (RIC N°02, 6.1.3 y 6.1.8); La cubierta va con tornillos comunes (RIC N°02, 6.1.10).
5. Al resolverlo, cierra con esta idea: 52 módulos más un 25 % son 65: el cuarto riel no sobra, es la reserva.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 9: El tablero del camping

**Qué practicas:** Encontrar por dónde le entra el agua a un gabinete.

**Lleva:** gabinete con su certificado IP e IK, tornillos imperdibles, prensaestopas, separadores de 10 mm, trenza de tierra para la puerta.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 9 de tableros: El tablero del camping. Su identificador es tablero-camping, en el tema 3, y ocurre en Lago Ranco.

Historia: Después de cada temporal salta el general. El tablero está en un poste, a pleno sol en verano y sin techo en invierno.
Objetivo: Encuentra los seis errores.

1. Datos: Ambiente: Intemperie; Circuitos: 6; Módulos en uso: 20; Módulos por riel: 12.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: grado de protección; material; cubierta interior; entrada de los cables; rieles de 12 módulos; montaje de los aparatos; puente de tierra a la puerta y a la placa.
4. Errores por encontrar: El gabinete es IP44, y para intemperie se pide IP54 o más; El plástico es corriente, de IK05; La cubierta va con tornillos comunes; Los cables entran por arriba; Caben 24 módulos y se piden 25: los 20 de hoy más un 25 %; La puerta y la placa no tienen puente de tierra.
5. Al resolverlo, cierra con esta idea: Ningún sello compensa un cable que entra por arriba.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 4: Las barras

#### Prompt 10: Barras para 280 A

**Qué practicas:** Elegir barra, orden y distancias en 380 V.

**Lleva:** barras de cobre con su certificado, aisladores de resina, pie de metro, torquímetro, acrílico con el símbolo de riesgo eléctrico.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 10 de tableros: Barras para 280 A. Su identificador es barras-lanco, en el tema 4, y ocurre en Lanco.

Historia: El tablero del aserradero es de 280 A en 380 V. Las barras van sobre una placa aislante, ya separadas.
Objetivo: Elige el orden de los colores, la barra, su terminación, los soportes y la barrera.

1. Datos: Corriente del tablero: 280 A; Tensión: 380 V; Montaje: Sobre una placa aislante; Disposición: Horizontal.
2. En este se decide: parte con todo por elegir.
3. Se define: colores, de arriba hacia abajo; barra de cobre; terminación; soportes; protección contra el contacto.
4. Rechaza, entre otras cosas: Las barras no siguen el orden azul, negro y rojo (RIC N°02, 6.2.9); La barra de 15 x 3 mm pintada lleva 185 A, y el tablero es de 280 (RIC N°02, tabla 2.3); La barra de 20 x 2 mm pintada lleva 205 A, y el tablero es de 280 (RIC N°02, tabla 2.3); La barra de 20 x 3 mm pintada lleva 245 A, y el tablero es de 280 (RIC N°02, tabla 2.3); La barra de 25 x 3 mm desnuda lleva 270 A, y el tablero es de 280 (RIC N°02, tabla 2.3).
5. Al resolverlo, cierra con esta idea: La de 25 x 3 lleva 300 A pintada y 270 desnuda. La pintura no es adorno: bota mejor el calor.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 11: Barras al aire

**Qué practicas:** Separar barras tendidas al aire.

**Lleva:** barras de cobre con su certificado, aisladores de resina, pie de metro, torquímetro, acrílico con el símbolo de riesgo eléctrico.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 11 de tableros: Barras al aire. Su identificador es barras-al-aire, en el tema 4, y ocurre en La Unión.

Historia: El tablero de la planta de leche es de 400 A en 380 V. Las barras desnudas cuelgan de aisladores, sin nada detrás.
Objetivo: Elige la barra y fija las dos distancias.

1. Datos: Corriente del tablero: 400 A; Tensión: 380 V; Montaje: Tendidas al aire; Disposición: Vertical.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: barra de cobre; separación entre fases; separación al gabinete.
4. Rechaza, entre otras cosas: Las barras no siguen el orden azul, negro y rojo (RIC N°02, 6.2.9); La barra de 25 x 5 mm desnuda lleva 350 A, y el tablero es de 400 (RIC N°02, tabla 2.3); Entre fases hay 10 mm, y a 380 V tendidas al aire se piden 35 (RIC N°02, tabla 2.2); Al gabinete hay 5 mm, y se piden 15 (RIC N°02, tabla 2.2); Las barras se apoyan en un ángulo metálico (RIC N°02, 6.2.7).
5. Al resolverlo, cierra con esta idea: Sobre una placa bastaban 20 mm entre fases. Al aire son 35, porque la barra se mueve.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 12: El arco del astillero

**Qué practicas:** Encontrar por qué saltó un arco en 660 V.

**Lleva:** barras de cobre con su certificado, aisladores de resina, pie de metro, torquímetro, acrílico con el símbolo de riesgo eléctrico.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 12 de tableros: El arco del astillero. Su identificador es barras-corral, en el tema 4, y ocurre en Corral.

Historia: Un arco dejó negro el tablero de 660 V de la maestranza. Lo repusieron con las barras y las medidas de otro, que era de 380.
Objetivo: Encuentra los cuatro errores.

1. Datos: Corriente del tablero: 500 A; Tensión: 660 V; Montaje: Tendidas al aire; Disposición: Horizontal.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: colores, de arriba hacia abajo; barra de cobre; terminación; separación entre fases; separación al gabinete; soportes; protección contra el contacto.
4. Errores por encontrar: Las barras no siguen el orden azul, negro y rojo; La barra de 40 x 3 mm pintada lleva 460 A, y el tablero es de 500; Entre fases hay 35 mm, y a 660 V tendidas al aire se piden 50; Las barras solo se protegen con la cubierta del tablero.
5. Al resolverlo, cierra con esta idea: Las distancias son de la tensión, no del tablero que había antes.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 5: El tablero de la casa

#### Prompt 13: Elegir los aparatos

**Qué practicas:** Elegir general, diferenciales y automáticos de una casa.

**Lleva:** caja con puerta y cubierta, general de 2 polos, diferenciales de 30 mA, peine con sus tapas, barras de fase, neutro y tierra.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 13 de tableros: Elegir los aparatos. Su identificador es tablero-los-lagos, en el tema 5, y ocurre en Los Lagos.

Historia: Una casa con 6 A en luces, 12 en enchufes y 17 en la cocina. En total toma 28 A. El tablero ya está cableado.
Objetivo: Elige el general, los diferenciales, el peine y los tres automáticos.

1. Datos: Corriente de la casa: 28 A; Alimentador: 8 AWG THHN; Luces: 6 A, en 14 AWG THHN; Enchufes: 12 A, en 12 AWG THHN; Cocina: 17 A, en 10 AWG THHN.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 16 aparatos y 24 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: General: 16 A no alcanzan para 28 (RIC N°10, 5.1.4.1); General: 25 A no alcanzan para 28 (RIC N°10, 5.1.4.1); General: 50 A es más de lo que soporta su alimentador, 49 A (RIC N°02, 6.2.2); General: 63 A es más de lo que soporta su alimentador, 49 A (RIC N°02, 6.2.2); General: corta solo la fase (RIC N°10, 5.1.3.3, y RIC N°02, 6.6.2).
5. Al resolverlo, cierra con esta idea: El diferencial cuida a las personas, y el automático al cable. Ninguno hace el trabajo del otro.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 14: Cablear la caja

**Qué practicas:** Cablear dos diferenciales sin juntar sus neutros.

**Lleva:** caja con puerta y cubierta, general de 2 polos, diferenciales de 30 mA, peine con sus tapas, barras de fase, neutro y tierra.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 14 de tableros: Cablear la caja. Su identificador es tablero-mafil, en el tema 5, y ocurre en Máfil.

Historia: La casa tiene 5 A en luces, 10 en enchufes y 14 en la cocina. Está todo elegido: faltan los cables.
Objetivo: Une el general, las barras, los diferenciales, el peine, los circuitos y las tierras.

1. Datos: Corriente de la casa: 24 A; Alimentador: 8 AWG THHN; Luces: 5 A, en 14 AWG THHN; Enchufes: 10 A, en 12 AWG THHN; Cocina: 14 A, en 10 AWG THHN.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 16 aparatos y 24 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: General: 16 A no alcanzan para 24 (RIC N°10, 5.1.4.1); General: 50 A es más de lo que soporta su alimentador, 49 A (RIC N°02, 6.2.2); General: 63 A es más de lo que soporta su alimentador, 49 A (RIC N°02, 6.2.2); General: corta solo la fase (RIC N°10, 5.1.3.3, y RIC N°02, 6.6.2); Diferencial 1: es de 16 A. Arriba hay un general de 25, y sus automáticos suman 26 (RIC N°02, 6.2.6).
5. Al resolverlo, cierra con esta idea: Dos diferenciales, dos neutros. Si se juntan, los dos abren.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 15: Salta la luz al prender el horno

**Qué practicas:** Encontrar neutros cruzados entre dos diferenciales.

**Lleva:** caja con puerta y cubierta, general de 2 polos, diferenciales de 30 mA, peine con sus tapas, barras de fase, neutro y tierra.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 15 de tableros: Salta la luz al prender el horno. Su identificador es salta-la-luz, en el tema 5, y ocurre en Futrono.

Historia: Prenden una luz y se cortan los enchufes. Un maestro propuso «sacar el diferencial, que está malo». La dueña no lo dejó.
Objetivo: Encuentra los errores del tablero.

1. Datos: Corriente de la casa: 28 A; Alimentador: 8 AWG THHN; Luces: 6 A, en 14 AWG THHN; Enchufes: 12 A, en 12 AWG THHN; Cocina: 17 A, en 10 AWG THHN.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 16 aparatos y 24 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: Luces y Cocina: toma el neutro del otro diferencial; El automático 2 está alimentado por los bornes de abajo; Diferencial 1: 300 mA no protegen a una persona.
5. Al resolverlo, cierra con esta idea: El diferencial no estaba malo: avisaba. Los neutros estaban cruzados.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 6: Distribución por servicios

#### Prompt 16: La luz y las máquinas

**Qué practicas:** Separar alumbrado y fuerza con un general cada uno.

**Lleva:** interruptores de 4 polos, juego de barras, tres pilotos y su protección, rótulos por sección, secuencímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 16 de tableros: La luz y las máquinas. Su identificador es taller-mariquina, en el tema 6, y ocurre en Mariquina.

Historia: La mueblería toma 58 A: 21 en alumbrado y 34 en máquinas, con más de cuatro circuitos en cada servicio. El tablero está cableado.
Objetivo: Elige el general, el de cada servicio, la protección de los pilotos y el orden del gabinete.

1. Datos: Corriente: 58 A; Alumbrado: 21 A, 6 circuitos; Fuerza: 34 A, 5 circuitos; Conductor: 25 mm² RV-K.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 11 aparatos y 35 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: General: 40 A no alcanzan para 58 (RIC N°10, 5.1.4.1); General: 100 A es más de lo que soporta su alimentador, 95 A (RIC N°02, 6.2.2); Protección de los pilotos: es de 16 A, y el máximo es 10 (RIC N°02, 6.2.15); Protección de los pilotos: es de 25 A, y el máximo es 10 (RIC N°02, 6.2.15); General de alumbrado: 16 A no alcanzan para 21 (RIC N°10, 5.1.4.1).
5. Al resolverlo, cierra con esta idea: Un general por servicio: se repara una máquina con la luz encendida.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 17: Dos servicios y tres pilotos

**Qué practicas:** Cablear pilotos que avisen aunque el general esté abajo.

**Lleva:** interruptores de 4 polos, juego de barras, tres pilotos y su protección, rótulos por sección, secuencímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 17 de tableros: Dos servicios y tres pilotos. Su identificador es molino-paillaco, en el tema 6, y ocurre en Paillaco.

Historia: La planta de alimento toma 74 A: 15 en alumbrado y 52 en fuerza. Los pilotos tienen que avisar aunque el general esté abajo.
Objetivo: Cablea la llegada, los pilotos, las barras y los dos servicios.

1. Datos: Corriente: 74 A; Alumbrado: 15 A, 4 circuitos; Fuerza: 52 A, 6 circuitos; Conductor: 35 mm² RV-K.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 11 aparatos y 35 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: General: 40 A no alcanzan para 74 (RIC N°10, 5.1.4.1); General: 63 A no alcanzan para 74 (RIC N°10, 5.1.4.1); Protección de los pilotos: es de 16 A, y el máximo es 10 (RIC N°02, 6.2.15); Protección de los pilotos: es de 25 A, y el máximo es 10 (RIC N°02, 6.2.15); General de fuerza: 16 A no alcanzan para 52 (RIC N°10, 5.1.4.1).
5. Al resolverlo, cierra con esta idea: Los pilotos se toman antes del general: muestran si llega energía, no si está conectada.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 18: El tablero que parecía muerto

**Qué practicas:** Encontrar por qué un tablero parecía muerto y no lo estaba.

**Lleva:** interruptores de 4 polos, juego de barras, tres pilotos y su protección, rótulos por sección, secuencímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 18 de tableros: El tablero que parecía muerto. Su identificador es tablero-muerto, en el tema 6, y ocurre en Río Bueno.

Historia: Bajaron el general, los pilotos se apagaron y el ayudante tocó la llegada. Salió con un susto. Además, al cortar la fuerza todavía quedaba «algo» en el neutro.
Objetivo: Encuentra los errores antes de que se repita.

1. Datos: Corriente: 58 A; Alumbrado: 21 A, 5 circuitos; Fuerza: 34 A, 5 circuitos; Conductor: 25 mm² RV-K.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 11 aparatos y 35 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: Con el general abajo se apagan los pilotos; El general de fuerza no corta el neutro; Gabinete: los circuitos de fuerza y alumbrado están mezclados.
5. Al resolverlo, cierra con esta idea: Un piloto apagado no prueba que no haya tensión. Se mide, siempre.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 7: El tablero con medida

#### Prompt 19: La cervecería

**Qué practicas:** Elegir la relación de los transformadores y proteger la medida.

**Lleva:** central de medida o voltímetro y amperímetros, tres transformadores de corriente iguales, protección de 10 A, pinza amperimétrica, cable THHN de 3,31 mm² en cuatro colores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 19 de tableros: La cervecería. Su identificador es cerveceria-valdivia, en el tema 7, y ocurre en Valdivia.

Historia: El tablero toma 142 A, y en ese punto hay 9 kA de cortocircuito. Sobre 100 A tiene que mostrar tensión y corriente en cada fase.
Objetivo: Elige el general, los transformadores de corriente y la protección de la medida.

1. Datos: Corriente: 142 A; Cortocircuito en el punto: 9 kA.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 12 aparatos y 35 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: General: 80 A no alcanzan para 142 (RIC N°10, 5.1.4.1); General: 100 A no alcanzan para 142 (RIC N°10, 5.1.4.1); General: 125 A no alcanzan para 142 (RIC N°10, 5.1.4.1); General: 250 A es más de lo que soporta su alimentador, 200 A (RIC N°02, 6.2.2); General: 320 A es más de lo que soporta su alimentador, 200 A (RIC N°02, 6.2.2).
5. Al resolverlo, cierra con esta idea: La protección de la medida es chica en corriente y grande en poder de corte: está en el mismo punto del tablero.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 20: Ver las tres fases

**Qué practicas:** Cablear una central con tensión y corriente por fase.

**Lleva:** central de medida o voltímetro y amperímetros, tres transformadores de corriente iguales, protección de 10 A, pinza amperimétrica, cable THHN de 3,31 mm² en cuatro colores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 20 de tableros: Ver las tres fases. Su identificador es planta-la-union, en el tema 7, y ocurre en La Unión.

Historia: La planta toma 112 A. La fuerza pasa por los transformadores, y la central muestra lo que mide cada uno.
Objetivo: Cablea la fuerza, la medida, los pilotos y las tierras.

1. Datos: Corriente: 112 A; Cortocircuito en el punto: 8 kA.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 12 aparatos y 35 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: General: 80 A no alcanzan para 112 (RIC N°10, 5.1.4.1); General: 100 A no alcanzan para 112 (RIC N°10, 5.1.4.1); General: 200 A es más de lo que soporta su alimentador, 160 A (RIC N°02, 6.2.2); General: 250 A es más de lo que soporta su alimentador, 160 A (RIC N°02, 6.2.2); General: corta 4,5 kA, y en ese punto hay 8 (RIC N°02, 4.20 y 6.2.15).
5. Al resolverlo, cierra con esta idea: Cada fase con su tensión y su corriente. La central solo sabe lo que le conectan.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 21: La fase equivocada

**Qué practicas:** Encontrar dos fases cruzadas en la central.

**Lleva:** central de medida o voltímetro y amperímetros, tres transformadores de corriente iguales, protección de 10 A, pinza amperimétrica, cable THHN de 3,31 mm² en cuatro colores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 21 de tableros: La fase equivocada. Su identificador es fase-equivocada, en el tema 7, y ocurre en Lanco.

Historia: La central mostraba la fase 1 sobrecargada. Pasaron máquinas a la fase 3, y se quemó el terminal de la 3.
Objetivo: Encuentra los errores de la medida y del tablero.

1. Datos: Corriente: 142 A; Cortocircuito en el punto: 9 kA.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 12 aparatos y 35 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: En L1 y L3 la central muestra la corriente de otra fase; Protección de la medida: es de 32 A, y el máximo es 10; Falta unir la tierra de la barra de tierra con el tornillo del gabinete.
5. Al resolverlo, cierra con esta idea: Un instrumento mal conectado es peor que ninguno: da confianza.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 8: Maniobra y tableros especiales

#### Prompt 22: La posta y su generador

**Qué practicas:** Elegir un conmutador que nunca junte las dos fuentes.

**Lleva:** conmutador de 4 polos con enclavamiento, pulsador de emergencia que se traba, cordón H07RN-F y prensaestopas, portafusibles de 500 V, candado y tarjeta de bloqueo.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 22 de tableros: La posta y su generador. Su identificador es posta-futrono, en el tema 8, y ocurre en Futrono.

Historia: La posta guarda vacunas y atiende partos. El generador de 70 A está listo, y en el patio alguien propone «dos automáticos y un letrero».
Objetivo: Elige el conmutador, el general, los pilotos y sus protecciones.

1. Datos: Corriente: 70 A; Cortocircuito en el punto: 8 kA; Conductor: 35 mm² RV-K.
2. En este se decide: parte con todo por elegir y la caja ya cableada.
3. La caja tiene 11 aparatos y 34 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Conmutador: un letrero no impide que se junten las dos fuentes (RIC N°02, 4.25.1.9); Conmutador: un programa no asegura que se junten las dos fuentes (RIC N°02, 4.25.1.9); Conmutador: su operación es solo automática (RIC N°02, 6.7.4); Conmutador: su operación es solo manual (RIC N°02, 6.7.4); Conmutador: los contactores no vienen probados como conjunto (RIC N°02, 6.7.4).
5. Al resolverlo, cierra con esta idea: Las dos fuentes no se juntan nunca. No depende de que alguien se acuerde.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 23: El tablero de la obra

**Qué practicas:** Cablear un tablero móvil con parada de emergencia.

**Lleva:** conmutador de 4 polos con enclavamiento, pulsador de emergencia que se traba, cordón H07RN-F y prensaestopas, portafusibles de 500 V, candado y tarjeta de bloqueo.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 23 de tableros: El tablero de la obra. Su identificador es tablero-movil, en el tema 8, y ocurre en Corral.

Historia: Un tablero móvil para dos herramientas en el muelle. Al golpear la parada tiene que quedar todo muerto, también el neutro.
Objetivo: Cablea la fuerza, el mando con su parada de emergencia, los enchufes y las tierras.

1. Datos: Alimentación: Monofásica, 220 V; Salidas: Dos enchufes.
2. En este se monta: parte con todo elegido y sin ningún cable.
3. La caja tiene 13 aparatos y 21 conexiones, con los colores del RIC N°04, 5.32.
4. Rechaza, entre otras cosas: Cordón: el plano no trae tierra ni aguanta la obra (RIC N°02, 6.7.2); Cordón: el THHN no es flexible ni lleva cubierta (RIC N°02, 6.7.2); Cordón: solo lo sujeta un nudo (RIC N°02, 6.7.2); Caja: IP44 no alcanza para un tablero móvil (RIC N°02, 6.7.3); Caja: IP54 e IK05 no alcanza para un tablero móvil (RIC N°02, 6.7.3).
5. Al resolverlo, cierra con esta idea: La parada corta la bobina, y la bobina suelta los dos polos. Si falta la luz, también se suelta.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 24: Cambiar un fusible con tensión

**Qué practicas:** Encontrar un fusible que se cambia con tensión.

**Lleva:** conmutador de 4 polos con enclavamiento, pulsador de emergencia que se traba, cordón H07RN-F y prensaestopas, portafusibles de 500 V, candado y tarjeta de bloqueo.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 24 de tableros: Cambiar un fusible con tensión. Su identificador es fusibles-panguipulli, en el tema 8, y ocurre en Panguipulli.

Historia: El ayudante abrió el seccionador, sacó un fusible y le dio la corriente. El tablero lo había armado su abuelo.
Objetivo: Encuentra los errores del tablero.

1. Datos: Corriente: 52 A; Conductor: 25 mm² RV-K.
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. La caja tiene 7 aparatos y 16 conexiones, con los colores del RIC N°04, 5.32.
4. Errores por encontrar: La alimentación llega primero a los fusibles y no al seccionador; El disyuntor está alimentado por los bornes de abajo; Fusibles: son de 250 V en un sistema de 380.
5. Al resolverlo, cierra con esta idea: Maniobra, fusible, disyuntor. En ese orden, abrir uno deja muerto al siguiente.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

### Tema 9: Rotular, probar y recibir

#### Prompt 25: Que se entienda en veinte años

**Qué practicas:** Rotular para quien llegue en veinte años.

**Lleva:** megóhmetro de 500 V, torquímetro con sus valores, rotuladora o placas grabadas, copia del unilineal actualizado, lista del anexo 2.3.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 25 de tableros: Que se entienda en veinte años. Su identificador es placa-los-lagos, en el tema 9, y ocurre en Los Lagos.

Historia: El tablero de la escuela quedó impecable por dentro. Afuera dice «TDA» con plumón, y el plano está en la camioneta.
Objetivo: Elige qué va en la placa, cómo se escribe y qué documentos quedan en el tablero.

1. Datos: Corriente del tablero: 160 A.
2. En este se decide: parte con todo por elegir.
3. Se define: placa del tablero; cómo se escribe; cuadro de circuitos; diagrama unilineal; rótulo de cada automático; sección del alimentador marcada en la llegada; abierto y cerrado marcados en el seccionador.
4. Rechaza, entre otras cosas: La placa trae solo la marca (RIC N°02, 5.3.5); A la placa le faltan el nombre, las fases y quién lo instaló (RIC N°02, 5.3.5); Los rótulos son de papel (RIC N°02, 5.3.1 a 5.3.3); Los rótulos son de plumón (RIC N°02, 5.3.1 a 5.3.3); No hay cuadro de circuitos (RIC N°02, 5.3.6.1).
5. Al resolverlo, cierra con esta idea: El tablero se explica solo, o no está terminado.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 26: Un minuto a 500 volts

**Qué practicas:** Preparar el ensayo de aislación sin dañar nada.

**Lleva:** megóhmetro de 500 V, torquímetro con sus valores, rotuladora o placas grabadas, copia del unilineal actualizado, lista del anexo 2.3.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 26 de tableros: Un minuto a 500 volts. Su identificador es ensayo-valdivia, en el tema 9, y ocurre en Valdivia.

Historia: Es un tablero de 400 A en 380 V, con pilotos LED y una central de medida. Antes de energizar se mide la aislación.
Objetivo: Prepara el ensayo: qué se desconecta, a qué tensión, cuánto dura y qué valor aceptas.

1. Datos: Corriente del tablero: 400 A; Tensión: 380 V.
2. En este se monta: faltan las medidas que se fijan en la escena.
3. Se define: aparatos electrónicos, antes de medir; neutro y tierra, al medir; tensión de ensayo; tiempo de cada medición; aislación mínima que se acepta.
4. Rechaza, entre otras cosas: El tablero se energizó sin probarlo (RIC N°02, 6.10.2); Se midió con los aparatos electrónicos conectados (RIC N°19, 7.3.5); Se midió con el neutro unido a la tierra (RIC N°19, 7.3.6, nota 1); El ensayo fue a 250 V, y para 380 V corresponde a 500 (RIC N°19, tabla 19.1); El ensayo fue a 1.000 V, y para 380 V corresponde a 500 (RIC N°19, tabla 19.1).
5. Al resolverlo, cierra con esta idea: Medio megaohm es el mínimo. Un tablero nuevo marca cientos: si da justo, hay algo húmedo.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

#### Prompt 27: El día de la entrega

**Qué practicas:** Decidir si cada tablero se recibe o se devuelve, y con qué motivo.

**Lleva:** megóhmetro de 500 V, torquímetro con sus valores, rotuladora o placas grabadas, copia del unilineal actualizado, lista del anexo 2.3.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_tableros.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el laboratorio 27 de tableros: El día de la entrega. Su identificador es dia-de-entrega, en el tema 9, y ocurre en Valdivia.

Historia: Hoy eres quien recibe. Llegaron cinco tableros del taller, y el camión espera para llevarse los que devuelvas.
Objetivo: Revisa los cinco. Decide si lo recibes y, si no, por qué.

1. Casos: El de la panadería (RIC N°02, anexo 2.3); El del gimnasio (RIC N°19, tabla 19.1); El de la bomba (RIC N°02, 6.1.15 y 6.4.2); El del supermercado (RIC N°02, 6.2.3); El de la escuela (RIC N°02, 6.1.16.3).
2. En este se encuentra la falla: parte con errores puestos a propósito y no se dice cuáles.
3. Se define: el de la panadería; por qué; el del gimnasio; el de la bomba; el del supermercado; el de la escuela.
4. Rechaza, entre otras cosas: El de la panadería: cumple y lo devolviste (RIC N°02, anexo 2.3); El de la panadería: la decisión es correcta, pero el motivo es otro (RIC N°02, anexo 2.3); El del gimnasio: lo recibiste y no cumplía (RIC N°19, tabla 19.1); El del gimnasio: la decisión es correcta, pero el motivo es otro (RIC N°19, tabla 19.1); El de la bomba: lo recibiste y no cumplía (RIC N°02, 6.1.15 y 6.4.2).
5. Al resolverlo, cierra con esta idea: Recibir es firmar que lo revisaste. Terminaste los 27 laboratorios de tableros.

Queda terminado cuando: la respuesta no deja observaciones, siguiendo solo las pistas se llega al final, cada rechazo cita su punto, y las láminas A1 salen sin errores de auditoría.
```

## Qué queda abierto

- Abrir un DXF de estos en AutoCAD y confirmar que las cotas y las capas se ven bien. Se auditan con `ezdxf`, pero nadie los ha abierto ahí.
- Los centros de control de motores (6.9) y los centros de distribución de cargas (6.8) están en la norma y no tienen laboratorio propio.
- El tablero de más de 1.500 A se prueba según la IEC 61439, que no está transcrita aquí.
