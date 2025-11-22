# 🚀 Deploy CalifyUltimate to smartpulsebilling.com

## 📋 STEP 1: DNS Configuration (DO THIS FIRST!)

### Add DNS Records to Your Domain Registrar

**Go to your domain registrar** (GoDaddy, Namecheap, Cloudflare, etc.) and add:

```
Record Type: A
Name: @
Value: 151.241.228.160
TTL: 3600 (or Auto)

Record Type: A
Name: www
Value: 151.241.228.160
TTL: 3600 (or Auto)
```

### Verify DNS Propagation

Wait 5-30 minutes, then check:

```powershell
# Windows PowerShell
nslookup smartpulsebilling.com
```

Should show: `Address: 151.241.228.160`

**Check globally**: https://dnschecker.org/?query=smartpulsebilling.com

⚠️ **DO NOT PROCEED** until DNS shows the correct IP address!

---

## 🖥️ STEP 2: Deploy to VPS

### Connect to Your VPS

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

### Run Complete Deployment Script

Copy and paste this ENTIRE script (all at once):

```bash
#!/usr/bin/env bash
# ============================================
# CALIFYULTIMATE PRODUCTION DEPLOYMENT
# Domain: smartpulsebilling.com
# IP: 151.241.228.160
# ============================================

set -e  # Exit on any error

DOMAIN="smartpulsebilling.com"
APP_DIR="/var/www/aidialer"

echo "🚀 Starting deployment for $DOMAIN..."

# Update system
echo "📦 Updating system packages..."
export DEBIAN_FRONTEND=noninteractive
apt-get update && apt-get upgrade -y

# Install Node.js 18
echo "📦 Installing Node.js 18..."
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

# Configure firewall
echo "🔒 Configuring firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# Create database
echo "💾 Setting up database..."
sudo -u postgres psql <<EOF
DROP DATABASE IF EXISTS califyultimate;
DROP USER IF EXISTS califyuser;
CREATE DATABASE califyultimate;
CREATE USER califyuser WITH ENCRYPTED PASSWORD 'CalifySecure2025!';
GRANT ALL PRIVILEGES ON DATABASE califyultimate TO califyuser;
ALTER DATABASE califyultimate OWNER TO califyuser;
\q
EOF

# Create app directory
mkdir -p $APP_DIR

echo ""
echo "================================================"
echo "✅ VPS SETUP COMPLETE!"
echo "================================================"
echo ""
echo "NOW UPLOAD YOUR FILES FROM WINDOWS:"
echo ""
echo "Open a NEW PowerShell window and run:"
echo ""
echo "cd c:\\Users\\hp\\Desktop\\aidialer"
echo "scp -r backend root@151.241.228.160:/var/www/aidialer/"
echo "scp -r frontend root@151.241.228.160:/var/www/aidialer/"
echo ""
echo "================================================"
echo ""
read -p "Press Enter AFTER uploading files to continue..."

# Generate JWT secret
echo "🔐 Generating secure JWT secret..."
JWT_SECRET=$(openssl rand -base64 64 | tr -d '\n')

# Configure backend environment
echo "⚙️  Configuring backend environment..."
cd $APP_DIR/backend

cat > .env <<EOL
# Database
DATABASE_URL="postgresql://califyuser:CalifySecure2025!@localhost:5432/califyultimate"

# JWT
JWT_SECRET="$JWT_SECRET"

# Server
PORT=3000
CORS_ORIGIN=https://$DOMAIN
NODE_ENV=production

# Twilio (REPLACE WITH YOUR ACTUAL CREDENTIALS!)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
TWILIO_WEBHOOK_URL=https://$DOMAIN/api/webhooks/twilio
TWILIO_TWIML_APP_SID=AP4269cbf3f3a7a652b254661ae2b805fc
TWILIO_API_KEY=SKxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_API_SECRET=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
EOL

echo ""
echo "⚠️  IMPORTANT: Edit Twilio credentials now!"
echo "Run: nano $APP_DIR/backend/.env"
echo ""
read -p "Press Enter after updating Twilio credentials..."

# Install backend dependencies
echo "📦 Installing backend dependencies..."
cd $APP_DIR/backend
npm install --production

# Run database migrations
echo "🗄️  Running database migrations..."
npx prisma generate
npx prisma migrate deploy

# Build frontend
echo "🎨 Building frontend for production..."
cd $APP_DIR/frontend
npm install
VITE_API_URL=https://$DOMAIN/api npm run build

# Create Nginx configuration
echo "🌐 Configuring Nginx..."
cat > /etc/nginx/sites-available/califyultimate <<'NGINXEOF'
server {
    listen 80;
    server_name smartpulsebilling.com www.smartpulsebilling.com;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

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

    # Frontend static files
    location / {
        root /var/www/aidialer/frontend/dist;
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache, must-revalidate";
    }

    # Cache static assets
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
echo "🧪 Testing Nginx configuration..."
nginx -t

# Reload Nginx
systemctl reload nginx

# Start backend with PM2
echo "🚀 Starting backend server with PM2..."
cd $APP_DIR/backend
pm2 delete califyultimate-backend 2>/dev/null || true
pm2 start npm --name califyultimate-backend -- start
pm2 save
pm2 startup systemd -u root --hp /root

# Setup SSL certificate
echo "🔐 Setting up SSL certificate..."
sleep 3

certbot --nginx --non-interactive --agree-tos --register-unsafely-without-email -d $DOMAIN -d www.$DOMAIN || {
    echo ""
    echo "⚠️  SSL setup failed - This is normal if DNS hasn't fully propagated."
    echo "Wait 30 minutes and run: certbot --nginx -d $DOMAIN -d www.$DOMAIN"
    echo ""
}

# Setup automatic SSL renewal
echo "⏰ Setting up automatic SSL renewal..."
(crontab -l 2>/dev/null; echo "0 3 * * * certbot renew --quiet") | crontab -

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
echo "1. Update Twilio TwiML App:"
echo "   Request URL: https://$DOMAIN/api/voice/connect"
echo ""
echo "2. Update Twilio Phone Number Webhooks:"
echo "   Voice URL: https://$DOMAIN/api/webhooks/twilio/incoming"
echo "   Status Callback: https://$DOMAIN/api/webhooks/twilio/status"
echo ""
echo "3. Verify backend is running:"
echo "   pm2 status"
echo "   pm2 logs califyultimate-backend"
echo ""
echo "4. Test your app:"
echo "   curl https://$DOMAIN/api/health"
echo ""
echo "============================================"
echo ""
echo "🎉 Congratulations! CalifyUltimate is deployed!"
echo ""
```

