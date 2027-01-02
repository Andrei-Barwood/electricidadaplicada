# Electricidad Aplicada

Once simuladores. Diecisiete pasos de proyecto. Siete aparatos en 3D.

[electricidadaplicada.app](https://electricidadaplicada.app)

**Descargar la app:** [Android (APK)](https://github.com/Andrei-Barwood/electricidadaplicada/releases/latest/download/Electricidad-Aplicada.apk) · [Mac (.app)](https://github.com/Andrei-Barwood/electricidadaplicada/releases/latest/download/Electricidad-Aplicada-macos.zip)

Snocomm. Geometría de la corriente. Todo se calcula en el navegador: sin cuenta y sin servidor propio. El proyecto acompaña una instalación eléctrica chilena desde el cuadro de cargas hasta el mantenimiento, según los pliegos RIC de la SEC, y los simuladores enseñan a montarla con las manos.

Material de apoyo académico. No sustituye los pliegos vigentes, los catálogos, los ensayos en terreno ni la licencia SEC.

---

## Simuladores

| Simulador | Qué se practica |
|---|---|
| [Hogar](simulador.html) | 72 conexiones domiciliarias en cuatro dificultades: 16 básicas, 22 medias, 20 avanzadas y 14 de taller. 9/12, 9/15, 9/32, 9/24, cruzamientos, timbres, enchufes y diagnóstico. |
| [Ejecución](ejecucion.html) | El montaje completo de las 49 plantillas, de la tierra a la energización. |
| [Empalmes](empalmes.html) | 27 laboratorios en 3D con todo el RIC N°01 y las normas de SAESA: terreno, acometida, cajas monofásicas y trifásicas, tierra, recinto de un edificio y el día de conectar. En cada tema decides, montas y encuentras una falla. |
| [Tableros](tableros.html) | 27 laboratorios en 3D con el RIC N°02: qué tableros hacen falta, dónde van, gabinete, barras, el tablero de la casa, distribución por servicios, medida por fase, transferencia y el día de la entrega. |
| [Industrial](industrial.html) | 38 prácticas de fuerza y mando: 24 de control y 14 de PLC, con inversión de giro, estrella-triángulo, relé térmico y variador. |
| [Solar](simulador-solar.html) | 24 instalaciones: strings, microinversores, inyección cero, baterías, aisladas y trifásicas. |
| [Eólico](simulador-eolico.html) | 24 instalaciones: turbina, freno, rectificador, bombeo, viento con sol y trifásicas. |
| [En contexto](simulador-guia.html) | 27 circuitos de la guía de 288 ejercicios (sensores, fotovoltaico y lazo de 4 a 20 mA), cada uno en un lugar distinto: automotriz, ciberseguridad, sonido, minería, medicina y otros. |
| [Hospital](hospital.html) | 89 casos en dos aventuras, Cyberia (48) y Hob Mills × Celeste Mirage (41), con una [biblioteca](biblioteca-hospital.html) de 26 referencias. |
| [Subestaciones](SubstationTopologySim/README.md) | 18 topologías que se montan pieza por pieza en un patio 3D, con enclavamientos, contingencia N-1, costos de ciclo de vida y el proyecto completo en DXF. |
| [Electrónica](electronica.html) | 90 proyectos en protoboard, del primer LED a un analizador de red trifásico, en 2D y 3D. Los programas de Arduino y ESP32 se editan y corren de verdad sobre el circuito simulado. |

Hogar, Industrial, Solar, Eólico y Ejecución se cablean en plano 2D o en tablero 3D. En Hogar, Industrial y Ejecución, el plano 2D está adaptado para usarlo con el dedo, en el teléfono.

Subestaciones se arma en plano unifilar o en un patio 3D: el mismo unifilar acostado en el suelo, con cada equipo en sus tres fases.

Abre en modo guiado. El patio parte vacío y cada topología se monta en orden de obra: malla de tierra, barras, cada paño, puesta en servicio. Cada paso dice dónde va la pieza, para qué sirve y, si corresponde, qué pasa si falta y qué punto de la norma la pide. Una pieza se puede dejar fuera para ver qué provoca. Al final se hace la maniobra que justifica esa topología, como sacar un interruptor a mantenimiento sin cortar la carga.

En modo libre la topología llega completa, para moverla y cambiarla. Se opera desde el mando de cada interruptor y seccionador, y se ve qué bloquea una maniobra y qué cargas se pierden con una falla. Las medidas son ilustrativas: no es un plano de disposición.

### Cuando un cable queda mal puesto

Un circuito que enciende no siempre está bien conectado. En Hogar, Industrial, Solar, Eólico, En contexto y Ejecución, una conexión equivocada no se da por buena aunque la carga funcione, y el estado dice qué está mal. Algunos ejemplos:

- **Dos fases en vez de fase y neutro:** la ampolleta queda sin tensión o recibe 380 V, según de qué fases vengan.
- **El interruptor corta el neutro:** la luz se apaga igual, pero el portalámparas sigue con tensión.
- **La tierra hace de neutro:** la carga funciona, y el diferencial abre.

Un cableado equivalente, por otro camino o en otro orden, se acepta. En Electrónica, si el circuito funciona pero no es el de la solución, la tarjeta nombra los dos bornes que quedaron unidos.

### Circuitos en su contexto

Un simulador por cada uno de los 24 bloques de la guía y un integrador por taller. Arriba, una maqueta 3D del lugar; abajo, el tablero que se cablea de borne a borne. Lo tendido se resuelve por análisis nodal, así que un error tiene su consecuencia: el fusible se funde, el lazo se queda sin tensión o el controlador se quema.

- **Puesta en marcha:** pruebas que ponen el circuito a trabajar, y aceptan cualquier cableado equivalente.
- **Multímetro:** tensión con energía, resistencia sin energía y pinza sobre cualquier cable.
- **Buscar una falla:** un cable queda cortado o flojo sin que se note, y se encuentra midiendo.
- **Calcula:** tres ejercicios de la guía por caso, con su desarrollo.

La alterna se trabaja con valores eficaces y las cargas, por su impedancia. Las pruebas están en `test_circuito_guia.js` y `test_casos_guia.js`, que admite `sensores`, `solar` o `lazo` para correr un taller a la vez.

### Ejecución de obras

Cada obra sale de su plantilla: si cambia la plantilla, cambia la práctica. Va de la cabaña de 2,9 kW a la planta de quesos de 491,1 kW, e incluye tableros trifásicos, motores, subtableros, conductores en paralelo, transferencia, sistema IT, ascensores, piscinas y cargadores de auto. Tiene cuatro modos:

- **Guiado:** indica el paso que sigue.
- **Libre:** se monta sin guía y se revisa cuando se quiera.
- **Diagnóstico:** la obra trae una o dos fallas ocultas, de 17 tipos, que se encuentran midiendo. Cada falla tiene un código para repetirla o compartirla.
- **Examen:** se monta una parte desde cero y las observaciones llegan al entregar. Una falta grave de seguridad impide aprobar.

Las pruebas siguen el orden del RIC N°19. En [Mi avance](avance.html) están la ruta de las 49 obras, los errores que más se repiten, los exámenes, una constancia en PDF y el respaldo de la práctica.

### Laboratorios de empalmes y de tableros

Cada pliego tiene nueve temas con tres laboratorios: 27 de empalmes (RIC N°01) y 27 de tableros (RIC N°02). En los de terreno se ubican cosas en una escena a escala: arrastras el medidor, tensas el cable, subes el tablero o separas las barras, y las medidas cambian mientras lo haces. En los de caja se cablea de borne a borne, y los aparatos responden como lo harían de verdad:

- El medidor registra 100 % si está bien, −100 % si quedó al revés y un tercio si un transformador de corriente resta.
- Los diferenciales abren si les cruzas los neutros.
- La central de medida muestra la corriente que le llega, aunque sea la de otra fase.

En todos:

- **Revisar** dice qué no cumple, qué provoca y en qué punto está escrito. En los de falla solo dice qué provoca.
- **Pista** muestra el paso que sigue. Con un segundo toque, lo hace.
- **Láminas A1** de cada laboratorio resuelto: planos, unilineal, conexiones y conexionado.
- **Manual en PDF** por pliego, para llevarlo a terreno. Las respuestas van al final.

Los de empalmes usan las normas constructivas de SAESA de noviembre y diciembre de 2026. En otra zona corresponden las de su distribuidora.

### Láminas A1 en DXF, PDF y Excel

Al completar un ejercicio aparece «Exportar láminas A1». En Subestaciones el botón está siempre arriba, y en [Vehículos](recarga.html), desde el primer cargador. Baja un ZIP con el mismo proyecto en tres archivos:

- **PDF**, con una hoja de 841 × 594 mm por lámina.
- **DXF** en formato 2010, que abren AutoCAD y la mayoría de los CAD. Cada lámina es una presentación A1, lista para trazar en 1:1 con `DWG To PDF.pc3`.
- **XLSX**, con la tabla de conexionado.

Las láminas siguen el formato del RIC N°18: márgenes, rotulación, espacio para el timbre y el croquis, y cuadro de modificaciones. Todo proyecto trae:

- **Diagrama unilineal**, con el esquema del anexo 18.5: distribuidora, límite de propiedad, empalme, tierras, alimentador, tablero, protecciones y circuitos numerados. Sale de seguir los cables desde la fuente hasta cada carga.
- **Diagrama de conexiones**, de borne a borne, con cada cable numerado.
- **Tabla de conexionado**, que compara lo cableado con el plano: qué coincide, qué equivale por otro camino, qué falta y qué sobra.

La tabla también se baja sola, a medio cablear, para ver cuánto falta. En el examen y en el diagnóstico de Ejecución no se ofrece.

| Simulador | Qué trae además |
|---|---|
| Hogar | Cuadro de cargas de alumbrado, según el anexo 18.4 |
| Industrial | Cuadro de fuerza y, si hay PLC, su programa en ladder |
| Solar y Eólico | Equipos, conductores y protecciones con su norma |
| Ejecución | Unilineal de cada tablero, partidor, sala IT y transferencia, y los cuadros de cargas y alimentadores |
| Hospital | La solución de cada caso como instalación, con la tabla para marcar en terreno |
| Vehículos | El unilineal y los cuadros que pide la Instrucción Técnica TE6 de 2026, según las tres formas de conectarse del RIC N°15 |
| Subestaciones | Planta, cortes, vista de barras, fundaciones y malla de tierra a escala, y el trifilar |

Son ejercicios: no reemplazan el proyecto ni la declaración ante la SEC. Lo que un ejercicio no define, como el largo de un alimentador en Hogar, queda dicho en la lámina. Las subestaciones de alta tensión no se rigen por los RIC (RIC N°18, 5.9), así que ahí se usa solo su formato.

El DXF lo escribe [ezdxf](https://ezdxf.mozman.at) dentro del navegador, con Python en WebAssembly ([Pyodide](https://pyodide.org)). Son unos 10 MB que se bajan solo al exportar.

---

## Proyecto eléctrico

Cada paso retoma lo que se ingresó en el anterior.

| Etapa | Pasos |
|---|---|
| **Proyecto** | [Documentos](documentos.html) que exige el RIC N°18 según la potencia · [Cargas](cargas.html), demanda y empalme · [Alimentadores](alimentadores.html), ducto y caída de tensión · [Iluminación](iluminacion.html) (RIC N°10) |
| **Seguridad** | [Cortocircuito](cortocircuito.html) y poder de corte · Puesta a [tierra](tierra.html): sondeo, electrodo y contactos indirectos · [Protecciones](protecciones.html), coordinación y selectividad · [Emergencia](emergencia.html) (RIC N°08) |
| **Energía** | [Solar](solar.html) (RGR N°02/2024) · [Eólica](eolica.html) (RGR N°03/2020) · [Eficiencia](eficiencia.html) en edificios (RIC N°14) |
| **Especial** | Recintos [médicos](recintos.html), [ascensores](ascensores.html) y [piscinas](piscinas.html) (RIC N°11) · Recarga de [vehículos](recarga.html) (RIC N°15 de 2024 y trámite TE6) |
| **Entrega** | [Verificación](verificacion.html) inicial con fotos (RIC N°19) · [Memoria](explicativa.html) explicativa y cubicación (RIC N°18) · [Mantenimiento](mantenimiento.html), con calendario para el teléfono (RIC N°17) |

Para no partir de cero hay [49 plantillas](plantillas.html) de la Región de Los Ríos, de 3 a 500 kW en baja tensión: 25 obras comunes y 24 establecimientos de salud. Sus valores son típicos y se cambian por los de cada obra.

Las memorias salen en PDF, con criterio normativo, fórmula, sustitución numérica y verificación. Solar y Eólica traen datos de 22 ciudades, de Arica a Punta Arenas.

---

## Componentes en 3D

Se giran, se desarman y se ven actuar.

- **En la casa:** [interruptor 9/12](interruptor-912.html), [conmutador 9/24](conmutador-924.html), [automático 10 A](automatico.html) y [diferencial 30 mA](diferencial.html).
- **En el tablero industrial:** [contactor K1](contactor.html), [relé térmico F2](rele-termico.html) y [motor trifásico M1](motor.html).

---

## Datos y documentos

- El proyecto, la práctica y las fotos quedan solo en el navegador. Si se borran los datos del sitio, se pierden: conviene guardar una copia.
- El proyecto se guarda y se abre como archivo JSON, con sus fotos. La práctica tiene su propio respaldo en «Mi avance» y nunca modifica el proyecto.
- El tema día o noche sigue al sistema, o se elige a mano.
- Las memorias en PDF, las láminas A1 y el diagrama industrial llevan el crédito «Autor: Andres Barbudo Rodriguez - Snocomm».

---

## App para Mac

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="app/icono/compilado/vista/Dark.png" />
  <img src="app/icono/compilado/vista/Default.png" alt="Ícono de la app: una onda blanca en un hexágono celeste, sobre un disco dorado y un fondo violeta" width="128" />
</picture>

Todo el sitio en un solo ejecutable de Swift, sin conexión. Está en [Releases](https://github.com/Andrei-Barwood/electricidadaplicada/releases), para macOS 12 o superior, Apple Silicon e Intel: como `.app` o como binario suelto.

```sh
curl -L https://github.com/Andrei-Barwood/electricidadaplicada/releases/latest/download/electricidad-aplicada-macos.tar.gz | tar xz
```

```sh
./electricidad-aplicada
```

| Orden | Qué hace |
|---|---|
| `electricidad-aplicada` | abre la app en su ventana |
| `electricidad-aplicada simulador` | parte en esa página |
| `electricidad-aplicada --servidor` | la sirve en `127.0.0.1:8417` y abre el navegador |
| `electricidad-aplicada --probar` | abre todas las páginas y comprueba que funcionen |
| `electricidad-aplicada --ayuda` | las demás opciones |

### Autorizarla desde la terminal

La app no está notarizada por Apple. Si se baja con el navegador, macOS la marca en cuarentena y no la deja abrir. Con `curl` no pasa.

Para autorizar la `.app`, primero se arrastra a Aplicaciones y luego:

```sh
xattr -dr com.apple.quarantine "/Applications/Electricidad Aplicada.app"
```

```sh
open "/Applications/Electricidad Aplicada.app"
```

Para autorizar el binario suelto, desde la carpeta donde quedó:

```sh
xattr -d com.apple.quarantine electricidad-aplicada
```

Si responde `No such xattr`, no estaba en cuarentena y ya se puede abrir. No hace falta `sudo` ni desactivar Gatekeeper: la orden autoriza solo ese archivo. Conviene usarla únicamente con lo bajado de [Releases](https://github.com/Andrei-Barwood/electricidadaplicada/releases), porque se salta la revisión de macOS.

Sin terminal, se intenta abrir la app y después se permite en Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente.

### Datos

La app guarda sus datos aparte del navegador. Un proyecto se lleva de uno a otro con «Guardar proyecto» y «Abrir».

### Actualizarla

En el menú **Electricidad Aplicada → Buscar actualizaciones**, desde la 1.3.0. Baja la última publicada, comprueba su huella SHA-256 y su firma, se reemplaza y se vuelve a abrir. Se conecta solo cuando se le pide.

Desde un clon del repositorio, sin bajar nada de Releases:

```sh
bash update.py
```

Trae los cambios, compila, cambia la app de Aplicaciones y el comando de la terminal, y si algo falla deja la versión anterior. Antes de reemplazar espera a que cierres la app y copia tus datos en `~/Library/Application Support/Electricidad Aplicada/`; al final compara archivo por archivo que sigan iguales.

Para ver qué hay instalado, sin cambiar nada:

```sh
bash update.py --revisar
```

### Compilarla

El script instala lo que falte (herramientas de Xcode, Homebrew y Ruby), compila en `app/salida/` y deja el comando en `~/.local/bin`:

```sh
./app/instalar.sh
```

El ícono está en `app/icono/icono.icon`, el formato de Icon Composer, y lo dibuja `node app/icono/dibujar.js`. Al subir un cambio a una rama, GitHub lo compila con Xcode 26 y guarda el resultado en `app/icono/compilado/`; por eso el script no necesita Xcode completo.

En Linux exige Swift y Ruby ya instalados, y el binario funciona solo como servidor.

Para publicar una versión se sube el número en `app/Info.plist`, se ajusta `app/NOTAS.md` y se lleva a `main`. GitHub Actions compila, prueba en Intel y Apple Silicon, y crea la release.

---

## App para Android

Todo el sitio en una app de 12 MB, con su ícono, sin conexión y sin pedir ningún permiso. Sirve desde Android 8.

**[Descargar el APK](https://github.com/Andrei-Barwood/electricidadaplicada/releases/latest/download/Electricidad-Aplicada.apk)**

Se abre el archivo en el teléfono y se acepta instalar desde el navegador. Si Play Protect avisa que no conoce la app, se elige instalar de todas formas. Para ponerla en la barra de abajo, se mantiene apretado su ícono y se arrastra.

Para actualizarla, la portada de la app trae **Buscar actualización**. Abre [electricidadaplicada.app/actualizar](https://electricidadaplicada.app/actualizar) en el navegador, que compara la versión con la publicada y ofrece el APK. Se instala encima y conserva los datos; la app no necesita permiso de internet.

Los datos quedan solo en la app. Un proyecto se lleva a otro equipo con «Guardar proyecto» y «Abrir», y la práctica, con el respaldo de «Mi avance».

### Armarla en el teléfono

También se puede armar desde un clon, en [Termux](https://termux.dev), sin Java ni el SDK:

```sh
pkg upgrade -y && pkg install -y git
```

```sh
git clone --depth 1 https://github.com/Andrei-Barwood/electricidadaplicada ~/electricidadaplicada
```

```sh
bash ~/electricidadaplicada/android/instalar.sh
```

Al final se abre el instalador de Android, que pide permiso para instalar desde Termux. Para actualizarla sin perder los datos, con el mismo script que en la Mac:

```sh
cd ~/electricidadaplicada && bash update.py
```

Se corre con `bash` y no con `python`: así, si falta Python, el script lo instala y continúa. Antes de armar revisa que la app instalada tenga tu misma llave, porque con otra Android la rechaza. Termux no puede leer los datos de otra app: los compara la propia app al abrirse y muestra el resultado.

La primera vez se crea una llave de firma en `~/.config/electricidad-aplicada/llave-android.pem`. Android solo actualiza una app firmada con la misma llave: para pasar de una armada con otra llave a la de Releases, o al revés, hay que desinstalarla, y eso borra sus datos.

### Publicar el APK

GitHub lo firma con el secreto `ANDROID_LLAVE`, que es ese mismo archivo. Se guarda una sola vez, desde Termux:

```sh
pkg install -y gh && gh auth login -h github.com -p https -w
```

```sh
gh secret set ANDROID_LLAVE -R Andrei-Barwood/electricidadaplicada < ~/.config/electricidad-aplicada/llave-android.pem
```

La llave no se comparte ni se sube al repositorio: quien la tenga puede publicar actualizaciones que los teléfonos aceptarían como propias.

Para sacar una versión se suben `versionCode` y `versionName` en `android/AndroidManifest.xml`, se ajusta `android/NOTAS.md` y se lleva a `main`. GitHub la arma dentro de Termux, la prueba en Android 13, 15 y 16, y publica el APK. Después lo copia a la última release, para que el enlace de descarga sea siempre el mismo.

El código está en `android/src/`. Al subir un cambio a una rama, GitHub lo compila con el SDK de Google y lo guarda en `android/compilado/`.

---

## Uso local

Desde la raíz del repositorio:

```sh
python3 -m http.server 8000
```

Luego se abre `http://localhost:8000`. El simulador de subestaciones usa módulos ES, así que necesita un servidor y no basta con abrir el archivo.

No hay framework ni empaquetador. Las tipografías vienen de Google Fonts, y los simuladores de cableado cargan p5.js desde jsDelivr: sin conexión, esos no abren.

---

## Pruebas

Se necesita Node.js; estas se corrieron con la versión 22. Cada motor de cálculo se prueba por separado:

```sh
node test_calculo_cargas.js
```

Algunas pruebas del simulador de hogar usan `jsdom`, que no viene en el repositorio:

```sh
npm install --no-save jsdom
```

Las dos más largas se pueden repartir en varias terminales con `parte/partes`. Completa, la de diagnóstico tarda varios minutos:

```sh
node test_calculo_diagnostico.js 1/8
```

```sh
node test_montaje.js 1/4
```

Las de conexiones equivocadas cambian cada cable de cada solución, comprueban que el error se note y que ningún montaje correcto se acuse. También se reparten con `parte/partes`:

```sh
node test_errores_hogar.js 1/4
```

```sh
node test_errores_industrial.js 1/4
```

```sh
node test_errores_solares.js 1/4
```

```sh
node test_errores_guia.js 1/4
```

La de las láminas A1 escribe un DXF con el mismo Python que se publica:

```sh
node test_laminas.js
```

La recarga de vehículos y sus láminas:

```sh
node test_calculo_recarga.js
```

```sh
node test_laminas_recarga.js
```

Los laboratorios de empalmes y sus documentos:

```sh
node test_calculo_empalmes.js
```

```sh
node test_laminas_empalmes.js
```

Los de tableros:

```sh
node test_calculo_ric02.js
```

```sh
node test_laminas_ric02.js
```

La página para bajar o actualizar la app:

```sh
node test_actualizar.js
```

La del actualizador usa repositorios, apps y teléfonos de mentira, en una carpeta temporal. Necesita `ruby`:

```sh
python3 test_update.py
```

La de Hogar e Industrial cablea y exporta sus plantillas; también usa `jsdom`:

```sh
node test_laminas_tableros.js
```

Los unilineales y la tabla de conexionado de las 49 obras:

```sh
node test_unilineal.js
```

Y los de los 89 casos hospitalarios:

```sh
node test_laminas_hospital.js
```

Las del simulador de subestaciones:

```sh
node --test SubstationTopologySim/tests/*.test.js
```

Los 56 tutoriales del mago Vaelithor, con `jsdom`:

```sh
node test_magia.js
```

La del patio 3D y el montaje guiado usa un navegador de verdad y necesita `playwright`. Completa tarda entre dos y tres minutos; con nombres corre solo esos casos, como `node test_patio3d.js guia vista`:

```sh
npm install --no-save playwright
```

```sh
node test_patio3d.js
```

---

## Publicación

El sitio se compila a `dist/`, que no se versiona. Se necesita Ruby con Bundler:

```sh
bundle install --gemfile cms/Gemfile
```

```sh
ruby cms/build_site.rb --web
```

- **Todo archivo nuevo de la raíz se agrega a `ROOT_FILES`** en `cms/build_site.rb`. Si no está ahí, no llega a las apps.
- `vendor/ezdxf/` se arma con `node planos/preparar_ezdxf_web.mjs`, que baja versiones fijas y deja solo los módulos que se usan. Hay que correrlo si `laminas.py` empieza a usar otra parte de ezdxf.
- **El sitio web es solo la esfera.** Con `--web`, el build publica `esfera.html` como `index.html` y la página de descarga, `actualizar.html`, que abre el botón de actualizar de las apps. Son los archivos de `WEB_FILES`; las demás direcciones llevan a la esfera con `_redirects`. Los simuladores y las páginas de cálculo van únicamente en las apps, que se arman sin `--web` con `index.html`, `portada.css` y `portada.js`. La velocidad se ajusta al comienzo de `esfera.js`.
- `circuitos-ca.js` calcula y dibuja los 3800 circuitos de la esfera: 380 redes de R, L y C por 10 conexiones. `node test_circuitos_ca.js` rehace cada uno desde sus hilos y compara la impedancia; `node test_portadas.js` revisa que las dos portadas no se mezclen.
- El build copia la portada a `electricidad-aplicada.html`, que nunca se edita a mano.
- `wrangler.jsonc` configura Cloudflare y `netlify.toml`, Netlify. Ambos usan el mismo build.

El CMS local edita los artículos de `subestaciones_posts/` y los publica con Netlify CLI. Hoy el sitio no muestra artículos: solo se ven en las apps. Abre en `http://127.0.0.1:4567`:

```sh
./cms/bin/cms
```

---

## Archivo

```
index.html · portada.*       portada: una escena 3D que se rearma al bajar
<paso>.html · .js · .css     cada paso del proyecto y cada simulador, con su página
calculo-*.js                 motores de cálculo, sin página; cada uno se prueba en Node
proyecto.js · .css           menú, datos guardados y estilos comunes
archivo-proyecto.js          guardar y abrir proyectos como JSON
plantillas.js · plantillas-salud.js · selector-plantillas.js   las 49 plantillas
memoria.js · memoria-capitulos.js · formulas.js                memorias en PDF

sketch.js                    simulador de hogar
industrial.js                simulador industrial
simulador-solar.js           simuladores solar y eólico
casos-*.js                   casos solares, eólicos y hospitalarios
plano2d.js · plano-equipos.js   plano 2D
tablero3d.js · aparatos3d.js    tablero 3D y sus aparatos
visor3d.js · modelo-*.js · caja-riel.js · modulo-tecla.js   piezas 3D
simbolos.js · ruteador.js    símbolos normalizados y recorrido de los cables
laminas.js · .py · laminas-*.js   láminas A1 en PDF y DXF, y las de cada simulador
unilineal.js · unilineal-obra.js   unilineal y cuadros del RIC N°18
conexionado.js · planilla.js   tabla de conexionado y su archivo de Excel

SubstationTopologySim/       simulador de subestaciones, con su propio README
componentes/                 imágenes de los siete aparatos
vendor/                      three.js · jsPDF · html2canvas · fuente de las fórmulas
cms/                         build del sitio y CMS local en Ruby
app/                         app de Mac en Swift, su instalador y la preparación del sitio para ambas apps
android/                     app de Android y su instalador para Termux
update.py                    actualiza la app instalada, en Mac o en Android
subestaciones_posts/         artículos en Markdown y su compilado
test_*.js                    pruebas
```

Ejecución se reparte en varios motores:

| Motor | Qué resuelve |
|---|---|
| `calculo-ejecucion.js` | tablero general |
| `calculo-montaje.js` | partes de la obra y cuánto falta |
| `calculo-hojas.js` | base común de las partes que se montan aparte |
| `calculo-partidores.js` · `calculo-paralelo.js` | motores y conductores en paralelo |
| `calculo-transferencia.js` · `calculo-seguridad.js` | transferencia y luz de seguridad |
| `calculo-salas.js` · `calculo-especiales.js` | salas médicas, ascensores, piscinas y cargadores de auto |
| `calculo-pruebas.js` · `calculo-diagnostico.js` | pruebas, energización y fallas ocultas |
| `calculo-avance.js` | ruta, examen, constancia y respaldo |

### Fuera de la portada

- `electronica.html`: laboratorio de electrónica con protoboard, Arduino y ESP32. Trae los 90 proyectos de su [hoja de ruta](hoja_de_ruta_electronica.md). Se prueba con `node test_electronica_circuito.js`, `node test_electronica_proyectos.js` y `node test_electronica_pagina.js`; las dos últimas aceptan un rango, por ejemplo `1-10`, para repartirlas en varias terminales. La de la página necesita `playwright`.
- `magia/`: el taller del mago Vaelithor, con 14 pisos y 56 tutoriales en p5.js para jugar con un adulto. Se copia al publicar, pero hoy ninguna página lo carga.
- `subestaciones_posts/`: los artículos se compilan, pero la portada actual no los muestra.
- `planos/`: 13 planos isométricos en DXF, 8 domiciliarios y 5 industriales, con sus generadores en Python (`ezdxf`). No se publica. `python3 planos/tests/test_conexiones.py` sigue sus conductores y los hace funcionar.
- `scada_ruby/`: prototipo de SCADA en Sinatra. Hoy simula los datos; la lectura Modbus del PLC está pendiente. No se publica.

### Bitácoras y hojas de ruta

- [Simulador de ejecución](hoja_de_ruta_simulador_de_ejecucion.md): los doce prompts, todos listos, y las reglas de construcción.
- [Simulador de hogar](hoja_de_ruta_de_prompts_simulador_el_ctrico.md)
- [Laboratorios de empalmes](hoja_de_ruta_empalmes.md): los veintisiete prompts, sus reglas, las fuentes y lo que queda abierto.
- [Laboratorios de tableros](hoja_de_ruta_tableros.md): los veintisiete prompts del RIC N°02, con el mismo orden.
- [Laboratorio de electrónica](hoja_de_ruta_electronica.md): los noventa prompts, su arquitectura y el avance.
- [Planos isométricos](planos/hoja_de_ruta_prompts_isometricos_dxf.md)
- [Subestaciones](bitacora_substat_1.md)
- [Magia](bitacora%20magia.md)

---

## Plano, Vértice y Línea

Andres Barbudo Rodriguez · CFT Paillaco  
WhatsApp [@andresbarbudo](https://wa.me/andresbarbudo)  
[youtube.com/@kirtantegsingh](https://www.youtube.com/@kirtantegsingh)  
[sacred-geometry.uk](https://sacred-geometry.uk)

Snocomm
