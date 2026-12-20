# iniciar.ps1: enciende todo el sistema para desarrollo y abre el navegador.
#   1. La API en .NET (http://localhost:5080)   -> en una ventana propia
#   2. La web en Angular (http://localhost:4200) -> en otra ventana propia
#   3. Espera a que respondan y abre http://localhost:4200
# Para apagar todo: cierra esas dos ventanas.
#
# Requisitos: .NET SDK instalado y el servicio de SQL Server (instancia SQLEXPRESS) encendido (arranca solo con Windows).

$raiz = $PSScriptRoot
$dotnet = 'C:\Program Files\dotnet\dotnet.exe'
if (-not (Test-Path $dotnet)) { $dotnet = 'dotnet' }

# ¿Ya hay algo encendido en esos puertos? Se avisa en vez de arrancar un duplicado que fallaría.
function Puerto-Ocupado($puerto) {
    return [bool](Get-NetTCPConnection -LocalPort $puerto -State Listen -ErrorAction SilentlyContinue)
}

if (Puerto-Ocupado 5080) {
    Write-Host 'La API ya está encendida en el puerto 5080: no se vuelve a arrancar.' -ForegroundColor Yellow
} else {
    Write-Host 'Encendiendo la API (.NET)...'
    $ordenApi = "`$env:ASPNETCORE_ENVIRONMENT='Development'; Set-Location '$raiz'; " +
                "& '$dotnet' run --project src/SaiphField.Api --no-launch-profile --urls http://localhost:5080"
    Start-Process powershell -ArgumentList '-NoExit', '-Command', $ordenApi
}

if (Puerto-Ocupado 4200) {
    Write-Host 'La web ya está encendida en el puerto 4200: no se vuelve a arrancar.' -ForegroundColor Yellow
} else {
    Write-Host 'Encendiendo la web (Angular)...'
    # npm.cmd / npx.cmd (y no npm / npx) porque PowerShell bloquea los .ps1 que vienen con Node.
    # La primera vez no existe la carpeta node_modules: se instalan las dependencias.
    $ordenWeb = "Set-Location '$raiz\web'; if (-not (Test-Path node_modules)) { npm.cmd install }; npx.cmd ng serve"
    Start-Process powershell -ArgumentList '-NoExit', '-Command', $ordenWeb
}

# Esperar (hasta 3 minutos) a que las dos respondan.
Write-Host 'Esperando a que todo esté listo...'
$limite = (Get-Date).AddMinutes(3)
$listo = $false
while ((Get-Date) -lt $limite) {
    try {
        $api = (Invoke-WebRequest 'http://localhost:5080/swagger/v1/swagger.json' -UseBasicParsing -TimeoutSec 3).StatusCode
        $web = (Invoke-WebRequest 'http://localhost:4200/' -UseBasicParsing -TimeoutSec 3).StatusCode
        if ($api -eq 200 -and $web -eq 200) { $listo = $true; break }
    } catch { }
    Start-Sleep -Seconds 2
}

if ($listo) {
    Write-Host 'Listo. Abriendo http://localhost:4200  (coordinador / coordinador1234)' -ForegroundColor Green
    Start-Process 'http://localhost:4200'
} else {
    Write-Host 'Pasaron 3 minutos y algo no respondió. Mira los mensajes de las dos ventanas que se abrieron.' -ForegroundColor Red
}
