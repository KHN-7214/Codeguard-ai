@echo off
setlocal
cd /d "%~dp0"
echo Close any older CodeGuard server with Ctrl+C before starting.
call npm.cmd run lab -- --open
if errorlevel 1 pause
