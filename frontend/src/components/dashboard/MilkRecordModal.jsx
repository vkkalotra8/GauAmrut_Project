import React, { useState, useEffect } from 'react';
import FormInput from '../auth/FormInput';
import LoadingButton from '../auth/LoadingButton';

/**
 * Modal for recording or editing milk entry
 */
function MilkRecordModal({ isOpen, onClose, onSubmit, record = null, customers = [], loading = false }) {
  const [formData, setFormData] = useState({
    customer_id: '',
    quantity: '',
    collection_date: new Date().toISOString().split('T')[0],
    notes: ''
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (record) {
      setFormData(record);
    } else {
      setFormData({
        customer_id: '',
        quantity: '',
        collection_date: new Date().toISOString().split('T')[0],
        notes: ''
      });
    }
    setErrors({});
  }, [record, isOpen]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.customer_id) {
      newErrors.customer_id = 'Please select a customer';
    }

    if (!formData.quantity) {
      newErrors.quantity = 'Quantity is required';
    } else if (isNaN(formData.quantity) || formData.quantity <= 0) {
      newErrors.quantity = 'Enter valid quantity in liters';
    }

    if (!formData.collection_date) {
      newErrors.collection_date = 'Collection date is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-screen overflow-y-auto">
        <div className="sticky top-0 bg-white p-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-900">
            {record ? 'Edit Milk Record' : 'Record Milk Collection'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
            aria-label="Close modal"
          >
            ✕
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
              {customers.map(customer => (
                <option key={customer.id} value={customer.id}>
                  {customer.full_name} ({customer.mobile_number})
                </option>
              ))}
            </select>
            {errors.customer_id && (
              <p className="text-red-600 text-sm mt-1">{errors.customer_id}</p>
            )}
          </div>

          <FormInput
            label="Quantity (Liters)"
            name="quantity"
            type="number"
            step="0.1"
            min="0"
            value={formData.quantity}
            onChange={handleChange}
            error={errors.quantity}
            required
          />

          <FormInput
            label="Collection Date"
            name="collection_date"
            type="date"
            value={formData.collection_date}
            onChange={handleChange}
            error={errors.collection_date}
            required
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              name="notes"
              value={formData.notes}
              onChange={handleChange}
              placeholder="Add any notes about this collection..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows="3"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <LoadingButton
              type="submit"
              loading={loading}
              className="flex-1"
            >
              {record ? 'Update Record' : 'Save Record'}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export default MilkRecordModal;
