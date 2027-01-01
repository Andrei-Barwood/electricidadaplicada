"""
engine_isometrico.py
--------------------
Motor de proyección isométrica 2D y utilidades avanzadas de dibujo para AutoCAD con ezdxf.
Soporte de alta precisión pedagógica para Domiciliaria e Industrial con visualización
explícita de BORNES (terminales y tornillos de apriete), mecanismos internos y cableado punto a punto.

Colores institucionales TrueColor:
- Fase L1 / Monofásica: #CA0F0E (202, 15, 14)
- Neutro:               #FFFF99 (255, 255, 153)
- Tierra PE:            #92C21D (146, 194, 29)
- Retorno:              #E67E22 (230, 126, 34)
- Retorno 2:            #D35400 (211, 84, 0)
- Puentes / Control:    #3498DB (52, 152, 219)
- Fase L2 Industrial:   #1E1E1E (30, 30, 30)
- Fase L3 Industrial:   #0066CC (0, 102, 204)
- VFD Salida PWM:       #9B59B6 (155, 89, 182)
- Bornes / Latón:       #FFD700 (255, 215, 0)
"""

import math
import ezdxf
from ezdxf import colors

# ==============================================================================
# TABLA DE COLORES TRUECOLOR (RGB)
# ==============================================================================
COLOR_FASE = (202, 15, 14)       # #CA0F0E (L1 / Fase común)
COLOR_NEUTRO = (255, 255, 153)   # #FFFF99 (Neutro)
COLOR_TIERRA = (146, 194, 29)    # #92C21D (PE Verde pistacho)
COLOR_RETORNO = (230, 126, 34)   # #E67E22 (Naranja señalización)
COLOR_RETORNO2 = (211, 84, 0)    # #D35400 (Naranja oscuro / Segundo efecto)
COLOR_PUENTE = (52, 152, 219)    # #3498DB (Azul eléctrico / Viajeros)

COLOR_L2_IND = (30, 30, 30)      # Negro carbón (L2 Industrial)
COLOR_L3_IND = (0, 102, 204)     # Azul industrial (L3 Industrial)
COLOR_VFD_PWM = (155, 89, 182)   # Púrpura apantallado (VFD motor)
COLOR_BORNE = (255, 215, 0)      # Latón / Dorado eléctrico (#FFD700)
COLOR_METAL = (160, 160, 160)    # Chapa metálica / Riel DIN
COLOR_PLACA = (240, 240, 240)    # Placas chuqui blancas

# ==============================================================================
# PROYECCIÓN AXONOMÉTRICA ISOMÉTRICA (30°, 90°, 150°)
# ==============================================================================
def iso_project(x: float, y: float, z: float) -> tuple[float, float]:
    """
    Convierte coordenadas 3D espaciales (x, y, z) a coordenadas 2D isométricas (X, Y).
    Eje X: 30°
    Eje Y: 150°
    Eje Z: 90° (vertical)
    """
    cos30 = math.cos(math.radians(30))
    sin30 = math.sin(math.radians(30))
    x_iso = (x - y) * cos30
    y_iso = (x + y) * sin30 + z
    return (x_iso, y_iso)

