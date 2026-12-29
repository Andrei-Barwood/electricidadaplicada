/* La red del laboratorio de electrónica: un router WiFi y los equipos que se conectan a él. Todo ocurre dentro del simulador:
   nada sale a la red de verdad, y los equipos y sus direcciones son inventados.
   Un equipo es { nombre, ip, mac, puertos }. Cada puerto atiende pedidos HTTP o abre una conexión con dos lados. Los mensajes
   demoran unos milisegundos y quedan anotados en trafico, como los vería alguien que escucha la misma red. */
const RedElectronica = (() => {
  "use strict";

  // Una conexión TCP: lo que un lado envía le llega al otro en orden, mientras los dos sigan conectados
  class Conexion {
    constructor(red, a, z, puerto, tls) { Object.assign(this, { red, puerto, tls, abierta: true, lados: [{ h: a, recibe: null, corta: null, prox: 0 }, { h: z, recibe: null, corta: null, prox: 0 }] }); }
    envia(lado, dato, texto) {
      const { red } = this, de = this.lados[lado], a = this.lados[1 - lado]; if (!this.abierta) return false; red.anota(de.h, a.h, this.puerto, texto ?? String(dato), this.tls); if (!red.conectado(de.h)) return true; // el que envía aún no sabe que se cortó
      const t = Math.max(a.prox, red.b.t + red.demora()); a.prox = t + 1e-5; red.b.en(t, () => { if (this.abierta && red.conectado(a.h) && red.conectado(de.h) && a.recibe) a.recibe(dato); }); return true;
    }
    cierra(lado, limpia = true) { if (!this.abierta) return; this.abierta = false; const a = this.lados[1 - lado]; this.red.b.en(this.red.b.t + this.red.demora(), () => { if (a.corta) a.corta(limpia); }); }
  }

  class Red {
    constructor(b) { Object.assign(this, { b, hosts: new Map(), nombres: new Map(), trafico: [], n: 0, version: 0, semilla: 7717, radios: new Map(), desvios: new Map() }); }
    get router() { for (const p of this.b.partes.values()) if (p.tipo === "router") return p; return null; }
    get activa() { const r = this.router; return Boolean(r && !r.o.apagado); }
    azar() { this.semilla = (this.semilla * 48271) % 2147483647; return this.semilla / 2147483647; }
    demora() { return 0.0015 + this.azar() * 0.003; }
    // Un equipo nuevo. Los que no son placas quedan conectados mientras el router funcione
    equipo(nombre, { ip, mac, afuera = false, dominio } = {}) { this.n++; const h = { nombre, ip: ip || `192.168.1.${20 + this.n}`, mac: mac || `02:00:5E:10:00:${(16 + this.n).toString(16).toUpperCase()}`, puertos: new Map(), dentro: true, afuera }; this.hosts.set(h.ip, h); if (dominio) this.nombres.set(dominio, h); return h; }
    quitar(h) { if (this.hosts.get(h.ip) === h) this.hosts.delete(h.ip); h.dentro = false; h.puertos.clear(); }
    conectado(h) { return Boolean(h && h.dentro && !h.caido && this.activa && !(h.afuera && this.router.o.sinInternet)); }
    busca(dir) { return this.desvios.get(dir) || this.hosts.get(dir) || this.nombres.get(dir) || null; }
    // ESP-NOW: de radio a radio por dirección MAC, sin router. Solo llega si el otro está despierto, en el mismo canal y con la misma llave
    radia(r, mac, dato, llave, fin) { const { b } = this, z = this.radios.get(mac); r.m.txHasta = b.t + 0.0015; b.en(r.m.txHasta, () => {}); this.anota({ nombre: r.nombre }, z ? z.nombre : mac, "ESP-NOW", dato.texto, Boolean(llave)); this.ultima = { r, mac, dato, llave }; b.en(b.t + 0.0015, () => { const q = this.radios.get(mac), par = q && q.pares.get(r.mac), bien = Boolean(q && q.canal === r.canal && (par && par.llave ? par.llave : null) === (llave || null)); if (bien) q.recibe(r.mac, dato); if (fin) fin(bien); }); }
    repite() { const u = this.ultima; if (!u) return false; this.radia({ ...u.r, nombre: "Desconocido", m: {} }, u.mac, u.dato, u.llave, null); return true; }
    anota(de, a, puerto, texto, tls) { this.trafico.push({ t: this.b.t, de: de.nombre, a: typeof a === "string" ? a : a.nombre, puerto, texto: tls ? "" : String(texto).replace(/\s+/g, " ").slice(0, 220), tls: Boolean(tls), largo: String(texto).length }); if (this.trafico.length > 60) this.trafico.splice(0, 20); this.version++; }
    // Pedido HTTP completo. fin recibe { codigo, tipo, cuerpo }, o null si nadie contestó a tiempo
    http(de, { dir, puerto = 80, metodo = "GET", ruta = "/", cuerpo = "", cabeceras = {}, tls = false, plazo = 5, cert = null }, fin) {
      let listo = false; const { b } = this, z = this.busca(dir), termina = (r) => { if (listo) return; listo = true; fin(r); }; b.en(b.t + plazo, () => termina(null)); if (!this.conectado(de)) return; this.anota(de, z || dir, puerto, `${metodo} ${ruta}${cuerpo ? `  ${cuerpo}` : ""}`, tls); if (!z) return;
      b.en(b.t + this.demora(), () => { if (!this.conectado(z) || !this.conectado(de)) return; const s = z.puertos.get(puerto); if (!s) { b.en(b.t + this.demora(), () => termina({ codigo: 0, tipo: "", cuerpo: "" })); return; }
        s({ metodo, ruta, cuerpo, cabeceras, de, cert }, (codigo, tipo, texto, cab = {}) => { this.anota(z, de, puerto, `${codigo}  ${texto}`, tls); b.en(b.t + this.demora(), () => { if (this.conectado(de)) termina({ codigo, tipo, cuerpo: texto, cabeceras: cab }); }); }); });
    }
    // Conexión que queda abierta. alAbrir recibe la conexión, o null si el otro no está
    conectar(de, dir, puerto, alAbrir, { tls = false, plazo = 3, cert = null } = {}) {
      let listo = false; const { b } = this, z = this.busca(dir), termina = (c) => { if (listo) return; listo = true; alAbrir(c); }; b.en(b.t + plazo, () => termina(null)); if (!this.conectado(de) || !z) return;
      b.en(b.t + 2 * this.demora(), () => { if (!this.conectado(z) || !this.conectado(de)) return; const s = z.puertos.get(puerto); if (!s) { termina(null); return; } const c = new Conexion(this, de, z, puerto, tls); c.cert = cert; if (s(c, 1) === false) { termina(null); return; } termina(c); });
    }
  }

  const argumentos = (t) => Object.fromEntries(String(t || "").split("&").filter(Boolean).map((x) => { const [k, ...v] = x.split("="), d = (s) => { try { return decodeURIComponent(s.replace(/\+/g, " ")); } catch (e) { return s; } }; return [d(k), d(v.join("="))]; }));

  return { Red, Conexion, argumentos };
})();
if (typeof module !== "undefined") module.exports = RedElectronica;
