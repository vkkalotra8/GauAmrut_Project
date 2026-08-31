# Step 14 Quick Reference
**Admin Dashboard Cheat Sheet - GauAmrut Platform**

---

## 🚀 Quick Access

**Admin URL:** `http://localhost:5173/admin`  
**Admin provisioning:** Run `npm run admin:ensure` from `backend/` with temporary
`ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables. Never commit credentials.

---

## 📂 File Reference

```
frontend/src/
├── components/admin/
│   ├── AdminDashboardLayout.jsx    # Layout wrapper
│   └── AdminSidebar.jsx            # 8-item navigation
├── pages/
│   ├── AdminDashboard.jsx          # Router component
│   └── admin/
│       ├── AdminDashboardHome.jsx   # Overview page
│       ├── UsersPage.jsx            # User management
│       ├── PaymentsPage.jsx         # Payment tracking
│       ├── AnalyticsPage.jsx        # Reports & insights
│       ├── ProductsPage.jsx         # Inventory management
│       ├── DisputesPage.jsx         # Dispute moderation
│       ├── SettingsPage.jsx         # System configuration
│       └── ActivityLogPage.jsx      # Audit trail
```

**Total:** 11 files | 2,750+ lines | Purple theme

---

## 🗂️ Navigation Structure

| Page | URL | Purpose | Key Features |
|------|-----|---------|--------------|
| **Dashboard** | `/admin` | Overview | 6 metrics, charts, activities |
| **Users** | `/admin/users` | User management | Tabs, search, filters, modal |
| **Payments** | `/admin/payments` | Payment tracking | 4 summary cards, filters |
| **Analytics** | `/admin/analytics` | Reports | 4 report types, export |
| **Products** | `/admin/products` | Inventory | Stock alerts, filters |
| **Disputes** | `/admin/disputes` | Dispute moderation | Priority/status filters, modal |
| **Settings** | `/admin/settings` | Configuration | 6 tabs, form inputs |
| **Activity Log** | `/admin/activity-log` | Audit trail | Search, filters, export |

---

## 🎨 Color Scheme

| Element | Color Class | Purpose |
|---------|-------------|---------|
| **Sidebar** | `from-purple-900 to-indigo-800` | Gradient background |
| **Primary Button** | `bg-purple-600 hover:bg-purple-700` | Action buttons |
| **Active Nav** | `bg-purple-600` | Active navigation item |
| **Success Badge** | `bg-green-100 text-green-800` | Active status |
| **Warning Badge** | `bg-yellow-100 text-yellow-800` | Pending/low stock |
| **Danger Badge** | `bg-red-100 text-red-800` | Failed/high priority |
| **Info Badge** | `bg-blue-100 text-blue-800` | Module tags |

---

## 🔢 Mock Data Summary

### AdminDashboardHome
- **Users:** 450 (68 milkmen, 382 customers)
- **Transactions:** 3,450
- **Revenue:** ₹15.45 Lakhs
- **Disputes:** 12 pending
- **Platform Health:** 98.5%
- **New Registrations:** 23 (today)

### UsersPage (8 users)
1. Rajesh Kumar (milkman, active)
2. Priya Sharma (milkman, active)
3. Amit Singh (customer, active)
4. Nisha Gupta (milkman, inactive)
5. Deepak Patel (customer, active)
6. Ananya Das (customer, inactive)
7. Suresh Rao (milkman, active)
8. Mehta Family (customer, active)

### PaymentsPage (8 transactions)
- **TXN-001:** ₹5,000 (UPI, completed)
- **TXN-002:** ₹2,500 (Bank, pending)
- **TXN-003:** ₹7,500 (Card, completed)
- **TXN-004:** ₹3,000 (UPI, failed)
- **TXN-005:** ₹4,200 (Bank, completed)
- **TXN-006:** ₹1,500 (Card, refunded)
- **TXN-007:** ₹6,800 (UPI, completed)
- **TXN-008:** ₹3,500 (Bank, pending)

### ProductsPage (6 products)
1. **Fresh Milk:** ₹60/L | 250 stock | ✅ In Stock
2. **Paneer:** ₹350/kg | 45 stock | ✅ In Stock
3. **Ghee:** ₹600/500g | 18 stock | ⚠️ Low Stock
4. **Curd:** ₹50/kg | 120 stock | ✅ In Stock
5. **Butter:** ₹250/kg | 5 stock | ⚠️ Low Stock
6. **Yogurt:** ₹40/cup | 0 stock | ❌ Out of Stock

### DisputesPage (5 disputes)
- **DIS-001:** Quality Issue (high priority, open) ₹500 refund
- **DIS-002:** Short Delivery (medium, in review) ₹0
- **DIS-003:** Payment Error (high, open) ₹1,000 refund
- **DIS-004:** Delivery Delay (low, in review) ₹100 refund
- **DIS-005:** Quality Issue (medium, resolved) ₹300 refund

---

## 🛠️ Common Code Patterns

### State Management
```javascript
// Standard state pattern (used across all pages)
const [data, setData] = useState(mockData);
const [currentPage, setCurrentPage] = useState(1);
const [filters, setFilters] = useState({ status: 'all' });
const [selectedItem, setSelectedItem] = useState(null);
const [showModal, setShowModal] = useState(false);
```

### Filtering
```javascript
// Filter logic with page reset
const filteredData = data.filter(item => {
  const matchesStatus = filter.status === 'all' || item.status === filter.status;
  return matchesStatus;
});

