# Hoja de Ruta de Prompts: Generación de Planos Isométricos DXF para Simulador Eléctrico

Documento de especificación técnica, normativa gráfica y catálogo de prompts modulares para generar planos axonométricos isométricos 2D en formato AutoCAD (`.dxf`) mediante Python (`ezdxf`), correspondientes a los circuitos del simulador domiciliario e industrial de **Electricidad Aplicada** (CFT).

---

## 🎨 Especificación Estricta de Capas y Colores TrueColor (RGB)

Para respetar fielmente la identidad visual del simulador, la normativa de instalaciones eléctricas y la convención técnica del proyecto, todas las entidades geométricas, conductores, aparatos y bornes se organizan en las siguientes capas normalizadas con soporte TrueColor y grosores de línea (`Lineweight`):

| Conductor / Elemento | Color Hex | Color RGB | Grosor (mm) | Capa AutoCAD | Descripción Técnica |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **Fase Monofásica / L1** | `#CA0F0E` | `(202, 15, 14)` | `0.50` | `COND_FASE` | Conductor activo principal (Rojo vibrante institucional) |
| **Fase L2 Industrial** | `#1E1E1E` | `(30, 30, 30)` | `0.50` | `COND_L2` | Segunda fase en sistemas trifásicos (Negro carbón) |
| **Fase L3 Industrial** | `#0066CC` | `(0, 102, 204)` | `0.50` | `COND_L3` | Tercera fase en sistemas trifásicos (Azul eléctrico industrial) |
| **Neutro (N)** | `#FFFF99` | `(255, 255, 153)`| `0.50` | `COND_NEUTRO` | Conductor neutro de retorno (Amarillo claro pastel) |
| **Tierra de Protección (PE)** | `#92C21D` | `(146, 194, 29)` | `0.50` | `COND_TIERRA` | Conductor equipotencial de protección (Verde pistacho) |
| **Retorno Iluminación 1** | `#E67E22` | `(230, 126, 34)` | `0.50` | `COND_RETORNO` | Retorno de lámpara / mando (Naranja señalización) |
| **Retorno Iluminación 2** | `#D35400` | `(211, 84, 0)` | `0.50` | `COND_RETORNO2`| Segundo retorno independiente en circuitos 9/15 |
| **Puentes / Conmutación** | `#3498DB` | `(52, 152, 219)` | `0.50` | `COND_PUENTE` | Conductores viajeros en combinación 9/24 y cruce |
| **Salida VFD PWM Apantallada**| `#9B59B6` | `(155, 89, 182)`| `0.50` | `COND_PWM` | Cable tetrapolar apantallado motor variador de frecuencia |
| **Bornes y Tornillos** | `#FFD700` | `(255, 215, 0)` | `0.40` | `BORNES` | Puntos de conexión física, pernos roscados y chapas puente |
| **Aparatos y Mecanismos** | `#E6E6E6` | `(230, 230, 230)`| `0.30` | `APARATOS` | Cuerpos físicos de interruptores, contactores, relés y PLC |
| **Gabinete / Envolventes**| `#AAAAAA` | `(170, 170, 170)`| `0.30` | `GABINETE_IND` | Gabinetes metálicos, rieles DIN omega y pedestales |
| **Simbología Normalizada**| `#F1C40F` | `(241, 196, 15)` | `0.35` | `SIMBOLOGIA` | Círculos de centros de luz, carcasas de motor y balizas |
| **Canalización (Conduit)**| `#969696` | `(150, 150, 150)`| `0.15` | `CANALIZACION` | Trazado discontinuo (DASHED) de tuberías y ductos |
| **Arquitectura / Muros** | `#505050` | `(80, 80, 80)` | `0.18` | `ARQUITECTURA` | Líneas de recintos, paredes y cielos |
| **Textos y Cotas** | `#FFFFFF` | `(255, 255, 255)`| `0.25` | `TEXTO` | Nombres de componentes, títulos y leyendas |
| **Textos de Bornes** | `#FFE678` | `(255, 230, 120)`| `0.25` | `TEXTO_BORNES` | Rótulos individuales de terminales (`L`, `N`, `PE`, `1`, `A1`, etc.) |

