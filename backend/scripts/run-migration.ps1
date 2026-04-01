# Ejecuta un archivo SQL de migrations/ contra la base configurada en DATABASE_URL.
# Uso (desde la carpeta backend):
#   .\scripts\run-migration.ps1
#   .\scripts\run-migration.ps1 -SqlFile "migrations\003_password_hash_usuarios.sql"
# Requiere: psql en PATH, .env o variable DATABASE_URL.

param(
    [string]$SqlFile = "migrations\001_esquema_inicial.sql"
)

$ErrorActionPreference = "Stop"
$backendRoot = Split-Path -Parent $PSScriptRoot
Set-Location $backendRoot

if (Test-Path .env) {
    Get-Content .env | ForEach-Object {
        if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
            $name = $matches[1].Trim()
            $value = $matches[2].Trim()
            [Environment]::SetEnvironmentVariable($name, $value, "Process")
        }
    }
}

$url = $env:DATABASE_URL
if (-not $url) {
    Write-Error "Falta DATABASE_URL. Crea backend\.env con DATABASE_URL=postgres://usuario:contraseña@localhost:5432/sistema_tickets?sslmode=disable"
    exit 1
}

$migration = Join-Path $backendRoot $SqlFile
if (-not (Test-Path $migration)) {
    Write-Error "No se encuentra $migration"
    exit 1
}

Write-Host "Ejecutando $migration contra la base de datos..."
& psql $url -f $migration
if ($LASTEXITCODE -ne 0) {
    Write-Error "La migración falló (código $LASTEXITCODE)"
    exit $LASTEXITCODE
}
Write-Host "Migración aplicada correctamente: $SqlFile"
