@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo === Rusty's Retirement 배치도 데이터 갱신 ===
python "%~dp0export_layout.py"
python "%~dp0export_master_layout.py"
echo.
echo 완료.
echo   권장: open-layout.bat  (로컬 서버 + 브라우저 자동 열기)
echo   또는: master-layout.html + master-layout-data.js 가 같은 폴더에 있어야 함
pause
