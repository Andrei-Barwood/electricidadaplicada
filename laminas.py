"""Escribe con ezdxf el DXF de un proyecto terminado y lo junta con su PDF en un ZIP.

Corre dentro del navegador, con Pyodide: lo llama laminas-motor.js. Los trazos vienen de laminas.js en milímetros de papel,
con Y hacia abajo. Cada lámina queda como una presentación A1 lista para trazar en 1:1. Su dibujo va en el espacio modelo y
se ve por una ventana bloqueada; el marco, el rótulo y las tablas van en el papel.
"""

import io
import json
import zipfile

import ezdxf
from ezdxf import zoom
from ezdxf.enums import TextEntityAlignment

ANCHO, ALTO = 841, 594
PASO = ANCHO + 159  # las láminas van en fila en el espacio modelo, cada 1.000 mm
BLOQUEADA = 0x4000  # la escala de la ventana no cambia al hacer zoom adentro
LADO = {"i": TextEntityAlignment.LEFT, "c": TextEntityAlignment.CENTER, "d": TextEntityAlignment.RIGHT}


def dibujar(en, trazos, x0=0):
    def p(x, y):
        return (x0 + x, ALTO - y)

    for tipo, capa, *t in trazos:
        a = {"layer": capa}
        if tipo == "linea":
            en.add_line(p(t[0], t[1]), p(t[2], t[3]), dxfattribs=a)
        elif tipo == "camino":
            puntos, cerrado = t
            en.add_lwpolyline([p(*q) for q in puntos], close=cerrado, dxfattribs=a)
        elif tipo == "elipse":
            x, y, rx, ry = t
            if abs(rx - ry) < 1e-3:
                en.add_circle(p(x, y), rx, dxfattribs=a)
            elif rx > ry:
                en.add_ellipse(p(x, y), (rx, 0), ry / rx, dxfattribs=a)
            else:
                en.add_ellipse(p(x, y), (0, ry), rx / ry, dxfattribs=a)
        elif tipo == "curva":  # con cuatro puntos y grado 3, la spline es la misma curva de Bézier
            en.add_spline(dxfattribs=a).set_open_uniform([(*p(*q), 0) for q in t], 3)
        elif tipo == "texto":
            texto, x, y, alto, lado, ancho = t
            a.update(style="LAMINA", width=ancho)
            en.add_text(texto, height=alto, dxfattribs=a).set_placement(p(x, y), align=LADO[lado])
        else:
            raise ValueError(f"No conozco el trazo {tipo}")


def documento(datos):
    d = json.loads(datos)
    doc = ezdxf.new("R2018", units=4)  # 4 = milímetros
    doc.header["$LWDISPLAY"] = 1
    doc.header["$MEASUREMENT"] = 1
    for clave, valor in d["ficha"].items():
        doc.header.custom_vars.append(clave, valor)
    doc.styles.add("LAMINA", font="arial.ttf")
    for nombre, (color, grosor) in d["capas"].items():
        capa = doc.layers.add(nombre, lineweight=round(grosor * 100))
        if color == "#000000":
            capa.color = 7  # blanco sobre el fondo oscuro del modelo y negro en el papel
        else:
            capa.rgb = tuple(int(color[i : i + 2], 16) for i in (1, 3, 5))
    doc.layers.add("VENTANAS").dxf.plot = 0

    modelo = doc.modelspace()
    for i, hoja in enumerate(d["laminas"]):
        papel = doc.layouts.new(f"{i + 1:02d} {hoja['nombre']}".translate({ord(c): "-" for c in '<>/\\":;?*|=,`'})[:120])
        papel.page_setup(size=(ANCHO, ALTO), margins=(0, 0, 0, 0), units="mm", scale=(1, 1), device="DWG To PDF.pc3")
        papel.dxf.paper_size = "ISO_full_bleed_A1_(841.00_x_594.00_MM)"
        if hoja["modelo"]:
            dibujar(modelo, hoja["modelo"], i * PASO)
            x, y, w, h = d["ventana"]
            cx, cy = x + w / 2, ALTO - (y + h / 2)
            v = papel.add_viewport((cx, cy), (w, h), (i * PASO + cx, cy), h, dxfattribs={"layer": "VENTANAS"})
            v.dxf.flags |= BLOQUEADA
        dibujar(papel, hoja["papel"])
    doc.layouts.delete("Layout1")
    zoom.window(modelo, (0, 0), (len(d["laminas"]) * PASO, ALTO))

    errores = doc.audit().errors
    if errores:
        raise ValueError(f"El DXF quedó con {len(errores)} errores: {errores[0].message}")
    return doc


def armar(datos, pdf, archivo):
    dxf = io.StringIO()
    documento(datos).write(dxf)
    salida = io.BytesIO()
    with zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(f"{archivo}.dxf", dxf.getvalue().encode("utf-8"))
        z.writestr(f"{archivo}.pdf", bytes(pdf))
    return salida.getvalue()
