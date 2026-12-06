#include "db.hpp"

#include <algorithm>
#include <cctype>
#include <cstdio>
#include <iostream>
#include <stdexcept>

namespace blog {

namespace {

class Stmt {
public:
    Stmt(sqlite3* db, const char* sql) : db_(db) {
        if (sqlite3_prepare_v2(db_, sql, -1, &stmt_, nullptr) != SQLITE_OK) {
            throw std::runtime_error(std::string("SQLite prepare failed: ") + sqlite3_errmsg(db_));
        }
    }
    ~Stmt() {
        if (stmt_) sqlite3_finalize(stmt_);
    }
    Stmt(const Stmt&) = delete;
    Stmt& operator=(const Stmt&) = delete;

    sqlite3_stmt* get() const { return stmt_; }

    void bind_text(int idx, const std::string& val) {
        sqlite3_bind_text(stmt_, idx, val.c_str(), static_cast<int>(val.size()), SQLITE_TRANSIENT);
    }
    void bind_int64(int idx, int64_t val) {
        sqlite3_bind_int64(stmt_, idx, val);
    }
    void bind_int(int idx, int val) {
        sqlite3_bind_int(stmt_, idx, val);
    }

    int step() { return sqlite3_step(stmt_); }

    std::string col_str(int col) const {
        const unsigned char* txt = sqlite3_column_text(stmt_, col);
        int len = sqlite3_column_bytes(stmt_, col);
        if (!txt || len <= 0) return {};
        return std::string(reinterpret_cast<const char*>(txt), static_cast<size_t>(len));
    }
    int64_t col_int64(int col) const { return sqlite3_column_int64(stmt_, col); }
    int col_int(int col) const { return sqlite3_column_int(stmt_, col); }

private:
    sqlite3* db_ = nullptr;
    sqlite3_stmt* stmt_ = nullptr;
};

nlohmann::json parse_json_array(const std::string& raw) {
    if (raw.empty()) return nlohmann::json::array();
    try {
        auto j = nlohmann::json::parse(raw);
        if (j.is_array()) return j;
    } catch (...) {}
    return nlohmann::json::array();
}

std::string sanitize_slug(std::string_view input) {
    std::string out;
    out.reserve(input.size());
    bool prev_dash = false;
    for (unsigned char ch : input) {
        if (std::isalnum(ch)) {
            out.push_back(static_cast<char>(std::tolower(ch)));
            prev_dash = false;
        } else if (ch >= 0x80) {
            // Preserve UTF-8 multi-byte characters in slug if user enters Chinese
            out.push_back(static_cast<char>(ch));
            prev_dash = false;
        } else if (ch == '-' || ch == '_' || ch == ' ') {
            if (!out.empty() && !prev_dash) {
                out.push_back('-');
                prev_dash = true;
            }
        }
    }
    while (!out.empty() && out.back() == '-') out.pop_back();
    if (out.empty()) {
        out = "item-" + random_hex(4);
    }
    return out;
}

std::string json_str(const nlohmann::json& j, const char* key, const std::string& def = "") {
    if (j.contains(key) && j[key].is_string()) return j[key].get<std::string>();
    return def;
}

int json_int(const nlohmann::json& j, const char* key, int def = 0) {
    if (!j.contains(key)) return def;
    if (j[key].is_number_integer()) return j[key].get<int>();
    if (j[key].is_boolean()) return j[key].get<bool>() ? 1 : 0;
    return def;
}

int64_t json_int64(const nlohmann::json& j, const char* key, int64_t def = 0) {
    if (j.contains(key) && j[key].is_number_integer()) return j[key].get<int64_t>();
    return def;
}

bool json_bool(const nlohmann::json& j, const char* key, bool def = false) {
    if (!j.contains(key)) return def;
    if (j[key].is_boolean()) return j[key].get<bool>();
    if (j[key].is_number_integer()) return j[key].get<int>() != 0;
    return def;
}

std::string json_array_dump(const nlohmann::json& j, const char* key) {
    if (j.contains(key) && j[key].is_array()) return j[key].dump();
    return "[]";
}

nlohmann::json row_to_post(const Stmt& s, bool include_content) {
    nlohmann::json j = {
        {"id", s.col_int64(0)},
        {"slug", s.col_str(1)},
        {"title", s.col_str(2)},
        {"summary", s.col_str(3)},
        {"category", s.col_str(5)},
        {"tags", parse_json_array(s.col_str(6))},
        {"cover_url", s.col_str(7)},
        {"is_pinned", s.col_int(8) != 0},
        {"is_published", s.col_int(9) != 0},
        {"view_count", s.col_int64(10)},
        {"created_at", s.col_str(11)},
        {"updated_at", s.col_str(12)},
        {"published_at", s.col_str(13)},
    };
    if (include_content) {
        j["content"] = s.col_str(4);
    }
    return j;
}

nlohmann::json row_to_software(const Stmt& s) {
    return nlohmann::json{
        {"id", s.col_int64(0)},
        {"slug", s.col_str(1)},
        {"name", s.col_str(2)},
        {"tagline", s.col_str(3)},
        {"description", s.col_str(4)},
        {"icon_url", s.col_str(5)},
        {"cover_url", s.col_str(6)},
        {"platforms", parse_json_array(s.col_str(7))},
        {"license", s.col_str(8)},
        {"repo_url", s.col_str(9)},
        {"is_featured", s.col_int(10) != 0},
        {"is_published", s.col_int(11) != 0},
        {"total_downloads", s.col_int64(12)},
        {"created_at", s.col_str(13)},
        {"updated_at", s.col_str(14)},
    };
}

nlohmann::json row_to_version(const Stmt& s) {
    return nlohmann::json{
        {"id", s.col_int64(0)},
        {"software_id", s.col_int64(1)},
        {"version", s.col_str(2)},
        {"platform", s.col_str(3)},
        {"changelog", s.col_str(4)},
        {"file_path", s.col_str(5)},
        {"file_name", s.col_str(6)},
        {"file_size", s.col_int64(7)},
        {"sha256", s.col_str(8)},
        {"external_links", parse_json_array(s.col_str(9))},
        {"download_count", s.col_int64(10)},
        {"external_hits", s.col_int64(11)},
        {"is_latest", s.col_int(12) != 0},
        {"created_at", s.col_str(13)},
    };
}

} // namespace

Database::Database(const std::filesystem::path& db_path) {
    std::string u8 = path_utf8(db_path);
    int rc = sqlite3_open_v2(u8.c_str(), &db_,
                             SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_FULLMUTEX,
                             nullptr);
    if (rc != SQLITE_OK) {
        std::string err = db_ ? sqlite3_errmsg(db_) : "unknown sqlite error";
        if (db_) {
            sqlite3_close(db_);
            db_ = nullptr;
        }
        throw std::runtime_error("Failed to open SQLite database: " + err);
    }
    sqlite3_busy_timeout(db_, 5000);
    exec_sql("PRAGMA journal_mode=WAL;");
    exec_sql("PRAGMA synchronous=NORMAL;");
    exec_sql("PRAGMA foreign_keys=ON;");
}

Database::~Database() {
    if (db_) {
        sqlite3_close(db_);
        db_ = nullptr;
    }
}

void Database::exec_sql(const char* sql) {
    char* errmsg = nullptr;
    int rc = sqlite3_exec(db_, sql, nullptr, nullptr, &errmsg);
    if (rc != SQLITE_OK) {
        std::string msg = errmsg ? errmsg : "SQLite exec error";
        sqlite3_free(errmsg);
        throw std::runtime_error(msg);
    }
}

void Database::init_and_seed() {
    std::lock_guard<std::recursive_mutex> lock(mu_);

    exec_sql(R"SQL(
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'admin',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS site_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS posts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            summary TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '',
            category TEXT NOT NULL DEFAULT '随笔',
            tags TEXT NOT NULL DEFAULT '[]',
            cover_url TEXT NOT NULL DEFAULT '',
            is_pinned INTEGER NOT NULL DEFAULT 0,
            is_published INTEGER NOT NULL DEFAULT 1,
            view_count INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            published_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS software (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            tagline TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            icon_url TEXT NOT NULL DEFAULT '',
            cover_url TEXT NOT NULL DEFAULT '',
            platforms TEXT NOT NULL DEFAULT '["Windows"]',
            license TEXT NOT NULL DEFAULT 'MIT',
            repo_url TEXT NOT NULL DEFAULT '',
            is_featured INTEGER NOT NULL DEFAULT 0,
            is_published INTEGER NOT NULL DEFAULT 1,
            total_downloads INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS software_versions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            software_id INTEGER NOT NULL,
            version TEXT NOT NULL,
            platform TEXT NOT NULL DEFAULT 'Windows x64',
            changelog TEXT NOT NULL DEFAULT '',
            file_path TEXT NOT NULL DEFAULT '',
            file_name TEXT NOT NULL DEFAULT '',
            file_size INTEGER NOT NULL DEFAULT 0,
            sha256 TEXT NOT NULL DEFAULT '',
            external_links TEXT NOT NULL DEFAULT '[]',
            download_count INTEGER NOT NULL DEFAULT 0,
            external_hits INTEGER NOT NULL DEFAULT 0,
            is_latest INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            FOREIGN KEY (software_id) REFERENCES software(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            target_type TEXT NOT NULL,
            target_id INTEGER NOT NULL DEFAULT 0,
            author_name TEXT NOT NULL,
            author_email TEXT NOT NULL DEFAULT '',
            author_url TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            admin_reply TEXT NOT NULL DEFAULT '',
            ip_address TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            url TEXT NOT NULL DEFAULT '',
            repo_url TEXT NOT NULL DEFAULT '',
            cover_url TEXT NOT NULL DEFAULT '',
            tags TEXT NOT NULL DEFAULT '[]',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS friend_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            url TEXT NOT NULL,
            avatar_url TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_posts_pub_date ON posts(is_published, is_pinned DESC, published_at DESC);
        CREATE INDEX IF NOT EXISTS idx_versions_sw ON software_versions(software_id, is_latest DESC, id DESC);
        CREATE INDEX IF NOT EXISTS idx_comments_target ON comments(target_type, target_id, status, id DESC);
    )SQL");

    seed_initial_data();
}

void Database::seed_initial_data() {
    const std::string now = now_iso_utc();

    // Seed default admin if users table is empty
    {
        Stmt check(db_, "SELECT COUNT(*) FROM users;");
        if (check.step() == SQLITE_ROW && check.col_int64(0) == 0) {
            std::string salt = random_hex(16);
            std::string default_pass = "GlassAdmin2026!";
            std::string hash = pbkdf2_sha256_hex(default_pass, salt);
            Stmt ins(db_, "INSERT INTO users(username, password_hash, salt, role, created_at) VALUES(?, ?, ?, 'admin', ?);");
            ins.bind_text(1, "admin");
            ins.bind_text(2, hash);
            ins.bind_text(3, salt);
            ins.bind_text(4, now);
            ins.step();
            std::cout << "[INIT] Created default admin account -> username: admin | password: "
                      << default_pass << "\n";
        }
    }

    // Default settings (INSERT OR IGNORE so user edits persist)
    const std::pair<const char*, const char*> default_settings[] = {
        {"site_title", "YuQii · Lab"},
        {"site_subtitle", "Windows VT-x 内核驱动 · WebRTC P2P 远控 · C++/Java 全栈工程与开源实践"},
        {"owner_name", "YuQii"},
        {"owner_role", "Systems & Full-Stack Engineer"},
        {"owner_bio", "覆盖 Windows x64 Intel VT-x 虚拟化驱动、WebRTC P2P 音视频远控、C++/Java 服务端、ComfyUI 多模态插件与 Flutter 跨端应用的工程实践者。"},
        {"owner_avatar", ""},
        {"status_text", "Open to Opportunities · 系统底层 / 全栈工程"},
        {"github_url", "https://github.com/YuuQii-2026"},
        {"email", ""},
        {"tech_stack", "C++ / MASM64,Windows 驱动 (WDK/VT-x),Java / Spring Boot,Python,Node.js / TypeScript,Flutter / Kotlin"},
        {"about_markdown",
         "## 关于 YuQii\n\n"
         "技术方向横跨 **Windows 内核虚拟化驱动**、**音视频实时通信**、**高并发低占用服务端** 与 **多模态 AI 工作流工程**。\n\n"
         "### 代表工程经验\n\n"
         "- **Windows x64 虚拟化驱动 (`YY_VT`)**：WDM 驱动 + MASM64 汇编，覆盖 CPUID/MSR 运行时能力门控、89/90 字段 VMCS 状态准备、真实 `VMLAUNCH`/`VMRESUME` 周期（含 CET 保护）、四级 4-KiB 私有 EPT 违例处理与归属核回滚，以及独立 L0 常驻嵌套 VMX 提供方。\n"
         "- **P2P 远程桌面控制 (`PeerDesk`)**：开源于 [YuuQii-2026/PeerDesk](https://github.com/YuuQii-2026/PeerDesk)，基于 WebRTC (ICE/STUN/TURN) 实现 Android 控制 Windows；自研原生 C++17 Winsock2/CNG 单文件信令服务与 Windows C++ 插件（多屏捕获、Win32 `SendInput` 键鼠注入、防回环剪贴板、WASAPI 48kHz IMA-ADPCM 音频环回），Android 端由 Kotlin `AudioTrack` 低延迟播放。\n"
         "- **ComfyUI 多模态导播台 (`ComfyUI-YuQ-Director`)**：开源于 [YuuQii-2026/ComfyUI-YuQ-Director](https://github.com/YuuQii-2026/ComfyUI-YuQ-Director) 及配套节点 [ComfyUI-H3-Motion-Context-YuQ](https://github.com/YuuQii-2026/ComfyUI-H3-Motion-Context-YuQ)，结合 Python + Preact/TypeScript + Node.js 工程化实践，拆分一采审片与高清二采接力，自研 `YuQ H3 Join Match` 统计校正。\n"
         "- **智慧校园报修系统 (`CampusRepair`)**：开源于 [YuuQii-2026/CampusRepair](https://github.com/YuuQii-2026/CampusRepair)，Java 17 + Spring Boot 3.5 + RuoYi + Vue 3 + Flutter + MySQL/Redis 三端闭环，接入 DeepSeek 视觉多图故障初判与关键词降级。\n"
         "- **个人博客与软件分发平台 (`YuQii-Blog`)**：开源于 [YuuQii-2026/YuQii-Blog](https://github.com/YuuQii-2026/YuQii-Blog)，专为 2核 2G 4M Windows 服务器设计的 C++20 + SQLite WAL 单文件后端（工作集内存约 7 MB），支持 HTTP `Range` 断点续传与双层令牌桶限速。\n"},
        {"icp_number", ""},
        {"police_number", ""},
        {"auto_approve_comments", "0"},
        {"global_download_kbps", "380"},
        {"per_stream_kbps", "280"},
    };
    for (const auto& kv : default_settings) {
        Stmt ins(db_, "INSERT OR IGNORE INTO site_settings(key, value) VALUES(?, ?);");
        ins.bind_text(1, kv.first);
        ins.bind_text(2, kv.second);
        ins.step();
    }

    // Seed real project technical articles if empty
    {
        Stmt check(db_, "SELECT COUNT(*) FROM posts;");
        if (check.step() == SQLITE_ROW && check.col_int64(0) == 0) {
            struct SeedPost {
                const char* slug;
                const char* title;
                const char* summary;
                const char* category;
                const char* tags;
                int pinned;
                const char* content;
            };
            const SeedPost posts[] = {
                {
                    "yy-vt-windows-vmx-driver",
                    "YY_VT：Windows x64 Intel VT-x 驱动与 L0 嵌套虚拟化架构复盘",
                    "不依赖易变的 Windows 版本硬编码偏移，基于运行时 CPUID/MSR 能力门控推进七阶段 VT-x 验证与 EPT 私有页表执行，并实现独立常驻 L0 嵌套 VMX 提供方。",
                    "Windows 驱动",
                    R"(["C / C++","MASM64","WDK","Intel VT-x","EPT"])",
                    1,
                    "# YY_VT：Windows x64 Intel VT-x 驱动与嵌套虚拟化实践\n\n"
                    "`YY_VT` 是一套面向 Intel x64 平台的 Windows WDM 虚拟化驱动工程（WDK 10.0.26100 + MSVC 14.44 + MASM64），包含用于渐进式硬件验证的 `vtprobe.sys` 与独立常驻 L0 嵌套虚拟化提供方 `yyvt_resident.sys` / `vtx.sys`。\n\n"
                    "## 核心工程亮点\n\n"
                    "1. **运行时能力探测替代系统版本偏移**：兼容 Windows 10 1507 至 Windows 11 26H2，所有 VMX 控制域按各逻辑核实际的 `IA32_FEATURE_CONTROL`、`IA32_VMX_BASIC`、EPT/VPID 与 CR0/CR4 fixed bits 动态裁剪，不盲写锁定控制位。\n"
                    "2. **七阶段双门控安全演进**：普通构建保持只读探测态，绝不触发 `VMXON`；需要编译开关与注册表双门控才依次开启 `VMXON/VMXOFF`、控制指令、`VMREAD/VMWRITE` 21~22 字段回环、89/90 字段主机/客体状态构造、Phase 6 真实 MASM64 `VMLAUNCH`/`VMRESUME`（含 CET 保护与 120 字节现场保存），以及 Phase 7 四级 4-KiB 私有 EPT 页表执行（验证 Reason 48 写保护违例修复 + Type-1 `INVEPT` 同址重入与 Reason 49 内存类型违例）。\n"
                    "3. **归属核全量回滚与隔离**：每步都在 `KeSetSystemGroupAffinityThread` 绑定的归属核上执行 `VMCLEAR` -> `VMXOFF` -> 恢复 CR4/CET/描述符/MSR -> 释放非分页池内存；公开 IOCTL 严格拒绝函数指针、物理地址或可执行载荷注入，并配有 `HIGH_LEVEL` 可用的无锁环形日志缓冲。\n"
                    "4. **常驻 L0 嵌套虚拟化 (`vtx` / `yyvt_resident`)**：接管运行中的 Windows 为 L1 并为下游驱动模拟标准 VMX 指令，通过 Mirror VMCS 借用硬件校验字段、按需构建恒等映射 EPT（1GB/2MB/4KB）并将 `VMCS12` 合成 `VMCS02` 调度 L2 运行。\n\n"
                    "> 状态说明：7 阶段有界探针已完成 VMware 与宿主机多阶段验收记录；独立常驻 L0->L1->L2 硬件验收与 APICv/热插拔仍标注为后续阶段。\n"
                },
                {
                    "mydesk-webrtc-p2p-remote",
                    "PeerDesk：基于 WebRTC P2P 与 C++ 原生插件的 Android → Windows 远控系统",
                    "打通 Android 控制端到 Windows 被控端的低延迟音视频与控制链路：Flutter 双端、原生 C++17 Winsock2 单文件信令服务、Win32/WASAPI 原生插件与 DataChannel 分片文件传输。",
                    "跨端与音视频",
                    R"(["WebRTC","Flutter","C++ Win32","WASAPI","Kotlin"])",
                    0,
                    "# PeerDesk：P2P 远程桌面控制系统架构\n\n"
                    "`PeerDesk`（[GitHub 开源仓库](https://github.com/YuuQii-2026/PeerDesk)，MIT 协议）实现通过 Android 手机点对点远程观看并操控 Windows 电脑，整体由 **Flutter 双端应用**、**原生 C++17 WebSocket 信令服务** 以及 **Windows C++ / Android Kotlin 原生层** 组成。\n\n"
                    "## 关键技术实现\n\n"
                    "- **P2P 传输与自动发现**：基于 WebRTC (ICE/STUN/TURN) 直连画面与数据通道，内置 UDP `48921` 局域网自动发现与 Windows 本机嵌入式信令模式；同时提供基于 Winsock2 `WSAPoll` + Windows CNG `/MT` 静态编译的零依赖 C++17 独立信令服务端（支持 `server.ini`、`/health` 与 Token 鉴权）。\n"
                    "- **Windows C++ 原生能力插件 (`mydesk_native_plugin.cpp`)**：\n"
                    "  - 多显示器枚举 (`EnumDisplayDevicesW`) 与精准坐标映射；\n"
                    "  - 基于 `SendInput` 的键鼠事件与 Unicode 文本直接注入；\n"
                    "  - 基于 `AddClipboardFormatListener` 的防回环双向剪贴板同步；\n"
                    "  - WASAPI Loopback 系统音频环回采集，实时编码为 **48kHz IMA-ADPCM** 推送至 DataChannel。\n"
                    "- **Android 原生音频播放**：Kotlin 层实现 IMA-ADPCM 解码器与低延迟 `AudioTrack` 播放，配合触控板/直触手势、IME 输入与虚拟快捷键栏。\n"
                    "- **安全与文件传输**：控制会话采用 **HMAC-SHA256 质询-响应** 鉴权与被控端确认弹窗，大文件通过 WebRTC DataChannel 分片校验传输。\n"
                },
                {
                    "comfyui-yuq-director-architecture",
                    "ComfyUI-YuQ-Director：面向短剧制作的多模态导播台与 H3 Latent 接力优化",
                    "开源项目 YuuQii-2026/ComfyUI-YuQ-Director 核心工程笔记：拆分一采审片与高清二采接力、YuQ H3 Join Match 统计校正与自由生图链热挂载。",
                    "AI 工程",
                    R"(["Python","Preact / TS","Node.js","ComfyUI"])",
                    0,
                    "# ComfyUI-YuQ-Director 短剧导播台插件解析\n\n"
                    "`ComfyUI-YuQ-Director`（[GitHub 开源仓库](https://github.com/YuuQii-2026/ComfyUI-YuQ-Director)，Apache-2.0 协议，基于 `ComfyUI_Theodore_Director` 深度演进）是面向 MiniMax H3 短剧制作的网页导播台与工作流套件，配套开源运镜节点 [ComfyUI-H3-Motion-Context-YuQ](https://github.com/YuuQii-2026/ComfyUI-H3-Motion-Context-YuQ)（GPL-3.0）以及分镜提示词 Skill。\n\n"
                    "## 核心设计亮点\n\n"
                    "1. **一采审片与二采高清解耦**：先以轻量规格批量生成视频一采，支持在分镜面板对照剧情审片、单段重生及上游修改后联动重跑下游接力段；确认选片后再按 32 像素对齐与 `second_pass_context/` 独立上下文执行二采超分 / Latent 放大，支持中断后复用有效二采。\n"
                    "2. **H3 多模态接力与自研 Join Match 校正**：自动把素材别名解析为 H3 引用标签并校验数量、帧率（24 FPS / `17n+5` 帧）与时长；配套魔改的 `YuQ H3 Join Match` 提供 `gentle` / `balanced` 模式，在 Float32 分块下采用稳健中位数、5 相位匹配与连续相关性门控做温和的 Latent 均值校正，避免硬切过拟合。\n"
                    "3. **自由画布生图链热挂载**：生图输出节点平时静音，提交时临时读取画布中 **Qwen Image 2.1 Turbo** 等自定义节点连线，只执行该保存分支依赖，保留开发者对模型、LoRA 与采样器的完全控制。\n"
                    "4. **全栈工程与自动化测试**：前端采用 Preact + TypeScript + Vite 构建，后端集成 Python 节点与工作流调度，配有 `vitest` 与 `pytest` 双端自动化测试集。\n"
                },
                {
                    "campus-repair-java-flutter-ai",
                    "智慧校园报修管理系统：Spring Boot 3.5 + Flutter + DeepSeek 视觉工程实践",
                    "构建报修人、维修人员与管理员三端闭环工单系统，接入 DeepSeek 多图故障初判与规则回退，并完成从 Node/SQLite 到 Java/MySQL+Redis 的无感平滑迁移。",
                    "全栈与后端",
                    R"(["Java 17","Spring Boot","Vue 3","Flutter","MySQL / Redis"])",
                    0,
                    "# 智慧校园报修管理系统全栈与迁移实践\n\n"
                    "面向高校宿舍与教学楼场景构建三角色闭环报修平台（[GitHub 开源仓库](https://github.com/YuuQii-2026/CampusRepair)，MIT 协议；含 Flutter 移动端 + RuoYi Vue 3 管理后台 + Spring Boot 3.5.16 正式服务端，并保留早期 Node.js + SQLite 原型实现对照）。\n\n"
                    "## 业务闭环与技术特性\n\n"
                    "- **三端协同与并发抢单**：支持 `open -> assigned -> processing -> done -> reviewed` 全状态流转；工单广场优先展示紧急与临期工单，并发领取冲突返回 `409` 防重复接单，并支持 GPS 现场签到、维修耗材登记、智能派单与绩效考勤统计。\n"
                    "- **AI 视觉故障初判与降级容错**：服务端 `/meta/classify` 将最多 3 张现场图转 Base64 提交给 **DeepSeek 视觉接口**（实测约 1.23 秒返回限定分类、置信度与现场摘要），工单提交自动复用结果；模型超时或不可用时无缝回退至关键词规则。\n"
                    "- **零中断后端架构迁移与验收**：项目从原型期 Node + SQLite 平滑重构为 **Java 17 + Spring Boot 3.5.16 + RuoYi 3.9.2 + MySQL InnoDB + Redis + JWT**，保持移动端零重新构建：\n"
                    "  - 11 类业务实体、273 条生产记录逐字段迁移核对，17 张图片 HTTP 哈希一致；\n"
                    "  - 完成 111 个 HTTP 接口测试、31 项 Flutter 单元/Widget 测试及 12 项管理端浏览器 E2E 验收。\n"
                },
                {
                    "cpp20-2c2g4m-blog-server",
                    "YuQii · Lab：专为 2核2G4M 打造的 C++20 个人博客与软件分发站",
                    "以极低资源开销为目标，用原生 C++20、SQLite WAL、Windows CNG 与 Apple Liquid Glass 网页端/移动端打造个人作品与软件发布站。",
                    "系统工程",
                    R"(["C++20","SQLite WAL","Liquid Glass","React 19","Flutter"])",
                    0,
                    "# YuQii · Lab：7MB 常驻内存的 C++20 博客与软件发布平台\n\n"
                    "为了在一台 **2核 2G 内存、4Mbps 带宽**的 Windows 云服务器上长期稳定托管个人技术博客与自研软件安装包，本项目（[GitHub 开源仓库](https://github.com/YuuQii-2026/YuQii-Blog)，MIT 协议）放弃了重型运行时与外部数据库，采用原生 C++20 直接构建服务端。\n\n"
                    "## 核心技术设计\n\n"
                    "1. **极致轻量的原生后端**：MSVC 静态运行时编译为单个 `blog-server.exe`（约 2.1 MB），内置 SQLite3 WAL 数据库，实测工作集内存仅约 **7 MB**。\n"
                    "2. **流式上传与 Windows CNG 校验**：后台上传二进制包通过 `ContentReader` 流式落盘，同步调用 `BCryptHashData` 计算 SHA-256，内存恒定 O(1)；登录密码与会话分别采用 PBKDF2-HMAC-SHA256 与 SHA-256 哈希保护。\n"
                    "3. **4M 带宽保护**：针对 4Mbps（约 500 KB/s）小带宽环境，实现 HTTP `Range` `206 Partial Content` 断点续传、全局 + 单连接双层令牌桶限速，以及前端 `.gz` 静态资源预压缩。\n"
                    "4. **Apple Liquid Glass 双端体验**：网页端采用经典冰川蓝 Apple Bento 便当格设计，配套 Flutter 原生 Android 客户端支持下载进度展示与本地 SHA-256 自动验真。\n"
                }
            };
            for (const auto& p : posts) {
                Stmt ins(db_, R"SQL(
                    INSERT INTO posts(slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at)
                    VALUES(?, ?, ?, ?, ?, ?, '', ?, 1, 18, ?, ?, ?);
                )SQL");
                ins.bind_text(1, p.slug);
                ins.bind_text(2, p.title);
                ins.bind_text(3, p.summary);
                ins.bind_text(4, p.content);
                ins.bind_text(5, p.category);
                ins.bind_text(6, p.tags);
                ins.bind_int(7, p.pinned);
                ins.bind_text(8, now);
                ins.bind_text(9, now);
                ins.bind_text(10, now);
                ins.step();
            }
        }
    }

    // Seed real software entries if empty
    {
        Stmt check(db_, "SELECT COUNT(*) FROM software;");
        if (check.step() == SQLITE_ROW && check.col_int64(0) == 0) {
            Stmt ins_sw(db_, R"SQL(
                INSERT INTO software(slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, is_featured, is_published, total_downloads, created_at, updated_at)
                VALUES(?, ?, ?, ?, '', '', ?, ?, ?, 1, 1, 0, ?, ?);
            )SQL");
            ins_sw.bind_text(1, "mydesk-remote");
            ins_sw.bind_text(2, "PeerDesk P2P 远程桌面控制");
            ins_sw.bind_text(3, "WebRTC P2P 低延迟 Android → Windows 远控，含 C++17 信令、WASAPI 音频环回、多屏切换与分片文件传输");
            ins_sw.bind_text(4, "## 功能特性\n\n- **WebRTC 点对点传输**：支持局域网 UDP 48921 自动发现、本机内置信令与自研 C++17 Winsock2 单文件信令服务\n- **Windows C++ 原生控制**：多显示器切换、`SendInput` 键鼠/Unicode 注入、防回环剪贴板、WASAPI 48kHz IMA-ADPCM 系统音频同步\n- **安全传输**：HMAC-SHA256 质询鉴权 + DataChannel 分片文件传输\n- **开源仓库**：[YuuQii-2026/PeerDesk](https://github.com/YuuQii-2026/PeerDesk)\n\n> 可在 `/admin` 直接上传编译好的 Windows 被控端与 Android 控制端安装包。");
            ins_sw.bind_text(5, R"(["Windows","Android","Flutter","C++"])");
            ins_sw.bind_text(6, "MIT");
            ins_sw.bind_text(7, "https://github.com/YuuQii-2026/PeerDesk");
            ins_sw.bind_text(8, now);
            ins_sw.bind_text(9, now);
            ins_sw.step();
            int64_t sw1_id = sqlite3_last_insert_rowid(db_);

            Stmt ins_v1(db_, R"SQL(
                INSERT INTO software_versions(software_id, version, platform, changelog, file_path, file_name, file_size, sha256, external_links, download_count, external_hits, is_latest, created_at)
                VALUES(?, 'v1.0.0', 'Windows + Android', ?, '', '', 0, '', ?, 0, 0, 1, ?);
            )SQL");
            ins_v1.bind_int64(1, sw1_id);
            ins_v1.bind_text(2, "- 实现 WebRTC 画面/音频同步、多屏切换、HMAC-SHA256 鉴权、C++17 单文件信令与分片传文件\n- 欢迎在后台上传构建好的安装包提供下载");
            ins_v1.bind_text(3, R"([{"label":"GitHub 开源仓库","url":"https://github.com/YuuQii-2026/PeerDesk","code":""}])");
            ins_v1.bind_text(4, now);
            ins_v1.step();

            Stmt ins_sw2(db_, R"SQL(
                INSERT INTO software(slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, is_featured, is_published, total_downloads, created_at, updated_at)
                VALUES(?, ?, ?, ?, '', '', ?, ?, ?, 1, 1, 0, ?, ?);
            )SQL");
            ins_sw2.bind_text(1, "comfyui-yuq-director");
            ins_sw2.bind_text(2, "ComfyUI-YuQ-Director 短剧导播台");
            ins_sw2.bind_text(3, "面向 MiniMax H3 短剧制作的 ComfyUI 开源导播台插件，支持连续长镜头 Latent 接力与自由生图链");
            ins_sw2.bind_text(4, "## 插件亮点\n\n- **分镜驱动制作**：统一管理系列素材别名、分镜计划与逐段审片选片\n- **连续镜头 Latent 接力**：拆分一采审片与二采高清超分，支持断点复用有效二采状态\n- **自由修改生图工作流**：画布保留 Qwen Image 2.1 Turbo 自由生图链，网页只热改输入并按需触发保存分支\n- **开源仓库**：[YuuQii-2026/ComfyUI-YuQ-Director](https://github.com/YuuQii-2026/ComfyUI-YuQ-Director)");
            ins_sw2.bind_text(5, R"(["Python","Windows","ComfyUI"])");
            ins_sw2.bind_text(6, "Apache-2.0");
            ins_sw2.bind_text(7, "https://github.com/YuuQii-2026/ComfyUI-YuQ-Director");
            ins_sw2.bind_text(8, now);
            ins_sw2.bind_text(9, now);
            ins_sw2.step();
            int64_t sw2_id = sqlite3_last_insert_rowid(db_);

            Stmt ins_v2(db_, R"SQL(
                INSERT INTO software_versions(software_id, version, platform, changelog, file_path, file_name, file_size, sha256, external_links, download_count, external_hits, is_latest, created_at)
                VALUES(?, 'v0.1.0', 'ComfyUI Custom Node', ?, '', '', 0, '', ?, 0, 0, 1, ?);
            )SQL");
            ins_v2.bind_int64(1, sw2_id);
            ins_v2.bind_text(2, "- 支持连续源二采测试接力（32px 对齐与 `second_pass_context/` 状态隔离）\n- 内置 Qwen Image 2.1 Turbo 画布生图链与 `h3-seg-prompt-design` 分镜 Skill");
            ins_v2.bind_text(3, R"([{"label":"GitHub 开源仓库","url":"https://github.com/YuuQii-2026/ComfyUI-YuQ-Director","code":""}])");
            ins_v2.bind_text(4, now);
            ins_v2.step();

            Stmt ins_sw3(db_, R"SQL(
                INSERT INTO software(slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, is_featured, is_published, total_downloads, created_at, updated_at)
                VALUES(?, ?, ?, ?, '', '', ?, ?, ?, 0, 1, 0, ?, ?);
            )SQL");
            ins_sw3.bind_text(1, "campus-repair-android");
            ins_sw3.bind_text(2, "智慧校园报修客户端 (Flutter + Spring Boot)");
            ins_sw3.bind_text(3, "三角色闭环报修应用，集成 DeepSeek 多图故障识别、GPS 签到、语音输入与统计图表");
            ins_sw3.bind_text(4, "## 客户端能力\n\n- **报修人**：定位与楼栋选择、最多 3 张现场拍照、语音转文字及 DeepSeek AI 故障初步分类\n- **维修人员**：紧急工单优先、409 防冲突抢单、现场签到、维修耗材登记与完工提交\n- **后端支撑**：Java 17 + Spring Boot 3.5.16 + RuoYi + MySQL + Redis（并附早期 Node.js + SQLite 原型对照）\n- **开源仓库**：[YuuQii-2026/CampusRepair](https://github.com/YuuQii-2026/CampusRepair)");
            ins_sw3.bind_text(5, R"(["Android","Flutter","Java"])");
            ins_sw3.bind_text(6, "MIT");
            ins_sw3.bind_text(7, "https://github.com/YuuQii-2026/CampusRepair");
            ins_sw3.bind_text(8, now);
            ins_sw3.bind_text(9, now);
            ins_sw3.step();
            int64_t sw3_id = sqlite3_last_insert_rowid(db_);

            Stmt ins_v3(db_, R"SQL(
                INSERT INTO software_versions(software_id, version, platform, changelog, file_path, file_name, file_size, sha256, external_links, download_count, external_hits, is_latest, created_at)
                VALUES(?, 'v1.0.0', 'Android APK (build 3)', ?, '', '', 0, '4424cacd9c2109241346a0be22fe23ca2ee69beb728835204bead48f9007e5cd', ?, 0, 0, 1, ?);
            )SQL");
            ins_v3.bind_int64(1, sw3_id);
            ins_v3.bind_text(2, "- 完成 Java/MySQL+Redis 服务端无缝迁移与 DeepSeek 视觉分类联调\n- 原始发布包 `campus-repair-release.apk`（54.63 MiB），可在 `/admin` 上传挂载直链");
            ins_v3.bind_text(3, R"([{"label":"GitHub 开源仓库","url":"https://github.com/YuuQii-2026/CampusRepair","code":""}])");
            ins_v3.bind_text(4, now);
            ins_v3.step();
        }
    }

    // Seed 5 real projects
    {
        Stmt check(db_, "SELECT COUNT(*) FROM projects;");
        if (check.step() == SQLITE_ROW && check.col_int64(0) == 0) {
            const char* sql = R"SQL(
                INSERT INTO projects(name, description, url, repo_url, cover_url, tags, sort_order, created_at)
                VALUES(?, ?, ?, ?, '', ?, ?, ?);
            )SQL";
            struct P { const char* n; const char* d; const char* u; const char* r; const char* t; int o; };
            const P list[] = {
                {
                    "YY_VT · Windows x64 Intel VT-x 虚拟化与嵌套驱动",
                    "基于 CPUID/MSR 运行时能力门控（Win10 1507–Win11 26H2），完成 7 阶段渐进验证（真实 MASM VMLAUNCH/VMRESUME、CET 保护、四级私有 EPT Reason 48/49 修复与归属核回滚）及独立 L0 嵌套 VMX 提供方。",
                    "/posts/yy-vt-windows-vmx-driver",
                    "",
                    R"(["C / C++","MASM64","WDK","Intel VT-x / EPT"])",
                    1
                },
                {
                    "PeerDesk · WebRTC P2P 远程桌面控制",
                    "Android → Windows 低延迟远控：自研 C++17 Winsock2 单文件信令服务与 Win32/C++ 原生插件（多屏切换、SendInput 注入、防回环剪贴板、WASAPI 48kHz IMA-ADPCM 音频环回），配合 Kotlin AudioTrack 与 HMAC-SHA256 鉴权。",
                    "/posts/mydesk-webrtc-p2p-remote",
                    "https://github.com/YuuQii-2026/PeerDesk",
                    R"(["Flutter","C++ Win32/WASAPI","Kotlin","WebRTC"])",
                    2
                },
                {
                    "ComfyUI-YuQ-Director · 短剧多模态导播台插件",
                    "面向 MiniMax H3 的开源导播台（Apache-2.0）与配套运镜节点 ComfyUI-H3-Motion-Context-YuQ（GPL-3.0）：一采审片与高清二采解耦、连续镜头 Latent 接力、Qwen 生图链热挂载及分镜 Skill。",
                    "/posts/comfyui-yuq-director-architecture",
                    "https://github.com/YuuQii-2026/ComfyUI-YuQ-Director",
                    R"(["Python","TypeScript / Preact","Node.js","ComfyUI"])",
                    3
                },
                {
                    "CampusRepair · 智慧校园报修管理系统",
                    "三端闭环工单系统：工单广场 409 防冲突抢单、GPS 签到、智能派单与 DeepSeek 多图视觉故障初判；完成从 Node/SQLite 到 Java 17 Spring Boot 3.5 + Vue 3 + MySQL/Redis 平滑迁移，111 项接口与 31 项 Flutter 测试通过。",
                    "/posts/campus-repair-java-flutter-ai",
                    "https://github.com/YuuQii-2026/CampusRepair",
                    R"(["Java 17 / Spring Boot","Vue 3","Flutter","MySQL / Redis"])",
                    4
                },
                {
                    "YuQii-Blog · C++20 极低占用博客与软件分发站",
                    "专为 2H2G4M Windows 服务器构建的单文件 C++20 后端（约 7 MB 内存），集成 SQLite WAL、Windows CNG 流式 SHA-256、HTTP Range 206 断点续传与 4M 双层令牌桶限速，配套 Liquid Glass 网页与 Android 端。",
                    "/posts/cpp20-2c2g4m-blog-server",
                    "https://github.com/YuuQii-2026/YuQii-Blog",
                    R"(["C++20","SQLite WAL","React 19","Flutter"])",
                    5
                },
            };
            for (const auto& item : list) {
                Stmt ins(db_, sql);
                ins.bind_text(1, item.n);
                ins.bind_text(2, item.d);
                ins.bind_text(3, item.u);
                ins.bind_text(4, item.r);
                ins.bind_text(5, item.t);
                ins.bind_int(6, item.o);
                ins.bind_text(7, now);
                ins.step();
            }
        }
    }

    // Seed friend links
    {
        Stmt check(db_, "SELECT COUNT(*) FROM friend_links;");
        if (check.step() == SQLITE_ROW && check.col_int64(0) == 0) {
            const char* sql = R"SQL(
                INSERT INTO friend_links(name, url, avatar_url, description, sort_order, created_at)
                VALUES(?, ?, '', ?, ?, ?);
            )SQL";
            struct L { const char* n; const char* u; const char* d; int o; };
            const L list[] = {
                {"YuQii GitHub", "https://github.com/YuuQii-2026", "查看全部开源仓库、代码提交记录与 Releases", 1},
                {"PeerDesk (P2P 远控)", "https://github.com/YuuQii-2026/PeerDesk", "WebRTC P2P Android → Windows 远程桌面控制系统", 2},
                {"ComfyUI-YuQ-Director", "https://github.com/YuuQii-2026/ComfyUI-YuQ-Director", "面向 MiniMax H3 短剧制作的开源 ComfyUI 导播台插件", 3},
                {"ComfyUI-H3-Motion-Context-YuQ", "https://github.com/YuuQii-2026/ComfyUI-H3-Motion-Context-YuQ", "MiniMax H3 连续镜头 Latent 接力与 YuQ Join Match 节点", 4},
                {"RSS 订阅源", "/rss.xml", "订阅本站最新工程复盘文章与软件发布记录", 5},
            };
            for (const auto& item : list) {
                Stmt ins(db_, sql);
                ins.bind_text(1, item.n);
                ins.bind_text(2, item.u);
                ins.bind_text(3, item.d);
                ins.bind_int(4, item.o);
                ins.bind_text(5, now);
                ins.step();
            }
        }
    }

    // Seed guestbook messages
    {
        Stmt check(db_, "SELECT COUNT(*) FROM comments;");
        if (check.step() == SQLITE_ROW && check.col_int64(0) == 0) {
            Stmt ins(db_, R"SQL(
                INSERT INTO comments(target_type, target_id, author_name, author_email, author_url, content, status, admin_reply, ip_address, created_at)
                VALUES('guestbook', 0, 'YuQii', '', 'https://github.com/YuuQii-2026', '欢迎来到我的个人技术站点！站内已整理我在 Windows VT-x 驱动、WebRTC P2P 远控、ComfyUI 导播台、Java 全栈报修与 C++20 服务端方面的工程复盘。', 'approved', '欢迎交流技术细节、软件反馈或沟通工程岗位机会。', '127.0.0.1', ?);
            )SQL");
            ins.bind_text(1, now);
            ins.step();
        }
    }
}

std::string Database::ensure_unique_slug(const std::string& table, const std::string& base_slug, int64_t exclude_id) {
    std::string slug = sanitize_slug(base_slug);
    std::string candidate = slug;
    int suffix = 2;
    while (true) {
        std::string sql = "SELECT id FROM " + table + " WHERE slug = ? AND id != ? LIMIT 1;";
        Stmt s(db_, sql.c_str());
        s.bind_text(1, candidate);
        s.bind_int64(2, exclude_id);
        if (s.step() != SQLITE_ROW) {
            return candidate;
        }
        candidate = slug + "-" + std::to_string(suffix++);
    }
}

nlohmann::json Database::get_all_settings() {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    nlohmann::json obj = nlohmann::json::object();
    Stmt s(db_, "SELECT key, value FROM site_settings;");
    while (s.step() == SQLITE_ROW) {
        obj[s.col_str(0)] = s.col_str(1);
    }
    return obj;
}

std::string Database::get_setting(const std::string& key, const std::string& fallback) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, "SELECT value FROM site_settings WHERE key = ? LIMIT 1;");
    s.bind_text(1, key);
    if (s.step() == SQLITE_ROW) return s.col_str(0);
    return fallback;
}

void Database::set_settings(const nlohmann::json& patch) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    if (!patch.is_object()) return;
    exec_sql("BEGIN IMMEDIATE;");
    try {
        for (auto it = patch.begin(); it != patch.end(); ++it) {
            std::string val;
            if (it.value().is_string()) val = it.value().get<std::string>();
            else if (it.value().is_boolean()) val = it.value().get<bool>() ? "1" : "0";
            else if (it.value().is_number_integer()) val = std::to_string(it.value().get<int64_t>());
            else if (it.value().is_number_float()) val = std::to_string(it.value().get<double>());
            else continue;

            Stmt up(db_, "INSERT INTO site_settings(key, value) VALUES(?, ?) "
                         "ON CONFLICT(key) DO UPDATE SET value = excluded.value;");
            up.bind_text(1, it.key());
            up.bind_text(2, val);
            up.step();
        }
        exec_sql("COMMIT;");
    } catch (...) {
        exec_sql("ROLLBACK;");
        throw;
    }
}

nlohmann::json Database::get_site_payload() {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    auto settings = get_all_settings();

    int64_t posts_count = 0, sw_count = 0, dl_count = 0, comments_count = 0, projects_count = 0;
    {
        Stmt s(db_, "SELECT COUNT(*) FROM posts WHERE is_published = 1;");
        if (s.step() == SQLITE_ROW) posts_count = s.col_int64(0);
    }
    {
        Stmt s(db_, "SELECT COUNT(*), COALESCE(SUM(total_downloads), 0) FROM software WHERE is_published = 1;");
        if (s.step() == SQLITE_ROW) {
            sw_count = s.col_int64(0);
            dl_count = s.col_int64(1);
        }
    }
    {
        Stmt s(db_, "SELECT COUNT(*) FROM comments WHERE status = 'approved';");
        if (s.step() == SQLITE_ROW) comments_count = s.col_int64(0);
    }
    {
        Stmt s(db_, "SELECT COUNT(*) FROM projects;");
        if (s.step() == SQLITE_ROW) projects_count = s.col_int64(0);
    }

    return {
        {"site", settings},
        {"stats", {
            {"posts", posts_count},
            {"software", sw_count},
            {"total_downloads", dl_count},
            {"comments", comments_count},
            {"projects", projects_count}
        }}
    };
}

std::optional<nlohmann::json> Database::login_admin(const std::string& username, const std::string& password) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, "SELECT id, username, password_hash, salt, role FROM users WHERE username = ? LIMIT 1;");
    s.bind_text(1, username);
    if (s.step() != SQLITE_ROW) return std::nullopt;

    int64_t uid = s.col_int64(0);
    std::string uname = s.col_str(1);
    std::string stored_hash = s.col_str(2);
    std::string salt = s.col_str(3);
    std::string role = s.col_str(4);

    std::string computed = pbkdf2_sha256_hex(password, salt);
    if (!constant_time_equals(computed, stored_hash)) {
        return std::nullopt;
    }

    // Purge expired sessions and create a fresh 7-day token
    const std::string now = now_iso_utc();
    {
        Stmt purge(db_, "DELETE FROM admin_sessions WHERE expires_at < ?;");
        purge.bind_text(1, now);
        purge.step();
    }

    auto exp_tp = std::chrono::system_clock::now() + std::chrono::hours(24 * 7);
    std::time_t exp_t = std::chrono::system_clock::to_time_t(exp_tp);
    std::tm tm_utc{};
    gmtime_s(&tm_utc, &exp_t);
    char exp_buf[32]{};
    std::strftime(exp_buf, sizeof(exp_buf), "%Y-%m-%dT%H:%M:%SZ", &tm_utc);

    std::string token = random_hex(32);
    std::string token_hash = sha256_hex(token);
    Stmt ins(db_, "INSERT INTO admin_sessions(token, user_id, expires_at, created_at) VALUES(?, ?, ?, ?);");
    ins.bind_text(1, token_hash);
    ins.bind_int64(2, uid);
    ins.bind_text(3, exp_buf);
    ins.bind_text(4, now);
    ins.step();

    return nlohmann::json{
        {"token", token},
        {"expires_at", exp_buf},
        {"user", {{"id", uid}, {"username", uname}, {"role", role}}}
    };
}

