import React, { useEffect, useState } from 'react';
import { Search, Users, Shield, UserCheck, SlidersHorizontal, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useSelector } from 'react-redux';
import { adminApi } from '../../services/api';

function UsersPage() {
  const user = useSelector((state) => state.auth.user);
  const [filters, setFilters] = useState({ search: '', role: 'all', status: 'all' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], pagination: { page: 1, total: 0 } });
  const [selectedUser, setSelectedUser] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [notice, setNotice] = useState({ type: '', message: '' });
  const [subscriptionStatus, setSubscriptionStatus] = useState('active');
  const pageSize = 25;
  const canManage = !user?.admin_role || user.admin_role === 'super_admin' || user.permissions?.includes('users.manage');

  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getUsers({ ...filters, page, limit: pageSize });
        setData(response.data || { list: [], pagination: { page: 1, total: 0 } });
      } catch (err) {
        setError(err.message || 'Failed to load users');
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(id);
  }, [filters, page]);

  useEffect(() => {
    setPage(1);
  }, [filters.search, filters.role, filters.status]);

  const total = data.pagination?.total || 0;
  const milkmen = data.list.filter((x) => x.role === 'milkman').length;
  const customers = data.list.filter((x) => x.role === 'customer').length;
  const totalPages = data.pagination?.total_pages || 1;
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  const openLifecycle = (target) => {
    setSelectedUser(target);
    setSubscriptionStatus(target.profile?.subscription_status || 'active');
    setNotice({ type: '', message: '' });
  };

  const runLifecycleAction = async (action, extra = {}) => {
    if (!selectedUser) return;
    try {
      setActionLoading(true);
      setNotice({ type: '', message: '' });
      const response = await adminApi.updateUserLifecycle(selectedUser.id, { action, ...extra });
      const updated = response.data;
      setSelectedUser(updated);
      setData((current) => ({ ...current, list: current.list.map((entry) => entry.id === updated.id ? updated : entry) }));
      setNotice({ type: 'success', message: response.message || 'User updated successfully.' });
    } catch (err) {
      setNotice({ type: 'error', message: err.message || 'Failed to update user.' });
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}
      {notice.message && !selectedUser && <div className={`rounded-lg border p-3 ${notice.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'}`}>{notice.message}</div>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card title="Users (filtered)" value={total} icon={<Users size={18} />} />
        <Card title="Milkmen (current list)" value={milkmen} icon={<Shield size={18} />} />
        <Card title="Customers (current list)" value={customers} icon={<UserCheck size={18} />} />
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <input
              value={filters.search}
              onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
              placeholder="Search email, name, mobile..."
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          <select
            value={filters.role}
            onChange={(e) => setFilters((p) => ({ ...p, role: e.target.value }))}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="milkman">Milkman</option>
            <option value="customer">Customer</option>
          </select>
          <select
            value={filters.status}
            onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
            className="px-3 py-2 border border-gray-300 rounded-lg"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
        <table className="w-full min-w-[1250px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <Th>Email</Th>
              <Th>Role</Th>
              <Th>Name</Th>
              <Th>Mobile</Th>
              <Th>Business</Th>
              <Th>Status</Th>
              <Th>Verification</Th>
              <Th>Lifecycle</Th>
              <Th>Created</Th>
              {canManage && <Th><span className="sr-only">Actions</span></Th>}
            </tr>
          </thead>
          <tbody>
            {!loading && data.list.length === 0 && (
              <tr><td colSpan={canManage ? 10 : 9} className="px-4 py-8 text-center text-gray-500">No users found</td></tr>
            )}
            {data.list.map((u) => (
              <tr key={u.id} className="border-b border-gray-100">
                <Td>{u.email}</Td>
                <Td>{u.role}</Td>
                <Td>{u.profile?.name || '-'}</Td>
                <Td>{u.profile?.mobile || '-'}</Td>
                <Td>{u.profile?.business_name || '-'}</Td>
                <Td>
                  <span className={`px-2 py-1 rounded text-xs ${u.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                    {u.status}
                  </span>
                </Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    <VerificationBadge label="Email" verified={u.email_verified} />
                    <VerificationBadge label="Mobile" verified={u.mobile_verified} />
                  </div>
                </Td>
                <Td>
                  <div className="space-y-1 text-xs">
                    {u.role === 'milkman' && <span className="block capitalize text-gray-700">Subscription: {u.profile?.subscription_status || '-'}</span>}
                    {u.role === 'customer' && <span className={`block ${u.profile?.customer_removed ? 'font-medium text-red-700' : 'text-gray-600'}`}>{u.profile?.customer_removed ? 'Removed' : u.profile?.customer_active ? 'Deliveries active' : 'Deliveries inactive'}</span>}
                    {u.duplicate_mobile && <span className="inline-flex items-center gap-1 font-medium text-amber-700"><AlertTriangle size={12} /> Duplicate mobile</span>}
                  </div>
                </Td>
                <Td>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}</Td>
                {canManage && <Td>{u.role === 'admin' ? <span className="text-xs text-gray-500">Access Control</span> : <button type="button" onClick={() => openLifecycle(u)} className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50" title={`Manage ${u.email}`} aria-label={`Manage ${u.email}`}><SlidersHorizontal size={16} /></button>}</Td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing {startIndex} to {endIndex} of {total} users
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page === 1}
              className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-3 py-1 text-sm text-gray-700">{page} / {totalPages}</span>
            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page === totalPages}
              className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedUser(null); }}>
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-gray-200 px-5 py-4">
              <div><h2 className="text-lg font-semibold text-gray-900">User Lifecycle</h2><p className="mt-1 text-sm text-gray-600">{selectedUser.email}</p></div>
              <button type="button" onClick={() => setSelectedUser(null)} className="rounded-md p-2 text-gray-500 hover:bg-gray-100" aria-label="Close user lifecycle"><X size={18} /></button>
            </div>

            <div className="space-y-5 p-5">
              {notice.message && <div className={`rounded-lg border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'}`}>{notice.message}</div>}

              <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                <Detail label="Name" value={selectedUser.profile?.name} />
                <Detail label="Role" value={selectedUser.role} />
                <Detail label="Mobile" value={selectedUser.profile?.mobile} />
                <Detail label="Status" value={selectedUser.status} />
                {selectedUser.profile?.business_name && <Detail label="Business" value={selectedUser.profile.business_name} />}
                {selectedUser.profile?.milkman_code && <Detail label="Milkman Code" value={selectedUser.profile.milkman_code} />}
                {selectedUser.profile?.address && <Detail label="Address" value={selectedUser.profile.address} />}
                {selectedUser.profile?.preferred_language && <Detail label="Language" value={selectedUser.profile.preferred_language} />}
              </div>

              {selectedUser.duplicate_mobile && <div className="flex gap-3 border-l-4 border-amber-500 bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertTriangle className="shrink-0" size={18} /><span>This mobile number appears on more than one {selectedUser.role} profile. Confirm the identity before making changes.</span></div>}

              <section className="border-t border-gray-200 pt-5">
                <h3 className="text-sm font-semibold text-gray-900">Account Access</h3>
                <div className="mt-3 flex flex-wrap gap-3">
                  {selectedUser.status === 'active'
                    ? <button type="button" disabled={actionLoading || selectedUser.role === 'admin'} onClick={() => runLifecycleAction('suspend')} className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">Suspend Account</button>
                    : <button type="button" disabled={actionLoading || selectedUser.role === 'admin' || selectedUser.profile?.customer_removed} onClick={() => runLifecycleAction('activate')} className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50">Activate Account</button>}
                  {selectedUser.role === 'customer' && selectedUser.profile?.customer_removed && <button type="button" disabled={actionLoading} onClick={() => runLifecycleAction('restore_customer')} className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 disabled:opacity-50">Restore Customer</button>}
                </div>
              </section>

              <section className="border-t border-gray-200 pt-5">
                <h3 className="text-sm font-semibold text-gray-900">Identity Verification</h3>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" disabled={actionLoading || selectedUser.email_verified || selectedUser.role === 'admin'} onClick={() => runLifecycleAction('verify_email')} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50">{selectedUser.email_verified ? 'Email Verified' : 'Verify Email'}</button>
                  <button type="button" disabled={actionLoading || selectedUser.mobile_verified || selectedUser.role === 'admin'} onClick={() => runLifecycleAction('verify_mobile')} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-50">{selectedUser.mobile_verified ? 'Mobile Verified' : 'Verify Mobile'}</button>
                </div>
              </section>

              {selectedUser.role === 'milkman' && (
                <section className="border-t border-gray-200 pt-5">
                  <h3 className="text-sm font-semibold text-gray-900">Subscription</h3>
                  <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                    <select value={subscriptionStatus} onChange={(event) => setSubscriptionStatus(event.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm"><option value="active">Active</option><option value="inactive">Inactive</option><option value="expired">Expired</option></select>
                    <button type="button" disabled={actionLoading || subscriptionStatus === selectedUser.profile?.subscription_status} onClick={() => runLifecycleAction('set_subscription', { subscription_status: subscriptionStatus })} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50">Apply Subscription</button>
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function VerificationBadge({ label, verified }) {
  return <span className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs ${verified ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{verified && <CheckCircle2 size={12} />}{label}: {verified ? 'Yes' : 'No'}</span>;
}

function Detail({ label, value }) {
  return <div><p className="text-xs font-semibold uppercase text-gray-500">{label}</p><p className="mt-1 text-sm text-gray-900">{value || '-'}</p></div>;
}

function Card({ title, value, icon }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex items-center gap-2 text-gray-600 text-sm">{icon}<span>{title}</span></div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value}</div>
    </div>
  );
}

function Th({ children }) { return <th className="text-left px-4 py-3 text-sm font-semibold text-gray-800">{children}</th>; }
function Td({ children }) { return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>; }

export default UsersPage;
