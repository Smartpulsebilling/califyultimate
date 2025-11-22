# 🔊 FIX ONE-WAY AUDIO ISSUE - Complete Guide

## 🔴 Problem Summary

**Issue**: Person receiving the call can't hear you (browser user)
**Cause**: TwiML App not configured to connect browser to conference
**Status**: ✅ Code fixed, 🔧 Twilio Console configuration needed

---

## ✅ Step 1: Code Fix (DONE)

I've already fixed the code to disable machine detection for manual calls.

**File Changed**: `backend/src/routes/sessions.ts`
- Added `machineDetection: undefined` to prevent 4-6 second audio delays

---

## 🔧 Step 2: Configure TwiML App (YOU MUST DO THIS)

### Option A: Using Your Current TwiML App

1. **Go to Twilio Console**: https://console.twilio.com/

2. **Navigate to TwiML Apps**:
   - Click **Phone Numbers** in left sidebar
   - Click **Manage**
   - Click **TwiML Apps**

3. **Find Your TwiML App**:
   - Look for App SID: `AP4269cbf3f3a7a652b254661ae2b805fc`
   - OR look for the app name you created

4. **Configure Voice Settings**:

   **CRITICAL - Set these EXACT values:**

   ```
   Voice Configuration:
   ├─ REQUEST URL: https://calify-fixed-dialer.loca.lt/api/voice/connect
   ├─ HTTP METHOD: POST
   ├─ FALLBACK URL: (leave empty)
   └─ STATUS CALLBACK: (leave empty)
   ```

   **⚠️ IMPORTANT**: Replace `calify-fixed-dialer.loca.lt` with your actual public URL:
   - If using localtunnel: Check your current URL (it changes each restart)
   - If using ngrok: Use your ngrok URL (e.g., `https://abc123.ngrok.io`)
   - If deployed: Use your domain (e.g., `https://smartpulsebilling.com`)

5. **Save Configuration**

6. **Verify**: The Request URL should match your current webhook URL base, just different path:
   ```
   Webhooks:  https://your-url.com/api/webhooks/twilio/call
   Voice App: https://your-url.com/api/voice/connect
              └─────── SAME BASE ───────┘
   ```

---

### Option B: Create New TwiML App (If you don't have one)

1. **Go to**: https://console.twilio.com/
2. **Navigate**: Phone Numbers → Manage → TwiML Apps
3. **Click**: "Create new TwiML App"
4. **Fill in**:
   ```
   Friendly Name: CalifyUltimate Voice
   Voice Request URL: https://calify-fixed-dialer.loca.lt/api/voice/connect
   HTTP Method: POST
   ```
5. **Save** and copy the **Application SID** (starts with `AP`)
6. **Update** your `.env` file:
   ```env
   TWILIO_TWIML_APP_SID=AP_YOUR_NEW_SID_HERE
   ```

---

## 🌐 Step 3: Verify Public URL is Accessible

### Check Your Current Public URL:

Run this in your terminal (where backend is running):
```bash
# Look for this line in backend logs:
🌐 Webhook URL: https://calify-fixed-dialer.loca.lt/api/webhooks/twilio
```

### If Using LocalTunnel (Current Setup):

**Problem**: LocalTunnel URLs change every time you restart!

**Check if tunnel is still active**:
```powershell
curl https://calify-fixed-dialer.loca.lt/api/health
```

**If tunnel died, restart it**:
```bash
npx localtunnel --port 3000 --subdomain calify-fixed-dialer
```

**Better Solution - Use ngrok** (more stable):
```powershell
# Install ngrok
npm install -g ngrok

# Start tunnel
ngrok http 3000

# Copy the HTTPS URL (e.g., https://abc123.ngrok.io)
# Update .env:
TWILIO_WEBHOOK_URL=https://abc123.ngrok.io/api/webhooks/twilio
```

---

## 🔄 Step 4: Restart Backend Server

After updating `.env` (if needed):

