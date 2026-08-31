import React, { useState, useEffect } from 'react';
import FormInput from '../auth/FormInput';
import LoadingButton from '../auth/LoadingButton';
import { X } from 'lucide-react';

function PaymentModal({ isOpen, onClose, onSubmit, customers = [], loading = false }) {
  const [formData, setFormData] = useState({
    customer_id: '',
    amount: '',
    payment_source: 'cash',
    upi_reference_id: '',
    notes: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setFormData({
      customer_id: '',
      amount: '',
      payment_source: 'cash',
      upi_reference_id: '',
      notes: ''
    });
    setErrors({});
  }, [isOpen]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.customer_id) newErrors.customer_id = 'Please select a customer';
    if (!formData.amount) {
      newErrors.amount = 'Amount is required';
    } else if (Number(formData.amount) <= 0) {
      newErrors.amount = 'Amount must be greater than 0';
    } else {
      const selected = customers.find((c) => String(c.id) === String(formData.customer_id));
      const pending = Number(selected?.pending_payment || 0);
      if (pending > 0 && Number(formData.amount) > pending + 0.001) {
        newErrors.amount = `Cannot exceed outstanding balance (Rs ${pending.toFixed(2)})`;
      }
    }
    if (formData.payment_source === 'upi_qr' && !formData.upi_reference_id.trim()) {
      newErrors.upi_reference_id = 'UPI reference ID is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    onSubmit(formData);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-screen overflow-y-auto">
        <div className="sticky top-0 bg-white p-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-900">Record Payment</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Customer <span className="text-red-600">*</span>
            </label>
            <select
              name="customer_id"
              value={formData.customer_id}
              onChange={handleChange}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.customer_id ? 'border-red-500' : 'border-gray-300'
              }`}
            >
              <option value="">Select a customer</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.full_name} (Due: Rs {Number(customer.pending_payment || 0).toFixed(2)})
                </option>
              ))}
            </select>
            {errors.customer_id && <p className="text-red-600 text-sm mt-1">{errors.customer_id}</p>}
          </div>

          <FormInput
            label="Amount (Rs)"
            name="amount"
            type="number"
            step="0.01"
            min="0"
            value={formData.amount}
            onChange={handleChange}
            error={errors.amount}
            required
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Payment Method</label>
            <select
              name="payment_source"
              value={formData.payment_source}
              onChange={handleChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="cash">Cash</option>
              <option value="upi_qr">UPI QR</option>
              <option value="razorpay">Razorpay / Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>

          {formData.payment_source === 'upi_qr' && (
            <FormInput
              label="UPI Reference ID"
              name="upi_reference_id"
              type="text"
              maxLength="100"
              value={formData.upi_reference_id}
              onChange={handleChange}
              error={errors.upi_reference_id}
              required
            />
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Add notes..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows="3"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition">
              Cancel
            </button>
            <LoadingButton type="submit" loading={loading} className="flex-1">
              Record Payment
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PaymentModal;
