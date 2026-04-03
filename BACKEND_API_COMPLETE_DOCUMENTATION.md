# GauAmrut Backend - Complete API Documentation

**Version**: 1.0  
**Status**: All 45 Endpoints Complete  
**Last Updated**: February 24, 2026  

---

## Table of Contents

1. [Overview](#overview)
2. [Authentication](#authentication)
3. [Milkman Management](#milkman-management)
4. [Milk Records](#milk-records)
5. [Payments](#payments)
6. [Products & Orders](#products--orders)
7. [Reports](#reports)
8. [Error Responses](#error-responses)
9. [Status Codes](#status-codes)

---

## Overview

### Base URL
```
http://localhost:5000/api
```

### Server Info
- **Port**: 5000
- **Environment**: Development/Production
- **Database**: MySQL with Sequelize ORM
- **Authentication**: JWT (Bearer Token)
- **Token Expiry**: 7 days

### Total Endpoints: 45

| Module | Count | Status |
|--------|-------|--------|
| Authentication | 5 | ✅ Complete |
| Milkman Management | 8 | ✅ Complete |
| Milk Records | 7 | ✅ Complete |
| Payments | 7 | ✅ Complete |
| Products & Orders | 10 | ✅ Complete |
| Reports | 8 | ✅ Complete |
| **TOTAL** | **45** | **✅ COMPLETE** |

---

## Authentication

**Module**: `auth`  
**Base Route**: `/api/auth`  
**Authentication**: Not required for login/register, required for others  

### 1. Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "role": "milkman",
      "name": "Rajesh Kumar",
      "phone": "9876543210",
      "businessName": "Fresh Milk Dairy",
      "createdAt": "2024-01-15T10:30:00Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Error Responses**:
- `400`: Invalid credentials
- `404`: User not found

---

### 2. Register Milkman

```http
POST /api/auth/register-milkman
Content-Type: application/json

{
  "email": "milkman@example.com",
  "password": "SecurePass123!",
  "name": "Rajesh Kumar",
  "businessName": "Fresh Milk Dairy",
  "phone": "9876543210"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Milkman registered successfully",
  "data": {
    "user": {
      "id": 1,
      "email": "milkman@example.com",
      "role": "milkman",
      "name": "Rajesh Kumar",
      "phone": "9876543210",
      "businessName": "Fresh Milk Dairy"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Validation**:
- Email must be valid
- Password minimum 8 characters
- Phone must be 10 digits
- Name required

---

### 3. Register Customer

```http
POST /api/auth/register-customer
Content-Type: application/json

{
  "email": "customer@example.com",
  "password": "SecurePass123!",
  "name": "Akshay Singh",
  "phone": "8765432109",
  "milkmanCode": "MM001ABC123"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Customer registered successfully",
  "data": {
    "user": {
      "id": 2,
      "email": "customer@example.com",
      "role": "customer",
      "name": "Akshay Singh",
      "phone": "8765432109"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

**Validation**:
- Valid email format
- Password minimum 8 characters
- Phone 10 digits
- Milkman code must exist
- Customer cannot already exist for this milkman

---

### 4. Verify Token

```http
GET /api/auth/verify
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Token is valid",
  "data": {
    "user": {
      "id": 1,
      "email": "user@example.com",
      "role": "milkman",
      "name": "Rajesh Kumar"
    }
  }
}
```

**Error**:
- `401`: Invalid or expired token

---

### 5. Logout

```http
POST /api/auth/logout
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Logout successful",
  "data": null
}
```

---

## Milkman Management

**Module**: `milkman`  
**Base Route**: `/api/milkmen`  
**Authentication**: Required  
**Authorization**: Only milkman role + owns the milkman_id  

### 1. Get Milkman Profile

```http
GET /api/milkmen/:milkman_id/profile
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Profile fetched successfully",
  "data": {
    "id": 1,
    "email": "milkman@example.com",
    "name": "Rajesh Kumar",
    "businessName": "Fresh Milk Dairy",
    "phone": "9876543210",
    "address": "Main Street, Delhi",
    "city": "Delhi",
    "state": "Delhi",
    "zipCode": "110001",
    "bankAccount": "***5678",
    "ifscCode": "SBIN0001234",
    "registrationDate": "2024-01-15T10:30:00Z"
  }
}
```

---

### 2. Update Milkman Profile

```http
PUT /api/milkmen/:milkman_id/profile
Authorization: Bearer <token>
Content-Type: application/json

{
  "businessName": "Fresh Dairy Premium",
  "phone": "9876543210",
  "address": "New Street, Delhi",
  "city": "Delhi",
  "state": "Delhi",
  "zipCode": "110002"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Profile updated successfully",
  "data": {
    "id": 1,
    "businessName": "Fresh Dairy Premium",
    "address": "New Street, Delhi"
  }
}
```

---

### 3. Get Dashboard

```http
GET /api/milkmen/:milkman_id/dashboard
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Dashboard data fetched successfully",
  "data": {
    "totalCustomers": 45,
    "activeCustomers": 42,
    "totalRecords": 450,
    "monthlyIncome": 45000,
    "pendingPayments": 5000,
    "todayRecords": 12,
    "todayIncome": 1500
  }
}
```

---

### 4. Regenerate Code

```http
POST /api/milkmen/:milkman_id/regenerate-code
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Code regenerated successfully",
  "data": {
    "code": "MM001XYZ789",
    "createdAt": "2024-02-24T10:30:00Z"
  }
}
```

---

### 5. Get Customers

```http
GET /api/milkmen/:milkman_id/customers?page=1&limit=10
Authorization: Bearer <token>
```

**Query Parameters**:
- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10)
- `status`: Filter by status (active/inactive)
- `search`: Search by name or email

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customers fetched successfully",
  "data": {
    "customers": [
      {
        "id": 2,
        "name": "Akshay Singh",
        "email": "akshay@example.com",
        "phone": "8765432109",
        "balance": 2500,
        "registrationDate": "2024-01-20T15:45:00Z",
        "status": "active"
      }
    ],
    "pagination": {
      "total": 45,
      "page": 1,
      "limit": 10,
      "pages": 5
    }
  }
}
```

---

### 6. Add Customer (Manual)

```http
POST /api/milkmen/:milkman_id/customers
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Priya Sharma",
  "email": "priya@example.com",
  "phone": "9123456789",
  "address": "Block A, Society, Delhi"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Customer added successfully",
  "data": {
    "id": 50,
    "name": "Priya Sharma",
    "email": "priya@example.com",
    "phone": "9123456789",
    "milkmanId": 1
  }
}
```

---

### 7. Update Customer

```http
PUT /api/milkmen/:milkman_id/customers/:customer_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Priya Sharma",
  "phone": "9123456789",
  "address": "Block B, Society, Delhi"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customer updated successfully",
  "data": {
    "id": 50,
    "name": "Priya Sharma",
    "address": "Block B, Society, Delhi"
  }
}
```

---

### 8. Deactivate Customer

```http
DELETE /api/milkmen/:milkman_id/customers/:customer_id
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customer deactivated successfully",
  "data": null
}
```

---

## Milk Records

**Module**: `records`  
**Base Route**: `/api/records`  
**Authentication**: Required  
**Authorization**: Milkman owns milkman_id; Customer can only access own records  

### 1. Add Record

```http
POST /api/records/:milkman_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "customerId": 2,
  "quantity": 2.5,
  "milkType": "cow",
  "shift": "morning",
  "rate": 60,
  "date": "2024-02-24"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Record added successfully",
  "data": {
    "id": 234,
    "customerId": 2,
    "milkmanId": 1,
    "quantity": 2.5,
    "milkType": "cow",
    "shift": "morning",
    "rate": 60,
    "amount": 150,
    "date": "2024-02-24T00:00:00Z"
  }
}
```

**Validation**:
- Quantity > 0
- Rate > 0
- Date not in future
- Customer must exist

---

### 2. Get Today's Records

```http
GET /api/records/:milkman_id/today
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Today's records fetched",
  "data": {
    "records": [
      {
        "id": 234,
        "customerId": 2,
        "customerName": "Akshay Singh",
        "quantity": 2.5,
        "milkType": "cow",
        "shift": "morning",
        "amount": 150,
        "date": "2024-02-24T00:00:00Z"
      }
    ],
    "summary": {
      "totalQuantity": 12.5,
      "totalAmount": 750,
      "recordCount": 5
    }
  }
}
```

---

### 3. Get Records by Date

```http
GET /api/records/:milkman_id/by-date?date=2024-02-24
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Records fetched successfully",
  "data": {
    "records": [
      {
        "id": 234,
        "customerName": "Akshay Singh",
        "quantity": 2.5,
        "amount": 150,
        "shift": "morning"
      }
    ],
    "summary": {
      "totalQuantity": 12.5,
      "totalAmount": 750
    }
  }
}
```

---

### 4. Get Customer Records

```http
GET /api/records/:milkman_id/customers/:customer_id?page=1&limit=50
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customer records fetched",
  "data": {
    "records": [
      {
        "id": 234,
        "quantity": 2.5,
        "milkType": "cow",
        "shift": "morning",
        "amount": 150,
        "date": "2024-02-24T00:00:00Z"
      }
    ],
    "pagination": {
      "total": 120,
      "page": 1,
      "limit": 50,
      "pages": 3
    }
  }
}
```

---

### 5. Get Monthly Summary

```http
GET /api/records/:milkman_id/monthly-summary?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Monthly summary fetched",
  "data": {
    "month": "February",
    "year": 2024,
    "customers": [
      {
        "customerId": 2,
        "customerName": "Akshay Singh",
        "totalQuantity": 50,
        "totalAmount": 3000,
        "recordCount": 20,
        "averageQuantity": 2.5
      }
    ],
    "summary": {
      "totalQuantity": 250,
      "totalAmount": 15000,
      "customerCount": 5,
      "recordCount": 100
    }
  }
}
```

---

### 6. Update Record

```http
PUT /api/records/:milkman_id/:record_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "quantity": 2.7,
  "rate": 65,
  "shift": "evening"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Record updated successfully",
  "data": {
    "id": 234,
    "quantity": 2.7,
    "amount": 175.5,
    "rate": 65
  }
}
```

---

### 7. Delete Record

```http
DELETE /api/records/:milkman_id/:record_id
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Record deleted successfully",
  "data": null
}
```

---

## Payments

**Module**: `payments`  
**Base Route**: `/api/payments`  
**Authentication**: Required  
**Authorization**: Milkman owns milkman_id; Customer can only access own payments  

### 1. Get Payments

```http
GET /api/payments/:milkman_id?page=1&limit=10
Authorization: Bearer <token>
```

**Query Parameters**:
- `page`: Page number
- `limit`: Items per page
- `status`: Filter (pending/partial/paid)
- `customerId`: Filter by customer

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Payments fetched successfully",
  "data": {
    "payments": [
      {
        "id": 1,
        "customerId": 2,
        "customerName": "Akshay Singh",
        "month": "February",
        "year": 2024,
        "totalAmount": 3000,
        "paidAmount": 2000,
        "pendingAmount": 1000,
        "status": "partial",
        "method": "cash",
        "lastPaymentDate": "2024-02-20T10:30:00Z"
      }
    ],
    "pagination": {
      "total": 45,
      "page": 1,
      "limit": 10,
      "pages": 5
    }
  }
}
```

