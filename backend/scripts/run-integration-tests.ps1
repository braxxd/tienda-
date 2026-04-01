# Ejecuta los tests de integración del TicketService.
# Requiere: PostgreSQL con esquema aplicado (migrations/001_esquema_inicial.sql).
#
# Uso:
#   $env:TEST_DATABASE_URL = "postgres://user:pass@localhost:5432/tickets_test?sslmode=disable"
#   .\scripts\run-integration-tests.ps1
#
# O con Docker:
#   docker run -d -p 5433:5432 -e POSTGRES_PASSWORD=test -e POSTGRES_DB=tickets_test postgres:16
#   # Ejecutar migrations contra localhost:5433
#   $env:TEST_DATABASE_URL = "postgres://postgres:test@localhost:5433/tickets_test?sslmode=disable"
#   .\scripts\run-integration-tests.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

if (-not $env:TEST_DATABASE_URL) {
    Write-Host "TEST_DATABASE_URL no definida. Los tests de integración se omitirán." -ForegroundColor Yellow
    Write-Host "Ejemplo: `$env:TEST_DATABASE_URL = 'postgres://user:pass@localhost:5432/tickets_test?sslmode=disable'"
}

go test -tags=integration -v ./internal/service/... -count=1
