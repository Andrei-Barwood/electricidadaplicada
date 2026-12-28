/* Laboratorio de electrónica, bloque 3: sensores y pantallas. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica3 = (() => {
  "use strict";
  const { amps, volts, cifra, letra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b, micro = (b) => b.parte("u1").micro, coma = (v, d = 0) => v.toLocaleString("es-CL", { maximumFractionDigits: d }), corre = (b) => Boolean(micro(b).it) && !micro(b).error && micro(b).encendida;
  // Marca que algo ocurrió con este mismo montaje y este mismo programa
  const vio = (b, clave) => { const m = (b.vistas = b.vistas && b.vistas.v === b.version && b.vistas.t0 === micro(b).t0 ? b.vistas : { v: b.version, t0: micro(b).t0 }); m[clave] = true; }, visto = (b, ...claves) => Boolean(b.vistas && b.vistas.v === b.version && b.vistas.t0 === micro(b).t0 && claves.every((c) => b.vistas[c]));
  // Igual, pero la condición tiene que mantenerse un rato: una lectura al aire puede acertar por casualidad
  const sostiene = (b, clave, cumple, seg = 0.4) => { const m = (b.desde = b.desde || {}); if (!cumple) { m[clave] = null; return; } if (m[clave] === null || m[clave] === undefined) m[clave] = b.t; if (b.t - m[clave] >= seg) vio(b, clave); };
  const unidos = (b, parte, x, y) => { const [i, j] = b.parte(parte).c.patas.map((k) => b.nodo(`${parte}.${k}`)), [u, v] = [b.nodo(x), b.nodo(y)]; return i !== undefined && u !== undefined && u !== v && ((i === u && j === v) || (i === v && j === u)); };

  const HEXA = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71], LENTO = `// El 5 entra al registro bit por bit, muy despacio
const int DATOS = 4, RELOJ = 5, RETEN = 6;
const byte CINCO = 0x6D;

void setup() {
  pinMode(DATOS, OUTPUT);
  pinMode(RELOJ, OUTPUT);
  pinMode(RETEN, OUTPUT);
}

void loop() {
  digitalWrite(RETEN, LOW);
  for (int i = 7; i >= 0; i--) {
    digitalWrite(DATOS, bitRead(CINCO, i));
    digitalWrite(RELOJ, HIGH);     // en este flanco entra el bit
    delay(300);
    digitalWrite(RELOJ, LOW);
    delay(300);
  }
  digitalWrite(RETEN, HIGH);       // ahora pasa a las salidas
  delay(3000);
}
`;
  const CUBO = `// Un cubo que gira
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);

// Cada vértice es una combinación de signos; cada arista une dos
const int ARISTAS[12][2] = {{0, 1}, {1, 3}, {3, 2}, {2, 0},
                            {4, 5}, {5, 7}, {7, 6}, {6, 4},
                            {0, 4}, {1, 5}, {2, 6}, {3, 7}};
float giro = 0;

void setup() {
  pantalla.begin(SSD1306_SWITCHCAPVCC, 0x3C);
}

void loop() {
  int px[8], py[8];
  for (int v = 0; v < 8; v++) {
    float x = bitRead(v, 0) * 2 - 1;
    float y = bitRead(v, 1) * 2 - 1;
    float z = bitRead(v, 2) * 2 - 1;
    float a = x * cos(giro) - z * sin(giro);          // gira en torno al eje vertical
    float b = x * sin(giro) + z * cos(giro);
    float c = y * cos(giro / 2) - b * sin(giro / 2);  // y se inclina
    float d = y * sin(giro / 2) + b * cos(giro / 2);
    float cerca = 70 / (d + 4);                       // lo lejano se ve más chico
    px[v] = 64 + a * cerca;
    py[v] = 32 + c * cerca;
  }
  pantalla.clearDisplay();
  for (int i = 0; i < 12; i++) {
    int a = ARISTAS[i][0], b = ARISTAS[i][1];
    pantalla.drawLine(px[a], py[a], px[b], py[b], SSD1306_WHITE);
  }
  pantalla.display();
  giro += 0.05;
}
`;
  // El sketch del letrero lleva la misma fuente de las pantallas, escrita como tabla
  const EXTRA = "ñÑáéíóú¿¡", tabla = () => { const l = [...Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), ...EXTRA].map((c) => `{${letra(c).map((v) => `0x${v.toString(16).toUpperCase().padStart(2, "0")}`).join(",")}}`), f = []; for (let i = 0; i < l.length; i += 3) f.push(`  ${l.slice(i, i + 3).join(", ")}`); return f.join(",\n"); };
  function letrero(n, texto) { return `// Texto deslizante en matrices con MAX7219
const int DIN = 11, CS = 10, CLK = 13;
const int MODULOS = ${n};           // cuántas matrices hay en cadena
const int PAUSA = 60;            // ms por columna
const char MENSAJE[] = "${texto}";

byte columnas[300];              // el mensaje completo, una columna por byte
int total = 0;

// Fuente de 5 x 7 desde el espacio, y al final ñ Ñ á é í ó ú ¿ ¡
const byte LETRAS[][5] PROGMEM = {
${tabla()}
};

void mandar(byte registro, byte dato) {
  shiftOut(DIN, CLK, MSBFIRST, registro);
  shiftOut(DIN, CLK, MSBFIRST, dato);
}

void mandarATodos(byte registro, byte dato) {
  digitalWrite(CS, LOW);
  for (int m = 0; m < MODULOS; m++) mandar(registro, dato);
  digitalWrite(CS, HIGH);        // aquí queda puesto
}

// Las letras con tilde y la ñ ocupan dos bytes
int buscar(byte a, byte b) {
  if (a == 0xC3) switch (b) {
    case 0xB1: return 95;   // ñ
    case 0x91: return 96;   // Ñ
    case 0xA1: return 97;   // á
    case 0xA9: return 98;   // é
    case 0xAD: return 99;   // í
    case 0xB3: return 100;  // ó
    case 0xBA: return 101;  // ú
  }
  if (a == 0xC2) return b == 0xBF ? 102 : 103;   // ¿ y ¡
  return a - 32;
}

void preparar() {
  for (int i = 0; MENSAJE[i] != 0; i++) {
    byte a = MENSAJE[i];
    int n = buscar(a, MENSAJE[i + 1]);
    if (a >= 0xC0) i++;                          // eran dos bytes
    for (int c = 0; c < 5; c++) columnas[total++] = pgm_read_byte(&LETRAS[n][c]);
    columnas[total++] = 0;                       // separación entre letras
  }
}

void dibujar(int corre) {
  for (int f = 0; f < 8; f++) {
    digitalWrite(CS, LOW);
    for (int m = MODULOS - 1; m >= 0; m--) {     // primero va el dato del último
      byte fila = 0;
      for (int x = 0; x < 8; x++) {
        int c = (corre + m * 8 + x) % total;
        if (bitRead(columnas[c], f)) bitSet(fila, 7 - x);
      }
      mandar(f + 1, fila);
    }
    digitalWrite(CS, HIGH);
  }
}

void setup() {
  pinMode(DIN, OUTPUT);
  pinMode(CS, OUTPUT);
  pinMode(CLK, OUTPUT);
  mandarATodos(0x0F, 0);     // sin prueba de LEDs
  mandarATodos(0x09, 0);     // sin decodificar números
  mandarATodos(0x0B, 7);     // barre las ocho filas
  mandarATodos(0x0A, 2);     // brillo, de 0 a 15
  for (int f = 1; f <= 8; f++) mandarATodos(f, 0);
  mandarATodos(0x0C, 1);     // recién ahora se enciende
  preparar();
}

void loop() {
  static int corre = 0;
  dibujar(corre);
  corre = (corre + 1) % total;
  delay(PAUSA);
}
`; }
  const BUSCADOR = `// ¿Quién está en el bus I2C?
#include <Wire.h>

void setup() {
  Wire.begin();
  Serial.begin(9600);
  Serial.println("Buscando...");
  int hallados = 0;
  for (byte dir = 1; dir < 127; dir++) {
    Wire.beginTransmission(dir);
    if (Wire.endTransmission() == 0) {   // 0: alguien contestó
      Serial.print("Hay un equipo en 0x");
      Serial.println(dir, HEX);
      hallados++;
    }
  }
  if (hallados == 0) Serial.println("Nadie contestó. Revisa SDA, SCL y la alimentación.");
}

void loop() {
}
`;

  return [
    {
      n: 21, id: "termometro", t: "Termómetro con LM35 o TMP36", placa: 400,
      o: "Convierte en grados la tensión de dos sensores, y mira cuál sirve bajo cero.",
      partes: [["u1", "uno", {}], ["q1", "termo", { modelo: "LM35" }], ["q2", "termo", { modelo: "TMP36" }]],
      montaje: { q1: "d5", q2: "d14" }, controles: ["temp"], ambiente: { temp: 21 },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a5", "B+4", "rojo"], ["a7", "B-6", "negro"], ["u1.A0", "a6", "naranjo"], ["a14", "B+11", "rojo"], ["a16", "B-13", "negro"], ["u1.A1", "a15", "azul"]],
      sketch: `// Dos termómetros analógicos, con promedio y referencia fina
const int LM35 = A0, TMP36 = A1;
const bool FINA = true;        // true: referencia interna de 1,1 V
float referencia = 5.0;
float gradosLM = 0, gradosTMP = 0;

float voltaje(int pin) {
  long suma = 0;
  for (int i = 0; i < 16; i++) suma += analogRead(pin);
  return suma / 16.0 * referencia / 1024.0;
}

void setup() {
  Serial.begin(9600);
  if (FINA) {
    analogReference(INTERNAL);
    referencia = 1.1;
  }
}

void loop() {
  gradosLM = voltaje(LM35) * 100;              // 10 mV por grado
  gradosTMP = (voltaje(TMP36) - 0.5) * 100;    // 500 mV a cero grados
  Serial.print("LM35:");
  Serial.print(gradosLM, 1);
  Serial.print(" TMP36:");
  Serial.println(gradosTMP, 1);
  delay(250);
}
`,
      dato: (b) => (corre(b) && micro(b).ver("gradosTMP") ? `LM35: ${coma(micro(b).ver("gradosLM"), 1)} °C · TMP36: ${coma(micro(b).ver("gradosTMP"), 1)} °C` : ""),
      mide(b) { const t = b.ambiente.temp, m = micro(b), a = m.ver("gradosLM"), z = m.ver("gradosTMP"); if (b.tempAntes !== t) { b.tempAntes = t; b.desdeTemp = b.t; } if (b.t - b.desdeTemp < 0.6 || !corre(b)) return; sostiene(b, "lm", t > 10 && Math.abs(a - t) < 0.7); sostiene(b, "tmp", t > 10 && Math.abs(z - t) < 0.7); sostiene(b, "frio", t <= -5 && entre(a, -1, 1.5) && Math.abs(z - t) < 0.8, 0.3); },
      revision: [
        { t: "Sobre 10 °C, el LM35 marca la temperatura del ambiente", ve: (b) => visto(b, "lm"), d: (b) => `${coma(micro(b).ver("gradosLM") || 0, 1)} °C` },
        { t: "El TMP36 también", ve: (b) => visto(b, "tmp"), d: (b) => `${coma(micro(b).ver("gradosTMP") || 0, 1)} °C` },
        { t: "A 5 bajo cero o menos, solo el TMP36 acierta", ve: (b) => visto(b, "frio") },
      ],
      guion(b) { [21, -8].forEach((t) => { b.ambientar("temp", t); b.avanzar(1700); }); b.ambientar("temp", 21); b.avanzar(100); },
      ideas: [
        "Ambos entregan 10 mV por grado. El LM35 parte de 0 V a 0 °C, así que no puede mostrar temperaturas bajo cero. El TMP36 parte de 500 mV, y por eso sí.",
        "Con la referencia de 5 V, un escalón del conversor vale 4,9 mV: casi medio grado. Con la interna de 1,1 V vale 1,1 mV: una décima de grado.",
        "La referencia interna no sirve para tensiones mayores que 1,1 V. Aquí alcanza: 50 °C son 0,5 V en el LM35 y 1,0 V en el TMP36.",
        "Promediar 16 lecturas borra el baile del último dígito.",
      ],
      prueba: [
        { t: "Pon FINA en false. La lectura salta de medio grado en medio grado.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("FINA = true", "FINA = false")); } },
        { t: "Da vuelta el LM35. La alimentación entra por la tierra, se calienta y se quema.", hace: (b) => b.colocar("q1", "d7 r2") },
        { t: "Baja la temperatura a 10 bajo cero y compara los dos.", hace: (b) => { b.ambientar("temp", -10); } },
      ],
    },
    {
      n: 22, id: "dht-lcd", t: "Temperatura y humedad en LCD", placa: 400,
      o: "Muestra el clima de la pieza en una pantalla, con dos librerías y el bus I2C.",
      partes: [["u1", "uno", {}], ["q1", "dht22", {}], ["r1", "resistencia", { ohm: 10e3 }], ["l1", "lcd", { dir: 0x27, contraste: 0.5 }]],
      montaje: { q1: "c24", r1: "b25 B+21" }, controles: ["temp", "hum"], ambiente: { temp: 21, hum: 55 }, ritmos: [1, 4],
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a24", "B+20", "rojo"], ["a27", "B-22", "negro"], ["u1.2", "a25", "blanco"], ["l1.VCC", "B+3", "rojo"], ["l1.GND", "B-3", "negro"], ["l1.SDA", "u1.A4", "verde"], ["l1.SCL", "u1.A5", "amarillo"]],
      sketch: `// Temperatura y humedad en un LCD por I2C
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);    // algunos módulos usan 0x3F
DHT sensor(2, DHT22);

// Un dibujo propio de 5 x 8 puntos: el símbolo de grado
byte grado[8] = {
  0b00110,
  0b01001,
  0b01001,
  0b00110,
  0b00000,
  0b00000,
  0b00000,
  0b00000
};

void setup() {
  sensor.begin();
  lcd.init();
  lcd.backlight();
  lcd.createChar(0, grado);
  lcd.setCursor(0, 0);
  lcd.print("Temp:");
  lcd.setCursor(0, 1);
  lcd.print("Humedad:");
}

void loop() {
  delay(2000);                         // el DHT22 necesita 2 s entre lecturas
  float t = sensor.readTemperature();
  float h = sensor.readHumidity();

  if (isnan(t) || isnan(h)) {          // no contestó
    lcd.setCursor(6, 0);
    lcd.print("sin dato  ");
    return;
  }
  lcd.setCursor(6, 0);
  lcd.print(t, 1);
  lcd.write(byte(0));                  // el dibujo número 0
  lcd.print("C  ");
  lcd.setCursor(9, 1);
  lcd.print(h, 0);
  lcd.print(" %  ");
}
`,
      mide(b) { const l = b.parte("l1"), [a, z] = l.c.texto(l), t = Number((/(-?\d+\.\d)°/.exec(a) || [])[1]), h = Number((/(\d+) %/.exec(z) || [])[1]), s = b.parte("q1").s, k = `${b.ambiente.temp}|${b.ambiente.hum}`; if (b.climaAntes !== k) { b.climaAntes = k; b.climaDesde = b.t; } b.pantalla = { t, h }; const ya = b.t - b.climaDesde > 6 && b.parte("q1").puesta; sostiene(b, `t${b.ambiente.temp}`, ya && Math.abs(t - s.t) < 0.6, 0.2); sostiene(b, `h${b.ambiente.hum}`, ya && Math.abs(h - s.h) < 1.6, 0.2); const c = b.vistas || {}; if (Object.keys(c).filter((x) => /^t-?[\d.]+$/.test(x) && x !== "t0").length > 1 && b.pantalla.t) vio(b, "dosT"); if (Object.keys(c).filter((x) => /^h\d+$/.test(x)).length > 1) vio(b, "dosH"); },
      revision: [
        { t: "La pantalla muestra la temperatura, y sigue al mando cuando la cambias", ve: (b) => visto(b, "dosT"), d: (b) => (b.pantalla && b.pantalla.t ? `${coma(b.pantalla.t, 1)} °C` : "") },
        { t: "También la humedad", ve: (b) => visto(b, "dosH"), d: (b) => (b.pantalla && b.pantalla.h ? `${b.pantalla.h} %` : "") },
        { t: "El símbolo de grado es un dibujo propio", ok: (b) => { const l = b.parte("l1").s.lcd; return Boolean(l) && l.lista && l.texto[0].slice(0, 16).some((c) => c < 8 && l.propios[c]); } },
        { t: "La línea de datos lleva su resistencia de 10 kΩ a 5 V", ok: (b) => unidos(b, "r1", "q1.DATA", "u1.5V") },
      ],
      guion(b) { [[21, 55], [31, 72]].forEach(([t, h]) => { b.ambientar("temp", t); b.ambientar("hum", h); b.avanzar(13000); }); },
      ideas: [
        "I2C une muchos módulos con dos hilos: SDA lleva los datos y SCL marca el ritmo. Cada módulo tiene una dirección, y solo contesta el que la reconoce.",
        "Una librería esconde los detalles: lcd.print() manda cada letra a la pantalla, y sensor.readTemperature() conversa con el sensor.",
        "El DHT22 mide cada 2 segundos. Si se le pregunta antes, repite lo anterior. Si no contesta, la lectura es nan, «no es un número», y hay que revisarlo con isnan().",
        "La pantalla acepta hasta ocho dibujos propios de 5 x 8 puntos. Cada byte es una fila.",
      ],
      prueba: [
        { t: "Carga el buscador de direcciones: recorre las 127 y dice en el monitor cuál contesta.", hace: (b) => { micro(b).cargar(BUSCADOR); } },
        { t: "Cambia el módulo por uno de dirección 0x3F. La pantalla queda en blanco, con su primera fila de bloques.", hace: (b) => { b.cambiarValor("l1", "dir", 0x3f); } },
        { t: "Cruza SDA y SCL. Mismo síntoma: nadie contesta.", hace: (b) => { ["l1.SDA", "l1.SCL"].forEach((q) => b.quitarCable(b.cables.find((w) => w.a === q))); return b.unir("l1.SDA", "u1.A5", "verde") || b.unir("l1.SCL", "u1.A4", "amarillo"); } },
        { t: "Saca el cable de datos del sensor. La pantalla avisa que no hay dato.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "u1.2")); } },
      ],
    },
    {
      n: 23, id: "luz-nocturna", t: "Luz nocturna con histéresis", placa: 400,
      o: "Haz una luz que encienda al oscurecer sin titubear en la penumbra.",
      partes: [["u1", "uno", {}], ["ldr", "ldr", { ve: "d1", cerca: 0, rotulo: "LDR" }], ["r1", "resistencia", { ohm: 10e3 }], ["d1", "led", { color: "blanco" }], ["r2", "resistencia", { ohm: 220 }]],
      montaje: { ldr: "c8 c11", r1: "d11 d15", d1: "d22 d23", r2: "a23 B-19" }, controles: ["lux"], ambiente: { lux: 300 },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a8", "B+6", "rojo"], ["u1.A0", "a11", "naranjo"], ["a15", "B-12", "negro"], ["u1.9", "b22", "blanco"]],
      inicio: `// Luz nocturna con un solo umbral. ¿Qué hace en la penumbra?
const int LDR = A0, LED = 9;
const int UMBRAL = 350;
bool prendida = false;
int luz = 0;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  luz = analogRead(LDR);
  prendida = luz < UMBRAL;
  digitalWrite(LED, prendida);
  Serial.print("luz:");
  Serial.println(luz);
  delay(50);
}
`,
      sketch: `// Luz nocturna con histéresis: un umbral para encender y otro para apagar
const int LDR = A0, LED = 9;
const int ENCIENDE = 300;     // bajo esto ya está oscuro
const int APAGA = 400;        // sobre esto ya aclaró
bool prendida = false;
int luz = 0;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  luz = analogRead(LDR);
  if (!prendida && luz < ENCIENDE) prendida = true;
  if (prendida && luz > APAGA) prendida = false;   // entre 300 y 400 no cambia
  digitalWrite(LED, prendida);
  Serial.print("luz:");
  Serial.println(luz);
  delay(50);
}
`,
      mide(b) { const m = micro(b), on = b.i("d1") > 0.004, l = m.ver("luz"), { lux } = b.ambiente; if (on !== b.luzOn) { b.luzOn = on; b.luzDesde = b.t; b.vuelcos = (b.vuelcos || 0) + 1; } if (lux !== b.luxAntes) { b.luxAntes = lux; b.luxDesde = b.t; b.vuelcos = 0; } const quieto = b.t - Math.max(b.luxDesde, m.t0 / 1e6); if (quieto > 0.3 && corre(b) && b.parte("ldr").puesta) { if (lux >= 100 && !on && l > 700) vio(b, "dia"); if (lux <= 2 && on && l < 200) vio(b, "noche"); if (l > 325 && l < 375 && quieto > 5 && b.vuelcos <= 1) vio(b, "penumbra"); } },
      revision: [
        { t: "Con luz de día queda apagada", ve: (b) => visto(b, "dia"), d: (b) => `lectura ${coma(micro(b).ver("luz") || 0)}` },
        { t: "De noche, con 2 lux o menos, enciende", ve: (b) => visto(b, "noche") },
        { t: "En la penumbra, con la lectura cerca de 350, pasa 5 segundos sin parpadear", ve: (b) => visto(b, "penumbra"), d: (b) => (b.vuelcos > 1 ? `cambió ${b.vuelcos} veces` : "") },
      ],
      guion(b) { [[300, 600], [7.1, 5600], [1, 600]].forEach(([l, ms]) => { b.ambientar("lux", l); b.avanzar(ms); }); },
      onda: { titulo: "Lectura de luz y estado del LED", ventana: 10, u: "cuentas", rango: [0, 1023], canales: [{ t: "Lectura", v: (b) => micro(b).ver("luz") ?? 0 }, { t: "LED, arriba encendido", v: (b) => (b.i("d1") > 0.004 ? 1000 : 20) }], marcas: [{ y: 300, t: "enciende" }, { y: 400, t: "apaga" }] },
      ideas: [
        "La LDR y la resistencia de 10 kΩ forman un divisor. Con más luz baja la LDR y sube la lectura.",
        "Con un solo umbral, cuando la luz queda justo ahí, cualquier nube o ruido cruza la línea una y otra vez, y el LED parpadea.",
        "La histéresis usa dos: enciende al bajar de 300 y no apaga hasta pasar de 400. En el medio, mantiene lo que tenía.",
        "Es la misma idea del termostato de una estufa o del presostato de una bomba: sin ese margen, la máquina partiría y pararía sin descanso.",
      ],
      prueba: [
        { t: "Vuelve al programa con un solo umbral y deja la luz en la penumbra.", hace: (b) => { micro(b).cargar(b.inicial("u1")); b.ambientar("lux", 7.1); } },
        { t: "Acerca el LED a la LDR, de noche: se ve a sí mismo, cree que amaneció y se apaga. Y vuelve a empezar.", hace: (b) => { b.ambientar("lux", 1); b.mover("ldr", 0.9); } },
        { t: "Estrecha el margen: ENCIENDE en 345 y APAGA en 355. Ya no alcanza a tapar el temblor de la luz.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("ENCIENDE = 300", "ENCIENDE = 345").replace("APAGA = 400", "APAGA = 355")); b.ambientar("lux", 7.1); } },
      ],
    },
    {
      n: 24, id: "hc-sr04", t: "Medidor de distancia", placa: 400,
      o: "Mide a qué distancia está un objeto con el tiempo que demora un eco.",
      partes: [["u1", "uno", {}], ["m1", "regla", { dist: 60, rotulo: "Objeto a" }], ["q1", "hcsr04", {}], ["d1", "led", { color: "rojo" }], ["r1", "resistencia", { ohm: 220 }], ["d2", "led", { color: "amarillo" }], ["r2", "resistencia", { ohm: 220 }], ["d3", "led", { color: "verde" }], ["r3", "resistencia", { ohm: 220 }]],
      montaje: { q1: "b9", d1: "d20 d21", r1: "a21 B-17", d2: "d23 d24", r2: "a24 B-20", d3: "d26 d27", r3: "a27 B-22" }, controles: ["temp"], ambiente: { temp: 20 },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a9", "B+7", "rojo"], ["a12", "B-10", "negro"], ["u1.9", "a10", "amarillo"], ["u1.10", "a11", "verde"], ["u1.7", "b20", "naranjo"], ["u1.6", "b23", "amarillo"], ["u1.5", "b26", "azul"]],
      sketch: `// Distancia por ultrasonido
const int TRIG = 9, ECHO = 10;
const int ROJO = 7, AMARILLO = 6, VERDE = 5;
const float GRADOS = 20;             // temperatura del aire
float distancia = 0;                 // en cm; 0 si no hubo eco

float medir() {
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long us = pulseIn(ECHO, HIGH, 30000);   // 0 si no llega a tiempo
  float cmPorUs = (331.3 + 0.606 * GRADOS) / 10000.0;
  return us * cmPorUs / 2;           // el sonido va y vuelve
}

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(ROJO, OUTPUT);
  pinMode(AMARILLO, OUTPUT);
  pinMode(VERDE, OUTPUT);
}

void loop() {
  distancia = medir();
  bool hay = distancia > 0;
  digitalWrite(ROJO, hay && distancia < 30);
  digitalWrite(AMARILLO, hay && distancia >= 30 && distancia < 100);
  digitalWrite(VERDE, hay && distancia >= 100);

  if (hay) {
    Serial.print(distancia, 1);
    Serial.println(" cm");
  } else {
    Serial.println("fuera de rango");
  }
  delay(100);
}
`,
      dato: (b) => { const d = micro(b).ver("distancia"); return corre(b) ? (d ? `La placa mide ${coma(d, 1)} cm` : "La placa no recibe eco") : ""; },
      mide(b) { const m = micro(b), real = b.parte("m1").o.dist, d = m.ver("distancia"); if (real !== b.distAntes) { b.distAntes = real; b.distDesde = b.t; } if (b.t - b.distDesde < 0.35 || !corre(b)) return; const on = ["d1", "d2", "d3"].map((q) => b.i(q) > 0.005); if (Math.abs(d - real) < 1) { if (real < 30 && on.join() === "true,false,false") vio(b, "cerca"); if (real >= 30 && real < 100 && on.join() === "false,true,false") vio(b, "medio"); if (real > 100 && on.join() === "false,false,true") vio(b, "lejos"); } if (real > 402 && d === 0 && on.join() === "false,false,false" && /fuera de rango\s*$/.test(m.monitor.texto)) vio(b, "nada"); },
      revision: [
        { t: "A menos de 30 cm mide bien y enciende el rojo", ve: (b) => visto(b, "cerca"), d: (b) => (micro(b).ver("distancia") ? `${coma(micro(b).ver("distancia"), 1)} cm` : "") },
        { t: "Entre 30 y 100 cm, el amarillo", ve: (b) => visto(b, "medio") },
        { t: "Más lejos, el verde", ve: (b) => visto(b, "lejos") },
        { t: "Sobre 4 m no hay eco, y el programa lo dice", ve: (b) => visto(b, "nada") },
      ],
      guion(b) { [15, 60, 250, 430].forEach((d) => { b.mover("m1", d); b.avanzar(700); }); },
      onda: { titulo: "Osciloscopio: disparo y eco", ventana: 0.03, rango: [0, 5.2], carriles: true, disparo: { nivel: 2.5, antes: 0.05 }, canales: [{ t: "TRIG, pulso de 10 µs", v: (b) => b.v("u1.9", "u1.GND") }, { t: "ECHO, en alto mientras viaja el sonido", v: (b) => b.v("u1.10", "u1.GND") }] },
      ideas: [
        "El sensor manda un golpe de ultrasonido de 40 kHz y deja ECHO en alto hasta que vuelve. A 20 °C el sonido recorre 343 metros por segundo: cada centímetro de ida y vuelta demora 58 µs.",
        "pulseIn() mide cuánto dura ese pulso. La distancia es tiempo por velocidad, dividido por 2, porque el sonido hace el viaje dos veces.",
        "La velocidad del sonido cambia con la temperatura: v = 331,3 + 0,606 · T. Con 20 grados de diferencia, el error es de un 3,5 %.",
        "Si no vuelve nada en 30 ms, pulseIn() entrega 0. Eso no significa 0 cm: significa que no hay medida.",
      ],
      prueba: [
        { t: "Baja la temperatura a −10 °C sin tocar el código, con el objeto a 3 metros. La medida se pasa por unos 16 cm.", hace: (b) => { b.ambientar("temp", -10); b.mover("m1", 300); } },
        { t: "Corrige GRADOS a −10 en el código y vuelve a medir.", hace: (b) => { b.ambientar("temp", -10); b.mover("m1", 300); micro(b).cargar(b.sketch("u1").replace("GRADOS = 20", "GRADOS = -10")); } },
        { t: "Acorta el pulso de disparo a 2 µs. El sensor lo ignora.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("delayMicroseconds(10)", "delayMicroseconds(2)")); } },
      ],
    },
    {
      n: 25, id: "siete-segmentos", t: "Contador de 7 segmentos con 74HC595", placa: 830,
      o: "Muestra de 0 a F en un display usando solo tres pines de la placa.",
      partes: [["u1", "uno", {}], ["u2", "hc595", {}], ["x1", "seg7", {}], ...Array.from({ length: 8 }, (_, i) => [`r${i + 1}`, "resistencia", { ohm: 470 }]), ["s1", "pulsador", { rotulo: "Subir", rebota: true }], ["s2", "pulsador", { rotulo: "Bajar", rebota: true }]],
      montaje: { u2: "e5", x1: "d28", ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`r${i + 1}`, `d${16 + i} g${16 + i}`])), s1: "e40", s2: "e46" },
      cables: [["u1.5V", "A+1", "rojo"], ["u1.GND", "B-1", "negro"], ["A-50", "B-50", "negro"], ["j5", "A+3", "rojo"], ["a12", "B-9", "negro"], ["j11", "A+8", "rojo"], ["j8", "A-6", "negro"], ["u1.4", "i7", "blanco"], ["u1.5", "i10", "amarillo"], ["u1.6", "i9", "verde"],
        ["g6", "a16", "azul"], ["a5", "a17", "amarillo"], ["b6", "b18", "verde"], ["a7", "a19", "naranjo"], ["b8", "b20", "violeta"], ["a9", "a21", "azul"], ["b10", "b22", "amarillo"], ["a11", "a23", "verde"], ["j16", "j31", "azul"], ["i17", "j32", "amarillo"], ["j18", "a31", "verde"], ["j19", "a29", "naranjo"], ["j20", "a28", "violeta"], ["i21", "j29", "azul"], ["h22", "j28", "amarillo"], ["j23", "a32", "verde"], ["a30", "B-24", "negro"], ["u1.2", "a40", "blanco"], ["a42", "B-34", "negro"], ["u1.3", "a46", "naranjo"], ["a48", "B-39", "negro"]],
      repite: { partes: ["u2", "x1", "r1"], cables: [10, 18], texto: "Repetir en los demás segmentos" },
      sketch: `// Contador hexadecimal: tres pines mandan ocho segmentos
const int DATOS = 4, RELOJ = 5, RETEN = 6;
const int SUBIR = 2, BAJAR = 3;

// Bit 0: segmento a ... bit 6: segmento g, bit 7: punto
const byte SIMBOLOS[] = {0x3F, 0x06, 0x5B, 0x4F, 0x66, 0x6D, 0x7D, 0x07,
                         0x7F, 0x6F, 0x77, 0x7C, 0x39, 0x5E, 0x79, 0x71};
int valor = 0;

void mostrar(int n) {
  byte segmentos = SIMBOLOS[n];
  if (n > 9) bitSet(segmentos, 7);               // el punto avisa que es una letra
  digitalWrite(RETEN, LOW);
  shiftOut(DATOS, RELOJ, MSBFIRST, segmentos);   // entran uno por uno
  digitalWrite(RETEN, HIGH);                     // y salen los ocho juntos
}

bool tocado(int boton) {
  if (digitalRead(boton) == HIGH) return false;
  delay(30);                                     // pasa el rebote
  if (digitalRead(boton) == HIGH) return false;
  while (digitalRead(boton) == LOW) delay(5);    // espera que lo suelten
  delay(30);
  return true;
}

void setup() {
  pinMode(DATOS, OUTPUT);
  pinMode(RELOJ, OUTPUT);
  pinMode(RETEN, OUTPUT);
  pinMode(SUBIR, INPUT_PULLUP);
  pinMode(BAJAR, INPUT_PULLUP);
  mostrar(valor);
}

void loop() {
  int antes = valor;
  if (tocado(SUBIR)) valor = (valor + 1) % 16;
  if (tocado(BAJAR)) valor = (valor + 15) % 16;  // sumar 15 es restar 1
  if (valor != antes) mostrar(valor);
}
`,
      dato: (b) => { const { s } = b.parte("u2"); return b.parte("u2").puesta && s.reg !== undefined ? `Registro ${(s.reg | 256).toString(2).slice(1)} · Salidas ${(s.sal | 256).toString(2).slice(1)}` : ""; },
      mide(b) { const v = micro(b).ver("valor"), x = b.parte("x1"), ve = x.puesta ? x.c.ve(x) : 0; if (v !== b.valAntes) { b.valDesde = b.t; if (b.valAntes !== undefined && corre(b)) vio(b, v === (b.valAntes + 1) % 16 ? "sube" : "baja"); b.valAntes = v; } if (b.t - b.valDesde > 0.15 && ve === (HEXA[v] | (v > 9 ? 128 : 0)) && corre(b)) vio(b, `n${v}`); },
      revision: [
        { t: "El 8 se ve entero, con sus siete segmentos", ve: (b) => visto(b, "n8") },
        { t: "Las letras de A a F llevan el punto encendido", ve: (b) => [10, 11, 12, 13, 14, 15].some((i) => visto(b, `n${i}`)), d: (b) => `${HEXA.filter((_, i) => visto(b, `n${i}`)).length} de 16` },
        { t: "Un botón sube y el otro baja", ve: (b) => visto(b, "sube", "baja") },
        { t: "El integrado entrega menos de 70 mA en total", ok: (b) => { const m = b.parte("u2").m; return Boolean(m) && m.suma > 0.003 && m.suma < 0.07; }, d: (b) => (b.parte("u2").m ? amps(b.parte("u2").m.suma) : "") },
        { t: "La habilitación va a tierra y el borrado a 5 V", ok: (b) => b.nodo("u2.13") !== undefined && b.nodo("u2.13") === b.nodo("u1.GND") && b.nodo("u2.10") === b.nodo("u1.5V") },
      ],
      guion(b) { const toca = (s) => { b.mover(s, true); b.avanzar(90); b.mover(s, false); b.avanzar(190); }; b.avanzar(250); for (let i = 0; i < 10; i++) toca("s1"); toca("s2"); },
      ideas: [
        "El 74HC595 recibe los bits de a uno, por un solo hilo. En cada pulso del reloj, todos se corren un lugar y entra el nuevo.",
        "Tiene dos memorias: una donde van entrando los bits y otra que manda las salidas. El pulso de retención copia la primera en la segunda, así no se ve el corrimiento.",
        "shiftOut() con MSBFIRST manda primero el bit 7. Al terminar, ese bit quedó en la última salida, Q7, y el bit 0 en Q0, que es el segmento a.",
        "Con 470 Ω pasan unos 6 mA por segmento. Los siete encendidos suman cerca de 42 mA: bajo los 70 que aguanta el integrado completo.",
      ],
      prueba: [
        { t: "Mira entrar los bits en cámara lenta. Fíjate en el registro y en las salidas, arriba de los botones.", hace: (b) => { micro(b).cargar(LENTO); } },
        { t: "Cambia MSBFIRST por LSBFIRST. Los segmentos salen en orden inverso y nada se entiende.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("MSBFIRST", "LSBFIRST")); } },
        { t: "Quita el cable de la pata 13, que habilita las salidas.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "j8")); } },
      ],
    },
    {
      n: 26, id: "cuatro-digitos", t: "Display de 4 dígitos multiplexado", placa: 830,
      o: "Muestra cuatro cifras a la vez encendiendo una sola en cada instante.",
      partes: [["u1", "uno", {}], ["x1", "seg7x4", {}], ...Array.from({ length: 8 }, (_, i) => [`r${i + 1}`, "resistencia", { ohm: 330 }]), ...[1, 2, 3, 4].flatMap((i) => [[`q${i}`, "npn", {}], [`rb${i}`, "resistencia", { ohm: 1000 }]])],
      montaje: { x1: "d50", ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`r${i + 1}`, `d${3 + i} g${3 + i}`])), ...Object.fromEntries([15, 21, 27, 33].flatMap((c, i) => [[`q${i + 1}`, `b${c}`], [`rb${i + 1}`, `d${c + 1} g${c + 1}`]])) },
      cables: [["u1.GND", "B-1", "negro"], ...Array.from({ length: 8 }, (_, i) => [`u1.${2 + i}`, `j${3 + i}`, ["azul", "amarillo", "verde", "naranjo"][i % 4]]), ["a3", "j51", "azul"], ["b4", "j55", "amarillo"], ["a5", "a53", "verde"], ["b6", "a51", "naranjo"], ["a7", "a50", "azul"], ["b8", "j52", "amarillo"], ["a9", "a54", "verde"], ["b10", "a52", "naranjo"],
        ...[[15, 11, "j50"], [21, 16, "j53"], [27, 21, "j54"], [33, 26, "a55"]].flatMap(([c, k, d], i) => [[`a${c}`, `B-${k}`, "negro"], [`u1.${10 + i}`, `j${c + 1}`, "blanco"], [`c${c + 2}`, d, "violeta"]])],
      repite: { partes: ["x1", "r1", "q1", "rb1"], cables: [0, 1, 9, 17, 18, 19], texto: "Repetir en los demás dígitos y segmentos" },
      sketch: `// Cronómetro con décimas en cuatro dígitos que comparten segmentos
const int SEG[] = {2, 3, 4, 5, 6, 7, 8, 9};   // a, b, c, d, e, f, g y punto
const int DIG[] = {10, 11, 12, 13};           // de izquierda a derecha
const byte NUMEROS[] = {0x3F, 0x06, 0x5B, 0x4F, 0x66,
                        0x6D, 0x7D, 0x07, 0x7F, 0x6F};
const int ESPERA = 2;          // ms que dura encendido cada dígito
const bool APAGAR = true;      // borrar antes de cambiar evita fantasmas
unsigned int decimas = 0;

void segmentos(byte b) {
  for (int i = 0; i < 8; i++) digitalWrite(SEG[i], bitRead(b, i));
}

void setup() {
  for (int i = 0; i < 8; i++) pinMode(SEG[i], OUTPUT);
  for (int i = 0; i < 4; i++) pinMode(DIG[i], OUTPUT);
}

void loop() {
  decimas = millis() / 100 % 10000;
  int cifras[] = {decimas / 1000, decimas / 100 % 10,
                  decimas / 10 % 10, decimas % 10};
  for (int d = 0; d < 4; d++) {
    byte b = NUMEROS[cifras[d]];
    if (d == 2) bitSet(b, 7);               // el punto, antes de las décimas
    if (APAGAR) segmentos(0);
    digitalWrite(DIG[(d + 3) % 4], LOW);    // apaga el dígito anterior
    digitalWrite(DIG[d], HIGH);
    segmentos(b);
    delay(ESPERA);
  }
}
`,
      mide(b) {
        const m = micro(b), x = b.parte("x1"), s = b.pulsos("digito", b.v("u1.10", "u1.GND"), 2.5), n = m.ver("decimas"); if (!x.puesta || !x.s.medios || !corre(b)) return; const c = [Math.floor(n / 1000), Math.floor(n / 100) % 10, Math.floor(n / 10) % 10, n % 10].map((v, i) => HEXA[v] | (i === 2 ? 128 : 0)); if (n !== b.decAntes) { b.decAntes = n; b.decDesde = b.t; }
        if (b.t - b.decDesde > 0.06 && n >= 20) sostiene(b, "hora", c.every((v, j) => x.c.ve(x, j) === v), 0.3); if (s.version === b.version && s.periodo > 0 && s.periodo < 0.0167) vio(b, "rapido");
        // Fantasma: un segmento que debería estar apagado y recibe algo de corriente
        if (b.t - b.decDesde > 0.07 && n % 10) { let peor = 0; x.s.medios.slice(0, 3).forEach((l, j) => l.forEach((i, k) => { if (!((c[j] >> k) & 1)) peor = Math.max(peor, i); })); b.fantasma = peor; sostiene(b, "limpio", visto(b, "hora") && peor < 1e-5, 0.02); }
      },
      revision: [
        { t: "Las cuatro cifras muestran el tiempo, con el punto en su lugar", ve: (b) => visto(b, "hora"), d: (b) => (micro(b).ver("decimas") !== undefined ? `${coma(micro(b).ver("decimas") / 10, 1)} s` : "") },
        { t: "Cada dígito se repasa más de 60 veces por segundo", ve: (b) => visto(b, "rapido"), d: (b) => (b.senales && b.senales.digito.periodo ? `${coma(1 / b.senales.digito.periodo)} veces` : "") },
        { t: "No hay fantasmas: los segmentos apagados no reciben nada", ve: (b) => visto(b, "limpio"), d: (b) => (b.fantasma > 1e-6 ? amps(b.fantasma) : "") },
      ],
      guion(b) { b.avanzar(2700); },
      onda: { titulo: "Los cuatro dígitos se turnan", ventana: 0.024, rango: [0, 5.2], carriles: true, disparo: { nivel: 2.5, antes: 0.05 }, canales: [10, 11, 12, 13].map((k, i) => ({ t: `Dígito ${i + 1}, pin ${k}`, v: (b) => b.v(`u1.${k}`, "u1.GND") })) },
      ideas: [
        "Los segmentos iguales de los cuatro dígitos están unidos: 12 patas en vez de 32. En cada instante hay un solo dígito conectado a tierra, y solo ese enciende.",
        "Cambiando cada 2 ms, los cuatro se repasan 125 veces por segundo. El ojo no alcanza a ver el cambio y los junta en un solo número.",
        "Por el común de un dígito pasan hasta 60 mA, demasiado para un pin. Por eso cada uno lleva su transistor.",
        "Cada dígito está encendido la cuarta parte del tiempo, así que brilla menos que uno fijo con la misma resistencia.",
      ],
      prueba: [
        { t: "Sube ESPERA a 60 ms y descubre el truco: los dígitos encienden de a uno.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("ESPERA = 2", "ESPERA = 60")); } },
        { t: "Pon APAGAR en false. Cada dígito muestra por un instante los segmentos del anterior: son los fantasmas.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("APAGAR = true", "APAGAR = false")); } },
      ],
    },
    {
      n: 27, id: "pir", t: "Alarma de movimiento PIR", placa: 400,
      o: "Arma una alarma que se activa sola, suena si alguien se mueve y se calla con un botón.",
      partes: [["u1", "uno", {}], ["m1", "pieza", { x: -80, rotulo: "Persona" }], ["q1", "pir", {}], ["r1", "resistencia", { ohm: 100 }], ["z1", "buzzer", {}], ["d1", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }], ["s1", "pulsador", { rotulo: "Botón", rebota: true }]],
      montaje: { q1: "g9", r1: "c3 c7", z1: "d7 d11", d1: "d17 d18", r2: "a18 B-15", s1: "e24" }, ritmos: [1, 10],
      cables: [["u1.GND", "B-1", "negro"], ["u1.5V", "f9", "rojo"], ["f11", "e14", "negro"], ["a14", "B-11", "negro"], ["u1.3", "f10", "amarillo"], ["u1.8", "a3", "naranjo"], ["a11", "B-9", "negro"], ["u1.7", "b17", "azul"], ["u1.2", "a24", "blanco"], ["a26", "B-21", "negro"]],
      sketch: `// Alarma con sensor PIR, como máquina de estados
const int SENSOR = 3, BUZZER = 8, LED = 7, BOTON = 2;

enum Estado { DESARMADA, ARMANDO, ARMADA, ALARMA, SILENCIADA };
Estado estado = DESARMADA;
unsigned long desde = 0;

bool estable = HIGH, anterior = HIGH;
unsigned long cambio = 0;

bool tocado() {                       // un solo aviso por toque
  bool lectura = digitalRead(BOTON);
  if (lectura != anterior) { anterior = lectura; cambio = millis(); }
  if (lectura != estable && millis() - cambio > 30) {
    estable = lectura;
    return estable == LOW;
  }
  return false;
}

void pasarA(Estado nuevo) {
  estado = nuevo;
  desde = millis();
  noTone(BUZZER);
}

void setup() {
  pinMode(SENSOR, INPUT);
  pinMode(LED, OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
}

void loop() {
  bool toque = tocado();
  unsigned long lleva = millis() - desde;

  switch (estado) {
    case DESARMADA:
      digitalWrite(LED, LOW);
      if (toque) pasarA(ARMANDO);
      break;
    case ARMANDO:                     // 10 s para salir, y el sensor pide un minuto
      digitalWrite(LED, (lleva / 500) % 2);
      if (toque) pasarA(DESARMADA);
      else if (lleva >= 10000 && millis() >= 62000) pasarA(ARMADA);
      break;
    case ARMADA:
      digitalWrite(LED, HIGH);
      if (toque) pasarA(DESARMADA);
      else if (digitalRead(SENSOR) == HIGH) pasarA(ALARMA);
      break;
    case ALARMA:
      digitalWrite(LED, (lleva / 100) % 2);
      tone(BUZZER, (lleva / 250) % 2 ? 1200 : 800);
      if (toque) pasarA(SILENCIADA);
      break;
    case SILENCIADA:                  // callada, pero recuerda que hubo alguien
      digitalWrite(LED, (lleva / 1000) % 2);
      if (toque) pasarA(DESARMADA);
      break;
  }
}
`,
      dato: (b) => { const e = ["desarmada", "armando", "armada", "¡alarma!", "silenciada"][micro(b).ver("estado")], s = b.parte("q1").s.edad || 0; return e ? `Alarma: ${e}${s < 60 ? `. El sensor se estabiliza en ${Math.ceil(60 - s)} s` : ""}` : ""; },
      mide(b) { const m = micro(b), e = m.ver("estado"), suena = b.parte("z1").s.f > 500, alto = b.v("u1.3", "u1.GND") > 3; if (e === 0 && alto && !suena && b.parte("q1").s.edad > 60) sostiene(b, "libre", true, 0.3); if (e === 2 && b.i("d1") > 0.005) vio(b, "armada"); if (visto(b, "armada") && e === 3) sostiene(b, "suena", suena, 0.3); if (visto(b, "suena") && e === 4 && !suena) sostiene(b, "calla", true, 0.3); if (e === 3 && !alto && b.estAntes === 2) vio(b, "falsa"); b.estAntes = e; },
      revision: [
        { t: "Desarmada, alguien se mueve y no suena", ve: (b) => visto(b, "libre") },
        { t: "Con un toque se arma sola a los 10 s, con el LED fijo", ve: (b) => visto(b, "armada") },
        { t: "Armada, el movimiento hace sonar la sirena", ve: (b) => visto(b, "suena") },
        { t: "Otro toque la calla", ve: (b) => visto(b, "calla") },
      ],
      guion(b) { const toca = () => { b.mover("s1", true); b.avanzar(120); b.mover("s1", false); b.avanzar(200); }, camina = () => [-40, -20, 0, 20, 60].forEach((x) => { b.mover("m1", x); b.avanzar(200); }); b.avanzar(62500); camina(); b.avanzar(4500); toca(); b.avanzar(10500); camina(); b.avanzar(900); toca(); b.avanzar(500); },
      ideas: [
        "El PIR no ve personas: ve cambios de calor. Su lente reparte el campo en franjas, y quien se mueve pasa de una a otra. Si te quedas quieto, desapareces.",
        "Al darle tensión necesita cerca de un minuto para acostumbrarse a la temperatura de la pieza. Mientras tanto da avisos falsos, así que el programa no la arma antes.",
        "Su salida es de 3,3 V, y el Uno lee un 1 desde los 3 V. Funciona, pero con poco margen: un cable largo o un divisor lo harían fallar.",
        "La máquina de estados decide qué hace el mismo botón en cada momento: armar, callar o desarmar.",
      ],
      prueba: [
        { t: "Quita la espera de 62 segundos y arma apenas enciendes. Los avisos falsos del sensor la hacen sonar.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(" && millis() >= 62000", "")); b.reponer("q1"); } },
        { t: "Deja a la persona quieta dentro del cono. A los 3 segundos el sensor deja de verla.", hace: (b) => { b.mover("m1", 0); } },
      ],
    },
    {
      n: 28, id: "humedad-suelo", t: "Humedad de suelo", placa: 400,
      o: "Calibra un sensor en dos puntos y convierte su lectura en un porcentaje.",
      partes: [["u1", "uno", {}], ["m1", "maceta", { hum: 40, rotulo: "Tierra" }], ["d1", "rgb", {}], ["r1", "resistencia", { ohm: 220 }], ["r2", "resistencia", { ohm: 150 }], ["r3", "resistencia", { ohm: 150 }]],
      montaje: { d1: "b20", r1: "d20 g20", r2: "d22 g22", r3: "d23 g23" },
      cables: [["u1.GND", "B-1", "negro"], ["u1.5V", "m1.VCC", "rojo"], ["m1.GND", "B-2", "negro"], ["m1.AOUT", "u1.A0", "amarillo"], ["a21", "B-17", "negro"], ["u1.9", "j20", "rojo"], ["u1.10", "j22", "verde"], ["u1.11", "j23", "azul"]],
      inicio: `// Humedad de suelo. Falta calibrar: anota la lectura en seco y en agua
const int SENSOR = A0;
const int ROJO = 9, VERDE = 10, AZUL = 11;

const int EN_SECO = 1023;    // cámbialo por lo que leas con la tierra seca
const int EN_AGUA = 0;       // y por lo que leas en agua

int cruda = 0, humedad = 0;

void color(int r, int v, int a) {
  analogWrite(ROJO, r);
  analogWrite(VERDE, v);
  analogWrite(AZUL, a);
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  cruda = analogRead(SENSOR);
  humedad = constrain(map(cruda, EN_SECO, EN_AGUA, 0, 100), 0, 100);

  if (humedad < 30) color(255, 0, 0);          // sed
  else if (humedad < 75) color(0, 120, 0);     // bien
  else color(0, 0, 255);                       // demasiada agua

  Serial.print("lectura:");
  Serial.print(cruda);
  Serial.print(" humedad:");
  Serial.println(humedad);
  delay(200);
}
`,
      get sketch() { return this.inicio.replace("// Humedad de suelo. Falta calibrar: anota la lectura en seco y en agua", "// Humedad de suelo, calibrada en dos puntos").replace("EN_SECO = 1023;    // cámbialo por lo que leas con la tierra seca", "EN_SECO = 583;     // lo que midió este sensor en tierra seca").replace("EN_AGUA = 0;       // y por lo que leas en agua", "EN_AGUA = 247;     // y en agua. Cada sensor da valores distintos"); },
      dato: (b) => (micro(b).ver("cruda") !== undefined && corre(b) ? `Lectura ${micro(b).ver("cruda")}. El programa dice ${micro(b).ver("humedad")} %` : ""),
      mide(b) { const h = b.parte("m1").o.hum, v = micro(b).ver("humedad"), m = b.parte("d1").s.medios || [0, 0, 0], solo = (k) => m[k] > 0.003 && m.every((x, i) => i === k || x < 2e-4); if (h !== b.humAntes) { b.humAntes = h; b.humDesde = b.t; } if (b.t - b.humDesde < 0.45 || !corre(b)) return; sostiene(b, "seco", h < 3 && v < 5 && solo(0), 0.3); sostiene(b, "agua", h > 97 && v > 95 && solo(2), 0.3); sostiene(b, "medio", h >= 35 && h <= 70 && Math.abs(v - h) <= 5 && solo(1), 0.3); },
      revision: [
        { t: "Con la tierra seca marca menos de 5 %, y el LED va en rojo", ve: (b) => visto(b, "seco") },
        { t: "En agua marca más de 95 %, y el LED va en azul", ve: (b) => visto(b, "agua") },
        { t: "Entre medio sigue la humedad con 5 puntos de error o menos", ve: (b) => visto(b, "medio"), d: (b) => (corre(b) ? `${micro(b).ver("humedad")} %` : "") },
      ],
      guion(b) { [0, 100, 50].forEach((h) => { b.mover("m1", h); b.avanzar(1000); }); },
      ideas: [
        "El sensor capacitivo mide cuánta agua hay a su alrededor sin que el metal la toque. Su salida baja cuando sube la humedad: en seco da cerca de 2,8 V y en agua, 1,2.",
        "Cada unidad es distinta, así que se calibra. Se anota la lectura en los dos extremos y map() reparte lo de en medio. Sirve aunque el primer número sea mayor que el segundo.",
        "constrain() corta lo que se pasa: sin él, un poco de ruido daría −1 % o 102 %.",
        "El sensor resistivo es más barato, pero pasa corriente por la tierra. En pocos días la electrólisis se come sus pistas y la lectura cambia sola.",
      ],
      prueba: [
        { t: "Cambia al sensor resistivo y espera un minuto. Aquí el desgaste va acelerado: la misma tierra parece cada vez más seca.", hace: (b) => { b.cambiarValor("m1", "resistivo", true); } },
        { t: "Escribe los dos valores al revés, 247 y 583. Marca lo contrario de lo que hay.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("EN_SECO = 583", "EN_SECO = 247").replace("EN_AGUA = 247", "EN_AGUA = 583")); } },
      ],
    },
    {
      n: 29, id: "oled", t: "Gráficos en OLED", placa: 400,
      o: "Dibuja en una pantalla de 128 x 64 puntos la tensión de un potenciómetro.",
      partes: [["u1", "uno", {}], ["p1", "potenciometro", { ohm: 10e3, pos: 0.6, rotulo: "Señal" }], ["x1", "oled", { dir: 0x3c }]],
      montaje: { p1: "c4", x1: "j17" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a4", "B-3", "negro"], ["a8", "B+6", "rojo"], ["u1.A0", "a6", "naranjo"], ["B+25", "A+25", "rojo"], ["B-25", "A-25", "negro"], ["A-14", "h17", "negro"], ["A+15", "h18", "rojo"], ["u1.SCL", "f19", "amarillo"], ["u1.SDA", "f20", "verde"]],
      sketch: `// Osciloscopio lento en una pantalla OLED
#include <Wire.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

const byte DIR = 0x3C;
const int X0 = 18, ANCHO = 108, ALTO = 54;   // zona del gráfico
Adafruit_SSD1306 pantalla(128, 64, &Wire, -1);
byte alturas[ANCHO];                         // una por columna
int lectura = 0;

bool contesta(byte dir) {
  Wire.beginTransmission(dir);
  return Wire.endTransmission() == 0;
}

void ejes() {
  pantalla.drawFastVLine(X0 - 1, 0, ALTO + 1, SSD1306_WHITE);
  pantalla.drawFastHLine(X0 - 1, ALTO, ANCHO + 1, SSD1306_WHITE);
  pantalla.setCursor(0, 0);
  pantalla.print("5V");
  pantalla.setCursor(0, ALTO - 7);
  pantalla.print("0V");
}

void setup() {
  Serial.begin(9600);
  Wire.begin();
  if (!contesta(DIR)) Serial.println("La pantalla no contesta: revisa cables y direccion.");
  if (!pantalla.begin(SSD1306_SWITCHCAPVCC, DIR)) Serial.println("No queda memoria para la pantalla.");
  pantalla.setTextSize(1);
  pantalla.setTextColor(SSD1306_WHITE);
}

void loop() {
  lectura = analogRead(A0);
  for (int i = 0; i < ANCHO - 1; i++) alturas[i] = alturas[i + 1];   // todo se corre a la izquierda
  alturas[ANCHO - 1] = map(lectura, 0, 1023, 0, ALTO - 1);

  pantalla.clearDisplay();                   // borra en la memoria
  ejes();
  for (int i = 1; i < ANCHO; i++) {
    pantalla.drawLine(X0 + i - 1, ALTO - 1 - alturas[i - 1],
                      X0 + i, ALTO - 1 - alturas[i], SSD1306_WHITE);
  }
  pantalla.setCursor(X0 + 4, 57);
  pantalla.print(lectura * 5.0 / 1023);
  pantalla.print(" V");
  pantalla.display();                        // recién aquí se ve
}
`,
      dato: (b) => { const { obra } = micro(b); return obra ? `Memoria ocupada: ${coma(obra.ram)} de ${coma(obra.total)} bytes. El cuadro de la pantalla se lleva 1.024` : ""; },
      mide(b) { const x = b.parte("x1"), { s } = x, pos = b.parte("p1").o.pos; if (!x.puesta || !s.on || !corre(b)) return; if (s.cuadros !== b.cuadroAntes) { if (b.cuadroT) b.cps = 1 / (b.t - b.cuadroT); b.cuadroAntes = s.cuadros; b.cuadroT = b.t; if (b.cps > 5) vio(b, "vivo"); } if (pos !== b.posAntes) { b.posAntes = pos; b.posDesde = b.t; } if (b.t - b.posDesde < 0.25) return; let y = -1; for (let j = 0; j < 54; j++) if (s.px[j * 128 + 125]) { y = j; break; } let eje = true; for (let j = 0; j < 55; j++) eje = eje && Boolean(s.px[j * 128 + 17]); if (eje) vio(b, "ejes"); if (y >= 0 && Math.abs(53 - y - pos * 53) <= 2) { if (pos < 0.35) vio(b, "bajo"); if (pos > 0.65) vio(b, "alto"); } },
      revision: [
        { t: "La pantalla contesta y se refresca más de 5 veces por segundo", ve: (b) => visto(b, "vivo"), d: (b) => (b.cps ? `${coma(b.cps)} cuadros por segundo` : "") },
        { t: "Se ven los ejes del gráfico", ve: (b) => visto(b, "ejes") },
        { t: "La línea sigue a la perilla, abajo y arriba", ve: (b) => visto(b, "bajo", "alto"), d: (b) => (corre(b) ? volts(((micro(b).ver("lectura") || 0) * 5) / 1023) : "") },
      ],
      guion(b) { [0.2, 0.8].forEach((v) => { b.mover("p1", v); b.avanzar(700); }); },
      ideas: [
        "La pantalla tiene 8192 puntos. La librería guarda uno por bit en la memoria de la placa: 1024 bytes, la mitad de lo que tiene el Uno.",
        "Nada de lo que dibujas se ve hasta llamar a display(), que manda el cuadro completo por I2C. Así no se nota el borrado.",
        "Las coordenadas parten arriba a la izquierda, y la y crece hacia abajo. Por eso la altura se resta.",
        "Mandar 1024 bytes a 400 kHz toma unos 25 ms. Ese es el techo: menos de 40 cuadros por segundo.",
      ],
      prueba: [
        { t: "Carga el cubo que gira: ocho vértices, doce aristas y una proyección.", hace: (b) => { micro(b).cargar(CUBO); } },
        { t: "Agrega un arreglo de 400 enteros. Ya no queda memoria y begin() devuelve false.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("int lectura = 0;", "int lectura = 0;\nint datos[400];")); } },
        { t: "Cambia el módulo por uno de dirección 0x3D. El monitor avisa que no contesta.", hace: (b) => { b.cambiarValor("x1", "dir", 0x3d); micro(b).reiniciar(); } },
      ],
    },
    {
      n: 30, id: "matriz-max7219", t: "Matriz LED 8x8 con texto", placa: 400,
      o: "Haz correr un mensaje por una matriz de puntos, escribiendo en los registros de su integrado.",
      partes: [["u1", "uno", {}], ["x1", "matriz", { n: 1 }]], montaje: {},
      cables: [["u1.5V", "x1.VCC", "rojo"], ["u1.GND", "x1.GND", "negro"], ["u1.11", "x1.DIN", "verde"], ["u1.10", "x1.CS", "amarillo"], ["u1.13", "x1.CLK", "azul"]],
      sketch: letrero(1, "¡Hola, ñandú! "),
      mide(b) {
        const x = b.parte("x1"), { s } = x; if (!s.mod || !corre(b)) return; const m = s.mod; if (m.every((q) => q.anda && q.barrido === 7 && !q.decodifica && !q.prueba)) vio(b, "registros"); if (s.version === b.verAntes) { if (b.t - (b.verT || 0) < 0.012 || b.leido === s.version) return; } else { b.verAntes = s.version; b.verT = b.t; return; }
        // La pantalla quedó quieta un instante: se lee por columnas y se compara con la anterior
        b.leido = s.version; const w = 8 * m.length, col = Array.from({ length: w }, (_, i) => { let v = 0; for (let y = 0; y < 8; y++) if (x.c.punto(x, i, y)) v |= 1 << y; return v; }), a = b.colAntes; b.colAntes = col; if (!a || a.length !== w) { b.cinta = []; return; } const corrio = col.slice(0, -1).every((v, i) => v === a[i + 1]), dt = b.verT - (b.corrioT || 0); b.corrioT = b.verT;
        if (corrio) { b.cinta = b.cinta || []; b.cinta.push(col[w - 1]); if (b.cinta.length > 600) b.cinta.shift(); b.pasos = Math.abs(dt / (b.ritmoCol || dt) - 1) < 0.15 ? (b.pasos || 0) + 1 : 1; b.ritmoCol = dt; } else { b.pasos = 0; b.cinta = []; } if (b.pasos >= 25 && b.cinta.slice(-25).filter(Boolean).length > 8) vio(b, "corre");
      },
      revision: [
        { t: "Los registros quedan bien: encendido, ocho filas y sin decodificar números", ve: (b) => visto(b, "registros") },
        { t: "El texto se desliza de a una columna, a ritmo parejo", ve: (b) => visto(b, "corre"), d: (b) => (b.ritmoCol ? `${coma(1 / b.ritmoCol)} columnas por segundo` : "") },
      ],
      guion(b) { b.avanzar(2600); },
      ideas: [
        "El MAX7219 maneja los 64 LEDs con tres hilos. Recibe 16 bits: cuatro dicen qué registro y ocho, qué valor. Al subir CS, el dato queda puesto.",
        "Los registros 1 al 8 son las filas. Los demás son de ajuste: 9 decodifica números, 10 es el brillo, 11 cuántas filas se barren, 12 lo enciende y 15 prueba todos los LEDs.",
        "Al recibir tensión parte apagado y con cualquier cosa en su memoria. Por eso setup() ajusta los registros y borra las filas antes de encenderlo.",
        "Varios módulos se ponen en fila: lo que sale de uno entra al siguiente. Para cuatro se mandan 64 bits antes de subir CS, y solo cambia la constante MODULOS.",
        "La fuente guarda cada letra en cinco columnas. La ñ y las tildes ocupan dos bytes en UTF-8, y el programa las reconoce.",
      ],
      prueba: [
        { t: "Encadena cuatro matrices y cambia MODULOS a 4.", hace: (b) => { b.cambiarValor("x1", "n", 4); micro(b).cargar(letrero(4, "¡Electricidad Aplicada! ¿Qué número sigue? ")); } },
        { t: "Olvida el registro de encendido. Todo llega bien y no se ve nada.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  mandarATodos(0x0C, 1);", "  // mandarATodos(0x0C, 1);")); b.reponer("x1"); } },
        { t: "Salta el borrado de las filas: al encender aparece basura hasta que llega el texto.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("  for (int f = 1; f <= 8; f++) mandarATodos(f, 0);", "").replace("void loop() {", "void loop() {\n  if (millis() < 3000) return;   // espera, para alcanzar a verlo")); b.reponer("x1"); } },
        { t: "Sube el brillo de 2 a 15 y mira cuánto más consume.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("mandarATodos(0x0A, 2);", "mandarATodos(0x0A, 15);")); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica3;
