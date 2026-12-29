# Hoja de ruta: laboratorio de electrónica

Autor: Andres Barbudo Rodriguez - Snocomm

Noventa prompts para construir un laboratorio de electrónica con protoboard y Arduino, del primer LED a un analizador de red trifásico. Es un solo simulador, con plano 2D y vista 3D, que carga cada proyecto desde sus datos.

## Cómo usarla

1. Abre una conversación con el repositorio `electricidadaplicada`.
2. Copia un prompt completo y pégalo. No necesitas agregar nada.
3. Revisa el resultado en tu equipo y corrige lo que no se parezca al banco de trabajo.
4. Sigue con el próximo. La casilla de la tabla se marca al terminar cada uno.

Van en orden: cada proyecto usa piezas de los anteriores. Para seguir donde quedó el trabajo, basta con pedir «continúa la hoja de ruta de electrónica».

## Avance

| Listo | Proyecto | Qué practicas |
|---|---|---|
| | **Bloque 1: Protoboard pura, sin Arduino** | |
| [x] | 1. LED con resistencia limitadora | Calcular la resistencia de un LED y montarla en la protoboard. |
| [x] | 2. LEDs en serie y en paralelo | Ver cómo se reparten la tensión y la corriente. |
| [x] | 3. Divisor de tensión con potenciómetro | Obtener una tensión intermedia y entender el efecto de carga. |
| [x] | 4. Pulsador con pull-up y pull-down | Dejar una entrada lógica siempre definida. |
| [x] | 5. Carga y descarga RC | Ver la constante de tiempo τ = RC. |
| [x] | 6. Transistor NPN como interruptor | Distinguir corte, zona activa y saturación. |
| [x] | 7. Interruptor crepuscular | Mandar una carga con un sensor de luz, sin programa. |
| [x] | 8. 555 astable | Generar una oscilación y calcular su frecuencia. |
| [x] | 9. 555 monoestable | Obtener un pulso de duración fija. |
| [x] | 10. Semisumador con compuertas | Pasar de una tabla de verdad a un circuito. |
| | **Bloque 2: Primeros pasos con Arduino** | |
| [x] | 11. Blink | Cargar el primer programa y mandar una salida. |
| [x] | 12. Semáforo con cruce peatonal | Ordenar una secuencia con tiempos. |
| [x] | 13. Pulsador con antirrebote | Leer un pulsador sin contar pulsos de más. |
| [x] | 14. Atenuación de un LED por PWM | Variar la potencia con el ancho del pulso. |
| [x] | 15. LED RGB con tres potenciómetros | Leer entradas analógicas y mezclar luz. |
| [x] | 16. Luces secuenciales | Recorrer pines con arreglos y bucles. |
| [x] | 17. Lectura analógica y gráfico serial | Entender la conversión de 10 bits. |
| [x] | 18. Melodías con buzzer | Producir notas por frecuencia. |
| [x] | 19. Dado electrónico | Usar azar y agrupar salidas. |
| [x] | 20. Varias tareas con millis() | Dejar de usar delay(). |
| | **Bloque 3: Sensores y pantallas** | |
| [x] | 21. Termómetro con LM35 o TMP36 | Convertir una tensión en temperatura. |
| [x] | 22. Temperatura y humedad en LCD | Usar una librería y el bus I2C. |
| [x] | 23. Luz nocturna con histéresis | Evitar que una salida oscile cerca del umbral. |
| [x] | 24. Medidor de distancia | Medir por tiempo de vuelo. |
| [x] | 25. Contador de 7 segmentos con 74HC595 | Ganar salidas con un registro de desplazamiento. |
| [x] | 26. Display de 4 dígitos multiplexado | Mostrar varios dígitos con los mismos pines. |
| [x] | 27. Alarma de movimiento PIR | Combinar un sensor digital con estados. |
| [x] | 28. Humedad de suelo | Calibrar un sensor. |
| [x] | 29. Gráficos en OLED | Dibujar en una pantalla de puntos. |
| [x] | 30. Matriz LED 8x8 con texto | Manejar un integrado por SPI. |
| | **Bloque 4: Actuadores y control básico** | |
| [x] | 31. Servo con potenciómetro | Controlar una posición con pulsos. |
| [x] | 32. Motor DC con MOSFET | Mandar una carga inductiva. |
| [x] | 33. Inversión de giro con puente H | Cambiar el sentido de un motor. |
| [x] | 34. Motor paso a paso | Posicionar sin sensor. |
| [x] | 35. Relé con carga de 12 V | Separar mando y potencia. |
| [x] | 36. Riego automático | Cerrar un lazo con tiempos lentos. |
| [x] | 37. Ventilador según temperatura | Configurar un temporizador a mano. |
| [x] | 38. Encoder rotatorio | Leer cuadratura por interrupciones. |
| [x] | 39. Mando infrarrojo | Decodificar un protocolo. |
| [x] | 40. Cerradura con teclado y clave | Guardar datos y pensar en seguridad. |
| | **Bloque 5: Comunicación, memoria y microcontrolador** | |
| [x] | 41. Reloj con alarma | Mantener la hora sin energía. |
| [x] | 42. Datalogger en tarjeta SD | Guardar mediciones para analizarlas. |
| [x] | 43. Control de acceso RFID | Identificar tarjetas y conocer sus límites. |
| [x] | 44. Control por Bluetooth | Recibir órdenes por un puerto serie. |
| [x] | 45. Enlace nRF24L01 | Unir dos placas por radio. |
| [x] | 46. Dos Arduinos por I2C | Entender maestro y esclavo. |
| [x] | 47. Bus RS-485 | Comunicar equipos a distancia con ruido. |
| [x] | 48. Telemetría LoRa | Cambiar velocidad por alcance. |
| [x] | 49. Red 1-Wire | Conectar varios sensores en un solo hilo. |
| [x] | 50. ATmega328P en protoboard | Hacer un Arduino propio. |
| | **Bloque 6: Audio, música y geometría** | |
| [x] | 51. Teclado sintetizador | Leer muchas teclas y afinar. |
| [x] | 52. Theremin óptico | Pasar de un sensor a una altura musical. |
| [x] | 53. Secuenciador de 8 pasos | Mantener un pulso firme. |
| [x] | 54. Controlador MIDI USB | Hablar con un DAW. |
| [x] | 55. Generador de funciones R-2R | Construir un convertidor digital a analógico. |
| [x] | 56. Afinador cromático | Encontrar la frecuencia de un sonido. |
| [x] | 57. Analizador de espectro | Ver un sonido por frecuencias. |
| [x] | 58. Tanpura electrónica | Sostener un bordón en afinación justa. |
| [x] | 59. Mandala LED | Llevar geometría a luz. |
| [x] | 60. Figuras de Lissajous | Ver un intervalo musical como curva. |
| | **Bloque 7: Instrumentación y medición eléctrica** | |
| [x] | 61. Óhmetro autorrango | Medir bien en varias décadas. |
| [x] | 62. Capacímetro | Medir un tiempo para conocer una capacidad. |
| [x] | 63. Voltímetro y amperímetro DC | Medir potencia y energía en continua. |
| [x] | 64. Trazador de curvas I-V | Sacar la curva de un semiconductor. |
| [x] | 65. Frecuencímetro | Usar la captura de un temporizador. |
| [x] | 66. Inductómetro por resonancia | Medir una bobina con un circuito LC. |
| [x] | 67. Corriente AC en valor eficaz verdadero | Medir alterna sin abrir el circuito. |
| [x] | 68. Potencia y factor de potencia | Medir potencia activa, reactiva y aparente. |
| [x] | 69. Osciloscopio básico | Muestrear, disparar y dibujar. |
| [x] | 70. Curva I-V de un panel | Encontrar el punto de máxima potencia. |
| | **Bloque 8: IoT, redes y seguridad con ESP32** | |
| [x] | 71. Servidor web | Mandar salidas desde un navegador. |
| [x] | 72. Estación meteorológica MQTT | Publicar datos a muchos lectores. |
| [x] | 73. Tablero de datos | Guardar series de tiempo y leerlas. |
| [x] | 74. Lectura de un medidor Modbus RTU | Leer un equipo industrial. |
| [x] | 75. Gateway Modbus RTU a TCP | Unir un bus industrial con una red. |
| [x] | 76. Sensores ESP-NOW de bajo consumo | Hacer que una pila dure años. |
| [x] | 77. Monitor de temperatura para tableros | Detectar un borne flojo antes de que falle. |
| [x] | 78. Analizador de canales WiFi | Leer el espectro de una red. |
| [x] | 79. Llave TOTP | Entender el segundo factor. |
| [x] | 80. Nodo IoT endurecido | Defender un equipo conectado. |
| | **Bloque 9: Avanzado** | |
| [x] | 81. Control PID de temperatura | Sintonizar un lazo cerrado. |
| [x] | 82. Control PID de velocidad | Mantener las rpm con carga variable. |
| [x] | 83. Seguidor solar de dos ejes | Orientar un panel y medir la ganancia. |
| [x] | 84. Robot autobalanceado | Unir sensores y estabilizar un sistema inestable. |
| [x] | 85. Convertidor buck en lazo cerrado | Regular una tensión con alta frecuencia. |
| [x] | 86. Cargador solar MPPT | Sacar la mayor potencia de un panel. |
| [x] | 87. Inversor SPWM | Formar una senoide con interruptores. |
| [x] | 88. Control vectorial de un motor brushless | Controlar torque con precisión. |
| [x] | 89. PLC casero | Construir un controlador industrial. |
| [x] | 90. Analizador de red trifásico | Reunir todo en un instrumento. |

## Reglas comunes

Valen para todos los prompts.

**Simulación**
- La corriente, la tensión y los tiempos salen del motor. Nunca se escribe a mano un resultado, ni se enciende un LED porque «el cable correcto» está puesto.
- Se acepta cualquier montaje que funcione, no solo el de la solución. La revisión mide el comportamiento.
- Cada error frecuente tiene su consecuencia real, y una explicación corta que dice qué pasó y cómo corregirlo.
- Los modelos usan valores típicos de hoja de datos. Lo que se simplifica se dice en la página.
- Si un proyecto no alcanza la velocidad real en el equipo, se muestra a cuánto va. No se saltan pasos en silencio.

**Montaje**
- Las partes salen de una bandeja y se ponen en los agujeros de la protoboard. Las uniones internas son las reales: columnas de cinco y rieles.
- Cuatro ayudas: siguiente paso, solución, deshacer y limpiar.
- Lo repetido se replica: hecho el primer LED de una fila, los demás se montan con un toque.
- Funciona con dedo, con mouse y con teclado, a 390 y a 1280 px, de día y de noche.

**Código**
- El sketch se puede editar y se ejecuta de verdad, con los tipos y límites de la placa.
- Es código que también compila en el IDE de Arduino, con comentarios breves en español.
- Los errores muestran la línea y qué corregir.

**Construcción**
- Mismo patrón del sitio: motores puros con su prueba en Node, y página con HTML, JS y CSS. Sin framework ni empaquetador, y sin cargar nada de internet.
- Todo archivo nuevo de la raíz se agrega a `ROOT_FILES` en `cms/build_site.rb`.
- Se reutilizan `visor3d.js`, los colores de `simulador.css` y los modelos que ya existen.
- El avance se guarda aparte, en `ea-electronica`. Nunca toca `ea-proyecto` ni `ea-ejecucion`.
- Textos en español, breves y de colega a colega.

**Seguridad y alcance**
- En la protoboard no se conectan 220 V, tampoco en el simulador. El lado de red va en caja, con fusible y aislación, y se instala sin tensión.
- Las etapas de potencia que conmutan rápido van en placa. En la protoboard queda el control.
- Los laboratorios de redes y seguridad ocurren dentro del simulador, con equipos y datos inventados.
- Es práctica académica. No reemplaza las hojas de datos, los pliegos ni la licencia SEC.
- No se citan de memoria normas, registros de equipos ni límites de radio: se comprueban o se dice que falta confirmarlo.

**Entrega**
- No se publica nada hasta que yo lo diga. Eso incluye la portada, `main` y cualquier rama que genere una vista previa.
- Un commit por proyecto, con sus pruebas.
- Siguen pasando todas las pruebas del repositorio.
- Al terminar, se marca la casilla y se anota en «Registro» lo que quedó pendiente.

## Arquitectura

| Archivo | Qué resuelve | Desde |
|---|---|---|
| `calculo-circuito.js` | Motor de circuitos: análisis nodal, diodos y transistores no lineales, condensadores y bobinas en el tiempo | 1 |
| `partes-electronica.js` | Catálogo de partes: patas, huella en la protoboard, modelo eléctrico, daño y mandos | 1 |
| `banco-electronica.js` | El banco: protoboard, partes puestas y cables. Une todo, avanza el tiempo, mide y revisa | 1 |
| `proyectos-electronica-1.js` a `-9.js` | Los datos de cada bloque de diez: partes, solución, sketch, revisión y experimentos | 1 |
| `electronica.html` · `.css` · `.js` | La página, el plano 2D en SVG, los instrumentos y el avance | 1 |
| `electronica3d.js` | La vista 3D del mismo banco, con three.js | 1 |
| `dibujos-electronica.js` · `instrumentos-electronica.js` | Los dibujos 2D de cada parte, y el osciloscopio y el graficador | 1 |
| `calculo-arduino.js` · `traductor-arduino.js` | Compilador de sketches: lee el código, revisa tipos y lo traduce a JavaScript | 11 |
| `placa-arduino.js` | La placa: pines, PWM, interrupciones, conversor, puerto serie y el reloj del programa | 11 |
| `librerias-arduino.js` | Las librerías que usan los sketches: Servo, Wire, LiquidCrystal_I2C y las demás | 22 |
| `editor-electronica.js` | El editor de código, el monitor y el graficador serial | 11 |
| `test_electronica_*.js` | Una prueba por motor y una por bloque de proyectos | 1 |

- **Un nodo por columna.** El banco junta los agujeros unidos y le entrega al motor solo nodos y elementos.
- **El tiempo lo lleva el banco.** Avanza hasta el próximo evento: un flanco del Arduino, un toque de la persona o el paso máximo del circuito.
- **Los módulos con protocolo** (LCD, RTC, radio) comprueban en el circuito su alimentación y sus líneas, y después conversan por bytes.
- **Cada proyecto se prueba sin página:** la solución cumple toda la revisión, quitar cualquier cable la rompe, y cada falla descrita aparece.

## Los prompts

### Bloque 1: Protoboard pura, sin Arduino

#### Prompt 1: LED con resistencia limitadora

**Qué practicas:** Calcular la resistencia de un LED y montarla en la protoboard.

**Lleva:** fuente de 5 V, resistencia de 220 Ω, LED rojo.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 1 del laboratorio de electrónica: LED con resistencia limitadora. Su identificador es led-resistencia, en el bloque 1.

Partes: fuente de 5 V, resistencia de 220 Ω, LED rojo.

1. Este proyecto trae la base de todo: motor de circuitos, protoboard con sus uniones internas, bandeja de partes, plano 2D, vista 3D, multímetro y página. Sigue la sección «Arquitectura».
2. Circuito: 5 V, resistencia, ánodo, cátodo, GND. La corriente da (5 − 1,9) / 220 ≈ 14 mA y sale del motor, no escrita a mano.
3. Se puede cambiar la resistencia por 1 kΩ, 10 kΩ o 47 Ω y ver el brillo y la corriente. Con 1 kΩ quedan unos 3 mA.
4. Fallas: LED al revés (no enciende), LED sin resistencia (sobre 30 mA se quema), fuente en cortocircuito, y las dos patas de una parte en la misma columna.
5. Las bandas de color de la resistencia se dibujan desde su valor.

