#!/bin/bash

##############################################################################
# CalifyUltimate - French VPS Deployment Script
# Server: 151.241.228.160 (FR)
# Run this after connecting to VPS via SSH
##############################################################################

set -e

echo "============================================================"
echo "CalifyUltimate - French VPS Deployment"
echo "Server: 151.241.228.160 (France)"
echo "============================================================"
echo ""

# Prompt for domain
read -p "Enter your domain name (e.g., example.com): " DOMAIN

if [ -z "$DOMAIN" ]; then
    echo "Error: Domain is required!"
    exit 1
fi

echo ""
echo "Configuration:"
echo "  Domain: $DOMAIN"
echo "  Server IP: 151.241.228.160"
echo ""
echo "Starting deployment in 5 seconds..."
sleep 5

# Update system
echo ""
echo "[1/16] Updating system packages..."
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get upgrade -y

# Install Node.js
echo ""
echo "[2/16] Installing Node.js 18.x..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Install PostgreSQL
echo ""
echo "[3/16] Installing PostgreSQL..."
apt-get install -y postgresql postgresql-contrib
systemctl start postgresql
systemctl enable postgresql

# Install Nginx
echo ""
echo "[4/16] Installing Nginx..."
apt-get install -y nginx
systemctl enable nginx

# Install PM2
echo ""
echo "[5/16] Installing PM2..."
npm install -g pm2

# Install Certbot
echo ""
echo "[6/16] Installing Certbot for SSL..."
apt-get install -y certbot python3-certbot-nginx

# Configure PostgreSQL
echo ""
echo "[7/16] Configuring PostgreSQL database..."
sudo -u postgres psql <<EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
ALTER DATABASE califyultimate OWNER TO califyuser;
\q
EOF

# Configure firewall
echo ""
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
echo ""
echo "[9/16] Creating application directories..."
mkdir -p /var/www/aidialer/{backend,frontend,deployment}

echo ""
echo "============================================================"
echo "VPS Setup Complete!"
echo "============================================================"
echo ""
echo "Next: Upload your files from Windows:"
echo ""
echo "Open PowerShell and run:"
echo "  cd c:\\Users\\hp\\Desktop\\aidialer"
echo "  scp -r backend root@151.241.228.160:/var/www/aidialer/"
echo "  scp -r frontend root@151.241.228.160:/var/www/aidialer/"
echo "  scp -r deployment root@151.241.228.160:/var/www/aidialer/"
echo ""
read -p "Press Enter after uploading files to continue deployment..."

# Configure environment
echo ""
echo "[10/16] Configuring environment variables..."
cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
sed -i "s/yourdomain.com/$DOMAIN/g" .env

# Generate JWT secret
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$JWT_SECRET/g" .env

# Update Nginx config
echo ""
echo "[11/16] Configuring Nginx..."
sed -i "s/yourdomain.com/$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf

# Install backend dependencies
echo ""
echo "[12/16] Installing backend dependencies..."
cd /var/www/aidialer/backend
npm install --production

# Run database migrations
echo ""
echo "[13/16] Running database migrations..."
npx prisma generate
npx prisma migrate deploy

# Build frontend
echo ""
echo "[14/16] Building frontend..."
cd /var/www/aidialer/frontend
npm install
VITE_API_URL=https://$DOMAIN npm run build

# Start backend with PM2
echo ""
echo "[15/16] Starting backend with PM2..."
cd /var/www/aidialer/backend
pm2 delete califyultimate-backend 2>/dev/null || true
pm2 start npm --name califyultimate-backend -- start
pm2 save
pm2 startup systemd -u root --hp /root
systemctl enable pm2-root

# Configure Nginx
echo ""
echo "[16/16] Configuring Nginx and SSL..."
cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# Wait for DNS
echo ""
echo "Waiting 30 seconds for DNS propagation..."
sleep 30

# Set up SSL
echo ""
echo "Setting up SSL certificate..."
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN || {
    echo "SSL setup failed. You can run it manually later with:"
    echo "  certbot --nginx -d $DOMAIN -d www.$DOMAIN"
}

# Set correct permissions
chown -R www-data:www-data /var/www/aidialer
chmod -R 755 /var/www/aidialer

echo ""
echo "============================================================"
echo "✅ DEPLOYMENT COMPLETE!"
echo "============================================================"
echo ""
echo "Your application is live at:"
echo "  🌐 https://$DOMAIN"
echo "  🌐 https://www.$DOMAIN"
echo ""
echo "Server Information:"
echo "  IP: 151.241.228.160"
echo "  Location: France"
echo "  Database: califyultimate"
echo "  DB User: califyuser"
echo "  DB Password: CalifySecure2025!"
echo ""
echo "Useful Commands:"
echo "  View logs: pm2 logs califyultimate-backend"
echo "  Restart app: pm2 restart califyultimate-backend"
echo "  Check status: pm2 status"
echo "  Nginx logs: tail -f /var/log/nginx/error.log"
echo ""
echo "Next Steps:"
echo "1. Visit https://$DOMAIN to test"
echo "2. Update Twilio webhook: https://$DOMAIN/api/webhooks/twilio/call"
echo "3. Monitor logs: pm2 logs"
echo ""