def setup_dxf_layers(doc):
    """
    Configura todas las capas estándar con TrueColor y grosores de línea (Lineweight).
    Habilita $LWDISPLAY para que AutoCAD muestre siempre los grosores en pantalla.
    """
    doc.header['$LWDISPLAY'] = 1  # Forzar visualización de grosores

    if "DASHED" not in doc.linetypes:
        try:
            doc.linetypes.add("DASHED", pattern=[0.5, 0.25, -0.25], description="Dashed __ __ __ __")
        except Exception:
            pass

    layers_def = [
        # (Nombre, RGB, Lineweight en 1/100 mm, Linetype)
        ("ARQUITECTURA", (80, 80, 80), 18, "CONTINUOUS"),
        ("CANALIZACION", (150, 150, 150), 15, "DASHED"),
        ("SIMBOLOGIA", (245, 190, 20), 35, "CONTINUOUS"),
        ("APARATOS", (230, 230, 230), 30, "CONTINUOUS"),
        ("BORNES", COLOR_BORNE, 40, "CONTINUOUS"),         # Bornes y tornillos
        ("GABINETE_IND", (170, 170, 170), 30, "CONTINUOUS"),
        ("COND_FASE", COLOR_FASE, 50, "CONTINUOUS"),       # 0.50 mm (grueso y visible)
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
        if name not in doc.layers:
            layer = doc.layers.add(name=name, linetype=ltype)
        else:
            layer = doc.layers.get(name)
        layer.rgb = rgb
        layer.lineweight = lw

def add_iso_line(msp, p1_3d, p2_3d, layer: str, rgb=None, linetype="CONTINUOUS", lineweight=None):
    """Dibuja una línea recta en el plano proyectado 2D a partir de dos puntos 3D."""
    pt1 = iso_project(*p1_3d)
    pt2 = iso_project(*p2_3d)
    attribs = {"layer": layer, "linetype": linetype}
    if rgb:
        attribs["true_color"] = colors.rgb2int(rgb)
    if lineweight:
        attribs["lineweight"] = lineweight
    return msp.add_line(pt1, pt2, dxfattribs=attribs)

def add_iso_ellipse(msp, center_3d, radius: float, plane: str, layer: str, rgb=None, lineweight=None):
    """
    Dibuja un círculo isométrico (isocírculo) en uno de los tres planos axonométricos:
    - 'XY': Techo / Suelo horizontal
    - 'YZ': Pared izquierda (x constante)
    - 'XZ': Pared derecha (y constante)
    """
    c_iso = iso_project(*center_3d)
    ratio = 0.5  # sin(30°)
    if plane == 'XY':
        major_axis = (radius, 0.0, 0.0)
    elif plane == 'YZ':
        ang = math.radians(120)
        major_axis = (radius * math.cos(ang), radius * math.sin(ang), 0.0)
    elif plane == 'XZ':
        ang = math.radians(60)
        major_axis = (radius * math.cos(ang), radius * math.sin(ang), 0.0)
    else:
        major_axis = (radius, 0.0, 0.0)

    attribs = {"layer": layer}
    if lineweight:
        attribs["lineweight"] = lineweight
    if rgb:
        attribs["true_color"] = colors.rgb2int(rgb)
    return msp.add_ellipse(center=c_iso, major_axis=major_axis, ratio=ratio, dxfattribs=attribs)

def draw_wire_path(msp, points_3d, layer: str, rgb=None, lineweight=50, arrow=True):
    """
    Traza un conductor continuo visible a lo largo de una lista de puntos 3D en el espacio isométrico.
    Añade automáticamente una flecha indicadora de sentido de corriente.
    """
    pts_2d = [iso_project(*p) for p in points_3d]
    for i in range(len(pts_2d) - 1):
        p1 = pts_2d[i]
        p2 = pts_2d[i + 1]
        attribs = {"layer": layer, "lineweight": lineweight}
        if rgb:
            attribs["true_color"] = colors.rgb2int(rgb)
        msp.add_line(p1, p2, dxfattribs=attribs)

    if arrow and len(pts_2d) >= 2:
        max_len = 0
        best_seg = (pts_2d[0], pts_2d[1])
        for i in range(len(pts_2d) - 1):
            dx = pts_2d[i+1][0] - pts_2d[i][0]
            dy = pts_2d[i+1][1] - pts_2d[i][1]
            seg_len = math.hypot(dx, dy)
            if seg_len > max_len:
                max_len = seg_len
                best_seg = (pts_2d[i], pts_2d[i+1])

        p_start, p_end = best_seg
        dx = p_end[0] - p_start[0]
        dy = p_end[1] - p_start[1]
        ang = math.atan2(dy, dx)
        mid_x = (p_start[0] + p_end[0]) / 2.0
        mid_y = (p_start[1] + p_end[1]) / 2.0

        arrow_size = 0.14
        arrow_ang = math.radians(28)
        p_tip = (mid_x + arrow_size * 0.5 * math.cos(ang), mid_y + arrow_size * 0.5 * math.sin(ang))
        p_left = (p_tip[0] - arrow_size * math.cos(ang - arrow_ang), p_tip[1] - arrow_size * math.sin(ang - arrow_ang))
        p_right = (p_tip[0] - arrow_size * math.cos(ang + arrow_ang), p_tip[1] - arrow_size * math.sin(ang + arrow_ang))

        attribs = {"layer": layer, "lineweight": lineweight}
        if rgb:
            attribs["true_color"] = colors.rgb2int(rgb)
        msp.add_line(p_tip, p_left, dxfattribs=attribs)
        msp.add_line(p_tip, p_right, dxfattribs=attribs)
        msp.add_line(p_left, p_right, dxfattribs=attribs)

# ==============================================================================
# UTILIDAD MAESTRA: DIBUJO DE BORNE DE CONEXIÓN
# ==============================================================================
def draw_terminal_borne(msp, pos_3d, label: str = "", plane: str = 'YZ', radius: float = 0.032,
                        text_offset_2d=None, text_h: float = 0.07):
    """
    Dibuja un borne físico con ranura de tornillo y etiqueta alfanumérica.
    Retorna la posición 3D exacta para conectar el cable.
    """
    # 1. Círculo exterior de contacto
    add_iso_ellipse(msp, pos_3d, radius, plane, "BORNES", rgb=COLOR_BORNE, lineweight=35)
    # 2. Círculo interior (cabeza del tornillo)
    add_iso_ellipse(msp, pos_3d, radius * 0.55, plane, "BORNES", rgb=(220, 180, 40), lineweight=25)

    # 3. Ranura del tornillo
    r_slot = radius * 0.45
    if plane == 'XY':
        p1 = (pos_3d[0] - r_slot, pos_3d[1], pos_3d[2])
        p2 = (pos_3d[0] + r_slot, pos_3d[1], pos_3d[2])
    elif plane == 'YZ':
        p1 = (pos_3d[0], pos_3d[1] - r_slot, pos_3d[2])
        p2 = (pos_3d[0], pos_3d[1] + r_slot, pos_3d[2])
    else:  # XZ
        p1 = (pos_3d[0] - r_slot, pos_3d[1], pos_3d[2])
        p2 = (pos_3d[0] + r_slot, pos_3d[1], pos_3d[2])
    add_iso_line(msp, p1, p2, "BORNES", rgb=(100, 80, 20), lineweight=25)

    # 4. Etiqueta alfanumérica
    if label:
        c_iso = iso_project(*pos_3d)
        if text_offset_2d is None:
            tx = c_iso[0] + radius * 1.4
            ty = c_iso[1] - text_h * 0.4
        else:
            tx = c_iso[0] + text_offset_2d[0]
            ty = c_iso[1] + text_offset_2d[1]
        msp.add_text(label, dxfattribs={"layer": "TEXTO_BORNES", "height": text_h, "insert": (tx, ty)})

    return pos_3d

# ==============================================================================
# COMPONENTES DOMICILIARIOS DETALLADOS (CON BORNES)
# ==============================================================================
def draw_lamp_fixture(msp, pos_3d, radius: float = 0.22):
    """
    Dibuja un centro de luz completo en el techo (plano XY):
    - Caja octogonal de techo embutida
    - Soquete / Roseta cilíndrico
    - Ampolleta / foco en perspectiva
    - 3 Bornes visibles:
      * 'L': Borne central de Fase / Retorno
      * 'N': Borne lateral roscado de Neutro
      * 'PE': Borne de puesta a tierra de la caja metálica
    Retorna diccionario de bornes 3D: {'L': ..., 'N': ..., 'PE': ..., 'center': ...}
    """
    x, y, z = pos_3d

    # 1. Caja octogonal en el techo
    add_iso_ellipse(msp, (x, y, z), radius * 1.35, 'XY', "SIMBOLOGIA", lineweight=30)
    add_iso_ellipse(msp, (x, y, z), radius, 'XY', "SIMBOLOGIA", lineweight=35)

    # 2. Cruceta de fijación
    add_iso_line(msp, (x - radius, y, z), (x + radius, y, z), "SIMBOLOGIA", lineweight=20)
    add_iso_line(msp, (x, y - radius, z), (x, y + radius, z), "SIMBOLOGIA", lineweight=20)

    # 3. Bulbo de la ampolleta suspendido
    z_bulb = z - 0.12
    add_iso_ellipse(msp, (x, y, z_bulb), radius * 0.65, 'XY', "SIMBOLOGIA", rgb=(255, 230, 100), lineweight=25)
    add_iso_line(msp, (x, y, z), (x, y, z_bulb), "SIMBOLOGIA", lineweight=25)

    # 4. Bornes de conexión física
    p_l = (x - 0.08, y, z)
    p_n = (x + 0.08, y, z)
    p_pe = (x, y + 0.11, z)

    draw_terminal_borne(msp, p_l, "L", 'XY', radius=0.030, text_offset_2d=(-0.16, 0.02))
    draw_terminal_borne(msp, p_n, "N", 'XY', radius=0.030, text_offset_2d=(0.06, 0.02))
    draw_terminal_borne(msp, p_pe, "PE", 'XY', radius=0.030, text_offset_2d=(-0.04, 0.06))

    return {'L': p_l, 'N': p_n, 'PE': p_pe, 'center': pos_3d}

def draw_switch_912_device(msp, pos_3d, plane: str = 'YZ'):
    """
    Dibuja un interruptor 9/12 (1 efecto) con caja, placa chuqui, tecla balancín y bornes:
    - Borne 'L': Entrada de Fase (contacto fijo)
    - Borne '1': Salida de Retorno a lámpara (contacto móvil)
    Retorna: {'L': ..., '1': ..., 'center': ...}
    """
    x, y, z = pos_3d
    w_plate, h_plate = 0.16, 0.26

    # 1. Placa rectangular
    if plane == 'YZ':
        # Pared izquierda
        y1, y2 = y - w_plate / 2, y + w_plate / 2
        z1, z2 = z - h_plate / 2, z + h_plate / 2
        add_iso_line(msp, (x, y1, z1), (x, y2, z1), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y2, z1), (x, y2, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y2, z2), (x, y1, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y1, z2), (x, y1, z1), "APARATOS", lineweight=35)

        # Tecla balancín central
        yt1, yt2 = y - 0.04, y + 0.04
        zt1, zt2 = z - 0.06, z + 0.06
        add_iso_line(msp, (x, yt1, zt1), (x, yt2, zt1), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt2, zt1), (x, yt2, zt2), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt2, zt2), (x, yt1, zt2), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt1, zt2), (x, yt1, zt1), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt1, z), (x, yt2, z), "APARATOS", lineweight=25)  # Eje basculante

        p_l = (x, y - 0.05, z + 0.08)
        p_1 = (x, y - 0.05, z - 0.08)
        draw_terminal_borne(msp, p_l, "L", 'YZ', radius=0.028, text_offset_2d=(-0.14, 0.01))
        draw_terminal_borne(msp, p_1, "1", 'YZ', radius=0.028, text_offset_2d=(-0.14, -0.02))

    else:  # XZ (Pared derecha)
        x1, x2 = x - w_plate / 2, x + w_plate / 2
        z1, z2 = z - h_plate / 2, z + h_plate / 2
        add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
        add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

        xt1, xt2 = x - 0.04, x + 0.04
        zt1, zt2 = z - 0.06, z + 0.06
        add_iso_line(msp, (xt1, y, zt1), (xt2, y, zt1), "APARATOS", lineweight=25)
        add_iso_line(msp, (xt2, y, zt1), (xt2, y, zt2), "APARATOS", lineweight=25)
        add_iso_line(msp, (xt2, y, zt2), (xt1, y, zt2), "APARATOS", lineweight=25)
        add_iso_line(msp, (xt1, y, zt2), (xt1, y, zt1), "APARATOS", lineweight=25)
        add_iso_line(msp, (xt1, y, z), (xt2, y, z), "APARATOS", lineweight=25)

        p_l = (x - 0.05, y, z + 0.08)
        p_1 = (x - 0.05, y, z - 0.08)
        draw_terminal_borne(msp, p_l, "L", 'XZ', radius=0.028, text_offset_2d=(-0.14, 0.01))
        draw_terminal_borne(msp, p_1, "1", 'XZ', radius=0.028, text_offset_2d=(-0.14, -0.02))

    return {'L': p_l, '1': p_1, 'center': pos_3d}

