import React, { useEffect, useState } from 'react';
import { adminApi } from '../../services/api';

const tabs = [
  { id: 'general', label: 'General', icon: 'General' },
  { id: 'email', label: 'Email', icon: 'Email' },
  { id: 'payment', label: 'Payment', icon: 'Payment' },
  { id: 'notifications', label: 'Notifications', icon: 'Alerts' },
  { id: 'security', label: 'Security', icon: 'Security' },
  { id: 'backup', label: 'Backup', icon: 'Backup' }
];

const defaultSettings = {
  general: {
    platformName: 'GauAmrut',
    supportEmail: 'gauamrut.official@gmail.com',
    supportPhone: '+91 98765 43210',
    address: 'Gau Seva Bhavan, MG Road, Mumbai - 400001'
  },
  email: {
    smtpHost: 'smtp.gmail.com',
    smtpPort: '587',
    smtpUser: 'gauamrut.official@gmail.com',
    smtpSecure: 'tls'
  },
  payment: {
    upiEnabled: true,
    cardEnabled: false,
    bankEnabled: true,
    razorpayKeyId: '',
    razorpaySecret: '',
    razorpaySecretConfigured: false
  },
  notifications: {
    emailNotifications: true,
    pushNotifications: true,
    reminderTime: '08:00'
  },
  security: {
    sessionTimeout: '30',
    maxLoginAttempts: '5',
    passwordMinLength: '8'
  },
  backup: {
    autoBackup: true,
    backupTime: '02:00',
    backupRetention: '30',
    lastBackup: 'Never',
    lastBackupAt: '',
    lastBackupFile: '',
    lastBackupSizeBytes: 0,
    lastBackupChecksum: '',
    lastBackupVerified: false,
    lastBackupOffsiteVerified: false
  }
};

