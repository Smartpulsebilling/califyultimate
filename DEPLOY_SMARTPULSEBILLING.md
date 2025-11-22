# Deploy SmartPulseBilling.com - Quick Guide

## Server Details
- **Domain:** smartpulsebilling.com
- **IP:** 151.241.228.160
- **Location:** France
- **Password:** Jg6+Ji%su8 (change immediately!)
- **OS:** Ubuntu 24.04

---

## DNS Records - VERIFY THESE!

Make sure these A records are added to your domain:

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

Check DNS propagation at: https://dnschecker.org

---

## DEPLOYMENT (3 Simple Steps)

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

### Step 2: Upload Deployment Script

In a **NEW PowerShell window** on your Windows machine:

```powershell
cd c:\Users\hp\Desktop\aidialer
scp deployment/deploy-smartpulsebilling.sh root@151.241.228.160:/root/
```

---

### Step 3: Run Deployment

Back in your SSH session:

```bash
chmod +x /root/deploy-smartpulsebilling.sh
bash /root/deploy-smartpulsebilling.sh
```

The script will:
1. Install all required software (Node.js, PostgreSQL, Nginx, etc.)
2. Configure database and firewall
3. Pause and ask you to upload files
4. Configure and deploy your application
5. Set up SSL certificate

**When prompted to upload files**, open a NEW PowerShell window and run:

```powershell
cd c:\Users\hp\Desktop\aidialer
scp -r backend root@151.241.228.160:/var/www/aidialer/
scp -r frontend root@151.241.228.160:/var/www/aidialer/
scp -r deployment root@151.241.228.160:/var/www/aidialer/
```

Then press Enter in the SSH session to continue.

---

## After Deployment

Your app will be live at:
- **https://smartpulsebilling.com**
- **https://www.smartpulsebilling.com**

### Update Twilio Webhooks

Go to your Twilio Console and update:
- **Voice URL:** `https://smartpulsebilling.com/api/webhooks/twilio/call`
- **Status Callback:** `https://smartpulsebilling.com/api/webhooks/twilio/status`

---

## Verify Deployment

Check if everything is running:

```bash
# Check PM2 status
pm2 status

# View logs
pm2 logs califyultimate-backend --lines 20

# Check Nginx
systemctl status nginx

# Test backend
curl http://localhost:3000/api/health

# Check SSL certificate
certbot certificates
```

---

## Useful Commands

```bash
# View live logs
pm2 logs califyultimate-backend

# Restart application
pm2 restart califyultimate-backend

# Check Nginx errors
tail -f /var/log/nginx/error.log

# Restart Nginx
systemctl restart nginx

# Renew SSL certificate
certbot renew

# Check firewall status
ufw status

# Connect to database
sudo -u postgres psql califyultimate
```

---

## Database Info

```
Database: califyultimate
User: califyuser
Password: CalifySecure2025!
Host: localhost
Port: 5432
```

---

## Troubleshooting

### Can't connect to VPS
```powershell
# Test connection
ping 151.241.228.160
```

### Backend won't start
```bash
pm2 logs califyultimate-backend
cd /var/www/aidialer/backend
cat .env  # Check configuration
```

### SSL certificate fails
- Make sure DNS records point to 151.241.228.160
- Wait 30 minutes for DNS to propagate
- Check: `nslookup smartpulsebilling.com`

### Website shows Nginx default page
```bash
# Check if frontend is built
ls -la /var/www/aidialer/frontend/dist

# Reload Nginx
nginx -t
systemctl reload nginx
```

### Database connection errors
```bash
# Check PostgreSQL is running
systemctl status postgresql

# Test database connection
sudo -u postgres psql -c "SELECT version();"
```

---

## Alternative: One-Command Deploy

If you prefer to run everything at once, you can use this single command after connecting to the VPS:

```bash
curl -s https://raw.githubusercontent.com/yourusername/aidialer/main/deployment/deploy-smartpulsebilling.sh | bash
```

(Note: This requires the script to be in a public repository)

---

## Security Notes

1. **Change the root password immediately** after first login
2. **JWT_SECRET** is automatically generated during deployment
3. **Database password** is set to `CalifySecure2025!` - consider changing it
4. **Firewall** is configured to only allow SSH, HTTP, and HTTPS
5. **SSL certificate** is automatically renewed by Certbot

---

## Need Help?

If you encounter any issues:

1. Check the logs: `pm2 logs califyultimate-backend`
2. Check Nginx logs: `tail -f /var/log/nginx/error.log`
3. Verify DNS: `nslookup smartpulsebilling.com`
4. Test backend directly: `curl http://localhost:3000/api/health`

---

**Your app should be live at: https://smartpulsebilling.com**