```bash
# Stop current backend (Ctrl+C in terminal)
# Or if using PM2:
pm2 restart califyultimate-backend

# Start fresh:
cd backend
npm run dev
```

**Verify it started correctly**:
```
✅ Server running on port 3000
✅ Twilio credentials configured
🌐 Webhook URL: https://your-url.com/api/webhooks/twilio
```

---

## ✅ Step 5: Test the Fix

### Make a Test Call:

1. **Go to**: http://localhost:5173 (your frontend)
2. **Navigate to**: Dialer page
3. **Enter**: A verified phone number (if Twilio trial account)
4. **Click**: Call button

### Expected Browser Console Output:

```
✅ Twilio Device registered and ready
🎙️ [CALL DEBUG] Starting manual call to: +1234567890
🎙️ [CALL DEBUG] Conference name: call_CA1234567890abcdef
📞 [CALL DEBUG] Initiating Twilio call...
✅ [CALL DEBUG] Call initiated, SID: CA1234567890abcdef
🎙️ [CALL DEBUG] Joining conference: call_CA1234567890abcdef
✅ [CALL DEBUG] Browser connected to conference
✅ Connection accepted
🔊 Audio ready - both parties should hear each other
```

### Expected Backend Console Output:

```
📞 Call webhook triggered: CA1234567890abcdef
🎙️  Returning conference TwiML for: call_CA1234567890abcdef
🎙️  Browser connecting to conference: call_CA1234567890abcdef
✅ Returning conference TwiML for browser connection to: call_CA1234567890abcdef
```

### Audio Test Checklist:

- [ ] Destination phone rings ✅
- [ ] Destination answers ✅
- [ ] Browser shows "Connected" ✅
- [ ] **Destination speaks → Browser hears** ✅
- [ ] **Browser speaks → Destination hears** ✅ ← **THIS SHOULD NOW WORK!**

---

## 🐛 Troubleshooting

### Issue: Still One-Way Audio

**Check 1**: Verify TwiML App configuration
```bash
# Check your .env file
cat backend/.env | grep TWILIO_TWIML_APP_SID

# Should output: TWILIO_TWIML_APP_SID=AP4269cbf3f3a7a652b254661ae2b805fc
```

**Check 2**: Verify Request URL in Twilio Console
- Go to TwiML Apps
- Check the Request URL matches your current public URL
- Format: `https://your-url.com/api/voice/connect`

**Check 3**: Test the endpoint directly
```powershell
curl -X POST https://calify-fixed-dialer.loca.lt/api/voice/connect `
  -H "Content-Type: application/x-www-form-urlencoded" `
  -d "conferenceName=test_conference"

# Should return TwiML XML:
<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Dial>
    <Conference beep="false" startConferenceOnEnter="true" endConferenceOnExit="true">test_conference</Conference>
  </Dial>
</Response>
```

---

### Issue: Browser Can't Connect to Twilio Device

**Symptoms**:
```
❌ Failed to register Twilio Device
❌ Error: Invalid access token
```

**Fix**: Regenerate access token
1. Make sure backend is running
2. Refresh the browser page
3. Check browser console for new token fetch

---

### Issue: Public URL Not Accessible

**Symptoms**:
```
❌ curl: (7) Failed to connect
❌ Twilio error: 11200 - HTTP retrieval failure
```

**Fix**: Restart your tunnel
```bash
# Stop current tunnel (Ctrl+C)

# Start new tunnel
npx localtunnel --port 3000 --subdomain calify-fixed-dialer

# OR use ngrok (better):
ngrok http 3000

# Update TwiML App Request URL with new URL
```

---

### Issue: Wrong Conference Name

**Symptoms**: Both parties connected but can't hear each other

**Check Backend Logs**:
```
🎙️  Returning conference TwiML for: call_CA111111111
🎙️  Browser connecting to conference: call_CA222222222
                                              ^^^^^^^^^ DIFFERENT!
```

