# SmartPulseBilling.com - Automated PowerShell Deployment
# Run this from PowerShell on your Windows machine

$VPS_IP = "151.241.228.160"
$VPS_USER = "root"
$DOMAIN = "smartpulsebilling.com"

Write-Host "=" * 60 -ForegroundColor Cyan
Write-Host "SmartPulseBilling.com - Automated Deployment" -ForegroundColor Cyan
Write-Host "=" * 60 -ForegroundColor Cyan
Write-Host ""

Write-Host "VPS IP: $VPS_IP" -ForegroundColor Yellow
Write-Host "Domain: $DOMAIN" -ForegroundColor Yellow
Write-Host ""

Write-Host "IMPORTANT: You will need to enter the VPS password multiple times" -ForegroundColor Red
Write-Host "Password: Jg6+Ji%su8" -ForegroundColor Red
Write-Host ""

$continue = Read-Host "Press Enter to start deployment (or Ctrl+C to cancel)"

# Function to run SSH commands
function Invoke-SSHCommand {
    param($Command)
    Write-Host "Running: $Command" -ForegroundColor Gray
    ssh "${VPS_USER}@${VPS_IP}" $Command
}

# Function to upload files
function Copy-ToVPS {
    param($Source, $Destination)
    Write-Host "Uploading: $Source -> $Destination" -ForegroundColor Gray
    scp -r $Source "${VPS_USER}@${VPS_IP}:$Destination"
}

Write-Host ""
Write-Host "[1/5] Testing VPS connection..." -ForegroundColor Blue
try {
    $result = ssh "${VPS_USER}@${VPS_IP}" "echo 'Connected'"
    if ($result -eq "Connected") {
        Write-Host "✓ VPS connection successful" -ForegroundColor Green
    }
} catch {
    Write-Host "✗ Failed to connect to VPS" -ForegroundColor Red
    Write-Host "Make sure SSH is available and you can connect to the VPS" -ForegroundColor Yellow
    exit 1
}

Write-Host ""
Write-Host "[2/5] Uploading deployment script..." -ForegroundColor Blue
Copy-ToVPS "deployment\deploy-smartpulsebilling.sh" "/root/"
Write-Host "✓ Deployment script uploaded" -ForegroundColor Green

Write-Host ""
Write-Host "[3/5] Making script executable..." -ForegroundColor Blue
Invoke-SSHCommand "chmod +x /root/deploy-smartpulsebilling.sh"
Write-Host "✓ Script is now executable" -ForegroundColor Green

Write-Host ""
Write-Host "[4/5] Starting VPS setup..." -ForegroundColor Blue
Write-Host "This will install all required software (5-10 minutes)..." -ForegroundColor Yellow
Write-Host ""

# Run the deployment script up to the file upload pause
$setupScript = @'
#!/bin/bash
set -e
export DEBIAN_FRONTEND=noninteractive
apt-get update && apt-get upgrade -y
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs postgresql postgresql-contrib nginx ufw
npm install -g pm2
apt-get install -y certbot python3-certbot-nginx
systemctl start postgresql && systemctl enable postgresql
sudo -u postgres psql <<EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
ALTER DATABASE califyultimate OWNER TO califyuser;
\q
EOF
ufw --force reset
ufw default deny incoming && ufw default allow outgoing
ufw allow ssh && ufw allow 80/tcp && ufw allow 443/tcp
ufw --force enable
mkdir -p /var/www/aidialer/{backend,frontend,deployment}
echo "VPS setup complete"
'@

$setupScript | ssh "${VPS_USER}@${VPS_IP}" "cat > /tmp/setup.sh && bash /tmp/setup.sh"
Write-Host "✓ VPS setup complete" -ForegroundColor Green

Write-Host ""
Write-Host "[5/5] Uploading application files..." -ForegroundColor Blue
Write-Host "This may take several minutes depending on your connection..." -ForegroundColor Yellow

Write-Host "  - Uploading backend..." -ForegroundColor Gray
Copy-ToVPS "backend" "/var/www/aidialer/"

Write-Host "  - Uploading frontend..." -ForegroundColor Gray
Copy-ToVPS "frontend" "/var/www/aidialer/"

Write-Host "  - Uploading deployment files..." -ForegroundColor Gray
Copy-ToVPS "deployment" "/var/www/aidialer/"

Write-Host "✓ All files uploaded" -ForegroundColor Green

Write-Host ""
Write-Host "Running deployment configuration..." -ForegroundColor Blue
Write-Host "This will:" -ForegroundColor Yellow
Write-Host "  - Configure environment variables" -ForegroundColor Yellow
Write-Host "  - Install dependencies" -ForegroundColor Yellow
Write-Host "  - Run database migrations" -ForegroundColor Yellow
Write-Host "  - Build frontend" -ForegroundColor Yellow
Write-Host "  - Start backend with PM2" -ForegroundColor Yellow
Write-Host "  - Configure Nginx" -ForegroundColor Yellow
Write-Host "  - Set up SSL certificate" -ForegroundColor Yellow
Write-Host ""

$deployScript = @"
#!/bin/bash
set -e
DOMAIN="$DOMAIN"

# Configure backend
cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
sed -i "s/yourdomain.com/\$DOMAIN/g" .env
JWT_SECRET=\$(openssl rand -base64 64 | tr -d '\n')
sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/\$JWT_SECRET/g" .env

# Update Nginx config
sed -i "s/yourdomain.com/\$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf

# Install backend
cd /var/www/aidialer/backend
npm install --production
npx prisma generate
npx prisma migrate deploy

# Build frontend
cd /var/www/aidialer/frontend
npm install
VITE_API_URL=https://\$DOMAIN npm run build

# Start backend
cd /var/www/aidialer/backend
pm2 delete califyultimate-backend 2>/dev/null || true
pm2 start npm --name califyultimate-backend -- start
pm2 save
pm2 startup systemd -u root --hp /root

# Configure Nginx
cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# Wait for DNS
echo "Waiting for DNS propagation..."
sleep 30

# Set up SSL
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d \$DOMAIN -d www.\$DOMAIN

# Set permissions
chown -R www-data:www-data /var/www/aidialer
chmod -R 755 /var/www/aidialer

echo "Deployment complete!"
"@

$deployScript | ssh "${VPS_USER}@${VPS_IP}" "cat > /tmp/deploy.sh && bash /tmp/deploy.sh"

Write-Host ""
Write-Host "=" * 60 -ForegroundColor Green
Write-Host "DEPLOYMENT COMPLETE!" -ForegroundColor Green
Write-Host "=" * 60 -ForegroundColor Green
Write-Host ""
Write-Host "Your application is now live at:" -ForegroundColor Yellow
Write-Host "  🌐 https://$DOMAIN" -ForegroundColor Cyan
Write-Host "  🌐 https://www.$DOMAIN" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Visit https://$DOMAIN to test the application" -ForegroundColor White
Write-Host "2. Update Twilio webhook URL to:" -ForegroundColor White
Write-Host "   https://$DOMAIN/api/webhooks/twilio/call" -ForegroundColor Cyan
Write-Host "3. Test making a call through the dialer" -ForegroundColor White
Write-Host ""
Write-Host "Useful commands:" -ForegroundColor Yellow
Write-Host "  ssh root@$VPS_IP 'pm2 status'          - Check app status" -ForegroundColor White
Write-Host "  ssh root@$VPS_IP 'pm2 logs'            - View logs" -ForegroundColor White
Write-Host "  ssh root@$VPS_IP 'pm2 restart all'     - Restart app" -ForegroundColor White
Write-Host ""
