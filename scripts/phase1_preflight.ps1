param(
  [switch] $ArchiveTempArtifacts
)

$ErrorActionPreference = "Stop"

function Step($message) {
  Write-Host "`n== $message ==" -ForegroundColor Cyan
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

Step "Project health"
powershell -ExecutionPolicy Bypass -File "scripts\project_health_report.ps1"
if ($LASTEXITCODE -ne 0) {
  throw "Project health report failed."
}

Step "Smoke check"
powershell -ExecutionPolicy Bypass -File "scripts\phase1_smoke_check.ps1"
if ($LASTEXITCODE -ne 0) {
  throw "Phase 1 smoke check failed."
}

if ($ArchiveTempArtifacts) {
  Step "Archive temp artifacts"
  powershell -ExecutionPolicy Bypass -File "scripts\archive_temp_artifacts.ps1" -Apply
  if ($LASTEXITCODE -ne 0) {
    throw "Temp artifact archive failed."
  }
}

Write-Host "`nPhase 1 preflight completed successfully." -ForegroundColor Green
