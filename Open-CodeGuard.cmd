@echo off
setlocal
cd /d "%~dp0"
if /i "%~1"=="server" goto server
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -c "import asyncio,webbrowser,serve_local as app; url='http://127.0.0.1:8000/'; asyncio.run(app.verify(url)); webbrowser.open(url)" 2>nul
  if not errorlevel 1 exit /b 0
)
start "CodeGuard local server - keep open" "%ComSpec%" /d /c call "%~f0" server
exit /b
:server
echo Keep this window open while using CodeGuard. Minimize it if you like.
call npm.cmd run lab -- --open
if errorlevel 1 (
  echo Startup failed. Check the first error above.
  pause
)
