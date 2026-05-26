@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Rusty's Retirement - 게임 연동

echo === 게임 연동 시작 ===
python "%~dp0game_bridge.py" run
if errorlevel 1 goto err

echo.
echo 세이브 자동 갱신을 켜려면 이 창에서:
echo   python game_bridge.py watch
echo.
choice /C YN /M "지금 세이브 감시를 켤까요"
if errorlevel 2 goto end
python "%~dp0game_bridge.py" watch
goto end

:err
pause
exit /b 1

:end
