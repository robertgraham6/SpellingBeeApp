@echo off
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo Node.js is not installed or not in PATH.
  echo Please install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

call node scripts\setup.mjs
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo Setup encountered an error. See the message above.
  pause
  exit /b 1
)

pause
