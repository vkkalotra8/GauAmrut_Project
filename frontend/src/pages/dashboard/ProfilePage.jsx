import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useAuth } from '../../hooks/useAuth';
import FormInput from '../../components/auth/FormInput';
import LoadingButton from '../../components/auth/LoadingButton';
import { milkmanApi } from '../../services/api';
import { updateUser } from '../../redux/slices/authSlice';

function ProfilePage() {
  const { user } = useAuth();
  const dispatch = useDispatch();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [copySuccess, setCopySuccess] = useState('');
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    mobile_number: '',
    business_name: '',
    upi_id: '',
    milkman_code: '',
    is_verified: false,
    subscription_status: '',
    created_at: ''
  });
  const [errors, setErrors] = useState({});

  const loadProfile = async () => {
    if (!user?.milkman_id) return;
    try {
      setFetching(true);
      setError('');
      const response = await milkmanApi.getProfile(user.milkman_id);
      const profile = response.data || {};
      setFormData({
        full_name: profile.full_name || '',
        email: profile.email || '',
        mobile_number: profile.mobile_number || '',
        business_name: profile.business_name || '',
        upi_id: profile.upi_id || '',
        milkman_code: profile.milkman_code || '',
        is_verified: Boolean(profile.is_verified),
        subscription_status: profile.subscription_status || '',
        created_at: profile.created_at || ''
      });
    } catch (err) {
      setError(err.message || 'Failed to load profile');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [user?.milkman_id]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.full_name.trim()) newErrors.full_name = 'Full name is required';
    if (!formData.mobile_number.trim()) {
      newErrors.mobile_number = 'Mobile number is required';
    } else if (!/^[0-9]{10}$/.test(formData.mobile_number)) {
      newErrors.mobile_number = 'Invalid 10-digit mobile number';
    }
    if (!formData.business_name.trim()) newErrors.business_name = 'Business name is required';
    if (formData.upi_id && !/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/.test(formData.upi_id.trim())) {
      newErrors.upi_id = 'Enter a valid UPI ID, for example name@bank';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setLoading(true);
      setError('');
      setMessage('');

      await milkmanApi.updateProfile(user.milkman_id, {
        full_name: formData.full_name,
        mobile_number: formData.mobile_number,
        business_name: formData.business_name,
        upi_id: formData.upi_id
      });

      dispatch(updateUser({
        full_name: formData.full_name,
        mobile_number: formData.mobile_number,
        business_name: formData.business_name,
        upi_id: formData.upi_id
      }));

      setMessage('Profile updated successfully');
      setIsEditing(false);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyMilkmanCode = async () => {
    if (!formData.milkman_code) return;
    try {
      await navigator.clipboard.writeText(formData.milkman_code);
      setCopySuccess('Code copied');
      setTimeout(() => setCopySuccess(''), 2000);
    } catch (err) {
      setError('Unable to copy code. Please copy manually.');
    }
  };

  if (fetching) {
    return <div className="text-gray-600">Loading profile...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-lg p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">Profile</h1>
        <p className="text-blue-100">Manage your account information and settings</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>
      )}
      {message && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-4">{message}</div>
      )}

      <div className="bg-white rounded-lg border border-gray-200 p-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Account Information</h2>
          <button
            onClick={() => setIsEditing((prev) => !prev)}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              isEditing ? 'bg-gray-500 text-white hover:bg-gray-600' : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isEditing ? 'Cancel' : 'Edit Profile'}
          </button>
        </div>

        {!isEditing ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <p className="text-sm text-gray-600 mb-1">Full Name</p>
              <p className="font-medium text-gray-900">{formData.full_name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Email</p>
              <p className="font-medium text-gray-900">{formData.email || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Mobile Number</p>
              <p className="font-medium text-gray-900">{formData.mobile_number}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Business Name</p>
              <p className="font-medium text-gray-900">{formData.business_name}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">UPI ID</p>
              <p className="font-medium text-gray-900">{formData.upi_id || 'Not configured'}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Milkman Code</p>
              <div className="flex items-center gap-2">
                <p className="font-medium text-gray-900">{formData.milkman_code || '-'}</p>
                <button
                  type="button"
                  onClick={handleCopyMilkmanCode}
                  className="px-2 py-1 text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded hover:bg-blue-100 transition"
                >
                  Copy
                </button>
              </div>
              {copySuccess && (
                <p className="text-xs text-green-600 mt-1">{copySuccess}</p>
              )}
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Subscription Status</p>
              <p className="font-medium text-gray-900">{formData.subscription_status || '-'}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Verification</p>
              <p className="font-medium text-gray-900">{formData.is_verified ? 'Verified' : 'Not Verified'}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Joined</p>
              <p className="font-medium text-gray-900">
                {formData.created_at ? new Date(formData.created_at).toLocaleDateString() : '-'}
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormInput
              label="Full Name"
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              error={errors.full_name}
              required
            />
            <FormInput
              label="Mobile Number"
              name="mobile_number"
              value={formData.mobile_number}
              onChange={handleChange}
              error={errors.mobile_number}
              required
            />
            <FormInput
              label="Business Name"
              name="business_name"
              value={formData.business_name}
              onChange={handleChange}
              error={errors.business_name}
              required
            />
            <FormInput
              label="UPI ID"
              name="upi_id"
              value={formData.upi_id}
              onChange={handleChange}
              error={errors.upi_id}
              placeholder="yourname@bank"
            />
            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <LoadingButton type="submit" loading={loading} className="flex-1">
                Save Changes
              </LoadingButton>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default ProfilePage;
