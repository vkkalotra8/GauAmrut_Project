import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';
import FormInput from '../../components/auth/FormInput';

/**
 * Customer Delivery History Page
 * Shows all milk deliveries from the milkman
 */
function RecordsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    total_records: 0,
    total_quantity: 0,
    total_amount: 0,
    current_month_quantity: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [monthFilter, setMonthFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const itemsPerPage = 10;

  const fetchRecords = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      const params = { page: currentPage, limit: itemsPerPage };

      if (monthFilter) {
        const startDate = new Date(`${monthFilter}-01`);
        const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
        params.start_date = startDate.toISOString().split('T')[0];
        params.end_date = endDate.toISOString().split('T')[0];
      }

      const response = await customerApi.getRecords(user.customer_id, params);
      setRecords(response.data?.records || []);
      setSummary(
        response.data?.summary || {
          total_records: 0,
          total_quantity: 0,
          total_amount: 0,
          current_month_quantity: 0
        }
      );
      setPagination(response.data?.pagination || null);
      setError(null);
    } catch (err) {
      console.error('Failed to fetch records:', err);
      setError(err.message || 'Failed to load delivery records');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, [user?.customer_id, currentPage, monthFilter]);

  useEffect(() => {
    if (!user?.customer_id) return undefined;

    const intervalId = setInterval(() => {
      fetchRecords(true);
    }, 10000);

    const handleFocusRefresh = () => fetchRecords(true);
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [user?.customer_id, currentPage, monthFilter]);

  const totalQuantity = Number(summary.total_quantity || 0);
  const totalAmount = Number(summary.total_amount || 0);
  const currentMonthTotal = Number(summary.current_month_quantity || 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading delivery records...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-800 font-medium mb-2">Failed to load records</p>
        <p className="text-red-600 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Delivery History</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Current Month</p>
            <p className="text-2xl font-bold text-blue-600">{currentMonthTotal}L</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Total Quantity</p>
            <p className="text-2xl font-bold text-green-600">{totalQuantity.toFixed(1)}L</p>
          </div>
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Total Amount</p>
            <p className="text-2xl font-bold text-purple-600">Rs {totalAmount.toLocaleString()}</p>
          </div>
        </div>

        <FormInput
          label="Filter by Month"
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
        />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Date & Shift</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Quantity & Type</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Rate</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Amount</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {records.length > 0 ? (
                records.map((record) => (
                  <tr key={record.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 font-medium text-gray-900">
                      {new Date(record.record_date).toLocaleDateString()}
                      <span className="ml-2 text-xs text-gray-500 capitalize">({record.shift})</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full font-medium">
                        {parseFloat(record.quantity_liters).toFixed(1)}L
                      </span>
                      <span className="ml-2 text-xs text-gray-500 capitalize">({record.milk_type})</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-sm text-gray-600">
                        Rs {parseFloat(record.rate_per_liter).toFixed(2)}/L
                      </span>
                    </td>
                    <td className="px-6 py-4 font-semibold text-gray-900">Rs {parseFloat(record.total_amount).toFixed(2)}</td>
                    <td className="px-6 py-4 text-gray-600 text-sm">{record.notes || '-'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-gray-500">
                    No deliveries found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {pagination && pagination.totalPages > 1 && (
          <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total records)
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                Previous
              </button>

              <span className="px-3 py-1 text-gray-700">
                Page {currentPage} of {pagination.totalPages}
              </span>

              <button
                onClick={() => setCurrentPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                disabled={currentPage === pagination.totalPages}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Records Summary</h3>
        <div className="space-y-2 text-sm text-gray-600">
          <p>Total records: <span className="font-semibold text-gray-900">{summary.total_records || 0}</span></p>
          <p>Total quantity: <span className="font-semibold text-gray-900">{totalQuantity.toFixed(2)}L</span></p>
          <p>Total amount: <span className="font-semibold text-gray-900">Rs {totalAmount.toFixed(2)}</span></p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Download Statement</h3>
        <p className="text-gray-600 mb-4">
          Statement exports are not connected on this page yet. Please request a report from your milkman if needed.
        </p>

        <div className="flex gap-3 justify-center">
          <button disabled className="px-4 py-2 bg-gray-100 text-gray-500 rounded-lg font-medium cursor-not-allowed">
            PDF Export Unavailable
          </button>
          <button disabled className="px-4 py-2 border border-gray-200 rounded-lg text-gray-500 font-medium cursor-not-allowed">
            CSV Export Unavailable
          </button>
        </div>
      </div>
    </div>
  );
}

export default RecordsPage;
