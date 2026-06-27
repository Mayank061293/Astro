$ErrorActionPreference = "Stop"

function Step($message) {
  Write-Host "`n== $message ==" -ForegroundColor Cyan
}

function Assert-File($path) {
  if (!(Test-Path -LiteralPath $path)) {
    throw "Missing required file: $path"
  }
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

Step "Required files"
$requiredFiles = @(
  "firebase.json",
  "firestore.rules",
  "storage.rules",
  "public\dashboard.html",
  "public\index.html",
  "public\payment.html",
  "public\js\modules\firebase-init.js",
  "public\js\modules\ui.js",
  "public\js\modules\clients.js",
  "public\js\modules\storage.js",
  "public\js\modules\audit-logs.js",
  "public\js\modules\access-control.js",
  "public\js\modules\client-assets.js",
  "functions\index.js",
  "functions\package.json",
  "scripts\firestore_backup.js",
  "scripts\firestore_backup.ps1",
  "scripts\storage_inventory_backup.js",
  "scripts\storage_inventory_backup.ps1",
  "scripts\archive_temp_artifacts.ps1",
  "scripts\project_health_report.ps1",
  "scripts\phase1_preflight.ps1",
  "docs\WORKSPACE_HYGIENE.md",
  "docs\PHASE1_STATUS.md"
)

foreach ($file in $requiredFiles) {
  Assert-File $file
}
Write-Host "Required files present." -ForegroundColor Green

Step "JavaScript syntax"
$jsFiles = @(
  "functions\index.js",
  "public\js\modules\firebase-init.js",
  "public\js\modules\ui.js",
  "public\js\modules\dashboard-home.js",
  "public\js\modules\clients.js",
  "public\js\modules\storage.js",
  "public\js\modules\audit-logs.js",
  "public\js\modules\access-control.js",
  "public\js\modules\audio.js",
  "public\js\modules\reports.js",
  "public\js\modules\birthdays-bulk.js",
  "public\js\modules\client-assets.js",
  "public\js\modules\tasks.js",
  "public\js\modules\ephemeris.js",
  "public\js\modules\kundli-report.js",
  "public\js\modules\match-making.js"
)

foreach ($file in $jsFiles) {
  node --check $file | Out-Null
}
node --check "scripts\firestore_backup.js" | Out-Null
node --check "scripts\storage_inventory_backup.js" | Out-Null
Write-Host "JavaScript syntax checks passed." -ForegroundColor Green

Step "Stale payment gateway references"
$staleMatches = Select-String -Path "functions\index.js","functions\package.json","firebase.json" -Pattern "Razorpay|razorpay|createPaymentOrder|verifyPayment" -CaseSensitive:$false
if ($staleMatches) {
  $staleMatches | Format-Table Path,LineNumber,Line -Wrap
  throw "Stale payment gateway references found."
}
Write-Host "No stale gateway references found." -ForegroundColor Green

Step "Firebase config"
$firebase = Get-Content -Raw -Path "firebase.json" | ConvertFrom-Json
if (!$firebase.hosting.rewrites) {
  throw "Hosting rewrites missing."
}
$rewriteSources = @($firebase.hosting.rewrites | ForEach-Object { $_.source })
if ($rewriteSources -notcontains "/api/clientPortal") {
  throw "Client portal rewrite missing."
}
if ($rewriteSources -contains "/api/createPaymentOrder" -or $rewriteSources -contains "/api/verifyPayment") {
  throw "Removed payment API rewrites are still present."
}
Write-Host "Firebase config is clean." -ForegroundColor Green

Step "Production data assets"
$assetFiles = @(
  "public\data\ephemeris-2026-2050.json",
  "public\data\panchang-2026.json",
  "public\assets\payment-idfc.jpeg",
  "public\assets\payment-kotak.jpeg"
)
foreach ($file in $assetFiles) {
  Assert-File $file
}
Write-Host "Production data assets present." -ForegroundColor Green

Write-Host "`nPhase 1 smoke check passed." -ForegroundColor Green
