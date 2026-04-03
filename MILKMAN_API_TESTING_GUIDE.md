# GauAmrut Milkman Management API - Testing Guide

## 📋 Overview
This document provides instructions for testing the Milkman Management API endpoints.

**Base URL:** `http://localhost:5000/api`  
**Authentication:** Required (JWT Token)  
**Authorization:** Only milkmen can access their own data

---

## 🔑 Authentication Prerequisites

1. First register as a milkman using `/api/auth/register/milkman`
2. Login to get JWT token using `/api/auth/login`
3. Use this token in all requests: `Authorization: Bearer <your_token>`

---

## 📚 Milkman Management Endpoints

### 1. **Get Milkman Profile**
**Endpoint:** `GET /api/milkmen/:id`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Response (200):**
```json
{
  "success": true,
  "message": "Profile retrieved successfully",
  "data": {
    "id": 1,
    "user_id": 1,
    "full_name": "Rajesh Patel",
    "mobile_number": "9876543210",
    "business_name": "Jay Dwarkadhish Dairy",
    "milkman_code": "MM7K9X2L",
    "is_verified": false,
    "subscription_status": "active",
    "email": "rajesh@example.com",
    "created_at": "2026-02-24T10:30:00Z",
    "updated_at": "2026-02-24T10:30:00Z"
  }
}
```

---

### 2. **Update Milkman Profile**
**Endpoint:** `PUT /api/milkmen/:id`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "full_name": "Rajesh Kumar Patel",
  "mobile_number": "9876543211",
  "business_name": "Jay Dwarkadhish Dairy - Premium"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Updated successfully",
  "data": {
    "id": 1,
    "full_name": "Rajesh Kumar Patel",
    "mobile_number": "9876543211",
    "business_name": "Jay Dwarkadhish Dairy - Premium",
    "updated_at": "2026-02-24T11:00:00Z"
  }
}
```

---

### 3. **Regenerate Milkman Code**
**Endpoint:** `POST /api/milkmen/:id/regenerate-code`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body:** (Empty)
```json
{}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Milkman code regenerated successfully",
  "data": {
    "old_code": "MM7K9X2L",
    "new_code": "MM5P2Q8R"
  }
}
```

---

### 4. **Get Dashboard Statistics**
**Endpoint:** `GET /api/milkmen/:id/dashboard`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Response (200):**
```json
{
  "success": true,
  "message": "Dashboard statistics retrieved",
  "data": {
    "business_name": "Jay Dwarkadhish Dairy",
    "full_name": "Rajesh Patel",
    "active_customers": 5,
    "total_customers": 8,
    "subscription_status": "active",
    "registration_date": "2026-02-24T10:30:00Z"
  }
}
```

---

## 👥 Customer Management Endpoints

### 5. **Get All Customers**
**Endpoint:** `GET /api/milkmen/:id/customers`

**Query Parameters:**
- `status` (optional): `active` or `inactive`

**Example:** `GET /api/milkmen/1/customers?status=active`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Response (200):**
```json
{
  "success": true,
  "message": "Customers retrieved successfully",
  "data": {
    "total_count": 5,
    "customers": [
      {
        "id": 1,
        "full_name": "Amit Sharma",
        "mobile_number": "9123456789",
        "address": "123 Main St",
        "start_date": "2026-02-24",
        "end_date": null,
        "is_active": true,
        "created_at": "2026-02-24T11:15:00Z"
      },
      {
        "id": 2,
        "full_name": "Priya Gupta",
        "mobile_number": "9876543210",
        "address": "456 Oak Ave",
        "start_date": "2026-02-20",
        "end_date": null,
        "is_active": true,
        "created_at": "2026-02-20T14:30:00Z"
      }
    ]
  }
}
```

---

### 6. **Add New Customer**
**Endpoint:** `POST /api/milkmen/:id/customers`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "full_name": "Vikram Singh",
  "mobile_number": "9999888877",
  "address": "789 Pine Road",
  "start_date": "2026-02-24"
}
```

**Response (201):**
```json
{
  "success": true,
  "message": "Created successfully",
  "data": {
    "id": 3,
    "milkman_id": 1,
    "full_name": "Vikram Singh",
    "mobile_number": "9999888877",
    "address": "789 Pine Road",
    "start_date": "2026-02-24",
    "end_date": null,
    "is_active": true,
    "created_at": "2026-02-24T12:00:00Z",
    "updated_at": "2026-02-24T12:00:00Z"
  }
}
```

