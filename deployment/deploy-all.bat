@echo off
REM CalifyUltimate - Windows Automated Deployment
REM This script handles everything automatically

setlocal enabledelayedexpansion

echo ============================================================
echo CalifyUltimate - Automated Deployment to VPS
echo ============================================================
echo.

REM Get domain from user
set /p DOMAIN="Enter your domain name (e.g., example.com): "
if "%DOMAIN%"=="" (
    echo Error: Domain name is required!
    pause
    exit /b 1
)

set VPS_IP=5.180.174.117
set VPS_USER=root
set VPS_PASS=uT_6qXFq05

echo.
echo Configuration:
echo   VPS IP: %VPS_IP%
echo   Domain: %DOMAIN%
echo.
echo Press any key to start deployment...
pause > nul

echo.
echo [1/5] Creating deployment package...

REM Create temporary deployment script
echo #!/bin/bash > temp_deploy.sh
echo set -e >> temp_deploy.sh
echo DOMAIN="%DOMAIN%" >> temp_deploy.sh
echo. >> temp_deploy.sh
echo echo "========================================" >> temp_deploy.sh
echo echo "Starting VPS Setup..." >> temp_deploy.sh
echo echo "========================================" >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Update and install packages >> temp_deploy.sh
echo apt-get update ^&^& apt-get upgrade -y >> temp_deploy.sh
echo curl -fsSL https://deb.nodesource.com/setup_18.x ^| bash - >> temp_deploy.sh
echo apt-get install -y nodejs postgresql postgresql-contrib nginx ufw >> temp_deploy.sh
echo npm install -g pm2 >> temp_deploy.sh
echo apt-get install -y certbot python3-certbot-nginx >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Start PostgreSQL >> temp_deploy.sh
echo systemctl start postgresql >> temp_deploy.sh
echo systemctl enable postgresql >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Create database >> temp_deploy.sh
echo sudo -u postgres psql -c "CREATE DATABASE califyultimate;" >> temp_deploy.sh
echo sudo -u postgres psql -c "CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';" >> temp_deploy.sh
echo sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;" >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Configure firewall >> temp_deploy.sh
echo ufw --force reset >> temp_deploy.sh
echo ufw default deny incoming >> temp_deploy.sh
echo ufw default allow outgoing >> temp_deploy.sh
echo ufw allow ssh >> temp_deploy.sh
echo ufw allow 80/tcp >> temp_deploy.sh
echo ufw allow 443/tcp >> temp_deploy.sh
echo ufw --force enable >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Create directories >> temp_deploy.sh
echo mkdir -p /var/www/aidialer >> temp_deploy.sh
echo. >> temp_deploy.sh
echo echo "VPS setup complete!" >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Configure backend >> temp_deploy.sh
echo cd /var/www/aidialer/backend >> temp_deploy.sh
echo cp ../deployment/.env.production .env >> temp_deploy.sh
echo sed -i "s/yourdomain.com/$DOMAIN/g" .env >> temp_deploy.sh
echo JWT_SECRET=$(openssl rand -base64 64 ^| tr -d '\n') >> temp_deploy.sh
echo sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$JWT_SECRET/g" .env >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Update Nginx config >> temp_deploy.sh
echo sed -i "s/yourdomain.com/$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Install backend >> temp_deploy.sh
echo cd /var/www/aidialer/backend >> temp_deploy.sh
echo npm install --production >> temp_deploy.sh
echo npx prisma generate >> temp_deploy.sh
echo npx prisma migrate deploy >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Build frontend >> temp_deploy.sh
echo cd /var/www/aidialer/frontend >> temp_deploy.sh
echo npm install >> temp_deploy.sh
echo VITE_API_URL=https://$DOMAIN npm run build >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Start backend >> temp_deploy.sh
echo cd /var/www/aidialer/backend >> temp_deploy.sh
echo pm2 delete califyultimate-backend 2^>^/dev^/null ^|^| true >> temp_deploy.sh
echo pm2 start npm --name califyultimate-backend -- start >> temp_deploy.sh
echo pm2 save >> temp_deploy.sh
echo pm2 startup >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Configure Nginx >> temp_deploy.sh
echo cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate >> temp_deploy.sh
echo ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/ >> temp_deploy.sh
echo rm -f /etc/nginx/sites-enabled/default >> temp_deploy.sh
echo nginx -t >> temp_deploy.sh
echo systemctl reload nginx >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Wait for DNS >> temp_deploy.sh
echo echo "Waiting 30 seconds for DNS propagation..." >> temp_deploy.sh
echo sleep 30 >> temp_deploy.sh
echo. >> temp_deploy.sh
echo # Set up SSL >> temp_deploy.sh
echo certbot --nginx --non-interactive --agree-tos --email admin@$DOMAIN -d $DOMAIN -d www.$DOMAIN >> temp_deploy.sh
echo. >> temp_deploy.sh
echo echo "========================================" >> temp_deploy.sh
echo echo "Deployment Complete!" >> temp_deploy.sh
echo echo "========================================" >> temp_deploy.sh
echo echo "Your app is live at: https://$DOMAIN" >> temp_deploy.sh

echo Done!
echo.

echo [2/5] Uploading files to VPS...
echo This may take several minutes...
echo.

REM Upload backend
echo Uploading backend...
pscp -batch -pw %VPS_PASS% -r ..\backend %VPS_USER%@%VPS_IP%:/var/www/aidialer/

REM Upload frontend
echo Uploading frontend...
pscp -batch -pw %VPS_PASS% -r ..\frontend %VPS_USER%@%VPS_IP%:/var/www/aidialer/

REM Upload deployment files
echo Uploading deployment files...
pscp -batch -pw %VPS_PASS% -r . %VPS_USER%@%VPS_IP%:/var/www/aidialer/deployment/

REM Upload deployment script
echo Uploading deployment script...
pscp -batch -pw %VPS_PASS% temp_deploy.sh %VPS_USER%@%VPS_IP%:/root/

echo Done!
echo.

echo [3/5] Running deployment on VPS...
echo This will take 10-15 minutes. Please wait...
echo.

plink -batch -pw %VPS_PASS% %VPS_USER%@%VPS_IP% "chmod +x /root/temp_deploy.sh && bash /root/temp_deploy.sh"

echo.
echo [4/5] Verifying deployment...
plink -batch -pw %VPS_PASS% %VPS_USER%@%VPS_IP% "pm2 status && systemctl status nginx"

echo.
echo [5/5] Cleaning up...
del temp_deploy.sh

echo.
echo ============================================================
echo          DEPLOYMENT COMPLETE!
echo ============================================================
echo.
echo Your application is now live at:
echo   https://%DOMAIN%
echo   https://www.%DOMAIN%
echo.
echo Next steps:
echo 1. Visit https://%DOMAIN% to test
echo 2. Update Twilio webhook to: https://%DOMAIN%/api/webhooks/twilio/call
echo.
echo VPS Access:
echo   ssh root@%VPS_IP%
echo   (Use the new password you'll be prompted to set)
echo.
pause
