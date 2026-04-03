import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { loginSuccess, loginFailure, setLoading } from '../redux/slices/authSlice';
import FormInput from '../components/auth/FormInput';
import FormErrorMessage from '../components/auth/FormErrorMessage';
import LoadingButton from '../components/auth/LoadingButton';
import { validateEmail } from '../utils/helpers';
import api from '../services/api';

export function LoginPage() {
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

    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    try {
      dispatch(setLoading(true));
      const response = await api.post('/auth/login', {
        email: formData.email,
        password: formData.password
      });

      const { user, token } = response.data.data;

      if (formData.rememberMe) {
        localStorage.setItem('rememberMe', 'true');
      }

      dispatch(loginSuccess({ user, token }));
      
      // Redirect based on role
      const dashboardRoutes = {
        milkman: `/milkman/${user.milkman_id || user.id}/dashboard`,
        customer: `/customer/${user.customer_id || user.id}/dashboard`,
        admin: '/admin/dashboard',
      };
      navigate(dashboardRoutes[user.role] || '/');
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Login failed. Please try again.';
      dispatch(loginFailure(errorMsg));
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
          <p className="text-gray-600">Dairy Management System</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">Login to Your Account</h2>

          {error && (
            <FormErrorMessage 
              message={error} 
              onDismiss={() => dispatch(loginFailure(null))}
              type="error"
            />
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput
              label="Email Address"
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

            <LoadingButton loading={loading} type="submit">
              Login
            </LoadingButton>
          </form>

          {/* Links */}
          <div className="mt-6 space-y-3 text-center border-t pt-6">
            <p className="text-sm text-gray-600">
              Don&apos;t have an account?{' '}
              <Link to="/auth/register" className="font-medium text-blue-600 hover:text-blue-700">
                Register here
              </Link>
            </p>
          </div>
        </div>

        {/* Demo Info */}
        <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-xs font-medium text-blue-900 mb-2">📋 Demo Credentials:</p>
          <div className="space-y-1 text-xs text-blue-800 font-mono">
            <p><strong>Milkman:</strong> rajesh@example.com / SecurePass123</p>
            <p><strong>Customer:</strong> amit@example.com / CustomerPass123</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;

// export default LoginPage;
