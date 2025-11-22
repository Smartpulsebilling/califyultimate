# CalifyUltimate - Setup Instructions

## 🚀 Complete Setup Guide

Follow these steps to get CalifyUltimate running on your machine.

---

## ✅ Prerequisites

Install these before starting:

- **Node.js 18+** - [Download](https://nodejs.org/)
- **PostgreSQL 14+** - [Download](https://www.postgresql.org/download/)
- **Git** - [Download](https://git-scm.com/)

---

## 📦 Step 1: Database Setup

### Create Database

```bash
# Using psql
psql -U postgres

# In psql console:
CREATE DATABASE califyultimate;
\q
```

**OR** using command line:

```bash
createdb califyultimate
```

---

## 🔧 Step 2: Backend Setup

```bash
# Navigate to backend
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

### Edit `.env` file:

```env
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/califyultimate?schema=public"

# JWT Secret (generate a random string)
JWT_SECRET="your-super-secret-jwt-key-change-this"

# Server
PORT=3000
NODE_ENV=development

# For production features (optional for now):
# TWILIO_ACCOUNT_SID=your_twilio_sid
# TWILIO_AUTH_TOKEN=your_twilio_token
# STRIPE_SECRET_KEY=sk_test_your_stripe_key
# OPENAI_API_KEY=sk-your_openai_key
```

### Generate Prisma Client & Run Migrations

```bash
# Generate Prisma client
npx prisma generate

# Run database migrations
npx prisma migrate dev --name init

# (Optional) Open Prisma Studio to view database
npx prisma studio
```

### Start Backend Server

```bash
npm run dev
```

✅ Backend should be running on **http://localhost:3000**

---

## 🎨 Step 3: Frontend Setup

**Open a NEW terminal** (keep backend running)

```bash
# Navigate to frontend
cd frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env
```

### Edit frontend `.env` file:

```env
VITE_API_URL=http://localhost:3000/api
```

### Start Frontend Server

```bash
npm run dev
```

✅ Frontend should be running on **http://localhost:5173**

---

## 🎉 Step 4: Test the System

### Open Your Browser

Go to **http://localhost:5173**

You should see the **CalifyUltimate landing page** with a futuristic dark theme!

### Create an Account

1. Click **"Start Free Trial"** or **"Login"**
2. Switch to **"Sign Up"** tab
3. Fill in:
   - First Name: John
   - Last Name: Doe
   - Organization Name: Acme Corp
   - Email: john@acme.com
   - Password: password123
4. Click **"Create Account"**

### You're In! 🎊

You should now see the **Organization Dashboard** with:
- Welcome message
- Subscription banner (FREE plan)
- Stats cards (calls, minutes, team)
- Quick action buttons
- Recent activity sections

---

## 📋 What Works Now

✅ **Landing Page** - Futuristic hero section with features & pricing
✅ **Authentication** - Login & Registration with JWT
✅ **Dashboard** - Organization overview with metrics
✅ **Protected Routes** - Role-based access control
✅ **Dark Theme** - Full CalifyUltimate design system

---

## 🔮 Next: Integrate Real Features

### Phase 1: Twilio Integration (Voice Calling)

```bash
# Sign up at https://twilio.com
# Get your Account SID and Auth Token
# Buy a phone number

# Add to backend/.env:
TWILIO_ACCOUNT_SID=ACxxxxx
TWILIO_AUTH_TOKEN=xxxxx
TWILIO_PHONE_NUMBER=+1234567890
```

### Phase 2: Stripe Integration (Payments)

```bash
# Sign up at https://stripe.com
# Get test API keys

# Add to backend/.env:
STRIPE_SECRET_KEY=sk_test_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```

### Phase 3: AI Voice (OpenAI/ElevenLabs)

```bash
# Get OpenAI API key from https://platform.openai.com

# Add to backend/.env:
OPENAI_API_KEY=sk-xxxxx
```

---

## 🛠 Development Commands

### Backend

```bash
cd backend

# Development with hot reload
npm run dev

# Build for production
npm run build

# Start production
npm start

# Database commands
npx prisma studio          # View database
npx prisma migrate dev     # Create migration
npx prisma generate        # Regenerate client
```

### Frontend

```bash
cd frontend

# Development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

---

## 🐛 Troubleshooting

### Database Connection Error

```
Error: Can't reach database server
```

**Fix:** Make sure PostgreSQL is running and DATABASE_URL is correct

```bash
# Check PostgreSQL status (Linux/Mac)
sudo service postgresql status

# Start PostgreSQL
sudo service postgresql start

# Windows: Check PostgreSQL service in Services app
```

### Port Already in Use

```
Error: Port 3000 is already in use
```

**Fix:** Kill the process or change the port

```bash
# Find process on port 3000 (Windows)
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Or change PORT in backend/.env
PORT=3001
```

### Prisma Client Not Generated

```
Error: @prisma/client did not initialize yet
```

**Fix:** Generate Prisma client

```bash
cd backend
npx prisma generate
```

---

## 📁 Project Structure

```
aidialer/
├── backend/              # Node.js API
│   ├── prisma/          # Database schema
│   ├── src/
│   │   ├── middleware/  # Auth, DB context
│   │   ├── routes/      # API endpoints
│   │   ├── utils/       # Helpers
│   │   └── server.ts    # Express server
│   └── package.json
│
├── frontend/            # React UI
│   ├── src/
│   │   ├── components/  # Reusable components
│   │   ├── pages/       # Page components
│   │   ├── context/     # React context
│   │   ├── App.jsx      # Main app
│   │   └── main.jsx     # Entry point
│   └── package.json
│
├── README.md            # Project overview
└── SETUP.md            # This file
```

---

## 🎯 Quick Start (TL;DR)

```bash
# 1. Create database
createdb califyultimate

# 2. Setup backend
cd backend
npm install
cp .env.example .env
# Edit .env with your DATABASE_URL and JWT_SECRET
npx prisma generate
npx prisma migrate dev --name init
npm run dev

# 3. Setup frontend (new terminal)
cd frontend
npm install
cp .env.example .env
npm run dev

# 4. Open http://localhost:5173
# 5. Create account and explore!
```

---

## 💡 Tips

1. **Keep both terminals running** (backend + frontend)
2. **Use Prisma Studio** to view/edit database data
3. **Check backend logs** if API calls fail
4. **Use browser DevTools** to debug frontend issues

---

## 📚 Learn More

- [Backend API Documentation](README.md#api-endpoints)
- [Database Schema](backend/prisma/schema.prisma)
- [Design System](theme_tokens.json)

---

**Need Help?**

Check the console logs or create an issue!

**Happy Building! 🚀**
