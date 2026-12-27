"""Escribe con ezdxf el DXF de un proyecto terminado y lo junta con su PDF en un ZIP.

Corre dentro del navegador, con Pyodide: lo llama laminas-motor.js. Los trazos vienen de laminas.js en milímetros de papel,
con Y hacia abajo. Cada lámina queda como una presentación A1 lista para trazar en 1:1. Su dibujo va en el espacio modelo y
se ve por una ventana bloqueada; el marco, el rótulo y las tablas van en el papel. Un plano a escala 1:N queda en el modelo
en milímetros reales, y su ventana lo muestra a esa escala.
"""

import io
import json
import zipfile

import ezdxf
from ezdxf import zoom
from ezdxf.enums import TextEntityAlignment

ANCHO, ALTO = 841, 594
PASO = ANCHO + 159  # las láminas van en fila en el espacio modelo, cada 1.000 mm de papel
BLOQUEADA = 0x4000  # la escala de la ventana no cambia al hacer zoom adentro
LADO = {"i": TextEntityAlignment.LEFT, "c": TextEntityAlignment.CENTER, "d": TextEntityAlignment.RIGHT}
PORCAPA = 256


def limpio(nombre):
    return nombre.translate({ord(c): "-" for c in '<>/\\":;?*|=,`'})[:120]


class Lapiz:
    """Dibuja en un espacio o en un bloque. n es el denominador de la escala; x0, dónde parte la lámina en el modelo."""

    def __init__(self, doc, en, n=1, x0=0, alto=ALTO):
        self.doc, self.en, self.n, self.x0, self.alto = doc, en, n, x0, alto

    def p(self, x, y):
        return (round(self.x0 + x * self.n, 3), round((self.alto - y) * self.n, 3))

    def cota(self, a, t):
        x1, y1, x2, y2, lejos, texto, propio = t
        nombre = f"COTA_{self.n}"
        if nombre not in self.doc.dimstyles:
            self.doc.dimstyles.add(nombre, dxfattribs={
                "dimtxsty": "LAMINA", "dimtxt": 2.2, "dimasz": 2, "dimexe": 1.5, "dimexo": 1, "dimgap": 0.8, "dimscale": self.n,
                "dimtad": 1, "dimblk": "ARCHTICK", "dimlfac": 0.001, "dimdec": 2, "dimdsep": ord(","), "dimtih": 0, "dimtoh": 0,
                "dimlunit": 2, "dimzin": 0,
            })
        d = self.en.add_aligned_dim(self.p(x1, y1), self.p(x2, y2), distance=lejos * self.n, text=texto if propio else "<>", dimstyle=nombre, dxfattribs=a)
        d.render()

    def bloque(self, a, t):
        nombre, x, y, datos, trazos = t
        nombre = limpio(nombre) + (f"_1-{self.n}" if self.n > 1 else "")
        if nombre not in self.doc.blocks:
            b = self.doc.blocks.new(nombre)
            Lapiz(self.doc, b, self.n, alto=0).dibujar(trazos)
            for i, k in enumerate(datos):
                b.add_attdef(k, (0, -3 * self.n * i), dxfattribs={"height": 2 * self.n, "layer": "DATOS", "flags": 1})  # 1 = invisible
        self.en.add_blockref(nombre, self.p(x, y), dxfattribs=a).add_auto_attribs({k: str(v) for k, v in datos.items()})

    def dibujar(self, trazos):
        n, en, p = self.n, self.en, self.p
        for tipo, capa, *t in trazos:
            a = {"layer": capa}
            if n != 1:
                a["ltscale"] = n
            if tipo == "linea":
                en.add_line(p(t[0], t[1]), p(t[2], t[3]), dxfattribs=a)
            elif tipo == "camino":
                puntos, cerrado = t
                en.add_lwpolyline([p(*q) for q in puntos], close=cerrado, dxfattribs=a)
            elif tipo == "elipse":
                x, y, rx, ry = t
                if abs(rx - ry) < 1e-3:
                    en.add_circle(p(x, y), rx * n, dxfattribs=a)
                elif rx > ry:
                    en.add_ellipse(p(x, y), (rx * n, 0), ry / rx, dxfattribs=a)
                else:
                    en.add_ellipse(p(x, y), (0, ry * n), rx / ry, dxfattribs=a)
            elif tipo == "disco":
                en.add_hatch(color=PORCAPA, dxfattribs=a).paths.add_edge_path().add_arc(p(t[0], t[1]), t[2] * n, 0, 360)
            elif tipo == "lleno":
                en.add_hatch(color=PORCAPA, dxfattribs=a).paths.add_polyline_path([p(*q) for q in t[0]], is_closed=True)
            elif tipo == "curva":  # con cuatro puntos y grado 3, la spline es la misma curva de Bézier
                en.add_spline(dxfattribs=a).set_open_uniform([(*p(*q), 0) for q in t], 3)
            elif tipo == "texto":
                texto, x, y, alto, lado, ancho = t
                a.update(style="LAMINA", width=ancho)
                en.add_text(texto, height=alto * n, dxfattribs=a).set_placement(p(x, y), align=LADO[lado])
            elif tipo == "cota":
                self.cota(a, t)
            elif tipo == "bloque":
                self.bloque(a, t)
            else:
                raise ValueError(f"No conozco el trazo {tipo}")


