import React, { useEffect, useMemo, useState } from 'react';
import FormInput from '../../components/auth/FormInput';
import PaymentModal from '../../components/dashboard/PaymentModal';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi, paymentsApi } from '../../services/api';
import { WalletCards, Trash2, CheckCircle2, XCircle, Clock, MessageCircle } from 'lucide-react';
import { QrCode, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

function PaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [paymentRequests, setPaymentRequests] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [requestStatusFilter, setRequestStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [reviewLoadingId, setReviewLoadingId] = useState(null);
  const [requestNotes, setRequestNotes] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [upiConfig, setUpiConfig] = useState({ upi_id: '', business_name: '' });
  const [qrCustomer, setQrCustomer] = useState(null);
  const itemsPerPage = 10;

  const loadData = async () => {
    if (!user?.milkman_id) return;
    try {
      setFetching(true);
      setError('');
      const [paymentsRes, customersRes, requestsRes, profileRes] = await Promise.all([
        paymentsApi.getPayments(user.milkman_id),
        milkmanApi.getCustomers(user.milkman_id),
        paymentsApi.getPaymentRequests(user.milkman_id),
        milkmanApi.getProfile(user.milkman_id)
      ]);
      setPayments(paymentsRes.data || []);
      setCustomers(customersRes.data?.customers || []);
      setPaymentRequests(requestsRes.data || []);
      setUpiConfig({ upi_id: profileRes.data?.upi_id || '', business_name: profileRes.data?.business_name || '' });
    } catch (err) {
      setError(err.message || 'Failed to load payments');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.milkman_id]);

  const filteredPayments = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return payments.filter((payment) => {
      const customerName = payment?.Customer?.full_name || '';
      const matchesSearch = !term || customerName.toLowerCase().includes(term);
      const matchesStatus = statusFilter === 'all' || payment.payment_status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [payments, searchTerm, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter]);

  const customerDueMap = useMemo(() => {
    const map = new Map();
    payments.forEach((p) => {
      const due = Math.max(0, Number(p.total_amount || 0) - Number(p.paid_amount || 0));
      map.set(p.customer_id, (map.get(p.customer_id) || 0) + due);
    });
    return map;
  }, [payments]);

  const customersWithPending = useMemo(
    () =>
      customers.map((c) => ({
        ...c,
        pending_payment: Number((customerDueMap.get(c.id) || 0).toFixed(2))
      })),
    [customers, customerDueMap]
  );

  const filteredPaymentRequests = useMemo(() => {
    if (requestStatusFilter === 'all') return paymentRequests;
    return paymentRequests.filter((r) => r.status === requestStatusFilter);
  }, [paymentRequests, requestStatusFilter]);

  const pendingRequestCount = useMemo(
    () => paymentRequests.filter((r) => r.status === 'pending').length,
    [paymentRequests]
  );

  const handleReviewRequest = async (requestId, action) => {
    if (!user?.milkman_id) return;
    try {
      setReviewLoadingId(requestId);
      setError('');
      setSuccessMessage('');
      await paymentsApi.reviewPaymentRequest(user.milkman_id, requestId, {
        action,
        note: requestNotes[requestId] || ''
      });
      setSuccessMessage(
        action === 'approve' ? 'Payment verified and applied to the ledger.' : 'Payment request rejected.'
      );
      setRequestNotes((prev) => {
        const next = { ...prev };
        delete next[requestId];
        return next;
      });
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update request');
    } finally {
      setReviewLoadingId(null);
    }
  };

  const totalPages = Math.ceil(filteredPayments.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedPayments = filteredPayments.slice(startIndex, startIndex + itemsPerPage);

  const handleRecordPayment = async (formData) => {
    try {
      setLoading(true);
      setError('');
      await paymentsApi.recordPayment(user.milkman_id, {
        idempotency_key: crypto.randomUUID(),
        customer_id: Number(formData.customer_id),
        paid_amount: Number(formData.amount),
        payment_method: formData.payment_source === 'cash' ? 'cash' : 'online',
        payment_source: formData.payment_source,
        upi_reference_id: formData.upi_reference_id || null,
        notes: formData.notes || null
      });
      setIsModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to record payment');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePayment = async (id) => {
    if (!window.confirm('Delete this payment?')) return;
    try {
      setLoading(true);
      await paymentsApi.deletePayment(user.milkman_id, id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to delete payment');
    } finally {
      setLoading(false);
    }
  };

  const openWhatsApp = (mobileNumber, message) => {
    const digits = String(mobileNumber || '').replace(/\D/g, '');
    if (!digits) {
      setError('This customer does not have a mobile number.');
      return;
    }
    const recipient = digits.length === 10 ? `91${digits}` : digits;
    window.open(`https://wa.me/${recipient}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
  };

  const shareBalanceReminder = (customer) => openWhatsApp(
    customer.mobile_number,
    `Hello ${customer.full_name}, your current outstanding balance with ${user?.business_name || 'GauAmrut'} is Rs ${Number(customer.pending_payment || 0).toFixed(2)}. Please contact us if you need the detailed bill.`
  );

  const shareReceipt = (payment) => openWhatsApp(
    payment?.Customer?.mobile_number,
    `Payment receipt from ${user?.business_name || 'GauAmrut'}\nReceipt: ${payment.receipt_number || '-'}\nCustomer: ${payment?.Customer?.full_name || 'Customer'}\nPaid: Rs ${Number(payment.paid_amount || 0).toFixed(2)}\nBill total: Rs ${Number(payment.total_amount || 0).toFixed(2)}\nSource: ${(payment.payment_source || payment.payment_method || '-').replace('_', ' ')}\nStatus: ${payment.payment_status || 'pending'}\nDate: ${payment.created_at ? new Date(payment.created_at).toLocaleDateString('en-IN') : '-'}\nThank you.`
  );

  const getUpiUri = (customer) => {
    const params = new URLSearchParams({
      pa: upiConfig.upi_id,
      pn: upiConfig.business_name || user?.business_name || 'GauAmrut',
      am: Number(customer.pending_payment || 0).toFixed(2),
      cu: 'INR',
      tn: `Milk payment - ${customer.full_name}`
    });
    return `upi://pay?${params.toString()}`;
  };

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.paid_amount || 0), 0);
  const totalPending = customersWithPending.reduce((sum, c) => sum + Number(c.pending_payment || 0), 0);

  if (fetching) return <div className="text-gray-600">Loading payments...</div>;

  return (
    <div className="space-y-4">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-4">{successMessage}</div>
      )}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Payments</h2>
          <button
            onClick={() => {
              setSuccessMessage('');
              setIsModalOpen(true);
            }}
            className="px-4 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition inline-flex items-center gap-2"
          >
            <WalletCards size={16} />
            Record Payment
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Stat title="Total Collected" value={`Rs ${totalCollected.toLocaleString()}`} tone="green" />
          <Stat title="Outstanding Payments" value={`Rs ${totalPending.toLocaleString()}`} tone="red" />
          <Stat title="Total Transactions" value={payments.length} tone="blue" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormInput
            label="Search Customer"
            placeholder="Search by customer name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            type="text"
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Status</label>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="paid">Paid</option>
              <option value="partial">Partial</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Customer payment verification</h3>
            <p className="text-sm text-gray-600 mt-1">
              Confirm receipt before approving. Approved requests post to the customer ledger from the oldest balance first.
            </p>
          </div>
          {pendingRequestCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-amber-100 text-amber-800">
              <Clock size={14} />
              {pendingRequestCount} pending
            </span>
          )}
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Filter requests</label>
          <select
            value={requestStatusFilter}
            onChange={(e) => setRequestStatusFilter(e.target.value)}
            className="w-full sm:w-64 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="overflow-x-auto border border-gray-200 rounded-lg">
          <table className="w-full min-w-[980px]">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Customer</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Amount</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Source / reference</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Risk</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Submitted</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900">Note / actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredPaymentRequests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500 text-sm">
                    No payment verification requests in this filter.
                  </td>
                </tr>
              ) : (
                filteredPaymentRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                      {req.customer_name || 'Customer'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-800">Rs {Number(req.amount || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      <p className="capitalize">{String(req.payment_source || 'cash').replace('_', ' ')}</p>
                      <p className="text-xs text-gray-500">{req.reference_id || 'No reference'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium capitalize ${req.risk_level === 'high' ? 'bg-red-100 text-red-700' : req.risk_level === 'review' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-700'}`}>
                        {req.risk_level || 'normal'}
                      </span>
                      {Array.isArray(req.risk_reasons) && req.risk_reasons.length > 0 && <p className="mt-1 text-xs text-gray-500">{req.risk_reasons.join(', ')}</p>}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {req.created_at ? new Date(req.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium capitalize ${
                          req.status === 'approved'
                            ? 'bg-green-100 text-green-700'
                            : req.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {req.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {req.status === 'pending' ? (
                        <div className="flex flex-col gap-2">
                          <input
                            type="text"
                            placeholder="Optional note to customer"
                            value={requestNotes[req.id] || ''}
                            onChange={(e) =>
                              setRequestNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                            }
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={reviewLoadingId === req.id || loading}
                              onClick={() => handleReviewRequest(req.id, 'approve')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium bg-green-600 text-white hover:bg-green-700 disabled:opacity-50"
                            >
                              <CheckCircle2 size={14} />
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewLoadingId === req.id || loading}
                              onClick={() => handleReviewRequest(req.id, 'reject')}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 disabled:opacity-50"
                            >
                              <XCircle size={14} />
                              Reject
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-sm text-gray-600 space-y-1">
                          {req.customer_note ? (
                            <p>
                              <span className="text-gray-500">Customer: </span>
                              {req.customer_note}
                            </p>
                          ) : null}
                          {req.milkman_note ? (
                            <p>
                              <span className="text-gray-500">Your note: </span>
                              {req.milkman_note}
                            </p>
                          ) : null}
                          {!req.customer_note && !req.milkman_note ? <span className="text-gray-400">—</span> : null}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Outstanding Balances</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customersWithPending.map((customer) => (
            <div key={customer.id} className="border border-gray-200 rounded-lg p-4">
              <p className="font-medium text-gray-900">{customer.full_name}</p>
              <p className={`text-lg font-bold mt-2 ${customer.pending_payment > 0 ? 'text-red-600' : 'text-green-600'}`}>
                Rs {customer.pending_payment.toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-2">{customer.pending_payment > 0 ? 'Outstanding' : 'Settled'}</p>
              <button
                type="button"
                onClick={() => shareBalanceReminder(customer)}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg hover:bg-green-100 transition"
                title="Share balance on WhatsApp"
              >
                <MessageCircle size={15} />
                WhatsApp Bill
              </button>
              {customer.pending_payment > 0 && upiConfig.upi_id && (
                <button type="button" onClick={() => setQrCustomer(customer)} className="mt-3 ml-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition" title="Show exact-amount UPI QR">
                  <QrCode size={15} /> UPI QR
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Customer</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Paid</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Total</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Receipt / Source</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Status</th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Date</th>
                <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {paginatedPayments.length ? (
                paginatedPayments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium text-gray-900">{payment?.Customer?.full_name || '-'}</td>
                    <td className="px-6 py-4 text-gray-700">Rs {Number(payment.paid_amount || 0).toFixed(2)}</td>
                    <td className="px-6 py-4 text-gray-700">Rs {Number(payment.total_amount || 0).toFixed(2)}</td>
                    <td className="px-6 py-4 text-gray-600">
                      <span className="block font-medium text-gray-800">{payment.receipt_number || '-'}</span>
                      <span className="block text-xs capitalize">{(payment.payment_source || payment.payment_method || '-').replace('_', ' ')}</span>
                      {payment.upi_reference_id && <span className="block text-xs">UPI: {payment.upi_reference_id}</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-block px-3 py-1 rounded-full text-sm font-medium capitalize ${
                        payment.payment_status === 'paid'
                          ? 'bg-green-100 text-green-700'
                          : payment.payment_status === 'partial'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-red-100 text-red-700'
                      }`}>
                        {payment.payment_status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-gray-600">
                      {payment.created_at ? new Date(payment.created_at).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => shareReceipt(payment)}
                          className="p-2 text-green-700 bg-green-50 rounded hover:bg-green-100 transition"
                          title="Share receipt on WhatsApp"
                        >
                          <MessageCircle size={16} />
                        </button>
                        <button
                        onClick={() => handleDeletePayment(payment.id)}
                        className="px-3 py-1 text-red-600 bg-red-50 rounded hover:bg-red-100 transition text-sm inline-flex items-center gap-1"
                        title="Delete payment"
                        disabled={loading}
                      >
                        <Trash2 size={14} />
                        Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-500">No payments found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filteredPayments.length > 0 && (
          <div className="border-t border-gray-200 px-6 py-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Showing {startIndex + 1} to {Math.min(startIndex + itemsPerPage, filteredPayments.length)} of {filteredPayments.length}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition"
              >
                Previous
              </button>
              <span className="px-3 py-1 text-sm text-gray-700">{currentPage} / {totalPages}</span>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1 border border-gray-300 rounded text-gray-700 font-medium hover:bg-gray-50 disabled:opacity-50 transition"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <PaymentModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleRecordPayment}
        customers={customersWithPending}
        loading={loading}
      />
      {qrCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="UPI payment QR">
          <div className="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div><h3 className="text-lg font-bold text-gray-900">UPI Payment</h3><p className="text-sm text-gray-600">{qrCustomer.full_name}</p></div>
              <button type="button" onClick={() => setQrCustomer(null)} className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100" title="Close"><X size={18} /></button>
            </div>
            <div className="qr-surface flex justify-center rounded-lg border border-gray-200 bg-white p-4">
              <QRCodeSVG value={getUpiUri(qrCustomer)} size={224} level="M" marginSize={2} />
            </div>
            <p className="mt-4 text-center text-2xl font-bold text-gray-900">Rs {Number(qrCustomer.pending_payment).toFixed(2)}</p>
            <p className="mt-1 text-center text-sm text-gray-500">Paying to {upiConfig.upi_id}</p>
            <a href={getUpiUri(qrCustomer)} className="btn-primary mt-4 flex w-full items-center justify-center gap-2"><QrCode size={17} /> Open UPI App</a>
            <p className="mt-3 text-xs text-gray-500">Confirm the payment in your UPI app, then record it in GauAmrut after it is received.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ title, value, tone }) {
  const tones = {
    green: 'bg-green-50 border-green-200 text-green-600',
    red: 'bg-red-50 border-red-200 text-red-600',
    blue: 'bg-blue-50 border-blue-200 text-blue-600'
  };
  return (
    <div className={`border rounded-lg p-4 ${tones[tone]}`}>
      <p className="text-sm text-gray-600 mb-1">{title}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

export default PaymentsPage;
