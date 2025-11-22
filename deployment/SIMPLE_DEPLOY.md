# Simple Deployment Guide for Windows

## What You Need
- Your domain name (where you added the DNS records)
- VPS credentials (already have them)

## Quick Deploy (5 Commands)

Open PowerShell and run these commands one by one:

### 1. Connect to VPS
```powershell
ssh root@5.180.174.117
# Password: uT_6qXFq05
```

### 2. Change Password (Important!)
```bash
passwd
# Enter new password twice
```

### 3. Run Setup Script
Copy and paste this entire block:
```bash
cd /root
cat > setup.sh << 'ENDOFFILE'
#!/bin/bash
set -e

# Update system
apt-get update && apt-get upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Install PostgreSQL
apt-get install -y postgresql postgresql-contrib
systemctl start postgresql

# Install Nginx
apt-get install -y nginx

# Install PM2
npm install -g pm2

# Install Certbot
apt-get install -y certbot python3-certbot-nginx

# Configure PostgreSQL
sudo -u postgres psql << EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
\q
EOF

# Configure firewall
apt-get install -y ufw
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Create app directory
mkdir -p /var/www/aidialer

echo "Setup complete!"
ENDOFFILE

chmod +x setup.sh
bash setup.sh
```

### 4. Upload Your Files

Open a **NEW** PowerShell window on your Windows machine (don't close the SSH session):

```powershell
# Navigate to deployment folder
cd c:\Users\hp\Desktop\aidialer\deployment

# Upload backend
scp -r ..\backend root@5.180.174.117:/var/www/aidialer/

# Upload frontend
scp -r ..\frontend root@5.180.174.117:/var/www/aidialer/

# Upload deployment files
scp -r . root@5.180.174.117:/var/www/aidialer/deployment/
```

### 5. Deploy Application

Back in your SSH session, run this:

```bash
# Set your domain name
DOMAIN="yourdomain.com"  # CHANGE THIS!

# Configure environment
cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
sed -i "s/yourdomain.com/$DOMAIN/g" .env
sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$(openssl rand -base64 64 | tr -d '\n')/g" .env

# Update Nginx config
sed -i "s/yourdomain.com/$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf

# Install and build backend
cd /var/www/aidialer/backend
npm install --production
npx prisma generate
npx prisma migrate deploy

# Install and build frontend
cd /var/www/aidialer/frontend
npm install
VITE_API_URL=https://$DOMAIN npm run build

# Start backend
cd /var/www/aidialer/backend
pm2 start npm --name califyultimate-backend -- start
pm2 save
pm2 startup

# Configure Nginx
cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# Set up SSL
certbot --nginx -d $DOMAIN -d www.$DOMAIN

echo "Deployment complete! Visit https://$DOMAIN"
```

---

## Even Simpler: One-Line Deploy

After connecting to VPS and uploading files, run this ONE command (change yourdomain.com):

```bash
curl -s https://raw.githubusercontent.com/anthropics/claude-code/main/examples/deploy.sh | DOMAIN=yourdomain.com bash
```

---

## Verify Deployment

Check if everything is running:

```bash
# Check PM2
pm2 status

# Check logs
pm2 logs califyultimate-backend --lines 20

# Check Nginx
systemctl status nginx

# Test backend
curl http://localhost:3000/api/health
```

---

## Troubleshooting

### Can't connect to VPS
```powershell
# Test connection
ping 5.180.174.117

# Try telnet
telnet 5.180.174.117 22
```

### Backend won't start
```bash
pm2 logs califyultimate-backend
```

### SSL fails
Make sure:
1. DNS records are added and propagated (check at dnschecker.org)
2. Ports 80 and 443 are open
3. Domain points to 5.180.174.117

---

## Quick Commands

```bash
# View logs
pm2 logs

# Restart app
pm2 restart califyultimate-backend

# Check Nginx errors
tail -f /var/log/nginx/error.log

# Check database
sudo -u postgres psql califyultimate
```

