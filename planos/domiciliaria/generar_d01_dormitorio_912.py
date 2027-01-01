#!/usr/bin/env python3
"""
generar_d01_dormitorio_912.py
-----------------------------
Genera el plano isométrico DXF del Nivel 1: Dormitorio · Interruptor 9/12.
Con visualización explícita de BORNES (L, 1 en interruptor; L, N, PE en lámpara)
y conexión física punto a punto de cada conductor con flechas de flujo.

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

def generar_dxf(output_path="domiciliaria/d01_dormitorio_912.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría Arquitectónica
    lx, ly, hz = 4.0, 4.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Posiciones y Componentes con Bornes Visibles
    p_lamp_pos = (lx / 2.0, ly / 2.0, hz)      # (2.0, 2.0, 2.6) Centro de luz en techo
    p_switch_pos = (0.0, 2.8, 1.20)            # Interruptor 9/12 en pared izquierda

    bornes_lamp = draw_lamp_fixture(msp, p_lamp_pos, radius=0.22)
    bornes_sw = draw_switch_912_device(msp, p_switch_pos, plane='YZ')

    # 3. Canalización Conduit de Referencia
    p_cielo_switch = (0.0, p_switch_pos[1], hz)
    p_codo_techo = (0.0, p_lamp_pos[1], hz)
    p_acometida = (p_lamp_pos[0], 0.0, hz)

    add_iso_line(msp, p_switch_pos, p_cielo_switch, "CANALIZACION")
    add_iso_line(msp, p_cielo_switch, p_codo_techo, "CANALIZACION")
    add_iso_line(msp, p_codo_techo, p_lamp_pos, "CANALIZACION")
    add_iso_line(msp, p_acometida, p_lamp_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES CON FLECHAS DE FLUJO
    # --------------------------------------------------------------------------
    # Cada conductor corre a su propia altura por el cielo: si dos van por la misma línea, uno tapa al otro y parecen unidos
    h_fase, h_ret = hz - 0.04, hz + 0.04

    # A) FASE (#CA0F0E): Desde Acometida -> Techo -> Baja directo al Borne 'L' del Interruptor
    wire_fase = [
        (p_lamp_pos[0] - 0.05, 0.0, h_fase),
        (p_lamp_pos[0] - 0.05, p_lamp_pos[1] - 0.05, h_fase),
        (0.0, p_lamp_pos[1] - 0.05, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, h_fase),
        (0.0, bornes_sw['L'][1] - 0.03, bornes_sw['L'][2]),
        bornes_sw['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) RETORNO (#E67E22): Sale del Borne '1' del Interruptor -> Sube al techo -> Conecta al Borne 'L' de la Lámpara
    wire_retorno = [
        bornes_sw['1'],
        (0.0, bornes_sw['1'][1] + 0.03, bornes_sw['1'][2]),
        (0.0, bornes_sw['1'][1] + 0.03, h_ret),
        (0.0, p_lamp_pos[1] + 0.05, h_ret),
        (bornes_lamp['L'][0], p_lamp_pos[1] + 0.05, h_ret),
        bornes_lamp['L']
    ]
    draw_wire_path(msp, wire_retorno, "COND_RETORNO", arrow=True)

    # C) NEUTRO (#FFFF99): Desde acometida directo al Borne 'N' de la Lámpara
    wire_neutro = [
        (bornes_lamp['N'][0], 0.0, hz),
        (bornes_lamp['N'][0], bornes_lamp['N'][1] - 0.15, hz),
        bornes_lamp['N']
    ]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    # D) TIERRA PE (#92C21D): Desde acometida directo al Borne 'PE' del chasis de la lámpara
    wire_tierra = [
        (bornes_lamp['PE'][0] + 0.16, 0.0, hz),
        (bornes_lamp['PE'][0] + 0.16, bornes_lamp['PE'][1], hz),
        bornes_lamp['PE']
    ]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_lamp_iso = iso_project(*p_lamp_pos)
    msp.add_text("CENTRO DE LUZ (PORTALAMPARAS)", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_lamp_iso[0] + 0.40, pt_lamp_iso[1] + 0.25)})
    msp.add_text("Bornes: L (Retorno central), N (Rosca), PE (Chasis)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_lamp_iso[0] + 0.40, pt_lamp_iso[1] + 0.12)})
    msp.add_line((pt_lamp_iso[0] + 0.38, pt_lamp_iso[1] + 0.23), (pt_lamp_iso[0] + 0.15, pt_lamp_iso[1] + 0.08), dxfattribs={"layer": "TEXTO"})

    pt_sw_iso = iso_project(*p_switch_pos)
    msp.add_text("INTERRUPTOR 9/12 (1 EFECTO)", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_sw_iso[0] - 2.2, pt_sw_iso[1] + 0.20)})
    msp.add_text("Borne L: Fase | Borne 1: Retorno", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_sw_iso[0] - 2.2, pt_sw_iso[1] + 0.07)})
    msp.add_text("h = 1.20 m s.n.p.t.", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_sw_iso[0] - 2.2, pt_sw_iso[1] - 0.06)})
    msp.add_line((pt_sw_iso[0] - 0.40, pt_sw_iso[1] + 0.15), (pt_sw_iso[0] - 0.10, pt_sw_iso[1] + 0.05), dxfattribs={"layer": "TEXTO"})

    # Cuadro de Leyenda
    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-01: DORMITORIO - CIRCUITO 9/12 CON BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("FASE (L): #CA0F0E -> Borne L  |  RETORNO: #E67E22 Borne 1 -> Lámpara  |  NEUTRO: #FFFF99 -> Borne N  |  TIERRA: #92C21D -> Borne PE",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d01_dormitorio_912.dxf")
