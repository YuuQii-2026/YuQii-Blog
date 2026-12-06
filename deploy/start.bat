@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting GlassForge Blog Server...
blog-server.exe --config "%~dp0config.json"
pause
