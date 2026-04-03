import React from 'react';
import FormInput from '../auth/FormInput';
import LoadingButton from '../auth/LoadingButton';
import { X } from 'lucide-react';

const PRODUCT_TYPES = ['ghee', 'chhass', 'dahi', 'butter', 'paneer', 'other'];

function ProductModal({ isOpen, onClose, onSubmit, product = null, loading = false }) {
  const [formData, setFormData] = React.useState({
    product_name: '',
    product_type: 'other',
    price: '',
    unit: 'kg',
    is_available: true,
    description: ''
  });
  const [errors, setErrors] = React.useState({});

  React.useEffect(() => {
    if (!isOpen) return;
    if (product) {
      setFormData({
        product_name: product.product_name || '',
        product_type: product.product_type || 'other',
        price: product.price || '',
        unit: product.unit || 'kg',
        is_available: product.is_available !== false,
        description: product.description || ''
      });
    } else {
      setFormData({
        product_name: '',
        product_type: 'other',
        price: '',
        unit: 'kg',
        is_available: true,
        description: ''
      });
    }
    setErrors({});
  }, [product, isOpen]);

  const validateForm = () => {
    const newErrors = {};
    if (!formData.product_name.trim()) newErrors.product_name = 'Product name is required';
    if (!formData.price || Number(formData.price) <= 0) newErrors.price = 'Valid price is required';
    if (!formData.product_type) newErrors.product_type = 'Product type is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    onSubmit({
      ...formData,
      price: Number(formData.price)
    });
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-md w-full max-h-screen overflow-y-auto">
        <div className="sticky top-0 bg-white p-4 border-b border-gray-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-gray-900">{product ? 'Edit Product' : 'Add New Product'}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <FormInput
            label="Product Name"
            name="product_name"
            value={formData.product_name}
            onChange={handleChange}
            error={errors.product_name}
            required
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Product Type</label>
            <select
              name="product_type"
              value={formData.product_type}
              onChange={handleChange}
              className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.product_type ? 'border-red-500' : 'border-gray-300'
              }`}
            >
              {PRODUCT_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
            {errors.product_type && <p className="text-red-600 text-sm mt-1">{errors.product_type}</p>}
          </div>

          <FormInput
            label="Price (Rs)"
            name="price"
            type="number"
            step="0.01"
            min="0"
            value={formData.price}
            onChange={handleChange}
            error={errors.price}
            required
          />

          <FormInput
            label="Unit"
            name="unit"
            value={formData.unit}
            onChange={handleChange}
            placeholder="kg / liter / piece"
          />

          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              type="checkbox"
              name="is_available"
              checked={formData.is_available}
              onChange={handleChange}
              className="h-4 w-4"
            />
            Available
          </label>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Product description..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows="3"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium hover:bg-gray-50 transition">
              Cancel
            </button>
            <LoadingButton type="submit" loading={loading} className="flex-1">
              {product ? 'Update' : 'Add'} Product
            </LoadingButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ProductModal;
