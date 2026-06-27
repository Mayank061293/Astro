param(
  [switch] $Json
)

$ErrorActionPreference = "Stop"

function Get-FileSummary($path) {
  if (!(Test-Path -LiteralPath $path)) {
    return [ordered]@{
      path = $path
      exists = $false
    }
  }

  $item = Get-Item -LiteralPath $path
  return [ordered]@{
    path = $path
    exists = $true
    sizeKb = [math]::Round($item.Length / 1KB, 2)
    modified = $item.LastWriteTime.ToString("yyyy-MM-dd HH:mm:ss")
  }
}

function Get-CommandVersion($command, $versionArgument = "--version") {
  $cmd = Get-Command $command -ErrorAction SilentlyContinue
  if (!$cmd) {
    return "not found"
  }

  try {
    return (& $command $versionArgument 2>$null | Select-Object -First 1)
  } catch {
    return "installed"
  }
}

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $root

$firebaseConfig = Get-Content -Raw -Path "firebase.json" | ConvertFrom-Json
$firebaseRc = Get-Content -Raw -Path ".firebaserc" | ConvertFrom-Json
$functionsPackage = Get-Content -Raw -Path "functions\package.json" | ConvertFrom-Json

$hostingRewrites = @($firebaseConfig.hosting.rewrites | ForEach-Object {
  if ($_.function) {
    "$($_.source) -> function:$($_.function)"
  } elseif ($_.destination) {
    "$($_.source) -> $($_.destination)"
  } else {
    "$($_.source)"
  }
})

$ephemerisYears = Get-ChildItem -LiteralPath "public\data" -File -Filter "ephemeris-*.json" |
  Where-Object { $_.BaseName -match '^ephemeris-(\d{4})$' } |
  ForEach-Object { [int]($_.BaseName -replace '^ephemeris-', '') } |
  Sort-Object

$tmpCount = (Get-ChildItem -LiteralPath $root -File -Filter "tmp_*" | Measure-Object).Count
$latestArchive = Get-ChildItem -LiteralPath "archives" -Directory -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1

$report = [ordered]@{
  generatedAt = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss zzz")
  projectRoot = "$root"
  firebaseProject = $firebaseRc.projects.default
  node = Get-CommandVersion "node"
  firebaseCli = Get-CommandVersion "firebase"
  hostingPublic = $firebaseConfig.hosting.public
  hostingRewrites = $hostingRewrites
  firestoreRules = $firebaseConfig.firestore.rules
  storageRules = $firebaseConfig.storage.rules
  functionsNode = $functionsPackage.engines.node
  functionDependencies = @($functionsPackage.dependencies.PSObject.Properties.Name | Sort-Object)
  productionAssets = @(
    Get-FileSummary "public\data\ephemeris-2026-2050.json"
    Get-FileSummary "public\data\panchang-2026.json"
    Get-FileSummary "public\data\nakshatra-navmansh.json"
    Get-FileSummary "public\assets\payment-idfc.jpeg"
    Get-FileSummary "public\assets\payment-kotak.jpeg"
  )
  ephemerisYearRange = if ($ephemerisYears.Count) { "$($ephemerisYears[0])-$($ephemerisYears[-1])" } else { "missing" }
  ephemerisYearCount = $ephemerisYears.Count
  rootTmpArtifacts = $tmpCount
  latestArchive = if ($latestArchive) { $latestArchive.FullName } else { "none" }
}

if ($Json) {
  $report | ConvertTo-Json -Depth 6
  exit 0
}

Write-Host "`nProject Health Report" -ForegroundColor Cyan
Write-Host "Generated:       $($report.generatedAt)"
Write-Host "Project root:    $($report.projectRoot)"
Write-Host "Firebase:        $($report.firebaseProject)"
Write-Host "Node:            $($report.node)"
Write-Host "Firebase CLI:    $($report.firebaseCli)"
Write-Host "Hosting public:  $($report.hostingPublic)"
Write-Host "Firestore rules: $($report.firestoreRules)"
Write-Host "Storage rules:   $($report.storageRules)"
Write-Host "Functions Node:  $($report.functionsNode)"

Write-Host "`nHosting rewrites" -ForegroundColor Cyan
$report.hostingRewrites | ForEach-Object { Write-Host "- $_" }

Write-Host "`nProduction assets" -ForegroundColor Cyan
$report.productionAssets | ForEach-Object {
  if ($_.exists) {
    Write-Host ("- {0} ({1} KB, {2})" -f $_.path, $_.sizeKb, $_.modified)
  } else {
    Write-Host ("- {0} missing" -f $_.path) -ForegroundColor Red
  }
}

Write-Host "`nData coverage" -ForegroundColor Cyan
Write-Host "Ephemeris years: $($report.ephemerisYearRange) ($($report.ephemerisYearCount) files)"
Write-Host "Root tmp files:  $($report.rootTmpArtifacts)"
Write-Host "Latest archive:  $($report.latestArchive)"

Write-Host "`nHealth report complete." -ForegroundColor Green