def draw_switch_915_device(msp, pos_3d, plane: str = 'YZ'):
    """
    Dibuja un interruptor 9/15 (Doble Efecto) con 2 teclas balancín y 3 bornes:
    - Borne 'L': Común de Fase
    - Borne '1': Retorno hacia Lámpara 1
    - Borne '2': Retorno hacia Lámpara 2
    Retorna: {'L': ..., '1': ..., '2': ..., 'center': ...}
    """
    x, y, z = pos_3d
    w_plate, h_plate = 0.20, 0.26
    y1, y2 = y - w_plate / 2, y + w_plate / 2
    z1, z2 = z - h_plate / 2, z + h_plate / 2

    # Placa
    add_iso_line(msp, (x, y1, z1), (x, y2, z1), "APARATOS", lineweight=35)
    add_iso_line(msp, (x, y2, z1), (x, y2, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x, y2, z2), (x, y1, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x, y1, z2), (x, y1, z1), "APARATOS", lineweight=35)

    # Dos teclas
    for dy in [-0.04, 0.04]:
        yt1, yt2 = y + dy - 0.025, y + dy + 0.025
        zt1, zt2 = z - 0.05, z + 0.05
        add_iso_line(msp, (x, yt1, zt1), (x, yt2, zt1), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt2, zt1), (x, yt2, zt2), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt2, zt2), (x, yt1, zt2), "APARATOS", lineweight=25)
        add_iso_line(msp, (x, yt1, zt2), (x, yt1, zt1), "APARATOS", lineweight=25)

    p_l = (x, y, z + 0.08)
    p_1 = (x, y - 0.05, z - 0.08)
    p_2 = (x, y + 0.05, z - 0.08)

    draw_terminal_borne(msp, p_l, "L", plane, radius=0.028, text_offset_2d=(-0.02, 0.05))
    draw_terminal_borne(msp, p_1, "1", plane, radius=0.028, text_offset_2d=(-0.12, -0.03))
    draw_terminal_borne(msp, p_2, "2", plane, radius=0.028, text_offset_2d=(0.04, -0.03))

    return {'L': p_l, '1': p_1, '2': p_2, 'center': pos_3d}

def draw_switch_924_device(msp, pos_3d, plane: str = 'YZ', label_sw: str = "9/24"):
    """
    Dibuja un interruptor 9/24 (Conmutador / Escalera / 3 vías) con 3 bornes:
    - Borne 'L': Común del conmutador (Entrada de Fase en SW1, Salida de Retorno en SW2)
    - Borne '1': Borne viajero / puente 1
    - Borne '2': Borne viajero / puente 2
    Retorna: {'L': ..., '1': ..., '2': ..., 'center': ...}
    """
    x, y, z = pos_3d
    w_plate, h_plate = 0.18, 0.26

    if plane == 'YZ':
        y1, y2 = y - w_plate / 2, y + w_plate / 2
        z1, z2 = z - h_plate / 2, z + h_plate / 2
        add_iso_line(msp, (x, y1, z1), (x, y2, z1), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y2, z1), (x, y2, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y2, z2), (x, y1, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y1, z2), (x, y1, z1), "APARATOS", lineweight=35)

        # Tecla
        add_iso_ellipse(msp, (x, y, z), 0.05, 'YZ', "APARATOS", lineweight=25)

        p_l = (x, y, z + 0.08)
        p_1 = (x, y - 0.05, z - 0.08)
        p_2 = (x, y + 0.05, z - 0.08)
        draw_terminal_borne(msp, p_l, "L", 'YZ', radius=0.028, text_offset_2d=(-0.02, 0.05))
        draw_terminal_borne(msp, p_1, "1", 'YZ', radius=0.028, text_offset_2d=(-0.12, -0.03))
        draw_terminal_borne(msp, p_2, "2", 'YZ', radius=0.028, text_offset_2d=(0.04, -0.03))

    else:  # XZ
        x1, x2 = x - w_plate / 2, x + w_plate / 2
        z1, z2 = z - h_plate / 2, z + h_plate / 2
        add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
        add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

        add_iso_ellipse(msp, (x, y, z), 0.05, 'XZ', "APARATOS", lineweight=25)

        p_l = (x, y, z + 0.08)
        p_1 = (x - 0.05, y, z - 0.08)
        p_2 = (x + 0.05, y, z - 0.08)
        draw_terminal_borne(msp, p_l, "L", 'XZ', radius=0.028, text_offset_2d=(-0.02, 0.05))
        draw_terminal_borne(msp, p_1, "1", 'XZ', radius=0.028, text_offset_2d=(-0.12, -0.03))
        draw_terminal_borne(msp, p_2, "2", 'XZ', radius=0.028, text_offset_2d=(0.04, -0.03))

    return {'L': p_l, '1': p_1, '2': p_2, 'center': pos_3d}

def draw_switch_cruce_device(msp, pos_3d, plane: str = 'YZ'):
    """
    Dibuja un interruptor de Cruce (4 vías) con 4 bornes visibles y símbolo de cruce:
    - Bornes de entrada: '1' y '2'
    - Bornes de salida: '3' y '4'
    Retorna: {'1': ..., '2': ..., '3': ..., '4': ..., 'center': ...}
    """
    x, y, z = pos_3d
    w_plate, h_plate = 0.20, 0.28
    y1, y2 = y - w_plate / 2, y + w_plate / 2
    z1, z2 = z - h_plate / 2, z + h_plate / 2

    # Placa
    add_iso_line(msp, (x, y1, z1), (x, y2, z1), "APARATOS", lineweight=35)
    add_iso_line(msp, (x, y2, z1), (x, y2, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x, y2, z2), (x, y1, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x, y1, z2), (x, y1, z1), "APARATOS", lineweight=35)

    # Símbolo esquemático de 4 vías grabado en el mecanismo central
    add_iso_line(msp, (x, y - 0.03, z - 0.03), (x, y + 0.03, z + 0.03), "APARATOS", lineweight=20)
    add_iso_line(msp, (x, y - 0.03, z + 0.03), (x, y + 0.03, z - 0.03), "APARATOS", lineweight=20)

    p_1 = (x, y - 0.05, z + 0.08)
    p_2 = (x, y + 0.05, z + 0.08)
    p_3 = (x, y - 0.05, z - 0.08)
    p_4 = (x, y + 0.05, z - 0.08)

    draw_terminal_borne(msp, p_1, "1", plane, radius=0.026, text_offset_2d=(-0.11, 0.03))
    draw_terminal_borne(msp, p_2, "2", plane, radius=0.026, text_offset_2d=(0.04, 0.03))
    draw_terminal_borne(msp, p_3, "3", plane, radius=0.026, text_offset_2d=(-0.11, -0.03))
    draw_terminal_borne(msp, p_4, "4", plane, radius=0.026, text_offset_2d=(0.04, -0.03))

    return {'1': p_1, '2': p_2, '3': p_3, '4': p_4, 'center': pos_3d}

def draw_socket_device(msp, pos_3d, plane: str = 'XZ'):
    """
    Dibuja una toma de enchufe hembra (10A / 16A + Tierra) con placa chuqui, alvéolos y bornes:
    - Borne 'L': Fase (rojo)
    - Borne 'PE': Tierra de protección central (verde)
    - Borne 'N': Neutro (amarillo)
    Retorna: {'L': ..., 'PE': ..., 'N': ..., 'center': ...}
    """
    x, y, z = pos_3d
    w_plate, h_plate = 0.20, 0.26

    if plane == 'XZ':
        x1, x2 = x - w_plate / 2, x + w_plate / 2
        z1, z2 = z - h_plate / 2, z + h_plate / 2
        add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
        add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

        # Alvéolos frontales de enchufe (3 orificios norma)
        add_iso_ellipse(msp, (x - 0.04, y, z), 0.016, 'XZ', "APARATOS", lineweight=30)
        add_iso_ellipse(msp, (x, y, z), 0.016, 'XZ', "APARATOS", lineweight=30)
        add_iso_ellipse(msp, (x + 0.04, y, z), 0.016, 'XZ', "APARATOS", lineweight=30)

        # Bornes traseros visibles
        p_l = (x - 0.05, y, z + 0.07)
        p_pe = (x, y, z + 0.07)
        p_n = (x + 0.05, y, z + 0.07)

        draw_terminal_borne(msp, p_l, "L", 'XZ', radius=0.024, text_offset_2d=(-0.10, 0.03))
        draw_terminal_borne(msp, p_pe, "PE", 'XZ', radius=0.024, text_offset_2d=(-0.03, 0.04))
        draw_terminal_borne(msp, p_n, "N", 'XZ', radius=0.024, text_offset_2d=(0.04, 0.03))

    else:  # YZ
        y1, y2 = y - w_plate / 2, y + w_plate / 2
        z1, z2 = z - h_plate / 2, z + h_plate / 2
        add_iso_line(msp, (x, y1, z1), (x, y2, z1), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y2, z1), (x, y2, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y2, z2), (x, y1, z2), "APARATOS", lineweight=35)
        add_iso_line(msp, (x, y1, z2), (x, y1, z1), "APARATOS", lineweight=35)

        add_iso_ellipse(msp, (x, y - 0.04, z), 0.016, 'YZ', "APARATOS", lineweight=30)
        add_iso_ellipse(msp, (x, y, z), 0.016, 'YZ', "APARATOS", lineweight=30)
        add_iso_ellipse(msp, (x, y + 0.04, z), 0.016, 'YZ', "APARATOS", lineweight=30)

        p_l = (x, y - 0.05, z + 0.07)
        p_pe = (x, y, z + 0.07)
        p_n = (x, y + 0.05, z + 0.07)

        draw_terminal_borne(msp, p_l, "L", 'YZ', radius=0.024, text_offset_2d=(-0.10, 0.03))
        draw_terminal_borne(msp, p_pe, "PE", 'YZ', radius=0.024, text_offset_2d=(-0.03, 0.04))
        draw_terminal_borne(msp, p_n, "N", 'YZ', radius=0.024, text_offset_2d=(0.04, 0.03))

    return {'L': p_l, 'PE': p_pe, 'N': p_n, 'center': pos_3d}

