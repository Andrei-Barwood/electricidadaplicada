/* Laboratorio de electrónica, bloque 9: control, potencia y automatización. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica9 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const cerca = (v, meta, e) => Math.abs(v / meta - 1) <= e, fija = (b, c) => { (b.fijas = b.fijas || {})[c] = true; }, fijo = (b, ...l) => l.every((c) => b.fijas && b.fijas[c]);

  const MODOS81 = ["Todo o nada", "P", "PI", "PID", "Escalón", "Relé"], vivo81 = (b) => { const h = b.parte("h1").s; if (h.t === undefined) return b.l81 || []; const l = (b.l81 = b.l81 || []); if (!l.length || b.t / 60 - l[l.length - 1][0] > 0.1) { l.push([b.t / 60, h.t]); if (l.length > 600) l.splice(0, 200); } return l; };
  // Corre el mismo montaje y el mismo programa en una copia fría, en el modo pedido
  function ensayo81(b, modo, seg) { const c = b.copia(), h = c.parte("h1"), l = []; c.partes.forEach((p) => { p.s = {}; p.dano = null; }); h.o.aire = 0; c.rearmar(); c.micros[0].cargar(b.micros[0].codigo); c.avanzar(100); c.micros[0].serie.recibir(String(modo)); for (let t = 0; t <= seg; t += 3) { l.push([t / 60, h.s.t]); c.avanzar(3000); } return l; }
  // Ganancia, retardo y constante de tiempo, con los instantes en que cumple 28,3 % y 63,2 % del salto
  function planta81(l, amb) { const fin = l[l.length - 1][1] - amb, en = (f) => { const k = l.findIndex((x) => x[1] - amb >= f * fin), [a, z] = [l[k - 1], l[k]]; return 60 * (a[0] + ((f * fin + amb - a[1]) / (z[1] - a[1])) * (z[0] - a[0])); }, t1 = en(0.283), t2 = en(0.632), T = 1.5 * (t2 - t1), L = Math.max(1, t2 - T), K = fin / 0.5, kp = (1.2 * T) / (K * L); return { K, T, L, kp, ki: kp / (2 * L), kd: kp * 0.5 * L }; }
  function rele81(l) { const z = l.slice(Math.floor(l.length * 0.5)), v = z.map((x) => x[1]), a = (Math.max(...v) - Math.min(...v)) / 2, m = (Math.max(...v) + Math.min(...v)) / 2, c = []; z.forEach((x, i) => { if (i && z[i - 1][1] < m && x[1] >= m) c.push(x[0] * 60); }); const Tu = c.length > 1 ? (c[c.length - 1] - c[0]) / (c.length - 1) : 60, Ku = (4 * 0.5) / (Math.PI * a), kp = 0.6 * Ku; return { a, Tu, Ku, kp, ki: (2 * kp) / Tu, kd: (kp * Tu) / 8 }; }
  const TERMO = `// Control de temperatura: todo o nada, P, PI y PID
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const int CALEFACTOR = 6, SENSOR = A0;
const unsigned long CADA = 1000;            // un cálculo por segundo, y una ventana de potencia por segundo
const float LIMITE = 80;                    // sobre esto el programa apaga, pase lo que pase

float Kp = 0.09, Ki = 0.0016, Kd = 0.9;     // salida de 0 a 1, por °C
float meta = 60, T = 20, salida = 0, integral = 0, antes = NAN, sube = 0;
byte modo = 3;                              // 0 todo o nada, 1 P, 2 PI, 3 PID, 4 escalón, 5 relé
unsigned long reloj = 0;
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);

float leer() {
  long suma = 0;
  for (int i = 0; i < 16; i++) suma += analogRead(SENSOR);
  float n = suma / 16.0, r = 10000 * n / (1023 - n);
  return 1 / (1 / 298.15 + log(r / 10000) / 3950) - 273.15;
}

void controlar() {
  float e = meta - T;
  if (isnan(antes)) antes = T;
  sube = 0.8 * sube + 0.2 * (T - antes);    // °C por segundo, suavizados
  antes = T;
  if (modo == 0) {                          // con 1 °C de margen, para no conmutar a cada rato
    if (e > 0.5) salida = 1;
    if (e < -0.5) salida = 0;
  } else if (modo == 4) {
    salida = 0.5;
  } else if (modo == 5) {
    salida = e > 0 ? 1 : 0;
  } else {
    float u = Kp * e + integral;
    if (modo == 3) u -= Kd * sube;          // derivada de la medida, no del error
    if (modo >= 2) {
      bool llena = (u > 1 && e > 0) || (u < 0 && e < 0);
      if (!llena) integral += Ki * e;
    }
    salida = constrain(u, 0, 1);
  }
  if (T > LIMITE && modo != 4) salida = 0;
}

void mostrar() {
  pantalla.clearDisplay();
  pantalla.setTextSize(2);
  pantalla.setCursor(0, 0);
  pantalla.print(T, 1);
  pantalla.print(" C");
  pantalla.setTextSize(1);
  pantalla.setCursor(0, 24);
  pantalla.print("Meta ");
  pantalla.print(meta, 0);
  pantalla.print("   modo ");
  pantalla.print(modo);
  pantalla.drawRect(0, 40, 128, 12, SSD1306_WHITE);
  pantalla.fillRect(2, 42, salida * 124, 8, SSD1306_WHITE);
  pantalla.display();
}

void setup() {
  Serial.begin(9600);
  pinMode(CALEFACTOR, OUTPUT);
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
  pantalla.setTextColor(SSD1306_WHITE);
}

void loop() {
  if (Serial.available()) {                 // un número del 0 al 5 cambia de modo
    int c = Serial.read();
    if (c >= '0' && c <= '5') { modo = c - '0'; integral = 0; }
  }
  unsigned long t = millis();
  if (t - reloj >= CADA) {
    reloj += CADA;
    T = leer();
    controlar();
    mostrar();
  }
  digitalWrite(CALEFACTOR, t - reloj < salida * CADA);                // prendido una fracción de cada segundo
  delay(10);
}
`;

  return [
    {
      n: 81, id: "pid-temperatura", t: "Control PID de temperatura", placa: 400, largo: 0.5,
      o: "Lleva un bloque a 60 °C y mantenlo ahí, aunque le llegue viento.",
      partes: [["u1", "uno", { monitor: 9600 }], ["h1", "horno", { aire: 0 }], ["f1", "fuente", { volt: 12, max: 2 }], ["q1", "mosfet", { modelo: "IRLZ44N" }], ["r1", "resistencia", { ohm: 220 }], ["r2", "resistencia", { ohm: 10e3 }], ["w1", "oled", { dir: 0x3c }]],
      montaje: { q1: "c15", r1: "d11 d15", r2: "c2 c6", w1: "f22" }, ritmos: [1, 10, 60], ritmo: 10,
      cables: [["u1.5V", "B+2", "rojo"], ["u1.GND", "B-1", "negro"], ["a2", "B+1", "rojo"], ["a6", "u1.A0", "naranjo"], ["b6", "h1.N1", "naranjo"], ["h1.N2", "B-3", "negro"], ["f1.+", "h1.C1", "rojo"], ["h1.C2", "h1.H+", "rojo"], ["h1.H-", "a16", "azul"], ["a17", "B-14", "negro"], ["f1.-", "B-10", "negro"], ["u1.6", "a11", "verde"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["A-18", "j22", "negro"], ["A+18", "j23", "rojo"], ["u1.SCL", "j24", "amarillo"], ["u1.SDA", "j25", "verde"]],
      sketch: TERMO,
      acciones: [{ t: "Comparar los cuatro controles", dice: "Cada curva parte en frío, en una copia del banco.", hace: (b) => { b.res81 = [0, 1, 2, 3].map((m) => ({ t: MODOS81[m], pts: ensayo81(b, m, 900) })); b.dib81 = (b.dib81 || 0) + 1; } }, { t: "Ensayo en lazo abierto", dice: "Se le dio la mitad de la potencia, sin control. De esa curva salen los tres números de la planta.", hace: (b) => { b.res81 = [{ t: "Escalón de 50 %", pts: ensayo81(b, 4, 900) }]; b.planta81 = planta81(b.res81[0].pts, b.ambiente.temp); b.dib81 = (b.dib81 || 0) + 1; } }, { t: "Ensayo por relé", dice: "Con todo o nada alrededor de la consigna, la planta oscila sola. De esa oscilación sale la sintonía.", hace: (b) => { b.res81 = [{ t: "Todo o nada, sin margen", pts: ensayo81(b, 5, 900) }]; b.rele81 = rele81(b.res81[0].pts); b.dib81 = (b.dib81 || 0) + 1; } }, { t: "MOSFET pegado", dice: "El transistor quedó conduciendo siempre. El programa ya no puede hacer nada. Después cámbialo por uno nuevo.", hace: (b) => { b.parte("q1").dano = { t: "El MOSFET quedó en corto.", c: "Conduce siempre, y el programa no puede cortar. Por eso el corte por temperatura va aparte, en serie con el calefactor." }; b.rearmar(); } }],
      tabla: { titulo: "Lo que dicen los ensayos", columnas: ["", "Valor"], vacia: "Haz el ensayo en lazo abierto, o el de relé.", filas: (b) => { const p = b.planta81, r = b.rele81, n = (x, d) => coma(x, d); return [...(p ? [["Ganancia, por 100 % de potencia", `${n(p.K)} °C`], ["Retardo aparente", `${n(p.L, 1)} s`], ["Constante de tiempo", `${n(p.T)} s`], ["Ziegler-Nichols por curva", `Kp ${n(p.kp, 3)}, Ki ${n(p.ki, 4)}, Kd ${n(p.kd, 2)}`]] : []), ...(r ? [["Oscilación por relé", `cada ${n(r.Tu)} s, ±${n(r.a, 1)} °C`], ["Ziegler-Nichols por relé", `Kp ${n(r.kp, 3)}, Ki ${n(r.ki, 4)}, Kd ${n(r.kd, 2)}`]] : [])]; } },
      dato(b) { const m = micro(b), h = b.parte("h1").s; return m.ver("T") === undefined ? "" : `Va en ${coma(m.ver("T"), 1)} °C, con ${coma(m.ver("salida") * 100)} % de potencia. ${h.abierto ? "El corte bimetálico está abierto" : `Lo más que se pasó: ${coma(Math.max(0, (b.alto81 || 0) - m.ver("meta")), 1)} °C`}`; },
      mide(b) {
        const m = micro(b), h = b.parte("h1"), { t } = h.s, meta = m.ver("meta"); if (b.ini81 !== m.t0) { b.ini81 = m.t0; b.t81 = t; b.alto81 = t; b.q81 = null; } b.alto81 = Math.max(b.alto81, t); if (h.s.cortes && b.parte("q1").dano && t < 97) fija(b, "corte"); if (!corre(b) || !meta || !b.parte("w1").s.on) return; if (m.ver("modo") !== 3) return;
        const bien = Math.abs(t - meta) < 0.5, aire = h.o.aire || 0; if (b.a81 !== aire) { b.a81 = aire; b.ta81 = b.t; b.q81 = null; } if (!bien) b.q81 = null; else b.q81 = b.q81 ?? b.t; if (b.q81 !== null && b.t - b.q81 > 60) { if (b.t81 < meta - 25 && b.alto81 - meta <= 0.1 * (meta - b.t81)) fija(b, "queda"); if (aire >= 0.5 && fijo(b, "queda") && b.t - b.ta81 < 320) fija(b, "aire"); } if (b.res81 && b.res81.length === 4) fija(b, "compara");
      },
      revision: [
        { t: "Llega a 60 °C y se queda a menos de 0,5 °C, sin pasarse más de 10 %", queda: true, ve: (b) => fijo(b, "queda"), d: (b) => (b.parte("h1").s.t ? `${coma(b.parte("h1").s.t, 1)} °C` : "") },
        { t: "Con una corriente de aire, vuelve solo", queda: true, ve: (b) => fijo(b, "aire") },
        { t: "Compara los cuatro controles en un mismo gráfico", queda: true, ve: (b) => fijo(b, "compara") },
        { t: "Con el MOSFET pegado, el corte independiente apaga antes de 97 °C", queda: true, ve: (b) => fijo(b, "corte") },
      ],
      guion(b) { b.avanzar(620e3); b.girar("h1", "aire", 0.6); b.avanzar(330e3); this.acciones[0].hace(b); b.girar("h1", "aire", 0); b.avanzar(100); this.acciones[3].hace(b); b.avanzar(400e3); b.reponer("q1"); b.avanzar(3000); },
      curva: { titulo: "Temperatura en el tiempo", x: (b) => (b.res81 ? { t: "Minutos", min: 0, max: 15 } : { t: "Minutos", min: 0, max: Math.max(5, ...(vivo81(b).slice(-1).map((x) => x[0]))) }), y: { t: "°C", min: 15, max: 85 }, clave: (b) => `${b.dib81}|${vivo81(b).length}`, series: (b) => b.res81 || (vivo81(b).length > 1 ? [{ t: "Medida", pts: vivo81(b) }] : []), punto: () => null, marcas: (b) => [{ y: micro(b).ver("meta") || 60, t: "consigna" }], pie: "Todo o nada oscila siempre. P se queda corto. PI llega, y PID llega sin pasarse tanto" },
      ideas: [
        "El calor demora en llegar al sensor. Cuando el termistor marca 60, el bloque ya tiene más calor adentro, y la temperatura sigue subiendo.",
        "P empuja según lo que falta. Al acercarse empuja menos, y se queda corto: para sostener 60 °C necesita un error que lo mantenga empujando.",
        "I suma ese error que no se va, hasta que desaparece. Si suma mientras la salida está al tope, después se pasa de largo: por eso aquí deja de sumar cuando está saturado.",
        "D mira qué tan rápido sube, y frena antes de llegar. Se calcula sobre la medida y no sobre el error: así un cambio de consigna no le da un tirón.",
        "Ziegler y Nichols dieron reglas para partir, desde el escalón o desde la oscilación. Son más bravas: aquí se pasan un poco más, y se recuperan del viento bastante antes. La sintonía del programa es más tranquila. No hay una mejor: depende de qué molesta más en tu proceso.",
        "Un bloque pesado no necesita PWM rápido: basta con prender una fracción de cada segundo.",
        "El programa puede fallar, y el MOSFET suele fallar en corto. El corte bimetálico no depende de ninguno de los dos.",
      ],
      prueba: [
        { t: "Deja que la integral sume siempre, aunque esté saturada. Mira cuánto se pasa.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (!llena) integral += Ki * e;", "integral += Ki * e;")); } },
        { t: "Usa los números de Ziegler-Nichols tal como salen, y después dale viento. Compara cuánto se pasa y cuánto demora en volver.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/float Kp = [^;]+;/, "float Kp = 0.13, Ki = 0.0052, Kd = 0.85;")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica9;
