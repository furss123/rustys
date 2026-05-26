@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo [1/3] 세이브에서 배치 데이터 생성...
python "%~dp0export_layout.py"
if errorlevel 1 goto err
python "%~dp0export_master_layout.py"
if errorlevel 1 goto err

echo [2/3] 로컬 서버 시작 (포트 8765)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8765" ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
start "RustysLayoutServer" /MIN cmd /c "cd /d %~dp0 && python -m http.server 8765"
timeout /t 2 /nobreak >nul

echo [3/3] 브라우저에서 열기...
start "" "http://127.0.0.1:8765/master-layout.html"
echo.
echo 완료. 서버는 백그라운드에서 실행 중입니다.
echo 종료: 작업 관리자에서 RustysLayoutServer 창 닫기
goto end

:err
echo 오류 발생. Python 설치 및 세이브 경로를 확인하세요.
pause
exit /b 1

:end