def draw_tda_panel(msp, pos_3d, width=0.75, height=0.90):
    """
    Dibuja un Tablero General TDA detallado y abierto en pared izquierda (YZ):
    - Gabinete metálico embutido
    - Puerta rebatida con bisagras
    - Riel DIN omega
    - Disyuntor General 2P (Bornes Entrada: L_GEN_IN, N_GEN_IN / Salida: L_GEN_OUT, N_GEN_OUT)
    - Interruptor Diferencial 2P (Bornes Entrada: L_DIF_IN, N_DIF_IN / Salida: L_DIF_OUT, N_DIF_OUT)
    - Disyuntor Circuito 1 (Alumbrado 10A): Entrada L_C1_IN / Salida L_C1_OUT
    - Disyuntor Circuito 2 (Enchufes 16A): Entrada L_C2_IN / Salida L_C2_OUT
    - Barra de Neutro (Bornes N)
    - Barra de Tierra de Protección PE (Bornes PE)
    Retorna diccionario completo de bornes.
    """
    x, y, z = pos_3d
    y1, y2 = y - width / 2, y + width / 2
    z1, z2 = z, z + height

    # 1. Caja del gabinete
    add_iso_line(msp, (x, y1, z1), (x, y2, z1), "GABINETE_IND", lineweight=40)
    add_iso_line(msp, (x, y2, z1), (x, y2, z2), "GABINETE_IND", lineweight=40)
    add_iso_line(msp, (x, y2, z2), (x, y1, z2), "GABINETE_IND", lineweight=40)
    add_iso_line(msp, (x, y1, z2), (x, y1, z1), "GABINETE_IND", lineweight=40)

    # 2. Riel DIN omega central
    z_rail = z + height * 0.50
    add_iso_line(msp, (x, y1 + 0.05, z_rail), (x, y2 - 0.05, z_rail), "GABINETE_IND", rgb=COLOR_METAL, lineweight=35)

    # 3. Módulos de protección montados en riel
    # A) Disyuntor General 25A
    yg = y - 0.22
    add_iso_line(msp, (x, yg - 0.05, z_rail - 0.12), (x, yg + 0.05, z_rail - 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yg + 0.05, z_rail - 0.12), (x, yg + 0.05, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yg + 0.05, z_rail + 0.12), (x, yg - 0.05, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yg - 0.05, z_rail + 0.12), (x, yg - 0.05, z_rail - 0.12), "APARATOS", lineweight=30)

    # B) Diferencial 25A / 30mA
    yd = y - 0.08
    add_iso_line(msp, (x, yd - 0.05, z_rail - 0.12), (x, yd + 0.05, z_rail - 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yd + 0.05, z_rail - 0.12), (x, yd + 0.05, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yd + 0.05, z_rail + 0.12), (x, yd - 0.05, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yd - 0.05, z_rail + 0.12), (x, yd - 0.05, z_rail - 0.12), "APARATOS", lineweight=30)

    # C) Disyuntor C1 (Alumbrado 10A 1P)
    yc1 = y + 0.06
    add_iso_line(msp, (x, yc1 - 0.035, z_rail - 0.12), (x, yc1 + 0.035, z_rail - 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yc1 + 0.035, z_rail - 0.12), (x, yc1 + 0.035, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yc1 + 0.035, z_rail + 0.12), (x, yc1 - 0.035, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yc1 - 0.035, z_rail + 0.12), (x, yc1 - 0.035, z_rail - 0.12), "APARATOS", lineweight=30)

    # D) Disyuntor C2 (Enchufes 16A 1P)
    yc2 = y + 0.16
    add_iso_line(msp, (x, yc2 - 0.035, z_rail - 0.12), (x, yc2 + 0.035, z_rail - 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yc2 + 0.035, z_rail - 0.12), (x, yc2 + 0.035, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yc2 + 0.035, z_rail + 0.12), (x, yc2 - 0.035, z_rail + 0.12), "APARATOS", lineweight=30)
    add_iso_line(msp, (x, yc2 - 0.035, z_rail + 0.12), (x, yc2 - 0.035, z_rail - 0.12), "APARATOS", lineweight=30)

    # 4. Barra de Neutro (peineta aislada superior)
    z_bar_n = z + height - 0.08
    add_iso_line(msp, (x, y - 0.05, z_bar_n), (x, y2 - 0.08, z_bar_n), "APARATOS", rgb=(100, 150, 255), lineweight=35)
    # 5. Barra de Tierra PE (peineta de cobre inferior)
    z_bar_pe = z + 0.08
    add_iso_line(msp, (x, y - 0.20, z_bar_pe), (x, y2 - 0.08, z_bar_pe), "APARATOS", rgb=COLOR_TIERRA, lineweight=35)

    # 6. Bornes explícitos
    # General (Entrada arriba, Salida abajo)
    p_gen_l_in = (x, yg - 0.025, z_rail + 0.12)
    p_gen_n_in = (x, yg + 0.025, z_rail + 0.12)
    p_gen_l_out = (x, yg - 0.025, z_rail - 0.12)
    p_gen_n_out = (x, yg + 0.025, z_rail - 0.12)
    draw_terminal_borne(msp, p_gen_l_in, "L_in", 'YZ', radius=0.022, text_offset_2d=(-0.11, 0.03))
    draw_terminal_borne(msp, p_gen_n_in, "N_in", 'YZ', radius=0.022, text_offset_2d=(0.03, 0.03))
    draw_terminal_borne(msp, p_gen_l_out, "L1", 'YZ', radius=0.022, text_offset_2d=(-0.10, -0.04))
    draw_terminal_borne(msp, p_gen_n_out, "N1", 'YZ', radius=0.022, text_offset_2d=(0.03, -0.04))

    # Diferencial
    p_dif_l_in = (x, yd - 0.025, z_rail + 0.12)
    p_dif_n_in = (x, yd + 0.025, z_rail + 0.12)
    p_dif_l_out = (x, yd - 0.025, z_rail - 0.12)
    p_dif_n_out = (x, yd + 0.025, z_rail - 0.12)
    draw_terminal_borne(msp, p_dif_l_in, "L_d", 'YZ', radius=0.022, text_offset_2d=(-0.10, 0.03))
    draw_terminal_borne(msp, p_dif_n_in, "N_d", 'YZ', radius=0.022, text_offset_2d=(0.03, 0.03))
    draw_terminal_borne(msp, p_dif_l_out, "L", 'YZ', radius=0.022, text_offset_2d=(-0.10, -0.04))
    draw_terminal_borne(msp, p_dif_n_out, "N", 'YZ', radius=0.022, text_offset_2d=(0.03, -0.04))

    # C1 (Alumbrado)
    p_c1_in = (x, yc1, z_rail + 0.12)
    p_c1_out = (x, yc1, z_rail - 0.12)
    draw_terminal_borne(msp, p_c1_in, "1", 'YZ', radius=0.022, text_offset_2d=(-0.02, 0.03))
    draw_terminal_borne(msp, p_c1_out, "C1", 'YZ', radius=0.022, text_offset_2d=(-0.02, -0.04))

    # C2 (Enchufes)
    p_c2_in = (x, yc2, z_rail + 0.12)
    p_c2_out = (x, yc2, z_rail - 0.12)
    draw_terminal_borne(msp, p_c2_in, "2", 'YZ', radius=0.022, text_offset_2d=(-0.02, 0.03))
    draw_terminal_borne(msp, p_c2_out, "C2", 'YZ', radius=0.022, text_offset_2d=(-0.02, -0.04))

    # Barra Neutro bornes
    p_bar_n_in = (x, y + 0.02, z_bar_n)
    p_bar_n_c1 = (x, y + 0.12, z_bar_n)
    p_bar_n_c2 = (x, y + 0.22, z_bar_n)
    draw_terminal_borne(msp, p_bar_n_in, "N_in", 'YZ', radius=0.022, text_offset_2d=(-0.02, 0.03))
    draw_terminal_borne(msp, p_bar_n_c1, "N_c1", 'YZ', radius=0.022, text_offset_2d=(-0.02, 0.03))
    draw_terminal_borne(msp, p_bar_n_c2, "N_c2", 'YZ', radius=0.022, text_offset_2d=(-0.02, 0.03))

    # Barra PE bornes
    p_bar_pe_in = (x, y - 0.12, z_bar_pe)
    p_bar_pe_c1 = (x, y + 0.08, z_bar_pe)
    p_bar_pe_c2 = (x, y + 0.20, z_bar_pe)
    draw_terminal_borne(msp, p_bar_pe_in, "PE_g", 'YZ', radius=0.022, text_offset_2d=(-0.02, -0.04))
    draw_terminal_borne(msp, p_bar_pe_c1, "PE_c1", 'YZ', radius=0.022, text_offset_2d=(-0.02, -0.04))
    draw_terminal_borne(msp, p_bar_pe_c2, "PE_c2", 'YZ', radius=0.022, text_offset_2d=(-0.02, -0.04))

    # Puentes internos del tablero
    draw_wire_path(msp, [p_gen_l_out, (x, yg - 0.025, z_rail - 0.18), (x, yd - 0.025, z_rail - 0.18), p_dif_l_in], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [p_gen_n_out, (x, yg + 0.025, z_rail - 0.16), (x, yd + 0.025, z_rail - 0.16), p_dif_n_in], "COND_NEUTRO", arrow=False, lineweight=35)
    draw_wire_path(msp, [p_dif_l_out, (x, yd - 0.025, z_rail - 0.20), (x, yc1, z_rail - 0.20), p_c1_in], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [(x, yc1, z_rail - 0.20), (x, yc2, z_rail - 0.20), p_c2_in], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [p_dif_n_out, (x, yd + 0.025, z_rail - 0.22), (x, y + 0.02, z_bar_n - 0.08), p_bar_n_in], "COND_NEUTRO", arrow=False, lineweight=35)

    return {
        'L_GEN_IN': p_gen_l_in, 'N_GEN_IN': p_gen_n_in,
        'PE_IN': p_bar_pe_in,
        'C1_FASE': p_c1_out, 'C1_NEUTRO': p_bar_n_c1, 'C1_TIERRA': p_bar_pe_c1,
        'C2_FASE': p_c2_out, 'C2_NEUTRO': p_bar_n_c2, 'C2_TIERRA': p_bar_pe_c2,
        'center': pos_3d
    }

