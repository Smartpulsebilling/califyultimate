#!/usr/bin/env bash
# Auto deployment script that will be run on the VPS

set -e
DOMAIN="smartpulsebilling.com"

echo "Starting deployment for $DOMAIN..."

# Update system
export DEBIAN_FRONTEND=noninteractive
apt-get update && apt-get upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Install PostgreSQL
apt-get install -y postgresql postgresql-contrib
systemctl start postgresql && systemctl enable postgresql

# Install other packages
apt-get install -y nginx ufw
npm install -g pm2
apt-get install -y certbot python3-certbot-nginx

# Create database
sudo -u postgres psql <<EOF
CREATE DATABASE IF NOT EXISTS califyultimate;
CREATE USER IF NOT EXISTS califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
ALTER DATABASE califyultimate OWNER TO califyuser;
EOF

# Configure firewall
ufw --force reset
ufw default deny incoming && ufw default allow outgoing
ufw allow ssh && ufw allow 80/tcp && ufw allow 443/tcp
ufw --force enable

echo "VPS setup complete. Ready for file upload."
