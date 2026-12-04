# POSTA.ps1 — lanzador de Posta (backend + frontend + navegador)
# Reemplaza a POSTA.bat. Ejecutar con: powershell -File POSTA.ps1

$ErrorActionPreference = "Stop"

$BackendDir  = "$env:USERPROFILE\Desktop\posta\backend"
$FrontendDir = "$env:USERPROFILE\Desktop\posta\frontend"
$Bun         = "$env:USERPROFILE\.bun\bin\bun.exe"
$WT          = "$env:LOCALAPPDATA\Microsoft\WindowsApps\wt.exe"

Write-Host ""
Write-Host "=== Posta: liberando puertos 8081 y 1420 ==="

$ports = 8081, 1420
foreach ($p in $ports) {
    $conns = @(Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)
    foreach ($c in $conns) {
        $procId = $c.OwningProcess
        if ($procId -and $procId -ne 0) {
            try {
                Stop-Process -Id $procId -Force -ErrorAction Stop
                Write-Host "  puerto $p`: cerrado proceso $procId"
            } catch {
                Write-Host "  puerto $p`: no se pudo cerrar el proceso $procId"
            }
        }
    }
}

$deadline = (Get-Date).AddSeconds(10)
$ok = $true
foreach ($p in $ports) {
    while ((Get-Date) -lt $deadline -and (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)) {
        Start-Sleep -Milliseconds 200
    }
    if (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue) {
        Write-Host "  ADVERTENCIA: el puerto $p sigue ocupado"
        $ok = $false
    }
}
if (-not $ok) {
    Write-Host ""
    Write-Host "No se pudieron liberar los puertos 8081 y/o 1420."
    Write-Host "Cerra los procesos manualmente o ejecuta POSTA.ps1 como administrador."
    Read-Host "Presiona Enter para salir"
    exit 1
}

Write-Host "Puertos libres. Abriendo Posta..."

if (Test-Path $WT) {
    & $WT -w 0 nt --title "Posta-backend" -d $BackendDir cmd /k "$Bun run src\index.ts" `; nt --title "Posta-frontend" -d $FrontendDir cmd /k "$Bun x vite dev --host --port 1420 --strictPort"
} else {
    Start-Process "cmd" -ArgumentList "/k", "$Bun run src\index.ts" -WorkingDirectory $BackendDir
    Start-Process "cmd" -ArgumentList "/k", "$Bun x vite dev --host --port 1420 --strictPort" -WorkingDirectory $FrontendDir
}

# Esperar a que el frontend esté disponible y abrir el navegador
Write-Host "Esperando a que el frontend arranque..."
$frontendUrl = "http://localhost:1420"
$backendUrl  = "http://localhost:8081"
$deadline = (Get-Date).AddSeconds(60)
while ((Get-Date) -lt $deadline) {
    try {
        $r = Invoke-WebRequest -Uri $frontendUrl -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
        if ($r.StatusCode -eq 200) { break }
    } catch { }
    Start-Sleep -Seconds 1
}
Start-Process $frontendUrl
Start-Process $backendUrl

Write-Host ""
Write-Host "Posta lista. Frontend: $frontendUrl | Backend: $backendUrl"