# ==============================================================================
# COMPONENTES INDUSTRIALES DETALLADOS (CON BORNES)
# ==============================================================================
def draw_contactor_device(msp, pos_3d, tag: str = "KM1", dx: float = 0.22, dz: float = 0.28):
    """
    Dibuja un Contactor industrial con bornes de fuerza, bobina y auxiliares:
    - Bornes de fuerza entrada: 1/L1, 3/L2, 5/L3
    - Bornes de fuerza salida: 2/T1, 4/T2, 6/T3
    - Bornes de bobina: A1 (arriba), A2 (abajo)
    - Bornes contacto NO: 13 (arriba), 14 (abajo)
    - Bornes contacto NC: 21 (arriba), 22 (abajo)
    Retorna diccionario de bornes.
    """
    x, y, z = pos_3d
    x1, x2 = x - dx / 2, x + dx / 2
    z1, z2 = z - dz / 2, z + dz / 2

    # Cuerpo del contactor
    add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

    # Rótulo del aparato
    c_iso = iso_project(x, y, z)
    msp.add_text(tag, dxfattribs={"layer": "TEXTO", "height": 0.08, "insert": (c_iso[0] - 0.08, c_iso[1] - 0.03)})

    # Bornes superiores (Entrada Fuerza + A1 + 13 NO + 21 NC)
    p_1 = (x - 0.07, y, z2)
    p_3 = (x, y, z2)
    p_5 = (x + 0.07, y, z2)
    p_a1 = (x - 0.09, y, z2 - 0.05)
    p_13 = (x + 0.09, y, z2 - 0.05)

    draw_terminal_borne(msp, p_1, "1/L1", 'XZ', radius=0.022, text_offset_2d=(-0.14, 0.03))
    draw_terminal_borne(msp, p_3, "3/L2", 'XZ', radius=0.022, text_offset_2d=(-0.04, 0.04))
    draw_terminal_borne(msp, p_5, "5/L3", 'XZ', radius=0.022, text_offset_2d=(0.04, 0.03))
    draw_terminal_borne(msp, p_a1, "A1", 'XZ', radius=0.020, text_offset_2d=(-0.11, 0.01))
    draw_terminal_borne(msp, p_13, "13", 'XZ', radius=0.020, text_offset_2d=(0.03, 0.01))
    p_21 = (x + 0.09, y, z + 0.035)
    p_22 = (x + 0.09, y, z - 0.035)
    draw_terminal_borne(msp, p_21, "21", 'XZ', radius=0.014, text_offset_2d=(0.13, 0.03))
    draw_terminal_borne(msp, p_22, "22", 'XZ', radius=0.014, text_offset_2d=(0.13, 0.0))

    # Bornes inferiores (Salida Fuerza + A2 + 14 NO + 22 NC)
    p_2 = (x - 0.07, y, z1)
    p_4 = (x, y, z1)
    p_6 = (x + 0.07, y, z1)
    p_a2 = (x - 0.09, y, z1 + 0.05)
    p_14 = (x + 0.09, y, z1 + 0.05)

    draw_terminal_borne(msp, p_2, "2/T1", 'XZ', radius=0.022, text_offset_2d=(-0.14, -0.04))
    draw_terminal_borne(msp, p_4, "4/T2", 'XZ', radius=0.022, text_offset_2d=(-0.04, -0.05))
    draw_terminal_borne(msp, p_6, "6/T3", 'XZ', radius=0.022, text_offset_2d=(0.04, -0.04))
    draw_terminal_borne(msp, p_a2, "A2", 'XZ', radius=0.020, text_offset_2d=(-0.11, -0.02))
    draw_terminal_borne(msp, p_14, "14", 'XZ', radius=0.020, text_offset_2d=(0.03, -0.02))

    return {
        '1': p_1, '3': p_3, '5': p_5,
        '2': p_2, '4': p_4, '6': p_6,
        'A1': p_a1, 'A2': p_a2,
        '13': p_13, '14': p_14,
        '21': p_21, '22': p_22,
        'center': pos_3d
    }

def draw_guardamotor_device(msp, pos_3d, tag: str = "Q1", dx: float = 0.20, dz: float = 0.25):
    """Dibuja un Guardamotor industrial con bornes 1-3-5 y 2-4-6."""
    x, y, z = pos_3d
    x1, x2 = x - dx / 2, x + dx / 2
    z1, z2 = z - dz / 2, z + dz / 2

    add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

    add_iso_ellipse(msp, (x, y, z), 0.04, 'XZ', "APARATOS", lineweight=25)  # Perilla rotativa
    c_iso = iso_project(x, y, z + 0.06)
    msp.add_text(tag, dxfattribs={"layer": "TEXTO", "height": 0.08, "insert": (c_iso[0] - 0.06, c_iso[1])})

    p_1 = (x - 0.06, y, z2)
    p_3 = (x, y, z2)
    p_5 = (x + 0.06, y, z2)
    draw_terminal_borne(msp, p_1, "1", 'XZ', radius=0.022, text_offset_2d=(-0.08, 0.03))
    draw_terminal_borne(msp, p_3, "3", 'XZ', radius=0.022, text_offset_2d=(-0.03, 0.04))
    draw_terminal_borne(msp, p_5, "5", 'XZ', radius=0.022, text_offset_2d=(0.04, 0.03))

    p_2 = (x - 0.06, y, z1)
    p_4 = (x, y, z1)
    p_6 = (x + 0.06, y, z1)
    draw_terminal_borne(msp, p_2, "2", 'XZ', radius=0.022, text_offset_2d=(-0.08, -0.04))
    draw_terminal_borne(msp, p_4, "4", 'XZ', radius=0.022, text_offset_2d=(-0.03, -0.05))
    draw_terminal_borne(msp, p_6, "6", 'XZ', radius=0.022, text_offset_2d=(0.04, -0.04))

    return {'1': p_1, '3': p_3, '5': p_5, '2': p_2, '4': p_4, '6': p_6, 'center': pos_3d}

