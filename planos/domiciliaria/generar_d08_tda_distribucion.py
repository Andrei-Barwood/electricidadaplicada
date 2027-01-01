#!/usr/bin/env python3
"""
generar_d08_tda_distribucion.py
-------------------------------
Genera el plano isométrico DXF del Nivel 63, 64 y 72: Tablero General TDA y Circuitos de Distribución.
Con visualización exhaustiva de componentes en riel DIN y bornes:
- Disyuntor General 2P: Bornes L_in, N_in (Acometida), L_out, N_out
- Interruptor Diferencial 2P: Bornes de entrada y salida
- Disyuntores de Circuito 1P: C1 (Alumbrado 10A) y C2 (Enchufes 16A)
- Barra de Neutro aislada (Peineta de bornes N)
- Barra de Tierra de Protección PE (Barra equipotencial con electrodo a tierra)
- Conexión exacta punto a punto de acometida y salidas a techo.
"""

import sys
import os
import ezdxf

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engine_isometrico import (
    setup_dxf_layers, draw_room_corner, draw_tda_panel,
    add_iso_line, draw_wire_path, iso_project
)

def generar_dxf(output_path="domiciliaria/d08_tda_distribucion.dxf"):
    doc = ezdxf.new("R2010")
    msp = doc.modelspace()
    setup_dxf_layers(doc)

    # 1. Geometría Arquitectónica
    lx, ly, hz = 4.0, 4.0, 2.6
    draw_room_corner(msp, lx, ly, hz)

    # 2. TDA Detallado con Aparatos y Bornes Visibles
    p_tda_pos = (0.0, 2.0, 1.10)
    bornes_tda = draw_tda_panel(msp, p_tda_pos, width=0.75, height=0.90)

    # 3. Canalización Conduit de salida hacia el cielo falso
    p_cielo_c1 = (0.0, 1.85, hz)
    p_cielo_c2 = (0.0, 2.15, hz)
    z_top_tda = p_tda_pos[2] + 0.90

    add_iso_line(msp, (0.0, 1.85, z_top_tda), p_cielo_c1, "CANALIZACION")
    add_iso_line(msp, (0.0, 2.15, z_top_tda), p_cielo_c2, "CANALIZACION")
    add_iso_line(msp, p_cielo_c1, (2.2, 1.85, hz), "CANALIZACION")
    add_iso_line(msp, p_cielo_c2, (2.2, 2.15, hz), "CANALIZACION")

    # 4. CONEXIÓN FÍSICA PUNTO A PUNTO A BORNES
    # A) ACOMETIDA DESDE EL SUELO (Medidor exterior)
    # Fase Acometida -> Directo a Borne L_GEN_IN
    wire_in_fase = [
        (0.0, bornes_tda['L_GEN_IN'][1] - 0.05, 0.0),
        (0.0, bornes_tda['L_GEN_IN'][1] - 0.05, bornes_tda['L_GEN_IN'][2] + 0.08),
        bornes_tda['L_GEN_IN']
    ]
    draw_wire_path(msp, wire_in_fase, "COND_FASE", arrow=True)

    # Neutro Acometida -> Directo a Borne N_GEN_IN
    wire_in_neu = [
        (0.0, bornes_tda['N_GEN_IN'][1] + 0.05, 0.0),
        (0.0, bornes_tda['N_GEN_IN'][1] + 0.05, bornes_tda['N_GEN_IN'][2] + 0.08),
        bornes_tda['N_GEN_IN']
    ]
    draw_wire_path(msp, wire_in_neu, "COND_NEUTRO", arrow=True)

    # Tierra PE (Desde electrodo de tierra / jabalina en suelo) -> Borne PE_IN de la barra
    wire_pe_in = [
        (0.0, bornes_tda['PE_IN'][1], 0.0),
        (0.0, bornes_tda['PE_IN'][1], bornes_tda['PE_IN'][2] - 0.08),
        bornes_tda['PE_IN']
    ]
    draw_wire_path(msp, wire_pe_in, "COND_TIERRA", arrow=True)

    # B) CIRCUITO 1: ALUMBRADO (10A) -> SALIDA A TECHO
    # Fase desde Borne C1_FASE
    wire_c1_f = [
        bornes_tda['C1_FASE'],
        (0.0, bornes_tda['C1_FASE'][1], z_top_tda),
        (0.0, 1.85 - 0.03, hz - 0.03),
        (2.2, 1.85 - 0.03, hz - 0.03)
    ]
    draw_wire_path(msp, wire_c1_f, "COND_FASE", arrow=True)

    # Neutro desde Borne C1_NEUTRO de la Barra N
    wire_c1_n = [
        bornes_tda['C1_NEUTRO'],
        (0.0, bornes_tda['C1_NEUTRO'][1], z_top_tda),
        (0.0, 1.85, hz),
        (2.2, 1.85, hz)
    ]
    draw_wire_path(msp, wire_c1_n, "COND_NEUTRO", arrow=True)

    # Tierra desde Borne C1_TIERRA de la Barra PE
    wire_c1_t = [
        bornes_tda['C1_TIERRA'],
        (0.0, bornes_tda['C1_TIERRA'][1], z_top_tda),  # en 2,06 tocaría la fase de C2
        (0.0, 1.85 + 0.03, hz + 0.03),
        (2.2, 1.85 + 0.03, hz + 0.03)
    ]
    draw_wire_path(msp, wire_c1_t, "COND_TIERRA", arrow=True)

    # C) CIRCUITO 2: ENCHUFES (16A) -> SALIDA A TECHO
    # Fase desde Borne C2_FASE
    wire_c2_f = [
        bornes_tda['C2_FASE'],
        (0.0, bornes_tda['C2_FASE'][1], z_top_tda),
        (0.0, 2.15 - 0.03, hz - 0.03),
        (2.2, 2.15 - 0.03, hz - 0.03)
    ]
    draw_wire_path(msp, wire_c2_f, "COND_FASE", arrow=True)

    # Neutro desde Borne C2_NEUTRO de la Barra N
    wire_c2_n = [
        bornes_tda['C2_NEUTRO'],
        (0.0, bornes_tda['C2_NEUTRO'][1], z_top_tda),
        (0.0, 2.15, hz),
        (2.2, 2.15, hz)
    ]
    draw_wire_path(msp, wire_c2_n, "COND_NEUTRO", arrow=True)

    # Tierra desde Borne C2_TIERRA de la Barra PE
    wire_c2_t = [
        bornes_tda['C2_TIERRA'],
        (0.0, bornes_tda['C2_TIERRA'][1], z_top_tda),
        (0.0, 2.15 + 0.03, hz + 0.03),
        (2.2, 2.15 + 0.03, hz + 0.03)
    ]
    draw_wire_path(msp, wire_c2_t, "COND_TIERRA", arrow=True)

    # 5. Textos y Rótulos Técnicos
    pt_tda_iso = iso_project(0.0, 2.0, 1.55)
    msp.add_text("TDA (TABLERO GENERAL DE DISTRIBUCION)", dxfattribs={"layer": "TEXTO", "height": 0.14, "insert": (pt_tda_iso[0] - 2.6, pt_tda_iso[1] + 0.35)})
    msp.add_text("Disyuntor General 25A + Diferencial 25A/30mA", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_tda_iso[0] - 2.6, pt_tda_iso[1] + 0.20)})
    msp.add_text("C1: Alumbrado 10A (Fase + N + PE)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_tda_iso[0] - 2.6, pt_tda_iso[1] + 0.05)})
    msp.add_text("C2: Enchufes 16A (Fase + N + PE)", dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_tda_iso[0] - 2.6, pt_tda_iso[1] - 0.10)})

    pt_title = iso_project(0.0, ly, 0.0)
    msp.add_text("PLANO D-08: TABLERO GENERAL TDA CON RIEL DIN Y BORNES VISIBLES", dxfattribs={"layer": "TEXTO", "height": 0.18, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.6)})
    msp.add_text("BORNES ROTULADOS: General (L_in, N_in), Diferencial, C1 (10A), C2 (16A), Barra N y Barra PE equipotencial",
                 dxfattribs={"layer": "TEXTO", "height": 0.09, "insert": (pt_title[0] - 1.5, pt_title[1] - 0.85)})

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    doc.saveas(output_path)
    print(f"Generado con éxito: {output_path}")

if __name__ == "__main__":
    generar_dxf("/Users/andreibarwood/Documents/CFT/electricidad_aplicada/planos/domiciliaria/d08_tda_distribucion.dxf")