std::optional<nlohmann::json> Database::verify_session(const std::string& token) {
    if (token.empty()) return std::nullopt;
    std::lock_guard<std::recursive_mutex> lock(mu_);
    const std::string now = now_iso_utc();
    const std::string token_hash = sha256_hex(token);
    Stmt s(db_, R"SQL(
        SELECT u.id, u.username, u.role, a.expires_at
        FROM admin_sessions a
        JOIN users u ON u.id = a.user_id
        WHERE a.token = ? AND a.expires_at >= ?
        LIMIT 1;
    )SQL");
    s.bind_text(1, token_hash);
    s.bind_text(2, now);
    if (s.step() != SQLITE_ROW) return std::nullopt;
    return nlohmann::json{
        {"id", s.col_int64(0)},
        {"username", s.col_str(1)},
        {"role", s.col_str(2)},
        {"expires_at", s.col_str(3)}
    };
}

void Database::logout_session(const std::string& token) {
    if (token.empty()) return;
    std::lock_guard<std::recursive_mutex> lock(mu_);
    const std::string token_hash = sha256_hex(token);
    Stmt del(db_, "DELETE FROM admin_sessions WHERE token = ?;");
    del.bind_text(1, token_hash);
    del.step();
}

bool Database::change_admin_credentials(int64_t user_id, const std::string& current_password,
                                        const std::string& new_password, const std::string& new_username) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, "SELECT username, password_hash, salt FROM users WHERE id = ? LIMIT 1;");
    s.bind_int64(1, user_id);
    if (s.step() != SQLITE_ROW) return false;

    std::string cur_uname = s.col_str(0);
    std::string stored_hash = s.col_str(1);
    std::string salt = s.col_str(2);

    if (!constant_time_equals(pbkdf2_sha256_hex(current_password, salt), stored_hash)) {
        return false;
    }

    std::string target_uname = new_username.empty() ? cur_uname : new_username;
    std::string new_salt = random_hex(16);
    std::string new_hash = pbkdf2_sha256_hex(new_password.empty() ? current_password : new_password, new_salt);

    Stmt up(db_, "UPDATE users SET username = ?, password_hash = ?, salt = ? WHERE id = ?;");
    up.bind_text(1, target_uname);
    up.bind_text(2, new_hash);
    up.bind_text(3, new_salt);
    up.bind_int64(4, user_id);
    up.step();
    return true;
}