**Fix**: This shouldn't happen with the fixed code, but if it does:
1. Clear browser cache
2. Restart backend
3. Make new test call

---

## 📊 How It Works Now (Technical Details)

### Correct Flow (After Fix):

```
┌──────────────┐
│  1. Browser  │ User clicks "Call" button
│  Click Call  │
└──────┬───────┘
       │
       ▼
┌──────────────────────────────────────┐
│  2. POST /api/sessions/manual        │
│  Creates CallSession in DB           │
│  Status: INITIATED                   │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  3. Twilio Outbound Call             │
│  To: +1234567890                     │
│  Webhook: /api/webhooks/twilio/call  │
│  Machine Detection: DISABLED ✅       │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  4. Destination Phone Rings & Answers│
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  5. Twilio Calls Webhook             │
│  POST /api/webhooks/twilio/call      │
│  Returns: Conference TwiML           │
│  Conference: call_CA1234567890       │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  6. Destination Joins Conference     │
│  Status: Waiting for other party...  │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  7. Browser Calls device.connect()   │
│  Params: { conferenceName: "call_CA1234567890" }
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  8. Twilio Device SDK                │
│  → Calls TwiML App Request URL ✅    │
│  → POST /api/voice/connect           │
│  → Body: { conferenceName: "call_CA1234567890" }
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  9. Backend Returns Conference TwiML │
│  <Conference>call_CA1234567890</Conference>
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  10. Browser Joins SAME Conference ✅│
│  Conference: call_CA1234567890       │
└──────┬───────────────────────────────┘
       │
       ▼
┌──────────────────────────────────────┐
│  11. TWO-WAY AUDIO WORKS! 🎉        │
│  Browser ↔ Conference ↔ Destination  │
└──────────────────────────────────────┘
```

---

## 📝 Quick Reference

### Environment Variables:
```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
TWILIO_WEBHOOK_URL=https://calify-fixed-dialer.loca.lt/api/webhooks/twilio
TWILIO_TWIML_APP_SID=AP4269cbf3f3a7a652b254661ae2b805fc
```

### Critical URLs:
```
Frontend:        http://localhost:5173
Backend API:     http://localhost:3000
Public Webhook:  https://calify-fixed-dialer.loca.lt/api/webhooks/twilio
Public Voice:    https://calify-fixed-dialer.loca.lt/api/voice/connect
```

### Twilio Console Links:
```
TwiML Apps:      https://console.twilio.com/us1/develop/voice/manage/twiml-apps
Phone Numbers:   https://console.twilio.com/us1/develop/phone-numbers/manage/active
Logs:            https://console.twilio.com/us1/monitor/logs/calls
```

---

## ✅ Final Checklist

Before testing:
- [ ] Code updated (`sessions.ts` has `machineDetection: undefined`)
- [ ] Backend restarted
- [ ] TwiML App configured in Twilio Console
- [ ] Request URL points to `/api/voice/connect`
- [ ] Public URL is accessible (test with curl)
- [ ] `.env` has correct `TWILIO_TWIML_APP_SID`

During test call:
- [ ] Browser connects to Twilio Device (check console)
- [ ] Destination phone rings
- [ ] Destination answers
- [ ] Backend logs show both conference joins
- [ ] Browser shows "Connected" status
- [ ] **Two-way audio confirmed** ✅

---

## 🎉 Success!

Once configured correctly, you should see:

**Browser Console**:
```
✅ [CALL DEBUG] Browser connected to conference
🔊 Audio: Both parties can hear each other
```

**Backend Logs**:
```
🎙️  Returning conference TwiML for: call_CA1234...
🎙️  Browser connecting to conference: call_CA1234...
✅ Returning conference TwiML for browser connection to: call_CA1234...
```

**Twilio Console → Monitor → Logs**:
```
Conference: call_CA1234567890abcdef
Participants: 2
Status: in-progress
```

---

**Need help? Check the troubleshooting section above or check Twilio error logs!**
