Todo el sitio en un solo ejecutable de Swift, sin conexión y sin instalar nada más: simuladores, pasos de proyecto, plantillas y componentes en 3D. Para macOS 12 o superior, Apple Silicon e Intel.

### Cambios en 1.9.0

**Las subestaciones se montan pieza por pieza.** El simulador abre en modo guiado: el patio parte vacío y cada una de las 18 topologías se arma en orden de obra, de la malla de tierra a la puesta en servicio.

- Cada paso dice dónde va la pieza, para qué sirve y, si corresponde, qué pasa si falta y qué punto de los pliegos de la SEC la pide. La pones con el botón, con un clic en el patio o con Enter. Un paño repetido se completa de una vez.
- «Probar sin él» deja la pieza fuera y muestra qué provoca: una falla que tiene que despejar otro interruptor más atrás, o un borne que sigue vivo con el interruptor abierto.
- Al final haces la maniobra que justifica esa topología, como sacar un interruptor a mantenimiento sin cortar la carga, y ves los números de lo que armaste.
- Hay equipos nuevos: transformadores de corriente y de potencial, pararrayos, cuchillas de puesta a tierra y celdas de las que el interruptor se extrae.
- El avance queda guardado. En modo libre cada topología llega completa, para moverla y cambiarla, y ahí se abren los proyectos que ya tenías.

**Correcciones en Subestaciones**

- Cualquier interruptor de las 18 topologías se puede aislar con un corte a la vista. Antes, solo 14 de 70. Por eso cambian los costos y la confiabilidad de cada una.
- En los anillos, el interruptor y medio y el puente en H, el enclavamiento bloqueaba un seccionador por el interruptor del paño vecino. Ahora mira el suyo.
- Ante una falla abre el interruptor que tiene una fuente detrás. En los parques solares y eólicos la red está viva aunque no generen.

### Cambios en 1.8.0

**Los simuladores notan cuando un cable queda mal puesto, aunque la carga funcione.** Antes, cambiar el neutro por otra fase en el 9/12 se daba por correcto.

- En Hogar, Industrial, Solar, Eólico y En contexto, el mensaje dice qué está mal: dos fases en la carga, la tierra usada como neutro, el interruptor que corta el neutro o una protección que no corta lo que debe. Un cableado equivalente, por otro camino, se sigue aceptando.
- En Electrónica, un proyecto con una parte sin conectar ya no queda completo. Si el circuito funciona pero no es el de la solución, la tarjeta nombra los dos bornes que quedaron unidos.
- En Subestaciones, un seccionador ya no toma ni corta carga, y las transferencias de barra se hacen sin cortar el servicio.

**Correcciones**

- Solar: los fusibles de string siguen la RGR N°02/2024 vigente. El módulo de 550 W lleva 25 A, no 20, y con dos strings por entrada se revisa si se pueden omitir.
- Eólico: la luz del kit de 12 V tiene su propio fusible.
- La cubicación ordena bien los materiales de la recarga de vehículos.
- Varias citas de los pliegos apuntaban a otro punto.

### Cambios en 1.7.0

**Laboratorios de tableros.** Veintisiete prácticas en 3D del RIC N°02, desde elegir qué tableros hacen falta hasta el día de la entrega. Están en la portada, en Simuladores, junto a los de empalmes.

- Son nueve temas: qué tableros hacen falta, el lugar, la envolvente, las barras, el tablero de la casa, la distribución por servicios, el tablero con medida, los tableros especiales y la recepción. En cada uno decides, montas y encuentras la falla que dejó otro.
- En el lugar subes el tablero, mides el espacio de trabajo o separas las barras, y las medidas cambian mientras lo haces. En las cajas cableas de borne a borne.
- Los aparatos responden como en la realidad: si cruzas los neutros abren los dos diferenciales, y la central muestra la corriente que le llega, aunque sea la de otra fase.
- Cada error dice qué provoca y en qué punto del pliego está.
- Trae un manual en PDF para llevar a terreno, y las láminas A1 de cada laboratorio en DXF, PDF y Excel. El del ensayo de aislación incluye el protocolo del anexo 2.3 listo para llenar.

**Mejoras.** El manual de empalmes tiene las figuras más grandes, y en los unilineales los textos de los recuadros ya no se salen del borde.

### Cambios en 1.6.0

**Laboratorios de empalmes.** Veintisiete prácticas en 3D con todo el RIC N°01 y las normas constructivas de SAESA de 2026, desde el poste hasta el día de conectar. Están en la portada, en Simuladores.

- Son nueve temas: el terreno, la acometida, la caja monofásica, tierra y ducto, trifásico directo, semidirecto, el recinto de un edificio, la caja general y la vertical. En cada uno decides, montas y encuentras la falla que dejó otro.
- En el terreno arrastras el medidor, tensas el cable o separas las barras, y las medidas cambian mientras lo haces. En las cajas cableas de borne a borne, y el medidor marca lo que marcaría de verdad: también si quedó al revés o si un transformador de corriente resta.
- Cada error dice qué provoca y en qué punto de la norma está.
- Trae un manual en PDF para llevar a terreno, y las láminas A1 de cada laboratorio en DXF, PDF y Excel.

