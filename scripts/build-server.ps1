$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $PSScriptRoot
$ServerDir = Join-Path $RootDir 'server'
$BuildDir = Join-Path $ServerDir 'build'

function Resolve-Vcvars64 {
    if ($env:VCVARS64_PATH -and (Test-Path -LiteralPath $env:VCVARS64_PATH)) {
        return $env:VCVARS64_PATH
    }
    $vswhere = Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio\Installer\vswhere.exe'
    if (Test-Path -LiteralPath $vswhere) {
        $vsPath = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath 2>$null
        if ($vsPath) {
            $cand = Join-Path $vsPath 'VC\Auxiliary\Build\vcvars64.bat'
            if (Test-Path -LiteralPath $cand) { return $cand }
        }
    }
    foreach ($edition in @('Community', 'Professional', 'Enterprise', 'BuildTools')) {
        foreach ($base in @('C:\Program Files\Microsoft Visual Studio\2022', 'C:\Program Files (x86)\Microsoft Visual Studio\2022')) {
            $cand = Join-Path $base "$edition\VC\Auxiliary\Build\vcvars64.bat"
            if (Test-Path -LiteralPath $cand) { return $cand }
        }
    }
    throw "Visual Studio 2022 vcvars64.bat not found. Install VS 2022 C++ Build Tools or set VCVARS64_PATH."
}

$Vcvars = Resolve-Vcvars64
Write-Host "[build-server] Using MSVC environment: $Vcvars"

$cmd = "call `"$Vcvars`" >nul && cmake -S `"$ServerDir`" -B `"$BuildDir`" -G Ninja -DCMAKE_BUILD_TYPE=Release && cmake --build `"$BuildDir`" --config Release"
Write-Host "[build-server] Running CMake + Ninja Release build..."
cmd /c $cmd
if ($LASTEXITCODE -ne 0) {
    throw "C++ server build failed with exit code $LASTEXITCODE"
}

$ExePath = Join-Path $BuildDir 'blog-server.exe'
if (-not (Test-Path $ExePath)) {
    throw "Expected binary missing: $ExePath"
}
$item = Get-Item $ExePath
Write-Host "[build-server] Built $($item.FullName) ($([Math]::Round($item.Length / 1KB, 1)) KB)"
