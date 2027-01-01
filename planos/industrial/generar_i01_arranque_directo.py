#!/usr/bin/env python3
"""
generar_i01_arranque_directo.py
-------------------------------
Genera el plano isométrico DXF del Nivel Industrial 1: Arranque Directo con Enclavamiento.
Con visualización exhaustiva de componentes internos y bornes:
- Guardamotor Q1: Bornes 1-3-5 (L1, L2, L3) y 2-4-6
- Contactor KM1: Bornes de fuerza 1-3-5 / 2-4-6, bobina A1-A2, enclavamiento 13-14 (NO)
- Relé Térmico F1: Bornes de fuerza 2-4-6 y mando 95-96 (NC)
- Botonera remota: Pulsador Parada NC (11-12) y Marcha NO (13-14)
- Motor Trifásico: Bornera de 6 bornes con chapas en Estrella (W2-U2-V2) y conexión exacta a U1, V1, W1, PE.

Colores TrueColor:
- Fuerza L1: #CA0F0E (Rojo)
- Fuerza L2: #1E1E1E (Negro)
- Fuerza L3: #0066CC (Azul)
- Neutro / 0V: #FFFF99 (Amarillo claro)
- Tierra PE:  #92C21D (Verde)
- Control / Mando: #E67E22 (Naranja)
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_industrial_cabinet, draw_guardamotor_device,
    draw_contactor_device, draw_thermal_relay_device, draw_pushbutton_station_detailed,
    draw_motor_detailed, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="industrial/i01_arranque_directo.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Suelo y Entorno Industrial
    add_iso_line(msp, (0, 0, 0), (5.5, 0, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 0, 0), (0, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (5.5, 0, 0), (5.5, 4.2, 0), "ARQUITECTURA")
    add_iso_line(msp, (0, 4.2, 0), (5.5, 4.2, 0), "ARQUITECTURA")

    # 2. Gabinete CCM con Chasis y Componentes Internos
    p_cab = (0.6, 2.8, 0.0)
    draw_industrial_cabinet(msp, p_cab, dx=1.0, dy=0.5, dz=1.4, pedestal=0.3)

    # Aparatos en riel dentro del gabinete
    x_panel = 0.6 + 0.5
    y_panel = 2.8
    bornes_q1 = draw_guardamotor_device(msp, (x_panel, y_panel, 1.45), tag="Q1")
    bornes_km1 = draw_contactor_device(msp, (x_panel, y_panel, 1.10), tag="KM1")
    bornes_f1 = draw_thermal_relay_device(msp, (x_panel, y_panel, 0.80), tag="F1")

    # Alimentación de red al guardamotor
    for borne, capa in (('1', "COND_FASE"), ('3', "COND_L2"), ('5', "COND_L3")):
        draw_wire_path(msp, [(bornes_q1[borne][0], y_panel, 1.90), bornes_q1[borne]], capa, arrow=True, lineweight=35)

    # Puentes internos de fuerza dentro del CCM
    draw_wire_path(msp, [bornes_q1['2'], bornes_km1['1']], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_q1['4'], bornes_km1['3']], "COND_L2", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_q1['6'], bornes_km1['5']], "COND_L3", arrow=False, lineweight=35)

    draw_wire_path(msp, [bornes_km1['2'], bornes_f1['2']], "COND_FASE", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_km1['4'], bornes_f1['4']], "COND_L2", arrow=False, lineweight=35)
    draw_wire_path(msp, [bornes_km1['6'], bornes_f1['6']], "COND_L3", arrow=False, lineweight=35)

    # 3. Botonera de Mando en Pared
    p_btn = (0.0, 1.4, 1.05)
    bornes_btn = draw_pushbutton_station_detailed(msp, p_btn, width=0.26, height=0.52, kind="start_stop")

    # 4. Motor Trifásico M1 con Bornera de 6 Bornes (Estrella)
    p_motor = (3.4, 1.6, 0.0)
    bornes_mot = draw_motor_detailed(msp, p_motor, radius=0.28, length=0.65, connection='star')

    # 5. Canalización de referencia
    add_iso_line(msp, (0.6, 2.8 + 0.25, 1.30), (0.0, 2.8 + 0.25, 1.30), "CANALIZACION")
    add_iso_line(msp, (0.0, 2.8 + 0.25, 1.30), (0.0, 1.4 + 0.13, 1.30), "CANALIZACION")

    # 6. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # A) CIRCUITO DE CONTROL HACIA LA BOTONERA
    # La fase de control se toma después del guardamotor y entra al contacto NC del térmico por el borne 95
    draw_wire_path(msp, [bornes_q1['2'], (x_panel - 0.06, y_panel, 1.305), (x_panel - 0.15, y_panel, 1.305),
                         (x_panel - 0.15, y_panel, bornes_f1['95'][2]), bornes_f1['95']], "COND_FASE", arrow=False, lineweight=25)

    # Fase de control sale de 96(NC de F1) hacia Borne 11 de Parada
    wire_ctrl_ida = [
        bornes_f1['96'],
        (0.6, 2.8 + 0.20, 0.84),
        (0.0, 2.8 + 0.20, 1.35),
        (0.0, bornes_btn['11'][1], 1.35),
        bornes_btn['11']
    ]
    draw_wire_path(msp, wire_ctrl_ida, "COND_RETORNO", arrow=True)

    # Puente entre Parada (12) y Marcha (13) en botonera
    draw_wire_path(msp, [bornes_btn['12'], (0.0, bornes_btn['12'][1] + 0.04, bornes_btn['12'][2] - 0.15),
                         (0.0, bornes_btn['13'][1] - 0.04, bornes_btn['13'][2] + 0.15), bornes_btn['13']], "COND_RETORNO", arrow=False, lineweight=30)

    # Retorno desde Marcha (14) hacia bobina A1 y contacto de enclavamiento 14 de KM1
    wire_ctrl_ret = [
        bornes_btn['14'],
        (0.0, bornes_btn['14'][1] + 0.05, bornes_btn['14'][2]),
        (0.0, 2.8 + 0.28, 1.28),
        (0.6, 2.8 + 0.28, 1.28),
        bornes_km1['A1']
    ]
    draw_wire_path(msp, wire_ctrl_ret, "COND_RETORNO", arrow=True)

    # Retención: el contacto 13-14 de KM1 queda en paralelo con el pulsador de Marcha
    wire_retencion = [
        bornes_btn['13'],
        (0.0, bornes_btn['13'][1], 1.12),
        (0.0, 2.8 + 0.24, 1.12),
        (0.6, 2.8 + 0.24, 1.12),
        (0.6, y_panel, 1.280),
        (x_panel + 0.17, y_panel, 1.280),
        (x_panel + 0.17, y_panel, bornes_km1['13'][2]),
        bornes_km1['13']
    ]
    draw_wire_path(msp, wire_retencion, "COND_PUENTE", arrow=True, lineweight=30)
    draw_wire_path(msp, [bornes_km1['14'], (x_panel + 0.14, y_panel, bornes_km1['14'][2]), (x_panel + 0.14, y_panel, 1.260),
                         (x_panel - 0.13, y_panel, 1.260), (x_panel - 0.13, y_panel, bornes_km1['A1'][2]), bornes_km1['A1']],
                   "COND_PUENTE", arrow=False, lineweight=30)

    # Neutro hacia la bobina A2 de KM1, por el costado para no pasar sobre el borne A1
    wire_ctrl_n = [
        (0.6, 2.8 + 0.40, 1.70),
        (x_panel - 0.22, y_panel, 1.70),
        (x_panel - 0.22, y_panel, bornes_km1['A2'][2]),
        bornes_km1['A2']
    ]
    draw_wire_path(msp, wire_ctrl_n, "COND_NEUTRO", arrow=True)

    # B) FUERZA TRIFÁSICA DESDE EL RELÉ TÉRMICO F1 HACIA LA BORNERA DEL MOTOR
    # L1 (#CA0F0E) -> Borne U1 del motor
    wire_l1 = [
        bornes_f1['2'],
        (x_panel - 0.06, y_panel, 0.54),
        (bornes_mot['U1'][0], 2.8, 0.54),
        (bornes_mot['U1'][0], bornes_mot['U1'][1], 0.54),
        bornes_mot['U1']
    ]
    draw_wire_path(msp, wire_l1, "COND_FASE", arrow=True)

    # L2 (#1E1E1E) -> Borne V1 del motor
    wire_l2 = [
        bornes_f1['4'],
        (x_panel, y_panel, 0.50),
        (bornes_mot['V1'][0], 2.8, 0.50),
        (bornes_mot['V1'][0], bornes_mot['V1'][1], 0.50),
        bornes_mot['V1']
    ]
    draw_wire_path(msp, wire_l2, "COND_L2", arrow=True)

    # L3 (#0066CC) -> Borne W1 del motor
    wire_l3 = [
        bornes_f1['6'],
        (x_panel + 0.06, y_panel, 0.46),
        (bornes_mot['W1'][0], 2.8, 0.46),
        (bornes_mot['W1'][0], bornes_mot['W1'][1], 0.46),
        bornes_mot['W1']
    ]
    draw_wire_path(msp, wire_l3, "COND_L3", arrow=True)

    # Tierra PE (#92C21D) -> Borne PE del motor
    wire_pe = [
        (x_panel + 0.12, y_panel, 0.42),
        (bornes_mot['PE'][0], 2.8, 0.42),
        (bornes_mot['PE'][0], bornes_mot['PE'][1], 0.42),
        bornes_mot['PE']
    ]
    draw_wire_path(msp, wire_pe, "COND_TIERRA", arrow=True)

    # 7. Textos y Rótulos Técnicos
    pt_c_iso = iso_project(0.6 + 0.5, 2.8 + 0.25, 1.95)
    msp.add_text("TABLERO CCM - ARRANQUE DIRECTO", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_c_iso[0] + 0.25, pt_c_iso[1] + 0.35)})
    msp.add_text("Guardamotor Q1 + Contactor KM1 (A1-A2, 13-14) + Rele F1 (95-96)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_c_iso[0] + 0.25, pt_c_iso[1] + 0.20)})

    pt_m_iso = iso_project(3.4 + 0.3, 1.6, 0.85)
    msp.add_text("MOTOR TRIFASICO (M1) - BORNERA 6 BORNES", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_m_iso[0] + 0.25, pt_m_iso[1] + 0.25)})
    msp.add_text("Conexion Estrella (Puente W2-U2-V2) | Alimentacion U1, V1, W1, PE", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_m_iso[0] + 0.25, pt_m_iso[1] + 0.12)})

    pt_title = iso_project(0.0, 4.2, 0.0)
    msp.add_text("PLANO I-01: ARRANQUE DIRECTO CON ENCLAVAMIENTO - BORNES Y CABLEADO VISIBLE", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.6)})
    msp.add_text("FUERZA: L1 (#CA0F0E), L2 (#1E1E1E), L3 (#0066CC), PE (#92C21D) a Bornes U1, V1, W1, PE  |  CONTROL: (#E67E22) a Botonera (11-12, 13-14) y Bobina A1-A2",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.0, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/industrial/i01_arranque_directo.dxf")
