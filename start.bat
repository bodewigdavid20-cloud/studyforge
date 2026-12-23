@echo off
title KI-Lernplattform
cd /d "%~dp0"
echo Starte lokale Lernplattform (PC + WLAN-Sync auf Port 5173)...
call npm.cmd --prefix app run dev -- --host 0.0.0.0 --open
pause
