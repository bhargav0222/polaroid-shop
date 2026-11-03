@echo off
title PolaroidSnapzz - Nano Phone Case Polaroid Generator (56 per Sheet)
cd /d "%~dp0"
echo.
echo =========================================================================
echo    PolaroidSnapzz - Generating Nano Phone Case Polaroids (56 / Sheet)
echo =========================================================================
echo.
node generate.js --nano
echo.
pause
