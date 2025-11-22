#!/bin/bash

##############################################################################
# CalifyUltimate VPS Setup Script
# This script sets up a fresh VPS for deploying the CalifyUltimate application
##############################################################################

set -e  # Exit on error

echo "=================================================="
echo "CalifyUltimate VPS Setup Script"
echo "=================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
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

echo "Step 1: Updating system packages..."
apt-get update && apt-get upgrade -y
print_success "System packages updated"

echo ""
echo "Step 2: Installing essential packages..."
apt-get install -y curl wget git ufw fail2ban
print_success "Essential packages installed"

echo ""
echo "Step 3: Installing Node.js 18.x..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs
node_version=$(node --version)
npm_version=$(npm --version)
print_success "Node.js $node_version and npm $npm_version installed"

echo ""
echo "Step 4: Installing PostgreSQL..."
apt-get install -y postgresql postgresql-contrib
systemctl enable postgresql
systemctl start postgresql
print_success "PostgreSQL installed and started"

echo ""
echo "Step 5: Installing Nginx..."
apt-get install -y nginx
systemctl enable nginx
print_success "Nginx installed"

echo ""
echo "Step 6: Installing PM2..."
npm install -g pm2
pm2 startup systemd -u root --hp /root
print_success "PM2 installed"

echo ""
echo "Step 7: Installing Certbot for SSL..."
apt-get install -y certbot python3-certbot-nginx
print_success "Certbot installed"

echo ""
echo "Step 8: Configuring PostgreSQL database..."
sudo -u postgres psql <<EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
\q
EOF
print_success "Database 'califyultimate' created with user 'califyuser'"

echo ""
echo "Step 9: Configuring firewall (UFW)..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable
print_success "Firewall configured"

echo ""
echo "Step 10: Creating application directory..."
mkdir -p /var/www/aidialer
chown -R root:root /var/www/aidialer
chmod -R 755 /var/www/aidialer
print_success "Application directory created at /var/www/aidialer"

echo ""
echo "Step 11: Configuring fail2ban..."
systemctl enable fail2ban
systemctl start fail2ban
print_success "Fail2ban started"

echo ""
echo "=================================================="
print_success "VPS Setup Complete!"
echo "=================================================="
echo ""
print_info "Next steps:"
echo "1. Upload your application files to /var/www/aidialer"
echo "2. Create .env file with production configuration"
echo "3. Run database migrations"
echo "4. Configure Nginx"
echo "5. Start the application with PM2"
echo ""
print_info "Database credentials:"
echo "  Database: califyultimate"
echo "  User: califyuser"
echo "  Password: CalifySecure2025!"
echo "  Host: localhost"
echo "  Port: 5432"
echo ""