// Filter change handler
onChange={(e) => {
  setFilter(e.target.value);
  setCurrentPage(1); // Always reset to page 1
}}
```

### Pagination
```javascript
// Pagination calculation
const itemsPerPage = 10; // or 12, 15 depending on page
const totalPages = Math.ceil(filteredData.length / itemsPerPage);
const startIndex = (currentPage - 1) * itemsPerPage;
const paginatedData = filteredData.slice(startIndex, startIndex + itemsPerPage);

// Pagination controls
<button onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}>
  Previous
</button>
<button onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}>
  Next
</button>
```

### Modals
```javascript
// Modal state and handlers
const [showModal, setShowModal] = useState(false);
const [selectedItem, setSelectedItem] = useState(null);

// Open modal
onClick={() => {
  setSelectedItem(item);
  setShowModal(true);
}}

// Close modal
onClick={() => setShowModal(false)}

// Modal JSX
{showModal && selectedItem && (
  <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
    <div className="bg-white rounded-lg max-w-2xl w-full">
      {/* Modal content */}
    </div>
  </div>
)}
```

### Status Badges
```javascript
// Color coding function
const getStatusColor = (status) => {
  const colors = {
    active: 'bg-green-100 text-green-800 border-green-300',
    inactive: 'bg-gray-100 text-gray-800 border-gray-300',
    pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    failed: 'bg-red-100 text-red-800 border-red-300'
  };
  return colors[status] || 'bg-gray-100 text-gray-800 border-gray-300';
};

// Badge JSX
<span className={`px-2 py-1 rounded text-xs font-medium border ${getStatusColor(item.status)}`}>
  {item.status}