Queda terminado cuando: se arma entero con el dedo y con el mouse, en 2D y en 3D; la corriente del motor coincide con el cálculo a mano dentro del 5 %; y hay una prueba por cada falla.
```

#### Prompt 2: LEDs en serie y en paralelo

**Qué practicas:** Ver cómo se reparten la tensión y la corriente.

**Lleva:** fuente de 5 V, 5 LEDs rojos, un LED azul, resistencias de 82 Ω y 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 2 del laboratorio de electrónica: LEDs en serie y en paralelo. Su identificador es led-serie-paralelo, en el bloque 1.

Partes: fuente de 5 V, 5 LEDs rojos, un LED azul, resistencias de 82 Ω y 220 Ω.

1. Rama serie: dos LEDs rojos con 82 Ω. Caen unos 3,8 V en los LEDs y circulan cerca de 14 mA.
2. Rama paralelo: dos LEDs rojos, cada uno con su resistencia de 220 Ω. La fuente entrega la suma.
3. Experimento 1: agrega un tercer LED a la rama serie. Necesita unos 5,7 V y con 5 V casi no enciende.
4. Experimento 2: un LED rojo y uno azul comparten una sola resistencia. El rojo se lleva casi toda la corriente y el azul queda apagado.
5. Quitar un LED de la serie apaga la rama entera; quitar uno del paralelo no afecta al otro.

Queda terminado cuando: la suma de caídas de la serie da 5 V, la suma de ramas da la corriente de la fuente, y los dos experimentos salen del motor.
```

#### Prompt 3: Divisor de tensión con potenciómetro

**Qué practicas:** Obtener una tensión intermedia y entender el efecto de carga.

**Lleva:** fuente de 5 V, potenciómetro de 10 kΩ, resistencia de carga de 10 kΩ, multímetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 3 del laboratorio de electrónica: Divisor de tensión con potenciómetro. Su identificador es divisor, en el bloque 1.

Partes: fuente de 5 V, potenciómetro de 10 kΩ, resistencia de carga de 10 kΩ, multímetro.

1. Extremos del potenciómetro a 5 V y GND, cursor a la salida. El mando gira de 0 a 100 % con arrastre y con teclado.
2. El multímetro mide el cursor: en la mitad marca 2,5 V.
3. Con la carga de 10 kΩ conectada, la mitad baja a 2,0 V, porque los 5 kΩ inferiores quedan en paralelo con la carga.
4. Gráfico de la salida contra el giro, con y sin carga, dibujado con los puntos que da el motor.
5. Falla: cursor unido a un extremo, que en un tope deja la fuente en cortocircuito.

Queda terminado cuando: los valores de 2,5 V y 2,0 V se cumplen dentro del 1 %, y se ve por qué un divisor no sirve para alimentar cargas.
```

#### Prompt 4: Pulsador con pull-up y pull-down

**Qué practicas:** Dejar una entrada lógica siempre definida.

**Lleva:** fuente de 5 V, 2 pulsadores, 2 resistencias de 10 kΩ, sonda lógica.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 4 del laboratorio de electrónica: Pulsador con pull-up y pull-down. Su identificador es pull-up-down, en el bloque 1.

Partes: fuente de 5 V, 2 pulsadores, 2 resistencias de 10 kΩ, sonda lógica.

1. Un pulsador con pull-down: reposo en 0 V y apretado en 5 V. Otro con pull-up: lo contrario.
2. Dibuja bien el pulsador de cuatro patas: las patas van unidas de a pares y solo el botón une los dos pares. Girado 90° queda siempre cerrado, y eso cuenta como falla.
3. Sonda lógica con tres estados: 0, 1 y flotante. Sin resistencia, la entrada queda flotante y la lectura baila.
4. Falla: pulsador que une 5 V con GND sin resistencia. Al apretarlo, la fuente queda en cortocircuito.
5. Muestra la corriente del pull-up apretado: 0,5 mA.

Queda terminado cuando: las cuatro combinaciones dan el nivel correcto y la entrada flotante nunca se informa como un 0 válido.
```

#### Prompt 5: Carga y descarga RC

**Qué practicas:** Ver la constante de tiempo τ = RC.

**Lleva:** fuente de 5 V, 2 pulsadores, resistencias de 10 kΩ y 1 kΩ, condensador de 470 µF, LED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 5 del laboratorio de electrónica: Carga y descarga RC. Su identificador es rc, en el bloque 1.

Partes: fuente de 5 V, 2 pulsadores, resistencias de 10 kΩ y 1 kΩ, condensador de 470 µF, LED.

1. El primer pulsador carga por 10 kΩ: τ = 4,7 s. El segundo descarga por el LED con 1 kΩ, que se apaga de a poco.
2. Osciloscopio simple del banco con la tensión del condensador, y marcas en τ (63 %), 3τ (95 %) y 5τ (99 %).
3. Cambia el valor de R o de C y compara las curvas.
4. Falla: electrolítico al revés. Se hincha y queda inservible hasta cambiarlo.
5. El integrador del motor se compara con 5·(1 − e^(−t/τ)).

Queda terminado cuando: el error contra la exponencial es menor que 1 % en toda la curva, y a 4,7 s la tensión es de 3,16 V.
```

#### Prompt 6: Transistor NPN como interruptor

**Qué practicas:** Distinguir corte, zona activa y saturación.

**Lleva:** fuente de 5 V, 2N2222, resistencias de 10 kΩ, 470 kΩ y 220 Ω, LED, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 6 del laboratorio de electrónica: Transistor NPN como interruptor. Su identificador es npn-interruptor, en el bloque 1.

Partes: fuente de 5 V, 2N2222, resistencias de 10 kΩ, 470 kΩ y 220 Ω, LED, pulsador.

1. El pulsador alimenta la base por 10 kΩ: 0,43 mA en la base mandan unos 14 mA en el colector.
2. Con 470 kΩ en la base, el transistor queda en zona activa y el LED baja su brillo.
3. Muestra en vivo Ib, Ic, Vbe, Vce y la zona de trabajo.
4. Patas en orden E, B, C mirando la cara plana del encapsulado TO-92. Avisa que algunos fabricantes cambian el orden y que manda la hoja de datos.
5. Fallas: colector y emisor cambiados, y base sin resistencia.

Queda terminado cuando: en saturación Vce es menor que 0,3 V, y las tres zonas aparecen solo con cambiar la resistencia de base.
```

#### Prompt 7: Interruptor crepuscular

**Qué practicas:** Mandar una carga con un sensor de luz, sin programa.

**Lleva:** fuente de 5 V, LDR, potenciómetro de 50 kΩ, resistencias de 1 kΩ y 220 Ω, 2N2222, LED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 7 del laboratorio de electrónica: Interruptor crepuscular. Su identificador es crepuscular, en el bloque 1.

Partes: fuente de 5 V, LDR, potenciómetro de 50 kΩ, resistencias de 1 kΩ y 220 Ω, 2N2222, LED.

1. El potenciómetro y 1 kΩ van de 5 V a la base; la LDR, de la base a GND. Al oscurecer sube la LDR y conduce el transistor.
2. Mando de luz ambiente de 1 a 10 000 lux, con la curva de una LDR tipo GL5528.
3. El potenciómetro regula en qué momento enciende.
4. Se nota la zona intermedia, donde el LED queda a medio brillo. Eso se resuelve en el proyecto 23, con histéresis.
5. En 3D, la luz de la escena baja junto con el mando.

Queda terminado cuando: a plena luz queda apagado, de noche enciende, y girar el potenciómetro mueve el punto de encendido.
```

#### Prompt 8: 555 astable

**Qué practicas:** Generar una oscilación y calcular su frecuencia.

**Lleva:** fuente de 5 V, NE555, resistencias de 10 kΩ, potenciómetro de 100 kΩ, condensadores de 10 µF y 10 nF, LED con 330 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 8 del laboratorio de electrónica: 555 astable. Su identificador es 555-astable, en el bloque 1.

Partes: fuente de 5 V, NE555, resistencias de 10 kΩ, potenciómetro de 100 kΩ, condensadores de 10 µF y 10 nF, LED con 330 Ω.

1. Modela el 555 por dentro: tres resistencias, dos comparadores, biestable y transistor de descarga. No basta con un parpadeo fijo.
2. f = 1,44 / ((R1 + 2·R2)·C). Con R1 de 10 kΩ y R2 de 10 a 110 kΩ, va de unos 4,8 a 0,6 Hz.
3. Osciloscopio con la salida y la tensión del condensador, que va entre 1/3 y 2/3 de la alimentación.
4. El integrado va a caballo del canal central, con la muesca a la izquierda.
5. Fallas: pata 4 a GND, patas 2 y 6 sin unir, alimentación al revés.

Queda terminado cuando: la frecuencia medida coincide con la fórmula dentro del 5 % en cinco posiciones del potenciómetro.
```

#### Prompt 9: 555 monoestable

**Qué practicas:** Obtener un pulso de duración fija.

**Lleva:** fuente de 5 V, NE555, resistencias de 100 kΩ, 10 kΩ y 330 Ω, condensadores de 47 µF y 10 nF, pulsador, LED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 9 del laboratorio de electrónica: 555 monoestable. Su identificador es 555-monoestable, en el bloque 1.

Partes: fuente de 5 V, NE555, resistencias de 100 kΩ, 10 kΩ y 330 Ω, condensadores de 47 µF y 10 nF, pulsador, LED.

1. Al apretar, la salida sube durante t = 1,1·R·C ≈ 5,2 s y baja sola.
2. Disparo por la pata 2 con pull-up de 10 kΩ. Dispara al bajar de 1/3 de la alimentación.
3. Con el pulsador apretado más tiempo que el pulso, la salida no baja hasta soltarlo. Explica por qué y ofrece el acople por condensador.
4. Osciloscopio con disparo, condensador y salida.
5. Reutiliza el modelo del 555 del proyecto 8.

Queda terminado cuando: el pulso dura lo que dice la fórmula dentro del 5 %, y un segundo toque durante el pulso no lo alarga.
```

#### Prompt 10: Semisumador con compuertas

**Qué practicas:** Pasar de una tabla de verdad a un circuito.

**Lleva:** fuente de 5 V, 74HC86, 74HC08, 2 interruptores, 2 resistencias de 10 kΩ, 2 LEDs con 1 kΩ, 2 condensadores de 100 nF.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 10 del laboratorio de electrónica: Semisumador con compuertas. Su identificador es semisumador, en el bloque 1.

Partes: fuente de 5 V, 74HC86, 74HC08, 2 interruptores, 2 resistencias de 10 kΩ, 2 LEDs con 1 kΩ, 2 condensadores de 100 nF.

1. Suma = A XOR B, acarreo = A AND B. Los LEDs muestran el resultado y la tabla de verdad se va completando sola.
2. Catálogo de la familia 74HC con sus patas reales, alimentación en 14 y tierra en 7, listo para proyectos posteriores.
3. Las entradas sin usar van a GND. Una entrada CMOS al aire queda indefinida y se informa.
4. Un condensador de 100 nF junto a cada integrado, con la explicación de para qué sirve.
5. Experimento: agrega otro semisumador y una OR para formar un sumador completo.

Queda terminado cuando: las cuatro filas de la tabla salen del circuito cableado, y falla si falta la alimentación de cualquiera de los integrados.
```

### Bloque 2: Primeros pasos con Arduino

#### Prompt 11: Blink

**Qué practicas:** Cargar el primer programa y mandar una salida.

**Lleva:** Arduino Uno, LED, resistencia de 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 11 del laboratorio de electrónica: Blink. Su identificador es blink, en el bloque 2.

Partes: Arduino Uno, LED, resistencia de 220 Ω.

1. Este proyecto trae el Arduino: placa Uno en 2D y 3D con sus pines reales, editor de código y motor que ejecuta sketches. Sigue «Arquitectura».
2. El motor compila el sketch a JavaScript con tipos de Arduino: int de 16 bits, unsigned long de 32, división entera y desborde reales.
3. LED en el pin 8, con 220 Ω. El código se puede editar, y un error muestra la línea y qué corregir, en español.
4. Botones Cargar, Detener y Reiniciar. El LED de la placa en el pin 13 también funciona.
5. Fallas: pin sin pinMode, salida unida directo a GND, y más de 40 mA en un pin.

Queda terminado cuando: el LED parpadea con el periodo escrito en el código, cambiar delay cambia el parpadeo, y las pruebas del compilador cubren tipos, desborde, bucles, arreglos y errores.
```

#### Prompt 12: Semáforo con cruce peatonal

**Qué practicas:** Ordenar una secuencia con tiempos.

**Lleva:** Arduino Uno, 5 LEDs (rojo, amarillo y verde para autos; rojo y verde para peatones), 5 resistencias de 220 Ω, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 12 del laboratorio de electrónica: Semáforo con cruce peatonal. Su identificador es semaforo, en el bloque 2.

Partes: Arduino Uno, 5 LEDs (rojo, amarillo y verde para autos; rojo y verde para peatones), 5 resistencias de 220 Ω, pulsador.

1. Autos en verde hasta que alguien aprieta. Luego amarillo 3 s, rojo, 1 s de despeje, verde peatonal 6 s, parpadeo 3 s y vuelta.
2. Pulsador con INPUT_PULLUP.
3. Escríbelo como máquina de estados y muestra en pantalla el estado actual.
4. En 3D, un cruce pequeño junto a la protoboard, con el peatón que avanza.
5. Verificación permanente: autos y peatones nunca tienen verde a la vez.

Queda terminado cuando: el ciclo completo respeta los tiempos, y una prueba de 100 pulsaciones al azar nunca encuentra dos verdes.
```

#### Prompt 13: Pulsador con antirrebote

**Qué practicas:** Leer un pulsador sin contar pulsos de más.

**Lleva:** Arduino Uno, pulsador, LED con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 13 del laboratorio de electrónica: Pulsador con antirrebote. Su identificador es antirrebote, en el bloque 2.

Partes: Arduino Uno, pulsador, LED con 220 Ω.

1. El pulsador rebota de verdad en la simulación: varios cambios en los primeros 5 ms.
2. Primer sketch, sin antirrebote: cuenta entre 2 y 8 por toque en el monitor serial.
3. Segundo sketch: acepta el cambio si se mantiene 50 ms. Cuenta uno por toque.
4. Osciloscopio con el rebote ampliado.
5. Alternativa física: 10 kΩ y 100 nF, para comparar.

Queda terminado cuando: 200 toques cuentan 200 con el segundo sketch, y el primero cuenta de más.
```

#### Prompt 14: Atenuación de un LED por PWM

**Qué practicas:** Variar la potencia con el ancho del pulso.

**Lleva:** Arduino Uno, LED, resistencia de 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 14 del laboratorio de electrónica: Atenuación de un LED por PWM. Su identificador es pwm-led, en el bloque 2.

Partes: Arduino Uno, LED, resistencia de 220 Ω.

1. Pin 9 a 490 Hz. Los pines 5 y 6 van a 980 Hz. La simulación genera los flancos, no un promedio.
2. Osciloscopio con el pulso y el porcentaje de trabajo.
3. El ojo no responde lineal: compara la rampa directa con una corregida por gamma 2,2.
4. Falla: analogWrite en un pin sin PWM. Solo entrega 0 o 5 V, con el corte en 128.

Queda terminado cuando: la corriente media es proporcional al valor de analogWrite, y la frecuencia corresponde a cada pin.
```

#### Prompt 15: LED RGB con tres potenciómetros

**Qué practicas:** Leer entradas analógicas y mezclar luz.

**Lleva:** Arduino Uno, LED RGB de cátodo común, resistencias de 220 Ω y 2 de 150 Ω, 3 potenciómetros de 10 kΩ.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 15 del laboratorio de electrónica: LED RGB con tres potenciómetros. Su identificador es rgb, en el bloque 2.

Partes: Arduino Uno, LED RGB de cátodo común, resistencias de 220 Ω y 2 de 150 Ω, 3 potenciómetros de 10 kΩ.

1. Potenciómetros en A0, A1 y A2; colores en 9, 10 y 11.
2. Resistencia mayor en el rojo, porque cae menos tensión: cerca de 2 V contra unos 3 V del verde y el azul.
3. El color del LED en 2D y 3D sale de las tres corrientes.
4. Cambio a ánodo común: la lógica se invierte (255 − valor).
5. Falla: patas del LED corridas.

