# Paso 5 Fase 2 — pruebas locales obligatorias (timeouts HTTP).
#
# 1) ReadHeaderTimeout / cliente lento (sin BD):
#    go test ./cmd/api/...
#
# 2) Login + subida PDF ~10 MiB contra http.Server con Read/Write timeout de producción:
#    requiere PostgreSQL con migraciones y TEST_DATABASE_URL.
#
# Uso:
#   .\scripts\run-fase2-pruebas-timeouts.ps1
#
# Con integración:
#   $env:TEST_DATABASE_URL = "postgres://user:pass@localhost:5432/tickets_test?sslmode=disable"
#   .\scripts\run-fase2-pruebas-timeouts.ps1

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

Write-Host "=== cmd/api: ReadHeaderTimeout (cliente sin headers completos) ===" -ForegroundColor Cyan
go test -v ./cmd/api/... -count=1 -timeout 60s
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if (-not $env:TEST_DATABASE_URL) {
    Write-Host ""
    Write-Host "TEST_DATABASE_URL no definida: se omite login + adjunto grande." -ForegroundColor Yellow
    Write-Host "Defina TEST_DATABASE_URL y vuelva a ejecutar el script para la prueba completa."
    exit 0
}

Write-Host ""
Write-Host "=== handler (integration): login + adjunto cerca del límite (10 MiB) ===" -ForegroundColor Cyan
go test -tags=integration -v ./internal/handler/... -run TestFase2_LoginYAdjuntoGrande_HTTPTimeouts -count=1 -timeout 15m
exit $LASTEXITCODE
