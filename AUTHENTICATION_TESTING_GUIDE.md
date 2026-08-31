# GauAmrut Authentication System - API Testing Guide

## 📋 Overview
This document provides instructions for testing the authentication endpoints after setting up the backend.

## 🚀 Setup Instructions

### 1. Install Dependencies
```bash
cd backend
npm install
```

### 2. Configure Environment Variables
Create a `.env` file in the backend directory:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_local_database_password
DB_NAME=gauamrut

JWT_SECRET=generate_a_unique_random_secret_of_at_least_32_characters

NODE_ENV=development
PORT=5000

FRONTEND_URL=http://localhost:3000
```

### 3. Set Up Database
```bash
mysql -u root -p < ../database/schema.sql
```

### 4. Start the Server
```bash
npm run dev
```

Server should start on: `http://localhost:5000`

---

## 📚 Authentication Endpoints

### 1. **Register as Milkman**
**Endpoint:** `POST /api/auth/register/milkman`

**Headers:**
```
Content-Type: application/json
```

**Request Body:**
```json
{
  "full_name": "Rajesh Patel",
  "mobile_number": "9876543210",
  "email": "rajesh@example.com",
  "password": "SecurePass123",
  "business_name": "Jay Dwarkadhish Dairy"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Registered successfully",
  "data": {
    "user": {
      "id": 1,
      "email": "rajesh@example.com",
      "role": "milkman",
      "milkman_id": 1,
      "full_name": "Rajesh Patel",
      "business_name": "Jay Dwarkadhish Dairy",
      "milkman_code": "MM7K9X2L",
      "mobile_number": "9876543210"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "message": "Milkman registered successfully. Share your milkman code with customers!"
  }
}
```

**Error Response (409):**
```json
{
  "success": false,
  "message": "User already exists"
}
```

---

### 2. **Register as Customer**
**Endpoint:** `POST /api/auth/register/customer`

**Headers:**
```
Content-Type: application/json
```

**Request Body:**
```json
{
  "full_name": "Amit Sharma",
  "mobile_number": "9123456789",
  "email": "amit@example.com",
  "password": "CustomerPass123",
  "milkman_code": "MM7K9X2L",
  "start_date": "2026-02-24"
}
```

**Success Response (201):**
```json
{
  "success": true,
  "message": "Registered successfully",
  "data": {
    "user": {
      "id": 2,
      "email": "amit@example.com",
      "role": "customer",
      "customer_id": 1,
      "full_name": "Amit Sharma",
      "milkman_id": 1,
      "milkman_business_name": "Jay Dwarkadhish Dairy",
      "mobile_number": "9123456789"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "message": "Successfully connected to Jay Dwarkadhish Dairy"
  }
}
```

**Error Response (404):**
```json
{
  "success": false,
  "message": "Invalid milkman code"
}
```

---

### 3. **Login**
**Endpoint:** `POST /api/auth/login`

**Headers:**
```
Content-Type: application/json
```

**Request Body:**
```json
{
  "email": "rajesh@example.com",
  "password": "SecurePass123"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Logged in successfully",
  "data": {
    "user": {
      "id": 1,
      "email": "rajesh@example.com",
      "role": "milkman",
      "milkman_id": 1,
      "full_name": "Rajesh Patel",
      "business_name": "Jay Dwarkadhish Dairy",
      "milkman_code": "MM7K9X2L",
      "is_verified": false,
      "subscription_status": "active"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Response (401):**
```json
{
  "success": false,
  "message": "Invalid email or password"
}
```

---

### 4. **Verify Token**
**Endpoint:** `GET /api/auth/verify`

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <your_jwt_token>
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Token is valid",
  "data": {
    "user": {
      "id": 1,
      "email": "rajesh@example.com",
      "role": "milkman"
    }
  }
}
```

**Error Response (401):**
```json
{
  "success": false,
  "message": "Invalid token",
  "code": "INVALID_TOKEN"
}
```

---

### 5. **Logout**
**Endpoint:** `POST /api/auth/logout`

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <your_jwt_token>
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully",
  "data": null
}
```

---

## 🧪 Testing with cURL

### Register Milkman
```bash
curl -X POST http://localhost:5000/api/auth/register/milkman \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Rajesh Patel",
    "mobile_number": "9876543210",
    "email": "rajesh@example.com",
    "password": "SecurePass123",
    "business_name": "Jay Dwarkadhish Dairy"
  }'
```

### Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "rajesh@example.com",
    "password": "SecurePass123"
  }'
```

### Verify Token
```bash
curl -X GET http://localhost:5000/api/auth/verify \
  -H "Authorization: Bearer YOUR_JWT_TOKEN_HERE"
```

---

## 🧩 Testing with Postman

1. **Create a new collection** named "GauAmrut"
2. **Add variables:**
   - `base_url`: http://localhost:5000
   - `auth_token`: (auto-filled after login)

3. **Create requests** for each endpoint as shown above

4. **In Postman**, after login response, add this script to automatically save the token:
```javascript
var jsonData = pm.response.json();
pm.environment.set("auth_token", jsonData.data.token);
```

---

## ✅ Validation Rules

### Password
- Minimum 8 characters

### Mobile Number
- Must be exactly 10 digits

### Email
- Must be valid email format

### Business Name
- Required for milkmen
- Must be unique (via unique constraint in Milkman table)

### Milkman Code
- 8 uppercase alphanumeric characters
- Auto-generated and unique

---

## 🔐 Security Features Implemented

✅ **Password Hashing** - Using bcryptjs (10 salt rounds)
✅ **JWT Token Generation** - Expires in 7 days
✅ **Email Validation** - Via Joi schema
✅ **Input Sanitization** - Via Joi with trim/uppercase
✅ **CORS Protection** - Configured in app.js
✅ **Error Messages** - Generic messages to prevent info leaks

---

## 🐛 Troubleshooting

### "Database connection failed"
- Ensure MySQL is running
- Check `.env` database credentials
- Verify database `gauamrut` exists

### "User already exists"
- Use a different email address
- Or delete existing user from database

### "Invalid milkman code"
- Verify the code is correct
- Check the code is for an active milkman

### "Invalid token"
- Token may have expired (7 days)
- Re-login to get a new token
- Check token is properly formatted in Authorization header

---

## 📋 Next Steps

After testing authentication:
1. ✅ Step 3: Authentication complete
2. 🔄 Step 4: Milkman API endpoints
3. 🔄 Step 5: Customer API endpoints
4. 🔄 Step 6: Milk records API
5. 🔄 Step 7: Payments & Products API
6. 🔄 Step 8: Reports & PDF generation

---

**Last Updated:** February 24, 2026  
**Version:** 1.0.0
