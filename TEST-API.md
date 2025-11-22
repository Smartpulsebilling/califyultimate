# 🧪 API Testing Guide

Quick reference for testing all CalifyUltimate API endpoints.

---

## 🔧 Setup

### Using Browser Console (Easiest)

1. Open http://localhost:5173
2. Open DevTools (F12)
3. Go to Console tab
4. Paste test commands below

### Using Postman/Insomnia

1. Install Postman
2. Create new request
3. Set base URL: `http://localhost:3000/api`
4. Add Authorization header: `Bearer YOUR_TOKEN`

---

## 📝 Test Scenarios

### 1️⃣ **Register New Account**

```javascript
// Browser console:
const response = await fetch('http://localhost:3000/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'test@example.com',
    password: 'password123',
    firstName: 'John',
    lastName: 'Doe',
    organizationName: 'Test Company',
    contactEmail: 'test@example.com'
  })
});

const data = await response.json();
console.log(data);

// Save token
const token = data.data.token;
console.log('Token:', token);
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "test@example.com",
      "firstName": "John",
      "lastName": "Doe",
      "role": "ORG_ADMIN"
    },
    "organization": {
      "id": "uuid",
      "name": "Test Company",
      "slug": "test-company"
    },
    "subscription": {
      "plan": "FREE",
      "status": "TRIALING",
      "maxUsers": 1,
      "maxCallMinutes": 100
    },
    "token": "eyJhbGc...",
    "refreshToken": "eyJhbGc..."
  }
}
```

---

### 2️⃣ **Login**

```javascript
const response = await fetch('http://localhost:3000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'test@example.com',
    password: 'password123'
  })
});

const data = await response.json();
const token = data.data.token;
console.log('Token:', token);
```

---

### 3️⃣ **Get Current User**

```javascript
const token = 'YOUR_TOKEN_HERE'; // Paste token from login

const response = await fetch('http://localhost:3000/api/auth/me', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

const data = await response.json();
console.log(data);
```

---

### 4️⃣ **Get Dashboard**

```javascript
const token = 'YOUR_TOKEN_HERE';

const response = await fetch('http://localhost:3000/api/organizations/dashboard', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

const data = await response.json();
console.log('Dashboard:', data);
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "organization": {...},
    "subscription": {...},
    "counts": {
      "users": 1,
      "phoneNumbers": 0,
      "callSessions": 0,
      "campaigns": 0,
      "leads": 0
    },
    "recentCalls": [],
    "monthStats": {
      "totalCalls": 0,
      "totalMinutes": 0
    }
  }
}
```

---

### 5️⃣ **Start Manual Call**

```javascript
const token = 'YOUR_TOKEN_HERE';

const response = await fetch('http://localhost:3000/api/sessions/manual', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    toNumber: '+1234567890',
    fromNumberId: 'number-id-here',
    notes: 'Test call'
  })
});

const data = await response.json();
console.log('Call session:', data);
```

---

### 6️⃣ **Get All Call Sessions**

```javascript
const token = 'YOUR_TOKEN_HERE';

const response = await fetch('http://localhost:3000/api/sessions', {
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

const data = await response.json();
console.log('Sessions:', data);
```

---

### 7️⃣ **Create Campaign**

```javascript
const token = 'YOUR_TOKEN_HERE';

const response = await fetch('http://localhost:3000/api/campaigns', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    name: 'Test Campaign',
    description: 'My first AI campaign',
    aiScript: 'Hello, this is an AI calling...',
    skipVoicemail: true,
    callsPerHour: 30
  })
});

const data = await response.json();
console.log('Campaign:', data);
```

---

### 8️⃣ **Get Subscription Plans**

```javascript
const response = await fetch('http://localhost:3000/api/billing/plans');
const data = await response.json();
console.log('Plans:', data);
```

---

### 9️⃣ **Update Profile**

```javascript
const token = 'YOUR_TOKEN_HERE';

const response = await fetch('http://localhost:3000/api/users/profile', {
  method: 'PUT',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    firstName: 'Jane',
    lastName: 'Smith'
  })
});

const data = await response.json();
console.log('Updated profile:', data);
```

---

### 🔟 **Logout**

```javascript
const token = 'YOUR_TOKEN_HERE';

const response = await fetch('http://localhost:3000/api/auth/logout', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  }
});

const data = await response.json();
console.log(data);

// Clear local tokens
localStorage.removeItem('token');
localStorage.removeItem('refreshToken');
```

---

## 🎯 Complete Test Flow

```javascript
// 1. Register
const registerRes = await fetch('http://localhost:3000/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'newuser@test.com',
    password: 'test123456',
    firstName: 'New',
    lastName: 'User',
    organizationName: 'New Org'
  })
});
const registerData = await registerRes.json();
const token = registerData.data.token;
console.log('✅ Registered, token:', token);

// 2. Get Dashboard
const dashboardRes = await fetch('http://localhost:3000/api/organizations/dashboard', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const dashboardData = await dashboardRes.json();
console.log('✅ Dashboard loaded:', dashboardData.data.organization.name);

// 3. Get Current User
const meRes = await fetch('http://localhost:3000/api/auth/me', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const meData = await meRes.json();
console.log('✅ Current user:', meData.data.user.email);

// 4. Get Profile
const profileRes = await fetch('http://localhost:3000/api/users/profile', {
  headers: { 'Authorization': `Bearer ${token}` }
});
const profileData = await profileRes.json();
console.log('✅ Profile loaded:', profileData.data.user);

console.log('🎉 All tests passed!');
```

---

## ✅ Expected Status Codes

| Endpoint | Success | Error |
|----------|---------|-------|
| POST /auth/register | 201 | 400, 409 |
| POST /auth/login | 200 | 401 |
| GET /auth/me | 200 | 401 |
| GET /organizations/dashboard | 200 | 401, 404 |
| POST /sessions/manual | 201 | 400, 401, 404 |
| GET /sessions | 200 | 401 |
| POST /campaigns | 201 | 400, 401 |
| GET /billing/plans | 200 | - |

---

## 🐛 Common Errors

### 401 Unauthorized
- Token missing or expired
- Solution: Login again to get new token

### 404 Not Found
- Resource doesn't exist
- Check IDs are correct

### 500 Internal Server Error
- Backend issue
- Check backend console logs

---

## 📊 Using the React Frontend

Instead of manual testing, just use the UI:

1. Go to http://localhost:5173
2. Click "Sign Up"
3. Create account
4. Explore dashboard

All API calls happen automatically! Check browser DevTools Network tab to see them.

---

**Happy Testing! 🚀**
