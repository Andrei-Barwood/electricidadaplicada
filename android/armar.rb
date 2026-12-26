#!/usr/bin/env ruby
# frozen_string_literal: true

# Arma y firma el APK solo con Ruby, para que en el teléfono no haya que instalar Java.
# Uso: ruby android/armar.rb <compilado> <sitio> <llave.pem> <salida.apk>
#
# compilado/ trae lo que hizo GitHub con las herramientas de Android: manifiesto, recursos y classes.dex.
# La firma es el esquema v2 de Android: https://source.android.com/docs/security/features/apksigning/v2

require "fileutils"
require "openssl"
require "zlib"

compilado, sitio, llave, salida = ARGV
abort "Uso: ruby android/armar.rb <compilado> <sitio> <llave.pem> <salida.apk>" unless salida

# ---------- Llave ----------

# Android solo actualiza una app si viene firmada con la misma llave, así que se crea una vez y se guarda fuera del repositorio
unless File.exist?(llave)
  k = OpenSSL::PKey::RSA.new(2048)
  c = OpenSSL::X509::Certificate.new
  c.version = 2
  c.serial = OpenSSL::BN.rand(64)
  c.subject = c.issuer = OpenSSL::X509::Name.new([["CN", "Electricidad Aplicada"]])
  c.public_key = k.public_key
  c.not_before = Time.now - 86_400
  c.not_after = Time.now + 50 * 365 * 86_400
  c.sign(k, "SHA256")
  FileUtils.mkdir_p(File.dirname(llave), mode: 0o700)
  File.write(llave, k.to_pem + c.to_pem, perm: 0o600)
  puts "Llave nueva en #{llave}"
end
pem = File.read(llave)
LLAVE = OpenSSL::PKey::RSA.new(pem)
CERTIFICADO = OpenSSL::X509::Certificate.new(pem)

# ---------- ZIP ----------

SIN_COMPRIMIR = /\.(arsc|png|jpe?g|webp|woff2)\z/.freeze # resources.arsc por exigencia de Android; el resto ya viene comprimido
FECHA = [0, 0x21].pack("vv") # 1 de enero de 1980: el mismo contenido da siempre el mismo archivo

def zip(archivos)
  cuerpo = "".b
  directorio = "".b
  archivos.sort.each do |nombre, datos|
    n = nombre.b
    if n.match?(SIN_COMPRIMIR)
      metodo, dentro = 0, datos
    else
      z = Zlib::Deflate.new(Zlib::BEST_COMPRESSION, -Zlib::MAX_WBITS)
      metodo, dentro = 8, z.deflate(datos, Zlib::FINISH)
      z.close
    end
    comun = [20, 0x0800, metodo].pack("v3") + FECHA + [Zlib.crc32(datos), dentro.bytesize, datos.bytesize, n.bytesize].pack("V3v")
    # Lo que va sin comprimir parte en un múltiplo de 4: se rellena con el campo extra que usa Android para alinear
    extra = "".b
    if metodo.zero?
      relleno = -(cuerpo.bytesize + 30 + n.bytesize + 6) % 4
      extra = [0xd935, 2 + relleno, 4].pack("v3") + "\0".b * relleno
    end
    directorio << [0x02014b50, 20].pack("Vv") << comun << [0, 0, 0, 0, 0, cuerpo.bytesize].pack("v4VV") << n
    cuerpo << [0x04034b50].pack("V") << comun << [extra.bytesize].pack("v") << n << extra << dentro
  end
  [cuerpo, directorio, archivos.size]
end

def cierre(cuantos, largo, inicio)
  [0x06054b50, 0, 0, cuantos, cuantos, largo, inicio, 0].pack("Vv4VVv")
end

# ---------- Firma v2 ----------

RSA_SHA256 = 0x0103

def con_largo(x)
  [x.bytesize].pack("V") + x
end

def huella(partes)
  trozos = partes.flat_map { |p| (0...p.bytesize).step(1 << 20).map { |i| p.byteslice(i, 1 << 20) } }
  sumas = trozos.map { |t| OpenSSL::Digest::SHA256.digest([0xa5, t.bytesize].pack("CV") + t) }
  OpenSSL::Digest::SHA256.digest([0x5a, trozos.size].pack("CV") + sumas.join)
end

def bloque_de_firma(cuerpo, directorio, fin)
  datos = con_largo(con_largo([RSA_SHA256].pack("V") + con_largo(huella([cuerpo, directorio, fin])))) +
          con_largo(con_largo(CERTIFICADO.to_der)) + con_largo("".b)
  firma = LLAVE.sign("SHA256", datos)
  firmante = con_largo(datos) + con_largo(con_largo([RSA_SHA256].pack("V") + con_largo(firma))) + con_largo(LLAVE.public_to_der)
  par = [0x7109871a].pack("V") + con_largo(con_largo(firmante))
  pares = [par.bytesize].pack("Q<") + par
  largo = [pares.bytesize + 24].pack("Q<")
  largo + pares + largo + "APK Sig Block 42".b
end

# ---------- APK ----------

leer = lambda do |carpeta, prefijo|
  Dir.glob("**/*", base: carpeta).select { |r| File.file?(File.join(carpeta, r)) }.to_h { |r| [prefijo + r, File.binread(File.join(carpeta, r))] }
end
archivos = leer.(compilado, "").merge(leer.(sitio, "assets/sitio/"))
%w[AndroidManifest.xml resources.arsc classes.dex assets/sitio/index.html].each { |f| abort "Falta #{f}" unless archivos[f] }

cuerpo, directorio, cuantos = zip(archivos)
# La huella se calcula como si el directorio partiera donde va la firma, que se inserta después
firma = bloque_de_firma(cuerpo, directorio, cierre(cuantos, directorio.bytesize, cuerpo.bytesize))
FileUtils.mkdir_p(File.dirname(salida))
File.binwrite(salida, [cuerpo, firma, directorio, cierre(cuantos, directorio.bytesize, cuerpo.bytesize + firma.bytesize)].join)
puts "#{salida}: #{(File.size(salida) / 1e6).round(1)} MB"