---

## 📌 Normativa de Representación de Bornes y Conexiones (Pedagógica y Proyectista)

Para garantizar un estándar de depuración técnica del 100% en AutoCAD, se define la siguiente **Regla de Oro de Conexión**:

> **Regla de Oro:** Ningún conductor eléctrico puede terminar en el aire ni aproximarse "al ojo". Todo conductor debe anclarse matemáticamente en las coordenadas 3D exactas del borne físico de conexión (`draw_terminal_borne`). Cada borne debe incorporar su arandela circular, la ranura del tornillo de apriete y su etiqueta de texto normalizada.

### Matriz de Bornes por Componente

#### 1. Domiciliaria:
* **Centro de Luz / Portalámparas (`draw_lamp_fixture`):**
  - `L`: Borne central de Fase / Retorno (pie central del soquete E27).
  - `N`: Borne lateral de Neutro (rosca metálica).
  - `PE`: Borne de chasis de tierra en caja octogonal.
* **Interruptor 9/12 Simple (`draw_switch_912_device`):**
  - `L`: Borne superior de entrada de Fase común.
  - `1`: Borne inferior de salida de Retorno hacia la lámpara.
* **Interruptor 9/15 Doble Efecto (`draw_switch_915_device`):**
  - `L`: Borne central superior de entrada de Fase común.
  - `1`: Borne de salida Retorno hacia Lámpara A (Tecla 1).
  - `2`: Borne de salida Retorno hacia Lámpara B (Tecla 2).
* **Interruptor 9/24 Conmutación / Escalera (`draw_switch_924_device`):**
  - `L`: Borne común del conmutador (Entrada de Fase en SW1; Salida de Retorno a lámpara en SW2).
  - `1`: Borne viajero / puente 1.
  - `2`: Borne viajero / puente 2.
* **Interruptor de Cruce / 4 vías (`draw_switch_cruce_device`):**
  - `1` y `2`: Bornes superiores de entrada de viajeros desde SW1.
  - `3` y `4`: Bornes inferiores de salida de viajeros hacia SW2.
* **Toma de Enchufe Hembra (`draw_socket_device`):**
  - `L`: Borne de Fase (polo activo).
  - `PE`: Borne central de Tierra de protección (espiga central).
  - `N`: Borne de Neutro (polo neutro).
* **Tablero General TDA (`draw_tda_panel`):**
  - `L_GEN_IN` / `N_GEN_IN`: Bornes superiores del Disyuntor General 2P (acometida).
  - `L_DIF_IN` / `N_DIF_IN` y `L_DIF_OUT` / `N_DIF_OUT`: Bornes del Interruptor Diferencial 2P.
  - `C1_FASE` / `C1_NEUTRO` / `C1_TIERRA`: Bornes de salida del Circuito 1 (Alumbrado 10A).
  - `C2_FASE` / `C2_NEUTRO` / `C2_TIERRA`: Bornes de salida del Circuito 2 (Enchufes 16A).
  - `PE_IN`: Conexión de la barra equipotencial al electrodo de puesta a tierra.

#### 2. Industrial:
* **Guardamotor Magnetotérmico Q1 (`draw_guardamotor_device`):**
  - `1/L1, 3/L2, 5/L3`: Bornes superiores de entrada de fuerza trifásica.
  - `2/T1, 4/T2, 6/T3`: Bornes inferiores de salida protegida.
* **Contactor de Potencia KM1 (`draw_contactor_device`):**
  - `1/L1, 3/L2, 5/L3` y `2/T1, 4/T2, 6/T3`: Contactos principales de potencia.
  - `A1` y `A2`: Bornes de alimentación de la bobina de accionamiento (230VAC / 24VDC).
  - `13` y `14`: Contacto auxiliar normalmente abierto (NO) para autorretención / enclavamiento.
  - `21` y `22`: Contacto auxiliar normalmente cerrado (NC) para enclavamiento eléctrico mutuo.
