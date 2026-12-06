#pragma once

#include "http_helpers.hpp"

#include <chrono>

namespace blog {

inline void register_admin_routes(httplib::Server& svr, AppContext& ctx) {
    // Login
    svr.Post("/api/auth/login", [&](const httplib::Request& req, httplib::Response& res) {
        std::string ip = client_ip(req);
        if (!ctx.login_limiter.allow(ip)) {
            send_error(res, 429, "登录尝试过多，请10分钟后再试");
            return;
        }
        nlohmann::json body;
        try {
            body = nlohmann::json::parse(req.body);
        } catch (...) {
            send_error(res, 400, "JSON 格式无效");
            return;
        }
        std::string username = body.value("username", "");
        std::string password = body.value("password", "");
        if (username.empty() || password.empty()) {
            send_error(res, 400, "请输入用户名和密码");
            return;
        }
        auto session = ctx.db.login_admin(username, password);
        if (!session) {
            send_error(res, 401, "用户名或密码错误");
            return;
        }
        send_json(res, 200, *session);
    });

    // Logout
    svr.Post("/api/auth/logout", [&](const httplib::Request& req, httplib::Response& res) {
        auto token = extract_bearer_token(req);
        ctx.db.logout_session(token);
        send_json(res, 200, {{"ok", true}});
    });

    // Me
    svr.Get("/api/auth/me", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        send_json(res, 200, {{"user", *user}});
    });

    // Change admin password / username
    svr.Put("/api/auth/password", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        nlohmann::json body;
        try {
            body = nlohmann::json::parse(req.body);
        } catch (...) {
            send_error(res, 400, "JSON 格式无效");
            return;
        }
        std::string cur_pw = body.value("current_password", "");
        std::string new_pw = body.value("new_password", "");
        std::string new_un = body.value("new_username", "");
        if (cur_pw.empty() || (new_pw.empty() && new_un.empty())) {
            send_error(res, 400, "请提供当前密码与新密码或新用户名");
            return;
        }
        if (!new_pw.empty() && new_pw.size() < 6) {
            send_error(res, 400, "新密码长度不能少于 6 位");
            return;
        }
        if (!ctx.db.change_admin_credentials((*user)["id"].get<int64_t>(), cur_pw, new_pw, new_un)) {
            send_error(res, 400, "当前密码不正确");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Admin Dashboard Stats
    svr.Get("/api/admin/stats", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto stats = ctx.db.get_admin_stats();
        auto up = std::chrono::duration_cast<std::chrono::seconds>(
                      std::chrono::steady_clock::now() - ctx.started_at)
                      .count();
        stats["uptime_sec"] = up;
        stats["memory_mb"] = std::round(current_process_memory_mb() * 100.0) / 100.0;
        int global_kbps = ctx.config.global_download_kbps;
        try {
            global_kbps = std::stoi(ctx.db.get_setting("global_download_kbps", std::to_string(ctx.config.global_download_kbps)));
        } catch (const std::exception&) {
            global_kbps = ctx.config.global_download_kbps;
        }
        stats["software_storage_bytes"] = directory_size_bytes(ctx.config.uploads_software_dir);
        stats["media_storage_bytes"] = directory_size_bytes(ctx.config.uploads_media_dir);
        stats["global_download_kbps"] = global_kbps;
        stats["limits"] = {
            {"global_download_kbps", global_kbps},
            {"per_stream_kbps", ctx.bandwidth.per_stream_kbps()},
            {"upload_max_mb", ctx.config.upload_max_mb}
        };
        send_json(res, 200, stats);
    });

    // Admin Posts CRUD
    svr.Get("/api/admin/posts", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        std::string q = req.has_param("q") ? req.get_param_value("q") : "";
        int page = query_int(req, "page", 1);
        int page_size = query_int(req, "page_size", 50);
        send_json(res, 200, ctx.db.list_posts(true, "", "", q, page, page_size));
    });

