Todo el sitio en un solo ejecutable de Swift, sin conexión y sin instalar nada más: simuladores, pasos de proyecto, plantillas y componentes en 3D. Para macOS 12 o superior, Apple Silicon e Intel.

### Cambios en 1.1.0

**Subestaciones en 3D.** El simulador ahora es un patio: el unifilar acostado en el suelo, con barras, interruptores, seccionadores, transformadores, fuentes y alimentadores en sus tres fases. El plano 2D queda a un botón.

- Se arma y se maniobra con ratón o teclado, sobre las mismas 18 topologías.
- Si un enclavamiento bloquea una maniobra, se marca el interruptor que hay que abrir primero. Con los enclavamientos desactivados se ve por qué existen: el seccionador que abre con carga dibuja su arco.
- Al simular una falla, se apaga lo que pierde tensión y cada carga avisa que quedó sin servicio. «Equipos críticos» muestra cuáles la provocan si fallan solos.
- Las medidas son ilustrativas: no es un plano de disposición.

**Láminas A1.** Al completar un ejercicio de Hogar, Industrial, Solar, Eólico o Ejecución, el proyecto se exporta en DXF y en PDF, a tamaño A1. En Subestaciones se puede en cualquier momento.

**Correcciones**

- En nueve topologías de subestaciones había equipos con la tensión equivocada, y su inversión salía más alta de lo que corresponde.
- El análisis N-1 ya no se recalcula con una falla puesta, y un equipo de reserva vuelve a quedar abierto al reponerla.
- Agregar un equipo a una topología ya no falla por un identificador repetido.
- Las prácticas 11 y 12 de PLC traen su paro de emergencia en la entrada I2. Antes faltaba, y la «Solución» no las completaba.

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
