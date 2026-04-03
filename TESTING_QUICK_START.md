# GauAmrut Testing - Quick Start Guide

## 30-Second Setup

### 1️⃣ Terminal 1 - Start Backend Server

```bash
cd backend
npm install  # if needed
npm start
```

**Expected output:**
```
Database connection successful
Server running on port 5000
```

### 2️⃣ Terminal 2 - Run Tests

```bash
cd backend
npm test
```

**Expected output:**
```
PASS  __tests__/api.test.js
...
Tests: 60 passed, 60 total
Time: 42.850s
```

## Common Commands

```bash
# Run tests (verbose output)
npm test

# Watch mode (re-run as code changes)
npm test:watch

# Coverage report
npm test:coverage

# Run single test
npm test -- --testNamePattern="Should register a milkman"
```

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `ECONNREFUSED 5000` | Start backend: `npm start` |
| `MySQL Error` | Is MySQL running? Check port 3306 |
| `Test timeout` | Server might be slow, wait 5 seconds |
| `Database error` | Run: `mysql -u root -p < database/schema.sql` |

## What Gets Tested

✓ User registration & login for all 3 roles  
✓ Milkman profile and dashboard  
✓ Customer management (add, update, deactivate)  
✓ Milk record CRUD operations  
✓ Monthly summaries and analytics  
✓ Authorization & multi-tenant isolation  
✓ Error handling and validation  

## Next Step

After tests pass → **Step 7: Payments & Products API**

---

**Need detailed docs?** → See `AUTOMATED_TESTING_GUIDE.md`