nlohmann::json Database::list_posts(bool include_unpublished, const std::string& category,
                                    const std::string& tag, const std::string& q,
                                    int page, int page_size) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    page = std::max(1, page);
    page_size = std::clamp(page_size, 1, 100);
    int offset = (page - 1) * page_size;

    std::string where = " WHERE 1=1";
    std::vector<std::string> binds;
    if (!include_unpublished) {
        where += " AND is_published = 1";
    }
    if (!category.empty()) {
        where += " AND category = ?";
        binds.push_back(category);
    }
    if (!tag.empty()) {
        where += " AND tags LIKE ?";
        binds.push_back("%\"" + tag + "\"%");
    }
    if (!q.empty()) {
        where += " AND (title LIKE ? OR summary LIKE ? OR content LIKE ?)";
        std::string pat = "%" + q + "%";
        binds.push_back(pat);
        binds.push_back(pat);
        binds.push_back(pat);
    }

    int64_t total = 0;
    {
        std::string count_sql = "SELECT COUNT(*) FROM posts" + where + ";";
        Stmt cs(db_, count_sql.c_str());
        for (size_t i = 0; i < binds.size(); ++i) cs.bind_text(static_cast<int>(i + 1), binds[i]);
        if (cs.step() == SQLITE_ROW) total = cs.col_int64(0);
    }

    std::string list_sql =
        "SELECT id, slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at "
        "FROM posts" + where + " ORDER BY is_pinned DESC, published_at DESC, id DESC LIMIT ? OFFSET ?;";
    Stmt ls(db_, list_sql.c_str());
    int idx = 1;
    for (const auto& b : binds) ls.bind_text(idx++, b);
    ls.bind_int(idx++, page_size);
    ls.bind_int(idx++, offset);

    nlohmann::json items = nlohmann::json::array();
    while (ls.step() == SQLITE_ROW) {
        items.push_back(row_to_post(ls, include_unpublished));
    }

    // Also return categories summary
    nlohmann::json categories = nlohmann::json::array();
    {
        std::string cat_sql = include_unpublished
            ? "SELECT category, COUNT(*) FROM posts GROUP BY category ORDER BY COUNT(*) DESC;"
            : "SELECT category, COUNT(*) FROM posts WHERE is_published = 1 GROUP BY category ORDER BY COUNT(*) DESC;";
        Stmt cs(db_, cat_sql.c_str());
        while (cs.step() == SQLITE_ROW) {
            categories.push_back({{"name", cs.col_str(0)}, {"count", cs.col_int64(1)}});
        }
    }

    return {
        {"items", items},
        {"total", total},
        {"page", page},
        {"page_size", page_size},
        {"categories", categories}
    };
}

