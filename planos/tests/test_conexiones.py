"""Revisa el cableado de los 13 planos isométricos sin abrir AutoCAD. Cada plano se genera en una carpeta temporal, se anotan sus bornes
y conductores, y se arman las redes según la geometría: dos hilos se unen si comparten un borne o si la punta de uno cae sobre el otro; los
que solo se cruzan, no. Después se hace funcionar: pulsadores, retención, enclavamientos, estrella y triángulo.
Uso: python3 planos/tests/test_conexiones.py (necesita ezdxf)"""
import contextlib, glob, importlib.util, io, os, sys, tempfile

sys.dont_write_bytecode = True
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE)


class Plano:
    def __init__(self, archivo):
        self.nombre, self.bornes, self.hilos, cuenta = os.path.basename(archivo)[8:-3], {}, [], {}
        spec = importlib.util.spec_from_file_location("g_" + self.nombre, archivo)
        g = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(g)
        for k in [k for k in dir(g) if k.startswith("draw_") and k != "draw_wire_path"]:
            setattr(g, k, self.anota(getattr(g, k), k, cuenta))
        traza = g.draw_wire_path
        g.draw_wire_path = lambda msp, puntos, capa, *a, **q: (self.hilos.append((list(puntos), capa)), traza(msp, puntos, capa, *a, **q))[1]
        with tempfile.TemporaryDirectory() as d, contextlib.redirect_stdout(io.StringIO()):
            g.generar_dxf(os.path.join(d, "x", "plano.dxf"))
        self.padre = list(range(len(self.hilos)))
        puntas = [(i, p) for i, (h, _) in enumerate(self.hilos) for p in (h[0], h[-1])]
        for i, p in puntas:
            for j, (h, _) in enumerate(self.hilos):
                if i != j and sobre(p, h):
                    self.une(i, j)
        self.en = {}
        for b, p in self.bornes.items():
            l = [i for i, (h, _) in enumerate(self.hilos) if sobre(p, h)]
            for i in l[1:]:
                self.une(l[0], i)
            self.en[b] = l

    def anota(self, f, k, cuenta):
        def dibuja(*a, **q):
            r = f(*a, **q)
            if isinstance(r, dict):
                n = q.get("tag") or k[5:].replace("_detailed", "").replace("_device", "")
                n = n.split("-")[0]
                cuenta[n] = cuenta.get(n, 0) + 1
                n = n if cuenta[n] == 1 else f"{n}{cuenta[n]}"
                self.bornes.update({f"{n}.{b}": p for b, p in r.items() if b != "center" and isinstance(p, tuple) and len(p) == 3})
            return r
        return dibuja

    def raiz(self, i):
        while self.padre[i] != i:
            i = self.padre[i]
        return i

    def une(self, i, j):
        self.padre[self.raiz(i)] = self.raiz(j)

    def red(self, b, cerrados=()):
        """Red del borne, con los contactos cerrados que se indiquen: [(borne, borne)]"""
        grupos = {x: (self.raiz(l[0]) if l else x) for x, l in self.en.items()}
        for x, y in cerrados:
            a, z = grupos[x], grupos[y]
            grupos = {k: (z if v == a else v) for k, v in grupos.items()}
        return grupos[b]

    def junta(self, *bornes, con=()):
        return len({self.red(b, con) for b in bornes}) == 1


def sobre(p, hilo):
    """¿Está el punto sobre el recorrido del hilo?"""
    for a, b in zip(hilo, hilo[1:]):
        d = [y - x for x, y in zip(a, b)]
        largo = sum(c * c for c in d)
        t = max(0, min(1, sum((q - x) * c for q, x, c in zip(p, a, d)) / largo)) if largo else 0
        if sum((x + t * c - q) ** 2 for x, c, q in zip(a, d, p)) < 1e-8:
            return True
    return False


def encima(h, k):
    """Largo en que un tramo de h corre exactamente sobre un tramo de k"""
    m = 0
    for a, b in zip(h, h[1:]):
        d = [y - x for x, y in zip(a, b)]
        largo = sum(c * c for c in d) ** 0.5
        for tramo in zip(k, k[1:]) if largo > 1e-9 else ():
            t = []
            for q in tramo:
                v = [y - x for x, y in zip(a, q)]
                s = sum(x * y for x, y in zip(v, d)) / largo
                if sum((x - s * y / largo) ** 2 for x, y in zip(v, d)) < 1e-8:
                    t.append(s)
            if len(t) == 2:
                m = max(m, min(largo, max(t)) - max(0, min(t)))
    return m


def pide(v, que):
    assert v, que


