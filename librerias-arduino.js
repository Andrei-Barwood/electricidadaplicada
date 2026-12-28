/* Librerías que pueden incluir los sketches del laboratorio. Cada una declara sus clases y funciones para el compilador, y
   hace[Clase](m, ...args) crea el objeto que las cumple sobre la placa m (placa-arduino.js).
   Las que hablan con un módulo comprueban en el circuito su alimentación y sus líneas antes de responder. */
const LibreriasArduino = (() => {
  "use strict";
  const LISTA = [];
  return { LISTA };
})();
if (typeof module !== "undefined") module.exports = LibreriasArduino;