---

### 7. **Update Customer Details**
**Endpoint:** `PUT /api/milkmen/:id/customers/:customer_id`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "full_name": "Vikram Singh Updated",
  "mobile_number": "9999888876",
  "address": "789 Pine Road, Apt 2"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Updated successfully",
  "data": {
    "id": 3,
    "full_name": "Vikram Singh Updated",
    "mobile_number": "9999888876",
    "address": "789 Pine Road, Apt 2",
    "updated_at": "2026-02-24T12:30:00Z"
  }
}
```

---

### 8. **Deactivate Customer**
**Endpoint:** `DELETE /api/milkmen/:id/customers/:customer_id`

**Headers:**
```
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

**Request Body:**
```json
{
  "end_date": "2026-02-28"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Customer deactivated successfully. Historical data preserved.",
  "data": {
    "id": 3,
    "milkman_id": 1,
    "full_name": "Vikram Singh",
    "is_active": false,
    "end_date": "2026-02-28",
    "updated_at": "2026-02-24T13:00:00Z"
  }
}
```

---

## 🧪 Testing with cURL

### Get Milkman Profile
```bash
curl -X GET http://localhost:5000/api/milkmen/1 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json"
```

### Update Milkman Profile
```bash
curl -X PUT http://localhost:5000/api/milkmen/1 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "business_name": "Brand New Dairy"
  }'
```

### Add New Customer
```bash
curl -X POST http://localhost:5000/api/milkmen/1/customers \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "full_name": "Vikram Singh",
    "mobile_number": "9999888877",
    "address": "789 Pine Road",
    "start_date": "2026-02-24"
  }'
```

### Get All Customers (Active Only)
```bash
curl -X GET "http://localhost:5000/api/milkmen/1/customers?status=active" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

### Deactivate Customer
```bash
curl -X DELETE http://localhost:5000/api/milkmen/1/customers/3 \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "end_date": "2026-02-28"
  }'
```

---

## 🔐 Security Features

✅ **Authentication Required** - All endpoints require valid JWT token
✅ **Authorization Check** - Milkmen can only access their own data
✅ **Data Isolation** - Multi-tenant enforcement via milkman_id
✅ **Soft Delete** - Deactivated customers preserve historical data
✅ **Input Validation** - Required fields validated

---

## ⚠️ Common Errors

### 401 Unauthorized
```json
{
  "success": false,
  "message": "Unauthorized access",
  "code": "NO_TOKEN"
}
```
**Fix:** Include valid JWT token in Authorization header

### 403 Forbidden
```json
{
  "success": false,
  "message": "Access denied"
}
```
**Fix:** Ensure you're accessing your own milkman ID (token should match URL ID)

### 404 Not Found
```json
{
  "success": false,
  "message": "Milkman not found"
}
```
**Fix:** Verify milkman ID exists and is correct

### 409 Conflict
```json
{
  "success": false,
  "message": "Customer already exists"
}
```
**Fix:** Customer with same name and mobile already exists

---

## 📝 Example Workflow

1. **Register as Milkman**
   ```bash
   POST /api/auth/register/milkman
   ```

2. **Login**
   ```bash
   POST /api/auth/login
   # Get JWT token
   ```

3. **Get Your Profile**
   ```bash
   GET /api/milkmen/1
   ```

4. **Update Business Name**
   ```bash
   PUT /api/milkmen/1
   # { "business_name": "My New Brand" }
   ```

5. **Add Customers**
   ```bash
   POST /api/milkmen/1/customers
   # Add multiple customers
   ```

6. **View Dashboard**
   ```bash
   GET /api/milkmen/1/dashboard
   # See statistics
   ```

---

## 📊 Database Impact

When you:
- **Add Customer**: Creates new record in `customers` table
- **Update Customer**: Updates existing customer record
- **Deactivate Customer**: Sets `is_active = false`, preserves all historical records
- **Regenerate Code**: Updates `milkman_code` (old code becomes invalid)

---

## 🎯 Next Steps

After testing Milkman Management:
1. ✅ Step 4: Authentication complete
2. ✅ Step 5: Milkman Management complete
3. 🔄 Step 6: Milk Records API (coming next)
4. 🔄 Step 7: Payments & Products API
5. 🔄 Step 8: Reports & PDF generation

---

**Last Updated:** February 24, 2026  
**Version:** 1.0.0
