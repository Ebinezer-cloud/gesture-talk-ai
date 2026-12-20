@echo off
cd /d "%~dp0"
title GestureTalk AI
echo Starting GestureTalk AI...
where py >nul 2>nul && (py -3 serve.py & goto :end)
where python >nul 2>nul && (python serve.py & goto :end)
echo.
echo Python was not found, opening the app directly instead.
start "" "%~dp0index.html"
:end
pause
