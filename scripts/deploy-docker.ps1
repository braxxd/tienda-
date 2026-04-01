# Levanta API + PostgreSQL con Docker Compose y hace comprobaciones minimas.
# Requiere: Docker Desktop (o engine) y docker compose v2.
# Ejecutar desde la raiz del repositorio (carpeta que contiene docker-compose.yml).

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host "Construyendo y arrancando servicios..." -ForegroundColor Cyan
docker compose up --build -d
if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

$base = "http://127.0.0.1:8080"
$deadline = (Get-Date).AddMinutes(2)
$healthOk = $false
while ((Get-Date) -lt $deadline) {
    try {
        $r = Invoke-WebRequest -Uri "$base/api/health" -UseBasicParsing -TimeoutSec 5
        if ($r.StatusCode -eq 200) {
            $healthOk = $true
            break
        }
    } catch {
        Start-Sleep -Seconds 2
    }
}
if (-not $healthOk) {
    Write-Host "GET /api/health no respondio 200 a tiempo. Ver logs: docker compose logs api" -ForegroundColor Red
    exit 1
}
Write-Host "Health OK: GET /api/health -> 200" -ForegroundColor Green

$loginBody = '{"email":"admin@local.test","contrase\u00f1a":"demo"}'
$loginTmp = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($loginTmp, $loginBody, [System.Text.UTF8Encoding]::new($false))
try {
    $loginOut = & curl.exe -sS -w "`n%{http_code}" -X POST "$base/api/auth/login" `
        -H "Content-Type: application/json; charset=utf-8" --data-binary "@$loginTmp"
} finally {
    Remove-Item -Force $loginTmp -ErrorAction SilentlyContinue
}
$lastNl = $loginOut.LastIndexOf("`n")
$code = $loginOut.Substring($lastNl + 1).Trim()
$body = $loginOut.Substring(0, $lastNl)
if ($code -ne "200") {
    Write-Host "Login fallo: HTTP $code - $body" -ForegroundColor Red
    exit 1
}
Write-Host "Login OK (usuario semilla admin@local.test, AUTH_DEV_PLACEHOLDER)." -ForegroundColor Green
Write-Host ""
Write-Host "API: $base" -ForegroundColor Cyan
Write-Host "PostgreSQL: localhost:5432  usuario tickets / base sistema_tickets" -ForegroundColor Cyan
Write-Host "Detener: docker compose down   (borrar datos: docker compose down -v)" -ForegroundColor Yellow
