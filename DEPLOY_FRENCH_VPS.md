# 🇫🇷 Deploy to French VPS - Quick Guide

## 📋 Server Details
- **IP:** 151.241.228.160
- **Location:** France
- **Password:** Jg6+Ji%su8 (change immediately!)
- **OS:** Ubuntu 24.04

---

## 📝 DNS Records - ADD THESE FIRST!

**Add these A records to your domain:**

```
Type: A
Name: @
Value: 151.241.228.160
TTL: 3600

Type: A
Name: www
Value: 151.241.228.160
TTL: 3600
```

Wait 5-30 minutes for DNS to propagate.

---

## 🚀 DEPLOYMENT (3 Steps)

### Step 1: Connect to VPS

Open PowerShell:
```powershell
ssh root@151.241.228.160
```
Password: `Jg6+Ji%su8`

**IMPORTANT: Change password immediately:**
```bash
passwd
```

---

### Step 2: Run One-Command Deploy

Copy and paste this ENTIRE block (replace `YOURDOMAIN.com` with your actual domain):

```bash
# SET YOUR DOMAIN
DOMAIN="YOURDOMAIN.com"

# Run full deployment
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

echo ""
echo "✅ VPS Setup Complete!"
echo ""
echo "Now upload files from Windows:"
echo ""
echo "Open NEW PowerShell and run:"
echo "  cd c:\\Users\\hp\\Desktop\\aidialer"
echo "  scp -r backend root@151.241.228.160:/var/www/aidialer/"
echo "  scp -r frontend root@151.241.228.160:/var/www/aidialer/"
echo "  scp -r deployment root@151.241.228.160:/var/www/aidialer/"
echo ""
read -p "Press Enter after uploading..."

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
pm2 start npm --name califyultimate-backend -- start
pm2 save && pm2 startup systemd -u root --hp /root

cp /var/www/aidialer/deployment/nginx-config.conf /etc/nginx/sites-available/califyultimate
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

sleep 30
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN

chown -R www-data:www-data /var/www/aidialer
chmod -R 755 /var/www/aidialer

echo ""
echo "============================================"
echo "✅ DEPLOYMENT COMPLETE!"
echo "============================================"
echo ""
echo "Visit: https://$DOMAIN"
echo ""
```

---

## 🎯 What's Your Domain?

**Tell me your domain name and I'll give you the command with it pre-filled!**

Just reply with your domain (e.g., "myapp.com") and I'll create a ready-to-paste script.

---

## 📊 After Deployment

Check if everything is running:

```bash
# Check PM2
pm2 status

# View logs
pm2 logs califyultimate-backend --lines 20

# Check Nginx
systemctl status nginx

# Test backend
curl http://localhost:3000/api/health
```

---

## 🔧 Useful Commands

```bash
# View logs
pm2 logs califyultimate-backend

# Restart app
pm2 restart califyultimate-backend

# Check Nginx errors
tail -f /var/log/nginx/error.log

# Check SSL certificate
certbot certificates

# Renew SSL
certbot renew
```

---

## ⚙️ Server Info

```
Database: califyultimate
User: califyuser
Password: CalifySecure2025!
Host: localhost
Port: 5432
```

---

## 🆘 Troubleshooting

### Can't connect
```powershell
# Test connection
ping 151.241.228.160
telnet 151.241.228.160 22
```

### Backend won't start
```bash
pm2 logs califyultimate-backend
cd /var/www/aidialer/backend
cat .env  # Check configuration
```

### SSL fails
- Make sure DNS records point to 151.241.228.160
- Wait 30 minutes for DNS to propagate
- Check: `nslookup yourdomain.com`

---

## 📞 Update Twilio

After deployment, update your Twilio TwiML App:
- Voice URL: `https://yourdomain.com/api/webhooks/twilio/call`
- Status Callback: `https://yourdomain.com/api/webhooks/twilio/status`

