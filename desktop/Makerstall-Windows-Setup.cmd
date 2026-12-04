@echo off
setlocal
rem Makerstall for Windows.
rem Puts Makerstall in the Start menu and opens it in its own window (no tabs, no address bar).
rem It downloads nothing and installs no program: the window is Microsoft Edge, which is part of Windows
rem (or Chrome when Edge is missing), opened on https://juw12.github.io/makerstall/
rem
rem   Makerstall-Windows-Setup.cmd              add the Start menu entry and open Makerstall
rem   Makerstall-Windows-Setup.cmd /shortcut    add the Start menu entry only
rem   Makerstall-Windows-Setup.cmd /uninstall   remove the Start menu entry

set "MAKERSTALL_URL=https://juw12.github.io/makerstall/"
set "MAKERSTALL_LINK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Makerstall.lnk"

if /i "%~1"=="/uninstall" (
  if exist "%MAKERSTALL_LINK%" del "%MAKERSTALL_LINK%"
  echo Makerstall was removed from the Start menu.
  exit /b 0
)

set "MAKERSTALL_BROWSER="
for %%P in (
  "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
  "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
  "%ProgramFiles%\Google\Chrome\Application\chrome.exe"
  "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
  "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
) do if not defined MAKERSTALL_BROWSER if exist "%%~P" set "MAKERSTALL_BROWSER=%%~P"

if not defined MAKERSTALL_BROWSER (
  echo Edge and Chrome were not found, so Makerstall opens in your usual browser instead.
  start "" "%MAKERSTALL_URL%"
  exit /b 0
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$link = (New-Object -ComObject WScript.Shell).CreateShortcut($env:MAKERSTALL_LINK); $link.TargetPath = $env:MAKERSTALL_BROWSER; $link.Arguments = '--app=' + $env:MAKERSTALL_URL; $link.Description = 'Makerstall: every maker gets a stall'; $link.Save()"
if errorlevel 1 (
  echo The Start menu entry could not be made. Makerstall still opens now.
) else (
  echo Makerstall is in the Start menu.
)

if /i "%~1"=="/shortcut" exit /b 0
start "" "%MAKERSTALL_BROWSER%" --app=%MAKERSTALL_URL%
exit /b 0