std::optional<nlohmann::json> Database::get_post_by_slug(const std::string& slug, bool include_unpublished,
                                                         bool increment_views) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    std::string sql =
        "SELECT id, slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at "
        "FROM posts WHERE slug = ?";
    if (!include_unpublished) sql += " AND is_published = 1";
    sql += " LIMIT 1;";

    Stmt s(db_, sql.c_str());
    s.bind_text(1, slug);
    if (s.step() != SQLITE_ROW) return std::nullopt;

    auto post = row_to_post(s, true);
    int64_t id = post["id"].get<int64_t>();
    if (increment_views) {
        Stmt up(db_, "UPDATE posts SET view_count = view_count + 1 WHERE id = ?;");
        up.bind_int64(1, id);
        up.step();
        post["view_count"] = post["view_count"].get<int64_t>() + 1;
    }
    return post;
}

std::vector<nlohmann::json> Database::get_recent_posts_for_rss(int limit) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_,
           "SELECT id, slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at "
           "FROM posts WHERE is_published = 1 ORDER BY published_at DESC LIMIT ?;");
    s.bind_int(1, limit);
    std::vector<nlohmann::json> out;
    while (s.step() == SQLITE_ROW) {
        out.push_back(row_to_post(s, false));
    }
    return out;
}

