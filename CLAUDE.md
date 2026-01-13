# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**CalifyUltimate** is an AI-powered multi-tenant dialer SaaS platform with Google Voice-style admin console capabilities. It combines automated AI calling with manual dialing, subscription management, phone number operations via Twilio, and comprehensive CRM functionality.

**Tech Stack:**
- Backend: Node.js + TypeScript + Express + Prisma + PostgreSQL
- Frontend: React 18 + Vite + Tailwind CSS
- Integrations: Twilio + Stripe + OpenAI + ElevenLabs

## Development Commands

### Backend (from `backend/` directory)
```bash
npm run dev                    # Start development server with hot reload
npm run build                  # Build TypeScript to dist/ (runs prisma generate first)
npm start                      # Run production build
npm run prisma:generate        # Generate Prisma client
npm run prisma:migrate         # Run database migrations
npx prisma migrate dev         # Create and apply new migration
npx prisma studio              # Open Prisma Studio GUI (http://localhost:5555)
npm test                       # Run all tests with Jest
npm test -- --watch            # Run tests in watch mode
npm test -- path/to/test.ts    # Run a single test file
npm test -- -t "test name"     # Run tests matching pattern
npm run lint                   # Lint TypeScript files
```

### Frontend (from `frontend/` directory)
```bash
npm run dev                    # Start Vite dev server (http://localhost:5173)
npm run build                  # Build for production
npm run preview                # Preview production build
npm run lint                   # Lint JavaScript files
```

### Quick Start
1. **Set up PostgreSQL database**:
   ```bash
   # Install PostgreSQL from https://www.postgresql.org/download/
   createdb califyultimate
   # Or on Windows: CREATE DATABASE califyultimate; in psql
   ```
2. **Set up backend**:
   ```bash
   cd backend
   npm install
   cp .env.example .env  # Edit .env with your credentials
   npx prisma generate   # Generate Prisma client
   npx prisma migrate dev  # Run database migrations
   npm run dev           # Start backend server
   ```
3. **Set up frontend** (in new terminal):
   ```bash
   cd frontend
   npm install
   cp .env.example .env  # Set VITE_API_URL=http://localhost:3000/api
   npm run dev           # Start Vite dev server
   ```
4. **Access**: UI at http://localhost:5173, API at http://localhost:3000

### Database Management
```bash
npx prisma studio              # Open Prisma Studio GUI (http://localhost:5555)
npx prisma migrate reset       # Reset database (WARNING: deletes all data)
npx prisma db push             # Push schema changes without migration
npx prisma db seed             # Run seed scripts (if configured)
```

## Architecture

### Multi-Tenancy Model
- **Organization-based isolation**: All data is scoped by `organizationId`
- **User roles**: SUPERADMIN (platform admin), ORG_ADMIN (org admin), AGENT (basic user)
- **Cascading deletes**: Organization deletion removes all associated data

### Database Schema
Core entities in `backend/prisma/schema.prisma`:
- **User/Organization**: Multi-tenant authentication and membership
- **Subscription**: Plan management (FREE, STARTER, PROFESSIONAL, ENTERPRISE, CUSTOM)
- **PhoneNumber**: Twilio-backed numbers with assignment tracking
- **NumberSubscription**: Per-number billing with Stripe subscriptions
- **CallSession**: AI and manual call records with recording/transcription
- **Campaign/Lead**: AI dialer campaigns and CRM contacts
- **Contact/Conversation/Message**: Google Voice-style 3-panel messaging system
  - Contact: Unique phone numbers per organization with metadata
  - Conversation: Thread grouping messages with a contact
  - Message: Individual SMS/MMS with delivery tracking

### Backend Structure
- **Entry Point**: `backend/src/server.ts` - Express app with middleware
- **Routes**: `backend/src/routes/` - auth, sessions, voice, webhooks, billing, campaigns, messages, etc.
- **Middleware**: `backend/src/middleware/auth.ts` (JWT + RBAC), `dbContext.ts` (Prisma injection)
- **Services**: `backend/src/services/twilioService.ts` - Twilio integration

### Frontend Structure
- **Entry Point**: `frontend/src/main.jsx` - React 18 + React Router
- **State**: Zustand for state management
- **API**: `frontend/src/services/api.js` - Axios with JWT interceptors
- **Context**: `frontend/src/context/AuthContext.jsx` - Authentication state
- **Proxy**: Vite automatically forwards `/api/*` requests to `http://localhost:3000` (configured in [vite.config.js](frontend/vite.config.js))
- **Styling**: Tailwind CSS purges unused styles in production builds

## Key Integration Flows

### Manual Call Flow
1. Frontend fetches Twilio token (`GET /api/voice/token`)
2. Initializes Twilio Device SDK in browser
3. `POST /api/sessions/manual` creates CallSession, initiates Twilio call
4. Twilio hits webhook (`POST /api/webhooks/twilio/call`) → returns conference TwiML
5. Frontend joins conference via Twilio Device
6. Status updates via `POST /api/webhooks/twilio/status`