</span>
```

---

## 📊 API Integration Checklist

### Users Page
- [ ] `GET /api/admin/users?page=1&limit=10&status=active`
- [ ] `GET /api/admin/users/:id`
- [ ] `PUT /api/admin/users/:id`
- [ ] `POST /api/admin/users/:id/block`
- [ ] `POST /api/admin/users/:id/unblock`

### Payments Page
- [ ] `GET /api/admin/payments?page=1&limit=10&status=completed`
- [ ] `GET /api/admin/payments/summary`
- [ ] `POST /api/admin/payments/:id/refund`

### Analytics Page
- [ ] `GET /api/admin/analytics/user-growth?months=6`
- [ ] `GET /api/admin/analytics/revenue?months=6`
- [ ] `GET /api/admin/analytics/disputes?months=6`
- [ ] `GET /api/admin/analytics/products`
- [ ] `POST /api/admin/analytics/export`

### Products Page
- [ ] `GET /api/admin/products?page=1&limit=12&category=dairy`
- [ ] `PUT /api/admin/products/:id`
- [ ] `GET /api/admin/products/low-stock`

### Disputes Page
- [ ] `GET /api/admin/disputes?page=1&limit=10&status=open`
- [ ] `GET /api/admin/disputes/:id`
- [ ] `PUT /api/admin/disputes/:id/status`
- [ ] `POST /api/admin/disputes/:id/refund`
- [ ] `POST /api/admin/disputes/:id/assign`

### Settings Page
- [ ] `GET /api/admin/settings`
- [ ] `PUT /api/admin/settings/general`
- [ ] `PUT /api/admin/settings/email`
- [ ] `PUT /api/admin/settings/payment`
- [ ] `PUT /api/admin/settings/notifications`
- [ ] `PUT /api/admin/settings/security`
- [ ] `PUT /api/admin/settings/backup`
- [ ] `POST /api/admin/settings/backup/run`

### Activity Log Page
- [ ] `GET /api/admin/activity-logs?page=1&limit=15&module=Auth`
- [ ] `POST /api/admin/activity-logs/export`

### Dashboard Home
- [ ] `GET /api/admin/dashboard/metrics`
- [ ] `GET /api/admin/dashboard/weekly-overview`
- [ ] `GET /api/admin/dashboard/top-performers?limit=5`
- [ ] `GET /api/admin/dashboard/recent-activities?limit=5`
- [ ] `GET /api/admin/dashboard/system-health`

---

## 🔍 Testing Quick Checks

### Desktop (≥1024px)
- [ ] Sidebar always visible on left
- [ ] All 8 navigation items displayed
- [ ] Tables display full width
- [ ] Metric cards in grid (2-4 columns)

### Tablet (768-1023px)
- [ ] Sidebar toggles via hamburger button
- [ ] Tables have horizontal scroll
- [ ] Metric cards in 2 columns

### Mobile (<768px)
- [ ] Sidebar becomes overlay with close button
- [ ] All metric cards stack (1 column)
- [ ] Tables scroll horizontally
- [ ] Buttons stack vertically

### Functionality
- [ ] Pagination: Previous/Next buttons navigate correctly
- [ ] Filters: Update table content on change
- [ ] Search: Filters items by text input
- [ ] Modals: Open on button click, close on X or overlay
- [ ] Tabs: Switch content (Settings, Users, Analytics)
- [ ] Forms: Inputs editable, checkboxes toggle
- [ ] Logout: Dispatches logout, navigates to login

---

## 🐛 Common Issues & Fixes

### Issue: Sidebar not showing on mobile
**Fix:** Check `<aside className="... lg:flex">` - mobile sidebar is separate div with `md:hidden`

### Issue: Pagination not working
**Fix:** Ensure `setCurrentPage(1)` on filter change, check `totalPages` calculation

### Issue: Modal not closing
**Fix:** Verify `setShowModal(false)` on close button and overlay click

### Issue: Filters not updating table
**Fix:** Check filter logic matches data structure, ensure `currentPage` reset to 1

### Issue: Active navigation not highlighting
**Fix:** Use `NavLink` from react-router-dom, check `className={({ isActive }) => ...}`

### Issue: Status badges wrong color
**Fix:** Verify `getStatusColor()` function has all status cases, check CSS classes

---

## 📈 Performance Tips

1. **Lazy Load Routes:** Use `React.lazy()` for page components
2. **Memoize Filters:** Use `useMemo()` for expensive filter operations
3. **Virtual Scrolling:** For tables with 100+ rows, use `react-window`
4. **Image Optimization:** Compress and lazy-load user avatars
5. **Debounce Search:** Add 300ms delay to search input

---

## 🎯 Next Steps (Step 15)

1. **Replace Mock Data:**
   - Import axios or fetch API
   - Create API service layer (`services/adminApi.js`)
   - Replace `useState(mockData)` with `useEffect(() => fetchData(), [])`
   - Add loading states: `const [loading, setLoading] = useState(false)`

2. **Add Error Handling:**
   - Try-catch blocks around API calls
   - Toast notifications for errors
   - Retry logic for failed requests

3. **Loading States:**
   - Skeleton screens while loading
   - Spinner overlays on buttons
   - Disable buttons during API calls

4. **Real-Time Updates:**
   - WebSocket connection for live metrics
   - Auto-refresh dashboard every 30 seconds
   - Notification toast for new activities

---

## 📞 Support & Resources

- **Full Documentation:** [STEP_14_COMPLETION_SUMMARY.md](STEP_14_COMPLETION_SUMMARY.md)
- **Planning Guide:** [STEP_14_IMPLEMENTATION_GUIDE.md](STEP_14_IMPLEMENTATION_GUIDE.md)
- **Backend API:** [BACKEND_API_COMPLETE_DOCUMENTATION.md](BACKEND_API_COMPLETE_DOCUMENTATION.md)
- **Project Status:** [PROJECT_STATUS.md](PROJECT_STATUS.md)

---

**Version:** 1.0  
**Last Updated:** January 2024  
**Status:** ✅ Complete

