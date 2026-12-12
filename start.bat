@echo off
rem Kooftzim (Koftzim u'Mitkofefim) launcher: starts the local server and opens Chrome full screen.
rem Usage: start.bat            -> opens the game
rem        start.bat perf.html  -> opens a specific page (e.g. the performance test)
setlocal
cd /d "%~dp0"
set "PORT=8765"
set "PAGE=%~1"
if "%PAGE%"=="" set "PAGE=index.html"

rem Start the server only if it is not already running.
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://localhost:%PORT%/ping | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  start "Kooftzim server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1" -Port %PORT%
  powershell -NoProfile -Command "for ($i=0; $i -lt 20; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://localhost:%PORT%/ping | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 300 } }; exit 1"
  if errorlevel 1 (
    echo The local server did not start. See the "Kooftzim server" window.
    pause
    exit /b 1
  )
)

set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo Chrome was not found. Open http://localhost:%PORT%/%PAGE% manually.
  pause
  exit /b 1
)

rem A separate Chrome profile, so the flags apply even when Chrome is already open,
rem and the camera permission is remembered for this game only.
start "" "%CHROME%" --user-data-dir="%LocalAppData%\KooftzimChrome" --no-first-run --no-default-browser-check ^
  --start-fullscreen --autoplay-policy=no-user-gesture-required "http://localhost:%PORT%/%PAGE%"
endlocal
