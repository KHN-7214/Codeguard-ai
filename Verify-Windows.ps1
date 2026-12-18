$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue) {
    throw 'Port 8000 already has a server. Close the previous CodeGuard server with Ctrl+C and retry.'
}
function Invoke-Checked([string]$Program,[string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with $LASTEXITCODE. See the error above." }
}
$dockerType = & docker info --format '{{.OSType}}' 2>$null
if ($LASTEXITCODE -ne 0 -or $dockerType -ne 'linux') { throw 'Start Docker Desktop, wait for Linux engine to be running, then retry this script.' }
Write-Host 'Docker Linux engine ready.'
Invoke-Checked 'docker' @('build','-f','Dockerfile.lab','-t','codeguard-lab:1','.')
Invoke-Checked 'npm.cmd' @('run','check')
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
Invoke-Checked $python @('-m','pip','install','playwright')
Invoke-Checked $python @('-m','playwright','install','chromium')
$env:CODEGUARD_LAB = '1'
$server = Start-Process -FilePath $python -ArgumentList 'serve_local.py' -PassThru -NoNewWindow
try {
    $ready = $false
    for ($i=0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 750
        if ($server.HasExited) { throw 'The server exited during startup.' }
        try { $health = Invoke-RestMethod 'http://127.0.0.1:8000/health' -TimeoutSec 2 } catch { continue }
        if ($health.analyzer -eq 'checks-2') { $ready=$true; break }
    }
    if (!$ready) { throw 'The expected local analyzer did not respond.' }
    Invoke-Checked $python @('verify_languages.py')
    Invoke-Checked $python @('test_browser.py','chromium')
    Invoke-Checked $python @('test_phase1.py','--browser','--docker')
    Invoke-Checked $python @('test_phase2.py','--browser','--docker')
    Invoke-Checked $python @('test_phase3.py')
    Invoke-Checked $python @('test_phase4.py','--docker')
    Invoke-Checked $python @('test_phase5.py')
    Invoke-Checked $python @('test_phase6.py')
    Start-Process 'http://127.0.0.1:8000/?studio=3#workspace'
    Write-Host 'Verified. Keep this terminal open. Press Ctrl+C to stop.'
    Wait-Process -Id $server.Id
} finally {
    if (!$server.HasExited) { Stop-Process -Id $server.Id }
}
