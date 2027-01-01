#!/usr/bin/env python3
"""
generar_d02_pasillo_dos_luces.py
--------------------------------
Genera el plano isométrico DXF del Nivel 2: Pasillo · Dos luces en paralelo (9/12).
Con bornes visibles en portalámparas (L, N, PE) e interruptor (L, 1),
mostrando la derivación en paralelo y sentido de flujo de corriente.

Colores TrueColor:
- Fase:    #CA0F0E (202, 15, 14)
- Neutro:  #FFFF99 (255, 255, 153)
- Tierra:  #92C21D (146, 194, 29)
- Retorno: #E67E22 (230, 126, 34)
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_lamp_fixture,
    draw_switch_912_device, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d02_pasillo_dos_luces.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría Pasillo Alargado
    lx, ly, hz = 2.4, 5.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Posiciones y Componentes con Bornes
    p_lamp1_pos = (lx / 2.0, 1.5, hz)           # Lámpara 1
    p_lamp2_pos = (lx / 2.0, 3.8, hz)           # Lámpara 2
    p_switch_pos = (0.0, 4.4, 1.20)             # Interruptor 9/12 en acceso

    bornes_l1 = draw_lamp_fixture(msp, p_lamp1_pos, radius=0.20)
    bornes_l2 = draw_lamp_fixture(msp, p_lamp2_pos, radius=0.20)
    bornes_sw = draw_switch_912_device(msp, p_switch_pos, plane='YZ')

    # 3. Canalización de referencia
    p_cielo_sw = (0.0, p_switch_pos[1], hz)
    p_codo_sw = (0.0, p_lamp2_pos[1], hz)
    p_acometida = (p_lamp1_pos[0], 0.0, hz)

    add_iso_line(msp, p_switch_pos, p_cielo_sw, "CANALIZACION")
    add_iso_line(msp, p_cielo_sw, p_codo_sw, "CANALIZACION")
    add_iso_line(msp, p_codo_sw, p_lamp2_pos, "CANALIZACION")
    add_iso_line(msp, p_lamp2_pos, p_lamp1_pos, "CANALIZACION")
    add_iso_line(msp, p_acometida, p_lamp1_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA A BORNES CON FLECHAS DE FLUJO
    # Cada conductor corre a su propia altura por el cielo: si dos van por la misma línea, uno tapa al otro y parecen unidos
    h_fase, h_ret = hz - 0.04, hz + 0.04

    # A) FASE (#CA0F0E): Acometida -> Por techo pasando lámparas -> Directo al Borne L del Interruptor
    wire_fase = [
        (p_lamp1_pos[0] - 0.05, 0.0, h_fase),
        (p_lamp1_pos[0] - 0.05, p_lamp1_pos[1] - 0.05, h_fase),
        (p_lamp2_pos[0] - 0.05, p_lamp2_pos[1] - 0.05, h_fase),
        (0.0, p_lamp2_pos[1] - 0.05, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, bornes_sw['L'][2]),
        bornes_sw['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) RETORNO (#E67E22): Sale de Borne 1 del Interruptor -> Sube a techo -> Borne L de Lamp 2 -> Borne L de Lamp 1 (Paralelo)
    wire_retorno = [
        bornes_sw['1'],
        (0.0, bornes_sw['1'][1] + 0.03, bornes_sw['1'][2]),
        (0.0, bornes_sw['1'][1] + 0.03, h_ret),
        (0.0, p_lamp2_pos[1] + 0.05, h_ret),
        (bornes_l2['L'][0], p_lamp2_pos[1] + 0.05, h_ret),
        bornes_l2['L'],
        (bornes_l2['L'][0], bornes_l2['L'][1] - 0.05, hz),
        (bornes_l1['L'][0], bornes_l1['L'][1] + 0.05, hz),
        bornes_l1['L']
    ]
    draw_wire_path(msp, wire_retorno, "COND_RETORNO", arrow=True)

    # C) NEUTRO (#FFFF99): Acometida -> Borne N de Lamp 1 -> Puente paralelo hacia Borne N de Lamp 2
    wire_neutro = [
        (bornes_l1['N'][0], 0.0, hz),
        bornes_l1['N'],
        (bornes_l1['N'][0], bornes_l1['N'][1] + 0.05, hz),
        (bornes_l2['N'][0], bornes_l2['N'][1] - 0.05, hz),
        bornes_l2['N']
    ]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    # D) TIERRA PE (#92C21D): Acometida -> Borne PE de Lamp 1 -> Borne PE de Lamp 2
    wire_tierra = [
        (bornes_l1['PE'][0] + 0.06, 0.0, hz),
        bornes_l1['PE'],
        (bornes_l1['PE'][0] + 0.06, bornes_l1['PE'][1] + 0.05, hz),
        (bornes_l2['PE'][0] + 0.06, bornes_l2['PE'][1] - 0.05, hz),
        bornes_l2['PE']
    ]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_l1 = iso_project(*p_lamp1_pos)
    pt_l2 = iso_project(*p_lamp2_pos)
    pt_sw = iso_project(*p_switch_pos)

    msp.add_text("LAMPARA 1 (PARALELO) - BORNES L, N, PE", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_l1[0] + 0.35, pt_l1[1] + 0.2)})
    msp.add_text("LAMPARA 2 (PARALELO) - BORNES L, N, PE", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_l2[0] + 0.35, pt_l2[1] + 0.2)})
    msp.add_text("INTERRUPTOR 9/12 (BORNES L Y 1)", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_sw[0] - 2.2, pt_sw[1] + 0.15)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-02: PASILLO - DOS LUCES EN PARALELO CON BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("ROJO: FASE -> Borne L  |  NARANJA: RETORNO (Borne 1 a L1 y L2 en paralelo)  |  AMARILLO: NEUTRO a Bornes N  |  VERDE: PE",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d02_pasillo_dos_luces.dxf")
