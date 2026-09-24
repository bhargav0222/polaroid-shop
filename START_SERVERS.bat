@echo off
title PolaroidSnap - Startup
echo.
echo  ======================================
echo   PolaroidSnap - Starting All Servers
echo  ======================================
echo.

cd /d "%~dp0"

echo  [1/2] Starting Backend API Server (Port 5000)...
start "PolaroidSnap - Backend API" cmd /k "node server/index.js"

timeout /t 2 /nobreak >nul

echo  [2/2] Starting Frontend Dev Server (Port 3000)...
start "PolaroidSnap - Frontend" cmd /k "npx vite --port 3000"

timeout /t 3 /nobreak >nul

echo.
echo  ==========================================
echo   Both servers are starting up!
echo   
echo   Customer Website:  http://localhost:3000
echo   Admin Dashboard:   http://localhost:3000 (click Admin)
echo   Admin Password:    (Check .env or backend console)
echo  ==========================================
echo.

start "" "http://localhost:3000"
pause
