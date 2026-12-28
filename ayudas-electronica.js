/* Ayudas para escribir la revisión de los proyectos del laboratorio de electrónica: qué se vio, cuánto se mantuvo y qué está
   unido con qué. Lo visto vale mientras no cambien el montaje ni el programa. */
const AyudasElectronica = (() => {
  "use strict";
  const entre = (v, a, b) => v >= a && v <= b, micro = (b, id = "u1") => b.parte(id).micro, coma = (v, d = 0) => v.toLocaleString("es-CL", { maximumFractionDigits: d }), corre = (b, id) => Boolean(micro(b, id).it) && !micro(b, id).error && micro(b, id).encendida;
  const libro = (b) => { const l = b.vistas, m = b.micros; if (l && l._version === b.version && l._inicios.length === m.length) { let igual = true; for (let i = 0; igual && i < m.length; i++) igual = l._inicios[i] === m[i].t0; if (igual) return l; } return (b.vistas = { _version: b.version, _inicios: m.map((q) => q.t0) }); };
  const vio = (b, clave) => { libro(b)[clave] = true; }, visto = (b, ...claves) => { const l = libro(b); return claves.every((c) => l[c]); };
  // La condición tiene que mantenerse un rato: una lectura al aire puede acertar por casualidad
  const sostiene = (b, clave, cumple, seg = 0.4) => { const m = (b.desde = b.desde || {}); if (!cumple) { m[clave] = null; return; } if (m[clave] === null || m[clave] === undefined) m[clave] = b.t; if (b.t - m[clave] >= seg) vio(b, clave); };
  // ¿Hace cuánto que un valor no cambia? Sirve para esperar que algo se asiente
  const estable = (b, clave, valor) => { const m = (b.quietos = b.quietos || {}), q = m[clave]; if (!q || q.valor !== valor) { m[clave] = { valor, t: b.t }; return 0; } return b.t - q.t; };
  const unidos = (b, parte, x, y) => { const [i, j] = b.parte(parte).c.patas.map((k) => b.nodo(`${parte}.${k}`)), [u, v] = [b.nodo(x), b.nodo(y)]; return i !== undefined && u !== undefined && u !== v && ((i === u && j === v) || (i === v && j === u)); };
  // Para lo que incluye reiniciar la placa: esto sobrevive a un corte y se borra solo si cambia el montaje o el programa
  const cuaderno = (b) => { let k = b.version; for (const m of b.micros) k = k * 31 + m.codigo.length; return b.cuaderno && b.cuaderno.k === k ? b.cuaderno : (b.cuaderno = { k }); }, anota = (b, c) => { cuaderno(b)[c] = true; }, anotado = (b, ...l) => l.every((c) => cuaderno(b)[c]);
  return { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable };
})();
if (typeof module !== "undefined") module.exports = AyudasElectronica;
