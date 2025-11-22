@echo off
echo ========================================
echo  CalifyUltimate - Starting Servers
echo ========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed!
    echo Please install Node.js from: https://nodejs.org/
    pause
    exit /b 1
)

echo [1/4] Checking Node.js version...
node --version
echo.

echo [2/4] Starting Backend Server...
start "CalifyUltimate - Backend Server" cmd /k "cd /d %~dp0backend && echo Installing dependencies... && npm install && echo. && echo Starting backend... && npm run dev"

echo Waiting 5 seconds for backend to initialize...
timeout /t 5 /nobreak >nul

echo [3/4] Starting Frontend Server...
start "CalifyUltimate - Frontend Server" cmd /k "cd /d %~dp0frontend && echo Installing dependencies... && npm install && echo. && echo Starting frontend... && npm run dev"

echo.
echo [4/4] Opening Browser...
timeout /t 8 /nobreak >nul
start http://localhost:5173

echo.
echo ========================================
echo  Servers Started Successfully!
echo ========================================
echo.
echo Backend:  http://localhost:3000
echo Frontend: http://localhost:5173
echo.
echo Two terminal windows have opened:
echo - Terminal 1: Backend Server (keep open)
echo - Terminal 2: Frontend Server (keep open)
echo.
echo Your browser should open automatically.
echo If not, go to: http://localhost:5173
echo.
echo To stop servers: Close both terminal windows
echo ========================================
pause
