# Step 13 Implementation Plan - Customer Dashboard

## Overview
Building a comprehensive Customer Dashboard with 8-10 major sections allowing customers to view their milk delivery history, manage payments, browse products, place orders, and raise disputes.

## Component Structure

### Layout Components (4)
```
CustomerDashboardLayout
├── CustomerSidebar (5 main sections vs 7 for milkman)
├── CustomerHeader (same as milkman)
└── Breadcrumbs (optional for sub-pages)
```

### Dashboard Home (2-3 components)
```
DashboardHome
├── WelcomeSection
├── StatsCards (Delivered, Balance, Orders, Disputes)
├── RecentDeliveries (last 5)
├── UpcomingPayments
└── QuickActions
```

### Records/Delivery History (3-4 components)
```
RecordsPage
├── RecordsTable (with pagination, search, filters)
├── RecordDetailModal (view single record details)
├── MonthlyBreakdown (chart showing trends)
└── DownloadInvoiceButton
```

### Payments & Balance (4-5 components)
```
PaymentsPage
├── BalanceDisplay (current outstanding)
├── PaymentMethodsList (how to pay)
├── PaymentHistoryTable (with pagination)
├── BalanceChart (trends over time)
└── RequestPaymentExtensionModal
```

### Products & Orders (6-7 components)
```
ProductsPage
├── ProductsGrid (with filters, search)
├── ProductDetailModal (view details, place order)
└── OrdersPage
   ├── OrdersTable (with pagination)
   ├── OrderStatusTracker
   ├── TrackOrderModal
   └── CancelOrderModal
```

### Disputes (3-4 components)
```
DisputesPage
├── DisputesTable (filed disputes with status)
├── CreateDisputeModal (form to raise new dispute)
├── DisputeDetailModal (view dispute details & conversation)
└── RaiseDisputeButton
```

### Profile & Settings (3-4 components)
```
ProfilePage
├── PersonalInfo (view/edit)
├── AddressBook (manage addresses)
├── PreferencesForm (delivery time, notifications)
└── ChangePasswordSection
```

## File Structure
```
frontend/src/
├── pages/
│   ├── customer/
│   │   ├── DashboardHome.jsx (250-300 lines)
│   │   ├── RecordsPage.jsx (250-300 lines)
│   │   ├── PaymentsPage.jsx (250-300 lines)
│   │   ├── ProductsPage.jsx (300-350 lines)
│   │   ├── OrdersPage.jsx (200-250 lines)
│   │   ├── DisputesPage.jsx (250-300 lines)
│   │   └── ProfilePage.jsx (200-250 lines)
│   └── CustomerDashboard.jsx (main router)
├── components/
│   └── customer/
│       ├── CustomerDashboardLayout.jsx (50 lines)
│       ├── CustomerSidebar.jsx (100 lines)
│       ├── RecordDetailModal.jsx (120 lines)
│       ├── ProductDetailModal.jsx (150 lines)
│       ├── PlaceOrderModal.jsx (150 lines)
│       ├── CreateDisputeModal.jsx (140 lines)
│       ├── DisputeDetailModal.jsx (140 lines)
│       ├── TrackOrderModal.jsx (120 lines)
│       ├── BalanceChart.jsx (80 lines)
│       └── OrderStatusTracker.jsx (100 lines)
```

## Implementation Order

### Phase 1: Layout & Navigation (Files 1-3)
1. CustomerDashboardLayout
2. CustomerSidebar (5 items: Dashboard, Deliveries, Payments, Products, Disputes, Profile)
3. CustomerHeader (reuse with slight modifications)

### Phase 2: Home & Core Pages (Files 4-6)
4. DashboardHome (overview page)
5. RecordsPage (delivery history)
6. PaymentsPage (balance & payment history)

### Phase 3: Products & Orders (Files 7-10)
7. ProductsPage (browse & order)
8. OrdersPage (track orders)
9. Related modals (ProductDetailModal, PlaceOrderModal, TrackOrderModal)

### Phase 4: Disputes & Profile (Files 11-13)
11. DisputesPage (raise & track disputes)
12. ProfilePage (manage settings)
13. DisputeDetailModal & CreateDisputeModal

### Phase 5: Integration (File 14)
14. Update App.jsx routing
15. Update DashboardLayout for conditional rendering

## Data Models

### Expected API Responses

**Customer Profile**
```javascript
{
  id, email, role: 'customer',
  customer: {
    id, milkman_id,
    full_name, phone_number,
    address, city, pincode,
    default_rate_per_liter,
    monthly_target_liters
  }
}
```

**Milk Records (Customer)**
```javascript
{
  id, customer_id, milkman_id,
  quantity, amount, quality,
  collection_date, notes,
  milkman: { id, full_name, business_name }
}
```

**Orders**
```javascript
{
  id, customer_id, milkman_id,
  product: { id, name, price, image },
  quantity, total_amount,
  status: 'pending|confirmed|shipped|delivered|cancelled',
  order_date, delivery_date,
  tracking_number
}
```

**Disputes**
```javascript
{
  id, customer_id, milkman_id,
  record_id, order_id,
  title, description, amount,
  status: 'open|in_review|resolved|closed',
  created_at, resolved_at
}
```

## Styling Notes
- Keep similar to Milkman dashboard (blue theme)
- Adjust colors: Use green for paid, red for unpaid balance
- Different emoji icons for customer sections
- Simplified sidebar (no milkman-specific features)

## Key Differences from Milkman Dashboard
| Feature | Milkman | Customer |
|---------|---------|----------|
| Can Edit | Customers, Records, Products | Only Profile |
| Can Create | All CRUD | Only Orders, Disputes |
| Reports | Full analytics | Basic history |
| Notifications | Daily updates | On new records/orders |
| Balance | Receivable | Payable |
| Main Focus | Business mgmt | History & Orders |

## Expected Challenges
1. Product ordering flow - need to handle cart or direct order
2. Dispute creation - need to link to records/orders
3. Order tracking - real-time status updates
4. Payment extension requests - new feature
5. Multiple addresses - customer may have different addresses

## Testing Strategy
1. Mock data for all entities
2. Test navigation between all sections
3. Verify search/filter functionality
4. Test form validations
5. Check pagination
6. Mobile responsiveness
7. Logout functionality

## API Endpoints to Connect
```
GET /api/customers/profile
GET /api/records?customer_id=X
GET /api/payments?customer_id=X
GET /api/products
POST /api/orders
GET /api/orders?customer_id=X
PUT /api/orders/:id/cancel
GET /api/disputes?customer_id=X
POST /api/disputes
GET /api/disputes/:id
```

## Success Criteria
- All 7+ pages load without errors
- Navigation works smoothly
- Forms submit without crashing (with mock data)
- Search and pagination function correctly
- Mobile responsive on all screen sizes
- User can logout and return to login
- Code is well-documented
- Ready for API integration

## Time Estimate
- Layout components: 30 mins
- Home page: 60 mins
- Records page: 60 mins
- Payments page: 60 mins
- Products & Orders: 90 mins
- Disputes page: 60 mins
- Profile page: 45 mins
- Routing & integration: 30 mins
- Testing & fixes: 60 mins
**Total: 6-7 hours**