nlohmann::json Database::create_post(const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    const std::string now = now_iso_utc();
    std::string title = json_str(body, "title", "未命名文章");
    std::string raw_slug = json_str(body, "slug");
    if (raw_slug.empty()) raw_slug = title;
    std::string slug = ensure_unique_slug("posts", raw_slug);

    std::string summary = json_str(body, "summary");
    std::string content = json_str(body, "content");
    std::string category = json_str(body, "category", "随笔");
    if (category.empty()) category = "随笔";
    std::string tags = json_array_dump(body, "tags");
    std::string cover_url = json_str(body, "cover_url");
    int pinned = json_bool(body, "is_pinned", false) ? 1 : 0;
    int published = json_bool(body, "is_published", true) ? 1 : 0;
    std::string pub_at = json_str(body, "published_at", now);

    Stmt ins(db_, R"SQL(
        INSERT INTO posts(slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at)
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?);
    )SQL");
    ins.bind_text(1, slug);
    ins.bind_text(2, title);
    ins.bind_text(3, summary);
    ins.bind_text(4, content);
    ins.bind_text(5, category);
    ins.bind_text(6, tags);
    ins.bind_text(7, cover_url);
    ins.bind_int(8, pinned);
    ins.bind_int(9, published);
    ins.bind_text(10, now);
    ins.bind_text(11, now);
    ins.bind_text(12, pub_at);
    ins.step();

    return *get_post_by_slug(slug, true, false);
}

