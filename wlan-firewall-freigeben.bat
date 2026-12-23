@echo off
title StudyForge - Windows Firewall fuer WLAN-Sync (Port 5173)
echo Pruefe Administratorrechte...
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo.
    echo [HINWEIS] Bitte diese Datei per RECHTSKLICK -> "Als Administrator ausfuehren" starten!
    echo.
    pause
    exit /b 1
)

echo Erstelle Firewall-Regel fuer StudyForge WLAN-Sync (TCP Port 5173)...
powershell -NoProfile -Command "Remove-NetFirewallRule -DisplayName 'StudyForge WLAN-Sync (Port 5173)' -ErrorAction SilentlyContinue; New-NetFirewallRule -DisplayName 'StudyForge WLAN-Sync (Port 5173)' -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow | Out-Null"

echo.
echo [OK] Port 5173 ist jetzt im lokalen WLAN freigegeben!
echo.
echo Deine aktuellen IPv4-Adressen (nutze die WLAN-/Wi-Fi-Adresse mit 192.168.x.x):
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Format-Table InterfaceAlias, IPAddress -AutoSize"
echo.
pause