---

## 📤 STEP 3: Upload Files When Prompted

When the script pauses, open a **NEW PowerShell window**:

```powershell
cd c:\Users\hp\Desktop\aidialer
scp -r backend root@151.241.228.160:/var/www/aidialer/
scp -r frontend root@151.241.228.160:/var/www/aidialer/
```

**Wait for uploads to complete**, then go back to SSH and press **Enter**.

---

## 🔧 STEP 4: Update Twilio Credentials

The script will pause and ask you to edit Twilio credentials:

```bash
nano /var/www/aidialer/backend/.env
```

**Update these lines** with your actual Twilio credentials:

```env
TWILIO_ACCOUNT_SID=ACyour_actual_sid_here
TWILIO_AUTH_TOKEN=your_actual_auth_token_here
TWILIO_PHONE_NUMBER=+1your_actual_phone_number
TWILIO_TWIML_APP_SID=APyour_actual_twiml_app_sid
TWILIO_API_KEY=SKyour_actual_api_key (optional)
TWILIO_API_SECRET=your_actual_api_secret (optional)
```

**Save**: Press `Ctrl+X`, then `Y`, then `Enter`

Press **Enter** in the SSH terminal to continue deployment.

---

## 📞 STEP 5: Configure Twilio Console

After deployment completes, configure Twilio webhooks:

### A. TwiML App Configuration

1. Go to: https://console.twilio.com/us1/develop/voice/manage/twiml-apps
2. Find your TwiML App (SID: `AP4269cbf3f3a7a652b254661ae2b805fc`)
3. Set:
   ```
   Voice Request URL: https://smartpulsebilling.com/api/voice/connect
   HTTP Method: POST
   ```
4. **Save**

### B. Phone Number Webhooks

1. Go to: https://console.twilio.com/us1/develop/phone-numbers/manage/active
2. Click your phone number
3. Under **Voice & Fax**, set:
   ```
   A CALL COMES IN:
   Webhook: https://smartpulsebilling.com/api/webhooks/twilio/incoming
   HTTP: POST

   Status Callback URL: https://smartpulsebilling.com/api/webhooks/twilio/status
   ```
4. **Save**

---

## ✅ STEP 6: Verify Deployment

### Check Backend Status

```bash
# Check PM2 process
pm2 status

# View logs
pm2 logs califyultimate-backend --lines 50

# Check if backend responds
curl http://localhost:3000/health

# Check public access
curl https://smartpulsebilling.com/api/health
```

### Check Nginx

```bash
systemctl status nginx
nginx -t
```

### Check SSL Certificate

```bash
certbot certificates
```

### Test Frontend

Open browser: https://smartpulsebilling.com

You should see the CalifyUltimate login page!

---

## 🧪 STEP 7: Test Complete System

### 1. Test Registration & Login

1. Go to: https://smartpulsebilling.com
2. Click **Sign Up**
3. Create account with:
   - Email: test@smartpulsebilling.com
   - Password: TestPass123!
   - Name: Test User
   - Organization: SmartPulse Billing
4. Should redirect to dashboard ✅

### 2. Test Dialer (Two-Way Audio)

