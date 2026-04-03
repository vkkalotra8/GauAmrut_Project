# Step 11: Authentication UI Implementation Guide

**Objective**: Create complete authentication pages (Login & Register) for all user roles  
**Expected Output**: 700-800 lines of React code across 8-10 files  
**Time Estimate**: 2-3 hours  
**Difficulty**: Easy-Medium  

---

## Overview

In this step, you'll build the user-facing authentication system using:
- React components for login and registration
- Redux for state management
- React Hook Form + Zod for validation
- Tailwind CSS for styling
- Toast notifications for feedback

### What Users Will See

```
Step 1: User visits app
        ↓
Step 2: If not authenticated, redirect to login
        ↓
Step 3: User enters credentials and submits
        ↓
Step 4: Token stored in localStorage
        ↓
Step 5: Redirect to appropriate dashboard
        ↓
Step 6: User sees their role-specific dashboard
```

---

## Architecture Overview

### File Structure to Create

```
Frontend/
├── src/
│   ├── pages/
│   │   ├── auth/
│   │   │   ├── LoginPage.jsx              [NEW]
│   │   │   ├── MilkmanRegisterPage.jsx    [NEW]
│   │   │   ├── CustomerRegisterPage.jsx   [NEW]
│   │   │   └── RegisterPage.jsx           [NEW - Router page]
│   │   │
│   │   └── NotFoundPage.jsx               [NEW - 404]
│   │
│   ├── components/
│   │   ├── auth/                          [NEW FOLDER]
│   │   │   ├── FormInput.jsx              [NEW]
│   │   │   ├── PasswordStrengthIndicator.jsx [NEW]
│   │   │   ├── FormErrorMessage.jsx       [NEW]
│   │   │   └── LoadingButton.jsx          [NEW]
│   │   │
│   │   └── common/
│   │       └── ErrorBoundary.jsx          [NEW]
│   │
│   ├── hooks/                             [NEW FOLDER]
│   │   ├── useAuth.js                     [NEW]
│   │   └── useForm.js                     [NEW - optional]
│   │
│   └── utils/
│       └── authHelpers.js                 [NEW]
│
└── [OTHER FILES - UNCHANGED]
```

**Total Files to Create**: 10-11  
**Total Lines of Code**: 700-800

---

## Step-by-Step Implementation

### Phase 1: Create Reusable Form Components (100 lines)

These components will be used in all auth pages.

#### 1.1: FormInput.jsx

```jsx
// src/components/auth/FormInput.jsx
import React from 'react';

function FormInput({
  label,
  type = 'text',
  name,
  value,
  onChange,
  error,
  placeholder,
  disabled = false,
  required = false,
  autoComplete
}) {
  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={name} className="block text-sm font-medium text-gray-700 mb-1">
          {label}
          {required && <span className="text-red-500">*</span>}
        </label>
      )}
      
      <input
        id={name}
        type={type}
        name={name}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
        className={`input-field ${error ? 'border-red-500 ring-red-500' : ''}`}
      />
      
      {error && (
        <p className="mt-1 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}

export default FormInput;
```

#### 1.2: PasswordStrengthIndicator.jsx

```jsx
// src/components/auth/PasswordStrengthIndicator.jsx
import React from 'react';
import { validatePasswordStrength } from '@/utils/helpers';

function PasswordStrengthIndicator({ password }) {
  if (!password) return null;

  const { valid, strength, message } = validatePasswordStrength(password);
  
  const strengthColors = {
    weak: 'bg-red-500',
    medium: 'bg-yellow-500',
    strong: 'bg-green-500'
  };

  const strengthWidth = {
    weak: 'w-1/3',
    medium: 'w-2/3',
    strong: 'w-full'
  };

  return (
    <div className="mt-2">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs font-medium text-gray-600">Password Strength</span>
        <span className={`text-xs font-medium ${
          strength === 'strong' ? 'text-green-600' :
          strength === 'medium' ? 'text-yellow-600' :
          'text-red-600'
        }`}>
          {strength?.charAt(0).toUpperCase() + strength?.slice(1)}
        </span>
      </div>
      
      <div className="h-1 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full transition-all ${strengthColors[strength]} ${strengthWidth[strength]}`}
        />
      </div>
      
      <p className="text-xs text-gray-500 mt-1">{message}</p>
    </div>
  );
}

