# frozen_string_literal: true

require "date"
require "fileutils"
require "json"
require "kramdown"
require "kramdown-parser-gfm"
require "time"
require "yaml"

module SubestacionesCMS
  class ValidationError < StandardError; end
  class NotFoundError < StandardError; end

  module PostStore
    ROOT_DIR = File.expand_path("../..", __dir__).freeze
    POSTS_DIR = File.join(ROOT_DIR, "subestaciones_posts").freeze
    DIST_DIR = File.join(ROOT_DIR, "dist").freeze

    SLUG_REGEX = /\A[a-z0-9]+(?:-[a-z0-9]+)*\z/.freeze
    DATE_REGEX = /\A\d{4}-\d{2}-\d{2}\z/.freeze
    FILENAME_REGEX = /\A(\d{4}-\d{2}-\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md\z/.freeze
    KNOWN_KEYS = %w[title date tags description draft slug].freeze

    module_function

    def ensure_posts_dir!
      FileUtils.mkdir_p(POSTS_DIR)
    end

    def slugify(text)
      str = text.to_s.downcase
      replacements = {
        "á" => "a", "é" => "e", "í" => "i", "ó" => "o", "ú" => "u", "ü" => "u", "ñ" => "n"
      }
      replacements.each { |k, v| str = str.gsub(k, v) }
      str.gsub(/[^a-z0-9]+/, "-").gsub(/\A-+|-+\z/, "")
    end

    def resolve_post_path(filename)
      ensure_posts_dir!
      name = File.basename(filename.to_s)
      raise ValidationError, "Nombre de archivo inválido." unless name == filename.to_s && name.match?(FILENAME_REGEX)

      full_path = File.expand_path(File.join(POSTS_DIR, name))
      raise ValidationError, "Ruta fuera del directorio permitido." unless full_path.start_with?("#{POSTS_DIR}/")

      full_path
    end

    def parse_markdown_file(path)
      raw = File.read(path, encoding: "UTF-8")
      filename = File.basename(path)
      match = FILENAME_REGEX.match(filename)
      file_date = match ? match[1] : Date.today.iso8601
      file_slug = match ? match[2] : slugify(File.basename(filename, ".md"))

      front_matter = {}
      body = raw

      if raw =~ /\A---\s*\r?\n(.*?)\r?\n---\s*(?:\r?\n|\z)(.*)\z/m
        yaml_raw = Regexp.last_match(1)
        body = Regexp.last_match(2)
        parsed = YAML.safe_load(yaml_raw, permitted_classes: [Date, Time], aliases: false)
        front_matter = parsed.is_a?(Hash) ? parsed.transform_keys(&:to_s) : {}
      end

      date_val = normalize_date(front_matter["date"], fallback: file_date)
      slug_val = front_matter["slug"].to_s.strip
      slug_val = file_slug if slug_val.empty?

      tags_val = normalize_tags(front_matter["tags"])
      extra = front_matter.reject { |k, _| KNOWN_KEYS.include?(k) }

      {
        filename: filename,
        title: front_matter["title"].to_s.strip,
        slug: slug_val,
        date: date_val,
        tags: tags_val,
        description: front_matter["description"].to_s.strip,
        draft: truthy?(front_matter.fetch("draft", false)),
        extra_front_matter: extra,
        body: body.to_s
      }
    end

    def list_posts
      ensure_posts_dir!
      Dir.glob(File.join(POSTS_DIR, "*.md")).filter_map do |path|
        next unless File.basename(path).match?(FILENAME_REGEX)

        parse_markdown_file(path)
      end.sort_by { |p| [p[:date], p[:filename]] }.reverse
    end

    def find_post(filename)
      path = resolve_post_path(filename)
      raise NotFoundError, "Artículo no encontrado." unless File.file?(path)

      parse_markdown_file(path)
    end

    def render_markdown(markdown_text)
      html = Kramdown::Document.new(
        markdown_text.to_s,
        input: "GFM",
        hard_wrap: false,
        syntax_highlighter: nil
      ).to_html
      sanitize_basic_html(html)
    end

    def save_post(params, existing_filename: nil)
      ensure_posts_dir!

      title = params.fetch(:title, "").to_s.strip
      slug = params.fetch(:slug, "").to_s.strip
      slug = slugify(title) if slug.empty?
      date_str = params.fetch(:date, "").to_s.strip
      description = params.fetch(:description, "").to_s.strip
      tags = normalize_tags(params[:tags])
      draft = truthy?(params[:draft])
      body = params.fetch(:body, "").to_s

      raise ValidationError, "El título es obligatorio." if title.empty?
      raise ValidationError, "El slug solo puede contener minúsculas, números y guiones (ej. malla-de-tierra)." unless slug.match?(SLUG_REGEX)
      raise ValidationError, "La fecha debe tener formato YYYY-MM-DD." unless date_str.match?(DATE_REGEX)

      begin
        Date.iso8601(date_str)
      rescue ArgumentError
        raise ValidationError, "Fecha calendario inválida."
      end

      extra = {}
      if existing_filename
        existing = find_post(existing_filename)
        extra = existing[:extra_front_matter] || {}
      end

      extra_yaml_input = params[:extra_yaml].to_s.strip
      unless extra_yaml_input.empty?
        begin
          parsed_extra = YAML.safe_load(extra_yaml_input, permitted_classes: [Date, Time], aliases: false)
        rescue Psych::SyntaxError => e
          raise ValidationError, "YAML adicional inválido: #{e.message}"
        end
        raise ValidationError, "El YAML adicional debe ser un mapeo clave: valor." unless parsed_extra.is_a?(Hash)

        extra = parsed_extra.transform_keys(&:to_s).reject { |k, _| KNOWN_KEYS.include?(k) }
      end

      target_filename = "#{date_str}-#{slug}.md"
      target_path = resolve_post_path(target_filename)

      if existing_filename.nil?
        raise ValidationError, "Ya existe un artículo con el archivo #{target_filename}." if File.exist?(target_path)
      else
        old_path = resolve_post_path(existing_filename)
        if existing_filename != target_filename && File.exist?(target_path)
          raise ValidationError, "No se puede renombrar: ya existe #{target_filename}."
        end
      end

      front_matter = {
        "title" => title,
        "date" => date_str,
        "tags" => tags,
        "description" => description,
        "draft" => draft
      }.merge(extra)

      yaml_block = YAML.dump(front_matter).sub(/\A---\s*\n/, "")
      content = +"---\n"
      content << yaml_block
      content << "---\n\n"
      content << body.rstrip << "\n"

      File.write(target_path, content, encoding: "UTF-8")

      if existing_filename && existing_filename != target_filename
        old_path = resolve_post_path(existing_filename)
        File.delete(old_path) if File.exist?(old_path)
      end

      find_post(target_filename)
    end

    def delete_post(filename)
      path = resolve_post_path(filename)
      raise NotFoundError, "Artículo no encontrado." unless File.file?(path)

      File.delete(path)
      true
    end

    def compile_published_posts
      ensure_posts_dir!
      posts = list_posts.reject { |p| p[:draft] }.map do |p|
        html = render_markdown(p[:body])
        words = p[:body].scan(/\S+/).size
        reading_minutes = [1, (words / 200.0).ceil].max
        {
          filename: p[:filename],
          slug: p[:slug],
          title: p[:title],
          date: p[:date],
          tags: p[:tags],
          description: p[:description],
          readingMinutes: reading_minutes,
          html: html
        }
      end

      payload = {
        generatedAt: Time.now.utc.iso8601,
        section: "subestaciones",
        count: posts.size,
        posts: posts
      }

      json_str = JSON.pretty_generate(payload)
      File.write(File.join(POSTS_DIR, "posts.json"), "#{json_str}\n", encoding: "UTF-8")
      File.write(
        File.join(POSTS_DIR, "posts.js"),
        "window.EA_SUBESTACIONES_POSTS = #{json_str};\n",
        encoding: "UTF-8"
      )

      payload
    end

    def normalize_date(val, fallback:)
      return val.iso8601 if val.respond_to?(:iso8601)

      str = val.to_s.strip
      return str if str.match?(DATE_REGEX)

      fallback
    end

    def normalize_tags(val)
      case val
      when Array
        val.map { |t| t.to_s.strip }.reject(&:empty?).uniq
      when String
        val.split(",").map(&:strip).reject(&:empty?).uniq
      else
        []
      end
    end

    def truthy?(val)
      case val
      when true then true
      when false, nil then false
      else
        %w[true 1 yes on si sí].include?(val.to_s.strip.downcase)
      end
    end

    def sanitize_basic_html(html)
      html
        .gsub(/<script\b[^>]*>.*?<\/script>/im, "")
        .gsub(/<iframe\b[^>]*>.*?<\/iframe>/im, "")
        .gsub(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, "")
        .gsub(/href\s*=\s*(["'])\s*javascript:.*?\1/i, 'href="#"')
    end
  end
end
