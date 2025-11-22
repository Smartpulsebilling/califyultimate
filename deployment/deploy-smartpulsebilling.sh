#!/bin/bash
set -e

# SmartPulseBilling.com Deployment Script
# French VPS: 151.241.228.160
# This script will fully deploy your application with SSL

DOMAIN="smartpulsebilling.com"
VPS_IP="151.241.228.160"

echo "========================================"
echo "SmartPulseBilling Deployment"
echo "========================================"
echo ""
echo "Domain: $DOMAIN"
echo "VPS IP: $VPS_IP"
echo ""

# Update and install packages
echo "[1/16] Updating system..."
export DEBIAN_FRONTEND=noninteractive
apt-get update && apt-get upgrade -y

# Install Node.js 18
echo "[2/16] Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Install PostgreSQL
echo "[3/16] Installing PostgreSQL..."
apt-get install -y postgresql postgresql-contrib
systemctl start postgresql
systemctl enable postgresql

# Install Nginx
echo "[4/16] Installing Nginx..."
apt-get install -y nginx

# Install PM2
echo "[5/16] Installing PM2..."
npm install -g pm2

# Install Certbot
echo "[6/16] Installing Certbot..."
apt-get install -y certbot python3-certbot-nginx

# Create database
echo "[7/16] Creating database..."
sudo -u postgres psql <<EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
ALTER DATABASE califyultimate OWNER TO califyuser;
\q
EOF

# Configure firewall
echo "[8/16] Configuring firewall..."
apt-get install -y ufw
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Create app directory
echo "[9/16] Creating application directories..."
mkdir -p /var/www/aidialer/{backend,frontend,deployment}

echo ""
echo "✅ VPS setup complete!"
echo ""
echo "=========================================="
echo "NEXT: Upload your files from Windows"
echo "=========================================="
echo ""
echo "Open a NEW PowerShell window and run:"
echo ""
echo "  cd c:\\Users\\hp\\Desktop\\aidialer"
echo "  scp -r backend root@$VPS_IP:/var/www/aidialer/"
echo "  scp -r frontend root@$VPS_IP:/var/www/aidialer/"
echo "  scp -r deployment root@$VPS_IP:/var/www/aidialer/"
echo ""
read -p "Press Enter after uploading files..."

# Configure backend
echo "[10/16] Configuring backend environment..."
cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
sed -i "s/yourdomain.com/$DOMAIN/g" .env
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$JWT_SECRET/g" .env

# Update Nginx config
echo "[11/16] Updating Nginx configuration..."
sed -i "s/yourdomain.com/$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf

# Install backend dependencies
echo "[12/16] Installing backend dependencies..."
cd /var/www/aidialer/backend
npm install --production

# Run database migrations
echo "[13/16] Running database migrations..."
npx prisma generate
npx prisma migrate deploy

# Build frontend
echo "[14/16] Building frontend..."
cd /var/www/aidialer/frontend
npm install
VITE_API_URL=https://$DOMAIN npm run build

# Start backend with PM2
echo "[15/16] Starting backend..."
cd /var/www/aidialer/backend
pm2 delete califyultimate-backend 2>/dev/null || true
pm2 start npm --name califyultimate-backend -- start
pm2 save
pm2 startup systemd -u root --hp /root

# Configure Nginx
echo "[16/16] Configuring Nginx and SSL..."
cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# Wait for DNS propagation
echo ""
echo "Waiting 30 seconds for DNS propagation..."
sleep 30

# Set up SSL
echo "Setting up SSL certificate..."
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN

# Set permissions
chown -R www-data:www-data /var/www/aidialer
chmod -R 755 /var/www/aidialer

echo ""
echo "========================================"
echo "✅ DEPLOYMENT COMPLETE!"
echo "========================================"
echo ""
echo "Your application is now live at:"
echo "  🌐 https://$DOMAIN"
echo "  🌐 https://www.$DOMAIN"
echo ""
echo "Next steps:"
echo "1. Visit https://$DOMAIN to test"
echo "2. Update Twilio webhook to:"
echo "   https://$DOMAIN/api/webhooks/twilio/call"
echo ""
echo "Useful commands:"
echo "  pm2 status              - Check app status"
echo "  pm2 logs               - View logs"
echo "  pm2 restart all        - Restart app"
echo "  systemctl status nginx - Check Nginx"
echo ""
