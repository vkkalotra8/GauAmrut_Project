import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';
import FormInput from '../../components/auth/FormInput';
import { CalendarDays, Plus, X } from 'lucide-react';

const today = new Date().toISOString().split('T')[0];

function downloadBlob(blob, fileName) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

const pdfFileName = (customerName, label) => {
  const safeName = String(customerName || 'Customer').trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `${safeName}_${new Date().toISOString().slice(0, 10)}_${label}.pdf`;
};

function RecordsPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({
    total_records: 0,
    total_quantity: 0,
    total_amount: 0,
    current_month_quantity: 0,
    current_month_amount: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [monthFilter, setMonthFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [adjustments, setAdjustments] = useState([]);
  const [scheduleSaving, setScheduleSaving] = useState(false);
  const [scheduleMessage, setScheduleMessage] = useState('');
  const [scheduleForm, setScheduleForm] = useState({
    adjustment_type: 'vacation', start_date: today, end_date: today, shift: 'all', cow_quantity: '', buffalo_quantity: '', note: ''
  });
  const itemsPerPage = 10;

  const getFilterParams = () => {
    const params = {};
    if (monthFilter) {
      const startDate = new Date(`${monthFilter}-01`);
      const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0);
      params.start_date = startDate.toISOString().split('T')[0];
      params.end_date = endDate.toISOString().split('T')[0];
    }
    return params;
  };

  const fetchRecords = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      const params = { page: currentPage, limit: itemsPerPage, ...getFilterParams() };

      const response = await customerApi.getRecords(user.customer_id, params);
      setRecords(response.data?.records || []);
      setSummary(
        response.data?.summary || {
          total_records: 0,
          total_quantity: 0,
          total_amount: 0,
          current_month_quantity: 0,
          current_month_amount: 0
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

  const fetchAdjustments = async () => {
    if (!user?.customer_id) return;
    try {
      const response = await customerApi.getDeliveryAdjustments(user.customer_id);
      setAdjustments(response.data?.adjustments || []);
    } catch (err) {
      setError(err.message || 'Failed to load delivery schedule');
    }
  };

  const submitSchedule = async (event) => {
    event.preventDefault();
    try {
      setScheduleSaving(true);
      setError(null);
      const payload = {
        ...scheduleForm,
        end_date: scheduleForm.adjustment_type === 'extra' ? scheduleForm.start_date : scheduleForm.end_date,
        cow_quantity: Number(scheduleForm.cow_quantity || 0),
        buffalo_quantity: Number(scheduleForm.buffalo_quantity || 0)
      };
      const response = await customerApi.createDeliveryAdjustment(user.customer_id, payload);
      setScheduleMessage(response.message || 'Delivery change scheduled.');
      setScheduleForm({ adjustment_type: 'vacation', start_date: today, end_date: today, shift: 'all', cow_quantity: '', buffalo_quantity: '', note: '' });
      await fetchAdjustments();
    } catch (err) {
      setError(err.message || 'Failed to schedule delivery change');
    } finally {
      setScheduleSaving(false);
    }
  };

  const cancelSchedule = async (adjustmentId) => {
    try {
      setScheduleSaving(true);
      await customerApi.cancelDeliveryAdjustment(user.customer_id, adjustmentId);
      setScheduleMessage('Schedule entry cancelled.');
      await fetchAdjustments();
    } catch (err) {
      setError(err.message || 'Failed to cancel schedule entry');
    } finally {
      setScheduleSaving(false);
    }
  };

  const handleExportPdf = async () => {
    if (!user?.customer_id) return;

    try {
      setPdfLoading(true);
      setError(null);
      const blob = await customerApi.exportRecordsPdf(user.customer_id, getFilterParams());
      downloadBlob(blob, pdfFileName(user.full_name, 'Delivery_Statement'));
    } catch (err) {
      setError(err.message || 'Failed to export PDF statement');
    } finally {
      setPdfLoading(false);
    }
  };

  const handleExportCsv = async () => {
    if (!user?.customer_id) return;

    try {
      setCsvLoading(true);
      setError(null);
      const blob = await customerApi.exportRecordsCsv(user.customer_id, getFilterParams());
      downloadBlob(blob, monthFilter ? `delivery-statement-${monthFilter}.csv` : 'delivery-statement.csv');
    } catch (err) {
      setError(err.message || 'Failed to export CSV statement');
    } finally {
      setCsvLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
    fetchAdjustments();
  }, [user?.customer_id, currentPage, monthFilter]);

  useEffect(() => {
    if (!scheduleMessage) return undefined;
    const timer = window.setTimeout(() => setScheduleMessage(''), 6000);
    return () => window.clearTimeout(timer);
  }, [scheduleMessage]);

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
  const currentMonthAmount = Number(summary.current_month_amount || 0);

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

  if (error && !records.length) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-800 font-medium mb-2">Failed to load records</p>
        <p className="text-red-600 text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-600">
          {error}
        </div>
      )}
      {scheduleMessage && <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-700">{scheduleMessage}</div>}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-5">
          <CalendarDays size={20} className="text-blue-600" />
          <h2 className="text-lg font-bold text-gray-900">Vacation & Extra Milk</h2>
        </div>
        <form onSubmit={submitSchedule} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Request type</label>
              <select value={scheduleForm.adjustment_type} onChange={(e) => setScheduleForm((prev) => ({ ...prev, adjustment_type: e.target.value }))} className="input-field">
                <option value="vacation">Pause delivery</option>
                <option value="extra">Extra milk for one day</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Shift</label>
              <select value={scheduleForm.shift} onChange={(e) => setScheduleForm((prev) => ({ ...prev, shift: e.target.value }))} className="input-field">
                <option value="all">Both shifts</option>
                <option value="morning">Morning</option>
                <option value="evening">Evening</option>
              </select>
            </div>
            <FormInput label={scheduleForm.adjustment_type === 'extra' ? 'Delivery Date' : 'Start Date'} type="date" min={today} value={scheduleForm.start_date} onChange={(e) => setScheduleForm((prev) => ({ ...prev, start_date: e.target.value }))} required />
            {scheduleForm.adjustment_type === 'vacation' && <FormInput label="End Date" type="date" min={scheduleForm.start_date || today} value={scheduleForm.end_date} onChange={(e) => setScheduleForm((prev) => ({ ...prev, end_date: e.target.value }))} required />}
            {scheduleForm.adjustment_type === 'extra' && (
              <>
                <FormInput label="Extra Cow Milk (L)" type="number" min="0" step="0.25" value={scheduleForm.cow_quantity} onChange={(e) => setScheduleForm((prev) => ({ ...prev, cow_quantity: e.target.value }))} placeholder="0" />
                <FormInput label="Extra Buffalo Milk (L)" type="number" min="0" step="0.25" value={scheduleForm.buffalo_quantity} onChange={(e) => setScheduleForm((prev) => ({ ...prev, buffalo_quantity: e.target.value }))} placeholder="0" />
              </>
            )}
          </div>
          <FormInput label="Note (optional)" value={scheduleForm.note} onChange={(e) => setScheduleForm((prev) => ({ ...prev, note: e.target.value }))} placeholder="Message for your milkman" maxLength={255} />
          <button type="submit" disabled={scheduleSaving} className="btn-primary inline-flex items-center gap-2 disabled:opacity-50">
            <Plus size={16} /> {scheduleSaving ? 'Saving...' : 'Add to Schedule'}
          </button>
        </form>

        <div className="mt-6 border-t border-gray-200 pt-4 space-y-2">
          {adjustments.length === 0 ? <p className="text-sm text-gray-500">No scheduled delivery changes.</p> : adjustments.map((item) => (
            <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-gray-200 rounded-lg p-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${item.adjustment_type === 'vacation' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>{item.adjustment_type === 'vacation' ? 'Vacation' : 'Extra milk'}</span>
                  <span className="text-sm font-medium text-gray-900">{item.start_date}{item.end_date !== item.start_date ? ` to ${item.end_date}` : ''}</span>
                  <span className="text-xs capitalize text-gray-500">{item.shift}</span>
                </div>
                {item.adjustment_type === 'extra' && <p className="mt-1 text-sm text-gray-600">Cow +{Number(item.cow_quantity).toFixed(2)}L, Buffalo +{Number(item.buffalo_quantity).toFixed(2)}L</p>}
                {item.note && <p className="mt-1 text-sm text-gray-500">{item.note}</p>}
              </div>
              {item.status === 'active' ? <button type="button" onClick={() => cancelSchedule(item.id)} disabled={scheduleSaving} className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"><X size={15} /> Cancel</button> : <span className="text-xs font-medium text-gray-400">Cancelled</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Delivery History</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Current month (IST)</p>
            <p className="text-2xl font-bold text-blue-600">{currentMonthTotal.toFixed(2)}L</p>
            <p className="text-sm font-semibold text-blue-800 mt-1">Rs {currentMonthAmount.toLocaleString()}</p>
            <p className="text-xs text-gray-500 mt-1">Matches dashboard “This month”</p>
          </div>
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Total quantity {monthFilter ? '(filtered)' : '(all time)'}</p>
            <p className="text-2xl font-bold text-green-600">{totalQuantity.toFixed(2)}L</p>
          </div>
          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <p className="text-sm text-gray-600 mb-1">Total amount {monthFilter ? '(filtered)' : '(all time)'}</p>
            <p className="text-2xl font-bold text-purple-600">Rs {totalAmount.toLocaleString()}</p>
          </div>
        </div>

        <FormInput
          label="Filter by Month"
          type="month"
          value={monthFilter}
          onChange={(e) => {
            setMonthFilter(e.target.value);
            setCurrentPage(1);
          }}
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
                      {(record.fat_percentage != null || record.snf != null) && (
                        <span className="ml-2 text-xs text-gray-500">
                          {record.fat_percentage != null ? `FAT ${Number(record.fat_percentage).toFixed(1)}%` : ''}
                          {record.fat_percentage != null && record.snf != null ? ' / ' : ''}
                          {record.snf != null ? `SNF ${Number(record.snf).toFixed(1)}` : ''}
                        </span>
                      )}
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
          Download your current delivery statement in PDF or CSV format. The export respects the selected month filter.
        </p>

        <div className="flex gap-3 justify-center flex-wrap">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={pdfLoading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {pdfLoading ? 'Preparing PDF...' : 'Download PDF Statement'}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={csvLoading}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {csvLoading ? 'Preparing CSV...' : 'Download CSV Statement'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default RecordsPage;
