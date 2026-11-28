@echo off
rem Espanol para Papa - removes the app files and shortcuts (learning progress inside Chrome is not touched)
setlocal
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\uninstall.ps1"
if errorlevel 1 pause
