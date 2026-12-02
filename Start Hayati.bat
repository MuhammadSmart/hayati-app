@echo off
rem Opens Hayati on this computer without internet: a small local server, then the browser.
rem Keep this window open while you use the app; close it to stop.
cd /d "%~dp0"
start "Hayati server" /min python -m http.server 8790 --bind 127.0.0.1
timeout /t 2 /nobreak >nul
start "" http://localhost:8790/
