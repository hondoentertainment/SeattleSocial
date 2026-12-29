@echo off
REM Installs, builds and starts SeattleSocial at http://localhost:3001
cd /d "%~dp0"
call npm run setup || exit /b 1
call npm run build || exit /b 1
call npm start
