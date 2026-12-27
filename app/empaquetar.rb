#!/usr/bin/env ruby
# frozen_string_literal: true

# Deja el sitio listo para una app: sin nada de internet, con p5.js y las tipografías adentro.
# Uso: ruby app/empaquetar.rb <dist> <carpeta de paquetes npm> <commit> [carpeta [app.js]]
#
# Sin carpeta, lo junta en un solo archivo que va dentro del binario de Mac. Con carpeta, lo escribe ahí para Android, y
# si se da un app.js, cada página lo carga primero.
#
# Formato del archivo único: "EASITIO1", largo del índice en 8 bytes little-endian, índice JSON y los archivos, uno tras otro.

require "digest"
require "fileutils"
require "json"

dist, npm, commit, carpeta, script = ARGV
abort "Uso: ruby app/empaquetar.rb <dist> <paquetes> <commit> [carpeta [app.js]]" unless commit

APP = __dir__
CSITIO = File.join(APP, "Sources", "CSitio")
P5 = "https://cdn.jsdelivr.net/npm/p5@1.11.1/lib/p5.min.js"
TIPOS = {
  "html" => "text/html; charset=utf-8", "css" => "text/css; charset=utf-8", "js" => "text/javascript; charset=utf-8",
  "mjs" => "text/javascript; charset=utf-8", "wasm" => "application/wasm", "zip" => "application/zip", "py" => "text/plain; charset=utf-8",
  "json" => "application/json; charset=utf-8", "txt" => "text/plain; charset=utf-8", "md" => "text/plain; charset=utf-8",
  "jpg" => "image/jpeg", "jpeg" => "image/jpeg", "png" => "image/png", "webp" => "image/webp", "woff2" => "font/woff2"
}.freeze
# magia/ se publica con el sitio, pero ninguna página lo carga y pesa cuatro veces más que todo el resto
# actualizar.* necesita internet: la app la abre en el navegador
FUERA = %r{\A(magia/|_headers\z|actualizar\.|SubstationTopologySim/tests/)}

archivos = {}
Dir.glob("**/*", base: dist).sort.each do |r|
  ruta = File.join(dist, r)
  archivos[r] = File.binread(ruta) if File.file?(ruta) && !r.match?(FUERA)
end
abort "#{dist} no tiene el sitio compilado" unless archivos["index.html"]

poner = ->(destino, *origen) { archivos[destino] = File.binread(File.join(npm, *origen)) }
poner.("vendor/p5.min.js", "p5", "lib", "p5.min.js")
poner.("licencias/p5.txt", "p5", "license.txt")
poner.("licencias/fraunces.txt", "fraunces", "LICENSE")
poner.("licencias/ibm-plex-sans.txt", "ibm-plex-sans", "LICENSE")

# El binario suelto no tiene Resources: su ícono del Dock viaja con el sitio
archivos["icono.png"] = File.binread(File.join(APP, "icono", "compilado", "icono.png"))

# Las mismas familias que pide el sitio a Google Fonts. El navegador baja latin-ext solo si aparece un carácter suyo.
RANGOS = {
  "latin-ext" => "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
  "latin" => "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
}.freeze
caras = RANGOS.flat_map do |zona, rango|
  [["Fraunces", "100 900", "fraunces", "fraunces-#{zona}-opsz-normal.woff2"]]
    .concat(%w[400 500 600].map { |g| ["IBM Plex Sans", g, "ibm-plex-sans", "ibm-plex-sans-#{zona}-#{g}-normal.woff2"] })
    .map do |familia, grosor, paquete, archivo|
      poner.("vendor/#{archivo}", paquete, "files", archivo)
      "@font-face{font-family:\"#{familia}\";font-style:normal;font-display:swap;font-weight:#{grosor};" \
        "src:url(#{archivo}) format(\"woff2\");unicode-range:#{rango}}"
    end
end
archivos["vendor/tipografias.css"] = "#{caras.join("\n")}\n"

