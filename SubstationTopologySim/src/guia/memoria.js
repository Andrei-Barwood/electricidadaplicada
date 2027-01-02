/**
 * Memoria - SubstationTopologySim
 * Hasta dónde va cada montaje guiado, en este navegador. Sin almacenamiento la guía funciona igual; solo que no recuerda.
 */

const LLAVE = 'ea-subestaciones';

/** @param {Storage|null} almacen */
export function crearMemoria(almacen) {
  let d = {}; try { d = JSON.parse(almacen.getItem(LLAVE)) || {}; } catch (e) { /* sin almacenamiento, o algo que no es nuestro */ }
  const guias = d.guias && typeof d.guias === 'object' && !Array.isArray(d.guias) ? d.guias : {}, hechas = new Set(Array.isArray(d.hechas) ? d.hechas : []); let { modo, ultima } = d;
  const escribir = () => { try { almacen.setItem(LLAVE, JSON.stringify({ modo, ultima, guias, hechas: [...hechas] })); } catch (e) { /* lleno o bloqueado */ } };
  return {
    leer: (clave) => guias[clave] || null,
    guardar(clave, { n, omitidas, terminado }) { guias[clave] = { n, omitidas }; if (terminado) hechas.add(clave); escribir(); },
    hecha: (clave) => hechas.has(clave),
    get modo() { return modo === 'libre' || modo === 'guiado' ? modo : null; },
    get ultima() { return typeof ultima === 'string' ? ultima : null; },
    recordar(m, clave) { modo = m; ultima = clave; escribir(); }
  };
}