std::optional<nlohmann::json> Database::update_post(int64_t id, const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt find(db_,
              "SELECT id, slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at "
              "FROM posts WHERE id = ? LIMIT 1;");
    find.bind_int64(1, id);
    if (find.step() != SQLITE_ROW) return std::nullopt;
    auto cur = row_to_post(find, true);

    std::string title = body.contains("title") ? json_str(body, "title", cur["title"]) : cur["title"].get<std::string>();
    std::string slug = cur["slug"].get<std::string>();
    if (body.contains("slug") && body["slug"].is_string() && !body["slug"].get<std::string>().empty()) {
        slug = ensure_unique_slug("posts", body["slug"].get<std::string>(), id);
    }
    std::string summary = body.contains("summary") ? json_str(body, "summary") : cur["summary"].get<std::string>();
    std::string content = body.contains("content") ? json_str(body, "content") : cur["content"].get<std::string>();
    std::string category = body.contains("category") ? json_str(body, "category", "随笔") : cur["category"].get<std::string>();
    std::string tags = body.contains("tags") ? json_array_dump(body, "tags") : cur["tags"].dump();
    std::string cover_url = body.contains("cover_url") ? json_str(body, "cover_url") : cur["cover_url"].get<std::string>();
    int pinned = body.contains("is_pinned") ? (json_bool(body, "is_pinned") ? 1 : 0) : (cur["is_pinned"].get<bool>() ? 1 : 0);
    int published = body.contains("is_published") ? (json_bool(body, "is_published") ? 1 : 0) : (cur["is_published"].get<bool>() ? 1 : 0);
    std::string now = now_iso_utc();

    Stmt up(db_, R"SQL(
        UPDATE posts
        SET slug = ?, title = ?, summary = ?, content = ?, category = ?, tags = ?, cover_url = ?,
            is_pinned = ?, is_published = ?, updated_at = ?
        WHERE id = ?;
    )SQL");
    up.bind_text(1, slug);
    up.bind_text(2, title);
    up.bind_text(3, summary);
    up.bind_text(4, content);
    up.bind_text(5, category);
    up.bind_text(6, tags);
    up.bind_text(7, cover_url);
    up.bind_int(8, pinned);
    up.bind_int(9, published);
    up.bind_text(10, now);
    up.bind_int64(11, id);
    up.step();

    return get_post_by_slug(slug, true, false);
}

bool Database::delete_post(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt del(db_, "DELETE FROM posts WHERE id = ?;");
    del.bind_int64(1, id);
    del.step();
    return sqlite3_changes(db_) > 0;
}

nlohmann::json Database::read_versions_for_software(int64_t software_id) {
    Stmt vs(db_, R"SQL(
        SELECT id, software_id, version, platform, changelog, file_path, file_name, file_size, sha256,
               external_links, download_count, external_hits, is_latest, created_at
        FROM software_versions
        WHERE software_id = ?
        ORDER BY is_latest DESC, id DESC;
    )SQL");
    vs.bind_int64(1, software_id);
    nlohmann::json arr = nlohmann::json::array();
    while (vs.step() == SQLITE_ROW) {
        arr.push_back(row_to_version(vs));
    }
    return arr;
}

nlohmann::json Database::list_software(bool include_unpublished, const std::string& platform,
                                       const std::string& q, int page, int page_size) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    page = std::max(1, page);
    page_size = std::clamp(page_size, 1, 100);
    int offset = (page - 1) * page_size;

    std::string where = " WHERE 1=1";
    std::vector<std::string> binds;
    if (!include_unpublished) where += " AND is_published = 1";
    if (!platform.empty()) {
        where += " AND platforms LIKE ?";
        binds.push_back("%\"" + platform + "\"%");
    }
    if (!q.empty()) {
        where += " AND (name LIKE ? OR tagline LIKE ? OR description LIKE ?)";
        std::string pat = "%" + q + "%";
        binds.push_back(pat);
        binds.push_back(pat);
        binds.push_back(pat);
    }

    int64_t total = 0;
    {
        std::string csql = "SELECT COUNT(*) FROM software" + where + ";";
        Stmt cs(db_, csql.c_str());
        for (size_t i = 0; i < binds.size(); ++i) cs.bind_text(static_cast<int>(i + 1), binds[i]);
        if (cs.step() == SQLITE_ROW) total = cs.col_int64(0);
    }

    std::string lsql =
        "SELECT id, slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, "
        "is_featured, is_published, total_downloads, created_at, updated_at "
        "FROM software" + where + " ORDER BY is_featured DESC, updated_at DESC, id DESC LIMIT ? OFFSET ?;";
    Stmt ls(db_, lsql.c_str());
    int idx = 1;
    for (const auto& b : binds) ls.bind_text(idx++, b);
    ls.bind_int(idx++, page_size);
    ls.bind_int(idx++, offset);

    nlohmann::json items = nlohmann::json::array();
    while (ls.step() == SQLITE_ROW) {
        auto item = row_to_software(ls);
        auto vers = read_versions_for_software(item["id"].get<int64_t>());
        if (!vers.empty()) {
            item["latest_version"] = vers[0];
        } else {
            item["latest_version"] = nullptr;
        }
        if (include_unpublished) {
            item["versions"] = vers;
        }
        items.push_back(std::move(item));
    }

    return {{"items", items}, {"total", total}, {"page", page}, {"page_size", page_size}};
}

std::optional<nlohmann::json> Database::get_software_by_slug(const std::string& slug, bool include_unpublished) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    std::string sql =
        "SELECT id, slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, "
        "is_featured, is_published, total_downloads, created_at, updated_at "
        "FROM software WHERE slug = ?";
    if (!include_unpublished) sql += " AND is_published = 1";
    sql += " LIMIT 1;";
    Stmt s(db_, sql.c_str());
    s.bind_text(1, slug);
    if (s.step() != SQLITE_ROW) return std::nullopt;
    auto sw = row_to_software(s);
    auto vers = read_versions_for_software(sw["id"].get<int64_t>());
    sw["versions"] = vers;
    sw["latest_version"] = vers.empty() ? nlohmann::json(nullptr) : vers[0];
    return sw;
}

std::optional<nlohmann::json> Database::get_software_by_id(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_,
           "SELECT id, slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, "
           "is_featured, is_published, total_downloads, created_at, updated_at "
           "FROM software WHERE id = ? LIMIT 1;");
    s.bind_int64(1, id);
    if (s.step() != SQLITE_ROW) return std::nullopt;
    auto sw = row_to_software(s);
    auto vers = read_versions_for_software(id);
    sw["versions"] = vers;
    sw["latest_version"] = vers.empty() ? nlohmann::json(nullptr) : vers[0];
    return sw;
}

nlohmann::json Database::create_software(const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    const std::string now = now_iso_utc();
    std::string name = json_str(body, "name", "未命名软件");
    std::string raw_slug = json_str(body, "slug");
    if (raw_slug.empty()) raw_slug = name;
    std::string slug = ensure_unique_slug("software", raw_slug);

    Stmt ins(db_, R"SQL(
        INSERT INTO software(slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, is_featured, is_published, total_downloads, created_at, updated_at)
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?);
    )SQL");
    ins.bind_text(1, slug);
    ins.bind_text(2, name);
    ins.bind_text(3, json_str(body, "tagline"));
    ins.bind_text(4, json_str(body, "description"));
    ins.bind_text(5, json_str(body, "icon_url"));
    ins.bind_text(6, json_str(body, "cover_url"));
    ins.bind_text(7, body.contains("platforms") ? json_array_dump(body, "platforms") : R"(["Windows"])");
    ins.bind_text(8, json_str(body, "license", "MIT"));
    ins.bind_text(9, json_str(body, "repo_url"));
    ins.bind_int(10, json_bool(body, "is_featured", false) ? 1 : 0);
    ins.bind_int(11, json_bool(body, "is_published", true) ? 1 : 0);
    ins.bind_text(12, now);
    ins.bind_text(13, now);
    ins.step();

    return *get_software_by_id(sqlite3_last_insert_rowid(db_));
}

std::optional<nlohmann::json> Database::update_software(int64_t id, const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    auto existing = get_software_by_id(id);
    if (!existing) return std::nullopt;
    const auto& cur = *existing;

    std::string slug = cur["slug"].get<std::string>();
    if (body.contains("slug") && body["slug"].is_string() && !body["slug"].get<std::string>().empty()) {
        slug = ensure_unique_slug("software", body["slug"].get<std::string>(), id);
    }
    std::string name = body.contains("name") ? json_str(body, "name", cur["name"]) : cur["name"].get<std::string>();
    std::string tagline = body.contains("tagline") ? json_str(body, "tagline") : cur["tagline"].get<std::string>();
    std::string description = body.contains("description") ? json_str(body, "description") : cur["description"].get<std::string>();
    std::string icon_url = body.contains("icon_url") ? json_str(body, "icon_url") : cur["icon_url"].get<std::string>();
    std::string cover_url = body.contains("cover_url") ? json_str(body, "cover_url") : cur["cover_url"].get<std::string>();
    std::string platforms = body.contains("platforms") ? json_array_dump(body, "platforms") : cur["platforms"].dump();
    std::string license = body.contains("license") ? json_str(body, "license") : cur["license"].get<std::string>();
    std::string repo_url = body.contains("repo_url") ? json_str(body, "repo_url") : cur["repo_url"].get<std::string>();
    int featured = body.contains("is_featured") ? (json_bool(body, "is_featured") ? 1 : 0) : (cur["is_featured"].get<bool>() ? 1 : 0);
    int published = body.contains("is_published") ? (json_bool(body, "is_published") ? 1 : 0) : (cur["is_published"].get<bool>() ? 1 : 0);

    Stmt up(db_, R"SQL(
        UPDATE software
        SET slug = ?, name = ?, tagline = ?, description = ?, icon_url = ?, cover_url = ?,
            platforms = ?, license = ?, repo_url = ?, is_featured = ?, is_published = ?, updated_at = ?
        WHERE id = ?;
    )SQL");
    up.bind_text(1, slug);
    up.bind_text(2, name);
    up.bind_text(3, tagline);
    up.bind_text(4, description);
    up.bind_text(5, icon_url);
    up.bind_text(6, cover_url);
    up.bind_text(7, platforms);
    up.bind_text(8, license);
    up.bind_text(9, repo_url);
    up.bind_int(10, featured);
    up.bind_int(11, published);
    up.bind_text(12, now_iso_utc());
    up.bind_int64(13, id);
    up.step();

    return get_software_by_id(id);
}

bool Database::delete_software(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt del(db_, "DELETE FROM software WHERE id = ?;");
    del.bind_int64(1, id);
    del.step();
    return sqlite3_changes(db_) > 0;
}

nlohmann::json Database::create_version(int64_t software_id, const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    if (!get_software_by_id(software_id)) {
        throw std::runtime_error("Software not found");
    }

    const std::string now = now_iso_utc();
    bool is_latest = json_bool(body, "is_latest", true);

    exec_sql("BEGIN IMMEDIATE;");
    try {
        if (is_latest) {
            Stmt clr(db_, "UPDATE software_versions SET is_latest = 0 WHERE software_id = ?;");
            clr.bind_int64(1, software_id);
            clr.step();
        }

        Stmt ins(db_, R"SQL(
            INSERT INTO software_versions(software_id, version, platform, changelog, file_path, file_name, file_size, sha256, external_links, download_count, external_hits, is_latest, created_at)
            VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?);
        )SQL");
        ins.bind_int64(1, software_id);
        ins.bind_text(2, json_str(body, "version", "v1.0.0"));
        ins.bind_text(3, json_str(body, "platform", "Windows x64"));
        ins.bind_text(4, json_str(body, "changelog"));
        ins.bind_text(5, json_str(body, "file_path"));
        ins.bind_text(6, json_str(body, "file_name"));
        ins.bind_int64(7, json_int64(body, "file_size", 0));
        ins.bind_text(8, json_str(body, "sha256"));
        ins.bind_text(9, json_array_dump(body, "external_links"));
        ins.bind_int(10, is_latest ? 1 : 0);
        ins.bind_text(11, now);
        ins.step();
        int64_t vid = sqlite3_last_insert_rowid(db_);

        Stmt touch(db_, "UPDATE software SET updated_at = ? WHERE id = ?;");
        touch.bind_text(1, now);
        touch.bind_int64(2, software_id);
        touch.step();

        exec_sql("COMMIT;");

        Stmt sel(db_,
                 "SELECT id, software_id, version, platform, changelog, file_path, file_name, file_size, sha256, "
                 "external_links, download_count, external_hits, is_latest, created_at "
                 "FROM software_versions WHERE id = ?;");
        sel.bind_int64(1, vid);
        if (sel.step() == SQLITE_ROW) return row_to_version(sel);
        return nlohmann::json::object();
    } catch (...) {
        exec_sql("ROLLBACK;");
        throw;
    }
}

