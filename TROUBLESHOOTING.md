# Troubleshooting Guide - Common Issues

## Issue 1: "localhost refused to connect"

**Cause:** Servers not running

**Solution:**
1. Double-click `START-SERVERS.bat`
2. Wait for both terminal windows to show "ready"
3. Refresh browser

---

## Issue 2: "npm: command not found" or "'npm' is not recognized"

**Cause:** Node.js not installed

**Solution:**
1. Download Node.js: https://nodejs.org/
2. Install version 18 or higher
3. Restart Command Prompt
4. Test: `node --version`
5. Run `SETUP.bat` again

---

## Issue 3: "PostgreSQL connection error" or "Error: P1001"

**Cause:** PostgreSQL not installed or not running

**Solution A - Install PostgreSQL:**
1. Download: https://www.postgresql.org/download/windows/
2. Install with these settings:
   - Port: 5432
   - Password: `password` (or remember your password)
   - Start PostgreSQL on boot: Yes
3. After install, run `SETUP.bat` again

**Solution B - Check if Running:**
1. Open Services (Win + R, type `services.msc`)
2. Find "postgresql-x64-15" (or similar)
3. Status should be "Running"
4. If not, right-click → Start

**Solution C - Fix Connection String:**
1. Open `backend\.env`
2. Update DATABASE_URL with your password:
   ```
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/califyultimate"
   ```
3. Save and restart backend

---

## Issue 4: "Port 3000 already in use"

**Cause:** Another app using port 3000

**Solution A - Kill Process:**
```bash
# In Command Prompt:
netstat -ano | findstr :3000
# Note the PID number
taskkill /PID <PID_NUMBER> /F
```

**Solution B - Change Port:**
1. Open `backend\.env`
2. Change: `PORT=3001`
3. Open `frontend\.env`
4. Change: `VITE_API_URL=http://localhost:3001/api`
5. Restart both servers

---

## Issue 5: "Port 5173 already in use"

**Cause:** Another Vite/React app running

**Solution:**
1. Close other terminal windows
2. Or in Command Prompt:
   ```bash
   netstat -ano | findstr :5173
   taskkill /PID <PID_NUMBER> /F
   ```

---

## Issue 6: Backend starts but shows Prisma errors

**Cause:** Database not migrated

**Solution:**
```bash
cd backend
npx prisma migrate reset
npx prisma migrate dev --name init
npx prisma generate
npm run dev
```

---

## Issue 7: "CORS policy" errors in browser console

**Cause:** Backend CORS settings wrong

**Solution:**
1. Open `backend\.env`
2. Make sure: `CORS_ORIGIN=http://localhost:5173`
3. Restart backend server
4. Refresh browser

---

## Issue 8: Frontend shows blank page or React errors

**Cause:** Frontend dependencies not installed

**Solution:**
```bash
cd frontend
rm -rf node_modules
rm package-lock.json
npm install
npm run dev
```

---

## Issue 9: "Cannot find module" errors in backend

**Cause:** TypeScript not compiled or dependencies missing

**Solution:**
```bash
cd backend
npm install
npx prisma generate
npm run dev
```

---

## Issue 10: Login/Register not working

**Cause:** Backend API not responding

**Check:**
1. Backend terminal shows: "Server running on port 3000"
2. Test API directly:
   ```bash
   curl http://localhost:3000/health
   ```
   Should return: `{"success":true,"message":"CalifyUltimate API is running"}`

3. Check browser DevTools (F12) → Network tab
   - Should see requests to `localhost:3000/api/...`
   - If getting 404 or connection errors, backend isn't running

---

## Issue 11: "Access denied" or JWT errors

**Cause:** Invalid or expired token

**Solution:**
1. Open browser console (F12)
2. Clear storage:
   ```javascript
   localStorage.clear()
   ```
3. Refresh page
4. Login again

---

## Issue 12: SETUP.bat fails

**Cause:** Multiple possible issues

**Solution - Try Manual Setup:**

```bash
# 1. Install backend
cd c:\Users\hp\Desktop\aidialer\backend
npm install

# 2. Install frontend
cd c:\Users\hp\Desktop\aidialer\frontend
npm install

# 3. Setup database (if PostgreSQL is running)
cd c:\Users\hp\Desktop\aidialer\backend
npx prisma migrate dev --name init
npx prisma generate

# 4. Start backend (keep open)
npm run dev

# 5. In NEW terminal, start frontend
cd c:\Users\hp\Desktop\aidialer\frontend
npm run dev

# 6. Open browser: http://localhost:5173
```

---

## Issue 13: Batch files do nothing when double-clicked

**Cause:** Windows security or wrong execution policy

**Solution:**
1. Right-click batch file → "Run as administrator"
2. Or run manually in Command Prompt:
   ```bash
   cd c:\Users\hp\Desktop\aidialer
   SETUP.bat
   ```

---

## Issue 14: Database migrations fail

**Error:** `Error: P3009` or similar

**Solution:**
```bash
cd backend
npx prisma migrate reset --force
npx prisma migrate dev --name init
npx prisma generate
```

---

## Issue 15: Everything installed but browser shows errors

**Check DevTools Console:**

1. Press F12 in browser
2. Go to Console tab
3. Look for errors

**Common fixes:**
- Red CORS errors → Check backend CORS_ORIGIN setting
- 401 Unauthorized → Clear localStorage and login again
- Connection refused → Backend not running
- Blank page → Check frontend terminal for build errors

---

## Still Stuck?

### Verify Everything:

```bash
# Check Node.js
node --version
# Should show: v18+

# Check npm
npm --version
# Should show: 9+

# Check PostgreSQL
psql --version
# Should show: PostgreSQL 14+

# Test PostgreSQL connection
psql -U postgres
# Should prompt for password

# Check if ports are free
netstat -ano | findstr :3000
netstat -ano | findstr :5173
# Should be empty if ports are free
```

### Clean Restart:

1. Close all terminals
2. Delete `backend\node_modules` and `frontend\node_modules`
3. Run `SETUP.bat` again
4. Run `START-SERVERS.bat`

---

## Getting Detailed Logs

### Backend Logs:
- Check terminal where backend is running
- Look for error messages
- Common issues show full stack trace

### Frontend Logs:
- Check terminal where frontend is running
- Check browser console (F12)
- Network tab shows failed API calls

### Database Logs:
- Check PostgreSQL logs in installation directory
- Usually: `C:\Program Files\PostgreSQL\15\data\log\`

---

## Emergency Reset

**Start fresh:**

```bash
# 1. Stop all servers (close terminals)

# 2. Reset backend
cd backend
rm -rf node_modules
rm -rf dist
rm .env
cp .env.example .env
npm install
npx prisma migrate reset --force
npx prisma migrate dev --name init
npx prisma generate

# 3. Reset frontend
cd frontend
rm -rf node_modules
rm -rf dist
rm .env
cp .env.example .env
npm install

# 4. Start fresh
# Run START-SERVERS.bat
```

---

**Most issues are solved by:**
1. Making sure PostgreSQL is installed and running
2. Making sure Node.js is installed
3. Running `SETUP.bat` completely
4. Keeping both terminal windows open
5. Checking browser console for errors
