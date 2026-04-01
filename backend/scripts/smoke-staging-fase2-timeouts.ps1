# Paso 6 Fase 2 — humo contra staging (misma URL pública / proxy que use el cliente).
#
# Requiere curl.exe (incluido en Windows 10+).
#
# Obligatorias:
#   STAGING_API_BASE   URL sin barra final, ej. https://api-staging.ejemplo.com
#   STAGING_EMAIL
#   STAGING_PASSWORD
#
# Opcional:
#   STAGING_TICKET_ID  UUID de un ticket donde el usuario pueda adjuntar. Si falta, solo se prueba login.
#   STAGING_UPLOAD_MB  Tamaño aproximado del PDF de prueba en MiB (predeterminado 9). Máximo recomendado < 10 (límite documento).
#
# Ejemplo:
#   $env:STAGING_API_BASE = "https://..."
#   $env:STAGING_EMAIL = "..."
#   $env:STAGING_PASSWORD = "..."
#   $env:STAGING_TICKET_ID = "550e8400-e29b-41d4-a716-446655440000"
#   .\scripts\smoke-staging-fase2-timeouts.ps1

$ErrorActionPreference = "Stop"

function Split-CurlRespuesta {
    param([string]$Raw)
    $lastNl = $Raw.LastIndexOf("`n")
    if ($lastNl -lt 0) {
        throw "respuesta curl sin salto de linea antes del codigo HTTP"
    }
    $code = $Raw.Substring($lastNl + 1).Trim()
    $body = $Raw.Substring(0, $lastNl).TrimEnd("`r")
    return @{ Codigo = $code; Cuerpo = $body }
}

function Require-Env($name) {
    $v = [Environment]::GetEnvironmentVariable($name, "Process")
    if (-not $v) {
        throw "Falta variable de entorno obligatoria: $name"
    }
    return $v.TrimEnd('/')
}

$base = Require-Env "STAGING_API_BASE"
$email = Require-Env "STAGING_EMAIL"
$password = Require-Env "STAGING_PASSWORD"
$ticketId = [Environment]::GetEnvironmentVariable("STAGING_TICKET_ID", "Process")
$uploadMbStr = [Environment]::GetEnvironmentVariable("STAGING_UPLOAD_MB", "Process")
$uploadMb = 9
if ($uploadMbStr) {
    $uploadMb = [int]$uploadMbStr
}
if ($uploadMb -lt 1 -or $uploadMb -ge 10) {
    throw "STAGING_UPLOAD_MB debe estar entre 1 y 9 (margen bajo limite 10 MiB de documento)."
}

Set-Location $PSScriptRoot\..

Write-Host "=== Login POST /api/auth/login ===" -ForegroundColor Cyan
# Clave JSON "contraseña" sin caracter no-ASCII en el archivo (UTF-8/PS 5.x).
$loginBody = '{"email":' + ($email | ConvertTo-Json -Compress) + ',"contrase\u00f1a":' + ($password | ConvertTo-Json -Compress) + '}'
$loginTmp = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($loginTmp, $loginBody, [System.Text.UTF8Encoding]::new($false))
try {
    $loginOut = & curl.exe -sS -w "`n%{http_code}" -X POST "$base/api/auth/login" `
        -H "Content-Type: application/json; charset=utf-8" `
        --data-binary "@$loginTmp"
} finally {
    Remove-Item -Force $loginTmp -ErrorAction SilentlyContinue
}

$loginParsed = Split-CurlRespuesta -Raw $loginOut
$loginHttp = $loginParsed.Codigo
$loginJsonRaw = $loginParsed.Cuerpo
if ($loginHttp -ne "200") {
    throw "Login fallo: HTTP $loginHttp - $loginJsonRaw"
}
$loginObj = $loginJsonRaw | ConvertFrom-Json
$token = $loginObj.accessToken
if (-not $token) {
    throw "Login OK pero accessToken ausente en JSON"
}
Write-Host "Login OK (HTTP 200)." -ForegroundColor Green

if (-not $ticketId) {
    Write-Host ""
    Write-Host "STAGING_TICKET_ID no definida: omitida subida de adjunto. Definala para probar multipart detrás del proxy." -ForegroundColor Yellow
    exit 0
}

$targetBytes = [long]$uploadMb * 1024L * 1024L
$prefix = [System.Text.Encoding]::ASCII.GetBytes("%PDF-1.4`n% smoke staging`n")
if ($targetBytes -lt $prefix.Length) {
    throw "Tamano objetivo demasiado pequeno"
}
$pdfPath = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "smoke-staging-$([Guid]::NewGuid().ToString('N')).pdf")
try {
    $fs = [System.IO.File]::Create($pdfPath)
    try {
        $fs.Write($prefix, 0, $prefix.Length)
        $remaining = $targetBytes - $prefix.Length
        $chunk = New-Object byte[] (64 * 1024)
        while ($remaining -gt 0) {
            $n = [Math]::Min($remaining, $chunk.Length)
            $fs.Write($chunk, 0, [int]$n)
            $remaining -= $n
        }
    } finally {
        $fs.Close()
    }
    Write-Host ""
    Write-Host "=== Subida POST /api/tickets/{id}/adjuntos (~$uploadMb MiB) ===" -ForegroundColor Cyan
    $upOut = & curl.exe -sS -w "`n%{http_code}" -X POST "$base/api/tickets/$ticketId/adjuntos" `
        -H "Authorization: Bearer $token" `
        -F "archivo=@$pdfPath;type=application/pdf" `
        --max-time 600
    $upParsed = Split-CurlRespuesta -Raw $upOut
    $upHttp = $upParsed.Codigo
    $upBody = $upParsed.Cuerpo
    if ($upHttp -ne "201") {
        throw "Subida fallo: HTTP $upHttp - $upBody"
    }
    Write-Host "Subida OK (HTTP 201)." -ForegroundColor Green
} finally {
    Remove-Item -Force $pdfPath -ErrorAction SilentlyContinue
}
