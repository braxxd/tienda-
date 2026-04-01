# Requiere: API en :8080 y `npm run dev` en :3000 (proxy /api).
# Uso: desde frontend/: npm run verify:proxy

$ErrorActionPreference = 'Stop'
$url = 'http://localhost:3000/api/health'
Write-Host "GET $url"
try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10 -Method Get
    Write-Host "HTTP $($r.StatusCode)"
    if ($r.StatusCode -ne 200) {
        exit 1
    }
    Write-Host "OK"
} catch {
    Write-Host "ERROR: $($_.Exception.Message)"
    Write-Host "(Arranque la API en :8080 y Vite en :3000.)"
    exit 1
}
