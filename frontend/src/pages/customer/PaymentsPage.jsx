import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { customerApi } from '../../services/api';
import { toast } from '../../components/common/Toaster';
import { QRCodeSVG } from 'qrcode.react';
import { QrCode } from 'lucide-react';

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

const initialSummary = {
  pending_balance: 0,
  total_paid: 0,
  months_with_balance: 0
};

function PaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [paymentRequests, setPaymentRequests] = useState([]);
  const [summary, setSummary] = useState(initialSummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pagination, setPagination] = useState({});
  const [statusFilter, setStatusFilter] = useState('');
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [statementLoading, setStatementLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentType, setPaymentType] = useState('online');
  const [onlineChannel, setOnlineChannel] = useState('upi');
  const [onlineAmount, setOnlineAmount] = useState('');
  const [upiReferenceId, setUpiReferenceId] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [paymentConfig, setPaymentConfig] = useState({ upi_id: '', payee_name: '', upi_enabled: false, card_enabled: false, bank_enabled: false });
  const itemsPerPage = 5;

  const pendingBalance = Number(summary.pending_balance || 0);
  const totalPaid = Number(summary.total_paid || 0);
  const monthsWithBalance = Number(summary.months_with_balance || 0);

  const fetchPayments = async (silent = false) => {
    if (!user?.customer_id) return;

    try {
      if (!silent) setLoading(true);
      setError(null);
      const params = { page: currentPage, limit: itemsPerPage };
      if (statusFilter) params.status = statusFilter;

      const [paymentsResponse, requestsResponse] = await Promise.all([
        customerApi.getPayments(user.customer_id, params),
        customerApi.getPaymentRequests(user.customer_id)
      ]);

      setPayments(paymentsResponse.data?.payments || []);
      setSummary(paymentsResponse.data?.summary || initialSummary);
      setPagination(paymentsResponse.data?.pagination || {});
      setPaymentRequests(requestsResponse.data?.requests || []);
      const nextPaymentConfig = paymentsResponse.data?.payment_config || { upi_id: '', payee_name: '', upi_enabled: false, card_enabled: false, bank_enabled: false };
      setPaymentConfig(nextPaymentConfig);
      const availableChannels = [nextPaymentConfig.upi_enabled && 'upi', nextPaymentConfig.card_enabled && 'card', nextPaymentConfig.bank_enabled && 'online'].filter(Boolean);
      if (availableChannels.length && !availableChannels.includes(onlineChannel)) setOnlineChannel(availableChannels[0]);
      if (!availableChannels.length) setPaymentType('cash');
    } catch (err) {
      console.error('Error fetching payments:', err);
      setError(err.message || 'Failed to load payments');
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!user?.customer_id) return;

    try {
      setInvoiceLoading(true);
      setError(null);
      const blob = await customerApi.exportPaymentInvoice(user.customer_id);
      downloadBlob(blob, pdfFileName(user.full_name, 'Payment_Invoice'));
    } catch (err) {
      setError(err.message || 'Failed to download invoice');
    } finally {
      setInvoiceLoading(false);
    }
  };

  const handleDownloadStatement = async () => {
    if (!user?.customer_id) return;

    try {
      setStatementLoading(true);
      setError(null);
      const blob = await customerApi.exportPaymentStatement(user.customer_id);
      downloadBlob(blob, 'customer-payment-statement.csv');
    } catch (err) {
      setError(err.message || 'Failed to download payment statement');
    } finally {
      setStatementLoading(false);
    }
  };

  const handleOnlinePayment = async () => {
    if (!user?.customer_id) {
      toast.error('Session missing customer id. Please log in again.');
      return;
    }

    const amount = Number.parseFloat(onlineAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      const msg = 'Enter a valid online payment amount.';
      setError(msg);
      toast.error(msg);
      return;
    }
    if (pendingBalance > 0 && amount > pendingBalance + 0.001) {
      const msg = `Amount cannot exceed your pending balance (Rs ${pendingBalance.toFixed(2)}).`;
      setError(msg);
      toast.error(msg);
      return;
    }
    if (!upiReferenceId.trim()) {
      const msg = 'Enter the transaction reference after completing payment.';
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setPaymentLoading(true);
      setError(null);
      setSuccessMessage('');

      const response = await customerApi.submitOnlinePayment(user.customer_id, {
        idempotency_key: crypto.randomUUID(),
        amount,
        payment_method: onlineChannel,
        payment_source: onlineChannel === 'upi' ? 'upi_qr' : onlineChannel === 'card' ? 'razorpay' : 'bank_transfer',
        upi_reference_id: upiReferenceId.trim()
      });

      const nextSummary = response.data?.summary;
      if (nextSummary) {
        setSummary({
          ...initialSummary,
          ...nextSummary
        });
      }
      setOnlineAmount('');
      setUpiReferenceId('');
      setPaymentRequests(response.data?.requests || []);
      const successText = response.message || 'Payment submitted for milkman verification.';
      setSuccessMessage(successText);
      toast.success(successText);
      await fetchPayments(true);
    } catch (err) {
      const msg = err.message || 'Failed to record online payment';
      setError(msg);
      toast.error(msg);
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleCashPayment = async () => {
    if (!user?.customer_id) return;

    const amount = Number.parseFloat(cashAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Enter a valid cash amount.');
      return;
    }
    if (pendingBalance > 0 && amount > pendingBalance + 0.001) {
      setError(`Amount cannot exceed your pending balance (Rs ${pendingBalance.toFixed(2)}).`);
      return;
    }

    try {
      setPaymentLoading(true);
      setError(null);
      setSuccessMessage('');

      const response = await customerApi.submitCashPayment(user.customer_id, {
        amount,
        note: cashNote
      });

      setCashAmount('');
      setCashNote('');
      setPaymentRequests(response.data?.requests || []);
      setSuccessMessage(response.message || 'Cash payment request sent successfully.');
      await fetchPayments(true);
    } catch (err) {
      setError(err.message || 'Failed to submit cash payment request');
    } finally {
      setPaymentLoading(false);
    }
  };

  const latestPendingRequest = useMemo(
    () => paymentRequests.find((request) => request.status === 'pending') || null,
    [paymentRequests]
  );

  const upiAmount = Number.parseFloat(onlineAmount);
  const upiUri = useMemo(() => {
    if (!paymentConfig.upi_id || !Number.isFinite(upiAmount) || upiAmount <= 0 || upiAmount > pendingBalance + 0.001) return '';
    const params = new URLSearchParams({
      pa: paymentConfig.upi_id,
      pn: paymentConfig.payee_name || 'GauAmrut',
      am: upiAmount.toFixed(2),
      cu: 'INR',
      tn: 'GauAmrut milk payment'
    });
    return `upi://pay?${params.toString()}`;
  }, [paymentConfig, upiAmount, pendingBalance]);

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

  if (error && !payments.length) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-600">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-green-700">
          {successMessage}
        </div>
      )}

      <div className="bg-gradient-to-r from-red-500 to-red-700 rounded-lg p-8 text-white shadow-lg">
        <p className="text-red-100 text-sm font-medium mb-1">Outstanding Balance</p>
        <p className="text-4xl font-bold mb-2">Rs {pendingBalance.toLocaleString()}</p>
        <p className="text-red-100 text-sm mb-4">This reflects your current recorded unpaid balance.</p>
        <p className="text-xs text-red-100/90">
          Every submitted payment is verified by your milkman before your balance changes.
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

      <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-5">
        <div>
          <h3 className="text-lg font-bold text-gray-900">Make Payment</h3>
          <p className="text-sm text-gray-600 mt-1">Select the payment type, enter the amount, and continue.</p>
          <p className="text-xs text-gray-500 mt-2 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2">
            <strong className="text-slate-700">Verification required:</strong> your balance changes only after your milkman
            confirms receipt of the payment.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setPaymentType('online')}
            className={`px-4 py-2 rounded-lg border font-medium transition ${paymentType === 'online' ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}
          >
            Online Payment
          </button>
          <button
            type="button"
            onClick={() => setPaymentType('cash')}
            className={`px-4 py-2 rounded-lg border font-medium transition ${paymentType === 'cash' ? 'bg-amber-500 text-white border-amber-500' : 'border-gray-300 text-gray-700 hover:bg-gray-50'}`}
          >
            Cash Payment
          </button>
        </div>

        {paymentType === 'online' ? (
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-4 items-end">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">How you paid</label>
              <select
                value={onlineChannel}
                onChange={(e) => setOnlineChannel(e.target.value)}
                className="w-full max-w-xs px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              >
                {paymentConfig.bank_enabled && <option value="online">Online transfer / net banking</option>}
                {paymentConfig.upi_enabled && <option value="upi">UPI</option>}
                {paymentConfig.card_enabled && <option value="card">Card</option>}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Amount to pay online</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={onlineAmount}
                onChange={(e) => setOnlineAmount(e.target.value)}
                placeholder={`Max Rs ${pendingBalance.toFixed(2)}`}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-2">Pending amount: Rs {pendingBalance.toFixed(2)}</p>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Transaction reference</label>
              <input type="text" maxLength="100" value={upiReferenceId} onChange={(e) => setUpiReferenceId(e.target.value)} placeholder="UPI, bank, or card transaction reference" className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            {onlineChannel !== 'upi' && (
              <button
                type="button"
                onClick={handleOnlinePayment}
                disabled={paymentLoading || pendingBalance <= 0}
                className="px-5 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {paymentLoading && paymentType === 'online' ? 'Submitting...' : 'Submit for Verification'}
              </button>
            )}
            {onlineChannel === 'upi' && (
              <div className="md:col-span-2 border-t border-gray-200 pt-5">
                {!paymentConfig.upi_id ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Your milkman has not configured a UPI ID yet.</p>
                ) : !upiUri ? (
                  <p className="text-sm text-gray-500">Enter a valid amount up to Rs {pendingBalance.toFixed(2)} to generate the QR code.</p>
                ) : (
                  <div className="flex flex-col items-center sm:flex-row sm:items-start gap-5">
                    <div className="qr-surface rounded-lg border border-gray-200 bg-white p-3"><QRCodeSVG value={upiUri} size={196} level="M" marginSize={2} /></div>
                    <div className="text-center sm:text-left">
                      <p className="text-sm text-gray-600">Pay exact amount</p>
                      <p className="text-2xl font-bold text-gray-900">Rs {upiAmount.toFixed(2)}</p>
                      <p className="mt-1 text-sm text-gray-500">{paymentConfig.upi_id}</p>
                      <a href={upiUri} className="btn-primary mt-4 inline-flex items-center gap-2"><QrCode size={17} /> Open UPI App</a>
                      <p className="mt-3 max-w-sm text-xs text-gray-500">GauAmrut does not automatically mark QR payments as received. Your milkman should confirm and record the payment after it appears in their UPI app.</p>
                    </div>
                  </div>
                )}
                <button type="button" onClick={handleOnlinePayment} disabled={paymentLoading || pendingBalance <= 0 || !upiReferenceId.trim()} className="mt-4 px-5 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed">{paymentLoading ? 'Submitting...' : 'Submit UPI for Verification'}</button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Cash amount given</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={cashAmount}
                  onChange={(e) => setCashAmount(e.target.value)}
                  placeholder="Enter amount given to milkman"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Note for milkman (optional)</label>
                <input
                  type="text"
                  value={cashNote}
                  onChange={(e) => setCashNote(e.target.value)}
                  placeholder="Add a note or cash handover detail"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <p className="text-sm text-gray-500">
                The milkman will verify the cash amount you entered. Your balance updates only after approval.
              </p>
              <button
                type="button"
                onClick={handleCashPayment}
                disabled={paymentLoading || pendingBalance <= 0}
                className="px-5 py-3 bg-amber-500 text-white rounded-lg font-medium hover:bg-amber-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {paymentLoading && paymentType === 'cash' ? 'Submitting...' : 'Send Cash Request'}
              </button>
            </div>
            {latestPendingRequest && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                Latest pending payment request: Rs {Number(latestPendingRequest.amount || 0).toFixed(2)} sent on {new Date(latestPendingRequest.created_at).toLocaleString()}.
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-gray-900">Payment Verification Status</h3>
        </div>
        <div className="space-y-3">
          {paymentRequests.length === 0 ? (
            <p className="text-sm text-gray-500">No payment verification requests yet.</p>
          ) : (
            paymentRequests.slice(0, 5).map((request) => (
              <div key={request.id} className="border border-gray-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <p className="font-medium text-gray-900">Rs {Number(request.amount || 0).toFixed(2)} {(request.payment_source || 'cash').replace('_', ' ')} request</p>
                  {request.reference_id && <p className="text-sm text-gray-600">Reference: {request.reference_id}</p>}
                  <p className="text-sm text-gray-500">Submitted on {new Date(request.created_at).toLocaleString()}</p>
                  {request.milkman_note && <p className="text-sm text-gray-600 mt-1">Milkman note: {request.milkman_note}</p>}
                </div>
                <span className={`inline-flex px-3 py-1 rounded-full text-sm font-medium capitalize ${request.status === 'approved' ? 'bg-green-100 text-green-700' : request.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                  {request.status}
                </span>
              </div>
            ))
          )}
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
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Billing month</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Last update</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Receipt / Source</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Paid</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Total due</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500">
                    No payments found
                  </td>
                </tr>
              ) : (
                payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm font-medium text-gray-900">
                      {payment.payment_month
                        ? new Date(payment.payment_month).toLocaleDateString('en-IN', {
                            month: 'short',
                            year: 'numeric'
                          })
                        : '—'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      {payment.payment_date
                        ? new Date(payment.payment_date).toLocaleDateString()
                        : new Date(payment.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600">
                      <span className="block font-medium text-gray-800">{payment.receipt_number || 'Not issued'}</span>
                      <span className="block text-xs capitalize">{(payment.payment_source || payment.payment_method || 'N/A').replace('_', ' ')}</span>
                      {payment.upi_reference_id && <span className="block text-xs">UPI: {payment.upi_reference_id}</span>}
                    </td>
                    <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                      Rs {parseFloat(payment.paid_amount || 0).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-700">
                      Rs {parseFloat(payment.total_amount || 0).toFixed(2)}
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

      <div className="bg-white rounded-lg border border-gray-200 p-6 text-center">
        <h3 className="text-lg font-bold text-gray-900 mb-2">Download Documents</h3>
        <p className="text-gray-600 mb-4">Export your current invoice snapshot or full payment statement from the latest recorded data.</p>

        <div className="flex gap-3 justify-center flex-wrap">
          <button
            type="button"
            onClick={handleDownloadInvoice}
            disabled={invoiceLoading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {invoiceLoading ? 'Preparing Invoice...' : 'Download Invoice PDF'}
          </button>
          <button
            type="button"
            onClick={handleDownloadStatement}
            disabled={statementLoading}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {statementLoading ? 'Preparing Statement...' : 'Download Payment Statement CSV'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PaymentsPage;
