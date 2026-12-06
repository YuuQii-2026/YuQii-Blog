$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $PSScriptRoot
$ReleaseDir = Join-Path $RootDir 'release'

Write-Host '=== [1/4] Building C++20 blog-server.exe ==='
& (Join-Path $PSScriptRoot 'build-server.ps1')

Write-Host '=== [2/4] Building React Web frontend ==='
Push-Location (Join-Path $RootDir 'web')
try {
    pnpm build
    if ($LASTEXITCODE -ne 0) { throw "Web build failed" }
} finally {
    Pop-Location
}

Write-Host '=== [3/4] Building Flutter Android Release APK ==='
& (Join-Path $PSScriptRoot 'build-apk.ps1')

Write-Host '=== [4/4] Assembling release\ bundle ==='
if (Test-Path $ReleaseDir) {
    Remove-Item -Recurse -Force $ReleaseDir
}
New-Item -ItemType Directory -Force -Path (Join-Path $ReleaseDir 'www') | Out-Null

Copy-Item (Join-Path $RootDir 'server\build\blog-server.exe') (Join-Path $ReleaseDir 'blog-server.exe')
Copy-Item -Recurse -Force (Join-Path $RootDir 'web\dist\*') (Join-Path $ReleaseDir 'www')
Copy-Item (Join-Path $RootDir 'deploy\config.example.json') (Join-Path $ReleaseDir 'config.json')
Copy-Item (Join-Path $RootDir 'deploy\start.bat') (Join-Path $ReleaseDir 'start.bat')
Copy-Item (Join-Path $RootDir 'deploy\install-service.ps1') (Join-Path $ReleaseDir 'install-service.ps1')
Copy-Item (Join-Path $RootDir 'deploy\Caddyfile.example') (Join-Path $ReleaseDir 'Caddyfile.example')
Copy-Item (Join-Path $RootDir 'deploy\nginx.conf.example') (Join-Path $ReleaseDir 'nginx.conf.example')
Copy-Item (Join-Path $RootDir 'deploy\DEPLOY.md') (Join-Path $ReleaseDir 'DEPLOY.md')

$ApkPath = Join-Path $RootDir 'app\build\app\outputs\flutter-apk\app-release.apk'
if (Test-Path $ApkPath) {
    Copy-Item $ApkPath (Join-Path $ReleaseDir 'glassblog-android.apk')
}

Write-Host "=== Release assembled at $ReleaseDir ==="
Get-ChildItem $ReleaseDir | Select-Object Name,Length | Format-Table -AutoSize
