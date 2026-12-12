@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js LTS bulunamadi. Once Node.js LTS kurun: https://nodejs.org/
  pause
  exit /b 1
)
where npm >nul 2>nul
if errorlevel 1 (
  echo npm bulunamadi. Node.js kurulumunuzu kontrol edin.
  pause
  exit /b 1
)
if not exist "node_modules\electron\dist\electron.exe" (
  echo Ilk kurulum: gerekli uygulama paketleri indiriliyor...
  call npm ci
  if errorlevel 1 (
    echo Paket kurulumu basarisiz. Internet baglantisini ve Node.js surumunu kontrol edin.
    pause
    exit /b 1
  )
)
call npm start
if errorlevel 1 (
  echo Uygulama acilamadi. Komut penceresindeki hata mesajini kontrol edin.
  pause
  exit /b 1
)
endlocal