---

### 2. Get Customer Payments

```http
GET /api/payments/:milkman_id/customers/:customer_id
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customer payments fetched",
  "data": {
    "customerId": 2,
    "customerName": "Akshay Singh",
    "payments": [
      {
        "id": 1,
        "month": "February",
        "year": 2024,
        "totalAmount": 3000,
        "paidAmount": 2000,
        "status": "partial"
      }
    ],
    "summary": {
      "totalOutstanding": 5000,
      "totalPaid": 10000
    }
  }
}
```

---

### 3. Record Payment

```http
POST /api/payments/:milkman_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "customerId": 2,
  "month": 2,
  "year": 2024,
  "amount": 1500,
  "method": "cash",
  "notes": "Partial payment for Feb"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Payment recorded successfully",
  "data": {
    "id": 567,
    "customerId": 2,
    "amount": 1500,
    "method": "cash",
    "date": "2024-02-24T10:30:00Z",
    "status": "recorded"
  }
}
```

**Validation**:
- Amount > 0
- Amount <= outstanding amount
- Method valid (cash/online/other)

---

### 4. Update Payment

```http
PUT /api/payments/:milkman_id/:payment_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "amount": 1600,
  "method": "online",
  "notes": "Updated payment"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Payment updated successfully",
  "data": {
    "id": 567,
    "amount": 1600,
    "method": "online"
  }
}
```

