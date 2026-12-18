param([string]$VerifyArchive)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$python = Join-Path $PSScriptRoot '.venv\Scripts\python.exe'
if (!(Test-Path $python)) { throw 'Prepare CodeGuard once with Start-CodeGuard.ps1, or install Python 3.12 and run release_bundle.py directly.' }
if ($VerifyArchive) {
    & $python release_bundle.py --verify $VerifyArchive
} else {
    & $python release_bundle.py
}
if ($LASTEXITCODE -ne 0) { throw 'Source archive operation failed.' }
