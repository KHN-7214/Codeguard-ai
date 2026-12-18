param([switch]$BrowserOnly,[switch]$AlternatePort)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$port = if ($AlternatePort) { 8765 } else { 8000 }
if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    throw "Port $port is already in use. Stop only your previous CodeGuard terminal with Ctrl+C, or use -AlternatePort. No processes were stopped."
}
if (!$BrowserOnly) {
    $type = & docker info --format '{{.OSType}}' 2>$null
    if ($LASTEXITCODE -ne 0 -or $type -ne 'linux') {
        throw 'Start Docker Desktop and wait for its Linux engine. For browser-only tools use -BrowserOnly.'
    }
}
$command = if ($BrowserOnly) { 'start' } else { 'lab' }
if ($AlternatePort) {
    & npm.cmd run $command -- --open --diagnose
} else {
    & npm.cmd run $command -- --open
}
if ($LASTEXITCODE -ne 0) { throw "CodeGuard launcher exited with $LASTEXITCODE. Read the first error above." }
