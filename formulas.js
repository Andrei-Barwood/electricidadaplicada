/* Compone fórmulas matemáticas en jsPDF a partir de una notación tipo LaTeX: \frac{}{}, \sqrt{}, _{}, ^{}, \text{},
   letras griegas y operadores. La fuente va incrustada (vendor/fuente-formulas.js), así el resultado no depende del visor. */
const Formulas = (() => {
  "use strict";

  const MM = 0.3528; // un punto en milímetros
  const SIMBOLOS = { alpha: "α", beta: "β", gamma: "γ", delta: "δ", Delta: "Δ", epsilon: "ε", varepsilon: "ε", eta: "η", theta: "θ", kappa: "κ", lambda: "λ", mu: "μ", pi: "π", rho: "ρ", sigma: "σ", Sigma: "Σ", tau: "τ", varphi: "φ", phi: "ϕ", Phi: "Φ", omega: "ω", Omega: "Ω", infty: "∞", cdot: "·", times: "×", le: "≤", ge: "≥", approx: "≈", ne: "≠", pm: "±", sum: "∑", int: "∫", rightarrow: "→", in: "∈" };
  const RELACION = new Set(["le", "ge", "approx", "ne", "rightarrow", "in"]), BINARIO = new Set(["cdot", "times", "pm"]), FUNCION = new Set(["ln", "log", "cos", "tan", "sen", "arctan", "arccos", "max", "min", "exp", "tanh"]);

  /* ---------- Lectura ---------- */

  function leer(s) {
    let i = 0;
    const grupo = () => { if (s[i] === "{") { i++; const l = lista("}"); i++; return l; } return [atomo()]; };
    function atomo() {
      const c = s[i];
      if (c === "\\") {
        const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i)); i += m[0].length; const n = m[1]; if (/[A-Za-z]/.test(n)) while (s[i] === " ") i++;
        if (n === "frac") { const a = grupo(), b = grupo(); return { t: "frac", a, b }; }
        if (n === "sqrt") return { t: "raiz", a: grupo() };
        if (n === "text") { let k = 0, j = i + 1; for (; j < s.length; j++) { if (s[j] === "{") k++; else if (s[j] === "}") { if (!k) break; k--; } } const x = s.slice(i + 1, j); i = j + 1; return { t: "letra", x, f: "normal" }; }
        if (n === ",") return { t: "aire", w: 0.18 }; if (n === ";" || n === " ") return { t: "aire", w: 0.33 }; if (n === "quad") return { t: "aire", w: 1 };
        if (FUNCION.has(n)) return { t: "letra", x: n, f: "normal", fun: true };
        if (n in SIMBOLOS) return { t: "simbolo", x: SIMBOLOS[n], n };
        return { t: "letra", x: n, f: "normal" };
      }
      if (c === "{") return { t: "grupo", a: grupo() };
      if (c === "(" || c === "[") { const cierre = c === "(" ? ")" : "]"; i++; const a = lista(cierre); i++; return { t: "par", a, x: c, y: cierre }; }
      if (/[0-9]/.test(c)) { const m = /^[0-9][0-9.,]*[0-9]|^[0-9]/.exec(s.slice(i)); i += m[0].length; return { t: "letra", x: m[0], f: "normal" }; }
      i++;
      if (c === "=" || c === "<" || c === ">") return { t: "rel", x: c }; if (c === "+") return { t: "bin", x: "+" }; if (c === "-") return { t: "bin", x: "−" };
      return { t: "letra", x: c, f: /[A-Za-z]/.test(c) ? "italic" : "normal" };
    }
    function lista(fin) {
      const l = [];
      while (i < s.length && s[i] !== fin) {
        if (s[i] === " ") { i++; continue; }
        if (s[i] === "_" || s[i] === "^") { const k = s[i++], g = grupo(), u = l[l.length - 1]; if (u && u.t === "indice") u[k === "_" ? "sub" : "sup"] = g; else l.push({ t: "indice", a: l.pop() || { t: "letra", x: "", f: "normal" }, [k === "_" ? "sub" : "sup"]: g }); continue; }
        l.push(atomo());
      }
      return l;
    }
    return lista(null);
  }

  function preparar(doc) {
    [["normal", "FormulasEA.ttf"], ["italic", "FormulasEA-italic.ttf"]].forEach(([e, n]) => { doc.addFileToVFS(n, window.FUENTE_FORMULAS[e]); doc.addFont(n, "formulas", e); });
  }

  /* ---------- Composición: cada caja es { w, h (sobre la línea base), d (bajo ella), dibujar(x, y) } en mm ---------- */

  function componer(doc, fuente, tam) {
    const letra = (x, f, z) => { const fam = ["formulas", f === "italic" ? "italic" : "normal"]; doc.setFont(...fam); doc.setFontSize(z); const w = doc.getTextWidth(x); return { w: w + (f === "italic" ? z * MM * 0.03 : 0), h: z * MM * (/^[a-z.,ρημπσωαετκ]+$/.test(x) && !/[bdfhklt]/.test(x) ? 0.47 : 0.69), d: z * MM * (/[gjpqy,()ρφμβηγ]/.test(x) ? 0.21 : 0.01), dibujar(px, py) { doc.setFont(...fam); doc.setFontSize(z); doc.text(x, px, py); } }; };
    const aire = (w) => ({ w, h: 0, d: 0, dibujar() {} });
    const fila = (cajas) => ({ w: cajas.reduce((s, c) => s + c.w, 0), h: Math.max(0, ...cajas.map((c) => c.h)), d: Math.max(0, ...cajas.map((c) => c.d)), dibujar(x, y) { cajas.forEach((c) => { c.dibujar(x, y); x += c.w; }); } });
    const raya = (x1, y1, x2, y2, g) => { doc.setDrawColor(40); doc.setLineWidth(g); doc.line(x1, y1, x2, y2); };
    const lista = (l, z) => {
      const em = z * MM, c = [];
      l.forEach((n, i) => {
        const previo = l[i - 1], unario = !previo || ["rel", "bin"].includes(previo.t) || (previo.t === "simbolo" && (RELACION.has(previo.n) || BINARIO.has(previo.n)));
        const rel = n.t === "rel" || (n.t === "simbolo" && RELACION.has(n.n)), bin = !unario && (n.t === "bin" || (n.t === "simbolo" && BINARIO.has(n.n))), a = rel ? 0.28 : bin ? 0.2 : 0;
        if (a) c.push(aire(a * em)); c.push(caja(n, z)); if (a) c.push(aire(a * em));
        const fun = n.fun || (n.t === "indice" && n.a.fun); if (fun && l[i + 1] && l[i + 1].t !== "par") c.push(aire(0.14 * em));
      });
      return fila(c);
    };
    function caja(n, z) {
      const em = z * MM, chico = Math.max(5.2, z * 0.7);
      if (n.t === "letra") return letra(n.x, n.f, z);
      if (n.t === "rel" || n.t === "bin") return letra(n.x, "normal", z);
      if (n.t === "simbolo") return n.n === "sum" || n.n === "int" ? letra(n.x, "normal", z * 1.3) : letra(n.x, /[a-z]/.test(n.n[0]) && n.x >= "α" && n.x <= "ω" ? "italic" : "normal", z);
      if (n.t === "aire") return aire(n.w * em);
      if (n.t === "grupo") return lista(n.a, z);
      if (n.t === "indice") {
        const b = caja(n.a, z), s = n.sub && lista(n.sub, chico), p = n.sup && lista(n.sup, chico), bajo = 0.17 * em + (b.d > 0.3 * em ? b.d * 0.7 : 0), alto = Math.max(0.36 * em, b.h - 0.32 * em);
        return { w: b.w + Math.max(s ? s.w : 0, p ? p.w : 0) + 0.05 * em, h: Math.max(b.h, p ? alto + p.h : 0), d: Math.max(b.d, s ? bajo + s.d : 0), dibujar(x, y) { b.dibujar(x, y); if (s) s.dibujar(x + b.w + 0.02 * em, y + bajo); if (p) p.dibujar(x + b.w + 0.03 * em, y - alto); } };
      }
      if (n.t === "frac") {
        const a = lista(n.a, z), b = lista(n.b, z), w = Math.max(a.w, b.w) + 0.3 * em, eje = 0.25 * em, g = 0.16 * em;
        return { w: w + 0.12 * em, h: eje + g + a.d + a.h, d: b.h + b.d + g - eje, dibujar(x, y) { x += 0.06 * em; a.dibujar(x + (w - a.w) / 2, y - eje - g - a.d); b.dibujar(x + (w - b.w) / 2, y - eje + g + b.h); raya(x, y - eje, x + w, y - eje, 0.18); } };
      }
      if (n.t === "raiz") {
        const a = lista(n.a, z), h = a.h + 0.14 * em, q = 0.55 * em;
        return { w: a.w + q + 0.12 * em, h: h + 0.05 * em, d: a.d, dibujar(x, y) { raya(x, y - h * 0.38, x + q * 0.28, y - h * 0.48, 0.15); raya(x + q * 0.28, y - h * 0.48, x + q * 0.55, y + a.d, 0.32); raya(x + q * 0.55, y + a.d, x + q * 0.9, y - h, 0.15); raya(x + q * 0.9, y - h, x + q + a.w + 0.08 * em, y - h, 0.18); a.dibujar(x + q, y); } };
      }
      // Paréntesis: tipográficos si el contenido es de una línea, dibujados si es más alto
      const a = lista(n.a, z);
      if (a.h < 0.95 * em && a.d < 0.4 * em) return fila([letra(n.x, "normal", z), a, letra(n.y, "normal", z)]);
      const p = 0.3 * em, arriba = a.h + 0.05 * em, abajo = a.d + 0.05 * em, alto = arriba + abajo;
      const curva = (x, y, s) => { doc.setDrawColor(40); doc.setLineWidth(0.2); if (n.x === "[") { const k = x + (s > 0 ? 0 : p * 0.5); doc.line(k, y - arriba, k, y + abajo); doc.line(k, y - arriba, k + s * p * 0.5, y - arriba); doc.line(k, y + abajo, k + s * p * 0.5, y + abajo); } else { const k = x + (s > 0 ? p * 0.8 : 0); doc.lines([[-s * p, alto * 0.3, -s * p, alto * 0.7, 0, alto]], k, y - arriba); } };
      return { w: a.w + 2 * p, h: arriba, d: abajo, dibujar(x, y) { curva(x, y, 1); a.dibujar(x + p, y); curva(x + p + a.w + 0.06 * em, y, -1); } };
    }
    return lista(leer(fuente), tam);
  }

  return { componer, preparar };
})();