* **Relé Térmico F1 (`draw_thermal_relay_device`):**
  - `2/T1, 4/T2, 6/T3`: Bornes de fuerza pasantes hacia la bornera del motor.
  - `95` y `96`: Contacto auxiliar normalmente cerrado (NC) de disparo térmico.
  - `97` y `98`: Contacto auxiliar normalmente abierto (NO) para señalización de falla.
* **Botonera de Mando (`draw_pushbutton_station_detailed`):**
  - Pulsador de Parada (Rojo): Bornes NC `11` y `12`.
  - Pulsador de Marcha FWD (Verde): Bornes NO `13` y `14`.
  - Pulsador de Marcha REV (Azul): Bornes NO `23` y `24`.
* **Motor Trifásico (`draw_motor_detailed`):**
  - Bornera de 6 bornes normalizada IEC:
    - Fila trasera: `W2`, `U2`, `V2`
    - Fila delantera: `U1`, `V1`, `W1`
    - Borne de chasis: `PE`
  - Configuración **Estrella (Y)**: Chapa puente de cobre uniendo horizontalmente `W2 - U2 - V2`.
  - Configuración **Triángulo (Δ)**: Chapas puente verticales uniendo `U1-W2`, `V1-U2`, `W1-V2`.
  - Configuración **Arranque Estrella-Triángulo**: Bornera abierta sin puentes fijos, recibiendo los 6 conductores independientes.
* **Variador de Frecuencia VFD (`draw_vfd_detailed`):**
  - Bornera de Red: `L1, L2, L3, PE`.
  - Bornera de Salida PWM: `U, V, W, PE`.
  - Bornera de Control: `+24V, DI1, DI2, COM, 10V, AI1, GND`.
* **Autómata Programable PLC (`draw_plc_detailed`):**
  - Alimentación: `L+, M, PE` (24VDC).
  - Entradas Digitales: `1M` (Común), `%I0.0`, `%I0.1`, `%I0.2`.
  - Salidas Digitales a Relé: `1L` (Común), `%Q0.0`, `%Q0.1`, `%Q0.2`.

---

## 📐 Parte 1: Motor Matemático Base (`engine_isometrico.py`)

A continuación se presenta el código completo del módulo maestro de dibujo axonométrico isométrico ($30^\circ, 90^\circ, 150^\circ$) con soporte TrueColor, grosores en pantalla (`$LWDISPLAY = 1`) y modelado detallado de bornes.

