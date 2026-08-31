$ErrorActionPreference = 'Stop'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker is not installed or is not available on PATH.'
}
if (-not (Test-Path -LiteralPath '.env')) {
  throw 'Missing root .env file. Create it from .env.production.example.'
}

$environment = Get-Content -LiteralPath '.env' -Raw
if ($environment -match 'example\.com|replace-with-|change_to_') {
  throw 'The production .env still contains placeholder values.'
}

docker compose version | Out-Null
docker compose config --quiet
Write-Host 'Building and starting GauAmrut services...'
docker compose up -d --build

function Wait-ForHealth([string]$Name, [string]$Url) {
  for ($attempt = 1; $attempt -le 30; $attempt++) {
    try {
      Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 5 | Out-Null
      Write-Host ($Name + ' health: OK')
      return
    } catch {
      Start-Sleep -Seconds 5
    }
  }
  Write-Host ('Health check failed for ' + $Name + '. Recent service logs:')
  docker compose logs --tail 100 $Name
  throw ($Name + ' did not become healthy within 150 seconds.')
}

Wait-ForHealth -Name 'backend' -Url 'http://127.0.0.1:5000/api/health'
Wait-ForHealth -Name 'frontend' -Url 'http://127.0.0.1:8080/health'

$migrationStatus = docker compose ps --status exited migrate
if ($migrationStatus -notmatch 'migrate') {
  docker compose logs --tail 100 migrate
  throw 'The database migration service did not complete successfully.'
}

Write-Host 'Current service status:'
docker compose ps
Write-Host 'Deployment smoke test completed successfully.'
