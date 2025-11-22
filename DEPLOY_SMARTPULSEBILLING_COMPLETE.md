# 🚀 Deploy CalifyUltimate to smartpulsebilling.com

## 📋 DNS RECORDS (Add these to your domain registrar)

**Go to your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.) and add:**

```
Type: A
Name: @
Value: 151.241.228.160
TTL: 3600 (or Auto)

Type: A
Name: www
Value: 151.241.228.160
TTL: 3600 (or Auto)
```

**Verify DNS propagation (wait 5-30 minutes):**
- Check: https://dnschecker.org/?query=smartpulsebilling.com
- Should show: `151.241.228.160`

---

## 🎯 ONE-COMMAND DEPLOYMENT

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

### Step 2: Run Complete Deployment Script

Copy and paste this ENTIRE script (all at once):

```bash
# ============================================
# CALIFYULTIMATE DEPLOYMENT SCRIPT
# Domain: smartpulsebilling.com
# ============================================

DOMAIN="smartpulsebilling.com"

echo "🚀 Starting deployment for $DOMAIN..."

# Update system
export DEBIAN_FRONTEND=noninteractive
apt-get update && apt-get upgrade -y

# Install Node.js 18
echo "📦 Installing Node.js..."
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt-get install -y nodejs

# Install PostgreSQL
echo "🐘 Installing PostgreSQL..."
apt-get install -y postgresql postgresql-contrib
systemctl start postgresql
systemctl enable postgresql

# Install Nginx, UFW, PM2, Certbot
echo "🔧 Installing web server and tools..."
apt-get install -y nginx ufw
npm install -g pm2
apt-get install -y certbot python3-certbot-nginx

# Create database
echo "💾 Setting up database..."
sudo -u postgres psql <<EOF
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
ALTER DATABASE califyultimate OWNER TO califyuser;
\q
EOF

# Configure firewall
echo "🔒 Configuring firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Create app directory
mkdir -p /var/www/aidialer

echo ""
echo "✅ VPS setup complete!"
echo ""
echo "================================================"
echo "NOW UPLOAD FILES FROM YOUR WINDOWS MACHINE"
echo "================================================"
echo ""
echo "Open a NEW PowerShell window and run these commands:"
echo ""
echo "cd c:\\Users\\hp\\Desktop\\aidialer"
echo "scp -r backend root@151.241.228.160:/var/www/aidialer/"
echo "scp -r frontend root@151.241.228.160:/var/www/aidialer/"
echo ""
echo "================================================"
echo ""
read -p "Press Enter AFTER uploading files to continue..."

# Configure backend environment
echo "⚙️  Configuring backend..."
cd /var/www/aidialer/backend

cat > .env <<EOL
# Database
DATABASE_URL="postgresql://califyuser:CalifySecure2025!@localhost:5432/califyultimate"

# JWT
JWT_SECRET="$(openssl rand -base64 64 | tr -d '\n')"

# Server
PORT=3000
CORS_ORIGIN=https://$DOMAIN
NODE_ENV=production

# Twilio (Update with your credentials)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
TWILIO_WEBHOOK_URL=https://$DOMAIN/api/webhooks/twilio
TWILIO_TWIML_APP_SID=APxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
EOL

echo "⚠️  IMPORTANT: Update Twilio credentials in /var/www/aidialer/backend/.env"

# Install backend dependencies
echo "📦 Installing backend dependencies..."
npm install --production
npx prisma generate
npx prisma migrate deploy

# Build frontend
echo "🎨 Building frontend..."
cd /var/www/aidialer/frontend
npm install
VITE_API_URL=https://$DOMAIN/api npm run build

# Create Nginx configuration
echo "🌐 Configuring Nginx..."
cat > /etc/nginx/sites-available/califyultimate <<'NGINXEOF'
server {
    listen 80;
    server_name smartpulsebilling.com www.smartpulsebilling.com;

    # Backend API
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300;
        proxy_connect_timeout 300;
        proxy_send_timeout 300;
    }

    # Frontend
    location / {
        root /var/www/aidialer/frontend/dist;
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # Static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        root /var/www/aidialer/frontend/dist;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
NGINXEOF

# Enable Nginx configuration
ln -sf /etc/nginx/sites-available/califyultimate /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Test Nginx configuration
nginx -t

# Reload Nginx
systemctl reload nginx

# Start backend with PM2
echo "🚀 Starting backend server..."
cd /var/www/aidialer/backend
pm2 start npm --name califyultimate-backend -- start
pm2 save
pm2 startup systemd -u root --hp /root

# Setup SSL certificate
echo "🔐 Setting up SSL certificate..."
sleep 3
certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN || {
    echo "⚠️  SSL setup failed. This is normal if DNS hasn't propagated yet."
    echo "Run this command later: certbot --nginx -d $DOMAIN -d www.$DOMAIN"
}

echo ""
echo "============================================"
echo "✅ DEPLOYMENT COMPLETE!"
echo "============================================"
echo ""
echo "🌐 Your app is live at:"
echo "   https://$DOMAIN"
echo "   https://www.$DOMAIN"
echo ""
echo "📝 Next Steps:"
echo ""
echo "1. Update Twilio credentials:"
echo "   nano /var/www/aidialer/backend/.env"
echo ""
echo "2. Restart backend after updating:"
echo "   pm2 restart califyultimate-backend"
echo ""
echo "3. Update Twilio Webhooks in Twilio Console:"
echo "   Voice URL: https://$DOMAIN/api/webhooks/twilio/call"
echo "   Status Callback: https://$DOMAIN/api/webhooks/twilio/status"
echo "   AI Call: https://$DOMAIN/api/webhooks/twilio/ai-call"
echo "   Incoming: https://$DOMAIN/api/webhooks/twilio/incoming"
echo ""
echo "4. View logs:"
echo "   pm2 logs califyultimate-backend"
echo ""
echo "============================================"
```

