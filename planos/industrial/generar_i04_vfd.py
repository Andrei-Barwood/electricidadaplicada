#!/usr/bin/env python3
"""
generar_i04_vfd.py
------------------
Genera el plano isométrico DXF del Nivel Industrial 37: Variador de Frecuencia (VFD) y Control de Velocidad.
Con visualización exhaustiva de componentes internos y bornes:
- Gabinete con equipo VFD: Panel digital HMI (50.0Hz), potenciómetro analógico
- Bornera de alimentación trifásica de red: Bornes L1, L2, L3, PE
- Bornera de salida apantallada PWM hacia el motor: Bornes U, V, W, PE
- Motor trifásico: Bornera de 6 bornes con conexión exacta de cables PWM apantallados (#9B59B6).
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_industrial_cabinet, draw_vfd_detailed,
    draw_motor_detailed, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="industrial/i04_vfd.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Entorno Industrial
    add_iso_line(msp, (0, 0, 0), (5.5, 0, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (0, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (5.5, 0, 0), (5.5, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 4.2, 0), (5.5, 4.2, 0), "ARQUITECTURA")

    # 2. Gabinete Industrial con VFD montado
    p_cab = (0.6, 2.6, 0.0)
    draw_industrial_cabinet(msp, p_cab, dx=1.0, dy=0.5, dz=1.4, pedestal=0.3)

    x_vfd = 0.6 + 0.50
    y_vfd = 2.6
    bornes_vfd = draw_vfd_detailed(msp, (x_vfd, y_vfd, 1.15), dx=0.45, dz=0.65)

    # Alimentación de red trifásica entrando a los bornes superiores L1, L2, L3 de VFD
    wire_in_l1 = [(x_vfd - 0.10, y_vfd, 1.70), bornes_vfd['L1']]
    wire_in_l2 = [(x_vfd - 0.04, y_vfd, 1.70), bornes_vfd['L2']]
    wire_in_l3 = [(x_vfd + 0.02, y_vfd, 1.70), bornes_vfd['L3']]
    draw_wire_path(msp, wire_in_l1, "COND_FASE", arrow=True)
    draw_wire_path(msp, wire_in_l2, "COND_L2", arrow=True)
    draw_wire_path(msp, wire_in_l3, "COND_L3", arrow=True)
    draw_wire_path(msp, [(x_vfd + 0.08, y_vfd, 1.70), bornes_vfd['PE_IN']], "COND_TIERRA", arrow=True)  # Tierra de la red al variador

    # 3. Motor Trifásico accionado por VFD
    p_motor = (3.5, 1.5, 0.0)
    bornes_mot = draw_motor_detailed(msp, p_motor, radius=0.28, length=0.65, connection='star')

    # 4. CONEXIÓN EXACTA DE CABLES PWM APANTALLADOS (#9B59B6) DIRECTO A LOS BORNES DEL MOTOR
    # Fase PWM U -> Borne U1
    wire_u = [
        bornes_vfd['U'],
        (x_vfd - 0.10, y_vfd, 0.54),
        (bornes_mot['U1'][0], 2.6, 0.54),
        (bornes_mot['U1'][0], bornes_mot['U1'][1], 0.54),
        bornes_mot['U1']
    ]
    draw_wire_path(msp, wire_u, "COND_PWM", arrow=True)

    # Fase PWM V -> Borne V1
    wire_v = [
        bornes_vfd['V'],
        (x_vfd - 0.04, y_vfd, 0.50),
        (bornes_mot['V1'][0], 2.6, 0.50),
        (bornes_mot['V1'][0], bornes_mot['V1'][1], 0.50),
        bornes_mot['V1']
    ]
    draw_wire_path(msp, wire_v, "COND_PWM", arrow=True)

    # Fase PWM W -> Borne W1
    wire_w = [
        bornes_vfd['W'],
        (x_vfd + 0.02, y_vfd, 0.46),
        (bornes_mot['W1'][0], 2.6, 0.46),
        (bornes_mot['W1'][0], bornes_mot['W1'][1], 0.46),
        bornes_mot['W1']
    ]
    draw_wire_path(msp, wire_w, "COND_PWM", arrow=True)

    # Tierra apantallada PE -> Borne PE del motor
    wire_pe = [
        bornes_vfd['PE_OUT'],
        (x_vfd + 0.08, y_vfd, 0.42),
        (bornes_mot['PE'][0], 2.6, 0.42),
        (bornes_mot['PE'][0], bornes_mot['PE'][1], 0.42),
        bornes_mot['PE']
    ]
    draw_wire_path(msp, wire_pe, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos
    pt_c = iso_project(0.6 + 0.5, 2.6 + 0.25, 1.95)
    msp.add_text("GABINETE VARIADOR DE FRECUENCIA (VFD)", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.35)})
    msp.add_text("Equipo VFD con bornes de red (L1, L2, L3) y salida PWM (U, V, W, PE)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.20)})

    pt_m = iso_project(3.5 + 0.3, 1.5, 0.85)
    msp.add_text("MOTOR TRIFASICO CON FRECUENCIA VARIABLE", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_m[0] + 0.25, pt_m[1] + 0.25)})
    msp.add_text("Bornera conectada con cable apantallado especial para variadores", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_m[0] + 0.25, pt_m[1] + 0.12)})

    pt_title = iso_project(0.0, 4.2, 0.0)
    msp.add_text("PLANO I-04: CONTROL CON VARIADOR DE FRECUENCIA (VFD) Y BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.6)})
    msp.add_text("PURPURA (#9B59B6): CABLE PWM APANTALLADO A BORNES U1, V1, W1  |  VERDE (#92C21D): MALLA Y TIERRA PE",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/industrial/i04_vfd.dxf")
