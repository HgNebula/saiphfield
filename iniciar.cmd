@echo off
rem Doble clic para encender todo (API .NET + web Angular) y abrir el navegador.
rem Llama a iniciar.ps1 saltandose el bloqueo de scripts SOLO para ese archivo (no cambia la configuracion de Windows).
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar.ps1"
pause
