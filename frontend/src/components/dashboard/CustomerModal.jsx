import React, { useEffect, useState } from 'react';
import FormInput from '../auth/FormInput';
import LoadingButton from '../auth/LoadingButton';

function CustomerModal({ isOpen, onClose, onSubmit, customer = null, loading = false }) {
  const [formData, setFormData] = useState({
    full_name: '',
    mobile_number: '',
    address: '',
    cow_rate: '',
    buffalo_rate: '',
    default_morning_cow_qty: '',
    default_morning_buffalo_qty: '',
    default_evening_cow_qty: '',
    default_evening_buffalo_qty: ''
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (customer) {
      setFormData({
        full_name: customer.full_name || '',
        mobile_number: customer.mobile_number || '',
        address: customer.address || '',
        cow_rate: customer.cow_rate || '',
        buffalo_rate: customer.buffalo_rate || '',
        default_morning_cow_qty: customer.default_morning_cow_qty || '',
        default_morning_buffalo_qty: customer.default_morning_buffalo_qty || '',
        default_evening_cow_qty: customer.default_evening_cow_qty || '',
        default_evening_buffalo_qty: customer.default_evening_buffalo_qty || ''
      });
    } else {
      setFormData({
        full_name: '',
        mobile_number: '',
        address: '',
        cow_rate: '',
        buffalo_rate: '',
        default_morning_cow_qty: '',
        default_morning_buffalo_qty: '',
        default_evening_cow_qty: '',
        default_evening_buffalo_qty: ''
      });
    }
    setErrors({});
  }, [customer, isOpen]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Name is required';
    }

    if (!formData.mobile_number.trim()) {
      newErrors.mobile_number = 'Mobile number is required';
    } else if (!/^[0-9]{10}$/.test(formData.mobile_number)) {
      newErrors.mobile_number = 'Enter valid 10-digit mobile number';
    }

    if (!formData.address.trim()) {
      newErrors.address = 'Address is required';
    }

    if (!formData.cow_rate || Number(formData.cow_rate) <= 0) {
      newErrors.cow_rate = 'Valid cow rate is required';
    }

    if (!formData.buffalo_rate || Number(formData.buffalo_rate) <= 0) {
      newErrors.buffalo_rate = 'Valid buffalo rate is required';
    }

    ['default_morning_cow_qty', 'default_morning_buffalo_qty',
      'default_evening_cow_qty', 'default_evening_buffalo_qty'].forEach((field) => {
      if (formData[field] !== '' && Number(formData[field]) < 0) {
        newErrors[field] = 'Quantity cannot be negative';
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validateForm()) onSubmit(formData);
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
          <h2 className="text-lg font-bold text-gray-900">
            {customer ? 'Edit Customer' : 'Add New Customer'}
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Close modal">
            X
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <FormInput
            label="Full Name"
            name="full_name"
            type="text"
            value={formData.full_name}
            onChange={handleChange}
            error={errors.full_name}
            required
          />

          <FormInput
            label="Mobile Number"
            name="mobile_number"
            type="tel"
            value={formData.mobile_number}
            onChange={handleChange}
            error={errors.mobile_number}
            placeholder="10-digit mobile number"
            required
          />

          <FormInput
            label="Address"
            name="address"
            type="text"
            value={formData.address}
            onChange={handleChange}
            error={errors.address}
            required
          />

          <FormInput
            label="Cow Rate (per liter)"
            name="cow_rate"
            type="number"
            step="0.01"
            min="0"
            value={formData.cow_rate}
            onChange={handleChange}
            error={errors.cow_rate}
            required
          />

          <FormInput
            label="Buffalo Rate (per liter)"
            name="buffalo_rate"
            type="number"
            step="0.01"
            min="0"
            value={formData.buffalo_rate}
            onChange={handleChange}
            error={errors.buffalo_rate}
            required
          />

          <div className="border-t border-gray-200 pt-4">
            <h3 className="text-sm font-semibold text-gray-900">Default Delivery Quantities</h3>
            <p className="mt-1 text-xs text-gray-500">Used by the quick bulk delivery action.</p>
            <div className="mt-3 grid grid-cols-2 gap-x-3">
              {[
                ['default_morning_cow_qty', 'Morning Cow (L)'],
                ['default_morning_buffalo_qty', 'Morning Buffalo (L)'],
                ['default_evening_cow_qty', 'Evening Cow (L)'],
                ['default_evening_buffalo_qty', 'Evening Buffalo (L)']
              ].map(([name, label]) => (
                <FormInput key={name} label={label} name={name} type="number" step="0.25"
                  min="0" value={formData[name]} onChange={handleChange} error={errors[name]}
                  placeholder="0" />
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <LoadingButton type="submit" loading={loading} className="flex-1">
              {customer ? 'Update Customer' : 'Add Customer'}
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export default CustomerModal;