Queda terminado cuando: con los tres al máximo se ve blanco, y cada potenciómetro mueve solo su color.
```

#### Prompt 16: Luces secuenciales

**Qué practicas:** Recorrer pines con arreglos y bucles.

**Lleva:** Arduino Uno, 8 LEDs, 8 resistencias de 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 16 del laboratorio de electrónica: Luces secuenciales. Su identificador es secuencial, en el bloque 2.

Partes: Arduino Uno, 8 LEDs, 8 resistencias de 220 Ω.

1. Pines 2 a 9 en un arreglo. Ida y vuelta sin repetir los extremos.
2. Tres patrones que se eligen en el código: ida y vuelta, desde el centro y contador binario.
3. Suma de corrientes a la vista: 8 LEDs a 14 mA son 112 mA. El límite de toda la placa es 200 mA.
4. Replicar: hecho el primer LED, los otros siete se montan con un toque.

Queda terminado cuando: los tres patrones salen del mismo cableado, y la corriente total nunca pasa el límite.
```

#### Prompt 17: Lectura analógica y gráfico serial

**Qué practicas:** Entender la conversión de 10 bits.

**Lleva:** Arduino Uno, potenciómetro de 10 kΩ.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 17 del laboratorio de electrónica: Lectura analógica y gráfico serial. Su identificador es adc, en el bloque 2.

Partes: Arduino Uno, potenciómetro de 10 kΩ.

1. Monitor serial y graficador en la página, iguales en uso a los del IDE. Velocidad distinta entre código y monitor: salen símbolos raros.
2. Lectura de 0 a 1023. Cada paso vale 4,9 mV.
3. Ruido de ±2 cuentas en la lectura y un promedio móvil de 16 muestras para limpiarlo.
4. Experimento: map() trunca, y se compara con el cálculo en float.
5. Falla: potenciómetro sin GND, que deja la lectura pegada en 1023.

Queda terminado cuando: lo que marca el multímetro coincide con lo impreso dentro de un paso del convertidor.
```

#### Prompt 18: Melodías con buzzer

**Qué practicas:** Producir notas por frecuencia.

**Lleva:** Arduino Uno, buzzer pasivo, resistencia de 100 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 18 del laboratorio de electrónica: Melodías con buzzer. Su identificador es melodia, en el bloque 2.

Partes: Arduino Uno, buzzer pasivo, resistencia de 100 Ω.

1. tone() en el pin 8. Se escucha con Web Audio, solo después de tocar «Sonido», y respeta el volumen.
2. Frecuencias por temperamento igual: f = 440·2^(n/12), calculadas en el código y no copiadas de una tabla.
3. Melodía de dominio público, escrita en arreglos de notas y duraciones: el «Himno a la alegría».
4. Tempo en BPM y silencio breve entre notas repetidas.
5. Diferencia entre buzzer activo y pasivo: el activo solo da su propio tono.

Queda terminado cuando: cada nota suena a su frecuencia dentro de 1 Hz y la melodía dura lo que dice su tempo.
```

#### Prompt 19: Dado electrónico

**Qué practicas:** Usar azar y agrupar salidas.

**Lleva:** Arduino Uno, 7 LEDs, 7 resistencias de 220 Ω, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 19 del laboratorio de electrónica: Dado electrónico. Su identificador es dado, en el bloque 2.

Partes: Arduino Uno, 7 LEDs, 7 resistencias de 220 Ω, pulsador.

1. Los 7 LEDs forman la cara de un dado. Cada número es un patrón de bits.
2. Al apretar gira rápido, frena y queda en un valor.
3. Semilla con randomSeed(analogRead(A5)) y A5 al aire. Sin semilla, la secuencia es siempre la misma.
4. Histograma de tiradas en la página.
5. Experimento: con 4 pines alcanza, porque los LEDs opuestos van de a pares.

Queda terminado cuando: en 6000 tiradas simuladas cada cara sale entre 900 y 1100 veces, y cada patrón se lee como en un dado real.
```

#### Prompt 20: Varias tareas con millis()

**Qué practicas:** Dejar de usar delay().

**Lleva:** Arduino Uno, 3 LEDs con 220 Ω, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 20 del laboratorio de electrónica: Varias tareas con millis(). Su identificador es millis, en el bloque 2.

Partes: Arduino Uno, 3 LEDs con 220 Ω, pulsador.

1. Tres LEDs con periodos de 300, 700 y 1100 ms, y un pulsador que responde al instante.
2. Dos sketches para comparar: con delay() el pulsador se pierde; con millis() no.
3. Línea de tiempo de cada tarea en la página.
4. Desborde de millis() a los 49,7 días: la resta sin signo sigue bien y la suma falla. Un botón adelanta el reloj hasta ahí.

Queda terminado cuando: los tres periodos se cumplen a la vez, el pulsador responde en menos de 20 ms y el programa sobrevive al desborde.
```

### Bloque 3: Sensores y pantallas

#### Prompt 21: Termómetro con LM35 o TMP36

**Qué practicas:** Convertir una tensión en temperatura.

**Lleva:** Arduino Uno, LM35, TMP36.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 21 del laboratorio de electrónica: Termómetro con LM35 o TMP36. Su identificador es termometro, en el bloque 3.

Partes: Arduino Uno, LM35, TMP36.

1. LM35: 10 mV por °C. TMP36: 500 mV a 0 °C, más 10 mV por °C, y mide bajo cero.
2. Mando de temperatura ambiente de −10 a 50 °C, compartido con los proyectos siguientes.
3. Con referencia de 5 V, cada paso son 0,49 °C. Con analogReference(INTERNAL) de 1,1 V, 0,11 °C.
4. Falla: sensor al revés. Se calienta y queda marcado.
5. Promedio de lecturas y salida por monitor serial.

Queda terminado cuando: el valor mostrado coincide con el mando dentro de la resolución, en ambas referencias.
```

#### Prompt 22: Temperatura y humedad en LCD

**Qué practicas:** Usar una librería y el bus I2C.

**Lleva:** Arduino Uno, DHT22, resistencia de 10 kΩ, LCD 16x2 con adaptador I2C.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 22 del laboratorio de electrónica: Temperatura y humedad en LCD. Su identificador es dht-lcd, en el bloque 3.

Partes: Arduino Uno, DHT22, resistencia de 10 kΩ, LCD 16x2 con adaptador I2C.

1. El LCD muestra sus 32 caracteres reales, en 2D y en 3D, con contraste ajustable.
2. I2C en A4 y A5. Dirección 0x27, y algunos módulos usan 0x3F. Agrega un sketch que busca la dirección.
3. DHT22 en el pin 2 con pull-up de 10 kΩ. Necesita 2 s entre lecturas; antes devuelve la anterior o NaN.
4. Carácter propio para el símbolo de grado.
5. Fallas: SDA y SCL cruzados, dirección equivocada, módulo sin GND.

Queda terminado cuando: el LCD sigue los mandos de temperatura y humedad, y cada falla da el síntoma real.
```

#### Prompt 23: Luz nocturna con histéresis

**Qué practicas:** Evitar que una salida oscile cerca del umbral.

**Lleva:** Arduino Uno, LDR, resistencia de 10 kΩ, LED con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 23 del laboratorio de electrónica: Luz nocturna con histéresis. Su identificador es luz-nocturna, en el bloque 3.

Partes: Arduino Uno, LDR, resistencia de 10 kΩ, LED con 220 Ω.

1. LDR en divisor hacia A0. Enciende bajo 300 y apaga sobre 400.
2. Primero con un solo umbral: con el ruido, el LED parpadea en la penumbra. Después con dos.
3. Gráfico de la lectura con los dos umbrales y el estado de la luz.
4. La propia luz del LED puede llegar a la LDR y realimentar. Mando para acercarlos.

Queda terminado cuando: con ruido y luz fija cerca del umbral, la versión con histéresis no cambia de estado en un minuto simulado.
```

#### Prompt 24: Medidor de distancia

**Qué practicas:** Medir por tiempo de vuelo.

**Lleva:** Arduino Uno, HC-SR04, 3 LEDs con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 24 del laboratorio de electrónica: Medidor de distancia. Su identificador es hc-sr04, en el bloque 3.

Partes: Arduino Uno, HC-SR04, 3 LEDs con 220 Ω.

1. Pulso de 10 µs en TRIG y pulseIn en ECHO. Distancia = tiempo × velocidad del sonido / 2.
2. Un objeto se arrastra frente al sensor en 2D y 3D, de 2 a 400 cm. Se ve viajar el frente de onda.
3. Corrección por temperatura: 331,3 + 0,606·T m/s.
4. Tres LEDs según la distancia, como sensor de retroceso.
5. Fuera de rango no hay eco: pulseIn devuelve 0, y eso no significa 0 cm.

Queda terminado cuando: el error es menor que 1 cm entre 2 y 400 cm, y sin eco se informa «fuera de rango».
```

#### Prompt 25: Contador de 7 segmentos con 74HC595

**Qué practicas:** Ganar salidas con un registro de desplazamiento.

**Lleva:** Arduino Uno, 74HC595, display de 7 segmentos de cátodo común, 8 resistencias de 470 Ω, 2 pulsadores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 25 del laboratorio de electrónica: Contador de 7 segmentos con 74HC595. Su identificador es siete-segmentos, en el bloque 3.

Partes: Arduino Uno, 74HC595, display de 7 segmentos de cátodo común, 8 resistencias de 470 Ω, 2 pulsadores.

1. Tres pines: datos, reloj y retención. Muestra los 8 bits entrar uno por uno, en cámara lenta.
2. 470 Ω por segmento: unos 6 mA cada uno y cerca de 50 mA en total, bajo el límite de 70 mA del integrado.
3. Pulsadores para subir y bajar, con el antirrebote del proyecto 13.
4. Tabla de segmentos del 0 al 9 y A a F.
5. Fallas: orden de bits invertido, OE sin conectar a GND, MR sin conectar a 5 V.

Queda terminado cuando: los 16 símbolos se leen bien y el modelo del 74HC595 cumple su tabla de funcionamiento.
```

#### Prompt 26: Display de 4 dígitos multiplexado

**Qué practicas:** Mostrar varios dígitos con los mismos pines.

**Lleva:** Arduino Uno, display de 4 dígitos de cátodo común, 4 transistores 2N2222, 8 resistencias de 330 Ω, 4 de 1 kΩ.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 26 del laboratorio de electrónica: Display de 4 dígitos multiplexado. Su identificador es cuatro-digitos, en el bloque 3.

Partes: Arduino Uno, display de 4 dígitos de cátodo común, 4 transistores 2N2222, 8 resistencias de 330 Ω, 4 de 1 kΩ.

1. Segmentos en 2 a 9 y dígitos en 10 a 13, uno encendido a la vez, 2 ms cada uno.
2. Cronómetro con décimas usando millis().
3. Mando para bajar la velocidad hasta ver el barrido.
4. Fantasmas si no se apagan los segmentos antes de cambiar de dígito.
5. El brillo depende del tiempo encendido: con 4 dígitos, un cuarto.

Queda terminado cuando: a 2 ms no se ve parpadeo, a 50 ms sí, y el cronómetro no se atrasa en 10 minutos simulados.
```

#### Prompt 27: Alarma de movimiento PIR

**Qué practicas:** Combinar un sensor digital con estados.

**Lleva:** Arduino Uno, HC-SR501, buzzer, LED con 220 Ω, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 27 del laboratorio de electrónica: Alarma de movimiento PIR. Su identificador es pir, en el bloque 3.

Partes: Arduino Uno, HC-SR501, buzzer, LED con 220 Ω, pulsador.

1. Estados: desarmada, armando 10 s, armada, alarma y silenciada.
2. El PIR necesita cerca de un minuto para estabilizarse. Antes da avisos falsos.
3. Ajustes del módulo: sensibilidad, tiempo y disparo único o repetido.
4. Una persona cruza el cono de detección en 3D. Si se queda quieta, el PIR deja de verla.
5. Su salida es de 3,3 V y el Uno la lee como 1, porque su umbral es de 3 V. El margen es estrecho y se muestra.

Queda terminado cuando: la alarma suena solo armada y con movimiento, y se silencia con el pulsador.
```

#### Prompt 28: Humedad de suelo

**Qué practicas:** Calibrar un sensor.

**Lleva:** Arduino Uno, sensor capacitivo de humedad de suelo, LED RGB, resistencias de 220 Ω y 150 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 28 del laboratorio de electrónica: Humedad de suelo. Su identificador es humedad-suelo, en el bloque 3.

Partes: Arduino Uno, sensor capacitivo de humedad de suelo, LED RGB, resistencias de 220 Ω y 150 Ω.

1. Maceta en 3D con el sensor clavado. Se riega y se seca.
2. La salida baja cuando sube la humedad. Se calibran dos puntos: en seco y en agua.
3. Guarda la calibración como constantes y muestra el porcentaje con constrain().
4. Compara con el sensor resistivo, que se corroe por electrólisis si queda siempre alimentado.
5. Falla: calibración con los puntos al revés.

Queda terminado cuando: el porcentaje sigue la humedad de la maceta dentro de 5 puntos y nunca sale de 0 a 100.
```

#### Prompt 29: Gráficos en OLED

**Qué practicas:** Dibujar en una pantalla de puntos.

**Lleva:** Arduino Uno, OLED SSD1306 de 128x64, potenciómetro de 10 kΩ.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 29 del laboratorio de electrónica: Gráficos en OLED. Su identificador es oled, en el bloque 3.

Partes: Arduino Uno, OLED SSD1306 de 128x64, potenciómetro de 10 kΩ.

1. Pantalla con sus 8192 puntos reales. Se muestra lo que hay en memoria, y nada aparece hasta display().
2. El cuadro ocupa 1024 bytes, la mitad de la RAM del Uno. Medidor de memoria en la página.
3. Osciloscopio lento del potenciómetro, con ejes, y después un cubo que gira.
4. Texto, líneas, círculos y mapa de bits propio.
5. Fallas: dirección 0x3D en vez de 0x3C, y falta de memoria.

Queda terminado cuando: cada figura coincide punto por punto con una referencia, y el sketch avisa si la pantalla no responde.
```

#### Prompt 30: Matriz LED 8x8 con texto

**Qué practicas:** Manejar un integrado por SPI.

**Lleva:** Arduino Uno, módulo MAX7219 con matriz 8x8.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 30 del laboratorio de electrónica: Matriz LED 8x8 con texto. Su identificador es matriz-max7219, en el bloque 3.

Partes: Arduino Uno, módulo MAX7219 con matriz 8x8.

1. DIN, CS y CLK. Registros de decodificación, brillo, límite de barrido y apagado.
2. Texto deslizante escrito por la persona, con una fuente de 5x7 que incluye ñ y tildes.
3. Al encender trae basura hasta iniciar los registros.
4. Se encadenan hasta 4 módulos, y el código solo cambia la cantidad.
5. Falla: olvidar sacar el integrado del modo apagado.

Queda terminado cuando: el texto se lee completo, a velocidad pareja, con uno y con cuatro módulos.
```

### Bloque 4: Actuadores y control básico

#### Prompt 31: Servo con potenciómetro

**Qué practicas:** Controlar una posición con pulsos.

**Lleva:** Arduino Uno, servo SG90, potenciómetro de 10 kΩ, fuente externa de 5 V, condensador de 470 µF.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 31 del laboratorio de electrónica: Servo con potenciómetro. Su identificador es servo, en el bloque 4.

Partes: Arduino Uno, servo SG90, potenciómetro de 10 kΩ, fuente externa de 5 V, condensador de 470 µF.

