#!/usr/bin/env python3
"""
generar_d06_circuito_924.py
---------------------------
Genera el plano isométrico DXF del Nivel 15 y 16: Escalera / Pasillo · Interruptores 9/24 (Combinación).
Con bornes visibles:
- Conmutador 1 (9/24 A): Borne L (Entrada Fase), Bornes 1 y 2 (Puentes viajeros)
- Conmutador 2 (9/24 B): Borne L (Salida Retorno), Bornes 1 y 2 (Puentes viajeros)
- Lámpara Central: Bornes L, N, PE
Mostrando la conmutación entre dos accesos y trazado riguroso punto a punto.

Colores TrueColor:
- Fase:    #CA0F0E (202, 15, 14)
- Neutro:  #FFFF99 (255, 255, 153)
- Puentes: #3498DB (52, 152, 219)
- Retorno: #E67E22 (230, 126, 34)
- Tierra:  #92C21D (146, 194, 29)
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_lamp_fixture,
    draw_switch_924_device, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d06_escalera_924.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría
    lx, ly, hz = 4.0, 4.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Posiciones y Componentes con Bornes
    p_lamp_pos = (2.0, 2.0, hz)               # Lámpara central
    p_sw1_pos = (0.0, 3.2, 1.20)              # Switch 1 en pared izquierda (acceso A)
    p_sw2_pos = (3.2, 0.0, 1.20)              # Switch 2 en pared derecha (acceso B)

    bornes_lamp = draw_lamp_fixture(msp, p_lamp_pos, radius=0.22)
    bornes_sw1 = draw_switch_924_device(msp, p_sw1_pos, plane='YZ', label_sw="9/24-A")
    bornes_sw2 = draw_switch_924_device(msp, p_sw2_pos, plane='XZ', label_sw="9/24-B")

    # 3. Canalización de referencia
    p_cielo_sw1 = (0.0, p_sw1_pos[1], hz)
    p_cielo_sw2 = (p_sw2_pos[0], 0.0, hz)
    p_acometida = (0.0, 0.0, hz)

    add_iso_line(msp, p_sw1_pos, p_cielo_sw1, "CANALIZACION")
    add_iso_line(msp, p_cielo_sw1, p_lamp_pos, "CANALIZACION")
    add_iso_line(msp, p_sw2_pos, p_cielo_sw2, "CANALIZACION")
    add_iso_line(msp, p_cielo_sw2, p_lamp_pos, "CANALIZACION")
    add_iso_line(msp, p_acometida, p_lamp_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # A) FASE (#CA0F0E): Acometida -> Techo -> Baja directo al Borne L del Conmutador 1
    wire_fase = [
        (0.0, 0.0, hz + 0.04),
        (0.0, bornes_sw1['L'][1] - 0.03, hz + 0.04),
        (0.0, bornes_sw1['L'][1] - 0.03, bornes_sw1['L'][2]),
        bornes_sw1['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) PUENTE 1 (#3498DB): Desde Borne 1 de SW1 cruzando por el techo hasta Borne 1 de SW2
    wire_p1 = [
        bornes_sw1['1'],
        (0.0, bornes_sw1['1'][1], bornes_sw1['1'][2] - 0.08),
        (0.0, bornes_sw1['1'][1], hz - 0.03),
        (p_lamp_pos[0] - 0.04, p_lamp_pos[1] - 0.04, hz - 0.03),
        (bornes_sw2['1'][0], 0.0, hz - 0.03),
        (bornes_sw2['1'][0], 0.0, bornes_sw2['1'][2] - 0.08),
        bornes_sw2['1']
    ]
    draw_wire_path(msp, wire_p1, "COND_PUENTE", arrow=True)

    # C) PUENTE 2 (#3498DB): Desde Borne 2 de SW1 cruzando por el techo hasta Borne 2 de SW2
    wire_p2 = [
        bornes_sw1['2'],
        (0.0, bornes_sw1['2'][1], bornes_sw1['2'][2] - 0.08),
        (0.0, bornes_sw1['2'][1], hz + 0.03),
        (p_lamp_pos[0] + 0.04, p_lamp_pos[1] + 0.04, hz + 0.03),
        (bornes_sw2['2'][0], 0.0, hz + 0.03),
        (bornes_sw2['2'][0], 0.0, bornes_sw2['2'][2] - 0.08),
        bornes_sw2['2']
    ]
    draw_wire_path(msp, wire_p2, "COND_PUENTE", arrow=True)

    # D) RETORNO (#E67E22): Desde Borne L de SW2 hacia Borne L de la Lámpara
    wire_ret = [
        bornes_sw2['L'],
        (bornes_sw2['L'][0], 0.0, bornes_sw2['L'][2] + 0.12),
        (bornes_sw2['L'][0], 0.0, hz),
        (bornes_lamp['L'][0] + 0.10, p_lamp_pos[1], hz),
        bornes_lamp['L']
    ]
    draw_wire_path(msp, wire_ret, "COND_RETORNO", arrow=True)

    # E) NEUTRO (#FFFF99): Directo de Acometida al Borne N de la Lámpara
    wire_neutro = [
        (0.0, 0.0, hz),
        (bornes_lamp['N'][0], 0.0, hz),
        bornes_lamp['N']
    ]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    # F) TIERRA PE (#92C21D): Directo al Borne PE de la Lámpara
    wire_tierra = [
        (0.0, 0.0, hz - 0.04),
        (bornes_lamp['PE'][0], 0.0, hz - 0.04),
        bornes_lamp['PE']
    ]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_s1 = iso_project(*p_sw1_pos)
    pt_s2 = iso_project(*p_sw2_pos)
    pt_l = iso_project(*p_lamp_pos)

    msp.add_text("CONMUTADOR 9/24 N 1 (Entrada Fase en Borne L)", dxfattribs={"layer": "TEXTO", "height": 0.11, "insert": (pt_s1[0] - 2.5, pt_s1[1] + 0.15)})
    msp.add_text("CONMUTADOR 9/24 N 2 (Salida Retorno en Borne L)", dxfattribs={"layer": "TEXTO", "height": 0.11, "insert": (pt_s2[0] + 0.35, pt_s2[1] + 0.15)})
    msp.add_text("LAMPARA CONMUTADA (BORNES L, N, PE)", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_l[0] + 0.35, pt_l[1] + 0.25)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-06: CIRCUITO DE ESCALERA 9/24 CON BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("ROJO: FASE -> Borne L (SW1)  |  AZUL: PUENTES (Bornes 1 y 2 entre SW1 y SW2)  |  NARANJA: RETORNO (Borne L SW2 -> Lámpara)",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d06_escalera_924.dxf")