```python
"""
engine_isometrico.py
--------------------
Motor de proyección isométrica 2D y utilidades avanzadas de dibujo para AutoCAD con ezdxf.
Soporte de alta precisión pedagógica para Domiciliaria e Industrial con visualización
explícita de BORNES (terminales y tornillos de apriete), mecanismos internos y cableado punto a punto.
"""

import math
import ezdxf
from ezdxf import colors

COLOR_FASE = (202, 15, 14)       # #CA0F0E (L1)
COLOR_NEUTRO = (255, 255, 153)   # #FFFF99 (N)
COLOR_TIERRA = (146, 194, 29)    # #92C21D (PE)
COLOR_RETORNO = (230, 126, 34)   # #E67E22 (Retorno 1)
COLOR_RETORNO2 = (211, 84, 0)    # #D35400 (Retorno 2)
COLOR_PUENTE = (52, 152, 219)    # #3498DB (Puentes viajeros)
COLOR_L2_IND = (30, 30, 30)      # L2 Industrial
COLOR_L3_IND = (0, 102, 204)     # L3 Industrial
COLOR_VFD_PWM = (155, 89, 182)   # PWM VFD
COLOR_BORNE = (255, 215, 0)      # Latón #FFD700

def iso_project(x: float, y: float, z: float) -> tuple[float, float]:
    cos30 = math.cos(math.radians(30))
    sin30 = math.sin(math.radians(30))
    return ((x - y) * cos30, (x + y) * sin30 + z)

def setup_dxf_layers(doc):
    doc.header['$LWDISPLAY'] = 1
    layers_def = [
        ("ARQUITECTURA", (80, 80, 80), 18, "CONTINUOUS"),
        ("CANALIZACION", (150, 150, 150), 15, "DASHED"),
        ("SIMBOLOGIA", (245, 190, 20), 35, "CONTINUOUS"),
        ("APARATOS", (230, 230, 230), 30, "CONTINUOUS"),
        ("BORNES", COLOR_BORNE, 40, "CONTINUOUS"),
        ("GABINETE_IND", (170, 170, 170), 30, "CONTINUOUS"),
        ("COND_FASE", COLOR_FASE, 50, "CONTINUOUS"),
        ("COND_NEUTRO", COLOR_NEUTRO, 50, "CONTINUOUS"),
        ("COND_TIERRA", COLOR_TIERRA, 50, "CONTINUOUS"),
        ("COND_RETORNO", COLOR_RETORNO, 50, "CONTINUOUS"),
        ("COND_RETORNO2", COLOR_RETORNO2, 50, "CONTINUOUS"),
        ("COND_PUENTE", COLOR_PUENTE, 50, "CONTINUOUS"),
        ("COND_L2", COLOR_L2_IND, 50, "CONTINUOUS"),
        ("COND_L3", COLOR_L3_IND, 50, "CONTINUOUS"),
        ("COND_PWM", COLOR_VFD_PWM, 50, "CONTINUOUS"),
        ("TEXTO", (255, 255, 255), 25, "CONTINUOUS"),
        ("TEXTO_BORNES", (255, 230, 120), 25, "CONTINUOUS"),
    ]
    for name, rgb, lw, ltype in layers_def:
        layer = doc.layers.add(name=name, linetype=ltype) if name not in doc.layers else doc.layers.get(name)
        layer.rgb = rgb
        layer.lineweight = lw

def add_iso_line(msp, p1_3d, p2_3d, layer: str, rgb=None, linetype="CONTINUOUS", lineweight=None):
    pt1, pt2 = iso_project(*p1_3d), iso_project(*p2_3d)
    attribs = {"layer": layer, "linetype": linetype}
    if rgb: attribs["true_color"] = colors.rgb2int(rgb)
    if lineweight: attribs["lineweight"] = lineweight
    return msp.add_line(pt1, pt2, dxfattribs=attribs)

def add_iso_ellipse(msp, center_3d, radius: float, plane: str, layer: str, rgb=None, lineweight=None):
    c_iso = iso_project(*center_3d)
    ratio = 0.5
    if plane == 'XY': major_axis = (radius, 0.0, 0.0)
    elif plane == 'YZ':
        ang = math.radians(120)
        major_axis = (radius * math.cos(ang), radius * math.sin(ang), 0.0)
    elif plane == 'XZ':
        ang = math.radians(60)
        major_axis = (radius * math.cos(ang), radius * math.sin(ang), 0.0)
    else: major_axis = (radius, 0.0, 0.0)
    attribs = {"layer": layer}
    if lineweight: attribs["lineweight"] = lineweight
    if rgb: attribs["true_color"] = colors.rgb2int(rgb)
    return msp.add_ellipse(center=c_iso, major_axis=major_axis, ratio=ratio, dxfattribs=attribs)

def draw_wire_path(msp, points_3d, layer: str, rgb=None, lineweight=50, arrow=True):
    pts_2d = [iso_project(*p) for p in points_3d]
    for i in range(len(pts_2d) - 1):
        attribs = {"layer": layer, "lineweight": lineweight}
        if rgb: attribs["true_color"] = colors.rgb2int(rgb)
        msp.add_line(pts_2d[i], pts_2d[i + 1], dxfattribs=attribs)
    if arrow and len(pts_2d) >= 2:
        # Flecha en el segmento central
        p1, p2 = pts_2d[0], pts_2d[1]
        mid_x, mid_y = (p1[0] + p2[0]) / 2.0, (p1[1] + p2[1]) / 2.0
        ang = math.atan2(p2[1] - p1[1], p2[0] - p1[0])
        arrow_size = 0.14
        arrow_ang = math.radians(28)
        p_tip = (mid_x + arrow_size * 0.5 * math.cos(ang), mid_y + arrow_size * 0.5 * math.sin(ang))
        p_left = (p_tip[0] - arrow_size * math.cos(ang - arrow_ang), p_tip[1] - arrow_size * math.sin(ang - arrow_ang))
        p_right = (p_tip[0] - arrow_size * math.cos(ang + arrow_ang), p_tip[1] - arrow_size * math.sin(ang + arrow_ang))
        attribs = {"layer": layer, "lineweight": lineweight}
        if rgb: attribs["true_color"] = colors.rgb2int(rgb)
        msp.add_line(p_tip, p_left, dxfattribs=attribs)
        msp.add_line(p_tip, p_right, dxfattribs=attribs)

def draw_terminal_borne(msp, pos_3d, label: str = "", plane: str = 'YZ', radius: float = 0.032, text_offset_2d=None, text_h: float = 0.07):
    add_iso_ellipse(msp, pos_3d, radius, plane, "BORNES", rgb=COLOR_BORNE, lineweight=35)
    add_iso_ellipse(msp, pos_3d, radius * 0.55, plane, "BORNES", rgb=(220, 180, 40), lineweight=25)
    if label:
        c_iso = iso_project(*pos_3d)
        tx = c_iso[0] + (text_offset_2d[0] if text_offset_2d else radius * 1.4)
        ty = c_iso[1] + (text_offset_2d[1] if text_offset_2d else -text_h * 0.4)
        msp.add_text(label, dxfattribs={"layer": "TEXTO_BORNES", "height": text_h, "insert": (tx, ty)})
    return pos_3d
```

