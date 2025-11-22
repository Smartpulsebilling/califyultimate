@echo off
echo ========================================
echo  CalifyUltimate - First Time Setup
echo ========================================
echo.

REM Check Node.js
echo [1/6] Checking Node.js...
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js not found!
    echo Please install from: https://nodejs.org/
    pause
    exit /b 1
)
node --version
echo [OK] Node.js is installed
echo.

REM Check npm
echo [2/6] Checking npm...
where npm >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm not found!
    pause
    exit /b 1
)
npm --version
echo [OK] npm is installed
echo.

REM Install backend dependencies
echo [3/6] Installing backend dependencies...
cd /d %~dp0backend
if not exist "node_modules" (
    echo Installing packages... This may take a few minutes.
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Backend npm install failed!
        pause
        exit /b 1
    )
    echo [OK] Backend dependencies installed
) else (
    echo [SKIP] Backend dependencies already installed
)
echo.

REM Install frontend dependencies
echo [4/6] Installing frontend dependencies...
cd /d %~dp0frontend
if not exist "node_modules" (
    echo Installing packages... This may take a few minutes.
    call npm install
    if %ERRORLEVEL% NEQ 0 (
        echo [ERROR] Frontend npm install failed!
        pause
        exit /b 1
    )
    echo [OK] Frontend dependencies installed
) else (
    echo [SKIP] Frontend dependencies already installed
)
echo.

REM Setup database
echo [5/6] Setting up database...
cd /d %~dp0backend
echo.
echo IMPORTANT: Make sure PostgreSQL is installed and running!
echo Default connection: postgresql://postgres:password@localhost:5432/califyultimate
echo.
echo If you haven't installed PostgreSQL:
echo 1. Download from: https://www.postgresql.org/download/windows/
echo 2. Install with password: password
echo 3. Then run this setup again
echo.
choice /C YN /M "Is PostgreSQL installed and running"
if %ERRORLEVEL% EQU 2 (
    echo.
    echo Please install PostgreSQL first, then run SETUP.bat again.
    pause
    exit /b 0
)

echo.
echo Running database migrations...
call npx prisma migrate dev --name init
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [WARNING] Database migration failed!
    echo This is normal if PostgreSQL is not running.
    echo.
    echo To fix:
    echo 1. Install PostgreSQL: https://www.postgresql.org/download/windows/
    echo 2. Make sure it's running
    echo 3. Run SETUP.bat again
    echo.
) else (
    echo [OK] Database migrations complete
)
echo.

echo Generating Prisma client...
call npx prisma generate
if %ERRORLEVEL% EQU 0 (
    echo [OK] Prisma client generated
)
echo.

REM Final check
echo [6/6] Setup complete!
echo.
echo ========================================
echo  Next Steps:
echo ========================================
echo.
echo 1. Double-click START-SERVERS.bat to start both servers
echo 2. Browser will open to http://localhost:5173
echo 3. Click "Sign Up" to create your first account
echo 4. Explore your dashboard!
echo.
echo ========================================
echo.
pause