1. Pulsos cada 20 ms, de 544 a 2400 µs con la librería Servo. Osciloscopio con el ancho del pulso.
2. El servo gira en 3D a su velocidad real, no salta.
3. Alimentación externa con GND común. Desde los 5 V de la placa, el arranque hunde la tensión y la reinicia.
4. Zona muerta para que no tiemble con el ruido del potenciómetro.
5. Fallas: sin GND común, y tope mecánico forzado.

Queda terminado cuando: el ángulo sigue al potenciómetro dentro de 2°, y las dos fallas dan su síntoma real.
```

#### Prompt 32: Motor DC con MOSFET

**Qué practicas:** Mandar una carga inductiva.

**Lleva:** Arduino Uno, IRLZ44N, motor de 6 V, diodo 1N5819, resistencias de 220 Ω y 10 kΩ, fuente externa de 6 V, potenciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 32 del laboratorio de electrónica: Motor DC con MOSFET. Su identificador es motor-mosfet, en el bloque 4.

Partes: Arduino Uno, IRLZ44N, motor de 6 V, diodo 1N5819, resistencias de 220 Ω y 10 kΩ, fuente externa de 6 V, potenciómetro.

1. Compuerta por 220 Ω, con 10 kΩ a GND para que el motor no parta mientras la placa enciende.
2. Modelo del motor con resistencia, inductancia, inercia y fuerza contraelectromotriz. El arranque pide varias veces la corriente nominal.
3. Diodo de rueda libre: sin él, al cortar aparece un pico que supera el máximo del MOSFET y lo daña.
4. Compara IRLZ44N con IRFZ44N: con 5 V en la compuerta, el segundo no conduce por completo y se calienta.
5. PWM desde el potenciómetro y velocidad en rpm.

Queda terminado cuando: las curvas de arranque salen del modelo, y quitar el diodo muestra el pico y su consecuencia.
```

#### Prompt 33: Inversión de giro con puente H

**Qué practicas:** Cambiar el sentido de un motor.

**Lleva:** Arduino Uno, TB6612FNG, L298N, motor de 6 V, fuente externa, 3 pulsadores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 33 del laboratorio de electrónica: Inversión de giro con puente H. Su identificador es puente-h, en el bloque 4.

Partes: Arduino Uno, TB6612FNG, L298N, motor de 6 V, fuente externa, 3 pulsadores.

1. Tabla de verdad: adelante, atrás, freno y rueda libre. STBY debe estar en alto.
2. Dibuja los cuatro interruptores del puente y el camino de la corriente en cada estado.
3. El TB6612 pierde pocas décimas de volt; el L298N, cerca de 2 V o más, que se van en calor.
4. Rampa al invertir, para no castigar el motor.
5. Compara con la inversión de giro del simulador industrial: allá es enclavamiento, aquí es lógica interna.

Queda terminado cuando: los cuatro estados se comportan como la tabla, y nunca conducen dos interruptores de la misma rama.
```

#### Prompt 34: Motor paso a paso

**Qué practicas:** Posicionar sin sensor.

**Lleva:** Arduino Uno, 28BYJ-48, módulo ULN2003, fuente externa de 5 V, potenciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 34 del laboratorio de electrónica: Motor paso a paso. Su identificador es paso-a-paso, en el bloque 4.

Partes: Arduino Uno, 28BYJ-48, módulo ULN2003, fuente externa de 5 V, potenciómetro.

1. Paso completo y medio paso. La vuelta son 2048 pasos en completo y 4096 en medio, con la reducción nominal de 64:1. La real es de 63,68:1 y deja un error pequeño por vuelta.
2. Con la librería Stepper los pines van en orden IN1, IN3, IN2, IN4. En otro orden, vibra y no gira.
3. Rotor y bobinas dibujados, para ver qué se energiza en cada paso.
4. Sobre unas 15 rpm pierde pasos.
5. Bobinas energizadas en reposo: se calienta. Agrega el apagado.

Queda terminado cuando: diez vueltas terminan donde deben, y el error de la reducción aparece y se puede corregir en el código.
```

#### Prompt 35: Relé con carga de 12 V

**Qué practicas:** Separar mando y potencia.

**Lleva:** Arduino Uno, módulo de relé de 5 V optoacoplado, lámpara de 12 V, fuente de 12 V, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 35 del laboratorio de electrónica: Relé con carga de 12 V. Su identificador es rele, en el bloque 4.

Partes: Arduino Uno, módulo de relé de 5 V optoacoplado, lámpara de 12 V, fuente de 12 V, pulsador.

1. Contactos COM, NA y NC. La carga va en NA, para que quede apagada sin mando.
2. El módulo se activa con nivel bajo: al partir la placa puede dar un golpe. Escribe HIGH antes de pinMode.
3. Dibuja el módulo por dentro: optoacoplador, transistor, diodo y bobina de unos 70 mA.
4. Sin módulo, un pin no puede mover la bobina: pide más de los 40 mA máximos.
5. Todo en 12 V. En la protoboard no se conectan 220 V, y se explica por qué.

Queda terminado cuando: la lámpara obedece al pulsador, y cada contacto se comporta bien con la bobina en ambos estados.
```

#### Prompt 36: Riego automático

**Qué practicas:** Cerrar un lazo con tiempos lentos.

**Lleva:** Arduino Uno, sensor capacitivo, bomba de 5 V, IRLZ44N, diodo, resistencias de 220 Ω y 10 kΩ, sensor de nivel, fuente externa.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 36 del laboratorio de electrónica: Riego automático. Su identificador es riego, en el bloque 4.

Partes: Arduino Uno, sensor capacitivo, bomba de 5 V, IRLZ44N, diodo, resistencias de 220 Ω y 10 kΩ, sensor de nivel, fuente externa.

1. Maceta con modelo de suelo: el agua tarda en llegar al sensor y se evapora con el tiempo.
2. Riega en pulsos de 3 s, espera la absorción y vuelve a medir. Sin espera, inunda.
3. Umbrales con histéresis: bajo 35 % riega, sobre 55 % se detiene.
4. Protecciones: estanque vacío y máximo de riegos por día, por si se suelta el sensor.
5. Reloj acelerado para ver una semana en un minuto.

Queda terminado cuando: en una semana simulada la humedad queda entre 30 y 60 %, y un sensor suelto no vacía el estanque.
```

#### Prompt 37: Ventilador según temperatura

**Qué practicas:** Configurar un temporizador a mano.

**Lleva:** Arduino Uno, ventilador de 4 cables de 12 V, TMP36, resistencia de 10 kΩ, fuente de 12 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 37 del laboratorio de electrónica: Ventilador según temperatura. Su identificador es ventilador, en el bloque 4.

Partes: Arduino Uno, ventilador de 4 cables de 12 V, TMP36, resistencia de 10 kΩ, fuente de 12 V.

1. El ventilador pide PWM de 25 kHz: Timer1 en fase correcta con TOP = 320. Muestra los registros y su significado.
2. Con los 490 Hz normales el ventilador zumba y responde mal.
3. Tacómetro de dos pulsos por vuelta, leído por interrupción con pull-up.
4. Curva: mínimo bajo 25 °C, máximo a 45 °C, y alarma si no gira cuando debe.
5. El calor del equipo baja con el flujo de aire.

Queda terminado cuando: la frecuencia medida es de 25 kHz, las rpm coinciden con el modelo y trabar el ventilador da alarma.
```

#### Prompt 38: Encoder rotatorio

**Qué practicas:** Leer cuadratura por interrupciones.

**Lleva:** Arduino Uno, encoder KY-040, OLED SSD1306.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 38 del laboratorio de electrónica: Encoder rotatorio. Su identificador es encoder, en el bloque 4.

Partes: Arduino Uno, encoder KY-040, OLED SSD1306.

1. Señales A y B desfasadas 90° en los pines 2 y 3. Dibuja el diagrama de cuadratura en vivo.
2. Decodificación por tabla de estados, que descarta los rebotes.
3. Variables volatile y lectura protegida con noInterrupts(). Muestra el error de leer un long a medias.
4. Menú en el OLED: girar elige y apretar entra.
5. Compara con lectura por sondeo, que pierde pasos si el loop se demora.

Queda terminado cuando: 1000 pasos rápidos, con rebote, cuentan 1000, y el sentido siempre es el correcto.
```

#### Prompt 39: Mando infrarrojo

**Qué practicas:** Decodificar un protocolo.

**Lleva:** Arduino Uno, receptor VS1838B, mando de 21 teclas, 3 LEDs con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 39 del laboratorio de electrónica: Mando infrarrojo. Su identificador es infrarrojo, en el bloque 4.

Partes: Arduino Uno, receptor VS1838B, mando de 21 teclas, 3 LEDs con 220 Ω.

1. Protocolo NEC: 9 ms, 4,5 ms y 32 bits. Uno largo o corto según la pausa: 1690 o 560 µs. Portadora de 38 kHz.
2. El mando se ve en pantalla y se aprieta. El osciloscopio muestra la trama y sus bits.
3. Primero un sketch que lista los códigos y después el que manda los LEDs.
4. Código de repetición al mantener la tecla.
5. El receptor entrega la señal invertida, y las lámparas pueden meter ruido.

Queda terminado cuando: las 21 teclas se leen, y una trama con un bit cambiado se rechaza por su complemento.
```

#### Prompt 40: Cerradura con teclado y clave

**Qué practicas:** Guardar datos y pensar en seguridad.

**Lleva:** Arduino Uno, teclado 4x4, servo SG90, buzzer, LCD I2C.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 40 del laboratorio de electrónica: Cerradura con teclado y clave. Su identificador es cerradura, en el bloque 4.

Partes: Arduino Uno, teclado 4x4, servo SG90, buzzer, LCD I2C.

1. Barrido de filas y columnas, dibujado mientras se aprieta.
2. La clave se cambia desde el teclado y queda en EEPROM. Escribe solo si cambió: cada celda aguanta unas 100 000 escrituras.
3. Tres intentos malos bloquean un minuto, y el bloqueo sobrevive a un reinicio.
4. La comparación recorre siempre todos los dígitos.
5. Botón interior para abrir siempre: nadie queda encerrado sin energía.

Queda terminado cuando: la clave sobrevive al corte, el bloqueo no se salta reiniciando y el teclado no pierde teclas.
```

### Bloque 5: Comunicación, memoria y microcontrolador

#### Prompt 41: Reloj con alarma

**Qué practicas:** Mantener la hora sin energía.

**Lleva:** Arduino Uno, DS3231, LCD I2C, buzzer, 3 pulsadores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 41 del laboratorio de electrónica: Reloj con alarma. Su identificador es reloj, en el bloque 5.

Partes: Arduino Uno, DS3231, LCD I2C, buzzer, 3 pulsadores.

1. DS3231 en 0x68, con precisión cercana a un minuto por año. Compara con millis(), que se corre mucho más.
2. Hora en BCD: muestra el registro y su conversión.
3. Pila CR2032: al cortar la energía, la hora sigue.
4. Alarma con repetición a los 5 minutos y ajuste con los pulsadores.
5. Dos equipos en el mismo bus I2C, con direcciones distintas.

Queda terminado cuando: la hora sobrevive a un corte, la alarma suena en su minuto y los años bisiestos se cuentan bien.
```

#### Prompt 42: Datalogger en tarjeta SD

**Qué practicas:** Guardar mediciones para analizarlas.

**Lleva:** Arduino Uno, módulo microSD, DS3231, TMP36, LED con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 42 del laboratorio de electrónica: Datalogger en tarjeta SD. Su identificador es datalogger, en el bloque 5.

Partes: Arduino Uno, módulo microSD, DS3231, TMP36, LED con 220 Ω.

1. SPI con CS en el pin 10. La tarjeta trabaja a 3,3 V: el módulo debe adaptar el nivel.
2. CSV con fecha, hora y temperatura. Se abre y se cierra en cada escritura, para no perder datos.
3. El archivo se puede bajar desde la página y abrir en Excel.
4. Nombres de 8 más 3 caracteres.
5. Fallas: tarjeta fuera, corte durante la escritura, memoria llena.

Queda terminado cuando: un día simulado con muestra cada minuto deja 1440 filas correctas, y un corte pierde a lo más una.
```

#### Prompt 43: Control de acceso RFID

**Qué practicas:** Identificar tarjetas y conocer sus límites.

**Lleva:** Arduino Uno, RC522, 3 tarjetas, módulo de relé, 2 LEDs con 220 Ω, buzzer.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 43 del laboratorio de electrónica: Control de acceso RFID. Su identificador es rfid, en el bloque 5.

Partes: Arduino Uno, RC522, 3 tarjetas, módulo de relé, 2 LEDs con 220 Ω, buzzer.

1. El RC522 trabaja a 3,3 V. Conectarlo a 5 V lo daña.
2. Lista de identificadores permitidos, y una tarjeta maestra que agrega o quita otras.
3. La tarjeta se acerca arrastrándola, con alcance de 3 a 5 cm.
4. Registro de accesos por el monitor serial.
5. Explica por qué el identificador solo no es seguro: se copia. Qué usar en una puerta real.

Queda terminado cuando: acepta las permitidas, rechaza las demás, y la maestra cambia la lista guardada en EEPROM.
```

#### Prompt 44: Control por Bluetooth

**Qué practicas:** Recibir órdenes por un puerto serie.

**Lleva:** Arduino Uno, HC-05, resistencias de 1 kΩ y 2 kΩ, 2 LEDs con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 44 del laboratorio de electrónica: Control por Bluetooth. Su identificador es bluetooth, en el bloque 5.

Partes: Arduino Uno, HC-05, resistencias de 1 kΩ y 2 kΩ, 2 LEDs con 220 Ω.

1. Teléfono simulado al lado del banco, con terminal y botones.
2. Divisor de 1 kΩ y 2 kΩ hacia el RX del módulo: 5 V bajan a 3,3 V.
3. SoftwareSerial en 10 y 11, para dejar libre el puerto USB.
4. Órdenes de texto terminadas en salto de línea, con respuesta y manejo de órdenes mal escritas.
5. Fallas: TX y RX sin cruzar, y velocidades distintas.

Queda terminado cuando: una ráfaga de 100 órdenes se responde completa, y una orden inválida no cambia nada.
```

#### Prompt 45: Enlace nRF24L01

**Qué practicas:** Unir dos placas por radio.

**Lleva:** 2 Arduino Uno, 2 nRF24L01, 2 condensadores de 47 µF, potenciómetro, servo.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 45 del laboratorio de electrónica: Enlace nRF24L01. Su identificador es nrf24, en el bloque 5.

Partes: 2 Arduino Uno, 2 nRF24L01, 2 condensadores de 47 µF, potenciómetro, servo.

1. El banco admite varias placas, cada una con su sketch.
2. El módulo va a 3,3 V con un condensador junto a sus patas. Sin él, se pierden paquetes al transmitir.
3. Dirección, canal, potencia y velocidad iguales en ambos lados. Paquetes de hasta 32 bytes, enviados como struct.
4. Mando de distancia y de interferencia: aparecen pérdidas y reintentos automáticos.
5. Si se corta el enlace, el receptor lleva el servo a una posición segura.

Queda terminado cuando: el servo sigue al potenciómetro de la otra placa, y al alejarla actúa la posición segura.
```

#### Prompt 46: Dos Arduinos por I2C

**Qué practicas:** Entender maestro y esclavo.

**Lleva:** 2 Arduino Uno, 2 resistencias de 4,7 kΩ, potenciómetro, LED con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 46 del laboratorio de electrónica: Dos Arduinos por I2C. Su identificador es i2c-dos, en el bloque 5.

Partes: 2 Arduino Uno, 2 resistencias de 4,7 kΩ, potenciómetro, LED con 220 Ω.

1. El maestro pide una lectura al esclavo 8 y le manda el brillo del LED.
2. Trama en pantalla: inicio, dirección, lectura o escritura, ACK, datos y parada.
3. Resistencias de 4,7 kΩ a 5 V y GND común.
4. Un int viaja en dos bytes: orden y armado correctos.
5. Fallas: esclavo ausente (sin ACK, con su código de error) y dirección repetida.

Queda terminado cuando: el dato va y vuelve sin errores, y cada falla se reconoce en la trama.
```

