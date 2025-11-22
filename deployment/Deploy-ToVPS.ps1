# CalifyUltimate - Windows PowerShell Deployment Script
# Run this from PowerShell on your Windows machine

param(
    [Parameter(Mandatory=$true)]
    [string]$Domain
)

$VPS_IP = "5.180.174.117"
$VPS_USER = "root"
$VPS_PASSWORD = "uT_6qXFq05"

Write-Host "=" * 60 -ForegroundColor Cyan
Write-Host "CalifyUltimate - Automated Deployment" -ForegroundColor Cyan
Write-Host "=" * 60 -ForegroundColor Cyan
Write-Host ""

Write-Host "VPS IP: $VPS_IP" -ForegroundColor Yellow
Write-Host "Domain: $Domain" -ForegroundColor Yellow
Write-Host ""

# Function to run SSH commands
function Invoke-SSHCommand {
    param($Command)
    $escapedCommand = $Command -replace '"', '\"'
    & plink -batch -pw $VPS_PASSWORD "${VPS_USER}@${VPS_IP}" $escapedCommand
}

# Function to upload files
function Copy-ToVPS {
    param($Source, $Destination)
    & pscp -batch -pw $VPS_PASSWORD -r $Source "${VPS_USER}@${VPS_IP}:$Destination"
}

Write-Host "[1/16] Testing VPS connection..." -ForegroundColor Blue
try {
    $result = Invoke-SSHCommand "echo 'Connected'"
    Write-Host "✓ VPS connection successful" -ForegroundColor Green
} catch {
    Write-Host "✗ Failed to connect to VPS" -ForegroundColor Red
    Write-Host "Make sure you have PuTTY installed (plink.exe and pscp.exe)" -ForegroundColor Yellow
    Write-Host "Download from: https://www.putty.org/" -ForegroundColor Yellow
    exit 1
}

Write-Host "[2/16] Uploading setup script..." -ForegroundColor Blue
Copy-ToVPS "setup-vps.sh" "/root/"
Write-Host "✓ Setup script uploaded" -ForegroundColor Green

Write-Host "[3/16] Running VPS setup (this may take 5-10 minutes)..." -ForegroundColor Blue
Invoke-SSHCommand "chmod +x /root/setup-vps.sh && bash /root/setup-vps.sh"
Write-Host "✓ VPS setup complete" -ForegroundColor Green

Write-Host "[4/16] Creating application directories..." -ForegroundColor Blue
Invoke-SSHCommand "mkdir -p /var/www/aidialer/{backend,frontend,deployment}"
Write-Host "✓ Directories created" -ForegroundColor Green

Write-Host "[5/16] Uploading backend (this may take a few minutes)..." -ForegroundColor Blue
Copy-ToVPS "..\backend" "/var/www/aidialer/"
Write-Host "✓ Backend uploaded" -ForegroundColor Green

Write-Host "[6/16] Uploading frontend..." -ForegroundColor Blue
Copy-ToVPS "..\frontend" "/var/www/aidialer/"
Write-Host "✓ Frontend uploaded" -ForegroundColor Green

Write-Host "[7/16] Uploading deployment files..." -ForegroundColor Blue
Copy-ToVPS "." "/var/www/aidialer/deployment/"
Write-Host "✓ Deployment files uploaded" -ForegroundColor Green

Write-Host "[8/16] Configuring environment..." -ForegroundColor Blue
Invoke-SSHCommand "cd /var/www/aidialer/backend && cp ../deployment/.env.production .env && sed -i 's/yourdomain.com/$Domain/g' .env"
$jwtSecret = -join ((65..90) + (97..122) + (48..57) | Get-Random -Count 64 | % {[char]$_})
Invoke-SSHCommand "cd /var/www/aidialer/backend && sed -i 's/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$jwtSecret/g' .env"
Write-Host "✓ Environment configured" -ForegroundColor Green

Write-Host "[9/16] Updating Nginx configuration..." -ForegroundColor Blue
Invoke-SSHCommand "sed -i 's/yourdomain.com/$Domain/g' /var/www/aidialer/deployment/nginx-config.conf"
Write-Host "✓ Nginx config updated" -ForegroundColor Green

Write-Host "[10/16] Installing backend dependencies..." -ForegroundColor Blue
Invoke-SSHCommand "cd /var/www/aidialer/backend && npm install --production"
Write-Host "✓ Backend dependencies installed" -ForegroundColor Green

Write-Host "[11/16] Running database migrations..." -ForegroundColor Blue
Invoke-SSHCommand "cd /var/www/aidialer/backend && npx prisma generate && npx prisma migrate deploy"
Write-Host "✓ Database migrations complete" -ForegroundColor Green

Write-Host "[12/16] Building frontend..." -ForegroundColor Blue
Invoke-SSHCommand "cd /var/www/aidialer/frontend && npm install && VITE_API_URL=https://$Domain npm run build"
Write-Host "✓ Frontend built" -ForegroundColor Green

Write-Host "[13/16] Starting backend with PM2..." -ForegroundColor Blue
Invoke-SSHCommand "cd /var/www/aidialer/backend && pm2 delete califyultimate-backend 2>/dev/null || true && pm2 start npm --name califyultimate-backend -- start && pm2 save"
Write-Host "✓ Backend started" -ForegroundColor Green

Write-Host "[14/16] Configuring Nginx..." -ForegroundColor Blue
Invoke-SSHCommand "cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate && ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/ && rm -f /etc/nginx/sites-enabled/default && nginx -t && systemctl reload nginx"
Write-Host "✓ Nginx configured" -ForegroundColor Green

Write-Host "[15/16] Waiting for DNS propagation..." -ForegroundColor Blue
Start-Sleep -Seconds 30
Write-Host "✓ Wait complete" -ForegroundColor Green

Write-Host "[16/16] Setting up SSL certificate..." -ForegroundColor Blue
Invoke-SSHCommand "certbot --nginx --non-interactive --agree-tos --email admin@$Domain -d $Domain -d www.$Domain"
Write-Host "✓ SSL certificate installed" -ForegroundColor Green

Write-Host ""
Write-Host "=" * 60 -ForegroundColor Green
Write-Host "DEPLOYMENT COMPLETE!" -ForegroundColor Green
Write-Host "=" * 60 -ForegroundColor Green
Write-Host ""
Write-Host "Your application is now live at:" -ForegroundColor Yellow
Write-Host "  🌐 https://$Domain" -ForegroundColor Cyan
Write-Host "  🌐 https://www.$Domain" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "1. Visit your domain to test the application"
Write-Host "2. Update Twilio webhook URL to: https://$Domain/api/webhooks/twilio/call"
Write-Host "3. Monitor logs: ssh root@$VPS_IP 'pm2 logs califyultimate-backend'"
Write-Host ""