---

## ⚡ Parte 2: Catálogo de Prompts Domiciliarios Depurados

### Prompt D-01: Circuito 9/12 Simple (Dormitorio / 1 Efecto)
*Nivel del simulador:* `1 · Dormitorio · 9/12`

> **Copia y pega este prompt:**
> 
> Actúa como un ingeniero proyectista eléctrico y experto en Python con `ezdxf`. Utiliza el entorno pyenv `hokkaido`.
> Escribe y ejecuta el script `domiciliaria/generar_d01_dormitorio_912.py` para generar `domiciliaria/d01_dormitorio_912.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Colores obligatorios:** Fase `#CA0F0E` (Rojo), Retorno `#E67E22` (Naranja), Neutro `#FFFF99` (Amarillo), Tierra `#92C21D` (Verde).
> 2. **Componentes con Bornes Visibles:**
>    - **Portalámparas Techo:** Usa `draw_lamp_fixture` en `(2.0, 2.0, 2.6)`. Muestra bornes `L`, `N` y `PE`.
>    - **Interruptor 9/12:** Usa `draw_switch_912_device` en pared izquierda `(0.0, 2.8, 1.20)`. Muestra placa, balancín y bornes `L` y `1`.
> 3. **Conexión de Conductores Punto a Punto:**
>    - Fase conecta estrictamente en el Borne `L` del interruptor.
>    - Retorno sale del Borne `1` del interruptor y conecta en el Borne `L` de la lámpara.
>    - Neutro conecta directo al Borne `N` de la lámpara.
>    - Tierra conecta al Borne `PE` de la caja de techo.
>    - Incluye flechas direccionales de flujo en cada cable.

---

### Prompt D-02: Circuito 9/12 con Dos Luces en Paralelo (Pasillo)
*Nivel del simulador:* `2 · Pasillo · dos luces`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d02_pasillo_dos_luces.py` para crear `domiciliaria/d02_pasillo_dos_luces.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Habitación Pasillo:** Dimensiones $2.4 \times 5.0 \times 2.6\text{ m}$.
> 2. **Componentes:**
>    - Lámpara 1 en `(1.2, 1.5, 2.6)` con bornes `L, N, PE`.
>    - Lámpara 2 en `(1.2, 3.8, 2.6)` con bornes `L, N, PE`.
>    - Interruptor 9/12 en acceso `(0.0, 4.4, 1.20)` con bornes `L` y `1`.
> 3. **Cableado en Paralelo:**
>    - Retorno sale de Borne `1` del 9/12, alimenta Borne `L` de Lámpara 2 y deriva en paralelo hacia Borne `L` de Lámpara 1.
>    - Neutro y Tierra conectan en los bornes `N` y `PE` de Lámpara 1 y puentean en paralelo a Lámpara 2.

