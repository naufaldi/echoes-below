@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 goto neednode
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 goto neednode
if not exist "node_modules\.bin\tsx.cmd" (
  echo Preparing Echoes Below for the first run...
  call npm ci
  if errorlevel 1 goto problem
)
if "%~1"=="--no-open" (
  call npm run play -- --no-open
) else (
  call npm run play
)
if errorlevel 1 goto problem
exit /b 0
:neednode
echo Echoes Below requires Node.js 24 or newer.
:problem
pause
exit /b 1