### AI Call Flow
1. `POST /api/sessions/ai` with phone number + AI script
2. Backend checks subscription limits, creates AI CallSession
3. Twilio call with machine detection → `POST /api/webhooks/twilio/ai-call`
4. If human detected, plays AI script; voicemail ends call

### SMS/MMS Flow
- **Send**: `POST /api/messages/send` → twilioService.sendSMS()
- **Receive**: Twilio webhook `POST /api/messages/webhooks/twilio/sms`
- **Status**: Delivery updates via `POST /api/messages/webhooks/twilio/sms-status`

### Messaging System Architecture
The system implements a Google Voice-style 3-panel interface:
1. **Contact Creation**: Automatically created/updated when messages are sent/received
2. **Conversation Threading**: Each contact has one conversation that groups all messages
3. **Message Tracking**: Individual SMS/MMS with delivery status (QUEUED → SENT → DELIVERED)
4. **Organization Isolation**: Contacts use unique constraint on `(organizationId, phoneNumber)`

## Environment Configuration

### Backend `.env`
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/califyultimate"
JWT_SECRET="your-super-secret-key"
PORT=3000
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development

# Twilio
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
TWILIO_WEBHOOK_URL=https://your-ngrok-url.ngrok.io
TWILIO_TWIML_APP_SID=APxxxx

# Stripe (optional - gracefully degrades if not configured)
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx

# OpenAI
OPENAI_API_KEY=sk-xxxx

# Rate Limiting (optional)
RATE_LIMIT_WINDOW_MS=60000          # 1 minute window
RATE_LIMIT_MAX_REQUESTS=200         # 200 requests per window
```

### Frontend `.env`
```env
VITE_API_URL=http://localhost:3000/api
```

## Critical Notes

### Twilio Setup
- **ngrok required for local dev**: Twilio webhooks need public URLs
  - Run: `ngrok http 3000`
  - Set `TWILIO_WEBHOOK_URL` to the HTTPS ngrok URL
- Trial accounts can only call **verified phone numbers**
- `TWILIO_TWIML_APP_SID` required for browser-based calling
- If you get `AccessTokenInvalid (20101)` errors, API Key/Secret may not match Account SID

### Webhook Error Handling
The system includes comprehensive Twilio A-code error handling in [webhooks.ts](backend/src/routes/webhooks.ts):
- **Health Check Endpoints**: `/api/webhooks/health` (GET/POST) for connectivity verification
- **Error Webhook**: `/api/webhooks/twilio/error` logs and maps A-codes to human-readable messages
- **Common A-codes**:
  - `11200`: HTTP retrieval failure - webhook URL unreachable (check ngrok/public URL)
  - `21217`: Phone number not verified - trial account limitation
  - `31005`: HANGUP - TwiML application not configured correctly
  - `31108`: Webhook unreachable - use public URL not localhost
- All errors logged with structured JSON for debugging

### Stripe Integration
- **Graceful degradation**: System works without Stripe configured
- Phone numbers purchasable without payment when Stripe disabled
- Invalid keys detected by pattern checking (`sk_live_your_` or missing `sk_` prefix)
- **Dual Subscription System**:
  - Organization subscriptions: Platform access and usage limits
  - Number subscriptions: Per-phone-number monthly billing via NumberSubscription model
  - Phone numbers can be suspended if payment fails (status → SUSPENDED)

### Rate Limiting
- **Disabled in development** (`NODE_ENV=development`)
- **Enabled in production**: 200 requests per minute per IP
- Webhooks are excluded from rate limiting

## Production Deployment

**See [DEPLOYMENT.md](DEPLOYMENT.md) for comprehensive deployment guide to multiple platforms.**

### Quick Deploy Options

1. **Render.com** (Recommended - Easiest):
   - Free tier with PostgreSQL included
   - Auto-deploys from GitHub
   - Configuration: [render.yaml](render.yaml)
   - Steps: Sign up → New Blueprint → Select repo → Deploy

2. **Railway.app** (Great for Backend):
   - Easy PostgreSQL setup
   - Configuration: [railway.json](railway.json)
   - Deploy backend, then use Vercel for frontend

3. **Vercel** (Frontend Only):
   - Best React performance
   - Configuration: [vercel.json](vercel.json)
   - Requires backend deployed elsewhere

### Old VPS Deployment (Legacy)
**Note: VPS at 151.241.228.160 is currently unreachable. See DEPLOYMENT.md for modern alternatives.**

<details>
<summary>VPS Manual Deploy Commands (if VPS is restored)</summary>

```bash
ssh -i ~/.ssh/id_rsa_vps root@151.241.228.160
cd /var/www/aidialer
git pull origin main
cd backend && npm install && npx prisma migrate deploy && npx prisma generate
pm2 restart califyultimate-backend
cd ../frontend && npm install && npm run build
```

- Domain: smartpulsebilling.com
- IP: 151.241.228.160
- Project Path: `/var/www/aidialer`
- PM2 Process: `califyultimate-backend`
</details>

## Build Process

### Backend Build
The backend build requires Prisma client generation first:
1. `npx prisma generate` - Generates TypeScript types from schema.prisma
2. `tsc` - Compiles TypeScript to JavaScript in dist/ directory
3. Combined automatically in `npm run build` script

### Frontend Build
1. Vite bundles React app with optimizations (tree-shaking, minification)
2. Output in `frontend/dist/` directory
3. Environment variables prefixed with `VITE_` are embedded at build time
4. Tailwind CSS purges unused styles for smaller bundle size

## Troubleshooting

### Webhook Testing with ngrok
Twilio webhooks require a public URL. Use ngrok for local development:
```bash
# Install ngrok from https://ngrok.com/download
ngrok http 3000

