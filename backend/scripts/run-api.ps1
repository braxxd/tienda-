# Levanta la API en primer plano (carga backend\.env en el proceso actual).
# Uso (desde cualquier sitio):
#   .\scripts\run-api.ps1
#
# Requiere: Go, PostgreSQL accesible segun DATABASE_URL en .env

$ErrorActionPreference = "Stop"
$backendRoot = Split-Path -Parent $PSScriptRoot
Set-Location $backendRoot

if (-not (Test-Path .env)) {
    Write-Host "No existe .env. Copia .env.example a .env y rellena valores." -ForegroundColor Yellow
    exit 1
}

Get-Content .env | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
        $name = $matches[1].Trim()
        $value = $matches[2].Trim()
        Set-Item -Path "env:$name" -Value $value
    }
}

Write-Host "Levantando API desde $backendRoot ..." -ForegroundColor Cyan
go run ./cmd/api