# La portada muestra la versión y el botón para buscar otra. La fecha es la del commit, así el mismo código da siempre el mismo archivo
version = File.read(File.join(APP, "Info.plist"))[%r{CFBundleShortVersionString</key><string>([^<]+)}, 1]
de_android = File.read(File.join(APP, "..", "android", "AndroidManifest.xml"), encoding: "UTF-8")[/versionName="([^"]+)"/, 1]
ficha = JSON.generate(sistema: carpeta ? "android" : "mac", version: carpeta ? de_android : version, fecha: ENV.fetch("EA_FECHA", ""))
archivos["index.html"] = archivos["index.html"].dup.force_encoding("UTF-8").sub("<head>", "<head>\n  <script>window.EA_APP = #{ficha}</script>").b

archivos["app.js"] = File.binread(script) if script
archivos.each do |r, datos|
  next unless r.end_with?(".html")

  t = datos.dup.force_encoding("UTF-8")
  t.gsub!(%r{[ \t]*<link rel="preconnect"[^>]*>\n?}, "")
  t.gsub!(%r{<link(?=[^>]*rel="stylesheet")[^>]*href="https://fonts\.googleapis\.com/css2[^"]*"[^>]*>}, '<link href="/vendor/tipografias.css" rel="stylesheet" />')
  t.gsub!(P5, "/vendor/p5.min.js")
  # Si una página nueva carga algo de internet, el paquete deja de ser autocontenido: mejor detenerse aquí
  resto = t.scan(%r{<(?:script|img|iframe|source)[^>]*\ssrc="(?:https?:)?//[^"]*"|<link(?=[^>]*rel="(?:stylesheet|icon|preload|modulepreload)")[^>]*href="(?:https?:)?//[^"]*"})
  abort "#{r} todavía carga desde internet: #{resto.join(", ")}" unless resto.empty?
  t.sub!(/<head>/, "<head>\n  <script src=\"/app.js\"></script>") or abort "#{r} no tiene <head>" if script
  archivos[r] = t.b
end

faltan = archivos.flat_map do |r, datos|
  next [] unless r.end_with?(".html") || (r.end_with?(".js") && !r.start_with?("vendor/"))

  t = datos.dup.force_encoding("UTF-8")
  pide = r.end_with?(".html") ? t.scan(/<(?:script|img|link)[^>]*\s(?:src|href)="([^"#:]+)"/) : t.scan(/^\s*(?:import|export|\})[^"'\n]*from\s+['"](\.[^'"]+)['"]/)
  pide.flatten.map { |u| File.expand_path(u.sub(/\?.*/, ""), "/#{File.dirname(r)}").delete_prefix("/") }.reject { |u| archivos[u] }.map { |u| "#{u}, que pide #{r}" }
end
abort "Faltan en el paquete:\n#{faltan.uniq.join("\n")}" unless faltan.empty?

if carpeta
  FileUtils.rm_rf(carpeta)
  archivos.each do |r, d|
    FileUtils.mkdir_p(File.join(carpeta, File.dirname(r)))
    File.binwrite(File.join(carpeta, r), d)
  end
  puts "Sitio (#{commit}): #{archivos.size} archivos, #{(archivos.sum { |_, d| d.bytesize } / 1e6).round(1)} MB"
  exit
end

inicio = 0
lista = archivos.sort.map do |r, d|
  tipo = TIPOS[File.extname(r).delete(".").downcase] or abort "No sé el tipo de #{r}: agrégalo a TIPOS"
  fila = { r: r, t: tipo, i: inicio, n: d.bytesize }
  inicio += d.bytesize
  fila
end
indice = JSON.generate(version: version, commit: commit, archivos: lista).b
paquete = "EASITIO1".b + [indice.bytesize].pack("Q<") + indice + archivos.sort.map(&:last).map(&:b).join

File.binwrite(File.join(CSITIO, "sitio.bin"), paquete)
File.write(File.join(CSITIO, "sitio_largo.h"), "// #{Digest::SHA256.hexdigest(paquete)}\n#define EA_SITIO_LARGO #{paquete.bytesize}UL\n")
puts "Sitio #{version} (#{commit}): #{lista.size} archivos, #{(paquete.bytesize / 1e6).round(1)} MB"
