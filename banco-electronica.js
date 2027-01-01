/* El banco del laboratorio de electrónica: protoboard, partes puestas, cables y el tiempo que avanza. No dibuja.
   Junta los agujeros unidos en nodos, le entrega el circuito a calculo-circuito.js, mide, daña y revisa.

   Un punto es el nombre de un agujero ("c5", "A+3") o el borne de una parte que va fuera de la placa ("f1.+").
   La protoboard va con la fila a abajo y la j arriba. Coordenadas en pasos de 2,54 mm, con y hacia abajo. */
const BancoElectronica = (() => {
  "use strict";
  const Partes = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { Circuito } = typeof require === "function" ? require("./calculo-circuito.js") : CalculoCircuito, { CATALOGO } = Partes, Redes = () => (typeof RedElectronica !== "undefined" ? RedElectronica : require("./red-electronica.js")), Placas = () => (typeof PlacaArduino !== "undefined" ? PlacaArduino : require("./placa-arduino.js"));

  /* ---------- Protoboard ---------- */

  const FILAS = { j: 3, i: 4, h: 5, g: 6, f: 7, e: 10, d: 11, c: 12, b: 13, a: 14 }, RIELES = { "A+": 0, "A-": 1, "B+": 16, "B-": 17 };
  const PLACAS = {};
  function placa(puntos = 400) {
    if (PLACAS[puntos]) return PLACAS[puntos];
    const columnas = puntos === 830 ? 63 : 30, porRiel = puntos === 830 ? 50 : 25, x0 = puntos === 830 ? 3 : 2, agujeros = new Map(), lugar = new Map();
    const poner = (id, x, y, tira) => { const a = { id, x, y, tira }; agujeros.set(id, a); lugar.set(`${x},${y}`, a); };
    Object.entries(FILAS).forEach(([f, y]) => { for (let c = 1; c <= columnas; c++) poner(f + c, c, y, c + (y < 9 ? "s" : "i")); });
    Object.entries(RIELES).forEach(([r, y]) => { for (let i = 0; i < porRiel; i++) poner(`${r}${i + 1}`, x0 + i + Math.floor(i / 5), y, r); });
    return (PLACAS[puntos] = { puntos, columnas, ancho: columnas + 1, alto: 17, agujeros, lugar });
  }
  // Bit de paridad: 2 par, 3 impar, como en los registros del chip
  const paridad = (c, par) => { let n = par === 3 ? 1 : 0; for (let i = 0; i < 8; i++) n ^= (c >> i) & 1; return n; };
  const GIROS = [([x, y]) => [x, y], ([x, y]) => [-y, x], ([x, y]) => [-x, -y], ([x, y]) => [y, -x]];

  /* ---------- Banco ---------- */

  class Banco {
    constructor(proyecto) {
      this.proyecto = proyecto; this.placa = placa(proyecto.placa); this.partes = new Map(); this.cables = []; this.t = 0; this.ambiente = { lux: 300, temp: 20, hum: 50, pres: 1013, ...proyecto.ambiente }; this.vistos = new Set(); this.ondas = ((proyecto.onda && proyecto.onda.canales) || []).map(() => []);
      proyecto.partes.forEach(([id, tipo, o]) => { const c = CATALOGO[tipo]; if (!c) throw new Error(`No existe la parte ${tipo}`); this.partes.set(id, { id, tipo, c, mando: c.mandoSi ? c.mandoSi(o || {}) : c.mando || null, mesa: mesaDe(c, o), o: { ...o }, o0: { ...o }, s: {}, m: null, puesta: Boolean(c.mesa), agujeros: null, giro: 0, dano: null }); });
      this.agenda = []; this.wifi = new (Redes().Red)(this); this.micros = this.partesMicro(); this.micros.forEach((m) => m.cargar(this.inicial(m.id))); this.rearmar();
    }
    partesMicro() { return [...this.partes.values()].filter((p) => p.c.micro).map((p) => (p.micro = new (Placas().Micro)(p, this))); }
    sketch(id) { const { sketch, sketches } = this.proyecto; return (sketches && sketches[id]) || sketch || "void setup() {\n}\n\nvoid loop() {\n}"; }
    // Código con que se abre el proyecto. Si no trae uno propio (inicio), es el de la solución
    inicial(id) { const { inicio } = this.proyecto; return (inicio && (typeof inicio === "string" ? inicio : inicio[id])) || this.sketch(id); }
    parte(id) { return this.partes.get(id); }
    get puestas() { return [...this.partes.values()].filter((p) => p.puesta); }

    /* Lugares */

    existe(punto) { if (this.placa.agujeros.has(punto)) return true; const [id, pata] = partir(punto), p = this.partes.get(id); return Boolean(p && p.puesta && p.mesa && p.c.patas.includes(pata)); }
    ocupado(punto) { if (this.cables.some((w) => w.a === punto || w.b === punto) && this.placa.agujeros.has(punto)) return true; return this.puestas.some((p) => p.agujeros && Object.values(p.agujeros).includes(punto)); }
    // Agujeros que ocuparía una parte rígida con su primera pata en «ancla», o null si no cabe
    huella(p, ancla, giro = 0) {
      const a = this.placa.agujeros.get(ancla); if (!a) return null; const r = {}, f = typeof p.c.huella === "function" ? p.c.huella(p.o) : p.c.huella;
      for (let i = 0; i < f.length; i++) { const [dx, dy] = GIROS[giro](f[i]), h = this.placa.lugar.get(`${a.x + dx},${a.y + dy}`); if (!h) return null; r[p.c.patas[i]] = h.id; }
      return r;
    }
    // lugar: "c5 c10" para partes de dos patas, "e5" o "e5 r1" para las rígidas. Devuelve null si quedó puesta, o el motivo
    colocar(id, lugar) {
      const p = this.partes.get(id), [uno, dos] = lugar.split(" "); let sitio, giro = 0; this.quitarParte(id);
      if (p.c.flexible) {
        const a = this.placa.agujeros.get(uno), b = this.placa.agujeros.get(dos); if (!a || !b) return "Ese lugar no existe."; if (a === b) return "Cada pata va en un agujero distinto.";
        const d = Math.hypot(a.x - b.x, a.y - b.y); if (d > p.c.flexible[1] + 0.01) return "Las patas no alcanzan tan lejos."; if (d < p.c.flexible[0] - 0.01) return "No cabe en tan poco espacio."; sitio = { [p.c.patas[0]]: uno, [p.c.patas[1]]: dos };
      } else { giro = dos ? Number(dos.slice(1)) : 0; sitio = this.huella(p, uno, giro); if (!sitio) return "No cabe ahí: alguna pata queda fuera de los agujeros."; }
      const choca = Object.values(sitio).find((h) => this.ocupado(h)); if (choca) return `El agujero ${choca} ya está ocupado.`;
      Object.assign(p, { agujeros: sitio, giro, puesta: true }); this.rearmar(); return null;
    }
    quitarParte(id) { const p = this.partes.get(id); if (p.mesa || !p.puesta) return; p.puesta = false; p.agujeros = null; p.m = null; this.reponer(id); this.rearmar(); }
    // Cambia una parte dañada por una nueva
    reponer(id) { const p = this.partes.get(id); p.dano = null; p.s = {}; this.rearmar(); }
    unir(a, b, color) {
      if (a === b) return "Los dos extremos están en el mismo punto."; for (const q of [a, b]) { if (!this.existe(q)) return "Ese punto no existe."; if (this.ocupado(q)) return `El agujero ${q} ya está ocupado.`; }
      this.cables.push({ a, b, color: color || this.colorDe(a, b) }); this.rearmar(); return null;
    }
    quitarCable(w) { this.cables = this.cables.filter((q) => q !== w); this.rearmar(); }
    limpiar() { this.cables = []; this.partes.forEach((p) => { p.o = { ...p.o0 }; p.mesa = mesaDe(p.c, p.o); p.dano = null; p.s = {}; if (!p.mesa) { p.puesta = false; p.agujeros = null; p.m = null; } }); this.rearmar(); }
    // Rojo para el positivo, negro para el negativo y un color distinto para cada señal
    colorDe(a, b) {
      const r = this.red(a), s = this.red(b), es = (signo) => [r, s].some((q) => this.puestas.some((p) => p.mesa && p.tipo === "fuente" && this.red(`${p.id}.${signo}`) === q)) || [a, b].some((q) => q[1] === signo && /^[AB]/.test(q));
      if (es("-")) return "negro"; if (es("+")) return "rojo"; const usados = SENALES.map((c) => this.cables.filter((w) => w.color === c).length); return SENALES[usados.indexOf(Math.min(...usados))];
    }

    /* Redes: lo que está unido por la protoboard y los cables */

    tira(punto) { const h = this.placa.agujeros.get(punto); return h ? h.tira : punto; }
    raiz(k) { const R = this.redes; while (R.has(k) && R.get(k) !== k) k = R.get(k); return k; }
    red(punto) { return this.raiz(this.tira(punto)); }
    dePata(p, pata) { return p.agujeros ? p.agujeros[pata] : `${p.id}.${pata}`; }
    rearmar() { this.sucio = true; this.version = (this.version || 0) + 1; this.proyecto.revision.forEach((r, i) => { if (!r.queda) this.vistos.delete(i); }); this.redes = new Map(); this.puestas.forEach((p) => (p.c.unidas || []).forEach(([a, ...l]) => l.forEach((k) => { const x = this.red(this.dePata(p, a)), y = this.red(this.dePata(p, k)); if (x !== y) this.redes.set(y, x); }))); this.cables.forEach((w) => { const a = this.red(w.a), b = this.red(w.b); if (a !== b) this.redes.set(a, b); }); }
    cambio() { this.pendiente = true; }

    armar() {
      this.sucio = false; this.pendiente = true; const nodos = new Map(), partes = this.puestas, uso = (p) => (pata) => { const r = this.red(this.dePata(p, pata)); if (!nodos.has(r)) nodos.set(r, nodos.size + 1); return nodos.get(r); };
      // El nodo 0 es la referencia del motor; cada circuito separado se le une después en un solo punto
      const cuantas = new Map(); partes.forEach((p) => { const mias = new Set(); p.c.patas.forEach((k) => mias.add(this.red(this.dePata(p, k)))); mias.forEach((r) => cuantas.set(r, (cuantas.get(r) || 0) + 1)); });
      // Una placa tiene muchos pines: solo gastan nodo los que llegan a otra parte
      const lazos = partes.map((p) => Object.fromEntries(p.c.patas.map((k) => [k, p.c.siempre && !p.c.siempre.includes(k) && cuantas.get(this.red(this.dePata(p, k))) < 2 ? undefined : uso(p)(k)]))); this.nodos = nodos; const C = (this.C = new Circuito(nodos.size + 1));
      partes.forEach((p, i) => { p.n = lazos[i]; p.ref = 0; p.c.armar(p, lazos[i], C, this); });
      const padre = Array.from({ length: C.tamano }, (_, i) => i), cual = (k) => { while (padre[k] !== k) k = padre[k] = padre[padre[k]]; return k; };
      C.elementos.forEach((e) => [e.b, e.c].forEach((q) => { if (q !== undefined) padre[cual(q)] = cual(e.a); }));
      const atado = new Set([cual(0)]), atar = (k) => { if (k && !atado.has(cual(k))) { atado.add(cual(k)); C.R(k, 0, 1); } }; partes.forEach((p) => atar(p.ref)); for (let k = 1; k < C.tamano; k++) atar(k);
      this.finos = C.reactivos.some((e) => e.fino); this.hayOndas = partes.some((p) => p.tipo === "generador"); this.isla = (k) => cual(k); this.dinamicas = partes.some((p) => p.c.dinamica); this.logicas = partes.filter((p) => p.c.evaluar); this.senales = partes.filter((p) => p.c.senal); this.conCruce = partes.filter((p) => p.c.cruce);
    }

    /* Tiempo */

    // Resuelve hasta que las partes lógicas dejan de cambiar
    estabilizar() { let k = 0; const fijo = !this.C.reactivos.length; do { this.pendiente = false; if (fijo) this.C.estatico(); else this.C.resolver(1e-7); k++; } while ((this.evaluar() || this.pendiente) && k < 60); this.pendiente = false; }
    evaluar() { let cambio = false; for (const p of this.logicas) if (p.c.evaluar(p, this)) cambio = true; return cambio; }
    // Con placas, el programa y el circuito avanzan por turnos cortos
    hasta(fin) {
      if (!this.micros.length) { this.fisica(fin); return; } if (this.sucio) this.fisica(this.t);
      const { largo } = this.proyecto; // en proyectos de horas o días, cuando todo espera se avanza a trancos
      while (fin - this.t > 1e-9) { if (this.sucio) this.fisica(this.t); /* algo cambió al medir: se arma antes de que el programa siga */ if (largo && !this.pendiente && (!this.C.reactivos.length || this.C.quieto)) { const h = Math.min(fin, this.t + largo, this.proximo, ...this.micros.map((m) => (m.vigila.size || m.cola.length || m.periodicas.length ? 0 : m.it ? m.R.t / 1e6 : Infinity))); if (h > this.t + 2e-3) { this.micros.forEach((m) => { if (!m.it) m.correr(h); }); this.fisica(h); continue; } }
        const h = Math.min(fin, this.t + (this.micros.some((m) => m.vigila.size) || this.micros.length > 1 ? 2e-4 : 2e-3), ...this.micros.map((m) => m.corte)); this.micros.forEach((m) => m.correr(h)); this.fisica(h); }
    }
    // Eventos con hora: flancos de PWM, rebotes de un pulsador, respuestas de un sensor
    en(t, f) { const l = this.agenda; let i = l.length; while (i > 0 && l[i - 1].t <= t) i--; l.splice(i, 0, { t, f }); }
    get proximo() { const l = this.agenda; return l.length ? l[l.length - 1].t : Infinity; }
    // ¿Se puede leer un pin sin mover el circuito? Sí, si nada cambia de aquí a t
    reposo(t) { return !this.sucio && !this.pendiente && this.proximo > t && !this.dinamicas && !this.aire && (this.C.reactivos.length ? this.C.quieto || t - this.t < (this.finos ? 1e-6 : 2e-5) : true); }
    alAire(nodo) { return this.C.alAire(nodo); }
    fisica(fin) {
      const revisar = (dt) => { let f = 1; for (const p of this.conCruce) f = Math.min(f, p.c.cruce(p, this)); return f; }; if (this.sucio) { this.armar(); this.estabilizar(); this.contar(0); } // así cada parte sabe si tiene tensión antes de que el programa le hable
      for (;;) {
        while (this.proximo <= this.t + 1e-9) this.agenda.pop().f(); if (fin - this.t <= 1e-9) { if (this.pendiente && !this.C.reactivos.length) { this.estabilizar(); this.contar(0); } return; } if (this.sucio) this.armar(); const { C } = this, tope = Math.max(1e-9, Math.min(fin, this.proximo, this.t + (this.proyecto.largo || 0.01)) - this.t); let dt;
        // Una entrada al aire cambia sola: se vuelve a leer cada tanto, y solo se resuelve de nuevo si movió una salida
        if (this.aire && !this.pendiente && this.t > (this.proximoAire || 0)) { this.aire = false; this.proximoAire = this.t + 0.015; if (this.evaluar()) this.pendiente = true; }
        if (!C.reactivos.length) { if (this.pendiente) { this.estabilizar(); this.contar(0); } dt = Math.max(1e-9, Math.min(tope, this.proximo - this.t)); } // contar(0): quien mide ve el cambio en su instante exacto, y puede agendar algo para antes de «tope»
        else if (C.quieto && !this.pendiente) dt = tope;
        else { const flanco = this.pendiente && this.proyecto.flancos; if (this.pendiente) { C.salto = true; this.pendiente = false; } dt = C.paso(flanco ? Math.min(tope, 2e-8) : tope, /* tras un flanco, un paso mínimo: quien lo espera se entera ahí mismo */ this.conCruce.length ? revisar : null); if (this.evaluar()) this.pendiente = true; }
        this.t += dt; this.contar(dt);
      }
    }
    contar(dt) { for (const p of this.puestas) if (p.c.tras) p.c.tras(p, dt, this); this.anotar(dt); this.mirar(dt); }
    avanzar(ms) { this.hasta(this.t + ms / 1000); return this; }
    // Puntos de la revisión que basta con ver una vez, como «al apretar, enciende»
    mirar(dt) { if (this.proyecto.mide) this.proyecto.mide(this, dt); this.proyecto.revision.forEach((r, i) => { if (r.ve && !this.vistos.has(i) && r.ve(this)) this.vistos.add(i); }); }

    // Memoria del osciloscopio. Mientras una señal no cambia, solo se alarga su último tramo
    anotar(dt) {
      const o = this.proyecto.onda; if (!o) return; const fijo = !this.C.reactivos.length, limite = this.t - Math.max(o.ventana * 4.5, o.disparo ? 0.6 : 0);
      o.canales.forEach((c, i) => { const l = this.ondas[i], v = c.v(this), n = l.length, u = l[n - 1]; if (n > 1 && u[1] === v && l[n - 2][1] === v) u[0] = this.t; else { if (fijo && (!u || u[1] !== v)) l.push([this.t - dt, v]); l.push([this.t, v]); } if (l.length > 6000 || (l.length > 400 && l[200][0] < limite)) l.splice(0, l[200] && l[200][0] < limite ? 200 : 1000); });
    }
    // Copia del banco para hacer cuentas sin tocar el que se ve
    copia() { const b = new Banco(this.proyecto); b.revelar(this.foto()); b.ambiente = { ...this.ambiente }; return b; }
    // Mueve un mando por varios valores y mide en cada uno
    barrer(id, valores, medir) { return valores.map((v) => { this.mover(id, v); this.avanzar(1); return [v, medir(this)]; }); }

    /* Mandos de la persona */

    mover(id, valor) { const p = this.partes.get(id), { clave } = p.mando; p.o[clave] = valor; if (!p.puesta) return; if (p.c.ajustar && !this.sucio) { p.c.ajustar(p, this); this.pendiente = true; } else this.sucio = true; }
    // Una parte con varias perillas: mueve la que lleva ese nombre
    girar(id, clave, valor) { const p = this.partes.get(id); p.o[clave] = valor; if (!p.puesta) return; if (p.c.ajustar && !this.sucio) { p.c.ajustar(p, this); this.pendiente = true; } else this.sucio = true; }
    ambientar(k, v) { this.ambiente[k] = v; if (this.sucio) return; this.puestas.forEach((p) => { if (p.c.ajustar && p.c.siente === k) p.c.ajustar(p, this); }); this.pendiente = true; }
    cambiarValor(id, clave, v) { const p = this.partes.get(id); p.o[clave] = v; p.mesa = mesaDe(p.c, p.o); p.dano = null; p.s = {}; this.rearmar(); }

    /* Medidas */

    // Puerto serie de verdad: cada bit dura lo suyo en el cable. habla() cambia una salida; oye() arma los bytes como un UART, mirando a la mitad de cada bit
    habla(pone, bytes, us, t0, par = 0) { const T = us / 1e6, N = par ? 11 : 10; bytes.forEach((c, i) => { let antes = 1; for (let k = 0; k < N; k++) { const v = k === 0 ? 0 : k === N - 1 ? 1 : k === 9 ? paridad(c, par) : (c >> (k - 1)) & 1; if (v !== antes || k === 0) this.en(t0 + (i * N + k) * T, () => { pone(v); this.pendiente = true; }); antes = v; } }); return t0 + bytes.length * N * T; }
    oye(o) {
      if (o.leyendo) return; const v = o.nivel(), a = o.antes; o.antes = v; if (v || a !== 1 || (o.sordo && o.sordo())) return; o.leyendo = true; const T = o.us / 1e6, t0 = this.t; let c = 0;
      this.en(t0 + T / 2, () => { if (o.nivel()) { o.leyendo = false; o.antes = 1; return; } for (let i = 0; i < 8; i++) this.en(t0 + T * (1.5 + i), () => { if (o.nivel()) c |= 1 << i; }); let bien = true; if (o.par) this.en(t0 + T * 9.5, () => { bien = o.nivel() === paridad(c, o.par); }); this.en(t0 + T * (o.par ? 10.5 : 9.5), () => { const alto = o.nivel(); o.leyendo = false; o.antes = alto; o.recibe(c, Boolean(alto), bien); }); });
    }
    receptores(f) { this.puestas.filter((p) => p.tipo === "irx").forEach(f); }
    // Señal rápida (más de 5 kHz) que llega a un punto: { f, trabajo } o null
    rapida(punto) { const r = this.red(punto); for (const m of this.micros) for (const q of m.pines) if (q.onda && q.onda.rapida && this.red(this.dePata(m.p, m.d.pata(q.n))) === r) return q.onda.rapida; return null; }
    // Señal de un generador o de un pin que va demasiado rápido para seguirla flanco por flanco. Se busca de dónde viene, a través
    // de resistencias y compuertas: { f, fase, trabajo, min, max }. La fase vale 0 cuando sube
    veloz(punto) { if (this.velozDe !== this.version || this.velozM !== this.marca) { this.velozDe = this.version; this.velozM = this.marca; this.veloces = new Map(); } const r = this.red(punto); if (!this.veloces.has(r)) this.veloces.set(r, this.rastrea(r, [])); return this.veloces.get(r); }
    rastrea(r, por) { if (por.length > 4) return null; const q = this.rapida(r); if (q) return { f: q.f, fase: 0, trabajo: q.trabajo, min: 0, max: 5 }; for (const p of this.puestas) { if (!p.c.veloz || por.includes(p)) continue; const s = p.c.veloz(p, this, r, (x) => this.rastrea(x, [...por, p])); if (s) return s; } return null; }
    // Sigue una señal cuadrada: periodo, tiempo en alto y cuándo cambió por última vez. Se llama en cada paso desde mide(b)
    pulsos(nombre, v, nivel) {
      const m = this.senales || (this.senales = {}), q = m[nombre] && m[nombre].version === this.version ? m[nombre] : (m[nombre] = { version: this.version, alto: v > nivel, sube: null, baja: null, periodo: 0, enAlto: 0, veces: 0 }), alto = v !== null && v > nivel; if (alto === q.alto) return q; q.alto = alto;
      if (alto) { if (q.sube !== null) { q.periodo = this.t - q.sube; q.veces++; } q.sube = this.t; } else { if (q.sube !== null) q.enAlto = this.t - q.sube; q.baja = this.t; } return q;
    }

    nodo(punto) { const [id, pata] = partir(punto), p = this.partes.get(id), q = p && pata && !p.mesa ? p.agujeros && p.agujeros[pata] : punto; return q ? this.nodos.get(this.red(q)) : undefined; }
    // Tensión entre dos puntos, o null si no están en el mismo circuito
    v(mas, menos) { if (this.sucio) return null; const a = this.nodo(mas), b = this.nodo(menos); if (!a || !b || this.isla(a) !== this.isla(b)) return null; return this.C.x[a] - this.C.x[b]; }
    i(id) { const p = this.partes.get(id); return p && p.m ? p.m.i || 0 : 0; }
    // Corriente por cada cable. Dentro de un nodo todos los cables resisten lo mismo, así que se reparte como en una malla de resistencias iguales
    corrientesCables() {
      const entra = new Map(), sumar = (k, i) => entra.set(k, (entra.get(k) || 0) + i); if (this.sucio) return new Map();
      const deNodo = new Float64Array(this.C.tamano); // para partes de más de dos patas se reparte por pata con porPata()
      this.puestas.forEach((p) => { const m = p.c.porPata ? p.c.porPata(p) : p.e ? { [p.c.patas[0]]: p.e.i, [p.c.patas[1]]: -p.e.i } : {}; Object.entries(m).forEach(([k, i]) => { if (Number.isFinite(i)) { sumar(this.tira(this.dePata(p, k)), -i); deNodo[p.n[k]] -= i; } }); });
      const grupos = new Map(); this.cables.forEach((w) => { const a = this.tira(w.a), b = this.tira(w.b), r = this.raiz(a); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push({ w, a, b }); }); const sale = new Map();
      grupos.forEach((l) => {
        const idx = new Map(); l.forEach(({ a, b }) => [a, b].forEach((k) => { if (!idx.has(k)) idx.set(k, idx.size); })); if (idx.size < 2) return;
        const c = new Circuito(idx.size); l.forEach((q) => { q.e = c.R(idx.get(q.a), idx.get(q.b), 1); }); idx.forEach((k, t) => { if (k && entra.get(t)) c.I(0, k, entra.get(t)); }); c.resolver(); l.forEach((q) => sale.set(q.w, q.e.i));
      });
      return sale;
    }

    /* Revisión */

    fallas() {
      const l = []; this.puestas.forEach((p) => {
        if (p.dano) l.push({ ...p.dano, parte: p.id }); const f = p.m && p.c.falla && p.c.falla(p, this); if (f) l.push({ ...f, parte: p.id });
        if (p.agujeros && p.c.patas.length === 2 && this.tira(p.agujeros[p.c.patas[0]]) === this.tira(p.agujeros[p.c.patas[1]])) l.push({ t: `${mayus(p.c.nombre(p.o))}: sus dos patas están en la misma columna.`, c: "Los cinco agujeros de una columna están unidos por dentro, así que la parte queda puenteada. Pon cada pata en una columna distinta.", parte: p.id });
      });
      return l;
    }
    revision() { return this.proyecto.revision.map((r, i) => ({ t: r.t, ok: r.ve ? this.vistos.has(i) : Boolean(!this.sucio && r.ok(this)), d: r.d && !this.sucio ? r.d(this) : "" })); }
    get completo() { return !this.fallas().some((f) => !f.suave) && this.revision().every((r) => r.ok) && !this.sueltas().length; }

    /* Lo que la revisión no ve porque igual funciona. Se compara lo que queda unido, no el lugar ni cuál de dos partes iguales se usó */

    get modelo() { return this.patron || (this.patron = (() => { const b = new Banco(this.proyecto); b.resolver(); return b; })()); }
    // Cada red, con las patas que llegan a ella: [parte, pata]
    mallas() { const m = new Map(); this.puestas.forEach((p) => p.c.patas.forEach((k) => { const r = this.red(this.dePata(p, k)); if (!m.has(r)) m.set(r, []); m.get(r).push([p, k]); })); return [...m.values()].filter((l) => l.some(([p]) => p !== l[0][0])); }
    // Partes chicas que aquí llegan a menos redes que en la solución: un pulsador con un lado al aire, un módulo sin su negativo
    sueltas() {
      if (this.sueltasDe !== this.version) {
        const llega = (b) => { const n = new Map(); b.mallas().forEach((l) => new Set(l.map(([p]) => p.id)).forEach((id) => n.set(id, (n.get(id) || 0) + 1))); return n; }, mias = llega(this), suyas = llega(this.modelo); this.sueltasDe = this.version;
        this.sueltasM = this.puestas.filter((p) => !p.c.micro && p.c.patas.length <= 8 && p.tipo !== "compuerta" && (mias.get(p.id) || 0) < (suyas.get(p.id) || 0)).map((p) => `${mayus(p.c.nombre(p.o))}: le falta una conexión. En la solución llega a ${suyas.get(p.id)} puntos distintos del circuito y aquí, a ${mias.get(p.id) || 0}.`);
      } return this.sueltasM;
    }
    // En qué se aparta de la solución, o null si el circuito es el mismo
    distinto() {
      if (this.distintoDe === this.version) return this.distintoM; this.distintoDe = this.version;
      const ids = new Map(), corto = (t) => { if (!ids.has(t)) ids.set(t, ids.size); return ids.get(t); }, pata = (p, k) => (p.tipo === "pulsador" || p.c.patas.join() === "1,2" ? "x" : k.replace(/^GND\d$/, "GND"));
      const forma = (b) => { const l = b.mallas(), de = new Map(); l.forEach((m, i) => m.forEach(([p, k]) => de.set(`${p.id}.${k}`, i))); const local = l.map((m) => corto(m.map(([p, k]) => `${p.tipo}.${pata(p, k)}`).sort().join())); let c = local; for (let v = 0; v < 6; v++) { const parte = new Map(b.puestas.map((p) => [p.id, corto(`${p.tipo}:${p.c.patas.map((k) => { const i = de.get(`${p.id}.${k}`); return `${pata(p, k)}${i === undefined ? "-" : c[i]}`; }).sort().join()}`)])); c = l.map((m) => corto(m.map(([p, k]) => `${pata(p, k)}${parte.get(p.id)}`).sort().join())); } return { l, local, c }; };
      const a = forma(this), z = forma(this.modelo), orden = (x) => [...x].sort((m, n) => m - n).join(); if (orden(a.c) === orden(z.c)) return (this.distintoM = null);
      // La red que cambió se compara con la más parecida de la solución: qué le sobra y qué le falta
      const quedan = [...z.local], raras = a.l.filter((_, i) => { const k = quedan.indexOf(a.local[i]); if (k < 0) return true; quedan.splice(k, 1); return false; }), clase = ([p, k]) => `${p.tipo}.${pata(p, k)}`, rango = ([p]) => (p.c.micro ? 0 : p.c.patas.length > 2 ? 1 : 2), dice = (b, [p, k], alzada) => { const t = nombrePunto(b, `${p.id}.${k}`); return `«${alzada ? mayus(t) : t}»`; };
      const resta = (m, n) => { const q = n.map(clase); return m.filter((x) => { const k = q.indexOf(clase(x)); if (k < 0) return true; q.splice(k, 1); return false; }).sort((x, y) => rango(x) - rango(y)); }, casos = raras.map((m) => { const par = z.l.map((n) => [m.length - resta(m, n).length, n]).sort((x, y) => y[0] - x[0])[0]; return { m, n: par[1], comun: par[0], sobra: resta(m, par[1]), falta: resta(par[1], m) }; }).filter((q) => q.comun);
      const uno = casos.find((q) => q.sobra.length); if (uno) { const con = resta(uno.m, uno.sobra)[0]; return (this.distintoM = `${dice(this, uno.sobra[0], true)} quedó unido con ${dice(this, con)}, y en la solución van separados.`); }
      const otro = casos.find((q) => q.falta.length); return (this.distintoM = otro ? `${dice(this.modelo, otro.falta[0], true)} no llega a ${dice(this, otro.m[0])}, y en la solución sí.` : "");
    }

    /* Solución y paso siguiente */

    resolver() { const { montaje, cables } = this.proyecto; this.limpiar(); Object.entries(montaje).forEach(([id, l]) => { const e = this.colocar(id, l); if (e) throw new Error(`${id}: ${e}`); }); cables.forEach(([a, b, c]) => { const e = this.unir(a, b, c); if (e) throw new Error(`${a} – ${b}: ${e}`); }); this.micros.forEach((m) => m.cargar(this.sketch(m.id))); }
    // Compara con la solución por lo que queda unido, no por el lugar. Devuelve la próxima acción, o null si no falta nada
    siguiente() {
      const { montaje, cables } = this.proyecto, falta = Object.entries(montaje).find(([id]) => !this.parte(id).puesta);
      const patron = this.modelo, pines = (b) => { const m = new Map(); b.puestas.forEach((p) => p.c.patas.forEach((k) => m.set(`${p.id}.${k}`, b.red(b.dePata(p, k))))); return m; }, mia = pines(this), suya = pines(patron);
      // Primero, lo que sobra: un cable que junta lo que la solución mantiene separado
      const porRed = new Map(); mia.forEach((r, k) => { if (!porRed.has(r)) porRed.set(r, k); else if (suya.get(porRed.get(r)) !== suya.get(k)) porRed.set(`!${r}`, [porRed.get(r), k]); });
      for (const [r, par] of porRed) if (r[0] === "!") { const w = this.cables.find((q) => this.red(q.a) === r.slice(1)); if (w) return { tipo: "sobra", cable: w, une: par }; }
      if (falta) { const [id, l] = falta, p = this.parte(id), sitio = p.c.flexible ? { [p.c.patas[0]]: l.split(" ")[0], [p.c.patas[1]]: l.split(" ")[1] } : patron.parte(id).agujeros, choca = Object.values(sitio).find((h) => this.ocupado(h)); return { tipo: "parte", id, lugar: l, agujeros: sitio, choca }; }
      const directo = cables.find(([a, b]) => { const pa = this.tira(a), pb = this.tira(b); return this.raiz(pa) !== this.raiz(pb) && !this.ocupado(a) && !this.ocupado(b) && this.igual(patron); });
      if (directo) return { tipo: "cable", a: directo[0], b: directo[1], color: directo[2] };
      const visto = new Map(); for (const [k, r] of suya) { if (!mia.has(k)) continue; const m = mia.get(k); if (!visto.has(r)) visto.set(r, k); else if (mia.get(visto.get(r)) !== m) return { tipo: "cable", a: this.libre(visto.get(r)), b: this.libre(k) }; }
      const m = this.proyecto.inicio && this.micros.find((q) => q.codigo !== this.sketch(q.id)); return m && !this.completo ? { tipo: "codigo", id: m.id } : null;
    }
    igual(patron) { return patron.puestas.every((p) => { const q = this.parte(p.id); return q.puesta && (!p.agujeros || p.c.patas.every((k) => q.agujeros[k] === p.agujeros[k])); }); }
    // Un agujero libre en la misma columna de una pata
    libre(pin) { const [id, pata] = partir(pin), p = this.parte(id); if (p.mesa) return pin; const t = this.tira(p.agujeros[pata]); for (const h of this.placa.agujeros.values()) if (h.tira === t && !this.ocupado(h.id)) return h.id; return null; }
    hacerPaso(q) { if (!q) return null; if (q.tipo === "sobra") { this.quitarCable(q.cable); return null; } if (q.tipo === "codigo") { this.parte(q.id).micro.cargar(this.sketch(q.id)); return null; } if (q.tipo === "parte") return this.colocar(q.id, q.lugar); return this.unir(q.a, q.b, q.color); }

    /* Guardar */

    foto() { return { partes: [...this.partes.values()].map((p) => [p.id, p.o, p.agujeros && { ...p.agujeros }, p.giro]), cables: this.cables.map((w) => ({ ...w })), codigos: Object.fromEntries(this.micros.map((m) => [m.id, m.codigo])) }; }
    revelar(f) { this.partes.forEach((p) => { const q = f.partes.find(([id]) => id === p.id); if (!q) return; p.o = { ...p.o0, ...q[1] }; p.mesa = mesaDe(p.c, p.o); p.dano = null; p.s = {}; p.m = null; p.giro = q[3] || 0; if (!p.mesa) { p.agujeros = q[2] ? { ...q[2] } : null; p.puesta = Boolean(q[2]); } }); this.cables = f.cables.map((w) => ({ ...w })); this.micros.forEach((m) => { const c = f.codigos && f.codigos[m.id]; if (c !== undefined && c !== m.codigo) m.cargar(c); }); this.rearmar(); }
  }

  const SENALES = ["azul", "amarillo", "verde", "naranjo", "blanco", "violeta"];
  const CABLE = { rojo: "#ED4329", negro: "#23232e", azul: "#5A64BF", amarillo: "#CEB143", verde: "#3E9B4F", naranjo: "#e8862a", blanco: "#EAEEF4", violeta: "#9a5fc4" };
  // Medidas y bornes de una parte de mesa; algunas dependen de sus opciones, como una matriz de uno o cuatro módulos
  const mesaDe = (c, o) => (typeof c.mesa === "function" ? c.mesa(o || {}) : c.mesa || null);
  const partir = (punto) => { const k = punto.indexOf("."); return k < 0 ? [punto, ""] : [punto.slice(0, k), punto.slice(k + 1)]; }, mayus = (t) => t[0].toUpperCase() + t.slice(1);
  // Cómo se le dice a un punto en pantalla
  function nombrePunto(b, punto) { const h = b.placa.agujeros.get(punto); if (h) return /^[AB]/.test(punto) ? `riel ${punto[1] === "+" ? "rojo" : "azul"} de ${punto[0] === "A" ? "arriba" : "abajo"}` : `agujero ${punto}`; const [id, pata] = partir(punto), p = b.parte(id); return `${p.c.nombre(p.o)}, ${(p.c.textos && p.c.textos[pata]) || `borne ${pata === "-" ? "−" : pata}`}`; }

  return { Banco, placa, nombrePunto, partir, mayus, CABLE, SENALES };
})();
if (typeof module !== "undefined") module.exports = BancoElectronica;
