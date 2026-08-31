import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link, useParams } from 'react-router-dom';
import { loginSuccess, loginFailure, setLoading } from '../../redux/slices/authSlice';
import FormInput from '../../components/auth/FormInput';
import PasswordStrengthIndicator from '../../components/auth/PasswordStrengthIndicator';
import FormErrorMessage from '../../components/auth/FormErrorMessage';
import LoadingButton from '../../components/auth/LoadingButton';
import { validateEmail, validatePhone, validatePasswordStrength } from '../../utils/helpers';
import api from '../../services/api';

export function RegisterPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { type } = useParams();
  const { loading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phoneNumber: '',
    role: 'customer',
    password: '',
    confirmPassword: '',
    businessName: '',
    milkmanCode: '',
    acceptTerms: false
  });

  const [errors, setErrors] = useState({});
  const [verification, setVerification] = useState({ challengeId: '', emailOtp: '', whatsappOtp: '', whatsappRequired: false });
  const [otpMessage, setOtpMessage] = useState('');

  useEffect(() => {
    if (type === 'milkman' || type === 'customer') {
      setFormData((prev) => ({ ...prev, role: type }));
    }
  }, [type]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
    if ((name === 'email' || name === 'phoneNumber') && verification.challengeId) {
      setVerification({ challengeId: '', emailOtp: '', whatsappOtp: '', whatsappRequired: false });
      setOtpMessage('');
    }
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const requestOtp = async () => {
    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    try {
      dispatch(setLoading(true));
      dispatch(loginFailure(null));
      const response = await api.post('/auth/register/request-otp', {
        email: formData.email,
        mobile_number: formData.phoneNumber
      });
      setVerification((prev) => ({
        ...prev,
        challengeId: response.data.challenge_id,
        whatsappRequired: response.data.whatsapp_required
      }));
      setOtpMessage(response.data.whatsapp_required
        ? 'Codes sent to your email and WhatsApp. They expire in 10 minutes.'
        : 'A verification code was sent to your email. It expires in 10 minutes.');
    } catch (err) {
      dispatch(loginFailure(err.message || 'Could not send verification code'));
    } finally {
      dispatch(setLoading(false));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Full name is required';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!validateEmail(formData.email)) {
      newErrors.email = 'Invalid email format';
    }

    if (!formData.phoneNumber.trim()) {
      newErrors.phoneNumber = 'Phone number is required';
    } else if (!validatePhone(formData.phoneNumber)) {
      newErrors.phoneNumber = 'Phone number must be 10 digits';
    }

    if (formData.role === 'milkman' && !formData.businessName.trim()) {
      newErrors.businessName = 'Business name is required';
    }

    if (formData.role === 'customer' && !formData.milkmanCode.trim()) {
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
      newErrors.acceptTerms = 'You must accept the terms and conditions';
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
    if (!verification.challengeId) {
      await requestOtp();
      return;
    }
    if (!/^\d{6}$/.test(verification.emailOtp) || (verification.whatsappRequired && !/^\d{6}$/.test(verification.whatsappOtp))) {
      setErrors((prev) => ({ ...prev, otp: 'Enter each 6-digit verification code.' }));
      return;
    }

    try {
      dispatch(setLoading(true));
      
      let endpoint = '';
      let payload = {};
      
      if (formData.role === 'milkman') {
        endpoint = '/auth/register/milkman';
        payload = {
          challenge_id: verification.challengeId,
          email_otp: verification.emailOtp,
          whatsapp_otp: verification.whatsappOtp,
          full_name: formData.name,
          mobile_number: formData.phoneNumber,
          email: formData.email,
          password: formData.password,
          business_name: formData.businessName,
        };
      } else if (formData.role === 'customer') {
        endpoint = '/auth/register/customer';
        payload = {
          challenge_id: verification.challengeId,
          email_otp: verification.emailOtp,
          whatsapp_otp: verification.whatsappOtp,
          full_name: formData.name,
          mobile_number: formData.phoneNumber,
          email: formData.email,
          password: formData.password,
          milkman_code: formData.milkmanCode,
          start_date: new Date().toISOString().split('T')[0],
          preferred_language: localStorage.getItem('gauamrut_language') || 'en',
        };
      }

      const response = await api.post(endpoint, payload);
      const { user, token } = response.data;

      dispatch(loginSuccess({ user, token }));

      // Redirect based on role
      const dashboardRoutes = {
        milkman: '/dashboard',
        customer: '/customer-dashboard',
        admin: '/admin',
      };
      navigate(dashboardRoutes[formData.role] || '/');
    } catch (err) {
      const errorMsg = err.message || 'Registration failed';
      dispatch(loginFailure(errorMsg));
    } finally {
      dispatch(setLoading(false));
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 px-4 py-8">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">GauAmrut</h1>
          <p className="text-gray-600">Dairy Management System</p>
        </div>

        <div className="bg-white rounded-lg shadow-lg p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Create Account</h2>
          <p className="text-gray-600 text-sm mb-6">Join our dairy network today</p>

          {error && (
            <FormErrorMessage 
              message={error} 
              onDismiss={() => dispatch(loginFailure(null))}
              type="error"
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
              label="Phone Number"
              type="tel"
              name="phoneNumber"
              value={formData.phoneNumber}
              onChange={handleChange}
              error={errors.phoneNumber}
              placeholder="9876543210"
              pattern="[0-9]{10}"
              maxLength="10"
              required
            />

            <div className="mb-4">
              <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-1">
                Account Type <span className="text-red-500">*</span>
              </label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="customer">Customer</option>
                <option value="milkman">Milkman (Dairy Owner)</option>
              </select>
            </div>

            {formData.role === 'milkman' && (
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
            )}

            {formData.role === 'customer' && (
              <div>
                <FormInput
                  label="Milkman Code"
                  type="text"
                  name="milkmanCode"
                  value={formData.milkmanCode}
                  onChange={handleChange}
                  error={errors.milkmanCode}
                  placeholder="Example: MM7K9X2L"
                  required
                />
                <p className="text-xs text-gray-500 mt-1 -mt-2">Ask your milkman for their unique code</p>
              </div>
            )}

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

            <div className="flex items-start gap-2">
              <input
                type="checkbox"
                id="acceptTerms"
                name="acceptTerms"
                checked={formData.acceptTerms}
                onChange={handleChange}
                className="h-4 w-4 text-blue-600 border-gray-300 rounded mt-1 flex-shrink-0"
              />
              <label htmlFor="acceptTerms" className="text-sm text-gray-700 leading-tight">
                I agree to the <span className="font-medium">Terms of Service</span> and{' '}
                <span className="font-medium">Privacy Policy</span>
              </label>
            </div>
            {errors.acceptTerms && (
              <p className="text-sm text-red-600">⚠ {errors.acceptTerms}</p>
            )}

            {verification.challengeId && (
              <div className="border-t border-gray-200 pt-4 space-y-3">
                <div className="flex gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg p-3">
                  <MailCheck size={18} className="flex-shrink-0 mt-0.5" />
                  <span>{otpMessage}</span>
                </div>
                <FormInput
                  label="Email Verification Code"
                  name="emailOtp"
                  type="text"
                  inputMode="numeric"
                  value={verification.emailOtp}
                  onChange={(e) => setVerification((prev) => ({ ...prev, emailOtp: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                  placeholder="6-digit code"
                  required
                />
                {verification.whatsappRequired && (
                  <FormInput
                    label="WhatsApp Verification Code"
                    name="whatsappOtp"
                    type="text"
                    inputMode="numeric"
                    value={verification.whatsappOtp}
                    onChange={(e) => setVerification((prev) => ({ ...prev, whatsappOtp: e.target.value.replace(/\D/g, '').slice(0, 6) }))}
                    placeholder="6-digit code"
                    required
                  />
                )}
                {errors.otp && <p className="text-sm text-red-600">{errors.otp}</p>}
                <button type="button" onClick={requestOtp} disabled={loading} className="text-sm font-medium text-blue-600 hover:text-blue-700 disabled:opacity-50">
                  Resend verification code
                </button>
              </div>
            )}

            <LoadingButton loading={loading} type="submit">
              {verification.challengeId ? 'Verify & Create Account' : 'Send Verification Code'}
            </LoadingButton>
          </form>

          <div className="mt-6 text-center border-t pt-6">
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

export default RegisterPage;