#### Prompt 47: Bus RS-485

**Qué practicas:** Comunicar equipos a distancia con ruido.

**Lleva:** 3 Arduino Uno, 3 MAX485, 2 resistencias de 120 Ω, 2 LEDs con 220 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 47 del laboratorio de electrónica: Bus RS-485. Su identificador es rs485, en el bloque 5.

Partes: 3 Arduino Uno, 3 MAX485, 2 resistencias de 120 Ω, 2 LEDs con 220 Ω.

1. Par diferencial A y B: la resta borra el ruido común. Osciloscopio con A, B y A − B.
2. Terminación de 120 Ω solo en los dos extremos. Con mando de largo del cable se ven las reflexiones.
3. DE y RE: solo uno habla a la vez. Soltar el bus antes de tiempo corta el último byte.
4. Trama propia con dirección, orden, datos y suma de verificación.
5. Topología de línea, no estrella.

Queda terminado cuando: con ruido y 500 m simulados las tramas llegan completas, y sin terminación aparecen errores.
```

#### Prompt 48: Telemetría LoRa

**Qué practicas:** Cambiar velocidad por alcance.

**Lleva:** 2 Arduino Uno, 2 módulos SX1278, 2 adaptadores de nivel, TMP36, OLED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 48 del laboratorio de electrónica: Telemetría LoRa. Su identificador es lora, en el bloque 5.

Partes: 2 Arduino Uno, 2 módulos SX1278, 2 adaptadores de nivel, TMP36, OLED.

1. El SX1278 no tolera 5 V: necesita adaptador de nivel desde el Uno.
2. Factor de dispersión de 7 a 12: más alcance y mucho más tiempo en el aire, calculado con la fórmula de Semtech.
3. Mapa con distancia y obstáculos, RSSI y SNR.
4. Nunca se transmite sin antena, porque daña la etapa de salida.
5. Paquete corto con identificador, contador y dato. El contador muestra lo perdido.
6. La banda y la potencia permitidas se confirman en la norma vigente de SUBTEL. No se citan de memoria.

Queda terminado cuando: el tiempo en el aire coincide con la fórmula, y subir el factor recupera un enlace perdido.
```

#### Prompt 49: Red 1-Wire

**Qué practicas:** Conectar varios sensores en un solo hilo.

**Lleva:** Arduino Uno, 4 DS18B20, resistencia de 4,7 kΩ.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 49 del laboratorio de electrónica: Red 1-Wire. Su identificador es one-wire, en el bloque 5.

Partes: Arduino Uno, 4 DS18B20, resistencia de 4,7 kΩ.

1. Cada sensor tiene un identificador de 64 bits. Un sketch los busca y los lista.
2. Una sola resistencia de 4,7 kΩ. Sin ella, no responde ninguno.
3. 12 bits tardan 750 ms: pide la conversión y sigue trabajando mientras tanto.
4. Verificación con CRC-8.
5. Sensores en lugares con temperatura distinta. Se asigna un nombre a cada identificador, no al orden en que aparece.

Queda terminado cuando: los cuatro se leen sin detener el programa, y agregar un quinto no cambia los nombres.
```

#### Prompt 50: ATmega328P en protoboard

**Qué practicas:** Hacer un Arduino propio.

**Lleva:** ATmega328P, cristal de 16 MHz, 2 condensadores de 22 pF, 3 de 100 nF, resistencia de 10 kΩ, LED con 220 Ω, Arduino Uno como programador, adaptador USB a serie.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 50 del laboratorio de electrónica: ATmega328P en protoboard. Su identificador es atmega-solo, en el bloque 5.

Partes: ATmega328P, cristal de 16 MHz, 2 condensadores de 22 pF, 3 de 100 nF, resistencia de 10 kΩ, LED con 220 Ω, Arduino Uno como programador, adaptador USB a serie.

1. Alimenta VCC y AVCC, y las dos patas GND. Un condensador de 100 nF en cada alimentación.
2. Reset con 10 kΩ, y 100 nF hacia DTR para la carga automática.
3. Graba el bootloader usando el Uno como ISP. Muestra los fusibles y su significado.
4. Correspondencia entre patas del integrado y pines de Arduino.
5. Fallas: sin cristal, con los fusibles pidiéndolo, no arranca; reset al aire, se reinicia solo.

Queda terminado cuando: el Blink del proyecto 11 corre en el integrado solo, y cada falla se diagnostica midiendo.
```

### Bloque 6: Audio, música y geometría

#### Prompt 51: Teclado sintetizador

**Qué practicas:** Leer muchas teclas y afinar.

**Lleva:** Arduino Uno, 13 pulsadores, 13 resistencias de 1 kΩ, resistencia de 10 kΩ, buzzer o parlante con 100 Ω, potenciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 51 del laboratorio de electrónica: Teclado sintetizador. Su identificador es teclado, en el bloque 6.

Partes: Arduino Uno, 13 pulsadores, 13 resistencias de 1 kΩ, resistencia de 10 kΩ, buzzer o parlante con 100 Ω, potenciómetro.

1. Una octava de Do a Do, 13 teclas en una escalera de resistencias hacia una sola entrada analógica.
2. Muestra la tensión de cada tecla y el margen entre vecinas.
3. Potenciómetro para la octava. Temperamento igual por defecto.
4. Con la escalera, dos teclas juntas dan una lectura falsa. Explica por qué y cómo lo evita una matriz con diodos.
5. Se toca con el teclado del computador y con varios dedos en el teléfono.

Queda terminado cuando: las 13 teclas se distinguen con ruido, y cada nota queda a menos de 5 centésimas de semitono.
```

#### Prompt 52: Theremin óptico

**Qué practicas:** Pasar de un sensor a una altura musical.

**Lleva:** Arduino Uno, 2 LDR, 2 resistencias de 10 kΩ, parlante con 100 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 52 del laboratorio de electrónica: Theremin óptico. Su identificador es theremin, en el bloque 6.

Partes: Arduino Uno, 2 LDR, 2 resistencias de 10 kΩ, parlante con 100 Ω.

1. Una mano da la altura y la otra el volumen, arrastrando su sombra sobre cada LDR.
2. La altura se percibe en proporciones: f = 110·2^(4x), no una recta en Hz.
3. Calibración automática de luz en los primeros 5 s.
4. Modo libre y modo con escala, que ajusta a la nota más cercana de una escala elegida.
5. Portamento con filtro exponencial.

Queda terminado cuando: el mismo gesto recorre la misma cantidad de octavas en cualquier zona, y se calibra con otra luz.
```

#### Prompt 53: Secuenciador de 8 pasos

**Qué practicas:** Mantener un pulso firme.

**Lleva:** Arduino Uno, CD4051, 74HC595, 9 potenciómetros de 10 kΩ, 8 LEDs con 1 kΩ, parlante, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 53 del laboratorio de electrónica: Secuenciador de 8 pasos. Su identificador es secuenciador, en el bloque 6.

Partes: Arduino Uno, CD4051, 74HC595, 9 potenciómetros de 10 kΩ, 8 LEDs con 1 kΩ, parlante, pulsador.

1. Los 8 potenciómetros entran por el CD4051 a un solo pin. Los 8 LEDs salen por el 74HC595.
2. Tempo de 40 a 240 BPM con el noveno potenciómetro. Los tiempos se acumulan desde el anterior, sin deriva.
3. Cada paso con nota, silencio y ligadura. Swing de 50 a 75 %.
4. Las notas se ajustan a un modo: mayor, menor, dórico, frigio, lidio, mixolidio.
5. Se guarda un patrón en EEPROM.

Queda terminado cuando: en 5 minutos el desfase es menor que 5 ms, y mover un potenciómetro no altera el pulso.
```

#### Prompt 54: Controlador MIDI USB

**Qué practicas:** Hablar con un DAW.

**Lleva:** Arduino Pro Micro, 4 potenciómetros de 10 kΩ, 4 pulsadores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 54 del laboratorio de electrónica: Controlador MIDI USB. Su identificador es midi, en el bloque 6.

Partes: Arduino Pro Micro, 4 potenciómetros de 10 kΩ, 4 pulsadores.

1. El ATmega32U4 se presenta como dispositivo MIDI. El ATmega328P del Uno no puede hacerlo por sí solo.
2. Mensajes de nota y de control, en bytes, con su significado en pantalla.
3. Histéresis en los potenciómetros: un valor quieto no debe mandar mensajes.
4. Monitor MIDI en la página y sonido. Si el navegador tiene Web MIDI, puede salir a un DAW real, con permiso de la persona.
5. Botón de pánico, que apaga todas las notas.

Queda terminado cuando: cada nota encendida tiene su apagado, y con todo quieto no sale ningún mensaje.
```

#### Prompt 55: Generador de funciones R-2R

**Qué practicas:** Construir un convertidor digital a analógico.

**Lleva:** Arduino Uno, 9 resistencias de 20 kΩ, 7 de 10 kΩ, MCP6002, resistencia de 1 kΩ, condensador de 10 nF, potenciómetro.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 55 del laboratorio de electrónica: Generador de funciones R-2R. Su identificador es r2r, en el bloque 6.

Partes: Arduino Uno, 9 resistencias de 20 kΩ, 7 de 10 kΩ, MCP6002, resistencia de 1 kΩ, condensador de 10 nF, potenciómetro.

1. Escalera de 8 bits en PORTD, que cambia los 8 a la vez. Los pines 0 y 1 son del puerto serie: se desconecta para cargar.
2. Seno, triángulo, diente de sierra y cuadrada, desde tabla y acumulador de fase.
3. Cada paso vale unos 19,5 mV. Osciloscopio con escalones y con la salida filtrada.
4. El seguidor con MCP6002 evita que la carga deforme la señal.
5. Resistencias de 5 % contra 1 %: aparecen saltos hacia atrás en el cambio de 127 a 128.

Queda terminado cuando: los 256 niveles suben sin retrocesos con 1 %, y la frecuencia coincide con la del acumulador de fase.
```

#### Prompt 56: Afinador cromático

**Qué practicas:** Encontrar la frecuencia de un sonido.

**Lleva:** Arduino Uno, micrófono MAX4466, OLED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 56 del laboratorio de electrónica: Afinador cromático. Su identificador es afinador, en el bloque 6.

Partes: Arduino Uno, micrófono MAX4466, OLED.

1. Autocorrelación con interpolación parabólica. Contar cruces por cero falla con armónicos, y se demuestra.
2. Muestreo de 9,6 kHz y 256 muestras, por la memoria del Uno.
3. Aguja con el error en centésimas: 1200·log2(f / f0). La4 regulable entre 415 y 446 Hz.
4. Fuentes: tono puro, cuerda simulada con armónicos y el micrófono real del equipo, solo si la persona lo permite. El audio no sale del navegador.
5. Afinaciones por instrumento: guitarra, violín, ukelele.

Queda terminado cuando: entre 80 y 1000 Hz el error es menor que 3 centésimas con cuerda simulada y ruido moderado.
```

#### Prompt 57: Analizador de espectro

**Qué practicas:** Ver un sonido por frecuencias.

**Lleva:** Arduino Uno, MAX4466, matriz WS2812B de 8x8, resistencia de 330 Ω, condensador de 1000 µF, fuente de 5 V y 4 A.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 57 del laboratorio de electrónica: Analizador de espectro. Su identificador es espectro, en el bloque 6.

Partes: Arduino Uno, MAX4466, matriz WS2812B de 8x8, resistencia de 330 Ω, condensador de 1000 µF, fuente de 5 V y 4 A.

1. FFT de 128 puntos con ventana de Hann. Muestra la señal, la ventana y el espectro.
2. 8 bandas en escala logarítmica, con caída suave de los picos.
3. Sobre la mitad de la frecuencia de muestreo aparece un tono falso. Se demuestra con un barrido.
4. 64 LEDs en blanco pleno piden cerca de 3,8 A: fuente aparte y límite de brillo en el código.
5. Resistencia en la línea de datos y condensador en la alimentación.

Queda terminado cuando: un tono de 1 kHz enciende su banda y no otra, y la corriente queda bajo el límite.
```

#### Prompt 58: Tanpura electrónica

**Qué practicas:** Sostener un bordón en afinación justa.

**Lleva:** Arduino Uno, potenciómetros de 10 kΩ (3), resistencia de 270 Ω, condensador de 100 nF, amplificador PAM8403, parlante, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 58 del laboratorio de electrónica: Tanpura electrónica. Su identificador es tanpura, en el bloque 6.

Partes: Arduino Uno, potenciómetros de 10 kΩ (3), resistencia de 270 Ω, condensador de 100 nF, amplificador PAM8403, parlante, pulsador.

1. Cuatro cuerdas en el orden tradicional: Pa, Sa, Sa y Sa grave. La quinta es 3:2 exacta, no la temperada.
2. Se eligen Ma o Ni en lugar de Pa, para los ragas que lo piden.
3. Sa regulable entre Do y Si, con ajuste fino en centésimas. Tempo del pulsado y volumen con los otros mandos.
4. Timbre con armónicos que se van abriendo, como el jawari del puente. Síntesis al estilo Mozzi, a 16 384 Hz, por el pin 9 con filtro de 270 Ω y 100 nF.
5. Compara la quinta justa con la temperada: difieren cerca de 2 centésimas y se oye un batido lento.
6. Pensada para acompañar la práctica de kirtan: parte y termina suave, y puede sonar sin límite de tiempo.

Queda terminado cuando: las proporciones son exactas dentro de la resolución del generador, y suena una hora sin cortes ni clics.
```

#### Prompt 59: Mandala LED

**Qué practicas:** Llevar geometría a luz.

**Lleva:** Arduino Uno, matriz WS2812B de 16x16, resistencia de 330 Ω, condensador de 1000 µF, fuente de 5 V y 10 A, encoder KY-040.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 59 del laboratorio de electrónica: Mandala LED. Su identificador es mandala, en el bloque 6.

Partes: Arduino Uno, matriz WS2812B de 16x16, resistencia de 330 Ω, condensador de 1000 µF, fuente de 5 V y 10 A, encoder KY-040.

1. Cada LED pasa a coordenadas polares una sola vez, en una tabla.
2. Simetría de orden n: el color depende de r y de θ módulo 2π/n. El encoder cambia n de 3 a 12.
3. Polígono regular en polares: r(θ) = a·cos(π/n) / cos((θ mod 2π/n) − π/n), con a como radio de la circunferencia circunscrita.
4. Figuras: polígonos inscritos que giran, estrellas, semilla de la vida y roseta. La página muestra la construcción con regla y compás de cada una.
5. 256 LEDs usan 768 bytes de RAM. Límite de brillo según la fuente.

Queda terminado cuando: la figura coincide consigo misma al girarla 360/n grados, y cada construcción se puede seguir paso a paso.
```

#### Prompt 60: Figuras de Lissajous

**Qué practicas:** Ver un intervalo musical como curva.

**Lleva:** Arduino Uno, 2 MCP4725, osciloscopio en modo XY, 3 potenciómetros de 10 kΩ, 2 resistencias de 4,7 kΩ.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 60 del laboratorio de electrónica: Figuras de Lissajous. Su identificador es lissajous, en el bloque 6.

Partes: Arduino Uno, 2 MCP4725, osciloscopio en modo XY, 3 potenciómetros de 10 kΩ, 2 resistencias de 4,7 kΩ.

1. x = sen(a·t), y = sen(b·t + δ). Una razón simple cierra la curva: octava 2:1, quinta 3:2, cuarta 4:3.
2. Los dos conversores en 0x60 y 0x61, con I2C a 400 kHz.
3. Osciloscopio XY en 3D, con persistencia del haz.
4. Desafina uno: la figura gira, y la velocidad del giro es el batido entre los tonos.
5. Se escuchan los dos tonos a la vez.

Queda terminado cuando: contar los toques con cada lado del rectángulo da la razón a:b en todos los intervalos ofrecidos.
```

