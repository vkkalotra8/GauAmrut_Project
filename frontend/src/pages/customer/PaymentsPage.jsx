import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';

/**
 * Customer Payments & Balance Page
 * Shows outstanding balance, payment history, and available guidance
 */
function PaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    pending_balance: 0,
    total_paid: 0,
    months_with_balance: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const [statusFilter, setStatusFilter] = useState('');
  const itemsPerPage = 5;

  const fetchPayments = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      setError(null);
      const params = { page: currentPage, limit: itemsPerPage };
      if (statusFilter) params.status = statusFilter;

      const response = await customerApi.getPayments(user.customer_id, params);
      setPayments(response.data?.payments || []);
      setSummary(
        response.data?.summary || {
          pending_balance: 0,
          total_paid: 0,
          months_with_balance: 0
        }
      );
      setPagination(response.data?.pagination || {});
    } catch (err) {
      console.error('Error fetching payments:', err);
      setError(err.message || 'Failed to load payments');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const pendingBalance = Number(summary.pending_balance || 0);
  const totalPaid = Number(summary.total_paid || 0);
  const monthsWithBalance = Number(summary.months_with_balance || 0);

  useEffect(() => {
    fetchPayments();
  }, [user?.customer_id, currentPage, statusFilter]);

  useEffect(() => {
    if (!user?.customer_id) return undefined;

    const intervalId = setInterval(() => {
      fetchPayments(true);
    }, 10000);

    const handleFocusRefresh = () => fetchPayments(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.customer_id, currentPage, statusFilter]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading payments...</p>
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
      <div className="bg-gradient-to-r from-red-500 to-red-700 rounded-lg p-8 text-white shadow-lg">
        <p className="text-red-100 text-sm font-medium mb-1">Outstanding Balance</p>
        <p className="text-4xl font-bold mb-2">Rs {pendingBalance.toLocaleString()}</p>
        <p className="text-red-100 text-sm mb-4">This reflects your current recorded unpaid balance.</p>
        <p className="text-xs text-red-100/90">
          Online payment collection is not enabled in this screen yet. Please use the payment instructions confirmed by your milkman.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <p className="text-sm text-gray-600 mb-2">Total Outstanding</p>
          <p className="text-3xl font-bold text-red-600">Rs {pendingBalance.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-2">Current due</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <p className="text-sm text-gray-600 mb-2">Total Paid (Lifetime)</p>
          <p className="text-3xl font-bold text-green-600">Rs {totalPaid.toLocaleString()}</p>
          <p className="text-xs text-gray-500 mt-2">All payments</p>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <p className="text-sm text-gray-600 mb-2">Months With Balance</p>
          <p className="text-3xl font-bold text-amber-600">{monthsWithBalance}</p>
          <p className="text-xs text-gray-500 mt-2">Pending payment</p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">How to Pay</h3>
        <p className="text-sm text-gray-600 mb-4">
          Payment modes below are informational only. Please confirm the final account or UPI details directly with your milkman before sending payment.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InfoCard
            title="Bank Transfer"
            body="Bank account details are managed offline by your milkman. Ask for the latest account number and IFSC before paying."
            action="Confirm Details Offline"
          />
          <InfoCard
            title="UPI"
            body="UPI details may vary by milkman. Request the correct UPI ID before transferring money."
            action="UPI Not Connected Here"
          />
          <InfoCard
            title="Card Payment"
            body="Card checkout has not been enabled for this customer portal yet. Use a supported offline or direct payment method for now."
            action="Coming Soon"
          />
          <InfoCard
            title="Direct Payment"
            body="You can still coordinate cash, cheque, or direct collection directly with your milkman."
            action="Coordinate Directly"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900">Payment History</h3>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Payments</option>
            <option value="pending">Pending</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Date</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Payment Method</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Amount</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-8 text-center text-gray-500">
                    No payments found
                  </td>
                </tr>
              ) : (
                payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      {new Date(payment.payment_date || payment.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">{payment.payment_method || 'N/A'}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                      Rs {parseFloat(payment.paid_amount || 0).toFixed(2)}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
                          payment.payment_status === 'paid'
                            ? 'bg-green-100 text-green-700'
                            : payment.payment_status === 'partial'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-yellow-100 text-yellow-700'
                        }`}
                      >
                        {payment.payment_status?.charAt(0).toUpperCase() + payment.payment_status?.slice(1)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (
          <div className="border-t border-gray-200 mt-4 pt-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                Previous
              </button>

              {Array.from({ length: Math.min(pagination.totalPages, 5) }, (_, i) => {
                const page = i + 1 + Math.max(0, currentPage - 3);
                if (page > pagination.totalPages) return null;
                return (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`px-3 py-1 rounded font-medium ${
                      currentPage === page
                        ? 'bg-blue-600 text-white'
                        : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}

              <button
                onClick={() => setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                disabled={currentPage === pagination.totalPages}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Payment Trend</h3>
        <p className="text-sm text-gray-600">
          Historical payment charts are not connected to live reporting in this view yet. Use the payment history table above for accurate current records.
        </p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Download Documents</h3>
        <p className="text-gray-600 mb-4">Downloadable payment documents are not enabled from this page yet.</p>

        <div className="flex gap-3 justify-center flex-wrap">
          <button disabled className="px-4 py-2 bg-gray-100 text-gray-500 rounded-lg font-medium cursor-not-allowed">
            Invoice Export Unavailable
          </button>
          <button disabled className="px-4 py-2 border border-gray-200 rounded-lg text-gray-500 font-medium cursor-not-allowed">
            Payment Statement Unavailable
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoCard({ title, body, action }) {
  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition">
      <h4 className="font-medium text-gray-900 mb-2">{title}</h4>
      <p className="text-sm text-gray-600 mb-3">{body}</p>
      <button disabled className="w-full px-3 py-2 bg-gray-100 text-gray-500 rounded font-medium text-sm cursor-not-allowed">
        {action}
      </button>
    </div>
  );
}

export default PaymentsPage;
