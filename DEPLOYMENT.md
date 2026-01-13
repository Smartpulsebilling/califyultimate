# Deployment Guide for CalifyUltimate

This guide provides step-by-step instructions for deploying CalifyUltimate to various cloud platforms.

## Quick Deploy Options

### Option 1: Render.com (Recommended - Easiest)

**Pros:** Free tier, automatic deployments, PostgreSQL included, simple setup
**Cons:** Services sleep after 15 minutes of inactivity on free tier

#### Steps:
1. **Create Render Account**: Go to https://render.com and sign up
2. **Connect GitHub**: Link your GitHub repository (https://github.com/CalifyUltimate/Califyultimateaidialer.git)
3. **Deploy from Blueprint**:
   - Click "New" → "Blueprint"
   - Select your repository
   - Render will automatically detect `render.yaml` and create both backend and database
4. **Configure Environment Variables**:
   - Go to Backend service → Environment
   - Add your Twilio, Stripe, and OpenAI credentials
   - Update `CORS_ORIGIN` to your frontend URL
5. **Deploy Frontend**:
   - Click "New" → "Static Site"
   - Select your repository
   - Build command: `cd frontend && npm install && npm run build`
   - Publish directory: `frontend/dist`
   - Add environment variable: `VITE_API_URL` = `https://califyultimate-backend.onrender.com/api`

**Live in 5-10 minutes!**

---

### Option 2: Railway.app (Great for Backend)

**Pros:** Easy PostgreSQL setup, good free tier, fast deployments
**Cons:** Requires separate frontend hosting

#### Steps:
1. **Create Railway Account**: Go to https://railway.app and sign up
2. **Deploy Backend**:
   - Click "New Project" → "Deploy from GitHub repo"
   - Select your repository
   - Railway detects `railway.json` automatically
   - Add PostgreSQL: Click "+ New" → "Database" → "PostgreSQL"
3. **Configure Environment Variables**:
   - Click on backend service → "Variables"
   - Add all environment variables from `backend/.env.example`
   - Set `DATABASE_URL` to `${{Postgres.DATABASE_URL}}` (Railway auto-links)
4. **Deploy Frontend** (use Vercel - see Option 3)

---

### Option 3: Vercel (Frontend) + Railway/Render (Backend)

**Pros:** Best frontend performance, automatic previews, excellent for React apps
**Cons:** Requires backend deployed elsewhere

#### Steps:
1. **Deploy Backend First** (use Railway or Render above)
2. **Create Vercel Account**: Go to https://vercel.com and sign up
3. **Import Project**:
   - Click "Add New" → "Project"
   - Import from GitHub: https://github.com/CalifyUltimate/Califyultimateaidialer.git
4. **Configure Build Settings**:
   - Framework Preset: Vite
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
5. **Add Environment Variable**:
   - `VITE_API_URL` = `https://your-backend-url.railway.app/api`
6. **Deploy** - Vercel will auto-deploy on every push to main

---

### Option 4: DigitalOcean App Platform

**Pros:** Reliable, good pricing, full control
**Cons:** No free tier (starts at $5/month)

#### Steps:
1. **Create DigitalOcean Account**: https://www.digitalocean.com
2. **Create App**:
   - Go to Apps → Create App
   - Connect GitHub repository
3. **Configure Backend**:
   - Detected as: Node.js
   - Build command: `cd backend && npm install && npx prisma generate && npm run build`
   - Run command: `cd backend && npx prisma migrate deploy && node dist/server.js`
   - HTTP Port: 3000
   - Add Managed Database (PostgreSQL)
4. **Configure Frontend**:
   - Type: Static Site
   - Build command: `cd frontend && npm install && npm run build`
   - Output directory: `frontend/dist`
   - Environment: `VITE_API_URL`
5. **Configure Environment Variables** for backend
6. **Deploy**

---

## Environment Variables Checklist

### Backend Environment Variables (Required)
```env
DATABASE_URL=postgresql://...          # Auto-provided by hosting platform
JWT_SECRET=your-super-secret-key       # Generate with: openssl rand -base64 32
NODE_ENV=production
PORT=3000                              # Usually auto-set by platform
CORS_ORIGIN=https://your-frontend-url.vercel.app

# Twilio (Required for calls/SMS)
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
TWILIO_WEBHOOK_URL=https://your-backend-url.onrender.com
TWILIO_TWIML_APP_SID=APxxxx

# Stripe (Optional - system works without)
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx

# OpenAI (Required for AI features)
OPENAI_API_KEY=sk-xxxx

# Rate Limiting (Optional)
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=200
```

### Frontend Environment Variables
```env
VITE_API_URL=https://your-backend-url.onrender.com/api
```

---

## Post-Deployment Steps

### 1. Update Twilio Webhooks
Go to Twilio Console and update webhook URLs:
- Voice webhook: `https://your-backend-url/api/webhooks/twilio/call`
- AI call webhook: `https://your-backend-url/api/webhooks/twilio/ai-call`
- Status webhook: `https://your-backend-url/api/webhooks/twilio/status`
- SMS webhook: `https://your-backend-url/api/messages/webhooks/twilio/sms`
- SMS status webhook: `https://your-backend-url/api/messages/webhooks/twilio/sms-status`

### 2. Update Stripe Webhooks (if using Stripe)
Go to Stripe Dashboard → Webhooks:
- Endpoint URL: `https://your-backend-url/api/billing/webhook`
- Events to send: `checkout.session.completed`, `invoice.payment_succeeded`, `invoice.payment_failed`

### 3. Test Deployment
```bash
# Test backend health
curl https://your-backend-url/api/webhooks/health

# Test frontend
Open browser: https://your-frontend-url.vercel.app
```

### 4. Create First User
1. Open frontend URL
2. Click "Sign Up"
3. Create account (first user becomes SUPERADMIN)
4. Verify email works (if configured)

---

## Continuous Deployment

All platforms support automatic deployments:
- **Push to GitHub main branch** → Automatic deployment
- **Pull Request** → Preview deployment (Vercel/Render)
- **Rollback**: Use platform dashboard to rollback to previous version

---

## Monitoring & Logs

### Render
- Dashboard → Service → Logs tab
- Real-time log streaming
- Metrics: CPU, Memory, HTTP requests

### Railway
- Dashboard → Service → Deployments → View Logs
- Metrics dashboard with graphs

### Vercel
- Dashboard → Project → Deployments → View Function Logs
- Analytics: Real User Monitoring (RUM)

---

## Cost Estimates

| Platform | Free Tier | Paid Tier |
|----------|-----------|-----------|
| **Render** | 750 hrs/month (sleeps after 15min) | $7/month (always on) |
| **Railway** | $5 credit/month | $0.000463/GB-hour |
| **Vercel** | 100GB bandwidth | $20/month (Pro) |
| **DigitalOcean** | No free tier | $5/month (starter) |

**Recommended for production**: Render $7/month backend + Vercel free frontend = **$7/month total**

---

## Troubleshooting Deployments

### Build Fails
- Check build logs in platform dashboard
- Verify `package.json` scripts are correct
- Ensure Prisma generates before TypeScript compilation

### Database Connection Issues
- Verify `DATABASE_URL` environment variable is set
- Check database is in same region as backend (lower latency)
- Run migrations: `npx prisma migrate deploy`

### Twilio Webhooks Not Working
- Ensure webhook URLs use HTTPS (not HTTP)
- Check CORS settings allow Twilio's IPs
- Verify backend is publicly accessible (test with curl)

### Frontend Can't Reach Backend
- Verify `VITE_API_URL` is set correctly
- Check CORS_ORIGIN in backend includes frontend URL
- Test backend endpoint directly: `curl https://backend-url/api/webhooks/health`

---

## Custom Domain Setup

### Render
1. Go to service → Settings → Custom Domain
2. Add your domain (e.g., `api.yourdomain.com`)
3. Add CNAME record: `your-service.onrender.com`

### Vercel
1. Go to project → Settings → Domains
2. Add domain (e.g., `yourdomain.com`)
3. Follow DNS instructions

### Update After Domain Change
- Update `CORS_ORIGIN` in backend
- Update `VITE_API_URL` in frontend
- Update Twilio webhook URLs
- Update Stripe webhook URLs

---

## Migration from Old VPS

If you have data on the old VPS (151.241.228.160):

### 1. Backup Database
```bash
# If VPS is accessible
ssh root@151.241.228.160
pg_dump califyultimate > backup.sql

# Download backup
scp root@151.241.228.160:~/backup.sql ./
```

### 2. Restore to New Database
```bash
# On Render/Railway, get database connection string
# Use Prisma Studio or psql to restore
psql $DATABASE_URL < backup.sql
```

### 3. Update DNS
- Point `smartpulsebilling.com` to new deployment
- Update A/CNAME records with your domain registrar
- Wait for DNS propagation (can take up to 48 hours)

---

## Need Help?

- **Render Docs**: https://render.com/docs
- **Railway Docs**: https://docs.railway.app
- **Vercel Docs**: https://vercel.com/docs
- **This Project**: Check CLAUDE.md for development setup
