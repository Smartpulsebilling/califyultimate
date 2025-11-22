@echo off
echo ========================================
echo  PUSH CALIFYULTIMATE TO GITHUB
echo ========================================
echo.

cd /d "%~dp0"

echo [1/7] Checking git status...
git status
echo.

echo [2/7] Adding remote repository...
git remote add origin https://github.com/CalifyUltimate/Califyultimateaidialer.git 2>nul
if errorlevel 1 (
    echo Remote already exists, updating URL...
    git remote set-url origin https://github.com/CalifyUltimate/Califyultimateaidialer.git
)
echo.

echo [3/7] Verifying remote...
git remote -v
echo.

echo [4/7] Staging all files...
git add .
echo.

echo [5/7] Creating commit...
git commit -m "feat: CalifyUltimate AI Dialer - Production Ready - Complete multi-tenant SaaS with AI calling, fixed conference bridge, recordings, transcriptions, and full deployment guide"
echo.

echo [6/7] Pushing to GitHub (main branch)...
echo.
echo You may be prompted for GitHub credentials:
echo - Username: your-github-username
echo - Password: use your Personal Access Token (not your GitHub password!)
echo.
echo Generate token at: https://github.com/settings/tokens
echo.

git push -u origin main

if errorlevel 1 (
    echo.
    echo ========================================
    echo  PUSH FAILED - Trying alternate methods
    echo ========================================
    echo.
    echo Attempting to pull first...
    git pull origin main --allow-unrelated-histories
    echo.
    echo Pushing again...
    git push -u origin main
)

echo.
echo ========================================
echo  DONE!
echo ========================================
echo.
echo Check your repository:
echo https://github.com/CalifyUltimate/Califyultimateaidialer
echo.
pause
