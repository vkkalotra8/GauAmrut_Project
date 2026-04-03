import React, { useEffect, useMemo, useState } from 'react';
import FormInput from '../../components/auth/FormInput';
import PaymentModal from '../../components/dashboard/PaymentModal';
import { useAuth } from '../../hooks/useAuth';
import { milkmanApi, paymentsApi } from '../../services/api';
import { WalletCards, Trash2 } from 'lucide-react';

function PaymentsPage() {
  const { user } = useAuth();
  const [payments, setPayments] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const loadData = async () => {
    if (!user?.milkman_id) return;
    try {
      setFetching(true);
      setError('');
      const [paymentsRes, customersRes] = await Promise.all([
        paymentsApi.getPayments(user.milkman_id),
        milkmanApi.getCustomers(user.milkman_id)
      ]);
      setPayments(paymentsRes.data || []);
      setCustomers(customersRes.data?.customers || []);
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

  const totalPages = Math.ceil(filteredPayments.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedPayments = filteredPayments.slice(startIndex, startIndex + itemsPerPage);

  const handleRecordPayment = async (formData) => {
    try {
      setLoading(true);
      setError('');
      await paymentsApi.recordPayment(user.milkman_id, {
        customer_id: Number(formData.customer_id),
        paid_amount: Number(formData.amount),
        payment_method: formData.payment_method,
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

  const totalCollected = payments.reduce((sum, p) => sum + Number(p.paid_amount || 0), 0);
  const totalPending = customersWithPending.reduce((sum, c) => sum + Number(c.pending_payment || 0), 0);

  if (fetching) return <div className="text-gray-600">Loading payments...</div>;

  return (
    <div className="space-y-4">
      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4">{error}</div>}

      <div className="bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Payments</h2>
          <button
            onClick={() => setIsModalOpen(true)}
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
        <h3 className="text-lg font-bold text-gray-900 mb-4">Outstanding Balances</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {customersWithPending.map((customer) => (
            <div key={customer.id} className="border border-gray-200 rounded-lg p-4">
              <p className="font-medium text-gray-900">{customer.full_name}</p>
              <p className={`text-lg font-bold mt-2 ${customer.pending_payment > 0 ? 'text-red-600' : 'text-green-600'}`}>
                Rs {customer.pending_payment.toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 mt-2">{customer.pending_payment > 0 ? 'Outstanding' : 'Settled'}</p>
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
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-900">Method</th>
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
                    <td className="px-6 py-4 text-gray-600 capitalize">{payment.payment_method || '-'}</td>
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
                      <button
                        onClick={() => handleDeletePayment(payment.id)}
                        className="px-3 py-1 text-red-600 bg-red-50 rounded hover:bg-red-100 transition text-sm inline-flex items-center gap-1"
                        title="Delete payment"
                        disabled={loading}
                      >
                        <Trash2 size={14} />
                        Delete
                      </button>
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
