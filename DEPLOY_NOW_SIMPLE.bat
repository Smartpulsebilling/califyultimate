@echo off
REM SmartPulseBilling.com - One-Click Deployment
REM Just double-click this file to deploy!

echo ========================================
echo SmartPulseBilling.com Deployment
echo ========================================
echo.
echo This will deploy to: 151.241.228.160
echo Domain: smartpulsebilling.com
echo.
echo You will need to enter the VPS password when prompted:
echo Password: Jg6+Ji%su8
echo.
pause

echo.
echo [1/3] Uploading deployment script...
scp deployment\deploy-smartpulsebilling.sh root@151.241.228.160:/root/

echo.
echo [2/3] Making script executable...
ssh root@151.241.228.160 "chmod +x /root/deploy-smartpulsebilling.sh"

echo.
echo [3/3] Running deployment (this will take 10-15 minutes)...
echo.
echo IMPORTANT: When the script asks you to upload files, it will pause.
echo At that point, open a NEW Command Prompt and run these commands:
echo.
echo   cd c:\Users\hp\Desktop\aidialer
echo   scp -r backend root@151.241.228.160:/var/www/aidialer/
echo   scp -r frontend root@151.241.228.160:/var/www/aidialer/
echo   scp -r deployment root@151.241.228.160:/var/www/aidialer/
echo.
echo Then press Enter in the deployment script to continue.
echo.
pause

ssh root@151.241.228.160 "bash /root/deploy-smartpulsebilling.sh"

echo.
echo ========================================
echo DEPLOYMENT COMPLETE!
echo ========================================
echo.
echo Your app is live at: https://smartpulsebilling.com
echo.
echo Next: Update Twilio webhook to:
echo https://smartpulsebilling.com/api/webhooks/twilio/call
echo.
pause
