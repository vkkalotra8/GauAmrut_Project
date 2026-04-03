$ErrorActionPreference = "Stop"

if (-not $env:JWT_SECRET -or [string]::IsNullOrWhiteSpace($env:JWT_SECRET)) {
  Write-Error "JWT_SECRET is required. Set it before deployment."
}

Write-Host "Building and starting GauAmrut services..."
docker compose up -d --build

Write-Host "Current service status:"
docker compose ps

Write-Host "Backend health:"
Invoke-WebRequest -UseBasicParsing http://localhost:5000/api/health | Out-Null
Write-Host "OK"

Write-Host "Frontend health:"
Invoke-WebRequest -UseBasicParsing http://localhost:8080/health | Out-Null
Write-Host "OK"

Write-Host "Deployment completed."

