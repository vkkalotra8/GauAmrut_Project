# GauAmrut Frontend - Setup & Development Guide

**Version**: 1.0  
**Last Updated**: February 24, 2026  
**Status**: Ready for Development  

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Project Setup](#project-setup)
3. [Development Server](#development-server)
4. [Project Structure](#project-structure)
5. [State Management](#state-management)
6. [API Integration](#api-integration)
7. [Styling with Tailwind](#styling-with-tailwind)
8. [Creating Components](#creating-components)
9. [Common Tasks](#common-tasks)
10. [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required Software

- **Node.js**: v16.0.0 or higher
- **npm**: v8.0.0 or higher
- **Code Editor**: VS Code recommended
- **Browser**: Modern browser (Chrome, Firefox, Safari, Edge)

### Verify Installation

```bash
node --version        # Should be v16+
npm --version         # Should be v8+
```

---

## Project Setup

### 1. Initial Setup (One-Time)

```bash
# Navigate to Frontend directory
cd Frontend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env.local

# Update .env.local if backend is on different port
# VITE_API_URL=http://localhost:5000/api
```

### 2. Verify Setup

```bash
# Check if all dependencies are installed
npm list

# Lint check (should pass initially)
npm run lint
```

---

## Development Server

### Start Development Server

```bash
npm run dev
```

**Output**:
```
  VITE v5.0.8  ready in XXX ms

  ➜  Local:   http://localhost:3000/
  ➜  press h to show help
```

### Access Application

- **Frontend**: http://localhost:3000
- **API Proxy**: Requests to `/api/*` are proxied to `http://localhost:5000/api/*`

### Server Commands

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start dev server with HMR |
| `npm run build` | Create production build |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm run format` | Format code with Prettier |

---

## Project Structure

### Folder Organization

```
Frontend/
├── index.html                    # HTML entry point
├── src/
│   ├── main.jsx                 # App bootstrap
│   ├── App.jsx                  # Root component
│   ├── index.css                # Global styles
│   │
│   ├── components/              # Reusable components
│   │   ├── common/              # Shared components
│   │   ├── layouts/             # Layout components (Step 11+)
│   │   ├── forms/               # Form components (Step 11+)
│   │   └── ...
│   │
│   ├── pages/                   # Page components
│   │   ├── auth/                # Login, Register (Step 11)
│   │   ├── milkman/             # Milkman dashboard (Step 12)
│   │   ├── customer/            # Customer dashboard (Step 13)
│   │   ├── admin/               # Admin panel (Step 14)
│   │   └── ...
│   │
│   ├── redux/                   # State management
│   │   ├── store.js             # Redux store
│   │   ├── slices/              # Redux slices
│   │   │   ├── authSlice.js
│   │   │   └── uiSlice.js
│   │   └── ...
│   │
│   ├── services/                # API & external services
│   │   ├── api.js               # Axios instance & API calls
│   │   └── ...
│   │
│   ├── hooks/                   # Custom React hooks (Step 11+)
│   │   ├── useAuth.js
│   │   ├── useFetch.js
│   │   └── ...
│   │
│   ├── utils/                   # Utility functions
│   │   ├── helpers.js           # Helper functions
│   │   └── ...
│   │
│   ├── constants/               # Constants & enums
│   │   └── index.js
│   │
│   ├── styles/                  # Additional styles (Step 11+)
│   │   └── ...
│   │
│   └── providers/               # Context/Provider components
│       └── AppProvider.jsx
│
├── public/                       # Static assets
├── package.json                  # Dependencies
├── vite.config.js               # Build configuration
├── tailwind.config.js           # Tailwind config
├── postcss.config.js            # PostCSS config
├── .eslintrc.cjs                # Linting rules
├── .prettierrc                   # Formatting rules
├── .env.example                  # Environment template
└── .gitignore                    # Git ignore rules
```

---

## State Management

### Redux Store Structure

```javascript
// Access state in components
const { isAuthenticated, user, token, loading, error } = useSelector(
  (state) => state.auth
);

const { sidebarOpen, theme, notifications } = useSelector(
  (state) => state.ui
);
```

### Dispatching Actions

```javascript
import { useDispatch } from 'react-redux';
import { loginSuccess, logout } from '@/redux/slices/authSlice';

function MyComponent() {
  const dispatch = useDispatch();

  const handleLogin = (credentials) => {
    dispatch(loginSuccess({ user, token }));
  };

  const handleLogout = () => {
    dispatch(logout());
  };
}
```

### Auth State Flow

```
User inputs credentials
    ↓
Call authApi.login(credentials)
    ↓
On success: dispatch loginSuccess(user, token)
    ↓
Token stored in localStorage
    ↓
Redirect to dashboard
    ↓
On fail: dispatch loginFailure(error)
    ↓
Show error to user
```

---

## API Integration

### Making API Calls

#### 1. Using Redux + API

```javascript
import { useDispatch, useSelector } from 'react-redux';
import { authApi } from '@/services/api';
import { loginSuccess, loginFailure } from '@/redux/slices/authSlice';

function LoginComponent() {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);

  const handleLogin = async (email, password) => {
    try {
      dispatch(setLoading(true));
      const response = await authApi.login({ email, password });
      dispatch(loginSuccess(response));
    } catch (err) {
      dispatch(loginFailure(err.message));
    }
  };
}
```

#### 2. Direct API Call

```javascript
import { recordsApi } from '@/services/api';
import { useState } from 'react';

function AddRecordComponent() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleAddRecord = async (recordData) => {
    try {
      setLoading(true);
      const response = await recordsApi.addRecord(milkmanId, recordData);
      toast.success('Record added successfully');
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };
}
```

### API Response Format

All API calls return data in this format:

```javascript
{
  success: true,
  message: "Operation successful",
  data: {
    // Actual data returned
  }
}
```

### Error Handling

```javascript
try {
  const response = await paymentsApi.recordPayment(milkmanId, paymentData);
  // Handle success
} catch (error) {
  console.log(error.status);      // HTTP status
  console.log(error.message);     // Error message
  console.log(error.data);        // Full response
}
```

---

## Styling with Tailwind

### Using Tailwind Classes

```jsx
// Button example
<button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
  Click me
</button>

// Card example
<div className="bg-white rounded-lg shadow-md p-6">
  <h2 className="text-2xl font-bold mb-4">Title</h2>
  <p className="text-gray-600">Content</p>
</div>

// Grid example
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
  {items.map((item) => (
    <div key={item.id} className="card">
      {/* content */}
    </div>
  ))}
</div>
```

### Custom Component Classes (from index.css)

```jsx
// Use prebuilt custom classes
<button className="btn btn-primary">Login</button>
<button className="btn btn-success">Save</button>
<button className="btn btn-danger">Delete</button>

<input className="input-field" type="email" />

<div className="card">Card content</div>

<span className="badge badge-success">Active</span>
<span className="badge badge-danger">Inactive</span>

<table className="table">
  <thead>
    <tr>
      <th>Header</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>Cell</td>
    </tr>
  </tbody>
</table>
```

### Responsive Design

```jsx
// Mobile first - classes apply from smallest screen
<div className="text-sm sm:text-base md:text-lg lg:text-xl">
  Responsive text
</div>

<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
  Grid responsive
</div>

<button className="block sm:inline-block w-full sm:w-auto">
  Button
</button>
```

### Dark Mode (Future Enhancement)

```jsx
// Tailwind supports dark mode (to be configured)
<div className="bg-white dark:bg-gray-900 text-black dark:text-white">
  Content
</div>
```

---

## Creating Components

### Component Template

```jsx
// src/components/MyComponent.jsx
import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';

function MyComponent({ prop1, prop2 }) {
  // State
  const [localState, setLocalState] = useState('');

  // Redux
  const dispatch = useDispatch();
  const data = useSelector((state) => state.auth.user);

  // Handlers
  const handleClick = () => {
    // Handle click
  };

  return (
    <div className="card">
      <h2 className="text-2xl font-bold mb-4">My Component</h2>
      <p className="text-gray-600 mb-4">Description</p>
      <button className="btn btn-primary" onClick={handleClick}>
        Click
      </button>
    </div>
  );
}

export default MyComponent;
```

### Page Component Template

```jsx
// src/pages/auth/LoginPage.jsx
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { authApi } from '@/services/api';
import { loginSuccess, loginFailure } from '@/redux/slices/authSlice';

function LoginPage() {
  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await authApi.login({ email, password });
      dispatch(loginSuccess(response));
      // Redirect happens automatically via App.jsx
    } catch (err) {
      dispatch(loginFailure(err.message));
    }
  };

  return (
    <div className="flex-center min-h-screen bg-gray-100">
      <div className="card w-full max-w-md">
        <h1 className="text-3xl font-bold mb-6">Login</h1>

        {error && <div className="bg-red-100 text-red-800 p-3 rounded mb-4">{error}</div>}

        <form onSubmit={handleSubmit}>
          <input
            type="email"
            className="input-field mb-4"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            className="input-field mb-6"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit" className="btn btn-primary w-full" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;
```

---

## Common Tasks

### 1. Add a New Page

```bash
# Create page folder
mkdir src/pages/myfeature
touch src/pages/myfeature/MyPage.jsx

# Add route in App.jsx
<Route path="/myfeature/*" element={<MyPage />} />
```

### 2. Create a Custom Hook

```javascript
// src/hooks/useFetch.js
import { useState, useEffect } from 'react';

export function useFetch(apiCall) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const result = await apiCall();
        setData(result);
      } catch (err) {
        setError(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  return { data, loading, error };
}
```

### 3. Add Redux Slice

```javascript
// src/redux/slices/mySlice.js
import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  items: [],
  loading: false,
  error: null
};

const mySlice = createSlice({
  name: 'my',
  initialState,
  reducers: {
    setItems: (state, action) => {
      state.items = action.payload;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    }
  }
});

export const { setItems, setLoading, setError } = mySlice.actions;
export default mySlice.reducer;
```

Then add to store.js:

```javascript
import myReducer from './slices/mySlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    ui: uiReducer,
    my: myReducer // Add this
  }
});
```

### 4. Show Notifications

```javascript
import { toast } from '@/components/common/Toaster';

// Success notification
toast.success('Record saved successfully');

// Error notification
toast.error('Failed to save record');

// Loading notification
const toastId = toast.loading('Processing...');
// Later...
toast.success('Done!', { id: toastId });

// Custom notification
toast((t) => (
  <div>
    <h3>Confirm action</h3>
    <button onClick={() => toast.dismiss(t.id)}>Cancel</button>
  </div>
));
```

### 5. Format Data

```javascript
import {
  formatCurrency,
  formatDate,
  formatPercentage,
  truncateText,
  validateEmail
} from '@/utils/helpers';

// Format currency
formatCurrency(1500);           // ₹1,500.00

// Format date
formatDate('2024-02-24');       // 24/02/2024

// Format percentage
formatPercentage(75.5);         // 75.50%

// Truncate text
truncateText('Long text...', 10); // Long te...

// Validate email
validateEmail('user@example.com'); // true
```

---

## Troubleshooting

### Issue: Port 3000 Already in Use

```bash
# Kill process using port 3000
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux
lsof -i :3000
kill -9 <PID>

# Or change port in vite.config.js
```

### Issue: API Connection Failed

```javascript
// Check .env.local
VITE_API_URL=http://localhost:5000/api

// Verify backend is running
// Check browser console for CORS errors
// Ensure proxy in vite.config.js is correct
```

### Issue: Redux State Not Updating

```javascript
// Check DevTools Redux Extension
// Verify action is dispatched
// Check reducers in slice
// Ensure selectors are correct

// Debug in browser console
store.getState(); // View full state
```

### Issue: Tailwind Classes Not Applying

```javascript
// Check if content path in tailwind.config.js is correct
content: ['./src/**/*.{js,jsx}']

// Rebuild CSS
npm run dev

// Restart dev server
```

### Issue: Module Not Found

```javascript
// Check import paths
// Use relative paths
import MyComponent from '../../../components/MyComponent'; // ❌

// Or use alias (@/)
import MyComponent from '@/components/MyComponent'; // ✅

// Import statements must be correct
import { myFunction } from '@/utils/helpers'; // Named export
import MyClass from '@/utils/MyClass'; // Default export
```

### Issue: Token Expired - Redirect Loop

```javascript
// Verify token is being stored
localStorage.getItem('token')

// Check token expiry (7 days)
// Clear localStorage and login again
localStorage.clear()

// Verify 401 interceptor in api.js
```

---

## Performance Tips

### 1. Code Splitting

```javascript
// Lazy load routes
const MilkmanDashboard = React.lazy(() => import('@/pages/milkman/Dashboard'));

<Suspense fallback={<Loading />}>
  <MilkmanDashboard />
</Suspense>
```

### 2. Memoization

```javascript
import React from 'react';

// Memoize expensive components
export default React.memo(function MyComponent({ data }) {
  return <div>{data}</div>;
});

// Or use useMemo for expensive calculations
const memoizedValue = useMemo(() => computeExpensive(data), [data]);
```

### 3. Debounce Input

```javascript
import { debounce } from '@/utils/helpers';

const handleSearch = debounce((query) => {
  // API call
}, 300);

<input onChange={(e) => handleSearch(e.target.value)} />
```

### 4. Virtualize Long Lists

```javascript
// For large lists, use windowing
// Install: npm install react-window
import { FixedSizeList } from 'react-window';
```

---

## Next Steps

1. **Step 11**: Create authentication pages (Login, Register)
2. **Step 12**: Build milkman dashboard and features
3. **Step 13**: Build customer dashboard and features
4. **Step 14**: Build admin panel
5. **Step 15**: Deploy to production

---

## Resources

- Frontend codebase: `./Frontend/`
- Backend API: `http://localhost:5000/api`
- Redux DevTools: https://redux-toolkit.js.org/usage/usage-guide#devtools
- React DevTools: https://react-dev-tools.io/
- Vite Docs: https://vitejs.dev/guide/
- Tailwind CSS: https://tailwindcss.com/docs

---

**Ready to start development!** 🚀
