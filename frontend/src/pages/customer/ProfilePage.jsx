import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';
import FormInput from '../../components/auth/FormInput';
import i18n from '../../i18n';

/**
 * Profile & Settings Page for Customers
 * Manage customer information, addresses, preferences
 */
function ProfilePage() {
  const { user } = useAuth();
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [preferencesLoading, setPreferencesLoading] = useState(false);

  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    accountType: 'Customer',
    memberSince: '',
    accountStatus: 'Active'
  });

  const [profileForm, setProfileForm] = useState(profile);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user?.customer_id) return;
      
      try {
        setLoading(true);
        setError(null);
        const response = await customerApi.getProfile(user.customer_id);
        const customer = response.data?.profile || response.data?.customer || {};
        const profileData = {
          fullName: customer.full_name || '',
          email: user.email || '',
          phone: customer.mobile_number || '',
          address: customer.address || '',
          accountType: 'Customer',
          memberSince: customer.created_at
            ? new Date(customer.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
            : '',
          accountStatus: 'Active'
        };
        setProfile(profileData);
        setProfileForm(profileData);
        setPreferences((prev) => ({
          ...prev,
          preferredLanguage: customer.preferred_language || 'en'
        }));
      } catch (err) {
        console.error('Error fetching profile:', err);
        setError(err.message || 'Failed to load profile');
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [user?.customer_id, user?.email]);

  const [preferences, setPreferences] = useState({
    preferredLanguage: 'en',
    deliveryTime: 'Morning (6-8 AM)',
    notifications: true,
    emailUpdates: true,
    smsUpdates: true,
    autoReplenishment: false
  });

  const handleSaveProfile = async () => {
    try {
      setSaveLoading(true);
      await customerApi.updateProfile(user.customer_id, {
        mobile_number: profileForm.phone,
        address: profileForm.address
      });
      setProfile((prev) => ({
        ...prev,
        phone: profileForm.phone,
        address: profileForm.address
      }));
      setProfileForm((prev) => ({
        ...prev,
        fullName: profile.fullName,
        email: profile.email
      }));
      setIsEditingProfile(false);
      alert('Profile updated successfully!');
    } catch (err) {
      console.error('Error updating profile:', err);
      alert(err.message || 'Failed to update profile');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleSavePreferences = async () => {
    try {
      setPreferencesLoading(true);
      await customerApi.updateProfile(user.customer_id, {
        preferred_language: preferences.preferredLanguage
      });
      localStorage.setItem('gauamrut_language', preferences.preferredLanguage);
      document.documentElement.lang = preferences.preferredLanguage;
      await i18n.changeLanguage(preferences.preferredLanguage);
      alert('Preferences updated successfully!');
    } catch (err) {
      alert(err.message || 'Failed to update preferences');
    } finally {
      setPreferencesLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Profile Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-900">Account Information</h2>
          <button
            onClick={() => {
              setIsEditingProfile(!isEditingProfile);
              setProfileForm(profile);
            }}
            className="px-4 py-2 border border-blue-300 text-blue-600 rounded-lg font-medium hover:bg-blue-50 transition"
          >
            {isEditingProfile ? 'Cancel' : 'Edit'}
          </button>
        </div>

        {!isEditingProfile ? (
          // View Profile
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-sm text-gray-600 mb-1">Full Name</p>
                <p className="text-lg font-medium text-gray-900">{profile.fullName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Email</p>
                <p className="text-lg font-medium text-gray-900">{profile.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Phone Number</p>
                <p className="text-lg font-medium text-gray-900">{profile.phone}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Address</p>
                <p className="text-lg font-medium text-gray-900">{profile.address || 'Not set'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Account Type</p>
                <p className="text-lg font-medium text-green-600">⭐ {profile.accountType}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Member Since</p>
                <p className="text-lg font-medium text-gray-900">{profile.memberSince}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Account Status</p>
                <p className="inline-block px-3 py-1 rounded-full bg-green-100 text-green-800 text-sm font-medium border border-green-300">
                  ✓ {profile.accountStatus}
                </p>
              </div>
            </div>
          </div>
        ) : (
          // Edit Profile Form
          <div className="space-y-4">
            <FormInput
              label="Full Name"
              type="text"
              value={profileForm.fullName}
              disabled
            />
            <FormInput
              label="Email Address"
              type="email"
              value={profileForm.email}
              disabled
            />
            <FormInput
              label="Phone Number"
              type="tel"
              value={profileForm.phone}
              onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Address</label>
              <textarea
                placeholder="Enter your address"
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows="3"
              />
            </div>
            <p className="text-xs text-gray-500">
              Full name and email currently come from your linked account and aren&apos;t editable from this screen.
            </p>
            <div className="flex gap-3 pt-4 border-t border-gray-200">
              <button
                onClick={() => setIsEditingProfile(false)}
                disabled={saveLoading}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveProfile}
                disabled={saveLoading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50"
              >
                {saveLoading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Preferences Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Preferences</h2>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Language</label>
            <select
              value={preferences.preferredLanguage}
              onChange={(e) => setPreferences({ ...preferences, preferredLanguage: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="en">English</option>
              <option value="hi">Hindi</option>
              <option value="gu">Gujarati</option>
            </select>
          </div>

          {/* Delivery Time */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Delivery Time</label>
            <select
              value={preferences.deliveryTime}
              onChange={(e) => setPreferences({ ...preferences, deliveryTime: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="Morning (6-8 AM)">Morning (6-8 AM)</option>
              <option value="Morning (8-10 AM)">Morning (8-10 AM)</option>
              <option value="Afternoon (12-2 PM)">Afternoon (12-2 PM)</option>
              <option value="Evening (4-6 PM)">Evening (4-6 PM)</option>
              <option value="Evening (6-8 PM)">Evening (6-8 PM)</option>
            </select>
          </div>

          {/* Notification Preferences */}
          <div className="border-t border-gray-200 pt-4">
            <h3 className="text-sm font-bold text-gray-900 mb-3">Notification Preferences</h3>
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.notifications}
                  onChange={(e) => setPreferences({ ...preferences, notifications: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Push Notifications</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.emailUpdates}
                  onChange={(e) => setPreferences({ ...preferences, emailUpdates: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Email Updates & Promotions</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.smsUpdates}
                  onChange={(e) => setPreferences({ ...preferences, smsUpdates: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">SMS Updates</span>
              </label>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.autoReplenishment}
                  onChange={(e) => setPreferences({ ...preferences, autoReplenishment: e.target.checked })}
                  className="w-4 h-4 rounded border-gray-300 focus:ring-2 focus:ring-blue-500"
                />
                <span className="text-sm text-gray-700">Auto-replenishment for Regular Orders</span>
              </label>
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={handleSavePreferences}
              disabled={preferencesLoading}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition"
            >
              {preferencesLoading ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </div>

      {/* Security Section */}
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Security & Account</h2>
        
        <div className="space-y-4">
          <button className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition text-left">
            🔐 Change Password
          </button>
          <button className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition text-left">
            📱 Two-Factor Authentication
          </button>
          <button className="w-full px-4 py-3 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition text-left">
            👤 View Login Activity
          </button>
          <button className="w-full px-4 py-3 border border-red-300 rounded-lg text-red-600 font-medium hover:bg-red-50 transition text-left">
            🗑️ Delete Account
          </button>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 mt-4 border border-gray-200">
          <p className="text-xs text-gray-600">
            <strong>Last login:</strong> Today at 2:45 PM from Chrome on Windows
          </p>
        </div>
      </div>

      {/* Support Section */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
        <h3 className="text-lg font-bold text-blue-900 mb-2">Need Help?</h3>
        <p className="text-blue-700 mb-4">
          Have questions about your account or need assistance? Our support team is here to help.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition">
            📞 Contact Support
          </button>
          <button className="px-4 py-2 border border-blue-400 text-blue-600 rounded-lg font-medium hover:bg-white transition">
            📖 Read FAQ
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
