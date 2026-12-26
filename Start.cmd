@echo off
setlocal
cd /d "%~dp0"
title TeamSync
where node >nul 2>nul || goto missing
where npm.cmd >nul 2>nul || goto missing
if not exist "mock-server\node_modules\express\package.json" (
  call npm.cmd --prefix mock-server ci --no-audit --no-fund || goto failed
)
if not exist "react-app\node_modules\.bin\vite.cmd" (
  call npm.cmd --prefix react-app ci --no-audit --no-fund || goto failed
)
call npm.cmd --prefix react-app run build -- --outDir ../site || goto failed
node start.mjs %*
if errorlevel 1 goto failed
exit /b 0
:missing
echo Please install Node.js 24 LTS with npm and reopen this file.
:failed
pause
exit /b 1
