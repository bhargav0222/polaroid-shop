@echo off
title PolaroidSnapzz - Mini Polaroid Generator (12 per Sheet)
cd /d "%~dp0"
echo.
echo ==============================================================
echo    PolaroidSnapzz - Generating Mini Polaroids (12 / A4 Sheet)
echo ==============================================================
echo.
node generate.js --mini
echo.
pause
