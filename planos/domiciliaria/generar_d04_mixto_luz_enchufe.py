#!/usr/bin/env python3
"""
generar_d04_mixto_luz_enchufe.py
--------------------------------
Genera el plano isométrico DXF del Nivel 6 y 13: Pieza / Estar · Circuito Mixto Luz (9/12) y Enchufe.
Con visualización explícita de bornes en cada componente:
- Lámpara: Bornes L, N, PE
- Interruptor 9/12: Bornes L y 1
- Enchufe: Bornes L, PE, N
Mostrando con claridad la derivación de Fase hacia el interruptor y enchufe,
el retorno a la ampolleta y la continuidad de Neutro y Tierra.
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_lamp_fixture,
    draw_switch_912_device, draw_socket_device,
    add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d04_pieza_luz_enchufe.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría
    lx, ly, hz = 4.0, 4.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Posiciones y Componentes con Bornes
    p_lamp_pos = (lx / 2.0, ly / 2.0, hz)      # Lámpara centro de techo
    p_switch_pos = (0.0, 3.2, 1.20)            # Interruptor 9/12 en pared izq (1.20 m)
    p_socket_pos = (0.0, 3.2, 0.30)            # Enchufe en misma pared bajo el interruptor (0.30 m)

    bornes_lamp = draw_lamp_fixture(msp, p_lamp_pos, radius=0.22)
    bornes_sw = draw_switch_912_device(msp, p_switch_pos, plane='YZ')
    bornes_soc = draw_socket_device(msp, p_socket_pos, plane='YZ')

    # 3. Canalización Conduit de referencia
    p_cielo_w = (0.0, p_switch_pos[1], hz)
    p_codo_t = (0.0, p_lamp_pos[1], hz)
    p_acometida = (p_lamp_pos[0], 0.0, hz)

    add_iso_line(msp, p_acometida, p_lamp_pos, "CANALIZACION")
    add_iso_line(msp, p_lamp_pos, p_codo_t, "CANALIZACION")
    add_iso_line(msp, p_codo_t, p_cielo_w, "CANALIZACION")
    add_iso_line(msp, p_cielo_w, p_switch_pos, "CANALIZACION")
    add_iso_line(msp, p_switch_pos, p_socket_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # Cada conductor corre a su propia altura por el cielo: si dos van por la misma línea, uno tapa al otro y parecen unidos
    h_fase, h_ret = hz - 0.04, hz + 0.04

    # A) FASE (#CA0F0E): Acometida -> Techo -> Borne L del Interruptor -> Deriva al Borne L del Enchufe
    wire_fase = [
        (p_lamp_pos[0] - 0.05, 0.0, h_fase),
        (p_lamp_pos[0] - 0.05, p_lamp_pos[1] - 0.05, h_fase),
        (0.0, p_lamp_pos[1] - 0.05, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, bornes_sw['L'][2]),
        bornes_sw['L'],
        (0.0, bornes_sw['L'][1] - 0.03, bornes_sw['L'][2]),
        (0.0, bornes_soc['L'][1] - 0.03, bornes_soc['L'][2] + 0.12),
        bornes_soc['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) RETORNO (#E67E22): Sale de Borne 1 del Interruptor -> Sube a techo -> Conecta a Borne L de Lámpara
    wire_retorno = [
        bornes_sw['1'],
        (0.0, bornes_sw['1'][1] + 0.03, bornes_sw['1'][2]),
        (0.0, bornes_sw['1'][1] + 0.03, h_ret),
        (0.0, p_lamp_pos[1] + 0.05, h_ret),
        (bornes_lamp['L'][0], p_lamp_pos[1] + 0.05, h_ret),
        bornes_lamp['L']
    ]
    draw_wire_path(msp, wire_retorno, "COND_RETORNO", arrow=True)

    # C) NEUTRO (#FFFF99): Acometida -> Borne N de Lámpara -> Bajada continua a Borne N del Enchufe
    wire_neutro = [
        (bornes_lamp['N'][0], 0.0, hz),
        bornes_lamp['N'],
        (bornes_lamp['N'][0], p_lamp_pos[1] - 0.12, hz),  # rodea la lámpara: en línea recta pasaría sobre su borne L
        (0.0, p_lamp_pos[1] - 0.12, hz),
        (0.0, bornes_soc['N'][1] + 0.03, hz),
        (0.0, bornes_soc['N'][1] + 0.03, bornes_soc['N'][2] + 0.12),
        bornes_soc['N']
    ]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    # D) TIERRA PE (#92C21D): Acometida -> Borne PE Lámpara -> Bajada continua a Borne PE Enchufe
    wire_tierra = [
        (bornes_lamp['PE'][0] + 0.16, 0.0, hz),
        (bornes_lamp['PE'][0] + 0.16, bornes_lamp['PE'][1], hz),
        bornes_lamp['PE'],
        (0.0, bornes_lamp['PE'][1] + 0.05, hz + 0.08),
        (0.0, bornes_soc['PE'][1], hz + 0.08),
        (0.0, bornes_soc['PE'][1], bornes_soc['PE'][2] + 0.12),
        bornes_soc['PE']
    ]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos
    pt_sw = iso_project(*p_switch_pos)
    pt_so = iso_project(*p_socket_pos)
    msp.add_text("INTERRUPTOR 9/12 (BORNES L Y 1)", dxfattribs={"layer": "TEXTO", "height": 0.11, "insert": (pt_sw[0] - 2.3, pt_sw[1] + 0.12)})
    msp.add_text("ENCHUFE 10A (BORNES L, PE, N)", dxfattribs={"layer": "TEXTO", "height": 0.11, "insert": (pt_so[0] - 2.3, pt_so[1] + 0.05)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-04: PIEZA - CIRCUITO MIXTO LUZ Y ENCHUFE CON BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("FASE (#CA0F0E) a Interruptor y Enchufe  |  RETORNO (#E67E22) a Lámpara  |  NEUTRO (#FFFF99) y PE (#92C21D) a Lámpara y Enchufe",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d04_pieza_luz_enchufe.dxf")
