#pragma once

#include <httplib.h>
#include "config.hpp"
#include "crypto.hpp"
#include "db.hpp"
#include "rate_limiter.hpp"

#include <psapi.h>

#include <algorithm>
#include <chrono>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <memory>
#include <optional>
#include <string>

namespace blog {

struct AppContext {
    ServerConfig config;
    Database db;
    BandwidthLimiter bandwidth;
    IpRateLimiter comment_limiter{8, 600};  // 8 comments per 10 min per IP
    IpRateLimiter login_limiter{15, 600};   // 15 login attempts per 10 min per IP
    std::chrono::steady_clock::time_point started_at = std::chrono::steady_clock::now();

    explicit AppContext(const ServerConfig& cfg)
        : config(cfg),
          db(cfg.db_path),
          bandwidth(cfg.global_download_kbps, cfg.per_stream_kbps) {}
};

inline void send_json(httplib::Response& res, int status, const nlohmann::json& body) {
    res.status = status;
    res.set_content(body.dump(), "application/json; charset=utf-8");
}

inline void send_error(httplib::Response& res, int status, const std::string& message) {
    send_json(res, status, {{"error", message}});
}

inline std::string client_ip(const httplib::Request& req) {
    if (req.has_header("X-Forwarded-For")) {
        auto v = req.get_header_value("X-Forwarded-For");
        auto comma = v.find(',');
        return comma == std::string::npos ? v : v.substr(0, comma);
    }
    if (req.has_header("X-Real-IP")) {
        return req.get_header_value("X-Real-IP");
    }
    return req.remote_addr;
}

inline int query_int(const httplib::Request& req, const char* key, int def) {
    if (!req.has_param(key)) return def;
    try {
        return std::stoi(req.get_param_value(key));
    } catch (...) {
        return def;
    }
}

inline int64_t query_int64(const httplib::Request& req, const char* key, int64_t def) {
    if (!req.has_param(key)) return def;
    try {
        return std::stoll(req.get_param_value(key));
    } catch (...) {
        return def;
    }
}

inline std::optional<int64_t> parse_id_param(const std::string& s) {
    if (s.empty()) return std::nullopt;
    for (unsigned char c : s) {
        if (!std::isdigit(c)) return std::nullopt;
    }
    try {
        return std::stoll(s);
    } catch (...) {
        return std::nullopt;
    }
}

inline std::string extract_bearer_token(const httplib::Request& req) {
    if (!req.has_header("Authorization")) return {};
    auto h = req.get_header_value("Authorization");
    const std::string prefix = "Bearer ";
    if (h.size() > prefix.size() && h.compare(0, prefix.size(), prefix) == 0) {
        return h.substr(prefix.size());
    }
    return {};
}

inline std::optional<nlohmann::json> require_user(const httplib::Request& req, httplib::Response& res, Database& db) {
    auto token = extract_bearer_token(req);
    if (token.empty()) {
        send_error(res, 401, "请先登录后再操作");
        return std::nullopt;
    }
    auto user = db.verify_session(token);
    if (!user) {
        send_error(res, 401, "登录已过期或令牌无效，请重新登录");
        return std::nullopt;
    }
    return user;
}

inline std::optional<nlohmann::json> require_admin(const httplib::Request& req, httplib::Response& res, Database& db) {
    auto token = extract_bearer_token(req);
    if (token.empty()) {
        send_error(res, 401, "未提供管理员认证令牌");
        return std::nullopt;
    }
    auto user = db.verify_session(token);
    if (!user) {
        send_error(res, 401, "登录已过期或令牌无效");
        return std::nullopt;
    }
    if (user->value("role", "") != "admin") {
        send_error(res, 403, "需要管理员权限");
        return std::nullopt;
    }
    return user;
}

inline double current_process_memory_mb() {
    PROCESS_MEMORY_COUNTERS_EX pmc{};
    if (GetProcessMemoryInfo(GetCurrentProcess(),
                             reinterpret_cast<PROCESS_MEMORY_COUNTERS*>(&pmc),
                             sizeof(pmc))) {
        return static_cast<double>(pmc.WorkingSetSize) / (1024.0 * 1024.0);
    }
    return 0.0;
}

inline uint64_t directory_size_bytes(const std::filesystem::path& dir) {
    std::error_code ec;
    uint64_t total = 0;
    if (!std::filesystem::exists(dir, ec)) return 0;
    for (const auto& entry : std::filesystem::recursive_directory_iterator(dir, ec)) {
        if (entry.is_regular_file(ec)) {
            total += entry.file_size(ec);
        }
    }
    return total;
}

inline bool is_safe_single_filename(const std::string& name) {
    if (name.empty() || name == "." || name == "..") return false;
    if (name.find('/') != std::string::npos || name.find('\\') != std::string::npos) return false;
    if (name.find("..") != std::string::npos) return false;
    return true;
}

inline bool is_path_within(const std::filesystem::path& candidate, const std::filesystem::path& root) {
    std::error_code ec;
    auto c = std::filesystem::weakly_canonical(candidate, ec);
    if (ec) return false;
    auto r = std::filesystem::weakly_canonical(root, ec);
    if (ec) return false;
    auto cs = c.wstring();
    auto rs = r.wstring();
    if (cs.size() < rs.size()) return false;
    if (_wcsnicmp(cs.c_str(), rs.c_str(), rs.size()) != 0) return false;
    if (cs.size() > rs.size() && cs[rs.size()] != L'\\' && cs[rs.size()] != L'/') return false;
    return true;
}

inline std::string sanitize_filename_keep_ext(std::string_view raw) {
    auto p = utf8_path(raw).filename();
    std::string base = path_utf8(p);
    std::string clean;
    clean.reserve(base.size());
    for (unsigned char c : base) {
        if (std::isalnum(c) || c == '.' || c == '-' || c == '_') {
            clean.push_back(static_cast<char>(c));
        } else if (c >= 0x80) {
            clean.push_back(static_cast<char>(c));
        } else {
            clean.push_back('_');
        }
    }
    while (!clean.empty() && clean.front() == '.') clean.erase(clean.begin());
    if (clean.empty()) clean = "upload.bin";
    if (clean.size() > 96) {
        auto dot = clean.rfind('.');
        std::string ext = (dot != std::string::npos && clean.size() - dot <= 16) ? clean.substr(dot) : "";
        clean = clean.substr(0, 80) + ext;
    }
    return clean;
}

inline std::string mime_type_for_path(const std::filesystem::path& p) {
    std::string ext = path_utf8(p.extension());
    std::transform(ext.begin(), ext.end(), ext.begin(), [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
    if (ext == ".html" || ext == ".htm") return "text/html; charset=utf-8";
    if (ext == ".js" || ext == ".mjs") return "application/javascript; charset=utf-8";
    if (ext == ".css") return "text/css; charset=utf-8";
    if (ext == ".json") return "application/json; charset=utf-8";
    if (ext == ".svg") return "image/svg+xml";
    if (ext == ".png") return "image/png";
    if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
    if (ext == ".webp") return "image/webp";
    if (ext == ".gif") return "image/gif";
    if (ext == ".ico") return "image/x-icon";
    if (ext == ".woff2") return "font/woff2";
    if (ext == ".woff") return "font/woff";
    if (ext == ".xml") return "application/xml; charset=utf-8";
    if (ext == ".txt" || ext == ".md") return "text/plain; charset=utf-8";
    return "application/octet-stream";
}

inline std::string xml_escape(std::string_view s) {
    std::string out;
    out.reserve(s.size() + 16);
    for (char c : s) {
        switch (c) {
            case '&': out += "&amp;"; break;
            case '<': out += "&lt;"; break;
            case '>': out += "&gt;"; break;
            case '"': out += "&quot;"; break;
            case '\'': out += "&apos;"; break;
            default: out.push_back(c); break;
        }
    }
    return out;
}

inline std::string percent_encode_utf8(std::string_view s) {
    static constexpr char kHex[] = "0123456789ABCDEF";
    std::string out;
    out.reserve(s.size() * 2);
    for (unsigned char c : s) {
        if (std::isalnum(c) || c == '-' || c == '_' || c == '.' || c == '~') {
            out.push_back(static_cast<char>(c));
        } else {
            out.push_back('%');
            out.push_back(kHex[(c >> 4) & 0xF]);
            out.push_back(kHex[c & 0xF]);
        }
    }
    return out;
}

} // namespace blog