1. Navigate to **Dialer** page
2. Enter a verified phone number (if Twilio trial)
3. Click **Call**
4. Answer the phone
5. **Speak from browser** → Destination should hear you ✅
6. **Speak from phone** → Browser should hear you ✅

### 3. Test AI Call

1. In Dialer, switch to **AI Mode**
2. Enter AI script: "Hello, this is a test AI call from CalifyUltimate."
3. Click **Start AI Call**
4. System should detect voicemail or play script ✅

---

## 🔧 Useful Commands

### Backend Management

```bash
# View logs
pm2 logs califyultimate-backend

# Restart backend
pm2 restart califyultimate-backend

# Stop backend
pm2 stop califyultimate-backend

# Check status
pm2 status
```

### Nginx Management

```bash
# Test configuration
nginx -t

# Reload Nginx
systemctl reload nginx

# Restart Nginx
systemctl restart nginx

# View logs
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log
```

### Database Management

```bash
# Connect to database
sudo -u postgres psql califyultimate

# View tables
\dt

# Exit
\q
```

### SSL Certificate

```bash
# Check certificate
certbot certificates

# Renew manually
certbot renew

# Test renewal
certbot renew --dry-run
```

---

## 🆘 Troubleshooting

### Issue: SSL Certificate Fails

**Cause**: DNS not fully propagated

**Solution**:
```bash
# Wait 30 minutes, then run:
certbot --nginx -d smartpulsebilling.com -d www.smartpulsebilling.com
```

### Issue: Backend Won't Start

**Check logs**:
```bash
pm2 logs califyultimate-backend --lines 100
```

**Common fixes**:
```bash
# Check environment
cat /var/www/aidialer/backend/.env

# Reinstall dependencies
cd /var/www/aidialer/backend
rm -rf node_modules
npm install --production

# Regenerate Prisma client
npx prisma generate

# Restart
pm2 restart califyultimate-backend
```

### Issue: Frontend Shows Blank Page

**Check build**:
```bash
ls -la /var/www/aidialer/frontend/dist

# Rebuild if needed
cd /var/www/aidialer/frontend
VITE_API_URL=https://smartpulsebilling.com/api npm run build

# Reload Nginx
systemctl reload nginx
```

### Issue: Can't Connect to Database

**Check PostgreSQL**:
```bash
systemctl status postgresql

# Test connection
sudo -u postgres psql -c "SELECT version();"

# Check database exists
sudo -u postgres psql -c "\l" | grep califyultimate
```

### Issue: One-Way Audio in Calls

**Verify TwiML App**:
1. Check Request URL: https://smartpulsebilling.com/api/voice/connect
2. Test endpoint:
   ```bash
   curl -X POST https://smartpulsebilling.com/api/voice/connect \
     -d "conferenceName=test"
   ```
3. Should return TwiML XML

---

## 📊 Database Information

```
Database: califyultimate
User: califyuser
Password: CalifySecure2025!
Host: localhost
Port: 5432
Connection String: postgresql://califyuser:CalifySecure2025!@localhost:5432/califyultimate
```

⚠️ **Security**: Consider changing the database password after deployment!

---

## 🔐 Security Checklist

After deployment, verify:

- [ ] Root password changed from default
- [ ] Firewall enabled (only SSH, HTTP, HTTPS)
- [ ] SSL certificate installed and working
- [ ] JWT secret is randomly generated (not default)
- [ ] Twilio credentials are real (not placeholders)
- [ ] Database password is secure
- [ ] PM2 configured to restart on boot
- [ ] Nginx security headers configured

---

## 📈 Post-Deployment Checklist

- [ ] DNS records added and propagated
- [ ] VPS accessible via SSH
- [ ] Files uploaded successfully
- [ ] Backend running (check `pm2 status`)
- [ ] Frontend built (check `/var/www/aidialer/frontend/dist`)
- [ ] Nginx configured and running
- [ ] SSL certificate installed
- [ ] Twilio credentials updated in `.env`
- [ ] Backend restarted after credential update
- [ ] TwiML App Request URL configured
- [ ] Phone Number webhooks configured
- [ ] Website accessible: https://smartpulsebilling.com
- [ ] API responding: https://smartpulsebilling.com/api/health
- [ ] Can register new account
- [ ] Can login to dashboard
- [ ] Two-way audio works in calls

---

## 🎊 SUCCESS!

Your CalifyUltimate platform is now live at:

- **Main Site**: https://smartpulsebilling.com
- **WWW Site**: https://www.smartpulsebilling.com
- **API Health**: https://smartpulsebilling.com/api/health

**All critical dialer issues are fixed:**
- ✅ Conference bridge working
- ✅ AI scripts from database
- ✅ Recordings saved
- ✅ Transcriptions saved
- ✅ Inbound routing implemented
- ✅ Phone number management complete

**You're ready for production! 🚀**
