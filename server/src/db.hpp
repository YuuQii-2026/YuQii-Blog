#pragma once

#include "config.hpp"
#include "crypto.hpp"

#include <nlohmann/json.hpp>
#include <sqlite3.h>

#include <filesystem>
#include <mutex>
#include <optional>
#include <string>
#include <vector>

namespace blog {

struct DownloadFileInfo {
    int64_t version_id = 0;
    int64_t software_id = 0;
    std::string file_path;
    std::string file_name;
    int64_t file_size = 0;
    std::string sha256;
};

class Database {
public:
    explicit Database(const std::filesystem::path& db_path);
    ~Database();

    Database(const Database&) = delete;
    Database& operator=(const Database&) = delete;

    void init_and_seed();

    // Settings & Site
    nlohmann::json get_all_settings();
    std::string get_setting(const std::string& key, const std::string& fallback = "");
    void set_settings(const nlohmann::json& patch);
    nlohmann::json get_site_payload();

    // Auth
    std::optional<nlohmann::json> register_user(const std::string& username, const std::string& password,
                                                std::string& error_out);
    std::optional<nlohmann::json> login_admin(const std::string& username, const std::string& password);
    std::optional<nlohmann::json> verify_session(const std::string& token);
    void logout_session(const std::string& token);
    bool change_admin_credentials(int64_t user_id, const std::string& current_password,
                                  const std::string& new_password, const std::string& new_username);
    bool reset_admin_password(const std::string& new_password);

    // Public posts
    nlohmann::json list_posts(bool include_unpublished, const std::string& category,
                              const std::string& tag, const std::string& q,
                              int page, int page_size);
    std::optional<nlohmann::json> get_post_by_slug(const std::string& slug, bool include_unpublished,
                                                   bool increment_views);
    std::vector<nlohmann::json> get_recent_posts_for_rss(int limit = 20);

    // Admin posts
    nlohmann::json create_post(const nlohmann::json& body);
    std::optional<nlohmann::json> update_post(int64_t id, const nlohmann::json& body);
    bool delete_post(int64_t id);

    // Public & Admin software
    nlohmann::json list_software(bool include_unpublished, const std::string& platform,
                                 const std::string& q, int page, int page_size);
    std::optional<nlohmann::json> get_software_by_slug(const std::string& slug, bool include_unpublished);
    std::optional<nlohmann::json> get_software_by_id(int64_t id);
    nlohmann::json create_software(const nlohmann::json& body);
    std::optional<nlohmann::json> update_software(int64_t id, const nlohmann::json& body);
    bool delete_software(int64_t id);

    // Versions & Downloads
    nlohmann::json create_version(int64_t software_id, const nlohmann::json& body);
    std::optional<nlohmann::json> update_version(int64_t id, const nlohmann::json& body);
    bool delete_version(int64_t id);
    std::optional<DownloadFileInfo> get_version_download_info(int64_t version_id);
    void increment_version_download(int64_t version_id, int64_t software_id);
    bool increment_external_hit(int64_t version_id);

    // Comments & Guestbook
    nlohmann::json list_comments_public(const std::string& target_type, int64_t target_id,
                                        int page, int page_size);
    nlohmann::json create_comment(const nlohmann::json& body, const std::string& ip);
    nlohmann::json list_comments_admin(const std::string& status, const std::string& target_type,
                                       int page, int page_size);
    std::optional<nlohmann::json> update_comment_admin(int64_t id, const std::string& status,
                                                       const std::optional<std::string>& admin_reply);
    bool delete_comment(int64_t id);

    // Projects & Friend links
    nlohmann::json list_projects();
    nlohmann::json create_project(const nlohmann::json& body);
    std::optional<nlohmann::json> update_project(int64_t id, const nlohmann::json& body);
    bool delete_project(int64_t id);

    nlohmann::json list_links();
    nlohmann::json create_link(const nlohmann::json& body);
    std::optional<nlohmann::json> update_link(int64_t id, const nlohmann::json& body);
    bool delete_link(int64_t id);

    // Search & Admin stats
    nlohmann::json global_search(const std::string& q);
    nlohmann::json get_admin_stats();

private:
    void exec_sql(const char* sql);
    std::string ensure_unique_slug(const std::string& table, const std::string& base_slug, int64_t exclude_id = 0);
    void seed_initial_data();
    nlohmann::json read_versions_for_software(int64_t software_id);

    sqlite3* db_ = nullptr;
    std::recursive_mutex mu_;
};

} // namespace blog
