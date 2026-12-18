param([string]$Commit)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Read-Git([string[]]$Arguments) {
    $result = & git @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Git check failed: $($Arguments[0])" }
    return $result
}
$branch = 'phase-2/review-panel'
if ((Read-Git @('branch','--show-current')) -ne $branch) { throw "Switch to $branch in a clean checkout first." }
if (Read-Git @('status','--porcelain')) { throw 'Update stopped: commit or back up your local changes first.' }
if (Get-NetTCPConnection -LocalPort 8000,8765 -State Listen -ErrorAction SilentlyContinue) {
    throw 'A local server is listening on a CodeGuard port. Stop your CodeGuard terminal before updating.'
}
$before = Read-Git @('rev-parse','HEAD')
Read-Git @('fetch','origin',$branch)
$remote = Read-Git @('rev-parse',"origin/$branch")
if (!$Commit) { $Commit = $remote }
if ($Commit -notmatch '^[0-9a-fA-F]{40}$') { throw 'Supply a complete commit SHA, not a branch or arbitrary command.' }
& git merge-base --is-ancestor $Commit $remote
if ($LASTEXITCODE -ne 0) { throw 'Requested commit is not contained in the approved branch.' }
& git merge-base --is-ancestor $before $Commit
if ($LASTEXITCODE -ne 0) { throw 'Requested commit would not fast-forward your current checkout. No files were changed.' }
$reports = Join-Path $PSScriptRoot 'reports'
New-Item -ItemType Directory -Force $reports | Out-Null
$checkpoint = Join-Path $reports "update-$((Get-Date).ToString('yyyyMMdd-HHmmss-fff')).json"
$record = @{before=$before;target=$Commit;branch=$branch;time=(Get-Date).ToUniversalTime().ToString('o');status='prepared'}
$record | ConvertTo-Json | Set-Content -Encoding UTF8 $checkpoint
& git merge --ff-only $Commit
if ($LASTEXITCODE -ne 0) { throw "Update failed. Checkpoint: $checkpoint" }
$record['after'] = Read-Git @('rev-parse','HEAD')
$record['status'] = 'updated'
$record | ConvertTo-Json | Set-Content -Encoding UTF8 $checkpoint
Write-Host "Updated from $before to $($record.after)"
Write-Host "Recovery record: $checkpoint. Use Verify-Windows.ps1 to test the new source."
