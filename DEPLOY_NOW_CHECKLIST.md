# 🚀 Deploy to smartpulsebilling.com - LIVE CHECKLIST

**Status**: Ready to Deploy
**Repository**: https://github.com/CalifyUltimate/Califyultimateaidialer
**Target Domain**: smartpulsebilling.com

---

## ✅ STEP 1: Deploy to Render.com (15 minutes)

### 1.1 Go to Render Dashboard
🔗 **Open**: https://dashboard.render.com

- Click **Sign Up** or **Log In**
- Use **"Continue with GitHub"** (recommended)
- Authorize Render to access your GitHub repositories

### 1.2 Deploy Using Blueprint
- Click **"New +"** button (top right)
- Select **"Blueprint"**
- Choose repository: **CalifyUltimate/Califyultimateaidialer**
- Render will detect `render.yaml` automatically
- Click **"Apply"**

### 1.3 Configure Environment Variables
Render will create 3 services:
1. **califyultimate-db** (PostgreSQL database)
2. **califyultimate-backend** (Backend API)
3. **califyultimate-frontend** (React frontend)

Click on **califyultimate-backend** service → **Environment** tab

**ADD THESE ENVIRONMENT VARIABLES:**

```env
# Required - Add your credentials here
TWILIO_ACCOUNT_SID=<PASTE_YOUR_TWILIO_ACCOUNT_SID>
TWILIO_AUTH_TOKEN=<PASTE_YOUR_TWILIO_AUTH_TOKEN>
TWILIO_PHONE_NUMBER=<PASTE_YOUR_TWILIO_PHONE_NUMBER>
TWILIO_TWIML_APP_SID=<PASTE_YOUR_TWIML_APP_SID>
OPENAI_API_KEY=<PASTE_YOUR_OPENAI_KEY>

# Required - Set these exactly as shown
TWILIO_WEBHOOK_URL=https://api.smartpulsebilling.com
CORS_ORIGIN=https://smartpulsebilling.com

# Optional - Add if you have Stripe
STRIPE_SECRET_KEY=<YOUR_STRIPE_KEY_IF_YOU_HAVE_IT>
STRIPE_WEBHOOK_SECRET=<YOUR_STRIPE_WEBHOOK_IF_YOU_HAVE_IT>
```

Click on **califyultimate-frontend** service → **Environment** tab

**ADD THIS ENVIRONMENT VARIABLE:**

```env
VITE_API_URL=https://api.smartpulsebilling.com/api
```

### 1.4 Wait for Deployment
- Render will automatically build and deploy (5-10 minutes)
- Watch the logs to see progress
- Wait until you see "Live" status on all services

**Note the URLs** (will look like):
- Backend: `https://califyultimate-backend.onrender.com`
- Frontend: `https://califyultimate-frontend.onrender.com`

---

## ✅ STEP 2: Add Custom Domains in Render (5 minutes)

### 2.1 Add Backend Domain
- Click on **califyultimate-backend** service
- Go to **Settings** → scroll to **Custom Domains**
- Click **"Add Custom Domain"**
- Enter: `api.smartpulsebilling.com`
- Click **"Verify"** and **"Save"**

Render will show you a CNAME record. **Copy this value** (will look like: `califyultimate-backend.onrender.com`)

### 2.2 Add Frontend Domains
- Click on **califyultimate-frontend** service
- Go to **Settings** → scroll to **Custom Domains**
- Click **"Add Custom Domain"**
- Enter: `smartpulsebilling.com`
- Click **"Save"**
- Click **"Add Custom Domain"** again
- Enter: `www.smartpulsebilling.com`
- Click **"Save"**

Render will show you a CNAME record. **Copy this value** (will look like: `califyultimate-frontend.onrender.com`)

---

## ✅ STEP 3: Configure DNS Records (5 minutes)

**Go to your domain registrar** where you registered smartpulsebilling.com:
- GoDaddy: https://dcc.godaddy.com/manage/dns
- Namecheap: Domain List → Manage → Advanced DNS
- Cloudflare: Dashboard → DNS
- Other: Find your DNS management section

**ADD THESE DNS RECORDS:**

