#include "routes_admin.hpp"
#include "routes_public.hpp"

#include <csignal>
#include <filesystem>
#include <iostream>
#include <string>

namespace {
httplib::Server* g_server = nullptr;

BOOL WINAPI console_ctrl_handler(DWORD ctrl_type) {
    if (ctrl_type == CTRL_C_EVENT || ctrl_type == CTRL_BREAK_EVENT || ctrl_type == CTRL_CLOSE_EVENT) {
        if (g_server) g_server->stop();
        return TRUE;
    }
    return FALSE;
}
} // namespace

int wmain(int argc, wchar_t* argv[]) {
    SetConsoleOutputCP(CP_UTF8);
    SetConsoleCP(CP_UTF8);

    std::filesystem::path exe_dir = blog::executable_dir();
    std::filesystem::path cfg_path = exe_dir / "config.json";
    std::string reset_admin_pw;

    for (int i = 1; i + 1 < argc; ++i) {
        if (std::wstring_view(argv[i]) == L"--config") {
            cfg_path = std::filesystem::path(argv[i + 1]);
            if (cfg_path.is_relative()) {
                cfg_path = std::filesystem::current_path() / cfg_path;
            }
        } else if (std::wstring_view(argv[i]) == L"--reset-admin-password") {
            reset_admin_pw = blog::wide_to_utf8(argv[i + 1]);
        }
    }

    auto base_dir = cfg_path.has_parent_path() ? cfg_path.parent_path() : exe_dir;
    auto cfg = blog::ServerConfig::load(cfg_path, base_dir);

    try {
        blog::AppContext ctx(cfg);
        ctx.db.init_and_seed();

        if (!reset_admin_pw.empty()) {
            if (!ctx.db.reset_admin_password(reset_admin_pw)) {
                std::cerr << "[ERROR] Failed to reset admin password (min length 6)\n";
                return 1;
            }
            std::cout << "[OK] Admin password reset successfully.\n";
            return 0;
        }

        // Sync bandwidth limiter with persisted DB settings if set
        try {
            int g_kbps = std::stoi(ctx.db.get_setting("global_download_kbps", std::to_string(cfg.global_download_kbps)));
            int p_kbps = std::stoi(ctx.db.get_setting("per_stream_kbps", std::to_string(cfg.per_stream_kbps)));
            ctx.bandwidth.update_limits(g_kbps, p_kbps);
        } catch (...) {}

        httplib::Server svr;
        g_server = &svr;
        SetConsoleCtrlHandler(console_ctrl_handler, TRUE);

        svr.set_payload_max_length(static_cast<size_t>(std::max(1, cfg.upload_max_mb)) * 1024ULL * 1024ULL);
        svr.set_read_timeout(600, 0);
        svr.set_write_timeout(600, 0);
        svr.set_keep_alive_max_count(100);

        // Global CORS headers
        svr.set_post_routing_handler([&](const httplib::Request&, httplib::Response& res) {
            res.set_header("Access-Control-Allow-Origin", cfg.cors_origin);
            res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
            res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization, Range");
            res.set_header("Access-Control-Expose-Headers", "Content-Range, Content-Length, X-Checksum-SHA256, Content-Disposition");
        });

        svr.Options(R"(.*)", [&](const httplib::Request&, httplib::Response& res) {
            res.status = 204;
        });

        svr.set_exception_handler([](const httplib::Request&, httplib::Response& res, std::exception_ptr ep) {
            try {
                if (ep) std::rethrow_exception(ep);
            } catch (const std::exception& e) {
                blog::send_error(res, 500, std::string("Internal error: ") + e.what());
                return;
            }
            blog::send_error(res, 500, "Unknown internal error");
        });

        blog::register_admin_routes(svr, ctx);
        blog::register_public_routes(svr, ctx);

        std::cout << "========================================\n"
                  << " GlassForge Blog Server (C++20 / SQLite)\n"
                  << " Listen : http://" << cfg.host << ":" << cfg.port << "\n"
                  << " Data   : " << blog::path_utf8(cfg.resolved_data_dir) << "\n"
                  << " Web    : " << blog::path_utf8(cfg.resolved_web_dir) << "\n"
                  << " Limits : global=" << ctx.db.get_setting("global_download_kbps", std::to_string(cfg.global_download_kbps))
                  << " KB/s, per_stream=" << ctx.bandwidth.per_stream_kbps() << " KB/s\n"
                  << "========================================\n" << std::flush;

        if (!svr.listen(cfg.host, cfg.port)) {
            std::cerr << "[ERROR] Failed to bind " << cfg.host << ":" << cfg.port << "\n";
            return 1;
        }
    } catch (const std::exception& e) {
        std::cerr << "[FATAL] " << e.what() << "\n";
        return 1;
    }

    return 0;
}
