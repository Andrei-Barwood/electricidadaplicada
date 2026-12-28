/* Laboratorio de electrónica, bloque 2: primeros pasos con Arduino. El formato está explicado en proyectos-electronica-1.js.
   Además, sketch es el programa de la placa. Compila igual en el IDE de Arduino. */
const ProyectosElectronica2 = (() => {
  "use strict";
  const { amps, volts } = typeof require === "function" ? require("./partes-electronica.js") : PartesElectronica;
  const entre = (v, a, b) => v >= a && v <= b, micro = (b) => b.parte("u1").micro, coma = (v, d = 0) => v.toLocaleString("es-CL", { maximumFractionDigits: d });

  // Dónde empieza el tema dentro de las notas oídas, o −1
  const TEMA = [-5, -5, -4, -2, -2, -4, -5, -7, -9, -9, -7, -5, -5, -7, -7].map((n) => 440 * 2 ** (n / 12)), inicioTema = (b) => b.canto.l.findIndex((_, i) => TEMA.every((f, k) => b.canto.l[i + k] && Math.abs(1200 * Math.log2(b.canto.l[i + k].f / f)) < 10));
  const CARA = [0, 0b0001000, 0b1000001, 0b1001001, 0b1010101, 0b1011101, 0b1110111], SEIS_MIL = `// ¿Es parejo el azar? Seis mil tiradas
int veces[7];

void setup() {
  Serial.begin(9600);
  randomSeed(analogRead(A5));
  for (int i = 0; i < 6000; i++) veces[random(1, 7)]++;
  for (int c = 1; c <= 6; c++) {
    Serial.print(c);
    Serial.print(": ");
    Serial.println(veces[c]);
  }
}

void loop() {
}
`;
  // Deja millis() a 4 segundos de volver a cero, como si el programa hubiera corrido todo ese tiempo: las tareas también avanzan
  const alBorde = (b) => { const m = micro(b), falta = 4294967296 - 4000 - m.H.millis(); m.saltoMs += falta; const a = m.ver("antes"); if (a) a.forEach((v, i) => { a[i] = v + falta; }); };
  const ARCOIRIS = `// Recorre todos los colores sin tocar las perillas
const int COLORES[] = {9, 10, 11};

int rampa(int t) {            // sube, se mantiene y baja; t va de 0 a 1535
  t = t % 1536;
  if (t < 256) return t;
  if (t < 768) return 255;
  if (t < 1024) return 1023 - t;
  return 0;
}

void setup() {
  for (int i = 0; i < 3; i++) pinMode(COLORES[i], OUTPUT);
}

void loop() {
  for (int t = 0; t < 1536; t++) {
    for (int i = 0; i < 3; i++) analogWrite(COLORES[i], rampa(t + 512 * i));
    delay(4);
  }
}
`;
  // Fracción del tiempo que el pin pasa en alto, en el último ciclo. Quieto en 0 o 5 V también cuenta
  const trabajo = (b) => { const s = b.senales && b.senales.pwm; if (!s || s.version !== b.version) return null; const quieto = b.t - Math.max(s.sube || 0, s.baja || 0); return quieto > 0.005 ? (s.alto ? 1 : 0) : s.periodo ? Math.min(1, s.enAlto / s.periodo) : null; };

  return [
    {
      n: 11, id: "blink", t: "Blink", placa: 400,
      o: "Carga tu primer programa y haz parpadear un LED desde el pin 8.",
      partes: [["u1", "uno", {}], ["r1", "resistencia", { ohm: 220 }], ["d1", "led", { color: "rojo" }]],
      montaje: { r1: "c8 c14", d1: "d14 d16" },
      cables: [["u1.8", "a8", "amarillo"], ["u1.GND", "B-12", "negro"], ["a16", "B-13", "negro"]],
      sketch: `// Blink: enciende y apaga un LED
const int LED = 8;

void setup() {
  pinMode(LED, OUTPUT);      // el pin 8 entrega corriente
}

void loop() {
  digitalWrite(LED, HIGH);   // 5 V: enciende
  delay(500);                // espera medio segundo
  digitalWrite(LED, LOW);    // 0 V: apaga
  delay(500);
}
`,
      mide(b) { b.pulsos("led", b.i("d1"), 0.005); },
      revision: [
        { t: "El programa está cargado y corre", ok: (b) => Boolean(micro(b).it) && !micro(b).error && micro(b).encendida, d: (b) => (micro(b).error ? "Con error" : "") },
        { t: "El LED enciende con 10 a 20 mA", ve: (b) => entre(b.i("d1"), 0.01, 0.02), d: (b) => amps(b.i("d1")) },
        { t: "El LED parpadea", ve: (b) => { const s = b.senales.led; return s.veces >= 2 && s.periodo > 0.06; }, d: (b) => (b.senales && b.senales.led.periodo ? `cada ${coma(b.senales.led.periodo * 1000)} ms` : "") },
      ],
      guion(b) { b.avanzar(3400); },
      onda: { titulo: "Osciloscopio: pin 8", ventana: 3, rango: [0, 5.2], canales: [{ t: "Pin 8", v: (b) => b.v("u1.8", "u1.GND") }] },
      ideas: [
        "setup() corre una sola vez, al encender. loop() se repite sin parar.",
        "digitalWrite() conecta el pin por dentro a 5 V o a tierra. delay() espera sin hacer nada más; el pin mantiene su nivel.",
        "Un pin del Uno entrega hasta 40 mA como máximo, y conviene no pasar de 20. Por eso el LED sigue llevando su resistencia.",
        "El LED marcado con L, en la placa, está unido al pin 13. Si cambias el número del pin en el código, parpadea ese.",
      ],
      prueba: [
        { t: "Cambia los dos delay(500) por delay(100) y carga: parpadea cinco veces más rápido.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/500/g, "100")); } },
        { t: "Usa el pin 13: el LED de la propia placa hace lo mismo, sin cables.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("LED = 8", "LED = 13")); } },
        { t: "Borra el pinMode. El pin queda de entrada y el LED apenas se nota.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("pinMode(LED, OUTPUT);", "")); } },
        { t: "Quita la resistencia y une el pin directo al LED. Pasan unos 100 mA: el LED se quema, y el pin trabajó a más del doble de su máximo.", hace: (b) => { b.quitarParte("r1"); return b.unir("b8", "b14", "naranjo"); } },
      ],
    },
    {
      n: 12, id: "semaforo", t: "Semáforo con cruce peatonal", placa: 400,
      o: "Ordena los tiempos de un semáforo que espera a que alguien quiera cruzar.",
      partes: [["u1", "uno", {}], ["m1", "cruce", { luces: ["d1", "d2", "d3", "d4", "d5"] }], ["d1", "led", { color: "rojo" }], ["r1", "resistencia", { ohm: 220 }], ["d2", "led", { color: "amarillo" }], ["r2", "resistencia", { ohm: 220 }], ["d3", "led", { color: "verde" }], ["r3", "resistencia", { ohm: 220 }], ["d4", "led", { color: "rojo" }], ["r4", "resistencia", { ohm: 220 }], ["d5", "led", { color: "verde" }], ["r5", "resistencia", { ohm: 220 }], ["s1", "pulsador", { rotulo: "Quiero cruzar" }]],
      montaje: { d1: "d3 d4", r1: "a4 B-3", d2: "d7 d8", r2: "a8 B-6", d3: "d10 d11", r3: "a11 B-9", d4: "d14 d15", r4: "a15 B-12", d5: "d17 d18", r5: "a18 B-15", s1: "e24" },
      cables: [["u1.GND", "B-1", "negro"], ["u1.10", "b3", "rojo"], ["u1.9", "b7", "amarillo"], ["u1.8", "b10", "verde"], ["u1.7", "b14", "naranjo"], ["u1.6", "b17", "azul"], ["u1.2", "a24", "blanco"], ["a26", "B-21", "negro"]],
      sketch: `// Semáforo con cruce peatonal, como máquina de estados
const int AUTO_ROJO = 10, AUTO_AMARILLO = 9, AUTO_VERDE = 8;
const int PEATON_ROJO = 7, PEATON_VERDE = 6;
const int BOTON = 2;

enum Estado { PASAN_AUTOS, AMARILLO, DESPEJE, CRUZAN, PARPADEO, VUELTA };
Estado estado = PASAN_AUTOS;
unsigned long desde = 0;   // cuándo empezó este estado
bool pedido = false;       // alguien apretó el botón

void luces(bool rojo, bool amarillo, bool verde, bool pRojo, bool pVerde) {
  digitalWrite(AUTO_ROJO, rojo);
  digitalWrite(AUTO_AMARILLO, amarillo);
  digitalWrite(AUTO_VERDE, verde);
  digitalWrite(PEATON_ROJO, pRojo);
  digitalWrite(PEATON_VERDE, pVerde);
}

void pasarA(Estado nuevo) {
  estado = nuevo;
  desde = millis();
}

void setup() {
  for (int pin = PEATON_VERDE; pin <= AUTO_ROJO; pin++) pinMode(pin, OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);   // suelto lee HIGH; apretado, LOW
}

void loop() {
  if (digitalRead(BOTON) == LOW) pedido = true;
  unsigned long lleva = millis() - desde;

  switch (estado) {
    case PASAN_AUTOS:
      luces(0, 0, 1, 1, 0);
      if (pedido && lleva >= 4000) pasarA(AMARILLO);
      break;
    case AMARILLO:
      luces(0, 1, 0, 1, 0);
      if (lleva >= 3000) pasarA(DESPEJE);
      break;
    case DESPEJE:                       // todos en rojo un segundo
      luces(1, 0, 0, 1, 0);
      if (lleva >= 1000) { pedido = false; pasarA(CRUZAN); }
      break;
    case CRUZAN:
      luces(1, 0, 0, 0, 1);
      if (lleva >= 6000) pasarA(PARPADEO);
      break;
    case PARPADEO:                      // queda poco: apúrate
      luces(1, 0, 0, 0, (lleva / 250) % 2);
      if (lleva >= 3000) pasarA(VUELTA);
      break;
    case VUELTA:
      luces(1, 0, 0, 1, 0);
      if (lleva >= 1000) pasarA(PASAN_AUTOS);
      break;
  }
}
`,
      dato: (b) => { const e = ["pasan los autos", "amarillo", "todos en rojo", "cruzan los peatones", "queda poco para cruzar", "todos en rojo"][micro(b).ver("estado")]; return e ? `Estado: ${e}` : ""; },
      mide(b) {
        const on = (id) => b.i(id) > 0.004, s = b.semaforo && b.semaforo.v === b.version ? b.semaforo : (b.semaforo = { v: b.version, l: [], choque: false }), luz = `${on("d1") ? "R" : ""}${on("d2") ? "A" : ""}${on("d3") ? "V" : ""}${on("d5") ? "p" : ""}`; if (on("d3") && on("d5")) s.choque = true; let u = s.l[s.l.length - 1]; if (u && u.luz !== luz && b.t - u.t < 0.002) { s.l.pop(); u = s.l[s.l.length - 1]; } // el programa cambia las luces una por una, en microsegundos
        if (!u || u.luz !== luz) { s.l.push({ luz, t: b.t }); if (s.l.length > 60) s.l.shift(); }
      },
      revision: [
        { t: "Sin nadie esperando, los autos tienen verde y el peatón, rojo", ve: (b) => b.i("d3") > 0.01 && b.i("d4") > 0.01 && b.i("d1") < 1e-4 && b.i("d5") < 1e-4 },
        { t: "Al pedir el cruce: amarillo de 3 s y 1 s con todo en rojo", ve: (b) => { const l = b.semaforo.l, i = l.findIndex((q, k) => q.luz === "A" && l[k + 1]?.luz === "R" && l[k + 2]?.luz === "Rp"); return i >= 0 && entre(l[i + 1].t - l[i].t, 2.9, 3.1) && entre(l[i + 2].t - l[i + 1].t, 0.9, 1.1); } },
        { t: "El peatón tiene 6 s de verde y después parpadea", ve: (b) => { const l = b.semaforo.l, i = l.findIndex((q, k) => q.luz === "Rp" && l[k + 1] && l[k + 1].t - q.t > 5.5); return i >= 0 && entre(l[i + 1].t - l[i].t, 5.9, 6.3) && l.slice(i).filter((q) => q.luz === "Rp").length > 4; } },
        { t: "Vuelve el verde de los autos", ve: (b) => { const l = b.semaforo.l; return l.some((q, k) => q.luz === "V" && l.slice(0, k).some((r) => r.luz === "Rp")); } },
        { t: "Nunca hay verde para autos y peatones a la vez", ok: (b) => !b.semaforo.choque && b.semaforo.l.length > 1, d: (b) => (b.semaforo && b.semaforo.choque ? "¡Hubo dos verdes!" : "") },
      ],
      guion(b) { b.avanzar(4200); b.mover("s1", true); b.avanzar(100); b.mover("s1", false); b.avanzar(14600); },
      ritmos: [1, 4],
      ideas: [
        "Una máquina de estados está siempre en una sola situación: pasan los autos, amarillo, todos en rojo. Cada una sabe qué luces enciende y qué tiene que pasar para seguir a la próxima.",
        "Así es imposible que queden dos verdes: no existe un estado que los encienda juntos.",
        "El programa nunca se detiene en un delay(). Compara millis() con la hora en que empezó el estado, y por eso alcanza a ver el botón en cualquier momento.",
        "INPUT_PULLUP activa una resistencia dentro del microcontrolador, de 20 a 50 kΩ. El pulsador va directo a tierra, y apretado se lee LOW.",
      ],
      prueba: [
        { t: "Cambia el tiempo de cruce a 10 segundos, para quienes caminan más lento.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("lleva >= 6000", "lleva >= 10000")); } },
        { t: "Quita el estado DESPEJE: el peatón recibe verde apenas termina el amarillo. ¿Qué pasa con el auto que venía justo?", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("pasarA(DESPEJE)", "{ pedido = false; pasarA(CRUZAN); }")); } },
        { t: "Borra PULLUP y deja solo INPUT. El pin queda al aire y el semáforo cree que alguien aprieta todo el tiempo.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("INPUT_PULLUP", "INPUT")); } },
      ],
    },
    {
      n: 13, id: "antirrebote", t: "Pulsador con antirrebote", placa: 400,
      o: "Cuenta los toques de un pulsador sin que sus rebotes sumen de más.",
      partes: [["u1", "uno", {}], ["s1", "pulsador", { rotulo: "Tocar", rebota: true }], ["d1", "led", { color: "azul" }], ["r1", "resistencia", { ohm: 150 }], ["c1", "ceramico", { f: 100e-9 }], ["r2", "resistencia", { ohm: 10e3 }]],
      extras: ["c1", "r2"], montaje: { s1: "e10", d1: "d20 d21", r1: "a21 B-17" },
      cables: [["u1.GND", "B-1", "negro"], ["u1.2", "a10", "blanco"], ["a12", "B-10", "negro"], ["u1.8", "b20", "azul"]],
      inicio: `// Cuenta toques. Pruébalo: ¿cuenta uno por cada toque?
const int BOTON = 2, LED = 8;

int anterior = HIGH;
int cuenta = 0;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int lectura = digitalRead(BOTON);
  if (lectura != anterior) {      // cambió
    anterior = lectura;
    if (lectura == LOW) {         // y está apretado
      cuenta++;
      digitalWrite(LED, cuenta % 2);
      Serial.print("Toques: ");
      Serial.println(cuenta);
    }
  }
}
`,
      sketch: `// Cuenta toques: acepta un cambio solo si se mantiene quieto 50 ms
const int BOTON = 2, LED = 8;
const unsigned long QUIETO = 50;

int estable = HIGH;          // último nivel aceptado
int anterior = HIGH;         // última lectura
unsigned long cambio = 0;    // cuándo cambió la lectura
int cuenta = 0;

void setup() {
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int lectura = digitalRead(BOTON);
  if (lectura != anterior) {      // se movió: empieza a contar de nuevo
    anterior = lectura;
    cambio = millis();
  }
  if (lectura != estable && millis() - cambio >= QUIETO) {
    estable = lectura;
    if (estable == LOW) {
      cuenta++;
      digitalWrite(LED, cuenta % 2);
      Serial.print("Toques: ");
      Serial.println(cuenta);
    }
  }
}
`,
      dato: (b) => (micro(b).ver("cuenta") === undefined ? "" : `Tocaste ${b.toques || 0} veces y el programa contó ${micro(b).ver("cuenta")}`),
      mide(b) { const m = micro(b), on = Boolean(b.parte("s1").o.apretado), v = b.v("u1.2", "u1.GND"); if (b.desde !== m.t0) { b.desde = m.t0; b.toques = 0; b.rebotes = 0; b.eran = false; } if (on && !b.eran) { b.toques++; b.cambios = 0; } b.eran = on; if (v === null) return; const alto = v > 2.5; if (b.alto !== undefined && alto !== b.alto) { b.cambios = (b.cambios || 0) + 1; b.rebotes = Math.max(b.rebotes, b.cambios); } b.alto = alto; },
      revision: [
        { t: "El contacto rebota: cambia varias veces en un solo toque", ve: (b) => b.toques > 0 && b.rebotes >= 3, d: (b) => (b.rebotes ? `hasta ${b.rebotes} cambios` : "") },
        { t: "Después de 5 toques o más, la cuenta coincide", ok: (b) => b.toques >= 5 && micro(b).ver("cuenta") === b.toques, d: (b) => `${b.toques || 0} toques, ${micro(b).ver("cuenta") ?? 0} contados` },
        { t: "El LED enciende y se apaga con cada toque", ve: (b) => { const on = b.i("d1") > 0.005; if (on !== b.luzAntes) { b.luzAntes = on; b.cambiosLuz = b.luzDe === b.version ? b.cambiosLuz + 1 : 1; b.luzDe = b.version; } return b.cambiosLuz >= 3 && b.luzDe === b.version; } },
      ],
      guion(b) { for (let i = 0; i < 6; i++) { b.mover("s1", true); b.avanzar(120); b.mover("s1", false); b.avanzar(130); } },
      onda: { titulo: "Osciloscopio: el toque en cámara lenta", ventana: 0.008, rango: [0, 5.2], disparo: { nivel: 2.5, flanco: -1, antes: 0.15 }, canales: [{ t: "Pin 2", v: (b) => b.v("u1.2", "u1.GND") }] },
      ideas: [
        "Un pulsador es una lámina de metal que golpea a otra. Al cerrar, rebota varias veces en los primeros milisegundos, y el microcontrolador es tan rápido que alcanza a ver cada golpe.",
        "El primer programa cuenta cada bajada del pin, así que un toque vale por dos, tres o más.",
        "La solución es esperar: un cambio se acepta solo si la lectura se mantuvo igual durante 50 ms. Es bastante más que el rebote, y tan breve que no se nota.",
        "También se puede filtrar con un condensador, que no deja que la tensión salte de golpe. Sirve cuando no se puede tocar el programa.",
      ],
      prueba: [
        { t: "Baja QUIETO a 0 en la solución y toca varias veces: vuelve a contar de más.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("QUIETO = 50", "QUIETO = 0")); } },
        { t: "Sube QUIETO a 400. Los toques rápidos dejan de contarse.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("QUIETO = 50", "QUIETO = 400")); } },
        { t: "Usa el primer programa, con 100 nF en paralelo con el pulsador y 10 kΩ a 5 V. El condensador se traga los rebotes. Al encender puede contar uno, mientras se carga.", hace: (b) => { micro(b).cargar(b.inicial("u1")); return b.colocar("c1", "b10 b12") || b.colocar("r2", "c10 c16") || b.unir("u1.5V", "a16", "rojo"); } },
      ],
    },
    {
      n: 14, id: "pwm-led", t: "Atenuación de un LED por PWM", placa: 400,
      o: "Haz que un LED suba y baje su brillo de forma pareja.",
      partes: [["u1", "uno", {}], ["r1", "resistencia", { ohm: 220 }], ["d1", "led", { color: "amarillo" }]],
      montaje: { r1: "c8 c14", d1: "d14 d16" }, cables: [["u1.9", "a8", "amarillo"], ["u1.GND", "B-12", "negro"], ["a16", "B-13", "negro"]],
      sketch: `// Sube y baja el brillo. El ojo no responde parejo: se corrige
const int LED = 9;           // tiene que ser un pin con ~
const bool CORREGIR = true;

int corregido(int v) {       // de 0 a 255, con gamma 2,2
  return round(pow(v / 255.0, 2.2) * 255);
}

void brillo(int v) {
  analogWrite(LED, CORREGIR ? corregido(v) : v);
}

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  for (int v = 0; v <= 255; v += 5) {
    brillo(v);
    delay(20);
  }
  for (int v = 255; v >= 0; v -= 5) {
    brillo(v);
    delay(20);
  }
}
`,
      mide(b) { b.pulsos("pwm", b.v("u1.9", "u1.GND"), 2.5); const t = trabajo(b), m = b.parte("d1").s.medio || 0; if (t !== null) { b.minimo = Math.min(b.rango === b.version ? b.minimo : 1, t); b.maximo = Math.max(b.rango === b.version ? b.maximo : 0, t); b.rango = b.version; b.tope = Math.max(b.tope || 0, m); } },
      revision: [
        { t: "El pin 9 pulsa a 490 veces por segundo", ve: (b) => b.senales.pwm.veces > 3 && entre(1 / b.senales.pwm.periodo, 485, 495), d: (b) => (b.senales && b.senales.pwm.periodo ? `${coma(1 / b.senales.pwm.periodo)} Hz` : "") },
        { t: "El tiempo en alto recorre de menos del 5 % a más del 90 %", ve: (b) => b.rango === b.version && b.minimo < 0.05 && b.maximo > 0.9, d: (b) => { const t = trabajo(b); return t === null ? "" : `${coma(t * 100)} %`; } },
        { t: "El LED pasa de apagado a su brillo completo", ve: (b) => { const m = b.parte("d1").s.medio || 0; if (m > 0.01) b.lleno = b.version; return b.lleno === b.version && m < 5e-5; }, d: (b) => `${amps(b.parte("d1").s.medio || 0)} en promedio` },
      ],
      guion(b) { b.avanzar(3300); },
      onda: { titulo: "Osciloscopio: pin 9", ventana: 0.01, rango: [0, 5.2], disparo: { nivel: 2.5, antes: 0.05 }, canales: [{ t: "Pin 9", v: (b) => b.v("u1.9", "u1.GND") }], pie: (b) => { const t = trabajo(b); return t === null ? "" : `En alto el ${coma(t * 100)} % del tiempo`; } },
      curva: {
        titulo: "Brillo que se percibe según el valor", x: { t: "Valor de la rampa", u: "", min: 0, max: 255 }, y: { t: "Brillo percibido", u: "%", min: 0, max: 100 }, pie: "Sin corregir, casi todo el cambio ocurre al principio. Con la corrección, cada paso se nota igual.",
        series: () => { const v = Array.from({ length: 52 }, (_, i) => i * 5), ojo = (d) => 100 * d ** (1 / 2.2); return [{ t: "Directa", pts: v.map((x) => [x, ojo(x / 255)]), guiones: [6, 5] }, { t: "Corregida", pts: v.map((x) => [x, ojo(Math.round((x / 255) ** 2.2 * 255) / 255)]) }]; }, punto: () => [0, null],
      },
      ideas: [
        "Un pin digital solo entrega 0 o 5 V. Para bajar la potencia, lo enciende y apaga muy rápido: a 490 Hz el ojo ve el promedio.",
        "analogWrite(pin, valor) fija cuánto tiempo está en alto: 0 es nada, 127 es la mitad y 255 es siempre. La corriente en cada pulso es la misma; cambia su duración.",
        "El ojo distingue mucho mejor los cambios con poca luz. Una rampa directa parece subir de golpe y luego quedarse pegada. Elevar a 2,2 la empareja.",
        "En el Uno solo los pines con ~ tienen PWM: 3, 5, 6, 9, 10 y 11. El 5 y el 6 van a 980 Hz y los demás a 490.",
      ],
      prueba: [
        { t: "Pon CORREGIR en false y compara cómo sube el brillo.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("CORREGIR = true", "CORREGIR = false")); } },
        { t: "Pasa el LED al pin 8, que no tiene PWM. Solo enciende o apaga, con el corte en 128.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("LED = 9", "LED = 8")); b.quitarCable(b.cables[0]); return b.unir("u1.8", "a8", "amarillo"); } },
        { t: "Pasa el LED al pin 6: el doble de frecuencia, el mismo brillo.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("LED = 9", "LED = 6")); b.quitarCable(b.cables[0]); return b.unir("u1.6", "a8", "amarillo"); } },
      ],
    },
    {
      n: 15, id: "rgb", t: "LED RGB con tres potenciómetros", placa: 400,
      o: "Mezcla cualquier color con tres perillas.",
      partes: [["u1", "uno", {}], ["p1", "potenciometro", { ohm: 10e3, pos: 0.8, rotulo: "Rojo" }], ["p2", "potenciometro", { ohm: 10e3, pos: 0.3, rotulo: "Verde" }], ["p3", "potenciometro", { ohm: 10e3, pos: 0.6, rotulo: "Azul" }], ["d1", "rgb", {}], ["r1", "resistencia", { ohm: 220 }], ["r2", "resistencia", { ohm: 150 }], ["r3", "resistencia", { ohm: 150 }]],
      montaje: { p1: "c3", p2: "c10", p3: "c17", d1: "b24", r1: "d24 g24", r2: "d26 g26", r3: "d27 g27" },
      cables: [["u1.5V", "B+1", "rojo"], ["u1.GND", "B-1", "negro"], ["a3", "B-2", "negro"], ["a7", "B+5", "rojo"], ["u1.A0", "a5", "naranjo"], ["a10", "B-8", "negro"], ["a14", "B+11", "rojo"], ["u1.A1", "a12", "verde"], ["a17", "B-14", "negro"], ["a21", "B+17", "rojo"], ["u1.A2", "a19", "azul"], ["a25", "B-21", "negro"], ["u1.9", "j24", "rojo"], ["u1.10", "j26", "verde"], ["u1.11", "j27", "azul"]],
      sketch: `// Cada potenciómetro manda un color
const int PERILLAS[] = {A0, A1, A2};
const int COLORES[] = {9, 10, 11};    // rojo, verde y azul: pines con ~

void setup() {
  for (int i = 0; i < 3; i++) pinMode(COLORES[i], OUTPUT);
}

void loop() {
  for (int i = 0; i < 3; i++) {
    int lectura = analogRead(PERILLAS[i]);   // de 0 a 1023
    analogWrite(COLORES[i], lectura / 4);    // de 0 a 255
  }
  delay(10);
}
`,
      revision: [
        ...["rojo", "verde", "azul"].map((c, i) => ({ t: `La perilla del ${c} mueve solo el ${c}`, ve: (b) => { const m = b.parte("d1").s.medios, pos = ["p1", "p2", "p3"].map((q) => b.parte(q).o.pos); return m && pos[i] > 0.9 && pos.every((v, k) => k === i || v < 0.03) && m[i] > 0.006 && m.every((v, k) => k === i || v < 3e-4); }, d: (b) => (b.parte("d1").s.medios ? amps(b.parte("d1").s.medios[i]) : "") })),
        { t: "Las tres al máximo dan blanco, sin pasar de 20 mA por color", ve: (b) => { const m = b.parte("d1").s.medios; return m && ["p1", "p2", "p3"].every((q) => b.parte(q).o.pos > 0.95) && m.every((v) => entre(v, 0.008, 0.02)); } },
      ],
      guion(b) { [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1]].forEach((l) => { l.forEach((v, i) => b.mover(`p${i + 1}`, v)); b.avanzar(220); }); },
      ideas: [
        "Son tres LEDs en un solo encapsulado, con una pata en común. El ojo mezcla sus luces: rojo con verde se ve amarillo, y los tres juntos, blanco.",
        "analogRead() entrega de 0 a 1023, y analogWrite() recibe de 0 a 255. Dividir por 4 pasa de una escala a la otra.",
        "El rojo cae unos 2 V y el verde y el azul unos 3. Al rojo le sobra más tensión, así que lleva una resistencia mayor para que los tres reciban parecido.",
      ],
      prueba: [
        { t: "Cambia el LED por uno de ánodo común, con la pata larga a 5 V. Con el mismo código todo queda invertido.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "a25")); b.cambiarValor("d1", "anodo", true); return b.unir("a25", "B+20", "rojo"); } },
        { t: "Corrige ese caso en el código: analogWrite(pin, 255 - lectura / 4).", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "a25")); b.cambiarValor("d1", "anodo", true); micro(b).cargar(b.sketch("u1").replace("lectura / 4", "255 - lectura / 4")); return b.unir("a25", "B+20", "rojo"); } },
        { t: "Reemplaza el loop por un recorrido automático de colores, con tres rampas desfasadas.", hace: (b) => { micro(b).cargar(ARCOIRIS); } },
      ],
    },
    {
      n: 16, id: "secuencial", t: "Luces secuenciales", placa: 400,
      o: "Haz correr una luz por ocho LEDs, con un arreglo y un par de bucles.",
      partes: [["u1", "uno", {}], ["d1", "led", { color: "rojo" }], ["r1", "resistencia", { ohm: 220 }], ["d2", "led", { color: "rojo" }], ["r2", "resistencia", { ohm: 220 }], ["d3", "led", { color: "rojo" }], ["r3", "resistencia", { ohm: 220 }], ["d4", "led", { color: "rojo" }], ["r4", "resistencia", { ohm: 220 }], ["d5", "led", { color: "rojo" }], ["r5", "resistencia", { ohm: 220 }], ["d6", "led", { color: "rojo" }], ["r6", "resistencia", { ohm: 220 }], ["d7", "led", { color: "rojo" }], ["r7", "resistencia", { ohm: 220 }], ["d8", "led", { color: "rojo" }], ["r8", "resistencia", { ohm: 220 }]],
      montaje: { d1: "d4 d5", r1: "a5 B-4", d2: "d7 d8", r2: "a8 B-6", d3: "d10 d11", r3: "a11 B-9", d4: "d13 d14", r4: "a14 B-11", d5: "d16 d17", r5: "a17 B-14", d6: "d19 d20", r6: "a20 B-16", d7: "d22 d23", r7: "a23 B-19", d8: "d25 d26", r8: "a26 B-21" },
      cables: [["u1.GND", "B-1", "negro"], ["u1.9", "b4", "amarillo"], ["u1.8", "b7", "verde"], ["u1.7", "b10", "azul"], ["u1.6", "b13", "naranjo"], ["u1.5", "b16", "amarillo"], ["u1.4", "b19", "verde"], ["u1.3", "b22", "azul"], ["u1.2", "b25", "naranjo"]],
      repite: { partes: ["d1", "r1"], cables: [0, 1], texto: "Repetir en los otros 7" },
      sketch: `// Luces que van y vuelven
const int LEDS[] = {9, 8, 7, 6, 5, 4, 3, 2};
const int N = sizeof(LEDS) / sizeof(LEDS[0]);   // cuántos son
const int PATRON = 0;       // 0: ida y vuelta, 1: desde el centro, 2: contador
const int PAUSA = 80;

void mostrar(byte bits) {   // un bit por LED
  for (int i = 0; i < N; i++) digitalWrite(LEDS[i], bitRead(bits, i));
}

void idaYVuelta() {
  for (int i = 0; i < N; i++) { mostrar(1 << i); delay(PAUSA); }
  for (int i = N - 2; i > 0; i--) { mostrar(1 << i); delay(PAUSA); }   // sin repetir los extremos
}

void desdeElCentro() {
  for (int i = 0; i < N / 2; i++) {
    mostrar((1 << (N / 2 + i)) | (1 << (N / 2 - 1 - i)));
    delay(PAUSA * 2);
  }
}

void contador() {
  static byte n = 0;
  mostrar(n++);
  delay(PAUSA);
}

void setup() {
  for (int i = 0; i < N; i++) pinMode(LEDS[i], OUTPUT);
}

void loop() {
  if (PATRON == 0) idaYVuelta();
  if (PATRON == 1) desdeElCentro();
  if (PATRON == 2) contador();
}
`,
      mide(b) { let bits = 0; for (let i = 0; i < 8; i++) if (b.i(`d${i + 1}`) > 0.005) bits |= 1 << i; const f = b.fila && b.fila.v === b.version && b.fila.t0 === micro(b).t0 ? b.fila : (b.fila = { v: b.version, t0: micro(b).t0, l: [], hubo: 0, tope: 0 }); let u = f.l[f.l.length - 1]; if (u && u.bits !== bits && b.t - u.t < 0.003) { f.l.pop(); u = f.l[f.l.length - 1]; } if (!u || u.bits !== bits) { f.l.push({ bits, t: b.t }); f.hubo |= bits; if (f.l.length > 80) f.l.shift(); } f.tope = Math.max(f.tope, b.parte("u1").m.pines); },
      revision: [
        { t: "Los ocho LEDs encienden, cada uno con 10 a 20 mA", ve: (b) => { for (let i = 1; i <= 8; i++) if (entre(b.i(`d${i}`), 0.01, 0.02)) b.ochos = (b.ochosV === b.version ? b.ochos : 0) | (1 << i), b.ochosV = b.version; return b.ochosV === b.version && b.ochos === 510; }, d: (b) => (b.fila ? `${[...b.fila.hubo.toString(2)].filter((x) => x === "1").length} de 8` : "") },
        { t: "La luz va y vuelve por los ocho, sin repetir los extremos", ve: (b) => { const s = b.fila.l.map((q) => q.bits).join(), meta = [1, 2, 4, 8, 16, 32, 64, 128, 64, 32, 16, 8, 4, 2, 1, 2].join(); return `,${s},`.includes(`,${meta},`); } },
        { t: "Los pines nunca entregan más de 200 mA en total", ok: (b) => b.fila && b.fila.tope > 0.005 && b.fila.tope < 0.2, d: (b) => (b.fila ? `máximo ${amps(b.fila.tope)}` : "") },
      ],
      guion(b) { b.avanzar(2600); },
      ideas: [
        "Un arreglo guarda los ocho pines bajo un mismo nombre. LEDS[0] es el primero y LEDS[7], el último.",
        "Con un for se recorren todos sin repetir la instrucción ocho veces. sizeof(LEDS) / sizeof(LEDS[0]) da la cantidad: si agregas un LED al arreglo, el resto del programa se adapta solo.",
        "mostrar() recibe un byte y usa un bit para cada LED. 1 << i es un 1 corrido i lugares: enciende solo el LED número i.",
        "Cada pin entrega cerca de 13 mA. Los ocho juntos suman unos 100 mA, y el máximo de toda la placa es 200.",
      ],
      prueba: [
        { t: "Usa el patrón 1: la luz parte del centro y se abre hacia los lados.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PATRON = 0", "PATRON = 1")); } },
        { t: "Usa el patrón 2: cuenta en binario de 0 a 255. El primer LED cambia en cada paso, el segundo cada dos.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("PATRON = 0", "PATRON = 2")); } },
        { t: "Recorre hasta i <= N. El arreglo no tiene posición 8, y el programa se detiene con el aviso.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("for (int i = 0; i < N; i++) digitalWrite", "for (int i = 0; i <= N; i++) digitalWrite")); } },
      ],
    },
    {
      n: 17, id: "adc", t: "Lectura analógica y gráfico serial", placa: 400,
      o: "Convierte una tensión en un número y míralo en el monitor y en el gráfico serial.",
      partes: [["u1", "uno", {}], ["p1", "potenciometro", { ohm: 10e3, pos: 0.5, rotulo: "Perilla" }]],
      montaje: { p1: "c10" }, sondas: ["p1.1", "p1.C"],
      cables: [["u1.5V", "a14", "rojo"], ["u1.GND", "a10", "negro"], ["u1.A0", "a12", "naranjo"]],
      sketch: `// Lee la perilla y suaviza la lectura con un promedio móvil
const int PERILLA = A0;
const int N = 16;            // muestras que se promedian
int muestras[N];
int lugar = 0;
long suma = 0;
float promedio = 0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  suma -= muestras[lugar];                 // sale la más vieja
  muestras[lugar] = analogRead(PERILLA);   // entra la nueva
  suma += muestras[lugar];
  promedio = suma / (float)N;

  Serial.print("cruda:");
  Serial.print(muestras[lugar]);
  Serial.print(" promedio:");
  Serial.println(promedio);

  lugar = (lugar + 1) % N;
  delay(20);
}
`,
      dato: (b) => { const v = b.v("p1.C", "p1.1"), q = micro(b).ver("promedio"); return v === null || !q ? "" : `En el cursor hay ${volts(v)}. La placa calcula ${volts((q * 5) / 1023)}`; },
      revision: [
        { t: "Llega texto legible al monitor, a la misma velocidad que el código", ok: (b) => /cruda:\d+ promedio:\d/.test(micro(b).monitor.texto) && micro(b).monitor.baud === 9600 },
        { t: "La perilla recorre desde casi 0 hasta casi 1023", ve: (b) => { const q = micro(b).ver("promedio"); if (q < 8 && b.parte("p1").o.pos < 0.01 && micro(b).R.t - micro(b).t0 > 5e5) b.bajo = b.version; if (q > 1012) b.sube = b.version; return b.bajo === b.version && b.sube === b.version; }, d: (b) => `${coma(micro(b).ver("promedio") || 0)}` },
        { t: "Lo que calcula la placa coincide con el multímetro", ok: (b) => { const v = b.v("p1.C", "p1.1"), q = micro(b).ver("promedio"); return v !== null && q > 0 && Math.abs((q * 5) / 1023 - v) < 0.012; }, d: (b) => { const v = b.v("p1.C", "p1.1"), q = micro(b).ver("promedio"); return v === null || !q ? "" : `difieren ${coma(Math.abs((q * 5) / 1023 - v) * 1000)} mV`; } },
      ],
      guion(b) { [0, 1, 0.5].forEach((v) => { b.mover("p1", v); b.avanzar(650); }); },
      ideas: [
        "El conversor parte los 5 V en 1024 escalones, de 0 a 1023. Cada uno vale 5 / 1024 ≈ 4,9 mV: más fino que eso no distingue.",
        "La lectura siempre baila una o dos cuentas por el ruido. Al promediar las últimas 16, el valor queda quieto y sigue respondiendo rápido.",
        "Serial.begin(9600) y el monitor tienen que ir a la misma velocidad. Si no, llegan símbolos sin sentido.",
        "Cada línea con el formato nombre:valor se convierte en una serie del gráfico. Toca «Ver gráfico» y mueve la perilla.",
      ],
      prueba: [
        { t: "Cambia la velocidad del monitor a 115200 y mira lo que llega.", hace: (b) => { const { monitor } = micro(b); monitor.baud = 115200; monitor.texto = ""; monitor.version++; } },
        { t: "Compara map() con la cuenta en decimales. map() corta: llega a 5 solo en el tope.", hace: (b) => { micro(b).cargar("// map() trabaja con enteros y corta los decimales\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int x = analogRead(A0);\n  Serial.print(\"map:\");\n  Serial.print(map(x, 0, 1023, 0, 5));\n  Serial.print(\" decimales:\");\n  Serial.println(x * 5.0 / 1023);\n  delay(50);\n}\n"); } },
        { t: "Desconecta la tierra del potenciómetro. La lectura queda pegada en 1023.", hace: (b) => { b.quitarCable(b.cables.find((w) => w.a === "u1.GND")); } },
      ],
    },
    {
      n: 18, id: "melodia", t: "Melodías con buzzer", placa: 400,
      o: "Toca el «Himno a la alegría» calculando la frecuencia de cada nota.",
      partes: [["u1", "uno", {}], ["r1", "resistencia", { ohm: 100 }], ["z1", "buzzer", {}]],
      montaje: { r1: "c6 c10", z1: "d10 d14" }, cables: [["u1.8", "a6", "amarillo"], ["u1.GND", "B-9", "negro"], ["a14", "B-11", "negro"]],
      sketch: `// Himno a la alegría, de Beethoven. Cada nota se calcula
const int BUZZER = 8;
const int PULSO = 120;       // negras por minuto

// Semitonos que hay desde el La de 440 Hz
const int DO_ = -9, RE = -7, MI = -5, FA = -4, SOL = -2;
const int NOTAS[] = {MI, MI, FA, SOL,  SOL, FA, MI, RE,
                     DO_, DO_, RE, MI,  MI, RE, RE};
const float TIEMPOS[] = {1, 1, 1, 1,  1, 1, 1, 1,
                         1, 1, 1, 1,  1.5, 0.5, 2};   // en negras
const int N = sizeof(NOTAS) / sizeof(NOTAS[0]);

int frecuencia(int semitonos) {
  return round(440 * pow(2, semitonos / 12.0));
}

void setup() {
  pinMode(BUZZER, OUTPUT);
}

void loop() {
  for (int i = 0; i < N; i++) {
    float dura = 60000.0 / PULSO * TIEMPOS[i];
    tone(BUZZER, frecuencia(NOTAS[i]));
    delay(dura * 0.9);
    noTone(BUZZER);            // un silencio breve separa las notas iguales
    delay(dura * 0.1);
  }
  delay(2000);
}
`,
      dato: (b) => { const { f } = b.parte("z1").s; if (!f) return "En silencio"; const s = Math.round(12 * Math.log2(f / 440)); return `Suena ${["La", "La♯", "Si", "Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯"][((s % 12) + 12) % 12]}, ${coma(f)} Hz`; },
      mide(b) { const f = Math.round(b.parte("z1").s.f || 0), l = b.canto && b.canto.v === b.version && b.canto.t0 === micro(b).t0 ? b.canto : (b.canto = { v: b.version, t0: micro(b).t0, l: [], f: 0 }); if (Math.abs(f - l.f) < 2) return; l.f = f; if (f) { l.l.push({ f, t: b.t }); if (l.l.length > 60) l.l.shift(); } },
      revision: [
        { t: "El buzzer suena desde el pin 8", ve: (b) => b.parte("z1").s.f > 100, d: (b) => (b.parte("z1").s.f ? `${coma(b.parte("z1").s.f)} Hz` : "") },
        { t: "Las 15 notas del tema salen en orden, a menos de 10 centésimas de semitono", ve: (b) => inicioTema(b) >= 0 },
        { t: "La melodía dura lo que dicen sus tiempos: 8 segundos a 120", ve: (b) => { const i = inicioTema(b), l = b.canto.l; return i >= 0 && l[i + 15] && entre(l[i + 15].t - l[i].t, 9.8, 10.3); } },
      ],
      guion(b) { b.avanzar(10900); },
      ritmos: [1, 4],
      ideas: [
        "tone() cuenta con 8 bits, así que no alcanza cualquier frecuencia: entrega la más cercana que puede, casi siempre un poco alta. En el proyecto 51 se afina mejor, con un temporizador de 16 bits.",
        "Una nota es una vibración. tone() enciende y apaga el pin a la frecuencia pedida, y la membrana del buzzer la sigue.",
        "Cada octava duplica la frecuencia y se divide en 12 semitonos iguales. Por eso cada semitono multiplica por la raíz doceava de 2: f = 440 · 2^(n/12).",
        "Entre dos notas iguales hace falta un silencio corto. Sin él se oirían como una sola nota larga.",
        "Hay dos tipos de buzzer. El pasivo suena a la frecuencia que le mandan. El activo trae su propio oscilador y siempre da el mismo pitido.",
      ],
      prueba: [
        { t: "Transporta el tema una quinta arriba: suma 7 semitonos a cada nota.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("frecuencia(NOTAS[i])", "frecuencia(NOTAS[i] + 7)")); } },
        { t: "Cambia el buzzer por uno activo. Se oye el ritmo, pero no la melodía.", hace: (b) => { b.cambiarValor("z1", "activo", true); } },
        { t: "Afina el La en 432 Hz y compara.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("round(440", "round(432")); } },
      ],
    },
    {
      n: 19, id: "dado", t: "Dado electrónico", placa: 400,
      o: "Arma un dado de siete LEDs que gira, frena y cae en un número al azar.",
      partes: [["u1", "uno", {}], ["d1", "led", { color: "rojo" }], ["d2", "led", { color: "rojo" }], ["d3", "led", { color: "rojo" }], ["d4", "led", { color: "rojo" }], ["d5", "led", { color: "rojo" }], ["d6", "led", { color: "rojo" }], ["d7", "led", { color: "rojo" }], ...[1, 2, 3, 4, 5, 6, 7].map((i) => [`r${i}`, "resistencia", { ohm: 220 }]), ["s1", "pulsador", { rotulo: "Lanzar" }]],
      montaje: { d1: "i4 i6", r1: "h6 A-5", d2: "f5 e5", r2: "a5 B-4", d3: "b4 b6", r3: "a6 B-5", d4: "f10 e10", r4: "a10 B-8", d5: "i14 i16", r5: "h16 A-13", d6: "f15 e15", r6: "a15 B-12", d7: "b14 b16", r7: "a16 B-13", s1: "e22" },
      cables: [["u1.GND", "B-1", "negro"], ["A-25", "B-25", "negro"], ["u1.3", "j4", "amarillo"], ["u1.4", "j5", "verde"], ["u1.5", "c4", "azul"], ["u1.6", "j10", "naranjo"], ["u1.7", "j14", "amarillo"], ["u1.8", "j15", "verde"], ["u1.9", "c14", "azul"], ["u1.2", "a22", "blanco"], ["a24", "B-20", "negro"]],
      sketch: `// Dado electrónico
// Orden: izquierda de arriba a abajo, centro, derecha de arriba a abajo
const int LEDS[] = {3, 4, 5, 6, 7, 8, 9};
const int BOTON = 2;

// Un bit por LED. La posición 0 no se usa
const byte CARAS[] = {0, 0b0001000, 0b1000001, 0b1001001,
                      0b1010101, 0b1011101, 0b1110111};
int valor = 0;
int tiradas = 0;

void mostrar(int n) {
  for (int i = 0; i < 7; i++) digitalWrite(LEDS[i], bitRead(CARAS[n], i));
}

void lanzar() {
  for (int pausa = 40; pausa < 260; pausa = pausa * 5 / 4) {   // gira y va frenando
    mostrar(random(1, 7));
    delay(pausa);
  }
  valor = random(1, 7);        // de 1 a 6: el 7 no entra
  mostrar(valor);
  tiradas++;
}

void setup() {
  for (int i = 0; i < 7; i++) pinMode(LEDS[i], OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
  randomSeed(analogRead(A5));  // el pin al aire capta ruido: cada vez parte distinto
}

void loop() {
  if (digitalRead(BOTON) == LOW) lanzar();
}
`,
      dato: (b) => { const c = b.caras; return c && c.total ? `Tiradas: ${c.total}. ${c.n.map((q, i) => `${i + 1}: ${q}`).join(" · ")}` : ""; },
      mide(b) { const m = micro(b), c = b.caras && b.caras.t0 === m.t0 ? b.caras : (b.caras = { t0: m.t0, n: [0, 0, 0, 0, 0, 0], total: 0, bien: 0 }), k = m.ver("tiradas") || 0; if (k !== c.total && k === c.total + 1) { const v = m.ver("valor"); c.total = k; c.n[v - 1]++; let bits = 0; for (let i = 0; i < 7; i++) if (b.i(`d${i + 1}`) > 0.005) bits |= 1 << i; if (bits === CARA[v]) c.bien++; } },
      revision: [
        { t: "Al apretar, el dado gira y cae en un número", ve: (b) => b.caras.total >= 1, d: (b) => (b.caras && b.caras.total ? `salió ${micro(b).ver("valor")}` : "") },
        { t: "Los LEDs dibujan la cara que corresponde, en cada tirada", ok: (b) => b.caras && b.caras.total >= 3 && b.caras.bien === b.caras.total, d: (b) => (b.caras ? `${b.caras.bien} de ${b.caras.total}` : "") },
        { t: "Los siete LEDs llegan a encender", ve: (b) => { for (let i = 1; i <= 7; i++) if (b.i(`d${i}`) > 0.01) b.vieron = (b.vieronV === b.version ? b.vieron : 0) | (1 << i), b.vieronV = b.version; return b.vieronV === b.version && b.vieron === 254; } },
      ],
      guion(b) { for (let i = 0; i < 4; i++) { b.mover("s1", true); b.avanzar(80); b.mover("s1", false); b.avanzar(1300); } },
      ideas: [
        "Cada cara es un patrón de siete bits, uno por LED. El 5 es el 4 más el centro, y el 3 es el 2 más el centro.",
        "random(1, 7) entrega de 1 a 6. El segundo número nunca sale.",
        "El azar de una computadora es una cuenta: con la misma semilla, da siempre la misma serie. randomSeed() la parte de un valor distinto, tomado del ruido de un pin sin conectar.",
        "Los LEDs opuestos encienden siempre juntos. Con cuatro pines alcanza: centro, una diagonal, la otra y el par del medio.",
      ],
      prueba: [
        { t: "Borra la línea de randomSeed. Al reiniciar, salen los mismos números en el mismo orden.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace(/ {2}randomSeed.*\n/, "")); } },
        { t: "Haz un dado cargado: que el 6 salga la mitad de las veces.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("valor = random(1, 7);        // de 1 a 6: el 7 no entra", "valor = random(2) ? 6 : random(1, 6);")); } },
        { t: "Prueba 6000 tiradas de un golpe y mira en el monitor cuántas veces salió cada cara.", hace: (b) => { micro(b).cargar(SEIS_MIL); } },
      ],
    },
    {
      n: 20, id: "millis", t: "Varias tareas con millis()", placa: 400,
      o: "Haz parpadear tres LEDs a ritmos distintos sin que el programa deje de atender el botón.",
      partes: [["u1", "uno", {}], ["d1", "led", { color: "rojo" }], ["r1", "resistencia", { ohm: 220 }], ["d2", "led", { color: "amarillo" }], ["r2", "resistencia", { ohm: 220 }], ["d3", "led", { color: "verde" }], ["r3", "resistencia", { ohm: 220 }], ["s1", "pulsador", { rotulo: "Pausa" }]],
      montaje: { d1: "d4 d5", r1: "a5 B-4", d2: "d10 d11", r2: "a11 B-9", d3: "d16 d17", r3: "a17 B-14", s1: "e24" },
      cables: [["u1.GND", "B-1", "negro"], ["u1.7", "b4", "amarillo"], ["u1.6", "b10", "verde"], ["u1.5", "b16", "azul"], ["u1.2", "a24", "blanco"], ["a26", "B-21", "negro"]],
      inicio: `// Tres LEDs y un botón... con delay(). ¿Responde el botón?
const int LEDS[] = {7, 6, 5};
const int BOTON = 2;
bool pausado = false;

void setup() {
  for (int i = 0; i < 3; i++) pinMode(LEDS[i], OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
}

void loop() {
  bool apretado = digitalRead(BOTON) == LOW;
  digitalWrite(LED_BUILTIN, apretado);     // el LED de la placa avisa que lo vio
  for (int i = 0; i < 3; i++) {
    digitalWrite(LEDS[i], HIGH);
    delay(300);
    digitalWrite(LEDS[i], LOW);
    delay(300);
  }
}
`,
      sketch: `// Tres LEDs a su propio ritmo y un botón que responde al instante
const int LEDS[] = {7, 6, 5};
const unsigned long PERIODOS[] = {300, 700, 1100};   // ms de un ciclo entero
const int BOTON = 2;

unsigned long antes[] = {0, 0, 0};    // cuándo cambió cada LED por última vez
bool prendido[] = {false, false, false};

void setup() {
  for (int i = 0; i < 3; i++) pinMode(LEDS[i], OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);
  pinMode(BOTON, INPUT_PULLUP);
}

void loop() {
  unsigned long ahora = millis();
  for (int i = 0; i < 3; i++) {
    if (ahora - antes[i] >= PERIODOS[i] / 2) {   // la resta aguanta el desborde
      antes[i] += PERIODOS[i] / 2;               // sin acumular atraso
      prendido[i] = !prendido[i];
      digitalWrite(LEDS[i], prendido[i]);
    }
  }
  bool apretado = digitalRead(BOTON) == LOW;
  digitalWrite(LED_BUILTIN, apretado);           // el LED de la placa avisa que lo vio
}
`,
      acciones: [{ t: "Adelantar el reloj 49,7 días", dice: "millis() está a 4 segundos de volver a cero.", hace: (b) => { alBorde(b); } }],
      dato: (b) => (b.respuesta ? `El botón tardó ${coma(b.respuesta * 1000, 1)} ms en ser atendido` : ""),
      mide(b) { [1, 2, 3].forEach((i) => b.pulsos(`l${i}`, b.i(`d${i}`), 0.005)); const m = micro(b), on = Boolean(b.parte("s1").o.apretado); if (on && !b.eran) b.toque = b.t; b.eran = on; if (b.toque && m.pines[13].nivel) { b.respuesta = b.t - b.toque; b.toque = 0; b.peor = Math.max(b.peorV === b.version + m.t0 ? b.peor : 0, b.respuesta); b.peorV = b.version + m.t0; } },
      revision: [
        ...[300, 700, 1100].map((T, i) => ({ t: `El LED ${["rojo", "amarillo", "verde"][i]} parpadea cada ${coma(T)} ms`, ve: (b) => { const s = b.senales[`l${i + 1}`]; return s.veces >= 1 && Math.abs(s.periodo * 1000 / T - 1) < 0.01; }, d: (b) => (b.senales && b.senales[`l${i + 1}`].periodo ? `${coma(b.senales[`l${i + 1}`].periodo * 1000)} ms` : "") })),
        { t: "El botón se atiende en menos de 20 ms", ve: (b) => b.peorV === b.version + micro(b).t0 && b.peor < 0.02, d: (b) => (b.respuesta ? `${coma(b.respuesta * 1000, 1)} ms` : "") },
      ],
      guion(b) { b.avanzar(1700); b.mover("s1", true); b.avanzar(120); b.mover("s1", false); b.avanzar(1700); },
      onda: { titulo: "Cada tarea en el tiempo", ventana: 4, rango: [0, 5.2], carriles: true, canales: [{ t: "LED rojo", v: (b) => b.v("u1.7", "u1.GND") }, { t: "LED amarillo", v: (b) => b.v("u1.6", "u1.GND") }, { t: "LED verde", v: (b) => b.v("u1.5", "u1.GND") }, { t: "Botón", v: (b) => b.v("u1.2", "u1.GND") }] },
      ideas: [
        "delay() detiene el programa entero. Mientras espera, no puede mirar el botón ni mover otro LED.",
        "Con millis() el programa nunca espera: en cada vuelta mira el reloj y pregunta si a alguna tarea ya le toca. Da miles de vueltas por segundo.",
        "Sumar el periodo a antes[i], en vez de igualarlo a la hora actual, evita que los pequeños atrasos se acumulen.",
        "millis() vuelve a cero a los 49,7 días. ahora - antes sigue dando bien, porque la resta sin signo también da la vuelta. Comparar ahora >= antes + periodo, en cambio, falla.",
      ],
      prueba: [
        { t: "Vuelve al primer programa, con delay(), y aprieta el botón: tarda casi dos segundos en enterarse.", hace: (b) => { micro(b).cargar(b.inicial("u1")); } },
        { t: "Adelanta el reloj hasta el borde de los 49,7 días. Los LEDs siguen sin inmutarse.", hace: (b) => { b.avanzar(50); alBorde(b); } },
        { t: "Haz lo mismo con la comparación mal escrita: al dar la vuelta, los LEDs se vuelven locos.", hace: (b) => { micro(b).cargar(b.sketch("u1").replace("ahora - antes[i] >= PERIODOS[i] / 2", "ahora >= antes[i] + PERIODOS[i] / 2")); b.avanzar(50); alBorde(b); } },
      ],
    },
  ];
})();
if (typeof module !== "undefined") module.exports = ProyectosElectronica2;