| Type  | Name/Host | Value/Points To                          | TTL  |
|-------|-----------|------------------------------------------|------|
| CNAME | api       | califyultimate-backend.onrender.com      | 3600 |
| CNAME | @         | califyultimate-frontend.onrender.com     | 3600 |
| CNAME | www       | califyultimate-frontend.onrender.com     | 3600 |

**Important Notes:**
- Some registrars don't allow CNAME for root domain (@). If you see an error:
  - Use **A record** instead: `@` → Get IP from Render support or use ALIAS/ANAME if available
  - Or use `www` as primary and redirect @ to www
- Save all changes

---

## ✅ STEP 4: Wait for DNS Propagation (10-60 minutes)

**Check DNS propagation status:**
🔗 https://dnschecker.org

Enter:
- `smartpulsebilling.com`
- `api.smartpulsebilling.com`
- `www.smartpulsebilling.com`

Wait until you see green checkmarks worldwide (usually 10-30 minutes)

---

## ✅ STEP 5: Update Twilio Webhooks (3 minutes)

**Go to Twilio Console:**
🔗 https://console.twilio.com

### 5.1 Update Phone Number Webhooks
- Go to **Phone Numbers** → **Manage** → **Active Numbers**
- Click on your Twilio phone number
- Scroll to **Voice Configuration**:
  - A CALL COMES IN: **Webhook**
  - URL: `https://api.smartpulsebilling.com/api/webhooks/twilio/call`
  - HTTP: **POST**
- Scroll to **Messaging Configuration**:
  - A MESSAGE COMES IN: **Webhook**
  - URL: `https://api.smartpulsebilling.com/api/messages/webhooks/twilio/sms`
  - HTTP: **POST**
- Click **Save**

### 5.2 Update TwiML App (for browser calling)
- Go to **Voice** → **TwiML Apps**
- Click on your TwiML App
- Voice Request URL: `https://api.smartpulsebilling.com/api/webhooks/twilio/call`
- Status Callback URL: `https://api.smartpulsebilling.com/api/webhooks/twilio/status`
- Click **Save**

---

## ✅ STEP 6: Test Your Deployment (5 minutes)

### 6.1 Test Backend
Open in browser:
```
https://api.smartpulsebilling.com/api/webhooks/health
```

**Expected Response:**
```json
{"status":"ok","message":"Webhook endpoint is reachable"}
```

### 6.2 Test Frontend
Open in browser:
```
https://smartpulsebilling.com
```

**Expected Result:**
- CalifyUltimate landing page loads
- No console errors
- Can see login/signup buttons

### 6.3 Create First User
- Click **"Sign Up"**
- Enter your details:
  - Name
  - Email
  - Password
  - Organization name
- Click **"Create Account"**
- You'll be logged in as SUPERADMIN (first user)

### 6.4 Test Dialing
- Go to **"Dialer"** page
- Allow microphone permissions
- Try making a test call to your verified phone number

---

## ✅ DEPLOYMENT COMPLETE! 🎉

Your app is now live at:
- 🌐 **Frontend**: https://smartpulsebilling.com
- 🔧 **Backend API**: https://api.smartpulsebilling.com
- 📊 **Health Check**: https://api.smartpulsebilling.com/api/webhooks/health

---

## 🔧 Useful Commands & Links

### Render Dashboard
- Logs: Dashboard → Service → Logs tab
- Restart: Dashboard → Service → Manual Deploy → Deploy latest commit
- Environment: Dashboard → Service → Environment tab

### Monitor Your App
- Backend logs: Render dashboard → califyultimate-backend → Logs
- Database: Render dashboard → califyultimate-db → Connect (use Prisma Studio)
- Frontend: Check browser console for errors

### Troubleshooting
- **Frontend shows white screen**: Check VITE_API_URL is set correctly
- **API returns 500 errors**: Check backend logs in Render
- **Database connection fails**: Verify DATABASE_URL is set (auto-configured)
- **Twilio calls fail**: Verify webhook URLs are correct and using HTTPS

---

## 📞 Support

If you encounter issues:
1. Check Render service logs
2. Verify all environment variables are set
3. Check DNS propagation status
4. Verify Twilio webhooks are updated

**Your app should be fully functional within 60 minutes!**