---

### Prompt D-03: Enchufe Hembra 10A / 16A (Living / Lavadero)
*Niveles del simulador:* `3 · Living · enchufe 10 A` y `10 · Lavadero · enchufe 16 A`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d03_enchufe.py` para crear `domiciliaria/d03_enchufe_fuerza.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Enchufe:** Montado a cota baja de norma `(2.8, 0.0, 0.30\text{ m})` con `draw_socket_device` en plano `XZ`.
> 2. **Bornes Visibles:** Dibuja explícitamente los 3 orificios frontales y los 3 bornes traseros rotulados: `L` (Fase), `PE` (Tierra central), `N` (Neutro).
> 3. **Cableado:** Traza con flechas de alimentación Fase `#CA0F0E`, Neutro `#FFFF99` y Tierra `#92C21D` terminando con total exactitud en sus 3 respectivos bornes.

---

### Prompt D-04: Circuito Mixto Luz y Enchufe en Misma Pared
*Niveles del simulador:* `6 · Pieza · luz y enchufe` y `13 · Estar · luz y enchufes`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d04_mixto_luz_enchufe.py` para crear `domiciliaria/d04_pieza_luz_enchufe.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Aparatos:** Lámpara de techo, Interruptor 9/12 a $1.20\text{ m}$ y Enchufe a $0.30\text{ m}$ en la misma pared izquierda.
> 2. **Bornes y Derivación:**
>    - Fase llega al Borne `L` del interruptor y deriva hacia el Borne `L` del enchufe.
>    - Retorno conecta entre Borne `1` del 9/12 y Borne `L` de la lámpara.
>    - Neutro y Tierra alimentan la lámpara y continúan por la tubería vertical a los bornes `N` y `PE` del enchufe.

---

### Prompt D-05: Circuito 9/15 (Doble Efecto / Dos Luces Independientes)
*Niveles del simulador:* `7 · Dormitorio · 9/15` y `35 · Living · 9/15 y tres luces`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d05_circuito_915.py` para crear `domiciliaria/d05_dormitorio_915.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Interruptor 9/15:** Dibuja placa con 2 teclas balancín y 3 bornes: `L` (Fase común), `1` (Retorno Efecto A), `2` (Retorno Efecto B).
> 2. **Lámparas:** Lámpara A y Lámpara B con bornes `L, N, PE`.
> 3. **Cableado Independiente:**
>    - Retorno 1 (`#E67E22`) conecta de Borne `1` a Borne `L` de Lámpara A.
>    - Retorno 2 (`#D35400`) conecta de Borne `2` a Borne `L` de Lámpara B.

---

### Prompt D-06: Circuito 9/24 (Combinación / Escalera)
*Niveles del simulador:* `15 · Escalera · 9/24` y `16 · Pasillo · 9/24 y dos luces`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d06_circuito_924.py` para crear `domiciliaria/d06_escalera_924.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Conmutadores 9/24:**
>    - Conmutador A en pared izquierda `(0.0, 3.2, 1.20)` con bornes `L` (Fase), `1` y `2` (Viajeros).
>    - Conmutador B en pared derecha `(3.2, 0.0, 1.20)` con bornes `L` (Retorno), `1` y `2` (Viajeros).
> 2. **Puentes Conmutados:** Traza los dos cables puente `#3498DB` entre los bornes `1-1` y `2-2` de ambos interruptores cruzando por el techo.
> 3. **Retorno:** Conecta desde el Borne `L` del Conmutador B hacia el Borne `L` de la lámpara conmutada.