### Bloque 7: Instrumentación y medición eléctrica

#### Prompt 61: Óhmetro autorrango

**Qué practicas:** Medir bien en varias décadas.

**Lleva:** Arduino Uno, resistencias de precisión de 100 Ω, 1 kΩ, 10 kΩ, 100 kΩ y 1 MΩ, LCD I2C, resistencias por medir.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 61 del laboratorio de electrónica: Óhmetro autorrango. Su identificador es ohmetro, en el bloque 7.

Partes: Arduino Uno, resistencias de precisión de 100 Ω, 1 kΩ, 10 kΩ, 100 kΩ y 1 MΩ, LCD I2C, resistencias por medir.

1. Cada referencia va a un pin. La que se usa queda como salida, y las demás como entrada de alta impedancia.
2. Rx = Rref·n / (1023 − n). Se elige el rango con la lectura más cercana a la mitad.
3. Gráfico del error según la lectura: crece en los extremos.
4. La salida del pin no es ideal: sus 25 Ω pesan en el rango de 100 Ω. Compénsalo.
5. Resistencias sorpresa: primero se leen por colores y después se miden.

Queda terminado cuando: de 10 Ω a 1 MΩ el error es menor que 3 %, y con las puntas abiertas o en corto lo indica.
```

#### Prompt 62: Capacímetro

**Qué practicas:** Medir un tiempo para conocer una capacidad.

**Lleva:** Arduino Uno, resistencias de 10 kΩ, 1 MΩ y 220 Ω, LCD I2C, condensadores por medir.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 62 del laboratorio de electrónica: Capacímetro. Su identificador es capacimetro, en el bloque 7.

Partes: Arduino Uno, resistencias de 10 kΩ, 1 MΩ y 220 Ω, LCD I2C, condensadores por medir.

1. Mide cuánto tarda en llegar al 63,2 % (cuenta 647). C = t / R.
2. 10 kΩ para microfaradios y 1 MΩ para nanofaradios, con cambio automático.
3. Descarga por 220 Ω antes de cada medición, y comprueba que quedó en cero.
4. Resta la capacidad parásita de la protoboard y del pin, medida sin condensador.
5. Código de tres cifras de los cerámicos: 104 son 100 nF.

Queda terminado cuando: de 1 nF a 1000 µF el error es menor que 5 %.
```

#### Prompt 63: Voltímetro y amperímetro DC

**Qué practicas:** Medir potencia y energía en continua.

**Lleva:** Arduino Uno, INA219, OLED, fuente de 12 V, cargas de prueba.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 63 del laboratorio de electrónica: Voltímetro y amperímetro DC. Su identificador es ina219, en el bloque 7.

Partes: Arduino Uno, INA219, OLED, fuente de 12 V, cargas de prueba.

1. Shunt de 0,1 Ω en el lado positivo. Hasta 26 V y 3,2 A, con resolución de 0,1 mA.
2. Tensión, corriente, potencia y energía acumulada en mWh.
3. Cargas: lámpara con su corriente de arranque, motor, LED y cargador de teléfono.
4. Falla: módulo en paralelo con la fuente en vez de en serie. Es un cortocircuito por el shunt.
5. Compara lado alto y lado bajo.

Queda terminado cuando: la energía de una carga conocida durante una hora simulada coincide dentro del 1 %.
```

#### Prompt 64: Trazador de curvas I-V

**Qué practicas:** Sacar la curva de un semiconductor.

**Lleva:** Arduino Uno, 2 MCP4725, MCP6002, resistencias de 100 Ω y 100 kΩ, diodos 1N4148, 1N5819, LEDs y 2N2222 por medir.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 64 del laboratorio de electrónica: Trazador de curvas I-V. Su identificador es trazador, en el bloque 7.

Partes: Arduino Uno, 2 MCP4725, MCP6002, resistencias de 100 Ω y 100 kΩ, diodos 1N4148, 1N5819, LEDs y 2N2222 por medir.

1. Barrido de tensión con un MCP4725 y corriente medida en 100 Ω.
2. Curvas de silicio, Schottky y LED rojo, verde y azul en el mismo gráfico.
3. En escala logarítmica la exponencial es una recta: de su pendiente sale el factor de idealidad.
4. Familia de curvas del 2N2222 con escalones de corriente de base. Ganancia medida en cada una.
5. Efecto de la temperatura: cerca de −2 mV por °C.

Queda terminado cuando: el factor de idealidad y la ganancia medidos coinciden con los del modelo dentro del 5 %.
```

#### Prompt 65: Frecuencímetro

**Qué practicas:** Usar la captura de un temporizador.

**Lleva:** Arduino Uno, 74HC14, resistencia de 10 kΩ, 2 diodos, LCD I2C, generador del proyecto 55.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 65 del laboratorio de electrónica: Frecuencímetro. Su identificador es frecuencimetro, en el bloque 7.

Partes: Arduino Uno, 74HC14, resistencia de 10 kΩ, 2 diodos, LCD I2C, generador del proyecto 55.

1. Timer1 captura en el pin 8 con resolución de 62,5 ns. Cuenta los desbordes.
2. Mide varios periodos en baja frecuencia y cuenta pulsos en alta. Explica dónde conviene cambiar.
3. Entrada con Schmitt y diodos de protección.
4. Error según la frecuencia, con ambos métodos en un gráfico.
5. El cristal de la placa tiene su propio error, en partes por millón.

Queda terminado cuando: de 0,5 Hz a 100 kHz el error es menor que 0,1 %.
```

#### Prompt 66: Inductómetro por resonancia

**Qué practicas:** Medir una bobina con un circuito LC.

**Lleva:** Arduino Uno, LM393, condensador de película de 2,2 µF, diodo 1N4148, resistencias de 150 Ω y 10 kΩ, bobinas por medir, LCD I2C.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 66 del laboratorio de electrónica: Inductómetro por resonancia. Su identificador es inductometro, en el bloque 7.

Partes: Arduino Uno, LM393, condensador de película de 2,2 µF, diodo 1N4148, resistencias de 150 Ω y 10 kΩ, bobinas por medir, LCD I2C.

1. Un pulso carga el circuito y queda oscilando. El LM393 lo convierte en cuadrada y pulseIn mide el semiperiodo.
2. L = 1 / (4π²·f²·C). Con 100 µH y 2,2 µF, cerca de 10,7 kHz.
3. Osciloscopio con la oscilación amortiguada. La resistencia de la bobina la apaga antes.
4. El condensador debe ser de película: un electrolítico falsea la medida.
5. Bobina con núcleo que se mueve: la inductancia cambia.

Queda terminado cuando: de 80 µH a 15 mH el error es menor que 5 %.
```

#### Prompt 67: Corriente AC en valor eficaz verdadero

**Qué practicas:** Medir alterna sin abrir el circuito.

**Lleva:** Arduino Uno, pinza SCT-013-000, resistencia de 33 Ω, 2 de 10 kΩ, condensador de 10 µF, LCD I2C.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 67 del laboratorio de electrónica: Corriente AC en valor eficaz verdadero. Su identificador es rms, en el bloque 7.

Partes: Arduino Uno, pinza SCT-013-000, resistencia de 33 Ω, 2 de 10 kΩ, condensador de 10 µF, LCD I2C.

1. Pinza de 100 A a 50 mA. Con 33 Ω, 100 A dan 2,33 V de pico, centrados en 2,5 V.
2. Valor eficaz desde las muestras, sobre ciclos completos de 50 Hz, quitando la componente continua.
3. Compara con un instrumento de valor medio: con una fuente conmutada, marca menos de lo real.
4. La pinza abraza un solo conductor. Con fase y neutro juntos marca casi cero.
5. El secundario de un transformador de corriente nunca queda abierto. Este modelo trae protección interna, y se explica.

Queda terminado cuando: con ondas seno, recortada y pulsante el error es menor que 2 % contra el cálculo exacto.
```

#### Prompt 68: Potencia y factor de potencia

**Qué practicas:** Medir potencia activa, reactiva y aparente.

**Lleva:** Arduino Uno, ZMPT101B, SCT-013-000, resistencias y condensador de polarización, OLED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 68 del laboratorio de electrónica: Potencia y factor de potencia. Su identificador es potencia-ac, en el bloque 7.

Partes: Arduino Uno, ZMPT101B, SCT-013-000, resistencias y condensador de polarización, OLED.

1. P es el promedio de v·i. S = Vrms·Irms. Factor de potencia = P / S.
2. Cargas: hervidor, motor en vacío y cargado, fluorescente y fuente conmutada.
3. Distingue desfase de distorsión: con la conmutada, el coseno de φ es casi 1 y el factor de potencia no.
4. Corrige el desfase entre los dos sensores con una carga resistiva.
5. Agrega un condensador al motor y mira subir el factor de potencia. Enlaza con calculo-eficiencia.js si comparte fórmulas.
6. El lado de 220 V del ZMPT101B va fuera de la protoboard, en caja, con fusible y aislación. En el simulador se dibuja así.

Queda terminado cuando: las cuatro magnitudes coinciden con el cálculo exacto dentro del 2 % en todas las cargas.
```

#### Prompt 69: Osciloscopio básico

**Qué practicas:** Muestrear, disparar y dibujar.

**Lleva:** Arduino Uno, TFT ILI9341, adaptador de nivel, resistencias de 1 MΩ y 100 kΩ, 2 diodos, 3 pulsadores.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 69 del laboratorio de electrónica: Osciloscopio básico. Su identificador es osciloscopio, en el bloque 7.

Partes: Arduino Uno, TFT ILI9341, adaptador de nivel, resistencias de 1 MΩ y 100 kΩ, 2 diodos, 3 pulsadores.

1. ADC con divisor 16: unas 77 000 muestras por segundo. Sirve hasta unos 10 kHz.
2. Disparo por nivel y flanco, base de tiempo y escala vertical.
3. Mide frecuencia, máximo, mínimo y valor eficaz.
4. Entrada con divisor y protección. El GND del instrumento es el del circuito que mide.
5. Sobre la mitad de la frecuencia de muestreo la onda dibujada es falsa. Se demuestra.

Queda terminado cuando: la onda queda quieta con el disparo, y sus medidas coinciden con la señal dentro del 5 %.
```

#### Prompt 70: Curva I-V de un panel

**Qué practicas:** Encontrar el punto de máxima potencia.

**Lleva:** Arduino Uno, panel de 10 W, IRLZ44N, MCP6002, MCP4725, INA219, resistencias de 100 kΩ y 22 kΩ, disipador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 70 del laboratorio de electrónica: Curva I-V de un panel. Su identificador es curva-panel, en el bloque 7.

Partes: Arduino Uno, panel de 10 W, IRLZ44N, MCP6002, MCP4725, INA219, resistencias de 100 kΩ y 22 kΩ, disipador.

1. Carga electrónica: el operacional ajusta el MOSFET hasta que el panel queda en la tensión pedida. Pedir corriente no sirve: sobre Isc el panel se desploma.
2. Barrido desde circuito abierto hasta cortocircuito, en menos de un segundo.
3. Curvas de corriente y potencia, con el punto máximo y el factor de forma.
4. Mandos de irradiancia y temperatura, con el modelo de un diodo. Sombra parcial con dos máximos.
5. El MOSFET disipa toda la potencia del panel: necesita disipador.
6. Relaciona con el simulador solar y su dimensionamiento.

Queda terminado cuando: Voc, Isc y el punto máximo coinciden con el modelo dentro del 3 % en tres condiciones.
```

### Bloque 8: IoT, redes y seguridad con ESP32

#### Prompt 71: Servidor web

**Qué practicas:** Mandar salidas desde un navegador.

**Lleva:** ESP32 DevKit, 4 LEDs con 100 Ω, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 71 del laboratorio de electrónica: Servidor web. Su identificador es servidor-web, en el bloque 8.

Partes: ESP32 DevKit, 4 LEDs con 100 Ω, pulsador.

1. Este proyecto trae el ESP32: placa en 2D y 3D, 3,3 V, int de 32 bits, PWM propio y red simulada.
2. Navegador simulado junto al banco, que carga la página servida por el sketch.
3. Pines que solo son entradas (34 a 39) y pines que deciden el arranque (0, 2, 12 y 15).
4. El estado se consulta en JSON y se sincroniza entre dos navegadores y el pulsador.
5. Cualquiera en la red puede mandar: muéstralo y agrega una clave. Sin cifrado, la clave se ve en la red.

Queda terminado cuando: los cuatro LEDs responden desde dos navegadores a la vez, y el estado siempre coincide.
```

#### Prompt 72: Estación meteorológica MQTT

**Qué practicas:** Publicar datos a muchos lectores.

**Lleva:** ESP32, BME280, LED con 100 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 72 del laboratorio de electrónica: Estación meteorológica MQTT. Su identificador es mqtt, en el bloque 8.

Partes: ESP32, BME280, LED con 100 Ω.

1. Broker simulado con temas, mensajes en vivo, retenidos, QoS y última voluntad.
2. Temas ordenados: lugar, equipo y magnitud. Mensajes en JSON con unidad y hora.
3. Presión reducida al nivel del mar con la altura del lugar.
4. Reconexión con esperas crecientes. Se corta el WiFi y el broker para probarla.
5. Suscripción a un tema de mando que enciende el LED.

Queda terminado cuando: tras un corte vuelve sola, y el broker avisa la desconexión con la última voluntad.
```

#### Prompt 73: Tablero de datos

**Qué practicas:** Guardar series de tiempo y leerlas.

**Lleva:** ESP32, BME280, sensor de luz BH1750.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 73 del laboratorio de electrónica: Tablero de datos. Su identificador es tablero-datos, en el bloque 8.

Partes: ESP32, BME280, sensor de luz BH1750.

1. Envía en line protocol de InfluxDB, por lotes, con hora de NTP.
2. En la página, base de series y tablero propios: promedios por ventana, máximos y alertas.
3. Sin red, guarda en memoria y manda lo pendiente con su hora original.
4. Entrega un archivo de Docker Compose con InfluxDB y Grafana para montarlo de verdad, sin claves escritas.
5. Retención: detalle por días y promedios por años.

Queda terminado cuando: un corte de dos horas no deja huecos, y el archivo de Compose es válido.
```

#### Prompt 74: Lectura de un medidor Modbus RTU

**Qué practicas:** Leer un equipo industrial.

**Lleva:** ESP32, MAX3485, medidor de energía Modbus, resistencia de 120 Ω, OLED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 74 del laboratorio de electrónica: Lectura de un medidor Modbus RTU. Su identificador es modbus-rtu, en el bloque 8.

Partes: ESP32, MAX3485, medidor de energía Modbus, resistencia de 120 Ω, OLED.

1. Trama en bytes: dirección, función, registro, cantidad y CRC-16. Se arma y se revisa en pantalla.
2. Tensión, corriente, potencia, energía y frecuencia en float de 32 bits, repartido en dos registros. Orden de palabras.
3. Mapa tipo SDM120, a 2400 baudios. Los registros se confirman en el manual del equipo antes de usarlos en terreno.
4. Fallas: A y B cruzados, dirección, velocidad y paridad equivocadas, y registro inexistente con su código de excepción.
5. El lado de 220 V del medidor va en el tablero, en riel DIN y con su protección, no en la protoboard.

Queda terminado cuando: las lecturas coinciden con el medidor, y cada falla se reconoce por la respuesta o por su ausencia.
```

#### Prompt 75: Gateway Modbus RTU a TCP

**Qué practicas:** Unir un bus industrial con una red.

**Lleva:** ESP32, MAX3485, 2 esclavos Modbus, resistencias de 120 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 75 del laboratorio de electrónica: Gateway Modbus RTU a TCP. Su identificador es gateway-modbus, en el bloque 8.

Partes: ESP32, MAX3485, 2 esclavos Modbus, resistencias de 120 Ω.

