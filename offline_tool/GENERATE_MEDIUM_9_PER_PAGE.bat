@echo off
title PolaroidSnapzz - Medium Polaroid Generator (9 per Sheet)
cd /d "%~dp0"
echo.
echo ==============================================================
echo    PolaroidSnapzz - Generating Medium Polaroids (9 / A4 Sheet)
echo    (Bigger Photos: 55 x 63 mm | Card: 63 x 88 mm)
echo ==============================================================
echo.
node generate.js --medium
echo.
pause
