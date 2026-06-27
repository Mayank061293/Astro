param(
  [switch] $Apply,
  [string] $Pattern = "tmp_*",
  [string] $ArchiveRoot = "archives"
)

$ErrorActionPreference = "Stop"

function Write-Step($message) {
  Write-Host "`n== $message ==" -ForegroundColor Cyan
}

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$archiveRootPath = Join-Path $projectRoot $ArchiveRoot
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$archivePath = Join-Path $archiveRootPath "temp-artifacts-$timestamp"

$resolvedProject = [System.IO.Path]::GetFullPath($projectRoot)
$resolvedArchiveRoot = [System.IO.Path]::GetFullPath($archiveRootPath)
$resolvedArchivePath = [System.IO.Path]::GetFullPath($archivePath)

if (!$resolvedArchiveRoot.StartsWith($resolvedProject, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Archive root is outside the project: $resolvedArchiveRoot"
}

if (!$resolvedArchivePath.StartsWith($resolvedArchiveRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Archive target is outside the archive root: $resolvedArchivePath"
}

$files = Get-ChildItem -LiteralPath $projectRoot -File -Filter $Pattern | Sort-Object Name
$totalBytes = ($files | Measure-Object -Property Length -Sum).Sum
if ($null -eq $totalBytes) {
  $totalBytes = 0
}

Write-Step "Temp artifact archive"
Write-Host "Project: $resolvedProject"
Write-Host "Pattern: $Pattern"
Write-Host "Target:  $resolvedArchivePath"
Write-Host ("Files:   {0}" -f $files.Count)
Write-Host ("Size:    {0:N2} MB" -f ($totalBytes / 1MB))

if ($files.Count -eq 0) {
  Write-Host "No matching files found." -ForegroundColor Green
  exit 0
}

Write-Step "Files"
$files | ForEach-Object {
  Write-Host ("{0}  ({1:N2} KB)" -f $_.Name, ($_.Length / 1KB))
}

if (!$Apply) {
  Write-Step "Dry run"
  Write-Host "No files were moved. Re-run with -Apply to archive these files." -ForegroundColor Yellow
  exit 0
}

Write-Step "Archiving"
New-Item -ItemType Directory -Path $resolvedArchivePath -Force | Out-Null

foreach ($file in $files) {
  $sourcePath = [System.IO.Path]::GetFullPath($file.FullName)
  if (!$sourcePath.StartsWith($resolvedProject, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to move file outside project: $sourcePath"
  }

  $destinationPath = Join-Path $resolvedArchivePath $file.Name
  Move-Item -LiteralPath $sourcePath -Destination $destinationPath
}

Write-Host "Archived $($files.Count) file(s) to $resolvedArchivePath" -ForegroundColor Green
