# DNS Records for CalifyUltimate

## Add These Records to Your Domain

### A Records

#### Main Domain
```
Type: A
Name: @ (or yourdomain.com)
Value: 5.180.174.117
TTL: 3600 (or 1 hour)
```

#### WWW Subdomain
```
Type: A
Name: www
Value: 5.180.174.117
TTL: 3600 (or 1 hour)
```

---

## Example Configuration

If your domain is `example.com`:

| Type | Name | Value | TTL |
|------|------|-------|-----|
| A | @ | 5.180.174.117 | 3600 |
| A | www | 5.180.174.117 | 3600 |

---

## Verification

After adding DNS records, wait 5-30 minutes for propagation, then verify:

### Windows PowerShell:
```powershell
nslookup yourdomain.com
nslookup www.yourdomain.com
```

### Linux/Mac Terminal:
```bash
dig yourdomain.com
dig www.yourdomain.com
```

Both should return `5.180.174.117`

---

## Online DNS Checker

You can also check DNS propagation at:
- https://dnschecker.org
- https://www.whatsmydns.net

Enter your domain and check if the A record points to `5.180.174.117`

---

## Common DNS Providers Instructions

### Cloudflare
1. Log in to Cloudflare
2. Select your domain
3. Go to DNS settings
4. Click "Add record"
5. Type: A, Name: @, IPv4 address: 5.180.174.117
6. Click "Add record" again
7. Type: A, Name: www, IPv4 address: 5.180.174.117
8. **Important:** Set Proxy status to "DNS only" (gray cloud) for both records

### Namecheap
1. Log in to Namecheap
2. Go to Domain List
3. Click "Manage" next to your domain
4. Go to "Advanced DNS" tab
5. Add two A records:
   - Host: @, Value: 5.180.174.117
   - Host: www, Value: 5.180.174.117

### GoDaddy
1. Log in to GoDaddy
2. Go to My Products
3. Click DNS next to your domain
4. Add two A records:
   - Name: @, Value: 5.180.174.117
   - Name: www, Value: 5.180.174.117

### Google Domains
1. Log in to Google Domains
2. Select your domain
3. Click "DNS" in the left menu
4. Scroll to "Custom resource records"
5. Add:
   - Name: @, Type: A, TTL: 1H, Data: 5.180.174.117
   - Name: www, Type: A, TTL: 1H, Data: 5.180.174.117

---

## After DNS Propagation

Once DNS records are propagating globally (check with dnschecker.org), you can:

1. Set up SSL certificate on the VPS:
   ```bash
   certbot --nginx -d yourdomain.com -d www.yourdomain.com
   ```

2. Access your application:
   - https://yourdomain.com
   - https://www.yourdomain.com

---

## Troubleshooting

### DNS not propagating
- Wait longer (can take up to 48 hours, usually 5-30 minutes)
- Clear your DNS cache:
  - Windows: `ipconfig /flushdns`
  - Mac: `sudo dscacheutil -flushcache`
  - Linux: `sudo systemd-resolve --flush-caches`

### Wrong IP showing
- Check your DNS provider settings
- Make sure you saved the records
- Verify TTL is set correctly

### SSL certificate fails
- Ensure DNS is fully propagated first
- Check that ports 80 and 443 are open in firewall
- Verify Nginx is running: `systemctl status nginx`

