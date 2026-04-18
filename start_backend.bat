@echo off
echo =============================================
echo   StockMaster - Starting Backend Server
echo =============================================
echo.

cd /d "%~dp0backend"

REM Copy .env.example to .env if .env doesn't exist
if not exist ".env" (
    copy ".env.example" ".env"
    echo [INFO] Created .env from .env.example (SQLite mode enabled)
)

REM Install dependencies if needed
python -c "import fastapi" >nul 2>&1
if errorlevel 1 (
    echo [INFO] Installing Python dependencies...
    pip install -r requirements.txt
)

echo.
echo [INFO] Starting FastAPI server at http://localhost:8000
echo [INFO] API docs at http://localhost:8000/docs
echo.

REM Use python -m uvicorn to avoid PATH issues
python -m uvicorn app.main:app --reload --port 8000

pause