1. Puerto 502. Quita el CRC, agrega la cabecera MBAP de 7 bytes y conserva el identificador de transacción.
2. Varios clientes a la vez y un solo bus: cola de pedidos.
3. Esclavo mudo: responde la excepción 0x0B después de la espera.
4. Modbus no tiene clave ni cifrado. Muestra a un equipo cualquiera de la red escribiendo un registro, y las defensas: red separada, lista de equipos y solo lectura.
5. Cliente SCADA simulado en la página.

Queda terminado cuando: tres clientes reciben cada uno su respuesta, y con el modo solo lectura ninguna escritura llega al bus.
```

#### Prompt 76: Sensores ESP-NOW de bajo consumo

**Qué practicas:** Hacer que una pila dure años.

**Lleva:** 3 ESP32, 2 BME280, celda 18650 con regulador de baja caída.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 76 del laboratorio de electrónica: Sensores ESP-NOW de bajo consumo. Su identificador es esp-now, en el bloque 8.

Partes: 3 ESP32, 2 BME280, celda 18650 con regulador de baja caída.

1. Mensajes de hasta 250 bytes, por dirección MAC, sin router. Todos en el mismo canal.
2. Despierta, mide, envía y vuelve a dormir. Gráfico de corriente en el tiempo.
3. Autonomía calculada desde ese gráfico, con la autodescarga de la celda.
4. La placa de desarrollo gasta mucho más que el chip solo, por su regulador y su LED.
5. Cifrado entre pares y contador contra mensajes repetidos.

Queda terminado cuando: la autonomía informada coincide con integrar la corriente, y un mensaje repetido se descarta.
```

#### Prompt 77: Monitor de temperatura para tableros

**Qué practicas:** Detectar un borne flojo antes de que falle.

**Lleva:** ESP32, 4 DS18B20, resistencia de 4,7 kΩ, buzzer, LED con 100 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 77 del laboratorio de electrónica: Monitor de temperatura para tableros. Su identificador es monitor-tablero, en el bloque 8.

Partes: ESP32, 4 DS18B20, resistencia de 4,7 kΩ, buzzer, LED con 100 Ω.

1. Tablero en 3D reutilizando aparatos3d.js. Un borne flojo calienta con el cuadrado de la corriente.
2. Alarma por diferencia con el ambiente y entre fases, no solo por temperatura absoluta. Los límites los fija la persona, con el criterio del fabricante.
3. Aviso a Telegram con reconocimiento. Un aviso por evento, no uno por minuto.
4. El token no va en el código. Muestra cómo guardarlo aparte.
5. Los sensores van aislados y se instalan con el tablero sin tensión, bloqueado y verificado.

Queda terminado cuando: un borne flojo se avisa antes de llegar al límite, y un aumento parejo de carga no da falsa alarma.
```

#### Prompt 78: Analizador de canales WiFi

**Qué practicas:** Leer el espectro de una red.

**Lleva:** ESP32, OLED, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 78 del laboratorio de electrónica: Analizador de canales WiFi. Su identificador es wifi-canales, en el bloque 8.

Partes: ESP32, OLED, pulsador.

1. Escaneo de redes con canal, RSSI y tipo de cifrado. Ambiente simulado, con redes inventadas.
2. Barras por canal, con el ancho real: en 2,4 GHz solo 1, 6 y 11 no se pisan.
3. Recomienda un canal y dice por qué.
4. RSSI en dBm y su relación con la distancia y los muros, moviendo el equipo por una planta.
5. Solo escucha lo que las redes anuncian. No captura tráfico ni desconecta equipos.

Queda terminado cuando: el canal recomendado es el de menor interferencia en cinco escenarios preparados.
```

#### Prompt 79: Llave TOTP

**Qué practicas:** Entender el segundo factor.

**Lleva:** ESP32, DS3231, OLED, pulsador.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 79 del laboratorio de electrónica: Llave TOTP. Su identificador es totp, en el bloque 8.

Partes: ESP32, DS3231, OLED, pulsador.

1. RFC 6238: HMAC-SHA1 sobre el tiempo dividido en 30 s, y truncado a 6 dígitos. Cada etapa se ve en bytes.
2. Comprueba los vectores del RFC: con la clave de prueba y T = 59 s, el código de 8 dígitos es 94287082.
3. Clave en Base32, de ejemplo. Avisa que no se use una real en el simulador.
4. El reloj corrido invalida los códigos. Ventana de tolerancia del servidor.
5. Dónde vive la clave: la memoria del ESP32 se puede leer si no se cifra.

Queda terminado cuando: pasan todos los vectores SHA-1 del RFC 6238, y un corrimiento de 2 minutos rechaza el código.
```

#### Prompt 80: Nodo IoT endurecido

**Qué practicas:** Defender un equipo conectado.

**Lleva:** ESP32, BME280, LED con 100 Ω.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 80 del laboratorio de electrónica: Nodo IoT endurecido. Su identificador es iot-seguro, en el bloque 8.

Partes: ESP32, BME280, LED con 100 Ω.

1. TLS con certificado en ambos lados, con autoridad propia. Criptografía real del navegador (Web Crypto).
2. Actualización firmada: se rechaza un firmware alterado o más antiguo.
3. Arranque seguro y memoria cifrada. Los eFuses no se pueden deshacer, y se avisa antes de grabarlos.
4. Laboratorio con ataques preparados: intermediario, firmware falso, repetición y lectura de la memoria. Cada defensa se activa por separado y se ve qué detiene. Todo ocurre dentro del simulador.
5. Lista de revisión para un equipo real.

Queda terminado cuando: con todo activo fallan los cuatro ataques, y al quitar cada defensa pasa el que le corresponde.
```

### Bloque 9: Avanzado

#### Prompt 81: Control PID de temperatura

**Qué practicas:** Sintonizar un lazo cerrado.

**Lleva:** Arduino Uno, resistencia calefactora de 12 V, IRLZ44N, termistor NTC de 10 kΩ, resistencias de 10 kΩ y 220 Ω, OLED, fuente de 12 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 81 del laboratorio de electrónica: Control PID de temperatura. Su identificador es pid-temperatura, en el bloque 9.

Partes: Arduino Uno, resistencia calefactora de 12 V, IRLZ44N, termistor NTC de 10 kΩ, resistencias de 10 kΩ y 220 Ω, OLED, fuente de 12 V.

1. Planta con inercia y retardo. Escalón en lazo abierto para obtener ganancia, constante de tiempo y retardo.
2. Compara encendido y apagado, P, PI y PID en el mismo gráfico.
3. Sintonía por Ziegler-Nichols y por relé, y luego ajuste a mano.
4. Saturación del integrador y su corrección. Derivada sobre la medida, no sobre el error.
5. Corte independiente por sobretemperatura.

Queda terminado cuando: con la sintonía propuesta queda a menos de 0,5 °C sin pasarse más de 10 %, y resiste una corriente de aire.
```

#### Prompt 82: Control PID de velocidad

**Qué practicas:** Mantener las rpm con carga variable.

**Lleva:** Arduino Uno, TB6612, motor con encoder de 11 pulsos y reductor, potenciómetro, fuente externa.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 82 del laboratorio de electrónica: Control PID de velocidad. Su identificador es pid-velocidad, en el bloque 9.

Partes: Arduino Uno, TB6612, motor con encoder de 11 pulsos y reductor, potenciómetro, fuente externa.

1. Velocidad por conteo o por periodo, según las rpm. Muestra la resolución de cada uno.
2. Lazo cada 10 ms por temporizador, no por delay.
3. Prealimentación más PI. Efecto de cada ganancia ante un escalón de carga.
4. El freno se aplica con el dedo en 3D.
5. Límite de corriente al arrancar.

Queda terminado cuando: ante un 50 % más de carga vuelve a la consigna en menos de 0,5 s, sin oscilar.
```

#### Prompt 83: Seguidor solar de dos ejes

**Qué practicas:** Orientar un panel y medir la ganancia.

**Lleva:** Arduino Uno, 4 LDR, 4 resistencias de 10 kΩ, 2 servos, panel pequeño, INA219, fuente externa.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 83 del laboratorio de electrónica: Seguidor solar de dos ejes. Su identificador es seguidor-solar, en el bloque 9.

Partes: Arduino Uno, 4 LDR, 4 resistencias de 10 kΩ, 2 servos, panel pequeño, INA219, fuente externa.

1. Cuatro LDR separadas por una cruz. Compara pares y mueve cada eje, con zona muerta.
2. Sol con su recorrido real para la latitud y la fecha. Usa las ciudades de calculo-solar.js.
3. Compara la energía del día contra un panel fijo, y descuenta la de los servos.
4. Con nubes el sensor pierde el sol: cambia a posición calculada con la hora.
5. De noche vuelve al este. Con viento se pone horizontal.

Queda terminado cuando: en un día despejado sigue al sol dentro de 5°, y la ganancia contra el panel fijo sale del cálculo.
```

#### Prompt 84: Robot autobalanceado

**Qué practicas:** Unir sensores y estabilizar un sistema inestable.

**Lleva:** Arduino Uno, MPU6050, TB6612, 2 motores con encoder, batería de 7,4 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 84 del laboratorio de electrónica: Robot autobalanceado. Su identificador es autobalanceado, en el bloque 9.

Partes: Arduino Uno, MPU6050, TB6612, 2 motores con encoder, batería de 7,4 V.

1. Péndulo invertido con su física, en 3D. Se empuja con el dedo.
2. El giróscopo deriva y el acelerómetro tiembla. Filtro complementario y Kalman, comparados con el ángulo real.
3. Lazo cada 5 ms. Con más retardo, cae.
4. Lazo interior de ángulo y exterior de velocidad, para que no se vaya.
5. Zona muerta de los motores y corte si pasa de 40°.

Queda terminado cuando: se mantiene un minuto, se recupera de un empujón de 5° y queda en su lugar.
```

#### Prompt 85: Convertidor buck en lazo cerrado

**Qué practicas:** Regular una tensión con alta frecuencia.

**Lleva:** Arduino Uno, excitador de compuerta IR2104, 2 MOSFET IRLZ44N, bobina de 100 µH, condensador de 220 µF, INA219, divisor resistivo, fuente de 12 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 85 del laboratorio de electrónica: Convertidor buck en lazo cerrado. Su identificador es buck, en el bloque 9.

Partes: Arduino Uno, excitador de compuerta IR2104, 2 MOSFET IRLZ44N, bobina de 100 µH, condensador de 220 µF, INA219, divisor resistivo, fuente de 12 V.

1. De 12 a 5 V, 1 A, a 62,5 kHz con Timer1. Ciclo de trabajo cercano a 42 %.
2. Rizado de corriente de unos 0,47 A. Conducción continua sobre unos 0,23 A de carga.
3. Osciloscopio con el nodo de conmutación, la corriente de la bobina y la salida. Cámara lenta.
4. Lazo PI con límite de ciclo y arranque suave. Respuesta a un salto de carga.
5. La etapa de potencia va en placa, con el lazo de conmutación corto. En la protoboard queda solo el control.

Queda terminado cuando: la salida queda en 5 V ±2 % entre 0,3 y 1 A, y el rizado coincide con la fórmula dentro del 10 %.
```

#### Prompt 86: Cargador solar MPPT

**Qué practicas:** Sacar la mayor potencia de un panel.

**Lleva:** Arduino Uno, etapa buck del proyecto 85, panel de 20 W, batería de 12 V, 2 INA219, OLED.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 86 del laboratorio de electrónica: Cargador solar MPPT. Su identificador es mppt, en el bloque 9.

Partes: Arduino Uno, etapa buck del proyecto 85, panel de 20 W, batería de 12 V, 2 INA219, OLED.

1. Perturbar y observar: sube o baja el ciclo y mira si la potencia aumentó. Punto de trabajo sobre la curva, en vivo.
2. Tamaño del paso: uno grande es rápido y oscila; uno chico es preciso y lento.
3. Etapas de carga: máxima, absorción y flotación, con las tensiones del fabricante de la batería.
4. Compara la energía del día con un controlador PWM.
5. Nubes rápidas y sombra parcial, donde aparece una segunda cima. Un buck solo alcanza las que quedan sobre la tensión de la batería.
6. Protecciones: polaridad, sobretensión, sobrecorriente y corriente inversa de noche.

Queda terminado cuando: el rendimiento del seguimiento supera 97 % con sol estable, y cada etapa cambia donde corresponde.
```

#### Prompt 87: Inversor SPWM

**Qué practicas:** Formar una senoide con interruptores.

**Lleva:** Arduino Uno, 2 IR2104, 4 MOSFET IRLZ44N, 2 bobinas de 1 mH, condensador de 10 µF, carga de 12 V, fuente de 12 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 87 del laboratorio de electrónica: Inversor SPWM. Su identificador es spwm, en el bloque 9.

Partes: Arduino Uno, 2 IR2104, 4 MOSFET IRLZ44N, 2 bobinas de 1 mH, condensador de 10 µF, carga de 12 V, fuente de 12 V.

1. Tabla de seno y Timer1. Compara modulación bipolar y unipolar.
2. Tiempo muerto: sin él conducen los dos MOSFET de una rama y se queman.
3. Filtro LC: osciloscopio antes y después, y espectro con distorsión total.
4. Desde 12 V se obtienen hasta 8,5 V eficaces. Explica qué agrega un inversor comercial para llegar a 220 V.
5. No se conecta a la red. Un inversor conectado a red exige sincronismo, anti-isla y equipo autorizado.

Queda terminado cuando: la salida es de 50 Hz con distorsión menor que 5 % en carga nominal, y sin tiempo muerto aparece la falla.
```

#### Prompt 88: Control vectorial de un motor brushless

**Qué practicas:** Controlar torque con precisión.

**Lleva:** Arduino Uno, controlador trifásico DRV8313, motor de 7 pares de polos, sensor AS5600, imán, fuente de 12 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 88 del laboratorio de electrónica: Control vectorial de un motor brushless. Su identificador es foc, en el bloque 9.

Partes: Arduino Uno, controlador trifásico DRV8313, motor de 7 pares de polos, sensor AS5600, imán, fuente de 12 V.

1. Transformadas de Clarke y Park dibujadas con vectores que giran. En el marco dq todo queda quieto.
2. Alineación del sensor: ángulo eléctrico = 7 × ángulo mecánico, más el desfase.
3. Corriente en cuadratura con el imán: a 90° da el mayor torque. Mando para correr el ángulo y verlo caer.
4. Modos de torque, velocidad y posición, al estilo SimpleFOC. Con el dedo se sienten los topes virtuales.
5. Compara con la conmutación en seis pasos y su rizado de torque.

Queda terminado cuando: mantiene una posición con menos de 1° de error, y el rizado de torque es menor que en seis pasos.
```

#### Prompt 89: PLC casero

**Qué practicas:** Construir un controlador industrial.

**Lleva:** ESP32, 8 optoacopladores PC817, 8 resistencias de 2,2 kΩ y ½ W, módulo de 4 relés, MAX3485, fuente de 24 V.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 89 del laboratorio de electrónica: PLC casero. Su identificador es plc, en el bloque 9.

Partes: ESP32, 8 optoacopladores PC817, 8 resistencias de 2,2 kΩ y ½ W, módulo de 4 relés, MAX3485, fuente de 24 V.

1. Entradas de 24 V: (24 − 1,2) / 2200 ≈ 10 mA, y 0,24 W por resistencia. Aislación entre campo y lógica.
2. Ciclo de barrido: leer entradas, resolver, escribir salidas. Mide su tiempo.
3. Editor ladder con contactos, bobinas, temporizadores y contadores. Reutiliza lo que ya existe en industrial.js.
4. Tareas de FreeRTOS: barrido, comunicaciones y vigilancia. Perro guardián que lleva las salidas a reposo.
5. Prácticas: marcha y parada con retención, inversión de giro y estrella-triángulo, sobre los tableros del simulador industrial.
6. La parada de emergencia corta por cableado, no por programa.

