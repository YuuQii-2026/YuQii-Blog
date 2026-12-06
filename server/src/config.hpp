#pragma once

#include <winsock2.h>
#include <windows.h>

#include <nlohmann/json.hpp>

#include <chrono>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <sstream>
#include <string>
#include <string_view>

namespace blog {

inline std::wstring utf8_to_wide(std::string_view s) {
    if (s.empty()) return {};
    int len = MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
    if (len <= 0) return {};
    std::wstring w(static_cast<size_t>(len), L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), w.data(), len);
    return w;
}

inline std::string wide_to_utf8(std::wstring_view w) {
    if (w.empty()) return {};
    int len = WideCharToMultiByte(CP_UTF8, 0, w.data(), static_cast<int>(w.size()), nullptr, 0, nullptr, nullptr);
    if (len <= 0) return {};
    std::string s(static_cast<size_t>(len), '\0');
    WideCharToMultiByte(CP_UTF8, 0, w.data(), static_cast<int>(w.size()), s.data(), len, nullptr, nullptr);
    return s;
}

inline std::filesystem::path utf8_path(std::string_view s) {
    return std::filesystem::path(utf8_to_wide(s));
}

inline std::string path_utf8(const std::filesystem::path& p) {
    return wide_to_utf8(p.wstring());
}

inline std::string now_iso_utc() {
    auto now = std::chrono::system_clock::now();
    std::time_t t = std::chrono::system_clock::to_time_t(now);
    std::tm tm_utc{};
    gmtime_s(&tm_utc, &t);
    std::ostringstream oss;
    oss << std::put_time(&tm_utc, "%Y-%m-%dT%H:%M:%SZ");
    return oss.str();
}

inline std::string now_rfc2822_utc() {
    auto now = std::chrono::system_clock::now();
    std::time_t t = std::chrono::system_clock::to_time_t(now);
    std::tm tm_utc{};
    gmtime_s(&tm_utc, &t);
    static const char* kDays[] = {"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"};
    static const char* kMonths[] = {"Jan", "Feb", "Mar", "Apr", "May", "Jun",
                                    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
    char buf[64];
    std::snprintf(buf, sizeof(buf), "%s, %02d %s %04d %02d:%02d:%02d GMT",
                  kDays[tm_utc.tm_wday % 7], tm_utc.tm_mday,
                  kMonths[tm_utc.tm_mon % 12], tm_utc.tm_year + 1900,
                  tm_utc.tm_hour, tm_utc.tm_min, tm_utc.tm_sec);
    return std::string(buf);
}

inline std::filesystem::path executable_dir() {
    wchar_t buf[MAX_PATH]{};
    DWORD n = GetModuleFileNameW(nullptr, buf, MAX_PATH);
    if (n == 0) return std::filesystem::current_path();
    return std::filesystem::path(std::wstring(buf, n)).parent_path();
}

struct ServerConfig {
    std::string host = "0.0.0.0";
    int port = 8080;
    std::string data_dir = "./data";
    std::string web_dir = "./www";
    int global_download_kbps = 380;
    int per_stream_kbps = 280;
    int upload_max_mb = 500;
    std::string cors_origin = "*";

    std::filesystem::path resolved_data_dir;
    std::filesystem::path resolved_web_dir;
    std::filesystem::path uploads_software_dir;
    std::filesystem::path uploads_media_dir;
    std::filesystem::path db_path;

    static ServerConfig load(const std::filesystem::path& cfg_path, const std::filesystem::path& base_dir) {
        ServerConfig cfg;
        if (std::filesystem::exists(cfg_path)) {
            std::ifstream ifs(cfg_path, std::ios::binary);
            if (ifs) {
                try {
                    std::string raw((std::istreambuf_iterator<char>(ifs)), std::istreambuf_iterator<char>());
                    if (raw.size() >= 3 &&
                        static_cast<unsigned char>(raw[0]) == 0xEF &&
                        static_cast<unsigned char>(raw[1]) == 0xBB &&
                        static_cast<unsigned char>(raw[2]) == 0xBF) {
                        raw.erase(0, 3);
                    }
                    nlohmann::json j = nlohmann::json::parse(raw);
                    if (j.contains("host") && j["host"].is_string()) cfg.host = j["host"];
                    if (j.contains("port") && j["port"].is_number_integer()) cfg.port = j["port"];
                    if (j.contains("data_dir") && j["data_dir"].is_string()) cfg.data_dir = j["data_dir"];
                    if (j.contains("web_dir") && j["web_dir"].is_string()) cfg.web_dir = j["web_dir"];
                    if (j.contains("global_download_kbps") && j["global_download_kbps"].is_number_integer())
                        cfg.global_download_kbps = j["global_download_kbps"];
                    if (j.contains("per_stream_kbps") && j["per_stream_kbps"].is_number_integer())
                        cfg.per_stream_kbps = j["per_stream_kbps"];
                    if (j.contains("upload_max_mb") && j["upload_max_mb"].is_number_integer())
                        cfg.upload_max_mb = j["upload_max_mb"];
                    if (j.contains("cors_origin") && j["cors_origin"].is_string())
                        cfg.cors_origin = j["cors_origin"];
                } catch (...) {
                    // Fallback to defaults if malformed
                }
            }
        }

        auto resolve = [&](const std::string& raw) -> std::filesystem::path {
            auto p = utf8_path(raw);
            if (p.is_relative()) {
                p = base_dir / p;
            }
            std::error_code ec;
            auto canon = std::filesystem::weakly_canonical(p, ec);
            return ec ? p.lexically_normal() : canon;
        };

        cfg.resolved_data_dir = resolve(cfg.data_dir);
        cfg.resolved_web_dir = resolve(cfg.web_dir);
        cfg.uploads_software_dir = cfg.resolved_data_dir / "uploads" / "software";
        cfg.uploads_media_dir = cfg.resolved_data_dir / "uploads" / "media";
        cfg.db_path = cfg.resolved_data_dir / "blog.db";

        std::filesystem::create_directories(cfg.resolved_data_dir);
        std::filesystem::create_directories(cfg.uploads_software_dir);
        std::filesystem::create_directories(cfg.uploads_media_dir);
        return cfg;
    }
};

} // namespace blog
