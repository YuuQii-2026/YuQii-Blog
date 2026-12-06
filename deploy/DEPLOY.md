# GlassForge 个人博客 & 软件发布站 — Windows 2核2G4M 部署指南

## 1. 一键运行（最快方式）

将 `release\` 整个文件夹上传到 Windows 服务器（例如 `C:\GlassForge\`）：

1. 双击 `start.bat`（或命令行运行 `blog-server.exe --config config.json`）。
2. 在 Windows 防火墙和云服务器安全组放行 **TCP 8080** 端口（或在 `config.json` 修改为 `80` 端口）。
3. 浏览器打开 `http://服务器IP:8080`。
4. 进入管理后台 `http://服务器IP:8080/admin`：
   - 默认用户名：`admin`
   - 初始密码：`GlassAdmin2026!`
   - **请登录后第一时间在“站点与限速设置”中修改用户名与密码！**

## 2. 注册为 Windows 开机自启后台任务

以管理员身份打开 PowerShell，进入目录后执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\install-service.ps1
```

如需卸载自启任务：

```powershell
powershell -ExecutionPolicy Bypass -File .\install-service.ps1 -Uninstall
```

## 3. 2核 2G 4M 服务器调优建议

- **内存占用**：C++20 原生服务端常驻内存约 10~25 MB，2G 内存几乎无压力。
- **4M 带宽限速**：4Mbps 理论峰值约 512 KB/s。默认 `global_download_kbps: 380`、`per_stream_kbps: 280` 预留了约 130 KB/s 给博客网页访问，确保有人下载软件时网页依然秒开。可在后台设置页实时调整，无需重启。
- **大软件分流**：大于 50 MB 的安装包建议传到网盘 / GitHub Releases，在后台软件版本页填入外链和提取码；小于 50 MB 的工具可直接上传服务器，支持 HTTP `Range` 断点续传和自动 SHA-256 校验。
- **数据备份**：只需定期备份 `data\blog.db` 和 `data\uploads\` 即可完成全站迁移与备份。

## 4. 安卓 App 使用说明

将 `glassblog-android.apk` 安装到手机：
1. 打开 App -> 底部点 **更多** -> **服务器地址配置**。
2. 填入你的服务端地址（如 `http://你的服务器IP:8080`），点击 **保存并测试连接**。
3. 点击 **站长快捷管理台** 登录即可在手机上审核留言、写文章、选择手机里的安装包直接上传。