**Circuitos en contexto.** Veintisiete circuitos de sensores, energía solar y lazo de 4 a 20 mA, cada uno en su lugar: un auto, una faena minera, un estudio de grabación. Arriba está la maqueta en 3D y abajo, el tablero que se cablea, se mide y se repara.

**Corrección.** Las láminas de Ejecución y de Vehículos rotulaban el interruptor del empalme con curva C. El RIC N°01, 8.1, pide la más lenta: ahora dicen curva D.

### Cambios en 1.5.0

**Laboratorio de electrónica.** Noventa proyectos para armar en una protoboard, en 2D y en 3D, del primer LED a un analizador de red trifásico. Está en la portada, en Simuladores.

- El circuito se calcula de verdad: si falta una resistencia el LED se quema, y si un cable sobra o falta, se nota. Vale cualquier montaje que funcione, no solo el de la solución.
- Los programas de Arduino y ESP32 se editan y corren ahí mismo, con su monitor serie, osciloscopio, multímetro y curvas.
- Va en nueve bloques: componentes, Arduino, sensores, motores, buses, música, instrumentos, redes y control de potencia.
- En el PLC casero se programa con contactos, igual que en Industrial. El analizador trifásico mide las cargas de tres plantillas.
- Es un modelo para aprender, y cada proyecto dice qué simplifica. El micrófono y la salida MIDI funcionan en el sitio, según el navegador, y no en la app.

### Cambios en 1.4.0

**Recarga de vehículos eléctricos.** La página nueva «Vehículos», en Especial, sigue el RIC N°15 en su versión de 2024 y la Instrucción Técnica TE6 de 2026.

- Calcula el circuito, la protección, el diferencial según el modo de carga, el alimentador y el empalme, con o sin gestión de carga. Cada regla cita su punto.
- Dibuja el unilineal mientras escribes, para las tres formas de conectarse que da el pliego.
- Exporta láminas A1 en DXF, PDF y Excel con los cuadros que pide la TE6, y la memoria en PDF.
- Avisa si el corte del cargador y el del empalme quedan tan cerca que pueden abrir los dos.

**Una obra nueva para practicar.** «Casa con cargador de auto», la número 49: se cablea, se conecta el auto y se provoca una fuga en continua, que es lo que un diferencial común no ve.

### Cambios en 1.3.0

**Buscar actualizaciones.** Está en el menú Electricidad Aplicada y en la portada. La app baja la versión nueva, comprueba que sea igual a la publicada, se reemplaza y se vuelve a abrir, sin tocar tus datos ni pasar otra vez por Privacidad y seguridad. Se conecta solo cuando lo pides.

### Cambios en 1.2.0

**Subestaciones en 3D.** El simulador ahora es un patio: el unifilar acostado en el suelo, con barras, interruptores, seccionadores, transformadores, fuentes y alimentadores en sus tres fases. El plano 2D queda a un botón.

- Se arma y se maniobra con ratón o teclado, sobre las mismas 18 topologías.
- Si un enclavamiento bloquea una maniobra, se marca el interruptor que hay que abrir primero. Con los enclavamientos desactivados se ve por qué existen: el seccionador que abre con carga dibuja su arco.
- Al simular una falla, se apaga lo que pierde tensión y cada carga avisa que quedó sin servicio. «Equipos críticos» muestra cuáles la provocan si fallan solos.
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

### Desde la terminal

```sh
curl -L https://github.com/Andrei-Barwood/electricidadaplicada/releases/latest/download/electricidad-aplicada-macos.tar.gz | tar xz
```

```sh
./electricidad-aplicada
```

Abre la app en su ventana. También se puede partir en una página, con `./electricidad-aplicada simulador`, o usarla en el navegador con `./electricidad-aplicada --servidor`. Las demás opciones están en `--ayuda`.

### Como app

Descarga `Electricidad-Aplicada-macos.zip`, descomprímelo y arrastra la app a Aplicaciones.

La app no está notarizada por Apple, así que macOS la bloquea la primera vez si la bajaste con el navegador. Para permitirla, intenta abrirla y luego ve a Ajustes del Sistema → Privacidad y seguridad → **Abrir igualmente**. O autorízala desde la terminal:

```sh
xattr -dr com.apple.quarantine "/Applications/Electricidad Aplicada.app"
```

### En Android

Descarga `Electricidad-Aplicada.apk` en el teléfono, ábrelo y acepta instalar desde el navegador. Sirve desde Android 8, sin conexión y sin pedir permisos.

### Tus datos

La ventana y el navegador guardan por separado, y ninguno ve lo que tienes en electricidadaplicada.app. Para pasar un proyecto de uno a otro, usa «Guardar proyecto» y «Abrir»; para la práctica, el respaldo de «Mi avance».

Material de apoyo académico. Autor: Andres Barbudo Rodriguez - Snocomm
