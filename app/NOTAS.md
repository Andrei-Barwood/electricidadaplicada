Todo el sitio en un solo ejecutable de Swift, sin conexión y sin instalar nada más: simuladores, pasos de proyecto, plantillas y componentes en 3D. Para macOS 12 o superior, Apple Silicon e Intel.

**Cambios en 1.0.2:** ícono nuevo de Liquid Glass para macOS Tahoe, con versiones clara, oscura, teñida y transparente. También aparece en el Dock al usar el binario suelto. En Tahoe, la ventana toma el estilo nuevo del sistema.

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
