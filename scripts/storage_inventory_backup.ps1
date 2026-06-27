$ErrorActionPreference = "Stop"

$root = Resolve-Path (Join-Path $PSScriptRoot "..")
$scriptPath = Join-Path $PSScriptRoot "storage_inventory_backup.js"

if (!(Test-Path -LiteralPath $scriptPath)) {
  throw "Missing storage inventory script: $scriptPath"
}

$nodeModulesAdmin = Join-Path $root "functions\node_modules\firebase-admin"
if (!(Test-Path -LiteralPath $nodeModulesAdmin)) {
  Write-Host "Installing function dependencies first..." -ForegroundColor Yellow
  npm install --prefix (Join-Path $root "functions")
}

$env:NODE_PATH = Join-Path $root "functions\node_modules"
node $scriptPath @args