---

### 5. Delete Payment

```http
DELETE /api/payments/:milkman_id/:payment_id
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Payment deleted successfully",
  "data": null
}
```

---

### 6. Get Payment Summary

```http
GET /api/payments/:milkman_id/summary?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Payment summary fetched",
  "data": {
    "month": "February",
    "year": 2024,
    "totalAmount": 15000,
    "totalPaid": 12000,
    "totalPending": 3000,
    "paymentsByStatus": {
      "paid": 2,
      "partial": 2,
      "pending": 1
    }
  }
}
```

---

### 7. Get Outstanding Payments

```http
GET /api/payments/:milkman_id/outstanding
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Outstanding payments fetched",
  "data": {
    "outstanding": [
      {
        "customerId": 2,
        "customerName": "Akshay Singh",
        "amount": 5000,
        "daysOverdue": 15,
        "since": "2024-01-10T00:00:00Z"
      }
    ],
    "totalOutstanding": 15000
  }
}
```

---

## Products & Orders

**Module**: `products`  
**Base Route**: `/api/products`  
**Authentication**: Required  
**Authorization**: Milkman owns milkman_id; Customer can only access own orders  

### 1. Get Products

```http
GET /api/products/:milkman_id?page=1&limit=10
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Products fetched successfully",
  "data": {
    "products": [
      {
        "id": 1,
        "name": "Ghee",
        "type": "ghee",
        "price": 500,
        "unit": "500ml",
        "description": "Pure ghee",
        "available": true
      }
    ],
    "pagination": {
      "total": 12,
      "page": 1,
      "limit": 10
    }
  }
}
```

