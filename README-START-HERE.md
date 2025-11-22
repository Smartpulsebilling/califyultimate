# START HERE - Fix "localhost refused to connect" Error

## The Problem

You're seeing "localhost refused to connect" because **the servers aren't running yet**.

---

## The Solution (2 Options)

### OPTION 1: Automatic (Recommended)

**Just double-click these 2 files:**

1. **SETUP.bat** - Run this FIRST (one time only)
   - Installs all dependencies
   - Sets up database
   - Takes 5-10 minutes

2. **START-SERVERS.bat** - Run this to start your system
   - Starts backend server
   - Starts frontend server
   - Opens browser automatically
   - Keep terminal windows open!

That's it! The browser will open to http://localhost:5173 automatically.

---

### OPTION 2: Manual Steps

If the batch files don't work, follow [QUICKSTART.md](QUICKSTART.md)

---

## What You Should See

### Terminal 1 (Backend):
```
Server running on port 3000
Database connected
```

### Terminal 2 (Frontend):
```
Local: http://localhost:5173/
```

### Browser:
CalifyUltimate landing page with dark futuristic design

---

## Create Your First Account

1. Click "Sign Up"
2. Fill in:
   - Email: test@example.com
   - Password: password123
   - Name: Your Name
   - Organization: Your Company
3. Submit
4. You'll see your dashboard with metrics!

---

## Still Not Working?

Check these:

- [ ] **Node.js installed?**
  - Open Command Prompt
  - Type: `node --version`
  - Should show: v18.x.x or higher
  - If not: Download from https://nodejs.org/

- [ ] **PostgreSQL installed?**
  - Download from: https://www.postgresql.org/download/windows/
  - Install with password: `password`
  - Make sure it's running

- [ ] **Both terminals still open?**
  - Don't close the terminal windows
  - Keep them running in the background

- [ ] **Firewall blocking?**
  - Allow Node.js through Windows Firewall
  - Allow ports 3000 and 5173

---

## Need Help?

1. Read [QUICKSTART.md](QUICKSTART.md) for detailed steps
2. Read [INTEGRATION-STATUS.md](INTEGRATION-STATUS.md) to see what's built
3. Read [TEST-API.md](TEST-API.md) to test the API

---

## Quick Reference

| File | Purpose |
|------|---------|
| **SETUP.bat** | First-time setup (run once) |
| **START-SERVERS.bat** | Start both servers |
| **QUICKSTART.md** | Detailed manual instructions |
| **INTEGRATION-STATUS.md** | What's integrated and working |
| **TEST-API.md** | How to test API endpoints |

---

**After successful start, you can:**
- Register new accounts
- View organization dashboard
- See real data from database
- Test all authentication flows
- Explore the UI

**The system is fully built and ready - you just need to start the servers!**
