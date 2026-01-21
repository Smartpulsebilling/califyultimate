@echo off
REM ===============================================
REM AUTOMATIC DEPLOYMENT TO SMARTPULSEBILLING.COM
REM ===============================================

cd /d "%~dp0"

echo.
echo ================================================
echo SmartPulseBilling.com - AUTOMATIC DEPLOYMENT
echo ================================================
echo.

REM Step 1: Ensure repository is public
echo [Step 1/5] Preparing GitHub Repository...
echo.
echo IMPORTANT: Your repository must be PUBLIC for free Render deployment.
echo.
echo Opening GitHub repository in browser...
start https://github.com/CalifyUltimate/Califyultimateaidialer/settings
echo.
echo Please:
echo   1. Scroll to bottom - "Danger Zone"
echo   2. Click "Change visibility" -^> "Make public"
echo   3. Confirm the change
echo.
timeout /t 15
echo Press any key after making repo public...
pause >nul

REM Step 2: Push latest code
echo.
echo [Step 2/5] Pushing latest code to GitHub...
git add -A
git commit -m "chore: Prepare for production deployment to smartpulsebilling.com" 2>nul
git push origin main

if errorlevel 1 (
    echo.
    echo ERROR: Failed to push to GitHub.
    echo.
    echo Please check:
    echo   - GitHub repository is public
    echo   - You have push access
    echo   - Git credentials are configured
    echo.
    pause
    exit /b 1
)

echo ✓ Code pushed successfully!

REM Step 3: Open Render for deployment
echo.
echo [Step 3/5] Opening Render.com for deployment...
timeout /t 2
start https://dashboard.render.com/select-repo?type=blueprint

echo.
echo ================================================
echo RENDER DEPLOYMENT INSTRUCTIONS
echo ================================================
echo.
echo In the Render page that just opened:
echo.
echo 1. Click "Connect GitHub" (if not connected)
echo 2. Find and select: CalifyUltimate/Califyultimateaidialer
echo 3. Render will detect render.yaml
echo 4. Click "Apply"
echo.
echo 5. Add these environment variables for BACKEND:
echo.
type nul > "%TEMP%\render_env.txt"
(
echo TWILIO_ACCOUNT_SID=your_account_sid
echo TWILIO_AUTH_TOKEN=your_auth_token
echo TWILIO_PHONE_NUMBER=your_phone_number
echo TWILIO_TWIML_APP_SID=your_twiml_app_sid
echo OPENAI_API_KEY=your_openai_key
echo TWILIO_WEBHOOK_URL=https://api.smartpulsebilling.com
echo CORS_ORIGIN=https://smartpulsebilling.com
) >> "%TEMP%\render_env.txt"

echo    Backend Environment Variables:
echo    -------------------------------
type "%TEMP%\render_env.txt"
echo    -------------------------------
echo.
echo 6. Add this environment variable for FRONTEND:
echo    VITE_API_URL=https://api.smartpulsebilling.com/api
echo.
echo Press any key after Render deployment is LIVE...
pause >nul

REM Step 4: DNS Configuration
echo.
echo [Step 4/5] Opening DNS Configuration...
echo.
echo After Render shows services as "Live", note the service URLs:
echo   - Backend:  [something].onrender.com
echo   - Frontend: [something].onrender.com
echo.
echo Now opening your domain registrar to configure DNS...
timeout /t 3

REM Try to open common domain registrars
echo.
echo Opening common domain registrars...
echo (Close the ones you don't use)
timeout /t 2
start https://dcc.godaddy.com/manage/dns
start https://ap.www.namecheap.com/domains/list/
start https://dash.cloudflare.com/

echo.
echo ================================================
echo DNS RECORDS TO ADD
echo ================================================
echo.
echo Add these 3 CNAME records in your DNS management:
echo.
echo Type    Name    Value
echo -----   ----    -------------------------
echo CNAME   api     [backend-url].onrender.com
echo CNAME   @       [frontend-url].onrender.com
echo CNAME   www     [frontend-url].onrender.com
echo.
echo Replace [backend-url] and [frontend-url] with actual Render URLs!
echo.
echo Press any key after adding DNS records...
pause >nul

REM Step 5: Add custom domains in Render
echo.
echo [Step 5/5] Adding custom domains to Render...
echo.
echo Back in Render dashboard:
echo.
echo For BACKEND service:
echo   1. Click on "califyultimate-backend"
echo   2. Settings -^> Custom Domains
echo   3. Add: api.smartpulsebilling.com
echo.
echo For FRONTEND service:
echo   1. Click on "califyultimate-frontend"
echo   2. Settings -^> Custom Domains
echo   3. Add: smartpulsebilling.com
echo   4. Add: www.smartpulsebilling.com
echo.
timeout /t 2
start https://dashboard.render.com

echo.
echo Press any key after adding custom domains...
pause >nul

REM Final step: Twilio webhooks
echo.
echo ================================================
echo FINAL STEP: UPDATE TWILIO WEBHOOKS
echo ================================================
echo.
echo Opening Twilio Console...
timeout /t 2
start https://console.twilio.com/us1/develop/phone-numbers/manage/incoming

echo.
echo Update these webhook URLs in Twilio:
echo.
echo Phone Number Configuration:
echo   Voice URL: https://api.smartpulsebilling.com/api/webhooks/twilio/call
echo   SMS URL:   https://api.smartpulsebilling.com/api/messages/webhooks/twilio/sms
echo.
echo Press any key to complete deployment...
pause >nul

REM Test deployment
echo.
echo ================================================
echo TESTING DEPLOYMENT
echo ================================================
echo.
echo Opening your live application...
timeout /t 5

start https://smartpulsebilling.com
timeout /t 2
start https://api.smartpulsebilling.com/api/webhooks/health

echo.
echo ================================================
echo ✓ DEPLOYMENT COMPLETE!
echo ================================================
echo.
echo Your app should be live at:
echo   Frontend: https://smartpulsebilling.com
echo   Backend:  https://api.smartpulsebilling.com
echo.
echo If DNS hasn't propagated yet (10-60 min), you may see errors.
echo Check status at: https://dnschecker.org
echo.
echo ================================================
echo.
pause
