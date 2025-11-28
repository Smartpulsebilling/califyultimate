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
npm run build                  # Build TypeScript to dist/
npm start                      # Run production build
npm run prisma:generate        # Generate Prisma client
npm run prisma:migrate         # Run database migrations
npx prisma migrate dev         # Create and apply new migration
npx prisma studio              # Open Prisma Studio GUI
npm test                       # Run tests
npm run lint                   # Lint TypeScript files
```

### Frontend (from `frontend/` directory)
```bash
npm run dev                    # Start Vite dev server (http://localhost:5173)
npm run build                  # Build for production
npm run preview                # Preview production build
npm run lint                   # Lint JavaScript files
```

### Quick Start (from project root)
Use the provided batch files for Windows:
- `SETUP.bat` - First-time setup (installs dependencies, sets up database)
- `START-SERVERS.bat` - Start both backend and frontend servers

## Architecture

### Multi-Tenancy Model
- **Organization-based isolation**: All data is scoped by `organizationId`
- **User roles**: SUPERADMIN (platform admin), ORG_ADMIN (org admin), AGENT (basic user)
- **Cascading deletes**: Organization deletion removes all associated data (users, calls, campaigns, etc.)

### Database Schema (15+ Models)
Core entities in `backend/prisma/schema.prisma`:
- **User**: Authentication, roles, organization membership
- **Organization**: Tenant entity with subscription and branding
- **Subscription**: Plan management (FREE, STARTER, PROFESSIONAL, ENTERPRISE)
- **PhoneNumber**: Twilio-backed phone numbers with assignment tracking
- **CallSession**: Both AI and manual call records with recording/transcription
- **Campaign**: AI dialer campaigns with scheduling and analytics
- **Lead**: CRM contact management with status tracking
- **Payment**: Billing transactions (Stripe + Bank Account)
- **Message**: SMS/MMS messaging with delivery tracking
- **Contact**: Contact management (name, phone, email, notes, favorites)
- **Conversation**: Message threads linking contacts to message history
- **Voicemail**: Voicemail detection and management
- **AuditLog**: Complete audit trail of actions

### Backend Architecture

**Entry Point**: `backend/src/server.ts`
- Express application with middleware (helmet, cors, compression, rate limiting)
- Database context middleware attaches Prisma client to requests
- All routes prefixed with `/api/`

**Routes** (in `backend/src/routes/`):
- `auth.ts` - Registration, login, logout, user profile
- `sessions.ts` - Manual and AI calling (POST /api/sessions/manual, /api/sessions/ai)
- `org.ts` - Organization dashboard, settings, user management
- `users.ts` - User CRUD operations
- `numbers.ts` - Phone number purchase, assignment, release
- `billing.ts` - Subscription plans, payments, invoices
- `campaigns.ts` - AI dialer campaign management and analytics
- `superadmin.ts` - Platform administration
- `webhooks.ts` - Twilio webhooks for call events
- `voice.ts` - TwiML generation for voice calls
- `contacts.ts` - Contact CRUD, search, favorites
- `conversations.ts` - Conversation management for messaging
- `messages.ts` - SMS/MMS sending, receiving, Twilio webhooks

**Middleware** (in `backend/src/middleware/`):
- `auth.ts` - JWT authentication with role-based access control
- `dbContext.ts` - Prisma client injection into request object

**Services** (in `backend/src/services/`):
- `twilioService.ts` - Twilio integration for calling and messaging

### Frontend Architecture

**Entry Point**: `frontend/src/main.jsx`
- React 18 with React Router DOM for navigation
- Zustand for state management

**Pages** (in `frontend/src/pages/`):
- `Login.jsx` - Authentication (login/registration)
- `OrgDashboard.jsx` - Organization dashboard with metrics
- `DialerPage.jsx` - Google Voice-style dialer with 3-panel layout
- `MessagingPage.jsx` - Google Voice-style messaging (SMS/MMS)
- `CampaignPage.jsx` - Campaign management
- `SuperAdminDashboard.jsx` - Platform administration

**Messaging Components** (in `frontend/src/components/messaging/`):
- `ConversationsList.jsx` - Left panel: conversation list with search
- `ChatWindow.jsx` - Center panel: message history and composer
- `DialpadPanel.jsx` - Right panel: dialpad with call controls
- `ContactAvatar.jsx` - Avatar display component

**Context** (in `frontend/src/context/`):
- `AuthContext.jsx` - Authentication state, token management, auto-login on refresh

**Components** (in `frontend/src/components/`):
- `ProtectedRoute.jsx` - Route guard for authenticated pages
- `ErrorBoundary.jsx` - Global error handling
- `HeroCalify.jsx` - Landing page hero section

**API Service**: `frontend/src/services/api.js`
- Centralized axios instance with interceptors
- Automatic JWT token attachment to requests
- Auto token refresh on 401 errors
- Organized API methods: `authAPI`, `orgAPI`, `sessionsAPI`, `campaignsAPI`, `billingAPI`, `numbersAPI`, `contactsAPI`, `conversationsAPI`, `messagesAPI`, `voiceAPI`

### Key Integration Points

**Authentication Flow**:
1. User registers/logs in via `authAPI.register()` or `authAPI.login()`
2. Backend returns JWT token
3. Token stored in localStorage
4. All subsequent API calls include `Authorization: Bearer <token>` header
5. Protected routes check authentication via `AuthContext`

**Calling Flow**:

*Manual Call Flow*:
1. Frontend fetches Twilio access token (`GET /api/voice/token`)
2. Frontend initializes Twilio Device SDK in browser
3. User clicks "Call" → Frontend sends `POST /api/sessions/manual` with phone number
4. Backend creates CallSession in database, initiates Twilio call
5. Twilio calls destination number, hits webhook (`POST /api/webhooks/twilio/call`)
6. Backend returns conference TwiML to bridge browser + destination
7. Frontend connects browser to same conference using Twilio Device
8. Call status updates sent to `POST /api/webhooks/twilio/status` throughout call lifecycle
9. Frontend polls `GET /api/sessions/:id` every 3 seconds for status updates
10. On call end, backend updates duration and subscription usage

*AI Call Flow*:
1. Frontend sends `POST /api/sessions/ai` with phone number + AI script
2. Backend checks subscription limits (maxAICalls), creates AI CallSession
3. Backend initiates Twilio call with machine detection enabled
4. Twilio detects human/voicemail, hits `POST /api/webhooks/twilio/ai-call`
5. If voicemail detected, call ends; if human, plays AI script
6. Recording and transcription sent to respective webhooks
7. Status updates processed same as manual calls

**SMS/MMS Messaging Flow**:
1. *Sending*: User composes message in ChatWindow → `POST /api/messages/send`
2. Backend verifies FROM number belongs to org, creates/finds Contact & Conversation
3. Backend calls `twilioService.sendSMS()` → Twilio sends message
4. Message saved to database with `twilioSid`
5. Delivery status updates via webhook `POST /api/messages/webhooks/twilio/sms-status`

6. *Receiving*: Twilio receives inbound SMS → webhook `POST /api/messages/webhooks/twilio/sms`
7. Backend finds org by TO number, creates Contact if new
8. Message saved as INBOUND, conversation `unreadCount` incremented
9. Frontend polls for new messages or receives via WebSocket (future)

**Multi-Tenant Data Access**:
- Middleware extracts `organizationId` from JWT token
- All queries automatically filter by organization
- Prevents cross-tenant data leakage

## Environment Configuration

### Backend `.env`
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/califyultimate"
JWT_SECRET="your-super-secret-key"
PORT=3000
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development

# Twilio (for calling)
TWILIO_ACCOUNT_SID=ACxxxx
TWILIO_AUTH_TOKEN=xxxx
TWILIO_PHONE_NUMBER=+1xxxxxxxxxx

# Stripe (for billing)
STRIPE_SECRET_KEY=sk_test_xxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxx

# OpenAI (for AI calls)
OPENAI_API_KEY=sk-xxxx

# Rate limiting (production only)
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Frontend `.env`
```env
VITE_API_URL=http://localhost:3000/api
```

## Important Notes

### Twilio Integration
- Trial accounts can only call **verified phone numbers**
- Webhook URLs must be publicly accessible (use ngrok for local development)
- See `TWILIO_SETUP.md` for detailed setup instructions
- Twilio phone numbers must be purchased before making calls
- **Required environment variables**:
  - `TWILIO_ACCOUNT_SID` - Account identifier
  - `TWILIO_AUTH_TOKEN` - Authentication token
  - `TWILIO_PHONE_NUMBER` - Default outbound caller ID
  - `TWILIO_WEBHOOK_URL` - Public URL for webhooks (e.g., https://your-ngrok-url.ngrok.io)
  - `TWILIO_TWIML_APP_SID` - Required for Twilio Voice SDK browser calls
  - `TWILIO_API_KEY` and `TWILIO_API_SECRET` - Optional but recommended for enhanced security

### Database Migrations
- Always run `npx prisma generate` after schema changes
- Use `npx prisma migrate dev --name <description>` to create migrations
- Migration files are in `backend/prisma/migrations/`

### Authentication
- JWT tokens expire based on JWT_SECRET configuration
- Refresh logic implemented in frontend API interceptors
- Role-based middleware: Use `authenticate` middleware + role checks in routes

### Subscription Plans
Plans defined in schema with limits:
- FREE: 1 user, 1 number, 100 minutes, 50 AI calls
- STARTER: 5 users, 2 numbers, 1,000 minutes, 500 AI calls
- PROFESSIONAL: 20 users, 10 numbers, 5,000 minutes, 2,000 AI calls
- ENTERPRISE: Unlimited

### Development Workflow
1. Start PostgreSQL database
2. Run backend: `cd backend && npm run dev`
3. Run frontend: `cd frontend && npm run dev`
4. Access UI at http://localhost:5173
5. Backend API at http://localhost:3000

### Rate Limiting
- **Disabled in development** to avoid 429 errors during testing
- **Enabled in production**: 100 requests per 15 minutes per IP
- Applied to all `/api/*` routes

### Design System
Dark futuristic theme with:
- Primary: Neon Blue (#3B82F6)
- Accent: Purple (#A855F7)
- Background: Deep Black (#0B0F19)
- Typography: Poppins + Orbitron
- Style: Glassmorphism with neon glows
- Tokens in `theme_tokens.json`

## Common Tasks

### Adding a New API Endpoint
1. Create route handler in appropriate file under `backend/src/routes/`
2. Add authentication middleware if needed
3. Implement Prisma query with organization filtering
4. Add corresponding method to frontend `services/api.js`
5. Update types if using TypeScript

### Adding a New Database Model
1. Edit `backend/prisma/schema.prisma`
2. Run `npx prisma migrate dev --name add_model_name`
3. Run `npx prisma generate`
4. Restart backend server

### Testing API Endpoints
- Use `TEST-API.md` for cURL examples
- Use Prisma Studio to inspect database: `npx prisma studio`
- Check DevTools Network tab for frontend API calls

### Deployment
- See deployment documentation: `DEPLOY_NOW.md`, `DEPLOY_SMARTPULSEBILLING.md`
- Use `auto-deploy.sh` for automated deployment
- Configure production environment variables
- Run migrations: `npm run prisma:deploy`

## Production Deployment

**VPS Details:**
- IP: 151.241.228.160
- Project Path: `/var/www/aidialer`
- PM2 Process: `califyultimate-backend`
- SSH Key: `~/.ssh/id_rsa_vps`

**Deploy Commands:**
```bash
# SSH into server
ssh -i ~/.ssh/id_rsa_vps root@151.241.228.160

# On server - update and restart
cd /var/www/aidialer
git pull origin main
cd backend && npm install && npx prisma migrate deploy && npx prisma generate
pm2 restart califyultimate-backend
cd ../frontend && npm install && npm run build
```

## Known Issues and TODOs

### Critical Issues to Fix:

1. ~~**Conference Bridge Incomplete**~~ ✅ FIXED - `/api/voice/connect` endpoint now exists

2. **AI Script Not Retrieved from Database** (`backend/src/routes/webhooks.ts:92`)
   - AI call webhook uses hardcoded script instead of fetching from `CallSession.aiScriptUsed`
   - Should query database using `twilioCallSid` to get the actual AI script

3. **Recording URLs Not Saved** (`backend/src/routes/webhooks.ts:259`)
   - Webhook receives recording URL from Twilio but doesn't update database
   - Should update `CallSession.recordingUrl` field

4. **Transcriptions Not Saved** (`backend/src/routes/webhooks.ts:233`)
   - Webhook receives transcription but doesn't persist to database
   - Should update `CallSession.transcription` field

5. **Inbound Call Routing Missing** (`backend/src/routes/webhooks.ts:120`)
   - No agent routing logic for incoming calls
   - Just plays generic greeting, needs full implementation

6. **Phone Number Management Incomplete** (`backend/src/routes/numbers.ts`)
   - Search and purchase endpoints are placeholders
   - Need to integrate with `twilioService.getAvailableNumbers()` and `twilioService.purchaseNumber()`

7. **Campaign AI Dialer Queue** (`backend/src/routes/campaigns.ts:456`)
   - No queue/worker implementation for automated dialing
   - Consider Bull/BullMQ for job processing

8. **Stripe Integration TODOs** (`backend/src/routes/billing.ts`)
   - Payment processing, subscription management needs implementation

### Frontend Issues:

9. **Status Polling vs Real-time**
   - Currently polls every 3 seconds for call status
   - Consider WebSocket for real-time updates

10. **Speaker Toggle Non-functional** (`frontend/src/pages/DialerPage.jsx`)
    - Speaker state exists but doesn't control audio output
    - Need to implement actual audio device switching

11. **No Call Recording Playback**
    - `recordingUrl` stored but no audio player in UI

12. **DTMF During Call**
    - Dialpad disabled during active calls
    - Should enable for IVR navigation

## Troubleshooting

Common issues documented in:
- `TROUBLESHOOTING.md` - General issues
- `TWILIO_SETUP.md` - Twilio-specific problems
- `README-START-HERE.md` - "localhost refused to connect" errors

Key points:
- Ensure PostgreSQL is running on port 5432
- Check that both servers are running (backend on 3000, frontend on 5173)
- Verify environment variables are set correctly
- For Twilio issues, check phone number verification and webhook URLs
- For ngrok setup: Run `ngrok http 3000` and update `TWILIO_WEBHOOK_URL` in `.env`
