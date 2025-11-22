# 🚀 DEPLOY YOUR APP NOW - Simple Guide

## You Need:
1. Your domain name (where you added DNS records)
2. 15 minutes of time

---

## ⚡ FASTEST WAY - Copy & Paste Method

### Step 1: Open PowerShell
Press `Win + X` → Choose "Windows PowerShell" or "Terminal"

### Step 2: Connect to VPS
```powershell
ssh root@5.180.174.117
```
Password: `uT_6qXFq05`

### Step 3: Copy & Paste This (ALL AT ONCE)

**IMPORTANT: Replace `YOURDOMAIN.com` with your actual domain!**

```bash
# SET YOUR DOMAIN HERE!
DOMAIN="YOURDOMAIN.com"

# Everything below runs automatically
cd /root

# Install everything
apt-get update && DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs postgresql postgresql-contrib nginx ufw
npm install -g pm2
DEBIAN_FRONTEND=noninteractive apt-get install -y certbot python3-certbot-nginx

# Start PostgreSQL
systemctl start postgresql
systemctl enable postgresql

# Create database
sudo -u postgres psql <<EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
\q
EOF

# Configure firewall
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Create app directory
mkdir -p /var/www/aidialer/{backend,frontend,deployment}

echo "✅ VPS setup complete! Now uploading files..."
echo "Open a NEW PowerShell window and run:"
echo ""
echo "cd c:\\Users\\hp\\Desktop\\aidialer"
echo "scp -r backend root@5.180.174.117:/var/www/aidialer/"
echo "scp -r frontend root@5.180.174.117:/var/www/aidialer/"
echo "scp -r deployment root@5.180.174.117:/var/www/aidialer/"
echo ""
echo "Then come back here and press Enter to continue..."
read -p "Press Enter after uploading files..."

# Configure and deploy
cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
sed -i "s/yourdomain.com/$DOMAIN/g" .env
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')
sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$JWT_SECRET/g" .env

# Update Nginx
sed -i "s/yourdomain.com/$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf

# Install backend
cd /var/www/aidialer/backend
npm install --production
npx prisma generate
npx prisma migrate deploy

# Build frontend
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
echo "Setting up SSL certificate..."
sleep 5
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN

echo ""
echo "============================================"
echo "✅ DEPLOYMENT COMPLETE!"
echo "============================================"
echo ""
echo "Your app is live at: https://$DOMAIN"
echo ""
echo "Next steps:"
echo "1. Visit https://$DOMAIN"
echo "2. Update Twilio webhook: https://$DOMAIN/api/webhooks/twilio/call"
echo ""
```

---

## 🔄 Alternative: Manual Steps (If above doesn't work)

### 1. Connect to VPS
```powershell
ssh root@5.180.174.117
```
Password: `uT_6qXFq05`

### 2. Run Setup (copy all lines at once)
```bash
cd /root
apt-get update && apt-get upgrade -y
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs postgresql postgresql-contrib nginx ufw
npm install -g pm2
apt-get install -y certbot python3-certbot-nginx
systemctl start postgresql
sudo -u postgres psql -c "CREATE DATABASE califyultimate;"
sudo -u postgres psql -c "CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;"
ufw --force reset && ufw default deny incoming && ufw default allow outgoing
ufw allow ssh && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable
mkdir -p /var/www/aidialer
```

### 3. Upload Files (NEW PowerShell window)
```powershell
cd c:\Users\hp\Desktop\aidialer
scp -r backend root@5.180.174.117:/var/www/aidialer/
scp -r frontend root@5.180.174.117:/var/www/aidialer/
scp -r deployment root@5.180.174.117:/var/www/aidialer/
```

### 4. Deploy (back in SSH)
```bash
DOMAIN="YOURDOMAIN.com"  # CHANGE THIS!

cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
sed -i "s/yourdomain.com/$DOMAIN/g" .env
sed -i "s/CHANGE_THIS_TO_A_RANDOM_64_CHAR_STRING_FOR_PRODUCTION/$(openssl rand -base64 64 | tr -d '\n')/g" .env

sed -i "s/yourdomain.com/$DOMAIN/g" /var/www/aidialer/deployment/nginx-config.conf

cd /var/www/aidialer/backend
npm install --production
npx prisma generate && npx prisma migrate deploy

cd /var/www/aidialer/frontend
npm install && VITE_API_URL=https://$DOMAIN npm run build

cd /var/www/aidialer/backend
pm2 start npm --name califyultimate-backend -- start && pm2 save && pm2 startup

cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN

echo "✅ Done! Visit https://$DOMAIN"
```

---

## ❓ What's Your Domain?

**Tell me your domain name and I'll give you the EXACT commands with your domain already filled in!**

Just reply with your domain (e.g., "myapp.com") and I'll create a ready-to-paste script for you.