---

### Prompt D-07: Circuito de Cruce (Tres o Más Accesos)
*Niveles del simulador:* `17 · Tres accesos · cruce` y `54 · Salón · Cuatro accesos`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d07_cruce_tres_accesos.py` para crear `domiciliaria/d07_tres_accesos_cruce.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Tres Puntos de Control:**
>    - Conmutador 9/24 A con bornes `L, 1, 2`.
>    - Interruptor de Cruce (4 vías) B en el centro con bornes de entrada `1, 2` y bornes de salida `3, 4`.
>    - Conmutador 9/24 C con bornes `1, 2` y salida de retorno `L`.
> 2. **Trazado Completo:**
>    - Puentes 1-2 van desde SW-A hacia Cruce-B.
>    - Puentes 3-4 van desde Cruce-B hacia SW-C.
>    - Retorno sale de Borne `L` de SW-C hacia la lámpara.

---

### Prompt D-08: Tablero General TDA y Circuitos de Distribución
*Niveles del simulador:* `63 · TDA Básico`, `64 · TDA Completo` y `72 · Proyecto Final Maestro`

> **Copia y pega este prompt:**
> 
> Genera el script `domiciliaria/generar_d08_tda_distribucion.py` para crear `domiciliaria/d08_tda_distribucion.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Tablero TDA:** Gabinete con riel DIN omega y componentes modulares:
>    - Disyuntor General 25A 2P con bornes `L_in, N_in, L_out, N_out`.
>    - Interruptor Diferencial 25A 30mA con bornes de entrada y salida.
>    - Disyuntor C1 (Alumbrado 10A) y Disyuntor C2 (Enchufes 16A).
>    - Barra de Neutro aislada (bornes `N_in, N_c1, N_c2`).
>    - Barra equipotencial de Tierra PE (bornes `PE_in, PE_c1, PE_c2`).
> 2. **Salidas:** Traza con flechas la salida de los circuitos C1 y C2 subiendo hacia el techo.

---

## 🏭 Parte 3: Catálogo de Prompts Industriales Depurados

### Prompt I-01: Arranque Directo con Enclavamiento (Motor Trifásico)
*Niveles del simulador:* `1 · Arranque Directo (Enclavamiento)`

> **Copia y pega este prompt:**
> 
> Genera el script `industrial/generar_i01_arranque_directo.py` para crear `industrial/i01_arranque_directo.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Gabinete CCM con Componentes Internos:**
>    - Guardamotor Q1 con bornes `1-3-5` y `2-4-6`.
>    - Contactor KM1 con bornes de fuerza `1-3-5 / 2-4-6`, bobina `A1-A2` y contacto auxiliar NO `13-14`.
>    - Relé Térmico F1 con bornes de paso `2-4-6` y contactos de mando `95-96` (NC).
> 2. **Botonera Remota:** Pulsador Parada NC (bornes `11-12`) y Marcha NO (bornes `13-14`).
> 3. **Motor Trifásico M1:** Carcasa con aletas de refrigeración y caja de bornes abierta mostrando los 6 bornes normalizados (`W2, U2, V2` y `U1, V1, W1`), chapa puente en Estrella (`W2-U2-V2`) y conexión exacta de los cables de fuerza L1 (`#CA0F0E`), L2 (`#1E1E1E`), L3 (`#0066CC`) y PE (`#92C21D`).

---

### Prompt I-02: Inversión de Giro de Motor Trifásico
*Niveles del simulador:* `3 · Inversión de giro manual`

