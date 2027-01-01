// Las dos portadas: el sitio web abre con la esfera y las apps con la de siempre. Compila las dos sobre copias. Necesita Ruby con Bundler.
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "portadas-")), lee = (d, f) => fs.readFileSync(path.join(d, f), "utf8"), enlaces = (h) => [...h.matchAll(/href="([^"#]+\.html)"/g)].map((x) => x[1]);
try {
  const [app, web] = [[], ["--web"]].map((op, k) => {
    const d = path.join(T, String(k)); fs.cpSync(__dirname, d, { recursive: true, filter: (x) => !/[\\/](\.git|node_modules|dist|app|android|planos)$/.test(x) });
    execFileSync("ruby", [path.join(d, "cms", "build_site.rb"), ...op], { env: { ...process.env, BUNDLE_GEMFILE: path.join(d, "cms", "Gemfile") }, stdio: "pipe" }); return path.join(d, "dist");
  });
  // Apps: su portada, sin nada de la esfera
  assert.strictEqual(lee(app, "index.html"), lee(__dirname, "index.html")); ["esfera.html", "esfera.js", "esfera.css", "circuitos-ca.js", "vista-esfera.jpg"].forEach((f) => assert(!fs.existsSync(path.join(app, f)), f)); ["portada.js", "portada.css"].forEach((f) => assert(fs.existsSync(path.join(app, f)), f));
  // Sitio: la esfera, con todo lo que pide
  assert.strictEqual(lee(web, "index.html"), lee(__dirname, "esfera.html")); const pide = [...lee(web, "index.html").matchAll(/(?:src|href)="([^"#:?]+)(?:\?[^"]*)?"/g)].map((x) => x[1]); pide.forEach((f) => assert(fs.existsSync(path.join(web, f)), `falta ${f}`));
  // El único texto de la esfera es el nombre, y nada lo precede en pantalla. Los simuladores siguen publicados, aunque la portada no los enlace
  const cuerpo = lee(web, "index.html").replace(/[\s\S]*<body>/, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, ""); assert.strictEqual(cuerpo.replace(/<[^>]*>/g, "").trim(), "Electricidad Aplicada");
  assert(!/textContent|innerHTML|innerText/.test(lee(web, "esfera.js")), "la escena no escribe textos"); enlaces(lee(app, "index.html")).forEach((f) => assert(fs.existsSync(path.join(web, f)), `falta ${f}`));
  // Y lo demás es igual en los dos
  const todos = (d) => fs.readdirSync(d, { recursive: true }).filter((f) => fs.statSync(path.join(d, f)).isFile()).sort(), propios = /^(index|electricidad-aplicada)\.html$|^portada\.|^esfera\.|^circuitos-ca|^vista-esfera/;
  const a = todos(app).filter((f) => !propios.test(f)); assert.deepStrictEqual(a, todos(web).filter((f) => !propios.test(f))); const sinHora = (d, f) => (/posts\.js/.test(f) ? lee(d, f).replace(/"generatedAt":\s*"[^"]*"/, "") : fs.readFileSync(path.join(d, f), "latin1")); // esa hora es la de cada compilación
  a.forEach((f) => assert(sinHora(app, f) === sinHora(web, f), f));
  console.log(`Portadas: la de las apps y la del sitio, separadas. ${a.length} archivos iguales en ambos.`);
} finally { fs.rmSync(T, { recursive: true, force: true }); }