Queda terminado cuando: las tres prácticas funcionan, el barrido es estable y una tarea bloqueada deja las salidas en reposo.
```

#### Prompt 90: Analizador de red trifásico

**Qué practicas:** Reunir todo en un instrumento.

**Lleva:** ESP32, ATM90E32, 3 transformadores de tensión, 3 pinzas de corriente, TFT, tarjeta microSD, MAX3485, DS3231.

**Copia y pega esto:**

```text
Lee primero hoja_de_ruta_electronica.md, en la raíz del repositorio, y sigue sus «Reglas comunes» y su «Arquitectura».

Construye el proyecto 90 del laboratorio de electrónica: Analizador de red trifásico. Su identificador es analizador-trifasico, en el bloque 9.

Partes: ESP32, ATM90E32, 3 transformadores de tensión, 3 pinzas de corriente, TFT, tarjeta microSD, MAX3485, DS3231.

1. Tensiones, corrientes, P, Q, S y factor de potencia por fase y total. Fasores en vivo.
2. Armónicos hasta el orden 25 y distorsión total. Confirma en la hoja de datos qué entrega el ATM90E32 y qué se calcula en el ESP32.
3. Con cargas no lineales, los armónicos triples se suman en el neutro. Muéstralo en la corriente de neutro.
4. Eventos: huecos, elevaciones, desbalance y secuencia de fases invertida, con registro en la tarjeta.
5. Datos por Modbus TCP y MQTT, con las defensas de los proyectos 75 y 80.
6. Lado de red en caja, con fusibles y aislación. Solo lo instala una persona con licencia, sin tensión.
7. Tablero final con las cargas de una plantilla del sitio, para analizar una obra real de punta a punta.

Queda terminado cuando: todas las magnitudes coinciden con el cálculo exacto dentro del 1 %, y los cuatro tipos de evento quedan registrados.
```

## Registro

Lo que se decidió y lo que quedó pendiente, por proyecto.

| Proyecto | Qué quedó | Pendiente |
|---|---|---|
| 1 | Motor de circuitos, banco, página, plano 2D, vista 3D y sus pruebas | Enlazar el laboratorio desde la portada cuando se decida publicar |
| 2 | Ramas serie y paralelo; experimentos con botón «Hazlo» y partes extra | Nada |
| 3 | Potenciómetro, graficador con tabla y panel de mandos | Nada |
| 4 | Pulsador de cuatro patas y sonda lógica que distingue una entrada al aire | Nada |
| 5 | Condensador con polaridad, osciloscopio y tiempo acelerado | Nada |
| 6 | Transistor con sus tres zonas y curva de colector contra base | Nada |
| 7 | LDR, mando de luz ambiente en 2D y 3D, y curva de encendido | Nada |
| 8 | NE555 modelado por dentro, osciloscopio por carriles y medición de frecuencia | Nada |
| 9 | Pulso medido, disparo sostenido y acople por condensador | Nada |
| 10 | Familia 74HC, entradas al aire, y el sumador completo como experimento | Nada |
| 11 | Compilador de sketches con tipos reales, placa Uno, editor, monitor y graficador serial | Los registros de temporizadores se agregan en el proyecto 37 |
| 12 | Máquina de estados, cruce animado y 100 toques al azar sin dos verdes | Nada |
| 13 | Contactos que rebotan, código inicial distinto de la solución y disparo del osciloscopio | Nada |
| 14 | PWM con flancos reales, frecuencia por pin y corrección gamma | Nada |
| 15 | LED RGB de cátodo y ánodo común, con el color que resulta de sus tres corrientes | Nada |
| 16 | Tres patrones con el mismo cableado y botón para repetir un grupo ya montado | Nada |
| 17 | Conversor de 10 bits con ruido, monitor a velocidad equivocada y gráfico de varias series | Nada |
| 18 | Tonos con Web Audio, buzzer activo y pasivo, y afinación medida nota por nota | Nada |
| 19 | Siete LEDs en forma de dado, azar con semilla y conteo de tiradas | Nada |
| 20 | Tres ritmos a la vez, botón al instante y desborde a los 49,7 días | Nada |
| 21 | Sensores analógicos, mando de temperatura y referencia interna de 1,1 V | Nada |
| 22 | Bus I2C, pantalla de 16x2 con dibujos propios, DHT22 y buscador de direcciones | Nada |
| 23 | Umbral doble, luz que tiembla y realimentación entre el LED y la LDR | Nada |
| 24 | Ultrasonido con tiempo de vuelo, objeto móvil y frente de onda en cámara lenta | Mover el objeto arrastrándolo sobre el dibujo; hoy se mueve con su perilla |
| 25 | Registro de desplazamiento modelado por flancos, display y cámara lenta de los bits | Nada |
| 26 | Barrido de dígitos con transistores, fantasmas medidos y cronómetro | Nada |
| 27 | Sensor con minuto de estabilización, cono de detección y máquina de estados | Los ajustes de sensibilidad y tiempo del módulo quedaron fijos |
| 28 | Maceta con sensor capacitivo o resistivo, y calibración hecha por la persona | Nada |
| 29 | Librería gráfica punto por punto, memoria del Uno y pantalla ampliada en la página | Nada |
| 30 | MAX7219 por registros, de uno a cuatro módulos, con ñ y tildes | Nada |
| 31 | Servo con velocidad real, picos de corriente, tierra común y tope mecánico | Nada |
| 32 | Motor con inercia y fuerza contraelectromotriz, picos inductivos y MOSFET a medio abrir | Nada |
| 33 | TB6612 y L298N con sus pérdidas, freno, rueda libre y rampa | Nada |
| 35 | Relé con optoacoplador, golpe al encender y circuitos aislados | El clic del relé no suena todavía |
| 34 | Rotor que sigue a las bobinas, pasos perdidos y la reducción real de 63,68 a 1 | Nada |
| 36 | Maceta con agua que demora en bajar, bomba, nivel y detección de sensor suelto | Nada |
| 37 | Temporizador 1 por registros, PWM de 25 kHz, tacómetro y caja que se calienta | Los modos de comparación sin PWM se agregan cuando un proyecto los pida |
| 38 | Cuadratura con rebotes, interrupciones y menú en la pantalla | La lectura de un long a medias se explica, pero el simulador no la reproduce |
| 39 | Protocolo NEC decodificado a mano, 21 teclas y tramas con error | Nada |
| 40 | Teclado por barrido, EEPROM con desgaste, bloqueo que sobrevive al reinicio y salida libre | La EEPROM se borra al recargar la página |
| 41 | DS3231 por registros BCD con pila, atraso de millis(), alarma con repetición y dos equipos en el bus | Nada |
| 42 | Archivos 8.3 que se bajan, cortes que pierden a lo más una fila y tarjeta fuera o llena | Nada |
| 43 | RC522 a 3,3 V, tarjetas que se arrastran, maestra y lista en EEPROM | Nada |
| 44 | Puerto serie bit a bit, divisor hacia RXD, teléfono con terminal y ráfaga de 100 órdenes | Nada |
| 46 | Esclavo con interrupciones, resistencias que suben el bus, trama con sus bits y dirección repetida | Nada |
| 45 | Dos placas por radio con reintentos, caída de tensión al transmitir, distancia, WiFi vecino y posición segura | Nada |
| 47 | Par trenzado como línea de transmisión con ecos y ruido, terminación, DE/RE y suma de verificación | La polarización del bus libre se supone puesta |
| 48 | Tiempo en el aire según Semtech, alcance por factor, adaptador de nivel y antena | La norma de SUBTEL queda por confirmar |
| 49 | Búsqueda por número de 64 bits, CRC-8, medición sin espera y un quinto sensor | Nada |
| 50 | Integrado suelto con fusibles, bootloader por ISP, carga por serie con DTR y fallas por diagnosticar | El programa ArduinoISP va en versión corta |
| 51 | Escalera de 13 teclas en un pin, temporizador 1 con menos de 2 centésimas de error, y se toca desde el computador | Nada |
| 52 | Manos que se arrastran, altura exponencial, calibración, escalas y portamento | Nada |
| 54 | Pro Micro con MIDIUSB, histéresis, pánico, monitor con bits y salida a un DAW con Web MIDI | La salida a un DAW real no se probó: aquí no hay puertos MIDI |
| 53 | Multiplexor y registro, pulso sin deriva, silencio, ligadura, swing, seis modos y patrón en EEPROM | Nada |
| 56 | Autocorrelación con menos de 3 centésimas de 80 a 1000 Hz, conversor libre con ISR, tres instrumentos y micrófono opcional | El micrófono real no se probó: aquí no hay uno |
| 55 | Escalera de 8 bits en el puerto D, cuatro ondas por acumulador de fase, seguidor, filtro y tolerancias | Corre más lento que el tiempo real: parte en cámara lenta |
| 57 | FFT de 128 puntos con ventana de Hann, ocho columnas, tono falso sobre la mitad del muestreo y límite de corriente | Nada |
| 58 | Cuatro cuerdas en afinación justa con razones exactas, jawari, Pa/Ma/Ni, amplificador con su perilla y sonido tomado del circuito | La hora completa se probó saltando el reloj, no de corrido |
| 60 | Dos conversores por I2C a 400 kHz, osciloscopio XY con persistencia, ocho intervalos y batido visible | Nada |
| 59 | 256 LEDs en polares con simetría de 3 a 12, límite de corriente y construcción con regla y compás calculada paso a paso | Nada |
| 62 | De 1 nF a 1000 µF bajo 5 %, descarga comprobada, capacidad parásita restada y código de tres cifras | Nada |
| 61 | Cinco referencias sin relés, error menor que 3 % de 10 Ω a 1 MΩ, puntas abiertas o en corto y resistencia sorpresa | Nada |
| 63 | INA219 en serie, cinco cargas con su comportamiento propio, energía de una hora dentro del 1 % y cortocircuito del shunt | Nada |
| 64 | Seis semiconductores, factor de idealidad por mínimos cuadrados bajo 5 %, familia de curvas del 2N2222 y −2 mV/°C | Nada |
| 65 | Captura del temporizador 1 y contador externo, 0,5 Hz a 100 kHz bajo 0,1 %, desbordes en su instante y reloj calibrado | Nada |
| 66 | LC con regla del trapecio, 80 µH a 15 mH bajo 5 %, núcleo móvil y condensador electrolítico como error | Nada |
| 67 | Pinza SCT-013 con su zener, seno, recorte y pulsos bajo 2 %, valor medio contra eficaz y fase con neutro | Nada |
| 68 | Cinco cargas de 220 V en caja cerrada, P, Q, S y FP bajo 2 %, cos φ aparte de la distorsión y compensación con condensador | Nada |
| 69 | TFT ILI9341 por SPI, conversión libre a 77 kS/s, disparo por nivel y flanco, medidas y onda falsa sobre el límite | Nada |
| 70 | Carga electrónica por tensión en vez de por corriente, que se desploma sobre Isc; Voc, Isc y Pmáx bajo 1 %, sombra con dos cimas | Nada |
| 71 | Placa ESP32, red WiFi simulada, navegador real en un marco aislado, estado en JSON, clave que se ve en la red y pines de arranque | Nada |
| 72 | Broker con temas, retenidos y última voluntad, presión al nivel del mar, hora por NTP y reconexión con esperas crecientes | Nada |
| 73 | Line protocol por lotes, un día simulado en segundos, corte de dos horas sin huecos, alertas, promedios por hora y archivo de Compose sin claves | Nada |
| 74 | Medidor en riel DIN con mapa tipo SDM120, puerto serie real del ESP32 con paridad, cinco fallas provocadas y trama explicada byte por byte | Nada |
| 75 | Tres clientes TCP con su transacción, un solo bus con fila, excepción 0x0B, solo lectura y un desconocido que manda detener el motor | Nada |
| 76 | Sueño profundo con memoria RTC, consumo por etapas, celda con autodescarga, cifrado entre pares y mensaje repetido descartado | Nada |
| 77 | Borne flojo por diferencia entre fases, un aviso por evento a Telegram con reconocimiento, token en la memoria de la placa y automático 3D de aparatos3d.js | Nada |
| 78 | Planta con muros y cinco lugares, potencia en miliwatts según cuánto se encima cada red, y recomendación entre 1, 6 y 11 | Nada |
| 79 | SHA-1, HMAC y Base32 escritos en el sketch, seis vectores del RFC 6238, cada paso en bytes y rechazo con el reloj corrido | Nada |
| 80 | ECDSA P-256 y SHA-256 de verdad, TLS con certificado en los dos lados, firmware firmado sin retroceso, órdenes con cuenta, eFuses con aviso y cuatro ataques preparados | Nada |
| 81 | Planta con dos inercias y retardo, comparación de cuatro controles, identificación en lazo abierto y por relé, tope a la integral y corte independiente | Nada |
| 82 | Motor con encoder y reductor, PWM de 20 kHz promediado en el puente, lazo por temporizador, prealimentación más PI y límite de corriente calculado | Nada |
| 83 | Sol real por latitud, mes y hora con calculo-solar.js, LDR con cruz, cálculo con nubes, protección por viento y ganancia neta contra un panel fijo | Nada |
| 84 | Péndulo invertido con motores y roce, MPU6050 con vibración y deriva, complementario contra Kalman, lazo de ángulo y de velocidad, empujones y caída por retardo | Los dos motores comparten canal: no gira |
| 85 | Rama promediada en el motor y conmutación detallada para el osciloscopio, tiempo muerto, arranque suave, salto de carga y excitador sin recarga | Nada |
| 86 | Perturbar y observar con recorrido, nube rápida, sombra con la zona que un buck alcanza, tres etapas de carga, noche sin descarga y día completo contra PWM | Con una batería de 12 V la cima falsa queda fuera del alcance del buck: se explica en vez de inventarla |
| 87 | Puente completo que conmuta flanco por flanco con tiempo muerto, unipolar y bipolar, filtro LC, espectro y distorsión total medidos en cada ciclo, y puente quemado sin tiempo muerto | Nada |

## Para retomar

Van 87 de 90 proyectos. Faltan el 88 (control vectorial), el 89 (PLC casero) y el 90 (analizador trifásico). Del 88 no hay código todavía, solo estas decisiones:

- `analogWrite()` en el Uno tiene que cambiar de frecuencia con el divisor en `TCCR1B` y `TCCR2B`. Hoy el simulador lo ignora.
- El DRV8313 se arma con tres ramas promediadas (`C.K`), como el buck del proyecto 85.
- El motor trae el imán y el AS5600 en una sola pieza, pegado en un ángulo cualquiera: el programa busca el desfase. Se arrastra con el dedo y se puede sujetar el eje.
- Un solo gráfico muestra las tres corrientes y las dos del marco dq.

Al terminar el 90, falta la revisión del bloque 9:

- Repetir las pruebas de los proyectos 1 al 82: los proyectos 86 y 87 cambiaron `banco-electronica.js` y `placa-arduino.js`.
- Correr `test_electronica_arduino.js`, y las pruebas de página del 84 al 90 más `mano2d`, `mano3d`, `objetos` y `navegador`.
- Mirar las láminas en 2D y 3D del 87 al 90.
- Repetir las pruebas antiguas del sitio y armarlo en una copia.
| 88 | Motor de 7 pares de polos con AS5600, alineación y sentido automáticos, Park y Clarke dibujados, torque, velocidad, posición y topes virtuales, y rizado contra seis pasos | Controla la tensión, no la corriente medida |
| 89 | Barrido de 10 ms en tareas de FreeRTOS, editor de contactos con el formato de industrial.js, temporizadores y contadores, Modbus RTU, vigilancia con prioridad, tres prácticas y emergencia por cableado | El programa cargado no sobrevive a un reinicio de la placa |
| 90 | Obra real tomada de las plantillas y del cálculo de cargas, ATM90E32 por SPI, armónicos al 25 en el ESP32, neutro con terceros sumados, cuatro eventos en microSD, y datos por Modbus TCP, RS-485 y MQTT con TLS | Confirmar en la hoja de datos del ATM90E32 que no entrega distorsión: no se pudo abrir desde aquí |
