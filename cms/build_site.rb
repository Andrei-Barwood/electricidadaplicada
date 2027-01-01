#!/usr/bin/env ruby
# frozen_string_literal: true

ENV["BUNDLE_GEMFILE"] ||= File.expand_path("Gemfile", __dir__)
require "bundler/setup"
require "fileutils"
require_relative "lib/post_store"

module SubestacionesCMS
  module SiteBuilder
    ROOT_DIR = PostStore::ROOT_DIR
    DIST_DIR = PostStore::DIST_DIR

    ROOT_FILES = %w[
      index.html
      portada.css
      portada.js
      documentos.html
      documentos.js
      proyecto.js
      archivo-proyecto.js
      proyecto.css
      cargas.html
      cargas.css
      cargas.js
      calculo-cargas.js
      alimentadores.html
      alimentadores.css
      alimentadores.js
      calculo-alimentadores.js
      cortocircuito.html
      cortocircuito.css
      cortocircuito.js
      calculo-cortocircuito.js
      tierra.html
      tierra.css
      tierra.js
      calculo-tierra.js
      iluminacion.html
      iluminacion.css
      iluminacion.js
      calculo-iluminacion.js
      protecciones.html
      protecciones.css
      protecciones.js
      calculo-protecciones.js
      solar.html
      solar.css
      solar.js
      calculo-solar.js
      eolica.html
      eolica.css
      eolica.js
      calculo-eolica.js
      emergencia.html
      emergencia.css
      emergencia.js
      calculo-emergencia.js
      verificacion.html
      verificacion.css
      verificacion.js
      calculo-verificacion.js
      explicativa.html
      explicativa.css
      explicativa.js
      calculo-explicativa.js
      mantenimiento.html
      mantenimiento.css
      mantenimiento.js
      calculo-mantenimiento.js
      eficiencia.html
      eficiencia.css
      eficiencia.js
      calculo-eficiencia.js
      plantillas.html
      plantillas.css
      plantillas.js
      plantillas-salud.js
      selector-plantillas.js
      piscinas.html
      piscinas.css
      piscinas.js
      calculo-piscinas.js
      recarga.html
      recarga.css
      recarga.js
      calculo-recarga.js
      laminas-recarga.js
      laboratorios.js
      laboratorios.css
      calculo-laboratorios.js
      escenas3d.js
      laminas-laboratorios.js
      empalmes.html
      empalmes.js
      empalmes3d.js
      calculo-empalmes.js
      laboratorios-empalmes.js
      aparatos-empalmes.js
      laminas-empalmes.js
      tableros.html
      tableros.js
      calculo-ric02.js
      laboratorios-ric02.js
      escenas-ric02.js
      aparatos-ric02.js
      laminas-ric02.js
      ascensores.html
      ascensores.css
      ascensores.js
      calculo-ascensores.js
      recintos.html
      recintos.css
      recintos.js
      calculo-recintos.js
      actualizar.html
      actualizar.css
      actualizar.js
      hospital.html
      hospital.css
      hospital.js
      calculo-hospital.js
      casos-hospital.js
      biblioteca-hospital.html
      biblioteca-hospital.js
      biblioteca-pagina.js
      formulas.js
      memoria.js
      memoria-capitulos.js
      simulador.html
      simulador.css
      sketch.js
      industrial.html
      industrial.js
      simulador-solar.html
      simulador-solar.css
      simulador-solar.js
      casos-solares.js
      simulador-eolico.html
      casos-eolicos.js
      simulador-guia.html
      simulador-guia.css
      simulador-guia.js
      circuito-guia.js
      equipos-guia.js
      casos-guia.js
      piezas-guia.js
      maquetas-guia.js
      componente.css
      visor3d.js
      aparatos3d.js
      tablero3d.js
      plano2d.js
      plano-equipos.js
      ruteador.js
      simbolos.js
      laminas.js
      laminas-tableros.js
      laminas-motor.js
      conexionado.js
      planilla.js
      unilineal.js
      unilineal-obra.js
      laminas-hospital.js
      laminas.py
      ejecucion.html
      ejecucion.css
      ejecucion.js
      calculo-ejecucion.js
      calculo-hojas.js
      calculo-partidores.js
      calculo-paralelo.js
      calculo-transferencia.js
      calculo-seguridad.js
      calculo-salas.js
      calculo-especiales.js
      calculo-pruebas.js
      calculo-montaje.js
      calculo-diagnostico.js
      calculo-avance.js
      avance.html
      avance.js
      avance.css
      tablero3d.css
      caja-riel.js
      modelo-contactor.js
      modelo-rele-termico.js
      modelo-automatico.js
      modelo-diferencial.js
      modelo-motor.js
      modulo-tecla.js
      contactor.html
      contactor.js
      rele-termico.html
      rele-termico.js
      motor.html
      motor.js
      automatico.html
      automatico.js
      diferencial.html
      diferencial.js
      interruptor-912.html
      interruptor-912.js
      conmutador-924.html
      conmutador-924.js
      electronica.html
      electronica.css
      electronica.js
      electronica3d.js
      calculo-circuito.js
      calculo-arduino.js
      traductor-arduino.js
      placa-arduino.js
      librerias-arduino.js
      editor-electronica.js
      partes-electronica.js
      banco-electronica.js
      dibujos-electronica.js
      instrumentos-electronica.js
      proyectos-electronica-1.js
      proyectos-electronica-2.js
      proyectos-electronica-3.js
      ayudas-electronica.js
      proyectos-electronica-4.js
      proyectos-electronica-5.js
      proyectos-electronica-6.js
      construcciones-electronica.js
      proyectos-electronica-7.js
      cripto-electronica.js
      red-electronica.js
      librerias-esp32.js
      proyectos-electronica-8.js
      proyectos-electronica-9.js
      _headers
      favicon.jpeg
      vista-previa.jpg
    ].freeze

    # El sitio web es solo la esfera, más la página de descarga: la abre el botón de actualizar de las apps, así que no se puede sacar.
    # Todo lo demás va únicamente en las apps, que se arman sin --web.
    WEB_FILES = {
      "esfera.html" => "index.html", "esfera.css" => "esfera.css", "esfera.js" => "esfera.js", "circuitos-ca.js" => "circuitos-ca.js",
      "vista-esfera.jpg" => "vista-esfera.jpg", "vendor/three.min.js" => "vendor/three.min.js", "favicon.jpeg" => "favicon.jpeg", "_headers" => "_headers",
      "actualizar.html" => "actualizar.html", "actualizar.css" => "actualizar.css", "actualizar.js" => "actualizar.js",
      "portada.css" => "portada.css", "proyecto.css" => "proyecto.css", "vista-previa.jpg" => "vista-previa.jpg"
    }.freeze
    WEB_DIRS = %w[SubstationTopologySim magia componentes subestaciones_posts].freeze

    module_function

    def build!(web: false)
      payload = PostStore.compile_published_posts

      index_src = File.join(ROOT_DIR, "index.html")
      sync_src = File.join(ROOT_DIR, "electricidad-aplicada.html")
      FileUtils.cp(index_src, sync_src) if File.file?(index_src)

      FileUtils.rm_rf(DIST_DIR)
      FileUtils.mkdir_p(DIST_DIR)

      if web
        build_web
        return { published_posts: payload[:count], dist_dir: DIST_DIR }
      end

      ROOT_FILES.each do |file|
        src = File.join(ROOT_DIR, file)
        FileUtils.cp(src, File.join(DIST_DIR, file)) if File.file?(src)
      end

      FileUtils.cp(sync_src, File.join(DIST_DIR, "electricidad-aplicada.html")) if File.file?(sync_src)

      copy_dir_clean(File.join(ROOT_DIR, "vendor"), File.join(DIST_DIR, "vendor"))
      copy_dir_clean(File.join(ROOT_DIR, "componentes"), File.join(DIST_DIR, "componentes"))
      copy_dir_clean(
        File.join(ROOT_DIR, "magia"),
        File.join(DIST_DIR, "magia"),
        exclude_names: %w[_qa _check.py _key_sprites.py raw_crops keyed_raw .DS_Store]
      )
      copy_dir_clean(
        File.join(ROOT_DIR, "SubstationTopologySim"),
        File.join(DIST_DIR, "SubstationTopologySim"),
        exclude_names: %w[node_modules .DS_Store]
      )

      dist_posts = File.join(DIST_DIR, "subestaciones_posts")
      FileUtils.mkdir_p(dist_posts)
      %w[posts.json posts.js].each do |fname|
        src = File.join(PostStore::POSTS_DIR, fname)
        FileUtils.cp(src, File.join(dist_posts, fname)) if File.file?(src)
      end

      assets_src = File.join(PostStore::POSTS_DIR, "assets")
      copy_dir_clean(assets_src, File.join(dist_posts, "assets")) if Dir.exist?(assets_src)

      {
        published_posts: payload[:count],
        dist_dir: DIST_DIR
      }
    end

    def build_web
      WEB_FILES.each do |file, name|
        FileUtils.mkdir_p(File.dirname(File.join(DIST_DIR, name)))
        FileUtils.cp(File.join(ROOT_DIR, file), File.join(DIST_DIR, name))
      end

      # Las direcciones de antes llevan a la esfera. Es 302 y no 301 para que ningún navegador lo recuerde, por si una página vuelve
      pages = ROOT_FILES.grep(/\.html\z/).push("electricidad-aplicada.html").map { |file| file.delete_suffix(".html") } - %w[index actualizar]
      rules = pages.flat_map { |page| ["/#{page} / 302", "/#{page}.html / 302"] } + WEB_DIRS.map { |dir| "/#{dir} / 302" } + WEB_DIRS.map { |dir| "/#{dir}/* / 302" }
      File.write(File.join(DIST_DIR, "_redirects"), "#{rules.join("\n")}\n")
    end

    def copy_dir_clean(src, dst, exclude_names: %w[.DS_Store])
      return unless Dir.exist?(src)

      FileUtils.mkdir_p(dst)
      Dir.children(src).each do |entry|
        next if exclude_names.include?(entry)

        src_entry = File.join(src, entry)
        dst_entry = File.join(dst, entry)
        if File.directory?(src_entry)
          copy_dir_clean(src_entry, dst_entry, exclude_names: exclude_names)
        else
          FileUtils.cp(src_entry, dst_entry)
        end
      end
    end
  end
end

if $PROGRAM_NAME == __FILE__
  result = SubestacionesCMS::SiteBuilder.build!(web: ARGV.include?("--web"))
  puts "[build] Compilados #{result[:published_posts]} artículo(s) publicados para #subestaciones."
  puts "[build] Directorio listo para Netlify: #{result[:dist_dir]} (/cms excluido)."
end
