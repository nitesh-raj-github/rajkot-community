@echo off
setlocal
set "PROJECT_DIR=%~dp0"
set "TEMP=%PROJECT_DIR%.tmp"
set "TMP=%TEMP%"
if exist "%PROJECT_DIR%.tools\node-v26.13.1\node.exe" set "PATH=%PROJECT_DIR%.tools\node-v26.13.1;%PATH%"
if exist "%PROJECT_DIR%.tools\pnpm\pnpm.cmd" (
  call "%PROJECT_DIR%.tools\pnpm\pnpm.cmd" dev
) else (
  cd /d "%PROJECT_DIR%"
  pnpm dev
)
