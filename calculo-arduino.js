/* Compila sketches de Arduino a JavaScript, con los tipos de cada placa: int de 16 bits en el Uno y de 32 en el ESP32,
   división entera, desborde y float de 32 bits. No ejecuta nada por sí solo: entrega un programa que recibe el hardware H
   (placa-arduino.js), y se prueba con node test_electronica_arduino.js.

   compilar(codigo, { placa, librerias }) → { crear(H), avisos, ram, incluye }, o lanza ErrorSketch con linea, message y ayuda.
   Las funciones que esperan (delay, pulseIn) son generadores: así el programa se detiene a mitad de un bucle y sigue después. */
const CalculoArduino = (() => {
  "use strict";

  class ErrorSketch extends Error { constructor(linea, mensaje, ayuda = "") { super(mensaje); this.linea = linea; this.ayuda = ayuda; } }
  const falla = (l, m, a) => { throw new ErrorSketch(l, m, a); };

  /* ---------- Tipos ---------- */

  const ent = (bits, signo, nombre) => ({ k: "int", bits, signo, nombre }), T = { void: { k: "void" }, bool: { k: "bool", bits: 8 }, char: { ...ent(8, true, "char"), letra: true }, float: { k: "float", bits: 32 }, String: { k: "String", bits: 48 }, cstr: { k: "cstr", bits: 16 }, func: { k: "func", bits: 16 }, auto: { k: "auto" } };
  const TAMANO = { "ATmega328P": 16, "ATmega32U4": 16, ESP32: 32 };
  function tiposDe(placa) {
    const w = TAMANO[placa] || 16, INT = ent(w, true, "int"), UINT = ent(w, false, "unsigned int"), LONG = ent(32, true, "long"), ULONG = ent(32, false, "unsigned long"), DOBLE = w === 16 ? T.float : { k: "float", bits: 64 };
    return { INT, UINT, LONG, ULONG, w, nombres: { void: T.void, bool: T.bool, boolean: T.bool, char: T.char, int: INT, word: ent(16, false, "word"), short: ent(16, true, "short"), long: LONG, float: T.float, double: DOBLE, String: T.String, auto: T.auto, byte: ent(8, false, "byte"), uint8_t: ent(8, false, "uint8_t"), int8_t: ent(8, true, "int8_t"), uint16_t: ent(16, false, "uint16_t"), int16_t: ent(16, true, "int16_t"), uint32_t: ULONG, int32_t: LONG, uint64_t: { k: "float", bits: 64, entero: true }, int64_t: { k: "float", bits: 64, entero: true }, size_t: UINT, time_t: LONG } };
  }
  const esNum = (t) => t.k === "int" || t.k === "float" || t.k === "bool", esTexto = (t) => t.k === "String" || t.k === "cstr" || (t.k === "array" && t.de.letra);
  const nombreTipo = (t) => (t.k === "array" ? `${nombreTipo(t.de)}[]` : t.nombre || { bool: "bool", float: "float", void: "void", String: "String", cstr: "const char*" }[t.k] || t.k), bytes = (t) => (t.k === "array" ? (t.n || 0) * bytes(t.de) : t.k === "struct" ? t.campos.reduce((s, c) => s + bytes(c.t), 0) : t.k === "obj" ? t.lib.ram || 4 : (t.bits || 16) / 8);

  /* ---------- Fichas y preprocesador ---------- */

  const SIMBOLOS = ["<<=", ">>=", "...", "::", "->", "++", "--", "<<", ">>", "<=", ">=", "==", "!=", "&&", "||", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "{", "}", "(", ")", "[", "]", ";", ",", "<", ">", "+", "-", "*", "/", "%", "&", "|", "^", "!", "~", "?", ":", "=", "."];
  const ESC = { n: 10, t: 9, r: 13, 0: 0, "\\": 92, "'": 39, '"': 34, a: 7, b: 8 };
  function fichas(texto, l0 = 1) {
    const s = []; let i = 0, l = l0; const n = texto.length;
    const escape = () => { const c = texto[++i]; i++; if (c === "x") { const m = /^[0-9a-fA-F]{1,2}/.exec(texto.slice(i)); i += m ? m[0].length : 0; return parseInt(m ? m[0] : "0", 16); } if (/[0-7]/.test(c)) { const m = /^[0-7]{0,2}/.exec(texto.slice(i)); i += m[0].length; return parseInt(c + m[0], 8); } return c in ESC ? ESC[c] : c.charCodeAt(0); };
    while (i < n) {
      const c = texto[i]; if (c === "\n") { l++; i++; s.push({ k: "\n", l: l - 1 }); continue; } if (/\s/.test(c)) { i++; continue; } if (c === "\\" && /^\\\r?\n/.test(texto.slice(i, i + 3))) { i = texto.indexOf("\n", i) + 1; l++; continue; }
      if (c === "/" && texto[i + 1] === "/") { while (i < n && texto[i] !== "\n") i++; continue; } if (c === "/" && texto[i + 1] === "*") { const f = texto.indexOf("*/", i + 2); if (f < 0) falla(l, "Un comentario /* quedó sin cerrar.", "Agrega */ donde termina."); for (let j = i; j < f; j++) if (texto[j] === "\n") { l++; s.push({ k: "\n", l: l - 1 }); } i = f + 2; continue; }
      let m = /^(0[xX][0-9a-fA-F']+|0[bB][01']+|(\d[\d']*\.?\d*|\.\d+)([eE][+-]?\d+)?)([uUlLfF]*)/.exec(texto.slice(i, i + 60)); if (m && /[\d.]/.test(c) && m[0] !== ".") {
        const t = m[1].replace(/'/g, ""), suf = m[4].toLowerCase(), hex = /^0[xXbB]/.test(t), flota = !hex && (/[.eE]/.test(t) || suf === "f"); let v = hex ? (/^0[bB]/.test(t) ? parseInt(t.slice(2), 2) : parseInt(t, 16)) : /^0\d+$/.test(t) ? parseInt(t, 8) : Number(t); i += m[0].length; if (/^[A-Za-z_]/.test(texto[i] || "")) falla(l, `«${m[0]}${/^\w+/.exec(texto.slice(i))[0]}» no es un número ni un nombre.`, "Un nombre no puede empezar con un número."); s.push({ k: "num", v, flota, suf, hex: hex || /^0\d/.test(t), l }); continue;
      }
      // Texto crudo, R"html( … )html": se copia tal cual, con sus saltos de línea y sus comillas
      if (c === "R" && texto[i + 1] === '"') { const d = /^R"([^()\\\s]{0,16})\(/.exec(texto.slice(i, i + 20)); if (d) { const a = i + d[0].length, z = texto.indexOf(`)${d[1]}"`, a); if (z < 0) falla(l, "Un texto R\"( quedó sin cerrar.", `Termina con )${d[1]}"`); const t = texto.slice(a, z); s.push({ k: "txt", v: t, l }); l += t.split("\n").length - 1; i = z + d[1].length + 2; continue; } }
      m = /^[A-Za-z_ñÑáéíóúÁÉÍÓÚ][\wñÑáéíóúÁÉÍÓÚ]*/.exec(texto.slice(i, i + 80)); if (m) { s.push({ k: "id", v: m[0], l }); i += m[0].length; continue; }
      if (c === '"') { const b = []; i++; while (texto[i] !== '"') { if (i >= n || texto[i] === "\n") falla(l, "Un texto entre comillas quedó sin cerrar.", 'Agrega " al final del texto.'); if (texto[i] === "\\") b.push(String.fromCharCode(escape())); else b.push(texto[i++]); } i++; s.push({ k: "txt", v: b.join(""), l }); continue; }
      if (c === "'") { i++; let v; if (texto[i] === "\\") v = escape(); else v = texto.charCodeAt(i++); if (texto[i] !== "'") falla(l, "Las comillas simples llevan un solo carácter.", 'Para un texto usa comillas dobles: "hola".'); i++; s.push({ k: "car", v, l }); continue; }
      if (c === "#") { s.push({ k: "#", l }); i++; continue; } const q = SIMBOLOS.find((x) => texto.startsWith(x, i)); if (!q) falla(l, `No se entiende el símbolo «${c}».`, /[“”]/.test(c) ? "Son comillas de procesador de texto. Cámbialas por comillas rectas." : ""); s.push({ k: q, l }); i += q.length;
    }
    return s;
  }
  function preprocesar(texto, definidos) {
    const macros = new Map(Object.entries(definidos)), sale = [], incluye = [], pila = [], s = fichas(texto.replace(/\r/g, "")); let i = 0;
    const resto = () => { const l = []; while (i < s.length && s[i].k !== "\n") l.push(s[i++]); return l; }, activo = () => pila.every((p) => p.si);
    const expandir = (l, veto = new Set()) => { const o = []; for (let j = 0; j < l.length; j++) { const f = l[j], m = f.k === "id" && !veto.has(f.v) && macros.get(f.v); if (!m) { o.push(f); continue; } const v2 = new Set(veto).add(f.v); if (!m.args) { o.push(...expandir(m.cuerpo.map((x) => ({ ...x, l: f.l })), v2)); continue; } let q = j + 1; if (!l[q] || l[q].k !== "(") { o.push(f); continue; } const args = [[]]; let n = 1; for (q++; q < l.length; q++) { const k = l[q].k; if (k === "(") n++; if (k === ")" && --n === 0) break; if (k === "," && n === 1) args.push([]); else args[args.length - 1].push(l[q]); } j = q; o.push(...expandir(m.cuerpo.flatMap((x) => { const a = x.k === "id" ? m.args.indexOf(x.v) : -1; return a >= 0 ? expandir(args[a] || [], veto) : [{ ...x, l: f.l }]; }), v2)); } return o; };
    const verdad = (l) => { const t = expandir(l.map((f, j) => (f.k === "id" && f.v === "defined" ? { k: "num", v: 0, omite: (l[j + 1].k === "(" ? l[j + 2] : l[j + 1]).v } : f))); const d = l.find((f) => f.v === "defined"); if (d) { const n = l.filter((f) => f.k === "id" && f.v !== "defined")[0]; const r = macros.has(n.v); return l[0].k === "!" ? !r : r; } return Boolean(t[0] && t[0].v); };
    while (i < s.length) {
      const f = s[i]; if (f.k === "\n") { i++; continue; }
      if (f.k !== "#") { const l = []; let n = 0; do { while (i < s.length && s[i].k !== "\n") { if (s[i].k === "(") n++; if (s[i].k === ")") n--; l.push(s[i++]); } if (n > 0) i++; } while (n > 0 && i < s.length && s[i].k !== "#"); if (activo()) sale.push(...expandir(l)); continue; }
      i++; const d = s[i++], l = resto(), nombre = d && d.v;
      if (nombre === "ifdef" || nombre === "ifndef") pila.push({ si: macros.has(l[0].v) === (nombre === "ifdef") }); else if (nombre === "if") pila.push({ si: verdad(l) }); else if (nombre === "elif") { const p = pila[pila.length - 1]; p.hecho = p.hecho || p.si; p.si = !p.hecho && verdad(l); } else if (nombre === "else") { const p = pila[pila.length - 1]; if (!p) falla(d.l, "#else sin su #if."); p.si = !p.si && !p.hecho; } else if (nombre === "endif") pila.pop(); else if (!activo()) continue;
      else if (nombre === "include") { const t = l[0] && l[0].k === "txt" ? l[0].v : l.slice(1, -1).map((x) => x.v ?? (x.k === "id" ? x.v : x.k)).join(""); incluye.push({ nombre: t, l: d.l }); }
      else if (nombre === "define") { const n = l[0]; if (!n || n.k !== "id") falla(d.l, "#define necesita un nombre."); let args = null, c = 1; if (l[1] && l[1].k === "(" && new RegExp(`#\\s*define\\s+${n.v}\\(`).test(texto)) { args = []; c = 2; while (l[c].k !== ")") { if (l[c].k === "id") args.push(l[c].v); c++; } c++; } const cuerpo = l.slice(c); if (cuerpo.length && cuerpo[cuerpo.length - 1].k === ";") falla(d.l, "#define no lleva punto y coma al final.", `Escribe #define ${n.v} ${cuerpo.slice(0, -1).map((x) => x.v ?? x.k).join(" ")}`); macros.set(n.v, { args, cuerpo }); }
      else if (nombre === "undef") macros.delete(l[0].v); else if (!["pragma", "error", "warning"].includes(nombre)) falla(d ? d.l : f.l, `No conozco #${nombre || ""}.`);
    }
    if (pila.length) falla(s.length ? s[s.length - 1].l : 1, "Falta un #endif."); return { s: sale, incluye };
  }

  /* ---------- Árbol: del texto a sentencias y expresiones ---------- */

  const NIVEL = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">="], ["<<", ">>"], ["+", "-"], ["*", "/", "%"]], ASIGNA = ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>="], CALIF = new Set(["const", "static", "volatile", "inline", "constexpr", "extern", "register", "PROGMEM", "IRAM_ATTR", "ICACHE_RAM_ATTR", "RTC_DATA_ATTR"]);
  function analizar(s, TT, clases) {
    let i = 0; const fin = { k: "fin", l: s.length ? s[s.length - 1].l : 1 }, ver = (n = 0) => s[i + n] || fin, es = (k, n = 0) => ver(n).k === k, esId = (v, n = 0) => ver(n).k === "id" && ver(n).v === v, tipos = new Map(Object.entries(TT.nombres)), estructuras = [], enumerados = [];
    Object.keys(clases).forEach((n) => tipos.set(n, { k: "obj", nombre: n, lib: clases[n] })); const previo = () => s[i - 1] || ver();
    const quiere = (k, ayuda) => { if (es(k)) return s[i++]; const p = previo(); if (k === ";") falla(p.l, "Falta un punto y coma.", "Va al final de cada instrucción."); if (k === "}" || es("fin")) falla(p.l, `Falta cerrar con «${k}».`, "Cada llave o paréntesis que se abre tiene que cerrarse."); falla(ver().l, `Aquí se esperaba «${k}» y hay «${ver().v ?? ver().k}».`, ayuda || ""); }, si = (k) => (es(k) ? (i++, true) : false), nombre = (que = "un nombre") => { if (!es("id")) falla(ver().l, `Aquí va ${que} y hay «${ver().v ?? ver().k}».`); return s[i++].v; };

    // ¿Empieza un tipo? Un nombre conocido seguido de otro nombre, de * o &, o de <
    const esTipo = (n = 0) => { let q = n; while (ver(q).k === "id" && CALIF.has(ver(q).v)) q++; const v = ver(q); return v.k === "id" && (["unsigned", "signed", "struct", "enum"].includes(v.v) || tipos.has(v.v)); };
    function tipo() {
      const c = { fijo: false }; let t = null, sin = null, largo = 0; for (;;) { const v = ver(); if (v.k !== "id") break; if (CALIF.has(v.v)) { c[v.v] = true; if (v.v === "const" || v.v === "constexpr") c.fijo = true; i++; continue; } if (v.v === "struct" || (v.v === "enum" && tipos.has(ver(1).v))) { i++; continue; } if (v.v === "unsigned" || v.v === "signed") { sin = v.v === "unsigned"; i++; continue; } if (v.v === "long") { largo++; i++; if (esId("int")) i++; continue; } if (!t && !largo && tipos.has(v.v)) { t = tipos.get(v.v); i++; if (v.v === "short" && esId("int")) i++; continue; } break; }
      if (largo) t = largo > 1 ? tipos.get("int64_t") : t && t.k === "float" ? t : sin ? TT.ULONG : TT.LONG; else if (sin !== null) t = !t || t.nombre === "int" ? (sin ? TT.UINT : TT.INT) : t.nombre === "char" ? ent(8, !sin, sin ? "unsigned char" : "signed char") : ent(t.bits, !sin, t.nombre); if (!t) falla(ver().l, `No conozco el tipo «${ver().v ?? ver().k}».`);
      if (es("<")) { let n = 0; do { if (es("<")) n++; if (es(">")) n--; i++; } while (n > 0); } while (esId("const")) i++; return { t, ...c };
    }
    function declarador(b) { // *, &, nombre y corchetes
      let t = b.t, ref = false, punt = false; for (;;) { if (si("*")) { punt = true; t = t.letra ? T.cstr : t.k === "void" ? { k: "punt" } : { k: "punt", de: t }; while (esId("const")) i++; } else if (si("&")) ref = true; else break; } const l = ver().l;
      if (es("(") && es("*", 1)) { i += 2; const n = nombre(); quiere(")"); quiere("("); let q = 1; while (q) { if (es("(")) q++; if (es(")")) q--; i++; } return { n, t: T.func, l }; } const n = nombre("el nombre de la variable"), dims = []; while (si("[")) { dims.push(es("]") ? null : expresion()); quiere("]"); } let progmem = Boolean(b.PROGMEM); while (esId("PROGMEM")) { i++; progmem = true; } return { n, t, ref, punt, dims, l, progmem };
    }
    const lista = () => { const l = quiere("{").l, e = []; while (!es("}")) { e.push(es("{") ? lista() : inicial()); if (!si(",")) break; } quiere("}"); return { k: "lista", e, l }; }, inicial = () => { if (es(".") && es("id", 1)) { i += 2; quiere("="); } return es("{") ? lista() : asignacion(); };
    function declaracion(b, global) { // después del tipo: una o más variables
      const vs = []; do { const d = declarador(b); d.fijo = b.fijo; d.estatica = b.static; d.rtc = b.RTC_DATA_ATTR; if (si("=")) d.ini = inicial(); else if (es("{")) d.ini = lista(); else if (es("(") && (global || d.t.k === "obj" || d.t.k !== "void")) { i++; d.args = argumentos(); } vs.push(d); } while (si(",")); quiere(";"); return { k: "var", vs, l: vs[0].l };
    }
    const argumentos = () => { const a = []; while (!es(")")) { a.push(inicial()); if (!si(",")) break; } quiere(")"); return a; };

    /* Expresiones */

    const expresion = () => { let e = asignacion(); while (si(",")) e = { k: "coma", a: e, b: asignacion(), l: e.l }; return e; };
    function asignacion() { const a = ternario(), o = ver(); if (ASIGNA.includes(o.k)) { i++; return { k: "asigna", o: o.k, a, b: inicial(), l: o.l }; } return a; }
    function ternario() { const c = binaria(0); if (!es("?")) return c; const l = s[i++].l, a = asignacion(); quiere(":"); return { k: "si", c, a, b: asignacion(), l }; }
    function binaria(n) { if (n === NIVEL.length) return unaria(); let a = binaria(n + 1); while (NIVEL[n].includes(ver().k)) { const o = s[i++]; a = { k: "bin", o: o.k, a, b: binaria(n + 1), l: o.l }; } return a; }
    function unaria() {
      const v = ver(); if (["-", "+", "!", "~", "++", "--", "&", "*"].includes(v.k)) { i++; const e = unaria(); return { k: "un", o: v.k, e, l: v.l }; }
      if (v.k === "id" && v.v === "sizeof") { i++; quiere("("); let e; if (esTipo() && !es("[", 1)) e = { k: "tam", t: tipo().t, l: v.l }; else e = { k: "tam", e: expresion(), l: v.l }; quiere(")"); return e; }
      if (v.k === "id" && v.v === "new") falla(v.l, "new no se usa aquí.", "Declara el objeto como variable global.");
      if (v.k === "(" && esTipo(1)) { let q = 1; while (ver(q).k === "id" || ver(q).k === "*") q++; if (ver(q).k === ")") { i++; const t = tipo(); while (si("*")) t.t = { k: "punt", de: t.t }; quiere(")"); return { k: "cast", t: t.t, e: unaria(), l: v.l }; } }
      return sufijo(primaria());
    }
    function primaria() {
      const v = ver(); if (v.k === "num" || v.k === "car") { i++; return { ...v }; } if (v.k === "txt") { let t = ""; while (es("txt")) t += s[i++].v; return { k: "txt", v: t, l: v.l }; } if (si("(")) { const e = expresion(); quiere(")"); return { k: "par", e, l: v.l }; }
      if (v.k === "[") return lambda(); if (v.k !== "id") falla(v.l, v.k === "fin" ? "El programa termina antes de tiempo." : `No se entiende «${v.v ?? v.k}» aquí.`, v.k === "}" ? "Puede que falte algo antes de la llave." : "");
      if (/^(static|reinterpret|const|dynamic)_cast$/.test(v.v)) { i++; quiere("<"); const t = tipo(); while (si("*")) t.t = { k: "punt", de: t.t }; quiere(">"); quiere("("); const e = expresion(); quiere(")"); return { k: "cast", t: t.t, e, l: v.l }; }
      if (tipos.has(v.v) && es("(", 1)) { i += 2; const t = tipos.get(v.v), a = argumentos(); return t.k === "obj" || t.k === "struct" || t.k === "String" ? { k: "nuevo", t, a, l: v.l } : { k: "cast", t, e: a[0], l: v.l }; } if (["unsigned"].includes(v.v)) { const t = tipo(); quiere("("); const e = expresion(); quiere(")"); return { k: "cast", t: t.t, e, l: v.l }; }
      i++; let n = v.v; while (es("::")) { i++; n += `::${nombre()}`; } return { k: "id", v: n, l: v.l };
    }
    function lambda() { const l = quiere("[").l; while (!es("]")) i++; i++; const ps = es("(") ? parametros() : []; return { k: "lambda", ps, c: bloque(), l }; }
    function sufijo(e) { for (;;) { const l = ver().l; if (si("[")) { const n = expresion(); quiere("]"); e = { k: "ind", e, i: n, l }; } else if (si("(")) e = { k: "llama", f: e, a: argumentos(), l }; else if (es(".") || es("->")) { i++; e = { k: "campo", e, n: nombre(), l }; } else if (es("++") || es("--")) e = { k: "post", o: s[i++].k, e, l }; else return e; } }

    /* Sentencias */

    function bloque() { const l = quiere("{").l, c = []; while (!es("}")) { if (es("fin")) falla(l, "Esta llave { quedó sin cerrar.", "Revisa que cada { tenga su }."); c.push(sentencia()); } i++; return { k: "bloque", c, l }; }
    function sentencia() {
      const v = ver(), l = v.l; if (v.k === "{") return bloque(); if (si(";")) return { k: "nada", l };
      if (v.k === "id") switch (v.v) {
        case "if": { i++; quiere("(", "La condición de un if va entre paréntesis."); const c = expresion(); quiere(")"); if (es(";")) falla(l, "Hay un punto y coma justo después del if.", "Así el if no manda nada: bórralo."); const a = sentencia(); let b = null; if (esId("else")) { i++; b = sentencia(); } return { k: "if", c, a, b, l }; }
        case "while": { i++; quiere("("); const c = expresion(); quiere(")"); return { k: "while", c, a: sentencia(), l }; }
        case "do": { i++; const a = sentencia(); if (!esId("while")) falla(ver().l, "A este do le falta su while."); i++; quiere("("); const c = expresion(); quiere(")"); quiere(";"); return { k: "do", c, a, l }; }
        case "for": { i++; quiere("("); let ini = null; if (es(";")) i++; else if (esTipo()) { const g = i, b = tipo(), d = declarador(b); if (si(":")) { const e = expresion(); quiere(")"); return { k: "cada", d, e, a: sentencia(), l }; } i = g; ini = declaracion(tipo()); } else { ini = { k: "expr", e: expresion(), l }; quiere(";", "Las tres partes de un for se separan con punto y coma."); } const c = es(";") ? null : expresion(); quiere(";", "Las tres partes de un for se separan con punto y coma."); const p = es(")") ? null : expresion(); quiere(")"); return { k: "for", ini, c, p, a: sentencia(), l }; }
        case "switch": { i++; quiere("("); const e = expresion(); quiere(")"); quiere("{"); const cs = []; while (!es("}")) { if (esId("case")) { i++; const q = ternario(); quiere(":"); cs.push({ v: q, c: [], l: q.l }); } else if (esId("default")) { i++; quiere(":"); cs.push({ v: null, c: [] }); } else { if (!cs.length) falla(ver().l, "Dentro de un switch se empieza con case."); cs[cs.length - 1].c.push(sentencia()); } } i++; return { k: "switch", e, cs, l }; }
        case "break": case "continue": i++; quiere(";"); return { k: v.v, l }; case "return": { i++; const e = es(";") ? null : inicial(); quiere(";"); return { k: "return", e, l }; } case "struct": if (es("{", 2)) return estructura(); break; case "enum": if (!tipos.has(ver(1).v)) { enumeracion(); return { k: "nada", l }; } break; case "goto": falla(l, "goto no se admite.", "Usa un bucle o una función."); break; default:
      }
      if (esTipo() && !es("(", 1) && !es(".", 1) && !es("::", 1)) return declaracion(tipo()); const e = expresion(); quiere(";"); return { k: "expr", e, l };
    }
    // char* t es lo mismo que char t[]: se puede escribir en él
    function parametros() { quiere("("); const ps = []; if (esId("void") && es(")", 1)) i++; while (!es(")")) { const b = tipo(); if (es(",") || es(")")) ps.push({ n: `_${ps.length}`, t: b.t }); else { const d = declarador(b); d.fijo = b.fijo; if (d.punt && b.t.letra && !b.fijo && !d.dims.length) { d.t = b.t; d.punt = false; d.dims = [null]; } if (si("=")) d.ini = asignacion(); ps.push(d); } if (!si(",")) break; } quiere(")"); return ps; }
    function enumeracion() { i++; const clase = esId("class"); if (clase) i++; const n = es("id") ? nombre() : null; let base = TT.INT; if (si(":")) base = tipo().t; quiere("{"); const t = { ...base, nombre: n || "enum", enumerado: true }; if (n) tipos.set(n, t); while (!es("}")) { const l = ver().l, q = nombre(); let v = null; if (si("=")) v = ternario(); enumerados.push({ n: clase ? `${n}::${q}` : q, v, t, l, primero: enumerados.length === 0 || enumerados[enumerados.length - 1].t !== t }); if (!si(",")) break; } quiere("}"); quiere(";", "La lista de un enum termina con };"); }
    function estructura() { const l = ver().l; i++; const n = nombre(), t = { k: "struct", nombre: n, campos: [], metodos: [] }; tipos.set(n, t); quiere("{"); while (!es("}")) { if (["public", "private", "protected"].includes(ver().v) && es(":", 1)) { i += 2; continue; } if (esId(n) && es("(", 1)) { i++; const ps = parametros(); const ini = []; if (si(":")) do { const q = nombre(); quiere("("); ini.push([q, argumentos()[0]]); } while (si(",")); t.crear = { n, ps, ini, c: bloque(), l: ver().l, r: T.void }; si(";"); continue; } const b = tipo(), g = i; const d = declarador(b); if (es("(")) { const ps = parametros(); while (esId("const")) i++; t.metodos.push({ n: d.n, ps, c: bloque(), r: d.t, l: d.l }); si(";"); continue; } i = g; declaracion(b).vs.forEach((c) => t.campos.push(c)); } i++; estructuras.push(t); if (es("id")) { const d = declaracion({ t }); return d; } quiere(";", "Un struct termina con };"); return { k: "nada", l }; }

    const arbol = []; while (i < s.length) {
      const v = ver(), l = v.l; if (si(";")) continue; if (v.k === "}") falla(l, "Hay una llave } de más.", "Revisa si una función se cerró antes de tiempo.");
      if (esId("enum") && !tipos.has(ver(1).v)) { enumeracion(); continue; } if ((esId("struct") || esId("class")) && es("{", 2)) { arbol.push(estructura()); continue; } if (esId("typedef")) { i++; if (esId("struct")) { i++; if (es("id")) i++; const g = i, n = {}; i = g - 1; s[i] = { k: "id", v: "§", l }; i--; s[i] = { k: "id", v: "struct", l }; let q = i; while (s[q].k !== "}") q++; n.v = s[q + 1].v; s[i + 1].v = n.v; s.splice(q + 1, 1); arbol.push(estructura()); } else { const b = tipo(), d = declarador(b); tipos.set(d.n, d.t); quiere(";"); } continue; } if (esId("using")) { while (!si(";")) i++; continue; }
      if (esId("ISR") && es("(", 1)) { i += 2; const n = nombre(); quiere(")"); arbol.push({ k: "func", n: `ISR_${n}`, isr: n, ps: [], r: T.void, c: bloque(), l }); continue; }
      if (!esTipo()) falla(l, v.k === "id" ? `«${v.v}» no puede ir suelto aquí.` : `No se entiende «${v.v ?? v.k}» fuera de una función.`, v.k === "id" && es("(", 1) ? "Las instrucciones van dentro de setup() o loop(). Si querías crear una función, escribe antes su tipo, por ejemplo void." : "Fuera de las funciones solo se declaran variables, constantes y funciones.");
      const b = tipo(), g = i, d = declarador(b); if (es("(")) { const q = i; let n = 0; do { if (es("(")) n++; if (es(")")) n--; i++; } while (n > 0 && i < s.length); const cuerpo = es("{"), prototipo = es(";") && (() => { let j = q + 1; if (s[j].k === ")") return b.t.k !== "obj" && b.t.k !== "struct"; const w = i; i = j; const r = esTipo(); i = w; return r; })(); i = q; if (cuerpo || prototipo) { const ps = parametros(); if (prototipo) { i++; continue; } arbol.push({ k: "func", n: d.n, r: d.t, ps, c: bloque(), l: d.l }); continue; } } i = g; arbol.push({ ...declaracion(b, true), global: true });
    }
    return { arbol, estructuras, enumerados, tipos };
  }

  return { ErrorSketch, falla, T, tiposDe, esNum, esTexto, nombreTipo, bytes, preprocesar, analizar, ent };
})();
if (typeof module !== "undefined") module.exports = CalculoArduino;
