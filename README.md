# YuQii-Blog — 低占用 C++20 个人博客与软件分发平台

专为 **2核 2G 内存、4Mbps 带宽** Windows 云服务器构建的单文件原生博客与软件发布平台，采用经典冰川蓝 Apple Liquid Glass 视觉风格，包含原生 C++20 后端、React 19 网页前后台以及 Flutter 原生 Android 客户端。

## 核心特性

- **极低内存原生后端 (`server/`)**：C++20 + MSVC `/MT` 静态运行时单文件编译（`blog-server.exe` 约 2.1 MB），内置 SQLite3 WAL + FTS5，实测工作集内存约 **7 MB**，零外部数据库或运行时依赖。
- **4M 小带宽友好分发**：
  - HTTP `Range` `206 Partial Content` 断点续传下载；
  - 全局 + 单连接双层令牌桶限速（默认 `380 KB/s` 全局、`280 KB/s` 单连接，后台实时可调）；
  - O(1) 恒定内存流式二进制上传，落盘同时通过 Windows CNG (`BCryptHashData`) 计算 SHA-256；
  - 前端构建产物 `.gz` 静态预压缩直出，并支持外链镜像（GitHub Releases / 网盘提取码）混合分发。
- **经典冰川蓝 Liquid Glass 网页端 (`web/`)**：React 19 + TypeScript + Vite 6，12 列 Apple Bento 便当格主页、软件发布聚光灯展示台、Markdown + Highlight.js 代码高亮、全文搜索、RSS 订阅与完整 `/admin` 后台管理。
- **Flutter 原生 Android 客户端 (`app/`)**：支持浏览文章与软件、带实时进度与本地 SHA-256 校验的断点续传下载，以及移动端管理员快捷审核与发包。

## 目录结构

- `server/`：C++20 原生服务端源码与第三方头文件/SQLite Amalgamation（`third_party/`）
- `web/`：React 19 + TypeScript 网页前端与后台管理控制台
- `app/`：Flutter Android 客户端
- `deploy/`：Windows 部署脚本（`start.bat`、`install-service.ps1`）、Caddy/Nginx 反向代理示例与部署文档（`DEPLOY.md`）
- `scripts/`：一键构建脚本（`build-server.ps1`、`build-apk.ps1`、`build-all.ps1`）

## 快速构建

> 环境要求：Visual Studio 2022（C++ 桌面开发工具链）、Node.js 20+ & pnpm、Flutter SDK（如需编译 Android APK）。

```powershell
# 1. 编译 C++20 服务端（自动通过 vswhere.exe 定位 VS 2022，也可设 VCVARS64_PATH）
.\scripts\build-server.ps1

# 2. 编译网页前端（自动生成 .gz 预压缩资源）
cd web
pnpm install
pnpm build

# 3. 打包完整 release/ 目录（可选附加 -BuildApk 编译 Android APK）
cd ..
.\scripts\build-all.ps1
```

## 首次部署安全提示

- 空数据库首次启动时会自动初始化默认管理员账号 `admin`（默认初始密码 `GlassAdmin2026!`，详见 `server/src/db.cpp`）。
- **公网部署后请务必第一时间登录 `/admin` 修改管理员用户名与密码**，并通过 Caddy / Nginx 启用 HTTPS 反向代理（配置示例见 `deploy/`）。

## 开源许可

本项目采用 [MIT License](LICENSE) 开源。
