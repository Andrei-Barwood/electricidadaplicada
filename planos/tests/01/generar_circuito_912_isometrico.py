#!/usr/bin/env python3
"""
generar_circuito_912_isometrico.py
----------------------------------
Script en Python para generar un plano en AutoCAD (.DXF) con la representación
isométrica 2D de una habitación y el diagrama de conexiones eléctricas de un
circuito 9/12 (interruptor de un efecto con centro de luz / lámpara), según
norma de instalaciones eléctricas y proyección axonométrica isométrica (30°, 90°, 150°).

Entorno: pyenv hokkaido
Librería: ezdxf
"""

import math
import ezdxf
from ezdxf import colors


# ==============================================================================
# 1. FUNCIÓN DE TRANSFORMACIÓN ISOMÉTRICA (3D -> 2D)
# ==============================================================================
def iso_project(x: float, y: float, z: float) -> tuple[float, float]:
    """
    Convierte una coordenada tridimensional (x, y, z) a coordenadas en el plano
    isométrico 2D (X_iso, Y_iso).
    
    Geometría isométrica estándar:
    - Eje X (ancho / pared derecha): proyecta a 30° respecto a la horizontal.
      Vector unitario: (cos(30°), sin(30°)) = (sqrt(3)/2, 0.5)
    - Eje Y (profundidad / pared izquierda): proyecta a 150° respecto a la horizontal.
      Vector unitario: (-cos(30°), sin(30°)) = (-sqrt(3)/2, 0.5)
    - Eje Z (altura vertical): proyecta a 90°.
      Vector unitario: (0, 1)

    X_iso = (x - y) * cos(30°)
    Y_iso = (x + y) * sin(30°) + z
    """
    cos30 = math.cos(math.radians(30))  # ~0.866025
    sin30 = math.sin(math.radians(30))  # 0.5

    x_iso = (x - y) * cos30
    y_iso = (x + y) * sin30 + z
    return (x_iso, y_iso)


def add_iso_line(msp, p1_3d, p2_3d, layer: str, linetype: str = "CONTINUOUS"):
    """Dibuja una línea entre dos puntos 3D proyectándolos a isometría 2D."""
    pt1 = iso_project(*p1_3d)
    pt2 = iso_project(*p2_3d)
    msp.add_line(pt1, pt2, dxfattribs={"layer": layer, "linetype": linetype})


def add_iso_circle_xy(msp, center_3d, radius: float, layer: str):
    """
    Dibuja un círculo sobre un plano horizontal (plano XY / techo o piso) en proyección isométrica.
    En proyección isométrica 2D, un círculo en el plano XY se transforma en una elipse con:
    - Eje mayor horizontal: longitud = 2 * radius
    - Eje menor vertical: longitud = 2 * radius * sin(30°) = radius
    ezdxf add_ellipse requiere: centro, major_axis (vector semieje mayor), ratio (eje menor / eje mayor).
    """
    c_iso = iso_project(*center_3d)
    # Eje mayor horizontal para el plano horizontal (XY):
    major_axis = (radius, 0.0, 0.0)
    ratio = math.sin(math.radians(30))  # 0.5 (relación entre eje menor y mayor en isocírculo)
    return msp.add_ellipse(
        center=c_iso,
        major_axis=major_axis,
        ratio=ratio,
        dxfattribs={"layer": layer}
    )


def add_iso_circle_yz(msp, center_3d, radius: float, layer: str):
    """
    Dibuja un círculo sobre la pared izquierda (plano YZ) en proyección isométrica.
    El eje mayor de la elipse está orientado a 60° (o vector normalizado en plano isométrico).
    """
    c_iso = iso_project(*center_3d)
    # En el plano YZ (isoplano izquierdo), el eje mayor se orienta a 120° / 60°
    # Vector semieje mayor de longitud `radius` a 120°:
    ang_rad = math.radians(120)
    major_axis = (radius * math.cos(ang_rad), radius * math.sin(ang_rad), 0.0)
    ratio = math.sin(math.radians(30))  # 0.5
    return msp.add_ellipse(
        center=c_iso,
        major_axis=major_axis,
        ratio=ratio,
        dxfattribs={"layer": layer}
    )


