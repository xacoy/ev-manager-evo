@echo off
chcp 65001 >nul
pushd "%~dp0"
if errorlevel 1 (
    echo No se pudo acceder a la carpeta del script: %~dp0
    pause
    exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0Agregar-UsuarioAGrupo.ps1"
echo.
echo El script ha terminado con codigo %errorlevel%. Revisa el mensaje de arriba.
pause
popd