export default PasswordStrengthIndicator;
```

#### 1.3: FormErrorMessage.jsx

```jsx
// src/components/auth/FormErrorMessage.jsx
import React from 'react';

function FormErrorMessage({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
      <div className="flex-shrink-0">
        <svg className="h-5 w-5 text-red-600" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
        </svg>
      </div>
      
      <div className="flex-1">
        <p className="text-sm font-medium text-red-800">{message}</p>
      </div>
      
      {onDismiss && (
        <button
          onClick={onDismiss}
          className="text-red-400 hover:text-red-600"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export default FormErrorMessage;
```

#### 1.4: LoadingButton.jsx

```jsx
// src/components/auth/LoadingButton.jsx
import React from 'react';

function LoadingButton({
  children,
  loading = false,
  disabled = false,
  className = 'btn btn-primary w-full',
  onClick
}) {
  return (
    <button
      type="submit"
      disabled={loading || disabled}
      className={`${className} ${(loading || disabled) ? 'opacity-75 cursor-not-allowed' : ''}`}
      onClick={onClick}
    >
      {loading ? (
        <span className="flex items-center justify-center gap-2">
          <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          Processing...
        </span>
      ) : (
        children
      )}
    </button>
  );
}

export default LoadingButton;
```

---

### Phase 2: Create Custom Hook (50 lines)

#### 2.1: useAuth.js

```javascript
// src/hooks/useAuth.js
import { useSelector, useDispatch } from 'react-redux';
import { logout } from '@/redux/slices/authSlice';

export function useAuth() {
  const dispatch = useDispatch();
  const auth = useSelector((state) => state.auth);

  const handleLogout = () => {
    dispatch(logout());
  };

  return {
    ...auth,           // isAuthenticated, user, token, loading, error
    logout: handleLogout
  };
}
```

---

### Phase 3: Create Authentication Pages (400+ lines)

#### 3.1: LoginPage.jsx

```jsx
// src/pages/auth/LoginPage.jsx
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '@/services/api';
import { 
  loginSuccess, 
  loginFailure, 
  setLoading 
} from '@/redux/slices/authSlice';
import FormInput from '@/components/auth/FormInput';
import FormErrorMessage from '@/components/auth/FormErrorMessage';
import LoadingButton from '@/components/auth/LoadingButton';
import { validateEmail } from '@/utils/helpers';
import { toast } from '@/components/common/Toaster';

function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);
  
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false
  });
  
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else if (formData.password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validate form
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      dispatch(setLoading(true));
      const response = await authApi.login({
        email: formData.email,
        password: formData.password
      });

      // Save rememberMe preference
      if (formData.rememberMe) {
        localStorage.setItem('rememberMe', 'true');
      }

      dispatch(loginSuccess(response));
      toast.success('Login successful!');
      
      // Redirect based on role
      const { user } = response;
      switch (user.role) {
        case 'milkman':
          navigate(`/milkman/${user.id}/dashboard`);
          break;
        case 'customer':
          navigate(`/customer/${user.id}/dashboard`);
          break;
        case 'admin':
          navigate('/admin/dashboard');
          break;
        default:
          navigate('/');
      }
    } catch (err) {
      const errorMsg = err.message || 'Login failed. Please try again.';
      dispatch(loginFailure(errorMsg));
      toast.error(errorMsg);
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">GauAmrut</h1>
          <p className="text-gray-600">Milk Management System</p>
        </div>

        {/* Card */}
        <div className="card shadow-lg">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Login</h2>

          {/* Error Alert */}
          {error && (
            <FormErrorMessage 
              message={error} 
              onDismiss={() => dispatch(loginFailure(null))}
            />
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput
              label="Email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              placeholder="you@example.com"
              required
            />

            <FormInput
              label="Password"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              error={errors.password}
              placeholder="••••••••"
              required
              autoComplete="current-password"
            />

            <div className="flex items-center">
              <input
                type="checkbox"
                id="rememberMe"
                name="rememberMe"
                checked={formData.rememberMe}
                onChange={handleChange}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="rememberMe" className="ml-2 block text-sm text-gray-700">
                Remember me
              </label>
            </div>

            <LoadingButton loading={loading}>
              Login
            </LoadingButton>
          </form>

          {/* Links */}
          <div className="mt-6 space-y-3 text-center">
            <p className="text-sm text-gray-600">
              Don't have an account?{' '}
              <Link to="/auth/register" className="font-medium text-blue-600 hover:text-blue-700">
                Register here
              </Link>
            </p>
            <p className="text-sm">
              <button
                type="button"
                className="font-medium text-blue-600 hover:text-blue-700"
                onClick={() => toast.info('Please contact support to reset password')}
              >
                Forgot password?
              </button>
            </p>
          </div>
        </div>

        {/* Demo Credentials */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-sm font-medium text-blue-900 mb-2">Demo Credentials:</p>
          <div className="space-y-1 text-xs text-blue-800">
            <p><strong>Milkman:</strong> milkman@example.com / password123</p>
            <p><strong>Customer:</strong> customer@example.com / password123</p>
            <p><strong>Admin:</strong> admin@example.com / password123</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
```

#### 3.2: MilkmanRegisterPage.jsx

```jsx
// src/pages/auth/MilkmanRegisterPage.jsx
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '@/services/api';
import { 
  loginSuccess, 
  loginFailure, 
  setLoading 
} from '@/redux/slices/authSlice';
import FormInput from '@/components/auth/FormInput';
import PasswordStrengthIndicator from '@/components/auth/PasswordStrengthIndicator';
import FormErrorMessage from '@/components/auth/FormErrorMessage';
import LoadingButton from '@/components/auth/LoadingButton';
import { validateEmail, validatePhone, validatePasswordStrength } from '@/utils/helpers';
import { toast } from '@/components/common/Toaster';

function MilkmanRegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    businessName: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false
  });

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!validatePhone(formData.phone)) {
      newErrors.phone = 'Phone must be 10 digits';
    }

    if (!formData.businessName.trim()) {
      newErrors.businessName = 'Business name is required';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else {
      const { valid, message } = validatePasswordStrength(formData.password);
      if (!valid) {
        newErrors.password = message;
      }
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!formData.acceptTerms) {
      newErrors.acceptTerms = 'You must accept terms and conditions';
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      dispatch(setLoading(true));
      const response = await authApi.registerMilkman({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        businessName: formData.businessName,
        password: formData.password
      });

      dispatch(loginSuccess(response));
      toast.success('Registration successful! Redirecting...');
      
      const { user } = response;
      setTimeout(() => {
        navigate(`/milkman/${user.id}/dashboard`);
      }, 1500);
    } catch (err) {
      const errorMsg = err.message || 'Registration failed';
      dispatch(loginFailure(errorMsg));
      toast.error(errorMsg);
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">GauAmrut</h1>
          <p className="text-gray-600">Milk Management System</p>
        </div>

        <div className="card shadow-lg">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Register as Milkman</h2>
          <p className="text-gray-600 text-sm mb-6">Create your dairy business account</p>

          {error && (
            <FormErrorMessage 
              message={error} 
              onDismiss={() => dispatch(loginFailure(null))}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput
              label="Full Name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="Rajesh Kumar"
              required
            />

            <FormInput
              label="Email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              placeholder="you@example.com"
              required
            />

            <FormInput
              label="Phone Number"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              error={errors.phone}
              placeholder="9876543210"
              required
            />

            <FormInput
              label="Business Name"
              type="text"
              name="businessName"
              value={formData.businessName}
              onChange={handleChange}
              error={errors.businessName}
              placeholder="Fresh Milk Dairy"
              required
            />

            <div>
              <FormInput
                label="Password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                placeholder="••••••••"
                required
              />
              <PasswordStrengthIndicator password={formData.password} />
            </div>

            <FormInput
              label="Confirm Password"
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              error={errors.confirmPassword}
              placeholder="••••••••"
              required
            />

            <div className="flex items-start">
              <input
                type="checkbox"
                id="acceptTerms"
                name="acceptTerms"
                checked={formData.acceptTerms}
                onChange={handleChange}
                className="h-4 w-4 text-blue-600 border-gray-300 rounded mt-1"
              />
              <label htmlFor="acceptTerms" className="ml-2 block text-sm text-gray-700">
                I accept the{' '}
                <span className="font-medium text-blue-600">terms and conditions</span>
              </label>
            </div>
            {errors.acceptTerms && (
              <p className="text-sm text-red-600">{errors.acceptTerms}</p>
            )}

            <LoadingButton loading={loading}>
              Register as Milkman
            </LoadingButton>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link to="/auth/login" className="font-medium text-blue-600 hover:text-blue-700">
                Login here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MilkmanRegisterPage;
```

#### 3.3: CustomerRegisterPage.jsx

```jsx
// src/pages/auth/CustomerRegisterPage.jsx
import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { authApi } from '@/services/api';
import { 
  loginSuccess, 
  loginFailure, 
  setLoading 
} from '@/redux/slices/authSlice';
import FormInput from '@/components/auth/FormInput';
import PasswordStrengthIndicator from '@/components/auth/PasswordStrengthIndicator';
import FormErrorMessage from '@/components/auth/FormErrorMessage';
import LoadingButton from '@/components/auth/LoadingButton';
import { validateEmail, validatePhone, validatePasswordStrength } from '@/utils/helpers';
import { toast } from '@/components/common/Toaster';

function CustomerRegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    milkmanCode: '',
    password: '',
    confirmPassword: '',
    acceptTerms: false
  });

  const [errors, setErrors] = useState({});
  const [milkmanInfo, setMilkmanInfo] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!validatePhone(formData.phone)) {
      newErrors.phone = 'Phone must be 10 digits';
    }

    if (!formData.milkmanCode.trim()) {
      newErrors.milkmanCode = 'Milkman code is required';
    }

    if (!formData.password) {
      newErrors.password = 'Password is required';
    } else {
      const { valid, message } = validatePasswordStrength(formData.password);
      if (!valid) {
        newErrors.password = message;
      }
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (!formData.acceptTerms) {
      newErrors.acceptTerms = 'You must accept terms and conditions';
    }

    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      dispatch(setLoading(true));
      const response = await authApi.registerCustomer({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        milkmanCode: formData.milkmanCode,
        password: formData.password
      });

      dispatch(loginSuccess(response));
      toast.success('Registration successful! Redirecting...');
      
      const { user } = response;
      setTimeout(() => {
        navigate(`/customer/${user.id}/dashboard`);
      }, 1500);
    } catch (err) {
      const errorMsg = err.message || 'Registration failed';
      dispatch(loginFailure(errorMsg));
      toast.error(errorMsg);
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">GauAmrut</h1>
          <p className="text-gray-600">Milk Management System</p>
        </div>

        <div className="card shadow-lg">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Register as Customer</h2>
          <p className="text-gray-600 text-sm mb-6">Create your customer account</p>

          {error && (
            <FormErrorMessage 
              message={error} 
              onDismiss={() => dispatch(loginFailure(null))}
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput
              label="Full Name"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              error={errors.name}
              placeholder="John Doe"
              required
            />

            <FormInput
              label="Email"
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              error={errors.email}
              placeholder="you@example.com"
              required
            />

            <FormInput
              label="Phone Number"
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              error={errors.phone}
              placeholder="9876543210"
              required
            />

            <FormInput
              label="Milkman Code"
              type="text"
              name="milkmanCode"
              value={formData.milkmanCode}
              onChange={handleChange}
              error={errors.milkmanCode}
              placeholder="MM001ABC123"
              required
            />
            <p className="text-xs text-gray-500 -mt-3">
              Ask your milkman for this unique code
            </p>

            <div>
              <FormInput
                label="Password"
                type="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                error={errors.password}
                placeholder="••••••••"
                required
              />
              <PasswordStrengthIndicator password={formData.password} />
            </div>

            <FormInput
              label="Confirm Password"
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              error={errors.confirmPassword}
              placeholder="••••••••"
              required
            />

            <div className="flex items-start">
              <input
                type="checkbox"
                id="acceptTerms"
                name="acceptTerms"
                checked={formData.acceptTerms}
                onChange={handleChange}
                className="h-4 w-4 text-blue-600 border-gray-300 rounded mt-1"
              />
              <label htmlFor="acceptTerms" className="ml-2 block text-sm text-gray-700">
                I accept the{' '}
                <span className="font-medium text-blue-600">terms and conditions</span>
              </label>
            </div>
            {errors.acceptTerms && (
              <p className="text-sm text-red-600">{errors.acceptTerms}</p>
            )}

            <LoadingButton loading={loading}>
              Register as Customer
            </LoadingButton>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <Link to="/auth/login" className="font-medium text-blue-600 hover:text-blue-700">
                Login here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CustomerRegisterPage;
```

#### 3.4: RegisterPage.jsx (Router)

```jsx
// src/pages/auth/RegisterPage.jsx
import { useParams, useNavigate } from 'react-router-dom';
import MilkmanRegisterPage from './MilkmanRegisterPage';
import CustomerRegisterPage from './CustomerRegisterPage';
import { useEffect } from 'react';

function RegisterPage() {
  const { type } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    // If no type specified, show selection
    if (!type || !['milkman', 'customer'].includes(type)) {
      // Do nothing, let them choose
    }
  }, [type, navigate]);

  if (!type) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">GauAmrut</h1>
            <p className="text-gray-600">Milk Management System</p>
          </div>

          <div className="card shadow-lg text-center">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Choose Account Type</h2>

            <div className="space-y-4">
              <button
                onClick={() => navigate('/auth/register/milkman')}
                className="w-full p-4 border-2 border-blue-200 rounded-lg hover:border-blue-600 hover:bg-blue-50 transition"
              >
                <div className="text-xl font-bold text-blue-600 mb-2">🥛 Milkman</div>
                <div className="text-sm text-gray-600">Manage your dairy business</div>
              </button>

              <button
                onClick={() => navigate('/auth/register/customer')}
                className="w-full p-4 border-2 border-green-200 rounded-lg hover:border-green-600 hover:bg-green-50 transition"
              >
                <div className="text-xl font-bold text-green-600 mb-2">👤 Customer</div>
                <div className="text-sm text-gray-600">Order and track milk</div>
              </button>
            </div>

            <div className="mt-6 text-center">
              <p className="text-sm text-gray-600">
                Already have an account?{' '}
                <link to="/auth/login" className="font-medium text-blue-600 hover:text-blue-700">
                  Login here
                </link>
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return type === 'milkman' ? <MilkmanRegisterPage /> : <CustomerRegisterPage />;
}

export default RegisterPage;
```

---

### Phase 4: Update App.jsx with Routes

Add these routes to `src/App.jsx`:

```jsx
// In your App.jsx, update the routes section:

import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';

// ... in your Routes component:

<Route path="/auth/login" element={<LoginPage />} />
<Route path="/auth/register" element={<RegisterPage />} />
<Route path="/auth/register/:type" element={<RegisterPage />} />

// Redirect to login if no path matched
<Route path="/" element={<Navigate to="/auth/login" />} />
```

---

### Phase 5: Create Error Boundary (Optional but Recommended)

```jsx
// src/components/common/ErrorBoundary.jsx
import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-center min-h-screen">
          <div className="card text-center">
            <h1 className="text-2xl font-bold text-red-600 mb-4">Something went wrong</h1>
            <p className="text-gray-600 mb-6">Refresh the page to try again</p>
            <button
              onClick={() => window.location.reload()}
              className="btn btn-primary"
            >
              Refresh Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
```

Then wrap your App:

```jsx
// In src/main.jsx
import ErrorBoundary from '@/components/common/ErrorBoundary';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </AppProvider>
  </React.StrictMode>
);
```

---

## Testing Checklist

After implementation, test these scenarios:

### Login Tests
- [ ] Login with valid credentials
- [ ] Login with invalid email
- [ ] Login with wrong password
- [ ] Check remember me checkbox works
- [ ] Verify token is stored in localStorage
- [ ] Verify redirect to correct dashboard

### Milkman Registration Tests
- [ ] Register with valid data
- [ ] Validation: empty fields
- [ ] Validation: invalid email
- [ ] Validation: invalid phone (not 10 digits)
- [ ] Validation: weak password
- [ ] Validation: password mismatch
- [ ] Password strength indicator works
- [ ] Terms checkbox required
- [ ] Verify milkman dashboard appears after registration

### Customer Registration Tests
- [ ] Register with valid data
- [ ] Validation: invalid milkman code
- [ ] All validations same as milkman
- [ ] Verify customer dashboard appears

### UI/UX Tests
- [ ] Loading button shows spinner
- [ ] Error messages clear when typing
- [ ] Responsive design on mobile
- [ ] Tab navigation between fields
- [ ] Links work (login ↔ register)

### Integration Tests
- [ ] API calls work correctly
- [ ] Error messages from backend display
- [ ] Redux state updates
- [ ] Logout clears localStorage
- [ ] Protected routes work

---

## Common Issues & Solutions

### Issue: "Module not found" error

**Solution**: Check import paths. Use absolute paths with `@/`:
```javascript
// ❌ Wrong
import FormInput from '../../../components/auth/FormInput';

// ✅ Correct
import FormInput from '@/components/auth/FormInput';
```

### Issue: Token not persisting after refresh

**Solution**: Check authSlice.js initializes from localStorage:
```javascript
const savedToken = localStorage.getItem('token');
const initialState = {
  isAuthenticated: !!savedToken,
  token: savedToken
};
```

### Issue: ProtectedRoute not working

**Solution**: Verify App.jsx has correct routing logic:
```javascript
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useSelector(state => state.auth);
  return isAuthenticated ? children : <Navigate to="/auth/login" />;
};
```

### Issue: CORS errors when calling API

**Solution**: Verify vite.config.js proxy is set:
```javascript
proxy: {
  '/api': {
    target: 'http://localhost:5000',
    changeOrigin: true
  }
}
```

---

## Next Steps

1. ✅ Create all files listed above
2. ✅ Test authentication flow end-to-end
3. ✅ Test with real backend API
4. ✅ Verify error handling works
5. ✅ Create STEP_11_COMPLETION_SUMMARY.md
6. ➡️ Proceed to Step 12: Milkman Dashboard

---

## Resources

- React Hook Form: https://react-hook-form.com/
- Zod Validation: https://zod.dev/
- Redux Hooks: https://react-redux.js.org/
- React Router: https://reactrouter.com/
- Tailwind CSS: https://tailwindcss.com/

---

**Ready to build?** Start with Phase 1 (form components), then build pages. Est. 2-3 hours for complete implementation.

