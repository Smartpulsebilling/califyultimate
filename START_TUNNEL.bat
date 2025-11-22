@echo off
echo ========================================
echo   CalifyUltimate Localtunnel Starter
echo ========================================
echo.
echo This will start a localtunnel on port 3000
echo Keep this window open while testing!
echo.
echo Starting localtunnel...
echo.

npx localtunnel --port 3000

echo.
echo Tunnel closed. Press any key to exit...
pause >nul
