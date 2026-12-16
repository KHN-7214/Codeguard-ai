@echo off
cd /d "%~dp0"
call npm.cmd ci --no-audit --no-fund || exit /b 1
call npm.cmd run build || exit /b 1
if not exist ".venv\Scripts\python.exe" (
  py -3.12 -m venv .venv || python -m venv .venv || exit /b 1
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt || exit /b 1
".venv\Scripts\python.exe" test_api.py || exit /b 1
echo Open http://127.0.0.1:8000 in your browser. Press Ctrl+C to stop.
".venv\Scripts\python.exe" -m uvicorn api:app --host 127.0.0.1 --port 8000