def draw_thermal_relay_device(msp, pos_3d, tag: str = "F1", dx: float = 0.20, dz: float = 0.20):
    """Dibuja un relé térmico con bornes de fuerza 2-4-6 y contactos de mando 95-96 (NC) y 97-98 (NO)."""
    x, y, z = pos_3d
    x1, x2 = x - dx / 2, x + dx / 2
    z1, z2 = z - dz / 2, z + dz / 2

    add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=30)
    add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=30)
    add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=30)
    add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=30)

    c_iso = iso_project(x, y, z)
    msp.add_text(tag, dxfattribs={"layer": "TEXTO", "height": 0.07, "insert": (c_iso[0] - 0.05, c_iso[1] - 0.02)})

    # Salida a motor
    p_2 = (x - 0.06, y, z1)
    p_4 = (x, y, z1)
    p_6 = (x + 0.06, y, z1)
    draw_terminal_borne(msp, p_2, "2/T1", 'XZ', radius=0.022, text_offset_2d=(-0.14, -0.04))
    draw_terminal_borne(msp, p_4, "4/T2", 'XZ', radius=0.022, text_offset_2d=(-0.04, -0.05))
    draw_terminal_borne(msp, p_6, "6/T3", 'XZ', radius=0.022, text_offset_2d=(0.04, -0.04))

    # Mando NC 95-96
    p_95 = (x - 0.06, y, z + 0.04)
    p_96 = (x - 0.02, y, z + 0.04)
    draw_terminal_borne(msp, p_95, "95", 'XZ', radius=0.018, text_offset_2d=(-0.08, 0.02))
    draw_terminal_borne(msp, p_96, "96", 'XZ', radius=0.018, text_offset_2d=(0.02, 0.02))

    return {'2': p_2, '4': p_4, '6': p_6, '95': p_95, '96': p_96, 'center': pos_3d}

def draw_pushbutton_station_detailed(msp, pos_3d, width=0.26, height=0.52, kind="start_stop"):
    """
    Dibuja una estación de pulsadores industriales con bornes visibles:
    - Pulsador Parada NC (Rojo): bornes 11 y 12
    - Pulsador Marcha NO (Verde): bornes 13 y 14
    - Si kind == "fwd_rev_stop": pulsador Marcha REV (NO): bornes 23 y 24
    Retorna diccionario de bornes.
    """
    x, y, z = pos_3d
    add_iso_line(msp, (x, y, z), (x, y + width, z), "GABINETE_IND", lineweight=35)
    add_iso_line(msp, (x, y + width, z), (x, y + width, z + height), "GABINETE_IND", lineweight=35)
    add_iso_line(msp, (x, y + width, z + height), (x, y, z + height), "GABINETE_IND", lineweight=35)
    add_iso_line(msp, (x, y, z + height), (x, y, z), "GABINETE_IND", lineweight=35)

    if kind == "start_stop":
        # Botón Parada NC (Rojo)
        p_stop = (x, y + width / 2, z + height * 0.72)
        add_iso_ellipse(msp, p_stop, 0.065, 'YZ', "SIMBOLOGIA", rgb=COLOR_FASE, lineweight=35)
        p_11 = (x, y + width * 0.25, z + height * 0.72)
        p_12 = (x, y + width * 0.75, z + height * 0.72)
        draw_terminal_borne(msp, p_11, "11(NC)", 'YZ', radius=0.020, text_offset_2d=(-0.15, 0.02))
        draw_terminal_borne(msp, p_12, "12", 'YZ', radius=0.020, text_offset_2d=(0.03, 0.02))

        # Botón Marcha NO (Verde)
        p_start = (x, y + width / 2, z + height * 0.28)
        add_iso_ellipse(msp, p_start, 0.065, 'YZ', "SIMBOLOGIA", rgb=COLOR_TIERRA, lineweight=35)
        p_13 = (x, y + width * 0.25, z + height * 0.28)
        p_14 = (x, y + width * 0.75, z + height * 0.28)
        draw_terminal_borne(msp, p_13, "13(NO)", 'YZ', radius=0.020, text_offset_2d=(-0.15, 0.02))
        draw_terminal_borne(msp, p_14, "14", 'YZ', radius=0.020, text_offset_2d=(0.03, 0.02))

        return {'11': p_11, '12': p_12, '13': p_13, '14': p_14, 'center': pos_3d}

    else:  # fwd_rev_stop (I-02 Inversión de giro)
        p_stop = (x, y + width / 2, z + height * 0.80)
        add_iso_ellipse(msp, p_stop, 0.055, 'YZ', "SIMBOLOGIA", rgb=COLOR_FASE, lineweight=35)
        p_11 = (x, y + width * 0.25, z + height * 0.80)
        p_12 = (x, y + width * 0.75, z + height * 0.80)
        draw_terminal_borne(msp, p_11, "11", 'YZ', radius=0.018, text_offset_2d=(-0.10, 0.02))
        draw_terminal_borne(msp, p_12, "12", 'YZ', radius=0.018, text_offset_2d=(0.03, 0.02))

        p_fwd = (x, y + width / 2, z + height * 0.50)
        add_iso_ellipse(msp, p_fwd, 0.055, 'YZ', "SIMBOLOGIA", rgb=COLOR_TIERRA, lineweight=35)
        p_13 = (x, y + width * 0.25, z + height * 0.50)
        p_14 = (x, y + width * 0.75, z + height * 0.50)
        draw_terminal_borne(msp, p_13, "13(FWD)", 'YZ', radius=0.018, text_offset_2d=(-0.16, 0.02))
        draw_terminal_borne(msp, p_14, "14", 'YZ', radius=0.018, text_offset_2d=(0.03, 0.02))

        p_rev = (x, y + width / 2, z + height * 0.20)
        add_iso_ellipse(msp, p_rev, 0.055, 'YZ', "SIMBOLOGIA", rgb=COLOR_PUENTE, lineweight=35)
        p_23 = (x, y + width * 0.25, z + height * 0.20)
        p_24 = (x, y + width * 0.75, z + height * 0.20)
        draw_terminal_borne(msp, p_23, "23(REV)", 'YZ', radius=0.018, text_offset_2d=(-0.16, 0.02))
        draw_terminal_borne(msp, p_24, "24", 'YZ', radius=0.018, text_offset_2d=(0.03, 0.02))

        return {'11': p_11, '12': p_12, '13': p_13, '14': p_14, '23': p_23, '24': p_24, 'center': pos_3d}

