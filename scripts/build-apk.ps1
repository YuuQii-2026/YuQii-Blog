$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $PSScriptRoot
$AppDir = Join-Path $RootDir 'app'
$StageDir = Join-Path $env:TEMP 'glassblog_app_build'
$OutApkDir = Join-Path $AppDir 'build\app\outputs\flutter-apk'

if (Test-Path $StageDir) {
    Remove-Item -Recurse -Force $StageDir -ErrorAction SilentlyContinue
}
New-Item -ItemType Directory -Force -Path $StageDir | Out-Null

try {
    foreach ($f in @('pubspec.yaml', 'pubspec.lock', 'analysis_options.yaml')) {
        $src = Join-Path $AppDir $f
        if (Test-Path $src) {
            Copy-Item $src (Join-Path $StageDir $f)
        }
    }

    foreach ($d in @('lib', 'test')) {
        $src = Join-Path $AppDir $d
        if (Test-Path $src) {
            Copy-Item -Recurse -Force $src (Join-Path $StageDir $d)
        }
    }

    # Copy android/ excluding .gradle and build directories
    $androidSrc = Join-Path $AppDir 'android'
    $androidDst = Join-Path $StageDir 'android'
    New-Item -ItemType Directory -Force -Path $androidDst | Out-Null
    & robocopy $androidSrc $androidDst /E /XD .gradle build | Out-Null
    if ($LASTEXITCODE -ge 8) {
        throw "robocopy android/ failed with exit code $LASTEXITCODE"
    }

    Push-Location $StageDir
    try {
        flutter pub get --offline
        if ($LASTEXITCODE -ne 0) {
            flutter pub get
            if ($LASTEXITCODE -ne 0) { throw "flutter pub get failed" }
        }

        flutter analyze
        if ($LASTEXITCODE -ne 0) { throw "flutter analyze failed" }

        flutter build apk --release
        if ($LASTEXITCODE -ne 0) { throw "flutter build apk --release failed" }

        $gradlew = Join-Path $StageDir 'android\gradlew.bat'
        if (Test-Path $gradlew) {
            & $gradlew --stop | Out-Null
        }
    } finally {
        Pop-Location
    }

    $builtApk = Join-Path $StageDir 'build\app\outputs\flutter-apk\app-release.apk'
    if (-not (Test-Path $builtApk)) {
        throw "Built APK missing at $builtApk"
    }

    New-Item -ItemType Directory -Force -Path $OutApkDir | Out-Null
    $destApk = Join-Path $OutApkDir 'app-release.apk'
    Copy-Item -Force $builtApk $destApk
    $item = Get-Item $destApk
    Write-Host "[build-apk] Built $destApk ($([Math]::Round($item.Length / 1MB, 2)) MB)"
}
finally {
    if (Test-Path $StageDir) {
        Remove-Item -Recurse -Force $StageDir -ErrorAction SilentlyContinue
    }
}
