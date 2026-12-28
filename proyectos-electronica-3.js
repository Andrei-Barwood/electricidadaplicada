/* Laboratorio de electrónica, bloque 3: sensores y pantallas. El formato está explicado en proyectos-electronica-1.js. */
const ProyectosElectronica3 = (() => {
  "use strict";
  const { amps, volts, cifra } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b, micro = (b) => b.parte("u1").micro, coma = (v, d = 0) => v.toLocaleString("es-CL", { maximumFractionDigits: d }), corre = (b) => Boolean(micro(b).it) && !micro(b).error && micro(b).encendida;
  // Marca que algo ocurrió con este mismo montaje y este mismo programa
  const vio = (b, clave) => { const m = (b.vistas = b.vistas && b.vistas.v === b.version && b.vistas.t0 === micro(b).t0 ? b.vistas : { v: b.version, t0: micro(b).t0 }); m[clave] = true; }, visto = (b, ...claves) => Boolean(b.vistas && b.vistas.v === b.version && b.vistas.t0 === micro(b).t0 && claves.every((c) => b.vistas[c]));
  // Igual, pero la condición tiene que mantenerse un rato: una lectura al aire puede acertar por casualidad
  const sostiene = (b, clave, cumple, seg = 0.4) => { const m = (b.desde = b.desde || {}); if (!cumple) { m[clave] = null; return; } if (m[clave] === null || m[clave] === undefined) m[clave] = b.t; if (b.t - m[clave] >= seg) vio(b, clave); };
  const unidos = (b, parte, x, y) => { const [i, j] = b.parte(parte).c.patas.map((k) => b.nodo(`${parte}.${k}`)), [u, v] = [b.nodo(x), b.nodo(y)]; return i !== undefined && u !== undefined && u !== v && ((i === u && j === v) || (i === v && j === u)); };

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
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica3;
