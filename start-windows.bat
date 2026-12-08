@echo off
cd /d "%~dp0"

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
  echo Node.js is not installed or not in PATH.
  echo Please install Node.js LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

if not exist "dist\index.html" (
  echo No production build found yet. Running setup first...
  call node scripts\setup.mjs
  if %ERRORLEVEL% NEQ 0 (
    pause
    exit /b 1
  )
)

echo Starting Spelling Bee Trainer server on http://localhost:3000 ...
echo Press Ctrl+C to stop the server.
echo.
call node scripts\serve.mjs
pause
