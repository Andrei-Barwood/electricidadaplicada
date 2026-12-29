/* Laboratorio de electrónica, bloque 7: medición eléctrica. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica7 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica, { anota, anotado, entre, micro, coma, corre, vio, visto, sostiene, unidos, estable } = typeof require === "function" ? require("./ayudas-electronica.js") : AyudasElectronica;
  const pantalla = (b, id = "l1") => b.parte(id).c.texto(b.parte(id)), cerca = (v, meta, e) => Math.abs(v / meta - 1) <= e, E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

  return [
    {
      n: 61, id: "ohmetro", t: "Óhmetro autorrango", placa: 400,
      o: "Mide desde 10 Ω hasta 1 MΩ, eligiendo solo la escala que mejor sirve.",
      partes: [["u1", "uno", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ...[100, 1e3, 1e4, 1e5, 1e6].map((ohm, i) => [`r${i + 1}`, "resistencia", { ohm }]), ["m1", "muestra", { tipo: "r", v: 4700, lista: [["10 Ω", 10], ["220 Ω", 220], ["1 kΩ", 1000], ["4,7 kΩ", 4700], ["47 kΩ", 47e3], ["330 kΩ", 330e3], ["1 MΩ", 1e6], ["Abiertas", 1e8], ["En corto", 0.05]] }]],
      montaje: { r1: "h4 A+3", r2: "h9 A+7", r3: "h15 A+12", r4: "h21 A+17", r5: "h27 A+22", m1: "c10 c16" }, ritmos: [1],
      cables: [["u1.5V", "l1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["u1.2", "j4", "azul"], ["u1.3", "j9", "azul"], ["u1.4", "j15", "azul"], ["u1.5", "j21", "azul"], ["u1.6", "j27", "azul"], ["u1.A0", "A+1", "naranjo"], ["A+8", "a10", "naranjo"], ["a16", "B-13", "negro"]],
      sketch: `// Óhmetro que elige su rango
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int N = 5;
const int PINES[N] = {2, 3, 4, 5, 6};
const float REFERENCIA[N] = {100, 1000, 10000, 100000, 1000000};
const float PIN_OHMS = 25;                  // lo que resiste la salida del pin

LiquidCrystal_I2C lcd(0x27, 16, 2);
float rx = 0, cuenta = 0;
int rango = 0, estado = 0;                  // 0 bien, 1 abierto, 2 en corto

float medir(int k) {                        // la referencia k empuja; las otras no molestan
  pinMode(PINES[k], OUTPUT);
  digitalWrite(PINES[k], HIGH);
  delay(k == N - 1 ? 8 : 2);                // con 1 M el pin se demora más en asentarse
  long suma = 0;
  for (int i = 0; i < 32; i++) suma += analogRead(A0);
  digitalWrite(PINES[k], LOW);
  pinMode(PINES[k], INPUT);
  return suma / 32.0;
}

void mostrar() {
  lcd.setCursor(0, 0);
  if (estado == 1) { lcd.print("Puntas abiertas "); lcd.setCursor(0, 1); lcd.print("                "); return; }
  if (estado == 2) { lcd.print("En corto        "); lcd.setCursor(0, 1); lcd.print("                "); return; }
  char numero[10], fila[17];
  float v = rx;
  const char* unidad = "ohm";
  if (v >= 1e6) { v /= 1e6; unidad = "Mohm"; }
  else if (v >= 1000) { v /= 1000; unidad = "kohm"; }
  dtostrf(v, 1, v < 10 ? 2 : v < 100 ? 1 : 0, numero);
  sprintf(fila, "%s %s", numero, unidad);
  sprintf(fila + strlen(fila), "%*s", 16 - (int)strlen(fila), "");
  lcd.print(fila);
  lcd.setCursor(0, 1);
  sprintf(fila, "R%d  lectura %4d", rango + 1, (int)cuenta);
  lcd.print(fila);
}

void setup() {
  for (int i = 0; i < N; i++) pinMode(PINES[i], INPUT);
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  float mejor = 9999, primera = 0, ultima = 0;
  for (int k = 0; k < N; k++) {
    float n = medir(k);
    if (k == 0) primera = n;
    if (k == N - 1) ultima = n;
    if (fabs(n - 512) < mejor) {            // la más cercana a la mitad es la más exacta
      mejor = fabs(n - 512);
      rango = k;
      cuenta = n;
    }
  }
  estado = ultima > 1000 ? 1 : primera < 6 ? 2 : 0;
  rx = (REFERENCIA[rango] + PIN_OHMS) * cuenta / (1023 - cuenta);
  mostrar();
  delay(60);
}
`,
      acciones: [{ t: "Resistencia sorpresa", dice: "Léela primero por sus colores. Después mira la pantalla.", hace: (b) => { const p = b.parte("m1"), k = Math.floor(((b.t * 7919) % 1) * 60); p.c.sorpresa(p, b, E12[k % 12] * 10 ** Math.floor(k / 12)); } }],
      dato(b) { const p = b.parte("m1"), m = micro(b), rx = m.ver("rx"); return !rx ? "" : p.s.oculto ? `La pantalla marca ${pantalla(b)[0].trim()}. ¿Es lo que leíste en los colores?` : `Hay ${p.c.dice(p)}${m.ver("estado") ? "" : `. Error de la medida: ${coma((rx / p.o.v - 1) * 100, 1)} %`}`; },
      mide(b) { const m = micro(b), p = b.parte("m1"), { v } = p.o, q = estable(b, "m61", v), f = pantalla(b)[0]; if (!corre(b) || q < 0.42) return; const e = m.ver("estado"), rx = m.ver("rx"); if (v > 5e7) { if (e === 1 && /abiertas/.test(f)) vio(b, "abierto"); } else if (v < 0.5) { if (e === 2 && /corto/.test(f)) vio(b, "corto"); } else if (!e && cerca(rx, v, 0.03) && /ohm/.test(f)) { vio(b, `d${Math.floor(Math.log10(v) + 1e-9)}`); if (entre(m.ver("cuenta"), 280, 740)) vio(b, `r${m.ver("rango")}`); } },
      revision: [
        { t: "De 10 Ω a 1 MΩ, el error es menor que 3 %", ve: (b) => visto(b, "d1", "d2", "d3", "d4", "d5", "d6"), d: (b) => { const n = [1, 2, 3, 4, 5, 6].filter((k) => visto(b, `d${k}`)).length; return n ? `${n} de 6 décadas` : ""; } },
        { t: "Usa las cinco escalas, cada una con la lectura cerca de la mitad", ve: (b) => visto(b, "r0", "r1", "r2", "r3", "r4"), d: (b) => (micro(b).ver("cuenta") ? `lectura ${coma(micro(b).ver("cuenta"))}` : "") },
        { t: "Con las puntas abiertas o en corto, lo dice", ve: (b) => visto(b, "abierto", "corto") },
      ],
      guion(b) { [10, 220, 1000, 4700, 47e3, 330e3, 1e6, 1e8, 0.05].forEach((v) => { b.girar("m1", "v", v); b.avanzar(560); }); },
      curva: { titulo: "Cuánto pesa una sola cuenta de error", x: { t: "Lectura del conversor", min: 0, max: 1023 }, y: { t: "Error, %", min: 0, max: 4 }, series: () => [{ t: "Error por cada cuenta", pts: Array.from({ length: 200 }, (_, i) => { const n = 26 + (i * 971) / 199; return [n, Math.min(4, (102300) / (n * (1023 - n)))]; }) }], punto: (b) => { const n = micro(b).ver("cuenta"); return n > 26 && n < 997 ? [n, 102300 / (n * (1023 - n))] : null; }, pie: "En la mitad, una cuenta cambia el resultado 0,4 %. En los extremos, mucho más" },
      ideas: [
        "Dos resistencias en serie se reparten la tensión en proporción. Conociendo una y midiendo el punto medio, se conoce la otra.",
        "Si la referencia y la incógnita son muy distintas, el punto medio queda pegado a un extremo, y una sola cuenta de error pesa mucho. Por eso hay cinco referencias y se elige la que deja la lectura cerca de la mitad.",
        "Un pin puesto como entrada casi no conduce: es como desconectar su resistencia. Así, cinco escalas caben sin relés ni interruptores.",
        "La salida del pin resiste unos 25 Ω. En la escala de 100 Ω eso es un cuarto del total: hay que sumarlo.",
        "El conversor compara contra los mismos 5 V que alimentan el divisor. Si la fuente baja un poco, los dos bajan juntos y la medida no cambia.",
      ],
      prueba: [
        { t: "Olvida los 25 Ω del pin y mide 10 Ω. El error salta a 20 %.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PIN_OHMS = 25", "PIN_OHMS = 0")); b.avanzar(20); b.girar("m1", "v", 10); } },
        { t: "Usa siempre la referencia de 100 Ω, y mide 330 kΩ. La lectura queda pegada al tope y el valor baila.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("if (fabs(n - 512) < mejor) {", "if (k == 0) {")); b.avanzar(20); b.girar("m1", "v", 330e3); } },
      ],
    },
    {
      n: 62, id: "capacimetro", t: "Capacímetro", placa: 400,
      o: "Mide condensadores de 1 nF a 1000 µF, contando cuánto demoran en cargarse.",
      partes: [["u1", "uno", {}], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }], ["r1", "resistencia", { ohm: 10e3 }], ["r2", "resistencia", { ohm: 1e6 }], ["r3", "resistencia", { ohm: 220 }], ["m1", "muestra", { tipo: "c", v: 1e-12, lista: [["Vacío", 1e-12], ["1 nF", 1e-9], ["10 nF", 1e-8], ["100 nF", 1e-7], ["1 µF", 1e-6], ["47 µF", 47e-6], ["470 µF", 470e-6], ["1000 µF", 1e-3]] }]],
      montaje: { r1: "h4 A+3", r2: "h9 A+7", r3: "h15 A+12", m1: "c10 c16" }, ritmos: [1, 5],
      cables: [["u1.5V", "l1.VCC", "rojo"], ["u1.GND", "B-1", "negro"], ["l1.GND", "B-2", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"], ["u1.8", "j4", "azul"], ["u1.7", "j9", "violeta"], ["u1.6", "j15", "negro"], ["u1.A0", "A+1", "naranjo"], ["A+8", "a10", "naranjo"], ["a16", "B-13", "negro"]],
      sketch: `// Capacímetro por constante de tiempo
#include <Wire.h>
#include <LiquidCrystal_I2C.h>

const int CARGA_10K = 8, CARGA_1M = 7, DESCARGA = 6;
const float R10K = 10000, R1M = 1000000;
const int META = 647;                       // 63,2 % de 1023: pasó una constante de tiempo

LiquidCrystal_I2C lcd(0x27, 16, 2);
float faradios = 0, parasita = 0;           // en picofaradios
bool hay = false;

void descargar() {                          // por 220 ohm, hasta llegar de verdad a cero
  pinMode(CARGA_10K, INPUT);
  pinMode(CARGA_1M, INPUT);
  digitalWrite(DESCARGA, LOW);
  pinMode(DESCARGA, OUTPUT);
  while (analogRead(A0) > 1) delay(1);
  delay(5);
  pinMode(DESCARGA, INPUT);
}

// Carga por un pin y devuelve la capacidad en pF, o -1 si fue demasiado rápido
float medir(int pin, float ohms) {
  descargar();
  digitalWrite(pin, LOW);
  pinMode(pin, OUTPUT);
  unsigned long t0 = micros(), t = 0;
  digitalWrite(pin, HIGH);
  int n = 0;
  while (n < META && t < 3000000UL) {       // los muy grandes no se esperan completos
    n = analogRead(A0);
    t = micros() - t0 - 100;                // la muestra se toma al comienzo de la conversión
  }
  digitalWrite(pin, LOW);
  pinMode(pin, INPUT);
  if (t < 1000 && ohms < R1M) return -1;    // muy pocas lecturas: conviene la otra resistencia
  // En la meta, el logaritmo vale 1 y queda C = t / R. Así sirve cualquier punto de la curva
  return t / (ohms * -log(1 - (n + 0.5) / 1024)) * 1e6;
}

void mostrar() {
  char numero[10], fila[17];
  lcd.setCursor(0, 0);
  if (!hay) { lcd.print("Pon el condensad"); lcd.setCursor(0, 1); lcd.print("or por medir    "); return; }
  float v = faradios;
  const char* unidad = "pF";
  if (v >= 1e6) { v /= 1e6; unidad = "uF"; }
  else if (v >= 1000) { v /= 1000; unidad = "nF"; }
  dtostrf(v, 1, v < 10 ? 2 : v < 100 ? 1 : 0, numero);
  sprintf(fila, "%s %s", numero, unidad);
  sprintf(fila + strlen(fila), "%*s", 16 - (int)strlen(fila), "");
  lcd.print(fila);
  lcd.setCursor(0, 1);
  if (faradios < 900000) {                  // código de tres cifras: 104 son 10 y cuatro ceros
    long pf = faradios + 0.5;
    int ceros = 0;
    while (pf >= 100) { pf = (pf + 5) / 10; ceros++; }
    sprintf(fila, "Codigo %d%d       ", (int)pf, ceros);
    lcd.print(fila);
  } else {
    lcd.print("Electrolitico   ");
  }
}

void setup() {
  Wire.begin();
  lcd.init();
  lcd.backlight();
}

void loop() {
  float c = medir(CARGA_10K, R10K);
  if (c < 0) c = medir(CARGA_1M, R1M);
  hay = c > 300;
  if (!hay) parasita = c;                   // sin nada puesto queda lo de la placa y el pin
  else faradios = c - parasita;
  mostrar();
  delay(150);
}
`,
      dato(b) { const p = b.parte("m1"), m = micro(b), c = m.ver("faradios"); return m.ver("hay") && p.o.v > 1e-11 ? `Hay ${p.c.dice(p)}. Error de la medida: ${coma((c / (p.o.v * 1e12) - 1) * 100, 1)} %` : m.ver("parasita") ? `Sin condensador, la protoboard y el pin suman ${coma(m.ver("parasita"))} pF` : ""; },
      mide(b) { const m = micro(b), { v } = b.parte("m1").o, q = estable(b, "m62", v), c = m.ver("faradios"), f = pantalla(b); if (!corre(b)) return; if (v < 1e-11) { if (entre(m.ver("parasita"), 20, 90) && /^Pon/.test(f[0])) vio(b, "vacio"); return; } if (q > 0.5 && m.ver("hay") && cerca(c / 1e12, v, 0.05) && /^\d/.test(f[0])) { vio(b, `d${Math.round(Math.log10(v))}`); if (v === 1e-7 && /104/.test(f[1])) vio(b, "codigo"); } },
      revision: [
        { t: "De 1 nF a 1000 µF, el error es menor que 5 %", ve: (b) => visto(b, "d-9", "d-8", "d-7", "d-6", "d-4", "d-3"), d: (b) => { const n = [-9, -8, -7, -6, -4, -3].filter((k) => visto(b, `d${k}`)).length; return n ? `${n} de 6 tamaños` : ""; } },
        { t: "Sin condensador mide lo que aporta la protoboard, y después lo resta", ve: (b) => visto(b, "vacio"), d: (b) => (micro(b).ver("parasita") ? `${coma(micro(b).ver("parasita"))} pF` : "") },
        { t: "Muestra el código de los cerámicos: 100 nF es 104", ve: (b) => visto(b, "codigo") },
      ],
      guion(b) { b.avanzar(500); [[1e-9, 700], [1e-8, 700], [1e-7, 900], [1e-6, 700], [47e-6, 1900], [1e-3, 8500]].forEach(([v, ms]) => { b.girar("m1", "v", v); b.avanzar(ms); }); },
      onda: { titulo: "Osciloscopio: carga y descarga", ventana: 0.05, rango: [0, 5.2], u: "V", disparo: { nivel: 0.3, flanco: 1, antes: 0.1 }, canales: [{ t: "Tensión en el condensador", v: (b) => b.v("u1.A0", "u1.GND") ?? 0 }], marcas: [{ y: 3.16, t: "63,2 %" }] },
      ideas: [
        "Un condensador se carga rápido al principio y cada vez más lento. En un tiempo R·C llega siempre al 63,2 %, sin importar la tensión. Midiendo ese tiempo se conoce C.",
        "Con 10 kΩ, un condensador de 1 nF se carga en 10 µs: demasiado rápido para verlo. Con 1 MΩ demora 1 ms. El programa elige.",
        "Antes de medir hay que descargarlo de verdad, y comprobarlo. Si parte con algo de carga, llega antes y parece más chico.",
        "Dos tiras vecinas de la protoboard ya son un condensador, de unas decenas de pF. Se mide sin nada puesto, y se resta.",
        "En los cerámicos, 104 significa 10 seguido de cuatro ceros, en picofaradios: 100 000 pF, que son 100 nF.",
      ],
      prueba: [
        { t: "No esperes la descarga completa. La medida sale más chica.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("while (analogRead(A0) > 1) delay(1);\n  delay(5);", "delay(1);")); b.avanzar(400); b.girar("m1", "v", 47e-6); } },
        { t: "No restes la capacidad parásita, y mide 1 nF.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("c - parasita", "c")); b.avanzar(400); b.girar("m1", "v", 1e-9); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica7;