std::optional<nlohmann::json> Database::update_version(int64_t id, const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt find(db_,
              "SELECT id, software_id, version, platform, changelog, file_path, file_name, file_size, sha256, "
              "external_links, download_count, external_hits, is_latest, created_at "
              "FROM software_versions WHERE id = ? LIMIT 1;");
    find.bind_int64(1, id);
    if (find.step() != SQLITE_ROW) return std::nullopt;
    auto cur = row_to_version(find);
    int64_t sw_id = cur["software_id"].get<int64_t>();

    bool is_latest = body.contains("is_latest") ? json_bool(body, "is_latest") : cur["is_latest"].get<bool>();

    exec_sql("BEGIN IMMEDIATE;");
    try {
        if (is_latest) {
            Stmt clr(db_, "UPDATE software_versions SET is_latest = 0 WHERE software_id = ?;");
            clr.bind_int64(1, sw_id);
            clr.step();
        }
        Stmt up(db_, R"SQL(
            UPDATE software_versions
            SET version = ?, platform = ?, changelog = ?, file_path = ?, file_name = ?,
                file_size = ?, sha256 = ?, external_links = ?, is_latest = ?
            WHERE id = ?;
        )SQL");
        up.bind_text(1, body.contains("version") ? json_str(body, "version") : cur["version"].get<std::string>());
        up.bind_text(2, body.contains("platform") ? json_str(body, "platform") : cur["platform"].get<std::string>());
        up.bind_text(3, body.contains("changelog") ? json_str(body, "changelog") : cur["changelog"].get<std::string>());
        up.bind_text(4, body.contains("file_path") ? json_str(body, "file_path") : cur["file_path"].get<std::string>());
        up.bind_text(5, body.contains("file_name") ? json_str(body, "file_name") : cur["file_name"].get<std::string>());
        up.bind_int64(6, body.contains("file_size") ? json_int64(body, "file_size") : cur["file_size"].get<int64_t>());
        up.bind_text(7, body.contains("sha256") ? json_str(body, "sha256") : cur["sha256"].get<std::string>());
        up.bind_text(8, body.contains("external_links") ? json_array_dump(body, "external_links") : cur["external_links"].dump());
        up.bind_int(9, is_latest ? 1 : 0);
        up.bind_int64(10, id);
        up.step();
        exec_sql("COMMIT;");
    } catch (...) {
        exec_sql("ROLLBACK;");
        throw;
    }

    Stmt sel(db_,
             "SELECT id, software_id, version, platform, changelog, file_path, file_name, file_size, sha256, "
             "external_links, download_count, external_hits, is_latest, created_at "
             "FROM software_versions WHERE id = ?;");
    sel.bind_int64(1, id);
    if (sel.step() == SQLITE_ROW) return row_to_version(sel);
    return std::nullopt;
}

bool Database::delete_version(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt del(db_, "DELETE FROM software_versions WHERE id = ?;");
    del.bind_int64(1, id);
    del.step();
    return sqlite3_changes(db_) > 0;
}

std::optional<DownloadFileInfo> Database::get_version_download_info(int64_t version_id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, R"SQL(
        SELECT v.id, v.software_id, v.file_path, v.file_name, v.file_size, v.sha256
        FROM software_versions v
        JOIN software s ON s.id = v.software_id
        WHERE v.id = ? AND s.is_published = 1
        LIMIT 1;
    )SQL");
    s.bind_int64(1, version_id);
    if (s.step() != SQLITE_ROW) return std::nullopt;

    DownloadFileInfo info;
    info.version_id = s.col_int64(0);
    info.software_id = s.col_int64(1);
    info.file_path = s.col_str(2);
    info.file_name = s.col_str(3);
    info.file_size = s.col_int64(4);
    info.sha256 = s.col_str(5);
    return info;
}

void Database::increment_version_download(int64_t version_id, int64_t software_id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    exec_sql("BEGIN IMMEDIATE;");
    try {
        Stmt u1(db_, "UPDATE software_versions SET download_count = download_count + 1 WHERE id = ?;");
        u1.bind_int64(1, version_id);
        u1.step();
        Stmt u2(db_, "UPDATE software SET total_downloads = total_downloads + 1 WHERE id = ?;");
        u2.bind_int64(1, software_id);
        u2.step();
        exec_sql("COMMIT;");
    } catch (...) {
        exec_sql("ROLLBACK;");
    }
}

bool Database::increment_external_hit(int64_t version_id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, "SELECT software_id FROM software_versions WHERE id = ? LIMIT 1;");
    s.bind_int64(1, version_id);
    if (s.step() != SQLITE_ROW) return false;
    int64_t sw_id = s.col_int64(0);

    exec_sql("BEGIN IMMEDIATE;");
    try {
        Stmt u1(db_, "UPDATE software_versions SET external_hits = external_hits + 1 WHERE id = ?;");
        u1.bind_int64(1, version_id);
        u1.step();
        Stmt u2(db_, "UPDATE software SET total_downloads = total_downloads + 1 WHERE id = ?;");
        u2.bind_int64(1, sw_id);
        u2.step();
        exec_sql("COMMIT;");
    } catch (...) {
        exec_sql("ROLLBACK;");
    }
    return true;
}

nlohmann::json Database::list_comments_public(const std::string& target_type, int64_t target_id,
                                              int page, int page_size) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    page = std::max(1, page);
    page_size = std::clamp(page_size, 1, 100);
    int offset = (page - 1) * page_size;

    int64_t total = 0;
    {
        Stmt cs(db_, "SELECT COUNT(*) FROM comments WHERE target_type = ? AND target_id = ? AND status = 'approved';");
        cs.bind_text(1, target_type);
        cs.bind_int64(2, target_id);
        if (cs.step() == SQLITE_ROW) total = cs.col_int64(0);
    }

    Stmt ls(db_, R"SQL(
        SELECT id, target_type, target_id, author_name, author_url, content, status, admin_reply, created_at
        FROM comments
        WHERE target_type = ? AND target_id = ? AND status = 'approved'
        ORDER BY id DESC
        LIMIT ? OFFSET ?;
    )SQL");
    ls.bind_text(1, target_type);
    ls.bind_int64(2, target_id);
    ls.bind_int(3, page_size);
    ls.bind_int(4, offset);

    nlohmann::json items = nlohmann::json::array();
    while (ls.step() == SQLITE_ROW) {
        items.push_back({
            {"id", ls.col_int64(0)},
            {"target_type", ls.col_str(1)},
            {"target_id", ls.col_int64(2)},
            {"author_name", ls.col_str(3)},
            {"author_url", ls.col_str(4)},
            {"content", ls.col_str(5)},
            {"status", ls.col_str(6)},
            {"admin_reply", ls.col_str(7)},
            {"created_at", ls.col_str(8)},
        });
    }
    return {{"items", items}, {"total", total}, {"page", page}, {"page_size", page_size}};
}

nlohmann::json Database::create_comment(const nlohmann::json& body, const std::string& ip) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    bool auto_approve = get_setting("auto_approve_comments", "0") == "1";
    std::string status = auto_approve ? "approved" : "pending";
    std::string target_type = json_str(body, "target_type", "guestbook");
    if (target_type != "post" && target_type != "software" && target_type != "guestbook") {
        target_type = "guestbook";
    }
    int64_t target_id = json_int64(body, "target_id", 0);
    std::string author_name = json_str(body, "author_name");
    std::string author_email = json_str(body, "author_email");
    std::string author_url = json_str(body, "author_url");
    std::string content = json_str(body, "content");
    std::string now = now_iso_utc();

    Stmt ins(db_, R"SQL(
        INSERT INTO comments(target_type, target_id, author_name, author_email, author_url, content, status, admin_reply, ip_address, created_at)
        VALUES(?, ?, ?, ?, ?, ?, ?, '', ?, ?);
    )SQL");
    ins.bind_text(1, target_type);
    ins.bind_int64(2, target_id);
    ins.bind_text(3, author_name);
    ins.bind_text(4, author_email);
    ins.bind_text(5, author_url);
    ins.bind_text(6, content);
    ins.bind_text(7, status);
    ins.bind_text(8, ip);
    ins.bind_text(9, now);
    ins.step();

    return {
        {"id", sqlite3_last_insert_rowid(db_)},
        {"target_type", target_type},
        {"target_id", target_id},
        {"author_name", author_name},
        {"author_url", author_url},
        {"content", content},
        {"status", status},
        {"admin_reply", ""},
        {"created_at", now}
    };
}

nlohmann::json Database::list_comments_admin(const std::string& status, const std::string& target_type,
                                             int page, int page_size) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    page = std::max(1, page);
    page_size = std::clamp(page_size, 1, 100);
    int offset = (page - 1) * page_size;

    std::string where = " WHERE 1=1";
    std::vector<std::string> binds;
    if (!status.empty() && status != "all") {
        where += " AND status = ?";
        binds.push_back(status);
    }
    if (!target_type.empty() && target_type != "all") {
        where += " AND target_type = ?";
        binds.push_back(target_type);
    }

    int64_t total = 0;
    {
        std::string csql = "SELECT COUNT(*) FROM comments" + where + ";";
        Stmt cs(db_, csql.c_str());
        for (size_t i = 0; i < binds.size(); ++i) cs.bind_text(static_cast<int>(i + 1), binds[i]);
        if (cs.step() == SQLITE_ROW) total = cs.col_int64(0);
    }

    std::string lsql =
        "SELECT id, target_type, target_id, author_name, author_email, author_url, content, status, admin_reply, ip_address, created_at "
        "FROM comments" + where + " ORDER BY id DESC LIMIT ? OFFSET ?;";
    Stmt ls(db_, lsql.c_str());
    int idx = 1;
    for (const auto& b : binds) ls.bind_text(idx++, b);
    ls.bind_int(idx++, page_size);
    ls.bind_int(idx++, offset);

    nlohmann::json items = nlohmann::json::array();
    while (ls.step() == SQLITE_ROW) {
        items.push_back({
            {"id", ls.col_int64(0)},
            {"target_type", ls.col_str(1)},
            {"target_id", ls.col_int64(2)},
            {"author_name", ls.col_str(3)},
            {"author_email", ls.col_str(4)},
            {"author_url", ls.col_str(5)},
            {"content", ls.col_str(6)},
            {"status", ls.col_str(7)},
            {"admin_reply", ls.col_str(8)},
            {"ip_address", ls.col_str(9)},
            {"created_at", ls.col_str(10)},
        });
    }
    return {{"items", items}, {"total", total}, {"page", page}, {"page_size", page_size}};
}

