#!/usr/bin/env python3
"""
generar_d03_enchufe.py
----------------------
Genera el plano isométrico DXF del Nivel 3 y 10: Living / Lavadero · Enchufe Hembra (10A / 16A).
Con bornes visibles de la placa (L para Fase, PE para Tierra de protección, N para Neutro)
y cableado exacto punto a punto con flechas de alimentación.

Colores TrueColor:
- Fase:   #CA0F0E (202, 15, 14)
- Neutro: #FFFF99 (255, 255, 153)
- Tierra: #92C21D (146, 194, 29)
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_socket_device,
    add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d03_enchufe_fuerza.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría Arquitectónica
    lx, ly, hz = 4.0, 4.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. Posición Enchufe y Bornes Visibles
    p_socket_pos = (2.8, 0.0, 0.30)
    bornes_soc = draw_socket_device(msp, p_socket_pos, plane='XZ')

    # 3. Canalización Conduit de referencia
    p_cielo = (p_socket_pos[0], 0.0, hz)
    p_acometida = (0.0, 0.0, hz)
    add_iso_line(msp, p_acometida, p_cielo, "CANALIZACION")
    add_iso_line(msp, p_cielo, p_socket_pos, "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO DIRECTA A LOS BORNES DEL ENCHUFE
    # A) FASE (#CA0F0E): Directo al Borne L
    wire_fase = [
        (0.0, 0.0, hz + 0.04),
        (bornes_soc['L'][0], 0.0, hz + 0.04),
        (bornes_soc['L'][0], 0.0, bornes_soc['L'][2] + 0.15),
        bornes_soc['L']
    ]
    draw_wire_path(msp, wire_fase, "COND_FASE", arrow=True)

    # B) TIERRA PE (#92C21D): Directo al Borne PE central
    wire_tierra = [
        (0.0, 0.0, hz),
        (bornes_soc['PE'][0], 0.0, hz),
        (bornes_soc['PE'][0], 0.0, bornes_soc['PE'][2] + 0.15),
        bornes_soc['PE']
    ]
    draw_wire_path(msp, wire_tierra, "COND_TIERRA", arrow=True)

    # C) NEUTRO (#FFFF99): Directo al Borne N
    wire_neutro = [
        (0.0, 0.0, hz - 0.04),
        (bornes_soc['N'][0], 0.0, hz - 0.04),
        (bornes_soc['N'][0], 0.0, bornes_soc['N'][2] + 0.15),
        bornes_soc['N']
    ]
    draw_wire_path(msp, wire_neutro, "COND_NEUTRO", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_s_iso = iso_project(*p_socket_pos)
    msp.add_text("ENCHUFE HEMBRA DOBLE 10A/16A + TIERRA", dxfattribs={"layer": "TEXTO", "height": 0.13, "insert": (pt_s_iso[0] + 0.35, pt_s_iso[1] + 0.15)})
    msp.add_text("Bornes: L (Fase), PE (Tierra central), N (Neutro)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_s_iso[0] + 0.35, pt_s_iso[1] + 0.02)})
    msp.add_text("h = 0.30 m s.n.p.t. (Cota baja norma)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_s_iso[0] + 0.35, pt_s_iso[1] - 0.10)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-03: LIVING / LAVADERO - TOMA DE ENCHUFE CON BORNES L, PE, N", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("ROJO: FASE (#CA0F0E) -> Borne L  |  VERDE: TIERRA (#92C21D) -> Borne PE  |  AMARILLO: NEUTRO (#FFFF99) -> Borne N",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d03_enchufe_fuerza.dxf")