---

### 2. Get Product Details

```http
GET /api/products/:milkman_id/:product_id
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Product fetched successfully",
  "data": {
    "id": 1,
    "name": "Ghee",
    "type": "ghee",
    "price": 500,
    "unit": "500ml",
    "description": "Pure desi ghee",
    "available": true,
    "createdAt": "2024-01-15T10:30:00Z"
  }
}
```

---

### 3. Add Product

```http
POST /api/products/:milkman_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Chhass",
  "type": "chhass",
  "price": 50,
  "unit": "1 liter",
  "description": "Fresh buttermilk"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Product added successfully",
  "data": {
    "id": 13,
    "name": "Chhass",
    "type": "chhass",
    "price": 50
  }
}
```

---

### 4. Update Product

```http
PUT /api/products/:milkman_id/:product_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "price": 55,
  "available": true
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Product updated successfully",
  "data": {
    "id": 13,
    "price": 55
  }
}
```

---

### 5. Delete Product

```http
DELETE /api/products/:milkman_id/:product_id
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Product deleted successfully",
  "data": null
}
```

---

### 6. Get Orders

```http
GET /api/products/:milkman_id/orders?page=1&limit=10
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Orders fetched successfully",
  "data": {
    "orders": [
      {
        "id": 101,
        "customerId": 2,
        "customerName": "Akshay Singh",
        "productId": 1,
        "productName": "Ghee",
        "quantity": 2,
        "totalPrice": 1000,
        "status": "pending",
        "orderDate": "2024-02-24T10:30:00Z"
      }
    ],
    "pagination": {
      "total": 25,
      "page": 1,
      "limit": 10
    }
  }
}
```

---

### 7. Get Customer Orders

