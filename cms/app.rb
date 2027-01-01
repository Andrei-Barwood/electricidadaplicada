# frozen_string_literal: true

require "cgi"
require "date"
require "erb"
require "json"
require "open3"
require "securerandom"
require "sinatra"
require "yaml"

require_relative "lib/post_store"
require_relative "build_site"

module SubestacionesCMS
  class DeployRunner
    Job = Struct.new(:id, :status, :logs, :live_url, :deploy_url, :error, :created_at, keyword_init: true)

    def initialize
      @mutex = Mutex.new
      @jobs = {}
      @running = false
    end

    def running?
      @mutex.synchronize { @running }
    end

    def find(id)
      @mutex.synchronize { @jobs[id] }
    end

    def start_publish!(post_title:)
      @mutex.synchronize do
        raise "Ya hay una compilación o publicación en curso. Espera a que termine." if @running

        @running = true
        job_id = SecureRandom.hex(8)
        job = Job.new(
          id: job_id,
          status: "running",
          logs: [],
          live_url: "https://electricidadaplicada.app/#subestaciones",
          deploy_url: nil,
          error: nil,
          created_at: Time.now
        )
        @jobs[job_id] = job

        Thread.new do
          run_pipeline(job, post_title)
        end

        job_id
      end
    end

    private

    def append_log(job, line)
      @mutex.synchronize do
        job.logs << line
      end
    end

    def run_pipeline(job, post_title)
      append_log(job, "=== [1/2] Compilando sitio estático y entradas de #subestaciones ===")
      build_res = SiteBuilder.build!(web: true)
      append_log(job, "✓ #{build_res[:published_posts]} artículo(s) publicados compilados en subestaciones_posts/posts.json")
      append_log(job, "✓ Carpeta dist/ preparada (excluyendo /cms).")
      append_log(job, "")
      append_log(job, "=== [2/2] Publicando a Netlify CLI (producción) ===")

      cmd = [
        "netlify", "deploy",
        "--prod",
        "--dir=dist",
        "--no-build",
        "--message", "CMS Subestaciones: #{post_title}"
      ]

      exit_status = nil
      Open3.popen2e(*cmd, chdir: PostStore::ROOT_DIR) do |_stdin, stdout_err, wait_thr|
        stdout_err.each_line do |raw_line|
          clean = raw_line.gsub(/\e\[[0-9;]*[A-Za-z]/, "").rstrip
          append_log(job, clean) unless clean.empty?
          extract_urls(job, clean)
        end
        exit_status = wait_thr.value
      end

      @mutex.synchronize do
        if exit_status&.success?
          job.status = "succeeded"
          job.logs << ""
          job.logs << "✓ Publicación completada en #{job.live_url}"
        else
          job.status = "failed"
          job.error = "netlify deploy terminó con código #{exit_status&.exitstatus || 'desconocido'}."
          job.logs << "✗ Error: #{job.error}"
        end
        @running = false
      end
    rescue StandardError => e
      @mutex.synchronize do
        job.status = "failed"
        job.error = e.message
        job.logs << "✗ Excepción: #{e.message}"
        @running = false
      end
    end

    def extract_urls(job, line)
      if line =~ %r{(https://[^\s]+\.netlify\.app)}i
        @mutex.synchronize { job.deploy_url ||= Regexp.last_match(1) }
      end
      if line =~ %r{Website URL:\s*(https?://[^\s]+)}i || line =~ %r{Production URL:\s*(https?://[^\s]+)}i
        base = Regexp.last_match(1).sub(%r{/\z}, "")
        @mutex.synchronize { job.live_url = "#{base}/#subestaciones" }
      end
    end
  end
end

class CMSApp < Sinatra::Base
  set :root, __dir__
  set :views, File.join(__dir__, "views")
  set :public_folder, File.join(__dir__, "public")
  set :bind, "127.0.0.1"
  set :port, ENV.fetch("PORT", "4567").to_i
  set :server, :puma
  set :protection, except: [:remote_token]

  DEPLOY_RUNNER = SubestacionesCMS::DeployRunner.new

  helpers do
    def h(text)
      ERB::Util.html_escape(text.to_s)
    end

    def u(text)
      CGI.escape(text.to_s)
    end

    def netlify_site_info
      state_file = File.join(SubestacionesCMS::PostStore::ROOT_DIR, ".netlify", "state.json")
      return { linked: false, site_id: nil } unless File.file?(state_file)

      data = JSON.parse(File.read(state_file))
      { linked: !data["siteId"].to_s.empty?, site_id: data["siteId"] }
    rescue StandardError
      { linked: false, site_id: nil }
    end

    def format_extra_yaml(hash)
      return "" if hash.nil? || hash.empty?

      YAML.dump(hash).sub(/\A---\s*\n/, "").strip
    end

    def render_post_form(post:, mode:, error: nil, notice: nil, job_id: nil)
      @post = post
      @mode = mode
      @error = error
      @notice = notice
      @job_id = job_id
      @preview_html = SubestacionesCMS::PostStore.render_markdown(post[:body])
      @netlify = netlify_site_info
      erb :editor
    end
  end

  get "/" do
    @posts = SubestacionesCMS::PostStore.list_posts
    @notice = params[:notice]
    @error = params[:error]
    @netlify = netlify_site_info
    @deploy_running = DEPLOY_RUNNER.running?
    erb :index
  end

  get "/posts/new" do
    post = {
      filename: nil,
      title: "",
      slug: "",
      date: Date.today.iso8601,
      tags: [],
      description: "",
      draft: true,
      extra_front_matter: {},
      body: "## Introducción\n\nEscribe aquí el análisis técnico para **#subestaciones**.\n"
    }
    render_post_form(post: post, mode: :new)
  end

  get "/posts/:filename/edit" do
    post = SubestacionesCMS::PostStore.find_post(params[:filename])
    render_post_form(
      post: post,
      mode: :edit,
      notice: params[:notice],
      error: params[:error],
      job_id: params[:job]
    )
  rescue SubestacionesCMS::NotFoundError, SubestacionesCMS::ValidationError => e
    redirect "/?error=#{u(e.message)}"
  end

  post "/preview" do
    content_type :json
    payload = begin
      JSON.parse(request.body.read)
    rescue StandardError
      {}
    end
    body_text = payload["body"].to_s
    html = SubestacionesCMS::PostStore.render_markdown(body_text)
    words = body_text.scan(/\S+/).size
    {
      html: html,
      reading_minutes: [1, (words / 200.0).ceil].max
    }.to_json
  end

  post "/posts" do
    handle_save(existing_filename: nil)
  end

  post "/posts/:filename" do
    handle_save(existing_filename: params[:filename])
  end

  post "/posts/:filename/delete" do
    SubestacionesCMS::PostStore.delete_post(params[:filename])
    SubestacionesCMS::SiteBuilder.build!(web: true)
    redirect "/?notice=#{u("Artículo #{params[:filename]} eliminado y compilación local actualizada.")}"
  rescue SubestacionesCMS::NotFoundError, SubestacionesCMS::ValidationError => e
    redirect "/?error=#{u(e.message)}"
  end

  post "/build" do
    res = SubestacionesCMS::SiteBuilder.build!(web: true)
    redirect "/?notice=#{u("Compilación local lista en dist/ (#{res[:published_posts]} artículo(s) publicados en #subestaciones).")}"
  rescue StandardError => e
    redirect "/?error=#{u("Error al compilar: #{e.message}")}"
  end

  get "/jobs/:id" do
    content_type :json
    job = DEPLOY_RUNNER.find(params[:id])
    halt 404, { error: "Trabajo no encontrado" }.to_json unless job

    {
      id: job.id,
      status: job.status,
      logs: job.logs,
      live_url: job.live_url,
      deploy_url: job.deploy_url,
      error: job.error
    }.to_json
  end

  get "/jobs/:id/stream" do
    job = DEPLOY_RUNNER.find(params[:id])
    halt 404, "Trabajo no encontrado" unless job

    content_type "text/event-stream"
    headers "Cache-Control" => "no-cache", "X-Accel-Buffering" => "no"

    stream do |out|
      sent = 0
      loop do
        snapshot = nil
        status = nil
        live_url = nil
        deploy_url = nil
        err = nil

        snapshot = job.logs[sent..] || []
        status = job.status
        live_url = job.live_url
        deploy_url = job.deploy_url
        err = job.error

        snapshot.each do |line|
          out << "event: log\ndata: #{({ line: line }).to_json}\n\n"
          sent += 1
        end

        if status != "running"
          out << "event: done\ndata: #{({ status: status, live_url: live_url, deploy_url: deploy_url, error: err }).to_json}\n\n"
          break
        end

        sleep 0.25
      end
    rescue IOError
      # Client disconnected
    end
  end

  def handle_save(existing_filename:)
    intent = params[:intent].to_s
    draft_flag = case intent
                 when "save_draft" then true
                 when "publish" then false
                 else params[:draft] == "1" || params[:draft] == "true"
                 end

    post_input = {
      title: params[:title].to_s,
      slug: params[:slug].to_s,
      date: params[:date].to_s,
      tags: params[:tags].to_s,
      description: params[:description].to_s,
      draft: draft_flag,
      extra_yaml: params[:extra_yaml].to_s,
      body: params[:body].to_s
    }

    saved = SubestacionesCMS::PostStore.save_post(post_input, existing_filename: existing_filename)

    case intent
    when "save_draft"
      redirect "/posts/#{u(saved[:filename])}/edit?notice=#{u("Borrador guardado localmente en subestaciones_posts/#{saved[:filename]} (sin publicar).")}"
    when "save_build"
      res = SubestacionesCMS::SiteBuilder.build!(web: true)
      redirect "/posts/#{u(saved[:filename])}/edit?notice=#{u("Artículo guardado y compilado localmente en dist/ (#{res[:published_posts]} publicados).")}"
    when "publish"
      job_id = DEPLOY_RUNNER.start_publish!(post_title: saved[:title])
      redirect "/posts/#{u(saved[:filename])}/edit?job=#{u(job_id)}&notice=#{u("Artículo guardado. Publicando en Netlify producción...")}"
    else
      redirect "/posts/#{u(saved[:filename])}/edit?notice=#{u("Cambios guardados.")}"
    end
  rescue SubestacionesCMS::ValidationError, SubestacionesCMS::NotFoundError, StandardError => e
    draft_post = {
      filename: existing_filename,
      title: params[:title].to_s,
      slug: params[:slug].to_s,
      date: params[:date].to_s,
      tags: SubestacionesCMS::PostStore.normalize_tags(params[:tags].to_s),
      description: params[:description].to_s,
      draft: params[:draft] == "1" || params[:draft] == "true",
      extra_front_matter: safe_extra_hash(params[:extra_yaml].to_s),
      body: params[:body].to_s
    }
    status 422
    render_post_form(
      post: draft_post,
      mode: existing_filename ? :edit : :new,
      error: e.message
    )
  end

  def safe_extra_hash(raw_yaml)
    return {} if raw_yaml.strip.empty?

    parsed = YAML.safe_load(raw_yaml, permitted_classes: [Date, Time], aliases: false)
    parsed.is_a?(Hash) ? parsed : {}
  rescue StandardError
    {}
  end
end

if $PROGRAM_NAME == __FILE__
  CMSApp.run!
end
