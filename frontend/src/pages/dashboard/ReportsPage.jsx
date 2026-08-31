import React, { useEffect, useMemo, useState } from 'react';
import LoadingButton from '../../components/auth/LoadingButton';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi, reportsApi } from '../../services/api';

function ReportsPage() {
  const { user } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [allCustomersReport, setAllCustomersReport] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [pdfLoadingAll, setPdfLoadingAll] = useState(false);
  const [pdfLoadingCustomer, setPdfLoadingCustomer] = useState(false);

  const loadReports = async () => {
    if (!user?.milkman_id) return;
    try {
      setLoading(true);
      setError('');
      const [summaryRes, allRes] = await Promise.all([
        reportsApi.getMonthlySummary(user.milkman_id, { month, year }),
        reportsApi.getAllCustomerReports(user.milkman_id, { month, year })
      ]);
      setSummary(summaryRes.data || null);
      setAllCustomersReport(allRes.data?.reports || []);
    } catch (err) {
      setError(err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, [user?.milkman_id, month, year]);

  useEffect(() => {
    const loadCustomers = async () => {
      if (!user?.milkman_id) return;
      try {
        const response = await milkmanApi.getCustomers(user.milkman_id, { status: 'active' });
        const list = response.data?.customers || [];
        setCustomers(list);
        if (!selectedCustomerId && list.length > 0) {
          setSelectedCustomerId(String(list[0].id));
        }
      } catch (_err) {
        // Keep reports usable even if customer list fails to load.
      }
    };

    loadCustomers();
  }, [user?.milkman_id]);

  const downloadBlob = (blob, fileName) => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const pdfFileName = (customerName, label) => {
    const safeName = String(customerName || 'All Customers').trim().replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    return `${safeName}_${new Date().toISOString().slice(0, 10)}_${label}.pdf`;
  };

  const handleExportAllCustomersPdf = async () => {
    if (!user?.milkman_id) return;
    try {
      setPdfLoadingAll(true);
      setError('');
      const blob = await reportsApi.exportPDFBlob(user.milkman_id, {
        report_type: 'monthly_summary',
        month,
        year
      });
      downloadBlob(blob, pdfFileName('All Customers', 'Monthly_Summary'));
    } catch (err) {
      setError(err.message || 'Failed to export all customers PDF');
    } finally {
      setPdfLoadingAll(false);
    }
  };

  const handleExportCustomerPdf = async () => {
    if (!user?.milkman_id || !selectedCustomerId) return;
    try {
      setPdfLoadingCustomer(true);
      setError('');
      const blob = await reportsApi.exportPDFBlob(user.milkman_id, {
        report_type: 'customer_monthly',
        customer_id: selectedCustomerId,
        month,
        year
      });
      const selectedCustomer = customers.find((customer) => String(customer.id) === String(selectedCustomerId));
      downloadBlob(blob, pdfFileName(selectedCustomer?.full_name, 'Monthly_Report'));
    } catch (err) {
      setError(err.message || 'Failed to export customer PDF');
    } finally {
      setPdfLoadingCustomer(false);
    }
  };

  const topCustomers = useMemo(
    () =>
      [...allCustomersReport]
        .map((entry) => ({
          id: entry?.customer?.id,
          name: entry?.customer?.name || 'Unknown',
          quantity: Number(entry?.itemized?.summary?.totalQuantity || 0),
          amount: Number(entry?.itemized?.summary?.totalAmount || 0)
        }))
        .sort((a, b) => b.quantity - a.quantity)
        .slice(0, 8),
    [allCustomersReport]
  );

  return (
    <div className="space-y-6">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>}

      <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-lg p-8 text-white">
        <h1 className="text-3xl font-bold mb-2">Reports</h1>
        <p className="text-blue-100">Monthly summary and customer-wise analytics</p>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Select Reporting Period</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Month</label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Year</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            />
          </div>
          <div className="flex items-end">
            <LoadingButton type="button" loading={loading} onClick={loadReports} className="w-full">
              Refresh
            </LoadingButton>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <LoadingButton
              type="button"
              loading={pdfLoadingAll}
              onClick={handleExportAllCustomersPdf}
              className="w-full"
            >
              Download Monthly Summary PDF
            </LoadingButton>
          </div>
          <div className="md:col-span-1">
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              <option value="">Select customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.full_name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-1">
            <LoadingButton
              type="button"
              loading={pdfLoadingCustomer}
              onClick={handleExportCustomerPdf}
              className="w-full"
              disabled={!selectedCustomerId}
            >
              Download Customer PDF
            </LoadingButton>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Summary title="Total Quantity" value={`${Number(summary?.milkStatistics?.totalQuantity || 0).toFixed(2)}L`} tone="blue" />
        <Summary title="Total Amount" value={`Rs ${Number(summary?.milkStatistics?.totalAmount || 0).toLocaleString()}`} tone="green" />
        <Summary title="Collected" value={`Rs ${Number(summary?.paymentStatistics?.totalCollected || 0).toLocaleString()}`} tone="purple" />
        <Summary title="Outstanding" value={`Rs ${Number(summary?.financialSummary?.outstanding || 0).toLocaleString()}`} tone="amber" />
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Top Customers by Volume</h3>
        <div className="space-y-3">
          {topCustomers.length ? topCustomers.map((customer) => (
            <div key={customer.id || customer.name}>
              <div className="flex justify-between mb-1">
                <p className="text-sm font-medium text-gray-700">{customer.name}</p>
                <p className="text-sm font-medium text-gray-900">{customer.quantity.toFixed(2)}L</p>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full"
                  style={{
                    width: `${topCustomers[0]?.quantity ? (customer.quantity / topCustomers[0].quantity) * 100 : 0}%`
                  }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Rs {customer.amount.toFixed(2)}</p>
            </div>
          )) : <p className="text-sm text-gray-500">No customer report data available.</p>}
        </div>
      </div>
    </div>
  );
}

function Summary({ title, value, tone }) {
  const tones = {
    blue: 'bg-blue-50 border-blue-200 text-blue-600',
    green: 'bg-green-50 border-green-200 text-green-600',
    purple: 'bg-purple-50 border-purple-200 text-purple-600',
    amber: 'bg-amber-50 border-amber-200 text-amber-600'
  };
  return (
    <div className={`border rounded-lg p-6 ${tones[tone]}`}>
      <p className="text-sm text-gray-600 mb-2">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

export default ReportsPage;
