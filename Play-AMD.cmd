@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "runtime=%~dp0victory.exe"
if not exist "%runtime%" set "runtime=%~dp0target\release\victory.exe"
if not exist "%runtime%" (
  echo Put the release's victory.exe beside Play-AMD.cmd. 1>&2
  exit /b 2
)
set "game=%~1"
if not defined game set "game=%~dp0game\game_scarlett_master.exe"
if not exist "%game%" (
  echo Place your own game files in the game folder, or drag game_scarlett_master.exe onto Play-AMD.cmd. 1>&2
  exit /b 2
)
"%runtime%" play --series-s --dlss off --no-framegen-ready --fps 30 ^
  --set VICTORY_MENU_FILE=mygame-amd-settings.txt ^
  --set VICTORY_BVH_BUILDER=0 ^
  "%game%"
exit /b %errorlevel%
