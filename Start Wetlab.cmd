@echo off
setlocal
pushd "%~dp0" || exit /b 1
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 24 from https://nodejs.org/ and open this file again.
  pause
  exit /b 1
)
call npm.cmd start -- --open
if errorlevel 1 pause
popd
