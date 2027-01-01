// Las apps llevan todas las páginas; el sitio web, solo la esfera y la descarga de las apps. Compila las dos sobre copias. Necesita Ruby con Bundler.
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const T = fs.mkdtempSync(path.join(os.tmpdir(), "portadas-")), lee = (d, f) => fs.readFileSync(path.join(d, f), "utf8"), enlaces = (h) => [...h.matchAll(/href="([^"#]+\.html)"/g)].map((x) => x[1]);
try {
  const [app, web] = [[], ["--web"]].map((op, k) => {
    const d = path.join(T, String(k)); fs.cpSync(__dirname, d, { recursive: true, filter: (x) => !/[\\/](\.git|node_modules|dist|app|android|planos)$/.test(x) });
    execFileSync("ruby", [path.join(d, "cms", "build_site.rb"), ...op], { env: { ...process.env, BUNDLE_GEMFILE: path.join(d, "cms", "Gemfile") }, stdio: "pipe" }); return path.join(d, "dist");
  });
  const todos = (d) => fs.readdirSync(d, { recursive: true }).filter((f) => fs.statSync(path.join(d, f)).isFile()).map((f) => f.split(path.sep).join("/")).sort();
  // Cada página encuentra todo lo que pide: estilos, código e imágenes
  const completas = (d) => todos(d).filter((f) => f.endsWith(".html")).forEach((f) => [...lee(d, f).matchAll(/<(?:script|img|link)[^>]*\s(?:src|href)="([^"#:?]+)["?]/g)].forEach(([, x]) => assert(fs.existsSync(path.join(d, path.dirname(f), x)), `${f} pide ${x}, y no está`)));
  completas(app); completas(web);

  // Apps: su portada, con todas las páginas y sin nada de la esfera
  assert.strictEqual(lee(app, "index.html"), lee(__dirname, "index.html")); ["esfera.html", "esfera.js", "esfera.css", "circuitos-ca.js", "vista-esfera.jpg", "_redirects"].forEach((f) => assert(!fs.existsSync(path.join(app, f)), f));
  const paginas = todos(app).filter((f) => f.endsWith(".html")); enlaces(lee(app, "index.html")).forEach((f) => assert(paginas.includes(f), `falta ${f}`));

  // Sitio: la esfera y la página de descarga que usan las apps. Nada más
  assert.deepStrictEqual(todos(web), ["_headers", "_redirects", "actualizar.css", "actualizar.html", "actualizar.js", "circuitos-ca.js", "esfera.css", "esfera.js", "favicon.jpeg", "index.html", "portada.css", "proyecto.css", "vendor/three.min.js", "vista-esfera.jpg", "vista-previa.jpg"]);
  assert.strictEqual(lee(web, "index.html"), lee(__dirname, "esfera.html")); ["actualizar.html", "actualizar.js", "actualizar.css", "portada.css", "proyecto.css"].forEach((f) => assert.strictEqual(lee(web, f), lee(app, f), f));
  // Las demás páginas llevan a la esfera, con .html o sin él
  const reglas = new Set(lee(web, "_redirects").trim().split("\n")); assert([...reglas].every((r) => / \/ 302$/.test(r) && !/actualizar/.test(r)));
  paginas.filter((f) => !/^(index|actualizar)\.html$/.test(f)).forEach((f) => (f.includes("/") ? [`/${f.split("/")[0]}/*`] : [`/${f}`, `/${f.slice(0, -5)}`]).forEach((r) => assert(reglas.has(`${r} / 302`), `${r} no lleva a la esfera`)));

  // El único texto de la esfera es el nombre, y nada lo precede en pantalla
  const cuerpo = lee(web, "index.html").replace(/[\s\S]*<body>/, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<script[\s\S]*?<\/script>/g, ""); assert.strictEqual(cuerpo.replace(/<[^>]*>/g, "").trim(), "Electricidad Aplicada");
  assert(!/textContent|innerHTML|innerText/.test(lee(web, "esfera.js")), "la escena no escribe textos");
  console.log(`Portadas: ${todos(app).length} archivos en las apps y ${todos(web).length} en el sitio, que es solo la esfera y la descarga.`);
} finally { fs.rmSync(T, { recursive: true, force: true }); }