```http
GET /api/products/:milkman_id/customers/:customer_id/orders
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customer orders fetched",
  "data": {
    "orders": [
      {
        "id": 101,
        "productName": "Ghee",
        "quantity": 2,
        "totalPrice": 1000,
        "status": "pending",
        "orderDate": "2024-02-24T10:30:00Z"
      }
    ],
    "summary": {
      "pending": 2,
      "confirmed": 1,
      "delivered": 5
    }
  }
}
```

---

### 8. Create Order

```http
POST /api/products/:milkman_id/orders
Authorization: Bearer <token>
Content-Type: application/json

{
  "customerId": 2,
  "productId": 1,
  "quantity": 2,
  "deliveryDate": "2024-02-26"
}
```

**Response** (201 Created):
```json
{
  "success": true,
  "message": "Order created successfully",
  "data": {
    "id": 102,
    "customerId": 2,
    "productId": 1,
    "quantity": 2,
    "totalPrice": 1000,
    "status": "pending"
  }
}
```

---

### 9. Update Order

```http
PUT /api/products/:milkman_id/orders/:order_id
Authorization: Bearer <token>
Content-Type: application/json

{
  "quantity": 3,
  "status": "confirmed"
}
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Order updated successfully",
  "data": {
    "id": 102,
    "quantity": 3,
    "totalPrice": 1500,
    "status": "confirmed"
  }
}
```

---

### 10. Get Sales Summary

```http
GET /api/products/:milkman_id/sales-summary?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Sales summary fetched",
  "data": {
    "month": "February",
    "year": 2024,
    "products": [
      {
        "productId": 1,
        "productName": "Ghee",
        "totalOrders": 5,
        "totalQuantity": 10,
        "totalRevenue": 5000
      }
    ],
    "summary": {
      "totalOrders": 15,
      "totalRevenue": 8500,
      "topProduct": "Ghee"
    }
  }
}
```

---

## Reports

**Module**: `reports`  
**Base Route**: `/api/reports`  
**Authentication**: Required  
**Authorization**: Milkman owns milkman_id; Customer can only access own reports  

### 1. Get Monthly Summary

```http
GET /api/reports/:milkman_id/summary?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Monthly summary report generated",
  "data": {
    "month": "February",
    "year": 2024,
    "summary": {
      "totalCustomers": 45,
      "totalRecords": 450,
      "totalMilkQuantity": 1125,
      "totalRevenue": 67500,
      "averagePerCustomer": 1500,
      "milkTypeDistribution": {
        "cow": 675,
        "buffalo": 450
      },
      "shiftDistribution": {
        "morning": 300,
        "evening": 150
      }
    }
  }
}
```

---

### 2. Get Customer Report

```http
GET /api/reports/:milkman_id/customers/:customer_id?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Customer report generated",
  "data": {
    "customerId": 2,
    "customerName": "Akshay Singh",
    "month": "February",
    "year": 2024,
    "records": [
      {
        "date": "2024-02-01",
        "quantity": 2.5,
        "milkType": "cow",
        "shift": "morning",
        "rate": 60,
        "amount": 150
      }
    ],
    "summary": {
      "totalQuantity": 50,
      "totalAmount": 3000,
      "averageQuantity": 2.5,
      "recordCount": 20,
      "paymentStatus": "partial"
    }
  }
}
```

---

### 3. Get All Customer Reports

```http
GET /api/reports/:milkman_id/all-customers?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "All customer reports generated",
  "data": {
    "month": "February",
    "year": 2024,
    "reports": [
      {
        "customerId": 2,
        "customerName": "Akshay Singh",
        "totalQuantity": 50,
        "totalAmount": 3000,
        "paidAmount": 2000,
        "paymentStatus": "partial"
      }
    ],
    "summary": {
      "customerCount": 45,
      "totalQuantity": 1125,
      "totalAmount": 67500,
      "totalPaid": 50000,
      "totalPending": 17500
    }
  }
}
```

---

### 4. Get Payment History Report

```http
GET /api/reports/:milkman_id/payment-history/:customer_id?limit=12
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Payment history report generated",
  "data": {
    "customerId": 2,
    "customerName": "Akshay Singh",
    "history": [
      {
        "month": "February",
        "year": 2024,
        "monthString": "Feb 2024",
        "totalAmount": 3000,
        "paidAmount": 2000,
        "pendingAmount": 1000,
        "status": "partial",
        "lastPaymentDate": "2024-02-20T10:30:00Z"
      }
    ]
  }
}
```