std::optional<nlohmann::json> Database::update_comment_admin(int64_t id, const std::string& status,
                                                              const std::optional<std::string>& admin_reply) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt f(db_, "SELECT status, admin_reply FROM comments WHERE id = ? LIMIT 1;");
    f.bind_int64(1, id);
    if (f.step() != SQLITE_ROW) return std::nullopt;

    std::string next_status = status.empty() ? f.col_str(0) : status;
    std::string next_reply = admin_reply.has_value() ? *admin_reply : f.col_str(1);

    Stmt up(db_, "UPDATE comments SET status = ?, admin_reply = ? WHERE id = ?;");
    up.bind_text(1, next_status);
    up.bind_text(2, next_reply);
    up.bind_int64(3, id);
    up.step();

    Stmt s(db_,
           "SELECT id, target_type, target_id, author_name, author_email, author_url, content, status, admin_reply, ip_address, created_at "
           "FROM comments WHERE id = ?;");
    s.bind_int64(1, id);
    if (s.step() != SQLITE_ROW) return std::nullopt;
    return nlohmann::json{
        {"id", s.col_int64(0)},
        {"target_type", s.col_str(1)},
        {"target_id", s.col_int64(2)},
        {"author_name", s.col_str(3)},
        {"author_email", s.col_str(4)},
        {"author_url", s.col_str(5)},
        {"content", s.col_str(6)},
        {"status", s.col_str(7)},
        {"admin_reply", s.col_str(8)},
        {"ip_address", s.col_str(9)},
        {"created_at", s.col_str(10)},
    };
}

bool Database::delete_comment(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt del(db_, "DELETE FROM comments WHERE id = ?;");
    del.bind_int64(1, id);
    del.step();
    return sqlite3_changes(db_) > 0;
}

nlohmann::json Database::list_projects() {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, "SELECT id, name, description, url, repo_url, cover_url, tags, sort_order, created_at "
                "FROM projects ORDER BY sort_order ASC, id DESC;");
    nlohmann::json arr = nlohmann::json::array();
    while (s.step() == SQLITE_ROW) {
        arr.push_back({
            {"id", s.col_int64(0)},
            {"name", s.col_str(1)},
            {"description", s.col_str(2)},
            {"url", s.col_str(3)},
            {"repo_url", s.col_str(4)},
            {"cover_url", s.col_str(5)},
            {"tags", parse_json_array(s.col_str(6))},
            {"sort_order", s.col_int(7)},
            {"created_at", s.col_str(8)},
        });
    }
    return arr;
}

nlohmann::json Database::create_project(const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    std::string now = now_iso_utc();
    Stmt ins(db_, "INSERT INTO projects(name, description, url, repo_url, cover_url, tags, sort_order, created_at) "
                  "VALUES(?, ?, ?, ?, ?, ?, ?, ?);");
    ins.bind_text(1, json_str(body, "name", "未命名项目"));
    ins.bind_text(2, json_str(body, "description"));
    ins.bind_text(3, json_str(body, "url"));
    ins.bind_text(4, json_str(body, "repo_url"));
    ins.bind_text(5, json_str(body, "cover_url"));
    ins.bind_text(6, json_array_dump(body, "tags"));
    ins.bind_int(7, json_int(body, "sort_order", 0));
    ins.bind_text(8, now);
    ins.step();
    int64_t id = sqlite3_last_insert_rowid(db_);
    return {
        {"id", id},
        {"name", json_str(body, "name", "未命名项目")},
        {"description", json_str(body, "description")},
        {"url", json_str(body, "url")},
        {"repo_url", json_str(body, "repo_url")},
        {"cover_url", json_str(body, "cover_url")},
        {"tags", parse_json_array(json_array_dump(body, "tags"))},
        {"sort_order", json_int(body, "sort_order", 0)},
        {"created_at", now},
    };
}

std::optional<nlohmann::json> Database::update_project(int64_t id, const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt f(db_, "SELECT name, description, url, repo_url, cover_url, tags, sort_order, created_at FROM projects WHERE id = ? LIMIT 1;");
    f.bind_int64(1, id);
    if (f.step() != SQLITE_ROW) return std::nullopt;

    std::string name = body.contains("name") ? json_str(body, "name") : f.col_str(0);
    std::string desc = body.contains("description") ? json_str(body, "description") : f.col_str(1);
    std::string url = body.contains("url") ? json_str(body, "url") : f.col_str(2);
    std::string repo = body.contains("repo_url") ? json_str(body, "repo_url") : f.col_str(3);
    std::string cover = body.contains("cover_url") ? json_str(body, "cover_url") : f.col_str(4);
    std::string tags = body.contains("tags") ? json_array_dump(body, "tags") : f.col_str(5);
    int sort_order = body.contains("sort_order") ? json_int(body, "sort_order") : f.col_int(6);
    std::string created = f.col_str(7);

    Stmt up(db_, "UPDATE projects SET name = ?, description = ?, url = ?, repo_url = ?, cover_url = ?, tags = ?, sort_order = ? WHERE id = ?;");
    up.bind_text(1, name);
    up.bind_text(2, desc);
    up.bind_text(3, url);
    up.bind_text(4, repo);
    up.bind_text(5, cover);
    up.bind_text(6, tags);
    up.bind_int(7, sort_order);
    up.bind_int64(8, id);
    up.step();

    return nlohmann::json{
        {"id", id}, {"name", name}, {"description", desc}, {"url", url},
        {"repo_url", repo}, {"cover_url", cover}, {"tags", parse_json_array(tags)},
        {"sort_order", sort_order}, {"created_at", created}
    };
}

bool Database::delete_project(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt del(db_, "DELETE FROM projects WHERE id = ?;");
    del.bind_int64(1, id);
    del.step();
    return sqlite3_changes(db_) > 0;
}

nlohmann::json Database::list_links() {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt s(db_, "SELECT id, name, url, avatar_url, description, sort_order, created_at "
                "FROM friend_links ORDER BY sort_order ASC, id DESC;");
    nlohmann::json arr = nlohmann::json::array();
    while (s.step() == SQLITE_ROW) {
        arr.push_back({
            {"id", s.col_int64(0)},
            {"name", s.col_str(1)},
            {"url", s.col_str(2)},
            {"avatar_url", s.col_str(3)},
            {"description", s.col_str(4)},
            {"sort_order", s.col_int(5)},
            {"created_at", s.col_str(6)},
        });
    }
    return arr;
}

nlohmann::json Database::create_link(const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    std::string now = now_iso_utc();
    Stmt ins(db_, "INSERT INTO friend_links(name, url, avatar_url, description, sort_order, created_at) "
                  "VALUES(?, ?, ?, ?, ?, ?);");
    ins.bind_text(1, json_str(body, "name", "友链"));
    ins.bind_text(2, json_str(body, "url", "https://"));
    ins.bind_text(3, json_str(body, "avatar_url"));
    ins.bind_text(4, json_str(body, "description"));
    ins.bind_int(5, json_int(body, "sort_order", 0));
    ins.bind_text(6, now);
    ins.step();
    return {
        {"id", sqlite3_last_insert_rowid(db_)},
        {"name", json_str(body, "name", "友链")},
        {"url", json_str(body, "url", "https://")},
        {"avatar_url", json_str(body, "avatar_url")},
        {"description", json_str(body, "description")},
        {"sort_order", json_int(body, "sort_order", 0)},
        {"created_at", now},
    };
}

std::optional<nlohmann::json> Database::update_link(int64_t id, const nlohmann::json& body) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt f(db_, "SELECT name, url, avatar_url, description, sort_order, created_at FROM friend_links WHERE id = ? LIMIT 1;");
    f.bind_int64(1, id);
    if (f.step() != SQLITE_ROW) return std::nullopt;

    std::string name = body.contains("name") ? json_str(body, "name") : f.col_str(0);
    std::string url = body.contains("url") ? json_str(body, "url") : f.col_str(1);
    std::string avatar = body.contains("avatar_url") ? json_str(body, "avatar_url") : f.col_str(2);
    std::string desc = body.contains("description") ? json_str(body, "description") : f.col_str(3);
    int sort_order = body.contains("sort_order") ? json_int(body, "sort_order") : f.col_int(4);
    std::string created = f.col_str(5);

    Stmt up(db_, "UPDATE friend_links SET name = ?, url = ?, avatar_url = ?, description = ?, sort_order = ? WHERE id = ?;");
    up.bind_text(1, name);
    up.bind_text(2, url);
    up.bind_text(3, avatar);
    up.bind_text(4, desc);
    up.bind_int(5, sort_order);
    up.bind_int64(6, id);
    up.step();

    return nlohmann::json{
        {"id", id}, {"name", name}, {"url", url}, {"avatar_url", avatar},
        {"description", desc}, {"sort_order", sort_order}, {"created_at", created}
    };
}

bool Database::delete_link(int64_t id) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    Stmt del(db_, "DELETE FROM friend_links WHERE id = ?;");
    del.bind_int64(1, id);
    del.step();
    return sqlite3_changes(db_) > 0;
}

nlohmann::json Database::global_search(const std::string& q) {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    if (q.empty()) {
        return {{"posts", nlohmann::json::array()}, {"software", nlohmann::json::array()}};
    }
    std::string pat = "%" + q + "%";
    nlohmann::json posts = nlohmann::json::array();
    {
        Stmt s(db_,
               "SELECT id, slug, title, summary, content, category, tags, cover_url, is_pinned, is_published, view_count, created_at, updated_at, published_at "
               "FROM posts WHERE is_published = 1 AND (title LIKE ? OR summary LIKE ? OR content LIKE ? OR tags LIKE ?) "
               "ORDER BY published_at DESC LIMIT 20;");
        s.bind_text(1, pat);
        s.bind_text(2, pat);
        s.bind_text(3, pat);
        s.bind_text(4, pat);
        while (s.step() == SQLITE_ROW) posts.push_back(row_to_post(s, false));
    }

    nlohmann::json sw = nlohmann::json::array();
    {
        Stmt s(db_,
               "SELECT id, slug, name, tagline, description, icon_url, cover_url, platforms, license, repo_url, is_featured, is_published, total_downloads, created_at, updated_at "
               "FROM software WHERE is_published = 1 AND (name LIKE ? OR tagline LIKE ? OR description LIKE ?) "
               "ORDER BY total_downloads DESC, id DESC LIMIT 20;");
        s.bind_text(1, pat);
        s.bind_text(2, pat);
        s.bind_text(3, pat);
        while (s.step() == SQLITE_ROW) sw.push_back(row_to_software(s));
    }

    return {{"posts", posts}, {"software", sw}};
}

nlohmann::json Database::get_admin_stats() {
    std::lock_guard<std::recursive_mutex> lock(mu_);
    auto scalar = [&](const char* sql) -> int64_t {
        Stmt s(db_, sql);
        return (s.step() == SQLITE_ROW) ? s.col_int64(0) : 0;
    };
    return {
        {"posts_total", scalar("SELECT COUNT(*) FROM posts;")},
        {"posts_published", scalar("SELECT COUNT(*) FROM posts WHERE is_published = 1;")},
        {"software_total", scalar("SELECT COUNT(*) FROM software;")},
        {"versions_total", scalar("SELECT COUNT(*) FROM software_versions;")},
        {"total_downloads", scalar("SELECT COALESCE(SUM(total_downloads), 0) FROM software;")},
        {"pending_comments", scalar("SELECT COUNT(*) FROM comments WHERE status = 'pending';")},
        {"approved_comments", scalar("SELECT COUNT(*) FROM comments WHERE status = 'approved';")},
        {"projects_total", scalar("SELECT COUNT(*) FROM projects;")},
        {"links_total", scalar("SELECT COUNT(*) FROM friend_links;")}
    };
}

} // namespace blog