function SettingsPage() {
  const [activeTab, setActiveTab] = useState('general');
  const [notice, setNotice] = useState({ type: '', message: '' });
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backupRunning, setBackupRunning] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        setLoading(true);
        setNotice({ type: '', message: '' });
        const response = await adminApi.getSettings();
        setSettings(response.data || defaultSettings);
      } catch (error) {
        setNotice({
          type: 'error',
          message: error.message || 'Failed to load admin settings.'
        });
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  const handleFieldChange = (section, field, value) => {
    setSettings((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: value
      }
    }));
  };

  const handleSave = async (section) => {
    try {
      setSaving(true);
      setNotice({ type: '', message: '' });
      const response = await adminApi.saveSettingsSection(section, settings[section]);
      setSettings(response.data || settings);
      setNotice({
        type: 'success',
        message: response.message || `${section} settings saved successfully.`
      });
    } catch (error) {
      setNotice({
        type: 'error',
        message: error.message || 'Failed to save settings.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async (section) => {
    try {
      setSaving(true);
      setNotice({ type: '', message: '' });
      const response = await adminApi.resetSettingsSection(section);
      setSettings(response.data || settings);
      setNotice({
        type: 'success',
        message: response.message || `${section} settings reset successfully.`
      });
    } catch (error) {
      setNotice({
        type: 'error',
        message: error.message || 'Failed to reset settings.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRunBackup = async () => {
    try {
      setBackupRunning(true);
      setNotice({ type: '', message: '' });
      const response = await adminApi.runBackup();
      setSettings(response.data || settings);
      setNotice({
        type: 'success',
        message: response.message || 'Database backup created successfully.'
      });
    } catch (error) {
      setNotice({
        type: 'error',
        message: error.message || 'Failed to update backup status.'
      });
    } finally {
      setBackupRunning(false);
    }
  };

  if (loading) {
    return <div className="text-gray-600">Loading admin settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h2 className="text-2xl font-bold text-gray-900">Platform Settings</h2>
        <p className="text-gray-600 mt-2">Configure your platform settings and preferences</p>
        <div className="mt-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          Changes made here are now saved to the admin settings store and will stay available across sessions.
        </div>
        {notice.message && (
          <div
            className={`mt-3 rounded-lg px-4 py-3 text-sm ${
              notice.type === 'error'
                ? 'border border-red-200 bg-red-50 text-red-800'
                : 'border border-blue-200 bg-blue-50 text-blue-800'
            }`}
          >
            {notice.message}
          </div>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg">
        <div className="flex overflow-x-auto border-b border-gray-200">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-6 py-3 text-sm font-medium whitespace-nowrap transition ${
                activeTab === tab.id
                  ? 'text-purple-600 border-b-2 border-purple-600 bg-purple-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <span className="mr-2 text-xs uppercase tracking-wide">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {activeTab === 'general' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Platform Name</label>
                <input
                  type="text"
                  value={settings.general.platformName}
                  onChange={(e) => handleFieldChange('general', 'platformName', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Support Email</label>
                <input
                  type="email"
                  value={settings.general.supportEmail}
                  onChange={(e) => handleFieldChange('general', 'supportEmail', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Support Phone</label>
                <input
                  type="tel"
                  value={settings.general.supportPhone}
                  onChange={(e) => handleFieldChange('general', 'supportPhone', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Address</label>
                <textarea
                  value={settings.general.address}
                  onChange={(e) => handleFieldChange('general', 'address', e.target.value)}
                  rows="3"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'email' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">SMTP Host</label>
                <input
                  type="text"
                  value={settings.email.smtpHost}
                  onChange={(e) => handleFieldChange('email', 'smtpHost', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">SMTP Port</label>
                  <input
                    type="text"
                    value={settings.email.smtpPort}
                    onChange={(e) => handleFieldChange('email', 'smtpPort', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Security</label>
                  <select
                    value={settings.email.smtpSecure}
                    onChange={(e) => handleFieldChange('email', 'smtpSecure', e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="tls">TLS</option>
                    <option value="ssl">SSL</option>
                    <option value="none">None</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">SMTP Username</label>
                <input
                  type="email"
                  value={settings.email.smtpUser}
                  onChange={(e) => handleFieldChange('email', 'smtpUser', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'payment' && (
            <div className="space-y-6">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm text-blue-800 font-medium">Payment Gateway Configuration</p>
                <p className="text-sm text-blue-600 mt-1">Enable or disable payment methods for your platform</p>
              </div>
              <div className="space-y-3">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.payment.upiEnabled}
                    onChange={(e) => handleFieldChange('payment', 'upiEnabled', e.target.checked)}
                    className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Enable UPI Payments</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.payment.cardEnabled}
                    onChange={(e) => handleFieldChange('payment', 'cardEnabled', e.target.checked)}
                    className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Enable Card Payments</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.payment.bankEnabled}
                    onChange={(e) => handleFieldChange('payment', 'bankEnabled', e.target.checked)}
                    className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Enable Bank Transfer</span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Razorpay Key ID</label>
                <input
                  type="text"
                  value={settings.payment.razorpayKeyId || ''}
                  onChange={(e) => handleFieldChange('payment', 'razorpayKeyId', e.target.value)}
                  autoComplete="off"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Razorpay Key Secret</label>
                <input
                  type="password"
                  value={settings.payment.razorpaySecret || ''}
                  onChange={(e) => handleFieldChange('payment', 'razorpaySecret', e.target.value)}
                  placeholder={settings.payment.razorpaySecretConfigured ? 'Configured - enter a new value to replace' : 'Enter gateway secret'}
                  autoComplete="new-password"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div className="space-y-3">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.notifications.emailNotifications}
                    onChange={(e) => handleFieldChange('notifications', 'emailNotifications', e.target.checked)}
                    className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Email Notifications</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.notifications.pushNotifications}
                    onChange={(e) => handleFieldChange('notifications', 'pushNotifications', e.target.checked)}
                    className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Push Notifications</span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Daily Reminder Time</label>
                <input
                  type="time"
                  value={settings.notifications.reminderTime}
                  onChange={(e) => handleFieldChange('notifications', 'reminderTime', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Session Timeout (minutes)</label>
                <input
                  type="number"
                  value={settings.security.sessionTimeout}
                  onChange={(e) => handleFieldChange('security', 'sessionTimeout', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Max Login Attempts</label>
                <input
                  type="number"
                  value={settings.security.maxLoginAttempts}
                  onChange={(e) => handleFieldChange('security', 'maxLoginAttempts', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Password Min Length</label>
                <input
                  type="number"
                  value={settings.security.passwordMinLength}
                  onChange={(e) => handleFieldChange('security', 'passwordMinLength', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-6">
              <div>
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={settings.backup.autoBackup}
                    onChange={(e) => handleFieldChange('backup', 'autoBackup', e.target.checked)}
                    className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                  />
                  <span className="ml-2 text-sm text-gray-700">Enable Automatic Backups</span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Backup Time</label>
                <input
                  type="time"
                  value={settings.backup.backupTime}
                  onChange={(e) => handleFieldChange('backup', 'backupTime', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Backup Retention (days)</label>
                <input
                  type="number"
                  value={settings.backup.backupRetention}
                  onChange={(e) => handleFieldChange('backup', 'backupRetention', e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm text-green-800 font-medium">Last Backup</p>
                <p className="text-sm text-green-600 mt-1">{settings.backup.lastBackup}</p>
                {settings.backup.lastBackupFile && (
                  <div className="mt-3 space-y-1 border-t border-green-200 pt-3 text-xs text-green-800">
                    <p><span className="font-medium">Archive:</span> {settings.backup.lastBackupFile}</p>
                    <p><span className="font-medium">Size:</span> {(Number(settings.backup.lastBackupSizeBytes || 0) / 1024).toFixed(1)} KB</p>
                    <p><span className="font-medium">Local verification:</span> {settings.backup.lastBackupVerified ? 'Passed' : 'Not verified'}</p>
                    <p><span className="font-medium">Off-site copy:</span> {settings.backup.lastBackupOffsiteVerified ? 'Verified' : 'Not verified'}</p>
                    {settings.backup.lastBackupChecksum && <p className="break-all"><span className="font-medium">SHA-256:</span> {settings.backup.lastBackupChecksum}</p>}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={handleRunBackup}
                disabled={backupRunning}
                className="w-full px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {backupRunning ? 'Creating and Verifying Backup...' : 'Run Backup Now'}
              </button>
            </div>
          )}

          <div className="flex gap-3 pt-6 border-t border-gray-200 mt-6">
            <button
              type="button"
              onClick={() => handleSave(activeTab)}
              disabled={saving}
              className="flex-1 px-6 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => handleReset(activeTab)}
              disabled={saving}
              className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              Reset Section
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