P = {p.nombre[:3]: p for p in map(Plano, sorted(glob.glob(f"{BASE}/domiciliaria/generar_*.py") + glob.glob(f"{BASE}/industrial/generar_*.py")))}
pide(len(P) == 13, f"son {len(P)} planos")
for p in P.values():
    # Un hilo que pasa por encima de un borne se lee como conectado a él: solo puede hacerlo si ese borne es un quiebre suyo
    for b, l in p.en.items():
        for i in l:
            pide(any(sum((x - y) ** 2 for x, y in zip(p.bornes[b], q)) < 1e-8 for q in p.hilos[i][0]), f"{p.nombre}: un conductor pasa por encima de {b}")
    # Dos conductores de redes distintas no van uno encima del otro, ni uno dobla justo sobre el otro: en el papel se leen unidos
    for i, (h, _) in enumerate(p.hilos):
        for j, (k, _) in enumerate(p.hilos):
            if p.raiz(i) != p.raiz(j):
                pide(encima(h, k) < 0.02 and not any(sobre(q, k) for q in h), f"{p.nombre}: se confunden los conductores {i + 1} ({p.hilos[i][1]}) y {j + 1} ({p.hilos[j][1]})")
    # Las llegadas de fase, neutro y tierra no se tocan con los contactos abiertos
    de = {}
    for i, (h, capa) in enumerate(p.hilos):
        if not any(sobre(h[0], k) for j, (k, _) in enumerate(p.hilos) if j != i) and not any(sobre(x, h[:1] * 2) for x in p.bornes.values()):
            de.setdefault(p.raiz(i), set()).add(capa)
    for capas in de.values():
        pide(len(capas) < 2, f"{p.nombre}: quedaron unidas las llegadas {capas}")

# ---------- Domiciliarios: la fase pasa por el mando, y el neutro y la tierra llegan directo ----------
SW = lambda n, s: (f"{n}.L", f"{n}.{s}")
for k, luz, mando in (("d01", "lamp_fixture", "switch_912"), ("d02", "lamp_fixture", "switch_912"), ("d04", "lamp_fixture", "switch_912")):
    p = P[k]
    pide(not p.junta(f"{mando}.L", f"{luz}.L") and p.junta(f"{mando}.L", f"{luz}.L", con=[SW(mando, "1")]), f"{k}: la luz no responde al mando")
pide(P["d02"].junta("lamp_fixture.L", "lamp_fixture2.L") and P["d02"].junta("lamp_fixture.N", "lamp_fixture2.N"), "d02: las luces no quedan en paralelo")
pide(P["d04"].junta("switch_912.L", "socket.L") and P["d04"].junta("lamp_fixture.N", "socket.N") and P["d04"].junta("lamp_fixture.PE", "socket.PE"), "d04: el enchufe")
pide(all(P["d05"].junta("switch_915.L", f"lamp_fixture{n}.L", con=[SW("switch_915", t)]) != (t != b) for t in "12" for b, n in (("1", ""), ("2", "2"))), "d05: cada tecla prende su luz")
for a in "12":
    for b in "12":
        pide(P["d06"].junta("switch_924.L", "lamp_fixture.L", con=[SW("switch_924", a), SW("switch_9242", b)]) == (a == b), "d06: la escalera")
        for cruce in ((("1", "3"), ("2", "4")), (("1", "4"), ("2", "3"))):
            on = P["d07"].junta("switch_924.L", "lamp_fixture.L", con=[SW("switch_924", a), SW("switch_9242", b), *((f"switch_cruce.{x}", f"switch_cruce.{y}") for x, y in cruce)])
            pide(on == ((a == b) == (cruce[0][1] == "3")), "d07: cruce de tres accesos")

# ---------- Industriales: se hacen funcionar ----------
NC, NO = [("F1.95", "F1.96")], lambda k: [(f"{k}.13", f"{k}.14")]
BOT, NCK = "pushbutton_station", lambda k: [(f"{k}.21", f"{k}.22")]


def mando(p, marchas, bobinas, pulsa=None, parada=False, termico=True, antes=()):
    """Contactores que quedan adentro. marchas: {pulsador: (borne, borne)}"""
    k = set(antes)
    for _ in range(6):
        con = (NC if termico else []) + ([] if parada else [(f"{BOT}.11", f"{BOT}.12")]) + ([marchas[pulsa]] if pulsa else [])
        con += [c for b in bobinas for c in (NO(b) if b in k else NCK(b))]
        k2 = {b for b in bobinas if p.junta(f"{b}.A1", p.fase, con=con) and not p.junta(f"{b}.A1", f"{b}.A2", con=con)}
        if k2 == k:
            return k
        k = k2
    return {"vibra"}


