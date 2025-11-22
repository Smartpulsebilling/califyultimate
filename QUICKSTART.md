# 🚀 Quick Start Guide - CalifyUltimate

## ⚠️ Fix "localhost refused to connect" Error

This error means your servers aren't running yet. Follow these steps:

---

## Step 1: Install PostgreSQL Database

### Option A: Install PostgreSQL
1. Download from: https://www.postgresql.org/download/windows/
2. Install with default settings
3. Remember your password (use: `password` for simplicity)
4. PostgreSQL should run on port 5432

### Option B: Use Docker (Alternative)
```bash
docker run --name calify-postgres -e POSTGRES_PASSWORD=password -p 5432:5432 -d postgres
```

---

## Step 2: Setup Backend

### Open Terminal 1 (Command Prompt or PowerShell)

```bash
# Navigate to backend folder
cd c:\Users\hp\Desktop\aidialer\backend

# Install dependencies (first time only)
npm install

# Create .env file
copy .env.example .env

# Edit .env file and set:
# DATABASE_URL="postgresql://postgres:password@localhost:5432/califyultimate"
# JWT_SECRET="your-super-secret-key-12345"
# PORT=3000
# CORS_ORIGIN=http://localhost:5173

# Create database and run migrations
npx prisma migrate dev --name init

# Generate Prisma client
npx prisma generate

# Start backend server
npm run dev
```

### ✅ Backend Running When You See:
```
✓ Server running on port 3000
✓ Database connected
```

**Keep this terminal open!**

---

## Step 3: Setup Frontend

### Open Terminal 2 (New Command Prompt or PowerShell)

```bash
# Navigate to frontend folder
cd c:\Users\hp\Desktop\aidialer\frontend

# Install dependencies (first time only)
npm install

# Create .env file
copy .env.example .env

# Edit .env file and set:
# VITE_API_URL=http://localhost:3000/api

# Start frontend server
npm run dev
```

### ✅ Frontend Running When You See:
```
VITE v5.x.x ready in XXX ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
```

**Keep this terminal open too!**

---

## Step 4: Test Your System

1. **Open Browser:** Go to http://localhost:5173
2. **You Should See:** CalifyUltimate landing page (dark futuristic design)
3. **Click "Sign Up"**
4. **Fill Form:**
   - Email: test@example.com
   - Password: password123
   - First Name: John
   - Last Name: Doe
   - Organization Name: Test Company
5. **Submit:** You'll be redirected to dashboard
6. **Success!** You should see your organization dashboard

---

## 🐛 Troubleshooting

### Issue 1: "npm: command not found"
**Solution:** Install Node.js from https://nodejs.org/ (version 18 or higher)

### Issue 2: "PostgreSQL connection error"
**Solution:**
- Make sure PostgreSQL is running
- Check password in DATABASE_URL matches your PostgreSQL password
- Try: `psql -U postgres` in terminal to test connection

### Issue 3: "Port 3000 already in use"
**Solution:**
- Close other apps using port 3000
- Or change PORT in backend/.env to 3001
- Update VITE_API_URL in frontend/.env to http://localhost:3001/api

### Issue 4: "Port 5173 already in use"
**Solution:**
- Close other Vite/React apps
- Or kill the process: `npx kill-port 5173`

### Issue 5: Backend starts but shows errors
**Solution:**
```bash
cd backend
npx prisma migrate reset
npx prisma migrate dev --name init
npx prisma generate
npm run dev
```

---

## 📋 Quick Checklist

Before asking "why doesn't it work":

- [ ] PostgreSQL installed and running
- [ ] Node.js installed (v18+)
- [ ] Backend dependencies installed (`npm install` in backend/)
- [ ] Frontend dependencies installed (`npm install` in frontend/)
- [ ] Backend .env file created with correct DATABASE_URL
- [ ] Frontend .env file created with correct VITE_API_URL
- [ ] Database migrations run (`npx prisma migrate dev`)
- [ ] Backend server running (Terminal 1)
- [ ] Frontend server running (Terminal 2)
- [ ] Browser showing http://localhost:5173

---

## 🎯 What Each Terminal Should Show

### Terminal 1 (Backend):
```
[INFO] 10:30:45 Starting CalifyUltimate API...
[INFO] 10:30:46 Database connected
[INFO] 10:30:46 ✓ Server running on port 3000
[INFO] 10:30:46 ✓ Environment: development
[INFO] 10:30:46 ✓ CORS enabled for: http://localhost:5173
```

### Terminal 2 (Frontend):
```
VITE v5.0.0 ready in 500 ms

➜  Local:   http://localhost:5173/
➜  Network: use --host to expose
➜  press h + enter to show help
```

---

## 🔄 Restart Everything (If Something Goes Wrong)

```bash
# Close both terminals (Ctrl+C)

# Terminal 1 - Backend:
cd c:\Users\hp\Desktop\aidialer\backend
npm run dev

# Terminal 2 - Frontend:
cd c:\Users\hp\Desktop\aidialer\frontend
npm run dev

# Browser:
Go to http://localhost:5173
```

---

## ✨ After Successful Start

You can:
1. **Register Account:** Create your first organization
2. **View Dashboard:** See metrics and stats
3. **Explore UI:** Navigate through different pages
4. **Check DevTools:** Open F12 → Network tab to see API calls
5. **Test API:** Create test calls, campaigns, etc.

---

**Need Help?** Check [SETUP.md](SETUP.md) for detailed installation guide.

**Ready to Code?** Check [INTEGRATION.md](INTEGRATION.md) for API usage examples.
