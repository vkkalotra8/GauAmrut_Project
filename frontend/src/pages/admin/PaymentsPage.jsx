import React, { useEffect, useState } from 'react';
import { CreditCard, IndianRupee, Banknote } from 'lucide-react';
import { adminApi } from '../../services/api';

function PaymentsPage() {
  const [mainTab, setMainTab] = useState('ledger');
  const [filters, setFilters] = useState({ status: 'all', method: 'all' });
  const [requestFilter, setRequestFilter] = useState('all');
  const [riskFilter, setRiskFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [requestsLoading, setRequestsLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState({ list: [], summary: {}, pagination: { total: 0, total_pages: 1 } });
  const [requests, setRequests] = useState([]);
  const [pendingRequestCount, setPendingRequestCount] = useState(0);
  const pageSize = 25;

  useEffect(() => {
    const loadPendingBadge = async () => {
      try {
        const response = await adminApi.getPaymentRequests({ status: 'pending' });
        const list = response.data?.requests || [];
        setPendingRequestCount(list.length);
      } catch {
        setPendingRequestCount(0);
      }
    };
    loadPendingBadge();
  }, []);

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

    if (mainTab === 'ledger') {
      load();
    }
  }, [filters, page, mainTab]);

  useEffect(() => {
    const loadRequests = async () => {
      try {
        setRequestsLoading(true);
        setError('');
        const response = await adminApi.getPaymentRequests({ status: requestFilter, risk_level: riskFilter });
        setRequests(response.data?.requests || []);
      } catch (err) {
        setError(err.message || 'Failed to load payment requests');
      } finally {
        setRequestsLoading(false);
      }
    };

    if (mainTab === 'requests') {
      loadRequests();
    }
  }, [mainTab, requestFilter, riskFilter]);

  useEffect(() => {
    if (mainTab !== 'ledger') return undefined;
    let cancelled = false;
    const refreshBadge = async () => {
      try {
        const response = await adminApi.getPaymentRequests({ status: 'pending' });
        if (!cancelled) {
          setPendingRequestCount((response.data?.requests || []).length);
        }
      } catch {
        if (!cancelled) setPendingRequestCount(0);
      }
    };
    refreshBadge();
    return () => {
      cancelled = true;
    };
  }, [mainTab]);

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

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMainTab('ledger')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition ${
            mainTab === 'ledger'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          <CreditCard size={16} />
          Ledger payments
        </button>
        <button
          type="button"
          onClick={() => setMainTab('requests')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium transition ${
            mainTab === 'requests'
              ? 'bg-emerald-600 text-white border-emerald-600'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          <Banknote size={16} />
          Verification queue
          {pendingRequestCount > 0 && mainTab !== 'requests' && (
            <span className="ml-1 px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-900">
              {pendingRequestCount}
            </span>
          )}
        </button>
      </div>

      {mainTab === 'ledger' && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card title="Transactions" value={summary.total_transactions || 0} icon={<CreditCard size={18} />} />
            <Card title="Paid" value={summary.paid_count || 0} />
            <Card title="Partial" value={summary.partial_count || 0} />
            <Card title="Pending" value={summary.pending_count || 0} />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Card title="Outstanding" value={`Rs ${Number(summary.outstanding_total || 0).toLocaleString()}`} />
            <Card title="0-30 days" value={`Rs ${Number(summary.age_0_30 || 0).toLocaleString()}`} />
            <Card title="31-60 days" value={`Rs ${Number(summary.age_31_60 || 0).toLocaleString()}`} />
            <Card title="61-90 days" value={`Rs ${Number(summary.age_61_90 || 0).toLocaleString()}`} />
            <Card title="Over 90 days" value={`Rs ${Number(summary.age_over_90 || 0).toLocaleString()}`} />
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
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
            <div className="ml-auto flex items-center gap-1 text-emerald-700 font-semibold">
              <IndianRupee size={16} />
              <span>{Number(summary.total_collected || 0).toLocaleString()}</span>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
            <table className="w-full min-w-[1120px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <Th>ID</Th>
                  <Th>Customer</Th>
                  <Th>Milkman</Th>
                  <Th>Total</Th>
                  <Th>Paid</Th>
                  <Th>Status</Th>
                  <Th>Method</Th>
                  <Th>Reference</Th>
                  <Th>Receipt</Th>
                  <Th>Date</Th>
                </tr>
              </thead>
              <tbody>
                {!loading && data.list.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-gray-500">
                      No payments found
                    </td>
                  </tr>
                )}
                {data.list.map((p) => (
                  <tr key={p.id} className="border-b border-gray-100">
                    <Td>#{p.id}</Td>
                    <Td>{p.customer_name}</Td>
                    <Td>{p.milkman_name}</Td>
                    <Td>Rs {Number(p.total_amount || 0).toFixed(2)}</Td>
                    <Td>Rs {Number(p.paid_amount || 0).toFixed(2)}</Td>
                    <Td>{p.payment_status}</Td>
                    <Td><span className="capitalize">{String(p.payment_source || p.payment_method).replace('_', ' ')}</span></Td>
                    <Td>{p.reference_id || '-'}</Td>
                    <Td>{p.receipt_number || '-'}</Td>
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
                <span className="px-3 py-1 text-sm text-gray-700">
                  {page} / {totalPages}
                </span>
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
        </>
      )}

      {mainTab === 'requests' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-3">
              Customer-submitted cash, UPI, card, and bank payments remain pending until the milkman confirms receipt.
              This queue provides read-only financial oversight.
            </p>
            <div className="flex flex-wrap gap-3">
              <select value={requestFilter} onChange={(e) => setRequestFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg w-full sm:w-64" aria-label="Filter by status">
                <option value="all">All statuses</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
              <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} className="px-3 py-2 border border-gray-300 rounded-lg w-full sm:w-64" aria-label="Filter by risk">
                <option value="all">All risk levels</option>
                <option value="normal">Normal</option>
                <option value="review">Review</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg overflow-auto">
            <table className="w-full min-w-[1080px]">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <Th>ID</Th>
                  <Th>Customer</Th>
                  <Th>Milkman</Th>
                  <Th>Amount</Th>
                  <Th>Source / reference</Th>
                  <Th>Risk</Th>
                  <Th>Status</Th>
                  <Th>Submitted</Th>
                </tr>
              </thead>
              <tbody>
                {requestsLoading && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      Loading…
                    </td>
                  </tr>
                )}
                {!requestsLoading && requests.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-gray-500">
                      No payment verification requests
                    </td>
                  </tr>
                )}
                {!requestsLoading &&
                  requests.map((r) => (
                    <tr key={r.id} className="border-b border-gray-100">
                      <Td>#{r.id}</Td>
                      <Td>{r.customer_name}</Td>
                      <Td>{r.milkman_name}</Td>
                      <Td>Rs {Number(r.amount || 0).toFixed(2)}</Td>
                      <Td>
                        <p className="capitalize">{String(r.payment_source || 'cash').replace('_', ' ')}</p>
                        <p className="text-xs text-gray-500">{r.reference_id || 'No reference'}</p>
                      </Td>
                      <Td>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${r.risk_level === 'high' ? 'bg-red-100 text-red-700' : r.risk_level === 'review' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-700'}`}>
                          {r.risk_level || 'normal'}
                        </span>
                      </Td>
                      <Td>
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${
                            r.status === 'approved'
                              ? 'bg-green-100 text-green-700'
                              : r.status === 'rejected'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </Td>
                      <Td className="text-sm text-gray-600">
                        {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
                      </Td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Card({ title, value, icon }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex items-center gap-2 text-gray-600 text-sm">
        {icon}
        <span>{title}</span>
      </div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value}</div>
    </div>
  );
}

function Th({ children }) {
  return <th className="text-left px-4 py-3 text-sm font-semibold text-gray-800">{children}</th>;
}
function Td({ children }) {
  return <td className="px-4 py-3 text-sm text-gray-700">{children}</td>;
}

export default PaymentsPage;
