# CalifyUltimate VPS Deployment Instructions

## Server Information
- **IP Address:** 5.180.174.117
- **Location:** Russia
- **Configuration:** 4 vCore / 8GB RAM / 120GB NVMe
- **Hostname:** ru-vmv2-mini
- **Initial Username:** root
- **Initial Password:** uT_6qXFq05 (CHANGE IMMEDIATELY!)

---

## DNS Configuration

### Add these DNS records to your domain:

```
Type: A
Name: @ (or your domain)
Value: 5.180.174.117
TTL: 3600

Type: A
Name: www
Value: 5.180.174.117
TTL: 3600
```

**Wait for DNS propagation (5-30 minutes) before proceeding with SSL setup.**

---

## Deployment Steps

### Step 1: Connect to VPS

From Windows (using PowerShell):
```bash
ssh root@5.180.174.117
# Enter password: uT_6qXFq05
```

### Step 2: Change Root Password
```bash
passwd
# Enter new secure password twice
```

### Step 3: Upload Setup Script

From your local machine (PowerShell):
```bash
scp c:\Users\hp\Desktop\aidialer\deployment\setup-vps.sh root@5.180.174.117:/root/
```

### Step 4: Run VPS Setup Script

On the VPS:
```bash
chmod +x /root/setup-vps.sh
bash /root/setup-vps.sh
```

This will install:
- Node.js 18.x
- PostgreSQL
- Nginx
- PM2
- Certbot
- Configure firewall
- Create database

### Step 5: Upload Application Files

From your local machine:

```bash
# Create a ZIP of backend and frontend (excluding node_modules)
cd c:\Users\hp\Desktop\aidialer

# Upload backend
scp -r backend root@5.180.174.117:/var/www/aidialer/

# Upload frontend
scp -r frontend root@5.180.174.117:/var/www/aidialer/

# Upload deployment files
scp -r deployment root@5.180.174.117:/var/www/aidialer/
```

### Step 6: Configure Environment Variables

On the VPS:
```bash
cd /var/www/aidialer/backend

# Copy production environment file
cp ../deployment/.env.production .env

# Edit with your domain
nano .env
```

**Update these values in .env:**
- Replace `yourdomain.com` with your actual domain
- Generate a secure JWT_SECRET (64 random characters)
- Update any API keys if needed
- Save and exit (Ctrl+X, Y, Enter)

### Step 7: Update Nginx Configuration

```bash
# Edit nginx config with your domain
nano /var/www/aidialer/deployment/nginx-config.conf
```

Replace all instances of `yourdomain.com` with your actual domain.

### Step 8: Run Deployment Script

```bash
cd /var/www/aidialer
chmod +x deployment/deploy.sh
bash deployment/deploy.sh
```

This will:
- Install dependencies
- Run database migrations
- Build frontend
- Start backend with PM2
- Configure Nginx

### Step 9: Set Up SSL Certificate

**IMPORTANT: Wait for DNS to propagate first!**

Check DNS propagation:
```bash
nslookup yourdomain.com
# Should return 5.180.174.117
```

Install SSL certificate:
```bash
certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

Follow the prompts:
- Enter your email
- Agree to terms
- Choose to redirect HTTP to HTTPS (option 2)

### Step 10: Verify Deployment

Check if services are running:
```bash
# Check PM2 status
pm2 status

# Check PM2 logs
pm2 logs califyultimate-backend --lines 50

# Check Nginx status
systemctl status nginx

# Check if port 3000 is listening
netstat -tlnp | grep 3000
```

Visit your domain:
- `https://yourdomain.com` - Should show the frontend
- `https://yourdomain.com/api/health` - Should return backend health status

---

## Post-Deployment

### Configure Twilio Webhooks

Update your Twilio TwiML App with:
- Voice URL: `https://yourdomain.com/api/webhooks/twilio/call`
- Status Callback URL: `https://yourdomain.com/api/webhooks/twilio/status`

### Monitoring Commands

```bash
# View backend logs
pm2 logs califyultimate-backend

# View Nginx logs
tail -f /var/log/nginx/califyultimate_access.log
tail -f /var/log/nginx/califyultimate_error.log

# Restart backend
pm2 restart califyultimate-backend

# Check system resources
htop

# Check disk usage
df -h
```

### Updating the Application

```bash
# Upload new files
scp -r backend root@5.180.174.117:/var/www/aidialer/
scp -r frontend root@5.180.174.117:/var/www/aidialer/

# On VPS
cd /var/www/aidialer/backend
npm install --production
npx prisma migrate deploy

cd /var/www/aidialer/frontend
npm install
npm run build

# Restart backend
pm2 restart califyultimate-backend

# Reload Nginx
systemctl reload nginx
```

---

## Security Recommendations

### 1. Create Non-Root User (Recommended)

```bash
adduser deploy
usermod -aG sudo deploy
su - deploy
```

### 2. Set Up SSH Key Authentication

From local machine:
```bash
ssh-keygen -t rsa -b 4096
scp ~/.ssh/id_rsa.pub root@5.180.174.117:/root/.ssh/authorized_keys
```

### 3. Disable Password Authentication

```bash
nano /etc/ssh/sshd_config
# Set: PasswordAuthentication no
systemctl restart sshd
```

### 4. Enable Automatic Security Updates

```bash
apt-get install unattended-upgrades
dpkg-reconfigure unattended-upgrades
```

### 5. Set Up Backup

```bash
# Create backup script
nano /root/backup.sh
```

Add:
```bash
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
pg_dump califyultimate > /root/backups/db_$DATE.sql
tar -czf /root/backups/app_$DATE.tar.gz /var/www/aidialer
# Keep only last 7 days
find /root/backups -type f -mtime +7 -delete
```

```bash
chmod +x /root/backup.sh
crontab -e
# Add: 0 2 * * * /root/backup.sh
```

---

## Troubleshooting

### Backend won't start
```bash
pm2 logs califyultimate-backend
# Check for errors in environment variables or database connection
```

### Database connection failed
```bash
# Check PostgreSQL is running
systemctl status postgresql

# Test connection
psql -U califyuser -d califyultimate -h localhost
```

### Nginx 502 Bad Gateway
```bash
# Check if backend is running
pm2 status

# Check backend port
netstat -tlnp | grep 3000

# Check Nginx error logs
tail -f /var/log/nginx/califyultimate_error.log
```

### SSL Certificate Issues
```bash
# Renew certificate manually
certbot renew

# Test renewal
certbot renew --dry-run
```

---

## Support

For issues, check:
1. PM2 logs: `pm2 logs`
2. Nginx logs: `/var/log/nginx/`
3. System logs: `journalctl -xe`

