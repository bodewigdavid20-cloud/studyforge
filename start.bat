@echo off
title KI-Lernplattform
cd /d "%~dp0"
echo Starte lokale Lernplattform...
call npm.cmd --prefix app run dev -- --open
pause
