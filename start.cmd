@echo off
setlocal
cd /d "%~dp0"
set "RUNTIME=node"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >nul 2>nul
if not errorlevel 1 goto ready
set "RUNTIME=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%RUNTIME%" goto missing
"%RUNTIME%" -e "process.exit(Number(process.versions.node.split('.')[0])>=24?0:1)" >nul 2>nul
if errorlevel 1 goto missing
set "NODE_PATH=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
:ready
if not exist node_modules\react\package.json (
 call npm.cmd install
 if errorlevel 1 goto missing
)
"%RUNTIME%" build.cjs
if errorlevel 1 exit /b 1
"%RUNTIME%" launch.cjs
if errorlevel 1 echo Review verification.log or the messages above.
pause
exit /b
:missing
echo Install Node.js 24 from https://nodejs.org/ then reopen start.cmd.
echo For guest mode now, open preview.html.
pause
exit /b 1

