#!/usr/bin/env python3
"""
generar_d05_circuito_915.py
---------------------------
Genera el plano isométrico DXF del Nivel 7 y 35: Dormitorio / Living · Interruptor 9/15 (Doble Efecto).
Con bornes visibles:
- Interruptor 9/15: Borne L (Común de Fase), Borne 1 (Retorno A), Borne 2 (Retorno B)
- Lámpara A: Bornes L, N, PE
- Lámpara B: Bornes L, N, PE
Mostrando la independencia de ambos efectos y el recorrido de conductores con flechas de flujo.

Colores TrueColor:
- Fase:      #CA0F0E (202, 15, 14)
- Neutro:    #FFFF99 (255, 255, 153)
- Retorno 1: #E67E22 (230, 126, 34)
- Retorno 2: #D35400 (211, 84, 0)
- Tierra PE: #92C21D (146, 194, 29)
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_lamp_fixture,
    draw_switch_915_device, add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d05_dormitorio_915.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría
    lx, ly, hz = 4.5, 4.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Dos Lámparas Independientes y 1 Interruptor 9/15 con Bornes
    p_lampA_pos = (1.5, 2.0, hz)
    p_lampB_pos = (3.2, 2.0, hz)
    p_switch_pos = (0.0, 3.0, 1.20)

    bornes_la = draw_lamp_fixture(msp, p_lampA_pos, radius=0.20)
    bornes_lb = draw_lamp_fixture(msp, p_lampB_pos, radius=0.20)
    bornes_sw = draw_switch_915_device(msp, p_switch_pos, plane='YZ')

    # 3. Canalización Conduit de referencia
    p_cielo_w = (0.0, p_switch_pos[1], hz)
    p_codo_A = (0.0, p_lampA_pos[1], hz)
    p_acometida = (p_lampA_pos[0], 0.0, hz)

    add_iso_line(msp, p_acometida, p_lampA_pos, "CANALIZACION")
    add_iso_line(msp, p_switch_pos, p_cielo_w, "CANALIZACION")
    add_iso_line(msp, p_cielo_w, p_codo_A, "CANALIZACION")
    add_iso_line(msp, p_codo_A, p_lampA_pos, "CANALIZACION")
    add_iso_line(msp, p_lampA_pos, p_lampB_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # Cada conductor corre a su propia altura por el cielo: si dos van por la misma línea, uno tapa al otro y parecen unidos
    h_fase, h_ret = hz - 0.04, hz + 0.04

    # A) FASE (#CA0F0E): Acometida -> Techo -> Baja directo al Borne L (Común) de 9/15
    wire_fase = [
        (p_lampA_pos[0] - 0.05, 0.0, h_fase),
        (p_lampA_pos[0] - 0.05, p_lampA_pos[1] - 0.05, h_fase),
        (0.0, p_lampA_pos[1] - 0.05, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, bornes_sw['L'][2]),
        bornes_sw['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) RETORNO 1 (#E67E22): Sale de Borne 1 de 9/15 -> Sube a techo -> Conecta a Borne L de Lámpara A
    wire_ret1 = [
        bornes_sw['1'],
        (0.0, bornes_sw['1'][1] - 0.02, bornes_sw['1'][2]),
        (0.0, bornes_sw['1'][1] - 0.02, hz),
        (0.0, p_lampA_pos[1] + 0.05, hz),
        (bornes_la['L'][0], p_lampA_pos[1] + 0.05, hz),
        bornes_la['L']
    ]
    draw_wire_path(msp, wire_ret1, "COND_RETORNO", arrow=True)

    # C) RETORNO 2 (#D35400): Sale de Borne 2 de 9/15 -> Sube a techo -> Pasa por caja Lámpara A -> Conecta a Borne L de Lámpara B
    wire_ret2 = [
        bornes_sw['2'],
        (0.0, bornes_sw['2'][1] + 0.02, bornes_sw['2'][2]),
        (0.0, bornes_sw['2'][1] + 0.02, h_ret),
        (0.0, p_lampA_pos[1] + 0.20, h_ret),
        (p_lampA_pos[0], p_lampA_pos[1] + 0.20, h_ret),
        (bornes_lb['L'][0], p_lampB_pos[1] + 0.20, h_ret),
        bornes_lb['L']
    ]
    draw_wire_path(msp, wire_ret2, "COND_RETORNO2", arrow=True)

    # D) NEUTRO (#FFFF99): Acometida alimenta Borne N de Lámpara A y continúa a Borne N de Lámpara B
    wire_neutro = [
        (bornes_la['N'][0], 0.0, hz),
        bornes_la['N'],
        (bornes_la['N'][0], bornes_la['N'][1] + 0.05, hz),
        (bornes_lb['N'][0], bornes_lb['N'][1] + 0.05, hz),
        bornes_lb['N']
    ]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    # E) TIERRA PE (#92C21D): Alimenta Borne PE de Lámpara A y Lámpara B
    wire_tierra = [
        (bornes_la['PE'][0] + 0.06, 0.0, hz),
        bornes_la['PE'],
        (bornes_la['PE'][0] + 0.06, bornes_la['PE'][1] + 0.05, hz),
        (bornes_lb['PE'][0] + 0.06, bornes_lb['PE'][1] + 0.05, hz),
        bornes_lb['PE']
    ]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_la = iso_project(*p_lampA_pos)
    pt_lb = iso_project(*p_lampB_pos)
    pt_sw = iso_project(*p_switch_pos)

    msp.add_text("LAMPARA A (Efecto 1) - BORNES L, N, PE", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_la[0] + 0.35, pt_la[1] + 0.2)})
    msp.add_text("LAMPARA B (Efecto 2) - BORNES L, N, PE", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_lb[0] + 0.35, pt_lb[1] + 0.2)})
    msp.add_text("INTERRUPTOR 9/15 (BORNES L, 1, 2)", dxfattribs={"layer": "TEXTO", "height": 0.12, "insert": (pt_sw[0] - 2.3, pt_sw[1] + 0.12)})
    msp.add_text("L: Común Fase | 1: Retorno Lámpara A | 2: Retorno Lámpara B", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_sw[0] - 2.3, pt_sw[1] - 0.02)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-05: CIRCUITO 9/15 DOBLE EFECTO CON BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("ROJO: FASE -> Borne L  |  NARANJA: RETORNO 1 -> Borne L (A)  |  MARRÓN: RETORNO 2 -> Borne L (B)  |  AMARILLO: NEUTRO -> Bornes N",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d05_dormitorio_915.dxf")
