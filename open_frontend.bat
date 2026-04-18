@echo off
echo =============================================
echo   StockMaster - Opening Frontend
echo =============================================
echo.
echo [INFO] Opening frontend in your default browser...
echo [INFO] Make sure the backend is running first!
echo.
start "" "%~dp0frontend\index.html"
echo [DONE] Frontend opened.
pause
