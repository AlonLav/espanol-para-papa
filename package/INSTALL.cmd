@echo off
rem Espanol para Papa - double-click to install or update. Runs the readable script setup\install.ps1
setlocal
cd /d "%~dp0"
if not exist "%~dp0setup\install.ps1" (
  echo Please extract the whole ZIP file first ^(right click - Extract All^), then run INSTALL.cmd again.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup\install.ps1"
if errorlevel 1 pause
