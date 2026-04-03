import React, { useEffect, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import { adminApi } from '../../services/api';

function ActivityLogPage() {
  const [filters, setFilters] = useState({ search: '', module: 'all' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], pagination: { total: 0 } });
  const pageSize = 30;

  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getActivityLogs({ ...filters, page, limit: pageSize });
        setData(response.data || { list: [], pagination: { total: 0 } });
      } catch (err) {
        setError(err.message || 'Failed to load activity logs');
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(id);
  }, [filters, page]);

  useEffect(() => {
    setPage(1);
  }, [filters.search, filters.module]);

  const total = data.pagination?.total || 0;
  const totalPages = data.pagination?.total_pages || 1;
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}

      <div className="bg-white border border-gray-200 rounded-lg p-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-gray-700"><Activity size={16} /> Total Logs: <b>{data.pagination?.total || 0}</b></div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3 text-gray-400" />
          <input
            value={filters.search}
            onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
            placeholder="Search by action, email..."
            className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg"
          />
        </div>
        <select
          value={filters.module}
          onChange={(e) => setFilters((p) => ({ ...p, module: e.target.value }))}
          className="px-3 py-2 border border-gray-300 rounded-lg"
        >
          <option value="all">All Modules</option>
          <option value="payment">payment</option>
          <option value="product">product</option>
          <option value="dispute">dispute</option>
          <option value="customer">customer</option>
          <option value="milk_record">milk_record</option>
        </select>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <Th>ID</Th>
              <Th>User</Th>
              <Th>Role</Th>
              <Th>Action</Th>
              <Th>Module</Th>
              <Th>IP</Th>
              <Th>Time</Th>
            </tr>
          </thead>
          <tbody>
            {!loading && data.list.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No activity logs found</td></tr>
            )}
            {data.list.map((x) => (
              <tr key={x.id} className="border-b border-gray-100">
                <Td>#{x.id}</Td>
                <Td>{x.user_email}</Td>
                <Td>{x.user_role}</Td>
                <Td>{x.action}</Td>
                <Td>{x.module}</Td>
                <Td>{x.ip_address || '-'}</Td>
                <Td>{x.created_at ? new Date(x.created_at).toLocaleString() : '-'}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing {startIndex} to {endIndex} of {total} activity logs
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

function Th({ children }) { return <th className="text-left px-4 py-3 text-sm font-semibold text-gray-800">{children}</th>; }
function Td({ children }) { return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>; }

export default ActivityLogPage;