    svr.Post("/api/admin/posts", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        try {
            auto body = nlohmann::json::parse(req.body);
            send_json(res, 201, ctx.db.create_post(body));
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Put(R"(/api/admin/posts/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id) {
            send_error(res, 400, "无效文章 ID");
            return;
        }
        try {
            auto body = nlohmann::json::parse(req.body);
            auto updated = ctx.db.update_post(*id, body);
            if (!updated) {
                send_error(res, 404, "文章不存在");
                return;
            }
            send_json(res, 200, *updated);
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Delete(R"(/api/admin/posts/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id || !ctx.db.delete_post(*id)) {
            send_error(res, 404, "文章不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Admin Software CRUD
    svr.Get("/api/admin/software", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        std::string q = req.has_param("q") ? req.get_param_value("q") : "";
        int page = query_int(req, "page", 1);
        int page_size = query_int(req, "page_size", 50);
        send_json(res, 200, ctx.db.list_software(true, "", q, page, page_size));
    });

    svr.Post("/api/admin/software", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        try {
            auto body = nlohmann::json::parse(req.body);
            send_json(res, 201, ctx.db.create_software(body));
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Put(R"(/api/admin/software/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id) {
            send_error(res, 400, "无效软件 ID");
            return;
        }
        try {
            auto body = nlohmann::json::parse(req.body);
            auto updated = ctx.db.update_software(*id, body);
            if (!updated) {
                send_error(res, 404, "软件不存在");
                return;
            }
            send_json(res, 200, *updated);
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Delete(R"(/api/admin/software/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id || !ctx.db.delete_software(*id)) {
            send_error(res, 404, "软件不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Software Versions CRUD
    svr.Post(R"(/api/admin/software/(\d+)/versions)", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto sw_id = parse_id_param(req.matches[1]);
        if (!sw_id) {
            send_error(res, 400, "无效软件 ID");
            return;
        }
        try {
            auto body = nlohmann::json::parse(req.body);
            send_json(res, 201, ctx.db.create_version(*sw_id, body));
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Put(R"(/api/admin/versions/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto vid = parse_id_param(req.matches[1]);
        if (!vid) {
            send_error(res, 400, "无效版本 ID");
            return;
        }
        try {
            auto body = nlohmann::json::parse(req.body);
            auto updated = ctx.db.update_version(*vid, body);
            if (!updated) {
                send_error(res, 404, "版本不存在");
                return;
            }
            send_json(res, 200, *updated);
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Delete(R"(/api/admin/versions/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto vid = parse_id_param(req.matches[1]);
        if (!vid || !ctx.db.delete_version(*vid)) {
            send_error(res, 404, "版本不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Streaming raw binary upload with live SHA-256 (O(1) memory)
    svr.Post("/api/admin/upload/raw", [&](const httplib::Request& req, httplib::Response& res,
                                          const httplib::ContentReader& content_reader) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;

        std::string kind = req.has_param("kind") ? req.get_param_value("kind") : "software";
        if (kind != "software" && kind != "media") kind = "software";

        std::string orig_name = req.has_param("filename") ? req.get_param_value("filename") : "upload.bin";
        if (orig_name.empty()) orig_name = "upload.bin";
        std::string safe_name = sanitize_filename_keep_ext(orig_name);

        auto ms = std::chrono::duration_cast<std::chrono::milliseconds>(
                      std::chrono::system_clock::now().time_since_epoch())
                      .count();
        std::string stored_name = std::to_string(ms) + "_" + random_hex(4) + "_" + safe_name;

        const auto& base_dir = (kind == "media") ? ctx.config.uploads_media_dir : ctx.config.uploads_software_dir;
        auto dest_path = base_dir / utf8_path(stored_name);

        if (!is_path_within(dest_path, base_dir)) {
            send_error(res, 400, "非法文件名");
            return;
        }

        std::ofstream ofs(dest_path, std::ios::binary);
        if (!ofs) {
            send_error(res, 500, "无法创建上传目标文件");
            return;
        }

        uint64_t max_bytes = static_cast<uint64_t>(std::max(1, ctx.config.upload_max_mb)) * 1024ULL * 1024ULL;
        uint64_t total_bytes = 0;
        bool too_large = false;
        bool write_err = false;
        Sha256Stream hasher;

        bool ok = content_reader([&](const char* data, size_t data_length) {
            if (total_bytes + data_length > max_bytes) {
                too_large = true;
                return false;
            }
            ofs.write(data, static_cast<std::streamsize>(data_length));
            if (!ofs) {
                write_err = true;
                return false;
            }
            hasher.update(data, data_length);
            total_bytes += data_length;
            return true;
        });

        ofs.close();

        if (!ok || too_large || write_err) {
            std::error_code ec;
            std::filesystem::remove(dest_path, ec);
            if (too_large) {
                send_error(res, 413, "文件体积超出服务端 upload_max_mb 上限");
            } else {
                send_error(res, 500, "流式写入上传文件失败");
            }
            return;
        }

        std::string sha256 = hasher.final_hex();
        std::string public_url = (kind == "media") ? ("/uploads/media/" + stored_name) : "";

        send_json(res, 201, {
            {"kind", kind},
            {"file_path", stored_name},
            {"file_name", safe_name},
            {"file_size", total_bytes},
            {"sha256", sha256},
            {"url", public_url}
        });
    });

    // Comments moderation
    svr.Get("/api/admin/comments", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        std::string status = req.has_param("status") ? req.get_param_value("status") : "all";
        std::string target_type = req.has_param("target_type") ? req.get_param_value("target_type") : "all";
        int page = query_int(req, "page", 1);
        int page_size = query_int(req, "page_size", 50);
        send_json(res, 200, ctx.db.list_comments_admin(status, target_type, page, page_size));
    });

    svr.Put(R"(/api/admin/comments/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id) {
            send_error(res, 400, "无效评论 ID");
            return;
        }
        try {
            auto body = nlohmann::json::parse(req.body);
            std::string status = body.value("status", "");
            if (!status.empty() && status != "pending" && status != "approved" && status != "rejected") {
                send_error(res, 400, "无效评论状态");
                return;
            }
            std::optional<std::string> reply;
            if (body.contains("admin_reply") && body["admin_reply"].is_string()) {
                reply = body["admin_reply"].get<std::string>();
            }
            auto updated = ctx.db.update_comment_admin(*id, status, reply);
            if (!updated) {
                send_error(res, 404, "评论不存在");
                return;
            }
            send_json(res, 200, *updated);
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Delete(R"(/api/admin/comments/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id || !ctx.db.delete_comment(*id)) {
            send_error(res, 404, "评论不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Projects CRUD
    svr.Post("/api/admin/projects", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        try {
            send_json(res, 201, ctx.db.create_project(nlohmann::json::parse(req.body)));
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Put(R"(/api/admin/projects/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id) {
            send_error(res, 400, "无效项目 ID");
            return;
        }
        try {
            auto updated = ctx.db.update_project(*id, nlohmann::json::parse(req.body));
            if (!updated) {
                send_error(res, 404, "项目不存在");
                return;
            }
            send_json(res, 200, *updated);
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Delete(R"(/api/admin/projects/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id || !ctx.db.delete_project(*id)) {
            send_error(res, 404, "项目不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Friend Links CRUD
    svr.Post("/api/admin/links", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        try {
            send_json(res, 201, ctx.db.create_link(nlohmann::json::parse(req.body)));
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Put(R"(/api/admin/links/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id) {
            send_error(res, 400, "无效友链 ID");
            return;
        }
        try {
            auto updated = ctx.db.update_link(*id, nlohmann::json::parse(req.body));
            if (!updated) {
                send_error(res, 404, "友链不存在");
                return;
            }
            send_json(res, 200, *updated);
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });

    svr.Delete(R"(/api/admin/links/(\d+))", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        auto id = parse_id_param(req.matches[1]);
        if (!id || !ctx.db.delete_link(*id)) {
            send_error(res, 404, "友链不存在");
            return;
        }
        send_json(res, 200, {{"ok", true}});
    });

    // Settings
    svr.Get("/api/admin/settings", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        send_json(res, 200, {{"settings", ctx.db.get_all_settings()}});
    });

    svr.Put("/api/admin/settings", [&](const httplib::Request& req, httplib::Response& res) {
        auto user = require_admin(req, res, ctx.db);
        if (!user) return;
        try {
            auto body = nlohmann::json::parse(req.body);
            ctx.db.set_settings(body);

            // Apply live bandwidth limits immediately
            int g_kbps = std::stoi(ctx.db.get_setting("global_download_kbps", std::to_string(ctx.config.global_download_kbps)));
            int p_kbps = std::stoi(ctx.db.get_setting("per_stream_kbps", std::to_string(ctx.config.per_stream_kbps)));
            ctx.bandwidth.update_limits(g_kbps, p_kbps);

            send_json(res, 200, {{"settings", ctx.db.get_all_settings()}});
        } catch (const std::exception& e) {
            send_error(res, 400, e.what());
        }
    });
}

} // namespace blog
