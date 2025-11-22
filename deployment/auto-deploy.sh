#!/bin/bash

##############################################################################
# CalifyUltimate - Automated Full Deployment Script
# This script handles the complete deployment from your local machine
##############################################################################

set -e

# Configuration
VPS_IP="5.180.174.117"
VPS_USER="root"
VPS_PASSWORD="uT_6qXFq05"
DOMAIN="yourdomain.com"  # CHANGE THIS TO YOUR ACTUAL DOMAIN

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

print_success() { echo -e "${GREEN}✓ $1${NC}"; }
print_error() { echo -e "${RED}✗ $1${NC}"; }
print_info() { echo -e "${YELLOW}ℹ $1${NC}"; }
print_step() { echo -e "${BLUE}▶ $1${NC}"; }

echo "=================================================="
echo "CalifyUltimate - Automated Deployment"
echo "=================================================="
echo ""

# Check if domain is set
if [ "$DOMAIN" == "yourdomain.com" ]; then
    print_error "Please edit this script and set your actual domain name!"
    echo "Open auto-deploy.sh and change DOMAIN=\"yourdomain.com\" to your domain"
    exit 1
fi

print_info "VPS IP: $VPS_IP"
print_info "Domain: $DOMAIN"
echo ""

# Function to run commands on VPS
run_remote() {
    sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no $VPS_USER@$VPS_IP "$1"
}

# Function to upload files
upload_file() {
    sshpass -p "$VPS_PASSWORD" scp -o StrictHostKeyChecking=no -r "$1" $VPS_USER@$VPS_IP:"$2"
}

print_step "Step 1: Testing VPS connection..."
if run_remote "echo 'Connected successfully'"; then
    print_success "VPS connection successful"
else
    print_error "Failed to connect to VPS. Please check credentials."
    exit 1
fi

print_step "Step 2: Changing root password..."
NEW_PASSWORD=$(openssl rand -base64 32)
echo "$NEW_PASSWORD" > vps_new_password.txt
run_remote "echo 'root:$NEW_PASSWORD' | chpasswd"
VPS_PASSWORD="$NEW_PASSWORD"
print_success "Root password changed. New password saved to: vps_new_password.txt"

print_step "Step 3: Uploading setup script..."
upload_file "setup-vps.sh" "/root/"
print_success "Setup script uploaded"

print_step "Step 4: Running VPS setup (this may take 5-10 minutes)..."
run_remote "chmod +x /root/setup-vps.sh && bash /root/setup-vps.sh"
print_success "VPS setup complete"

print_step "Step 5: Creating application directory..."
run_remote "mkdir -p /var/www/aidialer/{backend,frontend,deployment}"
print_success "Directories created"

print_step "Step 6: Uploading backend..."
upload_file "../backend" "/var/www/aidialer/"
print_success "Backend uploaded"

print_step "Step 7: Uploading frontend..."
upload_file "../frontend" "/var/www/aidialer/"
print_success "Frontend uploaded"

print_step "Step 8: Uploading deployment files..."
upload_file "." "/var/www/aidialer/deployment/"
print_success "Deployment files uploaded"

print_step "Step 9: Configuring environment..."
run_remote "cd /var/www/aidialer/backend && cp ../deployment/.env.production .env && sed -i 's/yourdomain.com/$DOMAIN/g' .env"
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
run_remote "cd /var/www/aidialer/backend && sed -i 's/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$JWT_SECRET/g' .env"
print_success "Environment configured"

print_step "Step 10: Updating Nginx configuration..."
run_remote "sed -i 's/yourdomain.com/$DOMAIN/g' /var/www/aidialer/deployment/nginx-config.conf"
print_success "Nginx config updated"

print_step "Step 11: Installing backend dependencies..."
run_remote "cd /var/www/aidialer/backend && npm install --production"
print_success "Backend dependencies installed"

print_step "Step 12: Running database migrations..."
run_remote "cd /var/www/aidialer/backend && npx prisma generate && npx prisma migrate deploy"
print_success "Database migrations complete"

print_step "Step 13: Building frontend..."
run_remote "cd /var/www/aidialer/frontend && npm install && VITE_API_URL=https://$DOMAIN npm run build"
print_success "Frontend built"

print_step "Step 14: Starting backend with PM2..."
run_remote "cd /var/www/aidialer/backend && pm2 delete califyultimate-backend 2>/dev/null || true && pm2 start npm --name califyultimate-backend -- start && pm2 save"
print_success "Backend started"

print_step "Step 15: Configuring Nginx..."
run_remote "cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate && ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/ && rm -f /etc/nginx/sites-enabled/default && nginx -t && systemctl reload nginx"
print_success "Nginx configured"

print_step "Step 16: Setting up SSL certificate..."
print_info "Waiting 10 seconds for DNS propagation..."
sleep 10
run_remote "certbot --nginx --non-interactive --agree-tos --email admin@$DOMAIN -d $DOMAIN -d www.$DOMAIN"
print_success "SSL certificate installed"

echo ""
echo "=================================================="
print_success "DEPLOYMENT COMPLETE!"
echo "=================================================="
echo ""
print_info "Your application is now live at:"
echo "  🌐 https://$DOMAIN"
echo "  🌐 https://www.$DOMAIN"
echo ""
print_info "Important credentials saved to:"
echo "  📄 vps_new_password.txt - VPS root password"
echo ""
print_info "Useful commands:"
echo "  SSH to VPS: ssh root@$VPS_IP"
echo "  View logs: ssh root@$VPS_IP 'pm2 logs califyultimate-backend'"
echo "  Restart app: ssh root@$VPS_IP 'pm2 restart califyultimate-backend'"
echo ""
print_info "Next steps:"
echo "1. Update Twilio webhook URL to: https://$DOMAIN/api/webhooks/twilio/call"
echo "2. Test your application"
echo "3. Keep vps_new_password.txt in a safe place"
echo ""
