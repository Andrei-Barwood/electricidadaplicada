Todo el sitio en una app para Android 8 o superior: simuladores, pasos de proyecto, plantillas y componentes en 3D. Funciona sin conexión y no pide ningún permiso.

### Cambios en 1.3.0

**Buscar actualización.** En la portada está la versión que tienes y un botón para ver si hay otra. Abre el sitio en el navegador, te dice cuál es la última y la descarga: se instala encima y conserva tus datos. La app sigue sin pedir permiso de internet, y si pasan meses sin actualizarla te lo recuerda.

### Cambios en 1.2.1

**Tus datos, a la vista.** Después de cada actualización la app compara lo que tenías guardado con lo que hay, y te avisa si algo falta. La primera vez solo toma nota.

### Cambios en 1.2.0

**Subestaciones en 3D.** El simulador ahora es un patio: el unifilar acostado en el suelo, con barras, interruptores, seccionadores, transformadores, fuentes y alimentadores en sus tres fases. El plano 2D queda a un botón.

- Se arma y se maniobra con el dedo, sobre las mismas 18 topologías.
- Si un enclavamiento bloquea una maniobra, se marca el interruptor que hay que abrir primero. Con los enclavamientos desactivados se ve por qué existen: el seccionador que abre con carga dibuja su arco.
- Al simular una falla, se apaga lo que pierde tensión y cada carga avisa que quedó sin servicio. «Equipos críticos» muestra cuáles la provocan si fallan solos.
- Los paneles de equipos y de datos se abren encima del patio, así queda toda la pantalla para trabajar.
- Las medidas son ilustrativas: no es un plano de disposición.

**Proyectos completos en A1.** Cada ejercicio terminado se exporta en DXF para AutoCAD y otros CAD, en PDF y en Excel, con el formato del RIC N°18.

- Todo trae su diagrama unilineal, aparte del diagrama de conexiones: Hogar, Industrial, Solar, Eólico, Hospital, Subestaciones y las 48 obras de Ejecución, con sus salas médicas, partidores y transferencias.
- La tabla de conexionado compara lo cableado con el plano y dice qué coincide, qué falta y qué sobra. También se baja a medio cablear.
- Las 18 subestaciones salen con planta, cortes, fundaciones y malla de tierra a escala, con sus cotas y bloques, y el trifilar.
- Ejecución agrega los cuadros de cargas y de alimentadores.

**Correcciones**

- En nueve topologías de subestaciones había equipos con la tensión equivocada, y su inversión salía más alta de lo que corresponde.
- El análisis N-1 ya no se recalcula con una falla puesta, y un equipo de reserva vuelve a quedar abierto al reponerla.
- Agregar un equipo a una topología ya no falla por un identificador repetido.
- Las prácticas 11 y 12 de PLC traen su paro de emergencia en la entrada I2. Antes faltaba, y la «Solución» no las completaba.
- En Industrial, la «Solución» de las dos estaciones de mando, del estrella-triángulo y de las dos bombas dejaba motores o botoneras sin conectar. El estrella-triángulo tiene ahora su temporizador y su parada.

### Instalar

1. Descarga `Electricidad-Aplicada.apk` en el teléfono y ábrelo.
2. Android pide permiso para instalar desde el navegador: acéptalo y vuelve atrás.
3. Si Play Protect avisa que no conoce la app, elige instalar de todas formas.

Si ya tienes la versión de Releases, se instala encima y conserva tus datos.

Para ponerla en la barra de abajo, mantén apretado su ícono en el cajón de aplicaciones y arrástralo.

### Tus datos

Quedan solo en la app. Para pasar un proyecto a otro equipo, usa «Guardar proyecto» y «Abrir»; para la práctica, el respaldo de «Mi avance». Al desinstalar la app se borran.

Material de apoyo académico. Autor: Andres Barbudo Rodriguez - Snocomm
