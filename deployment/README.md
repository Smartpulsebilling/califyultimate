# CalifyUltimate Deployment Package

## Quick Start

### Server Details
- **IP:** 5.180.174.117
- **Password:** uT_6qXFq05 (change immediately!)
- **Location:** Russia

### DNS Records to Add

```
Type: A, Name: @, Value: 5.180.174.117, TTL: 3600
Type: A, Name: www, Value: 5.180.174.117, TTL: 3600
```

See [DNS_RECORDS.md](DNS_RECORDS.md) for detailed instructions.

---

## Deployment Files

| File | Description |
|------|-------------|
| `setup-vps.sh` | Initial VPS setup script (run first) |
| `deploy.sh` | Application deployment script (run after uploading files) |
| `nginx-config.conf` | Nginx configuration template |
| `.env.production` | Production environment variables template |
| `DEPLOYMENT_INSTRUCTIONS.md` | Complete step-by-step deployment guide |
| `DNS_RECORDS.md` | DNS configuration instructions |

---

## Deployment Steps Summary

### 1. Add DNS Records
Add A records pointing to `5.180.174.117` (see DNS_RECORDS.md)

### 2. Connect to VPS
```bash
ssh root@5.180.174.117
# Password: uT_6qXFq05
passwd  # Change password immediately
```

### 3. Upload and Run Setup Script
```bash
# From local machine
scp setup-vps.sh root@5.180.174.117:/root/

# On VPS
chmod +x /root/setup-vps.sh
bash /root/setup-vps.sh
```

### 4. Upload Application
```bash
# From local machine
scp -r backend root@5.180.174.117:/var/www/aidialer/
scp -r frontend root@5.180.174.117:/var/www/aidialer/
scp -r deployment root@5.180.174.117:/var/www/aidialer/
```

### 5. Configure Environment
```bash
# On VPS
cd /var/www/aidialer/backend
cp ../deployment/.env.production .env
nano .env  # Update domain and secrets
```

### 6. Deploy Application
```bash
cd /var/www/aidialer
chmod +x deployment/deploy.sh
bash deployment/deploy.sh
```

### 7. Set Up SSL (after DNS propagates)
```bash
certbot --nginx -d yourdomain.com -d www.yourdomain.com
```

---

## Important Notes

1. **Change the root password immediately** after first login
2. **Wait for DNS propagation** (5-30 min) before setting up SSL
3. **Update `.env.production`** with your actual domain
4. **Generate a strong JWT_SECRET** (64 random characters)
5. **Configure Twilio webhooks** with your domain after deployment

---

## What Gets Installed

- Node.js 18.x
- PostgreSQL database
- Nginx web server
- PM2 process manager
- Certbot (Let's Encrypt SSL)
- UFW firewall
- Fail2ban security

---

## Database Credentials

```
Database: califyultimate
User: califyuser
Password: CalifySecure2025!
Host: localhost
Port: 5432
```

---

## Useful Commands

```bash
# View backend logs
pm2 logs califyultimate-backend

# Restart backend
pm2 restart califyultimate-backend

# Check Nginx status
systemctl status nginx

# View Nginx logs
tail -f /var/log/nginx/califyultimate_error.log

# Check SSL certificate
certbot certificates

# Renew SSL
certbot renew
```

---

## Support

For complete instructions, see:
- [DEPLOYMENT_INSTRUCTIONS.md](DEPLOYMENT_INSTRUCTIONS.md) - Full deployment guide
- [DNS_RECORDS.md](DNS_RECORDS.md) - DNS configuration help

---

## Security Checklist

- [ ] Changed root password
- [ ] Added DNS records
- [ ] Updated .env with production values
- [ ] Generated strong JWT_SECRET
- [ ] Set up SSL certificate
- [ ] Configured Twilio webhooks
- [ ] Tested application access
- [ ] Set up backups
- [ ] Enabled automatic security updates

