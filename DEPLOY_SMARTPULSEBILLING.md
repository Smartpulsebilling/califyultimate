# 🚀 Deploy to smartpulsebilling.com

**Live URL:** https://smartpulsebilling.com  
**Time:** 30 minutes

## Quick Steps

1. Push to GitHub (5 min)
2. Deploy on Render.com (15 min)
3. Connect domain (10 min)
4. Update Twilio webhooks (5 min)

## Step 1: GitHub Setup

```bash
cd c:\Users\hp\Desktop\aidialer

# Create repo at: https://github.com/new
# Then run:
git remote set-url origin https://github.com/YOUR_USERNAME/califyultimate.git
git push -u origin main
```

## Step 2: Render Deployment

### A) Create Database
- Go to https://render.com
- New + → PostgreSQL
- Name: califyultimate-db
- Copy Internal Database URL

### B) Deploy Backend
- New + → Web Service
- Connect GitHub repo
- Root Directory: `backend`
- Build: `npm install && npx prisma generate && npm run build`
- Start: `npx prisma migrate deploy && node dist/server.js`

**Environment Variables:**
```
NODE_ENV=production
DATABASE_URL=<from database>
JWT_SECRET=<random string>
CORS_ORIGIN=https://smartpulsebilling.com
TWILIO_ACCOUNT_SID=ACxxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_PHONE_NUMBER=+1xxxxx
TWILIO_WEBHOOK_URL=https://api.smartpulsebilling.com
TWILIO_TWIML_APP_SID=APxxxxx
OPENAI_API_KEY=sk-xxxxx
```

### C) Deploy Frontend
- New + → Static Site
- Same repo
- Root Directory: `frontend`
- Build: `npm install && npm run build`
- Publish: `dist`
- Env: `VITE_API_URL=https://api.smartpulsebilling.com/api`

## Step 3: Connect Domain

### In Render:
1. Backend → Settings → Custom Domain → `api.smartpulsebilling.com`
2. Frontend → Settings → Custom Domain → `smartpulsebilling.com`

### In DNS (your domain registrar):
```
CNAME  api  califyultimate-backend.onrender.com
CNAME  @    califyultimate-frontend.onrender.com
```

Wait 10-60 min for DNS propagation.

## Step 4: Twilio Webhooks

Update at https://console.twilio.com:

- Voice: `https://api.smartpulsebilling.com/api/webhooks/twilio/call`
- Status: `https://api.smartpulsebilling.com/api/webhooks/twilio/status`
- SMS: `https://api.smartpulsebilling.com/api/messages/webhooks/twilio/sms`

## ✅ Test

- https://smartpulsebilling.com (frontend)
- https://api.smartpulsebilling.com/api/webhooks/health (backend)

## Done! 🎉

Your app is live. Sign up, make calls, send SMS!

**Cost:** Free tier or $14/month for production

See DEPLOYMENT_STATUS.md for detailed guide.
