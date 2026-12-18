param([switch]$BrowserOnly,[switch]$LiveAI)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if ($BrowserOnly -and $LiveAI) { throw '-LiveAI requires Docker. Remove -BrowserOnly.' }
if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) {
    throw 'Port 8000 already has a server. Stop your previous CodeGuard terminal with Ctrl+C and retry. No process was stopped.'
}
function Invoke-Checked([string]$Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with $LASTEXITCODE. See the failed check above." }
}
if (!$BrowserOnly) {
    try {
        $dockerType = & docker info --format '{{.OSType}}' 2>$null
        $dockerExit = $LASTEXITCODE
    } catch {
        $dockerType = ''; $dockerExit = 1
    }
    if ($dockerExit -ne 0 -or $dockerType -ne 'linux') { throw 'Start Docker Desktop and wait for its Linux engine, then retry. For only browser tools use -BrowserOnly.' }
    Write-Host 'Docker Linux engine ready.'
    Invoke-Checked 'docker' @('build','-f','Dockerfile.lab','-t','codeguard-lab:1','.')
}
if ($LiveAI) {
    Write-Host 'Live AI selected. Start Ollama and ensure qwen2.5-coder:3b is installed before continuing.'
    Invoke-Checked 'ollama' @('list')
}
# Prepare once. The unified report below runs individual regression stages.
Write-Host 'Preparing build and browser test dependencies. No new verification report until the suite starts.'
Invoke-Checked 'npm.cmd' @('run','check','--','--prepare-only')
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
try {
    & $python '-c' 'import playwright' 2>$null
    $hasPlaywright = $LASTEXITCODE -eq 0
} catch { $hasPlaywright = $false }
if (!$hasPlaywright) { Invoke-Checked $python @('-m','pip','install','playwright') }
Invoke-Checked $python @('-m','playwright','install','chromium')
$previousLab = $env:CODEGUARD_LAB
$env:CODEGUARD_LAB = if ($BrowserOnly) { '0' } else { '1' }
$profile = if ($BrowserOnly) { 'browser' } else { 'docker' }
$server = $null
try {
    $server = Start-Process -FilePath $python -ArgumentList 'serve_local.py' -PassThru -NoNewWindow
    $ready = $false
    for ($i=0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 750
        if ($server.HasExited) { throw 'The server exited during startup.' }
        try { $health = Invoke-RestMethod 'http://127.0.0.1:8000/health' -TimeoutSec 2 } catch { continue }
        if ($health.analyzer -eq 'checks-2') { $ready=$true; break }
    }
    if (!$ready) { throw 'The expected local analyzer did not respond.' }
    $suiteArgs = @('verify_release.py','--profile',$profile)
    if ($LiveAI) { $suiteArgs += '--live-ai' }
    Invoke-Checked $python $suiteArgs
    Invoke-Checked $python @('release_review.py')
    Start-Process 'http://127.0.0.1:8000/?studio=3#workspace'
    Write-Host "Selected $profile verification passed. Review reports\phase10-verification.json for skipped checks."
    Write-Host 'Keep this terminal open while using CodeGuard. Press Ctrl+C to stop.'
    Wait-Process -Id $server.Id
} finally {
    if ($null -ne $server -and !$server.HasExited) { Stop-Process -Id $server.Id }
    $env:CODEGUARD_LAB = $previousLab
}
