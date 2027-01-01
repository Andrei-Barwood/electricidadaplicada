#!/usr/bin/env python3
"""
generar_i02_inversion_giro.py
-----------------------------
Genera el plano isométrico DXF del Nivel Industrial 3: Inversión de Giro de Motor Trifásico.
Con visualización exhaustiva de componentes internos y bornes:
- Contactores KM1 (Sentido Directo / FWD) y KM2 (Sentido Inverso / REV) con enclavamiento eléctrico cruzado (21-22 NC)
- Permutación física de fases L1 <-> L3 entre contactores
- Relé térmico F1 (Bornes 2-4-6 y 95-96)
- Botonera triple: Parada (11-12 NC), Marcha FWD (13-14 NO), Marcha REV (23-24 NO)
- Motor trifásico: Bornera de 6 bornes conectada punto a punto.

Colores TrueColor:
- L1: #CA0F0E | L2: #1E1E1E | L3: #0066CC | PE: #92C21D | Control: #E67E22 / #3498DB
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_industrial_cabinet, draw_contactor_device,
    draw_thermal_relay_device, draw_pushbutton_station_detailed,
    draw_motor_detailed, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="industrial/i02_inversion_giro.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Entorno Industrial
    add_iso_line(msp, (0, 0, 0), (5.5, 0, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (0, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (5.5, 0, 0), (5.5, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 4.2, 0), (5.5, 4.2, 0), "ARQUITECTURA")

    # 2. Gabinete Industrial con Doble Contactor
    p_cab = (0.6, 2.6, 0.0)
    draw_industrial_cabinet(msp, p_cab, dx=1.2, dy=0.5, dz=1.4, pedestal=0.3)

    # KM1 (FWD), KM2 (REV) y F1
    x_km1 = 0.6 + 0.35
    x_km2 = 0.6 + 0.85
    y_p = 2.6

    bornes_km1 = draw_contactor_device(msp, (x_km1, y_p, 1.20), tag="KM1-FWD")
    bornes_km2 = draw_contactor_device(msp, (x_km2, y_p, 1.20), tag="KM2-REV")
    bornes_f1 = draw_thermal_relay_device(msp, (x_km1, y_p, 0.75), tag="F1")

    # Alimentación de red
    for borne, capa in (('1', "COND_FASE"), ('3', "COND_L2"), ('5', "COND_L3")):
        draw_wire_path(msp, [(bornes_km1[borne][0], y_p, 1.90), bornes_km1[borne]], capa, arrow=True, lineweight=35)

    # Puentes de entrada paralelos a 1-3-5 de KM1 y KM2
    draw_wire_path(msp, [bornes_km1['1'], (x_km1 - 0.07, y_p, 1.40), (x_km2 - 0.07, y_p, 1.40), bornes_km2['1']], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_km1['3'], (x_km1, y_p, 1.43), (x_km2, y_p, 1.43), bornes_km2['3']], "COND_L2", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_km1['5'], (x_km1 + 0.07, y_p, 1.46), (x_km2 + 0.07, y_p, 1.46), bornes_km2['5']], "COND_L3", arrow=False, lineweight=35)

    # Permutación de fases a la salida: L1 va a L3, L3 va a L1 (Inversión)
    draw_wire_path(msp, [bornes_km1['2'], bornes_f1['2']], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_km1['4'], bornes_f1['4']], "COND_L2", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_km1['6'], bornes_f1['6']], "COND_L3", arrow=False, lineweight=35)

    draw_wire_path(msp, [bornes_km2['2'], (x_km2 - 0.07, y_p, 0.95), (x_km1 + 0.07, y_p, 0.95), bornes_f1['6']], "COND_FASE", arrow=False, lineweight=30)
    draw_wire_path(msp, [bornes_km2['4'], (x_km2, y_p, 0.98), (x_km1, y_p, 0.98), bornes_f1['4']], "COND_L2", arrow=False, lineweight=30)
    draw_wire_path(msp, [bornes_km2['6'], (x_km2 + 0.07, y_p, 1.01), (x_km1 - 0.07, y_p, 1.01), bornes_f1['2']], "COND_L3", arrow=False, lineweight=30)

    # 3. Botonera Triple (Parada, FWD, REV)
    p_btn = (0.0, 1.3, 1.00)
    bornes_btn = draw_pushbutton_station_detailed(msp, p_btn, width=0.30, height=0.60, kind="fwd_rev_stop")

    # 4. Motor Trifásico Reversible
    p_motor = (3.4, 1.5, 0.0)
    bornes_mot = draw_motor_detailed(msp, p_motor, radius=0.28, length=0.65, connection='star')

    # 5. Canalización
    add_iso_line(msp, (0.6, 2.6 + 0.25, 1.25), (0.0, 2.6 + 0.25, 1.25), "CANALIZACION")
    add_iso_line(msp, (0.0, 2.6 + 0.25, 1.25), (0.0, 1.3 + 0.15, 1.25), "CANALIZACION")

    # 6. TRAZADO CONTINUO DE CABLES CON DIRECCIÓN
    # La fase de control entra al contacto NC del térmico por el borne 95
    draw_wire_path(msp, [bornes_km1['1'], (x_km1 - 0.07, y_p, 1.37), (x_km1 - 0.25, y_p, 1.37),
                         (x_km1 - 0.25, y_p, bornes_f1['95'][2]), bornes_f1['95']], "COND_FASE", arrow=False, lineweight=25)

    # Cable de Control hacia Botonera. Sube por encima del borne 13: a su altura puentearía la Parada
    wire_ctrl = [
        bornes_f1['96'],
        (0.6, 2.6 + 0.20, 0.85),
        (0.0, 2.6 + 0.20, 1.40),
        (0.0, bornes_btn['11'][1], 1.40),
        bornes_btn['11']
    ]
    draw_wire_path(msp, wire_ctrl, "COND_RETORNO", arrow=True)

    # Después de la Parada, el común alimenta las dos Marchas (13 y 23) y las dos retenciones
    draw_wire_path(msp, [bornes_btn['12'], (0.0, bornes_btn['12'][1] + 0.055, bornes_btn['12'][2]), (0.0, bornes_btn['12'][1] + 0.055, 1.21),
                         (0.0, bornes_btn['13'][1], 1.21), bornes_btn['13']], "COND_RETORNO", arrow=False, lineweight=30)
    draw_wire_path(msp, [bornes_btn['13'], bornes_btn['23']], "COND_RETORNO", arrow=False, lineweight=30)
    draw_wire_path(msp, [bornes_btn['23'], (0.0, bornes_btn['23'][1], 1.06), (0.0, 2.6 + 0.22, 1.06), (0.6, 2.6 + 0.22, 1.06), (0.6, y_p, 1.52),
                         (x_km1 + 0.15, y_p, 1.52), (x_km1 + 0.15, y_p, bornes_km1['13'][2]), bornes_km1['13']], "COND_RETORNO", arrow=True, lineweight=30)
    draw_wire_path(msp, [(x_km1 + 0.15, y_p, 1.52), (x_km2 + 0.15, y_p, 1.52), (x_km2 + 0.15, y_p, bornes_km2['13'][2]), bornes_km2['13']],
                   "COND_RETORNO", arrow=False, lineweight=30)

    # Marcha FWD: pasa por el contacto NC 21-22 de KM2 antes de la bobina A1 de KM1, y KM1 se retiene por 14
    wire_fwd = [
        bornes_btn['14'],
        (0.0, bornes_btn['14'][1] + 0.04, bornes_btn['14'][2]),
        (0.0, 2.6 + 0.25, 1.25),
        (0.6, 2.6 + 0.25, 1.25),
        (0.6, y_p, 1.49),
        (x_km2 + 0.19, y_p, 1.49),
        (x_km2 + 0.19, y_p, bornes_km2['21'][2]),
        bornes_km2['21']
    ]
    draw_wire_path(msp, wire_fwd, "COND_RETORNO2", arrow=True, lineweight=30)
    draw_wire_path(msp, [(x_km1 + 0.19, y_p, 1.49), (x_km1 + 0.19, y_p, bornes_km1['14'][2]), bornes_km1['14']], "COND_RETORNO2", arrow=False, lineweight=30)
    draw_wire_path(msp, [bornes_km2['22'], (x_km2 + 0.13, y_p, bornes_km2['22'][2]), (x_km2 + 0.13, y_p, 1.03), (x_km1 - 0.15, y_p, 1.03),
                         (x_km1 - 0.15, y_p, bornes_km1['A1'][2]), bornes_km1['A1']], "COND_RETORNO2", arrow=True, lineweight=30)

    # Marcha REV: pasa por el contacto NC 21-22 de KM1 antes de la bobina A1 de KM2, y KM2 se retiene por 14
    wire_rev = [
        bornes_btn['24'],
        (0.0, bornes_btn['24'][1] + 0.04, bornes_btn['24'][2]),
        (0.0, 2.6 + 0.28, 1.22),
        (0.6, 2.6 + 0.28, 1.22),
        (0.6, y_p, 1.55),
        (x_km1 + 0.23, y_p, 1.55),
        (x_km1 + 0.23, y_p, bornes_km1['21'][2]),
        bornes_km1['21']
    ]
    draw_wire_path(msp, wire_rev, "COND_PUENTE", arrow=True, lineweight=30)
    draw_wire_path(msp, [(x_km1 + 0.23, y_p, 1.55), (x_km2 + 0.23, y_p, 1.55), (x_km2 + 0.23, y_p, bornes_km2['14'][2]), bornes_km2['14']], "COND_PUENTE", arrow=False, lineweight=30)
    draw_wire_path(msp, [bornes_km1['22'], (x_km2 - 0.14, y_p, bornes_km1['22'][2]), (x_km2 - 0.14, y_p, bornes_km2['A1'][2]), bornes_km2['A1']],
                   "COND_PUENTE", arrow=True, lineweight=30)

    # Neutro a las dos bobinas
    draw_wire_path(msp, [(0.6, 2.6 + 0.40, 1.70), (x_km1 - 0.20, y_p, 1.70), (x_km1 - 0.20, y_p, bornes_km1['A2'][2]), bornes_km1['A2']], "COND_NEUTRO", arrow=True)
    draw_wire_path(msp, [(x_km1 - 0.20, y_p, 1.70), (x_km2 - 0.20, y_p, 1.70), (x_km2 - 0.20, y_p, bornes_km2['A2'][2]), bornes_km2['A2']], "COND_NEUTRO", arrow=False)

    # Fuerza desde Relé Térmico F1 al Motor
    wire_l1 = [
        bornes_f1['2'],
        (x_km1 - 0.06, y_p, 0.54),
        (bornes_mot['U1'][0], 2.6, 0.54),
        (bornes_mot['U1'][0], bornes_mot['U1'][1], 0.54),
        bornes_mot['U1']
    ]
    draw_wire_path(msp, wire_l1, "COND_FASE", arrow=True)

    wire_l2 = [
        bornes_f1['4'],
        (x_km1, y_p, 0.50),
        (bornes_mot['V1'][0], 2.6, 0.50),
        (bornes_mot['V1'][0], bornes_mot['V1'][1], 0.50),
        bornes_mot['V1']
    ]
    draw_wire_path(msp, wire_l2, "COND_L2", arrow=True)

    wire_l3 = [
        bornes_f1['6'],
        (x_km1 + 0.06, y_p, 0.46),
        (bornes_mot['W1'][0], 2.6, 0.46),
        (bornes_mot['W1'][0], bornes_mot['W1'][1], 0.46),
        bornes_mot['W1']
    ]
    draw_wire_path(msp, wire_l3, "COND_L3", arrow=True)

    wire_pe = [
        (x_km1 + 0.12, y_p, 0.42),
        (bornes_mot['PE'][0], 2.6, 0.42),
        (bornes_mot['PE'][0], bornes_mot['PE'][1], 0.42),
        bornes_mot['PE']
    ]
    draw_wire_path(msp, wire_pe, "COND_TIERRA", arrow=True)

    # 7. Textos
    pt_c = iso_project(0.6 + 0.55, 2.6 + 0.25, 1.95)
    msp.add_text("GABINETE INVERSION DE GIRO (KM1 / KM2)", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.35)})
    msp.add_text("Enclavamiento electrico cruzado (21-22 NC) y permutacion L1 <-> L3", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_c[0] + 0.2, pt_c[1] + 0.20)})

    pt_m = iso_project(3.4 + 0.3, 1.5, 0.85)
    msp.add_text("MOTOR TRIFASICO REVERSIBLE (M1)", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_m[0] + 0.25, pt_m[1] + 0.25)})

    pt_title = iso_project(0.0, 4.2, 0.0)
    msp.add_text("PLANO I-02: INVERSION DE GIRO CON CONTACTORES KM1/KM2 Y BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.6)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/industrial/i02_inversion_giro.dxf")
