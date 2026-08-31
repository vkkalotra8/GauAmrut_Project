import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { adminApi } from '../../services/api';

const roleLabels = {
  super_admin: 'Super Admin',
  operations: 'Operations',
  finance: 'Finance',
  support: 'Support'
};

function AccessControlPage() {
  const [admins, setAdmins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [notice, setNotice] = useState({ type: '', message: '' });

  const loadAccess = async () => {
    try {
      setLoading(true);
      const response = await adminApi.getAccessControl();
      setAdmins(response.data?.admins || []);
      setRoles(response.data?.roles || []);
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'Failed to load administrator access.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAccess(); }, []);

  const updateRole = async (adminId, adminRole) => {
    try {
      setSavingId(adminId);
      setNotice({ type: '', message: '' });
      const response = await adminApi.updateAdminRole(adminId, { admin_role: adminRole });
      setAdmins((current) => current.map((admin) => admin.id === adminId ? { ...admin, ...response.data } : admin));
      setNotice({ type: 'success', message: response.message || 'Administrator role updated.' });
    } catch (error) {
      setNotice({ type: 'error', message: error.message || 'Failed to update administrator role.' });
    } finally {
      setSavingId(null);
    }
  };

  if (loading) return <div className="text-gray-600">Loading access control...</div>;

  return (
    <div className="space-y-6">
      <div className="border-b border-gray-200 pb-5">
        <div className="flex items-center gap-3">
          <ShieldCheck className="text-emerald-700" size={26} />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Access Control</h1>
            <p className="mt-1 text-sm text-gray-600">Assign least-privilege roles to administrator accounts.</p>
          </div>
        </div>
      </div>

      {notice.message && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'}`}>
          {notice.message}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr><th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-600">Administrator</th><th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-600">Access Role</th><th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-600">Permissions</th><th className="px-5 py-3 text-left text-xs font-semibold uppercase text-gray-600">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {admins.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-5 py-4"><p className="font-medium text-gray-900">{admin.email}</p><p className="mt-1 text-xs text-gray-500">User #{admin.id}</p></td>
                  <td className="px-5 py-4">
                    <select value={admin.admin_role} disabled={savingId === admin.id} onChange={(event) => updateRole(admin.id, event.target.value)} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100">
                      {roles.map((role) => <option key={role.role} value={role.role}>{roleLabels[role.role] || role.role}</option>)}
                    </select>
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">{admin.permissions.length} granted</td>
                  <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${admin.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{admin.is_active ? 'Active' : 'Inactive'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {roles.map((role) => (
          <div key={role.role} className="border-l-4 border-emerald-700 bg-white px-5 py-4 shadow-sm">
            <h2 className="font-semibold text-gray-900">{roleLabels[role.role] || role.role}</h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">{role.permissions.join(', ')}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default AccessControlPage;
