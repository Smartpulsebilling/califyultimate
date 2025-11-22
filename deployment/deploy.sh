#!/bin/bash

##############################################################################
# CalifyUltimate Deployment Script
# Run this script on the VPS after uploading the application files
##############################################################################

set -e  # Exit on error

echo "=================================================="
echo "CalifyUltimate Deployment Script"
echo "=================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    print_error "Please run as root"
    exit 1
fi

APP_DIR="/var/www/aidialer"
BACKEND_DIR="$APP_DIR/backend"
FRONTEND_DIR="$APP_DIR/frontend"

echo "Step 1: Installing backend dependencies..."
cd $BACKEND_DIR
npm install --production
print_success "Backend dependencies installed"

echo ""
echo "Step 2: Running database migrations..."
cd $BACKEND_DIR
npx prisma generate
npx prisma migrate deploy
print_success "Database migrations completed"

echo ""
echo "Step 3: Building frontend..."
cd $FRONTEND_DIR
npm install
npm run build
print_success "Frontend built successfully"

echo ""
echo "Step 4: Setting correct permissions..."
chown -R www-data:www-data $APP_DIR
chmod -R 755 $APP_DIR
print_success "Permissions set"

echo ""
echo "Step 5: Starting backend with PM2..."
cd $BACKEND_DIR
pm2 delete califyultimate-backend 2>/dev/null || true
pm2 start npm --name "califyultimate-backend" -- start
pm2 save
print_success "Backend started with PM2"

echo ""
echo "Step 6: Configuring Nginx..."
cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx
print_success "Nginx configured and reloaded"

echo ""
echo "=================================================="
print_success "Deployment Complete!"
echo "=================================================="
echo ""
print_info "Application is running!"
echo "  Frontend: https://yourdomain.com"
echo "  Backend API: https://yourdomain.com/api"
echo ""
print_info "PM2 Commands:"
echo "  View logs: pm2 logs califyultimate-backend"
echo "  Restart: pm2 restart califyultimate-backend"
echo "  Stop: pm2 stop califyultimate-backend"
echo "  Status: pm2 status"
echo ""
print_info "Next step:"
echo "  Set up SSL: certbot --nginx -d yourdomain.com -d www.yourdomain.com"
echo ""