p = P["i01"]
p.fase, M = "F1.95", {"marcha": (f"{BOT}.13", f"{BOT}.14")}
pide(p.junta("F1.95", "Q1.2"), "i01: el mando no toma fase después del guardamotor")
pide(mando(p, M, ["KM1"]) == set(), "i01: parte solo")
pide(mando(p, M, ["KM1"], "marcha") == {"KM1"} and mando(p, M, ["KM1"], antes={"KM1"}) == {"KM1"}, "i01: no parte o no se retiene")
pide(mando(p, M, ["KM1"], parada=True, antes={"KM1"}) == set() == mando(p, M, ["KM1"], termico=False, antes={"KM1"}), "i01: la Parada o el térmico no lo sueltan")
pide(mando(p, M, ["KM1"], "marcha", parada=True) == set(), "i01: la Parada no manda sobre la Marcha")

p = P["i02"]
p.fase, M, K = "F1.95", {"fwd": (f"{BOT}.13", f"{BOT}.14"), "rev": (f"{BOT}.23", f"{BOT}.24")}, ["KM1", "KM2"]
pide(p.junta("F1.95", "KM1.1"), "i02: el mando no toma fase")
pide(mando(p, M, K) == set() and mando(p, M, K, "fwd") == {"KM1"} and mando(p, M, K, "rev") == {"KM2"}, "i02: cada Marcha cierra su contactor")
pide(mando(p, M, K, antes={"KM1"}) == {"KM1"} and mando(p, M, K, antes={"KM2"}) == {"KM2"}, "i02: no se retienen")
pide(mando(p, M, K, "rev", antes={"KM1"}) == {"KM1"} and mando(p, M, K, "fwd", antes={"KM2"}) == {"KM2"}, "i02: falta el enclavamiento 21-22")
pide(all(mando(p, M, K, x, parada=True, antes={k}) == set() for x in (None, "fwd", "rev") for k in K), "i02: la Parada no corta los dos sentidos")
pide([p.junta(f"KM2.{a}", f"KM1.{b}") for a, b in (("2", "6"), ("4", "4"), ("6", "2"))] == [True] * 3, "i02: KM2 no cruza dos fases")

p, pol = P["i03"], lambda k: [(f"{k}.{a}", f"{k}.{b}") for a, b in (("1", "2"), ("3", "4"), ("5", "6"))]
pide(all(p.junta(f"KM1.{n}", f"KM2.{n}") for n in "135"), "i03: KM2 no recibe red")
y, t = pol("KM1") + pol("KM3"), pol("KM1") + pol("KM2")
pide(p.junta("motor.W2", "motor.U2", "motor.V2", con=y) and not any(p.junta("motor.W2", f"motor.{b}", con=y) for b in ("U1", "V1", "W1")), "i03: con KM1 y KM3 no queda en estrella")
pide(all(p.junta(f"motor.{a}", f"motor.{b}", f"KM1.{n}", con=t) for a, b, n in (("U1", "W2", "1"), ("V1", "U2", "3"), ("W1", "V2", "5"))) and not p.junta("motor.U1", "motor.V1", con=t), "i03: con KM1 y KM2 no queda en triángulo")

p = P["i04"]
pide(all(p.en[f"vfd.{b}"] for b in ("L1", "L2", "L3", "PE_IN")) and all(p.junta(f"vfd.{a}", f"motor.{b}") for a, b in (("U", "U1"), ("V", "V1"), ("W", "W1"), ("PE_OUT", "PE"))), "i04: el variador")

p = P["i05"]
pide(all(p.junta(f"KM1.{a}", f"motor.{b}") for a, b in (("2", "U1"), ("4", "V1"), ("6", "W1"))) and all(p.en[f"KM1.{n}"] for n in "135"), "i05: el motor no cuelga del contactor")
pide(p.junta("plc.Q0.0", "KM1.A1") and p.en["plc.1L"] and p.en["KM1.A2"] and not p.junta("plc.1L", "KM1.A1") and p.junta("plc.1L", "KM1.A1", con=[("plc.1L", "plc.Q0.0")]), "i05: la bobina no responde a %Q0.0")
pide(not any(p.junta("plc.Q0.0", f"motor.{b}") for b in ("U1", "V1", "W1")), "i05: el motor quedó en la salida del PLC")
pide(p.junta("plc.L+", "sensor_inductive.+24V") and p.junta("plc.M", "plc.1M", "sensor_inductive.0V") and p.junta("plc.I0.0", "sensor_inductive.OUT"), "i05: el sensor")
print(f"Planos isométricos: {len(P)} planos, {sum(len(p.hilos) for p in P.values())} conductores y su funcionamiento, correctos.")
