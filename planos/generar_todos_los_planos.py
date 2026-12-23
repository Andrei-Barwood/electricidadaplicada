#!/usr/bin/env python3
"""
generar_todos_los_planos.py
---------------------------
Script orquestador maestro para generar de una sola vez la colección completa de
planos isométricos DXF (Domiciliaria + Industrial) con ezdxf y colores exactos.
"""

import os
import subprocess
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DOM_DIR = os.path.join(BASE_DIR, "domiciliaria")
IND_DIR = os.path.join(BASE_DIR, "industrial")
PYTHON_EXE = sys.executable

def ejecutar_script(script_path):
    print(f"▶ Ejecutando: {os.path.basename(script_path)}...")
    res = subprocess.run([PYTHON_EXE, script_path], capture_output=True, text=True)
    if res.returncode == 0:
        print(f"  ✓ {res.stdout.strip()}")
    else:
        print(f"  ✗ Error: {res.stderr.strip()}")

def main():
    print("=" * 60)
    print("GENERADOR MAESTRO DE PLANOS ISOMÉTRICOS DXF")
    print("CFT Electricidad Aplicada - Laboratorio")
    print("=" * 60)

    print("\n[1/2] GENERANDO SECCIÓN DOMICILIARIA...")
    for f in sorted(os.listdir(DOM_DIR)):
        if f.startswith("generar_") and f.endswith(".py"):
            ejecutar_script(os.path.join(DOM_DIR, f))

    print("\n[2/2] GENERANDO SECCIÓN INDUSTRIAL...")
    for f in sorted(os.listdir(IND_DIR)):
        if f.startswith("generar_") and f.endswith(".py"):
            ejecutar_script(os.path.join(IND_DIR, f))

    print("\n" + "=" * 60)
    print("¡PROCESO COMPLETADO EXITOSAMENTE!")
    print(f"Directorio de planos: {BASE_DIR}")
    print("=" * 60)

if __name__ == "__main__":
    main()