---

## 📤 Step 3: Upload Files (When Prompted)

When the script pauses and asks you to upload files, open a **NEW PowerShell window**:

```powershell
cd c:\Users\hp\Desktop\aidialer
scp -r backend root@151.241.228.160:/var/www/aidialer/
scp -r frontend root@151.241.228.160:/var/www/aidialer/
```

Then go back to your SSH window and press **Enter** to continue.

---

## 🔧 Step 4: Update Twilio Credentials

After deployment, update your Twilio credentials:

```bash
nano /var/www/aidialer/backend/.env
```

Update these lines:
```env
TWILIO_ACCOUNT_SID=ACxxxx  # Your actual Twilio Account SID
TWILIO_AUTH_TOKEN=xxxx     # Your actual Twilio Auth Token
TWILIO_PHONE_NUMBER=+1xxxx # Your Twilio phone number
TWILIO_TWIML_APP_SID=APxxxx # Your TwiML App SID (from Twilio Console)
```

Press `Ctrl+X`, then `Y`, then `Enter` to save.

Restart backend:
```bash
pm2 restart califyultimate-backend
```

---

## 📞 Step 5: Update Twilio Webhooks

Go to your Twilio Console (https://console.twilio.com):

### For Voice Calls:
1. Go to **Phone Numbers** → **Manage** → **Active Numbers**
2. Click your phone number
3. Under **Voice & Fax**, set:
   - **A CALL COMES IN**: Webhook
   - **URL**: `https://smartpulsebilling.com/api/webhooks/twilio/incoming`
   - **HTTP**: POST

### For Status Callbacks:
4. **Status Callback URL**: `https://smartpulsebilling.com/api/webhooks/twilio/status`

### For TwiML App (for browser calling):
5. Go to **Voice** → **TwiML Apps**
6. Create or edit your TwiML App
7. Set **Voice Request URL**: `https://smartpulsebilling.com/api/voice/connect`

---

## ✅ Verify Deployment

Check if everything is running:

```bash
# Check PM2 status
pm2 status

# View logs
pm2 logs califyultimate-backend --lines 50

# Check Nginx
systemctl status nginx

# Test backend
curl http://localhost:3000/health

# Check SSL
certbot certificates

# Test public access
curl https://smartpulsebilling.com/api/health
```

---

## 🎉 SUCCESS!

Your app is now live at:
- **https://smartpulsebilling.com**
- **https://www.smartpulsebilling.com**

---

## 🔧 Useful Commands

```bash
# View live logs
pm2 logs califyultimate-backend

# Restart application
pm2 restart califyultimate-backend

# Stop application
pm2 stop califyultimate-backend

# Check Nginx errors
tail -f /var/log/nginx/error.log

# Restart Nginx
systemctl restart nginx

# Renew SSL certificate (automatic, but can run manually)
certbot renew

# Connect to database
sudo -u postgres psql califyultimate

# Check firewall
ufw status

# Update application (after making changes)
cd /var/www/aidialer/backend
git pull  # if using git
npm install
npx prisma generate
npx prisma migrate deploy
pm2 restart califyultimate-backend
```

---

## 🆘 Troubleshooting

### SSL Certificate Fails
```bash
# Wait 30 minutes for DNS to propagate, then run:
certbot --nginx -d smartpulsebilling.com -d www.smartpulsebilling.com
```

### Backend Won't Start
```bash
# Check logs
pm2 logs califyultimate-backend

# Check environment
cat /var/www/aidialer/backend/.env

# Try starting manually to see errors
cd /var/www/aidialer/backend
npm start
```

### Website Shows Nginx Default
```bash
# Check if frontend built
ls -la /var/www/aidialer/frontend/dist

# Rebuild frontend
cd /var/www/aidialer/frontend
VITE_API_URL=https://smartpulsebilling.com/api npm run build
systemctl reload nginx
```

### Database Connection Errors
```bash
# Check PostgreSQL is running
systemctl status postgresql

# Test database
sudo -u postgres psql -c "SELECT version();"

# Check database exists
sudo -u postgres psql -c "\l" | grep califyultimate
```

---

## 🔐 Security Notes

1. ✅ **Root password changed** (you did this, right?)
2. ✅ **Firewall configured** (only SSH, HTTP, HTTPS allowed)
3. ✅ **SSL certificate** (HTTPS enabled)
4. ✅ **JWT secret** (randomly generated)
5. ⚠️  **Database password**: Consider changing from default
6. ⚠️  **Update Twilio credentials**: Don't use placeholder values

---

## 📊 Database Info

```
Database: califyultimate
User: califyuser
Password: CalifySecure2025!
Host: localhost
Port: 5432
Connection String: postgresql://califyuser:CalifySecure2025!@localhost:5432/califyultimate
```

---

## 🎯 Post-Deployment Checklist

- [ ] DNS records added and propagated
- [ ] VPS password changed
- [ ] Files uploaded successfully
- [ ] Backend running (`pm2 status`)
- [ ] Frontend built (`ls /var/www/aidialer/frontend/dist`)
- [ ] Nginx configured (`nginx -t`)
- [ ] SSL certificate installed (`certbot certificates`)
- [ ] Twilio credentials updated in `.env`
- [ ] Backend restarted after Twilio update
- [ ] Twilio webhooks updated in console
- [ ] Website accessible at https://smartpulsebilling.com
- [ ] API health check working: https://smartpulsebilling.com/api/health

---

**🎊 Congratulations! Your CalifyUltimate platform is now live!**
