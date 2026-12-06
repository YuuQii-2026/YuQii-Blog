#pragma once

#include "http_helpers.hpp"

#include <sstream>

namespace blog {

namespace detail {

inline bool parse_byte_range(const std::string& header, uint64_t total_size,
                             uint64_t& start_out, uint64_t& end_out) {
    if (total_size == 0) return false;
    const std::string prefix = "bytes=";
    if (header.size() <= prefix.size() || header.compare(0, prefix.size(), prefix) != 0) {
        return false;
    }
    std::string spec = header.substr(prefix.size());
    auto comma = spec.find(',');
    if (comma != std::string::npos) spec = spec.substr(0, comma);
    auto dash = spec.find('-');
    if (dash == std::string::npos) return false;

    std::string lhs = spec.substr(0, dash);
    std::string rhs = spec.substr(dash + 1);
    try {
        if (lhs.empty()) {
            if (rhs.empty()) return false;
            uint64_t suffix = std::stoull(rhs);
            if (suffix == 0) return false;
            start_out = (suffix >= total_size) ? 0 : (total_size - suffix);
            end_out = total_size - 1;
            return true;
        }
        uint64_t s = std::stoull(lhs);
        uint64_t e = rhs.empty() ? (total_size - 1) : std::stoull(rhs);
        if (s >= total_size) return false;
        if (e >= total_size) e = total_size - 1;
        if (s > e) return false;
        start_out = s;
        end_out = e;
        return true;
    } catch (...) {
        return false;
    }
}

inline bool serve_file_with_gzip(const httplib::Request& req, httplib::Response& res,
                                 const std::filesystem::path& file_path,
                                 const std::string& cache_control) {
    std::error_code ec;
    if (!std::filesystem::exists(file_path, ec) || !std::filesystem::is_regular_file(file_path, ec)) {
        return false;
    }

    std::string mime = mime_type_for_path(file_path);
    std::filesystem::path target = file_path;
    bool use_gzip = false;

    if (req.has_header("Accept-Encoding")) {
        auto ae = req.get_header_value("Accept-Encoding");
        if (ae.find("gzip") != std::string::npos) {
            auto gz_path = utf8_path(path_utf8(file_path) + ".gz");
            if (std::filesystem::exists(gz_path, ec) && std::filesystem::is_regular_file(gz_path, ec)) {
                target = gz_path;
                use_gzip = true;
            }
        }
    }

    std::ifstream ifs(target, std::ios::binary);
    if (!ifs) return false;
    std::string content((std::istreambuf_iterator<char>(ifs)), std::istreambuf_iterator<char>());

    res.status = 200;
    if (use_gzip) {
        res.set_header("Content-Encoding", "gzip");
        res.set_header("Vary", "Accept-Encoding");
    }
    if (!cache_control.empty()) {
        res.set_header("Cache-Control", cache_control);
    }
    res.set_content(std::move(content), mime);
    return true;
}

} // namespace detail

inline void register_public_routes(httplib::Server& svr, AppContext& ctx) {
    // Health
    svr.Get("/api/health", [&](const httplib::Request&, httplib::Response& res) {
        auto up = std::chrono::duration_cast<std::chrono::seconds>(
                      std::chrono::steady_clock::now() - ctx.started_at)
                      .count();
        send_json(res, 200, {
            {"ok", true},
            {"uptime_sec", up},
            {"memory_mb", std::round(current_process_memory_mb() * 100.0) / 100.0}
        });
    });

    // Site config + aggregate public stats
    svr.Get("/api/site", [&](const httplib::Request&, httplib::Response& res) {
        send_json(res, 200, ctx.db.get_site_payload());
    });

    // Posts list
    svr.Get("/api/posts", [&](const httplib::Request& req, httplib::Response& res) {
        std::string category = req.has_param("category") ? req.get_param_value("category") : "";
        std::string tag = req.has_param("tag") ? req.get_param_value("tag") : "";
        std::string q = req.has_param("q") ? req.get_param_value("q") : "";
        int page = query_int(req, "page", 1);
        int page_size = query_int(req, "page_size", 10);
        send_json(res, 200, ctx.db.list_posts(false, category, tag, q, page, page_size));
    });

    // Post detail
    svr.Get(R"(/api/posts/([^/]+))", [&](const httplib::Request& req, httplib::Response& res) {
        std::string slug = req.matches[1];
        auto post = ctx.db.get_post_by_slug(slug, false, true);
        if (!post) {
            send_error(res, 404, "文章不存在");
            return;
        }
        send_json(res, 200, *post);
    });

    // Software list
    svr.Get("/api/software", [&](const httplib::Request& req, httplib::Response& res) {
        std::string platform = req.has_param("platform") ? req.get_param_value("platform") : "";
        std::string q = req.has_param("q") ? req.get_param_value("q") : "";
        int page = query_int(req, "page", 1);
        int page_size = query_int(req, "page_size", 12);
        send_json(res, 200, ctx.db.list_software(false, platform, q, page, page_size));
    });

    // Software detail
    svr.Get(R"(/api/software/([^/]+))", [&](const httplib::Request& req, httplib::Response& res) {
        std::string slug = req.matches[1];
        auto sw = ctx.db.get_software_by_slug(slug, false);
        if (!sw) {
            send_error(res, 404, "软件不存在");
            return;
        }
        send_json(res, 200, *sw);
    });

    // External mirror click counter
    svr.Post(R"(/api/software/version/(\d+)/external-hit)", [&](const httplib::Request& req, httplib::Response& res) {
        auto vid = parse_id_param(req.matches[1]);
        if (!vid || !ctx.db.increment_external_hit(*vid)) {
            send_error(res, 404, "版本不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Public comments
    svr.Get("/api/comments", [&](const httplib::Request& req, httplib::Response& res) {
        std::string target_type = req.has_param("target_type") ? req.get_param_value("target_type") : "guestbook";
        int64_t target_id = query_int64(req, "target_id", 0);
        int page = query_int(req, "page", 1);
        int page_size = query_int(req, "page_size", 20);
        send_json(res, 200, ctx.db.list_comments_public(target_type, target_id, page, page_size));
    });

    svr.Post("/api/comments", [&](const httplib::Request& req, httplib::Response& res) {
        std::string ip = client_ip(req);
        if (!ctx.comment_limiter.allow(ip)) {
            send_error(res, 429, "发送过于频繁，请稍后再试");
            return;
        }
        nlohmann::json body;
        try {
            body = nlohmann::json::parse(req.body);
        } catch (...) {
            send_error(res, 400, "JSON 格式无效");
            return;
        }
        // Simple honeypot field check
        if (body.contains("website_hp") && body["website_hp"].is_string() &&
            !body["website_hp"].get<std::string>().empty()) {
            send_error(res, 400, "请求被拦截");
            return;
        }
        std::string author = body.value("author_name", "");
        std::string content = body.value("content", "");
        if (author.empty() || author.size() > 64) {
            send_error(res, 400, "请填写昵称（1-64字符）");
            return;
        }
        if (content.empty() || content.size() > 2000) {
            send_error(res, 400, "请填写评论内容（1-2000字符）");
            return;
        }
        auto created = ctx.db.create_comment(body, ip);
        send_json(res, 201, created);
    });

    // Projects & Friend links
    svr.Get("/api/projects", [&](const httplib::Request&, httplib::Response& res) {
        send_json(res, 200, {{"items", ctx.db.list_projects()}});
    });

    svr.Get("/api/links", [&](const httplib::Request&, httplib::Response& res) {
        send_json(res, 200, {{"items", ctx.db.list_links()}});
    });

    // Search
    svr.Get("/api/search", [&](const httplib::Request& req, httplib::Response& res) {
        std::string q = req.has_param("q") ? req.get_param_value("q") : "";
        send_json(res, 200, ctx.db.global_search(q));
    });

    // RSS 2.0 feed
    svr.Get("/rss.xml", [&](const httplib::Request& req, httplib::Response& res) {
        std::string title = ctx.db.get_setting("site_title", "YuQii · Lab");
        std::string desc = ctx.db.get_setting("site_subtitle", "Windows VT-x 内核驱动 · WebRTC P2P 远控 · C++/Java 全栈工程与开源实践");
        std::string host = req.has_header("Host") ? req.get_header_value("Host") : "localhost:8080";
        std::string base_url = "http://" + host;

        auto posts = ctx.db.get_recent_posts_for_rss(20);
        std::ostringstream xml;
        xml << "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n"
            << "<rss version=\"2.0\">\n<channel>\n"
            << "<title>" << xml_escape(title) << "</title>\n"
            << "<link>" << xml_escape(base_url) << "</link>\n"
            << "<description>" << xml_escape(desc) << "</description>\n"
            << "<language>zh-CN</language>\n"
            << "<lastBuildDate>" << now_rfc2822_utc() << "</lastBuildDate>\n";
        for (const auto& p : posts) {
            std::string link = base_url + "/posts/" + p.value("slug", "");
            xml << "<item>\n"
                << "<title>" << xml_escape(p.value("title", "")) << "</title>\n"
                << "<link>" << xml_escape(link) << "</link>\n"
                << "<guid>" << xml_escape(link) << "</guid>\n"
                << "<category>" << xml_escape(p.value("category", "")) << "</category>\n"
                << "<pubDate>" << xml_escape(p.value("published_at", "")) << "</pubDate>\n"
                << "<description>" << xml_escape(p.value("summary", "")) << "</description>\n"
                << "</item>\n";
        }
        xml << "</channel>\n</rss>\n";
        res.status = 200;
        res.set_content(xml.str(), "application/rss+xml; charset=utf-8");
    });

    // Uploaded media files
    svr.Get(R"(/uploads/media/([^/]+))", [&](const httplib::Request& req, httplib::Response& res) {
        std::string filename = req.matches[1];
        if (!is_safe_single_filename(filename)) {
            send_error(res, 400, "非法文件名");
            return;
        }
        auto target = ctx.config.uploads_media_dir / utf8_path(filename);
        if (!is_path_within(target, ctx.config.uploads_media_dir)) {
            send_error(res, 403, "拒绝访问");
            return;
        }
        if (!detail::serve_file_with_gzip(req, res, target, "public, max-age=31536000, immutable")) {
            send_error(res, 404, "资源不存在");
        }
    });

    // Software binary download with HTTP Range (206) + BandwidthLimiter
    svr.Get(R"(/downloads/version/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto vid = parse_id_param(req.matches[1]);
        if (!vid) {
            send_error(res, 400, "无效版本 ID");
            return;
        }
        auto info = ctx.db.get_version_download_info(*vid);
        if (!info || info->file_path.empty()) {
            send_error(res, 404, "该版本没有托管本地文件");
            return;
        }

        // file_path stores relative path under uploads_software_dir (or safe basename)
        auto rel = utf8_path(info->file_path).filename();
        auto full_path = ctx.config.uploads_software_dir / rel;
        if (!is_path_within(full_path, ctx.config.uploads_software_dir)) {
            send_error(res, 403, "文件路径非法");
            return;
        }

        std::error_code ec;
        if (!std::filesystem::exists(full_path, ec) || !std::filesystem::is_regular_file(full_path, ec)) {
            send_error(res, 404, "文件在磁盘上不存在");
            return;
        }

        uint64_t total_size = std::filesystem::file_size(full_path, ec);
        if (ec) {
            send_error(res, 500, "读取文件大小失败");
            return;
        }

        uint64_t start = 0;
        uint64_t end = total_size > 0 ? total_size - 1 : 0;
        bool is_range = false;

        if (req.has_header("Range")) {
            if (total_size == 0 || !detail::parse_byte_range(req.get_header_value("Range"), total_size, start, end)) {
                res.status = 416;
                res.set_header("Content-Range", "bytes */" + std::to_string(total_size));
                return;
            }
            is_range = true;
        }

        uint64_t content_len = total_size == 0 ? 0 : (end - start + 1);
        std::string dl_name = info->file_name.empty() ? path_utf8(rel) : info->file_name;

        res.set_header("Accept-Ranges", "bytes");
        res.set_header("Cache-Control", "no-store");
        if (!info->sha256.empty()) {
            res.set_header("ETag", "\"" + info->sha256 + "\"");
            res.set_header("X-Checksum-SHA256", info->sha256);
        }
        res.set_header("Content-Disposition",
                       "attachment; filename=\"download.bin\"; filename*=UTF-8''" + percent_encode_utf8(dl_name));

        if (is_range) {
            res.status = 206;
            res.set_header("Content-Range",
                           "bytes " + std::to_string(start) + "-" + std::to_string(end) + "/" + std::to_string(total_size));
        } else {
            res.status = 200;
        }

        if (start == 0) {
            ctx.db.increment_version_download(info->version_id, info->software_id);
        }

        if (content_len == 0) {
            res.set_content("", "application/octet-stream");
            return;
        }

        auto stream_state = std::make_shared<std::ifstream>(full_path, std::ios::binary);
        if (!*stream_state) {
            send_error(res, 500, "打开下载文件失败");
            return;
        }
        stream_state->seekg(static_cast<std::streamoff>(start), std::ios::beg);
        auto stream_bucket = std::make_shared<TokenBucket>(ctx.bandwidth.per_stream_kbps());

        res.set_content_provider(
            static_cast<size_t>(content_len),
            "application/octet-stream",
            [stream_state, stream_bucket, &ctx](size_t /*offset*/, size_t length, httplib::DataSink& sink) {
                constexpr size_t kChunkMax = 32768;
                size_t to_read = std::min(length, kChunkMax);
                std::vector<char> buf(to_read);
                stream_state->read(buf.data(), static_cast<std::streamsize>(to_read));
                std::streamsize got = stream_state->gcount();
                if (got <= 0) return false;

                size_t n = static_cast<size_t>(got);
                stream_bucket->set_rate_kbps(ctx.bandwidth.per_stream_kbps());
                stream_bucket->consume(n);
                ctx.bandwidth.throttle_global(n);

                return sink.write(buf.data(), n);
            });
    });

    // SPA static file handler (must be registered after API/upload/download routes)
    svr.Get(R"(/(.*))", [&](const httplib::Request& req, httplib::Response& res) {
        std::string req_path = req.path;
        if (req_path.rfind("/api/", 0) == 0 || req_path == "/api" ||
            req_path.rfind("/uploads/", 0) == 0 || req_path.rfind("/downloads/", 0) == 0) {
            send_error(res, 404, "接口不存在");
            return;
        }

        if (req_path == "/" || req_path.empty()) {
            req_path = "/index.html";
        }

        // Strip leading '/'
        std::string rel_str = req_path.front() == '/' ? req_path.substr(1) : req_path;
        auto candidate = ctx.config.resolved_web_dir / utf8_path(rel_str);

        if (is_path_within(candidate, ctx.config.resolved_web_dir)) {
            std::string cache = (rel_str.rfind("assets/", 0) == 0)
                ? "public, max-age=31536000, immutable"
                : "no-cache";
            if (detail::serve_file_with_gzip(req, res, candidate, cache)) {
                return;
            }
        }

        // SPA fallback to index.html
        auto index_path = ctx.config.resolved_web_dir / "index.html";
        if (detail::serve_file_with_gzip(req, res, index_path, "no-cache")) {
            return;
        }

        res.status = 404;
        res.set_content("Web frontend not built yet. Place built files in www/.", "text/plain; charset=utf-8");
    });
}

} // namespace blog
