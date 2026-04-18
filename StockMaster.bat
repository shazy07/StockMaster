@echo off
title StockMaster - Sanitary Showroom Inventory
echo =============================================
echo   StockMaster - Starting App
echo =============================================
echo.

cd /d "%~dp0backend"

REM Copy .env.example to .env if .env doesn't exist
if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo [INFO] Created .env from .env.example (SQLite mode enabled)
)

REM Check and install dependencies if needed
python -c "import fastapi; import uvicorn" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Installing Python dependencies...
    pip install -r requirements.txt
)

echo [INFO] Starting Backend Server...
REM Start backend in background using Start-Process to keep it in a separate minimal window
start "StockMaster Backend" cmd /c "python -m uvicorn app.main:app --reload --port 8000"

echo [INFO] Waiting 4 seconds for server to boot...
timeout /t 4 /nobreak >nul

echo [INFO] Opening Frontend in Default Browser...
start "" "%~dp0frontend\index.html"

echo.
echo =============================================
echo   All systems go!
echo   Close this window safely, but keep the
echo   "StockMaster Backend" black window open 
echo   for the system to keep running.
echo =============================================
pause
