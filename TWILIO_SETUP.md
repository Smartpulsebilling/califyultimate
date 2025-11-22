# Twilio Setup Guide for CalifyUltimate

This guide will help you fix the "FAILED" call issues and get your Twilio integration working properly.

## Problem: All Calls Failing Immediately

If you're seeing calls fail immediately with 0 duration, it's likely due to one of these issues:

1. **Unverified Phone Numbers** (Trial Account)
2. **Localhost Webhook URL** (Not accessible by Twilio)
3. **Invalid Twilio Credentials**
4. **Inactive FROM Phone Number**

---

## Solution 1: Verify Phone Numbers (REQUIRED for Trial Accounts)

Twilio trial accounts can ONLY call verified phone numbers.

### Steps:

1. Go to [Twilio Console](https://console.twilio.com/)
2. Navigate to **Phone Numbers → Verified Caller IDs**
3. Click **"Add a new Caller ID"**
4. Enter the phone number you want to call: `+13017585670`
5. Complete the verification process (SMS or voice call)
6. Try making a call again

**Note**: You must verify EVERY number you want to call during the trial period.

---

## Solution 2: Fix Webhook URL with ngrok (REQUIRED)

Your current webhook URL is `http://localhost:3000` which Twilio CANNOT access.

### Install ngrok:

```bash
# Windows (using npm)
npm install -g ngrok

# Or download from: https://ngrok.com/download
```

### Start ngrok tunnel:

```bash
# Open a new terminal and run:
ngrok http 3000
```

You'll see output like:
```
Forwarding  https://abcd-12-34-56-78.ngrok.io -> http://localhost:3000
```

### Update .env file:

1. Open `backend/.env`
2. Find the line: `TWILIO_WEBHOOK_URL=http://localhost:3000/api/webhooks/twilio`
3. Replace with your ngrok URL:
   ```
   TWILIO_WEBHOOK_URL=https://abcd-12-34-56-78.ngrok.io/api/webhooks/twilio
   ```
4. **IMPORTANT**: Keep the `/api/webhooks/twilio` path!

### Restart backend server:

```bash
# Stop the backend (Ctrl+C)
# Start it again:
cd backend
npm run dev
```

---

## Solution 3: Verify Twilio Credentials

### Check your credentials:

1. Go to [Twilio Console](https://console.twilio.com/)
2. Find your **Account SID** and **Auth Token**
3. Compare with your `.env` file:

```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_PHONE_NUMBER=+1XXXXXXXXXX
```

### Verify FROM phone number:

1. Go to **Phone Numbers → Manage → Active Numbers**
2. Make sure `+17754167576` is active and owned by your account
3. If not, purchase a number or use one you own

---

## Solution 4: Upgrade from Trial Account (Optional)

Trial accounts have limitations:
- Can only call verified numbers
- Limited call duration
- "Trial Account" message in calls

### To upgrade:

1. Go to [Twilio Console](https://console.twilio.com/)
2. Click **"Upgrade"** in the top right
3. Add billing information
4. Once upgraded, you can call ANY number without verification!

---

## Testing Your Setup

After making these changes:

### 1. Check Backend Logs

When you start the backend, you should see:
```
✅ Twilio credentials configured
📞 Twilio FROM number: +17754167576
🌐 Webhook URL: https://xxxx.ngrok.io/api/webhooks/twilio
```

### 2. Test a Call

1. Open http://localhost:5173
2. Log in
3. Go to Dialer
4. Enter a **verified** phone number
5. Click **Call**
6. Check the browser console (F12) for debug logs
7. Check the backend terminal for Twilio logs

### 3. Expected Logs on Success:

**Frontend Console:**
```
🔵 [CALL DEBUG] Starting call process...
🔵 [CALL DEBUG] Making manual call API request...
✅ [CALL DEBUG] API Response received: {...}
✅ [CALL DEBUG] Call initiated successfully
```

**Backend Terminal:**
```
🔵 [API] Manual call request received
📞 [TWILIO] Initiating call...
📞 [TWILIO] TO: +13017585670
📞 [TWILIO] FROM: +17754167576
✅ [TWILIO] Call initiated successfully!
✅ [TWILIO] Call SID: CAxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### 4. Expected Logs on Error:

**If number not verified:**
```
❌ [TWILIO] Call failed!
❌ [TWILIO] Error Code: 21217
❌ [TWILIO] Error Message: The destination phone number is not verified
```

**If webhook URL not accessible:**
```
❌ [TWILIO] Call failed!
❌ [TWILIO] Error Code: 11200
❌ [TWILIO] Error Message: HTTP connection failure
```

---

## Common Twilio Error Codes

| Code | Meaning | Solution |
|------|---------|----------|
| 21217 | Phone number not verified | Verify number at console.twilio.com |
| 21212 | Invalid destination number | Check phone number format |
| 11200 | HTTP connection failure | Fix webhook URL (use ngrok) |
| 11750 | TwiML fetch failure | Fix webhook URL |
| 21608 | Invalid FROM number | Check TWILIO_PHONE_NUMBER |
| 20003 | Authentication failed | Check Account SID and Auth Token |
| 21606 | Number not owned by account | Purchase/verify FROM number |

---

## Troubleshooting Checklist

- [ ] Twilio Account SID and Auth Token are correct in `.env`
- [ ] FROM phone number (`+17754167576`) is active in your Twilio account
- [ ] Destination phone number is verified (for trial accounts)
- [ ] ngrok is running and webhook URL is updated in `.env`
- [ ] Backend server is restarted after `.env` changes
- [ ] Browser console shows API requests being made
- [ ] Backend logs show Twilio initialization success

---

## Still Having Issues?

### Check the Logs:

1. **Frontend Console** (F12 in browser):
   - Look for `[CALL DEBUG]` messages
   - Check Network tab for failed API calls

2. **Backend Terminal**:
   - Look for `[TWILIO]` and `[API]` messages
   - Check for error codes and messages

### Get Help:

- Twilio Support: https://support.twilio.com/
- Twilio Error Code Lookup: https://www.twilio.com/docs/api/errors
- CalifyUltimate Issues: Open an issue with your logs

---

## Quick Start Summary

```bash
# 1. Install ngrok
npm install -g ngrok

# 2. Start ngrok
ngrok http 3000

# 3. Update backend/.env with ngrok URL
TWILIO_WEBHOOK_URL=https://YOUR-NGROK-URL.ngrok.io/api/webhooks/twilio

# 4. Verify phone numbers at console.twilio.com

# 5. Restart backend
cd backend
npm run dev

# 6. Test a call to a verified number
```

---

## Production Deployment

For production, instead of ngrok:

1. Deploy your backend to a cloud provider (AWS, Heroku, DigitalOcean, etc.)
2. Get a public domain/URL (e.g., `https://api.yourdomain.com`)
3. Update `TWILIO_WEBHOOK_URL` to your production URL
4. Upgrade from Twilio trial account

Example:
```env
TWILIO_WEBHOOK_URL=https://api.califyultimate.com/api/webhooks/twilio
```
