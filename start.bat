@echo off
rem OmeriLand launcher: starts the local server and opens the browser full screen.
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

rem Edge first: it has a natural Hebrew woman's voice. Chrome is used if Edge is missing,
rem or when asked for:  start.bat index.html chrome
set "BROWSER="
set "PROFILE=%LocalAppData%\OmeriLandEdge"
if /i not "%~2"=="chrome" (
  if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
  if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
)
if defined BROWSER goto open
set "PROFILE=%LocalAppData%\KooftzimChrome"
set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" set "BROWSER=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%BROWSER%" (
  echo Edge / Chrome was not found. Open http://localhost:%PORT%/%PAGE% manually.
  pause
  exit /b 1
)

:open
rem A separate browser profile, so the flags apply even when the browser is already open,
rem and the camera permission is remembered for this game only.
start "" "%BROWSER%" --user-data-dir="%PROFILE%" --no-first-run --no-default-browser-check ^
  --start-fullscreen --autoplay-policy=no-user-gesture-required "http://localhost:%PORT%/%PAGE%"
endlocal