def documento(datos):
    d = json.loads(datos)
    doc = ezdxf.new("R2010", units=4)  # la 2010 la abren AutoCAD y casi todos los demás. 4 = milímetros
    doc.header["$LWDISPLAY"] = 1
    doc.header["$MEASUREMENT"] = 1
    doc.header["$PSLTSCALE"] = 0
    for clave, valor in d["ficha"].items():
        doc.header.custom_vars.append(clave, valor)
    doc.styles.add("LAMINA", font="arial.ttf")
    for nombre, trama in d["tramas"].items():
        doc.linetypes.add(nombre, [sum(trama), *(v if i % 2 == 0 else -v for i, v in enumerate(trama))])
    for nombre, (color, grosor, *trama) in d["capas"].items():
        capa = doc.layers.add(nombre, lineweight=round(grosor * 100))
        if color == "#000000":
            capa.color = 7  # blanco sobre el fondo oscuro del modelo y negro en el papel
        else:
            capa.rgb = tuple(int(color[i : i + 2], 16) for i in (1, 3, 5))
        if trama:
            capa.dxf.linetype = trama[0]
    doc.layers.add("VENTANAS").dxf.plot = 0
    doc.layers.add("DATOS").dxf.plot = 0

    modelo, x0, alto = doc.modelspace(), 0, ALTO
    for i, hoja in enumerate(d["laminas"]):
        papel = doc.layouts.new(limpio(f"{i + 1:02d} {hoja['nombre']}"))
        papel.page_setup(size=(ANCHO, ALTO), margins=(0, 0, 0, 0), units="mm", scale=(1, 1), device="DWG To PDF.pc3")
        papel.dxf.paper_size = "ISO_full_bleed_A1_(841.00_x_594.00_MM)"
        papel.dxf.layout_flags = 0  # los trazos y ejes se miden en el modelo
        if hoja["modelo"]:
            n = hoja["escala"]
            Lapiz(doc, modelo, n, x0).dibujar(hoja["modelo"])
            x, y, w, h = hoja["ventana"]
            cx, cy = x + w / 2, ALTO - (y + h / 2)
            v = papel.add_viewport((cx, cy), (w, h), (x0 + cx * n, cy * n), h * n, dxfattribs={"layer": "VENTANAS"})
            v.dxf.flags |= BLOQUEADA
            x0 += PASO * n
            alto = max(alto, ALTO * n)
        Lapiz(doc, papel).dibujar(hoja["papel"])
    doc.layouts.delete("Layout1")
    zoom.window(modelo, (0, 0), (max(x0, ANCHO), alto))

    errores = doc.audit().errors
    if errores:
        raise ValueError(f"El DXF quedó con {len(errores)} errores: {errores[0].message}")
    return doc


def armar(datos, pdf, archivo, planilla=None):
    dxf = io.StringIO()
    documento(datos).write(dxf)
    salida = io.BytesIO()
    with zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(f"{archivo}.dxf", dxf.getvalue().encode("utf-8"))
        z.writestr(f"{archivo}.pdf", bytes(pdf))
        if planilla is not None:
            z.writestr(f"{archivo}.xlsx", bytes(planilla))
    return salida.getvalue()
