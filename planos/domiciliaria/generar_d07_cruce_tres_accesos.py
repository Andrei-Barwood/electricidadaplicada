#!/usr/bin/env python3
"""
generar_d07_cruce_tres_accesos.py
---------------------------------
Genera el plano isométrico DXF del Nivel 17 y 54: Tres o más accesos · Circuito de Cruce (4 vías).
Con visualización explícita de bornes en cada estación:
- Conmutador Extremo A (9/24): Borne L (Entrada Fase), Bornes 1 y 2 (Puentes A)
- Interruptor Intermedio B (Cruce 4 vías): Bornes Entrada 1 y 2, Bornes Salida 3 y 4
- Conmutador Extremo C (9/24): Bornes 1 y 2 (Puentes B), Borne L (Salida Retorno)
- Lámpara Central: Bornes L, N, PE
Trazado visible continuo y rotulado técnico de conductores con flechas de flujo.
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_lamp_fixture,
    draw_switch_924_device, draw_switch_cruce_device,
    add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d07_tres_accesos_cruce.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría
    lx, ly, hz = 4.5, 4.5, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Posiciones y Componentes con Bornes
    p_lamp_pos = (2.25, 2.25, hz)
    p_sw1_pos = (0.0, 3.8, 1.20)              # 9/24 Extremo A
    p_cruce_pos = (0.0, 1.8, 1.20)            # Cruce intermedio B
    p_sw2_pos = (3.8, 0.0, 1.20)              # 9/24 Extremo C

    bornes_lamp = draw_lamp_fixture(msp, p_lamp_pos, radius=0.22)
    bornes_sw1 = draw_switch_924_device(msp, p_sw1_pos, plane='YZ', label_sw="9/24-A")
    bornes_cr = draw_switch_cruce_device(msp, p_cruce_pos, plane='YZ')
    bornes_sw2 = draw_switch_924_device(msp, p_sw2_pos, plane='XZ', label_sw="9/24-C")

    # 3. Canalización Conduit de referencia
    p_cielo_sw1 = (0.0, p_sw1_pos[1], hz)
    p_cielo_cruce = (0.0, p_cruce_pos[1], hz)
    p_cielo_sw2 = (p_sw2_pos[0], 0.0, hz)
    p_acometida = (0.0, 0.0, hz)

    add_iso_line(msp, p_acometida, p_lamp_pos, "CANALIZACION")
    add_iso_line(msp, p_sw1_pos, p_cielo_sw1, "CANALIZACION")
    add_iso_line(msp, p_cielo_sw1, p_cielo_cruce, "CANALIZACION")
    add_iso_line(msp, p_cielo_cruce, p_cruce_pos, "CANALIZACION")
    add_iso_line(msp, p_cielo_cruce, p_lamp_pos, "CANALIZACION")
    add_iso_line(msp, p_sw2_pos, p_cielo_sw2, "CANALIZACION")
    add_iso_line(msp, p_cielo_sw2, p_lamp_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # A) FASE (#CA0F0E): Acometida -> Techo -> Baja directo al Borne L del Conmutador A
    wire_fase = [
        (0.0, 0.0, hz + 0.08),
        (0.0, bornes_sw1['L'][1] - 0.03, hz + 0.08),
        (0.0, bornes_sw1['L'][1] - 0.03, bornes_sw1['L'][2]),
        bornes_sw1['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) PUENTES 1 Y 2 (#3498DB): Salen de Bornes 1 y 2 de SW1 -> Viajan por ducto -> Entran a Bornes 1 y 2 del Cruce
    wire_p1 = [
        bornes_sw1['1'],
        (0.0, bornes_sw1['1'][1], bornes_sw1['1'][2] - 0.08),
        (0.0, bornes_sw1['1'][1], hz - 0.02),
        (0.0, bornes_cr['1'][1] - 0.02, hz - 0.02),
        (0.0, bornes_cr['1'][1] - 0.02, bornes_cr['1'][2] + 0.08),
        bornes_cr['1']
    ]
    draw_wire_path(msp, wire_p1, "COND_PUENTE", arrow=True)

    wire_p2 = [
        bornes_sw1['2'],
        (0.0, bornes_sw1['2'][1], bornes_sw1['2'][2] - 0.08),
        (0.0, bornes_sw1['2'][1], hz + 0.02),
        (0.0, bornes_cr['2'][1] + 0.02, hz + 0.02),
        (0.0, bornes_cr['2'][1] + 0.02, bornes_cr['2'][2] + 0.08),
        bornes_cr['2']
    ]
    draw_wire_path(msp, wire_p2, "COND_PUENTE", arrow=True)

    # C) PUENTES 3 Y 4 (#3498DB): Salen de Bornes 3 y 4 del Cruce -> Suben a techo -> Cruzan a SW2 -> Entran a Bornes 1 y 2 de SW2
    # Suben por los costados del aparato: en línea recta pasarían sobre los bornes 1 y 2, y el cruce quedaría puenteado
    wire_p3 = [
        bornes_cr['3'],
        (0.0, bornes_cr['3'][1], bornes_cr['3'][2] - 0.08),
        (0.0, bornes_cr['3'][1] - 0.14, bornes_cr['3'][2] - 0.08),
        (0.0, bornes_cr['3'][1] - 0.14, hz - 0.04),
        (p_lamp_pos[0] - 0.04, p_lamp_pos[1] - 0.04, hz - 0.04),
        (bornes_sw2['1'][0], 0.0, hz - 0.04),
        (bornes_sw2['1'][0], 0.0, bornes_sw2['1'][2] - 0.08),
        bornes_sw2['1']
    ]
    draw_wire_path(msp, wire_p3, "COND_PUENTE", arrow=True)

    wire_p4 = [
        bornes_cr['4'],
        (0.0, bornes_cr['4'][1], bornes_cr['4'][2] - 0.08),
        (0.0, bornes_cr['4'][1] + 0.14, bornes_cr['4'][2] - 0.08),
        (0.0, bornes_cr['4'][1] + 0.14, hz + 0.04),
        (p_lamp_pos[0] + 0.04, p_lamp_pos[1] + 0.04, hz + 0.04),
        (bornes_sw2['2'][0], 0.0, hz + 0.04),
        (bornes_sw2['2'][0], 0.0, bornes_sw2['2'][2] - 0.08),
        bornes_sw2['2']
    ]
    draw_wire_path(msp, wire_p4, "COND_PUENTE", arrow=True)

    # D) RETORNO (#E67E22): Sale de Borne L de SW2 -> Sube a techo -> Conecta a Borne L de Lámpara
    wire_ret = [
        bornes_sw2['L'],
        (bornes_sw2['L'][0], 0.0, bornes_sw2['L'][2] + 0.12),
        (bornes_sw2['L'][0], 0.0, hz),
        (bornes_lamp['L'][0] + 0.10, p_lamp_pos[1], hz),
        bornes_lamp['L']
    ]
    draw_wire_path(msp, wire_ret, "COND_RETORNO", arrow=True)

    # E) NEUTRO (#FFFF99) Y TIERRA (#92C21D)
    wire_neutro = [(0.0, 0.0, hz), (bornes_lamp['N'][0], 0.0, hz), bornes_lamp['N']]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    wire_tierra = [(0.0, 0.0, hz - 0.04), (bornes_lamp['PE'][0], 0.0, hz - 0.04), bornes_lamp['PE']]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos
    pt_cr = iso_project(*p_cruce_pos)
    pt_l = iso_project(*p_lamp_pos)
    msp.add_text("INTERRUPTOR DE CRUCE (BORNES 1, 2, 3, 4)", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_cr[0] - 2.5, pt_cr[1] + 0.15)})
    msp.add_text("PUNTO DE LUZ CONMUTADO DESDE 3 LUGARES", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_l[0] + 0.35, pt_l[1] + 0.25)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-07: TRES ACCESOS - CIRCUITO DE CRUCE CON BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("FASE -> Borne L (SW1)  |  PUENTES 1-2 (SW1 a Cruce)  |  PUENTES 3-4 (Cruce a SW2)  |  RETORNO (SW2 Borne L a Lámpara)",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d07_tres_accesos_cruce.dxf")
