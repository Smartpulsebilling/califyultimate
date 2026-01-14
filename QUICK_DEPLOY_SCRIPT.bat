@echo off
REM Quick Deploy Script for SmartPulseBilling.com
REM This script helps you push code and get deployment URLs

echo ================================================
echo SmartPulseBilling.com Quick Deploy
echo ================================================
echo.

REM Check if git repo is configured
echo [1/4] Checking Git repository...
git remote -v
echo.

REM Option to create new GitHub repo
echo Do you have a PUBLIC GitHub repository?
echo.
echo Option 1: Create new PUBLIC repository at https://github.com/new
echo Option 2: Make existing repo public in GitHub settings
echo.
pause

REM Get GitHub username
set /p GITHUB_USER="Enter your GitHub username: "
set /p REPO_NAME="Enter repository name (e.g., califyultimate-app): "

echo.
echo [2/4] Setting Git remote...
git remote set-url origin https://github.com/%GITHUB_USER%/%REPO_NAME%.git

echo.
echo [3/4] Pushing to GitHub...
git push -u origin main

echo.
echo [4/4] Next steps:
echo.
echo ================================================
echo RENDER DEPLOYMENT
echo ================================================
echo.
echo 1. Open: https://dashboard.render.com
echo 2. Click "New +" -^> "Blueprint"
echo 3. Select repository: %GITHUB_USER%/%REPO_NAME%
echo 4. Add environment variables (see DEPLOY_NOW_CHECKLIST.md)
echo 5. Click "Apply"
echo.
echo ================================================
echo DNS CONFIGURATION
echo ================================================
echo.
echo After Render deployment, add these DNS records:
echo.
echo Type    Name    Value
echo CNAME   api     [your-backend].onrender.com
echo CNAME   @       [your-frontend].onrender.com
echo CNAME   www     [your-frontend].onrender.com
echo.
echo ================================================
echo.
echo Full guide: DEPLOY_NOW_CHECKLIST.md
echo.
pause
