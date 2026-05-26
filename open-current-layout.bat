@echo off
cd /d "%~dp0"
python export_current_layout.py
echo Open http://127.0.0.1:8765/current-layout.html
start "" "http://127.0.0.1:8765/current-layout.html"
python -m http.server 8765
