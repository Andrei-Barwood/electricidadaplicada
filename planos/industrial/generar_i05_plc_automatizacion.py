#!/usr/bin/env python3
"""
generar_i05_plc_automatizacion.py
---------------------------------
Genera el plano isométrico DXF del Nivel Industrial 38: Tablero Automatizado con PLC (Entradas / Salidas).
Con visualización exhaustiva de componentes y bornes:
- Módulo PLC CPU 24VDC con bornes de alimentación (L+, M, PE), entradas digitales (%I0.0 - %I0.2, 1M)
  y salidas a relé (%Q0.0 - %Q0.2, 1L)
- Sensor inductivo M18 con bornera de 3 hilos: +24V (Marrón), 0V (Azul) y Señal OUT (Negro a %I0.0)
- Contactor KM1, con su bobina en %Q0.0: el PLC manda la bobina y los polos del contactor alimentan el motor
- Motor trifásico accionado con conexión a bornes U1, V1, W1, PE
- Baliza luminosa de señalización industrial sobre el gabinete.
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_industrial_cabinet, draw_plc_detailed, draw_contactor_device,
    draw_sensor_inductive_detailed, draw_motor_detailed,
    add_iso_line, add_iso_ellipse, draw_wire_path, iso_project
)

def generar_dxf(output_path="industrial/i05_plc_automatizacion.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Entorno Industrial
    add_iso_line(msp, (0, 0, 0), (5.5, 0, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (0, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (5.5, 0, 0), (5.5, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 4.2, 0), (5.5, 4.2, 0), "ARQUITECTURA")

    # 2. Gabinete de Automatización con PLC montado en riel
    p_cab = (0.6, 2.5, 0.0)
    draw_industrial_cabinet(msp, p_cab, dx=1.1, dy=0.5, dz=1.4, pedestal=0.3)

    # Baliza indicadora sobre el gabinete
    p_baliza = (0.6 + 0.55, 2.5 + 0.25, 2.0)
    add_iso_line(msp, p_baliza, (p_baliza[0], p_baliza[1], p_baliza[2] + 0.20), "SIMBOLOGIA", lineweight=35)
    add_iso_ellipse(msp, (p_baliza[0], p_baliza[1], p_baliza[2] + 0.28), 0.08, 'XY', "SIMBOLOGIA", rgb=(245, 190, 20), lineweight=35)

    x_plc = 0.6 + 0.55
    y_plc = 2.5
    bornes_plc = draw_plc_detailed(msp, (x_plc, y_plc, 1.20), dx=0.55, dz=0.38)
    x_km1 = 0.6 + 0.80
    bornes_km1 = draw_contactor_device(msp, (x_km1, y_plc, 0.58), tag="KM1")

    # Fuente de 24 VDC del PLC, común de las entradas (1M con M) y tierra
    draw_wire_path(msp, [(bornes_plc['L+'][0], y_plc, 1.90), bornes_plc['L+']], "COND_RETORNO", arrow=True, lineweight=30)
    draw_wire_path(msp, [(bornes_plc['M'][0], y_plc, 1.90), bornes_plc['M']], "COND_NEUTRO", arrow=True, lineweight=30)
    draw_wire_path(msp, [(bornes_plc['M'][0], y_plc, 1.45), (bornes_plc['1M'][0], y_plc, 1.45), bornes_plc['1M']], "COND_NEUTRO", arrow=False, lineweight=30)
    draw_wire_path(msp, [(bornes_plc['PE'][0], y_plc, 1.90), bornes_plc['PE']], "COND_TIERRA", arrow=True, lineweight=30)

    # 3. Sensores y Actuadores en Campo con Bornes
    p_sensor = (2.2, 1.5, 0.35)
    bornes_sen = draw_sensor_inductive_detailed(msp, p_sensor, radius=0.075, length=0.28)

    p_motor = (3.6, 1.5, 0.0)
    bornes_mot = draw_motor_detailed(msp, p_motor, radius=0.28, length=0.65, connection='star')

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # A) ALIMENTACIÓN Y SEÑAL DEL SENSOR INDUCTIVO A ENTRADA DIGITAL %I0.0
    # +24VDC desde Borne L+ del PLC -> Borne +24V del sensor
    wire_sen_vcc = [
        bornes_plc['L+'],
        (bornes_plc['L+'][0] - 0.10, y_plc, bornes_plc['L+'][2]),
        (bornes_plc['L+'][0] - 0.10, y_plc, 0.93),
        (bornes_sen['+24V'][0], 2.5, 0.93),
        (bornes_sen['+24V'][0], bornes_sen['+24V'][1], 0.93),
        bornes_sen['+24V']
    ]
    draw_wire_path(msp, wire_sen_vcc, "COND_RETORNO", arrow=True)

    # 0VDC (Masa de control) desde Borne M del PLC -> Borne 0V del sensor
    wire_sen_gnd = [
        bornes_sen['0V'],
        (bornes_sen['0V'][0], bornes_sen['0V'][1], 0.90),
        (bornes_sen['0V'][0], 2.5, 0.90),
        (bornes_plc['L+'][0] - 0.07, y_plc, 0.90),
        (bornes_plc['L+'][0] - 0.07, y_plc, 1.48),
        (bornes_plc['M'][0], y_plc, 1.48),
        bornes_plc['M']
    ]
    draw_wire_path(msp, wire_sen_gnd, "COND_NEUTRO", arrow=True)

    # Señal de detección OUT (BK) -> Directo al Borne %I0.0 del PLC
    wire_sen_sig = [
        bornes_sen['OUT'],
        (bornes_sen['OUT'][0], bornes_sen['OUT'][1], 0.87),
        (bornes_sen['OUT'][0], 2.5, 0.87),
        (x_plc + 0.32, y_plc, 0.87),
        (x_plc + 0.32, y_plc, bornes_plc['I0.0'][2] + 0.12),
        (bornes_plc['I0.0'][0], y_plc, bornes_plc['I0.0'][2] + 0.12),
        bornes_plc['I0.0']
    ]
    draw_wire_path(msp, wire_sen_sig, "COND_PUENTE", arrow=True)

    # B) MANDO: la fase entra al común 1L, el relé %Q0.0 la lleva a la bobina A1 de KM1 y el neutro cierra por A2
    draw_wire_path(msp, [(0.70, y_plc, 1.90), (0.70, y_plc, 0.97), (bornes_plc['1L'][0], y_plc, 0.97), bornes_plc['1L']], "COND_FASE", arrow=True, lineweight=30)
    draw_wire_path(msp, [bornes_plc['Q0.0'], (bornes_plc['Q0.0'][0], y_plc, bornes_km1['A1'][2]), bornes_km1['A1']], "COND_PUENTE", arrow=True, lineweight=30)
    draw_wire_path(msp, [(0.66, y_plc, 1.90), (0.66, y_plc, bornes_km1['A2'][2]), bornes_km1['A2']], "COND_NEUTRO", arrow=True, lineweight=30)

    # C) FUERZA: red a los polos de KM1, y de KM1 al motor. La salida del PLC nunca alimenta el motor
    for borne, capa, x_baja, altura in (('1', "COND_FASE", 1.58, 0.79), ('3', "COND_L2", 1.62, 0.76), ('5', "COND_L3", 1.66, 0.73)):
        draw_wire_path(msp, [(x_baja, y_plc, 1.90), (x_baja, y_plc, altura), (bornes_km1[borne][0], y_plc, altura), bornes_km1[borne]], capa, arrow=True, lineweight=35)

    # L1 (#CA0F0E) -> Borne U1
    wire_l1 = [
        bornes_km1['2'],
        (bornes_km1['2'][0], y_plc, 0.41),
        (bornes_mot['U1'][0], 2.5, 0.41),
        (bornes_mot['U1'][0], bornes_mot['U1'][1], 0.41),
        bornes_mot['U1']
    ]
    draw_wire_path(msp, wire_l1, "COND_FASE", arrow=True)

    # L2 (#1E1E1E) -> Borne V1
    wire_l2 = [
        bornes_km1['4'],
        (bornes_km1['4'][0], y_plc, 0.38),
        (bornes_mot['V1'][0], 2.5, 0.38),
        (bornes_mot['V1'][0], bornes_mot['V1'][1], 0.38),
        bornes_mot['V1']
    ]
    draw_wire_path(msp, wire_l2, "COND_L2", arrow=True)

    # L3 (#0066CC) -> Borne W1
    wire_l3 = [
        bornes_km1['6'],
        (bornes_km1['6'][0], y_plc, 0.35),
        (bornes_mot['W1'][0], 2.5, 0.35),
        (bornes_mot['W1'][0], bornes_mot['W1'][1], 0.35),
        bornes_mot['W1']
    ]
    draw_wire_path(msp, wire_l3, "COND_L3", arrow=True)

    # PE (#92C21D) -> Borne PE
    wire_pe = [
        (1.60, y_plc, 0.32),
        (bornes_mot['PE'][0], 2.5, 0.32),
        (bornes_mot['PE'][0], bornes_mot['PE'][1], 0.32),
        bornes_mot['PE']
    ]
    draw_wire_path(msp, wire_pe, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_c = iso_project(0.6 + 0.55, 2.5 + 0.25, 1.95)
    msp.add_text("GABINETE PLC - CONTROL Y AUTOMATIZACION", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.35)})
    msp.add_text("PLC con borneras: Alimentacion (L+, M, PE), Entradas (%I0.0-%I0.2) y Salidas (%Q0.0)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.20)})

    pt_s = iso_project(2.2 + 0.14, 1.5, 0.55)
    msp.add_text("SENSOR INDUCTIVO M18 (+24V, 0V, OUT)", dxfattribs={"layer": "TEXTO", "height": 0.11, "insert": (pt_s[0] - 0.30, pt_s[1] - 0.52)})
    msp.add_text("Retorno de senal conectado a Entrada Digital %I0.0", dxfattribs={"layer": "TEXTO", "height": 0.08, "insert": (pt_s[0] - 0.30, pt_s[1] - 0.65)})

    pt_m = iso_project(3.6 + 0.3, 1.5, 0.85)
    msp.add_text("ACTUADOR FINAL MOTOR M1 (KM1, MANDADO POR %Q0.0)", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_m[0] + 0.25, pt_m[1] + 0.25)})

    pt_title = iso_project(0.0, 4.2, 0.0)
    msp.add_text("PLANO I-05: TABLERO PLC CON BORNES DE ENTRADA/SALIDA Y SENSOR INDUCTIVO", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.6)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/industrial/i05_plc_automatizacion.dxf")