def draw_motor_detailed(msp, pos_3d, radius=0.28, length=0.65, connection='star'):
    """
    Dibuja un motor trifásico completo en perspectiva isométrica con bornera de 6 bornes:
    - Fila trasera: W2, U2, V2
    - Fila delantera: U1, V1, W1
    - Borne de tierra: PE
    - Chapas puente de cobre:
      * 'star': Puente horizontal W2 - U2 - V2 (estrella)
      * 'delta': Puentes verticales U1-W2, V1-U2, W1-V2 (triángulo)
      * '6_wires': 6 bornes independientes sin puentes fijos (Estrella-Triángulo I-03)
    Retorna diccionario de bornes 3D.
    """
    x, y, z = pos_3d

    # 1. Cilindro principal del estator
    c_back = (x, y, z + radius)
    c_front = (x + length, y, z + radius)
    add_iso_ellipse(msp, c_back, radius, 'YZ', "SIMBOLOGIA", lineweight=35)
    add_iso_ellipse(msp, c_front, radius, 'YZ', "SIMBOLOGIA", lineweight=35)

    add_iso_line(msp, (x, y - radius, z + radius), (x + length, y - radius, z + radius), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (x, y + radius, z + radius), (x + length, y + radius, z + radius), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (x, y, z + 2 * radius), (x + length, y, z + 2 * radius), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (x, y, z), (x + length, y, z), "SIMBOLOGIA", lineweight=30)

    # 2. Eje frontal con chavetero
    p_shaft_end = (x + length + 0.22, y, z + radius)
    add_iso_line(msp, c_front, p_shaft_end, "SIMBOLOGIA", lineweight=40)
    add_iso_ellipse(msp, p_shaft_end, radius * 0.28, 'YZ', "SIMBOLOGIA", lineweight=35)

    # 3. Patas de fijación al suelo
    add_iso_line(msp, (x + 0.1, y - radius * 1.1, z), (x + 0.1, y + radius * 1.1, z), "SIMBOLOGIA", lineweight=35)
    add_iso_line(msp, (x + length - 0.1, y - radius * 1.1, z), (x + length - 0.1, y + radius * 1.1, z), "SIMBOLOGIA", lineweight=35)

    # 4. Caja de bornes superior abierta
    bx = x + length * 0.25
    by = y - radius * 0.45
    bz = z + 2 * radius
    bdx, bdy, bdz = length * 0.50, radius * 0.90, 0.14

    add_iso_line(msp, (bx, by, bz), (bx + bdx, by, bz), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (bx + bdx, by, bz), (bx + bdx, by + bdy, bz), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (bx + bdx, by + bdy, bz), (bx, by + bdy, bz), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (bx, by + bdy, bz), (bx, by, bz), "SIMBOLOGIA", lineweight=30)

    add_iso_line(msp, (bx, by, bz + bdz), (bx + bdx, by, bz + bdz), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (bx + bdx, by, bz + bdz), (bx + bdx, by + bdy, bz + bdz), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (bx + bdx, by + bdy, bz + bdz), (bx, by + bdy, bz + bdz), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (bx, by + bdy, bz + bdz), (bx, by, bz + bdz), "SIMBOLOGIA", lineweight=30)

    # Placa baquelita y bornes de conexión
    z_tb = bz + bdz
    p_u1 = (bx + bdx * 0.25, by + bdy * 0.30, z_tb)
    p_v1 = (bx + bdx * 0.50, by + bdy * 0.30, z_tb)
    p_w1 = (bx + bdx * 0.75, by + bdy * 0.30, z_tb)

    p_w2 = (bx + bdx * 0.25, by + bdy * 0.70, z_tb)
    p_u2 = (bx + bdx * 0.50, by + bdy * 0.70, z_tb)
    p_v2 = (bx + bdx * 0.75, by + bdy * 0.70, z_tb)

    p_pe = (bx + bdx * 0.90, by + bdy * 0.50, z_tb)

    draw_terminal_borne(msp, p_u1, "U1", 'XY', radius=0.022, text_offset_2d=(-0.04, -0.04))
    draw_terminal_borne(msp, p_v1, "V1", 'XY', radius=0.022, text_offset_2d=(-0.04, -0.04))
    draw_terminal_borne(msp, p_w1, "W1", 'XY', radius=0.022, text_offset_2d=(-0.04, -0.04))

    draw_terminal_borne(msp, p_w2, "W2", 'XY', radius=0.022, text_offset_2d=(-0.04, 0.04))
    draw_terminal_borne(msp, p_u2, "U2", 'XY', radius=0.022, text_offset_2d=(-0.04, 0.04))
    draw_terminal_borne(msp, p_v2, "V2", 'XY', radius=0.022, text_offset_2d=(-0.04, 0.04))

    draw_terminal_borne(msp, p_pe, "PE", 'XY', radius=0.020, text_offset_2d=(0.04, 0.01))

    # Chapas de conexión según configuración
    if connection == 'star':
        # Puente de cobre horizontal uniendo W2-U2-V2
        add_iso_line(msp, p_w2, p_v2, "BORNES", rgb=COLOR_BORNE, lineweight=45)
    elif connection == 'delta':
        # Puentes de cobre verticales U1-W2, V1-U2, W1-V2
        add_iso_line(msp, p_u1, p_w2, "BORNES", rgb=COLOR_BORNE, lineweight=45)
        add_iso_line(msp, p_v1, p_u2, "BORNES", rgb=COLOR_BORNE, lineweight=45)
        add_iso_line(msp, p_w1, p_v2, "BORNES", rgb=COLOR_BORNE, lineweight=45)

    return {
        'U1': p_u1, 'V1': p_v1, 'W1': p_w1,
        'W2': p_w2, 'U2': p_u2, 'V2': p_v2,
        'PE': p_pe,
        'center': pos_3d
    }

def draw_vfd_detailed(msp, pos_3d, dx=0.35, dz=0.55):
    """
    Dibuja un variador de frecuencia (VFD) con panel frontal HMI, potenciómetro y borneras:
    - Entrada Fuerza: L1, L2, L3, PE
    - Salida Motor PWM: U, V, W, PE_M
    - Control 24VDC: +24V, DI1, DI2, COM
    Retorna diccionario de bornes.
    """
    x, y, z = pos_3d
    x1, x2 = x - dx / 2, x + dx / 2
    z1, z2 = z - dz / 2, z + dz / 2

    # Chasis VFD
    add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

    # Pantalla HMI digital
    add_iso_ellipse(msp, (x, y, z + dz * 0.22), 0.08, 'XZ', "SIMBOLOGIA", lineweight=30)
    c_txt = iso_project(x, y, z + dz * 0.22)
    msp.add_text("50.0Hz", dxfattribs={"layer": "TEXTO", "height": 0.05, "insert": (c_txt[0] - 0.08, c_txt[1] - 0.02)})

    # Potenciómetro analógico
    add_iso_ellipse(msp, (x, y, z - 0.02), 0.035, 'XZ', "APARATOS", lineweight=25)

    # Bornes de entrada fuerza superior (L1, L2, L3, PE)
    p_l1 = (x - 0.10, y, z2)
    p_l2 = (x - 0.04, y, z2)
    p_l3 = (x + 0.02, y, z2)
    p_pe = (x + 0.08, y, z2)
    draw_terminal_borne(msp, p_l1, "L1", 'XZ', radius=0.020, text_offset_2d=(-0.08, 0.03))
    draw_terminal_borne(msp, p_l2, "L2", 'XZ', radius=0.020, text_offset_2d=(-0.03, 0.03))
    draw_terminal_borne(msp, p_l3, "L3", 'XZ', radius=0.020, text_offset_2d=(0.02, 0.03))
    draw_terminal_borne(msp, p_pe, "PE", 'XZ', radius=0.020, text_offset_2d=(0.04, 0.03))

    # Bornes de salida al motor inferior (U, V, W, PE)
    p_u = (x - 0.10, y, z1)
    p_v = (x - 0.04, y, z1)
    p_w = (x + 0.02, y, z1)
    p_pem = (x + 0.08, y, z1)
    draw_terminal_borne(msp, p_u, "U", 'XZ', radius=0.020, text_offset_2d=(-0.08, -0.04))
    draw_terminal_borne(msp, p_v, "V", 'XZ', radius=0.020, text_offset_2d=(-0.03, -0.04))
    draw_terminal_borne(msp, p_w, "W", 'XZ', radius=0.020, text_offset_2d=(0.02, -0.04))
    draw_terminal_borne(msp, p_pem, "PE", 'XZ', radius=0.020, text_offset_2d=(0.04, -0.04))

    return {
        'L1': p_l1, 'L2': p_l2, 'L3': p_l3, 'PE_IN': p_pe,
        'U': p_u, 'V': p_v, 'W': p_w, 'PE_OUT': p_pem,
        'center': pos_3d
    }

def draw_plc_detailed(msp, pos_3d, dx=0.55, dz=0.38):
    """
    Dibuja un autómata programable (PLC) con borneras completas:
    - Bornera superior: Alimentación 24VDC (L+, M, PE) y Entradas Digitales (1M, %I0.0, %I0.1, %I0.2)
    - Bornera inferior: Salidas Digitales a Relé (1L, %Q0.0, %Q0.1, %Q0.2)
    Retorna diccionario de bornes.
    """
    x, y, z = pos_3d
    x1, x2 = x - dx / 2, x + dx / 2
    z1, z2 = z - dz / 2, z + dz / 2

    add_iso_line(msp, (x1, y, z1), (x2, y, z1), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z1), (x2, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x2, y, z2), (x1, y, z2), "APARATOS", lineweight=35)
    add_iso_line(msp, (x1, y, z2), (x1, y, z1), "APARATOS", lineweight=35)

    # LEDs de estado
    c_iso = iso_project(x, y, z + 0.04)
    msp.add_text("PLC CPU 24VDC", dxfattribs={"layer": "TEXTO", "height": 0.08, "insert": (c_iso[0] - 0.16, c_iso[1])})

    # Bornes superiores (Entradas + Power)
    p_lp = (x - 0.22, y, z2)
    p_m = (x - 0.16, y, z2)
    p_pe = (x - 0.10, y, z2)
    p_1m = (x - 0.02, y, z2)
    p_i0 = (x + 0.06, y, z2)
    p_i1 = (x + 0.14, y, z2)
    p_i2 = (x + 0.22, y, z2)

    draw_terminal_borne(msp, p_lp, "L+", 'XZ', radius=0.018, text_offset_2d=(-0.06, 0.03))
    draw_terminal_borne(msp, p_m, "M", 'XZ', radius=0.018, text_offset_2d=(-0.03, 0.03))
    draw_terminal_borne(msp, p_pe, "PE", 'XZ', radius=0.018, text_offset_2d=(0.02, 0.03))
    draw_terminal_borne(msp, p_1m, "1M", 'XZ', radius=0.018, text_offset_2d=(-0.03, 0.03))
    draw_terminal_borne(msp, p_i0, "%I0.0", 'XZ', radius=0.018, text_offset_2d=(-0.05, 0.03))
    draw_terminal_borne(msp, p_i1, "%I0.1", 'XZ', radius=0.018, text_offset_2d=(-0.05, 0.03))
    draw_terminal_borne(msp, p_i2, "%I0.2", 'XZ', radius=0.018, text_offset_2d=(-0.05, 0.03))

    # Bornes inferiores (Salidas a Relé)
    p_1l = (x - 0.12, y, z1)
    p_q0 = (x - 0.02, y, z1)
    p_q1 = (x + 0.08, y, z1)
    p_q2 = (x + 0.18, y, z1)

    draw_terminal_borne(msp, p_1l, "1L", 'XZ', radius=0.018, text_offset_2d=(-0.04, -0.04))
    draw_terminal_borne(msp, p_q0, "%Q0.0", 'XZ', radius=0.018, text_offset_2d=(-0.06, -0.04))
    draw_terminal_borne(msp, p_q1, "%Q0.1", 'XZ', radius=0.018, text_offset_2d=(-0.06, -0.04))
    draw_terminal_borne(msp, p_q2, "%Q0.2", 'XZ', radius=0.018, text_offset_2d=(-0.06, -0.04))

    return {
        'L+': p_lp, 'M': p_m, 'PE': p_pe,
        '1M': p_1m, 'I0.0': p_i0, 'I0.1': p_i1, 'I0.2': p_i2,
        '1L': p_1l, 'Q0.0': p_q0, 'Q0.1': p_q1, 'Q0.2': p_q2,
        'center': pos_3d
    }