> **Copia y pega este prompt:**
> 
> Genera el script `industrial/generar_i02_inversion_giro.py` para crear `industrial/i02_inversion_giro.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Doble Contactor:** KM1 (FWD) y KM2 (REV) con contactos de potencia y contactos de enclavamiento cruzado NC `21-22`.
> 2. **Permutación de Fases:** Dibuja claramente el cruce de fases $L_1 \leftrightarrow L_3$ entre KM1 y KM2 antes del relé térmico.
> 3. **Botonera Triple:** Parada (11-12 NC), Marcha FWD (13-14 NO), Marcha REV (23-24 NO).
> 4. **Motor Reversible:** Conexión punto a punto a la bornera del motor.

---

### Prompt I-03: Arranque Estrella - Triángulo (Y - Δ)
*Niveles del simulador:* `Fuerza · Estrella-Delta`

> **Copia y pega este prompt:**
> 
> Genera el script `industrial/generar_i03_estrella_delta.py` para crear `industrial/i03_estrella_delta.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **3 Contactores:** KM1 (Red), KM2 (Delta/Triángulo), KM3 (Star/Estrella con puente superior).
> 2. **6 Conductores de Fuerza Independientes:**
>    - Terna 1 desde KM1 conectada a `U1, V1, W1`.
>    - Terna 2 desde KM2 conectada a `W2, U2, V2`.
> 3. **Bornera de Motor Abierta:** La caja de bornes no lleva puentes de cobre fijos, mostrando los 6 bornes individuales recibiendo sus 6 respectivos cables más el conductor de tierra PE.

---

### Prompt I-04: Control con Variador de Frecuencia (VFD)
*Niveles del simulador:* `37 · Variador de Frecuencia (VFD)`

> **Copia y pega este prompt:**
> 
> Genera el script `industrial/generar_i04_vfd.py` para crear `industrial/i04_vfd.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Módulo VFD en Gabinete:** Panel frontal HMI mostrando `50.0Hz`, potenciómetro analógico y bornes rotulados.
> 2. **Borneras:**
>    - Entrada de Red: Bornes `L1, L2, L3, PE`.
>    - Salida PWM: Bornes `U, V, W, PE`.
> 3. **Cable Apantallado:** Cable púrpura `#9B59B6` con 4 conductores apantallados terminando con precisión en la bornera del motor.

---

### Prompt I-05: Tablero de Automatización con PLC y Lógica de Control
*Niveles del simulador:* `38 · Tablero Escuela Proyecto Futuro`

> **Copia y pega este prompt:**
> 
> Genera el script `industrial/generar_i05_plc_automatizacion.py` para crear `industrial/i05_plc_automatizacion.dxf`.
> 
> **Requisitos técnicos estrictos:**
> 1. **Módulo PLC en Riel DIN:**
>    - Bornes de Alimentación 24VDC: `L+, M, PE`.
>    - Bornera de Entradas Digitales: `1M`, `%I0.0`, `%I0.1`, `%I0.2`.
>    - Bornera de Salidas a Relé: `1L`, `%Q0.0`, `%Q0.1`, `%Q0.2`.
> 2. **Sensor Inductivo M18:** Bornera de 3 hilos (+24V Marrón, 0V Azul, OUT Negro a `%I0.0`).
> 3. **Actuador Motor:** Alimentado desde salida de contactor comandado por `%Q0.0`.

---

## 🛠️ Instrucciones de Ejecución y Visualización en AutoCAD

### 1. Ejecución del Generador Maestro
Para compilar y generar la colección completa de los 13 planos DXF con bornes en un solo comando:
```bash
/Users/andreibarwood/.pyenv/versions/hokkaido/bin/python generar_todos_los_planos.py
```

### 2. Parámetros de Visualización en AutoCAD 2024 / 2025
* **Visualización de Grosores:** El motor habilita automáticamente la variable de sistema `$LWDISPLAY = 1`. Si por alguna razón no se aprecia el calibre de los conductores en pantalla, escribir en la línea de comandos de AutoCAD:
  ```text
  LWDISPLAY -> ON
  ```
* **Encuadre Total:** Tras abrir cualquier archivo `.dxf`, ejecutar:
  ```text
  ZOOM -> E  (Zoom Extents)
  ```
* **Impresión / Ploteo:** Las capas de conductores cuentan con calibres asignados entre `0.30 mm` y `0.50 mm`, lo que garantiza una lectura impecable tanto en formato digital (PDF / DWG) como en planos impresos en formato A4, A3 o A1.
