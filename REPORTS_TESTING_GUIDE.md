# GauAmrut Reports & PDF Generation - Testing Guide

## Step 9: Complete Testing Documentation

Date: February 24, 2026  
Version: 1.0  
Status: Ready for Testing

---

## Table of Contents

1. [Overview](#overview)
2. [Endpoint Summary](#endpoint-summary)
3. [Request/Response Examples](#requestresponse-examples)
4. [Workflow Examples](#workflow-examples)
5. [Error Handling](#error-handling)
6. [Testing Checklist](#testing-checklist)

---

## Overview

The Reports & PDF Generation API provides comprehensive report generation capabilities for milkmen. It includes:

- **Monthly Summary Reports**: Aggregate data for all customers
- **Customer Monthly Reports**: Detailed itemized reports per customer
- **Payment History Reports**: Payment tracking over multiple months
- **Product Sales Reports**: Sales analytics by product type
- **PDF Export**: Export reports in PDF format
- **CSV Export**: Export data in CSV format

### Key Features

✅ Business name included in report headers  
✅ Automatic calculation of totals from milk records  
✅ Payment status tracking  
✅ Itemized milk records with dates, shifts, quantities, and amounts  
✅ Sales analytics and revenue tracking  
✅ Multi-month payment history  
✅ Available reports listing for specific periods  

---

## Endpoint Summary

| # | Method | Endpoint | Description |
|---|--------|----------|-------------|
| 1 | GET | `/api/reports/milkmen/:milkman_id/summary` | Monthly summary report |
| 2 | GET | `/api/reports/milkmen/:milkman_id/customers/:customer_id` | Customer monthly report |
| 3 | GET | `/api/reports/milkmen/:milkman_id/all-customers` | Reports for all customers |
| 4 | GET | `/api/reports/milkmen/:milkman_id/payment-history/:customer_id` | Customer payment history |
| 5 | GET | `/api/reports/milkmen/:milkman_id/product-sales` | Product sales analytics |
| 6 | GET | `/api/reports/milkmen/:milkman_id/available` | Available reports list |
| 7 | GET | `/api/reports/milkmen/:milkman_id/export-pdf` | Export report as PDF |
| 8 | GET | `/api/reports/milkmen/:milkman_id/export-csv` | Export data as CSV |

**Total Endpoints**: 8

---

## Request/Response Examples

### 1. Get Monthly Summary Report

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/summary`

**Query Parameters**:
- `month` (optional): Month number (1-12), defaults to current month
- `year` (optional): Year, defaults to current year

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/summary?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200): 
```json
{
  "success": true,
  "message": "Report generated successfully",
  "data": {
    "header": {
      "businessName": "Jay Dwarkadhish",
      "reportTitle": "Monthly Summary Report - February 2024",
      "generatedDate": "24/02/2024"
    },
    "milkman": {
      "id": 1,
      "businessName": "Jay Dwarkadhish",
      "code": "MM123456"
    },
    "milkStatistics": {
      "totalQuantity": "450.50",
      "totalAmount": "11263.75",
      "totalRecords": 28
    },
    "paymentStatistics": {
      "totalCollected": "9000.00",
      "paidCustomers": 3,
      "partialCustomers": 2,
      "pendingCustomers": 2,
      "totalCustomers": 7
    },
    "productStatistics": {
      "totalOrders": 12,
      "totalRevenue": "2400.00"
    },
    "financialSummary": {
      "milkDue": "11263.75",
      "paymentCollected": "9000.00",
      "percentageCollected": "79.88",
      "outstanding": "2263.75"
    },
    "metadata": {
      "milkmanId": 1,
      "month": 2,
      "year": 2024,
      "reportGeneratedAt": "2024-02-24T15:30:45.123Z"
    }
  }
}
```

**Error Response** (500):
```json
{
  "success": false,
  "message": "Milkman not found"
}
```

---

### 2. Get Customer Monthly Report

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/customers/:customer_id`

**Query Parameters**:
- `month` (optional): Month number (1-12)
- `year` (optional): Year

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/customers/5/summary?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Report generated successfully",
  "data": {
    "header": {
      "businessName": "Jay Dwarkadhish",
      "reportTitle": "Monthly Report - February 2024",
      "generatedDate": "24/02/2024",
      "generatedTime": "15:30:45"
    },
    "customer": {
      "id": 5,
      "name": "Rajesh Patel",
      "phone": "9876543210",
      "address": "123 Main Street, Ahmedabad",
      "joinDate": "01/01/2024"
    },
    "itemized": {
      "totalRecords": 14,
      "records": [
        {
          "date": "01/02/2024",
          "shift": "morning",
          "milkType": "cow",
          "quantity": "2.00",
          "rate": "50.00",
          "amount": "100.00"
        },
        {
          "date": "01/02/2024",
          "shift": "evening",
          "milkType": "buffalo",
          "quantity": "1.50",
          "rate": "60.00",
          "amount": "90.00"
        },
        {
          "date": "02/02/2024",
          "shift": "morning",
          "milkType": "cow",
          "quantity": "2.00",
          "rate": "50.00",
          "amount": "100.00"
        }
      ],
      "summary": {
        "totalQuantity": "48.50",
        "totalAmount": "1950.00"
      }
    },
    "payment": {
      "totalDue": "1950.00",
      "totalPaid": "1500.00",
      "amountPending": "450.00",
      "paymentStatus": "PARTIAL",
      "paymentHistory": [
        {
          "date": "10/02/2024",
          "amount": "1000.00",
          "method": "Cash",
          "status": "paid"
        },
        {
          "date": "20/02/2024",
          "amount": "500.00",
          "method": "Online",
          "status": "paid"
        }
      ]
    },
    "metadata": {
      "milkmanId": 1,
      "customerId": 5,
      "month": 2,
      "year": 2024,
      "reportGeneratedAt": "2024-02-24T15:30:45.123Z"
    }
  }
}
```

**Error Response** (404):
```json
{
  "success": false,
  "message": "Customer not found"
}
```

**Error Response** (403):
```json
{
  "success": false,
  "message": "Unauthorized access"
}
```

---

### 3. Get All Customer Reports

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/all-customers`

**Query Parameters**:
- `month` (optional): Month number (1-12)
- `year` (optional): Year

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/all-customers?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Reports generated successfully (7 customers)",
  "data": {
    "totalCustomers": 7,
    "reports": [
      {
        "header": {
          "businessName": "Jay Dwarkadhish",
          "reportTitle": "Monthly Report - February 2024",
          "generatedDate": "24/02/2024",
          "generatedTime": "15:30:45"
        },
        "customer": {
          "id": 5,
          "name": "Rajesh Patel",
          "phone": "9876543210",
          "address": "123 Main Street, Ahmedabad"
        },
        "itemized": {
          "totalRecords": 14,
          "records": [],
          "summary": {
            "totalQuantity": "48.50",
            "totalAmount": "1950.00"
          }
        },
        "payment": {
          "totalDue": "1950.00",
          "totalPaid": "1500.00",
          "amountPending": "450.00",
          "paymentStatus": "PARTIAL"
        }
      },
      {
        "header": {},
        "customer": {},
        "itemized": {},
        "payment": {}
      }
    ]
  }
}
```

---

### 4. Get Payment History Report

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/payment-history/:customer_id`

**Query Parameters**:
- `limit` (optional): Number of months to include, defaults to 12

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/payment-history/5?limit=12' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Report generated successfully",
  "data": {
    "header": {
      "businessName": "Jay Dwarkadhish",
      "reportTitle": "Payment History Report",
      "generatedDate": "24/02/2024"
    },
    "customer": {
      "id": 5,
      "name": "Rajesh Patel",
      "phone": "9876543210"
    },
    "paymentHistory": [
      {
        "month": 2,
        "year": 2024,
        "dueAmount": "1950.00",
        "paidAmount": "1500.00",
        "status": "partial",
        "method": "Cash",
        "recordedDate": "24/02/2024"
      },
      {
        "month": 1,
        "year": 2024,
        "dueAmount": "1800.00",
        "paidAmount": "1800.00",
        "status": "paid",
        "method": "Online",
        "recordedDate": "31/01/2024"
      }
    ],
    "totalRecords": 12
  }
}
```

---

### 5. Get Product Sales Report

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/product-sales`

**Query Parameters**:
- `month` (optional): Month number (1-12)
- `year` (optional): Year

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/product-sales?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Report generated successfully",
  "data": {
    "header": {
      "businessName": "Jay Dwarkadhish",
      "reportTitle": "Product Sales Report - February 2024",
      "generatedDate": "24/02/2024"
    },
    "salesData": [
      {
        "type": "ghee",
        "totalOrders": 5,
        "totalQuantity": 12,
        "totalRevenue": 1800,
        "delivered": 4,
        "pending": 1,
        "cancelled": 0
      },
      {
        "type": "dahi",
        "totalOrders": 4,
        "totalQuantity": 8,
        "totalRevenue": 400,
        "delivered": 4,
        "pending": 0,
        "cancelled": 0
      },
      {
        "type": "butter",
        "totalOrders": 3,
        "totalQuantity": 6,
        "totalRevenue": 200,
        "delivered": 2,
        "pending": 1,
        "cancelled": 0
      }
    ],
    "totalOrderCount": 12,
    "totalRevenue": "2400.00",
    "averageOrderValue": "200.00"
  }
}
```

---

### 6. Get Available Reports

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/available`

**Query Parameters**:
- `month` (optional): Month number (1-12)
- `year` (optional): Year

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/available?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Available reports fetched successfully",
  "data": {
    "month": 2,
    "year": 2024,
    "monthName": "February 2024",
    "available": [
      {
        "name": "monthly_summary",
        "title": "Monthly Summary Report",
        "description": "Aggregate summary of all customers, milk records, and payments",
        "isAvailable": true
      },
      {
        "name": "customer_reports",
        "title": "Individual Customer Reports",
        "description": "Detailed reports for each customer with itemized records",
        "isAvailable": true
      },
      {
        "name": "payment_history",
        "title": "Payment History Report",
        "description": "Payment tracking and collection analytics",
        "isAvailable": true
      },
      {
        "name": "product_sales",
        "title": "Product Sales Report",
        "description": "Sales analytics for all milk products",
        "isAvailable": true
      },
      {
        "name": "summary_and_billing",
        "title": "Summary & Billing Report",
        "description": "Combined summary with all customer bills",
        "isAvailable": true
      }
    ]
  }
}
```

---

### 7. Export Report as PDF

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/export-pdf`

**Query Parameters**:
- `report_type` (required): Type of report (monthly_summary, customer_monthly, payment_history, product_sales)
- `month` (optional): Month number (1-12)
- `year` (optional): Year
- `customer_id` (optional): Required for customer_monthly and payment_history

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/export-pdf?report_type=customer_monthly&month=2&year=2024&customer_id=5' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/json'
```

**Success Response** (200):
```json
{
  "success": true,
  "message": "Report exported successfully",
  "data": {
    "reportType": "customer_monthly",
    "content": {
      "header": {
        "businessName": "Jay Dwarkadhish",
        "reportTitle": "Monthly Report - February 2024",
        "generatedDate": "24/02/2024",
        "generatedTime": "15:30:45"
      },
      "customer": {
        "id": 5,
        "name": "Rajesh Patel",
        "phone": "9876543210",
        "address": "123 Main Street, Ahmedabad",
        "joinDate": "01/01/2024"
      },
      "itemized": {},
      "payment": {},
      "metadata": {},
      "exportFormat": "pdf",
      "pageSize": "A4",
      "orientation": "portrait",
      "formattedDate": "2024-02-24T15:30:45.123Z"
    },
    "exportFormat": "pdf",
    "note": "PDF generation requires pdfkit or similar library integration"
  }
}
```

---

### 8. Export Report as CSV

**Endpoint**: `GET /api/reports/milkmen/:milkman_id/export-csv`

**Query Parameters**:
- `report_type` (required): Type of report (customer_monthly, product_sales)
- `month` (optional): Month number (1-12)
- `year` (optional): Year
- `customer_id` (optional): Required for customer_monthly

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/export-csv?report_type=customer_monthly&month=2&year=2024&customer_id=5' \
  -H 'Authorization: Bearer <jwt_token>' \
  -H 'Content-Type: application/csv'
```

**Success Response** (200 - CSV Content):
```
Date,Shift,Milk Type,Quantity,Rate,Amount
01/02/2024,morning,cow,2.00,50.00,100.00
01/02/2024,evening,buffalo,1.50,60.00,90.00
02/02/2024,morning,cow,2.00,50.00,100.00
03/02/2024,evening,buffalo,1.50,60.00,90.00

Total Quantity,48.50
Total Amount,1950.00
Amount Paid,1500.00
Amount Pending,450.00
```

---

## Workflow Examples

### Workflow 1: Generate Complete Monthly Report with Billing Info

**Scenario**: A milkman wants to generate detailed billing reports for all customers at month-end.

**Steps**:

1. **Get Available Reports** to check what's available
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/available?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

2. **Generate Monthly Summary**
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/summary?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

3. **Generate All Customer Reports**
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/all-customers?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

4. **Export Customer Report as PDF** (for printing/sending)
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/export-pdf?report_type=customer_monthly&month=2&year=2024&customer_id=5' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Expected Results**:
- Summary shows total outstanding of ₹2,263.75 across 7 customers
- Individual customer reports show itemized milk records
- PDF export ready for printing or email distribution

---

### Workflow 2: Track Payment Status and Generate History

**Scenario**: A milkman wants to track payment collection for a specific customer.

**Steps**:

1. **Get Payment History** for customer
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/payment-history/5?limit=12' \
  -H 'Authorization: Bearer <jwt_token>'
```

2. **Get Current Monthly Report** to see pending amount
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/customers/5?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Expected Results**:
- 12-month payment history showing payment status trends
- Current month shows ₹450 pending from Rajesh Patel
- Payment methods tracked (cash, online)

---

### Workflow 3: Sales Analytics Report

**Scenario**: A milkman wants to analyze product sales performance.

**Steps**:

1. **Get Product Sales Report**
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/product-sales?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

2. **Export Sales Data as CSV** for reporting
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/export-csv?report_type=product_sales&month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Expected Results**:
- Ghee: 5 orders, 12 units, ₹1,800 revenue
- Dahi: 4 orders, 8 units, ₹400 revenue
- Butter: 3 orders, 6 units, ₹200 revenue
- CSV data ready for Excel analysis

---

## Error Handling

### 1. Unauthorized Access (Month Year Validation)

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/summary?month=13&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Response** (400):
```json
{
  "success": false,
  "message": "Invalid month. Please provide month between 1-12"
}
```

---

### 2. Permission Denied

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/2/summary?month=2&year=2024' \
  -H 'Authorization: Bearer <token_for_milkman_1>'
```

**Response** (403):
```json
{
  "success": false,
  "message": "Unauthorized access"
}
```

---

### 3. Customer Not Found

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/customers/999?month=2&year=2024' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Response** (404):
```json
{
  "success": false,
  "message": "Customer not found"
}
```

---

### 4. Missing Required Parameter

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/export-pdf' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Response** (400):
```json
{
  "success": false,
  "message": "report_type parameter is required"
}
```

---

### 5. Invalid Report Type

**Request**:
```bash
curl -X GET \
  'http://localhost:5000/api/reports/milkmen/1/export-pdf?report_type=invalid' \
  -H 'Authorization: Bearer <jwt_token>'
```

**Response** (400):
```json
{
  "success": false,
  "message": "Invalid report_type. Supported types: monthly_summary, customer_monthly, payment_history, product_sales"
}
```

---

## Testing Checklist

### Authentication & Authorization ✓

- [ ] Reports accessible only with valid JWT token
- [ ] Token expiry (7 days) enforced
- [ ] Unauthorized access returns 403 for other milkmen's reports
- [ ] Admin bypass not yet implemented (future enhancement)

### Monthly Summary Report ✓

- [ ] Report generated for current month when no parameters provided
- [ ] Report generated for specified month/year
- [ ] Business name included in header
- [ ] All 7 summary sections present:
  - Header with business name
  - Milkman info
  - Milk statistics (quantity, amount, record count)
  - Payment statistics (collected, paid/partial/pending counts)
  - Product statistics (orders, revenue)
  - Financial summary (due, collected, percentage, outstanding)
  - Metadata

### Customer Monthly Report ✓

- [ ] Report generated for specified customer
- [ ] Verification that customer belongs to this milkman
- [ ] All itemized milk records included
- [ ] Dates formatted correctly
- [ ] Total quantity and amount calculated correctly
- [ ] Payment status determined correctly (PAID/PARTIAL/PENDING)
- [ ] Payment history shows all payments in month
- [ ] All sections present (header, customer, itemized, payment, metadata)

### All Customer Reports ✓

- [ ] Reports generated for all active customers
- [ ] Response includes total customer count
- [ ] Each report follows customer monthly report structure
- [ ] Only active customers included (is_active = true)

### Payment History Report ✓

- [ ] Last 12 months of payments returned by default
- [ ] Limit parameter respected (e.g., limit=6 returns 6 months)
- [ ] Payments sorted by month/year descending
- [ ] All payment fields included:
  - Month, year
  - Due amount, paid amount
  - Payment status
  - Payment method
  - Recorded date

### Product Sales Report ✓

- [ ] All product orders in month included
- [ ] Sales data aggregated by product type
- [ ] Each product shows:
  - Type (ghee, dahi, butter, etc.)
  - Total orders count
  - Total quantity
  - Total revenue
  - Status breakdown (delivered, pending, cancelled)
- [ ] Overall metrics calculated:
  - Total order count
  - Total revenue across all products
  - Average order value

### Available Reports ✓

- [ ] Month and year formatted correctly
- [ ] monthName shows human-readable format (e.g., "February 2024")
- [ ] isAvailable reflects actual data presence
- [ ] All 5 report types listed
- [ ] Descriptions accurate

### PDF Export ✓

- [ ] All report types supported (monthly_summary, customer_monthly, payment_history, product_sales)
- [ ] Response indicates PDF-ready data
- [ ] Note about pdfkit library requirement included
- [ ] Missing customer_id validation for required types
- [ ] Month/year validation working

### CSV Export ✓

- [ ] customer_monthly and product_sales formats supported
- [ ] CSV headers correct
- [ ] Data properly comma-separated
- [ ] No quotes needed (unless data contains commas)
- [ ] File header set (Content-Type: text/csv)
- [ ] Download filename accurate (report_type_month_year.csv)

### Error Handling ✓

- [ ] Invalid month (< 1 or > 12) returns 400
- [ ] Invalid year returns data (no validation on year)
- [ ] Missing authorization header returns 401
- [ ] Invalid token returns 401
- [ ] Other milkman's ID returns 403
- [ ] Non-existent customer returns 404
- [ ] All errors have descriptive messages
- [ ] No sensitive data in error messages

### Data Integrity ✓

- [ ] Created records only included in reports
- [ ] Soft-deleted records not included
- [ ] Date ranges accurate (1st to last day of month)
- [ ] Calculations verified:
  - Amount = Quantity × Rate
  - Total Amount = Sum of all amounts
  - Outstanding = Total Due - Total Paid
  - Percentage Collected = (Paid / Due) × 100
- [ ] All timezones handled correctly

### Performance ✓

- [ ] Monthly summary report generation < 5 seconds
- [ ] All customer reports generation < 10 seconds (7+ customers)
- [ ] CSV export < 2 seconds
- [ ] Proper database indexing on:
  - milk_records.milkman_id, record_date
  - payments.milkman_id, payment_month, payment_year
  - product_orders.milkman_id, created_at

### Edge Cases ✓

- [ ] Month with no records returns empty itemized array
- [ ] Customer with no payments returns empty paymentHistory
- [ ] Multiple orders on same date handled correctly
- [ ] Decimal quantities handled correctly (2.5 liters)
- [ ] Large numbers formatted properly (10,000+ amount)
- [ ] Special characters in customer names/addresses escaped

---

## Next Steps

1. **Integration Testing**: Test all endpoints together in workflows
2. **Load Testing**: Verify performance with 100+ customers
3. **PDF Library Integration**: Add pdfkit or similar for actual PDF generation
4. **Email Integration**: Add capability to email reports to customers
5. **Email Scheduling**: Scheduled monthly report generation and distribution
6. **Advanced Analytics**: Trend analysis, forecasting, comparisons

---

## Support & Documentation

For more information on report fields and data structures, refer to:
- Database Schema: `Backend/docs/DATABASE_SCHEMA.md`
- Business Logic: `Backend/src/services/reportService.js`
- API Contracts: `Backend/src/routes/reportRoutes.js`
