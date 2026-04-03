import React, { useEffect, useState } from 'react';
import { CreditCard, IndianRupee } from 'lucide-react';
import { adminApi } from '../../services/api';

function PaymentsPage() {
  const [filters, setFilters] = useState({ status: 'all', method: 'all' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
  const pageSize = 25;

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await adminApi.getPayments({ ...filters, page, limit: pageSize });
        setData(response.data || { list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
      } catch (err) {
        setError(err.message || 'Failed to load payments');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [filters, page]);

  useEffect(() => {
    setPage(1);
  }, [filters.status, filters.method]);

  const summary = data.summary || {};
  const total = data.pagination?.total || 0;
  const totalPages = data.pagination?.total_pages || 1;
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card title="Transactions" value={summary.total_transactions || 0} icon={<CreditCard size={18} />} />
        <Card title="Paid" value={summary.paid_count || 0} />
        <Card title="Partial" value={summary.partial_count || 0} />
        <Card title="Pending" value={summary.pending_count || 0} />
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 flex flex-wrap items-center gap-3">
        <select
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
          className="px-3 py-2 border border-gray-300 rounded-lg"
        >
          <option value="all">All Status</option>
          <option value="paid">Paid</option>
          <option value="partial">Partial</option>
          <option value="pending">Pending</option>
        </select>
        <select
          value={filters.method}
          onChange={(e) => setFilters((p) => ({ ...p, method: e.target.value }))}
          className="px-3 py-2 border border-gray-300 rounded-lg"
        >
          <option value="all">All Methods</option>
          <option value="cash">Cash</option>
          <option value="online">Online</option>
          <option value="other">Other</option>
        </select>
        <div className="ml-auto flex items-center gap-1 text-emerald-700 font-semibold">
          <IndianRupee size={16} />
          <span>{Number(summary.total_collected || 0).toLocaleString()}</span>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <Th>ID</Th>
              <Th>Customer</Th>
              <Th>Milkman</Th>
              <Th>Total</Th>
              <Th>Paid</Th>
              <Th>Status</Th>
              <Th>Method</Th>
              <Th>Date</Th>
            </tr>
          </thead>
          <tbody>
            {!loading && data.list.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No payments found</td></tr>
            )}
            {data.list.map((p) => (
              <tr key={p.id} className="border-b border-gray-100">
                <Td>#{p.id}</Td>
                <Td>{p.customer_name}</Td>
                <Td>{p.milkman_name}</Td>
                <Td>Rs {Number(p.total_amount || 0).toFixed(2)}</Td>
                <Td>Rs {Number(p.paid_amount || 0).toFixed(2)}</Td>
                <Td>{p.payment_status}</Td>
                <Td>{p.payment_method}</Td>
                <Td>{p.payment_date ? new Date(p.payment_date).toLocaleDateString() : '-'}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {total > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing {startIndex} to {endIndex} of {total} payments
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

export default PaymentsPage;