---

### 5. Get Product Sales Report

```http
GET /api/reports/:milkman_id/product-sales?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Product sales report generated",
  "data": {
    "month": "February",
    "year": 2024,
    "sales": [
      {
        "productId": 1,
        "productName": "Ghee",
        "productType": "ghee",
        "totalOrders": 5,
        "totalQuantity": 10,
        "totalRevenue": 5000,
        "averagePrice": 500
      }
    ],
    "summary": {
      "totalOrders": 15,
      "totalQuantity": 25,
      "totalRevenue": 8500
    }
  }
}
```

---

### 6. Get Available Reports

```http
GET /api/reports/:milkman_id/available?month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK):
```json
{
  "success": true,
  "message": "Available reports fetched",
  "data": {
    "month": "February",
    "year": 2024,
    "availableReports": [
      "monthly_summary",
      "all_customer_reports",
      "product_sales",
      "payment_summary"
    ]
  }
}
```

---

### 7. Export PDF

```http
GET /api/reports/:milkman_id/export-pdf?reportType=monthly_summary&month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK - Binary PDF):
```
Content-Type: application/pdf
Content-Disposition: attachment; filename="Report_Feb_2024.pdf"

[PDF Binary Content]
```

---

### 8. Export CSV

```http
GET /api/reports/:milkman_id/export-csv?reportType=all_customer_reports&month=2&year=2024
Authorization: Bearer <token>
```

**Response** (200 OK - CSV):
```
Content-Type: text/csv
Content-Disposition: attachment; filename="Report_Feb_2024.csv"

Customer Name,Total Quantity,Total Amount,Paid Amount,Status
Akshay Singh,50,3000,2000,partial
...
```

---

## Error Responses

### Standard Error Format

```json
{
  "success": false,
  "message": "Error description",
  "data": null
}
```

### Common Errors

| Code | Message | Cause |
|------|---------|-------|
| 400 | Invalid input | Validation failed |
| 400 | Missing required field | Field not provided |
| 401 | Unauthorized | Token missing/invalid |
| 403 | Access denied | Authorization failed |
| 404 | Not found | Resource doesn't exist |
| 409 | Conflict | Duplicate entry/constraint violation |
| 500 | Internal server error | Server error |

### Example Error Response

```json
{
  "success": false,
  "message": "Customer not found",
  "data": {
    "customerId": 999,
    "milkmanId": 1
  }
}
```

---

## Status Codes

| Code | Meaning | Usage |
|------|---------|-------|
| 200 | OK | Successful GET/PUT/DELETE |
| 201 | Created | Successful POST |
| 400 | Bad Request | Invalid input |
| 401 | Unauthorized | Invalid/missing token |
| 403 | Forbidden | Permission denied |
| 404 | Not Found | Resource doesn't exist |
| 409 | Conflict | Duplicate/constraint violation |
| 500 | Server Error | Internal error |

---

## Authentication Details

### JWT Token

**Header**: `Authorization: Bearer <token>`

**Token Structure**:
```
Header.Payload.Signature
```

**Payload Contains**:
```json
{
  "id": 1,
  "email": "user@example.com",
  "role": "milkman",
  "iat": 1708776600,
  "exp": 1709381400
}
```

**Expiry**: 7 days

### Refresh Token

- Automatic 401 redirect to `/auth/login` on token expiry
- Frontend should clear localStorage and trigger re-authentication

---

## Rate Limiting

Currently **not implemented**. Future enhancement:
- 100 requests per minute per IP
- 10 requests per minute for file exports

---

## Next Steps

1. Test API using tools: Postman, Insomnia, or cURL
2. Integrate with frontend (Step 11+)
3. Monitor performance and add caching as needed
4. Implement rate limiting for production
5. Add more detailed logging and analytics

**API Status**: ✅ All 45 endpoints complete and ready for integration

---

**For Support**: Refer to backend repository or API documentation