# ==============================================================================
# 2. GENERACIÓN DEL DIBUJO Y CONFIGURACIÓN DE CAPAS
# ==============================================================================
def generar_circuito_912_dxf(filename="circuito_912_isometrico.dxf"):
    # Crear documento DXF versión R2010 (ampliamente compatible con todas las versiones de AutoCAD)
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()

    # Configuración de Capas según requerimiento:
    # - ARQUITECTURA: Gris (ACI 8 o 9)
    # - SIMBOLOGIA: Amarillo (ACI 2)
    # - CABLEADO: Rojo (ACI 1) / Azul (ACI 5)
    # - TEXTO: Blanco / Por Capa (ACI 7)
    layers_config = [
        ("ARQUITECTURA", colors.GRAY, "CONTINUOUS"),
        ("SIMBOLOGIA", colors.YELLOW, "CONTINUOUS"),
        ("CABLEADO_CANALIZACION", colors.RED, "CONTINUOUS"),
        ("CABLEADO_CONDUCTORES", colors.CYAN, "CONTINUOUS"),
        ("TEXTO", colors.WHITE, "CONTINUOUS"),
    ]

    for name, color, ltype in layers_config:
        if name not in doc.layers:
            doc.layers.add(name=name, color=color, linetype=ltype)

    # ==============================================================================
    # 3. GEOMETRÍA: ARQUITECTURA (Esquina de habitación)
    # Dimensiones de la habitación en metros (o unidades de dibujo):
    # Ancho (X): 4.0 m, Profundidad (Y): 4.0 m, Altura (Z): 2.6 m
    # ==============================================================================
    L_x = 4.0
    L_y = 4.0
    H_z = 2.6

    # Vértices del volumen en espacio 3D
    p_origen = (0.0, 0.0, 0.0)             # Esquina interior de fondo en el piso
    p_x_piso = (L_x, 0.0, 0.0)             # Pared derecha en piso
    p_y_piso = (0.0, L_y, 0.0)             # Pared izquierda en piso
    p_frente_piso = (L_x, L_y, 0.0)        # Esquina opuesta piso (referencia)

    p_origen_techo = (0.0, 0.0, H_z)       # Esquina interior de fondo en techo
    p_x_techo = (L_x, 0.0, H_z)            # Pared derecha en techo
    p_y_techo = (0.0, L_y, H_z)            # Pared izquierda en techo
    p_frente_techo = (L_x, L_y, H_z)       # Esquina opuesta techo

    # --- Trazado de Paredes y Suelo (Capa ARQUITECTURA) ---
    # Rincón vertical de fondo
    add_iso_line(msp, p_origen, p_origen_techo, "ARQUITECTURA")
    # Pared derecha (Fondo y aristas)
    add_iso_line(msp, p_origen, p_x_piso, "ARQUITECTURA")
    add_iso_line(msp, p_origen_techo, p_x_techo, "ARQUITECTURA")
    add_iso_line(msp, p_x_piso, p_x_techo, "ARQUITECTURA")

    # Pared izquierda (Fondo y aristas)
    add_iso_line(msp, p_origen, p_y_piso, "ARQUITECTURA")
    add_iso_line(msp, p_origen_techo, p_y_techo, "ARQUITECTURA")
    add_iso_line(msp, p_y_piso, p_y_techo, "ARQUITECTURA")

    # Contorno del plano de techo
    add_iso_line(msp, p_x_techo, p_frente_techo, "ARQUITECTURA")
    add_iso_line(msp, p_y_techo, p_frente_techo, "ARQUITECTURA")

    # Contorno piso para mejor lectura espacial
    add_iso_line(msp, p_x_piso, p_frente_piso, "ARQUITECTURA", linetype="CONTINUOUS")
    add_iso_line(msp, p_y_piso, p_frente_piso, "ARQUITECTURA", linetype="CONTINUOUS")

    # ==============================================================================
    # 4. SIMBOLOGÍA ELÉCTRICA (Capa SIMBOLOGIA)
    # ==============================================================================
    # A) CENTRO DE LUZ (Lámpara en el centro del techo)
    # Ubicación 3D: Centro geométrico del techo (L_x / 2, L_y / 2, H_z)
    p_lampara = (L_x / 2.0, L_y / 2.0, H_z)
    r_lampara = 0.22  # Radio del símbolo

    # Círculo isométrico (isocírculo) en el techo (plano XY)
    add_iso_circle_xy(msp, p_lampara, r_lampara, "SIMBOLOGIA")

    # Cruz interior del centro de luz (ejes paralelos a las paredes X e Y)
    # Brazo en dirección X
    p_lampara_x1 = (p_lampara[0] - r_lampara, p_lampara[1], p_lampara[2])
    p_lampara_x2 = (p_lampara[0] + r_lampara, p_lampara[1], p_lampara[2])
    add_iso_line(msp, p_lampara_x1, p_lampara_x2, "SIMBOLOGIA")
    # Brazo en dirección Y
    p_lampara_y1 = (p_lampara[0], p_lampara[1] - r_lampara, p_lampara[2])
    p_lampara_y2 = (p_lampara[0], p_lampara[1] + r_lampara, p_lampara[2])
    add_iso_line(msp, p_lampara_y1, p_lampara_y2, "SIMBOLOGIA")

    # B) INTERRUPTOR 9/12 (En pared izquierda plano YZ a altura normalizada: 1.20 m)
    # Ubicación 3D: x = 0.0 (en pared), y = 2.8 m (hacia el acceso/puerta), z = 1.2 m
    p_switch = (0.0, 2.8, 1.20)
    r_switch = 0.16

    # Círculo isométrico del interruptor en la pared (plano YZ)
    add_iso_circle_yz(msp, p_switch, r_switch, "SIMBOLOGIA")

    # Símbolo normalizado 9/12: Círculo con una línea o palanca (un efecto)
    # Dibujamos la palanca sobresaliendo del círculo hacia arriba a lo largo de Z
    p_sw_base = (p_switch[0], p_switch[1], p_switch[2] + r_switch)
    p_sw_top = (p_switch[0], p_switch[1], p_switch[2] + r_switch + 0.22)
    p_sw_arm = (p_switch[0], p_switch[1] - 0.15, p_switch[2] + r_switch + 0.22)
    add_iso_line(msp, p_sw_base, p_sw_top, "SIMBOLOGIA")
    add_iso_line(msp, p_sw_top, p_sw_arm, "SIMBOLOGIA")

    # ==============================================================================
    # 5. CABLEADO Y CANALIZACIÓN (Capa CABLEADO_CANALIZACION y CABLEADO_CONDUCTORES)
    # Trazado ortogonal real de tubería conduit:
    # 1. Desde interruptor sube verticalmente por la pared hasta el techo (z = H_z)
    # 2. En el cielo/techo, corre a lo largo del eje Y hasta alinearse con la lámpara (y = 2.0 m)
    # 3. Cruza en el techo por el eje X hasta el centro de luz (x = 2.0 m, y = 2.0 m, z = H_z)
    # ==============================================================================
    p_tubo_pared_cielo = (0.0, p_switch[1], H_z)
    p_tubo_codo_techo = (0.0, p_lampara[1], H_z)

    # Tramo 1: Pared (vertical)
    add_iso_line(msp, p_switch, p_tubo_pared_cielo, "CABLEADO_CANALIZACION")
    # Tramo 2: Cielo longitudinal
    add_iso_line(msp, p_tubo_pared_cielo, p_tubo_codo_techo, "CABLEADO_CANALIZACION")
    # Tramo 3: Cielo transversal hacia la lámpara
    add_iso_line(msp, p_tubo_codo_techo, p_lampara, "CABLEADO_CANALIZACION")

    # Alimentación general hacia el centro de luz (Llegada de Red: Fase y Neutro)
    # Viene desde la caja de derivación en pared de fondo (x = 2.0, y = 0.0, z = H_z)
    p_alimentacion = (p_lampara[0], 0.0, H_z)
    add_iso_line(msp, p_alimentacion, p_lampara, "CABLEADO_CANALIZACION")

    # Marcadores de Conductores sobre las tuberías (Norma eléctrica):
    # En tramo hacia interruptor van 2 conductores: Fase (L) y Retorno (R)
    # Punto medio del tramo vertical en pared:
    z_mid_wall = (p_switch[2] + H_z) / 2.0
    pt_iso_wall = iso_project(0.0, p_switch[1], z_mid_wall)
    # Trazos indicativos de conductores (rayitas a 30° / transversales):
    msp.add_line(
        (pt_iso_wall[0] - 0.08, pt_iso_wall[1] - 0.04),
        (pt_iso_wall[0] + 0.08, pt_iso_wall[1] + 0.04),
        dxfattribs={"layer": "CABLEADO_CONDUCTORES"}
    )
    msp.add_line(
        (pt_iso_wall[0] - 0.08, pt_iso_wall[1] + 0.06),
        (pt_iso_wall[0] + 0.08, pt_iso_wall[1] + 0.14),
        dxfattribs={"layer": "CABLEADO_CONDUCTORES"}
    )

    # En tramo de alimentación van 2 conductores: Fase (L) y Neutro (N)
    pt_iso_alim = iso_project(p_lampara[0], L_y * 0.25, H_z)
    msp.add_line(
        (pt_iso_alim[0] - 0.06, pt_iso_alim[1] + 0.06),
        (pt_iso_alim[0] + 0.06, pt_iso_alim[1] - 0.06),
        dxfattribs={"layer": "CABLEADO_CONDUCTORES"}
    )

    # ==============================================================================
    # 6. TEXTOS Y ETIQUETAS (Capa TEXTO)
    # ==============================================================================
    text_height_title = 0.18
    text_height_label = 0.14
    text_height_desc = 0.10

    # Etiqueta Lámpara
    pt_lbl_lamp = iso_project(p_lampara[0], p_lampara[1], p_lampara[2])
    msp.add_text("CENTRO DE LUZ (LAMPARA)", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_label,
        "insert": (pt_lbl_lamp[0] + 0.35, pt_lbl_lamp[1] + 0.25)
    })
    # Directriz / Flecha a lámpara
    msp.add_line((pt_lbl_lamp[0] + 0.32, pt_lbl_lamp[1] + 0.23), (pt_lbl_lamp[0] + 0.15, pt_lbl_lamp[1] + 0.08), dxfattribs={"layer": "TEXTO"})

    # Etiqueta Interruptor 9/12
    pt_lbl_sw = iso_project(*p_switch)
    msp.add_text("INTERRUPTOR 9/12 (1 EFECTO)", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_label,
        "insert": (pt_lbl_sw[0] - 1.90, pt_lbl_sw[1] + 0.15)
    })
    msp.add_text("h = 1.20 m s.n.p.t.", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_desc,
        "insert": (pt_lbl_sw[0] - 1.90, pt_lbl_sw[1] - 0.02)
    })
    msp.add_line((pt_lbl_sw[0] - 0.40, pt_lbl_sw[1] + 0.15), (pt_lbl_sw[0] - 0.10, pt_lbl_sw[1] + 0.05), dxfattribs={"layer": "TEXTO"})

    # Etiqueta de Conductores en bajada al interruptor (Fase + Retorno)
    msp.add_text("CONDUCTORES: FASE + RETORNO", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_desc,
        "insert": (pt_iso_wall[0] - 1.85, pt_iso_wall[1] + 0.10)
    })
    msp.add_text("(Canalizacion en pared)", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_desc * 0.85,
        "insert": (pt_iso_wall[0] - 1.85, pt_iso_wall[1] - 0.04)
    })
    msp.add_line((pt_iso_wall[0] - 0.35, pt_iso_wall[1] + 0.08), (pt_iso_wall[0] - 0.10, pt_iso_wall[1] + 0.05), dxfattribs={"layer": "TEXTO"})

    # Etiqueta de Alimentación (Fase + Neutro)
    msp.add_text("ALIMENTACION (FASE + NEUTRO)", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_desc,
        "insert": (pt_iso_alim[0] + 0.30, pt_iso_alim[1] + 0.20)
    })
    msp.add_line((pt_iso_alim[0] + 0.28, pt_iso_alim[1] + 0.18), (pt_iso_alim[0] + 0.05, pt_iso_alim[1] + 0.02), dxfattribs={"layer": "TEXTO"})

    # Rótulo de Plano / Encabezado
    pt_titulo = iso_project(0.0, L_y, 0.0)
    msp.add_text("DIAGRAMA ISOMETRICO - CIRCUITO 9/12", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_title,
        "insert": (pt_titulo[0] - 1.5, pt_titulo[1] - 0.6)
    })
    msp.add_text("PROYECCION AXONOMETRICA 30 / 90 / 150", dxfattribs={
        "layer": "TEXTO",
        "height": text_height_desc,
        "insert": (pt_titulo[0] - 1.5, pt_titulo[1] - 0.85)
    })

    # Guardar archivo
    doc.saveas(filename)
    print(f"Archivo generado exitosamente: '{filename}'")


if __name__ == "__main__":
    generar_circuito_912_dxf("circuito_912_isometrico.dxf")
