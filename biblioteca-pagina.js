/* Página de la biblioteca hospitalaria. Los textos están en biblioteca-hospital.js. */
(() => {
  "use strict";

  const B = BibliotecaHospital, usos = new Map(B.REFS.map((r) => [r.n, []])); CasosHospital.TODOS.forEach((c) => B.deCaso(c).forEach((r) => usos.get(r.n).push(c)));
  const casos = (l) => (l.length ? `<p class="casos"><small>${l.length === 1 ? "Un caso" : `${l.length} casos`}:</small> ${l.slice(0, 12).map((c) => `<a href="hospital.html#${c.id}">${c.id}</a>`).join("")}${l.length > 12 ? "<small>y más</small>" : ""}</p>` : "");
  document.getElementById("biblioteca").innerHTML = B.GRUPOS.map((g, i) => `<section><h2>${g}</h2><ul class="refs">${B.REFS.filter((r) => r.grupo === i).map((r) => `<li id="r${r.n}"><b>${r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${r.cita}</a>` : r.cita}</b> <small>${r.autor}. ${r.acceso}</small><p>${r.aporta}</p><p>${r.chile}</p>${casos(usos.get(r.n))}</li>`).join("")}</ul></section>`).join("");
  document.getElementById("glosario").innerHTML = `<thead><tr><th scope="col">Electricidad</th><th scope="col">Medicina</th><th scope="col">Redes</th><th scope="col">Qué comparten</th></tr></thead><tbody>${B.GLOSARIO.map((q) => `<tr>${q.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody>`;
  if (/^#r\d+$/.test(location.hash)) { const n = document.querySelector(location.hash); if (n) n.scrollIntoView(); }
})();