# Copy HTTPS URL (e.g., https://abc123.ngrok-free.app)
# Update backend/.env:
TWILIO_WEBHOOK_URL=https://abc123.ngrok-free.app

# Restart backend server
cd backend && npm run dev
```

### Database Issues
- **Connection refused**: Check PostgreSQL is running
  ```bash
  # Windows: Check Services for "PostgreSQL"
  # Mac: brew services list
  # Linux: systemctl status postgresql
  ```
- **Migration conflicts**: Reset database (WARNING: deletes all data)
  ```bash
  npx prisma migrate reset
  ```
- **Schema out of sync**: Regenerate and migrate
  ```bash
  npx prisma generate && npx prisma migrate dev
  ```
- **Can't create database**: Ensure PostgreSQL user has CREATEDB permission

### Twilio Issues
- **AccessTokenInvalid (20101)**:
  - Verify `TWILIO_ACCOUNT_SID` matches your API Key's Account SID
  - Check `TWILIO_TWIML_APP_SID` is correctly configured
  - Regenerate Twilio API keys if needed
- **Webhook errors (11200 - HTTP retrieval failure)**:
  - Ensure ngrok URL is publicly accessible (test with curl/browser)
  - Verify `TWILIO_WEBHOOK_URL` has no trailing slash
  - Check backend server is running
- **Trial account limitations**:
  - Can only call **verified phone numbers** (verify at console.twilio.com)
  - Limited SMS/MMS capabilities
  - Upgrade to paid account for production use
- **No audio in calls**:
  - Check browser microphone permissions
  - Verify Twilio Device SDK initialized correctly
  - Review browser console for WebRTC errors

### Frontend Issues
- **API requests failing (CORS)**:
  - Verify `CORS_ORIGIN=http://localhost:5173` in backend/.env
  - Check Vite proxy in [frontend/vite.config.js](frontend/vite.config.js)
- **White screen / blank page**:
  - Check browser console for errors
  - Verify `VITE_API_URL` is set in frontend/.env
  - Clear browser cache and localStorage
- **Hot reload not working**:
  - Restart Vite dev server
  - Check file watchers aren't exhausted (increase limit on Linux)

### Stripe Issues
- **Payment failures**:
  - Verify `STRIPE_SECRET_KEY` format (starts with `sk_test_` or `sk_live_`)
  - Check Stripe dashboard for webhook events
  - Ensure webhook secret matches `STRIPE_WEBHOOK_SECRET`
- **Graceful degradation**:
  - System works without Stripe configured
  - Phone numbers can be purchased without payment (development only)

## Logging and Debugging

### Backend Logging
- **Winston logger** configured in [backend/src/server.ts](backend/src/server.ts)
- Log levels: `error`, `warn`, `info`, `debug`
- Twilio webhooks log full payloads for debugging
- Check console output for structured JSON logs

### Frontend Debugging
- **React DevTools**: Install browser extension from https://react.dev/learn/react-developer-tools
- **Network tab**: Monitor API calls and responses (check Authorization headers)
- **Console errors**: Look for Twilio SDK initialization issues
- **Zustand DevTools**: Enable in store configuration for state inspection

### Common Debug Commands
```bash
# View backend logs in real-time
cd backend && npm run dev | grep ERROR

# Test Twilio webhook locally
curl -X POST http://localhost:3000/api/webhooks/health

# Check database connections
npx prisma studio  # Visual database browser

# Verify environment variables loaded
# Backend: Add console.log(process.env.TWILIO_ACCOUNT_SID) in server.ts
# Frontend: Add console.log(import.meta.env.VITE_API_URL) in main.jsx
```

## Common Tasks

### Adding a New API Endpoint
1. Create route handler in `backend/src/routes/`
2. Add authentication middleware if needed
3. Implement Prisma query with organization filtering
4. Add method to `frontend/src/services/api.js`

### Adding a New Database Model
1. Edit `backend/prisma/schema.prisma`
2. Run `npx prisma migrate dev --name add_model_name`
3. Run `npx prisma generate`
4. Restart backend server
