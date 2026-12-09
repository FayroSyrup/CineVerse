# Quick check that the tools for CineVerse are installed and ready.
# Run it from the project folder: .\scripts\check-tools.ps1

foreach ($tool in "git", "node", "npm", "docker") {
  if (Get-Command $tool -ErrorAction SilentlyContinue) {
    try {
      $version = (& $tool --version 2>&1 | Select-Object -First 1)
      Write-Host "OK      ${tool}: $version"
    } catch {
      Write-Host "BLOCKED $tool cannot run. For npm, run: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned"
    }
  } else {
    Write-Host "MISSING $tool is not installed"
  }
}

docker info *> $null
if ($LASTEXITCODE -eq 0) {
  Write-Host "OK      Docker engine is running"
  if (docker ps --format "{{.Names}}" | Select-String -Pattern "^cineverse-oracle$" -Quiet) {
    Write-Host "OK      Oracle container is running"
  } else {
    Write-Host "INFO    Oracle container is not running (run: docker compose up -d)"
  }
} else {
  Write-Host "FAIL    Docker engine is not running (open Docker Desktop and wait)"
}

$checks = @(
  @{ Path = ".env"; Fix = "Copy-Item .env.example .env" },
  @{ Path = "server\.env"; Fix = "Copy-Item server\.env.example server\.env" },
  @{ Path = "server\node_modules"; Fix = "cd server; npm install" },
  @{ Path = "client\node_modules"; Fix = "cd client; npm install" }
)
foreach ($c in $checks) {
  if (Test-Path $c.Path) { Write-Host "OK      $($c.Path) found" }
  else { Write-Host "FAIL    $($c.Path) missing (run: $($c.Fix))" }
}