import React, { useEffect, useState } from 'react';
import { Search, Users, Shield, UserCheck } from 'lucide-react';
import { adminApi } from '../../services/api';

function UsersPage() {
  const [filters, setFilters] = useState({ search: '', role: 'all', status: 'all' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], pagination: { page: 1, total: 0 } });
  const pageSize = 25;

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

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}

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
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <Th>Email</Th>
              <Th>Role</Th>
              <Th>Name</Th>
              <Th>Mobile</Th>
              <Th>Business</Th>
              <Th>Status</Th>
              <Th>Created</Th>
            </tr>
          </thead>
          <tbody>
            {!loading && data.list.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No users found</td></tr>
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
                <Td>{u.created_at ? new Date(u.created_at).toLocaleDateString() : '-'}</Td>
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
    </div>
  );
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
