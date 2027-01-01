#!/usr/bin/env python3
"""
generar_i03_estrella_delta.py
-----------------------------
Genera el plano isométrico DXF del Nivel Industrial: Arranque Estrella-Triángulo (Y-Δ).
Con visualización exhaustiva de componentes y bornes:
- Gabinete CCM con 3 contactores: KM1 (Principal), KM2 (Triángulo), KM3 (Estrella)
- Salida de 6 conductores de fuerza independientes + PE
- Motor Trifásico con bornera de 6 bornes abierta (U1, V1, W1, W2, U2, V2, PE) sin chapas puente
- Conexión exacta punto a punto de los 6 cables a sus bornes correspondientes.
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_industrial_cabinet, draw_contactor_device,
    draw_motor_detailed, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="industrial/i03_estrella_delta.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Entorno Industrial
    add_iso_line(msp, (0, 0, 0), (5.5, 0, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (0, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (5.5, 0, 0), (5.5, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 4.2, 0), (5.5, 4.2, 0), "ARQUITECTURA")

    # 2. Gabinete Industrial con 3 Contactores montados
    p_cab = (0.6, 2.5, 0.0)
    draw_industrial_cabinet(msp, p_cab, dx=1.2, dy=0.5, dz=1.4, pedestal=0.3)

    x_km1 = 0.6 + 0.30
    x_km2 = 0.6 + 0.65
    x_km3 = 0.6 + 1.00
    y_p = 2.5

    bornes_km1 = draw_contactor_device(msp, (x_km1, y_p, 1.15), tag="KM1-Red")
    bornes_km2 = draw_contactor_device(msp, (x_km2, y_p, 1.15), tag="KM2-Delta")
    bornes_km3 = draw_contactor_device(msp, (x_km3, y_p, 1.15), tag="KM3-Star")

    # Alimentación de red a KM1, y de ahí a KM2: los dos toman L1, L2 y L3 en 1-3-5
    for borne, capa, altura in (('1', "COND_FASE", 1.36), ('3', "COND_L2", 1.39), ('5', "COND_L3", 1.42)):
        draw_wire_path(msp, [(bornes_km1[borne][0], y_p, 1.90), bornes_km1[borne]], capa, arrow=True, lineweight=35)
        draw_wire_path(msp, [(bornes_km1[borne][0], y_p, altura), (bornes_km2[borne][0], y_p, altura), bornes_km2[borne]], capa, arrow=False, lineweight=35)

    # KM3 junta W2, U2 y V2 en estrella: su salida 2-4-6 va a los mismos hilos que KM2
    for borne, capa, altura in (('2', "COND_FASE", 0.96), ('4', "COND_L2", 0.92), ('6', "COND_L3", 0.88)):
        draw_wire_path(msp, [(bornes_km2[borne][0], y_p, altura), (bornes_km3[borne][0], y_p, altura), bornes_km3[borne]], capa, arrow=False, lineweight=35)

    # Puente estrella en KM3 (Unión superior 1-3-5 de KM3)
    draw_wire_path(msp, [bornes_km3['1'], bornes_km3['3'], bornes_km3['5']], "COND_RETORNO", arrow=False, lineweight=35)

    # 3. Motor Trifásico de 6 Bornes (Sin chapas fijas, preparado para 6 cables)
    p_motor = (3.5, 1.5, 0.0)
    bornes_mot = draw_motor_detailed(msp, p_motor, radius=0.30, length=0.70, connection='6_wires')

    # 4. CONEXIÓN EXACTA DE LOS 6 CONDUCTORES DE FUERZA + TIERRA A CADA BORNE DEL MOTOR
    # A) Terna 1 (U1, V1, W1) desde salida de KM1
    # U1 (L1)
    wire_u1 = [
        bornes_km1['2'],
        (x_km1 - 0.07, y_p, 0.58),
        (bornes_mot['U1'][0], 2.5, 0.58),
        (bornes_mot['U1'][0], bornes_mot['U1'][1], 0.58),
        bornes_mot['U1']
    ]
    draw_wire_path(msp, wire_u1, "COND_FASE", arrow=True)

    # V1 (L2)
    wire_v1 = [
        bornes_km1['4'],
        (x_km1, y_p, 0.54),
        (bornes_mot['V1'][0], 2.5, 0.54),
        (bornes_mot['V1'][0], bornes_mot['V1'][1], 0.54),
        bornes_mot['V1']
    ]
    draw_wire_path(msp, wire_v1, "COND_L2", arrow=True)

    # W1 (L3)
    wire_w1 = [
        bornes_km1['6'],
        (x_km1 + 0.07, y_p, 0.50),
        (bornes_mot['W1'][0], 2.5, 0.50),
        (bornes_mot['W1'][0], bornes_mot['W1'][1], 0.50),
        bornes_mot['W1']
    ]
    draw_wire_path(msp, wire_w1, "COND_L3", arrow=True)

    # B) Terna 2 (W2, U2, V2) desde salida de KM2
    # W2
    wire_w2 = [
        bornes_km2['2'],
        (x_km2 - 0.07, y_p, 0.46),
        (bornes_mot['W2'][0], 2.5, 0.46),
        (bornes_mot['W2'][0], bornes_mot['W2'][1], 0.46),
        bornes_mot['W2']
    ]
    draw_wire_path(msp, wire_w2, "COND_FASE", arrow=True)

    # U2
    wire_u2 = [
        bornes_km2['4'],
        (x_km2, y_p, 0.42),
        (bornes_mot['U2'][0], 2.5, 0.42),
        (bornes_mot['U2'][0], bornes_mot['U2'][1], 0.42),
        bornes_mot['U2']
    ]
    draw_wire_path(msp, wire_u2, "COND_L2", arrow=True)

    # V2
    wire_v2 = [
        bornes_km2['6'],
        (x_km2 + 0.07, y_p, 0.38),
        (bornes_mot['V2'][0], 2.5, 0.38),
        (bornes_mot['V2'][0], bornes_mot['V2'][1], 0.38),
        bornes_mot['V2']
    ]
    draw_wire_path(msp, wire_v2, "COND_L3", arrow=True)

    # C) Conductor de Tierra PE
    wire_pe = [
        (0.6 + 0.6, y_p, 0.34),
        (bornes_mot['PE'][0], 2.5, 0.34),
        (bornes_mot['PE'][0], bornes_mot['PE'][1], 0.34),
        bornes_mot['PE']
    ]
    draw_wire_path(msp, wire_pe, "COND_TIERRA", arrow=True)

    # 5. Textos
    pt_c = iso_project(0.6 + 0.6, 2.5 + 0.25, 1.95)
    msp.add_text("GABINETE ARRANQUE ESTRELLA - TRIANGULO (Y - D)", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.35)})
    msp.add_text("3 Contactores: KM1 (Principal) + KM2 (Triangulo) + KM3 (Estrella). KM2 y KM3 nunca cierran a la vez: enclavar por 21-22", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.20)})

    pt_m = iso_project(3.5 + 0.35, 1.5, 0.85)
    msp.add_text("MOTOR TRIFASICO 6 BORNES (U1, V1, W1 - W2, U2, V2)", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_m[0] + 0.25, pt_m[1] + 0.25)})
    msp.add_text("6 Cables independientes conectados directamente a la bornera sin puentes", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_m[0] + 0.25, pt_m[1] + 0.12)})

    pt_title = iso_project(0.0, 4.2, 0.0)
    msp.add_text("PLANO I-03: ARRANQUE ESTRELLA-TRIANGULO CON 6 BORNES INDEPENDIENTES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.6)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/industrial/i03_estrella_delta.dxf")