def draw_sensor_inductive_detailed(msp, pos_3d, radius=0.075, length=0.28):
    """
    Dibuja un sensor de proximidad inductivo M18 con bornera de 3 hilos:
    - Borne Marrón (BN / +24VDC)
    - Borne Azul (BU / 0VDC M)
    - Borne Negro (BK / Señal NA a %I0.0)
    Retorna diccionario de bornes.
    """
    x, y, z = pos_3d
    add_iso_ellipse(msp, (x, y, z), radius, 'YZ', "SIMBOLOGIA", lineweight=35)
    add_iso_ellipse(msp, (x + length, y, z), radius, 'YZ', "SIMBOLOGIA", lineweight=35)
    add_iso_line(msp, (x, y - radius, z), (x + length, y - radius, z), "SIMBOLOGIA", lineweight=30)
    add_iso_line(msp, (x, y + radius, z), (x + length, y + radius, z), "SIMBOLOGIA", lineweight=30)

    # Tuerca hexagonal de montaje
    add_iso_ellipse(msp, (x + length * 0.4, y, z), radius * 1.3, 'YZ', "SIMBOLOGIA", lineweight=25)

    # Conector y bornes traseros
    p_bn = (x + length + 0.05, y - 0.04, z)
    p_bu = (x + length + 0.05, y, z)
    p_bk = (x + length + 0.05, y + 0.04, z)

    draw_terminal_borne(msp, p_bn, "+24V(BN)", 'YZ', radius=0.016, text_offset_2d=(0.03, 0.03))
    draw_terminal_borne(msp, p_bu, "0V(BU)", 'YZ', radius=0.016, text_offset_2d=(0.03, 0.00))
    draw_terminal_borne(msp, p_bk, "OUT(BK)", 'YZ', radius=0.016, text_offset_2d=(0.03, -0.03))

    return {'+24V': p_bn, '0V': p_bu, 'OUT': p_bk, 'center': pos_3d}

# ==============================================================================
# ENTORNO ARQUITECTÓNICO E INDUSTRIAL BASE
# ==============================================================================
def draw_room_corner(msp, lx=4.0, ly=4.0, hz=2.6):
    """Dibuja esquina arquitectónica de habitación."""
    add_iso_line(msp, (0, 0, 0), (0, 0, hz), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (lx, 0, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, hz), (lx, 0, hz), "ARQUITECTURA")
    add_iso_line(msp, (lx, 0, 0), (lx, 0, hz), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (0, ly, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, hz), (0, ly, hz), "ARQUITECTURA")
    add_iso_line(msp, (0, ly, 0), (0, ly, hz), "ARQUITECTURA")
    add_iso_line(msp, (lx, 0, hz), (lx, ly, hz), "ARQUITECTURA")
    add_iso_line(msp, (0, ly, hz), (lx, ly, hz), "ARQUITECTURA")
    add_iso_line(msp, (lx, 0, 0), (lx, ly, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, ly, 0), (lx, ly, 0), "ARQUITECTURA")

def draw_industrial_cabinet(msp, pos_3d, dx=0.8, dy=0.4, dz=1.2, pedestal=0.4):
    """Dibuja un gabinete metálico industrial en 3D isométrico."""
    x, y, z = pos_3d
    zp = z + pedestal
    add_iso_line(msp, (x, y, z), (x + dx, y, z), "GABINETE_IND")
    add_iso_line(msp, (x, y, z), (x, y + dy, z), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y, z), (x + dx, y + dy, z), "GABINETE_IND")
    add_iso_line(msp, (x, y + dy, z), (x + dx, y + dy, z), "GABINETE_IND")
    add_iso_line(msp, (x, y, z), (x, y, zp), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y, z), (x + dx, y, zp), "GABINETE_IND")
    add_iso_line(msp, (x, y + dy, z), (x, y + dy, zp), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y + dy, z), (x + dx, y + dy, zp), "GABINETE_IND")

    zt = zp + dz
    add_iso_line(msp, (x, y, zp), (x + dx, y, zp), "GABINETE_IND")
    add_iso_line(msp, (x, y, zp), (x, y + dy, zp), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y, zp), (x + dx, y + dy, zp), "GABINETE_IND")
    add_iso_line(msp, (x, y + dy, zp), (x + dx, y + dy, zp), "GABINETE_IND")
    add_iso_line(msp, (x, y, zt), (x + dx, y, zt), "GABINETE_IND")
    add_iso_line(msp, (x, y, zt), (x, y + dy, zt), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y, zt), (x + dx, y + dy, zt), "GABINETE_IND")
    add_iso_line(msp, (x, y + dy, zt), (x + dx, y + dy, zt), "GABINETE_IND")
    add_iso_line(msp, (x, y, zp), (x, y, zt), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y, zp), (x + dx, y, zt), "GABINETE_IND")
    add_iso_line(msp, (x, y + dy, zp), (x, y + dy, zt), "GABINETE_IND")
    add_iso_line(msp, (x + dx, y + dy, zp), (x + dx, y + dy, zt), "GABINETE_IND")

    m = 0.05
    add_iso_line(msp, (x + m, y, zp + m), (x + dx - m, y, zp + m), "GABINETE_IND")
    add_iso_line(msp, (x + dx - m, y, zp + m), (x + dx - m, y, zt - m), "GABINETE_IND")
    add_iso_line(msp, (x + dx - m, y, zt - m), (x + m, y, zt - m), "GABINETE_IND")
    add_iso_line(msp, (x + m, y, zt - m), (x + m, y, zp + m), "GABINETE_IND")

# ==============================================================================
# RETROCOMPATIBILIDAD CON SÍMBOLOS ANTERIORES
# ==============================================================================
def draw_lamp_symbol(msp, pos_3d, radius: float = 0.22):
    return draw_lamp_fixture(msp, pos_3d, radius)

def draw_switch_912_symbol(msp, pos_3d, radius: float = 0.16, plane: str = 'YZ'):
    return draw_switch_912_device(msp, pos_3d, plane)

def draw_switch_915_symbol(msp, pos_3d, radius: float = 0.16, plane: str = 'YZ'):
    return draw_switch_915_device(msp, pos_3d, plane)

def draw_switch_924_symbol(msp, pos_3d, radius: float = 0.16, plane: str = 'YZ'):
    return draw_switch_924_device(msp, pos_3d, plane)

def draw_socket_symbol(msp, pos_3d, radius: float = 0.15, plane: str = 'XZ'):
    return draw_socket_device(msp, pos_3d, plane)

def draw_pushbutton_station(msp, pos_3d, width=0.25, height=0.45):
    return draw_pushbutton_station_detailed(msp, pos_3d, width, height)

def draw_motor_3phase(msp, pos_3d, radius=0.28, length=0.65):
    return draw_motor_detailed(msp, pos_3d, radius, length, connection='star')
