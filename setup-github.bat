@echo off
echo ========================================
echo GitHub Setup and Push Script
echo ========================================
echo.

set /p username="Enter your GitHub username: "
set /p reponame="Enter repository name (default: Califyultimateaidialer): "

if "%reponame%"=="" set reponame=Califyultimateaidialer

echo.
echo Setting remote to: https://github.com/%username%/%reponame%.git
git remote set-url origin https://github.com/%username%/%reponame%.git

echo.
echo Attempting to push to GitHub...
echo (You may need to enter your Personal Access Token as password)
echo Generate token at: https://github.com/settings/tokens
echo.

git push -u origin main

if %ERRORLEVEL% EQU 0 (
    echo.
    echo ========================================
    echo SUCCESS! Code pushed to GitHub!
    echo ========================================
    echo.
    echo Next step: Deploy to Render.com
    echo 1. Go to https://render.com
    echo 2. Click "New" -^> "Blueprint"
    echo 3. Select your repository: %reponame%
    echo 4. Click "Apply"
    echo.
    echo See DEPLOYMENT_STATUS.md for complete instructions
) else (
    echo.
    echo ========================================
    echo FAILED to push to GitHub
    echo ========================================
    echo.
    echo Common issues:
    echo 1. Repository doesn't exist - create it at https://github.com/new
    echo 2. Need authentication - use Personal Access Token
    echo 3. Wrong username/repo name - check and try again
    echo.
    echo See DEPLOYMENT_STATUS.md for help
)

pause
