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
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica3;
