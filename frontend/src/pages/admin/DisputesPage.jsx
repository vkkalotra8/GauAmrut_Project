import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { adminApi } from '../../services/api';

function DisputesPage() {
  const [status, setStatus] = useState('all');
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
        const response = await adminApi.getDisputes({ status, page, limit: pageSize });
        setData(response.data || { list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
      } catch (err) {
        setError(err.message || 'Failed to load disputes');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [status, page]);

  useEffect(() => {
    setPage(1);
  }, [status]);

  const summary = data.summary || {};
  const total = data.pagination?.total || 0;
  const totalPages = data.pagination?.total_pages || 1;
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-6">
      {error && <div className="p-3 border border-red-200 bg-red-50 text-red-700 rounded-lg">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card title="Total" value={summary.total_disputes || 0} />
        <Card title="Open" value={summary.open_count || 0} />
        <Card title="Under Review" value={summary.under_review_count || 0} />
        <Card title="Resolved" value={summary.resolved_count || 0} />
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg">
          <option value="all">All Status</option>
          <option value="open">Open</option>
          <option value="under_review">Under Review</option>
          <option value="resolved">Resolved</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
        <table className="w-full min-w-[900px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-200">
              <Th>ID</Th>
              <Th>Type</Th>
              <Th>Customer</Th>
              <Th>Milkman</Th>
              <Th>Status</Th>
              <Th>Created</Th>
              <Th>Description</Th>
            </tr>
          </thead>
          <tbody>
            {!loading && data.list.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No disputes found</td></tr>
            )}
            {data.list.map((d) => (
              <tr key={d.id} className="border-b border-gray-100">
                <Td>#{d.id}</Td>
                <Td>{d.dispute_type}</Td>
                <Td>{d.customer_name}</Td>
                <Td>{d.milkman_name}</Td>
                <Td>{d.status}</Td>
                <Td>{d.created_at ? new Date(d.created_at).toLocaleDateString() : '-'}</Td>
                <Td>{d.description}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Showing {startIndex} to {endIndex} of {total} disputes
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
      <div className="text-xs text-gray-500 flex items-center gap-2"><AlertTriangle size={14} /> Real-time dispute data from `disputes` table.</div>
    </div>
  );
}

function Card({ title, value }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="text-sm text-gray-600">{title}</div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value}</div>
    </div>
  );
}

function Th({ children }) { return <th className="text-left px-4 py-3 text-sm font-semibold text-gray-800">{children}</th>; }
function Td({ children }) { return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>; }

export default DisputesPage;
